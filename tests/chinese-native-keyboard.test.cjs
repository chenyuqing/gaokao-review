const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../chinese-app/ios.js'),'utf8');
function open(platform){
 const classes=new Set(),insets={},scrolls=[],children=[],events={},buttonEvents={};let blurred=false;
 const input={value:'保留我的原稿',matches:()=>true,scrollIntoView:o=>scrolls.push(o),blur(){blurred=true;}};
 const root={classList:{add:c=>classes.add(c),contains:c=>classes.has(c),toggle(c,on){on?classes.add(c):classes.delete(c);}},style:{setProperty:(k,v)=>insets[k]=v}};
 const toolbar={querySelector:()=>({addEventListener:(t,fn)=>buttonEvents[t]=fn}),addEventListener:(t,fn)=>events[t]=fn};
 const window=platform==='ios'?{webkit:{messageHandlers:{tutor:{}}}}:platform==='android'?{TutorNative:{}}:{};
 const document={documentElement:root,activeElement:input,body:{append:e=>children.push(e)},createElement:()=>toolbar};
 vm.runInNewContext(source,{window,document,requestAnimationFrame:fn=>fn()});
 return {window,classes,insets,scrolls,children,input,buttonEvents,events,blurred:()=>blurred};
}
test('Android keyboard hides navigation and keeps the existing draft focused in view',()=>{
 const h=open('android');assert.equal(typeof h.window.chineseNativeViewport,'function');
 h.window.chineseNativeViewport({keyboard:true});assert.ok(h.classes.has('keyboard-open'));assert.equal(h.scrolls.length,1);assert.equal(h.input.value,'保留我的原稿');assert.equal(h.blurred(),false);
 assert.equal(h.insets['--safe-bottom'],'0px');assert.equal(h.children.length,0);
 h.window.chineseNativeViewport({keyboard:true});assert.equal(h.scrolls.length,1);
 h.window.chineseNativeViewport({keyboard:false});assert.equal(h.classes.has('keyboard-open'),false);
 h.window.chineseNativeViewport({keyboard:true});assert.equal(h.scrolls.length,2);
});
test('iOS retains native safe areas and its keyboard dismiss control',()=>{
 const h=open('ios');h.window.chineseNativeViewport({top:22,bottom:12,keyboard:true});
 assert.ok(h.classes.has('native-ios'));assert.equal(h.insets['--safe-top'],'22px');assert.equal(h.insets['--safe-bottom'],'12px');assert.equal(h.children.length,1);
 let prevented=false;h.events.pointerdown({preventDefault(){prevented=true;}});assert.ok(prevented);
 h.buttonEvents.click();assert.ok(h.blurred());h.window.chineseNativeViewport({keyboard:false});assert.equal(h.classes.has('keyboard-open'),false);
});
test('browser page does not install native keyboard handling',()=>{
 const h=open('browser');assert.equal(h.window.chineseNativeViewport,undefined);assert.equal(h.children.length,0);assert.equal(h.classes.size,0);
});
