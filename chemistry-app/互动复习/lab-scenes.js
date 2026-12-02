// Instrument diagrams use one 360 × 210 coordinate system in the gallery and on the bench.
function labDrawing(canvas, miniature=false){
  const ctx=canvas.getContext('2d');
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio||1,3);
  if(!w||!h)return;
  const width=Math.round(w*ratio),height=Math.round(h*ratio);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const scale=Math.min(width/360,height/210);
  ctx.setTransform(scale,0,0,scale,(width-360*scale)/2,(height-210*scale)/2);
  ctx.clearRect(-200,-150,760,510);
  ctx.lineJoin='round';ctx.lineCap='round';
  const ink='#34574e',glass='#d6eeea66',water='#8fc9cb',copper='#bd784f',metal='#899d97';
  function path(d,fill,stroke=ink,line=2){
    const p=new Path2D(d);
    if(fill){ctx.fillStyle=fill;ctx.fill(p)}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke(p)}
  }
  function rect(x,y,w,h,fill,stroke=null,r=0){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);
    if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.8;ctx.stroke()}
  }
  function ellipse(x,y,rx,ry,fill,stroke=null){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);
    if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.7;ctx.stroke()}
  }
  function text(x,y,label,align='center',color=ink,size=12){
    if(miniature)return;
    ctx.fillStyle=color;ctx.font='600 '+size+'px -apple-system,"PingFang SC",sans-serif';
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(label,x,y);
  }
  function arrow(x,y,tx,ty,color='#357f80'){
    const a=Math.atan2(ty-y,tx-x);
    path('M'+x+' '+y+'L'+tx+' '+ty,null,color,2.4);
    ctx.save();ctx.translate(tx,ty);ctx.rotate(a);path('M-6 -3L0 0 -6 3',null,color,2.4);ctx.restore();
  }
  function clipped(outline,paint){
    ctx.save();ctx.clip(new Path2D(outline));paint();ctx.restore();
  }
  function vessel(outline,surface,color,contents){
    path(outline,glass,null);
    clipped(outline,()=>{
      rect(0,surface,360,220,color);path('M0 '+surface+'H360',null,'#427c795c',2);
      if(contents)contents();
    });
    path(outline,null,ink);
  }
  function beaker(x,y,w,h,surface,color,contents){
    const b=y+h;
    vessel('M'+x+' '+y+'l5 7v'+(h-14)+'q0 7 7 7H'+(x+w-8)+'q7 0 7-7V'+y,surface,color,contents);
    path('M'+(x+10)+' '+(y+12)+'v'+(h-25),null,'#ffffffcb',2.1);
    for(let i=0;i<3;i++)path('M'+(x+w-12)+' '+(b-15-i*10)+'h7',null,ink,1);
  }
  function grains(x,y,w,h,count,color,r=2){
    for(let i=0;i<count;i++){
      const hx=Math.sin(i*12.9898+2)*43758.5453,hy=Math.sin(i*78.233+3)*25163.179;
      const px=x+(hx-Math.floor(hx))*w,py=y+(hy-Math.floor(hy))*h;
      ellipse(px,py,r*(1+(i%3)*.12),r,color);
    }
  }
  function crystal(x,y,r){
    path('M'+x+' '+(y-r)+'l'+r+' '+(r*.8)+' -'+(r*.45)+' '+r+' -'+r+' 0 -'+(r*.55)+' -'+r+'Z','#fcfcdf','#79948e',1);
  }
  function stand(x,top=27){
    rect(x-3,top,6,155-top+27,metal,ink,2);rect(x-25,181,52,6,metal,ink,3);
  }
  function drop(x,y,color=water,r=3){
    ctx.save();ctx.translate(x,y);ctx.scale(r/4,r/4);path('M0 -6Q-8 4 -2 6Q7 9 4 2Z',color,null);ctx.restore();
  }
  function fire(x,y,color='#efaa53',pulse=1){
    ctx.save();ctx.translate(x,y);ctx.scale(pulse,pulse);
    path('M0 0Q-19 -8 -9 -28Q-5 -38 -7 -47Q5 -39 6 -29Q14 -20 12 -11Q11 -2 0 0Z',color,null);
    path('M0 -2Q-8 -7 -2 -22Q7 -14 5 -6Z','#f8f3c0',null);ctx.restore();
  }
  function burner(x,y){rect(x-9,y-13,18,15,metal,ink,2);rect(x-17,y,34,7,'#506963',ink,3)}
  function funnel(x,top,torn=false,high=false){
    ctx.save();ctx.translate(x,top);
    path('M-46 0L-4 53v22l8 -3V53L46 0Z',glass,ink);
    path('M-36 5L0 47 36 5',null,'#e1c795',4);
    clipped('M-44 1L0 52 44 1Z',()=>{rect(-42,high?3:18,84,45,'#c3a47a');grains(-37,11,76,34,22,'#796b4d')});
    if(torn)path('M-17 25l3 4 -2 3 5 3',null,'#9c493e',3);
    ctx.restore();
  }
  function table(){path('M17 190H343',null,'#a2b8a4',1.3);ellipse(174,187,111,4,'#496e5d13')}
  return {ctx,ink,water,copper,metal,glass,path,rect,ellipse,text,arrow,vessel,beaker,grains,crystal,stand,drop,fire,burner,funnel,table,clipped};
}
const labScenes={
  lab(d){
    d.vessel('M157 26v69c0 18-46 36-46 65q0 20 48 20h29q48 0 48-20c0-29-46-47-46-65V26',75,d.water);
    d.path('M150 26h48M157 77h33',null,d.ink,3);
    d.text(224,77,'刻度线','left');
  },
  titration(d,opts,t){
    const {units=1996,settled=false,action=''}=opts;
    d.stand(72);d.path('M74 47h79',null,d.metal,5);
    const lvl=22+(units-1996)*.6;
    d.vessel('M147 10h13v69l-5 8v14h-3V87l-5-8Z',lvl,d.water);
    for(let y=18;y<72;y+=8)d.path('M147 '+y+'h6',null,d.ink,1);
    d.rect(144,79,19,4,'#94714a',d.ink,2);
    if((action==='2'||action==='4')&&t<.83)d.drop(154,102+t*61,d.water,2.8);
    const flask='M144 112v22l-27 40q-4 9 8 9h60q11 0 6-9l-27-40v-22';
    const tint=units<=2000?'#d8e8e4':units===2002?'#eac5d7':'#df91bd';
    d.vessel(flask,159,tint);
    d.path('M141 112h26',null,d.ink,2.7);
    if(action==='wait'&&t<.9)d.path('M130 169q22 '+Math.round(Math.sin(t*24)*7)+' 50 0',null,'#bb8baa',2);
    d.text(200,43,(units/100).toFixed(2)+' mL','left');d.text(203,163,units<=2000?'无色':units===2002?'浅粉红':'粉红','left');
    if(settled)d.text(203,180,'已观察 30 秒','left');
  },
  filtering(d,[torn,high],t){
    d.stand(84,49);d.path('M87 85h60',null,d.metal,4);d.funnel(154,26,torn,high);
    const dirty=torn||high;
    d.beaker(114,120,82,65,181-36*t,dirty?'#bba480':d.water,()=>{if(dirty)d.grains(120,158,65,23,Math.ceil(t*24),'#857050',1.6)});
    if(t>0&&t<1)d.drop(153,104+(t*75)%40,dirty?'#ac916d':d.water);
    d.text(210,48,torn?'滤纸有裂口':'完整滤纸','left');d.text(209,69,high?'液面越过纸边':'液面低于纸边','left');
    d.text(210,159,t===0?'接收烧杯':dirty?'浑浊滤液':'澄清滤液','left');
  },
  dialysis(d,[membrane],t){
    if(!membrane){
      d.stand(81,47);d.path('M82 77h62',null,d.metal,4);
      d.path('M112 30h86l-40 50v17l-5 2V80Z',d.glass,d.ink);
      d.path('M119 35l36 40 36-40Z','#c89271','#a47153');d.grains(143,41,23,12,8,'#91533d',2.5);
      d.beaker(116,115,80,69,181-38*t,'#d6a183',()=>d.grains(125,162,58,16,Math.round(19*t),'#985d40',2.4));
      if(t>0&&t<1)d.drop(155,102+t*44,'#b98264');
      d.text(216,50,'滤纸','left');d.text(216,154,'滤液','left');return;
    }
    d.beaker(69,42,199,142,88,'#cce2dc');
    d.path('M106 41L116 139Q143 162 170 138L180 41Z','#e6dfb39c','#8d8960');
    d.path('M104 38h78',null,d.metal,4);d.grains(122,72,40,58,18,'#a46650',3.6);
    d.grains(183,107,65,64,Math.round(t*21),'#358693',1.9);
    d.grains(81,101,26,71,Math.round(t*13),'#358693',1.9);
    d.grains(123,83,40,53,Math.round(17-9*t),'#358693',1.9);
    d.text(144,20,'半透膜袋');d.text(291,126,'小离子');d.text(140,171,'胶体留在袋内');
  },
  extraction(d,[separate,upper],t){
    // Drain the lower layer first. To recover the upper layer, invert the
    // open mouth over a second beaker after the aqueous layer has been removed.
    const bottomDrained=separate?Math.min(1,t*(upper?2.7:1)):0;
    const pour=separate&&upper?Math.max(0,Math.min(1,(t-.38)/.62)):0;
    const tilted=pour>0;
    const outline='M112 23v18c-21 9-32 28-27 50q6 23 31 44v18h8v-18q25-21 31-44c5-22-6-41-27-50V23Z';
    d.ctx.save();
    if(tilted){
      // Pivot the upper opening to the right, keeping it over the collecting beaker.
      d.ctx.translate(120+53*pour,85+25*pour);d.ctx.rotate(1.98*pour);d.ctx.translate(-120,-85);
    }
    d.path(outline,d.glass,null);
    d.clipped(outline,()=>{
      if(tilted){
        // The liquid surface remains horizontal in the laboratory frame.
        d.ctx.translate(120,85);d.ctx.rotate(-1.98*pour);d.ctx.translate(-120,-85);
      }
      const top=56+30*bottomDrained+75*pour;
      if(!separate)d.rect(64,56,130,100,'#c980ab');
      else{
        d.rect(40,top,200,170,'#bc6495');
        if(bottomDrained<1)d.rect(64,87+68*bottomDrained,118,92,'#b4d5cf');
      }
    });
    d.path(outline,null,d.ink);
    if(!tilted)d.rect(109,17,22,8,'#8ba49a',d.ink,2);
    d.rect(108,143,24,4,'#b69271',d.ink,2);
    d.ctx.restore();
    const inReceiver=separate?(upper?pour:bottomDrained):0;
    const x=upper?221:97, y=upper?149:158;
    d.beaker(x,y,upper?50:48,188-y,187-inReceiver*(upper?25:19),upper?'#bc6495':'#b4d5cf');
    if(separate&&!upper&&t>0&&t<1)d.drop(120,155+18*t,'#95bfbb',2);
    if(tilted&&pour>.65&&pour<1)d.drop(238,138+25*(pour-.65)/.35,'#bc6495',2.7);
    if(!tilted){
      d.text(48,63,separate?'有机相':'混合液');
      if(separate&&bottomDrained<1)d.text(48,103,'水相');
    }
    d.text(upper?303:189,171,separate?(upper?'收集上层':'收集下层'):'未分层');

  },
  distill(d,[low,reverse],t){
    const flask='M68 38v48c-45 21-41 84 9 90c53 4 63-67 17-90V38';
    d.vessel(flask,127,d.water);
    d.path('M79 19v'+(low?122:42),null,'#b66354',3);d.ellipse(79,low?144:62,3,5,'#b66354');
    d.rect(66,33,30,8,d.metal,d.ink,3);
    d.path('M94 58l42 16 101 37 30 13v26',null,d.ink,8);
    d.path('M94 58l42 16 101 37 30 13v26',null,'#e7f5ee',4);
    d.ctx.save();d.ctx.translate(133,73);d.ctx.rotate(.35);
    d.rect(0,-10,111,20,reverse?'#d6e7df':'#a9d6d7',d.ink,3);
    d.path('M-2 0h115M10 -10v-12M101 10v12',null,d.ink,2);
    d.arrow(reverse?38:76,5,reverse?76:38,5);
    d.ctx.restore();d.beaker(242,149,62,37,184-17*t,d.water);
    if(t>0&&t<1)d.drop(267,151+t*16);
    d.burner(80,183);if(t>0)d.fire(80,174,'#f1ba66',.36);
    d.text(30,36,low?'液温':'蒸气温度');d.text(219,41,reverse?'冷凝水从高口进':'冷凝水从低口进');
  },
  crystals(d,[setting],t){
    const solid=[0,0,20,40][setting]*t;
    d.beaker(77,45,137,137,92,'#aed1cd',()=>{
      for(let i=0;i<Math.round(solid*.6);i++)d.crystal(96+(i*43)%103,174-Math.floor(i/7)*6,4.5+(i%3));
    });
    d.text(243,85,'溶解度','left');d.text(244,105,[70,60,40,20][setting]+' g','left');
    d.text(241,153,'析出 '+Math.round(solid)+' g','left');
  },
  evaporation(d,[still,late],t){
    d.path('M88 111q74 89 148 0Z','#f3edd9',d.ink,2.6);
    d.clipped('M88 111q74 89 148 0Z',()=>{
      const y=117+t*(late?39:24);
      d.rect(88,y,150,48,d.water);
      for(let i=0;i<Math.round(t*20);i++)d.crystal(112+i*23%98,145+(i%3)*3,3.5);
    });
    d.path('M84 110q74 7 157 0',null,d.ink,2.5);
    if(!still)d.path('M161 137l'+(47+Math.round(Math.sin(t*22)*9))+' -86',null,'#799398',4);
    if((still||late)&&t>.5){d.drop(112,91,'#98bfc1');d.drop(192,82,'#98bfc1',2)}
    d.path('M103 121l-13 62M216 121l15 62',null,d.ink,3);
    d.burner(162,181);if(t<1||late)d.fire(162,170,'#f2ac4a',.46);
    if(t>0){d.path('M122 97q-10-10 0-20t0-17M183 102q-11-9 0-20',null,'#87a9a4',1.7)}
    d.text(272,137,t===1&&!late?'余热蒸干':'加热中');
  },
  flame(d,[salt,glass],t){
    d.burner(147,178);
    const hue=t===0?'#91bbcd':salt===0&&glass?'#83a1b4':salt===0||salt===2&&!glass?'#f2bb27':'#b27de1';
    d.fire(147,161,hue,1.65+Math.sin(t*21)*.035);
    d.path('M281 62l-123 50q-12 4-10-2t9-3',null,'#7e8b88',2);
    d.path('M246 76l37-15',null,'#886d56',6);
    if(glass){d.rect(91,61,103,93,'#637dce45','#526695',4);d.text(261,146,'蓝色钴玻璃')}
    d.text(145,31,['钠盐','钾盐','钠盐与钾盐'][salt]);
  },
  ironTest(d,[ion,time],t){
    const solid=ion===1?'#a85e3f':ion===2?'#348fc6':['#fffdf2','#829188','#ac6041'][time];
    const base=['#c0d7bd','#e5c887','#9ac8db'][ion];
    const tube='M126 43v107a26 26 0 0 0 52 0V43';
    d.vessel(tube,89,base,()=>{
      d.grains(127,139-14*t,51,36,Math.round(t*89),solid,3.6);
    });d.ellipse(152,43,26,4,d.glass,d.ink);
    d.path('M95 60h31M94 57v123',null,d.metal,4);d.rect(75,180,44,5,d.metal,d.ink,2);
    d.path('M194 18l-32 37 -7 3 1-7 30-38Z',d.glass,d.ink);d.ellipse(192,14,7,7,'#6c8c80');
    if(t>0&&t<1)d.drop(154,65+(t*100)%60);
    d.text(221,65,'NaOH 溶液','left');d.text(218,141,['Fe²⁺','Fe³⁺','Cu²⁺'][ion],'left');
    if(ion===0)d.text(220,164,['初生','短暂接触空气','充分接触空气'][time],'left');
  },
  cell(d,[wire,bridge],t){
    d.beaker(40,95,91,88,124,'#c2ded6');d.beaker(219,95,92,88,124,'#95c8d7');
    d.rect(68,79,13,84,d.metal,d.ink,2);d.rect(267,79,13,84,d.copper,d.ink,2);
    const shift=bridge?0:-31;
    d.ctx.save();d.ctx.translate(0,shift);
    d.path('M104 141V103q0-11 12-11h111q12 0 12 11v38',null,d.ink,10);
    d.path('M104 141V103q0-11 12-11h111q12 0 12 11v38',null,'#ddcc96',6);d.ctx.restore();
    // A removed salt bridge must visibly clear the liquid at both ends.
    d.path('M74 79V32H128M157 32h116v47',null,d.ink,2.5);
    d.path(wire?'M128 32h29':'M128 32l23-13',null,d.copper,3);
    d.ellipse(200,32,18,18,'#f6f3df',d.ink);
    const on=wire&&bridge&&t>0;
    d.path(on?'M200 39l9-16':'M200 39l-10-12',null,'#a15545',2.5);d.text(200,46,'A','center',d.ink,8);
    if(on){d.ellipse(88+(t*100)%84,32,2.8,2.8,'#39877e');d.arrow(86,19,111,19);d.text(99,9,'e⁻');d.arrow(153,113,134,113);d.arrow(190,113,211,113);d.text(146,130,'Cl⁻');d.text(201,130,'K⁺')}
    d.text(69,171,'Zn');d.text(272,171,'Cu');
  },
  plating(d,[reverse],t){
    d.beaker(64,85,198,99,119,'#99c9da');
    d.rect(108,75,15,91,d.metal,d.ink,2);d.rect(205,75,15,91,d.copper,d.ink,2);
    d.path('M115 75V39h30M212 75V39h-30',null,d.ink,2.5);
    d.rect(145,23,37,30,'#e3e6d2',d.ink,4);
    d.text(153,39,reverse?'＋':'−');d.text(174,39,reverse?'−':'＋');
    const target=reverse?205:108;
    if(t>0){
      d.rect(target-2,121,3+t*2,44,'#a86443');d.rect(target+13,121,3+t*2,44,'#be794f');
      d.arrow(reverse?188:143,142,reverse?202:126,142,'#387e8c');
    }
    d.text(96,59,'Fe');d.text(237,59,'Cu');d.text(291,139,'Cu²⁺');
    d.text(163,200,reverse?'铜片接负极':'铁片接负极');
  }
};
function drawLabScene(canvas,key,settings,t=0,miniature=false){
  const d=labDrawing(canvas,miniature);
  if(d){d.table();labScenes[key](d,settings,t)}
}
const labPreviewSettings={lab:[],titration:{units:2002},dialysis:[1],filtering:[0,0],extraction:[1,1],distill:[0,0],crystals:[3],evaporation:[0,0],flame:[0,0],ironTest:[0,2],cell:[1,1],plating:[0]};
function sceneFigure(key){
  return '<figure class="live-bench"><canvas data-lab-scene="'+key+'" role="img" aria-label="'+esc(experiments[key].name)+'装置示意"></canvas><figcaption aria-live="polite"></figcaption></figure>';
}
let stopLabView=null;
function watchLabSize(render,element){
  const observer=new ResizeObserver(render);observer.observe(element);return ()=>observer.disconnect();
}
function showLabThumbnails(){
  const thumbnails=Array.from(page.querySelectorAll('[data-lab-thumb]'));
  function draw(){
    for(const el of thumbnails){
      const key=el.dataset.labThumb;drawLabScene(el,key,labPreviewSettings[key],1,true);
    }
  }
  draw();stopLabView=watchLabSize(draw,page);
}
function mountLabScene(key,settings){
  const canvas=page.querySelector('[data-lab-scene]'),caption=canvas.nextElementSibling;
  let frame=0,progress=0,current=settings;
  const draw=()=>drawLabScene(canvas,key,current,progress);
  const offResize=watchLabSize(draw,canvas);
  function update(cfg,reading,animate){
    cancelAnimationFrame(frame);current=cfg;progress=animate?0:1;
    caption.textContent=reading;
    canvas.setAttribute('aria-label',experiments[key].name+' · '+reading);
    if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches){
      progress=1;draw();return;
    }
    const began=performance.now();
    function step(now){
      progress=Math.min(1,(now-began)/1250);draw();
      if(progress<1)frame=requestAnimationFrame(step);
    }
    draw();frame=requestAnimationFrame(step);
  }
  function preview(cfg,hint){
    cancelAnimationFrame(frame);current=cfg;progress=0;
    caption.textContent=hint;canvas.setAttribute('aria-label',experiments[key].name+' · '+hint);draw();
  }
  stopLabView=()=>{cancelAnimationFrame(frame);offResize()};
  return {update,preview};
}
