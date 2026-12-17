import { callNative, callNativeTracked, onNativeEvent } from './bridge.js';
import { createCrossSubjectStage } from './stage3d.js';
import { renderInteractiveMap } from './interactive_map.js';
import { createReaderController } from './reader_view.js';
import {
  createIcons, Library, ChevronDown, Cpu, Download, FileUp, Box, Map as MapIcon,
  BookOpen, List, Sparkles, Minus, LocateFixed, Plus, Play, Pause, Volume2, VolumeX,
  RotateCcw, Headphones, AudioLines, BookA, PencilLine, X, FileText, FolderOpen,
  Check, RefreshCw, Activity, Search, ChevronLeft, ChevronRight, SkipBack, SkipForward,
  Languages, Trash2, MapPin, Compass, Landmark, FlaskConical, Atom, Flame, Droplets,
  Dna, Microscope, Leaf, HeartHandshake, ScrollText, Clock, Ship, Flag, Scale,
  Network, ShieldCheck, Lightbulb, Globe, Mountain, CloudRain, Waves, Triangle,
  Target, Zap, Gauge, ArrowUpRight, MessageCircle, Feather
} from 'lucide';

const iconSet = {
  Library, ChevronDown, Cpu, Download, FileUp, Box, Map: MapIcon,
  BookOpen, List, Sparkles, Minus, LocateFixed, Plus, Play, Pause, Volume2, VolumeX,
  RotateCcw, Headphones, AudioLines, BookA, PencilLine, X, FileText, FolderOpen,
  Check, RefreshCw, Activity, Search, ChevronLeft, ChevronRight, SkipBack, SkipForward,
  Languages, Trash2, MapPin, Compass, Landmark, FlaskConical, Atom, Flame, Droplets,
  Dna, Microscope, Leaf, HeartHandshake, ScrollText, Clock, Ship, Flag, Scale,
  Network, ShieldCheck, Lightbulb, Globe, Mountain, CloudRain, Waves, Triangle,
  Target, Zap, Gauge, ArrowUpRight, MessageCircle, Feather
};

const paintIcons = () => createIcons({ icons: iconSet, attrs: { 'aria-hidden': 'true' } });
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DEFAULT_SUBJECT_COLORS = {
  '语文': '#0e8560', '数学': '#2e5fd6', '英语': '#00855e',
  '物理': '#0f766e', '化学': '#b45309', '生物': '#15803d',
  '历史': '#9a3412', '政治': '#be123c', '地理': '#0369a1'
};

let subjectProfiles = [];
let endpoints = [];
let books = [];
let activeBookId = 'sample';
let activeBook = null;
let activeUnitIdx = 0;
let activeMode = 'film'; // film | map | reader
let activeTab = 'read'; // read | words | quiz
let activeSection = 0;
let activeCue = 0;
let showNotes = true;
let playbackRate = 1.0;
let soundEnabled = true;
let wsMode = 'quiz'; // quiz | inquiry
let quizIndex = 0;
let quizAnswers = {};
let visitedPins = new Set();
let gameState = { active: false, targetPinIdx: 0, pickedIdx: null, score: 0, total: 0, feedback: '' };
let stage3d = null;
let audioEl = new Audio();
let audioTicket = 0;
let autoplay = false;
let filmTimer = 0;
let shelfFilter = '全部';
let importState = { pdfPath: '', inspection: null, subject: '语文', toc: [], generating: false, activeHandle: null };
let editingEndpointId = null;
const fetchedModelsCache = new Map();
let activeFetchedModels = [];
let tutorMessages = [];
let syncTutorPanelContext = () => {};

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 3200);
}

function formatSec(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function getSubjectProfile(subjectName) {
  return subjectProfiles.find((p) => p.id === subjectName) || {
    id: subjectName,
    themeColor: DEFAULT_SUBJECT_COLORS[subjectName] || '#00855e',
    conceptTabTitle: '核心概念',
    gameLabel: '听音定位',
    gameTitle: '互动定位',
    gamePrompt: '听提示并点击图中对应场景节点'
  };
}

function currentUnit() {
  return activeBook?.units?.[activeUnitIdx] || null;
}

function stopPlayback() {
  audioTicket++;
  autoplay = false;
  clearTimeout(filmTimer);
  audioEl.pause();
  audioEl.onended = null;
  audioEl.onerror = null;
  stage3d?.setPlaying(false);
  callNative('stopNativeSpeech').catch(() => {});
  updateFilmControls();
  updatePlayerUI();
}

function speakText(text, lang = 'zh-CN') {
  stopPlayback();
  if (!soundEnabled) return;
  callNative('speakNative', { text, lang, rate: playbackRate }).catch(() => {});
}

function playCue(sIdx, cIdx, continueChain = false) {
  const unit = currentUnit();
  if (!unit) return;
  const sec = unit.sections?.[sIdx];
  const cue = sec?.cues?.[cIdx];
  if (!cue) return;

  audioTicket++;
  const myTicket = audioTicket;
  clearTimeout(filmTimer);
  audioEl.pause();
  callNative('stopNativeSpeech').catch(() => {});

  activeSection = sIdx;
  activeCue = cIdx;
  autoplay = continueChain;
  stage3d?.setActiveSection(sIdx);
  stage3d?.setPlaying(continueChain);

  renderCurrentViews();

  const advanceNext = () => {
    if (myTicket !== audioTicket || !autoplay) return;
    const curSec = unit.sections[activeSection];
    if (activeCue + 1 < curSec.cues.length) {
      playCue(activeSection, activeCue + 1, true);
    } else if (activeSection + 1 < unit.sections.length) {
      playCue(activeSection + 1, 0, true);
    } else {
      stopPlayback();
    }
  };

  if (!soundEnabled) {
    const waitMs = Math.max(1800, ((cue.end - cue.begin) || 3) * 1000 / playbackRate);
    if (continueChain) filmTimer = setTimeout(advanceNext, waitMs);
    return;
  }

  if (cue.audioPath && activeBook?.id) {
    audioEl.src = `livebook://book/${encodeURIComponent(activeBook.id)}/${cue.audioPath}`;
    audioEl.playbackRate = playbackRate;
    audioEl.onended = advanceNext;
    audioEl.onerror = () => {
      if (myTicket !== audioTicket) return;
      callNative('speakNative', { text: cue.text, lang: cue.lang || 'zh-CN', rate: playbackRate }).catch(() => {});
      if (continueChain) filmTimer = setTimeout(advanceNext, Math.max(2200, cue.text.length * 220 / playbackRate));
    };
    audioEl.play().catch(() => {
      if (myTicket !== audioTicket) return;
      callNative('speakNative', { text: cue.text, lang: cue.lang || 'zh-CN', rate: playbackRate }).catch(() => {});
      if (continueChain) filmTimer = setTimeout(advanceNext, Math.max(2200, cue.text.length * 220 / playbackRate));
    });
  } else {
    callNative('speakNative', { text: cue.text, lang: cue.lang || 'zh-CN', rate: playbackRate }).catch(() => {});
    if (continueChain) {
      filmTimer = setTimeout(advanceNext, Math.max(2200, cue.text.length * 220 / playbackRate));
    }
  }
}

const reader = createReaderController({
  onSpeak: (text) => speakText(text, activeBook?.subject === '英语' ? 'en-GB' : 'zh-CN'),
  onSwitchMode: (mode) => setMode(mode),
  onBlanksChanged: () => { if (activeTab === 'quiz') renderWorkbench(); },
  paintIcons
});

function setMode(mode) {
  activeMode = mode;
  document.querySelectorAll('#modes button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  });
  $('lesson-main').hidden = mode === 'reader';
  $('reader-main').hidden = mode !== 'reader';
  $('film-pane').hidden = mode !== 'film';
  $('map-pane').hidden = mode !== 'map';

  if (mode === 'reader') {
    const unit = currentUnit();
    const secPage = unit?.sections?.[activeSection]?.pageNumber || unit?.startPage || 1;
    reader.openPage(secPage);
  } else if (mode === 'map') {
    renderMapView();
  } else {
    updateFilmControls();
  }
  syncTutorPanelContext();
}

function setTab(tabName) {
  activeTab = tabName;
  document.querySelectorAll('#tabs button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.tab === tabName));
  });
  renderWorkbench();
}

function renderStageControls() {
  const unit = currentUnit();
  const container = $('stage-controls');
  const ctrls = unit?.stageSpec?.controls || [];
  if (!ctrls.length) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  container.innerHTML = ctrls.map((c) => `
    <div class="ctrl-item">
      <div class="ctrl-head">
        <span>${esc(c.label)}</span>
        <b data-val-for="${esc(c.key)}">${c.value}${esc(c.unit || '')}</b>
      </div>
      <input type="range" data-ctrl="${esc(c.key)}" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}">
    </div>
  `).join('');
  container.querySelectorAll('input[data-ctrl]').forEach((input) => {
    input.oninput = () => {
      const key = input.dataset.ctrl;
      const val = Number(input.value);
      const def = ctrls.find((c) => c.key === key);
      if (def) def.value = val;
      const labelEl = container.querySelector(`[data-val-for="${CSS.escape(key)}"]`);
      if (labelEl) labelEl.textContent = `${val}${def?.unit || ''}`;
      stage3d?.setParam(key, val);
    };
  });
}

function updateFilmControls() {
  const unit = currentUnit();
  if (!unit) return;
  const sec = unit.sections?.[activeSection];
  const cue = sec?.cues?.[activeCue];

  $('film-page-label').textContent = `${sec?.title || unit.title} · P.${cue?.pageNumber || sec?.pageNumber || unit.startPage}`;
  $('film-page-btn').onclick = () => {
    setMode('reader');
    reader.openPage(cue?.pageNumber || sec?.pageNumber || unit.startPage);
  };

  const capEl = $('captions');
  if (cue) {
    capEl.innerHTML = `<strong>${esc(cue.text)}</strong>${showNotes && cue.note ? `<small>${esc(cue.note)}</small>` : ''}`;
  } else {
    capEl.innerHTML = `<strong>${esc(unit.title)}</strong>`;
  }

  const focusEl = $('focus-card');
  const concept = cue?.focusTerm && (unit.keyConcepts || []).find((k) => k.term === cue.focusTerm);
  if (concept) {
    focusEl.hidden = false;
    focusEl.innerHTML = `<strong>${esc(concept.term)} ${concept.symbol ? `· ${esc(concept.symbol)}` : ''}</strong><small>${esc(concept.meaning)}</small>`;
  } else {
    focusEl.hidden = true;
  }

  const totalDur = Math.max(4, unit.duration || 24);
  const curSec = cue ? (cue.begin || 0) : 0;
  $('seek-bar').max = String(totalDur);
  $('seek-bar').value = String(curSec);
  $('time-now').textContent = formatSec(curSec);
  $('time-total').textContent = formatSec(totalDur);

  $('toggle-film').innerHTML = `<i data-lucide="${autoplay ? 'pause' : 'play'}"></i>`;
  $('toggle-sound').innerHTML = `<i data-lucide="${soundEnabled ? 'volume-2' : 'volume-x'}"></i>`;
  paintIcons();
}

function renderMapView() {
  const unit = currentUnit();
  if (!unit) return;
  const prof = getSubjectProfile(activeBook.subject);
  renderInteractiveMap({
    unit,
    subjectProfile: prof,
    activeSection,
    visitedSet: visitedPins,
    gameState,
    paintIcons,
    onSelectPin: (sIdx, cIdx, pinIdx) => {
      if (pinIdx != null) visitedPins.add(pinIdx);
      if (gameState.active && pinIdx != null) {
        gameState.pickedIdx = pinIdx;
        if (pinIdx === gameState.targetPinIdx) {
          gameState.score += 1;
          gameState.feedback = '定位准确！正在进入下一题…';
          playCue(sIdx, cIdx, false);
          setTimeout(() => {
            if (!gameState.active) return;
            nextGameRound();
          }, 1200);
        } else {
          gameState.feedback = '再听一遍提示，看看哪个场景节点更符合。';
          renderMapView();
        }
        return;
      }
      playCue(sIdx, cIdx, false);
    },
    onOpenReader: (pageNum) => {
      setMode('reader');
      reader.openPage(pageNum);
    },
    onToggleGame: () => {
      if (gameState.active) {
        gameState = { active: false, targetPinIdx: 0, pickedIdx: null, score: 0, total: 0, feedback: '' };
        renderMapView();
        return;
      }
      const pins = unit.stageSpec?.interactivePins || [];
      if (!pins.length) return;
      gameState = {
        active: true,
        targetPinIdx: 0,
        pickedIdx: null,
        score: 0,
        total: pins.length,
        feedback: prof.gamePrompt,
        replayClue: () => {
          const p = pins[gameState.targetPinIdx];
          if (p) playCue(p.sectionIndex, p.clueLineIndex || 0, false);
        }
      };
      nextGameRound(true);
    }
  });
}

function nextGameRound(first = false) {
  const unit = currentUnit();
  const pins = unit?.stageSpec?.interactivePins || [];
  if (!pins.length) return;
  const nextIdx = first ? 0 : (gameState.targetPinIdx + 1) % pins.length;
  gameState.targetPinIdx = nextIdx;
  gameState.pickedIdx = null;
  const target = pins[nextIdx];
  const sec = unit.sections?.[target.sectionIndex];
  const cue = sec?.cues?.[target.clueLineIndex || 0];
  gameState.feedback = `提示：${cue?.note || cue?.text || target.subtitle}`;
  renderMapView();
  if (cue) {
    if (cue.audioPath && activeBook?.id) {
      audioEl.src = `livebook://book/${encodeURIComponent(activeBook.id)}/${cue.audioPath}`;
      audioEl.play().catch(() => speakText(cue.text, cue.lang || 'zh-CN'));
    } else {
      speakText(cue.text, cue.lang || 'zh-CN');
    }
  }
}

function renderWorkbench() {
  const unit = currentUnit();
  if (!unit) return;
  const pane = $('pane');
  const player = $('player');
  const prof = getSubjectProfile(activeBook.subject);
  $('concept-tab-title').textContent = prof.conceptTabTitle || '核心概念';

  if (activeTab === 'read') {
    player.hidden = false;
    const sections = unit.sections || [];
    const sec = sections[activeSection] || sections[0];
    if (!sec) {
      pane.innerHTML = '<p style="color:#69797e">本单元暂无精讲分段。</p>';
      player.innerHTML = '';
      return;
    }
    const cuesHtml = (sec.cues || []).map((c, idx) => `
      <button class="cue-btn ${idx === activeCue ? 'current' : ''}" data-cue-idx="${idx}">
        <span class="spk"><i data-lucide="${idx === activeCue && autoplay ? 'audio-lines' : 'volume-2'}"></i></span>
        <span>
          ${esc(c.text)}
          ${showNotes && c.note ? `<small>${esc(c.note)}</small>` : ''}
        </span>
      </button>
    `).join('');
    pane.innerHTML = `
      <div class="sec-head">
        <div class="sec-badge">${String(activeSection + 1).padStart(2, '0')}</div>
        <div>
          <h2>${esc(sec.title)}</h2>
          <small>${esc(sec.subtitle)} · P.${sec.pageNumber}</small>
        </div>
        <div class="sec-nav">
          <button id="sec-prev" ${activeSection <= 0 ? 'disabled' : ''} aria-label="上一节"><i data-lucide="chevron-left"></i></button>
          <span>${activeSection + 1}/${sections.length}</span>
          <button id="sec-next" ${activeSection >= sections.length - 1 ? 'disabled' : ''} aria-label="下一节"><i data-lucide="chevron-right"></i></button>
        </div>
      </div>
      ${cuesHtml}
    `;
    pane.querySelectorAll('[data-cue-idx]').forEach((b) => {
      b.onclick = () => playCue(activeSection, Number(b.dataset.cueIdx), false);
    });
    pane.querySelector('#sec-prev').onclick = () => {
      if (activeSection > 0) { activeSection--; activeCue = 0; stage3d?.setActiveSection(activeSection); renderCurrentViews(); }
    };
    pane.querySelector('#sec-next').onclick = () => {
      if (activeSection + 1 < sections.length) { activeSection++; activeCue = 0; stage3d?.setActiveSection(activeSection); renderCurrentViews(); }
    };
    updatePlayerUI();
    paintIcons();
    return;
  }

  player.hidden = true;

  if (activeTab === 'words') {
    const concepts = unit.keyConcepts || [];
    if (!concepts.length) {
      pane.innerHTML = '<p style="color:#69797e">当前为快速导读模式，可点击顶部模型端点配置并重新生成以提取完整概念与题库。</p>';
      return;
    }
    pane.innerHTML = concepts.map((kc, idx) => `
      <div class="concept-card">
        <div class="concept-top">
          <strong>${esc(kc.term)}</strong>
          ${kc.symbol ? `<code>${esc(kc.symbol)}</code>` : ''}
        </div>
        <p>${esc(kc.meaning)}</p>
        ${kc.example ? `<div class="example">${esc(kc.example)}</div>` : ''}
        <div class="concept-actions">
          <button class="mini-pill" data-kc-speak="${idx}"><i data-lucide="volume-2" class="sm-icon"></i>朗读</button>
          <button class="mini-pill" data-kc-page="${kc.pageNumber}"><i data-lucide="book-open" class="sm-icon"></i>原页 P.${kc.pageNumber}</button>
        </div>
      </div>
    `).join('');
    pane.querySelectorAll('[data-kc-speak]').forEach((btn) => {
      btn.onclick = () => {
        const kc = concepts[Number(btn.dataset.kcSpeak)];
        if (!kc) return;
        if (kc.audioPath && activeBook?.id) {
          audioEl.src = `livebook://book/${encodeURIComponent(activeBook.id)}/${kc.audioPath}`;
          audioEl.play().catch(() => speakText(kc.term, activeBook.subject === '英语' ? 'en-GB' : 'zh-CN'));
        } else {
          speakText(kc.term, activeBook.subject === '英语' ? 'en-GB' : 'zh-CN');
        }
      };
    });
    pane.querySelectorAll('[data-kc-page]').forEach((btn) => {
      btn.onclick = () => {
        setMode('reader');
        reader.openPage(Number(btn.dataset.kcPage));
      };
    });
    paintIcons();
    return;
  }

  // Quiz & PageBlanks & Inquiry Tab
  const blanks = unit.pageBlanks || [];
  const blankProg = reader.getBlankProgress(activeBook, unit);
  const blanksBanner = blanks.length ? `
    <div class="blank-summary">
      <div class="blank-summary-head">
        <span>课本原页重点填空</span>
        <b>已完成 ${blankProg.done} / ${blankProg.total}</b>
      </div>
      <div class="blank-jump-list">
        ${blanks.map((b, i) => {
          const done = blankProg.solved[b.id] === b.correctIndex;
          return `<button class="blank-jump-btn ${done ? 'done' : ''}" data-jump-blank="${esc(b.id)}" data-jump-page="${b.pageNumber}">P.${b.pageNumber} 空${i + 1}</button>`;
        }).join('')}
      </div>
    </div>
  ` : '';

  const modeSwitcher = `
    <div class="ws-modes">
      <button data-ws-mode="quiz" aria-pressed="${wsMode === 'quiz'}">概念选择测验</button>
      <button data-ws-mode="inquiry" aria-pressed="${wsMode === 'inquiry'}">探究笔记与自评</button>
    </div>
  `;

  if (wsMode === 'quiz') {
    const quizzes = unit.quizzes || [];
    if (!quizzes.length) {
      pane.innerHTML = blanksBanner + modeSwitcher + '<p style="color:#69797e">当前单元暂无选择题。</p>';
    } else {
      if (quizIndex >= quizzes.length) quizIndex = 0;
      const q = quizzes[quizIndex];
      const chosen = quizAnswers[quizIndex];
      const answered = chosen !== undefined;
      pane.innerHTML = blanksBanner + modeSwitcher + `
        <div class="quiz-card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="quiz-cat">${esc(q.category || '随堂理解')}</span>
            <span style="font-size:12.5px;color:#64757b;font-weight:700">${quizIndex + 1} / ${quizzes.length}</span>
          </div>
          <h3>${esc(q.question)}</h3>
          <div class="quiz-options">
            ${q.options.map((opt, idx) => {
              let cls = '';
              if (answered) {
                if (idx === q.correctIndex) cls = 'right';
                else if (idx === chosen) cls = 'wrong';
              }
              return `<button class="${cls}" ${answered ? 'disabled' : ''} data-q-opt="${idx}">${esc(opt)}</button>`;
            }).join('')}
          </div>
          ${answered ? `
            <div class="quiz-feedback">
              <strong>${chosen === q.correctIndex ? '回答正确！' : `参考答案：${esc(q.options[q.correctIndex])}`}</strong>
              <p style="margin-top:4px">${esc(q.explanation)}</p>
              <div style="display:flex;gap:8px;margin-top:8px">
                <button id="q-play-sec" class="mini-pill"><i data-lucide="volume-2" class="sm-icon"></i>听对应讲解</button>
                <button id="q-go-page" class="mini-pill"><i data-lucide="book-open" class="sm-icon"></i>查看 P.${q.pageNumber}</button>
                <button id="q-next" class="primary-btn" style="margin-left:auto;height:28px;font-size:12px">${quizIndex + 1 < quizzes.length ? '下一题' : '重做测验'}</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
      pane.querySelectorAll('[data-q-opt]').forEach((b) => {
        b.onclick = () => {
          quizAnswers[quizIndex] = Number(b.dataset.qOpt);
          renderWorkbench();
        };
      });
      pane.querySelector('#q-play-sec')?.addEventListener('click', () => playCue(q.sectionIndex || 0, q.cueIndex || 0, false));
      pane.querySelector('#q-go-page')?.addEventListener('click', () => { setMode('reader'); reader.openPage(q.pageNumber); });
      pane.querySelector('#q-next')?.addEventListener('click', () => {
        if (quizIndex + 1 < quizzes.length) quizIndex++;
        else { quizIndex = 0; quizAnswers = {}; }
        renderWorkbench();
      });
    }
  } else {
    const tasks = unit.inquiryTasks || [];
    const noteKey = `lb.note.${activeBook.id}.${unit.id}`;
    const checkKey = `lb.checks.${activeBook.id}.${unit.id}`;
    let savedNote = '';
    let savedChecks = {};
    try {
      savedNote = localStorage.getItem(noteKey) || '';
      savedChecks = JSON.parse(localStorage.getItem(checkKey) || '{}') || {};
    } catch {}

    pane.innerHTML = blanksBanner + modeSwitcher + tasks.map((t, tIdx) => `
      <div class="inquiry-box">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h3>${esc(t.title)}</h3>
          <button class="mini-pill" data-inq-page="${t.pageNumber}">P.${t.pageNumber}</button>
        </div>
        <ul>${(t.prompts || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        ${tIdx === 0 ? `
          <textarea id="inquiry-note" placeholder="${esc((t.starters || []).join(' / '))}">${esc(savedNote)}</textarea>
          <div class="self-checks">
            ${(t.selfChecks || []).map((sc, cIdx) => `
              <label><input type="checkbox" data-sc="${cIdx}" ${savedChecks[cIdx] ? 'checked' : ''}><span>${esc(sc)}</span></label>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `).join('');
    pane.querySelectorAll('[data-inq-page]').forEach((b) => {
      b.onclick = () => { setMode('reader'); reader.openPage(Number(b.dataset.inqPage)); };
    });
    pane.querySelector('#inquiry-note')?.addEventListener('input', (e) => {
      try { localStorage.setItem(noteKey, e.target.value); } catch {}
    });
    pane.querySelectorAll('[data-sc]').forEach((cb) => {
      cb.onchange = () => {
        savedChecks[cb.dataset.sc] = cb.checked;
        try { localStorage.setItem(checkKey, JSON.stringify(savedChecks)); } catch {}
      };
    });
  }

  pane.querySelectorAll('[data-ws-mode]').forEach((b) => {
    b.onclick = () => { wsMode = b.dataset.wsMode; renderWorkbench(); };
  });
  pane.querySelectorAll('[data-jump-blank]').forEach((b) => {
    b.onclick = () => {
      setMode('reader');
      reader.openPage(Number(b.dataset.jumpPage), b.dataset.jumpBlank);
    };
  });
  paintIcons();
}

function updatePlayerUI() {
  const unit = currentUnit();
  const player = $('player');
  if (!unit || activeTab !== 'read') return;
  const sections = unit.sections || [];
  player.innerHTML = `
    <div class="track-bars">
      ${sections.map((s, i) => `<i class="${i <= activeSection ? 'on' : ''}" data-track-sec="${i}" title="${esc(s.title)}"></i>`).join('')}
    </div>
    <div class="player-controls">
      <button id="btn-rate" class="speed-btn">${playbackRate}x</button>
      <div class="transport">
        <button id="btn-prev-cue" aria-label="上一句"><i data-lucide="skip-back"></i></button>
        <button id="btn-play-main" aria-label="${autoplay ? '暂停' : '连续播放'}"><i data-lucide="${autoplay ? 'pause' : 'play'}"></i></button>
        <button id="btn-next-cue" aria-label="下一句"><i data-lucide="skip-forward"></i></button>
      </div>
      <button id="btn-note-toggle" class="note-toggle" aria-pressed="${showNotes}"><i data-lucide="languages"></i>批注</button>
    </div>
  `;
  paintIcons();
  player.querySelectorAll('[data-track-sec]').forEach((el) => {
    el.onclick = () => playCue(Number(el.dataset.trackSec), 0, autoplay);
  });
  player.querySelector('#btn-rate').onclick = () => {
    const steps = [0.8, 1.0, 1.25, 1.5];
    playbackRate = steps[(steps.indexOf(playbackRate) + 1) % steps.length];
    audioEl.playbackRate = playbackRate;
    updatePlayerUI();
  };
  player.querySelector('#btn-prev-cue').onclick = () => {
    if (activeCue > 0) playCue(activeSection, activeCue - 1, autoplay);
    else if (activeSection > 0) {
      const prevSec = sections[activeSection - 1];
      playCue(activeSection - 1, Math.max(0, (prevSec?.cues?.length || 1) - 1), autoplay);
    }
  };
  player.querySelector('#btn-next-cue').onclick = () => {
    const curSec = sections[activeSection];
    if (activeCue + 1 < (curSec?.cues?.length || 0)) playCue(activeSection, activeCue + 1, autoplay);
    else if (activeSection + 1 < sections.length) playCue(activeSection + 1, 0, autoplay);
  };
  player.querySelector('#btn-play-main').onclick = () => {
    if (autoplay) stopPlayback();
    else playCue(activeSection, activeCue, true);
  };
  player.querySelector('#btn-note-toggle').onclick = () => {
    showNotes = !showNotes;
    renderCurrentViews();
  };
}

function renderCurrentViews() {
  updateFilmControls();
  if (activeMode === 'map') renderMapView();
  renderWorkbench();
}

function selectUnit(idx) {
  stopPlayback();
  activeUnitIdx = idx;
  activeSection = 0;
  activeCue = 0;
  quizIndex = 0;
  quizAnswers = {};
  visitedPins = new Set();
  gameState = { active: false, targetPinIdx: 0, pickedIdx: null, score: 0, total: 0, feedback: '' };

  const unit = currentUnit();
  document.querySelectorAll('#unit-pills button').forEach((b, i) => {
    b.setAttribute('aria-current', String(i === idx));
  });
  if (unit && activeBook) {
    reader.setContext(activeBook, unit);
    stage3d?.loadUnit(activeBook.id, unit);
    renderStageControls();
  }
  renderCurrentViews();
  if (activeMode === 'reader' && unit) {
    reader.openPage(unit.startPage);
  }
  syncTutorPanelContext();
}

async function openBook(bookId) {
  stopPlayback();
  const frame = $('sample-frame');
  frame.contentDocument?.dispatchEvent(new Event('reading-interrupt'));
  const builtin = bookId === 'sample' || bookId === 'chinese';
  const chinese = bookId === 'chinese';
  const url = builtin ? './' + bookId + '/index.html?embed=1' : 'about:blank';
  if (frame.getAttribute('src') !== url) frame.src = url;
  activeBookId = bookId;
  try { localStorage.setItem('lb.activeBook', bookId); } catch {}

  if (builtin) {
    activeBook = null;
    $('sample-host').hidden = false;
    $('livebook-host').hidden = true;
    $('btn-export').hidden = true;
    $('btn-sample-tutor').hidden = false;
    frame.title = chinese ? '语文 一年级上册 · 统编版' : '英语 七年级上册 · 外研版';
    $('active-book-label').textContent = chinese ? '书架 · 语文 一年级上册' : '书架 · 英语 七年级上册';
    document.documentElement.style.setProperty('--theme', '#00855e');
    syncTutorPanelContext();
    return;
  }

  try {
    const res = await callNative('loadBook', { bookId });
    activeBook = res.book;
    $('sample-host').hidden = true;
    $('livebook-host').hidden = false;
    $('btn-export').hidden = false;
    $('btn-sample-tutor').hidden = true;

    const prof = getSubjectProfile(activeBook.subject);
    const theme = prof.themeColor || DEFAULT_SUBJECT_COLORS[activeBook.subject] || '#00855e';
    document.documentElement.style.setProperty('--theme', theme);
    $('active-book-label').textContent = `${activeBook.subject} · ${activeBook.title}`;
    $('subject-badge').textContent = activeBook.subject;
    $('book-title').textContent = activeBook.title;
    $('book-meta').textContent = [activeBook.grade, activeBook.edition, `共 ${activeBook.pageCount} 页`].filter(Boolean).join(' · ');

    const pills = $('unit-pills');
    pills.innerHTML = (activeBook.units || []).map((u, idx) => `<button data-u="${idx}">${esc(u.title)}</button>`).join('');
    pills.querySelectorAll('button').forEach((b) => {
      b.onclick = () => selectUnit(Number(b.dataset.u));
    });

    if (!stage3d) {
      stage3d = createCrossSubjectStage($('stage-canvas'), $('stage-labels'), (secIdx) => {
        playCue(secIdx, 0, false);
      });
    }
    selectUnit(0);
    setMode('film');
    syncTutorPanelContext();
  } catch (err) {
    toast('加载教材失败：' + err.message);
    openBook('sample');
  }
}

// Bookshelf
function bookCoverURL(book) {
  const rel = String(book?.coverPath || 'cover-v2.jpg')
    .split('/')
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join('/');
  return `livebook://book/${encodeURIComponent(book.id)}/${rel || 'cover-v2.jpg'}`;
}

function renderShelf() {
  const filters = ['全部', '语文', '数学', '英语', '物理', '化学', '生物', '历史', '政治', '地理'];
  $('subject-filters').innerHTML = filters.map((s) => `<button class="filter-chip" data-f="${s}" aria-pressed="${shelfFilter === s}">${s}</button>`).join('');
  $('subject-filters').querySelectorAll('button').forEach((b) => {
    b.onclick = () => { shelfFilter = b.dataset.f; renderShelf(); };
  });

  const cards = [];
  if (shelfFilter === '全部' || shelfFilter === '语文') {
    cards.push(`
      <div class="book-card ${activeBookId === 'chinese' ? 'active' : ''}">
        <button type="button" class="book-cover sample-cover" data-open-book="chinese" style="--cover-accent:#0e8560" aria-label="打开《语文 一年级上册》" title="语文 一年级上册 · 统编版 · 第六单元 识字">
          <span class="book-cover-fallback">
            <span class="cover-kicker">义务教育教科书</span>
            <span class="cover-subject">一年级 上册</span>
            <strong>语文</strong>
            <small>统编版 · 第六单元</small>
          </span>
          <img class="book-cover-img" src="./chinese/assets/cover.jpg" alt="语文 一年级上册 原版封面" draggable="false">
        </button>
      </div>
    `);
  }
  if (shelfFilter === '全部' || shelfFilter === '英语') {
    cards.push(`
      <div class="book-card ${activeBookId === 'sample' ? 'active' : ''}">
        <button type="button" class="book-cover sample-cover" data-open-book="sample" style="--cover-accent:#ed6b21" aria-label="打开《英语 七年级上册》" title="英语 七年级上册 · 外研版 · 孙有中主编">
          <span class="book-cover-fallback">
            <span class="cover-kicker">义务教育教科书</span>
            <span class="cover-subject">七年级 上册</span>
            <strong>英语</strong>
            <small>外研版 · 孙有中主编</small>
          </span>
          <img class="book-cover-img" src="./sample/assets/cover.jpg" alt="英语 七年级上册 原版封面" draggable="false">
        </button>
      </div>
    `);
  }
  for (const b of books) {
    if (shelfFilter !== '全部' && b.subject !== shelfFilter) continue;
    const col = DEFAULT_SUBJECT_COLORS[b.subject] || '#00855e';
    const meta = [b.grade, b.edition].filter(Boolean).join(' · ') || b.subtitle || '自动制作活页';
    cards.push(`
      <div class="book-card ${activeBookId === b.id ? 'active' : ''}">
        <button type="button" class="book-cover" data-open-book="${esc(b.id)}" style="--cover-accent:${col}" aria-label="打开《${esc(b.title)}》" title="${esc(b.title)} · ${esc(meta)}">
          <span class="book-cover-fallback">
            <span class="cover-subject">${esc(b.subject)}</span>
            <strong>${esc(b.title)}</strong>
            <small>${esc(meta)}</small>
          </span>
          <img class="book-cover-img" src="${esc(bookCoverURL(b))}" alt="${esc(b.title)} 封面" draggable="false">
        </button>
        <div class="book-cover-actions">
          <button type="button" class="cover-action" data-export-book="${esc(b.id)}" title="导出压缩包" aria-label="导出《${esc(b.title)}》"><i data-lucide="download"></i></button>
          <button type="button" class="cover-action danger" data-del-book="${esc(b.id)}" title="删除教材" aria-label="删除《${esc(b.title)}》"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    `);
  }
  $('books-grid').innerHTML = cards.join('');
  paintIcons();

  $('books-grid').querySelectorAll('.book-cover-img').forEach((img) => {
    img.onerror = () => { img.hidden = true; };
  });

  $('books-grid').querySelectorAll('[data-open-book]').forEach((b) => {
    b.onclick = () => { $('shelf-dialog').close(); openBook(b.dataset.openBook); };
  });
  $('books-grid').querySelectorAll('[data-export-book]').forEach((b) => {
    b.onclick = async () => {
      try {
        const r = await callNative('exportBook', { bookId: b.dataset.exportBook });
        if (!r.cancelled) toast('已导出至：' + r.path);
      } catch (e) { toast('导出失败：' + e.message); }
    };
  });
  $('books-grid').querySelectorAll('[data-del-book]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.delBook;
      if (!confirm('确认从书库删除这本活页教材吗？')) return;
      await callNative('deleteBook', { bookId: id });
      books = (await callNative('listBooks')).books || [];
      if (activeBookId === id) await openBook('sample');
      renderShelf();
    };
  });
}

// Import Wizard
function renderImportDialog() {
  const subjects = ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '政治', '地理'];
  $('imp-subjects').innerHTML = subjects.map((s) => {
    const col = DEFAULT_SUBJECT_COLORS[s] || '#00855e';
    return `<button type="button" class="subj-chip" style="--chip-color:${col}" data-subj="${s}" aria-pressed="${importState.subject === s}">${s}</button>`;
  }).join('');
  $('imp-subjects').querySelectorAll('button').forEach((b) => {
    b.onclick = () => { importState.subject = b.dataset.subj; renderImportDialog(); };
  });

  const tocEl = $('imp-toc-list');
  if (!importState.toc.length) {
    tocEl.innerHTML = '<div style="padding:14px;text-align:center;color:#69797e;font-size:13px">请先选择一本 PDF 课本，系统将自动提取目录与章节</div>';
  } else {
    tocEl.innerHTML = importState.toc.map((u, idx) => `
      <div class="toc-row">
        <label><input type="checkbox" data-toc-idx="${idx}" ${u.checked ? 'checked' : ''}><span>${esc(u.title)}</span></label>
        <span class="pages">P.${u.startPage}–${u.endPage}</span>
      </div>
    `).join('');
    tocEl.querySelectorAll('[data-toc-idx]').forEach((cb) => {
      cb.onchange = () => { importState.toc[Number(cb.dataset.tocIdx)].checked = cb.checked; };
    });
  }

  const epSelect = $('imp-endpoint');
  if (!endpoints.length) {
    epSelect.innerHTML = '<option value="">尚未配置 LLM 端点（可点击右侧管理，或勾选离线快速导读）</option>';
  } else {
    epSelect.innerHTML = endpoints.map((e) => `<option value="${esc(e.id)}">${esc(e.name)} · ${esc(e.model)} (${e.protocol})</option>`).join('');
  }
  $('imp-start-gen').disabled = !importState.pdfPath || importState.generating;
}

function populateInspection(path, inspection) {
  importState.pdfPath = path;
  importState.inspection = inspection;
  importState.subject = inspection.detectedSubject || '语文';
  importState.toc = (inspection.toc || []).map((t, idx) => ({ ...t, checked: idx < 2 }));
  $('imp-filename').textContent = inspection.fileName || path;
  $('imp-filemeta').textContent = `共 ${inspection.pageCount} 页 · 识别学科：${importState.subject}`;
  $('imp-title').value = inspection.suggestedTitle || '';
  renderImportDialog();
}

// Endpoint Manager
function refreshEndpointUI() {
  const dot = $('endpoint-dot');
  const lbl = $('endpoint-label');
  if (endpoints.length > 0) {
    dot.classList.add('on');
    lbl.textContent = `${endpoints[0].name} · ${endpoints[0].model}`;
  } else {
    dot.classList.remove('on');
    lbl.textContent = '配置模型端点';
  }
}

function normalizeBaseKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/(chat\/completions|responses|models|images\/generations)$/i, '')
    .toLowerCase();
}

function syncModelSelectionState(scrollSelected = false) {
  const current = $('ep-model').value.trim();
  const selectEl = $('ep-model-select');
  const selectedLabel = $('ep-picker-selected');
  const hasInFetched = activeFetchedModels.some((m) => m.id === current);

  if (selectEl) {
    selectEl.value = hasInFetched ? current : '';
  }
  if (selectedLabel) {
    if (hasInFetched) {
      selectedLabel.textContent = `✓ 当前已选：${current}`;
      selectedLabel.classList.add('matched');
    } else if (current) {
      selectedLabel.textContent = `当前手动输入：${current}（也可点击下方或下拉切换）`;
      selectedLabel.classList.remove('matched');
    } else {
      selectedLabel.textContent = '请点击下方任意模型，或从右侧下拉菜单选择';
      selectedLabel.classList.remove('matched');
    }
  }

  let matchedBtn = null;
  $('ep-fetched-chips').querySelectorAll('.model-opt').forEach((btn) => {
    const hit = btn.dataset.pickM === current;
    btn.setAttribute('aria-selected', hit ? 'true' : 'false');
    const dot = btn.querySelector('.model-opt-dot');
    if (dot) dot.textContent = hit ? '✓' : '';
    if (hit) matchedBtn = btn;
  });

  if (scrollSelected && matchedBtn) {
    matchedBtn.scrollIntoView({ block: 'nearest' });
  }
}

function renderModelGrid(scrollSelected = false) {
  const rawFilter = $('ep-model-filter').value.trim().toLowerCase();
  const terms = rawFilter ? rawFilter.split(/\s+/).filter(Boolean) : [];
  const filtered = terms.length
    ? activeFetchedModels.filter((m) => {
        const hay = `${m.id} ${m.name || ''}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
    : activeFetchedModels;

  $('ep-model-filter-clear').hidden = !rawFilter;
  $('ep-model-match-count').textContent = terms.length
    ? `${filtered.length} / ${activeFetchedModels.length}`
    : `共 ${activeFetchedModels.length} 个`;

  const grid = $('ep-fetched-chips');
  if (!filtered.length) {
    grid.innerHTML = `<div class="ep-models-empty">没有匹配「${esc($('ep-model-filter').value.trim())}」的模型，可清空筛选或在上方手动输入</div>`;
  } else {
    grid.innerHTML = filtered.map((m) => {
      const tip = m.name && m.name !== m.id ? `${m.id} (${m.name})` : m.id;
      return `<button type="button" class="model-opt" role="option" aria-selected="false" data-pick-m="${esc(m.id)}" title="${esc(tip)}"><span class="model-opt-dot" aria-hidden="true"></span><span class="model-opt-id">${esc(m.id)}</span></button>`;
    }).join('');
    grid.querySelectorAll('.model-opt').forEach((b) => {
      b.onclick = () => {
        const picked = b.dataset.pickM || '';
        $('ep-model').value = picked;
        syncModelSelectionState(false);
        showEpStatus(`已选择模型：${picked}（共 ${activeFetchedModels.length} 个可用，点击「保存端点」或「测试连通性」生效）`);
      };
    });
  }
  syncModelSelectionState(scrollSelected);
}

function renderModelPicker(models, scrollSelected = false) {
  activeFetchedModels = Array.isArray(models) ? models : [];
  const picker = $('ep-model-picker');
  if (!activeFetchedModels.length) {
    picker.hidden = true;
    $('ep-model-select').innerHTML = '';
    $('ep-fetched-chips').innerHTML = '';
    $('ep-model-filter').value = '';
    $('ep-model-filter-clear').hidden = true;
    $('ep-model-match-count').textContent = '';
    return;
  }

  picker.hidden = false;
  $('ep-picker-summary').textContent = `已拉取 ${activeFetchedModels.length} 个可用模型 · 点击列表或右侧下拉选择`;
  $('ep-model-select').innerHTML = [
    `<option value="">-- 下拉快速选择 (${activeFetchedModels.length}) --</option>`,
    ...activeFetchedModels.map((m) => `<option value="${esc(m.id)}">${esc(m.id)}</option>`)
  ].join('');
  renderModelGrid(scrollSelected);
}

function loadEndpointIntoForm(ep) {
  editingEndpointId = ep?.id || null;
  $('ep-name').value = ep?.name || '';
  $('ep-protocol').value = ep?.endpointProtocol || ep?.protocol || 'chat_completions';
  $('ep-base').value = ep?.baseUrl || '';
  $('ep-key').value = '';
  $('ep-key-hint').textContent = ep?.hasKey ? '（已安全存储密钥）' : '';
  $('ep-noauth').checked = Boolean(ep?.noAuth);
  $('ep-model').value = ep?.model || '';
  $('ep-delete-btn').hidden = !ep;
  $('ep-status').hidden = true;
  $('ep-model-filter').value = '';
  renderModelPicker(fetchedModelsCache.get(normalizeBaseKey(ep?.baseUrl)) || [], true);
  renderEndpointList();
}

function renderEndpointList() {
  $('ep-list').innerHTML = endpoints.length
    ? endpoints.map((ep) => `
      <button class="ep-item" data-ep-id="${esc(ep.id)}" aria-current="${editingEndpointId === ep.id}">
        <strong>${esc(ep.name)}</strong>
        <small>${esc(ep.model)} · ${esc(ep.protocol)}</small>
      </button>
    `).join('')
    : '<div style="font-size:12.5px;color:#69797e;padding:8px">暂无已保存端点</div>';
  $('ep-list').querySelectorAll('[data-ep-id]').forEach((b) => {
    b.onclick = () => {
      const found = endpoints.find((e) => e.id === b.dataset.epId);
      if (found) loadEndpointIntoForm(found);
    };
  });
}

function showEpStatus(msg, isErr = false) {
  const el = $('ep-status');
  el.textContent = msg;
  el.classList.toggle('err', isErr);
  el.hidden = false;
}

async function saveEndpointForm() {
  const baseUrl = $('ep-base').value.trim();
  const model = $('ep-model').value.trim();
  if (!baseUrl || !model) {
    showEpStatus('请填写接口 Base URL 和模型 ID', true);
    return null;
  }
  const existing = endpoints.find((e) => e.id === editingEndpointId);
  const res = await callNative('saveEndpoint', {
    endpointId: editingEndpointId || '',
    keyRef: existing?.keyRef || '',
    name: $('ep-name').value.trim() || model,
    baseUrl,
    model,
    protocol: $('ep-protocol').value,
    apiKey: $('ep-key').value.trim(),
    noAuth: $('ep-noauth').checked
  });
  endpoints = (await callNative('listEndpoints')).endpoints || [];
  refreshEndpointUI();
  renderImportDialog();
  const saved = endpoints.find((e) => e.id === res.endpoint?.id) || endpoints[0];
  if (saved) loadEndpointIntoForm(saved);
  return saved;
}

// Wiring events
function wireUI() {
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.onclick = () => $(btn.dataset.close).close();
  });

  $('btn-shelf').onclick = async () => {
    books = (await callNative('listBooks')).books || [];
    renderShelf();
    $('shelf-dialog').showModal();
  };

  const openImportWizard = () => {
    renderImportDialog();
    $('import-dialog').showModal();
  };
  $('btn-import').onclick = openImportWizard;
  $('shelf-import-btn').onclick = () => {
    $('shelf-dialog').close();
    openImportWizard();
    $('imp-pick-btn').click();
  };

  $('imp-pick-btn').onclick = async () => {
    try {
      const res = await callNative('pickPdf');
      if (!res.cancelled && res.inspection) {
        populateInspection(res.path, res.inspection);
      }
    } catch (err) {
      toast('读取 PDF 失败：' + err.message);
    }
  };

  $('imp-add-range').onclick = () => {
    $('imp-custom-range').hidden = !$('imp-custom-range').hidden;
  };
  $('range-add-confirm').onclick = () => {
    const maxP = importState.inspection?.pageCount || 999;
    const s = Math.max(1, Math.min(maxP, Number($('range-start').value) || 1));
    const e = Math.max(s, Math.min(maxP, Number($('range-end').value) || s));
    const t = $('range-title').value.trim() || `自定义章节（P.${s}–${e}）`;
    importState.toc.unshift({ id: 'custom-' + Date.now(), title: t, startPage: s, endPage: e, level: 1, checked: true });
    $('imp-custom-range').hidden = true;
    renderImportDialog();
  };
  $('imp-select-all').onclick = () => {
    const allOn = importState.toc.every((t) => t.checked);
    importState.toc.forEach((t) => { t.checked = !allOn; });
    renderImportDialog();
  };
  $('imp-manage-ep').onclick = () => {
    $('btn-endpoint').click();
  };

  $('imp-start-gen').onclick = async () => {
    if (!importState.pdfPath) return;
    const offline = $('imp-offline').checked;
    const endpointId = $('imp-endpoint').value;
    if (!offline && !endpointId) {
      toast('请先配置并选择 LLM 端点，或勾选离线快速导读');
      return;
    }
    const selectedUnits = importState.toc.filter((u) => u.checked).map(({ id, title, startPage, endPage, level }) => ({
      id, title, startPage, endPage, level: level || 1
    }));
    importState.generating = true;
    $('imp-start-gen').disabled = true;
    $('imp-cancel-gen').hidden = false;
    $('imp-progress-box').hidden = false;
    $('imp-progress-msg').textContent = '正在准备解析课本…';
    $('imp-progress-pct').textContent = '5%';
    $('imp-progress-fill').style.width = '5%';

    try {
      const handle = callNativeTracked('generateLivebook', {
        pdfPath: importState.pdfPath,
        title: $('imp-title').value.trim(),
        grade: $('imp-grade').value.trim(),
        edition: $('imp-edition').value.trim(),
        subject: importState.subject,
        units: selectedUnits,
        useLLM: !offline,
        endpointId,
        synthesizeAudio: $('imp-audio').checked
      });
      importState.activeHandle = handle;
      const res = await handle.promise;
      importState.generating = false;
      importState.activeHandle = null;
      $('imp-cancel-gen').hidden = true;
      $('imp-progress-box').hidden = true;
      $('import-dialog').close();
      books = (await callNative('listBooks')).books || [];
      toast('活页生成成功！');
      await openBook(res.book.id);
    } catch (err) {
      importState.generating = false;
      importState.activeHandle = null;
      $('imp-cancel-gen').hidden = true;
      $('imp-start-gen').disabled = false;
      $('imp-progress-box').hidden = true;
      toast('生成失败：' + err.message);
    }
  };
  $('imp-cancel-gen').onclick = () => {
    importState.activeHandle?.cancel();
  };

  // Endpoint Dialog
  $('btn-endpoint').onclick = () => {
    loadEndpointIntoForm(endpoints[0] || null);
    $('endpoint-dialog').showModal();
  };
  $('ep-new-btn').onclick = () => loadEndpointIntoForm(null);
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.onclick = () => {
      const presets = {
        openai: { name: 'OpenAI 官方', base: 'https://api.openai.com/v1', proto: 'chat_completions', model: 'gpt-4.1-mini', noAuth: false },
        deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com/v1', proto: 'chat_completions', model: 'deepseek-chat', noAuth: false },
        ollama: { name: '本地 Ollama', base: 'http://127.0.0.1:11434/v1', proto: 'chat_completions', model: 'qwen2.5:14b', noAuth: true },
        lmstudio: { name: 'LM Studio', base: 'http://127.0.0.1:1234/v1', proto: 'chat_completions', model: 'local-model', noAuth: true }
      };
      const p = presets[btn.dataset.preset];
      if (!p) return;
      $('ep-name').value = p.name;
      $('ep-base').value = p.base;
      $('ep-protocol').value = p.proto;
      $('ep-model').value = p.model;
      $('ep-noauth').checked = p.noAuth;
      $('ep-model-filter').value = '';
      renderModelPicker(fetchedModelsCache.get(normalizeBaseKey(p.base)) || [], true);
    };
  });
  $('ep-base').oninput = () => {
    const cached = fetchedModelsCache.get(normalizeBaseKey($('ep-base').value)) || [];
    renderModelPicker(cached, false);
  };
  $('ep-model').oninput = () => syncModelSelectionState(true);
  $('ep-model-select').onchange = (e) => {
    const picked = e.target.value;
    if (!picked) return;
    $('ep-model').value = picked;
    syncModelSelectionState(true);
    showEpStatus(`已选择模型：${picked}（共 ${activeFetchedModels.length} 个可用，点击「保存端点」或「测试连通性」生效）`);
  };
  $('ep-model-filter').oninput = () => renderModelGrid(false);
  $('ep-model-filter-clear').onclick = () => {
    $('ep-model-filter').value = '';
    renderModelGrid(true);
    $('ep-model-filter').focus();
  };
  $('ep-fetch-models').onclick = async () => {
    const fetchBtn = $('ep-fetch-models');
    fetchBtn.disabled = true;
    try {
      showEpStatus('正在拉取 /models…');
      const rawBase = $('ep-base').value.trim();
      const res = await callNative('fetchModels', {
        endpointId: editingEndpointId || '',
        baseUrl: rawBase,
        apiKey: $('ep-key').value.trim(),
        noAuth: $('ep-noauth').checked
      });
      const models = res.models || [];
      fetchedModelsCache.set(normalizeBaseKey(rawBase), models);
      $('ep-model-filter').value = '';
      if (models.length && !$('ep-model').value.trim()) $('ep-model').value = models[0].id;
      renderModelPicker(models, true);
      showEpStatus(`已拉取 ${models.length} 个可用模型，请在上方列表点击、搜索或下拉选择`);
    } catch (err) {
      showEpStatus('拉取失败：' + err.message, true);
    } finally {
      fetchBtn.disabled = false;
    }
  };
  $('ep-save-btn').onclick = async () => {
    try {
      const saved = await saveEndpointForm();
      if (saved) showEpStatus(`已保存端点「${saved.name}」`);
    } catch (err) {
      showEpStatus('保存失败：' + err.message, true);
    }
  };
  $('ep-test-btn').onclick = async () => {
    try {
      showEpStatus('正在保存并测试端点连通性…');
      const saved = await saveEndpointForm();
      if (!saved) return;
      const t0 = performance.now();
      const res = await callNative('testEndpoint', { endpointId: saved.id });
      const ms = Math.round(performance.now() - t0);
      showEpStatus(`连接成功（${ms} ms）：${res.reply}`);
    } catch (err) {
      showEpStatus('连通性测试失败：' + err.message, true);
    }
  };
  $('ep-delete-btn').onclick = async () => {
    if (!editingEndpointId) return;
    await callNative('deleteEndpoint', { endpointId: editingEndpointId });
    endpoints = (await callNative('listEndpoints')).endpoints || [];
    refreshEndpointUI();
    renderImportDialog();
    loadEndpointIntoForm(endpoints[0] || null);
  };

  // Mode & Tab switches
  document.querySelectorAll('#modes button').forEach((b) => {
    b.onclick = () => setMode(b.dataset.mode);
  });
  document.querySelectorAll('#tabs button').forEach((b) => {
    b.onclick = () => setTab(b.dataset.tab);
  });

  // 3D Controls
  $('cam-minus').onclick = () => stage3d?.zoom(2.2);
  $('cam-plus').onclick = () => stage3d?.zoom(-2.2);
  $('cam-reset').onclick = () => stage3d?.resetCamera();
  $('toggle-film').onclick = () => {
    if (autoplay) stopPlayback();
    else playCue(activeSection, activeCue, true);
  };
  $('toggle-sound').onclick = () => {
    soundEnabled = !soundEnabled;
    if (!soundEnabled) stopPlayback();
    updateFilmControls();
  };
  $('replay-film').onclick = () => playCue(0, 0, true);
  $('seek-bar').oninput = (e) => {
    const targetSec = Number(e.target.value);
    const unit = currentUnit();
    if (!unit) return;
    for (let s = 0; s < (unit.sections || []).length; s++) {
      const cues = unit.sections[s].cues || [];
      for (let c = 0; c < cues.length; c++) {
        if (targetSec >= cues[c].begin && targetSec <= cues[c].end + 0.4) {
          activeSection = s;
          activeCue = c;
          stage3d?.setActiveSection(s);
          stage3d?.setTime(targetSec);
          renderCurrentViews();
          return;
        }
      }
    }
  };

  // Export
  $('btn-export').onclick = async () => {
    if (!activeBook) return;
    try {
      const r = await callNative('exportBook', { bookId: activeBook.id });
      if (!r.cancelled) toast('已导出至：' + r.path);
    } catch (err) {
      toast('导出失败：' + err.message);
    }
  };

  // TOC Search
  const renderTOCResults = () => {
    if (!activeBook) return;
    const q = $('toc-search').value.trim().toLowerCase();
    const rows = [];
    const units = activeBook.units || [];
    const tocItems = (activeBook.toc && activeBook.toc.length) ? activeBook.toc : units;
    const madeUnitIndex = (item) => {
      let idx = units.findIndex((u) => u.startPage === item.startPage && u.title === item.title);
      if (idx < 0) idx = units.findIndex((u) => u.startPage === item.startPage && u.endPage === item.endPage);
      if (idx < 0) idx = units.findIndex((u) => u.startPage === item.startPage);
      if (idx < 0) idx = units.findIndex((u) => u.title === item.title);
      return idx;
    };
    tocItems.forEach((item) => {
      const uIdx = madeUnitIndex(item);
      const made = uIdx >= 0;
      if (!q || item.title.toLowerCase().includes(q) || String(item.startPage).includes(q)) {
        rows.push(`<button class="toc-hit${made ? '' : ' is-unmade'}" data-toc-u="${uIdx}" data-toc-p="${item.startPage}" data-toc-made="${made ? '1' : '0'}"${made ? '' : ' title="未制作，点击只显示课本原页"'}><span><b>${made ? '单元' : '未制作'}</b> ${esc(item.title)}</span><small>P.${item.startPage}–${item.endPage}${made ? '' : ' · 仅原页'}</small></button>`);
      }
      if (!made) return;
      (units[uIdx].keyConcepts || []).forEach((kc) => {
        if (q && (kc.term.toLowerCase().includes(q) || kc.meaning.toLowerCase().includes(q))) {
          rows.push(`<button class="toc-hit" data-toc-u="${uIdx}" data-toc-p="${kc.pageNumber}" data-toc-made="1"><span><b>概念</b> ${esc(kc.term)} · ${esc(kc.meaning)}</span><small>P.${kc.pageNumber}</small></button>`);
        }
      });
    });
    $('toc-results').innerHTML = rows.join('') || '<p style="color:#69797e;text-align:center;padding:16px">未找到匹配内容</p>';
    $('toc-results').querySelectorAll('.toc-hit').forEach((b) => {
      b.onclick = () => {
        $('toc-dialog').close();
        if (b.dataset.tocMade === '1') selectUnit(Number(b.dataset.tocU));
        setMode('reader');
        reader.openPage(Number(b.dataset.tocP));
      };
    });
  };
  $('btn-toc').onclick = () => { renderTOCResults(); $('toc-dialog').showModal(); };
  $('toc-search').oninput = renderTOCResults;

  // AI Tutor
  const buildTutorContext = () => {
    if (activeBookId === 'chinese') {
      const current = $('sample-frame')?.contentDocument?.getElementById('stage')?.dataset;
      const label = current?.title || '第六单元 · 识字';
      return {
        subject: '语文', label: '语文 · ' + label,
        context: ['统编版一年级语文上册。请用一年级孩子听得懂的短句解释。', label, current?.context].filter(Boolean).join('\n')
      };
    }
    if (activeBookId === 'sample' || !activeBook) {
      const subject = '英语';
      const base = '教材：英语 七年级上册（外研版，主编：孙有中）';
      const sdoc = $('sample-frame')?.contentDocument;
      if (!sdoc) return { subject, label: '英语 · 英语 七年级上册', context: base };
      const readerVisible = sdoc.getElementById('reader') && !sdoc.getElementById('reader').hidden;
      if (readerVisible) {
        let pdfPages = Array.from(sdoc.querySelectorAll('#sheet .reader-page[data-page]'))
          .map((el) => Number(el.dataset.page))
          .filter(Boolean);
        if (!pdfPages.length) {
          const current = Number(sdoc.getElementById('targetPage')?.value || 0);
          if (current) pdfPages = [current];
        }
        const printedPages = pdfPages.map((p) => (p > 5 ? p - 5 : p));
        const pageText = pdfPages.length
          ? `PDF 第 ${pdfPages.join('、')} 页${printedPages.length ? `（课本 P.${printedPages.join('–')}）` : ''}`
          : '';
        const barText = sdoc.getElementById('readerbar')?.innerText?.replace(/\s+/g, ' ').trim() || '';
        return {
          subject,
          label: `英语 · ${pageText || '课本原页'}`,
          context: [base, '当前模式：课本原页', pageText, barText].filter(Boolean).join('\n')
        };
      }
      const badge = sdoc.querySelector('#headline strong')?.innerText?.trim() || '';
      const title = sdoc.querySelector('#headline h1')?.innerText?.replace(/\s+/g, ' ').trim() || '';
      const filmVisible = sdoc.querySelector('#film:not([hidden])');
      const explanation = sdoc.querySelector('#pane .wsquestion h2, #pane .exercise h2') ||
        sdoc.querySelector(filmVisible ? '#captions' : '#pane .sentence.current');
      const captions = explanation?.innerText?.replace(/\s+/g, ' ').trim() || '';
      const focusWord = filmVisible?.querySelector('#focusWord:not([hidden])')?.innerText?.replace(/\s+/g, ' ').trim() || '';
      const lesson = [badge, title].filter(Boolean).join(' · ') || '英语 七年级上册';
      return {
        subject,
        label: `英语 · ${title || '七年级上册'}`,
        context: [
          base,
          filmVisible ? '当前模式：3D 动画' : '当前模式：互动课堂',
          `当前课文：${lesson}`,
          captions ? `当前讲解：${captions}` : '',
          focusWord ? `当前聚焦：${focusWord}` : ''
        ].filter(Boolean).join('\n')
      };
    }
    const unit = currentUnit();
    const sec = unit?.sections?.[activeSection];
    const lines = [
      `教材：${activeBook.title}（${activeBook.subject}${activeBook.edition ? ' · ' + activeBook.edition : ''}）`
    ];
    if (unit) {
      lines.push(`单元：${unit.title}`);
      if (sec?.title) lines.push(`当前小节：${sec.title}`);
      const content = (sec?.cues || []).map((c) => c.text).join('\n');
      if (content) lines.push(`内容：${content}`);
    }
    if (activeMode === 'reader') lines.push(`当前原页：第 ${reader.getCurrentPage()} 页`);
    return {
      subject: activeBook.subject || '全科',
      label: unit ? `${activeBook.subject} · ${unit.title}` : '全科智能答疑',
      context: lines.join('\n')
    };
  };

  const renderTutorHistory = () => {
    $('tutor-history').innerHTML = tutorMessages.length
      ? tutorMessages.map((m) => `<div class="tutor-msg ${m.role === 'user' ? 'user' : 'bot'}">${esc(m.text)}</div>`).join('')
      : '<div class="tutor-msg bot">你好！我是你的随堂 AI 助教，可以结合当前课本页面帮你拆解难点、推导公式或拓展例题。</div>';
    $('tutor-history').scrollTop = $('tutor-history').scrollHeight;
  };
  const sendTutorQuestion = async (qText) => {
    const q = (qText ?? $('tutor-input').value).trim();
    if (!q) return;
    if (!endpoints.length) {
      toast('请先在右上角配置模型端点');
      return;
    }
    $('tutor-input').value = '';
    tutorMessages.push({ role: 'user', text: q });
    renderTutorHistory();
    const tutor = buildTutorContext();
    $('tutor-context-label').textContent = tutor.label;
    try {
      const res = await callNative('askTutor', {
        endpointId: endpoints[0].id,
        subject: tutor.subject,
        question: q,
        context: tutor.context
      });
      tutorMessages.push({ role: 'bot', text: res.answer });
    } catch (err) {
      tutorMessages.push({ role: 'bot', text: '提问失败：' + err.message });
    }
    renderTutorHistory();
  };
  const setTutorPanelOpen = (open) => {
    const workspace = $('workspace');
    const panel = $('tutor-panel');
    if (!workspace || !panel) return;
    workspace.classList.toggle('tutor-open', open);
    panel.classList.toggle('open', open);
    panel.setAttribute('aria-hidden', String(!open));
    panel.inert = !open;
    $('btn-tutor')?.setAttribute('aria-expanded', String(open));
    $('btn-sample-tutor')?.setAttribute('aria-expanded', String(open));
    if (open) {
      const tutor = buildTutorContext();
      $('tutor-context-label').textContent = tutor.label;
      renderTutorHistory();
      $('tutor-input')?.focus();
    } else if (panel.contains(document.activeElement)) {
      const visibleTrigger = $('btn-sample-tutor')?.offsetParent ? $('btn-sample-tutor') : $('btn-tutor');
      visibleTrigger?.focus({ preventScroll: true });
    }
  };
  syncTutorPanelContext = () => {
    if ($('tutor-panel')?.classList.contains('open')) {
      $('tutor-context-label').textContent = buildTutorContext().label;
    }
  };
  const boundTutorDocs = new WeakSet();
  const bindSampleTutorSync = () => {
    const sdoc = $('sample-frame')?.contentDocument;
    if (!sdoc || boundTutorDocs.has(sdoc)) return;
    boundTutorDocs.add(sdoc);
    syncTutorPanelContext();
    sdoc.addEventListener('china-context', syncTutorPanelContext);
    const syncSoon = () => setTimeout(syncTutorPanelContext, 50);
    sdoc.addEventListener('click', syncSoon, true);
    sdoc.addEventListener('change', syncSoon, true);
    sdoc.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') syncSoon();
    }, true);
  };
  $('sample-frame')?.addEventListener('load', bindSampleTutorSync);
  bindSampleTutorSync();
  const openTutorPanel = () => setTutorPanelOpen(true);
  $('btn-tutor').onclick = openTutorPanel;
  $('btn-sample-tutor').onclick = openTutorPanel;
  $('tutor-collapse').onclick = () => setTutorPanelOpen(false);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('tutor-panel')?.classList.contains('open') && !document.querySelector('dialog[open]')) {
      setTutorPanelOpen(false);
    }
  });
  $('tutor-send').onclick = () => sendTutorQuestion();
  $('tutor-input').onkeydown = (e) => { if (e.key === 'Enter') sendTutorQuestion(); };
  document.querySelectorAll('.tutor-q').forEach((b) => {
    b.onclick = () => sendTutorQuestion(b.dataset.q);
  });

  // Native events
  onNativeEvent('pdfDropped', ({ path, inspection }) => {
    if (path && inspection) {
      populateInspection(path, inspection);
      $('import-dialog').showModal();
    }
  });
  onNativeEvent('generationProgress', (p) => {
    $('imp-progress-box').hidden = false;
    $('imp-progress-msg').textContent = p.message || '正在生成…';
    const pct = Math.max(5, Math.min(100, Math.round((p.fraction || 0) * 100)));
    $('imp-progress-pct').textContent = `${pct}%`;
    $('imp-progress-fill').style.width = `${pct}%`;
  });
  onNativeEvent('menuAction', ({ action }) => {
    if (action === 'import') openImportWizard();
    else if (action === 'settings') $('btn-endpoint').click();
    else if (action === 'export') $('btn-export').click();
  });
  onNativeEvent('nativeError', ({ message }) => toast(message || '发生未知错误'));

  window.addEventListener('message', (e) => {
    if (e.data?.type === 'livebook-open-import') openImportWizard();
  });
}

window.__livebookSmokeInfo = () => ({
  activeBookId,
  activeMode,
  activeTab,
  booksCount: books.length,
  endpointsCount: endpoints.length,
  subjectsCount: subjectProfiles.length,
  sampleIframePresent: Boolean($('sample-frame')),
  unitCount: activeBook?.units?.length || 0
});

async function boot() {
  paintIcons();
  wireUI();
  try {
    const [info, epRes, bookRes] = await Promise.all([
      callNative('appInfo'),
      callNative('listEndpoints'),
      callNative('listBooks')
    ]);
    subjectProfiles = info.subjectProfiles || [];
    endpoints = epRes.endpoints || [];
    books = bookRes.books || [];
    refreshEndpointUI();

    const params = new URLSearchParams(window.location.search);
    const requestedBook = params.get('book');
    if (requestedBook && (requestedBook === 'sample' || requestedBook === 'chinese' || books.some((b) => b.id === requestedBook))) {
      await openBook(requestedBook);
    } else {
      const saved = localStorage.getItem('lb.activeBook');
      if (saved && (saved === 'chinese' || books.some((b) => b.id === saved))) {
        await openBook(saved);
      } else {
        await openBook('sample');
      }
    }
  } catch (err) {
    console.error('Boot warning:', err);
  }
}

boot();
