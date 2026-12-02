const TutorContext = (() => {
  function card(card, revealed, visibleText='') {
    const unit=unitsByCard.get(card.id);
    const title=card.group+' · '+card.id+' · '+card.name;
    const sources=card.sources.map(source=>
      '《'+(courseware[source.deck]?.title||source.deck)+'》第 '+source.span+' 页').join('\n');
    const text=[
      '当前题目：'+title,
      '阅读状态：'+(revealed?'正在查看答案解析':'正在读题，尚未展开答案'),
      '完整题干：\n'+card.q,
      '本题参考解析（供助教理解题意）：\n'+card.a,
      unit?'关联考点：'+unit.name+'\n典型设问：'+unit.question+'\n作答依据：'+unit.answer+'\n易错提醒：'+unit.pitfall:'',
      sources?'本题课件来源：\n'+sources:'',
      visibleText?'当前页面补充内容：\n'+visibleText:''
    ].filter(Boolean).join('\n\n');
    return {title,question:card.q,text,
      draft:'请讲解 '+card.id+'「'+card.name+'」这道题的思路，并指出易错点。'};
  }
  return {card};
})();
