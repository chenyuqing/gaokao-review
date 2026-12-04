/* SI calculations shared by interactive diagrams and numerical regression tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PhysicsLab=api;})(globalThis,()=>{
'use strict';
function positive(x){if(!Number.isFinite(x)||x<=0)throw Error('参数需为正数');return x;}
function projectile(v,h,g=10){positive(v);positive(h);positive(g);const duration=Math.sqrt(2*h/g);return {duration,range:v*duration,point(t){t=Math.max(0,Math.min(duration,t));return {x:v*t,y:.5*g*t*t,vx:v,vy:g*t};}};}
function force(m,mu,pull,g=10){positive(m);positive(g);if(!Number.isFinite(mu)||mu<0||!Number.isFinite(pull))throw Error('参数无效');const friction=mu*m*g;return {friction,net:pull-friction,a:(pull-friction)/m};}
function circuit(emf,r,R){positive(emf);positive(r);if(!Number.isFinite(R)||R<0)throw Error('外电阻不能为负');const current=emf/(r+R);return {current,voltage:current*R,power:current*current*R,heat:current*current*r};}
function magnetic(v,B,m=1,q=1){positive(v);positive(B);positive(m);positive(q);return {radius:m*v/(q*B),period:2*Math.PI*m/(q*B)};}
function wave(f,lambda,t,x){positive(f);positive(lambda);return {speed:f*lambda,y:Math.sin(2*Math.PI*(x/lambda-f*t))};}
function duration(id,v){if(id==='projectile')return projectile(v.v,v.h).duration;if(id==='magnetic')return magnetic(v.v,v.B).period;if(id==='wave')return 1/positive(v.f);return 0;}
function advance(phase,elapsed,speed,total){positive(total);positive(speed);if(!Number.isFinite(phase)||!Number.isFinite(elapsed)||elapsed<0)throw Error('时间参数无效');return Math.max(0,Math.min(1,phase+elapsed*speed/total));}
function orbit(v,B,phase){const m=magnetic(v,B),angle=2*Math.PI*phase;return {...m,x:m.radius*Math.sin(angle),y:-m.radius*Math.cos(angle),vx:v*Math.cos(angle),vy:v*Math.sin(angle),time:phase*m.period};}
return {projectile,force,circuit,magnetic,wave,duration,advance,orbit};
});
