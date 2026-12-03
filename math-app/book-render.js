// Offline bundles are shared by the browser, WKWebView and Android WebView.
const BookRender = (() => {
  const md = markdownit({html:false, breaks:true, linkify:false, typographer:false});
  const esc = md.utils.escapeHtml;
  md.validateLink = value => /^figure:[a-zA-Z][\w-]{0,30}$/.test(value);
  const safeAsset = value => /^book\/(typeset\/[a-z-]+\/figures|supplements\/figures)\/[a-zA-Z0-9_-]+\.(svg|webp|png)$/.test(value);

  function math(source, display, block = false) {
    const tag = block ? 'div' : 'span';
    const className = 'tutor-math' + (display ? ' tutor-math-display' : '');
    try {
      const content = katex.renderToString(source, {
        displayMode:display, throwOnError:true, trust:false, strict:'ignore',
        output:'htmlAndMathml', maxExpand:1000, maxSize:20, macros:{}
      });
      return '<' + tag + ' class="' + className + '">' + content + '</' + tag + '>';
    } catch {
      // Keep malformed/unsupported TeX readable without dropping the answer.
      return '<' + tag + ' class="' + className + ' tutor-math-error" title="公式暂未排版，显示原文"><code>' + esc(source) + '</code></' + tag + '>';
    }
  }

  function closing(source, marker, start) {
    for (let pos = source.indexOf(marker, start); pos >= 0; pos = source.indexOf(marker, pos + marker.length)) {
      let slashes = 0;
      for (let i = pos - 1; i >= 0 && source[i] === '\\'; i--) slashes++;
      if (!(slashes % 2)) return pos;
    }
    return -1;
  }

  md.inline.ruler.before('escape', 'tutor_math', (state, silent) => {
    const start = state.pos, source = state.src;
    let left, right, display = false;
    if (source.startsWith('$$', start)) { left = right = '$$'; display = true; }
    else if (source[start] === '$') { left = right = '$'; }
    else if (source.startsWith('\\(', start)) { left = '\\('; right = '\\)'; }
    else if (source.startsWith('\\[', start)) { left = '\\['; right = '\\]'; display = true; }
    else if (source.startsWith('\\ce{', start) || source.startsWith('\\pu{', start)) {
      let depth = 1, end = start + 4;
      for (; end < state.posMax && depth; end++) {
        if (source[end] === '\\') { end++; continue; }
        if (source[end] === '{') depth++;
        if (source[end] === '}') depth--;
      }
      if (depth) return false;
      if (!silent) state.push('tutor_math_inline', 'math', 0).content = source.slice(start, end);
      state.pos = end;
      return true;
    } else return false;
    const from = start + left.length;
    if (left === '$' && /\s/.test(source[from] || ' ')) return false;
    const end = closing(source, right, from);
    if (end < 0 || end + right.length > state.posMax || end === from) return false;
    if (left === '$' && (/\s/.test(source[end - 1]) || /\d/.test(source[end + 1] || '') || source.slice(from, end).includes('\n'))) return false;
    if (!silent) {
      const token = state.push('tutor_math_inline', 'math', 0);
      token.content = source.slice(from, end);
      token.meta = {display};
    }
    state.pos = end + right.length;
    return true;
  });

  md.block.ruler.before('fence', 'tutor_math_block', (state, start, end, silent) => {
    if (state.sCount[start] - state.blkIndent >= 4) return false;
    const first = state.src.slice(state.bMarks[start] + state.tShift[start], state.eMarks[start]);
    const left = first.startsWith('$$') ? '$$' : first.startsWith('\\[') ? '\\[' : '';
    if (!left) return false;
    const right = left === '$$' ? '$$' : '\\]';
    const lines = [];
    for (let line = start; line < end; line++) {
      if (line > start && state.sCount[line] < state.blkIndent && !state.isEmpty(line)) return false;
      const text = line === start ? first.slice(left.length) : state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]);
      const pos = closing(text, right, 0);
      if (pos >= 0) {
        const trailing = text.slice(pos + right.length).trim();
        if (silent) return true;
        lines.push(text.slice(0, pos));
        const token = state.push('tutor_math_block', 'math', 0);
        token.block = true;
        token.content = lines.join('\n').trim();
        token.map = [start, line + 1];
        if (trailing) {
          state.push('paragraph_open', 'p', 1);
          const tail = state.push('inline', '', 0);
          tail.content = trailing;
          tail.map = [line, line + 1];
          tail.children = [];
          state.push('paragraph_close', 'p', -1);
        }
        state.line = line + 1;
        return true;
      }
      lines.push(text);
    }
    return false;
  }, {alt:['paragraph', 'reference', 'blockquote', 'list']});
  md.renderer.rules.tutor_math_inline = (tokens, i) => math(tokens[i].content, Boolean(tokens[i].meta?.display));
  md.renderer.rules.tutor_math_block = (tokens, i) => math(tokens[i].content, true, true) + '\n';

  md.inline.ruler.before('escape','book_line_break',(state,silent)=>{
    const match=/^<br\s*\/?\s*>/i.exec(state.src.slice(state.pos));
    if(!match)return false;
    if(!silent)state.push('hardbreak','br',0);
    state.pos+=match[0].length;return true;
  });
  md.renderer.rules.image=(tokens,i,options,env)=>{
    const id=(tokens[i].attrGet('src')||'').replace(/^figure:/,''), f=env.figures?.find(f=>f.id===id);
    if(!f||!safeAsset(f.src))return '<span class="book-figure-missing">图形待核对</span>';
    return '<span class="book-figure"><img src="'+esc(f.src+(/^[a-f0-9]{16}$/.test(env.revision||'')?'?v='+env.revision:''))+'" alt="'+esc(f.caption||'题目图形')+'" loading="lazy" decoding="async"><span class="book-figure-caption">'+md.renderInline(f.caption||'',{figures:[]})+'</span></span>';
  };
  md.renderer.rules.table_open=()=>'<div class="book-table" tabindex="0" role="region" aria-label="表格，可横向滚动"><table>';
  md.renderer.rules.table_close=()=>'</table></div>';
  function normalized(source){return String(source??'').replace(/\\framebox\s*\{/g,'\\boxed{');}
  function render(document){return md.render(normalized(document?.markdown),{figures:document?.figures||[],revision:document?.assetRevision});}
  function inspect(document){
    const failures=[],formulas=[];
    const visit=tokens=>tokens.forEach(t=>{
      if(t.type==='tutor_math_inline'||t.type==='tutor_math_block'){
        formulas.push(t.content);
        try{katex.renderToString(t.content,{displayMode:t.type==='tutor_math_block'||Boolean(t.meta?.display),throwOnError:true,trust:false,strict:'ignore',maxExpand:1000,maxSize:20,macros:{}});}catch(e){failures.push({formula:t.content,error:e.message});}
      }
      if(t.children)visit(t.children);
    });
    visit(md.parse(normalized(document?.markdown),{}));
    return {failures,formulaCount:formulas.length,formulas};
  }
  return {render,inspect,normalized};
})();
