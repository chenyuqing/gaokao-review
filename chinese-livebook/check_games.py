"""Offline classroom games. Select known questions from the actual teacher UI."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json

Path('tmp').mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    t=b.new_page(offline=True,viewport={'width':1250,'height':800})
    t.set_default_timeout(4500)
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.goto(Path('index.html').resolve().as_uri()+'#games')
    el=t.locator
    def btn(a):return el(f'[data-park="{a}"]')
    def click(a):btn(a).click()
    def mode(i):el(f'[data-do="mode:{i}"]').click()
    def progress():return t.evaluate("JSON.parse(localStorage.getItem('xigua.chinese.g1.u6.v1'))")
    def answer(values,target,key=None):
        i=values.index(target)
        if key:t.keyboard.press(key[i])
        else:click('pick:'+str(i))
    def custom(i,book='lesson',which=0):
        click('settings');el('#park-game').select_option(str(i))
        el('#park-book').select_option(book)
        click('toggle');assert btn('apply').is_disabled()
        el('.park-pool input').nth(which).check();assert '1 题' in btn('apply').inner_text()
        click('apply');assert el('.park-bar span').inner_text()=='1 / 1'
    def done():
        click('next');assert el('.park-end h2').is_visible()
        click('word:0');t.wait_for_function('document.querySelector("#voice").currentTime>0')
    def fit():
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'), t.viewport_size
        bad=t.evaluate('''Array.from(document.querySelectorAll('#park button')).filter(b=>b.scrollWidth>b.clientWidth+2).map(b=>[b.dataset.park,b.scrollWidth,b.clientWidth])''')
        assert not bad,(t.viewport_size,bad)
    assert el('.park-card').count()==8
    el('#catalog').click();el('#query').fill('游戏');assert el('.tocrow').count()==5
    el('[data-do="open:76,4"]').click();assert '小书包' in el('.park-banner').inner_text()
    el('[data-do="lesson:0"]').click()
    custom(0);click('sound');t.wait_for_function('document.querySelector("#voice").currentTime>0')
    chars=el('.park-doll span').all_text_contents();assert len(set(chars))==4
    click('settings');assert el('.park-pool input:checked').count()==1
    el('#park-game').select_option('3');t.keyboard.press('Escape');assert el('.park-doll span').all_text_contents()==chars
    click('pick:'+str(next(i for i,c in enumerate(chars) if c!='对')));assert progress()['missed']==['对']
    answer(chars,'对','1234');done();assert progress()['missed']==['对'] and el('.retry-word').count()==1
    click('retry');answer(el('.park-doll span').all_text_contents(),'对');done();assert progress()['missed']==[]
    click('home');custom(1);assert el('.park-judge>span').inner_text()=='duì'
    click('again');click('accept');t.keyboard.press('ArrowLeft');assert el('.aimed span').inner_text()=='小猫'
    t.keyboard.press('ArrowRight');t.keyboard.press('Space');done();assert el('.retry-word').count()==1
    click('home');custom(2)
    assert el('.park-shelf b').all_text_contents()=='云对雨 雪对风 花对树 鸟对虫 山清对水秀 柳绿对桃红'.split()
    click('card:1');assert el('.park-error').count()==1
    click('card:0');assert el('.park-text').get_attribute('aria-label')=='云对雨 yún duì yǔ'
    click('accept');assert el('.park-basket .park-text').is_visible();done();click('home')
    custom(3);click('accept');click('food:4');assert el('.park-cake i').count()==1
    done();assert el('.park-cake i').count()==1;click('home')
    custom(4);sets=[el(f'[data-team="{i}"] button').evaluate_all('bs=>bs.map(b=>b.firstChild.textContent)') for i in range(2)]
    assert sorted(sets[0])==sorted(sets[1]);t.keyboard.press('asd'[(sets[0].index('duì')+1)%3]);assert el('.park-error').count()==1
    answer(sets[1],'duì','jkl');assert 'duì' not in el('[data-team="1"]').inner_text();answer(sets[0],'duì','asd');done()
    assert '桃子队获胜'==el('.park-end h2').inner_text() and '桃子队 2 分' in el('.park-end p').inner_text();click('home')
    custom(5,'1',3);assert '木' in el('.park-prompt').inner_text()
    paths=json.loads(Path('node_modules/hanzi-writer-data/木.json').read_text())['strokes']
    for j,path in enumerate(paths):
        for i,keys in enumerate(('asd','jkl')):
            opts=el(f'[data-team="{i}"] button svg g path:last-child').evaluate_all("ps=>ps.map(p=>p.getAttribute('d'))")
            if i==0 and j==0:t.keyboard.press(keys[(opts.index(path)+1)%3]);assert el('.park-error').count()==1
            answer(opts,path,keys)
    done();assert '青瓜队获胜'==el('.park-end h2').inner_text();click('home')
    custom(6);tones=el('.park-goose span').all_text_contents();assert set(tones)==set('duī duí duǐ duì'.split())
    answer(tones,'duī');answer(tones,'duì');done();click('home')
    custom(7);assert el('.park-syllable').inner_text()=='huā'
    for part in ['h','u','ā']:
        answer(el('.park-part').all_text_contents(),part,'123')
        if part=='h':
            el('[data-do="source"]').click();click('back');assert el('.park-train .hit').inner_text()=='h'
    assert ''.join(el('.park-train span').all_text_contents())=='huā';click('depart');done();click('home')
    t.reload();assert el('.park-cover b').count()==7
    el('[data-do="lesson:1"]').click();assert el('.park-cover b').count()==1
    el('[data-do="lesson:0"]').click()
    click('settings');el('#park-book').select_option('all');assert el('.park-pool input').count()==51
    el('#park-limit').select_option('3');click('apply');assert el('.park-bar span').inner_text()=='1 / 3';click('home')
    custom(0);answer(el('.park-doll span').all_text_contents(),'对');mode(1);t.wait_for_timeout(1120)
    assert not el('#park').count() and el('#voice').evaluate('a=>a.paused');mode(4)
    t.emulate_media(reduced_motion='reduce');custom(3);click('accept');click('food:5');done();click('home')
    for w,h in [(1250,800),(820,690),(390,844),(320,640)]:
        t.set_viewport_size(dict(width=w,height=h));fit()
        click('settings');fit();click('close')
        for i in range(8):
            click(f'play:{i}');fit()
            if i==2:click('card:0');fit()
            if w in [1250,390]:t.screenshot(path=f'tmp/game-{i}-{w}.png',full_page=True)
            click('home')
    t.set_viewport_size(dict(width=1250,height=800))
    lessons=['对韵歌','日月明','小书包','升国旗','语文园地六']
    shelves=['云对雨 雪对风 花对树 鸟对虫 山清对水秀 柳绿对桃红','力气 尘土 双手 金黄 树林 森林 关心 开心','橡皮 尺子 作业本 笔袋 铅笔 转笔刀','中国 国旗 五星红旗','学校 老师 工厂 工人 医院 医生 传达室 门卫']
    letters=['对歌雨风虫清绿桃红','力尖尘众双林森不条心金','包尺作业笔刀宝贝少课早','升国旗中们声起多么向立','老师工厂医院生门卫']
    grids=['云雨虫山水','力男土木心','尺本刀不少','中五风立正','工厂门卫']
    trains=['花鸟','田小尖双条黄变关','小橡作铅转天校','国飘多向','校传家年写桥花莲小作端花朵黄光果天']
    for u,name in enumerate(lessons):
        el(f'[data-do="lesson:{u}"]').click()
        assert name in el('.park-banner').inner_text()
        click('settings')
        for game in range(8):
            el('#park-game').select_option(str(game))
            assert el('#park-book').input_value()=='lesson' and el('#park-book option').count()==7
            pool=el('.park-pool label span').evaluate_all('rows=>rows.map(r=>r.firstChild.textContent.trim())')
            refs=el('.park-pool em').all_text_contents()
            assert pool and all(name in ref for ref in refs),(name,game,refs)
            if game in (0,1):assert pool==list(letters[u])
            if game in (4,6):assert pool==list(letters[u].replace('们','').replace('么',''))
            if game==2:assert pool==shelves[u].split()
            if game==3:assert pool[0]==['云对雨','日月明','我的小书包','五星红旗','你们'][u]
            if game==5:assert pool==list(grids[u])
            if game==7:assert pool==list(trains[u])
        click('close')
        for game in range(8):
            click('play:'+str(game));assert name in el('.park-origin').inner_text()
            assert name in el('#stage').get_attribute('data-context')
            if game==2:
                assert el('.park-shelf b').all_text_contents()==shelves[u].split()
                t.screenshot(path=f'tmp/lesson-{u}-shop.png',full_page=True)
            if game==7:assert el('.park-syllable').inner_text()!='guā'
            click('home')
    custom(2,'2',5);click('card:5');assert el('.park-text').get_attribute('aria-label')=='转笔刀 zhuàn bǐ dāo'
    assert '小书包' in el('.lessons .active').inner_text() and '语文园地六' not in el('#stage').get_attribute('data-title')
    click('page');t.wait_for_function('document.querySelector(".park-sheet img")?.naturalWidth>1000')
    assert '081.jpg' in el('.park-sheet img').get_attribute('src') and el('.park-sheet mark').is_visible()
    t.screenshot(path='tmp/lesson-2-source.png');click('back');assert btn('accept').is_visible()
    click('accept');done();assert '小书包 · 第 76 页' in el('.park-summary').inner_text();click('home')
    custom(3,'0',4)
    for w,h in [(1250,800),(820,690),(390,844),(320,640)]:
        t.set_viewport_size(dict(width=w,height=h));fit()
        assert el('.park-text').get_attribute('aria-label')=='山清对水秀 shān qīng duì shuǐ xiù'
        t.evaluate('window.scrollTo(0,0)');t.screenshot(path=f'tmp/long-{w}.png',full_page=True)
    assert not errors,errors
    b.close();print('OK: 5 lessons, 8 games, page links, audio, retry, score, keyboard, settings, navigation, 4 widths')
