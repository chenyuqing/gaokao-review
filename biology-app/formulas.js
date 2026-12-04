/* Authored TeX only: prose is escaped and never guessed to be a formula. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BiologyFormula=api;})(globalThis,root=>{
'use strict';
const catalog={};
const add=(id,rows,symbols,note='')=>catalog[id]={rows:rows.map(([label,tex])=>({label,tex})),symbols:symbols.map(([tex,meaning,unit])=>({tex,meaning,unit})),note};
add('photosynthesis',[['总量、净量与呼吸',String.raw`P_{\rm gross}=P_{\rm net}+R`]], [['P','光合速率','同一时间、面积或质量基准'],['R','呼吸速率','与光合采用一致单位']], '暗呼吸代替光下呼吸需要额外假设；不能把不同单位的数据直接相加。');
add('segregation',[['Aa × Aa 的基因型概率',String.raw`P(AA):P(Aa):P(aa)=1:2:1`]], [['P','大量随机组合中的概率','无单位']], '常染色体一对等位基因；无选择、配子随机结合且后代正常存活。不能保证少量后代严格满足此比例。');
add('assortment',[['独立事件相乘',String.raw`P(A\cap B)=P(A)P(B)`]], [['P(A)','事件A的概率','无单位'],['P(B)','事件B的概率','无单位']], '仅当事件独立时使用。自由组合练习限定基因位于不同同源染色体对。');
add('energy-flow',[['相邻营养级传递效率',String.raw`\eta=\frac{E_{n+1}}{E_n}\times100\%`]], [['E_n','上一营养级同化量','能量单位一致'],['E_{n+1}','下一营养级同化量','时间与研究范围一致']], '分母用同化量；摄入量还包含未被同化的粪便能量。');
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cache=new Map();
function math(tex,display=false){
 const key=(display?'D':'I')+tex;if(cache.has(key))return cache.get(key);
 if(!root.katex)return `<span class="math-fallback">${escape(tex)}</span>`;
 try{const html=root.katex.renderToString(tex,{displayMode:display,throwOnError:true,trust:false,strict:'error',output:'htmlAndMathml',maxExpand:200});cache.set(key,html);return html;}
 catch{return `<span class="math-fallback" data-math-error>${escape(tex)}</span>`;}
}
function text(value){return String(value??'').split(/(\$[^$\n]+\$)/g).map(part=>part.startsWith('$')&&part.endsWith('$')?math(part.slice(1,-1)):escape(part)).join('');}
function card(id){const item=catalog[id];if(!item)return '';return `<section class="formula-card" aria-label="公式与符号"><p class="eyebrow">公式 · 读懂每一个量</p>${item.rows.map(row=>`<div class="formula-row"><span class="formula-label">${escape(row.label)}</span><div class="equation" tabindex="0" aria-label="${escape(row.label)}，可横向滚动查看">${math(row.tex,true)}</div></div>`).join('')}<p class="formula-note">${escape(item.note)}</p><details class="formula-symbols"><summary>符号与单位 <span>${item.symbols.length} 项</span></summary><dl>${item.symbols.map(s=>`<div><dt>${math(s.tex)}</dt><dd>${escape(s.meaning)}<small>${escape(s.unit)}</small></dd></div>`).join('')}</dl></details></section>`;}
return {catalog,math,text,card,escape};
});
