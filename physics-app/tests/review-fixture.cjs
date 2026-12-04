// node physics-app/tests/review-fixture.cjs > /tmp/physics-review-fixture.json
// Import only into a ?test=1 page. Dates remain relative so the fixture stays due.
const P=require('../progress.js'),C=require('../content.js');
const s=P.fresh(),now=Date.now();
for(const [mode,days] of [['basic',6],['transfer',4]]){
 const d=P.draft(s,'kinematics',mode),q=C.byQuestion[d.questionId];
 d.answer=q.answer;d.reason=q.reasonAnswer;P.submit(s,'kinematics',mode,now-days*P.DAY);
}
s.view.route='tree';s.notes.kinematics='回归测试导入记录';
process.stdout.write(JSON.stringify({app:'gaokao-physics',progress:s},null,2)+'\n');
