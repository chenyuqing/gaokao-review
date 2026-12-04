// Build with LocalCourseware.swift, then pass a staged Web directory.
import AppKit
import WebKit

@main final class LocalCoursewareSmoke: NSObject, WKNavigationDelegate {
    private var webView: WKWebView!
    private var window: NSWindow!
    static func main() {
        guard CommandLine.arguments.count == 2 else { exit(2) }
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)
        let runner = LocalCoursewareSmoke()
        runner.run(URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true))
        withExtendedLifetime(runner) { app.run() }
    }
    private func run(_ root: URL) {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.setURLSchemeHandler(LocalCourseware(root: root), forURLScheme: LocalCourseware.scheme)
        webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 844), configuration: config)
        webView.navigationDelegate = self
        window = NSWindow(contentRect: webView.frame, styleMask: .borderless, backing: .buffered, defer: false)
        window.contentView = webView
        // A visible window is required for WebKit to deliver animation frames.
        window.orderFrontRegardless()
        webView.load(URLRequest(url: LocalCourseware.start))
        DispatchQueue.main.asyncAfter(deadline: .now() + 50) { fputs("WebKit test timeout\n", stderr); exit(1) }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.callAsyncJavaScript("""
        const checks=[];
        const assert=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};
        const click=selector=>{const el=document.querySelector(selector);assert(Boolean(el),'found-'+selector);el.click();};
        assert(typeof PhysicsContent==='object' && document.body.dataset.route==='today','app-initialized');
        assert(PhysicsContent.nodes.length===32 && PhysicsContent.questions.length===64,'course-counts');
        for(const path of ['assets/icons/physics-192.png','assets/icons/physics-1024.png','assets/icons/tutor-avatar.png','assets/icons/tutor-avatar-female.png']){
          const image=new Image();image.src=path;await image.decode();assert(image.naturalWidth>0,'image-'+path);
        }
        const formula=TutorRender.render('速度关系：$v^2 = v_0^2 + 2ax$');
        assert(formula.includes('katex')&&!formula.includes('tutor-math-error'),'offline-equations');
        assert(!TutorRender.render('<script>alert(1)</script>').includes('<script>'),'assistant-html-escaped');
        click('[data-action="start"][data-id="kinematics"]');
        click('[data-action="choose"][data-field="answer"][data-index="0"]');
        const work=document.querySelector('#work');work.value='取向右为正';work.dispatchEvent(new Event('input',{bubbles:true}));
        click('[data-action="mode"][data-mode="transfer"]');
        assert(document.querySelectorAll('.choice[aria-pressed=true]').length===0,'variant-is-independent');
        assert(document.querySelector('#work').value==='','variant-has-own-draft');
        click('[data-action="mode"][data-mode="basic"]');
        assert(document.querySelector('#work').value==='取向右为正','basic-draft-restored');
        click('[data-action="choose"][data-field="reason"][data-index="1"]');
        click('[data-action="submit"]');
        assert(document.querySelector('.result').textContent.includes('独立作答正确'),'double-layer-correct');
        const data=JSON.parse(localStorage.getItem('gaokao.physics.progress.v1'));
        assert(PhysicsProgress.status(data,'kinematics').delayed===0,'immediate-answer-not-delayed');
        click('[data-action="other-mode"]');
        const panel=document.querySelector('#method-panel');panel.open=true;
        await new Promise(resolve=>setTimeout(resolve,30));
        const hinted=JSON.parse(localStorage.getItem('gaokao.physics.progress.v1'));
        assert(hinted.drafts['kinematics:transfer'].hint,'viewing-method-marks-hint');
        assert(document.querySelectorAll('.formula-card .katex').length>3,'method-card-equations-and-symbols');
        assert(!document.querySelector('[data-math-error]'),'method-equations-no-errors');
        click('[data-action="nav"][data-route="lab"]');
        for(const id of Object.keys(PhysicsLabs.specs)){
          click('[data-action="open-lab"][data-id="'+id+'"]');
          assert(document.querySelector('#lab-diagram svg')!==null,'lab-diagram-'+id);
          const slider=document.querySelector('[data-lab-param]');slider.value=slider.max;slider.dispatchEvent(new Event('input',{bubbles:true}));
          assert(!document.querySelector('#lab-values').textContent.includes('NaN'),'lab-finite-'+id);
          assert(document.querySelector('#lab-chart svg')!==null,'chart-'+id);
          assert(document.querySelector('#chart-guide').getAttribute('fill')==='none','no-filled-cursor-'+id);
          const timeline=document.querySelector('#chart-time');
          if(timeline){
            timeline.value=.5;timeline.dispatchEvent(new Event('input',{bubbles:true}));
            assert(document.querySelector('#lab-time').value==='0.5','chart-scrub-sync-'+id);
            click('[data-lab-speed="0.25"]');click('[data-lab-play]');
            for(let frame=0;frame<40&&Number(document.querySelector('#lab-time').value)<=.5;frame++)await new Promise(resolve=>setTimeout(resolve,50));
            click('[data-lab-play]');
            assert(Number(document.querySelector('#lab-time').value)>.5,'animation-advances-'+id);
          }
          click('[data-action="labs"]');
        }
        click('[data-action="nav"][data-route="tutor"]');
        click('[data-tutor="settings"]');
        for(let attempt=0;attempt<80&&!document.querySelector('[data-tutor="persona"][data-persona="spicy"]');attempt++)await new Promise(resolve=>setTimeout(resolve,50));
        click('[data-tutor="persona"][data-persona="spicy"]');
        assert(document.querySelector('.tutor-tab-avatar').getAttribute('src').includes('female'),'persona-tab-sync');
        assert(document.querySelector('[name="protocol"]')!==null,'model-protocols-present');
        // Import uses an in-app dialog, including in WKWebView without a UI delegate.
        click('[data-action="nav"][data-route="today"]');
        click('[aria-label="学习设置"]');
        const beforeImport=localStorage.getItem('gaokao.physics.progress.v1');
        const importData={app:'gaokao-physics',progress:JSON.parse(beforeImport)};
        importData.progress.minutes=30;
        const chooseFile=()=>{const transfer=new DataTransfer();transfer.items.add(new File([JSON.stringify(importData)],'physics-test.json',{type:'application/json'}));const input=document.querySelector('#import-file');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));};
        const waitFor=async predicate=>{for(let i=0;i<100;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Import UI did not settle');};
        chooseFile();await waitFor(()=>document.querySelector('#confirm-dialog').open);
        click('#confirm-dialog button[value="cancel"]');
        await waitFor(()=>document.querySelector('#import-file').files.length===0);
        assert(localStorage.getItem('gaokao.physics.progress.v1')===beforeImport,'import-cancel-keeps-records');
        chooseFile();await waitFor(()=>document.querySelector('#confirm-dialog').open);
        click('#confirm-dialog button[value="confirm"]');
        await waitFor(()=>Boolean(document.querySelector('[data-action="restore"]')));
        assert(JSON.parse(localStorage.getItem('gaokao.physics.progress.v1')).minutes===30,'import-confirm-replaces-records');
        assert(localStorage.getItem('gaokao.physics.progress.v1.backup')===beforeImport,'import-backs-up-original');
        return {status:'PASS',checks,origin:location.href,engine:'macOS WKWebView; isolated nonpersistent storage'};
        """, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                if let data = try? JSONSerialization.data(withJSONObject: value, options: [.prettyPrinted,.sortedKeys]) { print(String(decoding:data,as:UTF8.self)) }
                exit(0)
            case .failure(let error): fputs("WebKit test failed: \(error)\n",stderr);exit(1)
            }
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fputs("Local navigation failed: \(error)\n",stderr);exit(1)
    }
}
