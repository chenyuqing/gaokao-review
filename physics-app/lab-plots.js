/* Each curve and its moving cursor share exactly the same SI-valued function. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./lab-model.js'):root.PhysicsLab);if(typeof module==='object'&&module.exports)module.exports=api;else root.PhysicsPlots=api;})(globalThis,M=>{
'use strict';
const choices={projectile:[['y','竖直位移'],['x','水平位移'],['vy','竖直速度']],force:[['a','加速度']],circuit:[['power','输出功率'],['voltage','路端电压']],magnetic:[['radius','轨道半径'],['period','周期']],wave:[['y','质点振动']]};
function definition(id,v,key){
 key=choices[id].some(([k])=>k===key)?key:choices[id][0][0];
 let xMin=0,xMax,yMin=0,yMax,xLabel,yLabel,xUnit,yUnit,title,note,fn,current,reference=null;
 if(id==='projectile'){
  const m=M.projectile(v.v,v.h);xMax=m.duration;xLabel='时间 t / s';xUnit='s';
  const names={y:['竖直位移 y / m','m','向下位移随时间增大','曲线斜率逐渐变大，表示竖直速度越来越大。'],x:['水平位移 x / m','m','水平方向匀速','斜率不变；在同一时间间隔内，水平位移增量相等。'],vy:['竖直速度 vᵧ / (m/s)','m/s','竖直方向匀加速','直线的斜率为 g；从静止开始向下加速。']};
  [yLabel,yUnit,title,note]=names[key];fn=t=>m.point(t)[key];yMax=fn(xMax)*1.12;current=p=>p*xMax;
 }else if(id==='force'){
  xMax=30;xLabel='水平拉力 F / N';xUnit='N';yLabel='加速度 a / (m/s²)';yUnit='m/s²';title='合力决定加速度';
  fn=F=>M.force(v.m,v.mu,F).a;yMin=Math.min(0,fn(0));yMax=Math.max(1,fn(xMax));current=()=>v.pull;
  reference={x:v.mu*v.m*10,label:'F = f，a = 0'};note='同一质量、同一摩擦因数。横轴是拉力，不是时间；a<0 表示此刻向右减速。';
 }else if(id==='circuit'){
  xMin=0;xMax=12;xLabel='外电阻 R / Ω';xUnit='Ω';current=()=>v.R;fn=R=>M.circuit(v.emf,v.r,R)[key];
  if(key==='power'){yLabel='输出功率 P / W';yUnit='W';yMax=fn(v.r)*1.18;title='电阻越大，功率就越大？';reference={x:v.r,label:'R = r，输出功率最大'};note='固定电动势与内阻，功率先升后降；橙点是当前外电阻。';}
  else{yLabel='路端电压 U / V';yUnit='V';yMax=v.emf*1.08;title='路端电压趋近电动势';note='外电阻增大，电流减小，内阻上的电压降减小。';}
 }else if(id==='magnetic'){
  xMax=4;xLabel='速率 v / (m/s)';xUnit='m/s';current=()=>v.v;
  fn=speed=>key==='radius'?speed/v.B:M.magnetic(1,v.B).period;
  yLabel=key==='radius'?'半径 r / m':'周期 T / s';yUnit=key==='radius'?'m':'s';yMax=fn(4)*1.15;
  title=key==='radius'?'速度加倍，半径加倍':'改变速率，周期保持不变';note='固定 B、m 和 q。横轴是速率，不是时间；播放时橙点保持在当前参数处。';
 }else{
  xMax=1/v.f;xLabel='时间 t / s';xUnit='s';yLabel='位移 y/A（无量纲）';yUnit='';yMin=-1.2;yMax=1.2;
  fn=t=>M.wave(v.f,v.lambda,t,3).y;current=p=>p*xMax;title='只看 x = 3 m 的那个质点';note='上图是同一时刻各处的波形；下图是同一质点随时间的振动。纵轴 ±1 表示 ±A。';
 }
 const samples=Array.from({length:121},(_,i)=>{const x=xMin+(xMax-xMin)*i/120;return {x,y:fn(x)};});
 return {key,xMin,xMax,yMin,yMax,xLabel,yLabel,xUnit,yUnit,title,note,samples,reference:reference&&{...reference,y:fn(reference.x)},at:phase=>{const x=current(phase);return {x,y:fn(x)};}};
}
return {choices,definition};
});
