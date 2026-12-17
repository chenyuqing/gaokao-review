import { callNative } from './bridge.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createReaderController({
  onSpeak,
  onSwitchMode,
  onBlanksChanged,
  paintIcons
}) {
  const sheet = document.getElementById('sheet');
  const tip = document.getElementById('readtip');
  const bar = document.getElementById('readerbar');
  const pageCache = new Map();

  let currentBook = null;
  let currentUnit = null;
  let currentPage = 1;
  let focusedBlankId = null;
  let currentRatio = 0.71;
  let renderSeq = 0;
  let readerSpread = true;
  try {
    readerSpread = localStorage.getItem('lb.readerSpread') !== '0';
  } catch {}

  function stepSize() {
    return readerSpread ? 2 : 1;
  }

  function visiblePages(pageNum = currentPage) {
    if (!currentBook) return [];
    if (!readerSpread || pageNum >= currentBook.pageCount) return [pageNum];
    return [pageNum, pageNum + 1];
  }

  function sizeSheet(ratio = currentRatio) {
    const field = document.getElementById('paperfield');
    if (!field) return;
    const safeRatio = Math.max(0.45, Math.min(1.8, Number(ratio) || 0.71));
    currentRatio = safeRatio;
    const slots = readerSpread ? 2 : 1;
    const gap = readerSpread ? 10 : 0;
    const availW = Math.max(240, field.clientWidth - 40);
    const availH = Math.max(240, field.clientHeight - 40);
    const pageW = Math.min((availW - gap * (slots - 1)) / slots, availH * safeRatio);
    const pageH = pageW / safeRatio;
    sheet.style.width = `${Math.round(pageW * slots + gap * (slots - 1))}px`;
    sheet.style.height = `${Math.round(pageH)}px`;
    sheet.style.aspectRatio = 'auto';
    sheet.classList.toggle('spread', readerSpread);
  }

  async function getPageData(pageNumber) {
    const cacheKey = `${currentBook.id}:${pageNumber}`;
    const cached = pageCache.get(cacheKey);
    if (cached) return cached;
    try {
      const res = await callNative('getPageData', { bookId: currentBook.id, pageNumber });
      if (res.pageData) pageCache.set(cacheKey, res.pageData);
      return res.pageData || null;
    } catch (err) {
      console.warn('getPageData failed:', err);
      return null;
    }
  }

  function blankStorageKey(bookId, unitId) {
    return `lb.blanks.${bookId}.${unitId}`;
  }

  function loadSolvedMap(bookId, unitId) {
    try {
      return JSON.parse(localStorage.getItem(blankStorageKey(bookId, unitId)) || '{}') || {};
    } catch {
      return {};
    }
  }

  function saveSolvedMap(bookId, unitId, map) {
    try {
      localStorage.setItem(blankStorageKey(bookId, unitId), JSON.stringify(map));
    } catch {}
  }

  function getBlanksForUnit(unit) {
    return unit?.pageBlanks || [];
  }

  function getBlankProgress(book, unit) {
    const blanks = getBlanksForUnit(unit);
    const solved = book && unit ? loadSolvedMap(book.id, unit.id) : {};
    const done = blanks.filter((b) => solved[b.id] === b.correctIndex).length;
    return { total: blanks.length, done, solved };
  }

  function findConceptMatch(text) {
    const clean = String(text || '').trim().toLowerCase();
    if (!clean || !currentUnit?.keyConcepts) return null;
    return currentUnit.keyConcepts.find((kc) => {
      const term = (kc.term || '').toLowerCase();
      return term && (term.includes(clean) || clean.includes(term));
    }) || null;
  }

  function openBlankPopover(blank, btnEl) {
    const solvedMap = loadSolvedMap(currentBook.id, currentUnit.id);
    const isDone = solvedMap[blank.id] === blank.correctIndex;
    tip.hidden = false;
    tip.innerHTML = `
      <div style="flex:1">
        <strong>${esc(blank.prompt)}</strong>
        <div class="pickwords">
          ${blank.options.map((opt, idx) => `<button data-opt="${idx}" class="${isDone && idx === blank.correctIndex ? 'hit' : ''}">${esc(opt)}</button>`).join('')}
        </div>
        <small role="status" style="display:block;margin-top:6px;color:#4a6068">${isDone ? `已完成：${esc(blank.explanation)}` : '选择填入课本原页的最佳选项'}</small>
      </div>
      <button id="tip-close" class="icon-close" aria-label="关闭"><i data-lucide="x"></i></button>
    `;
    paintIcons?.();
    tip.querySelector('#tip-close').onclick = () => { tip.hidden = true; };
    tip.querySelectorAll('[data-opt]').forEach((b) => {
      b.onclick = () => {
        const chosen = Number(b.dataset.opt);
        const right = chosen === blank.correctIndex;
        b.classList.add(right ? 'hit' : 'miss');
        const statusEl = tip.querySelector('[role="status"]');
        if (right) {
          solvedMap[blank.id] = chosen;
          saveSolvedMap(currentBook.id, currentUnit.id, solvedMap);
          btnEl.classList.add('matched');
          btnEl.textContent = blank.targetPhrase || blank.options[blank.correctIndex];
          statusEl.textContent = `答对了！${blank.explanation}`;
          onSpeak?.(blank.targetPhrase || blank.options[blank.correctIndex]);
          renderFooter();
          onBlanksChanged?.();
        } else {
          statusEl.textContent = '再结合上下文想一想哦。';
        }
      };
    });
  }

  function imgUrlFor(pageNumber) {
    return `livebook://book/${encodeURIComponent(currentBook.id)}/pages/p-${String(pageNumber).padStart(3, '0')}.jpg`;
  }

  function appendTokens(leaf, pageData) {
    if (!pageData?.lines) return;
    const overlay = document.createElement('div');
    overlay.className = 'token-layer';
    for (const line of pageData.lines) {
      const lineText = line.map((t) => t.text).join(' ');
      for (const tok of line) {
        const el = document.createElement('button');
        el.className = 'pdf-token';
        el.title = tok.text;
        el.style.left = `${(tok.x * 100).toFixed(2)}%`;
        el.style.top = `${(tok.y * 100).toFixed(2)}%`;
        el.style.width = `${(tok.w * 100).toFixed(2)}%`;
        el.style.height = `${(tok.h * 100).toFixed(2)}%`;
        el.onclick = () => {
          sheet.querySelectorAll('.pdf-token.active').forEach((n) => n.classList.remove('active'));
          el.classList.add('active');
          const concept = findConceptMatch(tok.text) || findConceptMatch(lineText);
          onSpeak?.(lineText.length <= 45 ? lineText : tok.text);
          tip.hidden = false;
          tip.innerHTML = `
            <div style="flex:1">
              <strong>${esc(tok.text)}</strong>
              <small style="display:block;color:#526871;margin-top:3px">${esc(lineText)}</small>
              ${concept ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid #e6ecea;font-size:12.5px"><b>${esc(concept.term)}</b>：${esc(concept.meaning)}</div>` : ''}
            </div>
            <button id="tip-close" class="icon-close" aria-label="关闭"><i data-lucide="x"></i></button>
          `;
          paintIcons?.();
          tip.querySelector('#tip-close').onclick = () => { tip.hidden = true; };
        };
        overlay.appendChild(el);
      }
    }
    leaf.appendChild(overlay);
  }

  function appendBlanks(leaf, pageNumber) {
    const pageBlanks = getBlanksForUnit(currentUnit).filter((b) => b.pageNumber === pageNumber);
    const solvedMap = loadSolvedMap(currentBook.id, currentUnit.id);
    pageBlanks.forEach((blank, i) => {
      const isDone = solvedMap[blank.id] === blank.correctIndex;
      const btn = document.createElement('button');
      btn.className = `page-blank ${isDone ? 'matched' : ''} ${blank.id === focusedBlankId ? 'focus' : ''}`;
      btn.dataset.blankId = blank.id;
      btn.style.left = `${blank.xPercent}%`;
      btn.style.top = `${blank.yPercent}%`;
      btn.style.minWidth = `${Math.max(8, blank.widthPercent || 12)}%`;
      btn.innerHTML = isDone ? esc(blank.targetPhrase || blank.options[blank.correctIndex]) : `<i data-lucide="pencil-line" class="sm-icon"></i> 第${i + 1}空`;
      btn.onclick = (e) => {
        e.stopPropagation();
        openBlankPopover(blank, btn);
      };
      leaf.appendChild(btn);
      if (blank.id === focusedBlankId) {
        setTimeout(() => openBlankPopover(blank, btn), 80);
      }
    });
  }

  async function renderPage(pageNum, focusBlankId = null) {
    if (!currentBook) return;
    currentPage = Math.max(1, Math.min(currentBook.pageCount, pageNum));
    focusedBlankId = focusBlankId;
    tip.hidden = true;
    const renderId = ++renderSeq;
    const pages = visiblePages(currentPage);

    sizeSheet(currentRatio);
    sheet.innerHTML = pages.map((p) => `
      <div class="reader-page" data-page="${p}">
        <img src="${imgUrlFor(p)}" alt="课本第 ${p} 页" draggable="false">
      </div>
    `).join('') + (readerSpread && pages.length === 1 ? '<div class="reader-page is-blank" aria-hidden="true"></div>' : '');

    const pageDataList = await Promise.all(pages.map((p) => getPageData(p)));
    if (renderId !== renderSeq) return;
    if (pageDataList[0]?.ratio) {
      const ratio = Math.max(0.45, Math.min(1.8, pageDataList[0].ratio));
      if (Math.abs(ratio - currentRatio) > 0.005) sizeSheet(ratio);
    }

    pages.forEach((p, idx) => {
      const leaf = sheet.querySelector(`.reader-page[data-page="${p}"]`);
      if (!leaf) return;
      appendTokens(leaf, pageDataList[idx]);
      appendBlanks(leaf, p);
    });
    paintIcons?.();
    renderFooter();
  }

  function renderFooter() {
    if (!currentBook) return;
    const prog = getBlankProgress(currentBook, currentUnit);
    const pages = visiblePages(currentPage);
    const pageBlanks = getBlanksForUnit(currentUnit).filter((b) => pages.includes(b.pageNumber));
    const solved = prog.solved;
    const pageDone = pageBlanks.filter((b) => solved[b.id] === b.correctIndex).length;
    const pageSpan = pages.length > 1 ? `${pages[0]}–${pages[pages.length - 1]}` : `${pages[0]}`;
    const step = stepSize();
    const canPrev = currentPage > 1;
    const canNext = currentPage + step <= currentBook.pageCount;

    let gapBtnHtml = '';
    if (pageBlanks.length > 0) {
      gapBtnHtml = `<button id="rb-gap-pill" class="gap-pill"><i data-lucide="pencil-line"></i>本页原页填空 ${pageDone}/${pageBlanks.length}</button>`;
    } else if (prog.total > 0) {
      gapBtnHtml = `<button id="rb-gap-pill" class="gap-pill"><i data-lucide="pencil-line"></i>前往原页填空 (${prog.done}/${prog.total})</button>`;
    }

    bar.innerHTML = `
      <div class="rb-group">
        <button id="rb-prev" class="ghost-btn" ${canPrev ? '' : 'disabled'}><i data-lucide="chevron-left"></i>上一页</button>
        <span style="font-size:13px;font-weight:800;color:#3d545e">第 ${pageSpan} / ${currentBook.pageCount} 页</span>
        <button id="rb-next" class="ghost-btn" ${canNext ? '' : 'disabled'}>下一页<i data-lucide="chevron-right"></i></button>
        <button id="rb-spread" class="ghost-btn" aria-pressed="${readerSpread}" title="切换单页或双页显示（左右方向键翻页）"><i data-lucide="book-open"></i>${readerSpread ? '双页' : '单页'}</button>
        ${gapBtnHtml}
      </div>
      <div class="rb-group">
        <button id="rb-map" class="ghost-btn"><i data-lucide="map"></i>互动课堂</button>
        <button id="rb-film" class="primary-btn"><i data-lucide="box"></i>3D 动画</button>
      </div>
    `;
    paintIcons?.();

    bar.querySelector('#rb-prev').onclick = () => renderPage(Math.max(1, currentPage - step));
    bar.querySelector('#rb-next').onclick = () => renderPage(Math.min(currentBook.pageCount, currentPage + step));
    bar.querySelector('#rb-spread').onclick = () => {
      readerSpread = !readerSpread;
      try { localStorage.setItem('lb.readerSpread', readerSpread ? '1' : '0'); } catch {}
      renderPage(currentPage);
    };
    bar.querySelector('#rb-map').onclick = () => onSwitchMode?.('map');
    bar.querySelector('#rb-film').onclick = () => onSwitchMode?.('film');

    const gapPill = bar.querySelector('#rb-gap-pill');
    if (gapPill) {
      gapPill.onclick = () => {
        const allBlanks = getBlanksForUnit(currentUnit);
        const target = pageBlanks.find((b) => solved[b.id] !== b.correctIndex)
          || pageBlanks[0]
          || allBlanks.find((b) => solved[b.id] !== b.correctIndex)
          || allBlanks[0];
        if (target) renderPage(target.pageNumber, target.id);
      };
    }
  }

  window.addEventListener('resize', () => {
    if (!document.getElementById('reader-main')?.hidden) sizeSheet(currentRatio);
  });
  const paperfield = document.getElementById('paperfield');
  if (paperfield && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      if (!document.getElementById('reader-main')?.hidden) sizeSheet(currentRatio);
    }).observe(paperfield);
  }

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.getElementById('reader-main')?.hidden) return;
    if (document.querySelector('dialog[open]')) return;
    const target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    if (!currentBook) return;
    const step = stepSize();
    const nextPage = event.key === 'ArrowLeft'
      ? Math.max(1, currentPage - step)
      : Math.min(currentBook.pageCount, currentPage + step);
    if (nextPage !== currentPage) renderPage(nextPage);
  });

  return {
    setContext(book, unit) {
      currentBook = book;
      currentUnit = unit;
    },
    openPage(pageNum, blankId = null) {
      return renderPage(pageNum, blankId);
    },
    getBlankProgress,
    getCurrentPage: () => currentPage
  };
}
