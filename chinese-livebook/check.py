from playwright.sync_api import sync_playwright
from pathlib import Path
import json

Path('tmp').mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome")
    page=b.new_page(viewport={'width':1250,'height':800},offline=True)
    page.set_default_timeout(3000)
    errors=[]
    page.on("pageerror",lambda exc:errors.append(str(exc)))
    page.on("requestfailed",lambda req:errors.append(req.url) if not req.url.endswith(".mp3") else None)
    page.goto(Path('index.html').resolve().as_uri())
    def action(name):
        page.locator(f'[data-do="{name}"]').first.click()
    def paper():
        r=page.locator('#paper').bounding_box()
        page.mouse.move(r['x']+25,r['y']+40)
        page.mouse.down()
        page.mouse.move(r['x']+111,r['y']+40,steps=8)
        page.mouse.up()
        alpha="document.getElementById('paper').getContext('2d').getImageData(0,0,720,720).data.some(v=>v)"
        assert page.evaluate(alpha)
        action('undo')
        assert not page.evaluate(alpha)
        page.locator('#paper').click()
        assert page.evaluate(alpha)
        action('clear')
        assert not page.evaluate(alpha)
    def shot(name,w,h):
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(140)
        page.mouse.move(0,0)
        if page.evaluate('document.documentElement.scrollWidth')>w:
            errors.append(('overflow',name,w,page.evaluate('document.documentElement.scrollWidth')))
        if page.evaluate("""[...document.querySelectorAll('.verse')].some(b=>{
            const box=b.getBoundingClientRect()
            return [...b.querySelectorAll('.glyph')].some(c=>{
                const r=c.getBoundingClientRect()
                return r.bottom>box.bottom+1 || r.right>box.right+1
            })
        })"""):
            errors.append(('verse overflow',name,w))
        page.screenshot(path=f'tmp/{name}-{w}.png',full_page=True)
    def check_layout(name):
        for w,h in [(1250,800),(996,770),(390,844),(360,780)]:
            shot(name,w,h)
        page.set_viewport_size({'width':1250,'height':800})
    action('mode:0')
    check_layout('rhymes')
    action('answer:雨')
    assert page.locator('.solution').count()==1
    action('next')
    action('mask')
    assert page.locator('.blank').count()>0
    action('line:0')
    assert page.locator('.verse.current .blank').count()==0
    action('mask')
    action('play')
    page.wait_for_function("document.querySelector('audio').currentTime>0.1")
    action('play')
    assert page.locator('audio').evaluate('a=>a.paused')
    action('play')
    page.wait_for_function("document.querySelector('[data-do=\"line:1\"]').classList.contains('current')",timeout=9000)
    action('mode:1')
    check_layout('words')
    action('mode:2')
    page.wait_for_selector('#board svg g path')
    check_layout('write')
    paper()
    action('demo')
    action('trace')
    page.wait_for_timeout(500)
    box=page.locator('#board svg').bounding_box()
    paths=json.loads(Path('node_modules/hanzi-writer-data/云.json').read_text())['medians']
    for path in paths:
        for j,(x,y) in enumerate(path):
            page.mouse.move(box['x']+box['width']*(22+x*276/1024)/320,
                            box['y']+box['height']*(22+(900-y)*276/1024)/320,steps=4)
            if j==0:page.mouse.down()
        page.mouse.up()
        page.wait_for_timeout(240)
    assert '写完' in page.locator('#traceStatus').inner_text(), page.locator('#traceStatus').inner_text()
    action('write:1')
    action('lesson:1')
    action('mode:0')
    check_layout('fusion')
    action('forest')
    for _ in range(2): action('part:木')
    assert '林' in page.locator('.merge').inner_text()
    action('next')
    for _ in range(3): action('part:木')
    assert '森' in page.locator('.merge').inner_text()
    action('lesson:2')
    check_layout('bag')
    for j in range(6):
        action('tip')
        answer=page.locator('#notice').inner_text()
        action('pack:'+str(['橡皮','尺子','作业本','笔袋','铅笔','转笔刀'].index(answer)))
        if j<5:action('next')
    assert page.locator('.items button:disabled').count()==6
    action('lesson:3')
    action('line:1')
    page.wait_for_timeout(2100)
    assert page.locator('.raised').count()==1
    check_layout('flag')
    action('lesson:4')
    action('job:老师')
    action('next')
    for j in range(8):
        action('garden:'+str(j))
        check_layout('garden'+str(j))
        if j==4:paper()
        if j==7:action('dig')
    action('source')
    assert page.locator('.sheet img').count()==2
    page.keyboard.press('ArrowLeft')
    assert '80–81' in page.locator('#stage').get_attribute('data-title')
    action('more')
    action('less')
    check_layout('reader')
    action('source')
    for j in range(5):
        action('lesson:'+str(j))
        action('mode:1')
        for k in range([9,11,11,11,9][j]):
            action('char:'+str(k))
            assert page.locator('.focus .han').text_content().endswith(page.locator('.chosen .han').text_content()[-1])
        action('mode:2')
        for k in range(4 if j==4 else 5):
            action('write:'+str(k))
            page.wait_for_selector('#board svg g path')
            page.wait_for_function("document.querySelector('.specimen').naturalWidth>100")
    print('errors',errors)
    assert not errors
    b.close()
