import Foundation
import Security
import WebKit

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@MainActor final class TutorBridge: NSObject, WKScriptMessageHandler {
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
        if !param.isEmpty && !detail.contains(param) { detail += "（参数：" + param + "）" }
        if !key.isEmpty { detail = detail.replacingOccurrences(of: key, with: "[密钥已隐藏]") }
        detail = detail.replacingOccurrences(of: #"(?i)Bearer\s+[^\s\"'<>]+"#, with: "Bearer [密钥已隐藏]", options: .regularExpression)
            .replacingOccurrences(of: #"\bsk-[A-Za-z0-9_-]{8,}"#, with: "[密钥已隐藏]", options: .regularExpression)
            .replacingOccurrences(of: #"[\s\p{Cc}]+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return detail.isEmpty ? prefix : prefix + "：" + String(detail.prefix(700))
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
    private var cliTasks = [String: Task<Void, Never>]()
    private var requests = [String: URLSessionDataTask]()
    private lazy var session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForResource = 180
        config.httpShouldSetCookies = false
        config.urlCredentialStorage = nil
        return URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
    }()

    func close() {
        cliTasks.values.forEach { $0.cancel() }; cliTasks.removeAll()
        requests.values.forEach { $0.cancel() }; requests.removeAll()
        session.invalidateAndCancel()
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let origin = message.frameInfo.request.url,
              origin.scheme == LocalCourseware.scheme, origin.host == LocalCourseware.origin,
              let frame = message.webView, let m = message.body as? [String: Any],
              let id = m["id"] as? String, id.range(of: "^[0-9a-f]{32}$", options: .regularExpression) != nil,
              let op = m["op"] as? String else { return }
        func send(_ result: [String: Any] = [:], error: String? = nil) {
            var reply: [String: Any] = ["id": id, "result": result]
            reply["error"] = error
            frame.callAsyncJavaScript("window.tutorNativeEvent(reply)", arguments: ["reply": reply], in: nil, in: .page, completionHandler: nil)
        }
        if op == "appInfo" {
            send(["version": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "未知",
                  "build": Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "未知",
                  "platform": "iOS"])
            return
        }
        if op == "capabilities" { send(["cli": EmbeddedCodex.available]); return }
        if op == "cancel" {
            if let target = m["target"] as? String { requests.removeValue(forKey: target)?.cancel(); cliTasks.removeValue(forKey: target)?.cancel() }
            return
        }
        guard let p = m["profile"] as? [String: Any], let ref = p["keyRef"] as? String,
              ref.range(of: "^[0-9a-f]{32}$", options: .regularExpression) != nil,
              let base = p["baseUrl"] as? String, let url = URL(string: base), Self.allowedEndpoint(url),
              url.user == nil, url.password == nil, url.query == nil, url.fragment == nil else {
            send(error: "请填写 HTTPS 或本机、局域网 HTTP 地址"); return
        }
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "cn.gaokao.chemistry.tutor", kSecAttrAccount as String: ref]
        if op == "saveKey", let key = m["key"] as? String, !key.isEmpty {
            guard let secret = try? JSONSerialization.data(withJSONObject: ["base": base, "key": key]) else { send(error: "密钥格式无效"); return }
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
        if op == "models", let typed = m["key"] as? String, !typed.isEmpty { key = typed }
        else if p["noAuth"] as? Bool == true, Self.localHost(url.host ?? "") { key = "" }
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
        guard op == "request", let proto = p["protocol"] as? String, ["responses","chat_completions","codex_cli"].contains(proto),
              let body = m["body"] as? [String: Any], let bytes = try? JSONSerialization.data(withJSONObject: body)
        else { send(error: "无法识别该模型请求"); return }

        if proto == "codex_cli" {
            guard url.scheme == "https", !key.isEmpty else { send(error: "Codex CLI 需要 HTTPS 和密钥；本地无密钥网关请选择 Chat Completions 或 Responses"); return }
            guard let model = p["model"] as? String, let input = try? JSONValue(data: bytes),
                  case .array(let messages) = input["messages"], case .array(let tools) = input["tools"] else {
                send(error: "CLI 对话格式无效"); return
            }
            cliTasks[id] = Task { [weak self] in
                defer { self?.cliTasks.removeValue(forKey: id) }
                do {
                    let raw = try await EmbeddedCodex.shared.complete(endpoint: url, key: key, model: model,
                        effort: p["effort"] as? String ?? "", messages: messages, tools: tools)
                    if !Task.isCancelled { send(["raw": raw, "format": "cli"]) }
                } catch {
                    if !Task.isCancelled { send(error: (error as? FAError)?.message ?? "Codex CLI 调用失败，请重试") }
                }
            }
            return
        }
        let endpoint = url.appendingPathComponent(proto == "responses" ? "responses" : "chat/completions")
        var req = URLRequest(url: endpoint)
        req.httpMethod = "POST"; req.httpBody = bytes
        if !key.isEmpty { req.setValue("Bearer " + key, forHTTPHeaderField: "Authorization") }
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("text/event-stream, application/json", forHTTPHeaderField: "Accept")
        let task = session.dataTask(with: req) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard self?.requests.removeValue(forKey: id) != nil else { return }
                guard error == nil, let http = response as? HTTPURLResponse else { send(error: "网络连接失败或超时"); return }
                guard (200..<300).contains(http.statusCode) else { send(error: Self.serviceError(status: http.statusCode, data: data, key: key)); return }
                guard let data = data, data.count <= 4194304, let raw = String(data: data, encoding: .utf8) else { send(error: "响应过大或格式无效"); return }
                send(["raw": raw, "format": http.mimeType == "text/event-stream" ? "sse" : "json"])
            }
        }
        requests[id] = task; task.resume()
    }
}
