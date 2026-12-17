"""Test the standalone book or a packaged sample with an isolated Chrome profile."""
from io import BytesIO
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
url = sys.argv[1] if len(sys.argv) > 1 else (root / 'index.html').as_uri()
out = root / 'tmp' / (sys.argv[2] if len(sys.argv) > 2 else 'unit6-tested')
out.mkdir(exist_ok=True, parents=True)
books = {s['page']: s for s in json.loads((root / 'assets/readings.json').read_text())}
screens = [(320,640), (390,844), (667,375), (844,390), (820,1180), (1024,768), (1440,900)]
gaps = {98:[1,0,2,0,1], 99:[1,2,1,1,1,0,2,2,0], 102:[1,2,0,1,2], 103:[0,1,1,0,2], 106:[0,1,0,2,1,0,1,0]}

def start():
    page.goto(url)
    wait('Number(document.querySelector("#seek").value)>.15')
    page.select_option('#unitSelect','6')
    wait('document.querySelector("#shelfBadge").textContent==="Unit 6"')

def seek(t):
    get('#seek').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("input"))}',t)

def snap(name):
    page.screenshot(path=out/(name+'.png'))

def audio(key):
    page.wait_for_function("""k=>Array.from(document.querySelectorAll("audio")).some(
        a=>(a.dataset.clip===k||a.src.endsWith('/'+k+'.mp3'))&&!a.paused&&a.currentTime>0&&!a.error)""",arg=key)

def ws(action,i):
    click(f'[data-ws="{action}"][data-i="{i}"]')

def go(p):
    click('#catalog')
    page.fill('#search', str(p))
    click(f'#results [data-made="1"][data-p="{p+5}"]')
    wait('document.querySelector("#sheet img")?.naturalWidth>0')
    assert get('#targetPage').input_value()==str(p+5)

def frame(t):
    seek(t)
    image=Image.open(BytesIO(get('#popbook').screenshot())).convert('RGB').resize((160,100))
    assert max(ImageStat.Stat(image).stddev)>10, ('blank canvas', t)
    return image

def film(key, word, idx, example, seconds, total):
    click(f'[data-book="{key}"]')
    book=books[key]
    assert book['title'] in get('#toPage').inner_text()
    wait('document.querySelector("#narration").readyState>=1')
    assert abs(get('#narration').evaluate('a=>a.duration')-book['duration'])<.2
    for cue in book['lines']:
        seek((cue['begin']+cue['end'])/2)
        assert get('#captions').text_content().startswith(cue['en']), cue
        assert get('.current>span:last-child').text_content().startswith(cue['en']), cue
        assert str(cue['page']) in get('#toPage').inner_text()
    for t in seconds:
        seek(t)
        snap(f'film-{key}-{t}')
    for w,h in screens:
        page.set_viewport_size(dict(width=w,height=h))
        a=frame(seconds[1])
        b=frame(seconds[-2])
        assert max(ImageStat.Stat(ImageChops.difference(a,b)).mean)>3, (key,w)
        assert page.evaluate("""()=>['header','#lesson','aside','#pane','.timeline','.controls','#stories'].every(s=>{
            const el=document.querySelector(s);return el.scrollWidth<=el.clientWidth+1&&el.clientHeight>0
        })"""), (key,w)
        if w in (320,667): snap(f'film-{key}-screen-{w}')
    page.set_viewport_size(dict(width=1280,height=800))
    seek(example)
    click('#play')
    audio('read-'+str(key))
    click('#play')
    seek(example)
    click(f'#captions [data-term="{word}"]')
    audio(f'unit-{key}-{idx}')
    assert word in get('#focusWord').inner_text()
    click('#toPage')
    assert get('#targetPage').input_value()==str(key+6)
    click('[data-act="unit"]')
    click('[data-tab="words"]')
    assert get('.wswords article').count()==total
    ws('star',idx)
    click('[data-ws=filter]')
    assert get('.wswords article').count()==1
    ws('evidence',idx)
    audio('read-'+str(key))
    wait('document.querySelector("#narration").paused')
    assert word in get('#captions').inner_text()
    ws('scene',idx)
    snap(f'word-{key}')
    click('[data-tab=read]')
    seek(1.1)
    click('[data-line="0"] .speaker')
    audio('read-'+str(key))
    wait('document.querySelector("#narration").paused')
    assert abs(float(get('#seek').input_value())-book['lines'][0]['end'])<.1
    print('PASS',book['title'],len(book['lines']),'cues, voice, vocabulary, canvas at seven sizes')

def maps(key,clues):
    click(f'[data-book="{key}"]')
    wait('document.querySelector("#campus").naturalWidth>0')
    assert get('#pins .pin').count()==len(clues)
    for w,h in screens:
        page.set_viewport_size(dict(width=w,height=h))
        issues=page.evaluate("""()=>{
          const map=document.querySelector('#map').getBoundingClientRect()
          const boxes=[...document.querySelectorAll('#map .flag,#headline,#mapbar')].map(e=>e.getBoundingClientRect())
          return boxes.flatMap((a,i)=>[
            ...(a.left<map.left-1||a.right>map.right+1||a.top<map.top-1||a.bottom>map.bottom+1?[i+' outside']:[]),
            ...boxes.map((b,j)=>i<j&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top?[i,j]:null).filter(Boolean)])
        }""")
        assert not issues,(key,w,issues)
        if w in (320,844,1440): snap(f'map-{key}-{w}')
    for i in range(len(clues)):
        click(f'[data-pin="{i}"]')
        audio(f'{key}-{i}-0')
    click('#source')
    assert get('#targetPage').input_value()==str(key+6)
    click('#toLesson')
    click('#game')
    seen=set()
    for _ in clues:
        clip=get('audio:not(#narration)').get_attribute('data-clip')
        p,s,j=map(int,clip.split('-'))
        assert p==key and j==clues[s] and s not in seen
        seen.add(s)
        audio(clip)
        if s:
            click('[data-pin="0"]')
            assert '再听一遍' in get('#pane').inner_text()
        click(f'[data-pin="{s}"]')
        click('[data-act=round]')
    assert f'首次猜对 1 / {len(clues)}' in get('#pane').inner_text()
    click('#game')
    print('PASS map',key,'labels, source page, all hints and first-attempt score')

def original_pages():
    page.set_viewport_size(dict(width=1380,height=940))
    for p,answers in gaps.items():
        go(p)
        left=get('.reader-page').first
        assert left.locator('.unit-blank').count()==len(answers)
        assert get('.reader-page').count()==2
        click('[data-act=in]')
        for i,k in enumerate(answers):
            blank=left.locator(f'[data-gap="{i}"]')
            blank.click()
            if i==0:
                if p in (102,103):
                    click('.gap-tip button:not([data-option])')
                    audio('unit-6-vlog' if p==102 else 'unit-6-corn')
                click(f'[data-option="{(k+1)%3}"]')
                assert get('.miss').count()==1
            expected=get(f'[data-option="{k}"]').text_content()
            click(f'[data-option="{k}"]')
            assert blank.text_content()==expected
            assert left.locator('.matched').count()==i+1
            click('#readtip [data-act=dismiss]')
        click('[data-act=fit]')
        left.screenshot(path=out/f'page-{p}.png')
        click('[data-act=live]')
        assert get('.wschoices .wrong').count()==1,p
        if p==98:
            click('[data-ws=clip]')
            audio('read-96')
            assert get('.wschoices .wrong').count()==1
        for _ in answers:
            click('[data-ws=next]')
        assert f'{len(answers)-1} / {len(answers)}' in get('.wsresult').inner_text()
    assert '32 / 32' in get('.ws-gaps-head').inner_text()
    click('[data-ws=retry]')
    ws('answer',0)
    click('.gap-cta')
    assert get('.matched').count()==1
    page.keyboard.press('ArrowRight')
    assert get('#targetPage').input_value()=='113'
    page.keyboard.press('ArrowLeft')
    assert get('#targetPage').input_value()=='111'
    print('PASS 32 gaps, accepted alternatives, audio, retries, shared scoring and spreads')

def workshop():
    go(101)
    click('[data-act=live]')
    for n in ['helper','make','cake','great','taste','buy','try','light','high','enjoy','oil','coin','joy','ask','reply']:
        ws('listen','unit-6-'+n)
        audio('unit-6-'+n)
    for p,key in [(102,'vlog'),(103,'corn')]:
        ws('track',p)
        click('[data-ws=retry]')
        ws('listen','unit-6-'+key)
        audio('unit-6-'+key)
    for mode,answers in [('listening',[1,0,0,1]),('warm',[2,0,1,0,1,1])]:
        ws('mode',mode)
        for k in answers:
            ws('answer',k)
            assert not get('.wschoices .wrong').count()
            click('[data-ws=next]')
    for p in [100,107,108]:
        go(p)
        click('[data-act=live]')
        assert get('#assignment').input_value()==str(p)
        get('[data-field="0"]').fill(f'Draft {p}')
    get('[data-reflect="1"]').check()
    page.reload()
    wait('Number(document.querySelector("#seek").value)>.15')
    go(109)
    click('[data-act=live]')
    assert get('[data-reflect="1"]').is_checked()
    for p in [100,107,108]:
        get('#assignment').select_option(str(p))
        assert get('#draft').inner_text()==f'Draft {p}'
    print('PASS warm-up, 17 listening clips, three drafts and reflection after reload')

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport=dict(width=1280,height=800))
    wait,click,get=page.wait_for_function,page.click,page.locator
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    page.set_default_timeout(10000)
    try:
        start()
        film(96,'sugar',13,38,[5,13,26,38,50,57,64],22)
        film(104,'green tea',10,30,[4,15,22,30,40,46,57],26)
        click('#toLesson')
        maps(96,[0,0,1,2,0])
        maps(104,[0,0,0])
        original_pages()
        workshop()
        assert not errors,errors
        print('PASS no script or resource errors')
    except Exception:
        print(errors,page.inner_text('body')[:300])
        snap('error')
        raise
    finally:
        browser.close()
