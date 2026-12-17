import readings from './assets/readings.json'
const lessons={
  80:{
    map:'assets/pigeon-map.webp',
    mapAlt:'Unit 5 Pigeon surprise 全景互动场景图',
    badge:'Unit 5',
    pagesLabel:'P. 80–81',
    headlineHtml:'Pigeon <span>surprise</span>',
    gameLabel:'听音找场景',
    gameTitle:'Where is it?',
    gamePrompt:'听一听，这段朗读对应图中的哪个场景？',
    clueLines:[0,4,1,2,0],
    sections:[
      [0,'Day 1','观鸟周的任务','Bird',[14,59],85],
      [3,'Day 2','公园里的鸽群','Trees',[44,66],85],
      [11,'Day 3','镜子里的发现','Laptop',[38,43],86],
      [16,'Day 4','水中的倒影','Droplets',[66,62],86],
      [20,'Day 5','重新认识鸽子','LibraryBig',[85,59],86]
    ],
    translations:[
      '学校正在举办观鸟周，我们在研究鸟类。','有些幸运的同学分到了企鹅。','可我得写的是……鸽子！',
      '我现在正在公园里观察鸽子。','它们就这么闲逛了一整个上午！','它们到处留下粪便。','鸽子又无聊又脏！','一个女孩正在喂它们。','啊！','鸟儿们正发疯似的朝她飞去。','它们真吓人！',
      '我正在网上查资料。','鸽子能在镜子里认出自己。','真没想到！','它们有这么聪明吗？','我最好再去观察一下它们……',
      '我又回到公园了。','哇！','那只鸽子正在看水里的自己！','也许我以前误会鸽子了。',
      '我现在正在图书馆看书。','哦，鸽子有两百多种。','有些鸽子能飞几千千米而不迷路。','它们的飞行速度还能超过每小时一百千米。','跟我爸爸的汽车一样快！','嗯，鸽子既不无聊，也不可怕。','它们太神奇了！只是我过去对它们了解得太少了！'
    ],
    terms:{'Bird Week':['观鸟周',3.2],birds:['鸟类',12],penguins:['企鹅',5.44],pigeons:['鸽子',8.94],park:['公园',11.28],'knock around':['闲逛',14.5],droppings:['鸟粪',18.3],girl:['女孩',22.45],feeding:['正在喂食',22.77],flying:['正在飞',25.42],'online research':['网上调查',30.44],recognise:['认出',33.6],mirrors:['镜子',34.26],clever:['聪明的',37.13],pigeon:['鸽子',45.1],water:['水',46.12],library:['图书馆',51.55],speeds:['速度',63.12],car:['汽车',66.82],amazing:['了不起的',73.58]}
  },
  88:{
    map:'assets/dodo-map.webp',
    mapAlt:'Unit 5 As dead as a dodo 全景互动场景图',
    badge:'Unit 5',
    pagesLabel:'P. 88–89',
    headlineHtml:'As dead as a <span>dodo</span>',
    gameLabel:'听音找场景',
    gameTitle:'Where is it?',
    gamePrompt:'听一听，这段自述对应图中的哪个场景？',
    clueLines:[5,0,0,3],
    sections:[
      [0,'Meet a dodo','博物馆里的自述','Landmark',[18,56],93],
      [6,'Island life','海岛上的生活','Palmtree',[42,54],93],
      [10,'The change','消失的家园','Ship',[68,44],94],
      [15,'Remember us','请记住我们','HeartHandshake',[85,62],94]
    ],
    translations:[
      '你在看我吗？','你认识我吗？','我是一只渡渡鸟！','你也许以为我只是《爱丽丝漫游奇境记》里的一个角色。','其实，我们曾经有成千上万只，真的！','可如今，你只能在博物馆里看到我们。',
      '我们曾生活在印度洋的一座岛上。','过去的日子很快乐，吃的东西很充足。','其他动物都很友善。','那时的生活多么平静、安全啊！',
      '然而，1598 年，人类来了。','他们砍倒了树木，我们美丽的森林消失了。','因为我们行动缓慢又不会飞，他们就猎捕我们。','更糟的是，他们带来的猪、猫和狗吃了我们的蛋。','结果，我们很快就灭绝了。',
      '所以，如今我们站在世界各地的博物馆里。','看到我们时，请记得我们悲伤的故事。','世界上有许多奇妙的动物。','请尽你们所能去帮助它们。','让它们快快乐乐地活着，别让它们像渡渡鸟一样彻底消失。'
    ],
    terms:{dodo:['渡渡鸟',5.22],museums:['博物馆',15.48],island:['岛屿',19.51],'Indian Ocean':['印度洋',19.84],'plenty of':['充足的',22.6],food:['食物',23.28],animals:['动物',26.2],friendly:['友好的',25.81],peaceful:['宁静的',28.66],humans:['人类',33.34],arrived:['到达',32.65],'cut down':['砍倒',34.32],trees:['树木',34.94],forest:['森林',35.27],hunted:['猎捕',38.12],slow:['缓慢的',39.16],pigs:['猪',42.31],cats:['猫',43.04],dogs:['狗',43.74],eggs:['蛋',42.15],'died out':['灭绝',47.11],remember:['记住',53.62],help:['帮助',59.45]}
  },
  96:{
    map:'assets/plant-map.webp',
    mapAlt:'Unit 6 Within a plant 全景互动场景图',
    badge:'Unit 6',
    pagesLabel:'P. 96–97',
    headlineHtml:'Within a <span>plant</span>',
    gameLabel:'听音找场景',
    gameTitle:'Where in the plant?',
    gamePrompt:'听一听，这段朗读对应植物工厂里的哪个场景？',
    clueLines:[0,0,1,2,0],
    sections:[
      [0,'Morning shift','清晨七点一刻','Factory',[16,72],97],
      [3,'Workshop 1001','叶片里的 1001 号工坊','Leaf',[46,51],97],
      [9,'Sugar & oxygen','阳光、水与二氧化碳的魔法','Sun',[69,48],97],
      [14,'Rest time','天黑后的休息时间','Moon',[82,55],97],
      [17,'The power of plants','地球上的植物','Trees',[22,38],97]
    ],
    translations:[
      '现在是七点一刻。','这是身穿绿色制服的 55 号工人。','他即将开始在植物里工作。',
      '他在叶片的 1001 号工坊工作。','每个工坊里有 20 到 100 名工人。','白天，他们收集阳光和二氧化碳。',
      '现在，根部的工人把水送上来。','水会沿着茎向上升，到达叶片。','接着，叶片里的工人会把水、二氧化碳和阳光混合起来。',
      '他们要生产什么呢？','对他们来说最重要的，是会产生糖！','糖对植物的生长很有用。',
      '另一种产物是氧气，不过植物并不需要太多。','但它对动物和人类意义重大——他们需要呼吸它！',
      '工人们辛勤地工作着。','很快天就要黑了。','他们会休息一下。',
      '地球上有数以百万计的植物。','它们给予我们的不止是食物和氧气。','没有植物，自然界将会大不相同！'
    ],
    terms:{
      'quarter past seven':['七点一刻',1.8],uniform:['制服',5.2],plant:['植物',8.7],Workshop:['工坊',12.1],
      Leaf:['叶片',13.1],workers:['工人',15.7],collect:['收集',19.0],sunlight:['阳光',20.3],Root:['根',23.4],
      rise:['上升',26.5],Stem:['茎',27.5],mix:['混合',30.6],produce:['生产',34.8],sugar:['糖',38.0],
      growth:['生长',41.4],oxygen:['氧气',45.2],breathe:['呼吸',50.2],dark:['天黑',55.6],rest:['休息',57.8],
      'millions of':['数以百万计的',60.1],earth:['地球',60.9],'natural world':['自然界',66.4]
    }
  },
  104:{
    map:'assets/tea-map.webp',
    mapAlt:'Unit 6 What’s your cup of tea? 全景互动场景图',
    badge:'Unit 6',
    pagesLabel:'P. 104–105',
    headlineHtml:'What’s your cup of <span>tea</span>?',
    gameLabel:'听音找场景',
    gameTitle:'Where is it?',
    gamePrompt:'听一听，这段朗读对应图中的哪个场景？',
    clueLines:[0,0,0],
    sections:[
      [0,'Tea after water','世界上仅次于水的饮品','CupSoda',[27,58],104],
      [4,'Chengdu teahouse','成都茶馆里的家味','Coffee',[48,55],105],
      [11,'Afternoon tea','英式下午茶与家人','Utensils',[78,58],105]
    ],
    translations:[
      '世界上仅次于水的最受欢迎饮品是什么？','答案是茶。','它不仅有益健康，还是许多文化的重要组成部分。',
      '茶对你来说意味着什么？','在成都，茶馆多得就像一杯茶里的茶叶一样！','爷爷过去常带我去茶馆。',
      '他和朋友们一边喝茶，一边分享见闻。','现在我出国留学了。','我的大多数同学更喜欢咖啡，但我会一直选择绿茶。',
      '对我来说，它不只是一杯饮料。','一杯热茶总让我觉得像回到了家。','英国人喜爱下午茶，这并不是什么秘密。',
      '但事实上，我们一整天都喝茶。','我丈夫一天能喝八杯！','孩子们小的时候，我总会在放学后给他们泡茶。',
      '现在他们成年了，但每个周末都会回来。','我们在庭院里喝着红茶、吃着饼干，聊天放松。','这是我们维系感情的方式。'
    ],
    terms:{
      popular:['受欢迎的',2.2],drink:['饮料',5.1],health:['健康',8.0],'key part':['重要组成部分',9.3],
      cultures:['文化',10.4],teahouses:['茶馆',15.7],'used to':['过去常常',19.2],abroad:['在国外',25.2],
      classmates:['同学',28.0],prefer:['更喜欢',29.3],'green tea':['绿茶',30.7],'more than':['不只是',32.6],
      warm:['温暖的',35.4],'back home':['回到家',36.8],secret:['秘密',39.1],Brits:['英国人',40.2],
      'afternoon tea':['下午茶',40.8],'all day':['一整天',43.0],husband:['丈夫',45.2],adults:['成年人',53.1],
      weekend:['周末',54.4],chat:['聊天',57.3],relax:['放松',58.2],yard:['庭院',56.6],biscuits:['饼干',58.8],
      connecting:['联系；联结',60.3]
    }
  }
}
export const stories={}
for(const story of readings){
  const {sections,translations,terms,map,mapAlt,badge,pagesLabel,headlineHtml,gameLabel,gameTitle,gamePrompt,clueLines}=lessons[story.page]
  if(story.lines.length!==translations.length)throw Error(story.title+' caption count')
  const cues=story.lines.map((cue,i)=>{
    const s=sections.findLastIndex(([start])=>start<=i)
    return {...cue,zh:translations[i],s,j:i-sections[s][0]}
  })
  const stops=sections.map(([start,title,zh,icon,point],s)=>({title,zh,icon,point,page:cues[start].page+5,lines:cues.filter(c=>c.s===s).map(c=>[c.en,c.zh])}))
  if(stops.some((stop,s)=>!stop.lines[clueLines[s]]))throw Error(story.title+' invalid listening clue')
  const vocabulary=Object.entries(terms).map(([word,[meaning,at]],i)=>{
    const match=new RegExp('\\b'+word+'\\b','i')
    const matches=cues.filter(c=>match.test(c.en))
    if(!matches.length)throw Error('Missing example for '+word)
    const cue=matches.find(c=>c.begin<=at&&at<c.end)||matches[0]
    return {word,meaning,at,cue,key:'unit-'+story.page+'-'+i}
  })
  stories[story.page]={...story,map,mapAlt,badge,pagesLabel,headlineHtml,gameLabel,gameTitle,gamePrompt,clueLines,terms,vocabulary,cues,stops,audio:'assets/read-'+story.page+'.mp3'}
}
