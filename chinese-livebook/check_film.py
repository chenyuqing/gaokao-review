from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from io import BytesIO
Path('tmp').mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    t=b.new_page(offline=True)
    t.set_default_timeout(5000)
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.on('console',lambda m:print(m.text[:280],flush=True) if m.type=='error' else None)
    t.goto(Path('index.html').resolve().as_uri())
    def click(a):
        t.locator(f'[data-do="{a}"]').first.click()
    def seek(s):
        t.wait_for_function("document.querySelector('audio').readyState>=1")
        t.locator('#seek').evaluate("(el,s)=>{el.value=s;el.dispatchEvent(new Event('input'))}",s)
        t.wait_for_timeout(180)
    def pixels():
        im=Image.open(BytesIO(t.locator('#popbook').screenshot())).convert('RGB').resize((120,80))
        assert max(ImageStat.Stat(im).stddev)>12
        return im
    for width,height in [(1280,810),(390,844)]:
        t.set_viewport_size(dict(width=width,height=height))
        for k,sec in enumerate([0,15.2,6,12,8,62]):
            click('lesson:'+str(k)) if k<5 else click('filmbook:7')
            seek(sec)
            shot=pixels()
            t.screenshot(path=f'tmp/film{k}-{width}.png')
            assert t.evaluate('document.documentElement.scrollWidth')<=width
            seek(sec+1 if k!=5 else 55)
            assert max(ImageStat.Stat(ImageChops.difference(shot,pixels())).mean)>0.7
        click('lesson:0')
        t.wait_for_timeout(400)
        before=pixels()
        box=t.locator('#popbook').bounding_box()
        t.mouse.move(width/2,box['y']+120)
        t.mouse.down()
        t.mouse.move(width/2+90,box['y']+158,steps=5)
        t.mouse.up()
        t.wait_for_timeout(200)
        assert max(ImageStat.Stat(ImageChops.difference(before,pixels())).mean)>2
        click('filmPlay')
        t.wait_for_function("document.querySelector('audio').currentTime>.15")
        click('filmPlay')
        click('toc')
        t.screenshot(path=f'tmp/toc-{width}.png')
        t.locator('#query').fill('乌鸦')
        click('page:97')
        t.wait_for_function("document.querySelector('img[alt=\"第 97 页\"]')?.naturalWidth>500")
        click('toc')
        t.locator('#query').fill('小书包')
        click('open:76,3')
        assert t.locator('#filmhead').inner_text().strip()=='小书包'
        click('explore')
        assert t.locator('#explore output').inner_text()=='哪些文具可以装进去？'
        t.screenshot(path=f'tmp/pack-{width}.png')
        click('lesson:1')
        for sec in (1.5,3.6,11.5,18,22,27,31):
            seek(sec)
            pixels()
            t.locator('#world').screenshot(path=f'tmp/crops-{width}-{sec}.png')
        click('lesson:4')
        click('filmbook:7')
        click('explore')
        assert t.locator('#explore output').inner_text()=='花生的果实长在泥土里。'
        assert float(t.locator('#seek').input_value())==62
        click('lesson:0')
    print('errors',errors)
    assert not errors
    b.close()
