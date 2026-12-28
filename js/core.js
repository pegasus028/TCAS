/* ===========================================================================
   TCAS QUEST — core.js  (owner A)
   Global runtime: router, user + progress, the save rule, stars, cards,
   traps, signals, toasts, sound switches, top bar, DOM helpers.
   Every other script talks to the app through window.Q (SPEC §2).
   =========================================================================== */
(function () {
  'use strict';

  var Q = window.Q = window.Q || {};
  Q.views = Q.views || {};
  Q.version = '20261229a';
  Q.EXAM_AT = Date.parse('2027-03-14T04:00:00Z');   /* Sun 14 Mar 2027 11:00 Bangkok */

  var BKK = 7 * 3600e3;
  var GUEST_KEY = 'tq.guest.progress';
  var PREFS_KEY = 'tq.prefs';

  /* ------------------------------------------------------------ helpers */
  Q.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  Q.el = function (tag, attrs, children) {
    var n = document.createElement(tag || 'div');
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class' || k === 'className') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.keys(v).forEach(function (s) { if (s.slice(0, 2) === '--') n.style.setProperty(s, v[s]); else n.style[s] = v[s]; });
      else if (k === 'dataset' && typeof v === 'object') Object.keys(v).forEach(function (s) { n.dataset[s] = v[s]; });
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) n.setAttribute(k, '');
      else n.setAttribute(k, v);
    });
    add(n, children);
    return n;
  };
  function add(n, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(n, x); }); return; }
    n.appendChild(c && c.nodeType ? c : document.createTextNode(String(c)));
  }
  Q.today = function (ms) { return new Date((ms == null ? Date.now() : ms) + BKK).toISOString().slice(0, 10); };
  Q.quest = function () { return window.QUEST || {}; };
  Q.clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };
  function num(x) { x = Number(x); return isFinite(x) ? x : 0; }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function arr(x) { return Array.isArray(x) ? x : []; }

  /* Countdown parts for any time (ms). Used by HQ, login and tests. */
  Q.countdown = function (now) {
    var d = Q.EXAM_AT - (now == null ? Date.now() : now);
    if (d <= 0) return { done: true, days: 0, hrs: 0, min: 0, sec: 0, ms: 0 };
    var s = Math.floor(d / 1000);
    return { done: false, days: Math.floor(s / 86400), hrs: Math.floor(s % 86400 / 3600), min: Math.floor(s % 3600 / 60), sec: s % 60, ms: d };
  };

  /* --------------------------------------------------------- quest state */
  function blankQuest() {
    return {
      v: 1, started: new Date().toISOString(), lastDay: '', streak: 0, stars: 0, xp: 0,
      missions: {}, labs: {}, cards: {}, traps: {}, laneStats: {}, daily: {}, mocks: {},
      sorter: { best: 0 }, locker: { own: [], wear: [] }, awarded: {},
      prefs: { hideCountdown: 0, music: 0, sfx: 1 }
    };
  }
  Q.blankQuest = blankQuest;
  /* Fill missing keys, never overwrite what is there. Repairs wrong types. */
  function ensureQuest(P) {
    var b = blankQuest();
    if (!P.quest || typeof P.quest !== 'object' || Array.isArray(P.quest)) P.quest = {};
    var S = P.quest;
    Object.keys(b).forEach(function (k) {
      var bv = b[k], sv = S[k];
      if (sv == null) { S[k] = bv; return; }
      if (typeof bv === 'number' && typeof sv !== 'number') S[k] = num(sv);
      else if (bv && typeof bv === 'object' && !Array.isArray(bv) && (typeof sv !== 'object' || Array.isArray(sv))) S[k] = bv;
    });
    if (!Array.isArray(S.locker.own)) S.locker.own = [];
    if (!Array.isArray(S.locker.wear)) S.locker.wear = [];
    Object.keys(b.prefs).forEach(function (k) { if (S.prefs[k] == null) S.prefs[k] = b.prefs[k]; });
    if (S.sorter.best == null) S.sorter.best = 0;
    return S;
  }
  function ensureStats(P) {
    if (!P.stats || typeof P.stats !== 'object') P.stats = { seen: 0, correct: 0, byTag: {} };
    P.stats.seen = num(P.stats.seen);
    P.stats.correct = num(P.stats.correct);
    if (!P.stats.byTag || typeof P.stats.byTag !== 'object') P.stats.byTag = {};
  }
  Q.ensure = function (P) { ensureStats(P); ensureQuest(P); return P; };

  Object.defineProperty(Q, 'S', {
    configurable: true,
    get: function () { return Q.P ? Q.P.quest : null; }
  });

  /* Merge two quest objects into `into` (local copy, mutated in place so
     views holding a reference keep working). Max of counters, union of
     sets, max stars per mission. */
  function mergeQuest(server, into) {
    server = obj(server);
    var a = server, b = into;
    ['stars', 'xp', 'streak'].forEach(function (k) { b[k] = Math.max(num(a[k]), num(b[k])); });
    if (a.lastDay && String(a.lastDay) > String(b.lastDay || '')) b.lastDay = a.lastDay;
    if (a.started && (!b.started || String(a.started) < String(b.started))) b.started = a.started;
    var am = obj(a.missions);
    Object.keys(am).forEach(function (id) {
      var x = obj(am[id]), y = b.missions[id] || (b.missions[id] = {});
      Object.keys(x).forEach(function (k) { y[k] = Math.max(num(x[k]), num(y[k])); });
    });
    var al = obj(a.labs);
    Object.keys(al).forEach(function (id) {
      var x = obj(al[id]), y = b.labs[id] || (b.labs[id] = {});
      var seen = arr(y.seen).slice();
      arr(x.seen).forEach(function (s) { if (seen.indexOf(s) < 0) seen.push(s); });
      y.seen = seen;
      if (x.solved) y.solved = 1;
    });
    var ac = obj(a.cards);
    Object.keys(ac).forEach(function (id) { if (!b.cards[id] || String(ac[id]) < String(b.cards[id])) b.cards[id] = ac[id]; });
    var at = obj(a.traps);
    Object.keys(at).forEach(function (id) { if (!b.traps[id]) b.traps[id] = at[id]; });
    var ls = obj(a.laneStats);
    Object.keys(ls).forEach(function (k) {
      var x = obj(ls[k]), y = b.laneStats[k] || (b.laneStats[k] = { a: 0, c: 0 });
      y.a = Math.max(num(x.a), num(y.a)); y.c = Math.max(num(x.c), num(y.c));
    });
    var ad = obj(a.daily);
    Object.keys(ad).forEach(function (k) { b.daily[k] = b.daily[k] == null ? ad[k] : Math.max(num(ad[k]), num(b.daily[k])); });
    var amk = obj(a.mocks);
    Object.keys(amk).forEach(function (k) {
      var x = obj(amk[k]), y = b.mocks[k];
      if (!y) { b.mocks[k] = x; return; }
      var best = Math.max(num(x.best), num(y.best));
      if (String(x.at || '') > String(y.at || '')) { y.last = x.last; y.at = x.at; }
      y.best = best;
    });
    b.sorter.best = Math.max(num(obj(a.sorter).best), num(b.sorter.best));
    var own = b.locker.own;
    arr(obj(a.locker).own).forEach(function (x) { if (own.indexOf(x) < 0) own.push(x); });
    var aw = obj(a.awarded);
    Object.keys(aw).forEach(function (k) { b.awarded[k] = 1; });
    /* keys only the other device knows about */
    Object.keys(a).forEach(function (k) { if (b[k] == null) b[k] = a[k]; });
    return b;
  }
  Q._mergeQuest = mergeQuest;

  /* ------------------------------------------------------------- saving */
  var serverSeen = 0;            /* seen of the last progress the server holds */
  var delta = { seen: 0, correct: 0, byTag: {} };   /* answers not yet accepted */
  var saveTimer = null, saving = false, again = false;
  var lastResult = null;

  function persistLocal() {
    if (!Q.P || !Q.user) return;
    if (Q.user.guest) { try { localStorage.setItem(GUEST_KEY, JSON.stringify(Q.P)); } catch (e) {} }
    else if (window.API && API.cacheProgress) API.cacheProgress(Q.P);
  }

  Q.save = function (reason, immediate) {
    if (!Q.P || !Q.user) return;
    persistLocal();
    if (Q.user.guest || !window.API) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(doSave, immediate ? 0 : 2000);
  };
  Q.flush = function () { clearTimeout(saveTimer); return doSave(); };

  function adoptServer(server) {
    /* Server copy is newer (another device or the TCAS70 Launchpad).
       Take it, re-add our unsent answers on top, re-attach our quest. */
    var P = Q.P, S = P.quest;
    var sp = Q.clone(server) || {};
    ensureStats(sp);
    var mergedQuest = mergeQuest(sp.quest, S);
    sp.stats.seen = num(sp.stats.seen) + delta.seen;
    sp.stats.correct = num(sp.stats.correct) + delta.correct;
    Object.keys(delta.byTag).forEach(function (t) {
      var d = delta.byTag[t], x = sp.stats.byTag[t] || (sp.stats.byTag[t] = { a: 0, c: 0 });
      x.a = num(x.a) + d.a; x.c = num(x.c) + d.c;
    });
    Object.keys(P).forEach(function (k) { if (!(k in sp)) delete P[k]; });
    Object.keys(sp).forEach(function (k) { if (k !== 'quest') P[k] = sp[k]; });
    P.quest = mergedQuest;
    if (Q.user && Q.user.id) P.studentId = P.studentId || Q.user.id;
  }

  function doSave(retrying) {
    if (!Q.P || !Q.user || Q.user.guest || !window.API) return Promise.resolve(null);
    if (saving) { again = true; return Promise.resolve(null); }
    if (API.retryCloud) API.retryCloud();
    saving = true;
    var P = Q.P;
    ensureStats(P);
    P.stats.seen = Math.max(num(P.stats.seen), serverSeen);
    var sent = { seen: delta.seen, correct: delta.correct, byTag: Q.clone(delta.byTag), seenAt: P.stats.seen };
    var p;
    try { p = API.save(P); } catch (e) { p = Promise.reject(e); }
    return p.then(function (r) {
      lastResult = r;
      var real = r && r.ok && (r._cloud || !API.url);
      if (r && r.assignment) P.assignment = r.assignment;
      if (real && r.kept === 'server' && r.progress) {
        serverSeen = num(r.progress.stats && r.progress.stats.seen);
        adoptServer(r.progress);
        persistLocal();
        saving = false;
        if (!retrying) return doSave(true);
        again = false;
        return r;
      }
      if (real) {
        serverSeen = Math.max(serverSeen, sent.seenAt);
        delta.seen -= sent.seen; delta.correct -= sent.correct;
        Object.keys(sent.byTag).forEach(function (t) {
          var d = delta.byTag[t]; if (!d) return;
          d.a -= sent.byTag[t].a; d.c -= sent.byTag[t].c;
          if (d.a <= 0 && d.c <= 0) delete delta.byTag[t];
        });
        Q.syncState = 'saved';
      } else if (r && r.auth === false) {
        Q.syncState = 'auth';
        Q.toast('Please sign in again so your teacher sees your progress.', 'bad');
      } else {
        Q.syncState = 'offline';
      }
      updateSync();
      return r;
    }).catch(function () {
      Q.syncState = 'offline'; updateSync(); return null;
    }).then(function (r) {
      saving = false;
      if (again) { again = false; Q.save('again'); }
      return r;
    });
  }
  Q._saveState = function () { return { serverSeen: serverSeen, delta: Q.clone(delta), saving: saving, last: lastResult }; };

  window.addEventListener('pagehide', function () {
    persistLocal();
    if (Q.P && Q.user && !Q.user.guest && window.API && API.flushBeacon) {
      Q.P.stats.seen = Math.max(num(Q.P.stats.seen), serverSeen);
      API.flushBeacon(Q.P);
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') persistLocal();
  });
  window.addEventListener('online', function () {
    if (window.API && API.retryCloud) API.retryCloud(true);
    Q.save('online', true);
  });

  /* ---------------------------------------------------------- activity */
  function touchDay() {
    var S = Q.S; if (!S) return;
    var t = Q.today();
    if (S.lastDay === t) return;
    var y = Q.today(Date.now() - 86400e3);
    S.streak = S.lastDay === y ? num(S.streak) + 1 : 1;
    S.lastDay = t;
  }
  Q.touchDay = touchDay;

  Q.recordAnswer = function (a) {
    if (!Q.P || !a) return null;
    var P = Q.P, S = Q.S;
    ensureStats(P);
    var ok = !!a.correct, tag = a.tag || 'untagged';
    P.stats.seen++; delta.seen++;
    if (ok) { P.stats.correct++; delta.correct++; }
    var bt = P.stats.byTag[tag] || (P.stats.byTag[tag] = { a: 0, c: 0 });
    bt.a = num(bt.a) + 1; if (ok) bt.c = num(bt.c) + 1;
    var dt = delta.byTag[tag] || (delta.byTag[tag] = { a: 0, c: 0 });
    dt.a++; if (ok) dt.c++;
    if (a.route) {
      var lk = String(a.route).toUpperCase() + ':' + String(a.lane || '-').toUpperCase();
      var l = S.laneStats[lk] || (S.laneStats[lk] = { a: 0, c: 0 });
      l.a++; if (ok) l.c++;
    }
    touchDay();
    var row = {
      ts: new Date().toISOString(), studentId: (Q.user && Q.user.id) || P.studentId || '',
      itemId: String(a.itemId || ''), topic: a.topic || (a.route ? 'quest-' + String(a.route).toLowerCase() : 'quest'),
      level: a.level || a.missionId || '', type: a.type || '', tag: tag, cefr: a.cefr || '',
      correct: ok ? 1 : 0, ms: Math.round(num(a.ms)),
      given: a.given == null ? '' : String(a.given), expected: a.expected == null ? '' : String(a.expected),
      mode: a.mode || 'quest', route: a.route || '', lane: a.lane || ''
    };
    if (Q.user && !Q.user.guest && window.API) API.enqueue([row]);
    Q.save('answer');
    return row;
  };

  Q.recordMock = function (r) {
    if (!Q.P || !r || !r.paperId) return null;
    var S = Q.S, m = S.mocks[r.paperId] || (S.mocks[r.paperId] = { best: 0, last: 0, at: '' });
    var pct = num(r.pct);
    m.best = Math.max(num(m.best), pct); m.last = pct; m.at = new Date().toISOString();
    if (r.routes) m.routes = r.routes;
    touchDay();
    var row = {
      kind: 'mock', ts: m.at, studentId: (Q.user && Q.user.id) || '', mockId: r.paperId,
      marks: num(r.marks), total: num(r.total), pct: pct, durationSec: Math.round(num(r.durationSec)),
      sections: r.sections || {}
    };
    if (Q.user && !Q.user.guest && window.API) API.enqueue([row]);
    Q.save('mock', true);
    return row;
  };

  /* ---------------------------------------------------------- rewards */
  Q.ranks = function () {
    var r = arr(Q.quest().ranks).filter(function (x) { return x && x.title; }).slice();
    if (!r.length) r = [{ min: 0, title: 'Rookie' }];
    r.sort(function (x, y) { return num(x.min) - num(y.min); });
    return r;
  };
  Q.rank = function (xp) {
    xp = xp == null ? num(Q.S && Q.S.xp) : num(xp);
    var r = Q.ranks(), i = 0;
    r.forEach(function (x, k) { if (xp >= num(x.min)) i = k; });
    var cur = r[i], next = r[i + 1] || null;
    var pct = next ? Math.max(0, Math.min(1, (xp - num(cur.min)) / Math.max(1, num(next.min) - num(cur.min)))) : 1;
    return { index: i, title: cur.title, min: num(cur.min), next: next, pct: pct, xp: xp };
  };

  Q.award = function (stars, reason, key) {
    var S = Q.S; if (!S) return false;
    stars = Math.round(num(stars));
    if (key) { if (S.awarded[key]) return false; S.awarded[key] = 1; }
    if (stars <= 0) { Q.save('award'); return true; }
    var before = Q.rank().title;
    S.stars = num(S.stars) + stars; S.xp = num(S.xp) + stars;
    touchDay();
    Q.toast('+' + stars + ' ★' + (reason ? '  ' + reason : ''), 'star');
    Q.sfx('star');
    var after = Q.rank().title;
    if (after !== before) setTimeout(function () { Q.toast('New rank: ' + after, 'good'); Q.sfx('card'); }, 900);
    updateTop();
    Q.save('award');
    return true;
  };
  Q.spend = function (stars) {
    var S = Q.S; if (!S || num(S.stars) < stars) return false;
    S.stars = num(S.stars) - stars; updateTop(); Q.save('spend'); return true;
  };

  Q.mission = function (id) { return obj(Q.quest().missions)[id] || null; };
  Q.district = function (id) {
    return arr(Q.quest().districts).filter(function (d) { return d && d.id === id; })[0] || null;
  };
  Q.isMissionDone = function (id) { var m = Q.S && Q.S.missions[id]; return !!(m && m.practice); };

  Q.missionDone = function (missionId, part, stars) {
    var S = Q.S; if (!S || !missionId) return;
    var m = S.missions[missionId] || (S.missions[missionId] = {});
    if (part) m[part] = 1;
    if (stars != null) {
      m.stars = Math.max(num(m.stars), num(stars));
      if (part === 'practice') m.best = Math.max(num(m.best), num(stars));
    }
    touchDay();
    if (part === 'practice') {
      var def = Q.mission(missionId);
      if (def && def.card) Q.giveCard(def.card);
    }
    Q.save('mission');
    updateTop();
  };

  Q.giveCard = function (cardId) {
    var S = Q.S; if (!S || !cardId || S.cards[cardId]) return false;
    S.cards[cardId] = Q.today();
    var c = obj(Q.quest().cards)[cardId];
    Q.toast('🃏 New review card: ' + ((c && c.title) || cardId), 'good');
    Q.sfx('card');
    Q.save('card');
    return true;
  };

  Q.addTrap = function (t) {
    var S = Q.S; if (!S || !t || !t.itemId) return;
    var old = S.traps[t.itemId] || {};
    S.traps[t.itemId] = {
      route: t.route || old.route || '', lane: t.lane || old.lane || '', tag: t.tag || old.tag || '',
      step: t.step || old.step || '', at: t.at || new Date().toISOString()
    };
    var ids = Object.keys(S.traps);
    if (ids.length > 150) {
      ids.sort(function (x, y) { return String(S.traps[x].at).localeCompare(String(S.traps[y].at)); });
      ids.slice(0, ids.length - 150).forEach(function (id) { delete S.traps[id]; });
    }
    Q.save('trap');
  };
  Q.removeTrap = function (id) { if (Q.S && Q.S.traps[id]) { delete Q.S.traps[id]; Q.save('trap'); } };

  /* District signal 0..100. 'briefing' = Route Sorter; 'exam' = best paper. */
  Q.signal = function (districtId) {
    var S = Q.S; if (!S) return 0;
    if (districtId === 'briefing') {
      var n = arr(Q.quest().sorter).length || 12;
      return Math.round(Math.min(1, num(S.sorter.best) / n) * 100);
    }
    var d = Q.district(districtId);
    var ms = d ? arr(d.missions) : [];
    if (districtId === 'exam' && !ms.length) {
      var best = 0;
      Object.keys(S.mocks).forEach(function (k) { best = Math.max(best, num(S.mocks[k].best)); });
      return Math.round(Math.min(100, best));
    }
    if (!ms.length) return 0;
    var parts = 0;
    ms.forEach(function (id) {
      var m = S.missions[id] || {};
      ['story', 'learn', 'lab', 'practice'].forEach(function (p) { if (m[p]) parts++; });
    });
    return Math.round(parts / (ms.length * 4) * 100);
  };
  Q.signals = function () {
    var o = {};
    ['link', 'safe', 'slot', 'hunt', 'exam'].forEach(function (id) { o[id] = Q.signal(id); });
    return o;
  };

  /* The next recommended step on the path. */
  Q.PATH = ['link', 'safe', 'slot', 'hunt'];
  Q.nextStep = function () {
    var S = Q.S;
    if (!S || !(num(S.sorter.best) > 0 || S.awarded.briefing)) return { hash: '#briefing', label: 'Start the Briefing', sub: 'Chapter 0 · the exam map and the master tree' };
    for (var i = 0; i < Q.PATH.length; i++) {
      var d = Q.district(Q.PATH[i]);
      var ms = d ? arr(d.missions) : [];
      for (var j = 0; j < ms.length; j++) {
        if (!Q.isMissionDone(ms[j])) {
          var m = Q.mission(ms[j]) || {};
          return { hash: '#mission/' + ms[j], label: m.title || 'Next mission', sub: (d.name || '') + (d.route ? ' · ' + d.route : ''), district: d.id };
        }
      }
    }
    return { hash: '#exam', label: 'Sit a paper in the Exam Hall', sub: '80 items · 90 minutes · goal 80+' };
  };

  /* ------------------------------------------------------------- toasts */
  Q.toast = function (text, kind) {
    var box = document.getElementById('toasts');
    if (!box) return;
    var t = Q.el('div', { class: 'toast toast-' + (kind || 'info'), role: 'status' }, text);
    box.appendChild(t);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    requestAnimationFrame(function () { t.classList.add('in'); });
    setTimeout(function () { t.classList.remove('in'); t.classList.add('out'); }, 2800);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3300);
  };

  /* -------------------------------------------------------------- sound */
  function prefs() {
    if (Q.S) return Q.S.prefs;
    try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || { music: 0, sfx: 1 }; } catch (e) { return { music: 0, sfx: 1 }; }
  }
  function storePrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify({ music: prefs().music ? 1 : 0, sfx: prefs().sfx ? 1 : 0 })); } catch (e) {} }
  Q.sfx = function (name) {
    if (!prefs().sfx) return;
    try { if (window.QAudio) QAudio.sfx(name); } catch (e) {}
  };
  Q.music = function (on) {
    if (on == null) return !!prefs().music;
    prefs().music = on ? 1 : 0;
    storePrefs();
    try { if (window.QAudio) QAudio.music(!!on); } catch (e) {}
    if (Q.S) Q.save('prefs');
    updateTop();
    return !!on;
  };
  Q.setSfx = function (on) {
    prefs().sfx = on ? 1 : 0;
    storePrefs();
    if (Q.S) Q.save('prefs');
    updateTop();
    if (on) Q.sfx('tap');
  };
  /* Music never starts before the student taps something. */
  function firstGesture() {
    document.removeEventListener('pointerdown', firstGesture, true);
    document.removeEventListener('keydown', firstGesture, true);
    try { if (window.QAudio) { QAudio.unlock(); if (prefs().music) QAudio.music(true); } } catch (e) {}
  }
  document.addEventListener('pointerdown', firstGesture, true);
  document.addEventListener('keydown', firstGesture, true);

  /* ------------------------------------------------------------ top bar */
  var MENU = [
    ['#hq', '🏙️', 'HQ'], ['#briefing', '🗺️', 'Briefing'], ['#daily', '📡', 'Daily Signal'],
    ['#exam', '🏛️', 'Exam Hall'], ['#vocab', '🔐', 'Vocab Vault'], ['#cards', '🃏', 'Review Cards'],
    ['#traps', '🪤', 'My Traps'], ['#locker', '🎒', 'Locker']
  ];
  var top = {};
  function buildTop() {
    var bar = document.getElementById('topbar');
    if (!bar || bar.dataset.built) return;
    bar.dataset.built = '1';
    bar.innerHTML = '';
    top.logo = Q.el('a', { class: 'tb-logo', href: '#hq', 'aria-label': 'TCAS Quest home' }, [
      Q.el('span', { class: 'tb-mark', 'aria-hidden': 'true' }, '◆'),
      Q.el('span', { class: 'tb-name' }, ['TCAS ', Q.el('b', {}, 'Quest')])
    ]);
    top.stars = Q.el('a', { class: 'chip chip-stars', href: '#locker', title: 'Stars to spend in your Locker' });
    top.rank = Q.el('span', { class: 'chip chip-rank', title: 'Your rank' });
    top.streak = Q.el('span', { class: 'chip chip-streak', title: 'Days in a row' });
    top.sync = Q.el('span', { class: 'sync-dot', title: '' });
    top.music = Q.el('button', { class: 'tb-btn', type: 'button', 'aria-label': 'Music', title: 'Music', onclick: function () { Q.music(!Q.music()); } }, '♪');
    top.sfxb = Q.el('button', { class: 'tb-btn', type: 'button', 'aria-label': 'Sound effects', title: 'Sound effects', onclick: function () { Q.setSfx(!prefs().sfx); } }, '🔔');
    top.menuBtn = Q.el('button', { class: 'tb-btn tb-menu', type: 'button', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-haspopup': 'true',
      onclick: function (e) { e.stopPropagation(); toggleMenu(); } }, [Q.el('span', { class: 'burger', 'aria-hidden': 'true' }, [Q.el('i'), Q.el('i'), Q.el('i')])]);
    top.menu = Q.el('nav', { class: 'tb-dropdown', hidden: true, 'aria-label': 'Main menu' });
    MENU.forEach(function (m) {
      top.menu.appendChild(Q.el('a', { href: m[0], class: 'tb-item', onclick: function () { toggleMenu(false); } }, [Q.el('span', { class: 'ico' }, m[1]), m[2]]));
    });
    top.who = Q.el('div', { class: 'tb-who' });
    top.menu.appendChild(top.who);
    top.menu.appendChild(Q.el('button', { type: 'button', class: 'tb-item tb-out', onclick: function () { toggleMenu(false); Q.signOut(); } }, [Q.el('span', { class: 'ico' }, '↩'), 'Sign out']));
    bar.appendChild(top.logo);
    bar.appendChild(Q.el('div', { class: 'tb-right' }, [top.stars, top.rank, top.streak, top.sync, top.music, top.sfxb, top.menuBtn]));
    bar.appendChild(top.menu);
    document.addEventListener('click', function (e) { if (top.menu && !top.menu.hidden && !top.menu.contains(e.target)) toggleMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggleMenu(false); });
  }
  function toggleMenu(open) {
    if (!top.menu) return;
    if (open == null) open = top.menu.hidden;
    top.menu.hidden = !open;
    top.menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) Q.sfx('tap');
  }
  function updateSync() {
    if (!top.sync) return;
    var s = Q.user && Q.user.guest ? 'guest' : (Q.syncState || 'idle');
    top.sync.className = 'sync-dot sync-' + s;
    top.sync.title = { guest: 'Guest: saved on this device only', saved: 'Saved to class server', offline: 'Offline: saved on this device, will send later', auth: 'Sign in again to save to class', idle: 'Ready' }[s] || '';
  }
  function updateTop() {
    var bar = document.getElementById('topbar');
    if (!bar) return;
    if (!Q.user) { bar.hidden = true; return; }
    buildTop();
    bar.hidden = false;
    var S = Q.S || {};
    top.stars.textContent = '★ ' + num(S.stars);
    top.rank.textContent = Q.rank().title;
    top.streak.textContent = '🔥 ' + num(S.streak);
    top.streak.hidden = !num(S.streak);
    var p = prefs();
    top.music.classList.toggle('on', !!p.music); top.music.setAttribute('aria-pressed', p.music ? 'true' : 'false');
    top.sfxb.classList.toggle('on', !!p.sfx); top.sfxb.setAttribute('aria-pressed', p.sfx ? 'true' : 'false');
    top.sfxb.textContent = p.sfx ? '🔔' : '🔕';
    top.who.textContent = (Q.user.guest ? 'Guest · saved on this device only' : 'Signed in as ' + (Q.user.name || Q.user.id));
    var h = (location.hash || '#hq').split('/')[0];
    Array.prototype.forEach.call(top.menu.querySelectorAll('a'), function (a) { a.classList.toggle('active', a.getAttribute('href') === h); });
    updateSync();
  }
  Q.updateTop = updateTop;

  /* -------------------------------------------------------------- theme */
  Q.theme = function (name) {
    document.body.classList.remove('theme-dusk', 'theme-paper');
    document.body.classList.add('theme-' + (name === 'paper' ? 'paper' : 'dusk'));
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', name === 'paper' ? '#f6f4ef' : '#0b1526');
    document.documentElement.style.background = name === 'paper' ? '#f6f4ef' : '#0b1526';
  };

  /* ------------------------------------------------------------- router */
  var current = null, currentName = '';
  Q.go = function (hash) {
    hash = hash || '#hq';
    if (hash.charAt(0) !== '#') hash = '#' + hash;
    if (location.hash === hash) route(); else location.hash = hash;
  };
  Q.route = function () { var h = (location.hash || '').replace(/^#/, ''); var p = h.split('/'); return { name: p[0] || '', arg: p.slice(1).join('/'), parts: p.slice(1) }; };
  function route() {
    var r = Q.route();
    var name = r.name;
    if (!Q.user && name !== 'login') { if (location.hash !== '#login') { location.replace('#login'); } name = 'login'; r = { name: 'login', arg: '', parts: [] }; }
    if (Q.user && (name === 'login' || !name)) { location.replace('#hq'); name = 'hq'; r = { name: 'hq', arg: '', parts: [] }; }
    var host = document.getElementById('view');
    if (!host) return;
    if (current && current.unmount) { try { current.unmount(); } catch (e) { console.warn('unmount', currentName, e); } }
    current = null;
    host.innerHTML = '';
    host.className = 'view view-' + name;
    var v = Q.views[name];
    if (!v) v = missingView(name);
    Q.theme(v.theme || (name === 'login' || name === 'hq' ? 'dusk' : 'paper'));
    currentName = name; current = v;
    try { v.mount(host, r.parts.length ? (r.parts.length === 1 ? r.parts[0] : r.parts) : null, r); }
    catch (e) {
      console.error('view ' + name + ' failed', e);
      host.innerHTML = '';
      host.appendChild(Q.el('div', { class: 'wrap pad' }, [
        Q.el('div', { class: 'card empty-card' }, [Q.el('h2', {}, 'Something went wrong here'), Q.el('p', {}, 'This screen could not open. Your progress is safe.'),
          Q.el('a', { class: 'btn btn-gold', href: '#hq' }, 'Back to HQ')])
      ]));
    }
    window.scrollTo(0, 0);
    updateTop();
    document.body.dataset.view = name;
  }
  function missingView(name) {
    var labels = { district: 'This district', mission: 'This mission', practice: 'Practice', daily: 'Daily Signal', exam: 'The Exam Hall', vocab: 'The Vocab Vault' };
    return {
      theme: 'paper',
      mount: function (el) {
        el.appendChild(Q.el('div', { class: 'wrap pad' }, [Q.el('div', { class: 'card empty-card' }, [
          Q.el('div', { class: 'empty-ico' }, '🚧'),
          Q.el('h2', {}, (labels[name] || 'This page') + ' is still opening'),
          Q.el('p', {}, 'Refresh in a moment. Everything you have done is saved.'),
          Q.el('a', { class: 'btn btn-gold', href: '#hq' }, 'Back to HQ')
        ])]));
      }
    };
  }
  Q.rerender = route;
  window.addEventListener('hashchange', route);

  /* ------------------------------------------------------ sign in / out */
  function enter(user, P, fromServer) {
    Q.user = user;
    Q.P = Q.ensure(P || (window.API ? API.blankProgress(user.id, user.name) : { studentId: user.id, displayName: user.name }));
    if (!Q.P.studentId) Q.P.studentId = user.id;
    serverSeen = fromServer ? num(Q.P.stats.seen) : serverSeen;
    delta = { seen: 0, correct: 0, byTag: {} };
    /* carry sound switches chosen on the login screen */
    try {
      var lp = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (lp && Q.S.prefs.music == null) Q.S.prefs.music = lp.music;
    } catch (e) {}
    persistLocal();
    updateTop();
  }
  Q.enterGuest = function () {
    var P = null;
    try { P = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null'); } catch (e) {}
    if (!P || typeof P !== 'object') P = window.API ? API.blankProgress('guest', 'Guest') : { studentId: 'guest', displayName: 'Guest' };
    enter({ id: 'guest', name: 'Guest', guest: true }, P, false);
  };
  Q.signIn = function (id, pw) {
    if (!window.API) return Promise.resolve({ ok: false, error: 'The app did not load fully. Refresh the page.' });
    return API.login(id, pw).then(function (r) { return afterAuth(r); });
  };
  Q.register = function (id, pw, name) {
    if (!window.API) return Promise.resolve({ ok: false, error: 'The app did not load fully. Refresh the page.' });
    return API.register(id, pw, name).then(function (r) { return afterAuth(r); });
  };
  function afterAuth(r) {
    if (!r || !r.ok || !r.progress) return r || { ok: false, error: 'Sign-in failed. Try again.' };
    var p = r.progress;
    enter({ id: p.studentId, name: p.displayName || p.studentId, guest: false }, p, true);
    try { API.startSession(p.studentId); } catch (e) {}
    Q.save('login');
    return r;
  }
  Q.signOut = function () {
    var finish = function () {
      try { if (Q.user && !Q.user.guest && window.API) { API.endSession(Q.user.id, Q.P && Q.P.stats.seen, Q.P && Q.P.stats.correct); API.clearToken(); } } catch (e) {}
      Q.user = null; Q.P = null; serverSeen = 0; delta = { seen: 0, correct: 0, byTag: {} };
      try { if (window.QAudio) QAudio.music(false); } catch (e) {}
      updateTop();
      Q.go('#login');
    };
    if (Q.user && !Q.user.guest) { Q.flush().then(finish, finish); } else { persistLocal(); finish(); }
  };

  /* --------------------------------------------------------------- boot */
  var booted = false;
  Q.boot = function () {
    if (booted) return; booted = true;
    var qs = location.search || '';
    if (/[?&]reset=1/.test(qs)) { try { localStorage.removeItem(GUEST_KEY); } catch (e) {} }
    if (/[?&]guest=1/.test(qs)) {
      Q.enterGuest();
    } else if (window.API) {
      var me = API.me();
      if (me && me.id && API.hasToken()) {
        var cached = API.cachedProgress(me.id);
        if (cached) {
          enter({ id: me.id, name: me.name || me.id, guest: false }, cached, false);
          /* the cached copy was the last one this device sent or received */
          serverSeen = 0;
          try { API.startSession(me.id); } catch (e) {}
          if (API.pendingCount && API.pendingCount()) Q.save('resume', true);
        }
      }
    }
    if (document.body) document.body.classList.add('booted');
    route();
  };
})();
