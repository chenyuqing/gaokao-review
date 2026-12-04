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
        webView.load(URLRequest(url: LocalCourseware.start))
        DispatchQueue.main.asyncAfter(deadline: .now() + 50) { fputs("WebKit test timeout\n", stderr); exit(1) }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.callAsyncJavaScript("""
        const checks=[];
        const assert=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};
        assert(typeof EnglishContent==='object' && document.body.dataset.route==='welcome','app-initialized');
        assert(EnglishContent.questions.length===52,'all-52-questions');
        for(const item of [...EnglishContent.vocabulary,...EnglishContent.listening]){
          const response=await fetch(item.audio);
          assert(response.ok && response.headers.get('content-type')==='audio/mp4','audio-'+item.id);
          const full=await response.arrayBuffer();
          const range=await fetch(item.audio,{headers:{Range:'bytes=0-31'}});
          const partial=await range.arrayBuffer();
          assert(range.status===206 && partial.byteLength===32 && new Uint8Array(partial).every((v,i)=>v===new Uint8Array(full)[i]),'range-'+item.id);
        }
        const invalid=await fetch(EnglishContent.listening[0].audio,{headers:{Range:'bytes=999999999-'}});
        assert(invalid.status===416,'unsatisfiable-range');
        for(const path of ['assets/icons/english.svg','assets/icons/english-1024.png','assets/images/london.svg','assets/images/mountains.svg','assets/images/workshop.svg']){
          const image=new Image();image.src=path;await image.decode();assert(image.naturalWidth>0,'image-'+path);
        }
        document.querySelector('[data-action="begin"]').click();
        document.querySelector('[data-action="task"][data-kind="listening"]').click();
        const audio=document.querySelector('#lesson-audio');
        await new Promise((resolve,reject)=>{if(audio.readyState>=1)return resolve();audio.onloadedmetadata=resolve;audio.onerror=()=>reject(Error('Audio metadata failed'));setTimeout(()=>reject(Error('Audio metadata timeout')),8000);});
        assert(Number.isFinite(audio.duration)&&audio.duration>5,'listening-duration');
        await audio.play();
        await new Promise(resolve=>setTimeout(resolve,500));
        assert(!audio.paused && audio.currentTime>0,'listening-playback');
        audio.currentTime=3;audio.playbackRate=1.2;
        document.querySelector('[data-action="select"]').click();
        assert(document.querySelector('#lesson-audio')===audio && !audio.paused && audio.playbackRate===1.2,'answer-keeps-audio-playing');
        audio.pause();
        return {status:'PASS',checks,duration:audio.duration,origin:location.href};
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
