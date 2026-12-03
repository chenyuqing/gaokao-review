import XCTest
import UIKit
import WebKit
@testable import MathReview

@MainActor final class MathRuntimeTests: XCTestCase {
    private func webView() async throws -> WKWebView {
        func find(_ view: UIView) -> WKWebView? {
            if let web = view as? WKWebView { return web }
            return view.subviews.compactMap { find($0) }.first
        }
        for _ in 0..<150 {
            let web = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
                .flatMap(\.windows).compactMap { find($0) }.first
            if let web, (try? await web.evaluateJavaScript("typeof MathTutorModel")) as? String == "object" { return web }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        throw FAError("数学页面未完成加载")
    }

    func testGenuineBundledCLI() async throws {
        let version = try await EmbeddedCodex.shared.version()
        XCTAssertEqual(version, "codex-cli 0.130.0")
    }

    func testGatewayErrorsAndImageBinding() throws {
        let secret = "private-fixture-credential"
        let data = Data("{\"error\":{\"message\":\"Invalid input Bearer private-fixture-credential\",\"code\":\"invalid_request\",\"param\":\"input\"}}".utf8)
        let message = TutorBridge.serviceError(status: 400, data: data, key: secret)
        XCTAssertTrue(message.contains("invalid_request")); XCTAssertTrue(message.contains("参数：input"))
        XCTAssertFalse(message.contains(secret))
        let root = try XCTUnwrap(Bundle.main.resourceURL?.appendingPathComponent("Web"))
        let page = try Data(contentsOf: root.appendingPathComponent("book/innovation/pages/022.webp"))
        let turn: JSONValue = ["role":"user","content":[["type":"text","text":"解释图像"],
            ["type":"image_url","image_url":["url":.string("data:image/webp;base64," + page.base64EncodedString())]]]]
        let prepared = try CodexCodec.prepare([turn])
        XCTAssertEqual(prepared.images.first?.data, page)
        XCTAssertTrue(prepared.messages[0]["content"].string.contains("附图 1"))
    }

    func testNativeVersionAndOfflineTypeset() async throws {
        let web = try await webView()
        let result = try await web.callAsyncJavaScript("""
          const app = await TutorTransport.appInfo();
          const cli = await TutorTransport.cliAvailable();
          const page = await BookText.load('main', 7);
          const response = await fetch(BookTextIndex.pages.main[7].path);
          return {app, cli, loaded:!!page.markdown, status:response.status};
        """, arguments: [:], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: Any])
        let app = try XCTUnwrap(values["app"] as? [String: String])
        XCTAssertEqual(app["version"], "0.3.4"); XCTAssertEqual(app["build"], "2")
        XCTAssertEqual(values["cli"] as? Bool, true)
        XCTAssertEqual(values["loaded"] as? Bool, true)
        XCTAssertEqual(values["status"] as? Int, 200)
    }

    // An optional temporary profile is deleted before inference. User settings stay intact.
    func testLivePageImageAndFollowUp() async throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("math-test-profile.json")
        guard FileManager.default.fileExists(atPath: file.path) else { throw XCTSkip("需要临时联网测试配置") }
        let data = try Data(contentsOf: file)
        try FileManager.default.removeItem(at: file)
        let profile = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: String])
        let web = try await webView()
        let result = try await web.callAsyncJavaScript("""
          const ref = TutorTransport.uid();
          const config = {id:ref,keyRef:ref,protocol:'codex_cli',baseUrl:profile.baseUrl,
            model:profile.model,effort:'low',persona:'gentle'};
          await TutorTransport.saveKey(config, profile.key);
          try {
            const turns = [{role:'user',content:'请看附图中基本技能第3题，哪些图像可表示函数？这次只回答选项字母。',
              image:{src:'book/innovation/pages/022.webp'}}];
            const ask = () => MathTutorModel.run(config,turns,'',new AbortController().signal);
            const answer = await ask();
            turns.push({role:'assistant',content:answer},{role:'user',content:'同一题的A图像为什么不行？请根据刚才的图片用一句话说明。'});
            const follow = await ask();
            return {answer,follow};
          } finally { await TutorTransport.deleteKey(config) }
        """, arguments: ["profile":profile], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: String])
        let answer = try XCTUnwrap(values["answer"])
        XCTAssertTrue(answer.contains("C") && answer.contains("D"), answer)
        let follow = try XCTUnwrap(values["follow"])
        XCTAssertTrue(["两个","两点","两处","不唯一","不止一个","多个"].contains(where: follow.contains), follow)
        print("Live image answer:", answer, "Follow-up:", follow)
    }
}
