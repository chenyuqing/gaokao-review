/* Shared learning model: local calendar days, explicit self-ratings, idempotent attempts. */
(function (root, factory) { const api = factory(); if (typeof module === 'object') module.exports = api; else root.VocabModel = api; })(typeof window === 'undefined' ? globalThis : window, () => {
  'use strict';
  const APP = 'gaokao-english-vocab', VERSION = 1, KEY = APP + '-v1';
  const INTERVALS = [0, 1, 3, 7, 15, 30, 60];
  const MODES = ['learn', 'review', 'listen', 'spell'], DAY = 86400000;
  const skillRecord = () => ({ attempts: 0, last: null, lastCorrect: null, pending: false, streak: 0, due: null });
  const dateKey = (time = Date.now()) => { const d = new Date(time); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const addDays = (time, n) => { const d = new Date(time); d.setDate(d.getDate() + n); return +d; };
  const fresh = () => ({ app: APP, version: VERSION, settings: { goal: 20, order: 'recommended', speed: 1 }, records: {}, events: [], session: null, pausedSessions: {}, skillsVersion: 2 });
  const record = () => ({ seen: 0, stage: 0, due: 0, lapses: 0, firstSeen: null, updated: 0, starred: false, note: '', quizPending: false, legacyPending: false, exposureAt: {}, skills: { listen: skillRecord(), spell: skillRecord() } });
  const get = (s, id) => s.records[id] || record();
  const studied = (s, day = dateKey()) => s.events.filter(e => e.day === day && ['learn', 'review'].includes(e.kind));
  const today = (s, now = Date.now()) => { const a = studied(s, dateKey(now)); return { learned: new Set(a.filter(e => e.newWord).map(e => e.wordId)).size, reviewed: new Set(a.filter(e => !e.newWord).map(e => e.wordId)).size, practices: s.events.filter(e => e.day === dateKey(now) && ['spell', 'listen'].includes(e.kind)).length }; };
  const due = (s, words, now = Date.now()) => words.filter(w => get(s, w.id).seen > 0 && get(s, w.id).due <= now).sort((a, b) => get(s, a.id).due - get(s, b.id).due);
  const skill = (r, mode) => r.skills?.[mode] || skillRecord();
  const weak = r => (r.lapses > 0 && r.stage < 3) || ['listen','spell'].some(mode=>skill(r,mode).pending) || r.quizPending;
  const mastery = r => r.seen > 0 && ['listen','spell'].every(mode=>{const a=skill(r,mode);return a.streak>=2&&!a.pending&&a.lastCorrect===true;});
  function expose(s,id,modes=['listen','spell'],now=Date.now()){
    const r=s.records[id]||(s.records[id]=record());r.exposureAt={...r.exposureAt};
    for(const mode of modes)if(['listen','spell'].includes(mode)){r.exposureAt[mode]=Math.max(r.exposureAt[mode]||0,now);if(s.session?.ids[s.session.index]===id&&s.session.mode===mode&&!s.session.feedback)s.session.hintUsed=true;}
  }
  function applyPractice(a,e){
    const known=e.evidenceVersion===2&&typeof e.hintUsed==='boolean';
    const delayed=known&&!e.hintUsed&&a.last!==null&&e.at-a.last>=DAY;
    a.attempts++;
    if(!e.result){a.pending=true;a.streak=0;a.due=e.at+600000;}
    else if(!known||e.hintUsed){a.streak=0;a.due=e.at+DAY;}
    else if(delayed){a.streak++;a.pending=false;a.due=addDays(e.at,a.streak>=2?7:3);}
    else if(a.due===null||a.lastCorrect===false||a.due<=e.at)a.due=e.at+DAY;
    a.last=e.at;a.lastCorrect=e.result;
  }
  function rebuildSkills(s){
    const practice=s.events.filter(e=>['listen','spell'].includes(e.kind)).slice().sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
    const withEvents=new Set(practice.map(e=>e.wordId));
    for(const [id,r] of Object.entries(s.records)){
      r.legacyPending=r.legacyPending===true||(!s.skillsVersion&&r.quizPending===true&&!withEvents.has(id));
      r.skills={listen:skillRecord(),spell:skillRecord()};
      if(r.legacyPending)for(const a of Object.values(r.skills)){a.pending=true;a.due=0;}
    }
    for(const e of practice){const r=s.records[e.wordId]||(s.records[e.wordId]=record());applyPractice(r.skills[e.kind],e);}
    for(const r of Object.values(s.records))r.quizPending=['listen','spell'].some(mode=>r.skills[mode].pending);
    s.skillsVersion=2;
    return s;
  }
  const practiceDue = (s,words,mode,now=Date.now()) => words.filter(w=>{const a=skill(get(s,w.id),mode);return a.due!==null&&a.due<=now;}).sort((a,b)=>skill(get(s,a.id),mode).due-skill(get(s,b.id),mode).due);
  function skillLabel(r,mode){const a=skill(r,mode);return a.pending?'待补强':!a.attempts?'待检验':a.streak>=2?'已延迟复测':a.streak?'已复测1次':'已练习，待复测';}
  const ordered = (s, words) => s.settings.order === 'alphabet' ? [...words].sort((a, b) => a.word.localeCompare(b.word, 'en')) : words;
  function queue(s, words, mode, now = Date.now(), scope = 'all') {
    if (mode === 'review') return due(s, words, now).slice(0, 50).map(w => w.id);
    if (mode === 'learn') return ordered(s, words).filter(w => !get(s, w.id).seen).slice(0, Math.max(0, s.settings.goal - today(s, now).learned)).map(w => w.id);
    if (scope === 'due') return practiceDue(s, words, mode, now).slice(0, 10).map(w=>w.id);
    const pool = scope === 'starred' ? words.filter(w => get(s, w.id).starred) : scope === 'weakWords' ? words.filter(w => weak(get(s,w.id))) : scope === 'weak' ? words.filter(w => skill(get(s,w.id),mode).pending) : words;
    const seen = pool.filter(w => get(s, w.id).seen || skill(get(s,w.id),mode).attempts || skill(get(s,w.id),mode).pending);
    const priority = w => {const a=skill(get(s,w.id),mode);return a.due!==null&&a.due<=now?(a.pending?0:1):!a.attempts?2:3;};
    // Explicit collections include every selected word, including unstudied words.
    const candidates = scope === 'all' && seen.length ? seen : pool;
    return [...candidates].sort((a, b) => priority(a)-priority(b)||(skill(get(s,a.id),mode).last||0)-(skill(get(s,b.id),mode).last||0)).slice(0, 10).map(w => w.id);
  }
  const SCOPES = ['all','due','starred','weak','weakWords'];
  const sessionKey = (mode,scope='all') => mode + (['listen','spell'].includes(mode)&&scope!=='all'?':'+scope:'');
  const SESSION_KEYS = MODES.flatMap(mode => ['listen','spell'].includes(mode)?SCOPES.map(scope=>sessionKey(mode,scope)):[mode]);
  const sessions = s => [s.session, ...SESSION_KEYS.map(key => s.pausedSessions?.[key])].filter(Boolean);
  function start(s, words, mode, now = Date.now(), scope = 'all') {
    if (!MODES.includes(mode)) throw Error('未知学习模式');
    if (!SCOPES.includes(scope)) throw Error('未知练习范围');
    if (!['listen','spell'].includes(mode)) scope='all';
    const key=sessionKey(mode,scope);
    if (s.session && sessionKey(s.session.mode,s.session.scope) === key) return s.session;
    let target = s.pausedSessions?.[key];
    if (!target) {
      const ids = queue(s, words, mode, now, scope);
      if (!ids.length) return null;
      target = { id: `s${now}-${Math.random().toString(36).slice(2, 9)}`, mode, scope, ids, index: 0, revealed: false, feedback: null, correct: 0, created: now, hintUsed: false, letters: [] };
    }
    s.pausedSessions = { ...s.pausedSessions };
    if (s.session) s.pausedSessions[sessionKey(s.session.mode,s.session.scope)] = s.session;
    delete s.pausedSessions[key];
    s.session = target;
    return target;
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
    }
    r.updated = now; s.records[wordId] = r;
    const submitted = q.mode === 'spell' && typeof answer === 'string' ? { answer: answer.slice(0, 200) } : {};
    if(!isCard){const seen=r.exposureAt?.[q.mode];q.hintUsed=q.hintUsed===true||(Number.isFinite(seen)&&seen<=now&&now-seen<DAY);}
    const event={ id: eventId, wordId, kind: q.mode, at: now, day: dateKey(now), result, newWord, ...submitted, ...(!isCard?{evidenceVersion:2,hintUsed:q.hintUsed===true}:{}) };
    s.events.push(event);
    if(!isCard){r.skills={listen:{...skill(r,'listen')},spell:{...skill(r,'spell')}};applyPractice(r.skills[q.mode],event);r.quizPending=['listen','spell'].some(mode=>r.skills[mode].pending);}
    q.feedback = { result, due: isCard ? r.due : skill(r,q.mode).due, ...submitted };
    if(!isCard)expose(s,wordId,['listen','spell'],now);
    if (result === true || result === 'known') q.correct += 1;
    return true;
  }
  function next(s) { const q = s.session; if (!q?.feedback) return false; q.index += 1; q.letters = []; q.hintUsed = false; q.revealed = false; q.feedback = null; return true; }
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
    const allowed = new Set(words.map(w => w.id)), s = fresh();s.skillsVersion=raw.skillsVersion===2?2:undefined;
    if (raw.settings) {
      if ([10, 20, 30, 50].includes(raw.settings.goal)) s.settings.goal = raw.settings.goal;
      if (['recommended', 'alphabet'].includes(raw.settings.order)) s.settings.order = raw.settings.order;
      if ([0.8, 1, 1.2].includes(raw.settings.speed)) s.settings.speed = raw.settings.speed;
    }
    if (Object.keys(raw.records).length > words.length || raw.events.length > 200000) throw Error('记录数量超出支持范围');
    for (const [id, r] of Object.entries(raw.records)) {
      if (!allowed.has(id) || !r || !Number.isInteger(r.stage) || !finite(r.stage, 0, 6) || !Number.isInteger(r.seen) || !finite(r.seen, 0, 1e7) || !Number.isInteger(r.lapses) || !finite(r.lapses, 0, 1e7) || !finite(r.due, 0, 8640000000000000) || !finite(r.updated, 0, 8640000000000000)) throw Error('单词记录格式不正确');
      s.records[id] = { ...record(), seen: r.seen, stage: r.stage, lapses: r.lapses, due: r.due, updated: r.updated, firstSeen: typeof r.firstSeen === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.firstSeen) ? r.firstSeen : null, starred: r.starred === true, note: typeof r.note === 'string' ? r.note.slice(0, 1000) : '', quizPending: r.quizPending === true, legacyPending: r.legacyPending === true, exposureAt:Object.fromEntries(['listen','spell'].filter(mode=>finite(r.exposureAt?.[mode],0,8640000000000000)).map(mode=>[mode,r.exposureAt[mode]])) };
    }
    const ids = new Set();
    for (const e of raw.events) {
      if (!e || typeof e.id !== 'string' || e.id.length > 150 || !allowed.has(e.wordId) || !MODES.includes(e.kind) || (['listen','spell'].includes(e.kind)?typeof e.result!=='boolean':!['again','hard','known'].includes(e.result)) || !finite(e.at, 0, 8640000000000000) || !/^\d{4}-\d{2}-\d{2}$/.test(e.day) || ![true, false, 'again', 'hard', 'known'].includes(e.result)) throw Error('学习日志格式不正确');
      const submitted = e.kind === 'spell' && typeof e.answer === 'string' ? { answer: e.answer.slice(0, 200) } : {};
      if (!ids.has(e.id)) { ids.add(e.id); s.events.push({ id: e.id, wordId: e.wordId, kind: e.kind, at: e.at, day: e.day, result: e.result, newWord: e.newWord === true, ...submitted, ...(e.evidenceVersion===2&&typeof e.hintUsed==='boolean'?{evidenceVersion:2,hintUsed:e.hintUsed}:{}) }); }
    }
    rebuildSkills(s);
    function restoreSession(q) {
    if (q && typeof q.id === 'string' && q.id.length < 100 && MODES.includes(q.mode) && Array.isArray(q.ids) && q.ids.length > 0 && q.ids.length <= 100 && new Set(q.ids).size === q.ids.length && q.ids.every(id => allowed.has(id)) && Number.isInteger(q.index) && q.index >= 0 && q.index <= q.ids.length && finite(q.created, 0, 8640000000000000)) {
      const event = s.events.find(e => e.id === `${q.id}-${q.index}`);
      return { id: q.id, mode: q.mode, scope: ['listen','spell'].includes(q.mode)&&SCOPES.includes(q.scope)?q.scope:'all', ids: q.ids, index: q.index, hintUsed:q.hintUsed===true, letters:q.mode==='spell'&&Array.isArray(q.letters)?q.letters.slice(0,200).map(x=>typeof x==='string'&&/^[a-z]?$/i.test(x)?x:''):[], revealed: q.revealed === true, feedback: event ? { result: event.result, due: ['learn','review'].includes(q.mode)?get(s,event.wordId).due:skill(get(s,event.wordId),q.mode).due, ...(typeof event.answer === 'string' ? { answer: event.answer } : {}) } : null, correct: s.events.filter(e => e.id.startsWith(q.id + '-') && (e.result === true || e.result === 'known')).length, created: q.created };
    }
      return null;
    }
    for (const key of SESSION_KEYS) {
      const q = restoreSession(raw.pausedSessions?.[key]);
      if (q && sessionKey(q.mode,q.scope) === key) s.pausedSessions[key] = q;
    }
    s.session = restoreSession(raw.session);
    if (s.session) delete s.pausedSessions[sessionKey(s.session.mode,s.session.scope)];
    return s;
  }
  function merge(local, incoming, words) {
    const a = validate(local, words), b = validate(incoming, words);
    for (const [id, r] of Object.entries(b.records)) {const old=a.records[id],exposureAt=Object.fromEntries(['listen','spell'].filter(mode=>old?.exposureAt?.[mode]!==undefined||r.exposureAt?.[mode]!==undefined).map(mode=>[mode,Math.max(old?.exposureAt?.[mode]||0,r.exposureAt?.[mode]||0)]));if(!old||old.updated<r.updated)a.records[id]=r;a.records[id].exposureAt=exposureAt;a.records[id].legacyPending=old?.legacyPending===true||r.legacyPending===true;}
    const ids = new Set(a.events.map(e => e.id));
    for (const e of b.events) if (!ids.has(e.id)) { a.events.push(e); ids.add(e.id); }
    a.events.sort((a, b) => a.at - b.at); if (a.events.length > 200000) throw Error('合并后的记录过大');
    return rebuildSkills(a);
  }
  return { APP, VERSION, KEY, INTERVALS, DAY, expose, skill, skillLabel, practiceDue, fresh, record, get, dateKey, addDays, today, due, weak, mastery, queue, sessionKey, sessions, start, grade, next, normalizeAnswer, options, validate, merge };
});
