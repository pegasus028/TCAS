#!/usr/bin/env node
/* TCAS Quest data conversion (workstream D).
   Reads the old TCAS70 Launchpad content from src-ref/tcas70 and writes
   data/bank.js, data/mocks.js and data/words.js (SPEC §5).
   Run: node tools/convert.js            (from the repo root or anywhere)   */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const ctx = require(path.join(ROOT, 'src-ref/tcas70/_load.js'));

const MCQ = { gap: 1, cloze: 1, read: 1, choose: 1 };
const HUNT_BIG = ['rd-main', 'rd-purpose', 'rd-tone', 'rd-attitude', 'rd-org', 'rd-views', 'rv-attitude', 'ad-purpose', 'ad-technique', 'vs-title', 'rd-factop'];
const HUNT_DETAIL = ['rd-detail', 'rd-notexcept', 'rd-mention', 'rd-news', 'rv-evidence', 'ad-detail', 'ad-fineprint', 'ad-compare'];
const HUNT_INFER = ['rd-infer', 'rv-infer', 'rd-support', 'rd-conclude', 'rd-cause', 'rd-next'];
const HUNT_WORD = ['rd-expression', 'rd-reference', 'ad-vocab'];
const SLOT_MEAN_CLOZE = ['vc-colloc', 'vc-phrasal', 'vc-prep'];
const pre = (tag) => String(tag || '').split('-')[0];

function routeOf(tag, type) {
  const p = pre(tag);
  if (p === 'cv' || p === 'id' || p === 'dm') return 'SAFE';
  if (p === 'po') return 'LINK';
  if (['wf', 'vt', 'vp', 'vm', 'ac', 'lk', 'dt', 'pl', 'rc', 'nc', 'wo'].includes(p)) return 'SLOT';
  if (p === 'vc' && type === 'cloze') return 'SLOT';
  if (SLOT_MEAN_CLOZE.includes(tag) && type !== 'read') return 'SLOT';
  return 'HUNT';
}
function laneOf(route, tag, type) {
  const p = pre(tag);
  if (route === 'SAFE') return p === 'id' ? 'STICKER' : p === 'dm' ? 'SIGN' : 'BUBBLE';
  if (route === 'LINK') {
    if (tag === 'po-open' || tag === 'po-options') return 'LEADER';
    if (tag === 'po-ref' || tag === 'po-signal' || tag === 'po-given') return 'HOOKS';
    return 'PAIRS';
  }
  if (route === 'SLOT') {
    if (['wf', 'vt', 'vp', 'vm', 'ac'].includes(p)) return 'FORM';
    if (['lk', 'dt', 'pl', 'rc', 'nc'].includes(p)) return 'LINKWORD';
    if (p === 'wo') return 'ORDER';
    return 'MEAN';
  }
  // HUNT
  if (HUNT_BIG.includes(tag)) return 'BIG';
  if (HUNT_DETAIL.includes(tag) || p === 'wk') return 'DETAIL';
  if (HUNT_INFER.includes(tag)) return 'INFER';
  if (HUNT_WORD.includes(tag) || p === 'vc') return 'WORD';
  if (p === 'vs') return 'NUMBERS';
  return 'DETAIL';
}
function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
function groupKey(q) {
  const stim = q.passage || (q.lines && JSON.stringify(q.lines)) || (q.ad && JSON.stringify(q.ad)) ||
    (q.visual && JSON.stringify(q.visual)) || q.given || '';
  return stim ? 'g' + hash(stim) : '';
}
const KEEP = ['lines', 'passage', 'source', 'ad', 'visual', 'given', 'table', 'blank'];
function slim(q, route, lane, extra) {
  const o = Object.assign({ id: q.id, route, lane, tag: q.tag, level: q.level || '', type: q.type }, extra || {});
  KEEP.forEach(k => { if (q[k] !== undefined && q[k] !== '' && q[k] !== null) o[k] = q[k]; });
  o.stem = q.stem || '';
  o.options = q.options.slice();
  o.answer = q.answer;
  if (q.hint) o.hint = q.hint;
  o.why = q.why || '';
  const g = groupKey(q); if (g) o.g = g;
  return polish(o);
}

/* ------------------------------------------------------------- house style
   Applied to every bank and mock item (ids untouched):
   1. Satriwithaya is an all-girls school: male student characters get girls' names
      and the pronouns that refer to them become she/her. Adults (teachers, guides,
      customers, fathers, older brothers) keep theirs (protected phrases below).
   2. British spelling.
   3. Options printed shortest → longest (stable), answer index remapped. Numeric
      options and paragraph-order sequences keep their printed order.            */
const NAME_MAP = { Krit: 'Kanya', Pun: 'Kaew', Oat: 'Fon', Tee: 'Praew', Lukas: 'Lena' };
const STUDENT_NAMES = ['Krit', 'Pun', 'Oat', 'Tee', 'Lukas', 'Beam'];
const PROTECT = [
  'his wife', 'he can\'t even hear', 'he couldn\'t hear', 'keep his voice down',   // the customer (Praew's father)
  'his team',                                                                     // the football coach
  'he mentioned it to the M5/3',                                                  // T.Chris
  'He just means', 'so he needs'                                                  // Khun Somchai, the guide
];
const ADULT_ONLY = /older brother Kan\b/;                                        // pronouns there are Kan's
const SPELL = [
  [/\bcolo(r)(s|ed|ful|ing|ings)?\b/gi, m => m.replace(/olor/i, x => x[0] + 'olour'.slice(1))],
  [/\b(behavio|labo|flavo|humo|favo|neighbo|rumo|harbo|endeavo|vapo|odo|hono)r(s|ed|ing|ite|ites|hood|al|ally)?\b/gi, (m, st, suf) => st + 'ur' + (suf || '')],
  [/\bcounselor(s)?\b/gi, (m, pl) => m[0] + 'ounsellor' + (pl || '')],
  [/\bjudgment(s)?\b/g, (m, pl) => 'judgement' + (pl || '')],
  [/\btoward\b/g, 'towards'], [/\bToward\b/g, 'Towards'],
  [/\bgray\b/g, 'grey'], [/\bGray\b/g, 'Grey'],
  [/\bskeptical\b/g, 'sceptical'], [/\bSkeptical\b/g, 'Sceptical'],
  [/\btravel(er|ers|ed|ing)\b/g, (m, suf) => 'travell' + suf],
  [/\bcancel(ed|ing)\b/g, (m, suf) => 'cancell' + suf],
  [/\bfiber(s)?\b/g, (m, pl) => 'fibre' + (pl || '')],
  [/\bcubic meter(s)?\b/g, (m, pl) => 'cubic metre' + (pl || '')],
  [/\bliter(s)?\b/g, (m, pl) => 'litre' + (pl || '')],
  [/\bcenter(s|ed|ing)?\b/g, (m, suf) => suf === 'ed' ? 'centred' : suf === 'ing' ? 'centring' : 'centre' + (suf || '')], [/\bCenter\b/g, 'Centre'],
  [/(^\s*|[^r]\s)program(s)?\b/g, (m, pre, pl) => pre + 'programme' + (pl || '')],
  [/\bA <em>license<\/em>/g, 'A <em>licence</em>'], [/^license$/, 'licence'],
  [/\bpracticing\b/g, 'practising'],
  [/\b([A-Za-z]+?)iz(e|es|ed|ing|ation|ations|er|ers)\b/g, (m, st, suf) => {
    if (/^(s|pr|ma|sei|caps|bl|res|downs|overs|baize)$/i.test(st) || /^(size|prize|maize|seize)/i.test(m)) return m;
    if (m[0] === m[0].toUpperCase() && /^Organization/.test(m)) return m;        // proper names (World Health Organization)
    return st + 'is' + suf;
  }]
];
function textOnly(str, fn) { return String(str).split(/(<[^>]+>)/).map(part => part.charAt(0) === '<' ? part : fn(part)).join(''); }
function britishise(t) { SPELL.forEach(([re, rep]) => { t = t.replace(re, rep); }); return t; }
function girlise(t, swapPronouns) {
  Object.keys(NAME_MAP).forEach(n => { t = t.replace(new RegExp('\\b' + n + '\\b', 'g'), NAME_MAP[n]); });
  if (!swapPronouns) return t;
  const keep = [];
  PROTECT.forEach(ph => { t = t.split(ph).join('\u0001' + (keep.push(ph) - 1) + '\u0002'); });
  t = t.replace(/\b(he|He|him|Him|his|His|himself|Himself)\b/g, w => ({ he: 'she', He: 'She', him: 'her', Him: 'Her', his: 'her', His: 'Her', himself: 'herself', Himself: 'Herself' })[w]);
  t = t.replace(/\bmy son\b/g, 'my daughter').replace(/\bterrified son\b/g, 'terrified daughter');
  return t.replace(/\u0001(\d+)\u0002/g, (m, k) => keep[+k]);
}
function mapStrings(v, fn) {
  if (typeof v === 'string') return fn(v);
  if (Array.isArray(v)) return v.map(x => mapStrings(x, fn));
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { o[k] = mapStrings(v[k], fn); }); return o; }
  return v;
}
const TEXT_KEYS = ['lines', 'passage', 'source', 'ad', 'visual', 'given', 'table', 'stem', 'options', 'hint', 'why'];
const LOG = { names: [], spell: 0, sorted: [] };
function plain(s) { return String(s).replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, 'x'); }
function polish(o) {
  const blob = JSON.stringify(TEXT_KEYS.map(k => o[k]));
  const hasStudent = STUDENT_NAMES.some(n => new RegExp('\\b' + n + '\\b').test(blob));
  const swap = hasStudent && !ADULT_ONLY.test(blob);
  const before = JSON.stringify(o);
  TEXT_KEYS.forEach(k => {
    if (o[k] === undefined) return;
    o[k] = mapStrings(o[k], s => textOnly(s, t => britishise(hasStudent ? girlise(t, swap) : t)));
  });
  if (hasStudent && JSON.stringify(o) !== before) LOG.names.push(o.id);
  // options shortest → longest
  const opts = o.options;
  const fixedOrder = opts.every(x => /^\s*[\d.,]/.test(plain(x))) || opts.every(x => /^\s*([A-D]\s*[-–,]\s*){2,}[A-D]\s*$/.test(plain(x)) || /^Sentence [A-D]$/.test(plain(x)));
  if (!fixedOrder) {
    const idx = [0, 1, 2, 3].sort((a, b) => plain(opts[a]).length - plain(opts[b]).length || a - b);
    if (idx.some((v, k) => v !== k)) {
      o.options = idx.map(k => opts[k]);
      o.answer = idx.indexOf(o.answer);
      LOG.sorted.push(o.id);
    }
  }
  return o;
}
function validMcq(q) {
  return q && MCQ[q.type] && Array.isArray(q.options) && q.options.length === 4 &&
    Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4 && q.tag;
}
const errs = [];
const isP70 = (s) => /p70|predicted/i.test(s);

/* ------------------------------------------------------------- bank */
const bank = [], seen = {};
let skipped = 0;
ctx.TOPICS.forEach(t => t.levels.forEach(lv => {
  const pools = lv.subs.map(s => ({ items: s.items, tag: s.tag }));
  if (lv.check && lv.check.items) pools.push({ items: lv.check.items, tag: null });
  pools.forEach(pool => pool.items.forEach(q0 => {
    const q = Object.assign({}, q0, { tag: q0.tag || pool.tag });
    if (!validMcq(q)) { skipped++; return; }
    if (seen[q.id]) { skipped++; return; }
    if (isP70(q.id)) { errs.push('P70 id in bank ' + q.id); return; }
    seen[q.id] = 1;
    const route = routeOf(q.tag, q.type), lane = laneOf(route, q.tag, q.type);
    bank.push(slim(q, route, lane, { topic: t.id }));
  }));
}));

/* ------------------------------------------------------------- mocks */
const BLURB = ['Your starting point: a full 80-item paper at TCAS68 level that touches almost every skill, so each miss points to a route to work on.',
  'A full 80-item paper at TCAS69 level: longer reading options, C1 discourse markers, arithmetic on visuals and C1 vocabulary in context.'];
function routeForSection(code) {
  if (/^I-/.test(code)) return 'SAFE';
  if (/^II-/.test(code)) return 'HUNT';
  if (code === 'III-1') return 'SLOT';
  if (code === 'III-2') return 'LINK';
  return null;
}
const papers = ctx.MOCKS.map((m, mi) => {
  if (isP70(m.id) || isP70(m.name)) { errs.push('P70 mock found: ' + m.id); return null; }
  const pid = 'q-m' + (mi + 1);
  let n = 0;
  const sections = m.sections.filter(s => s.code !== 'T').map(s => {
    const route = routeForSection(s.code);
    if (!route) errs.push(pid + ' unknown section ' + s.code);
    return {
      code: s.code, part: s.part || '', title: s.title || s.code, instructions: s.instructions || '', route,
      items: s.items.map(q => {
        n++;
        if (!validMcq(q)) errs.push(pid + ' invalid item ' + q.id);
        const it = slim(q, route, laneOf(route, q.tag, q.type), { n });
        delete it.topic;
        return it;
      })
    };
  });
  const name = String(m.name || ('Mock ' + (mi + 1))).replace(/^Mock\s*(\d)/, 'Paper $1');
  return { id: pid, name, blurb: BLURB[mi] || m.blurb || '', minutes: 90, total: 100, sections };
}).filter(Boolean);

/* ------------------------------------------------------------- words */
const words = (ctx.LEXICON || []).map(r => Array.isArray(r)
  ? { w: r[0], pos: r[1], cefr: r[2], theme: r[3], meaning: r[4], thai: r[5], example: r[6] }
  : { w: r.w || r.word, pos: r.pos, cefr: r.cefr, theme: r.theme, meaning: r.meaning, thai: r.thai, example: r.example });
const themes = ctx.LEXICON_THEMES || {};

/* ------------------------------------------------------------- checks */
const count = (arr, f) => arr.reduce((a, x) => { const k = f(x); a[k] = (a[k] || 0) + 1; return a; }, {});
console.log('BANK items:', bank.length, '(skipped non-MCQ/dupes:', skipped + ')');
console.log(' by route:', count(bank, x => x.route));
console.log(' by route:lane:', count(bank, x => x.route + ':' + x.lane));
papers.forEach(p => {
  const items = [].concat(...p.sections.map(s => s.items));
  if (items.length !== 80) errs.push(p.id + ' has ' + items.length + ' items');
  items.forEach(i => {
    if (!i.route || !i.lane) errs.push(p.id + ' item without route/lane ' + i.id);
    if (!(i.answer >= 0 && i.answer < i.options.length)) errs.push(p.id + ' bad answer ' + i.id);
  });
  console.log(p.id, p.name, items.length, 'items', JSON.stringify(count(items, x => x.route)), JSON.stringify(count(items, x => x.route + ':' + x.lane)));
  const keys = count(items, x => x.answer); console.log('   answer positions', JSON.stringify(keys));
});
words.forEach(w => { if (!w.w || !w.meaning || !themes[w.theme]) errs.push('word problem ' + JSON.stringify(w).slice(0, 80)); });
console.log('House style: girls\' names/pronouns in', LOG.names.length, 'items; options re-sorted by length in', LOG.sorted.length, 'items');
if (process.env.SHOW) { console.log('names:', LOG.names.join(' ')); console.log('sorted:', LOG.sorted.join(' ')); }
console.log('WORDS:', words.length, 'themes:', Object.keys(themes).length, JSON.stringify(count(words, w => w.theme)));
const blob = JSON.stringify([bank, papers]);
if (/predicted tcas70|mock-p70|walkthrough-p70/i.test(blob)) errs.push('P70 text found');
bank.forEach(i => { if (!(i.answer >= 0 && i.answer < 4)) errs.push('bank bad answer ' + i.id); });

if (errs.length) { console.error('ERRORS:\n' + errs.join('\n')); process.exit(1); }

const head = '/* Generated by tools/convert.js from the TCAS70 Launchpad content — do not edit by hand.\n   Shared stimuli (dialogues, passages, ads, visuals) are stored once in X and copied back onto each item at load. */\n';
const STIM = ['lines', 'passage', 'source', 'ad', 'visual', 'given', 'table'];
function packItems(items, X) {
  return items.map(i => {
    const st = {}; let any = false;
    STIM.forEach(k => { if (i[k] !== undefined) { st[k] = i[k]; any = true; } });
    if (!any) return i;
    const key = 'x' + hash(JSON.stringify(st));
    X[key] = st;
    const o = {}; Object.keys(i).forEach(k => { if (!STIM.includes(k)) o[k] = i[k]; }); o.x = key;
    return o;
  });
}
const UNPACK = 'function(X,list){list.forEach(function(i){var s=X[i.x];if(s){for(var k in s)i[k]=s[k];}delete i.x;});return list;}';
const XB = {}, pb = packItems(bank, XB);
fs.writeFileSync(path.join(ROOT, 'data/bank.js'), head + 'window.BANK=(' + UNPACK + ')(' + JSON.stringify(XB) + ',' + JSON.stringify(pb) + ');\n');
const XM = {}, pp = papers.map(p => Object.assign({}, p, { sections: p.sections.map(s => Object.assign({}, s, { items: packItems(s.items, XM) })) }));
fs.writeFileSync(path.join(ROOT, 'data/mocks.js'), head + '(function(){var U=' + UNPACK + ',X=' + JSON.stringify(XM) + ',P=' + JSON.stringify(pp) +
  ';P.forEach(function(p){p.sections.forEach(function(s){U(X,s.items);});});window.QPAPERS=P;})();\n');
fs.writeFileSync(path.join(ROOT, 'data/words.js'), head + 'window.WORDS=' + JSON.stringify(words) + ';\nwindow.WORD_THEMES=' + JSON.stringify(themes) + ';\n');
['bank', 'mocks', 'words'].forEach(f => console.log('wrote data/' + f + '.js', (fs.statSync(path.join(ROOT, 'data/' + f + '.js')).size / 1024).toFixed(0) + ' KB'));
console.log('OK: all checks passed');
