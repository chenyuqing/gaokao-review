import XCTest
import UIKit
import WebKit
@testable import PhysicsReview

@MainActor final class PhysicsRuntimeTests: XCTestCase {

    func testKnowledgeMapsAndDraftsOffline() async throws {
        let main = try await loadedWebView()
        let before = try await main.evaluateJavaScript("localStorage.getItem('gaokao.physics.progress.v1')") as? String
        let root = try XCTUnwrap(Bundle.main.resourceURL?.appendingPathComponent("Web"))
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
            if (try? await isolated.evaluateJavaScript("typeof PhysicsStudyUI==='object' && !!document.querySelector('#tabbar button')")) as? Bool == true { ready = true; break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertTrue(ready)
        print("Physics study: isolated bundle loaded")
        let result = try await isolated.callAsyncJavaScript(#"""
        const checks=[],failures=[];
        const assert=(ok,name)=>{checks.push(name);if(!ok)throw Error(name);};
        const click=s=>{const e=document.querySelector(s);assert(!!e,'found '+s);e.click();};
        const route=r=>click(`[data-action="nav"][data-route="${r}"]`);
        const lane=l=>{route('tree');click(`[data-study="lane"][data-id="${l}"]`);};
        try{
         assert(typeof PhysicsKnowledge==='object','knowledge loaded');
         lane('knowledge');assert(document.querySelectorAll('[data-study="open"]').length===111,'catalogue covers 111 lessons');
         for(const n of PhysicsKnowledge.nodes){
          click(`[data-study="open"][data-id="${n.id}"]`);assert(document.querySelector('h1').textContent===n.title,'lesson '+n.id);assert(!document.querySelector('[data-math-error]'),'equations '+n.id);assert(document.querySelectorAll('.knowledge-example li').length>=2,'worked example '+n.id);assert(document.querySelectorAll('[data-study="practice"]').length===n.methodIds.length,'practice links '+n.id);assert(document.documentElement.scrollWidth<=innerWidth+1,'lesson fits '+n.id);click('[data-study="back"]');
         }
         lane('maps');
         for(const m of PhysicsMaps){const select=document.querySelector('#study-map');select.value=m.id;select.dispatchEvent(new Event('change',{bubbles:true}));const img=document.querySelector('.study-map-canvas img');await img.decode();assert(img.naturalWidth===m.width,'image '+m.id);assert(document.querySelectorAll('.map-hotspot').length===8,'hotspots '+m.id);assert(document.querySelectorAll('.map-reading>div').length===8,'reading list '+m.id);assert(document.documentElement.scrollWidth<=innerWidth+1,'map fits '+m.id);
          if(m.id!=='00')for(const n of m.nodes){click(`.map-hotspot[data-letter="${n.letter}"]`);assert(document.querySelector('h1').textContent===PhysicsKnowledge.byId[n.conceptId].title,'hotspot opens '+m.id+n.letter);click(`[data-study="locate"][data-id="${m.id}"][data-letter="${n.letter}"]`);assert(document.querySelector('.is-located')?.dataset.letter===n.letter,'return location '+m.id+n.letter);}
         }
         lane('knowledge');click('[data-study="open"][data-id="position"]');if(document.querySelector('[data-study="retry"]'))click('[data-study="retry"]');click('[data-study="check"]');assert(document.querySelector('#toast').textContent.includes('先选择'),'empty quiz rejected');click('[data-study="choose"][data-index="0"]');click('[data-study="check"]');assert(document.querySelector('.study-feedback').textContent.includes('本题答对了'),'quiz graded');const saved=JSON.parse(localStorage.getItem('gaokao.physics.progress.v1.test')||localStorage.getItem('gaokao.physics.progress.v1'));assert(saved.knowledge.checks.position.submitted,'quiz saved');assert(PhysicsProgress.normalize(saved).knowledge.checks.position.submitted,'quiz normalizes');
         click('[data-study="practice"][data-id="kinematics"]');click('[data-action="mode"][data-mode="basic"]');if(document.querySelector('.result'))click('[data-action="again"]');const work=document.querySelector('#work');work.value='物理草稿保留';work.dispatchEvent(new Event('input',{bubbles:true}));click('[data-action="choose"][data-field="answer"][data-index="0"]');click('.method-knowledge [data-study="open"][data-id="velocity"]');click('[data-study="back"]');assert(document.querySelector('#work').value==='物理草稿保留','method draft restored');assert(document.querySelector('[data-action="choose"][data-field="answer"][data-index="0"]').getAttribute('aria-pressed')==='true','method answer restored');
         click('[data-action="choose"][data-field="reason"][data-index="1"]');click('[data-action="submit"]');assert(document.querySelector('.result').textContent.includes('订正完成'),'reading marks assisted practice');
         route('lab');assert(document.querySelectorAll('[data-action="open-lab"]').length===5,'existing labs present');
        }catch(e){failures.push(e.message);}
        return {width:expectedWidth,checks:checks.length,failures};
        """#, arguments: ["expectedWidth": Int(window.bounds.width)], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: Any])
        XCTAssertEqual(values["failures"] as? [String], [])
        XCTAssertGreaterThan(values["checks"] as? Int ?? 0, 1300)
        print("Physics study: lessons, maps, quiz and draft checks finished")
        for _ in 0..<60 {
            if (try? await isolated.evaluateJavaScript("!document.querySelector('#toast').classList.contains('show')")) as? Bool == true { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        _ = try await isolated.evaluateJavaScript("document.querySelector('[data-action=nav][data-route=tree]').click();document.querySelector('[data-study=lane][data-id=maps]').click();{const s=document.querySelector('#study-map');s.value='01';s.dispatchEvent(new Event('change',{bubbles:true}));}window.scrollTo(0,0)")
        for _ in 0..<100 {
            if (try? await isolated.evaluateJavaScript("document.querySelector('.study-map-canvas img').complete && document.querySelector('.study-map-canvas img').naturalWidth>0")) as? Bool == true { break }
            try await Task.sleep(nanoseconds: 50_000_000)
        }
        try await Task.sleep(nanoseconds: 500_000_000)
        let mapShot = XCTAttachment(image: try await isolated.takeSnapshot(configuration: nil))
        mapShot.name = "ios-physics-map-01"
        mapShot.lifetime = .keepAlways
        add(mapShot)
        _ = try await isolated.evaluateJavaScript("document.querySelector('.map-reading [data-letter=B]').click();document.querySelector('.knowledge-example details').open=true;window.scrollTo(0,0)")
        try await Task.sleep(nanoseconds: 500_000_000)
        let lessonShot = XCTAttachment(image: try await isolated.takeSnapshot(configuration: nil))
        lessonShot.name = "ios-physics-velocity-lesson"
        lessonShot.lifetime = .keepAlways
        add(lessonShot)
        let after = try await main.evaluateJavaScript("localStorage.getItem('gaokao.physics.progress.v1')") as? String
        XCTAssertEqual(before, after, "Isolated checks must preserve student records")
    }
    private func loadedWebView() async throws -> WKWebView {
        func find(_ view: UIView) -> WKWebView? {
            if let web = view as? WKWebView { return web }
            return view.subviews.compactMap { find($0) }.first
        }
        for _ in 0..<150 {
            let web = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows).compactMap { find($0) }.first
            if let web, (try? await web.evaluateJavaScript("typeof PhysicsStudyUI")) as? String == "object" { return web }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        throw NSError(domain: "PhysicsStudyTest", code: 1, userInfo: [NSLocalizedDescriptionKey: "Physics page did not load"])
    }

    func testRawExportPreservesRecoveryPathWithoutWeakeningNormalExports() {
        for text in ["", "{\"schema\":99}", "{\"备注\":\"未保存", "not-json\n"] {
            XCTAssertTrue(TutorBridge.validProgressExport(text, raw: true))
            XCTAssertFalse(TutorBridge.validProgressExport(text, raw: false))
        }
        XCTAssertTrue(TutorBridge.validProgressExport("{\"app\":\"gaokao-physics\"}", raw: false))
        XCTAssertFalse(TutorBridge.validProgressExport("{\"app\":\"gaokao-math\"}", raw: false))
        XCTAssertFalse(TutorBridge.validProgressExport(String(repeating: "x", count: 8_388_609), raw: true))
    }
    func testByteRanges() {
        XCTAssertEqual(LocalCourseware.byteRange("bytes=0-1", count: 100), 0..<2)
        XCTAssertEqual(LocalCourseware.byteRange("bytes=20-", count: 100), 20..<100)
        XCTAssertEqual(LocalCourseware.byteRange("bytes=-12", count: 100), 88..<100)
        XCTAssertEqual(LocalCourseware.byteRange("bytes=0-200", count: 100), 0..<100)
        for invalid in ["bytes=-", "bytes=100-", "bytes=8-7", "bytes=-0", "bytes=0-1,4-5"] {
            XCTAssertNil(LocalCourseware.byteRange(invalid, count: 100))
        }
    }
    func testBundledIconAndRangeResponse() throws {
        let handler = LocalCourseware(root: Bundle.main.bundleURL.appendingPathComponent("Web"))
        var request = URLRequest(url: URL(string: "gaokao-physics://review/assets/icons/physics-1024.png")!)
        let (full, audio) = try handler.content(for: request)
        XCTAssertEqual(full.statusCode, 200)
        XCTAssertEqual(full.mimeType, "image/png")
        XCTAssertGreaterThan(audio.count, 100)
        request.setValue("bytes=0-31", forHTTPHeaderField: "Range")
        let (partial, bytes) = try handler.content(for: request)
        XCTAssertEqual(partial.statusCode, 206)
        XCTAssertEqual(bytes, audio.prefix(32))
        request.setValue("bytes=999999999-", forHTTPHeaderField: "Range")
        XCTAssertEqual(try handler.content(for: request).0.statusCode, 416)
    }
}
