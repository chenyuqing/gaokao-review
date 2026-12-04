const test=require('node:test'),assert=require('node:assert/strict');
global.katex=require('../vendor/katex-0.19.1/katex.min.js');
const F=require('../formulas.js'),C=require('../content.js'),M=require('../lab-model.js'),G=require('../lab-plots.js');
const close=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('all 32 method cards and symbols parse as trusted-off offline TeX',()=>{
 assert.deepEqual(Object.keys(F.catalog).sort(),C.nodes.map(n=>n.id).sort());
 for(const item of Object.values(F.catalog)){
  assert(item.rows.length&&item.symbols.length&&item.note);
  for(const tex of [...item.rows.map(x=>x.tex),...item.symbols.map(x=>x.tex)]){
   assert(!/[\u0000-\u001f]/.test(tex));
   assert.doesNotThrow(()=>katex.renderToString(tex,{strict:'error',throwOnError:true,trust:false}));
   assert(!F.math(tex).includes('data-math-error'));
  }
 }
 assert.equal(F.catalog.friction.symbols[1].tex,'\\mu');
});
test('every authored inline equation renders and ordinary text remains escaped',()=>{
 let count=0;
 for(const q of C.questions)for(const text of [q.stem,...q.options,...q.reasons,...q.solution]){
  assert.equal((text.match(/\$/g)||[]).length%2,0,q.id);
  for(const match of text.matchAll(/\$([^$]+)\$/g)){count++;assert.doesNotThrow(()=>katex.renderToString(match[1],{strict:'error',throwOnError:true}));}
  assert(!F.text(text).includes('data-math-error'),q.id);
 }
 assert(count>90);
 assert.equal(F.text('<img src=x onerror=alert(1)>'),'&lt;img src=x onerror=alert(1)&gt;');
 assert(!F.math('\\href{javascript:alert(1)}{x}').includes('href='));
 assert(F.text('$\\invalid{<script>}$').includes('&lt;script&gt;'));
});
test('physical clock honors 0.25x, 0.5x and 1x independently of flight duration',()=>{
 for(const speed of [.25,.5,1])for(const h of [2,5,20]){
  const total=M.duration('projectile',{v:4,h});
  close(M.advance(0,.1,speed,total)*total,.1*speed);
  close(M.advance(.75,99,speed,total),1);
 }
 assert.equal(M.duration('wave',{f:2}),.5);
 assert.throws(()=>M.advance(0,1,1,0));
});
const ranges={projectile:{v:[2,12],h:[2,20]},force:{m:[1,5],mu:[0,.6],pull:[0,30]},circuit:{emf:[2,12],r:[.5,4],R:[.5,12]},magnetic:{v:[1,4],B:[1,3]},wave:{f:[.5,2],lambda:[1,4]}};
function combinations(entries,i=0,v={}){if(i===entries.length)return[v];const[k,vals]=entries[i];return vals.flatMap(x=>combinations(entries,i+1,{...v,[k]:x}));}
test('all curves and cursor states stay finite and inside axes at parameter extremes',()=>{
 for(const [id,range]of Object.entries(ranges))for(const v of combinations(Object.entries(range)))for(const [key]of G.choices[id]){
  const g=G.definition(id,v,key);assert(g.xMax>g.xMin&&g.yMax>g.yMin);
  const points=[...g.samples,...[0,.25,.5,.75,1].map(p=>g.at(p)),...(g.reference?[g.reference]:[])];
  for(const p of points){assert(Number.isFinite(p.x)&&Number.isFinite(p.y));assert(p.x>=g.xMin-1e-9&&p.x<=g.xMax+1e-9);assert(p.y>=g.yMin-1e-9&&p.y<=g.yMax+1e-9);}
 }
});
test('projectile chart and diagram use the same time, slope and landing boundary',()=>{
 const v={v:4,h:5},m=M.projectile(v.v,v.h);
 for(const p of [0,.25,.5,1]){
  for(const key of ['x','y','vy']){const point=G.definition('projectile',v,key).at(p);close(point.x,p*m.duration);close(point.y,m.point(point.x)[key]);}
 }
 close(G.definition('projectile',v,'y').at(.5).y,v.h/4);
});
test('force graph crosses a=0 at friction and does not turn deceleration into leftward velocity',()=>{
 const v={m:2,mu:.2,pull:0},g=G.definition('force',v,'a');close(g.reference.x,4);close(g.reference.y,0);close(g.at(0).y,-2);close(g.at(1).y,-2);
});
test('circuit graph exposes exact maximum at R=r with conserved power',()=>{
 close(M.circuit(6,1,0).power,0);close(M.circuit(6,1,0).current,6);
 for(const r of [.5,1,4]){const v={emf:6,r,R:2},g=G.definition('circuit',v,'power');close(g.reference.x,r);close(g.reference.y,36/(4*r));assert(g.samples.every(p=>p.y<=g.reference.y+1e-10));close(g.at(0).y,M.circuit(6,r,2).power);}
});
test('positive charge orbit turns against a field into the page and speed leaves period unchanged',()=>{
 for(const p of [0,.25,.5,.75,1]){const s=M.orbit(2,2,p);close(s.x*s.vx+s.y*s.vy,0);close(Math.hypot(s.vx,s.vy),2);close(-s.vy*2,-s.x*4);close(s.vx*2,-s.y*4);}
 const a=G.definition('magnetic',{v:1,B:2},'period'),b=G.definition('magnetic',{v:4,B:2},'period');close(a.at(0).y,b.at(0).y);close(M.orbit(2,2,1).time,Math.PI);
});
test('fixed-particle temporal graph matches spatial wave at x=3m; displacement is normalized',()=>{
 const v={f:1.7,lambda:2.4},g=G.definition('wave',v,'y');
 for(const p of [0,.125,.25,.5,1]){const s=g.at(p);close(s.y,M.wave(v.f,v.lambda,s.x,3).y);assert(Math.abs(s.y)<=1);}
 close(g.at(0).y,g.at(1).y);assert.equal(g.yUnit,'');assert(g.yLabel.includes('无量纲'));
});
