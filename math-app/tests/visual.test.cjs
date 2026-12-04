const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const V=require('../visual-model.js'),P=require('../progress.js');
const {dot,sub,cross,length,unit}=V.vector;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const scene=(id,p)=>V.compute({...V.defaults(id),parameters:{...V.defaults(id).parameters,...p}});

test('line-plane angle agrees with vector-plane sine over every allowed dimension',()=>{
  for(let baseSide=2;baseSide<=8;baseSide+=.5)for(let height=1;height<=8;height+=.5){
    const g=scene('line-plane',{baseSide,height}),p=g.points;
    const normal=unit(cross(sub(p.B,p.A),sub(p.D,p.A))),sa=sub(p.S,p.A);
    near(g.angle,Math.asin(Math.abs(dot(sa,normal))/length(sa))*180/Math.PI);
    near(dot(sub(p.S,p.O),sub(p.A,p.O)),0);
    near(length(sub(p.A,p.O)),baseSide/Math.sqrt(2));
  }
  assert.ok(scene('line-plane',{height:5}).angle>scene('line-plane',{height:2}).angle);
});
test('selected half-planes preserve an obtuse dihedral, including around 90 degrees',()=>{
  for(let opening=20;opening<=160;opening+=5){
    const g=scene('dihedral',{opening}),p=g.points,edge=sub(p.B,p.A);
    near(dot(edge,p.E),0);near(dot(edge,p.F),0);near(g.angle,opening);
  }
  near(scene('dihedral',{opening:120}).angle,120);
  assert.notEqual(scene('dihedral',{opening:120}).angle,60);
});
test('skew line translation is parallel, remains skew, and distance never changes angle',()=>{
  for(let direction=20;direction<=160;direction+=5)for(const separation of [1,3,5]){
    const g=scene('skew',{direction,separation}),p=g.points,u=sub(p.B,p.A),v=sub(p.D,p.C),translated=sub(p['D′'],p['C′']);
    near(length(cross(v,translated)),0);
    assert.ok(Math.abs(dot(sub(p.C,p.A),cross(u,v)))>1);
    near(p['C′'][1],0);near(p['D′'][1],0);
    near(g.angle,Math.min(direction,180-direction));
    assert.ok(g.angle<=90&&g.angle>0);
  }
});
test('reject degeneracy, nonfinite dimensions, unexpected executable fields, and unknown templates',()=>{
  for(const value of [0,-1,Infinity,NaN,'3',null,1e30,2.2])assert.throws(()=>scene('line-plane',{height:value}));
  for(const value of [0,180,200])assert.throws(()=>scene('dihedral',{opening:value}));
  assert.throws(()=>V.validate({...V.defaults(),script:'alert(1)'}));
  assert.throws(()=>V.validate({...V.defaults(),templateId:'__proto__'}));
  assert.throws(()=>V.validate({...V.defaults(),parameters:{height:3,other:4}}));
  assert.throws(()=>V.parse('x'.repeat(8193)));
  assert.throws(()=>V.parse('Before\n'+JSON.stringify(V.defaults())));
  assert.deepEqual(V.parse('```json\n'+JSON.stringify(V.defaults())+'\n```'),V.defaults());
});
test('progress migration preserves old data and normalizes only bounded scene state',()=>{
  const progress=P.empty();delete progress.visual;progress.book.notes.test='existing user note';
  let restored=P.normalize(progress);assert.equal(restored.book.notes.test,'existing user note');assert.deepEqual(restored.visual,V.fresh());
  restored.visual.selected='dihedral';restored.visual.drafts.dihedral={spec:V.defaults('dihedral'),step:3,prediction:1};
  restored.visual.saved=Array.from({length:20},()=>({spec:V.defaults('dihedral')}));
  restored=P.normalize(restored);assert.equal(restored.visual.drafts.dihedral.step,3);assert.equal(restored.visual.saved.length,1);
  restored.visual.drafts.dihedral.spec.parameters.opening=180;
  restored=P.normalize(restored);assert.equal(restored.visual.drafts.dihedral.spec.parameters.opening,120);assert.equal(restored.visual.drafts.dihedral.step,0);
});
test('offline shell and both mobile pipelines include every visual runtime resource',()=>{
  const root=path.resolve(__dirname,'..'),handlers={};
  const sw=fs.readFileSync(root+'/sw.js','utf8')+'\nglobalThis.files=APP_FILES;';
  const context={self:{addEventListener:(k,v)=>handlers[k]=v}};vm.createContext(context);vm.runInContext(sw,context);
  for(const name of ['visual.css','visual-model.js','visual-ui.js','vendor/science-visual/science-3d.js','vendor/science-visual/THREE-LICENSE.txt']){
    assert.ok(context.files.includes(name));assert.ok(fs.statSync(root+'/'+name).size>10);
    if(!name.startsWith('vendor/'))for(const file of ['mobile/android/stage-web.py','mobile/android/verify-apks.py','mobile/ios/Scripts/copy-web.sh'])assert.ok(fs.readFileSync(root+'/'+file,'utf8').includes(name));
  }
});
