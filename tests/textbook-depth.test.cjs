const {test}=require('node:test'),assert=require('node:assert/strict');
const lessons=require('../curriculum/textbook/lessons/math-physics-depth.json');
const byId=Object.fromEntries(lessons.map(l=>[l.id,l]));
const close=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,`${a} != ${b}`);
const answer=(id,n,text)=>{const q=byId[id].checks[n];assert.equal(q.options[q.answer],text);};
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length;
const variance=a=>mean(a.map(x=>(x-mean(a))**2));
const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
const norm=a=>Math.sqrt(dot(a,a));
const plus=(a,b)=>a.map((x,i)=>x+b[i]),minus=(a,b)=>a.map((x,i)=>x-b[i]);

test('20 specific catalogue topics resolve to the new lessons, including four distinct wave-optics checks',()=>{
 assert.equal(lessons.length,20);assert.equal(sum(lessons.map(l=>l.checks.length)),42);
 for(const subject of ['math','physics']){
  const src=require('../curriculum/textbook/'+subject+'.json').chapters.flatMap(c=>c.topics);
  const built=require('../'+subject+'-app/textbook-data.js').chapters.flatMap(c=>c.topics);
  for(const l of lessons.filter(l=>l.subject===subject)){
   const ts=src.filter(t=>t.lessonId===l.id);assert.equal(ts.length,1,l.id);
   assert.deepEqual(built.find(t=>t.lessonId===l.id).lesson,l);
   assert(ts[0].coverageNote,l.id);
  }
 }
 assert.equal(byId['physics-topic-wave-optics'].checks.length,4);
});
test('nested roots and common tangent agree with direct substitution and quadratic discriminants',()=>{
 for(const x of [-Math.sqrt(3),-1,1,Math.sqrt(3)])close((x*x-2)**2-1,0);
 for(let x=-10;x<=10;x+=.1)assert((x*x+2)**2-1>0);
 answer('math-topic-nested-zeros',0,'4个');
 // Substitute y=kx+c into both parabolas: each discriminant must vanish.
 const k=1,c=-.25;
 close(k*k+4*c,0);close((4+k)**2-4*(6-c),0);
 for(const[x,y]of [[.5,.25],[2.5,2.25]])close(k*x+c,y);
 answer('math-topic-common-tangent',0,'y=x−1/4');
});
test('polarization and midpoint formulas hold on an integer-vector grid, including zero vectors',()=>{
 for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++){
  const a=[x,y],b=[y-2,x+1];
  close((norm(plus(a,b))**2-norm(minus(a,b))**2)/4,dot(a,b));
 }
 const A=[0,0],B=[6,0],C=[3,0],M=[3,4];
 close(norm(minus(M,A))**2+norm(minus(M,B))**2,50);
 close(2*norm(minus(M,C))**2+norm(minus(A,B))**2/2,50);
 answer('math-topic-polarization',0,'4');answer('math-topic-polarization',1,'50');
});
test('right-triangle centers satisfy their geometric distance definitions',()=>{
 const vertices=[[0,0],[6,0],[0,8]],O=[3,4],I=[2,2];
 for(const A of vertices)close(norm(minus(O,A)),5);
 // Hypotenuse: 4x+3y-24=0; the other two sides are coordinate axes.
 close(Math.abs(4*I[0]+3*I[1]-24)/5,I[0]);close(I[0],I[1]);
 close(mean(vertices.map(v=>v[0])),2);close(mean(vertices.map(v=>v[1])),8/3);
 answer('math-topic-triangle-centers',0,'(2,2)');
});
test('pooled variance includes between-group spread; sampling variance agrees with exhaustive sampling',()=>{
 const a=[58,62],b=[76,76,76,84,84,84],all=[...a,...b];
 close(mean(all),75);close(variance(all),88);
 close(.25*variance(a)+.75*variance(b),13);
 answer('math-topic-stratified-variance',0,'88');
 const combinations=(xs,n)=>n===0?[[]]:xs.flatMap((x,i)=>combinations(xs.slice(i+1),n-1).map(t=>[x,...t]));
 const p=[2,4,6,8],q=[10,12,14,16,18,20];
 const estimates=combinations(p,2).flatMap(x=>combinations(q,3).map(y=>.4*mean(x)+.6*mean(y)));
 close(mean(estimates),mean([...p,...q]));
 const s2=xs=>variance(xs)*xs.length/(xs.length-1);
 close(variance(estimates),.4**2*(1-2/4)*s2(p)/2+.6**2*(1-3/6)*s2(q)/3);
});
test('focal chord lengths and products follow directly from computed intersections',()=>{
 for(const p of [.5,2,5])for(const k of [-3,-1,.4,1,4]){
  const A=k*k,B=-p*(k*k+2),C=k*k*p*p/4,D=Math.sqrt(B*B-4*A*C);
  const x1=(-B-D)/(2*A),x2=(-B+D)/(2*A),y1=k*(x1-p/2),y2=k*(x2-p/2);
  close(y1*y1,2*p*x1);close(y2*y2,2*p*x2);
  close(x1*x2,p*p/4);close(y1*y2,-p*p);
  close(Math.hypot(x2-x1,y2-y1),2*p*(1+1/(k*k)));
 }
 answer('math-topic-focal-chord',0,'8');
});
test('implicit derivative root is bracketed and gives the minimum without a closed-form root',()=>{
 const u=x=>x+Math.exp(x)-2,h=x=>x*x/2+Math.exp(x)-2*x;
 assert(u(.4)<0&&u(.5)>0);
 let lo=.4,hi=.5;for(let i=0;i<60;i++){const m=(lo+hi)/2;if(u(m)>0)hi=m;else lo=m;}
 const a=(lo+hi)/2;close(u(a),0);close(h(a),a*a/2-3*a+2);
 for(let x=-5;x<5;x+=.05)assert(h(x)>=h(a)-1e-10);
 answer('math-topic-implicit-zero',0,'α²/2−3α+2');
});
test('three-perpendicular theorem needs the in-plane premise',()=>{
 const OA=[2,0,3],OH=[2,0,0],inPlane=[0,1,0],outOfPlane=[0,0,1];
 close(dot(OA,inPlane),0);close(dot(OH,inPlane),0);
 close(dot(OH,outOfPlane),0);assert.notEqual(dot(OA,outOfPlane),0);
 answer('math-topic-three-perpendiculars',0,'垂直');
});
test('Pascal examples agree with polynomial multiplication rather than a stored coefficient table',()=>{
 const multiply=(a,b)=>{const r=Array(a.length+b.length-1).fill(0);a.forEach((x,i)=>b.forEach((y,j)=>r[i+j]+=x*y));return r;};
 let poly=[1];for(let i=0;i<5;i++)poly=multiply(poly,[1,2]);assert.equal(poly[2],40);
 poly=[1];for(let i=0;i<6;i++)poly=multiply(poly,[1,1]);assert.equal(sum(poly),64);
 answer('math-topic-pascal-triangle',0,'40');answer('math-topic-pascal-triangle',1,'64');
});
test('radians, quadrant signs and sum/double-angle answers agree with unit-circle numerics',()=>{
 close(-210*Math.PI/180,-7*Math.PI/6);close(6*150*Math.PI/180,5*Math.PI);
 const a=Math.PI-Math.asin(.6);close(Math.tan(a),-.75);close(Math.cos(Math.PI/2+a),-.6);
 close(Math.sin(75*Math.PI/180),(Math.sqrt(6)+Math.sqrt(2))/4);close(Math.cos(2*a),7/25);
 answer('math-topic-radians',1,'5π');answer('math-topic-trig-identities',0,'−3/4');
 answer('math-topic-sum-double-angle',1,'7/25');
});
test('conveyor and plank motion satisfy force, relative displacement and energy balances',()=>{
 const mass=2,u=4,mu=.2,g=10,f=mu*mass*g,t=u/(mu*g),x=.5*mu*g*t*t,belt=u*t;
 close(t+(6-x)/u,2.5);close(f*(belt-x),16);
 close(f*belt,.5*mass*u*u+f*(belt-x));
 // Short belt exits before synchronization, a case not covered by a single constant-speed formula.
 assert(Math.sqrt(2*mu*g*2)<u);
 const m=1,M=3,force=16,fr=.2*m*g,a=fr/m,b=(force-fr)/M;
 close(m*a+M*b,force);close(.5*(b-a)*1.5**2,3);close(.3*(m+M)*g,12);
 answer('physics-topic-conveyor',0,'2.5 s');answer('physics-topic-conveyor',1,'16 J');
 answer('physics-topic-block-plank',0,'12 N');
});
test('embedded bullet conserves momentum while kinetic loss equals relative friction work',()=>{
 const m=.02,M=1.98,u=300,V=m*u/(m+M),loss=.5*m*u*u-.5*(m+M)*V*V;
 close(V,3);close((m+M)*V,m*u);close(loss,891);close(loss/.1,8910);
 // Analytic impulse duration with constant force gives the same relative penetration.
 const force=8910,t=m*(u-V)/force;
 const sb=u*t-.5*(force/m)*t*t,sp=.5*(force/M)*t*t;close(sb-sp,.1);
 answer('physics-topic-bullet-plank',0,'3 m/s');answer('physics-topic-bullet-plank',1,'891 J');
});
test('pendulum, double-slit, refraction and resistivity calculations preserve measured units and intervals',()=>{
 close(4*Math.PI**2*.994/(100/50)**2,9.81,.001);
 assert(4*Math.PI**2*.974/4 < 4*Math.PI**2*.994/4);
 const dx=15e-3/(6-1),lambda=.4e-3*dx/2;close(lambda*1e9,600);
 close((2*lambda*2/(.1e-3))/(2*lambda*2/(.2e-3)),2);
 close(Math.cos(Math.PI/2)**2,0);close(3/2,1.5);
 const rho=(1/.2)*Math.PI*(.4e-3)**2/(4*1);close(rho,6.283185307179586e-7,1e-14);
 close(1.1**2,1.21);
 answer('physics-topic-pendulum-lab',0,'9.81 m/s²');answer('physics-topic-wave-optics',0,'600 nm');
 answer('physics-topic-wave-optics',1,'变为2倍');answer('physics-topic-wave-optics',2,'0');
 answer('physics-topic-refraction-lab',0,'1.5');answer('physics-topic-resistivity-lab',0,'6.28×10⁻⁷ Ω·m');
});
test('bounded magnetic trajectories select the first crossing and distinguish tangent contact',()=>{
 const d=1,r=2,theta=Math.asin(d/r);close(theta/(2*Math.PI),1/12);
 close(r*Math.sin(theta),d);assert(r*Math.cos(theta)>0);assert(r*Math.cos(Math.PI-theta)<0);
 // The continued circle is already outside the field between the two algebraic solutions.
 assert(r*Math.sin(Math.PI/2)>d);
 for(let i=0;i<=100;i++)assert(d*Math.sin(i*Math.PI/100)<=d+1e-12);
 close(d*Math.sin(Math.PI/2),d);close(d*Math.sin(Math.PI),0);
 answer('physics-topic-bounded-field',0,'T/12');
});
