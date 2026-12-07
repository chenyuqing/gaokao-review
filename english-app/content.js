/* Original practice material. Not an official examination paper or score predictor. */
(function(root,factory){const value=factory();if(typeof module==='object'&&module.exports)module.exports=value;else root.EnglishContent=value;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const vocabulary=[
 ['abundant','/əˈbʌndənt/','adj. 丰富的；大量的','The region is abundant in natural resources.','这个地区自然资源丰富。','plentiful','scarce','be abundant in … · 在……方面丰富','自然与环境'],
 ['benefit','/ˈbenɪfɪt/','n. 益处；v. 受益','Regular exercise benefits both your body and mind.','规律运动使身心受益。','advantage','disadvantage','benefit from … · 从……中受益','健康生活'],
 ['contribute','/kənˈtrɪbjuːt/','v. 贡献；促成','Small changes can contribute to a greener future.','微小的改变也能为更绿色的未来作贡献。','help','hinder','contribute to … · 有助于……','自然与环境'],
 ['approach','/əˈprəʊtʃ/','n. 方法；v. 接近','We need a different approach to this problem.','我们需要用不同的方法处理这个问题。','method','departure','an approach to … · ……的方法','学习与成长'],
 ['opportunity','/ˌɒpəˈtjuːnəti/','n. 机会','The exchange programme offers an opportunity to learn.','交流项目提供了学习的机会。','chance','obstacle','an opportunity to do … · 做……的机会','学习与成长'],
 ['preserve','/prɪˈzɜːv/','v. 保护；保存','Local volunteers work together to preserve the old bridge.','当地志愿者共同保护这座老桥。','protect','destroy','preserve cultural heritage · 保护文化遗产','文化与交流'],
 ['significant','/sɪɡˈnɪfɪkənt/','adj. 重要的；显著的','The new library has made a significant difference.','新图书馆带来了显著变化。','important','insignificant','a significant improvement · 显著的进步','学习与成长'],
 ['encourage','/ɪnˈkʌrɪdʒ/','v. 鼓励','Our teacher encourages us to ask questions.','老师鼓励我们提问。','support','discourage','encourage somebody to do … · 鼓励某人做……','学习与成长'],
 ['challenge','/ˈtʃælɪndʒ/','n. 挑战；v. 质疑','Learning to listen carefully is a worthwhile challenge.','学会认真倾听是一项值得迎接的挑战。','difficulty','ease','face a challenge · 面对挑战','学习与成长'],
 ['responsible','/rɪˈspɒnsəbl/','adj. 有责任的','We are all responsible for keeping the classroom clean.','保持教室整洁是我们每个人的责任。','accountable','irresponsible','be responsible for … · 对……负责','人与社会'],
 ['available','/əˈveɪləbl/','adj. 可获得的；有空的','Free maps are available at the information desk.','服务台可领取免费地图。','accessible','unavailable','be available to … · 可供……使用','人与社会'],
 ['adapt','/əˈdæpt/','v. 适应；改编','It takes time to adapt to a new school.','适应新学校需要时间。','adjust','resist change','adapt to … · 适应……','学习与成长'],
 ['curious','/ˈkjʊəriəs/','adj. 好奇的','The children are curious about how birds find their way.','孩子们很好奇鸟类如何辨认方向。','interested','indifferent','be curious about … · 对……好奇','科学与探索'],
 ['confident','/ˈkɒnfɪdənt/','adj. 自信的','Practice helps her feel more confident when speaking.','练习让她在说话时更加自信。','self-assured','uncertain','be confident about … · 对……有信心','学习与成长'],
 ['reduce','/rɪˈdjuːs/','v. 减少','Taking your own bottle can reduce plastic waste.','自带水瓶可以减少塑料垃圾。','decrease','increase','reduce … by … · 减少了……','自然与环境'],
 ['recognize','/ˈrekəɡnaɪz/','v. 认出；认可','I recognized her voice before I saw her.','还没看见她，我就听出了她的声音。','identify','fail to identify','recognize the importance of … · 认识到……的重要性','人与社会'],
 ['inspire','/ɪnˈspaɪə/','v. 激励；启发','Her story inspired me to try again.','她的故事激励我再试一次。','motivate','discourage','inspire somebody to do … · 激励某人做……','文化与交流'],
 ['evidence','/ˈevɪdəns/','n. 证据','Look for evidence in the passage before making a choice.','选择之前，先在文章中寻找证据。','proof','unsupported claim','evidence of … · ……的证据','科学与探索'],
 ['balance','/ˈbæləns/','n. 平衡；v. 使平衡','A good balance between study and rest matters.','学习和休息之间的良好平衡很重要。','equilibrium','imbalance','a balance between A and B · A 与 B 之间的平衡','健康生活'],
 ['effort','/ˈefət/','n. 努力','Their success was the result of a shared effort.','他们的成功是共同努力的结果。','attempt','inaction','make an effort to do … · 努力做……','学习与成长']
].map((w,i)=>({id:'word-'+w[0],word:w[0],phonetic:w[1],meaning:w[2],example:w[3],translation:w[4],synonym:w[5],antonym:w[6],collocation:w[7],theme:w[8],audio:'assets/audio/'+w[0]+'.m4a',index:i}));
const grammar=[
 {id:'relative',title:'定语从句',label:'从句',tag:'抓住先行词',intro:'先找到被修饰的人或物，再看从句缺少什么成分。',rules:['修饰人可用 who / whom / that；修饰物可用 which / that。','关系代词在从句中作主语或宾语；作宾语时，在限制性定语从句中常可省略。','whose 表示所属关系；非限制性定语从句不能用 that。'],example:'The book that I borrowed yesterday is fascinating.',translation:'我昨天借的那本书很有趣。',qids:['grammar-relative-1','grammar-relative-2','grammar-relative-3']},
 {id:'tense',title:'时态与时间线',label:'时态',tag:'定位时间',intro:'时间状语和上下文一起决定时态，不要只看某一个词。',rules:['一般过去时：发生并结束在过去，常与 yesterday、last year 连用。','现在完成时：过去的动作与现在有关；have / has + 过去分词。','过去进行时：过去某个时刻正在进行的动作；was / were + doing。'],example:'I have lived here since 2022.',translation:'自 2022 年以来，我一直住在这里。',qids:['grammar-tense-1','grammar-tense-2','grammar-tense-3']},
 {id:'passive',title:'被动语态',label:'语态',tag:'谁承受动作',intro:'当主语是动作的承受者，考虑 be + 过去分词。时态变化体现在 be 上。',rules:['一般现在时：am / is / are + done。','一般过去时：was / were + done；一般将来时：will be + done。','先检查主语和谓语的关系，再判断时态与单复数。'],example:'The bridge was built ten years ago.',translation:'这座桥建于十年前。',qids:['grammar-passive-1','grammar-passive-2','grammar-passive-3']},
 {id:'nonfinite',title:'非谓语动词',label:'非谓语',tag:'找到句子谓语',intro:'先找真正的谓语，再判断另一个动词表示目的、主动还是被动。',rules:['to do 常表示目的，或用于 plan、hope 等动词之后。','doing 可作主语，也可在 enjoy、avoid 等动词之后作宾语。','过去分词作定语时常表示被动：a book written by …。'],example:'To save time, we took the underground.',translation:'为了节省时间，我们乘了地铁。',qids:['grammar-nonfinite-1','grammar-nonfinite-2','grammar-nonfinite-3']}
];
const readings=[
 {id:'green',letter:'A',title:'A greener way to live',subtitle:'日常生活 · 主旨与细节',level:'基础',minutes:8,image:'assets/images/london.svg',paragraphs:[
 'When Mia moved to a busy city, she noticed that her neighbours rarely spoke to one another. The small garden behind their building was full of rubbish. She decided to turn it into a place where people could grow vegetables together.',
 'At first, only two neighbours joined her. They collected rainwater in old buckets and used fallen leaves to improve the soil. Rather than buying new tools, they borrowed them from a local community centre. By the end of spring, twelve families were taking part.',
 'The garden did more than provide fresh food. An elderly neighbour taught children how to plant beans, and a teenager built a simple website to share gardening tips. People who had never exchanged a word began helping one another.',
 'Mia believes that a greener life does not always require expensive technology. “Start with something small,” she says. “When we take care of a shared space, we also learn to take care of each other.”'
 ],qids:['reading-green-1','reading-green-2','reading-green-3']},
 {id:'repair',letter:'B',title:'Repair, share, repeat',subtitle:'人与社会 · 推断与词义',level:'进阶',minutes:10,image:'assets/images/workshop.svg',paragraphs:[
 'On the first Saturday of every month, a library in Hillford becomes a repair café. Residents arrive with broken lamps, loose buttons and silent radios. Volunteers help them find out what has gone wrong. There is no charge, although visitors may leave a small donation.',
 'The café is not a shop where you simply drop off an object and return for it later. Visitors sit beside the volunteers and take part in the repair. When a lamp begins working again, its owner has usually learned something about how it works.',
 'Not everything can be fixed. Some devices need parts that are no longer available, and dangerous repairs are refused. Even then, volunteers explain the problem and suggest how the materials might be recycled.',
 'For organiser Ben, the most valuable result is confidence. “People often say they are not good with their hands,” he explains. “After making one small repair, they become more willing to try.”'
 ],qids:['reading-repair-1','reading-repair-2','reading-repair-3']},
 {id:'birds',letter:'C',title:'Learning to notice',subtitle:'自然观察 · 观点与目的',level:'进阶',minutes:10,image:'assets/images/mountains.svg',paragraphs:[
 'Before joining a school birdwatching club, Leo thought his local park was an ordinary place. He hurried through it on his way to school, usually looking at his phone. During his first club visit, the teacher asked everyone to stand quietly for five minutes.',
 'At first, Leo noticed only traffic. Then he heard several different bird calls. A small brown bird appeared beside a bench, carrying dry grass in its beak. His teacher asked him to write down what he observed before trying to name the bird.',
 'Over the following weeks, Leo kept a notebook. Some days he saw few birds, but changes in the weather and the trees still gave him things to record. He began to understand that patient observation could be more useful than a quick answer.',
 'Leo now takes a slightly longer route to school so that he can pass through the park. “The park has not changed very much,” he says. “What has changed is the way I look at it.”'
 ],qids:['reading-birds-1','reading-birds-2','reading-birds-3']}
];
const listening=[
 {id:'museum',title:'A change of plan',subtitle:'校园对话 · 抓住转折',script:'Lucy: Shall we visit the science museum on Saturday?\nDaniel: I would love to, but it is closed this Saturday for repairs.\nLucy: What about Sunday morning, then?\nDaniel: That works. The first bus leaves at nine, and the trip takes half an hour.\nLucy: Great. Let us meet at the bus stop at ten to nine.\nDaniel: Good idea. We can buy our tickets online tonight.',audio:'assets/audio/listening-museum.m4a',qids:['listening-museum-1','listening-museum-2']},
 {id:'library',title:'An announcement',subtitle:'校园通知 · 记录关键信息',script:'Attention, please. Our school library will hold a book exchange next Wednesday afternoon. The event starts at half past three and ends at five. Please bring no more than three books, and make sure they are in good condition. Write your name on a separate piece of paper, not inside the books. Students who want to help should speak to Miss Green before Monday. Thank you.',audio:'assets/audio/listening-library.m4a',qids:['listening-library-1','listening-library-2']},
 {id:'journey',title:'The missing bag',subtitle:'故事短篇 · 理清事件顺序',script:'Last Friday, Emma took a train to visit her grandmother. When she got off, she suddenly realised that her bag was still on the seat. She immediately spoke to a member of staff at the station. He contacted the next station, where another worker found the bag. Emma waited for about an hour before it was returned to her. She felt grateful because the bag contained a birthday present she had made herself.',audio:'assets/audio/listening-journey.m4a',qids:['listening-journey-1','listening-journey-2']}
];
const writing=[
 {id:'festival',label:'应用文',title:'给英国朋友介绍传统节日',prompt:'假定你是李华，给英国朋友 Tom 写一封邮件，介绍你最喜欢的一个中国传统节日。',points:['介绍节日名称与时间','描述一项有代表性的活动','说明你喜欢它的原因'],min:80,max:120,opening:'Dear Tom,',sample:'Dear Tom,\nI would like to tell you about the Mid-Autumn Festival, my favourite traditional Chinese festival. It falls on the fifteenth day of the eighth lunar month.\nOn that evening, my family usually enjoy a meal together and share mooncakes. If the sky is clear, we sit outside and admire the full moon. My grandmother often tells us stories about the festival.\nI love this day because it brings our family together and reminds me to value the people around me. I hope you can celebrate it with us one day.\nBest wishes,\nLi Hua'},
 {id:'continuation',label:'读后续写',title:'把善意传递下去',prompt:'Sam 在放学路上发现一位老人正在寻找走失的小狗。他本想赶回家参加线上比赛，犹豫后还是停下脚步。他们找了半小时，天开始下雨。以 Suddenly, Sam heard a familiar sound. 为开头，续写故事。',points:['承接声音的来源，推动情节','描写人物行动及情绪变化','合理收束故事，保持人物与情节一致'],min:130,max:170,opening:'Suddenly, Sam heard a familiar sound.',sample:'Suddenly, Sam heard a familiar sound. A soft bark came from behind a bicycle shed. He hurried towards it and found the little dog trembling under a broken chair. Sam knelt down and spoke gently until it came close enough for him to pick it up.\nThe old man held the dog in his arms, his face brightening with relief. He thanked Sam again and again and offered to buy him a warm drink. Sam smiled and shook his head. He needed to get home, although he knew the competition had already begun.\nWhen Sam finally opened his front door, his clothes were wet and his shoes were muddy. His sister asked why he was so late. As he told her what had happened, she brought him a towel. Sam had missed the first round of his game, but he felt that the afternoon had been well spent.'},
 {id:'opinion',label:'观点表达',title:'学校是否应安排更多户外活动？',prompt:'为校英文报写一段短文，表达你对增加户外学习活动的看法，并用具体例子支持观点。',points:['明确表达你的观点','给出理由与一个具体例子','简要回应可能的顾虑'],min:80,max:120,opening:'In my opinion,',sample:'In my opinion, schools should offer more outdoor learning activities. They can help students connect classroom knowledge with the real world.\nFor example, students can observe plants in a nearby park instead of only reading about them in a textbook. Working in small groups also gives them a chance to practise communication skills.\nSome people worry that these activities may take too much time. However, a carefully planned visit can support several subjects at once. With clear goals and suitable safety arrangements, outdoor learning can be a valuable part of school life.'}
];
const cloze={id:'cloze-kindness',title:'The courage to begin',text:'When I joined the school running club, I was always the slowest. I wanted to ___1___, but our coach asked me to focus on my own progress. Each morning, I ran a little further. My teammates never laughed at me. Instead, they ___2___ me to keep going. After a month, I entered a short race. I did not win, but I reached the finish line without ___3___. That small success gave me ___4___. I learned that progress comes from regular ___5___, not from being better than everyone else.',qids:['cloze-1','cloze-2','cloze-3','cloze-4','cloze-5']};
const questions=[];
function add(id,skill,unit,ask,options,answer,explanation,tag){questions.push({id,skill,unit,ask,options,answer,explanation,tag,source:'原创训练'});}
vocabulary.forEach((w,i)=>{const options=[w.meaning,...[1,5,9].map(n=>vocabulary[(i+n)%vocabulary.length].meaning)];const offset=i%4;for(let j=0;j<offset;j++)options.push(options.shift());add(w.id,'vocabulary',w.id,`“${w.word}” 在例句中的含义是？`,options,(4-offset)%4,`例句：${w.example}\n${w.translation}\n${w.collocation}`,w.theme);});
[
 ['relative','The scientist ___ spoke at our school studies birds.',['who','which','whose','whom'],0,'先行词 scientist 指人，从句缺少主语，因此用 who。whom 用作宾语，whose 后面通常接名词。'],
 ['relative','This is the book ___ I borrowed from the library.',['who','whose','which','where'],2,'先行词 book 指物，borrowed 缺少宾语，which 可以指代 book。限制性从句中也可用 that，或省略此处关系代词。'],
 ['relative','The girl ___ father is a doctor won the prize.',['who','whose','which','whom'],1,'从句中 father 与 girl 是所属关系：the girl’s father，因此使用 whose。'],
 ['tense','We ___ the museum last Sunday.',['visit','have visited','visited','are visiting'],2,'last Sunday 是明确的过去时间，动作已经结束，使用一般过去时 visited。'],
 ['tense','She ___ here since she was ten.',['lives','lived','is living','has lived'],3,'since 引出过去的起点，并延续到现在，主句使用现在完成时 has lived。'],
 ['tense','At eight last night, I ___ my homework.',['was doing','do','have done','will do'],0,'at eight last night 指过去的具体时刻，当时正在做的动作使用过去进行时。'],
 ['passive','English ___ in many countries.',['speaks','is spoken','is speaking','spoke'],1,'主语 English 是说话动作的承受者。一般事实用现在时，English 为单数，故选 is spoken。'],
 ['passive','The bridge ___ in 2010.',['builds','has built','was built','is building'],2,'bridge 承受“建造”的动作，in 2010 指明确过去时间，因此用 was built。'],
 ['passive','The results ___ tomorrow.',['announced','will announce','have announced','will be announced'],3,'results 承受“公布”的动作，tomorrow 指将来，因此用将来时的被动形式 will be announced。'],
 ['nonfinite','We stopped ___ a short rest.',['take','taking','to take','taken'],2,'stop to do 表示停下原来的动作去做另一件事；这里是停下来休息。stop doing 则表示停止正在做的事。'],
 ['nonfinite','She enjoys ___ in the school choir.',['sing','singing','to sing','sung'],1,'enjoy 后接动名词 doing 作宾语，故选 singing。'],
 ['nonfinite','The book ___ by this author is popular.',['write','writing','to writing','written'],3,'book 与 write 是被动关系。written by this author 为过去分词短语，修饰 book。']
].forEach(([unit,ask,options,answer,explanation])=>{const n=questions.filter(q=>q.skill==='grammar'&&q.unit===unit).length+1;add(`grammar-${unit}-${n}`,'grammar',unit,ask,options,answer,explanation,grammar.find(g=>g.id===unit).title);});
[
 ['green','What is the main idea of the passage?',['A shared garden can bring people together.','Expensive tools are essential for gardening.','City life is always unhealthy.','Children should build more websites.'],0,'文章不仅描述种菜，还强调邻里互助。第三段和最后一句共同指向“共享花园连接人与人”。不要把其中一个细节当作全文主旨。','主旨大意'],
 ['green','How did the neighbours get their gardening tools?',['They bought them online.','They borrowed them from a community centre.','They made all of them themselves.','They received them from a school.'],1,'第二段明确写出 they borrowed them from a local community centre。','细节理解'],
 ['green','What does Mia suggest at the end?',['Waiting for new technology.','Moving to the countryside.','Beginning with a small action.','Growing vegetables alone.'],2,'“Start with something small” 是直接证据。选项 C 是对原文的同义转述。','观点态度'],
 ['repair','What are visitors expected to do at the repair café?',['Buy new devices.','Leave their items and return later.','Pay for every repair.','Take part in repairing their items.'],3,'第二段说明 visitors sit beside the volunteers and take part in the repair。','细节理解'],
 ['repair','Why might a repair be refused?',['The visitor is too young.','The repair would be dangerous.','The item is a lamp.','The library has no tables.'],1,'第三段直接说明 dangerous repairs are refused。原文还提到缺少零件，但不能据此推断其他选项。','细节理解'],
 ['repair','What does Ben value most about the café?',['It makes people more confident.','It sells many new tools.','It keeps all objects forever.','It replaces the library.'],0,'最后一段说 the most valuable result is confidence。修好东西让人更愿意自己尝试。','观点态度'],
 ['birds','What did the teacher ask Leo to do before naming the bird?',['Take a photograph.','Search on his phone.','Record what he observed.','Feed the bird.'],2,'第二段中老师要求 write down what he observed before trying to name the bird。','细节理解'],
 ['birds','What did Leo learn from keeping a notebook?',['There are birds everywhere every day.','Patient observation is valuable.','Quick answers are always correct.','Only birds are worth recording.'],1,'第三段明确比较 patient observation 与 a quick answer，强调耐心观察的价值。','推理判断'],
 ['birds','What has changed most by the end of the story?',['The size of the park.','The route of the traffic.','The number of school clubs.','Leo’s way of looking at the park.'],3,'最后一句是全文落点：What has changed is the way I look at it。','主旨大意']
].forEach(([unit,ask,options,answer,explanation,tag])=>{const n=questions.filter(q=>q.skill==='reading'&&q.unit===unit).length+1;add(`reading-${unit}-${n}`,'reading',unit,ask,options,answer,explanation,tag);});
[
 ['museum','When will the speakers visit the museum?',['Saturday morning.','Sunday morning.','Saturday afternoon.','Sunday evening.'],1,'Saturday 被否定：博物馆维修关闭。两人最后同意 Sunday morning。','转折信息'],
 ['museum','What time will they meet at the bus stop?',['8:50.','9:00.','9:30.','10:00.'],0,'ten to nine 表示距离九点还有十分钟，即 8:50。不要把发车时间 9:00 当成见面时间。','时间信息'],
 ['library','How many books can each student bring at most?',['One.','Two.','Three.','Five.'],2,'no more than three books 表示最多三本。','数量信息'],
 ['library','What should students do if they want to help?',['Write in their books.','Speak to Miss Green before Monday.','Arrive at five on Friday.','Call the library after the event.'],1,'通知最后说明 volunteers 应在周一之前联系 Miss Green。','行动信息'],
 ['journey','What did Emma do when she noticed her bag was missing?',['She called her grandmother.','She bought another present.','She returned home.','She spoke to a station worker.'],3,'发现遗失后，她立即与车站工作人员交谈，由工作人员联系下一站寻找。','事件顺序'],
 ['journey','Why was the bag especially important to Emma?',['It contained a handmade present.','It was very expensive.','It belonged to a classmate.','It held a train timetable.'],0,'末句说明包里装着她亲手制作的生日礼物，这是她特别珍惜包的原因。','细节理解']
].forEach(([unit,ask,options,answer,explanation,tag])=>{const n=questions.filter(q=>q.skill==='listening'&&q.unit===unit).length+1;add(`listening-${unit}-${n}`,'listening',unit,ask,options,answer,explanation,tag);});
[
 ['give up','look up','set off','come in'],['forced','encouraged','warned','allowed'],['talking','smiling','stopping','looking'],['trouble','advice','permission','confidence'],['effort','luck','noise','fear']
].forEach((options,i)=>add('cloze-'+(i+1),'cloze',cloze.id,'选择第 '+(i+1)+' 空最合适的表达。',options,[0,1,2,3,0][i],[
 '作者跑得最慢，产生了放弃的想法。give up 意为放弃，与后文坚持形成转折。',
 '队友没有嘲笑作者，Instead 引出积极行为。encourage somebody to do 意为鼓励某人做某事。',
 '作者完成比赛的进步是中途不停下来，因此选 stopping。',
 '小小的成功带来了信心，与后文获得的成长相呼应。',
 '全文强调持续练习带来的进步，regular effort 意为持续的努力。'
][i],'上下文衔接'));

// Grammar gaps identified in the supplied 2027 review-book contents.
const textbookGrammar=[
  {
    "id": "sentence-parts",
    "title": "词类、句子成分与基本句型",
    "label": "找主干",
    "tag": "找主干",
    "intro": "先找主谓，再判定修饰与补充成分。",
    "rules": [
      "词类是词本身的类别，句子成分是它在具体句中的功能。",
      "先识别谓语；主语、宾语可由名词短语或从句等充当。",
      "系动词后常接表语，及物动词后常接宾语；定语修饰名词，状语补充时间、方式等信息。"
    ],
    "example": "The news made her happy.",
    "translation": "这条消息使她高兴。",
    "qids": [
      "grammar-sentence-parts-1"
    ],
    "question": {
      "id": "grammar-sentence-parts-1",
      "skill": "grammar",
      "unit": "sentence-parts",
      "ask": "在 The news made her happy. 中，happy 是什么成分？",
      "options": [
        "宾语补足语",
        "主语",
        "谓语动词",
        "宾语"
      ],
      "answer": 0,
      "explanation": "her是宾语，happy说明宾语的状态，是宾语补足语。",
      "tag": "找主干",
      "source": "原创训练"
    }
  },
  {
    "id": "articles",
    "title": "冠词：泛指、特指与零冠词",
    "label": "限定范围",
    "tag": "限定范围",
    "intro": "根据名词可数性和语境确定限定。",
    "rules": [
      "首次提及的单数可数名词常用a/an；特指或双方明确对象常用the。",
      "a/an按后接语音选择，不是只看首字母。",
      "抽象、物质名词泛指时常不用冠词；特指时仍可能用the。"
    ],
    "example": "She is an honest student.",
    "translation": "她是一位诚实的学生。",
    "qids": [
      "grammar-articles-1"
    ],
    "question": {
      "id": "grammar-articles-1",
      "skill": "grammar",
      "unit": "articles",
      "ask": "She is ___ honest student.",
      "options": [
        "a",
        "an",
        "the only",
        "/"
      ],
      "answer": 1,
      "explanation": "honest以元音音素开头，泛指单数可数名词用an。",
      "tag": "限定范围",
      "source": "原创训练"
    }
  },
  {
    "id": "nouns",
    "title": "名词：可数性与数",
    "label": "判断单位",
    "tag": "判断单位",
    "intro": "同一名词在不同语境中可有不同可数性。",
    "rules": [
      "不可数名词通常不直接加复数词尾，也不直接与a/an连用。",
      "用a piece of advice等量词结构计数；复数加在piece上。",
      "名词作定语时常用单数，但sports等固定搭配需单独记忆。"
    ],
    "example": "Could you give me two pieces of advice?",
    "translation": "你能给我两条建议吗？",
    "qids": [
      "grammar-nouns-1"
    ],
    "question": {
      "id": "grammar-nouns-1",
      "skill": "grammar",
      "unit": "nouns",
      "ask": "Could you give me ___?",
      "options": [
        "two advices",
        "two pieces of advice",
        "an advice",
        "two piece of advice"
      ],
      "answer": 1,
      "explanation": "advice通常不可数，用pieces of表示数量。",
      "tag": "判断单位",
      "source": "原创训练"
    }
  },
  {
    "id": "pronouns",
    "title": "代词：指代、格与一致",
    "label": "找指代",
    "tag": "找指代",
    "intro": "先找到代词指向的对象，再判断在句中的成分。",
    "rules": [
      "主语位置用主格，动词或介词后常用宾格。",
      "反身代词常指回同一小句的主语，也可用于强调。",
      "it可指代已知事物，也可作形式主语或形式宾语。"
    ],
    "example": "Tom taught himself to cook.",
    "translation": "汤姆自学了做饭。",
    "qids": [
      "grammar-pronouns-1"
    ],
    "question": {
      "id": "grammar-pronouns-1",
      "skill": "grammar",
      "unit": "pronouns",
      "ask": "Tom taught ___ to cook.（汤姆自学做饭）",
      "options": [
        "himself",
        "herself",
        "themselves",
        "myself"
      ],
      "answer": 0,
      "explanation": "Tom是第三人称男性单数，动作指向他自己，反身代词应为himself。",
      "tag": "找指代",
      "source": "原创训练"
    }
  },
  {
    "id": "prepositions",
    "title": "介词：关系与搭配",
    "label": "看结构",
    "tag": "看结构",
    "intro": "先判断介词表达的关系，再核对固定搭配。",
    "rules": [
      "介词后常接名词、代词或动名词。",
      "to有时是不定式标志，有时是介词；look forward to中的to是介词。",
      "不要仅按中文逐词选介词，应连同动词、形容词或名词搭配记忆。"
    ],
    "example": "We look forward to meeting you.",
    "translation": "我们期待与你见面。",
    "qids": [
      "grammar-prepositions-1"
    ],
    "question": {
      "id": "grammar-prepositions-1",
      "skill": "grammar",
      "unit": "prepositions",
      "ask": "We look forward to ___ you.",
      "options": [
        "meet",
        "meeting",
        "met",
        "be met"
      ],
      "answer": 1,
      "explanation": "look forward to中的to是介词，后接动名词。",
      "tag": "看结构",
      "source": "原创训练"
    }
  },
  {
    "id": "adjectives-adverbs",
    "title": "形容词与副词：修饰谁",
    "label": "看修饰对象",
    "tag": "看修饰对象",
    "intro": "修饰名词或作表语常用形容词，修饰动作常用副词。",
    "rules": [
      "系动词后可用形容词作表语，如feel happy。",
      "比较级需要明确比较对象和范围，than前后应可比。",
      "并非所有副词都有-ly，friendly等以-ly结尾的词反而常是形容词。"
    ],
    "example": "She answered the question carefully.",
    "translation": "她仔细地回答了问题。",
    "qids": [
      "grammar-adjectives-adverbs-1"
    ],
    "question": {
      "id": "grammar-adjectives-adverbs-1",
      "skill": "grammar",
      "unit": "adjectives-adverbs",
      "ask": "She answered the question ___.",
      "options": [
        "careful",
        "carefully",
        "care",
        "caring"
      ],
      "answer": 1,
      "explanation": "空格修饰answered这一动作，用副词carefully。",
      "tag": "看修饰对象",
      "source": "原创训练"
    }
  },
  {
    "id": "modals",
    "title": "情态动词：能力、义务与推测",
    "label": "判断语气",
    "tag": "判断语气",
    "intro": "结合肯定、否定、时间和语境判断语气强弱。",
    "rules": [
      "情态动词后接动词原形；完成式可表达对过去的推测或评价。",
      "must表示必须或较强推测；must not常表示禁止。",
      "need not表示没有必要，不等于must not。"
    ],
    "example": "You need not bring food; lunch is provided.",
    "translation": "你不必带食物；这里提供午餐。",
    "qids": [
      "grammar-modals-1"
    ],
    "question": {
      "id": "grammar-modals-1",
      "skill": "grammar",
      "unit": "modals",
      "ask": "午餐已提供。You ___ bring food.（不必）",
      "options": [
        "must not",
        "need not",
        "cannot",
        "should not have"
      ],
      "answer": 1,
      "explanation": "不必是need not；must not表示禁止，语义不同。",
      "tag": "判断语气",
      "source": "原创训练"
    }
  },
  {
    "id": "agreement",
    "title": "主谓一致：找中心词",
    "label": "找真正主语",
    "tag": "找真正主语",
    "intro": "修饰语的单复数不能代替主语中心词。",
    "rules": [
      "第三人称单数主语在一般现在时常要求谓语相应变化。",
      "with、together with等附加成分通常不改变主语中心词的数。",
      "either…or等结构和集合名词需结合具体结构、意义及用法判断。"
    ],
    "example": "The teacher, together with two students, is here.",
    "translation": "老师和两名学生一起在这里。",
    "qids": [
      "grammar-agreement-1"
    ],
    "question": {
      "id": "grammar-agreement-1",
      "skill": "grammar",
      "unit": "agreement",
      "ask": "The teacher, together with two students, ___ here.",
      "options": [
        "is",
        "are",
        "be",
        "were being"
      ],
      "answer": 0,
      "explanation": "主语中心词是单数teacher，together with短语不改变它的数。",
      "tag": "找真正主语",
      "source": "原创训练"
    }
  },
  {
    "id": "subjunctive",
    "title": "虚拟语气：与事实的距离",
    "label": "辨别假设",
    "tag": "辨别假设",
    "intro": "先判断真实条件还是与现实相反的假设。",
    "rules": [
      "与现在事实相反的条件句常用if +过去式，主句would/could/might +动词原形。",
      "与过去事实相反常用if +had done，主句would/could/might have done。",
      "wish后的形式根据所遗憾的时间判断，不机械套用主句时态。"
    ],
    "example": "If I were you, I would check the evidence.",
    "translation": "如果我是你，我会核对证据。",
    "qids": [
      "grammar-subjunctive-1"
    ],
    "question": {
      "id": "grammar-subjunctive-1",
      "skill": "grammar",
      "unit": "subjunctive",
      "ask": "If I ___ you, I would check the evidence.",
      "options": [
        "were",
        "am",
        "will be",
        "have been"
      ],
      "answer": 0,
      "explanation": "说话者不可能是对方，这是与现在事实相反的假设，if从句常用were。",
      "tag": "辨别假设",
      "source": "原创训练"
    }
  },
  {
    "id": "coordination",
    "title": "并列连词：关系决定选择",
    "label": "判断逻辑",
    "tag": "判断逻辑",
    "intro": "先读两个分句的关系，再选连接词。",
    "rules": [
      "and常表并列或顺承，but表转折，or可表选择或警告后果。",
      "同一结构不要机械叠用because与so、although与but。",
      "并列成分要注意语法形式和逻辑层次相称。"
    ],
    "example": "It was raining, but they continued working.",
    "translation": "虽然下雨，他们仍继续工作。",
    "qids": [
      "grammar-coordination-1"
    ],
    "question": {
      "id": "grammar-coordination-1",
      "skill": "grammar",
      "unit": "coordination",
      "ask": "It was raining, ___ they continued working.",
      "options": [
        "but",
        "because",
        "unless",
        "so that"
      ],
      "answer": 0,
      "explanation": "前句说明下雨，后句却继续工作，两个分句构成转折关系，应选but。",
      "tag": "判断逻辑",
      "source": "原创训练"
    }
  },
  {
    "id": "adverbial",
    "title": "状语从句：时间、条件与让步",
    "label": "识别关系",
    "tag": "识别关系",
    "intro": "从句解释何时、为何、在何条件下发生。",
    "rules": [
      "when、while等引导时间关系，because引导原因，if/unless引导条件。",
      "although/even though表达让步；不能只见中文“虽然”就与but连用。",
      "在常见将来时间或条件从句中用一般现在时表将来；要与名词性从句区分。"
    ],
    "example": "If it rains tomorrow, we will stay indoors.",
    "translation": "如果明天下雨，我们将待在室内。",
    "qids": [
      "grammar-adverbial-1"
    ],
    "question": {
      "id": "grammar-adverbial-1",
      "skill": "grammar",
      "unit": "adverbial",
      "ask": "If it ___ tomorrow, we will stay indoors.",
      "options": [
        "rains",
        "will rain",
        "rained yesterday",
        "has rained yesterday"
      ],
      "answer": 0,
      "explanation": "这里是将来的条件从句，一般现在时表达将来。",
      "tag": "识别关系",
      "source": "原创训练"
    }
  },
  {
    "id": "noun-clauses",
    "title": "名词性从句：缺不缺成分",
    "label": "分析从句",
    "tag": "分析从句",
    "intro": "从句整体可作主语、宾语、表语或同位语。",
    "rules": [
      "that常只起连接作用；what既连接又在从句中作成分。",
      "whether表达“是否”，不能用what代替。",
      "名词性从句通常使用陈述语序，不能沿用直接问句倒装。"
    ],
    "example": "I do not know where he lives.",
    "translation": "我不知道他住在哪里。",
    "qids": [
      "grammar-noun-clauses-1"
    ],
    "question": {
      "id": "grammar-noun-clauses-1",
      "skill": "grammar",
      "unit": "noun-clauses",
      "ask": "I do not know ___.",
      "options": [
        "where does he live",
        "where he lives",
        "where is he live",
        "where he live does"
      ],
      "answer": 1,
      "explanation": "宾语从句采用陈述语序：where + he + lives。",
      "tag": "分析从句",
      "source": "原创训练"
    }
  },
  {
    "id": "word-formation",
    "title": "构词法：词性先行",
    "label": "判断词槽",
    "tag": "判断词槽",
    "intro": "先看空格语法位置，再用前后缀或词形变化。",
    "rules": [
      "冠词或形容词后常需名词，但要结合完整结构。",
      "副词可修饰动作、形容词或整句，不能见空就加-ly。",
      "派生词义可能变化；词根提示不能替代语境和搭配。"
    ],
    "example": "Her explanation was clear.",
    "translation": "她的解释很清楚。",
    "qids": [
      "grammar-word-formation-1"
    ],
    "question": {
      "id": "grammar-word-formation-1",
      "skill": "grammar",
      "unit": "word-formation",
      "ask": "Her ___ was clear.（explain）",
      "options": [
        "explanation",
        "explainingly",
        "explain",
        "explained"
      ],
      "answer": 0,
      "explanation": "形容词性物主代词her后、谓语was前需要名词作主语中心词。",
      "tag": "判断词槽",
      "source": "原创训练"
    }
  },
  {
    "id": "inversion",
    "title": "倒装：触发词与助动词",
    "label": "还原语序",
    "tag": "还原语序",
    "intro": "先识别倒装触发条件，再补对应时态的助动词。",
    "rules": [
      "否定或限制性状语置于句首时，主句常部分倒装。",
      "部分倒装把助动词、情态动词或be放到主语前，实义动词不随意前置。",
      "only修饰主语时不据此倒装。"
    ],
    "example": "Never have I seen such a clear sky.",
    "translation": "我从未见过如此晴朗的天空。",
    "qids": [
      "grammar-inversion-1"
    ],
    "question": {
      "id": "grammar-inversion-1",
      "skill": "grammar",
      "unit": "inversion",
      "ask": "Never ___ such a clear sky.",
      "options": [
        "I have seen",
        "have I seen",
        "I seen have",
        "seen I have"
      ],
      "answer": 1,
      "explanation": "否定副词Never置于句首，完成时助动词have移到主语I前。",
      "tag": "还原语序",
      "source": "原创训练"
    }
  },
  {
    "id": "numbers",
    "title": "数词与数量表达",
    "label": "数与单位",
    "tag": "数与单位",
    "intro": "区分确切数量、概数、序数和比例。",
    "rules": [
      "确切数词后hundred、thousand常用单数形式。",
      "概数用hundreds of、thousands of等结构。",
      "分数与百分数作主语时，谓语往往根据of后的具体对象判断。"
    ],
    "example": "Hundreds of students joined the event.",
    "translation": "数百名学生参加了活动。",
    "qids": [
      "grammar-numbers-1"
    ],
    "question": {
      "id": "grammar-numbers-1",
      "skill": "grammar",
      "unit": "numbers",
      "ask": "___ students joined the event.（数百名）",
      "options": [
        "Hundreds of",
        "Three hundreds of",
        "Hundred of",
        "Hundreds"
      ],
      "answer": 0,
      "explanation": "概数用hundreds of；确数可用three hundred students。",
      "tag": "数与单位",
      "source": "原创训练"
    }
  },
  {
    "id": "emphasis",
    "title": "强调句：还原后检验",
    "label": "去框架",
    "tag": "去框架",
    "intro": "去掉强调结构后，原句应恢复合理的语法关系。",
    "rules": [
      "常见结构为It is/was +被强调部分+that/who +其余部分。",
      "强调时间状语也用that连接，不能只因时间就改成when。",
      "不要把所有It is…that都判为强调句，还需检查是否为主语从句结构。"
    ],
    "example": "It was yesterday that she arrived.",
    "translation": "她正是昨天到达的。",
    "qids": [
      "grammar-emphasis-1"
    ],
    "question": {
      "id": "grammar-emphasis-1",
      "skill": "grammar",
      "unit": "emphasis",
      "ask": "It was yesterday ___ she arrived.",
      "options": [
        "that",
        "when",
        "where",
        "which"
      ],
      "answer": 0,
      "explanation": "去掉It was和that后为She arrived yesterday，强调的是时间状语。",
      "tag": "去框架",
      "source": "原创训练"
    }
  }
];
for(const {question,...lesson} of textbookGrammar){lesson.label=lesson.title.split("：")[0];grammar.push(lesson);questions.push(question);}

// Paragraph numbers are one-based. Accept a directly supporting paragraph or both
// supporting paragraphs for the main-idea question, but not unrelated additions.
const readingEvidence={
 'reading-green-1':{sets:[[3],[4],[3,4]],note:'第3段写互助的实际变化，第4段归纳照料共享空间与彼此的关系；任一段均能直接支持主旨。',traps:['','与第2段借用工具相反，且 expensive / essential 扩大了原文含义。','原文没有评价所有城市生活是否健康，always 属于无依据的绝对化。','建网站只是互助的一个例子，不能替代全文主旨。']},
 'reading-green-2':{sets:[[2]],note:'第2段 borrowed them from a local community centre 与答案同义。',traps:['原文是借用，不是网购。','','原文没有说自己制造工具。','借出工具的是 community centre，不是 school。']},
 'reading-green-3':{sets:[[4]],note:'第4段 Start with something small 直接对应 beginning with a small action。',traps:['原文说不总需要昂贵科技，没有让大家等待。','文中没有建议搬到乡下。','','共享花园强调共同参与，不是独自种菜。']},
 'reading-repair-1':{sets:[[2]],note:'第2段明确要求 visitors … take part in the repair。',traps:['咖啡馆修理旧物，没有要求购买新设备。','第2段明确否定放下物品就走。','第1段说 no charge；自愿捐款不是每次收费。','']},
 'reading-repair-2':{sets:[[3]],note:'第3段 dangerous repairs are refused 直接给出拒修条件。',traps:['原文没有年龄限制。','','台灯是可带来的物品示例，不是拒修理由。','原文没有提到缺少桌子。']},
 'reading-repair-3':{sets:[[4]],note:'第4段 most valuable result is confidence 指明 Ben 最重视的收获。',traps:['','文中没有销售工具的情节。','all / forever 扩大了原意，且有些物品无法修复。','图书馆只是活动场地，并未被替代。']},
 'reading-birds-1':{sets:[[2]],note:'第2段 write down what he observed before trying to name the bird 指出先记录再命名。',traps:['老师没有要求拍照。','看手机是之前的习惯，不是老师的要求。','','原文没有喂鸟的要求。']},
 'reading-birds-2':{sets:[[3]],note:'第3段 patient observation could be more useful than a quick answer 对应耐心观察有价值。',traps:['some days he saw few birds，不支持 everywhere / every day。','','原文强调观察，不支持快答案总正确。','他也记录天气和树木变化，only birds 排除了这些信息。']},
 'reading-birds-3':{sets:[[4]],note:'第4段 What has changed is the way I look at it 点明改变在于观察方式。',traps:['公园没有很大变化，未说面积变化。','变化的是 Leo 的上学路线，未说交通路线变化。','原文未比较社团数量。','']}
};
for(const q of questions.filter(q=>q.skill==='reading')){const e=readingEvidence[q.id];q.evidence={version:1,sets:e.sets,paragraphs:readings.find(r=>r.id===q.unit).paragraphs.length,note:e.note};q.distractors=e.traps;}
return {version:'0.5.1',vocabulary,grammar,readings,listening,writing,cloze,questions,skills:[{id:'vocabulary',name:'词汇',icon:'book',color:'#00a587'},{id:'grammar',name:'语法',icon:'layers',color:'#3277fa'},{id:'reading',name:'阅读',icon:'read',color:'#9a69dc'},{id:'listening',name:'听力',icon:'headphones',color:'#eda83b'},{id:'cloze',name:'完形',icon:'puzzle',color:'#f18a52'}]};
});
