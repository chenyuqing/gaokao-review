(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BiologyLabModel=api;})(globalThis,()=>{
'use strict';
const stages=[
 ['复制前',4,4,1,'一个二倍体细胞有两对同源染色体，2n=4。此时每条染色体各有一个DNA分子。'],
 ['DNA复制后',4,8,1,'DNA复制，形成姐妹染色单体；着丝粒尚未分裂，染色体数仍为4。'],
 ['减I前期',4,8,1,'同源染色体联会。图中为便于计数不展示交叉互换；真实过程可能发生互换。'],
 ['减I中期',4,8,1,'同源染色体成对排列。这里仅示出一种取向；另一对的取向可独立变化。'],
 ['减I后期',4,8,1,'同源染色体移向两极，姐妹着丝粒不分裂。胞质尚未分开，整个细胞仍有4条染色体、8个DNA分子。'],
 ['减I完成',2,4,2,'形成两个细胞。按其中一个计数：2条染色体、4个DNA分子；每条仍含两条姐妹染色单体。'],
 ['减II中期',2,4,2,'没有再次复制DNA。每个细胞的两条染色体排列，姐妹染色单体准备分开。'],
 ['减II后期',4,4,2,'姐妹着丝粒分裂，每条染色单体成为染色体。按一个尚未分裂的细胞计数：4条染色体、4个DNA分子。'],
 ['减II完成',2,2,4,'形成四个子细胞，每个2条染色体、2个DNA分子。本示例无互换，仅呈现AB与ab两种配子，不能把个体大量配子比例套给单个细胞。']
].map(([title,chromosomes,dna,cells,note])=>({title,chromosomes,dna,cells,note}));
function gametes(genotype){
 if(!['AA','Aa','aa','AaBb','AABB','aabb','Aabb','aaBb'].includes(genotype))throw Error('不支持的基因型');
 let out=[''];for(let i=0;i<genotype.length;i+=2){out=out.flatMap(g=>[g+genotype[i],g+genotype[i+1]]);}
 const m=new Map();out.forEach(g=>m.set(g,(m.get(g)||0)+1/out.length));return [...m].map(([label,p])=>({label,p}));
}
function cross(a,b){if(a.length!==b.length)throw Error('亲本位点数需相同');const x=gametes(a),y=gametes(b),cells=[],summary={};for(const p of x)for(const q of y){let g='';for(let i=0;i<p.label.length;i++)g+=[p.label[i],q.label[i]].sort().join('');const probability=p.p*q.p;summary[g]=(summary[g]||0)+probability;cells.push({a:p.label,b:q.label,genotype:g,p:probability});}return {x,y,cells,summary};}
function photo(light,respiration){const l=Math.max(0,Math.min(100,Number(light)||0)),r=Math.max(0,Math.min(10,Number(respiration)||0));const gross=20*l/(l+25);return {light:l,respiration:r,gross,net:gross-r};}
return {stages,gametes,cross,photo};
});
