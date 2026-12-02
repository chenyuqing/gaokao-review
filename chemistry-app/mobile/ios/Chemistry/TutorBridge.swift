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
              let base = p["baseUrl"] as? String, let url = URL(string: base), url.scheme == "https", url.host != nil,
              url.user == nil, url.password == nil, url.query == nil, url.fragment == nil else {
            send(error: "请填写有效的 HTTPS Base URL"); return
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
        guard op == "request", let proto = p["protocol"] as? String, ["responses","chat_completions","codex_cli"].contains(proto),
              let body = m["body"] as? [String: Any], let bytes = try? JSONSerialization.data(withJSONObject: body)
        else { send(error: "无法识别该模型请求"); return }
        var lookup = query
        lookup[kSecReturnData as String] = true
        var found: CFTypeRef?
        guard SecItemCopyMatching(lookup as CFDictionary, &found) == errSecSuccess, let data = found as? Data,
              let secret = (try? JSONSerialization.jsonObject(with: data)) as? [String: String],
              secret["base"] == base, let key = secret["key"] else { send(error: "请为当前端点重新保存密钥"); return }
        if proto == "codex_cli" {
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
        req.setValue("Bearer " + key, forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("text/event-stream, application/json", forHTTPHeaderField: "Accept")
        let task = session.dataTask(with: req) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard self?.requests.removeValue(forKey: id) != nil else { return }
                guard error == nil, let http = response as? HTTPURLResponse else { send(error: "网络连接失败或超时"); return }
                guard (200..<300).contains(http.statusCode) else { send(error: "模型服务 HTTP "+String(http.statusCode)); return }
                guard let data = data, data.count <= 4194304, let raw = String(data: data, encoding: .utf8) else { send(error: "响应过大或格式无效"); return }
                send(["raw": raw, "format": http.mimeType == "text/event-stream" ? "sse" : "json"])
            }
        }
        requests[id] = task; task.resume()
    }
}
