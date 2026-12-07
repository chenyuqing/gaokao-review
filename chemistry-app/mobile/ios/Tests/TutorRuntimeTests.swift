import XCTest
import UIKit
import WebKit
@testable import Chemistry

@MainActor final class TutorRuntimeTests: XCTestCase {
    // Bundled content is exercised in an ephemeral WebView; no student's records are edited.
    func testStudyMapsAndLessonsOffline() async throws {
        func find(_ view: UIView) -> WKWebView? {
            if let web = view as? WKWebView { return web }
            return view.subviews.compactMap { find($0) }.first
        }
        var appView: WKWebView?
        for _ in 0..<150 {
            appView = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows).compactMap { find($0) }.first
            if let appView, (try? await appView.evaluateJavaScript("typeof ChemStudy")) as? String == "object" { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        let main = try XCTUnwrap(appView)
        let storageScript = "JSON.stringify(Object.keys(localStorage).filter(k=>k==='chem-study-v1'||k.startsWith('chem-curve-')||k.startsWith('chem.study.')||k.startsWith('chem.retrieval')).sort().map(k=>[k,localStorage.getItem(k)]))"
        let before = try await main.evaluateJavaScript(storageScript) as? String
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let root = Bundle.main.bundleURL.appendingPathComponent("互动复习")
        config.setURLSchemeHandler(LocalCourseware(root: root), forURLScheme: LocalCourseware.scheme)
        let window = try XCTUnwrap(main.window)
        let isolated = WKWebView(frame: window.bounds, configuration: config)
        window.addSubview(isolated)
        defer { isolated.removeFromSuperview() }
        isolated.load(URLRequest(url: LocalCourseware.start))
        var ready = false
        for _ in 0..<200 {
            if (try? await isolated.evaluateJavaScript("typeof ChemStudy==='object' && !!document.querySelector('nav button')")) as? Bool == true { ready = true; break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertTrue(ready)
        let result = try await isolated.callAsyncJavaScript(#"""
        const checks=[],failures=[];
        const assert=(ok,name)=>{checks.push(name);if(!ok)throw Error(name);};
        const click=selector=>{const e=document.querySelector(selector);assert(!!e,'found '+selector);e.click();};
        const select=(selector,value)=>{const e=document.querySelector(selector);e.value=value;e.dispatchEvent(new Event('change',{bubbles:true}));};
        try{
         for(let i=0;i<100&&(!section||typeof ChemStudy==='undefined');i++)await new Promise(r=>setTimeout(r,25));
         const oldRatings=localStorage.getItem('chem-study-v1'),eventsBefore=ChemRetrieval.load().events.length;
         home();click('[data-study="enter"][data-lane="catalogue"]');select('#chem-study-group','all');const search=document.querySelector('#chem-study-search');search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));
         assert(document.querySelectorAll('.chem-lesson-row').length===144,'144 concepts present');
         for(const l of ChemStudyData.lessons){
          click(`[data-study="lesson"][data-id="${l.id}"]`);assert(document.querySelector('h1').textContent===l.title,'lesson '+l.id);assert(document.querySelector('.chem-example').textContent.includes(l.example.prompt),'example '+l.id);assert(document.querySelector('.chem-boundary').textContent.includes(l.boundary),'boundary '+l.id);assert(document.querySelectorAll('.chem-choice').length===3,'quiz '+l.id);assert(document.documentElement.scrollWidth<=innerWidth+1,'layout '+l.id);click('[data-study="back"]');
         }
         click('[data-study="lane"][data-lane="maps"]');
         for(const m of ChemStudyData.maps){select('#chem-study-map',m.id);const img=document.querySelector('.chem-map-image');await img.decode();assert(img.naturalWidth===m.width&&img.naturalHeight===m.height,'image '+m.id);assert(document.querySelectorAll('.chem-map-hotspot').length===8,'hotspots '+m.id);assert(document.documentElement.scrollWidth<=innerWidth+1,'map layout '+m.id);
          if(m.id!=='00')for(const n of m.nodes){click(`.chem-map-hotspot[data-letter="${n.letter}"]`);assert(document.querySelector('h1').textContent===n.title,'hotspot '+m.id+n.letter);click('[data-study="locate"]');assert(document.querySelector('.is-located')?.dataset.letter===n.letter,'locate '+m.id+n.letter);}
         }
         click('[data-study="zoom-in"]');assert(document.querySelector('.chem-map-scroll').scrollWidth>document.querySelector('.chem-map-scroll').clientWidth,'image zoom scrolls internally');assert(document.documentElement.scrollWidth<=innerWidth+1,'zoom does not overflow page');click('[data-study="zoom-reset"]');
         ChemStudy.enter();const input=document.querySelector('#chem-study-search');input.value='电子';input.dispatchEvent(new Event('input',{bubbles:true}));assert(document.querySelectorAll('.chem-lesson-row').length>0&&document.querySelectorAll('.chem-lesson-row').length<144,'search filters');select('#chem-study-group','10');assert([...document.querySelectorAll('.chem-lesson-row')].every(b=>b.dataset.id.startsWith('10-')),'subject filters');input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));select('#chem-study-group','all');
         click('[data-study="lesson"][data-id="01-E"]');if(document.querySelector('[data-study="retry"]'))click('[data-study="retry"]');click('[data-study="submit"]');assert(document.querySelector('.chem-study-problem').textContent.includes('先选择'),'unanswered rejected');const l=ChemStudyData.lessons.find(l=>l.id==='01-E');click(`[data-study="choose"][data-index="${l.quiz.answer}"]`);click('[data-study="submit"]');assert(document.querySelector('.chem-feedback').textContent.includes('本题答对了'),'quiz graded');const key='chem.study.v1'+(location.search.includes('test=1')?'.test':'');assert(ChemStudyModel.load(localStorage,key,ChemStudyData).state.checks['01-E'].submitted,'saved quiz reloadable');
         click('[data-study="practice"][data-id="01-09"]');assert(queue[index].id==='01-09'&&origin==='study','practice matches concept');click('[data-reveal]');document.querySelector('.chem-card-links').open=true;click('.chem-card-links [data-study="lesson"][data-id="01-D"]');click('[data-study="back"]');assert(queue[index].id==='01-09'&&section==='answer','card state retained');click('[data-back]');assert(document.querySelector('h1').textContent===l.title,'practice returns to original concept');
         click('.tutor-help');assert(document.querySelector('.tutor-context').textContent.includes('离子方程式'),'tutor has concept context');click('[data-tutor="back"]');assert(document.querySelector('.chem-feedback').textContent.includes('本题答对了'),'tutor return preserves quiz');
         ChemStudy.openLesson('13-E');const afterHints=ChemRetrieval.load();assert(afterHints.exposures.iron>0,'concept exposure marks related method');assert(afterHints.events.length===eventsBefore,'reading and quiz create no retrieval answers');assert(localStorage.getItem('chem-study-v1')===oldRatings,'old self-rating data unchanged');
         topicsPage();assert(document.querySelectorAll('.chem-topic-links').length>0,'textbook catalogue linked');
         ChemChecks.action({checkTopic:'iron'});ChemChecks.action({checkChoice:'selected',value:'1'});const draft=ChemRetrieval.load().drafts.iron;document.querySelector('.chem-card-links').open=true;click('.chem-card-links [data-study="lesson"][data-id="13-E"]');click('[data-study="back"]');assert(section==='checks','back returns to independent check');assert(ChemRetrieval.load().drafts.iron.id===draft.id&&ChemRetrieval.load().drafts.iron.selected===1,'retrieval draft retained');
         home();click('[data-go="mol"]');assert(document.querySelectorAll('[data-activity]').length>0,'molecule catalogue available');click('[data-go="lab"]');assert(document.querySelectorAll('[data-activity]').length>0,'lab catalogue available');
         assert(document.documentElement.scrollWidth<=innerWidth+1,'final layout fits');
        }catch(e){failures.push(e.message+' | '+checks.slice(-5).join(' > '));}
        return {width:expectedWidth,checks:checks.length,failures};

        """#, arguments: ["expectedWidth": Int(window.bounds.width)], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: Any])
        XCTAssertEqual(values["failures"] as? [String], [])
        XCTAssertGreaterThan(values["checks"] as? Int ?? 0, 1600)
        print("Chemistry study checks:", values)
        for (name, script) in [
            ("chemistry-study-home", "home()"),
            ("chemistry-study-map-10", "ChemStudy.enter('maps');ChemStudy.openMap('10')"),
            ("chemistry-study-electrode", "ChemStudy.openLesson('10-B');document.querySelector('.chem-example details').open=true"),
            ("chemistry-study-quiz", "ChemStudy.openLesson('13-E');document.querySelector('.chem-quiz').scrollIntoView({block:'start'})")
        ] {
            _ = try await isolated.evaluateJavaScript(script)
            print("Preparing screenshot", name, "foreground:", window.windowScene?.activationState.rawValue ?? -1)
            for _ in 0..<50 {
                if (try? await isolated.evaluateJavaScript("[...document.images].every(i=>i.complete)")) as? Bool == true { break }
                try await Task.sleep(nanoseconds: 100_000_000)
            }
            try await Task.sleep(nanoseconds: 700_000_000)
            let shot = XCTAttachment(image: try await isolated.takeSnapshot(configuration: nil))
            shot.name = name
            shot.lifetime = .keepAlways
            add(shot)
        }
        let after = try await main.evaluateJavaScript(storageScript) as? String
        XCTAssertTrue(before == after, "Isolated study checks must preserve student progress")
    }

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
