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
        assert(window.VOCAB_WORDS.length===3677,'all-3677-words');
        assert(document.querySelector('[data-action="start"][data-mode="learn"]'),'home-initialized');
        assert(document.querySelector('.tutor-tab-avatar'),'assistant-entry');
        const samples=[...VOCAB_WORDS.slice(0,4),...VOCAB_WORDS.slice(-4)];
        for(const word of samples){
          const path='assets/audio/'+word.id+'.m4a';
          const full=await fetch(path);assert(full.ok&&full.headers.get('content-type')==='audio/mp4','audio-'+word.word);
          const bytes=await full.arrayBuffer();
          const range=await fetch(path,{headers:{Range:'bytes=0-31'}});const part=await range.arrayBuffer();
          assert(range.status===206&&part.byteLength===32&&new Uint8Array(part).every((v,i)=>v===new Uint8Array(bytes)[i]),'range-'+word.word);
        }
        const path='assets/audio/'+VOCAB_WORDS[0].id+'.m4a';
        const invalid=await fetch(path,{headers:{Range:'bytes=-0'}});assert(invalid.status===416,'invalid-zero-suffix');
        for(const path of ['assets/icons/icon-192.png','assets/icons/tutor-avatar.png','assets/icons/tutor-avatar-female.png']){
          const image=new Image();image.src=path;await image.decode();assert(image.naturalWidth>0,'image-'+path);
        }
        document.querySelector('[data-action="start"][data-mode="learn"]').click();
        await new Promise(resolve=>setTimeout(resolve,80));
        assert(document.querySelector('[data-action="reveal"]'),'card-before-answer');
        const audio=document.querySelector('#pronunciation');audio.src=path;
        await audio.play();
        await new Promise((resolve,reject)=>{const begin=Date.now();const tick=setInterval(()=>{
          if(audio.currentTime>0){clearInterval(tick);resolve();}
          else if(Date.now()-begin>4000){clearInterval(tick);reject(Error('Audio did not advance: '+JSON.stringify({paused:audio.paused,ready:audio.readyState,time:audio.currentTime,duration:audio.duration,error:audio.error?.code})));}
        },40);});
        assert(!audio.paused&&audio.currentTime>0,'native-audio-playback');
        document.querySelector('[data-action="reveal"]').click();
        assert(document.querySelector('#pronunciation')===audio&&!audio.paused,'reveal-keeps-audio');
        document.querySelector('[data-result="known"]').click();
        const saved=JSON.parse(localStorage.getItem('gaokao-english-vocab-v1'));
        assert(saved.events.length===1&&saved.session.feedback.result==='known','rating-persisted');
        document.querySelector('[data-action="ask-word"]').click();
        await new Promise(resolve=>setTimeout(resolve,80));
        assert(document.querySelector('.tutor-context').textContent.includes(VOCAB_WORDS[0].word),'assistant-word-context');
        document.querySelector('[data-tutor="back"]').click();
        await new Promise(resolve=>setTimeout(resolve,80));
        assert(document.querySelector('[data-action="next"]'),'return-to-answered-card');
        assert(document.documentElement.scrollWidth<=390,'phone-width-no-overflow');
        audio.pause();
        const confirm=window.confirm;window.confirm=()=>true;
        document.querySelector('[data-action="end-session"]').click();
        window.confirm=confirm;
        await new Promise(resolve=>setTimeout(resolve,80));
        document.querySelector('[data-action="start"][data-mode="spell"]').click();
        await new Promise(resolve=>setTimeout(resolve,80));
        let fields=[...document.querySelectorAll('.spelling-letter')];
        assert(fields.length===7&&!document.querySelector('#spell-answer'),'ability-seven-editable-underlines');
        assert(getComputedStyle(fields[0]).borderBottomColor==='rgb(82, 216, 60)','bright-green-underlines');
        const type=(input,text)=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));};
        fields[0].focus();type(fields[0],'a');type(fields[1],'b');type(fields[2],'i');
        assert(document.activeElement===fields[3],'letters-auto-advance');
        fields[3].dispatchEvent(new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true}));
        assert(fields[2].value===''&&document.activeElement===fields[2],'backspace-returns-to-previous-letter');
        document.querySelector('#spell-form').requestSubmit();
        assert(!document.querySelector('.feedback')&&document.activeElement===fields[2],'incomplete-answer-not-graded');
        'ility'.split('').forEach((letter,i)=>type(fields[i+2],letter));
        document.querySelector('[data-action="star"]').click();
        fields=[...document.querySelectorAll('.spelling-letter')];
        assert(fields.map(x=>x.value).join('')==='ability','spelling-survives-card-render');
        document.querySelector('#spell-form').requestSubmit();
        assert(document.querySelector('.feedback').textContent.includes('答对了'),'inline-answer-graded');
        assert([...document.querySelectorAll('.spelling-letter')].map(x=>x.value).join('')==='ability','submitted-letters-remain-visible');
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
