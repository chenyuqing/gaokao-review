/* Persistent SVG scene: each chromatid keeps its identity through both divisions. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BiologyMeiosis=api;})(globalThis,()=>{
'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const phases=['复制前','DNA复制','同源联会','减I中期','同源分离','第一次分裂完成','减II中期','姐妹分离','四个子细胞'];
const subtitles=['两对同源染色体，分别来自母方与父方。','复制的是DNA，染色体数并不加倍。','同源配成一对；每条仍有两条姐妹。','每对同源排列在赤道板的两侧。','同源各去一极，姐妹仍相连。','染色体组减半；姐妹染色单体仍在。','两次分裂之间，不再复制DNA。','着丝粒分开，姐妹各自成为染色体。','每个子细胞获得一套染色体。'];
const labels=['A','a','B','b'];
const tones=['#3d92bf','#d79c51','#3d92bf','#d79c51'];
function sideFor(h,alternate){return h%2?(h>1&&alternate?-1:1):(h>1&&alternate?1:-1);}
function keyPose(stage,h,sister,alternate){
 const side=sideFor(h,alternate),lane=h<2?-1:1,baseY=215+lane*49;
 let x=300,y=baseY,spread=7,alpha=1,bend=0,rotation=0;
 if(stage===0){x=[209,337,260,382][h];y=[173,167,270,258][h];spread=0;alpha=sister?0:1;rotation=[-17,13,16,-14][h];}
 if(stage===1){x=[209,337,260,382][h];y=[173,167,270,258][h];rotation=[-17,13,16,-14][h];}
 if(stage===2){x=300+side*22;y=baseY;rotation=side*5;}
 if(stage===3){x=300+side*23;y=baseY;}
 if(stage===4){x=300+side*143;y=baseY;rotation=side*9;}
 if(stage===5){x=300+side*140+lane*31;y=215;rotation=lane*10;}
 if(stage===6){x=300+side*140+lane*43;y=215;rotation=90;}
 if(stage===7){x=300+side*140+lane*43;y=215+(sister?1:-1)*82;spread=0;bend=(sister?1:-1)*18;rotation=90;}
 if(stage===8){x=300+side*140+lane*31;y=sister?335:105;spread=0;rotation=lane*8;}
 return {x,y,spread,alpha,bend,rotation};
}
function pose(time,h,sister,alternate=false){const a=Math.floor(clamp(time,0,8)),b=Math.min(8,a+1),t=ease(time-a),p=keyPose(a,h,sister,alternate),q=keyPose(b,h,sister,alternate);return Object.fromEntries(Object.keys(p).map(k=>[k,mix(p[k],q[k],t)]));}
function phaseIndex(time){return Math.min(8,Math.floor(clamp(time,0,8)+0.00001));}
function chromatidPath(h,sister,p){const length=h<2?35:25,k=sister?1:-1,spread=p.spread*k,b=p.bend;return 'M '+(spread)+' '+(-length)+' C '+(-spread*.2+b*.3)+' '+(-length*.56)+' '+(-spread*.25+b*.8)+' -7 0 0 C '+(-spread*.25+b*.8)+' 7 '+(-spread*.2+b*.3)+' '+(length*.56)+' '+spread+' '+length;}
function membrane(cx,cy,rx,ry,pinch=0){
 const points=[];
 for(let i=0;i<64;i++){const a=i/64*Math.PI*2,x=Math.cos(a),y=Math.sin(a);points.push([cx+rx*x,cy+ry*y*(1-pinch*Math.exp(-x*x/0.048))]);}
 let path='M '+points[0].join(' ');
 for(let i=0;i<64;i++){const a=points[(i+63)%64],b=points[i],c=points[(i+1)%64],d=points[(i+2)%64];path+=' C '+[b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1]].join(' ');}
 return path+' Z';
}
function markup(){
 const cell=(id)=>'<g id="'+id+'"><path class="cell-rim"/><path class="cell-inner"/></g>';
 const spindle=Array.from({length:8},(_,i)=>'<path id="fiber-'+i+'" class="spindle-fiber"/>').join('');
 const chromosomes=Array.from({length:4},(_,h)=>'<g id="chromosome-'+h+'">'+[0,1].map(s=>'<g id="chromatid-'+h+'-'+s+'"><path class="chromatid-shadow"/><path class="chromatid-body" stroke="'+tones[h]+'"/><path class="chromatid-shine"/><circle class="kinetochore" r="3.5"/></g>').join('')+'<text id="allele-'+h+'" class="allele-label">'+labels[h]+'</text></g>').join('');
 const poles=Array.from({length:4},(_,i)=>'<g id="pole-'+i+'" class="spindle-pole"><circle r="10"/><path d="M-6 0H6M0-6V6M-4-4L4 4M-4 4L4-4"/></g>').join('');
 return '<div class="division-lab"><div class="division-topline"><span>细胞观察室</span><span id="division-part">复制准备</span></div><div class="division-viewport"><svg id="division-scene" viewBox="0 0 600 440" role="img" aria-labelledby="division-svg-title division-svg-desc"><title id="division-svg-title">减数分裂动态模型</title><desc id="division-svg-desc">蓝色与金色代表同源染色体的不同亲本来源。保持染色单体身份，观察两次分裂。</desc><defs><radialGradient id="cytoplasm"><stop offset="0" stop-color="#f9fcff"/><stop offset=".8" stop-color="#e1eef1"/><stop offset="1" stop-color="#b3d2db"/></radialGradient><radialGradient id="nucleoplasm"><stop stop-color="#e5e9f4" stop-opacity=".2"/><stop offset="1" stop-color="#bac7dd" stop-opacity=".35"/></radialGradient><pattern id="field-grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="#9cbac4" opacity=".4"/></pattern></defs><rect width="600" height="440" fill="url(#field-grid)"/><g id="parent-cell">'+cell('cell-0')+'</g><g id="daughter-cells">'+cell('cell-1')+cell('cell-2')+'</g><g id="gamete-cells">'+[3,4,5,6].map(i=>cell('cell-'+i)).join('')+'</g><g id="nuclei"><ellipse id="nucleus-0"/><ellipse id="nucleus-1"/><ellipse id="nucleus-2"/><ellipse id="nucleus-3"/></g><g id="equators"><path id="equator-0"/><path id="equator-1"/></g><g id="spindle">'+spindle+poles+'</g><g id="chromosomes">'+chromosomes+'</g><g id="division-callout"><path/><circle r="3"/><text/></g><text id="cell-scope-label" x="300" y="415" text-anchor="middle">当前按一个细胞计数</text></svg><div class="division-key"><span><i class="maternal"></i>母方来源</span><span><i class="paternal"></i>父方来源</span><button type="button" data-meiosis="labels" aria-pressed="true">标注 开</button></div></div><div class="division-controls"><button type="button" data-meiosis="prev" aria-label="上一阶段">‹</button><button type="button" class="division-play" data-meiosis="play">播放分裂过程</button><button type="button" data-meiosis="next" aria-label="下一阶段">›</button><button type="button" data-meiosis="speed" aria-label="播放速度">1×</button></div><div class="division-phase"><span id="division-number">01 / 09</span><h2 id="division-title">复制前</h2><p id="division-explanation">'+subtitles[0]+'</p></div><div class="division-counts" aria-label="所选细胞的数量"><div><strong id="division-chromosomes">4</strong><span>条染色体</span></div><div><strong id="division-dna">4</strong><span>个核DNA分子</span></div><div><strong id="division-cells">1</strong><span>个细胞 · 全部</span></div></div><p class="division-count-note" id="division-count-note">前两项按一个细胞统计 · 以着丝粒计染色体数</p><label class="division-timeline-label" for="division-timeline"><span>拖动，逐帧看清分裂</span><span id="division-time">0 / 48 s</span></label><input id="division-timeline" type="range" min="0" max="8" step="0.001" value="0" aria-label="减数分裂时间轴"><div class="division-chapters" aria-label="跳到关键阶段">'+[[0,'复制'],[2,'联会'],[3,'排列'],[4,'分同源'],[6,'再排列'],[7,'分姐妹'],[8,'完成']].map(([n,name])=>'<button type="button" data-meiosis="phase" data-phase="'+n+'">'+name+'</button>').join('')+'</div><details class="division-notes"><summary>观察重点与模型条件</summary><p id="division-detail"></p><button type="button" data-meiosis="orientation">换一种中期I取向</button><p>示例为2n=4的动物精母细胞；蓝、金只标记亲本来源，长短区分两对同源。未演示交叉互换，形态与时间均作教学简化，不代表显微镜实拍。交换另一对的取向，可比较AB/ab与Ab/aB两种结果。</p></details></div>';
}
let host=null,svg=null,time=0,playing=false,frame=0,last=0,speed=1,alternate=false,showLabels=true,displayed=-1;
const $=id=>svg?.querySelector('#'+id);
function attrs(el,values){for(const [k,v]of Object.entries(values))el?.setAttribute(k,String(v));}
function cell(id,cx,cy,rx,ry,pinch=0){const el=$(id);if(!el)return;const d=membrane(cx,cy,rx,ry,pinch);el.querySelectorAll('path').forEach(p=>p.setAttribute('d',d));}
function nucleus(i,x,y,rx,ry,opacity){attrs($('nucleus-'+i),{cx:x,cy:y,rx,ry,opacity});}
function draw(){
 if(!host||!svg)return;
 const first=ease(clamp(time-4)),second=ease(clamp(time-7));
 attrs($('parent-cell'),{opacity:1-ease(clamp((first-.7)/.3))});
 attrs($('daughter-cells'),{opacity:ease(clamp((first-.7)/.3))*(1-ease(clamp((second-.7)/.3)))});
 attrs($('gamete-cells'),{opacity:ease(clamp((second-.7)/.3))});
 cell('cell-0',300,215,mix(242,265,clamp(time/4)),mix(167,142,first),first*.98);
 // The second cytokinesis pinches across the horizontal equator; rotate its outline.
 for(let i=1;i<=2;i++){const cx=i===1?160:440;cell('cell-'+i,cx,215,mix(142,191,second),mix(126,107,second),second*.98);attrs($('cell-'+i),{transform:'rotate(90 '+cx+' 215)'});}
 for(let i=0;i<4;i++)cell('cell-'+(i+3),160+(i>1?280:0),i%2?335:105,112,95);
 const envelope=1-ease(clamp(time-1));
 nucleus(0,300,215,164,119,envelope);
 for(let i=1;i<4;i++)nucleus(i,0,0,0,0,0);
 if(time>=4.7&&time<6){for(let i=0;i<2;i++)nucleus(i,160+i*280,215,85,80,ease(clamp((time-4.7)/.3))*(1-ease(clamp(time-5))));}
 if(time>7.7)for(let i=0;i<4;i++)nucleus(i,160+(i>1?280:0),i%2?335:105,70,58,ease(clamp((time-7.7)/.3)));
 const spindleI=ease(clamp(time-2))* (1-ease(clamp(time-4)));
 const spindleII=ease(clamp(time-5))* (1-ease(clamp(time-7)));
 attrs($('equator-0'),{d:time<5?'M300 75V355':'M70 215H250',opacity:time<5?spindleI:spindleII});
 attrs($('equator-1'),{d:'M350 215H530',opacity:spindleII});
 const polePos=time<5?[[75,215],[525,215],[0,0],[0,0]]:[[160,69],[160,361],[440,69],[440,361]];
 polePos.forEach(([x,y],i)=>attrs($('pole-'+i),{transform:'translate('+x+' '+y+')',opacity:time<5?(i<2?spindleI:0):spindleII}));
 for(let h=0;h<4;h++)for(let sister=0;sister<2;sister++){
  const p=pose(time,h,sister,alternate),g=$('chromatid-'+h+'-'+sister),d=chromatidPath(h,sister,p);
  attrs(g,{transform:'translate('+p.x+' '+p.y+') rotate('+p.rotation+')',opacity:p.alpha});
  for(const path of g.querySelectorAll('path'))attrs(path,{d});
  const side=sideFor(h,alternate),pole=time<5?polePos[side<0?0:1]:polePos[(side<0?0:2)+sister],c=pole[0],cy=pole[1],bend=(sister?1:-1)*12;
  attrs($('fiber-'+(h*2+sister)),{d:'M'+c+' '+cy+' Q'+((c+p.x)/2+bend)+' '+((cy+p.y)/2+bend)+' '+p.x+' '+p.y,opacity:(time<5?spindleI:spindleII)*p.alpha});
  if(!sister)attrs($('allele-'+h),{x:p.x+(time>=6&&time<8?0:18),y:p.y+(time>=6&&time<8?-22:5),opacity:showLabels?1:0});
 }
 const idx=phaseIndex(time),call=$('division-callout'),map=[['核膜',132,118,180,140],['姐妹染色单体',178,73,203,139],['同源染色体联会',300,67,300,139],['赤道板',330,47,300,82],['纺锤丝牵引',298,66,235,130],['选定左侧一个细胞',160,35,160,79],['姐妹朝向相反两极',300,44,238,133],['姐妹着丝粒分开',300,36,207,105],['每个子细胞 n = 2',300,216,240,136]],m=map[idx];
 attrs(call,{opacity:showLabels?1:0});attrs(call.querySelector('path'),{d:'M'+m[1]+' '+(m[2]+10)+' L'+m[3]+' '+m[4]});attrs(call.querySelector('circle'),{cx:m[3],cy:m[4]});attrs(call.querySelector('text'),{x:m[1],y:m[2],'text-anchor':'middle'});call.querySelector('text').textContent=m[0];
 $('cell-scope-label').textContent=time<5?'计数对象：完整的初级精母细胞':time<8?'计数对象：左侧一个次级精母细胞':'计数对象：左上一个子细胞';
 if(displayed!==idx){displayed=idx;const stage=BiologyLabModel.stages[idx];host.querySelector('#division-title').textContent=phases[idx];host.querySelector('#division-explanation').textContent=subtitles[idx];host.querySelector('#division-number').textContent=String(idx+1).padStart(2,'0')+' / 09';host.querySelector('#division-part').textContent=idx<2?'复制准备':idx<5?'MEIOSIS I · 分开同源':'MEIOSIS II · 分开姐妹';host.querySelector('#division-detail').textContent=idx===8&&alternate?stage.note.replace('AB与ab','Ab与aB'):stage.note;host.querySelector('#division-chromosomes').textContent=stage.chromosomes;host.querySelector('#division-dna').textContent=stage.dna;host.querySelector('#division-cells').textContent=stage.cells;host.querySelectorAll('[data-meiosis=phase]').forEach(b=>b.setAttribute('aria-current',Number(b.dataset.phase)===idx?'step':'false'));}
 host.querySelector('#division-timeline').value=time;
 host.querySelector('#division-time').textContent=Math.round(time*6)+' / 48 s';
 host.querySelector('#division-count-note').textContent=Math.abs(time-Math.round(time))>.02?'正在过渡 · 数量显示刚到达阶段；拖到刻度查看稳定状态':'前两项按选定一个细胞统计 · 以着丝粒计染色体数';
 host.querySelector('[data-meiosis=prev]').disabled=time<=0;host.querySelector('[data-meiosis=next]').disabled=time>=8;
 attrs(svg,{'aria-label':phases[idx]+'，'+subtitles[idx]});
}
function updatePlay(){if(host)host.querySelector('[data-meiosis=play]').textContent=playing?'暂停':time>=8?'重新播放':'播放分裂过程';}
function stop(){playing=false;if(frame)cancelAnimationFrame(frame);frame=0;last=0;updatePlay();}
function tick(now){if(!playing||!host?.isConnected){stop();return;}if(last)time=Math.min(8,time+(now-last)/6000*speed);last=now;draw();if(time>=8)stop();else frame=requestAnimationFrame(tick);}
function handleClick(e){const b=e.target.closest('[data-meiosis]');if(!b)return;const a=b.dataset.meiosis;
 if(a==='play'){if(playing)stop();else {if(time>=8)time=0;playing=true;last=0;frame=requestAnimationFrame(tick);updatePlay();}}
 else if(a==='speed'){speed=speed===1?.5:speed===.5?1.5:1;b.textContent=speed+'×';}
 else if(a==='labels'){showLabels=!showLabels;b.textContent='标注 '+(showLabels?'开':'关');b.setAttribute('aria-pressed',showLabels);draw();}
 else if(a==='orientation'){stop();alternate=!alternate;time=3;b.textContent=alternate?'恢复第一种取向':'换一种中期I取向';displayed=-1;draw();}
 else {stop();time=a==='prev'?Math.max(0,Math.ceil(time)-1):a==='next'?Math.min(8,Math.floor(time)+1):Number(b.dataset.phase);draw();updatePlay();}
}
function mount(el){stop();host=el;host.innerHTML=markup();svg=host.querySelector('svg');displayed=-1;host.addEventListener('click',handleClick);host.querySelector('#division-timeline').addEventListener('input',e=>{stop();time=Number(e.target.value);draw();});draw();updatePlay();}
function unmount(){stop();host?.removeEventListener('click',handleClick);host=null;svg=null;}
return {mount,stop,unmount,pose,phaseIndex,membrane};
});
