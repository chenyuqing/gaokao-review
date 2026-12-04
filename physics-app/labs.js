const PhysicsLabs=(()=>{
'use strict';
const specs={
 projectile:{title:'平抛运动',symbol:'x,y',node:'projectile',nodes:['projectile'],intro:'同一时间，两个方向。把速度调大，观察下落时间会不会变。',params:[['v','水平初速度',2,12,1,4,'m/s'],['h','下落高度',2,20,1,5,'m']],assumption:'忽略空气阻力；g=10 m/s²；竖直向下为正。图中箭头表示速度分量。',challenge:'高度不变，把水平初速度加倍。先预测：下落时间、射程各怎么变？'},
 force:{title:'受力与加速度',symbol:'ΣF',node:'newton',nodes:['newton','friction'],intro:'这是物体正在向右滑动的一个瞬间。拉力和摩擦力，谁决定加速度？',params:[['m','质量',1,5,.5,2,'kg'],['mu','动摩擦因数',0,.6,.05,.2,''],['pull','水平拉力',0,30,1,10,'N']],assumption:'水平面；物体当前向右滑动；g=10 m/s²。这里只分析瞬时受力，不把滑动摩擦公式用于停车后的静止状态。',challenge:'保持质量和摩擦因数不变，逐渐减小拉力。加速度为负时，物体此刻一定向左运动吗？'},
 circuit:{title:'电源与负载',symbol:'U–I',node:'circuit',nodes:['circuit'],intro:'转动负载旋钮，看看电流、端电压和输出功率如何一起变化。',params:[['emf','电动势',2,12,.5,6,'V'],['r','电源内阻',.5,4,.5,1,'Ω'],['R','外电阻',.5,12,.5,2,'Ω']],assumption:'直流纯电阻电路，电源电动势和内阻固定，忽略导线电阻。',challenge:'保持电动势和内阻不变，拖动外电阻。输出功率会一直增大吗？找一找最大值附近的关系。'},
 magnetic:{title:'磁场中的圆轨道',symbol:'qvB',node:'magnetic',nodes:['magnetic'],intro:'速度加倍，圆画得更大。绕一周的时间是否也加倍？',params:[['v','入射速率',1,4,.2,2,'m/s'],['B','磁感应强度',1,3,.2,2,'T']],assumption:'教学理想模型：正电荷 q=1 C、质量 m=1 kg；B 垂直纸面向里；忽略重力等其他力。箭头为瞬时速度，参数非真实微观粒子量级。',challenge:'保持 B 不变，只改变速率。比较半径和周期，解释为什么速率不改变周期。'},
 wave:{title:'波形与质点',symbol:'λf',node:'waves',nodes:['waves'],intro:'让波向右传播，追踪橙色质点。它会跟着波峰跑到右边吗？',params:[['f','波源频率',.5,2,.1,1,'Hz'],['lambda','波长',1,4,.2,2,'m']],assumption:'理想正弦横波，固定振幅。这里独立设定频率与波长来定义一列波；同时改变两者并不代表同一种介质中的真实调节。',challenge:'固定一个位置观察一整周期。说清“质点振动方向”和“波的传播方向”的区别。'}
};
let id='projectile',values={},phase=0,speed=1,playing=false,frame=0,last=null,lastPaint=0,root=null,plot=null,metric='',scene=null;
const M=PhysicsLab,F=PhysicsFormula;
const fmt=(n,d=2)=>Number(n.toFixed(d)).toString();
const esc=F.escape;
const animated=()=>['projectile','magnetic','wave'].includes(id);
const arrow=(x1,y1,x2,y2,color='#895068',key='')=>`<path ${key?`id="${key}"`:''} d="M${x1} ${y1}L${x2} ${y2}" stroke="${color}" stroke-width="2.2" fill="none" marker-end="url(#lab-arrow)"/>`;
const attr=(selector,attrs)=>{const el=root.querySelector(selector);if(el)for(const [key,val]of Object.entries(attrs))el.setAttribute(key,val);};
const put=(selector,text)=>{const el=root.querySelector(selector);if(el&&el.textContent!==text)el.textContent=text;};
function stop(){playing=false;cancelAnimationFrame(frame);last=null;const b=root?.querySelector('[data-lab-play]');if(b){b.textContent=phase>=1?'↺ 重播过程':'▶ 播放过程';b.setAttribute('aria-pressed','false');}}
function select(next){stop();id=specs[next]?next:'projectile';values=Object.fromEntries(specs[id].params.map(p=>[p[0],p[5]]));phase=0;speed=1;metric=PhysicsPlots.choices[id][0][0];}
function list(){return `<div class="lab-grid">${Object.entries(specs).map(([key,s])=>`<button class="lab-item lab-${key}" data-action="open-lab" data-id="${key}"><b aria-hidden="true">${s.symbol}</b><span class="lab-item-copy"><strong>${s.title}</strong><small>${s.intro}</small></span><span class="lab-open" aria-hidden="true">↗</span></button>`).join('')}</div>`;}
function view(next){
 if(id!==next||!Object.keys(values).length)select(next);const s=specs[id],isAnimated=animated();
 return `<button class="back-button" data-action="labs">‹ 全部实验</button><div class="page-intro lab-intro"><p class="eyebrow">看见规律 · 可交互模型</p><h1>${s.title}</h1><p>${s.intro}</p></div>
 <div class="lab-stage"><div class="lab-stage-head"><span class="lab-live-dot"></span><span>${isAnimated?'过程观察':'参数观察'}</span><output id="lab-clock" aria-live="off"></output></div><div id="lab-diagram" class="lab-diagram"></div>${isAnimated?`<div class="lab-playback"><div class="lab-play-row"><button class="primary" data-lab-play aria-pressed="false">▶ 播放过程</button><div class="lab-speed" role="group" aria-label="播放速度">${[.25,.5,1].map(s=>`<button data-lab-speed="${s}" aria-pressed="${s===speed}" aria-label="${s}倍速">${s}×</button>`).join('')}</div></div><label class="lab-time-label" for="lab-time"><span>物理时间</span><output id="out-time" for="lab-time"></output></label><input id="lab-time" data-lab-time type="range" min="0" max="1" step="0.001" value="${phase}" aria-label="过程进度"><div class="lab-moments" role="group" aria-label="跳到关键时刻">${[[0,'起点'],[.25,'¼ 时刻'],[.5,'½ 时刻'],[.75,'¾ 时刻'],[1,id==='projectile'?'落地':id==='magnetic'?'一周':'一周期']].map(([p,label])=>`<button data-lab-moment="${p}" aria-pressed="${phase===p}">${label}</button>`).join('')}</div><p class="playback-note">1×：现实 1 秒 = 模型 1 秒。拖动时间或参数会暂停。</p></div>`:''}</div>
 <div id="lab-values" class="lab-values" aria-live="off"></div>
 <section class="lab-chart-card" aria-labelledby="lab-chart-title"><div class="section-head"><div><p class="eyebrow">把现象连到图像</p><h2 id="lab-chart-title"></h2></div><span class="chart-legend"><i></i>当前</span></div><div class="lab-metrics" role="group" aria-label="图表物理量">${PhysicsPlots.choices[id].map(([key,label])=>`<button data-lab-metric="${key}" aria-pressed="${key===metric}">${label}</button>`).join('')}</div><div id="lab-chart"></div><output id="lab-chart-readout" aria-live="off"></output>${isAnimated?'<label class="lab-time-label" for="chart-time"><span>拖动时间，追踪曲线</span><output id="chart-time-value"></output></label><input id="chart-time" data-lab-time type="range" min="0" max="1" step="0.001" value="'+phase+'" aria-label="图表时间">':''}<p id="lab-chart-note"></p></section>
 <section class="lab-parameters"><div class="section-head"><h2>调一调，验证你的预测</h2><button class="text-button" data-lab-reset>重置</button></div><div class="lab-controls">${s.params.map(p=>`<label><span>${p[1]}<output id="out-${p[0]}" for="lab-${p[0]}">${values[p[0]]} ${p[6]}</output></span><input id="lab-${p[0]}" data-lab-param="${p[0]}" type="range" min="${p[2]}" max="${p[3]}" step="${p[4]}" value="${values[p[0]]}" aria-label="${p[1]}"></label>`).join('')}</div></section>
 <details class="lab-law"><summary>把图像写成公式 <span>展开查看 ↗</span></summary>${F.card(s.node)}</details><p class="lab-caption">${s.assumption}</p><section class="lab-challenge"><h3>先预测，再拖动</h3><p>${s.challenge}</p><button class="secondary" data-action="node" data-id="${s.node}" data-mode="transfer">做一道迁移检验 →</button></section>`;
}
function buildScene(){
 const v=values;let shapes='',labels=[];
 if(id==='projectile'){
  const m=M.projectile(v.v,v.h),scale=Math.min(260/m.range,146/v.h),sx=48,sy=55;scene={m,scale,sx,sy,arrowScale:Math.min(3,34/(10*m.duration),48/v.v)};
  let path='';for(let i=0;i<=80;i++){const p=m.point(i/80*m.duration);path+=(i?'L':'M')+(sx+p.x*scale)+' '+(sy+p.y*scale);}
  shapes=`<path d="M${sx} ${sy}V${sy+v.h*scale}H329" fill="none" stroke="#cba4ac" stroke-dasharray="3 4"/><path d="M35 ${sy+v.h*scale}H330" stroke="#a56a7d" stroke-width="2"/><path d="M30 ${sy+3}H${sx}" stroke="#80516a" stroke-width="4"/><path d="${path}" fill="none" stroke="#bc7895" stroke-width="2" stroke-dasharray="4 5"/><text x="18" y="139" transform="rotate(-90 18 139)">h = ${v.h} m</text><text x="42" y="28">→ vₓ 恒定</text><text x="225" y="28">↓ vᵧ 增大</text><path id="lab-trail" fill="none" stroke="#e76a3c" stroke-width="3"/>${arrow(0,0,0,0,'#895068','velocity-x')}${arrow(0,0,0,0,'#bf7147','velocity-y')}<circle id="lab-particle" r="7" fill="#e76a3c" stroke="#fff" stroke-width="2"/><text x="42" y="255">坐标：向右 x，向下 y · 视野自动缩放</text>`;
  labels=['下落时间','水平射程','水平速度','竖直速度'];
 }else if(id==='force'){
  const m=M.force(v.m,v.mu,v.pull);scene={m};
  shapes=`<path d="M25 190H335" stroke="#c0809b" stroke-width="3"/><rect x="135" y="116" width="70" height="74" rx="8" fill="#f7d8c4" stroke="#ba6e7f"/><text x="151" y="160">${v.m} kg</text>${arrow(170,116,170,66)}${arrow(170,190,170,236)}${v.pull?arrow(205,145,205+v.pull*3.5,145):''}${m.friction?arrow(135,145,135-m.friction*3.5,145,'#bf7147'):''}<text x="183" y="70">N</text><text x="183" y="239">mg</text><text x="229" y="128">F=${v.pull} N</text><text x="29" y="128">f=${fmt(m.friction)} N</text><text x="52" y="27">当前速度向右 →</text><text x="52" y="49">箭头表示力；加速度由合力决定</text>`;
  labels=['滑动摩擦力','水平合力','加速度（右为正）','瞬时趋势'];
 }else if(id==='circuit'){
  scene={m:M.circuit(v.emf,v.r,v.R)};
  shapes=`<path d="M65 67H154M206 67H295V205H65V147M65 117V67" fill="none" stroke="#ad6d86" stroke-width="3"/><path d="M43 117H87M52 147H78" stroke="#895068" stroke-width="4"/><rect x="154" y="55" width="52" height="24" fill="#f3d4c4" stroke="#ad6d86" stroke-width="2"/><text x="147" y="39">R = ${v.R} Ω</text><text x="23" y="111">+</text><text x="23" y="157">−</text><text x="89" y="120">ℰ = ${v.emf} V</text><text x="89" y="147">r = ${v.r} Ω</text><text x="103" y="241">电流 I = ${fmt(scene.m.current)} A</text>${arrow(227,67,270,67)}`;
  labels=['电流','路端电压','外电路功率','电源内耗'];
 }else if(id==='magnetic'){
  scene={m:M.magnetic(v.v,v.B)};const r=scene.m.radius*25;
  for(let j=62;j<240;j+=40)for(let i=30;i<340;i+=40)shapes+=`<path d="M${i-3} ${j-3}l6 6m-6 0l6-6" stroke="#cdb5c3"/>`;
  shapes+=`<circle cx="180" cy="138" r="${r}" stroke="#b07390" stroke-width="2" stroke-dasharray="4 5" fill="none"/><path id="lab-radius" stroke="#b890a2"/><circle cx="180" cy="138" r="3" fill="#895068"/><circle id="lab-particle" r="7" fill="#e76a3c" stroke="#fff" stroke-width="2"/>${arrow(0,0,0,0,'#895068','velocity-tangent')}<text x="24" y="27">正电荷 · B 向纸面内 ×</text><text x="24" y="260">速度沿切线 · 虚线表示完整轨道</text>`;
  labels=['轨道半径','周期'];
 }else{
  scene={};shapes=`<path d="M40 75H330M40 191H330" stroke="#dfbfc9" stroke-dasharray="3 5"/><path d="M40 60V211M40 133H334" stroke="#ac8195"/><path d="M185 68V203" stroke="#cf936d" stroke-dasharray="4 4"/><path id="wave-path" stroke="#9d5c80" stroke-width="2.7" fill="none"/><circle id="lab-particle" cx="185" r="7" fill="#e76a3c" stroke="#fff" stroke-width="2"/><text x="13" y="80">+1</text><text x="20" y="138">0</text><text x="13" y="196">−1</text><text x="20" y="28">y/A（无量纲）</text><text x="229" y="28">波向右传播 →</text>${[0,2,4,6].map(x=>`<text x="${40+x/6*290}" y="228" text-anchor="middle">${x}</text>`).join('')}<text x="302" y="251">x / m</text><text x="46" y="251">橙点固定在 x = 3 m</text>`;
  labels=['传播速度','振动周期'];
 }
 root.querySelector('#lab-diagram').innerHTML=`<svg viewBox="0 0 360 278" role="img" aria-label="${esc(specs[id].title)}示意图"><defs><marker id="lab-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#895068"/></marker></defs>${shapes}</svg>`;
 root.querySelector('#lab-values').innerHTML=labels.map((label,i)=>`<div><small>${label}</small><b id="lab-value-${i}"></b></div>`).join('');
}
const plotX=x=>52+(x-plot.xMin)/(plot.xMax-plot.xMin)*266;
const plotY=y=>185-(y-plot.yMin)/(plot.yMax-plot.yMin)*143;
function buildChart(){
 plot=PhysicsPlots.definition(id,values,metric);put('#lab-chart-title',plot.title);put('#lab-chart-note',plot.note);
 let marks='';for(let i=0;i<=4;i++){
  const x=plot.xMin+(plot.xMax-plot.xMin)*i/4,y=plot.yMin+(plot.yMax-plot.yMin)*i/4,px=plotX(x),py=plotY(y);
  marks+=`<path d="M52 ${py}H318M${px} 42V185" stroke="#eedfe1"/><text x="43" y="${py+4}" text-anchor="end">${fmt(y,1)}</text><text x="${px}" y="205" text-anchor="middle">${fmt(x,2)}</text>`;
 }
 if(plot.yMin<0)marks+=`<path d="M52 ${plotY(0)}H318" stroke="#ba94a4"/>`;
 const path=plot.samples.map((p,i)=>(i?'L':'M')+plotX(p.x)+' '+plotY(p.y)).join('');
 const ref=plot.reference;let reference='';if(ref)reference=`<path d="M${plotX(ref.x)} 42V185" stroke="#a1758c" stroke-dasharray="3 4"/><circle cx="${plotX(ref.x)}" cy="${plotY(ref.y)}" r="4" fill="#fff" stroke="#895068" stroke-width="2"/>`;
 root.querySelector('#lab-chart').innerHTML=`<svg viewBox="0 0 350 241" role="img" aria-label="${esc(plot.title)}；横轴${esc(plot.xLabel)}；纵轴${esc(plot.yLabel)}"><text class="axis-label" x="14" y="22">${esc(plot.yLabel)}</text>${marks}<path d="M52 42V185H318" stroke="#ba94a4" fill="none"/>${reference}<path d="${path}" fill="none" stroke="#895068" stroke-width="2.5"/><path id="chart-guide" fill="none" stroke="#e76a3c" stroke-dasharray="3 4"/><circle id="chart-point" r="6" fill="#e76a3c" stroke="#fff" stroke-width="2"/><text class="axis-label" x="318" y="233" text-anchor="end">${esc(plot.xLabel)}</text></svg>${ref?`<p class="chart-reference">◇ ${esc(ref.label)}：${fmt(ref.x)} ${plot.xUnit}</p>`:''}`;
 root.querySelectorAll('[data-lab-metric]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.labMetric===metric)));
}
function update(){
 if(!root?.querySelector('#lab-diagram')||!scene||!plot)return;
 const v=values,total=M.duration(id,v),time=phase*total;let data=[],description='';
 if(id==='projectile'){
  const {m,scale,sx,sy,arrowScale}=scene,p=m.point(time),x=sx+p.x*scale,y=sy+p.y*scale;
  attr('#lab-particle',{cx:x,cy:y});attr('#velocity-x',{d:`M${x} ${y}h${p.vx*arrowScale}`});attr('#velocity-y',{d:`M${x} ${y}v${p.vy*arrowScale}`,visibility:p.vy>0?'visible':'hidden'});
  attr('#lab-trail',{d:Array.from({length:41},(_,i)=>{const pt=m.point(time*i/40);return(i?'L':'M')+(sx+pt.x*scale)+' '+(sy+pt.y*scale);}).join('')});
  data=[fmt(m.duration)+' s',fmt(m.range)+' m',fmt(p.vx)+' m/s',fmt(p.vy)+' m/s'];description=`t=${fmt(time)} 秒，向下位移 ${fmt(p.y)} 米，水平位移 ${fmt(p.x)} 米。`;
 }else if(id==='force'){
  const m=scene.m;data=[fmt(m.friction)+' N',fmt(m.net)+' N',fmt(m.a)+' m/s²',m.a>1e-9?'向右加速':m.a< -1e-9?'向右减速':'速率不变'];description=`当前向右滑动，拉力${v.pull}牛，滑动摩擦${fmt(m.friction)}牛，加速度${fmt(m.a)}米每二次方秒。`;
 }else if(id==='circuit'){
  const m=scene.m;data=[fmt(m.current)+' A',fmt(m.voltage)+' V',fmt(m.power)+' W',fmt(m.heat)+' W'];description=`外电阻${v.R}欧姆，电流${fmt(m.current)}安，输出功率${fmt(m.power)}瓦。`;
 }else if(id==='magnetic'){
  const p=M.orbit(v.v,v.B,phase),x=180+p.x*25,y=138-p.y*25;
  attr('#lab-particle',{cx:x,cy:y});attr('#lab-radius',{d:`M180 138L${x} ${y}`});attr('#velocity-tangent',{d:`M${x} ${y}l${p.vx*8} ${-p.vy*8}`});
  data=[fmt(p.radius)+' m',fmt(p.period)+' s'];description=`运动 ${fmt(time)} 秒，已走${fmt(phase*360,0)}度，半径${fmt(p.radius)}米，速率保持${v.v}米每秒。`;
 }else{
  attr('#wave-path',{d:Array.from({length:181},(_,i)=>(i?'L':'M')+(40+i/180*290)+' '+(133-58*M.wave(v.f,v.lambda,time,i/30).y)).join('')});
  const y=M.wave(v.f,v.lambda,time,3).y;attr('#lab-particle',{cy:133-58*y});data=[fmt(v.f*v.lambda)+' m/s',fmt(1/v.f)+' s'];description=`t=${fmt(time)}秒，x=3米的质点位移y/A=${fmt(y)}，质点不沿x方向移动。`;
 }
 data.forEach((value,i)=>put('#lab-value-'+i,value));attr('#lab-diagram svg',{'aria-label':description});
 put('#lab-clock',animated()?`t = ${time.toFixed(2)} s`:'拖动下方参数，观察橙点');
 const point=plot.at(phase),px=plotX(point.x),py=plotY(point.y);attr('#chart-point',{cx:px,cy:py,'data-x':point.x,'data-y':point.y});attr('#chart-guide',{d:`M${px} 185V${py}H52`});
 put('#lab-chart-readout',id==='wave'?`当前时刻 ${fmt(point.x)} s → y/A = ${fmt(point.y)}`:`${id==='projectile'?'当前时刻':'当前参数'} ${fmt(point.x)} ${plot.xUnit} → ${fmt(point.y)} ${plot.yUnit}`);
 if(animated()){
  root.querySelectorAll('[data-lab-time]').forEach(range=>{range.value=phase;range.setAttribute('aria-valuetext',`${time.toFixed(2)}秒，共${total.toFixed(2)}秒`);});put('#out-time',`${time.toFixed(2)} / ${total.toFixed(2)} s`);put('#chart-time-value',`${time.toFixed(2)} s`);
  root.querySelectorAll('[data-lab-moment]').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(Number(b.dataset.labMoment)-phase)<.001)));
 }
}
function redraw(){buildScene();buildChart();update();}
function tick(timestamp){
 if(!playing)return;const elapsed=last===null?0:(timestamp-last)/1000;last=timestamp;
 phase=M.advance(phase,elapsed,speed,M.duration(id,values));
 if(timestamp-lastPaint>=1000/30||phase>=1){lastPaint=timestamp;update();}
 if(phase>=1){stop();return;}frame=requestAnimationFrame(tick);
}
function mount(el){root=el;redraw();}
function handle(event){const el=event.target;
 if(el.matches('[data-lab-param]')){
  stop();const spec=specs[id].params.find(p=>p[0]===el.dataset.labParam);if(!spec||!Number.isFinite(Number(el.value)))return true;
  const previousTime=phase*M.duration(id,values);values[spec[0]]=Math.max(spec[2],Math.min(spec[3],Number(el.value)));if(animated())phase=Math.min(1,previousTime/M.duration(id,values));put('#out-'+spec[0],fmt(values[spec[0]])+' '+spec[6]);redraw();stop();return true;
 }
 if(el.matches('[data-lab-time]')){stop();phase=Math.max(0,Math.min(1,Number(el.value)||0));update();stop();return true;}return false;
}
function click(el){
 if(el.matches('[data-lab-play]')){if(playing)stop();else{if(phase>=1)phase=0;playing=true;last=null;lastPaint=0;el.textContent='Ⅱ 暂停过程';el.setAttribute('aria-pressed','true');update();frame=requestAnimationFrame(tick);}return true;}
 if(el.matches('[data-lab-speed]')){const next=Number(el.dataset.labSpeed);if([.25,.5,1].includes(next)){speed=next;last=null;root.querySelectorAll('[data-lab-speed]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.labSpeed)===speed)));}return true;}
 if(el.matches('[data-lab-moment]')){stop();phase=Number(el.dataset.labMoment);update();stop();return true;}
 if(el.matches('[data-lab-metric]')){metric=el.dataset.labMetric;buildChart();update();return true;}
 if(el.matches('[data-lab-reset]')){select(id);root.innerHTML=view(id);redraw();return true;}return false;
}
// Never advance the physical clock while the app is in the background.
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
return {specs,view,list,mount,handle,click,stop,select};
})();
