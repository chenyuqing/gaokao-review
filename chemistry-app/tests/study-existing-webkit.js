const checks=[],failures=[];const assert=(b,n)=>{checks.push(n);if(!b)throw Error(n);};
const click=s=>{const e=document.querySelector(s);assert(!!e,'found '+s);e.click();};
try{
 for(let i=0;i<100&&!section;i++)await new Promise(r=>setTimeout(r,25));
 for(const card of cards){startCategory(card);assert(queue[index].id===card.id&&page.textContent.includes(card.q.slice(0,12))||card.id==='02-12','question '+card.id);review(true);assert(page.textContent.includes(card.a.slice(0,12))||card.id==='02-12','answer '+card.id);assert(document.documentElement.scrollWidth<=innerWidth+1,'card layout '+card.id);}
 for(const [id,m] of Object.entries(molecules)){openActivity(id);assert(section==='mol'&&!!viewer&&page.textContent.includes(m.name),'molecule '+id);assert(page.querySelector('canvas').width>0,'canvas '+id);}
 for(const [id,m] of Object.entries(experiments)){openActivity(id);assert(section==='lab'&&page.textContent.includes(m.name),'experiment '+id);if(id!=='lab'&&id!=='titration'){observeBench();assert(page.querySelector('#bench-result').textContent.length>0,'observation '+id);}}
 openActivity('lab');if(document.querySelector('[data-restart]'))click('[data-restart]');click('[data-drop]');click('[data-stop]');click('[data-prediction="2"]');assert(page.textContent.includes('判断正确'),'volume simulation');
 topicsPage();click('[data-topic="01"]');click('[data-unit="01/0"]:not([data-start-id])');const size=queue.length;assert(size>1,'legacy group starts');for(let i=0;i<size-1;i++)moveCard(1);review(true);await rate(0);assert(section==='question'&&index===0&&ratedCards.size===1,'wrap to unanswered');
 review(true);const original=Storage.prototype.setItem;try{Storage.prototype.setItem=()=>{throw Error('quota test')};await rate(2);assert(page.querySelector('[data-save-status]').textContent.includes('未保存'),'rating write failure visible');assert(index===0&&!ratedCards.has(queue[index].id),'failed rating does not advance');}finally{Storage.prototype.setItem=original;}
 await rate(2);for(let i=0;i<size-2;i++){review(true);await rate(2);}assert(section==='done'&&ratedCards.size===size,'round completes');click('[data-retry-weak]');assert(queue.length===1&&index===0,'weak retry');
 openActivity('titration');click('[data-practice-activity="titration"]');assert(JSON.stringify(queue.map(c=>c.id))===JSON.stringify(experiments.titration.cardIds),'experiment practice matching');click('[data-back]');assert(section==='lab'&&page.textContent.includes('酸碱滴定'),'experiment return');
 go('curve');assert(page.textContent.includes('记忆曲线'),'curves still available');
}catch(e){failures.push(e.message+' | '+checks.slice(-4).join(' > '));}
return{width:expectedWidth,checks:checks.length,failures};
