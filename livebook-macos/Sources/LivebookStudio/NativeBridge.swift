import AppKit
import AVFoundation
import Foundation
import LivebookCore
import UniformTypeIdentifiers
import WebKit

@MainActor
final class NativeBridge: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?
    let store: BookLibraryStore
    let llm: LLMClient
    let generator: SubjectGenerator
    private let speaker = AVSpeechSynthesizer()
    private var activeTasks: [String: Task<Void, Never>] = [:]

    init(store: BookLibraryStore, llm: LLMClient) {
        self.store = store
        self.llm = llm
        self.generator = SubjectGenerator(store: store, llm: llm)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let id = body["id"] as? String,
              let op = body["op"] as? String else { return }

        if op == "cancel", let target = body["target"] as? String {
            activeTasks.removeValue(forKey: target)?.cancel()
            reply(id: id, result: ["cancelled": true])
            return
        }

        let task = Task { [weak self] in
            guard let self else { return }
            await self.handle(id: id, op: op, payload: body)
            self.activeTasks.removeValue(forKey: id)
        }
        activeTasks[id] = task
    }

    func emitEvent(name: String, data: Any) {
        guard let webView,
              let jsonData = try? JSONSerialization.data(withJSONObject: ["event": name, "data": data]),
              let jsonText = String(data: jsonData, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.livebookNativeEvent && window.livebookNativeEvent(\(jsonText))")
    }

    func handleDroppedPDF(url: URL) {
        Task {
            do {
                let inspection = try await Task.detached(priority: .userInitiated) {
                    try PDFBookExtractor.inspect(url: url)
                }.value
                emitEvent(name: "pdfDropped", data: [
                    "path": url.path,
                    "inspection": try jsonValue(inspection)
                ])
            } catch {
                emitEvent(name: "nativeError", data: ["message": error.localizedDescription])
            }
        }
    }

    private func presentOpenPanel(_ panel: NSOpenPanel) async -> NSApplication.ModalResponse {
        if let window = webView?.window {
            return await withCheckedContinuation { cont in
                panel.beginSheetModal(for: window) { resp in
                    cont.resume(returning: resp)
                }
            }
        }
        return await withCheckedContinuation { cont in
            panel.begin { resp in
                cont.resume(returning: resp)
            }
        }
    }

    private func presentSavePanel(_ panel: NSSavePanel) async -> NSApplication.ModalResponse {
        if let window = webView?.window {
            return await withCheckedContinuation { cont in
                panel.beginSheetModal(for: window) { resp in
                    cont.resume(returning: resp)
                }
            }
        }
        return await withCheckedContinuation { cont in
            panel.begin { resp in
                cont.resume(returning: resp)
            }
        }
    }

    private func reply(id: String, result: Any? = nil, error: String? = nil) {
        var envelope: [String: Any] = ["id": id]
        if let error { envelope["error"] = error }
        else if let result { envelope["result"] = result }
        else { envelope["result"] = [String: Any]() }

        guard let data = try? JSONSerialization.data(withJSONObject: envelope),
              let text = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.livebookNativeEvent && window.livebookNativeEvent(\(text))")
    }

    private func jsonValue<T: Encodable>(_ value: T) throws -> Any {
        let data = try JSONEncoder().encode(value)
        return try JSONSerialization.jsonObject(with: data)
    }

    private func handle(id: String, op: String, payload: [String: Any]) async {
        do {
            switch op {
            case "appInfo":
                let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0.0"
                let profiles = SubjectKind.allCases.map { kind -> [String: Any] in
                    let p = SubjectAdapters.profile(for: kind)
                    return [
                        "id": kind.rawValue,
                        "label": kind.rawValue,
                        "themeColor": p.themeColor,
                        "skyColor": p.skyColor,
                        "groundColor": p.groundColor,
                        "visualKind": p.visualKind,
                        "conceptTabTitle": p.conceptTabTitle,
                        "gameLabel": p.gameLabel,
                        "gameTitle": p.gameTitle,
                        "gamePrompt": p.gamePrompt
                    ]
                }
                reply(id: id, result: [
                    "version": version,
                    "platform": "macOS",
                    "subjects": SubjectKind.allCases.map(\.rawValue),
                    "subjectProfiles": profiles
                ])

            case "pickPdf":
                let panel = NSOpenPanel()
                panel.allowedContentTypes = [.pdf]
                panel.allowsMultipleSelection = false
                panel.canChooseDirectories = false
                panel.message = "选择教材或课本 PDF（支持中文、英文及扫描件 OCR）"
                let response = await presentOpenPanel(panel)
                guard response == .OK, let url = panel.url else {
                    reply(id: id, result: ["cancelled": true])
                    return
                }
                let inspection = try await Task.detached(priority: .userInitiated) {
                    try PDFBookExtractor.inspect(url: url)
                }.value
                reply(id: id, result: [
                    "cancelled": false,
                    "path": url.path,
                    "inspection": try jsonValue(inspection)
                ])

            case "inspectPdfPath":
                guard let path = payload["path"] as? String else {
                    reply(id: id, error: "缺少 PDF 文件路径")
                    return
                }
                let url = URL(fileURLWithPath: path)
                let inspection = try await Task.detached(priority: .userInitiated) {
                    try PDFBookExtractor.inspect(url: url)
                }.value
                reply(id: id, result: [
                    "path": url.path,
                    "inspection": try jsonValue(inspection)
                ])

            case "listEndpoints":
                let list = store.listEndpoints()
                let mapped: [[String: Any]] = list.map { ep in
                    let hasKey = ep.noAuth || (llm.keychain.load(forRef: ep.keyRef, baseUrl: ep.baseUrl)?.isEmpty == false)
                    return [
                        "id": ep.id,
                        "name": ep.name,
                        "baseUrl": ep.baseUrl,
                        "model": ep.model,
                        "protocol": ep.endpointProtocol.rawValue,
                        "noAuth": ep.noAuth,
                        "keyRef": ep.keyRef,
                        "updatedAt": ep.updatedAt,
                        "hasKey": hasKey
                    ]
                }
                reply(id: id, result: ["endpoints": mapped])

            case "saveEndpoint":
                guard let rawBase = payload["baseUrl"] as? String,
                      let model = (payload["model"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
                      !model.isEmpty else {
                    reply(id: id, error: "请填写完整的接口地址和模型 ID")
                    return
                }
                let baseUrl = try LLMClient.normalizeBaseURL(rawBase)
                let epId = (payload["endpointId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
                let resolvedId = (epId?.isEmpty == false ? epId! : UUID().uuidString.lowercased())
                let keyRef = (payload["keyRef"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
                let resolvedKeyRef = (keyRef?.isEmpty == false ? keyRef! : UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased())
                let proto = EndpointProtocol(rawValue: payload["protocol"] as? String ?? "chat_completions") ?? .chatCompletions
                let noAuth = (payload["noAuth"] as? Bool) ?? false
                let name = (payload["name"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
                let profile = LLMEndpointProfile(
                    id: resolvedId,
                    name: name?.isEmpty == false ? name! : model,
                    baseUrl: baseUrl,
                    model: model,
                    endpointProtocol: proto,
                    noAuth: noAuth,
                    keyRef: resolvedKeyRef,
                    updatedAt: ISO8601DateFormatter().string(from: Date())
                )
                if let apiKey = (payload["apiKey"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !apiKey.isEmpty {
                    try llm.keychain.save(key: apiKey, forRef: resolvedKeyRef, baseUrl: baseUrl)
                } else if noAuth {
                    llm.keychain.delete(forRef: resolvedKeyRef)
                }
                try store.saveEndpoint(profile)
                reply(id: id, result: ["endpoint": try jsonValue(profile)])

            case "deleteEndpoint":
                guard let epId = payload["endpointId"] as? String else {
                    reply(id: id, error: "缺少端点 ID")
                    return
                }
                if let existing = store.listEndpoints().first(where: { $0.id == epId }) {
                    llm.keychain.delete(forRef: existing.keyRef)
                }
                try store.deleteEndpoint(id: epId)
                reply(id: id, result: ["deleted": true])

            case "fetchModels":
                guard let rawBase = payload["baseUrl"] as? String else {
                    reply(id: id, error: "请输入接口地址")
                    return
                }
                let epId = payload["endpointId"] as? String
                let existing = epId.flatMap { id in store.listEndpoints().first(where: { $0.id == id }) }
                let passedKey = (payload["apiKey"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
                let resolvedKey: String?
                if let passedKey, !passedKey.isEmpty {
                    resolvedKey = passedKey
                } else if let existing {
                    resolvedKey = llm.keychain.load(forRef: existing.keyRef, baseUrl: existing.baseUrl)
                } else {
                    resolvedKey = nil
                }
                let noAuth = (payload["noAuth"] as? Bool) ?? existing?.noAuth ?? false
                let models = try await llm.fetchModels(baseUrl: rawBase, apiKey: resolvedKey, noAuth: noAuth)
                reply(id: id, result: ["models": try jsonValue(models)])

            case "testEndpoint":
                guard let epId = payload["endpointId"] as? String,
                      let ep = store.listEndpoints().first(where: { $0.id == epId }) else {
                    reply(id: id, error: "未找到已保存的端点配置")
                    return
                }
                let text = try await llm.complete(
                    profile: ep,
                    messages: [
                        ["role": "system", "content": "Reply with one word: OK"],
                        ["role": "user", "content": "ping"]
                    ],
                    jsonMode: false,
                    temperature: 0
                )
                reply(id: id, result: ["ok": true, "reply": String(text.prefix(120))])

            case "generateLivebook":
                guard let path = payload["pdfPath"] as? String,
                      let subjectRaw = payload["subject"] as? String,
                      let subject = SubjectKind.from(raw: subjectRaw) else {
                    reply(id: id, error: "请先选择 PDF 文件和学科")
                    return
                }
                let title = (payload["title"] as? String) ?? ""
                let grade = (payload["grade"] as? String) ?? ""
                let edition = (payload["edition"] as? String) ?? ""
                let useLLM = (payload["useLLM"] as? Bool) ?? true
                let synthesizeAudio = (payload["synthesizeAudio"] as? Bool) ?? true
                let endpointId = payload["endpointId"] as? String
                let endpoint: LLMEndpointProfile?
                if useLLM {
                    guard let epId = endpointId, let found = store.listEndpoints().first(where: { $0.id == epId }) else {
                        reply(id: id, error: "请先配置并选择一个 LLM 端点，或勾选「离线快速导读」")
                        return
                    }
                    endpoint = found
                } else {
                    endpoint = nil
                }

                var selectedUnits: [TOCItem] = []
                if let rawUnits = payload["units"] {
                    let data = try JSONSerialization.data(withJSONObject: rawUnits)
                    selectedUnits = (try? JSONDecoder().decode([TOCItem].self, from: data)) ?? []
                }

                let genRequest = GenerationRequest(
                    pdfURL: URL(fileURLWithPath: path),
                    title: title,
                    subject: subject,
                    grade: grade,
                    edition: edition,
                    selectedUnits: selectedUnits,
                    endpoint: endpoint,
                    synthesizeAudio: synthesizeAudio
                )
                let pkg = try await generator.generate(request: genRequest) { [weak self] progress in
                    Task { @MainActor [weak self] in
                        guard let self else { return }
                        if let dict = try? self.jsonValue(progress) {
                            self.emitEvent(name: "generationProgress", data: dict)
                        }
                    }
                }
                reply(id: id, result: ["book": try jsonValue(pkg)])

            case "listBooks":
                reply(id: id, result: ["books": try jsonValue(store.listBooks())])

            case "loadBook":
                guard let bookId = payload["bookId"] as? String else {
                    reply(id: id, error: "缺少教材 ID")
                    return
                }
                let pkg = try store.loadBook(id: bookId)
                reply(id: id, result: ["book": try jsonValue(pkg)])

            case "deleteBook":
                guard let bookId = payload["bookId"] as? String else {
                    reply(id: id, error: "缺少教材 ID")
                    return
                }
                try store.deleteBook(id: bookId)
                reply(id: id, result: ["deleted": true])

            case "exportBook":
                guard let bookId = payload["bookId"] as? String else {
                    reply(id: id, error: "缺少教材 ID")
                    return
                }
                let pkg = try store.loadBook(id: bookId)
                let panel = NSSavePanel()
                panel.allowedContentTypes = [.zip]
                panel.nameFieldStringValue = "\(pkg.title)-\(pkg.subject.rawValue)-livebook.zip"
                let res = await presentSavePanel(panel)
                guard res == .OK, let dest = panel.url else {
                    reply(id: id, result: ["cancelled": true])
                    return
                }
                try store.exportBookArchive(bookId: bookId, destinationZip: dest)
                reply(id: id, result: ["cancelled": false, "path": dest.path])

            case "getPageData":
                guard let bookId = payload["bookId"] as? String,
                      let pageNumber = payload["pageNumber"] as? Int else {
                    reply(id: id, error: "缺少页码参数")
                    return
                }
                let pageData = try await Task.detached(priority: .userInitiated) {
                    try self.store.ensurePageAssets(bookId: bookId, pageNumber: pageNumber)
                }.value
                reply(id: id, result: ["pageData": try jsonValue(pageData)])

            case "askTutor":
                guard let epId = payload["endpointId"] as? String,
                      let ep = store.listEndpoints().first(where: { $0.id == epId }),
                      let prompt = payload["question"] as? String,
                      !prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                    reply(id: id, error: "请先选择已配置的模型端点并输入问题")
                    return
                }
                let context = (payload["context"] as? String) ?? ""
                let subject = (payload["subject"] as? String) ?? "全科"
                let answer = try await llm.complete(
                    profile: ep,
                    messages: [
                        ["role": "system", "content": "你是「西瓜活页」\(subject)随堂助教。请用简洁清晰的中文回答学生围绕当前课本页面和知识点的问题，先给结论再分步解释，尽量结合课本原页提示。"],
                        ["role": "user", "content": context.isEmpty ? prompt : "当前学习上下文：\n\(context)\n\n学生提问：\(prompt)"]
                    ],
                    jsonMode: false,
                    temperature: 0.35
                )
                reply(id: id, result: ["answer": answer])

            case "speakNative":
                guard let text = payload["text"] as? String, !text.isEmpty else {
                    reply(id: id, result: ["ok": false])
                    return
                }
                let rate = Float((payload["rate"] as? Double) ?? 1.0)
                let preferred = (payload["lang"] as? String) ?? "zh-CN"
                let lang = SpeechSynthesizer.detectLanguage(for: text, preferred: preferred)
                speaker.stopSpeaking(at: .immediate)
                let utt = AVSpeechUtterance(string: text)
                utt.voice = AVSpeechSynthesisVoice(language: lang)
                utt.rate = min(0.62, max(0.35, AVSpeechUtteranceDefaultSpeechRate * rate))
                speaker.speak(utt)
                reply(id: id, result: ["ok": true])

            case "stopNativeSpeech":
                speaker.stopSpeaking(at: .immediate)
                reply(id: id, result: ["ok": true])

            default:
                reply(id: id, error: "未知原生指令：\(op)")
            }
        } catch {
            reply(id: id, error: error.localizedDescription)
        }
    }
}
