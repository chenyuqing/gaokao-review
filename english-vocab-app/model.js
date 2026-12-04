/* Shared learning model: local calendar days, explicit self-ratings, idempotent attempts. */
(function (root, factory) { const api = factory(); if (typeof module === 'object') module.exports = api; else root.VocabModel = api; })(typeof window === 'undefined' ? globalThis : window, () => {
  'use strict';
  const APP = 'gaokao-english-vocab', VERSION = 1, KEY = APP + '-v1';
  const INTERVALS = [0, 1, 3, 7, 15, 30, 60];
  const MODES = ['learn', 'review', 'listen', 'spell'];
  const dateKey = (time = Date.now()) => { const d = new Date(time); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const addDays = (time, n) => { const d = new Date(time); d.setDate(d.getDate() + n); return +d; };
  const fresh = () => ({ app: APP, version: VERSION, settings: { goal: 20, order: 'recommended', speed: 1 }, records: {}, events: [], session: null });
  const record = () => ({ seen: 0, stage: 0, due: 0, lapses: 0, firstSeen: null, updated: 0, starred: false, note: '', quizPending: false });
  const get = (s, id) => s.records[id] || record();
  const studied = (s, day = dateKey()) => s.events.filter(e => e.day === day && ['learn', 'review'].includes(e.kind));
  const today = (s, now = Date.now()) => { const a = studied(s, dateKey(now)); return { learned: new Set(a.filter(e => e.newWord).map(e => e.wordId)).size, reviewed: new Set(a.filter(e => !e.newWord).map(e => e.wordId)).size, practices: s.events.filter(e => e.day === dateKey(now) && ['spell', 'listen'].includes(e.kind)).length }; };
  const due = (s, words, now = Date.now()) => words.filter(w => get(s, w.id).seen > 0 && get(s, w.id).due <= now).sort((a, b) => get(s, a.id).due - get(s, b.id).due);
  const weak = r => (r.lapses > 0 && r.stage < 3) || r.quizPending;
  const mastery = r => r.seen > 0 && r.stage >= 4;
  const ordered = (s, words) => s.settings.order === 'alphabet' ? [...words].sort((a, b) => a.word.localeCompare(b.word, 'en')) : words;
  function queue(s, words, mode, now = Date.now(), scope = 'all') {
    if (mode === 'review') return due(s, words, now).slice(0, 50).map(w => w.id);
    if (mode === 'learn') return ordered(s, words).filter(w => !get(s, w.id).seen).slice(0, Math.max(0, s.settings.goal - today(s, now).learned)).map(w => w.id);
    const pool = scope === 'starred' ? words.filter(w => get(s, w.id).starred) : scope === 'weak' ? words.filter(w => weak(get(s, w.id))) : words;
    const seen = pool.filter(w => get(s, w.id).seen);
    return [...(seen.length ? seen : pool)].sort((a, b) => get(s, a.id).updated - get(s, b.id).updated).slice(0, 10).map(w => w.id);
  }
  function start(s, words, mode, now = Date.now(), scope = 'all') {
    if (s.session) return s.session;
    if (!MODES.includes(mode)) throw Error('未知学习模式');
    const ids = queue(s, words, mode, now, scope);
    if (!ids.length) return null;
    s.session = { id: `s${now}-${Math.random().toString(36).slice(2, 9)}`, mode, ids, index: 0, revealed: false, feedback: null, correct: 0, created: now };
    return s.session;
  }
  function grade(s, result, now = Date.now(), answer) {
    const q = s.session; if (!q || q.index >= q.ids.length || q.feedback) return false;
    const isCard = ['learn', 'review'].includes(q.mode);
    if (isCard && (!q.revealed || !['again', 'hard', 'known'].includes(result))) return false;
    if (!isCard && typeof result !== 'boolean') return false;
    const wordId = q.ids[q.index], r = { ...get(s, wordId) }, newWord = isCard && !r.seen;
    const eventId = `${q.id}-${q.index}`;
    if (s.events.some(e => e.id === eventId)) return false;
    if (isCard) {
      if (newWord) r.firstSeen = dateKey(now);
      r.seen += 1;
      if (result === 'again') { r.stage = 0; r.lapses += 1; r.due = now + 10 * 60 * 1000; }
      else if (result === 'hard') { r.stage = Math.max(1, r.stage - 1); r.due = addDays(now, 1); }
      else { r.stage = Math.min(6, r.stage + 1); r.due = addDays(now, INTERVALS[r.stage]); }
    } else r.quizPending = !result;
    r.updated = now; s.records[wordId] = r;
    const submitted = q.mode === 'spell' && typeof answer === 'string' ? { answer: answer.slice(0, 200) } : {};
    s.events.push({ id: eventId, wordId, kind: q.mode, at: now, day: dateKey(now), result, newWord, ...submitted });
    q.feedback = { result, due: isCard ? r.due : null, ...submitted };
    if (result === true || result === 'known') q.correct += 1;
    return true;
  }
  function next(s) { const q = s.session; if (!q?.feedback) return false; q.index += 1; q.revealed = false; q.feedback = null; return true; }
  function normalizeAnswer(a) { return String(a).normalize('NFKC').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toLowerCase(); }
  function options(word, words, seed = 0) {
    const candidates = words.filter(w => w.id !== word.id && w.meaning !== word.meaning);
    const out = [word]; let cursor = (seed * 997 + 97) % candidates.length;
    for (let i = 0; i < candidates.length && out.length < 4; i++) {
      const w = candidates[(cursor + i * 17) % candidates.length];
      if (!out.some(x => x.meaning === w.meaning)) out.push(w);
    }
    const pos = seed % out.length; [out[0], out[pos]] = [out[pos], out[0]]; return out;
  }
  const finite = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
  function validate(raw, words) {
    if (!raw || raw.app !== APP || raw.version !== VERSION || !raw.records || typeof raw.records !== 'object' || Array.isArray(raw.records) || !Array.isArray(raw.events)) throw Error('不是本应用支持的学习记录文件');
    const allowed = new Set(words.map(w => w.id)), s = fresh();
    if (raw.settings) {
      if ([10, 20, 30, 50].includes(raw.settings.goal)) s.settings.goal = raw.settings.goal;
      if (['recommended', 'alphabet'].includes(raw.settings.order)) s.settings.order = raw.settings.order;
      if ([0.8, 1, 1.2].includes(raw.settings.speed)) s.settings.speed = raw.settings.speed;
    }
    if (Object.keys(raw.records).length > words.length || raw.events.length > 200000) throw Error('记录数量超出支持范围');
    for (const [id, r] of Object.entries(raw.records)) {
      if (!allowed.has(id) || !r || !Number.isInteger(r.stage) || !finite(r.stage, 0, 6) || !Number.isInteger(r.seen) || !finite(r.seen, 0, 1e7) || !Number.isInteger(r.lapses) || !finite(r.lapses, 0, 1e7) || !finite(r.due, 0, 8640000000000000) || !finite(r.updated, 0, 8640000000000000)) throw Error('单词记录格式不正确');
      s.records[id] = { ...record(), seen: r.seen, stage: r.stage, lapses: r.lapses, due: r.due, updated: r.updated, firstSeen: typeof r.firstSeen === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.firstSeen) ? r.firstSeen : null, starred: r.starred === true, note: typeof r.note === 'string' ? r.note.slice(0, 1000) : '', quizPending: r.quizPending === true };
    }
    const ids = new Set();
    for (const e of raw.events) {
      if (!e || typeof e.id !== 'string' || e.id.length > 150 || !allowed.has(e.wordId) || !MODES.includes(e.kind) || !finite(e.at, 0, 8640000000000000) || !/^\d{4}-\d{2}-\d{2}$/.test(e.day) || ![true, false, 'again', 'hard', 'known'].includes(e.result)) throw Error('学习日志格式不正确');
      const submitted = e.kind === 'spell' && typeof e.answer === 'string' ? { answer: e.answer.slice(0, 200) } : {};
      if (!ids.has(e.id)) { ids.add(e.id); s.events.push({ id: e.id, wordId: e.wordId, kind: e.kind, at: e.at, day: e.day, result: e.result, newWord: e.newWord === true, ...submitted }); }
    }
    const q = raw.session;
    if (q && typeof q.id === 'string' && q.id.length < 100 && MODES.includes(q.mode) && Array.isArray(q.ids) && q.ids.length > 0 && q.ids.length <= 100 && new Set(q.ids).size === q.ids.length && q.ids.every(id => allowed.has(id)) && Number.isInteger(q.index) && q.index >= 0 && q.index <= q.ids.length && finite(q.created, 0, 8640000000000000)) {
      const event = s.events.find(e => e.id === `${q.id}-${q.index}`);
      s.session = { id: q.id, mode: q.mode, ids: q.ids, index: q.index, revealed: q.revealed === true, feedback: event ? { result: event.result, due: get(s, event.wordId).due, ...(typeof event.answer === 'string' ? { answer: event.answer } : {}) } : null, correct: s.events.filter(e => e.id.startsWith(q.id + '-') && (e.result === true || e.result === 'known')).length, created: q.created };
    }
    return s;
  }
  function merge(local, incoming, words) {
    const a = validate(local, words), b = validate(incoming, words);
    for (const [id, r] of Object.entries(b.records)) if (!a.records[id] || a.records[id].updated < r.updated) a.records[id] = r;
    const ids = new Set(a.events.map(e => e.id));
    for (const e of b.events) if (!ids.has(e.id)) { a.events.push(e); ids.add(e.id); }
    a.events.sort((a, b) => a.at - b.at); if (a.events.length > 200000) throw Error('合并后的记录过大');
    return a;
  }
  return { APP, VERSION, KEY, INTERVALS, fresh, record, get, dateKey, addDays, today, due, weak, mastery, queue, start, grade, next, normalizeAnswer, options, validate, merge };
});
