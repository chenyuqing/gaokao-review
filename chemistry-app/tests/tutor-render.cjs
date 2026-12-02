// node --test chemistry-app/tests/tutor*.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../互动复习');
const context = vm.createContext({URL, console});
for (const file of ['vendor/markdown-it-15.0.3/markdown-it.umd.min.js', 'vendor/katex-0.19.1/katex.min.js', 'vendor/katex-0.19.1/mhchem.min.js', 'tutor-render.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
}
const render = vm.runInContext('TutorRender.render', context);

test('Markdown 保留嵌套结构、多个链接、带括号的 URL 和代码原文', () => {
  const source = '# 标题\n\n1. 一级\n   - **重点**\n   - *提示*\n\n> 引用\n\n[甲](https://example.com/a_(b)) [乙](https://example.com/c)\n\n`$x^2$ ![原样](https://example.com/a.png)`\n\n```html\n<script>alert(1)</script>\n```';
  const html = render(source);
  assert.match(html, /<ol>[\s\S]*<ul>[\s\S]*<strong>重点<\/strong>/);
  assert.match(html, /<blockquote>/);
  assert.equal((html.match(/<a /g) || []).length, 2);
  assert.match(html, /href="https:\/\/example.com\/a_\(b\)"/);
  assert.match(html, /<code>\$x\^2\$ !\[原样\]/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<img|class="katex"|<script/);
});

test('多行数学与化学公式支持嵌套分式、根号、离子和反应条件', () => {
  const source = String.raw`行内 $x^2$ 和 \(\sqrt{x_1}\)。

$$
K=\frac{[\ce{H+}][\ce{OH-}]}{\sqrt{\frac{a}{b}}}
$$

\[
\ce{2H2 + O2 ->[点燃] 2H2O}
\]

裸命令 \ce{Fe^{3+}} 以及 \ce{NH4+}。

$$\begin{aligned}a&=b+c\\d&=\frac{e}{f}\end{aligned}$$`;
  const html = render(source);
  assert.equal((html.match(/class="katex"/g) || []).length, 7);
  assert.equal((html.match(/<div class="tutor-math tutor-math-display"/g) || []).length, 3);
  assert.match(html, /<mfrac>/);
  assert.match(html, /<msqrt>/);
  assert.match(html, /<msup>/);
  assert.match(html, /<msub>/);
  assert.doesNotMatch(html, /tutor-math-error/);
});

test('表格中的公式与转义分隔符正确渲染', () => {
  const html = render('| 离子 | 说明 |\n| :--- | ---: |\n| $\\ce{Fe^{3+}}$ | a \\| b |');
  assert.match(html, /tutor-table-wrap/);
  assert.match(html, /<msup>/);
  assert.match(html, /a \| b/);
  assert.match(html, /text-align:right/);
});

test('图片无后缀可显示，GIF 和视频使用原生媒体元素', () => {
  const html = render('![装置](https://example.com/image?id=2 "装置示意")\n\n![动画](https://example.com/reaction.gif)\n\n[视频](https://example.com/demo.mp4?sig=abc)\n\nhttps://example.com/a.webm');
  assert.equal((html.match(/<img /g) || []).length, 2);
  assert.equal((html.match(/<video /g) || []).length, 2);
  assert.match(html, /tutor-animation/);
  assert.match(html, /controls playsinline preload="metadata"/);
  assert.match(html, /媒体加载失败/);
  assert.match(html, /装置示意/);
});

test('恶意 HTML、属性、URL 和 TeX 不能成为可执行内容', () => {
  const html = render(String.raw`<img src=x onerror=alert(1)><script>alert(1)</script>

[x](javascript:alert(1)) ![x](data:image/svg+xml;base64,abc)

![x" onerror="alert(1)](https://example.com/a.png "x\" onload=\"alert(1)")

[link](https://example.com/"onclick="alert)

$\href{javascript:alert(1)}{click}$ $\includegraphics{https://example.com/evil}$ $\htmlStyle{background:url(x)}{x}$`);
  const tags = html.match(/<[^>]+>/g).map(tag => tag.replace(/="[^"]*"/g, '=""')).join('');
  assert.doesNotMatch(tags, /<script|<iframe|<object|\son(?:error|load|click)=/);
  assert.doesNotMatch(html, /(?:src|href)="(?:javascript:|data:)/);
  assert.doesNotMatch(html, /<a[^>]*>click<\/a>/);
  assert.match(html, /&lt;img/);
});

test('错误公式和未闭合输入可读，宏定义不污染下一条回答', () => {
  assert.match(render('$\\frac{a}$'), /tutor-math-error/);
  assert.match(render('未闭合 $x^2'), /未闭合 \$x\^2/);
  assert.doesNotMatch(render('价格 \\$5 和 \\$8'), /class="katex"/);
  render('$\\gdef\\myvalue{42}\\myvalue$');
  assert.match(render('$\\myvalue$'), /tutor-math-error/);
  assert.doesNotMatch(render('```tex\n$$\\ce{H2O}$$\n```'), /class="katex"/);
});

test('带超链接的图片不产生嵌套链接', () => {
  const html = render('[![示意图](https://example.com/a.png)](https://example.com/info)');
  assert.equal((html.match(/<a /g) || []).length, 1);
  assert.match(html, /<img /);
  assert.doesNotMatch(html, /<a[^>]*>[\s\S]*<a /);
});

test('离线字体引用全部存在', () => {
  const base = path.join(root, 'vendor/katex-0.19.1');
  const css = fs.readFileSync(path.join(base, 'katex.min.css'), 'utf8');
  const fonts = [...css.matchAll(/url\(([^)]+)\)/g)].map(x => x[1]);
  assert.ok(fonts.length > 10);
  fonts.forEach(font => assert.ok(fs.existsSync(path.join(base, font)), font));
});
