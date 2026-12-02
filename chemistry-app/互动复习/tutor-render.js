// Offline bundles are shared by the browser, WKWebView and Android WebView.
const TutorRender = (() => {
  const md = markdownit({html:false, breaks:true, linkify:true, typographer:false});
  const esc = md.utils.escapeHtml;
  const videoPattern = /\.(?:mp4|webm|ogg|m4v|mov)(?:[?#].*)?$/i;
  const imagePattern = /\.(?:png|jpe?g|gif|webp|apng|avif)(?:[?#].*)?$/i;

  function safeUrl(value) {
    const source = String(value || '').trim();
    if (!/^https?:\/\//i.test(source) || /[\u0000-\u0020\u007f]/.test(source)) return '';
    try {
      const url = new URL(source);
      return url.hostname && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  md.validateLink = value => Boolean(safeUrl(value));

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
        if (text.slice(pos + right.length).trim()) return false;
        if (silent) return true;
        lines.push(text.slice(0, pos));
        const token = state.push('tutor_math_block', 'math', 0);
        token.block = true;
        token.content = lines.join('\n').trim();
        token.map = [start, line + 1];
        state.line = line + 1;
        return true;
      }
      lines.push(text);
    }
    return false;
  }, {alt:['paragraph', 'reference', 'blockquote', 'list']});
  md.renderer.rules.tutor_math_inline = (tokens, i) => math(tokens[i].content, Boolean(tokens[i].meta?.display));
  md.renderer.rules.tutor_math_block = (tokens, i) => math(tokens[i].content, true, true) + '\n';

  function media(url, label, title = '') {
    const source = safeUrl(url);
    if (!source) return esc(label);
    const video = videoPattern.test(source), animated = /\.(?:gif|apng)(?:[?#].*)?$/i.test(source);
    const caption = title || label || (video ? '演示视频' : '参考图片');
    const element = video
      ? '<video controls playsinline preload="metadata" src="' + esc(source) + '" aria-label="' + esc(caption) + '"></video>'
      : '<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="' + esc(source) + '" alt="' + esc(label || caption) + '">';
    // Spans remain valid inside Markdown paragraphs and table cells.
    return '<span class="tutor-media' + (video ? ' tutor-video' : animated ? ' tutor-animation' : '') + '">' + element +
      '<span class="tutor-media-caption"><span>' + esc(caption) + '</span><a href="' + esc(source) + '" rel="noopener noreferrer">' + (video ? '打开视频' : '查看原图') + '</a></span>' +
      '<span class="tutor-media-error" role="status" hidden>媒体加载失败，可尝试打开原链接。</span></span>';
  }
  md.renderer.rules.image = (tokens, i, options, env, renderer) => {
    const token = tokens[i];
    return media(token.attrGet('src'), renderer.renderInlineAsText(token.children || [], options, env), token.attrGet('title'));
  };
  const linkOpen = md.renderer.rules.link_open || ((tokens, i, options, env, renderer) => renderer.renderToken(tokens, i, options));
  md.renderer.rules.link_open = (tokens, i, options, env, renderer) => {
    tokens[i].attrSet('rel', 'noopener noreferrer');
    return linkOpen(tokens, i, options, env, renderer);
  };
  md.core.ruler.after('inline', 'tutor_media_links', state => {
    for (const block of state.tokens) {
      if (!block.children) continue;
      const children = block.children;
      for (let i = 0; i < children.length; i++) {
        const open = children[i];
        if (open.type !== 'link_open') continue;
        const url = open.attrGet('href');
        if (!safeUrl(url)) continue;
        let end = i + 1;
        while (end < children.length && children[end].type !== 'link_close') end++;
        if (end === children.length) continue;
        const labelTokens = children.slice(i + 1, end);
        const alone = children.length === end + 1 && i === 0;
        if (labelTokens.some(token => token.type === 'image')) {
          // The media caption already provides a link; avoid nested anchors.
          children.splice(end, 1);
          children.splice(i, 1);
          i--;
          continue;
        }
        if (!videoPattern.test(url) && !(alone && open.markup === 'linkify' && imagePattern.test(url))) continue;
        const token = new state.Token('tutor_media', 'span', 0);
        token.meta = {url, label:md.renderer.renderInlineAsText(labelTokens, state.md.options, state.env), title:open.attrGet('title')};
        children.splice(i, end - i + 1, token);
      }
    }
  });
  md.renderer.rules.tutor_media = (tokens, i) => {
    const {url, label, title} = tokens[i].meta;
    return media(url, label, title);
  };
  md.renderer.rules.table_open = () => '<div class="tutor-table-wrap" tabindex="0" role="region" aria-label="表格，可横向滚动"><table>\n';
  md.renderer.rules.table_close = () => '</table></div>\n';

  let layoutObserver;
  function bind(root) {
    if (!root || root.dataset.tutorMediaBound) return;
    root.dataset.tutorMediaBound = 'true';
    layoutObserver?.disconnect();
    const fitMath = () => {
      if (!root.isConnected) { layoutObserver?.disconnect(); return; }
      root.querySelectorAll('.tutor-math:not(.tutor-math-display)').forEach(element => {
        element.classList.remove('tutor-math-overflow');
        const content = element.querySelector('.katex');
        if (content && content.getBoundingClientRect().width > element.parentElement.clientWidth) element.classList.add('tutor-math-overflow');
      });
    };
    if (typeof ResizeObserver !== 'undefined') {
      layoutObserver = new ResizeObserver(fitMath);
      layoutObserver.observe(root);
    }
    fitMath();
    document.fonts?.ready.then(fitMath);
    const failed = event => {
      const element = event.target;
      if (!element.matches?.('.tutor-media img, .tutor-media video')) return;
      const wrapper = element.closest('.tutor-media');
      wrapper.classList.add('is-error');
      wrapper.querySelector('.tutor-media-error').hidden = false;
    };
    root.addEventListener('error', failed, true);
    root.querySelectorAll('.tutor-media img').forEach(element => {
      if (element.complete && !element.naturalWidth) failed({target:element});
    });
  }

  function render(source) {
    try { return md.render(String(source ?? '')); }
    catch { return '<p>' + esc(String(source ?? '')).replace(/\n/g, '<br>') + '</p>'; }
  }
  return {render, bind};
})();
