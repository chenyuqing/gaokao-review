export const clips = new Map();
function record(text) {
  if (!clips.has(text)) clips.set(text, 'assets/audio/' + String(clips.size+1).padStart(3,'0') + '.mp3');
  return text;
}
export function parse(row) {
  const [text,...py]=row.trim().split(' ');
  const chars = Array.from(text).filter(c=>/[一-龥]/.test(c));
  if (py.length !== chars.length) throw Error('拼音未对齐 '+row);
  return {text:record(text),py};
}
function list(row) { return row.split('|').map(parse); }
const lesson=(title,page,read,write,lines,words='')=>({
  title:parse(title),page,read:parse(read),write:parse(write),lines:list(lines),words:words?list(words):[]
});
export const books=[
  lesson('对韵歌 duì yùn gē',73,'对歌雨风虫清绿桃红 duì gē yǔ fēng chóng qīng lǜ táo hóng','云雨虫山水 yún yǔ chóng shān shuǐ',
    '云对雨，雪对风。 yún duì yǔ xuě duì fēng|花对树，鸟对虫。 huā duì shù niǎo duì chóng|山清对水秀， shān qīng duì shuǐ xiù|柳绿对桃红。 liǔ lǜ duì táo hóng'),
  lesson('日月明 rì yuè míng',74,'力尖尘众双林森不条心金 lì jiān chén zhòng shuāng lín sēn bù tiáo xīn jīn','力男土木心 lì nán tǔ mù xīn',
    '日月明，田力男。 rì yuè míng tián lì nán|小大尖，小土尘。 xiǎo dà jiān xiǎo tǔ chén|二人从，三人众。 èr rén cóng sān rén zhòng|双木林，三木森。 shuāng mù lín sān mù sēn|一人不成众， yì rén bù chéng zhòng|独木不成林。 dú mù bù chéng lín|众人一条心， zhòng rén yì tiáo xīn|黄土变成金。 huáng tǔ biàn chéng jīn',
    '力气 lì qi|尘土 chén tǔ|双手 shuāng shǒu|金黄 jīn huáng|树林 shù lín|森林 sēn lín|关心 guān xīn|开心 kāi xīn'),
  lesson('小书包 xiǎo shū bāo',76,'包尺作业笔刀宝贝少课早 bāo chǐ zuò yè bǐ dāo bǎo bèi shǎo kè zǎo','尺本刀不少 chǐ běn dāo bù shǎo',
    '我的小书包， wǒ de xiǎo shū bāo|宝贝真不少。 bǎo bèi zhēn bù shǎo|课本作业本， kè běn zuò yè běn|铅笔转笔刀。 qiān bǐ zhuàn bǐ dāo|天天起得早， tiān tiān qǐ de zǎo|陪我去学校。 péi wǒ qù xué xiào',
    '橡皮 xiàng pí|尺子 chǐ zi|作业本 zuò yè běn|笔袋 bǐ dài|铅笔 qiān bǐ|转笔刀 zhuàn bǐ dāo'),
  lesson('升国旗 shēng guó qí',78,'升国旗中们声起多么向立 shēng guó qí zhōng men shēng qǐ duō me xiàng lì','中五风立正 zhōng wǔ fēng lì zhèng',
    '五星红旗，我们的国旗。 wǔ xīng hóng qí wǒ men de guó qí|国歌声中，徐徐升起。 guó gē shēng zhōng xú xú shēng qǐ|迎风飘扬，多么美丽。 yíng fēng piāo yáng duō me měi lì|向着国旗，我们立正。 xiàng zhe guó qí wǒ men lì zhèng|望着国旗，我们敬礼。 wàng zhe guó qí wǒ men jìng lǐ',
    '中国 zhōng guó|国旗 guó qí|五星红旗 wǔ xīng hóng qí'),
  lesson('语文园地六 yǔ wén yuán dì liù',80,'老师工厂医院生门卫 lǎo shī gōng chǎng yī yuàn shēng mén wèi','工厂门卫 gōng chǎng mén wèi',
    '小时不识月， xiǎo shí bù shí yuè|呼作白玉盘。 hū zuò bái yù pán|又疑瑶台镜， yòu yí yáo tái jìng|飞在青云端。 fēi zài qīng yún duān',
    '学校 xué xiào|老师 lǎo shī|工厂 gōng chǎng|工人 gōng rén|医院 yī yuàn|医生 yī shēng|传达室 chuán dá shì|门卫 mén wèi')
];
export const poem=parse('古朗月行 gǔ lǎng yuè xíng');
export const storyTitle=parse('小松鼠找花生 xiǎo sōng shǔ zhǎo huā shēng');
export const story=[
  '大树旁边的地里长着许多花生。 dà shù páng biān de dì lǐ zhǎng zhe xǔ duō huā shēng',
  '花生已经开花了，一朵朵金黄色的小花，在阳光下格外鲜艳。 huā shēng yǐ jīng kāi huā le yì duǒ duǒ jīn huáng sè de xiǎo huā zài yáng guāng xià gé wài xiān yàn',
  '小松鼠问鼹鼠：“这是什么花啊？” xiǎo sōng shǔ wèn yǎn shǔ zhè shì shén me huā a',
  '鼹鼠说：“这是花生的花。到了秋天，会结花生。花生可好吃啦！” yǎn shǔ shuō zhè shì huā shēng de huā dào le qiū tiān huì jiē huā shēng huā shēng kě hǎo chī la',
  '小松鼠很高兴，他想：等花生结了果，我就把它摘下来，留着冬天吃。 xiǎo sōng shǔ hěn gāo xìng tā xiǎng děng huā shēng jiē le guǒ wǒ jiù bǎ tā zhāi xià lái liú zhe dōng tiān chī',
  '小松鼠每天都到地里去，看看结花生了没有。 xiǎo sōng shǔ měi tiān dōu dào dì lǐ qù kàn kan jiē huā shēng le méi yǒu',
  '他等啊，等啊，等到花都落光了，也没看见花生。 tā děng a děng a děng dào huā dōu luò guāng le yě méi kàn jiàn huā shēng',
  '小松鼠感到很奇怪，自言自语地说：“是谁把花生摘走了呢？” xiǎo sōng shǔ gǎn dào hěn qí guài zì yán zì yǔ de shuō shì shuí bǎ huā shēng zhāi zǒu le ne'
].map(parse);
export const voices=list('你们 nǐ men|家里 jiā lǐ|男生 nán shēng|蓝色 lán sè|上山 shàng shān|三年 sān nián|写字 xiě zì|报纸 bào zhǐ');
export const roots=list('树 shù|林 lín|桃 táo|桥 qiáo|花 huā|草 cǎo|莲 lián|菜 cài');
export const signs=list('人民路 rén mín lù|电影院 diàn yǐng yuàn|报刊亭 bào kān tíng|生活超市 shēng huó chāo shì');
export const pairs=list('云 yún|雨 yǔ|雪 xuě|风 fēng|花 huā|树 shù|鸟 niǎo|虫 chóng|山清 shān qīng|水秀 shuǐ xiù|柳绿 liǔ lǜ|桃红 táo hóng');
export const extra=list('叶 yè|竹 zhú');
export const fusion=[
 ['日月','明 míng','日光和月光，都很明亮。'],['田力','男 nán','田在上，力在下。'],
 ['小大','尖 jiān','上面小，下面大，铅笔头尖尖的。'],['小土','尘 chén','细小的土，就是灰尘。'],
 ['人人','从 cóng','一个人跟着另一个人。'],['人人人','众 zhòng','三个人在一起，表示人多。'],
 ['木木','林 lín','两棵树并排站。'],['木木木','森 sēn','许多树在一起，成了森林。'],
 ['氵目','泪 lèi','眼睛里流出的水，就是眼泪。'],['艹田','苗 miáo','田里长出了小苗。'],['不正','歪 wāi','没有摆正，歪了。']
].map(([parts,result,hint])=>({parts,result:parse(result),hint:record(hint)}));
// Each example is a continuous excerpt from the same lesson. These are also
// used in the reading practice and as feedback for listening games.
export const examples=[
 '云对雨 对韵歌 云对雨 雪对风 鸟对虫 山清 柳绿 桃红 桃红',
 '力气 小大尖 小土尘 三人众 双手 树林 森林 一人不成众 一条心 关心 金黄',
 '小书包 尺子 作业本 作业本 铅笔 转笔刀 宝贝 宝贝 真不少 课本 起得早',
 '升起 中国 国旗 中国 我们 国歌声中 升起 多么 多么 向着国旗 立正',
 '老师 老师 工人 工厂 医生 医院 医生 门卫 门卫'
].map(group=>group.split(' ').map(record));
export const prompts=['我会把文具摆放整齐。','我会自己整理书包。','花生的果实长在泥土里。','小鸟','小山','山','小朋友','小鸟在天上飞。两个小朋友在山下跑。'].map(record);
for (const b of books) for (const c of b.read.text+b.write.text) record(c);
export const targets=books.flatMap(b=>[...b.write.text]).concat('叶','竹');
