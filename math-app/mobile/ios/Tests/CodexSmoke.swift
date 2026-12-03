// macOS regression with the production iOS runtime sources and bundled resources.
import Foundation

@main struct CodexSmoke {
    @MainActor static func main() async {
        do {
            var checks: [String] = []
            func check(_ condition: Bool, _ name: String) throws {
                guard condition else { throw FAError("Failed: " + name) }; checks.append(name)
            }
            let secret = "sk-secret-fixture-123456789"
            let failure = try JSONSerialization.data(withJSONObject: ["error": ["message": "Invalid input. Bearer " + secret, "code": "invalid_request", "param": "input[0].content"]])
            let detail = TutorBridge.serviceError(status: 400, data: failure, key: secret)
            try check(detail.contains("invalid_request") && detail.contains("input[0].content") && !detail.contains(secret), "service-error-explanation-and-key-redaction")
            try check(TutorBridge.serviceError(status: 502, data: Data("<html>Bad gateway</html>".utf8)) == "模型服务 HTTP 502", "html-error-fallback")
            let image = Data([137,80,78,71,13,10,26,10,0])
            let messages: [JSONValue] = [["role": "system", "content": "数学助教"],
                ["role": "user", "content": [["type": "text", "text": "解释原页"],
                 ["type": "image_url", "image_url": ["url": .string("data:image/png;base64," + image.base64EncodedString())]]]]]
            let prepared = try CodexCodec.prepare(messages)
            try check(prepared.images.count == 1 && prepared.images[0].data == image, "exact-image-bytes")
            try check(prepared.messages[1]["content"].string.contains("附图 1") && !prepared.messages[1]["content"].string.contains("base64"), "image-associated-with-question-not-base64-text")
            let work = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
            let runtime = EmbeddedCodex(base: work)
            try check(EmbeddedCodex.available, "native-runtime-available")
            let version = try await runtime.version()
            try check(version == "codex-cli 0.130.0", "genuine-codex-executable-version")
            var report: [String: Any] = ["checks": checks, "version": version, "platform": "macOS native runtime"]
            if CommandLine.arguments.contains("--live") {
                let config = try JSONValue(data: Data(contentsOf: URL(fileURLWithPath: "/Users/tim/.config/magpie/providers.json")))
                guard let provider = config["providers"].array.first(where: { $0["id"] == "xingchiapi" }), !provider["key"].string.isEmpty else { throw FAError("Missing existing service credential") }
                let answer = try await runtime.complete(endpoint: URL(string: "https://api.xingchiapi.com/v1")!,
                    key: provider["key"].string, model: "gpt-6.1-sol", effort: "low",
                    messages: [["role":"system","content":"你是数学助教。请用简体中文简短回答。"],
                               ["role":"user","content":"1+1等于多少？只回答数字。"]], tools: [])
                let value = try JSONValue(json: answer)
                try check(value["content"].string.contains("2") && value["tool_calls"].array.isEmpty, "xingchi-gpt-6.1-sol-genuine-cli-live-answer")
                report["checks"] = checks; report["liveAnswer"] = value["content"].string
                if CommandLine.arguments.contains("--live-image") {
                    let page = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2]))
                    let imageTurn: JSONValue = ["role":"user","content":[
                        ["type":"text","text":"请看附图中基本技能第3题，哪些图像可表示函数？请在 content 中只给出选项字母。"],
                        ["type":"image_url","image_url":["url":.string("data:image/webp;base64," + page.base64EncodedString())]]]]
                    let imageAnswer = try await runtime.complete(endpoint: URL(string: "https://api.xingchiapi.com/v1")!,
                        key: provider["key"].string, model: "gpt-6.1-sol", effort: "low",
                        messages: [["role":"system","content":"你是数学助教，请依据实际原页图片回答。"],imageTurn], tools: [])
                    let imageValue = try JSONValue(json: imageAnswer)
                    let content = imageValue["content"].string
                    try check(content.contains("C") && content.contains("D") && !content.contains("A") && !content.contains("B"), "xingchi-gpt-6.1-sol-genuine-cli-page-image-answer")
                    report["checks"] = checks; report["liveImageAnswer"] = content
                }
            }
            print(String(decoding: try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted,.sortedKeys]), as: UTF8.self))
        } catch { fputs(error.localizedDescription + "\n", stderr); exit(1) }
    }
}
