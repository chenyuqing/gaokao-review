import Foundation
import Security
import WebKit
import UIKit

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }
}

@MainActor final class TutorBridge: NSObject, WKScriptMessageHandler {
    var shareProgress: ((String, @escaping (Bool, String?) -> Void) -> Void)?

    // Compatible gateways return useful validation errors in several JSON shapes.
    // Keep that explanation, but never expose credentials or an HTML error page.
    static func serviceError(status: Int, data: Data?, key: String = "", label: String = "模型服务") -> String {
        let prefix = label + " HTTP " + String(status)
        guard let data, data.count <= 65_536,
              let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return prefix }
        let error = object["error"] as? [String: Any] ?? object
        let message = error["message"] as? String ?? object["message"] as? String
            ?? object["detail"] as? String ?? object["error"] as? String ?? ""
        let code = error["code"] as? String ?? object["code"] as? String ?? ""
        let param = error["param"] as? String ?? ""
        var detail = message
        if !code.isEmpty && !detail.contains(code) { detail += " [" + code + "]" }
        let parameter = "（参数：" + param + "）"
        if !param.isEmpty && !detail.contains(parameter) { detail += parameter }
        if !key.isEmpty { detail = detail.replacingOccurrences(of: key, with: "[密钥已隐藏]") }
        detail = detail.replacingOccurrences(of: #"(?i)Bearer\s+[^\s\"'<>]+"#, with: "Bearer [密钥已隐藏]", options: .regularExpression)
            .replacingOccurrences(of: #"\bsk-[A-Za-z0-9_-]{8,}"#, with: "[密钥已隐藏]", options: .regularExpression)
            .replacingOccurrences(of: #"[\s\p{Cc}]+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return detail.isEmpty ? prefix : prefix + "：" + String(detail.prefix(700))
    }

    static func inferenceResponse(data: Data?, mimeType: String?) throws -> [String: String] {
        // Streaming envelopes and reasoning events can be much larger than the final answer.
        // Keep the ordinary JSON limit and give SSE its own bounded allowance.
        let streaming = mimeType?.lowercased().split(separator: ";").first?
            .trimmingCharacters(in: .whitespacesAndNewlines) == "text/event-stream"
        let limit = streaming ? 33_554_432 : 4_194_304
        guard let data, !data.isEmpty else { throw FAError("模型返回了空响应，请重试") }
        guard data.count <= limit else {
            throw FAError("模型响应超过 \(limit / 1_048_576) MB（收到 \(data.count) 字节），请缩短本次任务后重试")
        }
        guard let raw = String(data: data, encoding: .utf8) else {
            throw FAError("模型响应不是有效的 UTF-8 文本，请检查服务商接口")
        }
        return ["raw": raw, "format": streaming ? "sse" : "json"]
    }

    private static func recordFailure(status: Int, message: String, profile: [String: Any], body: [String: Any]) {
        // Only connection metadata and content types are retained; no question,
        // page contents, image bytes, key reference or credential is written.
        let input = body["input"] as? [[String: Any]] ?? body["messages"] as? [[String: Any]] ?? []
        let shape = input.map { turn -> [String: Any] in
            let parts = turn["content"] as? [[String: Any]]
            return ["role": turn["role"] as? String ?? "",
                    "contentType": parts == nil ? "string" : "array",
                    "partTypes": parts?.compactMap { $0["type"] as? String } ?? []]
        }
        let diagnostic: [String: Any] = ["time": ISO8601DateFormatter().string(from: Date()),
            "status": status, "error": message, "baseUrl": profile["baseUrl"] as? String ?? "",
            "model": profile["model"] as? String ?? "", "protocol": profile["protocol"] as? String ?? "",
            "effort": profile["effort"] as? String ?? "", "turnShape": shape]
        guard let root = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first,
              let bytes = try? JSONSerialization.data(withJSONObject: diagnostic, options: [.prettyPrinted, .sortedKeys]) else { return }
        let directory = root.appendingPathComponent("TutorDiagnostics", isDirectory: true)
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        try? bytes.write(to: directory.appendingPathComponent("last-error.json"), options: .atomic)
    }
    private static func localHost(_ host: String) -> Bool {
        let h = host.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "[]"))
        if h == "localhost" || h.hasSuffix(".localhost") || h.hasSuffix(".local") || h == "::1" { return true }
        if h.range(of: "^(fc|fd)[0-9a-f]{2}:|^fe[89ab][0-9a-f]:", options: .regularExpression) != nil { return true }
        let n = h.split(separator: ".").compactMap { Int($0) }
        return n.count == 4 && n.allSatisfy { (0...255).contains($0) } && (n[0] == 127 || n[0] == 10 || (n[0] == 192 && n[1] == 168) || (n[0] == 172 && (16...31).contains(n[1])) || (n[0] == 169 && n[1] == 254))
    }
    private static func allowedEndpoint(_ url: URL) -> Bool {
        guard let host = url.host else { return false }
        return url.scheme == "https" || (url.scheme == "http" && localHost(host))
    }
    private var requests = [String: URLSessionDataTask]()
    private var cliTasks = [String: Task<Void, Never>]()
    private lazy var session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForResource = 300
        config.httpShouldSetCookies = false
        config.urlCredentialStorage = nil
        return URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
    }()

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let origin = message.frameInfo.request.url,
              origin.scheme == LocalCourseware.scheme, origin.host == LocalCourseware.origin,
              let frame = message.webView, let payload = message.body as? [String: Any],
              let id = payload["id"] as? String, id.range(of: "^[0-9a-f]{32}$", options: .regularExpression) != nil,
              let op = payload["op"] as? String else { return }
        func send(_ result: [String: Any] = [:], error: String? = nil) {
            var reply: [String: Any] = ["id": id, "result": result]
            reply["error"] = error
            frame.callAsyncJavaScript("window.tutorNativeEvent(reply)", arguments: ["reply": reply], in: nil, in: .page, completionHandler: nil)
        }

        if op == "downloadImage" {
            guard let text = payload["url"] as? String, let imageURL = URL(string: text), imageURL.scheme == "https", imageURL.user == nil, imageURL.password == nil else { send(error: "图片地址无效"); return }
            var request = URLRequest(url: imageURL); request.timeoutInterval = 60
            // Deliberately no model credentials, cookies or referrer on image downloads.
            let task = session.dataTask(with: request) { [weak self] data, response, error in
                DispatchQueue.main.async {
                    guard self?.requests.removeValue(forKey: id) != nil else { return }
                    guard error == nil, let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode), let data, data.count <= 16_777_216,
                          let image = UIImage(data: data), image.size.width * image.size.height <= 40_000_000 else { send(error: "图片下载失败、格式无效或超过16 MB"); return }
                    send(["base64": data.base64EncodedString()])
                }
            }
            requests[id] = task; task.resume(); return
        }
        if op == "saveImage" {
            guard let text = payload["dataUrl"] as? String, text.count <= 22_369_700,
                  let comma = text.firstIndex(of: ","), ["data:image/png;base64", "data:image/jpeg;base64", "data:image/webp;base64"].contains(String(text[..<comma])),
                  let data = Data(base64Encoded: String(text[text.index(after: comma)...])), data.count <= 16_777_216,
                  let image = UIImage(data: data), image.size.width * image.size.height <= 40_000_000,
                  var presenter = frame.window?.rootViewController else { send(error: "无法保存这张图片"); return }
            while let shown = presenter.presentedViewController { presenter = shown }
            let ext = text.hasPrefix("data:image/jpeg") ? "jpg" : text.hasPrefix("data:image/webp") ? "webp" : "png"
            let file = FileManager.default.temporaryDirectory.appendingPathComponent("西瓜助教-" + UUID().uuidString + "." + ext)
            do { try data.write(to: file, options: .atomic) } catch { send(error: "图片保存准备失败"); return }
            let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            share.excludedActivityTypes = [.saveToCameraRoll]
            share.popoverPresentationController?.sourceView = frame
            share.popoverPresentationController?.sourceRect = CGRect(x: frame.bounds.midX, y: frame.bounds.midY, width: 1, height: 1)
            share.completionWithItemsHandler = { _, completed, _, error in
                try? FileManager.default.removeItem(at: file)
                send(["shared": completed], error: error == nil ? nil : "图片分享未完成")
            }
            presenter.present(share, animated: true); return
        }
        if op == "appInfo" {
            send(["version": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "未知",
                  "build": Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "未知", "platform": "iOS"])
            return
        }
        if op == "capabilities" { send(["cli": EmbeddedCodex.available, "cliStatus": EmbeddedCodex.status]); return }
        if op == "pageImage" {
            guard let source = payload["src"] as? String,
                  source.range(of: #"^book/(?:practice-a/|practice-b/|answers/|extension/|innovation/)?pages/[0-9]{3}\.webp$"#, options: .regularExpression) != nil,
                  let root = Bundle.main.resourceURL?.appendingPathComponent("Web"),
                  let data = try? Data(contentsOf: root.appendingPathComponent(source)), data.count <= 2_097_152 else {
                send(error: "当前原页图片不可用"); return
            }
            send(["dataUrl": "data:image/webp;base64," + data.base64EncodedString()]); return
        }
        if op == "shareProgress" {
            guard let text = payload["json"] as? String, text.utf8.count <= 8_388_608,
                  let data = text.data(using: .utf8),
                  let value = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
                  value["app"] as? String == "gaokao-math", let share = shareProgress else {
                send(error: "学习记录格式无效"); return
            }
            share(text) { completed, error in send(["shared": completed], error: error) }
            return
        }
        if op == "cancel" {
            if let target = payload["target"] as? String {
                requests.removeValue(forKey: target)?.cancel()
                cliTasks.removeValue(forKey: target)?.cancel()
            }
            return
        }
        guard let profile = payload["profile"] as? [String: Any], let ref = profile["keyRef"] as? String,
              ref.range(of: "^[0-9a-f]{32}$", options: .regularExpression) != nil,
              let base = profile["baseUrl"] as? String, let url = URL(string: base), Self.allowedEndpoint(url),
              url.user == nil, url.password == nil, url.query == nil, url.fragment == nil else {
            send(error: "请填写 HTTPS 或本机、局域网 HTTP 地址"); return
        }
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "cn.gaokao.math.tutor", kSecAttrAccount as String: ref]
        if op == "saveKey", let key = payload["key"] as? String, !key.isEmpty {
            guard let secret = try? JSONSerialization.data(withJSONObject: ["base": base, "key": key]) else {
                send(error: "密钥格式无效"); return
            }
            var add = query
            add[kSecValueData as String] = secret
            add[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            let status = SecItemAdd(add as CFDictionary, nil)
            send(error: status == errSecSuccess ? nil : "无法保存到钥匙串"); return
        }
        if op == "deleteKey" {
            let status = SecItemDelete(query as CFDictionary)
            send(error: [errSecSuccess, errSecItemNotFound].contains(status) ? nil : "无法删除密钥"); return
        }
        var lookup = query
        lookup[kSecReturnData as String] = true
        var found: CFTypeRef?
        let key: String
        if op == "models", let typed = payload["key"] as? String, !typed.isEmpty { key = typed }
        else if profile["noAuth"] as? Bool == true, Self.localHost(url.host ?? "") { key = "" }
        else {
            guard SecItemCopyMatching(lookup as CFDictionary, &found) == errSecSuccess, let data = found as? Data,
                  let secret = (try? JSONSerialization.jsonObject(with: data)) as? [String: String],
                  secret["base"] == base, let stored = secret["key"] else { send(error: "请为当前端点重新保存密钥"); return }
            key = stored
        }
        if op == "models" {
            var request = URLRequest(url: url.appendingPathComponent("models"))
            request.httpMethod = "GET"
            request.timeoutInterval = 20
            if !key.isEmpty { request.setValue("Bearer " + key, forHTTPHeaderField: "Authorization") }
            request.setValue("application/json", forHTTPHeaderField: "Accept")
            let task = session.dataTask(with: request) { [weak self] data, response, error in
                DispatchQueue.main.async {
                    guard self?.requests.removeValue(forKey: id) != nil else { return }
                    guard error == nil, let http = response as? HTTPURLResponse else { send(error: "无法连接网关；手机请使用电脑的局域网地址，并允许本地网络访问"); return }
                    guard (200..<300).contains(http.statusCode) else { send(error: Self.serviceError(status: http.statusCode, data: data, key: key, label: "获取模型失败：")); return }
                    guard let data = data, data.count <= 4_194_304, let raw = String(data: data, encoding: .utf8) else { send(error: "模型列表格式无效或过大"); return }
                    send(["raw": raw])
                }
            }
            requests[id] = task; task.resume(); return
        }
        guard op == "request", let proto = profile["protocol"] as? String,
              ["responses", "chat_completions", "codex_cli", "images"].contains(proto), let body = payload["body"] as? [String: Any],
              let bytes = try? JSONSerialization.data(withJSONObject: body), bytes.count <= 8_388_608 else {
            send(error: "模型请求格式无效或上下文超过 8 MB"); return
        }
        if proto == "codex_cli" {
            guard url.scheme == "https", !key.isEmpty else {
                send(error: "Codex CLI 需要 HTTPS 和密钥；本地无密钥网关请选择 Chat Completions 或 Responses"); return
            }
            guard let model = profile["model"] as? String, let input = try? JSONValue(data: bytes),
                  case .array(let messages) = input["messages"], case .array(let tools) = input["tools"], tools.allSatisfy({ $0["function"]["name"].string == "generate_learning_images" }) else {
                send(error: "CLI 对话格式无效"); return
            }
            cliTasks[id] = Task { [weak self] in
                defer { self?.cliTasks.removeValue(forKey: id) }
                do {
                    let raw = try await EmbeddedCodex.shared.complete(endpoint: url, key: key, model: model,
                        effort: profile["effort"] as? String ?? "", messages: messages, tools: tools)
                    if !Task.isCancelled { send(["raw": raw, "format": "cli"]) }
                } catch {
                    if !Task.isCancelled { send(error: (error as? FAError)?.message ?? "Codex CLI 调用失败，请重试") }
                }
            }
            return
        }

        let endpoint = url.appendingPathComponent(proto == "images" ? "images/generations" : proto == "responses" ? "responses" : "chat/completions")
        var request = URLRequest(url: endpoint)
        request.timeoutInterval = proto == "images" ? 300 : 180
        request.httpMethod = "POST"
        request.httpBody = bytes
        if !key.isEmpty { request.setValue("Bearer " + key, forHTTPHeaderField: "Authorization") }
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("text/event-stream, application/json", forHTTPHeaderField: "Accept")
        let task = session.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard self?.requests.removeValue(forKey: id) != nil else { return }
                guard error == nil, let http = response as? HTTPURLResponse else { send(error: "网络连接失败或超时"); return }
                guard (200..<300).contains(http.statusCode) else {
                    let message = Self.serviceError(status: http.statusCode, data: data, key: key)
                    Self.recordFailure(status: http.statusCode, message: message, profile: profile, body: body)
                    send(error: message); return
                }
                #if DEBUG
                print("Model response metadata:", data?.count ?? 0, "bytes;", http.mimeType ?? "unknown")
                #endif
                do {
                    send(try Self.inferenceResponse(data: data, mimeType: http.mimeType))
                } catch {
                    let message = (error as? FAError)?.message ?? "模型响应处理失败"
                    Self.recordFailure(status: http.statusCode, message: message, profile: profile, body: body)
                    send(error: message)
                }
            }
        }
        requests[id] = task
        task.resume()
    }
}
