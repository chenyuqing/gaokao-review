/* Selected public-domain excerpts, not a complete examination recitation list. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChineseRecitation=api;})(globalThis,()=>{
'use strict';
const DAY=86400000,steps=[1,3,7,14,30];
const items=[
 ['quanxue','劝学','荀子','写出以持续雕刻说明坚持作用的两句。','锲而不舍，金石可镂。'],
 ['shishuo','师说','韩愈','写出说明老师传道、授业与解惑职责的句子。','师者，所以传道受业解惑也。','此处用“受业”，受通授；本练习依所示文本核对。'],
 ['chibi','赤壁赋','苏轼','写出把人生短暂与长江无穷对照的两句。','哀吾生之须臾，羡长江之无穷。'],
 ['afang','阿房宫赋','杜牧','写出后人若只哀叹而不借鉴，还会重蹈覆辙的句子。','后人哀之而不鉴之，亦使后人而复哀后人也。'],
 ['liuguo','六国论','苏洵','写出先人艰苦创业、子孙轻易弃地的对比句。','暴霜露，斩荆棘，以有尺寸之地。子孙视之不甚惜，举以予人，如弃草芥。'],
 ['chenqing','陈情表','李密','写出以夕阳与气息描述祖母生命衰危的四句。','但以刘日薄西山，气息奄奄，人命危浅，朝不虑夕。'],
 ['guoqu','过秦论','贾谊','写出以仁义说明秦攻守形势变化的结句。','仁义不施而攻守之势异也。'],
 ['shuxiang','蜀相','杜甫','写出三顾茅庐与两朝尽忠的两句。','三顾频烦天下计，两朝开济老臣心。'],
 ['denggao','登高','杜甫','写出落叶纷纷与长江奔流形成开阔秋景的两句。','无边落木萧萧下，不尽长江滚滚来。'],
 ['shanju','山居秋暝','王维','写出明月穿林、清泉流石的两句。','明月松间照，清泉石上流。'],
 ['xingshu','蜀道难','李白','写出黄鹤与猿猱也难以逾越、攀援的两句。','黄鹤之飞尚不得过，猿猱欲度愁攀援。'],
 ['jiangjin','将进酒','李白','写出肯定自身价值并表达钱财可复得的两句。','天生我材必有用，千金散尽还复来。','“我材”的材不要写成才；依本题通行文本核对。'],
 ['jinse','锦瑟','李商隐','写出明珠与美玉的意象承载迷离情感的两句。','沧海月明珠有泪，蓝田日暖玉生烟。'],
 ['pipa','琵琶行','白居易','写出以大珠小珠落盘比喻琵琶声的两句。','嘈嘈切切错杂弹，大珠小珠落玉盘。'],
 ['niannujiao','念奴娇·赤壁怀古','苏轼','写出以浪涛、江雪表现赤壁雄奇景象的三句。','乱石穿空，惊涛拍岸，卷起千堆雪。'],
 ['yongyule','永遇乐·京口北固亭怀古','辛弃疾','写出回想当年军威与豪壮气概的三句。','想当年，金戈铁马，气吞万里如虎。'],
 ['yumeiren','虞美人','李煜','写出以春水比喻愁绪的设问与回答。','问君能有几多愁？恰似一江春水向东流。'],
 ['shengshengman','声声慢','李清照','写出开头叠词描写寻觅、冷落和凄苦感受的句子。','寻寻觅觅，冷冷清清，凄凄惨惨戚戚。'],
 ['xiaoyaoyou','逍遥游','庄子','写出惠子抱怨五石之瓠太大无用并将其打破的句子。','非不呺然大也，吾为其无用而掊之。','选取大瓠之用段；呺、掊注意字形。'],
 ['lunyu','论语·里仁','孔子及其弟子','写出见贤思齐与见不贤自省的两句。','见贤思齐焉，见不贤而内自省也。']
].map(([id,title,author,prompt,text,note])=>({id,title,author,prompt,text,note}));
const byId=Object.fromEntries(items.map(x=>[x.id,x])),has=id=>Object.hasOwn(byId,id),uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const validTime=n=>Number.isFinite(n)&&n>=0&&n<=8640000000000000;
const clean=v=>String(v).normalize('NFC').replace(/[\s\p{P}]/gu,'');
function compare(actual,expected){const a=Array.from(clean(actual)),b=Array.from(clean(expected));if(a.length>500||b.length>500)throw Error('默写内容过长');const dp=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));for(let i=0;i<=a.length;i++)dp[i][0]=i;for(let j=0;j<=b.length;j++)dp[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));let i=a.length,j=b.length;const edits=[];while(i||j){if(i&&j&&dp[i][j]===dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1)){edits.push({type:a[i-1]===b[j-1]?'same':'replace',actual:a[--i],expected:b[--j]});}else if(j&&dp[i][j]===dp[i][j-1]+1){edits.push({type:'missing',actual:'',expected:b[--j]});}else{edits.push({type:'extra',actual:a[--i],expected:''});}}return {correct:dp[a.length][b.length]===0,distance:dp[a.length][b.length],edits:edits.reverse()};}
function init(s){s.recitations??={events:[],drafts:{}};return s.recitations;}
function history(s,id){return init(s).events.filter(e=>e.itemId===id).map((e,i)=>({...e,order:i})).sort((a,b)=>a.at-b.at||a.order-b.order);}
function status(s,id,now=Date.now()){const r={attempts:0,last:null,lastExposure:null,lastCorrect:null,stage:0,independent:0,due:null};for(const e of history(s,id)){if(e.type==='exposure'){r.lastExposure=e.at;continue;}const correct=compare(e.answer,byId[id].text).correct,assisted=e.assisted||(r.lastExposure!==null&&e.at-r.lastExposure<DAY),delayed=r.last!==null&&e.at-r.last>=DAY;r.attempts++;r.lastCorrect=correct;if(!correct){r.stage=0;r.due=e.at+600000;}else if(assisted){r.stage=0;r.due=e.at+DAY;}else{if(delayed)r.stage=Math.min(steps.length-1,r.stage+1);r.independent++;r.due=e.at+steps[r.stage]*DAY;}r.last=e.at;}if(r.lastCorrect&&r.lastExposure!==null)r.due=Math.max(r.due,r.lastExposure+DAY);r.dueNow=r.due!==null&&r.due<=now;r.label=r.dueNow?'到期默写':r.lastCorrect===false?'待订正':r.attempts?'已安排复习':'未练习';return r;}
function draft(s,id,now=Date.now(),force=false){if(!has(id)||!validTime(now))throw Error('默写入口无效');const r=init(s);if(!force&&r.drafts[id])return r.drafts[id];const st=status(s,id,now);return r.drafts[id]={id:uid(),itemId:id,answer:'',revealed:false,startedAt:now,assisted:(st.lastExposure!==null&&now-st.lastExposure<DAY)||(st.last!==null&&now-st.last<DAY)};}
function start(s,id,now=Date.now()){const d=draft(s,id,now);return init(s).events.some(e=>e.id===d.id)?draft(s,id,now,true):d;}
function expose(s,id,now=Date.now()){if(!has(id)||!validTime(now))throw Error('默写入口无效');init(s).events.push({id:uid(),type:'exposure',itemId:id,at:now});const d=init(s).drafts[id];if(d&&!init(s).events.some(e=>e.id===d.id))d.assisted=true;}
function submit(s,id,now=Date.now()){const d=draft(s,id,now),r=init(s),old=r.events.find(e=>e.id===d.id);if(old)return old;if(!clean(d.answer))throw Error('请先默写；想不起来也可以如实写下，再查看原文。');if(d.answer.length>500)throw Error('默写内容过长');const st=status(s,id,now);const e={id:d.id,type:'answer',itemId:id,at:now,answer:d.answer,assisted:d.assisted||(st.lastExposure!==null&&now-st.lastExposure<DAY)};r.events.push(e);d.revealed=true;expose(s,id,now);return e;}
function due(s,now=Date.now()){return items.filter(x=>status(s,x.id,now).dueNow).sort((a,b)=>status(s,a.id,now).due-status(s,b.id,now).due);}
function normalize(raw){if(raw===undefined)return {events:[],drafts:{}};if(!raw||!Array.isArray(raw.events)||raw.events.length>100000)throw Error('默写记录格式无效');const out={events:[],drafts:{}},ids=new Set(),validId=v=>typeof v==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(v);for(const e of raw.events){if(!e||!has(e.itemId)||!validId(e.id)||ids.has(e.id)||!validTime(e.at)||!['answer','exposure'].includes(e.type))throw Error('默写事件无效');ids.add(e.id);const n={id:e.id,type:e.type,itemId:e.itemId,at:e.at};if(e.type==='answer'){if(typeof e.answer!=='string'||e.answer.length>500||typeof e.assisted!=='boolean')throw Error('默写答案无效');Object.assign(n,{answer:e.answer,assisted:e.assisted});}out.events.push(n);}const draftIds=new Set();for(const [id,d] of Object.entries(raw.drafts||{})){if(!has(id)||!d||d.itemId!==id||!validId(d.id)||draftIds.has(d.id)||!validTime(d.startedAt)||typeof d.answer!=='string')continue;const e=out.events.find(e=>e.id===d.id);if(e&&(e.type!=='answer'||e.itemId!==id))continue;draftIds.add(d.id);out.drafts[id]={id:d.id,itemId:id,answer:(e?.answer??d.answer).slice(0,500),revealed:!!e||d.revealed===true,assisted:e?.assisted??d.assisted===true,startedAt:d.startedAt};}return out;}
return {items,has,clean,compare,status,draft,start,expose,submit,due,normalize,DAY};
});
