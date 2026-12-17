from pathlib import Path
from playwright.sync_api import sync_playwright

Path('tmp').mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    t=browser.new_page(offline=True,viewport=dict(width=1250,height=800))
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.set_default_timeout(7500)
    t.add_init_script("""window.takes=[];window.released=[];
        const record=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia=async options=>{
          const stream=await record(options); takes.push(...stream.getTracks()); return stream;
        };
        const revoke=URL.revokeObjectURL.bind(URL);
        URL.revokeObjectURL=url=>{released.push(url);revoke(url)};
    """)
    t.goto(Path('index.html').resolve().as_uri())
    def click(name):
        t.locator(f'[data-do="{name}"]').first.click()
    def state(s):
        t.wait_for_selector(f'#practiceVoice[data-state="{s}"]')
    def wait_read():
        t.wait_for_selector('#practiceVoice:not([hidden])')
    def released():
        assert t.evaluate("takes.length>0 && takes.every(track=>track.readyState==='ended')")
    def start():
        click('beginTake')
        state('recording')
    def record():
        start()
        t.wait_for_timeout(1550)
        click('endTake')
        state('ready')
        released()
        assert t.locator('.wave i').count()==56
        assert float(t.locator('#practiceVoice time').inner_text().split()[0])>1
    def shot(w,h):
        t.set_viewport_size(dict(width=w,height=h))
        t.wait_for_timeout(220)
        t.mouse.move(0,0)
        assert t.evaluate('document.documentElement.scrollWidth')<=w
        assert t.locator('.verse:visible').count()==1
        assert t.locator('#practiceVoice button').evaluate_all("bs=>bs.every(b=>b.scrollWidth<=b.clientWidth+1)")
        t.screenshot(path=f'tmp/reading-{w}.png',full_page=True)
    click('mode:0')
    click('follow')
    wait_read()
    assert t.evaluate('takes.length')==0
    record()
    for w,h in [(1250,800),(996,770),(390,844),(360,780)]:
        shot(w,h)
    click('listenTake')
    state('replay')
    t.wait_for_timeout(180)
    click('listenTake')
    state('ready')
    click('sampleVoice')
    t.wait_for_function("!document.querySelector('#voice').paused")
    wait_read()
    state('ready')
    click('listenTake')
    state('replay')
    state('ready')
    click('play')
    wait_read()
    assert t.evaluate('released.length')==1
    assert t.locator('[data-do=listenTake]').is_disabled()
    start()
    click('toc')
    released()
    click('close')
    record()
    click('deleteTake')
    assert t.evaluate('released.length')==2
    assert t.locator('.wave').count()==0
    start()
    click('mode:2')
    released()
    click('mode:0')
    click('follow')
    wait_read()
    t.evaluate("()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError'))}")
    click('beginTake')
    t.wait_for_selector('#practiceVoice :text("未获授权")')
    click('play')
    wait_read()
    assert '第 3 / 4 句' in t.locator('#practiceVoice').inner_text()
    assert t.evaluate("!localStorage.getItem('xigua.chinese.g1.u6.v1').includes('blob:')")
    click('lesson:4')
    click('garden:7')
    click('line:4')
    click('follow')
    t.locator('#voice').evaluate('a=>a.dispatchEvent(new Event("ended"))')
    wait_read()
    shot(375,812)
    assert not errors,errors
    browser.close()
    print('OK: simulated microphone, replay, compare, cancel, deletion, permission fallback, layouts')
