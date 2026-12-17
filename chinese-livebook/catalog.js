export const contents=[
 ['我上学了',[2,'我是中国人'],[4,'我爱我们的祖国'],[6,'我是小学生'],[7,'我爱学语文']],
 ['第一单元 · 识字',[8,'1 天地人'],[9,'2 金木水火土'],[11,'3 口耳目手足'],[13,'4 日月山川'],[15,'语文园地一'],[19,'快乐读书吧 · 读书真快乐']],
 ['第二单元 · 汉语拼音',[20,'1 a o e'],[22,'2 i u ü'],[24,'3 b p m f'],[26,'4 d t n l'],[28,'语文园地二']],
 ['第三单元 · 汉语拼音',[32,'5 g k h'],[34,'6 j q x'],[36,'7 z c s'],[38,'8 zh ch sh r'],[40,'9 y w'],[42,'语文园地三']],
 ['第四单元 · 汉语拼音',[45,'10 ai ei ui'],[47,'11 ao ou iu'],[49,'12 ie üe er'],[51,'13 an en in un ün'],[54,'14 ang eng ing ong'],[56,'语文园地四']],
 ['第五单元 · 阅读',[60,'1 秋天'],[62,'2 江南'],[64,'3 雪地里的小画家'],[66,'4 四季'],[68,'语文园地五']],
 ['第六单元 · 识字',[73,'5 对韵歌'],[74,'6 日月明'],[76,'7 小书包'],[78,'8 升国旗'],[80,'语文园地六'],[82,'古朗月行（节选）'],[83,'小松鼠找花生']],
 ['第七单元 · 阅读',[84,'5 小小的船'],[86,'6 影子'],[88,'7 两件宝'],[90,'语文园地七']],
 ['第八单元 · 阅读',[95,'8 比尾巴'],[97,'9 乌鸦喝水'],[99,'10 雨点儿'],[101,'语文园地八']],
 ['附表',[105,'识字表'],[108,'写字表'],[109,'笔画名称表'],[110,'常用偏旁名称表']]
];
const allPages=contents.flatMap(([, ...rows])=>rows);
export const entry=p=>allPages.findLast(([n])=>n<=p);
export const section=p=>p<2||p>110?'':contents.findLast(([,first])=>first[0]<=p)[0];
export const pageName=p=>['封面','扉页','版权页','目录一','目录二','目录三'][p+4]||['后记','内封','封底'][p-111]||'第 '+p+' 页';
export function catalog(query,active,btn){
  const normalize=s=>s.replaceAll(' ','').toLowerCase();
  const q=normalize(query);
  const m=q.match(/^第?(\d+)页?$/);
  if(m){
    const p=Number(m[1]);
    if(p<2||p>110)return '<p>课本页码为 2 至 110 页</p>';
    return '<section><h3>'+section(p)+'</h3><div class="tocrow">'+btn('page:'+p,entry(p)[1]+'　'+pageName(p),null,'chapter')+'</div></section>';
  }
  return contents.map(([name,...rows],k)=>{
    const found=rows.filter(([p,t])=>normalize(name+t+(k===6&&p<=80?'语文游戏':'')).includes(q)||String(p)===q);
    if(!found.length)return '';
    return '<section><h3>'+name+'</h3>'+found.map(([p,t])=>{
      const options=k!==6?[]:p===80?[[0,'逛园地'],[1,'认字'],[2,'写字']]:p>80?[[3,'动画'],[0,'共读']]:[[3,'动画'],[0,'朗读'],[1,'认字'],[2,'写字']];
      if(k===6&&p<=80)options.push([4,'游戏']);
      return `<div class="tocrow ${entry(active)?.[0]===p?'here':''}">${btn(options.length?'open:'+p+','+options[0][0]:'page:'+p,t,null,'chapter')}
        <div>${options.map(([m,title])=>btn('open:'+p+','+m,title)).join('')}</div>
        ${btn('page:'+p,'<small>原页</small> '+p,null,'pnumber')}</div>`;
    }).join('')+'</section>';
  }).join('')||'<p>没有找到这个课名或页码</p>';
}
