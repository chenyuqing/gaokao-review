const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),ctx={markdownit:require('../vendor/markdown-it-15.0.3/markdown-it.umd.min.js'),katex:require('../vendor/katex-0.19.1/katex.min.js')};
vm.runInNewContext(fs.readFileSync(path.join(root,'book-render.js'),'utf8')+';globalThis.R=BookRender',ctx);
test('typeset equations render across inline, display and table notation',()=>{
 const d={markdown:String.raw`设 $x\in\mathbb R$，求解。

$$\begin{cases} x+y=3\\x-y=1\end{cases}$$

| 条件 | 结论 |
| --- | --- |
| $\lvert x\rvert=1$ | $x=\pm1$<br>两种取值 |`,figures:[]};
 const check=ctx.R.inspect(d),html=ctx.R.render(d);assert.equal(check.formulaCount,4);assert.equal(check.failures.length,0);assert.match(html,/book-table/);assert.match(html,/<br>/);assert.doesNotMatch(html,/tutor-math-error/);
});
test('book content cannot inject HTML or external images; diagram revisions avoid stale cache',()=>{
 const d={markdown:'<script>alert(1)</script>\n\n![示意图](figure:fig1)\n\n![remote](https://example.com/x.png)',assetRevision:'0123456789abcdef',figures:[{id:'fig1',src:'book/typeset/main/figures/007-fig1.svg',caption:'圆与 $A$'}]};
 const html=ctx.R.render(d);assert.doesNotMatch(html,/<script|src="https:/);assert.match(html,/007-fig1.svg\?v=0123456789abcdef/);assert.match(html,/class="katex"/);
 d.figures[0].src='../../secret.svg';assert.doesNotMatch(ctx.R.render(d),/src="\.\./);
});
test('formula inspection uses the same display mode as rendering',()=>{
 const display={markdown:String.raw`$$x=1\tag{1}$$`,figures:[]};
 assert.equal(ctx.R.inspect(display).failures.length,0);
 assert.doesNotMatch(ctx.R.render(display),/tutor-math-error/);
 const inline={markdown:String.raw`行内 $x=1\tag{1}$。`,figures:[]};
 assert.equal(ctx.R.inspect(inline).failures.length,1);
 assert.match(ctx.R.render(inline),/tutor-math-error/);
});
test('punctuation after display math does not consume the following prose or equation',()=>{
 const d={markdown:'$$\nx=1\n$$，所以 $y=2$。\n\n$$\nz=3\n$$\n$$\nw=4\n$$。',figures:[]};
 const check=ctx.R.inspect(d),html=ctx.R.render(d);
 assert.equal(check.formulaCount,4);assert.deepEqual(Array.from(check.failures),[]);
 assert.match(html,/所以/);assert.doesNotMatch(html,/tutor-math-error/);
});
test('all indexed typeset pages have parseable formulas and existing figures',()=>{
 const c={};vm.runInNewContext(fs.readFileSync(path.join(root,'book-text-index.js'),'utf8')+';globalThis.I=BookTextIndex',c);
 let count=0;
 for(const [v,pages] of Object.entries(c.I.pages))for(const [n,e] of Object.entries(pages)){
  const d=JSON.parse(fs.readFileSync(path.join(root,e.path)));assert.equal(d.volume,v);assert.equal(d.page,Number(n));assert.doesNotMatch(d.markdown,/[\x00-\x08\x0b\x0c\x0e-\x1f]/,e.path);
  assert.deepEqual(Array.from(ctx.R.inspect(d).failures),[],e.path);
  for(const f of d.figures)assert.ok(fs.existsSync(path.join(root,f.src)),e.path+' '+f.src);
  count++;
 }
 assert.equal(count,c.I.count);
});
test('all indexed supplementary answers have parseable formulas and existing figures',()=>{
 const c={};vm.runInNewContext(fs.readFileSync(path.join(root,'book-text-index.js'),'utf8')+';globalThis.I=BookTextIndex',c);
 for(const [id,e] of Object.entries(c.I.solutions)){
  const d=JSON.parse(fs.readFileSync(path.join(root,e.path)));assert.equal(d.unitId,id);assert.equal(d.kind,'solution');
  assert.doesNotMatch(d.markdown,/[\x00-\x08\x0b\x0c\x0e-\x1f]/,e.path);
  assert.deepEqual(Array.from(ctx.R.inspect(d).failures),[],e.path);
  for(const f of d.figures||[])assert.ok(fs.existsSync(path.join(root,f.src)),e.path+' '+f.src);
 }
 assert.equal(Object.keys(c.I.solutions).length,c.I.solutionCount);
});
