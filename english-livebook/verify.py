from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
root=Path(__file__).resolve().parent
tmp=root/'tmp/pdfs'
tmp.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    br=p.chromium.launch(channel="chrome")
    tab=br.new_page()
    errors=[]
    tab.on('pageerror',lambda e: errors.append(str(e)))
    tab.on('console',lambda msg: print(msg.type,msg.text[:160]) if msg.type=='error' else None)
    tab.set_default_timeout(5000)
    tab.goto((root/'index.html').as_uri())
    def shot(name):
        tab.evaluate('document.fonts.ready')
        tab.screenshot(path=tmp/f'{name}.png')
    click=tab.click
    get=tab.locator
    if errors:print(errors)
    assert get('#film').is_visible(),tab.inner_text("body")[:250]
    tab.wait_for_function("Number(document.querySelector('#seek').value)>.23")
    def seek(t):
        get('#seek').evaluate("(el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))}",t)
    tab.select_option('#unitSelect','starter')
    assert 'Know your school' in get('#toPage').inner_text()
    for w,h in [(1280,800),(390,844)]:
        tab.set_viewport_size({'width':w,'height':h})
        def pixels():
            return get('#popbook').evaluate("""c=>{
              const tiny=document.createElement('canvas')
              tiny.width=64;tiny.height=48
              const ctx=tiny.getContext('2d')
              ctx.drawImage(c,0,0,64,48)
              return Array.from(ctx.getImageData(0,0,64,48).data).filter((_,i)=>i%4===0)
            }""")
        seek(46)
        a=pixels()
        assert max(a)-min(a)>90
        click('#play')
        tab.wait_for_function("Number(document.querySelector('#seek').value)>46.29")
        click('#play')
        b=pixels()
        assert sum(abs(x-y)>5 for x,y in zip(a,b))>30
        assert b==pixels()
        rect=get('#popbook').bounding_box()
        midx=rect['x']+rect['width']/2
        midy=rect['y']+rect['height']/2
        tab.mouse.move(midx,midy)
        tab.mouse.down()
        tab.mouse.move(midx+54,midy,steps=4)
        tab.mouse.up()
        assert b!=pixels()
        click('#center')
        print('Verified 3D pixels, motion, pause and orbit at',w)
        for s in ([0,6,13,18,22,30,35,39,46,51.45,60] if w>400 else [6,22,46]):
            seek(s)
            shot(f'v{w}-{s}')
        seek(13)
        click('#captions [data-term="students"]')
        assert get('#focusWord').is_visible()
        click('#play')
        tab.wait_for_function("Number(document.querySelector('#seek').value)>13.1")
        click('#play')
        assert tab.evaluate("document.body.scrollWidth<=innerWidth")
    click('#toLesson')
    click('[data-act="prevPart"]') if get('[data-act="prevPart"]').is_enabled() else None
    for w,h in [(1440,900),(390,844),(1280,720),(320,640),(820,1180),(1024,768),(844,390)]:
        tab.set_viewport_size({'width':w,'height':h})
        shot(str(w))
        print(w, errors, tab.evaluate('''() => {
          const rects=Array.from(document.querySelectorAll('.flag,h1,#mapbar')).map(e=>e.getBoundingClientRect())
          const map=document.querySelector('#map').getBoundingClientRect()
          return rects.flatMap((a,i)=> [
             ...(a.left<0||a.right>map.right?[i+' outside']:[]),
             ...rects.map((b,j)=>i<j&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top?i+' overlaps '+j:null).filter(Boolean)])}'''))
    if errors: raise ValueError(errors)
    tab.set_viewport_size({'width':1366,'height':810})
    click('[data-pin="2"]')
    tab.wait_for_function("()=>{const a=document.querySelector('audio');return a.src.endsWith('/2-0.mp3') && a.currentTime>.05}")
    click('#play')
    click('[data-line="3"]')
    tab.wait_for_function("()=>{const a=document.querySelector('audio');return a.src.endsWith('/2-3.mp3') && a.currentTime>.05}")
    shot('building')
    click('[data-tab="words"]')
    get('[data-act="star"]').first.click()
    click('[data-act="filter"]')
    assert get('.word').count()==1
    click('[data-tab="quiz"]')
    for v in ('false','true','true','false'):
        click('[data-value="'+v+'"]')
        assert '答对了' in get('.feedback').inner_text()
        click('[data-evidence]')
        click('[data-act="nextQ"]')
    assert '4 / 4' in get('.exercise').inner_text()
    click('#game')
    for i in range(4):
        for j in range(1,5):
            click('[data-pin="'+str(j)+'"]')
            if get('[data-act="round"]').count():break
        click('[data-act="round"]')
    assert get('[data-act="again"]').count()
    click('#game')
    click('#source')
    tab.wait_for_function("document.querySelector('#sheet img')?.naturalWidth>0")
    shot('reader')
    click('#catalog')
    tab.fill('#search','playground')
    click('#results [data-p="11"]')
    assert get('.found').count()
    get('.found').first.click()
    assert get('#readtip').is_visible()
    click('#readerbar [data-act=in]')
    if get('#readerbar [data-act=spread]').get_attribute('aria-pressed')=='true':
        click('#readerbar [data-act=spread]')
    click('[data-place="1"]')
    click('[data-choice="3"]')
    assert get('.miss').count()==1
    click('[data-choice="1"]')
    assert get('.matched').count()==1
    click('#readerbar [data-act=next]')
    assert get('#targetPage').input_value()=='12'
    click('[data-act="fit"]')
    for place in (3,4):
        click('[data-place="'+str(place)+'"]')
        click('[data-choice="'+str(place)+'"]')
    assert get('.matched').count()==2
    shot('match')
    click('[data-act=live]')
    assert 'Building 2' in get('.part').inner_text()
    example=br.new_page()
    example.set_content('<p>English custom PDF import</p>')
    sample=example.pdf(path=tmp/'example.pdf')
    tab.set_input_files('#file',tmp/'example.pdf')
    get('#sheet canvas').wait_for()
    get('.token').first.wait_for()
    assert get('.token').first.get_attribute('aria-label')=='English'
    if len(sys.argv)>1:
        tab.set_input_files('#file',sys.argv[1])
        get('#film').wait_for(timeout=25000)
        assert 'Pigeon surprise' in get('#toPage').inner_text()
    assert not errors,errors
    print('PASS audio playback, vocabulary, quiz, listening, reader, import')
    br.close()
