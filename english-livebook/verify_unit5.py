"""Run with python3 verify_unit5.py [preview URL] [output dir name]. Uses an isolated Chrome profile."""
from pathlib import Path
import json
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
url = sys.argv[1] if len(sys.argv) > 1 else (root / 'index.html').as_uri()
out = root / 'tmp/pdfs' / (sys.argv[2] if len(sys.argv) > 2 else ('published' if url.startswith('http') else 'unit5'))
out.mkdir(exist_ok=True, parents=True)
readings = json.loads((root / 'assets/readings.json').read_text())
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=not url.startswith('http'), args=['--force-device-scale-factor=1'] if url.startswith('http') else [])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('response', lambda r: errors.append((r.status,r.url)) if r.status>=400 else None)
    page.set_default_timeout(8000)
    page.goto(url)
    if len(page.frames) > 1:
        page.wait_for_function('document.querySelector("#page")!==null')
    def target():
        return page.frames[1] if len(page.frames) > 1 else page
    def get(sel):
        return target().locator(sel)
    def click(sel):
        target().click(sel)
    def wait(fn, arg=None):
        return target().wait_for_function(fn, arg=arg)
    wait('Number(document.querySelector("#seek").value)>0.25')
    def snap(name):
        page.screenshot(path=out/(name+'.png'))
    def seek(t):
        get('#seek').evaluate('(el,t)=>{el.value=t;el.dispatchEvent(new Event("input"))}', t)
    def audio(name):
        wait('n=>Array.from(document.querySelectorAll("audio")).some(a=>(a.dataset.clip===n||a.src.endsWith("/"+n+".mp3"))&&!a.paused&&a.currentTime>0)',arg=name)
    def activity(name):
        click(f'[data-ws="mode"][data-i="{name}"]')
    def go(p):
        click('#catalog')
        target().fill('#search',str(p))
        click(f'#results [data-p="{p+5}"]')
        wait('document.querySelector("#sheet img")?.naturalWidth>0')
    def ws(action,i):
        click(f'[data-ws="{action}"][data-i="{i}"]')
    try:
        for s,word,idx,t,ui,printed,count in [(readings[0],'water',15,45.1,'water',81,20),(readings[1],'died out',20,46.5,'island',89,23)]:
            key=s['page']
            if key==88:click('[data-book="88"]')
            assert s['title'] in get('#toPage').inner_text()
            wait('document.querySelector("#narration").readyState>=1')
            assert abs(get('#narration').evaluate('a=>a.duration')-s['duration'])<0.2
            for cue in s['lines']:
                seek((cue['begin']+cue['end'])/2)
                assert get('.current>span:last-child').text_content().startswith(cue['en']),cue
                assert get('#captions').text_content().startswith(cue['en']),cue
                assert str(cue['page']) in get('#toPage').inner_text(),cue
            for seconds in ([3,12,22.5,25.6,34.2,46,65.1,67] if key==80 else [8,19.5,24,32,35.7,42.5,47.2,53]):
                seek(seconds);snap(f'{key}-{seconds}')
            seek(t);click('#play');audio('read-'+str(key))
            wait('t=>Number(document.querySelector("#seek").value)>t+.18',arg=t)
            click('#play');seek(t);snap(ui)
            click(f'#captions [data-term="{word}"]');audio(f'unit-{key}-{idx}')
            assert word in get('#focusWord').inner_text()
            click('#toPage');assert get('#targetPage').input_value()==str(printed+5)
            click('[data-act="unit"]');assert str(printed) in get('#toPage').inner_text()
            click('[data-tab="words"]');assert get('.wswords article').count()==count
            ws('star',idx);click('[data-ws="filter"]');assert get('.wswords article').count()==1
            assert word in get('[data-ws="evidence"]').inner_text().lower()
            ws('evidence',idx);audio('read-'+str(key))
            wait('document.querySelector("#narration").paused')
            assert word in get('#captions').inner_text().lower()
            ws('scene',idx);snap('word'+str(key))
            ws('page',printed);assert get('#targetPage').input_value()==str(printed+5)
            click('#toFilm');click('[data-tab="read"]')
            seek(1.2);click('[data-line="0"] .speaker');audio('read-'+str(key))
            wait('document.querySelector("#narration").paused')
            assert abs(float(get('#seek').input_value())-s['lines'][0]['end'])<.1
            print('PASS',s['title'],len(s['lines']),'captions, narration, words and original pages')
        for p,choices in [(82,[1,0,2,1,0,2]),(83,[1,0,2,0,1,2,1,0,2]),(90,[1,0,2,1,2,0,1,2])]:
            if p!=83:
                go(p-2)
                assert get('#readerbar .gap-pill').is_visible()
                click('#readerbar .gap-pill');wait('document.querySelector("#sheet img")?.naturalWidth>0')
                assert get('#targetPage').input_value()==str(p+5)
                assert f'原页填空 0/{len(choices)}' in get('#readerbar .gap-pill').inner_text()
            go(p);snap(f'page{p}')
            assert get('.reader-page').first.locator('.unit-blank').count()==len(choices)
            click('#readerbar [data-act="in"]')
            if p==83:
                click('#readerbar .gap-pill');assert get('#readtip .gap-tip').is_visible()
                click('#readtip [data-act=dismiss]')
            for i,k in enumerate(choices):
                get('.reader-page').first.locator(f'[data-gap="{i}"]').click()
                if i==0:
                    click(f'[data-option="{(k+1)%3}"]');assert get('.miss').count()==1
                click(f'[data-option="{k}"]');assert get('.matched').count()==i+1
                click('#readtip [data-act=dismiss]')
            assert f'原页填空 {len(choices)}/{len(choices)}' in get('#readerbar .gap-pill').inner_text()
            click('[data-act=fit]');snap(f'solved{p}')
            click('#toLesson');assert get('#map').is_visible();assert get('.ws-gaps').is_visible();assert get('.wschoices .wrong').count()==1
            if p!=83:
                click('[data-ws=clip]');audio('read-'+str(p-2))
            for i in choices:click('[data-ws=next]')
            assert f'{len(choices)-1} / {len(choices)}' in get('.wsresult').inner_text()
            click('[data-ws=retry]');ws('answer',choices[0]);assert get('.wschoices .right').count()==1
            ws('page',p);assert get('.matched').count()==1
        print('PASS 23 original gaps, retries, scores, review and zoom')
        click('#toLesson');click('[data-tab="quiz"]');activity('listening');snap('listening')
        for name in ['helper','work','thirteen','learn','earthquake','after','over','ask','reply']:
            ws('listen',name);audio(name)
        for name,answers in [('listening',[1,0,2,1]),('warm',[2,0,1,1,0])]:
            activity(name)
            for k in answers:
                ws('answer',k);assert get('.wschoices .wrong').count()==0
                click('[data-ws=next]')
        activity('writing')
        can_store = target().evaluate('(()=>{try{localStorage.setItem("_t","1");localStorage.removeItem("_t");return true}catch{return false}})()')
        get('[data-field="0"]').fill('This profile is about a pigeon.')
        if not can_store:
            assert '无法保存' in get('#saveDraft').inner_text()
        get('[data-reflect="1"]').check()
        get('#assignment').select_option('91');assert get('[data-field="0"]').input_value()==''
        get('#assignment').select_option('92')
        assert get('[data-reflect="1"]').is_checked()
        assert get('#draft').inner_text()=='This profile is about a pigeon.'
        page.reload()
        if len(page.frames) > 1:
            page.wait_for_function('document.querySelector("#page")!==null')
        wait('Number(document.querySelector("#seek").value)>0.25')
        click('#toLesson');click('[data-tab="quiz"]');activity('writing')
        if can_store:
            assert get('[data-reflect="1"]').is_checked()
            assert get('#draft').inner_text()=='This profile is about a pigeon.'
        print('PASS listening, phonetics, warm-up, draft and self-assessment')
        for book_id, map_name, pin_count in [(80, 'pigeon-map.webp', 5), (88, 'dodo-map.webp', 4)]:
            click(f'[data-book="{book_id}"]')
            assert get('#map').is_visible()
            assert map_name in (get('#campus').get_attribute('src') or '')
            assert get('#pins .pin').count() == pin_count
            click('[data-pin="1"]');audio('read-'+str(book_id))
            click('#game')
            for _ in range(pin_count):
                for j in range(pin_count):
                    click(f'[data-pin="{j}"]')
                    if get('[data-act="round"]').count(): break
                click('[data-act="round"]')
            assert get('[data-act="again"]').count()
            click('#game')
            snap(f'live-{book_id}')
            for w,h in [(320,640),(390,844),(667,375),(844,390),(820,1180),(1024,768),(1440,900)]:
                page.set_viewport_size({'width':w,'height':h})
                overlap = target().evaluate('''() => {
                  const rects=Array.from(document.querySelectorAll('#map .flag,#map h1,#mapbar')).map(e=>e.getBoundingClientRect())
                  const map=document.querySelector('#map').getBoundingClientRect()
                  return rects.flatMap((a,i)=>[
                    ...(a.left<0||a.right>map.right+1?[i+' outside']:[]),
                    ...rects.map((b,j)=>i<j&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top?i+' overlaps '+j:null).filter(Boolean)])
                }''')
                assert not overlap, (book_id, w, h, overlap)
        print('PASS Unit 5 interactive classroom maps, pins, listening challenge and 7 viewports')
        page.set_viewport_size({'width':1280,'height':800})
        click('[data-book="80"]');click('#toFilm');click('[data-tab="read"]');seek(25.6)
        for w,h in [(320,640),(390,844),(667,375),(844,390),(820,1180),(1024,768),(1440,900)]:
            page.set_viewport_size({'width':w,'height':h});seek(25.6)
            wait('''()=>{
                const box=document.querySelector('#pane').getBoundingClientRect()
                const row=document.querySelector('.sentence.current').getBoundingClientRect()
                return row.top>=box.top-1&&row.bottom<=box.bottom+1
            }''')
            snap(f'screen-{w}')
            assert target().evaluate('''()=>['header','#lesson','aside','#pane','.timeline','.controls'].every(s=>{
              const el=document.querySelector(s);return el.scrollWidth<=el.clientWidth+1&&el.clientHeight>60*(s==='#pane')
            })'''),w
            if len(page.frames) > 1:
                bar = page.locator('#ui .bar').bounding_box()
                if bar:
                    assert not target().evaluate('''bar=>Array.from(document.querySelectorAll('.controls button')).some(b=>{
                      const r=b.getBoundingClientRect();return r.width&&r.left<bar.x+bar.width&&r.right>bar.x&&r.top<bar.y+bar.height&&r.bottom>bar.y
                    })''', bar), w
        assert not errors,errors
        print('PASS seven viewport sizes, no resource or script errors')
    except Exception:
        snap('error');print(errors, page.inner_text('body')[:400]);raise
    finally:
        try: page.close()
        except Exception: pass
        browser.close()
