import Foundation
import LocalAuthentication
import Security

public struct RemoteModelInfo: Codable, Sendable {
    public var id: String
    public var name: String
    public var endpoints: [String]
}

public enum LLMError: LocalizedError {
    case invalidURL(String)
    case missingKey
    case network(String)
    case invalidResponse(String)

    public var errorDescription: String? {
        switch self {
        case .invalidURL(let msg): return msg
        case .missingKey: return "请在端点设置中填写或重新保存 API Key"
        case .network(let msg): return "请求模型服务失败：\(msg)"
        case .invalidResponse(let msg): return "模型返回格式异常：\(msg)"
        }
    }
}

private final class NoRedirectDelegate: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest,
        completionHandler: @escaping (URLRequest?) -> Void
    ) {
        completionHandler(nil)
    }
}

public final class KeychainStore: @unchecked Sendable {
    private let service: String
    private let fallbackFileURL: URL?
    private var memoryCache: [String: (baseUrl: String, key: String)] = [:]
    private let lock = NSLock()

    public init(service: String = "local.livebook.mac.llm", fallbackFileURL: URL? = nil) {
        self.service = service
        self.fallbackFileURL = fallbackFileURL
    }

    private func nonInteractiveContext() -> LAContext {
        let ctx = LAContext()
        ctx.interactionNotAllowed = true
        return ctx
    }

    private func loadFallbackMap() -> [String: [String: String]] {
        guard let url = fallbackFileURL,
              let data = try? Data(contentsOf: url),
              let map = try? JSONDecoder().decode([String: [String: String]].self, from: data) else {
            return [:]
        }
        return map
    }

    private func saveFallbackMap(_ map: [String: [String: String]]) {
        guard let url = fallbackFileURL else { return }
        let dir = url.deletingLastPathComponent()
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        guard let data = try? JSONEncoder().encode(map) else { return }
        try? data.write(to: url, options: .atomic)
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
    }

    public func save(key: String, forRef keyRef: String, baseUrl: String) throws {
        lock.lock()
        memoryCache[keyRef] = (baseUrl: baseUrl, key: key)
        var map = loadFallbackMap()
        map[keyRef] = ["base": baseUrl, "key": key]
        saveFallbackMap(map)
        lock.unlock()

        let payload = try JSONSerialization.data(withJSONObject: ["base": baseUrl, "key": key])
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyRef,
            kSecUseAuthenticationContext as String: nonInteractiveContext()
        ]
        SecItemDelete(query as CFDictionary)
        var add = query
        add[kSecValueData as String] = payload
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        _ = SecItemAdd(add as CFDictionary, nil)
    }

    public func load(forRef keyRef: String, baseUrl: String) -> String? {
        lock.lock()
        if let cached = memoryCache[keyRef], cached.baseUrl == baseUrl {
            lock.unlock()
            return cached.key
        }
        let fallbackEntry = loadFallbackMap()[keyRef]
        lock.unlock()

        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyRef,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
            kSecUseAuthenticationContext as String: nonInteractiveContext()
        ]
        var found: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &found)
        if status == errSecSuccess,
           let data = found as? Data,
           let dict = try? JSONSerialization.jsonObject(with: data) as? [String: String],
           dict["base"] == baseUrl,
           let key = dict["key"], !key.isEmpty {
            lock.lock()
            memoryCache[keyRef] = (baseUrl: baseUrl, key: key)
            lock.unlock()
            return key
        }
        if let entry = fallbackEntry, entry["base"] == baseUrl, let key = entry["key"], !key.isEmpty {
            lock.lock()
            memoryCache[keyRef] = (baseUrl: baseUrl, key: key)
            lock.unlock()
            return key
        }
        return nil
    }

    public func delete(forRef keyRef: String) {
        lock.lock()
        memoryCache.removeValue(forKey: keyRef)
        var map = loadFallbackMap()
        map.removeValue(forKey: keyRef)
        saveFallbackMap(map)
        lock.unlock()
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: keyRef,
            kSecUseAuthenticationContext as String: nonInteractiveContext()
        ]
        SecItemDelete(query as CFDictionary)
    }
}

public final class LLMClient: @unchecked Sendable {
    public let keychain: KeychainStore
    private let session: URLSession

    public init(keychain: KeychainStore = KeychainStore()) {
        self.keychain = keychain
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 180
        config.timeoutIntervalForResource = 300
        self.session = URLSession(configuration: config, delegate: NoRedirectDelegate(), delegateQueue: nil)
    }

    public static func isLocalHost(_ host: String) -> Bool {
        let h = host.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "[]"))
        if h == "localhost" || h.hasSuffix(".localhost") || h.hasSuffix(".local") || h == "::1" {
            return true
        }
        let parts = h.split(separator: ".").compactMap { Int($0) }
        guard parts.count == 4, parts.allSatisfy({ (0...255).contains($0) }) else { return false }
        return parts[0] == 127
            || parts[0] == 10
            || (parts[0] == 192 && parts[1] == 168)
            || (parts[0] == 172 && (16...31).contains(parts[1]))
            || (parts[0] == 169 && parts[1] == 254)
    }

    public static func normalizeBaseURL(_ raw: String) throws -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: trimmed),
              let scheme = url.scheme?.lowercased(),
              ["http", "https"].contains(scheme),
              let host = url.host,
              url.user == nil, url.password == nil, url.query == nil, url.fragment == nil else {
            throw LLMError.invalidURL("请输入完整地址，例如 https://api.openai.com/v1 或 http://127.0.0.1:11434/v1")
        }
        if scheme == "http" && !isLocalHost(host) {
            throw LLMError.invalidURL("公网服务请使用 HTTPS，HTTP 仅用于本机或局域网网关")
        }
        var href = url.absoluteString.replacingOccurrences(of: "/+$", with: "", options: .regularExpression)
        href = href.replacingOccurrences(
            of: #"/(chat/completions|responses|models|images/generations)$"#,
            with: "",
            options: .regularExpression
        )
        return href
    }

    private func resolvedKey(for profile: LLMEndpointProfile, overrideKey: String? = nil) throws -> String {
        if let overrideKey, !overrideKey.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return overrideKey.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        if profile.noAuth { return "" }
        if let saved = keychain.load(forRef: profile.keyRef, baseUrl: profile.baseUrl), !saved.isEmpty {
            return saved
        }
        throw LLMError.missingKey
    }

    public func fetchModels(baseUrl rawBase: String, apiKey: String?, noAuth: Bool) async throws -> [RemoteModelInfo] {
        let base = try Self.normalizeBaseURL(rawBase)
        guard let url = URL(string: base + "/models") else {
            throw LLMError.invalidURL("无效的接口地址")
        }
        var req = URLRequest(url: url)
        req.httpMethod = "GET"
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        let cleanKey = (apiKey ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleanKey.isEmpty {
            req.setValue("Bearer \(cleanKey)", forHTTPHeaderField: "Authorization")
        } else if !noAuth && !Self.isLocalHost(url.host ?? "") {
            throw LLMError.missingKey
        }
        let (data, resp) = try await perform(req)
        guard (200...299).contains(resp.statusCode) else {
            throw LLMError.network(Self.errorSummary(status: resp.statusCode, data: data))
        }
        return try Self.parseModelList(data: data)
    }

    public static func parseModelList(data: Data) throws -> [RemoteModelInfo] {
        guard let root = try? JSONSerialization.jsonObject(with: data) else {
            throw LLMError.invalidResponse("模型列表不是有效 JSON")
        }
        let list: [Any]
        if let dict = root as? [String: Any] {
            list = (dict["data"] as? [Any]) ?? (dict["models"] as? [Any]) ?? []
        } else if let arr = root as? [Any] {
            list = arr
        } else {
            list = []
        }
        var seen = Set<String>()
        var models: [RemoteModelInfo] = []
        for item in list {
            if let id = item as? String, !id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, seen.insert(id).inserted {
                models.append(RemoteModelInfo(id: id, name: id, endpoints: []))
            } else if let dict = item as? [String: Any],
                      let id = dict["id"] as? String,
                      !id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                      seen.insert(id).inserted {
                let name = (dict["display_name"] as? String) ?? (dict["name"] as? String) ?? id
                let endpoints = dict["native_endpoints"] as? [String] ?? []
                models.append(RemoteModelInfo(id: id, name: name, endpoints: endpoints))
            }
        }
        guard !models.isEmpty else {
            throw LLMError.invalidResponse("服务未返回可用模型")
        }
        return models
    }

    public func complete(
        profile: LLMEndpointProfile,
        messages: [[String: String]],
        jsonMode: Bool = false,
        temperature: Double = 0.3,
        overrideKey: String? = nil
    ) async throws -> String {
        let base = try Self.normalizeBaseURL(profile.baseUrl)
        let key = try resolvedKey(for: profile, overrideKey: overrideKey)
        let path = profile.endpointProtocol == .responses ? "/responses" : "/chat/completions"
        guard let url = URL(string: base + path) else {
            throw LLMError.invalidURL("无效的请求路径")
        }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("application/json, text/event-stream", forHTTPHeaderField: "Accept")
        if !key.isEmpty {
            req.setValue("Bearer \(key)", forHTTPHeaderField: "Authorization")
        }

        let body: [String: Any]
        if profile.endpointProtocol == .responses {
            let sys = messages.filter { $0["role"] == "system" }.compactMap { $0["content"] }.joined(separator: "\n")
            let inputMsgs = messages.filter { $0["role"] != "system" }.map { msg in
                ["role": msg["role"] ?? "user", "content": msg["content"] ?? ""]
            }
            var dict: [String: Any] = [
                "model": profile.model,
                "input": inputMsgs,
                "stream": false
            ]
            if !sys.isEmpty { dict["instructions"] = sys }
            if jsonMode {
                dict["text"] = ["format": ["type": "json_object"]]
            }
            body = dict
        } else {
            var dict: [String: Any] = [
                "model": profile.model,
                "messages": messages,
                "temperature": temperature,
                "stream": false
            ]
            if jsonMode {
                dict["response_format"] = ["type": "json_object"]
            }
            body = dict
        }
        req.httpBody = try JSONSerialization.data(withJSONObject: body)

        let (data, resp) = try await perform(req)
        if !(200...299).contains(resp.statusCode) {
            // Retry without json_object constraint if provider rejects response_format/text.format
            if jsonMode && (resp.statusCode == 400 || resp.statusCode == 422) {
                return try await complete(
                    profile: profile,
                    messages: messages,
                    jsonMode: false,
                    temperature: temperature,
                    overrideKey: overrideKey
                )
            }
            throw LLMError.network(Self.errorSummary(status: resp.statusCode, data: data))
        }
        return try Self.extractTextResponse(data: data, contentType: resp.value(forHTTPHeaderField: "Content-Type") ?? "")
    }

    private func perform(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let (data, response): (Data, URLResponse)
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            throw LLMError.network(error.localizedDescription)
        }
        guard let http = response as? HTTPURLResponse else {
            throw LLMError.network("未收到有效 HTTP 响应")
        }
        return (data, http)
    }

    public static func extractTextResponse(data: Data, contentType: String) throws -> String {
        let raw = String(data: data, encoding: .utf8) ?? ""
        if contentType.lowercased().contains("text/event-stream") || raw.hasPrefix("data:") {
            var pieces: [String] = []
            var finalText = ""
            for line in raw.components(separatedBy: .newlines) {
                let trimmed = line.trimmingCharacters(in: .whitespaces)
                guard trimmed.hasPrefix("data:") else { continue }
                let payload = trimmed.dropFirst(5).trimmingCharacters(in: .whitespaces)
                if payload == "[DONE]" || payload.isEmpty { continue }
                guard let chunkData = payload.data(using: .utf8),
                      let obj = try? JSONSerialization.jsonObject(with: chunkData) as? [String: Any] else { continue }
                if let type = obj["type"] as? String {
                    if type == "response.output_text.delta", let delta = obj["delta"] as? String {
                        pieces.append(delta)
                    } else if type == "response.completed",
                              let response = obj["response"] as? [String: Any],
                              let parsed = parseResponsesObject(response), !parsed.isEmpty {
                        finalText = parsed
                    }
                } else if let choices = obj["choices"] as? [[String: Any]],
                          let first = choices.first,
                          let delta = first["delta"] as? [String: Any],
                          let content = delta["content"] as? String {
                    pieces.append(content)
                }
            }
            let merged = finalText.isEmpty ? pieces.joined() : finalText
            if !merged.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return merged }
        }

        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw LLMError.invalidResponse(String(raw.prefix(200)))
        }
        if let err = json["error"] as? [String: Any], let msg = err["message"] as? String {
            throw LLMError.network(msg)
        }
        if let choices = json["choices"] as? [[String: Any]],
           let first = choices.first,
           let message = first["message"] as? [String: Any] {
            if let content = message["content"] as? String {
                return content
            }
            if let parts = message["content"] as? [[String: Any]] {
                let txt = parts.compactMap { $0["text"] as? String }.joined()
                if !txt.isEmpty { return txt }
            }
        }
        if let respText = parseResponsesObject(json), !respText.isEmpty {
            return respText
        }
        throw LLMError.invalidResponse("响应中不包含文本内容")
    }

    private static func parseResponsesObject(_ json: [String: Any]) -> String? {
        if let outputText = json["output_text"] as? String, !outputText.isEmpty {
            return outputText
        }
        if let outputs = json["output"] as? [[String: Any]] {
            var acc: [String] = []
            for item in outputs {
                if let content = item["content"] as? [[String: Any]] {
                    for block in content {
                        if let text = block["text"] as? String {
                            acc.append(text)
                        }
                    }
                }
            }
            if !acc.isEmpty { return acc.joined() }
        }
        return nil
    }

    public static func extractJSONObject(from rawText: String) -> String? {
        var text = rawText.trimmingCharacters(in: .whitespacesAndNewlines)
        // Strip <think>...</think> blocks if model emits reasoning tags
        text = text.replacingOccurrences(of: #"<think>[\s\S]*?</think>"#, with: "", options: .regularExpression)
        // Strip markdown ```json ... ``` fences
        if let startFence = text.range(of: "```json", options: .caseInsensitive) ?? text.range(of: "```") {
            let after = text[startFence.upperBound...]
            if let endFence = after.range(of: "```") {
                text = String(after[..<endFence.lowerBound])
            }
        }
        guard let firstBrace = text.firstIndex(of: "{") else { return nil }
        var depth = 0
        var inString = false
        var escaped = false
        var endIndex: String.Index?
        var idx = firstBrace
        while idx < text.endIndex {
            let ch = text[idx]
            if escaped {
                escaped = false
            } else if ch == "\\" && inString {
                escaped = true
            } else if ch == "\"" {
                inString.toggle()
            } else if !inString {
                if ch == "{" { depth += 1 }
                else if ch == "}" {
                    depth -= 1
                    if depth == 0 {
                        endIndex = idx
                        break
                    }
                }
            }
            idx = text.index(after: idx)
        }
        guard let endIndex else { return nil }
        return String(text[firstBrace...endIndex])
    }

    private static func errorSummary(status: Int, data: Data) -> String {
        if let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let err = json["error"] as? [String: Any],
           let msg = err["message"] as? String {
            return "HTTP \(status)：\(msg)"
        }
        let txt = String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return txt.isEmpty ? "HTTP \(status)" : "HTTP \(status)：\(txt.prefix(180))"
    }
}
