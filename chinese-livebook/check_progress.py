from pathlib import Path
from playwright.sync_api import sync_playwright

Path('tmp').mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    t=browser.new_page(offline=True,viewport=dict(width=1280,height=810))
    errors=[]
    t.on('pageerror',lambda exc:errors.append(str(exc)))
    t.set_default_timeout(5000)
    t.goto(Path('index.html').resolve().as_uri())
    def click(a):
        t.locator(f'[data-do="{a}"]').first.click()
    def find(q):
        click('toc')
        t.locator('#query').fill(str(q))
    def page(n):
        find(f'第{n}页')
        click(f'page:{n}')
        t.wait_for_function("[...document.querySelectorAll('.leaf img')].every(im=>im.naturalWidth>500)")
    def ink():
        return t.locator('#paper').evaluate("c=>c.getContext('2d').getImageData(0,0,720,720).data.some(v=>v)")
    def play():
        t.wait_for_function("!document.querySelector('audio').paused && document.querySelector('audio').currentTime>.03")
    def check_film():
        t.wait_for_function("document.querySelector('audio').readyState>=1")
        assert abs(float(t.locator('#seek').input_value())-14.5)<.1
        assert t.locator('audio').evaluate('a=>a.paused&&Math.abs(a.currentTime-14.5)<.1')
    click('lesson:1')
    t.wait_for_function("document.querySelector('audio').readyState>=1")
    t.locator('#seek').evaluate("s=>{s.value=14.5;s.dispatchEvent(new Event('input'))}")
    click('source')
    click('source')
    check_film()
    t.reload()
    check_film()
    click('mode:0')
    click('guess')
    assert '氵' not in t.locator('.hint').inner_text()
    click('part:氵')
    click('mode:2')
    t.locator('#paper').click()
    click('write:0')
    assert ink()
    click('write:1')
    assert not ink()
    click('mode:0')
    assert '氵' in t.locator('.merge').inner_text()
    click('part:目')
    assert '泪' in t.locator('.merge').inner_text()
    click('mode:2')
    assert '男' in t.locator('.chosen').text_content()
    click('write:0')
    t.reload()
    assert ink()
    click('lesson:0')
    click('mode:0')
    click('mask')
    assert t.locator('[data-do="line:2"] .blank').count()==2
    click('mask')
    click('line:0')
    play()
    click('play')
    assert t.locator('audio').evaluate("a=>a.paused")
    click('play')
    play()
    t.select_option('#speed','1.25')
    click('follow')
    t.wait_for_function("document.querySelector('[data-do=play]').textContent==='下一句'",timeout=9000)
    assert t.locator('audio').evaluate('a=>a.paused&&a.playbackRate===1.25')
    click('play')
    play()
    assert t.locator('.current').get_attribute('data-do')=='line:1'
    click('mode:1')
    click('char:4')
    click('quiz')
    correct=t.locator('#dictation .listenAgain').get_attribute('data-do').split(':')[1]
    wrong=next(c for c in t.locator('#dictation .tile').all_text_contents() if c!=correct)
    click('pick:'+wrong)
    click('pick:'+correct)
    click('exitQuiz')
    t.reload()
    assert '虫' in t.locator('.chosen').text_content()
    click('review')
    click('pick:'+correct)
    click('quizNext')
    assert t.locator('[data-do=review]').is_disabled()
    for n in [75,81,98]:
        find(n)
        click('page:'+str(n))
        assert t.locator('#goto').input_value()==str(n)
    context=t.locator('#stage').get_attribute('data-context')
    assert '第八单元' in context and '乌鸦喝水' in context and '第六单元' not in context
    page(77)
    click('source')
    assert '小书包' in t.locator('.lessons .active').inner_text()
    page(75)
    t.locator('[aria-label="点读男"]').click()
    play()
    t.screenshot(path='tmp/point-reading.png')
    click('toWrite')
    assert '男' in t.locator('.chosen').text_content()
    page(74)
    t.locator('[aria-label^="点读众人一条心"]').click()
    click('toFilm')
    t.wait_for_function("document.querySelector('audio').readyState>=1")
    assert abs(float(t.locator('#seek').input_value())-24)<.1
    click('lesson:2')
    click('explore')
    t.wait_for_timeout(350)
    t.mouse.click(345,365)
    assert t.locator('#explore output').inner_text()=='课本'
    t.wait_for_timeout(850)
    t.screenshot(path='tmp/packed.png')
    t.mouse.move(948,375)
    t.mouse.down()
    t.mouse.move(1030,380,steps=8)
    t.mouse.up()
    assert t.locator('#explore output').inner_text()=='课本'
    t.set_viewport_size(dict(width=360,height=780))
    count=0
    for n in range(73,84):
        page(n)
        assert t.locator('.leaf').count()==1
        assert t.evaluate('document.documentElement.scrollWidth')<=360
        count+=t.locator('.hotspot').count()
        assert t.locator('.hotspot').evaluate_all("""buttons=>buttons.every(b=>{
           const r=b.getBoundingClientRect(),p=b.parentElement.getBoundingClientRect();
           return r.width>=18&&r.height>=18&&r.left>=p.left&&r.right<=p.right&&r.bottom<=p.bottom
             &&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b;
        })"""),n
        t.screenshot(path=f'tmp/page-check-{n}.png')
    assert count==179
    click('more')
    t.locator('[aria-label^="点读花生已经"]').first.click()
    play()
    assert t.locator('.hotspot.current').count()==3
    click('toFilm')
    assert t.locator('#captions .glyph').evaluate_all("els=>els.map(e=>e.lastChild.textContent).join('')").startswith('花生已经')
    assert float(t.locator('#seek').input_value())==5
    assert not errors,errors
    print('OK: navigation, drafts, resume, follow, quiz, 3D picking,',count,'hotspots')
    browser.close()
