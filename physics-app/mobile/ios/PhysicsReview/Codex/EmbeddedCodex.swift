// Adapted from chenyuqing/FrontierAgent android-v0.8.0 (Apache-2.0).
import Foundation
import FAIsh
import Darwin

public struct GuestResult: Sendable { public let status: Int32; public let output: String }
private final class GuestCancellation: @unchecked Sendable {
    let ticket: UInt64 = fa_ish_ticket()
    func cancel() { fa_ish_cancel(ticket) }
}
@MainActor final class EmbeddedCodex {
    public static let shared = EmbeddedCodex()
    public static var available: Bool {
        fa_ish_available() == 1 && resourceRoot != nil
    }
    public static var status: String { available ? "内置 Codex CLI 0.130.0 · 设备内运行" : "此构建尚未包含 Codex 运行组件" }
    private static var resourceRoot: URL? {
        Bundle.main.url(forResource: "CodexRuntime", withExtension: nil)
    }
    private var booted = false
    // The guest kernel is process-wide, even when clients use different instances.
    private static var busy = false
    private let base: URL
    private let relayConfiguration: URLSessionConfiguration
    public convenience init(base: URL? = nil) { self.init(base: base, relayConfiguration: .ephemeral) }
    init(base: URL?, relayConfiguration: URLSessionConfiguration) {
        self.relayConfiguration = relayConfiguration
        self.base = base ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("PhysicsCodex-0130-c5c264d")
    }
    private func initialize() async throws {
        try Task.checkCancellation()
        guard !booted else { return }
        guard Self.available, let bundled = Self.resourceRoot else { throw FAError("当前构建没有内置 CLI 组件，请使用完成 Codex 运行组件编译的安装包") }
        let base = self.base
        let status = try await Task.detached(priority: .userInitiated) {
            let fm = FileManager.default
            try fm.createDirectory(at: base, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            var excluded = URLResourceValues(); excluded.isExcludedFromBackup = true
            var baseURL = base; try baseURL.setResourceValues(excluded)
            let root = base.appendingPathComponent("rootfs")
            if !fm.fileExists(atPath: root.path) {
                let temporary = base.appendingPathComponent("rootfs-installing")
                try? fm.removeItem(at: temporary)
                try fm.copyItem(at: bundled.appendingPathComponent("rootfs"), to: temporary)
                try fm.moveItem(at: temporary, to: root)
            }
            let exchange = base.appendingPathComponent("exchange")
            try fm.createDirectory(at: exchange, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            return fa_ish_boot(root.appendingPathComponent("data").path, exchange.path)
        }.value
        guard status == 0 else { throw FAError(status == -1006 ? "Codex 已绑定另一个运行目录，请重新启动应用后重试" : "无法初始化设备内 Codex 运行环境，请重新启动应用（\(status)）") }
        booted = true
        try Task.checkCancellation()
    }
    public func version() async throws -> String {
        guard !Self.busy else { throw FAError("Codex CLI 正在执行另一项任务") }; Self.busy = true; defer { Self.busy = false }
        try await initialize()
        try Task.checkCancellation()
        let work = try cleanExchange(); defer { try? cleanContents(work) }
        let result = try await run(arguments: ["/usr/local/bin/codex", "--version"], environment: defaults, input: Data(), exchange: work, timeout: 60)
        guard result.status == 0, result.output.contains("codex-cli 0.130.0") else { throw FAError("内置 Codex CLI 自检失败（\(result.status)）") }
        return result.output.trimmed
    }
    func complete(endpoint: URL, key: String, model: String, effort: String, messages: [JSONValue], tools: [JSONValue]) async throws -> String {
        guard !Self.busy else { throw FAError("Codex CLI 正在执行另一项任务") }; Self.busy = true; defer { Self.busy = false }
        try await initialize(); try Task.checkCancellation()
        let work = try cleanExchange(); defer { try? cleanContents(work) }
        let prepared = try CodexCodec.prepare(messages)
        for image in prepared.images { try image.data.write(to: work.appendingPathComponent(image.name), options: .atomic) }
        let relay = try LoopbackRelay(endpoint: endpoint, key: key, configuration: relayConfiguration)
        defer { relay.stop() }
        let url = try await relay.start()
        try Task.checkCancellation()
        try write(CodexCodec.configuration(model: model, effort: effort, relay: url), to: work.appendingPathComponent("home/config.toml"))
        try write(CodexCodec.instructions, to: work.appendingPathComponent("instructions.txt"))
        try CodexCodec.schema.data().write(to: work.appendingPathComponent("schema.json"), options: .atomic)
        let input: JSONValue = ["conversation": .array(prepared.messages), "tools": .array(tools)]
        let prompt = try input.data()
        guard prompt.count <= 1_048_576 else { throw FAError("对话过长，请缩短问题") }
        var arguments = CodexCodec.arguments
        arguments.removeLast()
        for image in prepared.images { arguments += ["--image", "/fa/" + image.name] }
        arguments.append("-")
        let result = try await run(arguments: arguments, environment: defaults + ["FA_RELAY_TOKEN=" + relay.token], input: prompt, exchange: work, timeout: 240)
        if let failure = relay.lastFailure { throw FAError(failure) }
        guard result.status == 0 else {
            if let status = relay.lastStatus, status != 200 { throw FAError("Codex CLI 服务商返回 HTTP \(status)，请核对 Key、模型和 Responses 支持") }
            throw failure(result.status)
        }
        return try CodexCodec.reply(CodexCodec.finalMessage(events: result.output), tools: tools)
    }
    private var defaults: [String] { ["HOME=/fa/home", "CODEX_HOME=/fa/home", "TMPDIR=/fa/tmp", "PATH=/usr/local/bin:/usr/bin:/bin", "SHELL=/bin/sh", "LANG=C.UTF-8", "NO_COLOR=1", "RUST_LOG=off", "HTTP_PROXY=", "HTTPS_PROXY=", "ALL_PROXY=", "NO_PROXY=127.0.0.1,localhost"] }
    private func cleanContents(_ url: URL) throws {
        for entry in try FileManager.default.contentsOfDirectory(at: url, includingPropertiesForKeys: nil) { try FileManager.default.removeItem(at: entry) }
    }
    private func cleanExchange() throws -> URL {
        let work = base.appendingPathComponent("exchange")
        try cleanContents(work)
        for name in ["home", "work", "tmp"] { try FileManager.default.createDirectory(at: work.appendingPathComponent(name), withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700]) }
        return work
    }
    private func write(_ text: String, to url: URL) throws {
        try Data(text.utf8).write(to: url, options: .atomic)
        try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
    }
    private func failure(_ status: Int32) -> FAError {
        switch status {
        case -1001: return FAError("Codex CLI 已停止")
        case -1002: return FAError("Codex CLI 本轮等待超时，请检查网络和服务商后继续")
        case -1003: return FAError("Codex CLI 输出超过限制，本轮没有执行工具")
        case 134, 139: return FAError("Codex 运行环境发生内存或执行异常，请重新启动应用后继续")
        case -1005: return FAError("Codex 运行环境需要重新启动应用")
        default: return FAError("Codex CLI 调用未完成（退出码 \(status)），请确认服务商支持 0.130.0 版本及结构化输出")
        }
    }
    private func run(arguments: [String], environment: [String], input: Data, exchange: URL, timeout: UInt32) async throws -> GuestResult {
        let inputURL = exchange.appendingPathComponent("stdin.json"), outputURL = exchange.appendingPathComponent("stdout.jsonl"), errorURL = exchange.appendingPathComponent("stderr.log")
        try input.write(to: inputURL, options: .atomic)
        let cancellation = GuestCancellation()
        let result = await withTaskCancellationHandler {
            await Task.detached(priority: .userInitiated) {
                let args = arguments.map { strdup($0) }, env = environment.map { strdup($0) }
                defer { for p in args + env { free(p) } }
                let a = args.map { UnsafePointer<CChar>($0) }, e = env.map { UnsafePointer<CChar>($0) }
                let status = a.withUnsafeBufferPointer { argv in e.withUnsafeBufferPointer { envp in
                    fa_ish_run(cancellation.ticket, Int32(a.count), argv.baseAddress, Int32(e.count), envp.baseAddress, inputURL.path, outputURL.path, errorURL.path, timeout)
                } }
                // Never expose stderr (could contain provider details, prompt or credentials).
                let size = (try? outputURL.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
                let output = size <= 2_097_152 ? ((try? String(contentsOf: outputURL, encoding: .utf8)) ?? "") : ""
                return GuestResult(status: status, output: output)
            }.value
        } onCancel: { cancellation.cancel() }
        try Task.checkCancellation()
        return result
    }
}
