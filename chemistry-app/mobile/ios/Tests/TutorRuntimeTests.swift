import XCTest
import UIKit
import WebKit
@testable import Chemistry

@MainActor final class TutorRuntimeTests: XCTestCase {
    func testGatewayErrorsExplainCauseAndHideCredentials() {
        let secret = "private-test-credential"
        let data = Data("""
        {"error":{"message":"Unsupported value Bearer other-test-credential private-test-credential sk-example123456","code":"invalid_request","param":"input"}}
        """.utf8)
        let message = TutorBridge.serviceError(status: 400, data: data, key: secret)
        XCTAssertTrue(message.contains("HTTP 400"))
        XCTAssertTrue(message.contains("invalid_request"))
        XCTAssertTrue(message.contains("参数：input"))
        for value in [secret, "other-test-credential", "sk-example123456"] { XCTAssertFalse(message.contains(value)) }
        XCTAssertEqual(TutorBridge.serviceError(status: 502, data: Data("<html>bad gateway</html>".utf8)), "模型服务 HTTP 502")
        XCTAssertEqual(TutorBridge.serviceError(status: 500, data: Data(repeating: 32, count: 65_537)), "模型服务 HTTP 500")
    }

    func testBundledVersion() async throws {
        let version = try await EmbeddedCodex.shared.version()
        XCTAssertEqual(version, "codex-cli 0.130.0")
    }

    func testQuestionContextAndInstalledVersion() async throws {
        func findWebView(_ view: UIView) -> WKWebView? {
            if let web = view as? WKWebView { return web }
            return view.subviews.compactMap { findWebView($0) }.first
        }
        var web: WKWebView?
        for _ in 0..<100 {
            web = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
                .flatMap(\.windows).compactMap { findWebView($0) }.first
            if let web, (try? await web.evaluateJavaScript("typeof AppInfo")) as? String == "object" { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        let view = try XCTUnwrap(web)
        let result = try await view.callAsyncJavaScript("""
          startCategory(byId.get('01-01'));
          document.querySelector('.tutor-help').click();
          const first = document.querySelector('.tutor-context').textContent;
          const draft = document.querySelector('#tutor-question').value;
          document.querySelector('[data-tutor=back]').click();
          moveCard(1);
          document.querySelector('.tutor-help').click();
          const second = document.querySelector('.tutor-context').textContent;
          const nextDraft = document.querySelector('#tutor-question').value;
          const version = await TutorTransport.appInfo();
          await AppInfo.load();
          AppInfo.open();
          return {first, draft, second, nextDraft, version, about:document.querySelector('.app-info').textContent};
        """, arguments: [:], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: Any])
        let first = try XCTUnwrap(values["first"] as? String)
        for expected in ["01-01", "CO 和 Al₂O₃", "CO 是不成盐氧化物", "12–14"] { XCTAssertTrue(first.contains(expected), first) }
        XCTAssertTrue((values["draft"] as? String)?.contains("01-01") == true)
        let second = try XCTUnwrap(values["second"] as? String)
        XCTAssertTrue(second.contains("01-02"))
        XCTAssertTrue(second.contains("20 nm"))
        XCTAssertFalse(second.contains("CO 和 Al₂O₃"))
        XCTAssertTrue((values["nextDraft"] as? String)?.contains("01-02") == true)
        let version = try XCTUnwrap(values["version"] as? [String: String])
        XCTAssertEqual(version["version"], Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String)
        XCTAssertEqual(version["build"], Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String)
        XCTAssertEqual(version["platform"], "iOS")
        XCTAssertTrue((values["about"] as? String)?.contains("iOS") == true)
    }

    func testHomeNavigationLayout() async throws {
        func findWebView(_ view: UIView) -> WKWebView? {
            if let web = view as? WKWebView { return web }
            return view.subviews.compactMap { findWebView($0) }.first
        }
        var web: WKWebView?
        for _ in 0..<100 {
            web = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
                .flatMap(\.windows).compactMap { findWebView($0) }.first
            if let web, (try? await web.evaluateJavaScript("typeof AppInfo")) as? String == "object" { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        let view = try XCTUnwrap(web)
        let window = try XCTUnwrap(view.window)
        for _ in 0..<100 {
            if window.windowScene?.activationState == .foregroundActive && !view.isLoading { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertEqual(window.windowScene?.activationState, .foregroundActive)
        let frame = view.convert(view.bounds, to: window)
        XCTAssertEqual(frame.maxY, window.bounds.maxY, accuracy: 1, "WebView should extend to the bottom edge")
        let result = try await view.callAsyncJavaScript("""
          await AppInfo.load(); home();
          await document.fonts.ready;
          await Promise.all([...document.images].map(image => image.decode().catch(() => {})));
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const rect = element => element.getBoundingClientRect();
          const nav = document.querySelector('nav');
          const avatar = document.querySelector('.tutor-tab-avatar');
          return {help:document.querySelectorAll('.tutor-help').length,
            protrusion:rect(nav).top-rect(avatar).top,
            bottom:rect(nav).bottom,height:innerHeight,
            padding:parseFloat(getComputedStyle(nav).paddingBottom),
            version:document.querySelector('[data-app-version]').textContent};
        """, arguments: [:], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: Any])
        XCTAssertEqual(values["help"] as? Int, 0)
        XCTAssertGreaterThan(try XCTUnwrap(values["protrusion"] as? Double), 8)
        XCTAssertEqual(try XCTUnwrap(values["bottom"] as? Double), try XCTUnwrap(values["height"] as? Double), accuracy: 1)
        XCTAssertEqual(try XCTUnwrap(values["padding"] as? Double), max(4, Double(window.safeAreaInsets.bottom)), accuracy: 1)
        print("Home layout:", values, "WebView frame:", frame, "Window:", window.bounds)
        let screenshot = try await view.takeSnapshot(configuration: nil)
        let attachment = XCTAttachment(image: screenshot)
        attachment.name = "iPhone-home-final"
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    // The optional test profile is supplied at test time and removed before inference.
    // The app's saved model groups and the student's chat history stay untouched.
    func testLiveCardAndFollowUp() async throws {
        let profileFile = FileManager.default.temporaryDirectory.appendingPathComponent("tutor-test-profile.json")
        guard FileManager.default.fileExists(atPath: profileFile.path) else {
            throw XCTSkip("需要本次真机测试的临时模型配置")
        }
        let data = try Data(contentsOf: profileFile)
        try FileManager.default.removeItem(at: profileFile)
        let profile = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: String])
        func findWebView(_ view: UIView) -> WKWebView? {
            if let web = view as? WKWebView { return web }
            for child in view.subviews { if let web = findWebView(child) { return web } }
            return nil
        }
        var web: WKWebView?
        for _ in 0..<100 {
            web = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
                .flatMap(\.windows).compactMap { findWebView($0) }.first
            if let web, (try? await web.evaluateJavaScript("typeof TutorModel")) as? String == "object" { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        let view = try XCTUnwrap(web)
        let result = try await view.callAsyncJavaScript("""
          if (!await TutorTransport.cliAvailable()) throw Error("本机 CLI 不可用");
          const ref = TutorTransport.uid();
          const config = {id:ref, keyRef:ref, protocol:"codex_cli", baseUrl:profile.baseUrl, model:profile.model, effort:"low"};
          await TutorTransport.saveKey(config, profile.key);
          try {
            const turns = [{role:"user",content:"请用 read_card 读取 01-01，说明 CO 和氧化铝的分类并引用对应课件标题和页码。"}];
            const cache = new Map();
            const ask = () => TutorModel.run(config, turns, "", cache, new AbortController().signal);
            const answer = await ask();
            turns.push({role:"assistant",content:answer},{role:"user",content:"刚才哪种物质能分别与强酸和强碱反应？只答物质名称。"});
            const follow = await ask();
            return {card:cache.has(JSON.stringify(["read_card","01-01"])), answer, follow};
          } finally { await TutorTransport.deleteKey(config) }
        """, arguments: ["profile":profile], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: Any])
        XCTAssertEqual(values["card"] as? Bool, true)
        let answer = try XCTUnwrap(values["answer"] as? String)
        for expected in ["12", "14", "两性", "物质的分类"] { XCTAssertTrue(answer.contains(expected), answer) }
        let follow = try XCTUnwrap(values["follow"] as? String)
        XCTAssertTrue(["氧化铝", "Al₂O₃", "Al2O3"].contains(where: follow.contains), follow)
    }
}
