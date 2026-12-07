const failures=[],checks=[];
const check=(name,ok)=>{checks.push(name);if(!ok)failures.push(name);};
const click=selector=>{const e=document.querySelector(selector);if(!e)throw Error('Missing '+selector);e.click();};
const frame=()=>new Promise(r=>setTimeout(r,40));
const saved=()=>JSON.parse(localStorage.getItem('gaokao-math-progress-v2'));
const change=(id,value)=>{const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
const imageReady=async()=>{const img=document.querySelector('.atlas-image');await img.decode();await frame();return img;};
const fits=label=>check(label,document.documentElement.scrollWidth<=innerWidth+1);
click('[data-route="map"]');click('[data-action="learn-graph"]');await frame();
check('viewport '+expectedWidth,innerWidth===expectedWidth);check('reviewed atlas replaces local graph',!!document.querySelector('#atlas-map-select')&&!document.querySelector('.graph-focus'));
const initialEvents=saved().learning.events.length;
for(const m of MathLearningMaps.maps){
 change('atlas-map-select',m.id);const img=await imageReady();check(m.id+' local image decoded',img.naturalWidth===1792&&img.naturalHeight===1008);fits(m.id+' fits');
 check(m.id+' node buttons',document.querySelectorAll('.atlas-node-list button').length===m.nodes.length);
 for(const n of m.nodes){click('.atlas-node-list [data-id="'+n.id+'"]');check(n.id+' correct panel',document.querySelector('.atlas-node-heading h2')?.textContent===n.title);
  const hot=document.querySelector('.atlas-hotspot[data-id="'+n.id+'"]'),r=hot.getBoundingClientRect(),im=document.querySelector('.atlas-image').getBoundingClientRect();
  check(n.id+' geometry aligned',Math.abs((r.left-im.left)/im.width-n.bounds[0]/m.width)<.002);}
}
check('map browsing adds no exposure',saved().learning.events.length===initialEvents);
change('atlas-map-select','00');click('.atlas-node-list [data-id="map-00-probability"]');click('.atlas-topic-links [data-id="05a"]');check('overview links to topic',document.querySelector('#atlas-map-select').value==='05a');
change('atlas-map-select','01');await imageReady();click('.atlas-node-list [data-id="map-01-derivative"]');click('[data-action="atlas-locate"]');await frame();check('zoom saved',saved().learning.atlas.positions['01'].zoom===2.5);fits('zoom contained');
click('[data-action="atlas-expand"]');check('expanded map',!!document.querySelector('.atlas-canvas.is-expanded'));window.handleReviewBack();check('native back closes expanded map',!document.querySelector('.atlas-canvas.is-expanded'));
click('[data-route="today"]');click('[data-route="map"]');await imageReady();check('map and node survive navigation',document.querySelector('#atlas-map-select').value==='01'&&document.querySelector('.atlas-node-heading h2').textContent==='导数');
check('zoom restored after navigation',saved().learning.atlas.positions['01'].zoom===2.5);
for(const e of MathLearningMaps.examples){
 const id=e.contextNodes[0],n=MathLearningMaps.byNode[id];change('atlas-map-select',n.mapId);click('.atlas-node-list [data-id="'+id+'"]');
 const before=saved().learning.events.length;click('[data-action="atlas-example"][data-id="'+e.id+'"]');check(e.id+' prompt has complete instruction',document.querySelector('.atlas-problem').textContent.includes(e.intro));check(e.id+' prompt does not reveal help',saved().learning.events.length===before);
 for(let i=0;i<e.steps.length;i++){click('[data-action="atlas-reveal"]');check(e.id+' step '+i,document.querySelectorAll('.atlas-step').length===i+1);check(e.id+' no formula errors '+i,document.querySelectorAll('.katex-error').length===0);}
 const link=document.querySelector('.atlas-step-node');const target=link.dataset.id;link.click();await imageReady();check(e.id+' step selects correct node',saved().learning.atlas.nodeId===target);check(e.id+' highlight',document.querySelectorAll('.atlas-hotspot.step-linked').length>0);
 click('[data-action="atlas-resume-example"]');check(e.id+' returns to revealed example',document.querySelectorAll('.atlas-step').length===3);fits(e.id+' fits');
 click('.atlas-finish [data-action="atlas-method"]');check(e.id+' transfer route',document.querySelector('.learning-exercise')!==null&&saved().learning.view.nodeId===e.ownerId&&saved().learning.view.tab==='transfer');
 check(e.id+' exposure is present',saved().learning.events.some(x=>x.type==='exposure'&&x.nodeId===e.ownerId));
 window.handleReviewBack();check(e.id+' method returns to original example',document.querySelectorAll('.atlas-step').length===3);click('[data-action="atlas-close-example"]');
}
change('atlas-map-select','07');click('.atlas-node-list [data-id="map-07-amgm"]');click('[data-action="atlas-method"][data-id="amgm"][data-tab="check"]');click('[data-action="learn-option"][data-index="1"]');const draft=saved().learning.drafts.amgm;
window.handleReviewBack();click('[data-action="atlas-method"][data-id="amgm"][data-tab="method"]');check('direct method opens method tab',!!document.querySelector('.learning-method'));window.handleReviewBack();click('[data-action="atlas-method"][data-id="amgm"][data-tab="check"]');
check('unfinished choice retained',saved().learning.drafts.amgm.id===draft.id&&saved().learning.drafts.amgm.selected===1);check('viewing method marks draft assisted',saved().learning.drafts.amgm.hint===true);
window.handleReviewBack();click('[data-action="learn-tree"]');check('knowledge catalogue preserved',document.querySelectorAll('.knowledge-leaf').length===MathKnowledge.nodes.length);
click('[data-action="learn-graph"]');change('atlas-map-select','01');click('.atlas-node-list [data-id="map-01-derivative"]');await imageReady();
return {width:innerWidth,maps:12,nodePositions:99,examples:11,checks:checks.length,failures};
