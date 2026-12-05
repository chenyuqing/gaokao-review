/* Shared catalogue view. Links reuse each app's existing study/session actions. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TextbookGuide=api;})(globalThis,function(root){
'use strict';
const state={query:'',open:false,chapters:new Set()};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function link(subject,item){const id=esc(item.id),label=esc(item.label);let attrs='';
 if(['biology','chinese'].includes(subject))attrs=`data-action="lesson" data-id="${id}"`;
 else if(subject==='physics')attrs=`data-action="start" data-id="${id}"`;
 else if(subject==='math')attrs=`data-action="learn-open" data-id="${id}"`;
 else if(subject==='chemistry')attrs=`data-card="${id}"`;
 else if(subject==='english')attrs=`data-action="open-unit" data-kind="grammar" data-unit="${id}"`;
 return attrs?`<button type="button" class="tb-link" ${attrs}>${label} <span aria-hidden="true">↗</span></button>`:'';
}
function results(data,query){const needle=query.trim().toLocaleLowerCase();let count=0;
 const html=data.chapters.map(c=>{const all=[c.title,c.page].join(' ').toLocaleLowerCase().includes(needle);
 const topics=c.topics.filter(t=>!needle||all||[t.title,t.page,t.coverageNote,...t.works,...t.links.map(x=>x.label)].join(' ').toLocaleLowerCase().includes(needle));
 if(!topics.length)return '';count+=topics.length;
 return `<details class="tb-chapter" data-tb-chapter="${esc(c.id)}" ${needle||state.chapters.has(c.id)?'open':''}><summary><strong>${esc(c.title)}</strong>${c.page?'<small>第 '+c.page+' 页</small>':''}</summary>${c.note?'<p class="tb-note">'+esc(c.note)+'</p>':''}<ol>${topics.map(t=>`<li><div class="tb-topic-title"><strong>${esc(t.title)}</strong>${t.page?'<small>p. '+t.page+'</small>':''}</div>${t.works.length?'<p class="tb-works">'+t.works.map(esc).join(' · ')+'</p>':''}${t.coverageNote?'<p class="tb-scope"><strong>本条学习范围</strong>'+esc(t.coverageNote)+'</p>':''}${t.links.length?'<p class="tb-related">相关讲解与训练</p><div class="tb-links">'+t.links.map(x=>link(data.subject,x)).join('')+'</div>':'<p class="tb-note">'+(data.subject==='vocab'?'此单元词表尚未提供，未把现有练习组冒充教材单元。':'目录索引；本条专属内容尚未收录。')+'</p>'}<small class="tb-source">目录照片：${esc(t.image||c.image)}</small></li>`).join('')}</ol></details>`;
 }).join('');
 return `<p class="tb-count" role="status">${needle?'找到':'共'} ${count} 项目录主题</p>${html||'<p class="tb-note">没有匹配项，试试篇名、概念或页码。</p>'}`;
}
function render(data=root.TextbookData){if(!data)return '';return `<section class="tb-guide" aria-label="复习书目录"><details data-tb-guide ${state.open?'open':''}><summary><span><strong>按我的复习书查知识点</strong><small>${esc(data.title)}</small></span></summary><p class="tb-note">${esc(data.basis)}</p><p class="tb-note">${esc(data.limitations)}</p><p class="tb-note">“相关讲解与训练”表示学习关联，不表示已完整收录整讲。阅读目录不会标记为掌握；进入练习后沿用原有复习记录。</p><label class="tb-search-label">查章节、篇名或页码<input type="search" data-tb-search placeholder="输入关键词或页码" value="${esc(state.query)}"></label><div data-tb-results>${results(data,state.query)}</div></details></section>`;}
if(root.document){root.document.addEventListener('input',e=>{if(!e.target.matches('[data-tb-search]'))return;state.query=e.target.value;e.target.closest('.tb-guide').querySelector('[data-tb-results]').innerHTML=results(root.TextbookData,state.query);});
 root.document.addEventListener('toggle',e=>{if(e.target.matches('[data-tb-guide]'))state.open=e.target.open;if(e.target.matches('[data-tb-chapter]')&&!state.query.trim()){const id=e.target.dataset.tbChapter;if(e.target.open)state.chapters.add(id);else state.chapters.delete(id);}},true);}
return {render,results,link};
});
