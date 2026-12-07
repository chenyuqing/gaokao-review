(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./learning-map-data.js'):root.MathLearningMapData);if(typeof module==='object'&&module.exports)module.exports=api;else root.MathLearningMaps=api;})(typeof globalThis!=='undefined'?globalThis:this,D=>{
'use strict';
const maps=D.maps,examples=D.examples;
const byMap=Object.fromEntries(maps.map(m=>[m.id,m]));
const byNode=Object.fromEntries(maps.flatMap(m=>m.nodes.map(n=>[n.id,{...n,mapId:m.id}])));
const byExample=Object.fromEntries(examples.map(e=>[e.id,e]));
const nodeExamples=Object.fromEntries(Object.keys(byNode).map(id=>[id,examples.filter(e=>e.contextNodes.includes(id)||e.steps.some(s=>s.nodeIds.includes(id)))]));
const has=(o,id)=>typeof id==='string'&&Object.hasOwn(o,id);
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
function fresh(){return {mapId:'00',nodeId:'',exampleId:'',screen:'map',revealed:0,step:0,positions:{},methodReturn:false,mapScroll:0,methodScroll:0};}
function normalize(raw){const s=fresh(),v=raw&&typeof raw==='object'?raw:{};
 s.mapId=has(byMap,v.mapId)?v.mapId:'00';s.nodeId=has(byNode,v.nodeId)&&byNode[v.nodeId].mapId===s.mapId?v.nodeId:'';
 s.exampleId=has(byExample,v.exampleId)?v.exampleId:'';
 s.screen=s.exampleId&&v.screen==='example'?'example':'map';
 s.revealed=s.exampleId?Math.floor(clamp(v.revealed,0,byExample[s.exampleId].steps.length)):0;
 s.step=Math.floor(clamp(v.step,0,Math.max(0,s.revealed-1)));
 for(const m of maps){const p=v.positions?.[m.id];if(p&&typeof p==='object')s.positions[m.id]={zoom:clamp(p.zoom,1,5),x:clamp(p.x,0,1),y:clamp(p.y,0,1)};}
 s.methodReturn=v.methodReturn===true;s.mapScroll=clamp(v.mapScroll,0,1e6);s.methodScroll=clamp(v.methodScroll,0,1e6);return s;
}
return {maps,examples,byMap,byNode,byExample,nodeExamples,fresh,normalize,clamp};
});
