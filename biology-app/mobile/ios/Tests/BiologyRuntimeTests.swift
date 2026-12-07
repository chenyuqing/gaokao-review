import XCTest
import UIKit
import WebKit
@testable import BiologyReview

final class BiologyRuntimeTests: XCTestCase {
    func testRawExportPreservesRecoveryPathWithoutWeakeningNormalExports() {
        for text in ["", "{\"schema\":99}", "{\"备注\":\"未保存", "not-json\n"] {
            XCTAssertTrue(TutorBridge.validProgressExport(text, raw: true))
            XCTAssertFalse(TutorBridge.validProgressExport(text, raw: false))
        }
        XCTAssertTrue(TutorBridge.validProgressExport("{\"app\":\"gaokao-biology\"}", raw: false))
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
        var request = URLRequest(url: URL(string: "gaokao-biology://review/assets/icons/biology-1024.png")!)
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
    @MainActor func testStudyMapsAndLessonsOffline() async throws {
        func find(_ view: UIView) -> WKWebView? {
            if let web = view as? WKWebView { return web }
            return view.subviews.compactMap { find($0) }.first
        }
        var appView: WKWebView?
        for _ in 0..<150 {
            appView = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows).compactMap { find($0) }.first
            if let appView, (try? await appView.evaluateJavaScript("typeof BiologyStudyModel")) as? String == "object" { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        let main = try XCTUnwrap(appView)
        let storageScript = "JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('gaokao.biology.progress.')).sort().map(k=>[k,localStorage.getItem(k)]))"
        let before = try await main.evaluateJavaScript(storageScript) as? String
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.setURLSchemeHandler(LocalCourseware(root: Bundle.main.bundleURL.appendingPathComponent("Web")), forURLScheme: LocalCourseware.scheme)
        let window = try XCTUnwrap(main.window)
        let isolated = WKWebView(frame: window.bounds, configuration: config)
        window.addSubview(isolated)
        defer { isolated.removeFromSuperview() }
        isolated.load(URLRequest(url: LocalCourseware.start))
        var ready = false
        for _ in 0..<200 {
            if (try? await isolated.evaluateJavaScript("typeof BiologyStudyModel==='object' && !!document.querySelector('[data-action=study-open]')")) as? Bool == true { ready = true; break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertTrue(ready)
        let result = try await isolated.callAsyncJavaScript(#"""
        const checks=[],failures=[];
        const assert=(v,label)=>{checks.push(label);if(!v)throw Error(label);};
        const click=selector=>{const el=document.querySelector(selector);assert(!!el,'found '+selector);el.click();};
        const change=(selector,value)=>{const el=document.querySelector(selector);assert(!!el,'found '+selector);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
        const input=(selector,value)=>{const el=document.querySelector(selector);assert(!!el,'found '+selector);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));};
        const key='gaokao.biology.progress.v1'+(location.search.includes('test=1')?'.test':'');
        const state=()=>JSON.parse(localStorage.getItem(key));
        const nav=route=>click(`[data-action="nav"][data-route="${route}"]`);
        const fits=label=>assert(document.documentElement.scrollWidth<=innerWidth+1,label);
        try{
         assert(typeof BiologyStudyModel==='object','study runtime ready');
         const answersBefore=state().events.filter(e=>e.type==='answer').length;
         nav('today');click('[data-action="study-catalogue"]');change('#bio-study-group','all');input('#bio-study-search','');
         assert(document.querySelectorAll('.bio-study-row').length===168,'all 168 focused nodes');
         for(const n of BiologyStudyModel.search()){
          click(`.bio-study-row[data-id="${n.id}"]`);
          assert(document.querySelector('h1').textContent===n.title,'node title '+n.id);
          assert(document.querySelector('.bio-focus').textContent.includes(n.focus),'focused explanation '+n.id);
          assert(document.querySelectorAll('.concept-card').length===n.concepts.length,'selected definitions '+n.id);
          assert(document.querySelector('.bio-worked').textContent.includes(BiologyContent.byId[n.methodId].checks[0].stem),'example binding '+n.id);
          assert(document.querySelector('[data-action="study-practice"]').dataset.id===n.methodId,'transfer binding '+n.id);
          fits('node width '+n.id);click('[data-action="study-back"]');
         }
         input('#bio-study-search','同源染色体');assert(document.querySelectorAll('.bio-study-row').length>0&&document.querySelectorAll('.bio-study-row').length<168,'search filters');change('#bio-study-group','06');assert([...document.querySelectorAll('.bio-study-row')].every(n=>n.dataset.id.startsWith('06-')),'topic filter');input('#bio-study-search','xyz不存在');assert(document.querySelector('.empty')?.textContent.includes('没有匹配'),'empty search');input('#bio-study-search','');change('#bio-study-group','all');
         click('[data-action="study-lane"][data-lane="maps"]');
         for(const m of BiologyStudyData.maps){
          change('#bio-study-map',m.id);const img=document.querySelector('.bio-map-image');await img.decode();assert(img.naturalWidth===m.width&&img.naturalHeight===m.height,'offline map '+m.id);assert(document.querySelectorAll('.bio-map-hotspot').length===8,'eight hotspots '+m.id);fits('map fits '+m.id);
          for(const n of m.nodes){const spot=document.querySelector(`.bio-map-hotspot[data-id="${n.id}"]`),canvas=document.querySelector('.bio-map-canvas');assert(Math.abs(spot.offsetLeft/canvas.clientWidth-n.bounds[0]/m.width)<0.01,'scaled hotspot '+n.id);if(n.methodId){spot.click();assert(document.querySelector('h1').textContent===n.title,'hotspot navigation '+n.id);click('[data-action="study-back"]');}}
         }
         click('[data-action="study-zoom"][data-value="2"]');assert(document.querySelector('.bio-map-scroll').scrollWidth>document.querySelector('.bio-map-scroll').clientWidth,'zoom scrolls inside');fits('zoom does not widen page');click('[data-action="study-zoom"][data-value="1"]');
         change('#bio-study-map','06');click('.bio-map-hotspot[data-id="06-C"]');click('[data-action="study-locate"]');assert(document.querySelector('.is-located').dataset.id==='06-C','locate highlights correct card');assert(state().view.studyMapId==='06','locate map correct');click('[data-action="study-back"]');assert(document.querySelector('h1').textContent==='同源染色体分离','locate returns node');
         document.querySelector('#bio-worked-answer').open=true;await new Promise(r=>setTimeout(r,15));click('[data-action="ask"]');assert(document.querySelector('.tutor-context')?.textContent.includes('同源染色体分离'),'tutor context');window.handleReviewBack();assert(document.querySelector('#bio-worked-answer').open,'tutor preserves worked example');
         assert(state().events.filter(e=>e.type==='answer').length===answersBefore,'reading never creates answers');
         click('[data-action="study-practice"]');assert(state().view.nodeId==='meiosis'&&state().view.mode==='transfer','concept opens matching transfer');
         if(document.querySelector('[data-action="again"]'))click('[data-action="again"]');
         click('[data-action="choose"][data-field="answer"][data-index="1"]');click('[data-action="choose"][data-field="reason"][data-index="0"]');input('#work','保留我的独立思路');
         const old=state().drafts['meiosis:transfer'];document.querySelector('.bio-related').open=true;click('.bio-related [data-action="study-node"][data-id="06-D"]');window.handleReviewBack();
         const back=state().drafts['meiosis:transfer'];assert(back.id===old.id&&back.answer===1&&back.reason===0&&back.work===old.work,'lookup preserves draft identity and values');assert(back.hint,'lookup records hint');assert(document.querySelector('#work').value===old.work,'draft visible after return');
         const q=BiologyContent.byQuestion[back.questionId];click(`[data-action="choose"][data-field="answer"][data-index="${q.answer}"]`);click(`[data-action="choose"][data-field="reason"][data-index="${q.reasonAnswer}"]`);click('[data-action="submit"]');assert(document.querySelector('.result'),'answer and reason submitted');
         const event=state().events.find(e=>e.id===back.id);assert(event.hint,'guided answer not independent');document.querySelector('.bio-related').open=true;click('.bio-related [data-action="study-node"][data-id="06-C"]');click('[data-action="study-back"]');assert(document.querySelector('.result')&&state().drafts['meiosis:transfer'].id===event.id,'submitted answer preserved');
         nav('today');click('[data-action="study-open"]');change('#bio-study-map','06');click('.bio-map-hotspot[data-id="06-C"]');click('[data-action="study-recall"]');input('#concept-answer','同源在第一次分裂分离，姐妹在第二次分裂分离');const fd=state().foundations.drafts.meiosis;click('[data-action="recall-reveal"]');document.querySelector('[data-action="recall-grade"]')?.click();
         click('[data-action="study-back"]');assert(document.querySelector('h1').textContent==='同源染色体分离','recall returns node');assert(state().foundations.drafts.meiosis.id===fd.id,'concept recall retains record');
         click('[data-action="study-lab"]');assert(document.querySelector('.bio-model'),'linked interactive model');click('[data-action="study-back"]');assert(document.querySelector('h1').textContent==='同源染色体分离','model returns node');
         nav('tree');assert(document.querySelectorAll('.bio-catalogue-maps').length===66,'66 textbook topics linked to maps');
         assert(document.querySelectorAll('.tree-node').length===50,'existing concept tree');
         nav('review');assert(document.querySelector('.concept-review-section'),'review remains available');
         nav('today');fits('home fits');
        }catch(e){failures.push(e.message+' | '+checks.slice(-4).join(' > '));}
        return {width:expectedWidth,checks:checks.length,failures};
        """#, arguments: ["expectedWidth": Int(window.bounds.width)], in: nil, contentWorld: .page)
        let values = try XCTUnwrap(result as? [String: Any])
        XCTAssertEqual(values["failures"] as? [String], [])
        XCTAssertGreaterThan(values["checks"] as? Int ?? 0, 2000)
        print("Biology study checks:", values)
        for (name, script) in [
            ("biology-study-home", "document.querySelector('[data-action=nav][data-route=today]').click();document.querySelector('.bio-study-entry').scrollIntoView({block:'center'})"),
            ("biology-study-map06", "document.querySelector('[data-action=study-open]').click();const e=document.querySelector('#bio-study-map');e.value='06';e.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.bio-map-scroll').scrollIntoView({block:'center'})"),
            ("biology-study-node06C", "document.querySelector('.bio-map-hotspot[data-id=\"06-C\"]').click()"),
            ("biology-study-example", "document.querySelector('#bio-worked-answer').open=true;document.querySelector('.bio-worked').scrollIntoView({block:'start'})"),
            ("biology-study-transfer", "document.querySelector('[data-action=study-practice]').click()")
        ] {
            _ = try await isolated.evaluateJavaScript(script)
            for _ in 0..<50 {
                if (try? await isolated.evaluateJavaScript("[...document.images].every(i=>i.complete)")) as? Bool == true { break }
                try await Task.sleep(nanoseconds: 100_000_000)
            }
            try await Task.sleep(nanoseconds: 700_000_000)
            let shot = XCTAttachment(image: try await isolated.takeSnapshot(configuration: nil))
            shot.name = name; shot.lifetime = .keepAlways; add(shot)
        }
        let after = try await main.evaluateJavaScript(storageScript) as? String
        XCTAssertTrue(before == after, "Ephemeral tests must preserve student progress")
    }

}
