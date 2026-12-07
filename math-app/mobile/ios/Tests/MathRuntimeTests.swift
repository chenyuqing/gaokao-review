import XCTest
import UIKit
import WebKit
@testable import MathReview

@MainActor final class MathRuntimeTests: XCTestCase {
    // Runs the shipped pages in an isolated store so a device check cannot alter learning history.
    func testReviewedLearningMapsOffline() async throws {
        let root = try XCTUnwrap(Bundle.main.resourceURL?.appendingPathComponent("Web"))
        XCTAssertEqual(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String, "0.11.0")
        XCTAssertEqual(Bundle.main.infoDictionary?["CFBundleVersion"] as? String, "14")
        let main = try await webView()
        let original = try await main.evaluateJavaScript("JSON.stringify(JSON.parse(localStorage.getItem('gaokao-math-progress-v2')||'{}').learning||{})") as? String
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.setURLSchemeHandler(LocalCourseware(root: root), forURLScheme: LocalCourseware.scheme)
        let window = try XCTUnwrap(main.window)
        let isolated = WKWebView(frame: window.bounds, configuration: config)
        window.addSubview(isolated)
        defer { isolated.removeFromSuperview() }
        isolated.load(URLRequest(url: LocalCourseware.start))
        var ready = false
        for _ in 0..<200 {
            if (try? await isolated.evaluateJavaScript("typeof MathLearningMaps==='object' && !!document.querySelector('[data-route=map]')")) as? Bool == true { ready = true; break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertTrue(ready)
        print("Knowledge smoke: isolated page ready")
        let result = try await isolated.callAsyncJavaScript("""
          const click=s=>{const e=document.querySelector(s);if(!e)throw Error('Missing '+s);e.click();};
          const select=id=>{const e=document.querySelector('#atlas-map-select');e.value=id;e.dispatchEvent(new Event('change',{bubbles:true}));};
          click('[data-route="map"]');click('[data-action="learn-graph"]');
          const before=JSON.parse(localStorage.getItem('gaokao-math-progress-v2')).learning.events.length;
          const maps=MathLearningMaps.maps.length;
          const unchanged=JSON.parse(localStorage.getItem('gaokao-math-progress-v2')).learning.events.length===before;
          select('07');click('.atlas-node-list [data-id="map-07-amgm"]');window.scrollTo(0,0);
          return {maps,unchanged,positions:Object.keys(MathLearningMaps.byNode).length,fit:document.documentElement.scrollWidth<=innerWidth+1};
        """, arguments: [:], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: Any])
        XCTAssertEqual(values["maps"] as? Int, 12)
        print("Knowledge smoke: initial map rendered")
        for mapID in ["00", "01", "02", "03a", "03b", "04a", "04b", "05a", "05b", "05c", "06", "07"] {
            _ = try await isolated.evaluateJavaScript("{const e=document.querySelector('#atlas-map-select');e.value='\(mapID)';e.dispatchEvent(new Event('change',{bubbles:true}));}")
            var decoded = false
            for _ in 0..<100 {
                if (try? await isolated.evaluateJavaScript("document.querySelector('.atlas-image').complete && document.querySelector('.atlas-image').naturalWidth===1792")) as? Bool == true { decoded = true; break }
                try await Task.sleep(nanoseconds: 50_000_000)
            }
            XCTAssertTrue(decoded, mapID + " must decode from the bundle")
        }
        _ = try await isolated.evaluateJavaScript("document.querySelector('.atlas-node-list [data-id=\"map-07-amgm\"]').click()")
        print("Knowledge smoke: 12 bundled images decoded")
        XCTAssertEqual(values["positions"] as? Int, 99)
        XCTAssertEqual(values["unchanged"] as? Bool, true)
        XCTAssertEqual(values["fit"] as? Bool, true)
        try await Task.sleep(nanoseconds: 300_000_000)
        let mapShot = XCTAttachment(image: try await isolated.takeSnapshot(configuration: nil))
        mapShot.name = "ios-learning-map-07"
        mapShot.lifetime = .keepAlways
        add(mapShot)
        print("Knowledge smoke: map screenshot captured")
        let example = try await isolated.callAsyncJavaScript("""
          document.querySelector('[data-action="atlas-example"][data-id="worked-amgm-01"]').click();
          const read=()=>JSON.parse(localStorage.getItem('gaokao-math-progress-v2')).learning;
          const before=read().events.length;
          document.querySelector('[data-action="atlas-reveal"]').click();
          const exposure=read().events.length>before;
          document.querySelector('.atlas-step-node').click();
          const highlighted=document.querySelectorAll('.atlas-hotspot.step-linked').length>0;
          document.querySelector('[data-action="atlas-resume-example"]').click();
          const restored=document.querySelectorAll('.atlas-step').length===1;
          window.scrollTo(0,0);
          return {exposure,highlighted,restored,noMathErrors:!document.querySelector('.katex-error')};
        """, arguments: [:], in: nil, contentWorld: .page)
        let e = try XCTUnwrap(example as? [String: Bool])
        for key in ["exposure", "highlighted", "restored", "noMathErrors"] { XCTAssertEqual(e[key], true, key) }
        try await Task.sleep(nanoseconds: 300_000_000)
        let exampleShot = XCTAttachment(image: try await isolated.takeSnapshot(configuration: nil))
        exampleShot.name = "ios-learning-map-worked-example"
        exampleShot.lifetime = .keepAlways
        add(exampleShot)
        print("Knowledge smoke: example checks finished")
        let knowledge = try await isolated.callAsyncJavaScript("""
          const click=s=>{const e=document.querySelector(s);if(!e)throw Error('Missing '+s);e.click();};
          const read=()=>JSON.parse(localStorage.getItem('gaokao-math-progress-v2')).learning;
          click('[data-route="map"]');if(document.querySelector('[data-action="atlas-close-example"]'))click('[data-action="atlas-close-example"]');click('[data-action="learn-tree"]');
          const count=document.querySelectorAll('.knowledge-concept').length;
          const before=read().events.filter(e=>e.type==='answer').length;
          let lessons=0;
          for(const id of ['unit-circle','parabola','fixed-geometry']){
            click('.knowledge-concept [data-id="'+id+'"]');
            const n=MathKnowledge.byId[id];
            if(!document.querySelector('.knowledge-explain').textContent.includes(n.definition))throw Error('Wrong lesson '+id);
            click('[data-action="knowledge-reveal"]');
            click('[data-action="knowledge-option"][data-index="'+n.quiz.answer+'"]');click('[data-action="knowledge-submit"]');
            if(document.querySelector('.learning-feedback.correct')&&!document.querySelector('.katex-error'))lessons++;
            click('.back-button');
          }
          const noFakeMastery=read().events.filter(e=>e.type==='answer').length===before;
          click('[data-action="learn-graph"]');
          const unit=Object.values(MathLearningMaps.byNode).find(n=>n.conceptId==='unit-circle');
          const select=document.querySelector('#atlas-map-select');select.value=unit.mapId;select.dispatchEvent(new Event('change',{bubbles:true}));
          click('.atlas-node-list [data-id="'+unit.id+'"]');click('.knowledge-map-entry [data-action="knowledge-open"]');
          const sameLesson=read().knowledge.id==='unit-circle';click('.back-button');
          const returned=read().atlas.nodeId===unit.id&&document.querySelector('#screen').dataset.route==='map';
          click('.knowledge-map-entry [data-action="knowledge-open"]');window.scrollTo(0,0);
          return {count,lessons,noFakeMastery,sameLesson,returned,fit:document.documentElement.scrollWidth<=innerWidth+1};
        """, arguments: [:], in: nil, contentWorld: .page)
        print("Knowledge smoke: concept checks finished")
        let k = try XCTUnwrap(knowledge as? [String: Any])
        XCTAssertEqual(k["count"] as? Int, 84)
        XCTAssertEqual(k["lessons"] as? Int, 3)
        for key in ["noFakeMastery", "sameLesson", "returned", "fit"] { XCTAssertEqual(k[key] as? Bool, true, key) }
        try await Task.sleep(nanoseconds: 300_000_000)
        let knowledgeShot = XCTAttachment(image: try await isolated.takeSnapshot(configuration: nil))
        knowledgeShot.name = "ios-knowledge-unit-circle"
        knowledgeShot.lifetime = .keepAlways
        add(knowledgeShot)
        let after = try await main.evaluateJavaScript("JSON.stringify(JSON.parse(localStorage.getItem('gaokao-math-progress-v2')||'{}').learning||{})") as? String
        XCTAssertEqual(after, original, "Isolated map checks must not change the student's learning data")
    }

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

    func testLargeStreamingResponseAndInvalidPayloads() throws {
        let stream = String(repeating: ": keep-alive\n\n", count: 330_000)
            + "data: {\"type\":\"response.completed\",\"response\":{\"status\":\"completed\",\"output_text\":\"ok\"}}\n\n"
        let bytes = Data(stream.utf8)
        XCTAssertGreaterThan(bytes.count, 4_194_304)
        let accepted = try TutorBridge.inferenceResponse(data: bytes, mimeType: "text/event-stream; charset=utf-8")
        XCTAssertEqual(accepted["format"], "sse")
        XCTAssertEqual(accepted["raw"], stream)
        XCTAssertThrowsError(try TutorBridge.inferenceResponse(data: bytes, mimeType: "application/json"))
        XCTAssertThrowsError(try TutorBridge.inferenceResponse(data: Data(repeating: 32, count: 33_554_433), mimeType: "text/event-stream"))
        XCTAssertThrowsError(try TutorBridge.inferenceResponse(data: Data([0xff, 0xfe]), mimeType: "application/json"))
        XCTAssertThrowsError(try TutorBridge.inferenceResponse(data: Data(), mimeType: "application/json"))
        XCTAssertThrowsError(try TutorBridge.inferenceResponse(data: nil, mimeType: nil))
        XCTAssertEqual(try TutorBridge.inferenceResponse(data: Data("{}".utf8), mimeType: "application/json")["format"], "json")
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
        XCTAssertEqual(app["version"], "0.6.0"); XCTAssertEqual(app["build"], "6")
        XCTAssertEqual(values["cli"] as? Bool, true)
        XCTAssertEqual(values["loaded"] as? Bool, true)
        XCTAssertEqual(values["status"] as? Int, 200)
    }

    // Uses the already selected profile through the production bridge. No key leaves Keychain.
    // A generated paper is useful user content and is intentionally saved, without starting its timer.
    func testLiveMockGenerationAndGrading() async throws {
        executionTimeAllowance = 1800
        let web = try await webView()
        // Consumed once; ordinary test runs must never submit a user's active exam.
        let authorization = FileManager.default.temporaryDirectory.appendingPathComponent("math-authorized-submit-once.txt")
        let maySubmit = (try? String(contentsOf: authorization, encoding: .utf8)) == "submit-current-mock-once"
        if FileManager.default.fileExists(atPath: authorization.path) { try FileManager.default.removeItem(at: authorization) }
        let prepared = try await web.callAsyncJavaScript("""
          const saved = JSON.parse(localStorage.getItem('gaokao-math-progress-v2') || '{}');
          if (saved.activeExam && !saved.activeExam.submittedAt) return {skip:'已有正在计时的练习考试'};
          if (saved.mock?.active && !saved.mock.active.submittedAt) {
            if (!maySubmit) return {skip:'已有正在计时的考试'};
            document.querySelector('[data-action="mock-confirm"]')?.click();
            const submit = document.querySelector('[data-action="mock-submit"]');
            if (!submit) return {skip:'无法找到当前考试的交卷按钮'};
            submit.click();
          }
          try { MathTutor.taskRunner(); } catch(e) { return {skip:e.message}; }
          document.querySelector('[data-route="today"]').click();
          document.querySelector('[data-action="go-mock"]').click();
          document.querySelector('[data-action="mock-lobby"]')?.click();
          if (saved.mock?.ready?.questions?.length === 19) return {ready:true};
          document.querySelector('[data-action="mock-generate"]').click();
          return {started:true};
        """, arguments: ["maySubmit": maySubmit], in: nil, contentWorld: .page)
        let preparation = try XCTUnwrap(prepared as? [String: Any])
        if let reason = preparation["skip"] as? String { throw XCTSkip(reason) }
        var finished = false
        var lastCount = -1
        for _ in 0..<420 {
            try await Task.sleep(nanoseconds: 4_000_000_000)
            let value = try await web.callAsyncJavaScript("""
              const data=JSON.parse(localStorage.getItem('gaokao-math-progress-v2')||'{}');
              return {count:data.mock?.draft?.questions?.length||0,
                busy:document.querySelector('[data-action="mock-generate"]')?.disabled ?? true,
                ready:data.mock?.ready?.questions?.length||0,
                error:document.querySelector('.mock-error')?.textContent||''};
            """, arguments: [:], in: nil, contentWorld: .page)
            let info = try XCTUnwrap(value as? [String: Any])
            let count = info["count"] as? Int ?? 0
            if count != lastCount { print("Mock generation progress:", count, "/ 19"); lastCount = count }
            if info["ready"] as? Int == 19 { finished = true; break }
            if info["busy"] as? Bool == false {
                XCTAssertEqual(info["error"] as? String, "", "Live generation failed")
                XCTAssertEqual(info["ready"] as? Int, 19)
                finished = true
                break
            }
        }
        XCTAssertTrue(finished, "整卷生成未完成")
        guard lastCount == 19 else { return }
        try await verifyLiveMockGrading(web)
        let screenshot = XCTAttachment(image: try await web.takeSnapshot(configuration: nil))
        screenshot.name = "mock-paper-ready-iphone"
        screenshot.lifetime = .keepAlways
        add(screenshot)
    }

    func testLiveMockGradingWithoutChangingUserExam() async throws {
        executionTimeAllowance = 600
        try await verifyLiveMockGrading(webView())
    }

    func testSavedMockReadyButtonVisible() async throws {
        let web = try await webView()
        let value = try await web.callAsyncJavaScript("""
          const saved=JSON.parse(localStorage.getItem('gaokao-math-progress-v2')||'{}');
          if(saved.mock?.active&&!saved.mock.active.submittedAt) return {skip:'已有正在计时的考试'};
          if(saved.mock?.ready?.questions?.length!==19) return {skip:'尚无已生成整卷'};
          document.querySelector('[data-route="today"]').click();
          document.querySelector('[data-action="go-mock"]').click();
          document.querySelector('[data-action="mock-lobby"]')?.click();
          window.scrollTo(0,0);
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          const button=document.querySelector('[data-action="mock-start"]'),rect=button?.getBoundingClientRect();
          return {visible:!!rect&&rect.top>=0&&rect.bottom<innerHeight-100,
            ready:document.querySelector('.mock-ready')?.textContent.includes('已完成19/19题')};
        """, arguments: [:], in: nil, contentWorld: .page)
        let result = try XCTUnwrap(value as? [String: Any])
        if let reason = result["skip"] as? String { throw XCTSkip(reason) }
        XCTAssertEqual(result["visible"] as? Bool, true)
        XCTAssertEqual(result["ready"] as? Bool, true)
        let screenshot = XCTAttachment(image: try await web.takeSnapshot(configuration: nil))
        screenshot.name = "mock-paper-ready-top-iphone"
        screenshot.lifetime = .keepAlways
        add(screenshot)
    }

    private func verifyLiveMockGrading(_ web: WKWebView) async throws {
        let result = try await web.callAsyncJavaScript("""
          const M=MathMock,s=M.fresh(),a=M.start(s,MathMockPaper);
          const answer='c²=9+25−2×3×5×1/2=19，所以c=√19。面积S=1/2×3×5×√3/2=15√3/4。cos A=(25+19−9)/(10√19)=7/(2√19)。';
          M.setAnswer(a,15,answer);M.submit(s);
          const q=a.paper.questions[14],task=MathTutor.taskRunner();
          const raw=await task.run(M.gradingPrompt(a,[q]),new AbortController().signal);
          M.applyGrades(a,raw,[15]);
          return {score:a.grades[15].score,kind:a.grades[15].kind,steps:a.grades[15].steps.length,pending:M.pending(a).length};
        """, arguments: [:], in: nil, contentWorld: .page)
        let graded = try XCTUnwrap(result as? [String: Any])
        XCTAssertEqual(graded["score"] as? Int, 13)
        XCTAssertEqual(graded["kind"] as? String, "ai")
        XCTAssertEqual(graded["steps"] as? Int, 3)
        XCTAssertEqual(graded["pending"] as? Int, 0)
        print("Live mock grading:", graded)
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
