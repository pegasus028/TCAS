/* TCAS Quest — Exam Hall engine (workstream D).
   QExam.mountPaper(el, paperId, {onExit})   full paper (q-m1…q-m5) or sprint (sprint-SAFE …)
   QExam.mountResult(el, paperId)           last saved result for this student
   QExam.papers()                           list for the hall, QExam.status(id) for resume info
   The clock runs from wall-clock time (start stamp in localStorage key
   tq.exam.<paperId>), so closing the tab does not stop it — like the real
   exam. Every answer is autosaved; reopening resumes. */
(function (global) {
  'use strict';
  var R = function () { return global.QRender; };
  function q(name) { var Q = global.Q; return Q && typeof Q[name] === 'function' ? Q[name].bind(Q) : function () {}; }
  function uid() { var Q = global.Q; return (Q && Q.user && Q.user.id) || 'guest'; }
  function S() { var Q = global.Q; return (Q && Q.S) || {}; }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return R().esc(s); }
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var ROUTE_ORDER = ['SAFE', 'HUNT', 'SLOT', 'LINK'];
  var SECTION_NAMES = { I: 'Section I · Conversations', II: 'Section II · Reading', III: 'Section III · Text completion & paragraph order' };
  var PART_NAMES = { 'I-1': 'Short conversations', 'I-2': 'Long conversation', 'II-1': 'Advertisements', 'II-2': 'Review', 'II-3': 'News report',
    'II-4': 'Visuals', 'II-5': 'Articles', 'III-1': 'Text completion', 'III-2': 'Paragraph order' };
  var SPRINT_INFO = {
    SAFE: 'Ten conversation blanks', HUNT: 'Ten reading questions', SLOT: 'Ten text-completion gaps', LINK: 'Ten paragraph-order puzzles'
  };

  function fmtClock(ms) {
    ms = Math.max(0, ms);
    var s = Math.ceil(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
    return (hh ? hh + ':' + ('0' + mm).slice(-2) : mm) + ':' + ('0' + ss).slice(-2);
  }
  function fmtMarks(m) { return (Math.round(m * 100) / 100).toString(); }
  function stateKey(pid) { return 'tq.exam.' + pid; }
  function resultKey(pid) { return 'tq.examres.' + uid() + '.' + pid; }

  /* ------------------------------------------------------------ papers */
  function paperById(pid) {
    return (global.QPAPERS || []).filter(function (p) { return p.id === pid; })[0] || null;
  }
  function isSprint(pid) { return /^sprint-(SAFE|HUNT|SLOT|LINK)$/.test(pid); }
  function sprintPaper(pid, ids) {
    var route = pid.split('-')[1];
    var items;
    if (ids) {
      /* saved ids resolve against the bank (and, for older saves, the papers) */
      items = ids.map(function (id) { return R().bankItem(id); }).filter(Boolean);
    } else {
      /* Sprints draw from the practice bank only, so they never reveal paper items.
         Ten items, lanes mixed, never two blanks from the same passage. */
      var pool = R().shuffle((global.BANK || []).filter(function (i) { return i.route === route; }), R().rng(uid() + '|' + pid + '|' + Date.now()));
      var lanes = {}; pool.forEach(function (i) { lanes[i.lane] = 1; });
      var cap = Math.ceil(10 / Math.max(1, Object.keys(lanes).length)) + 1;
      items = []; var groups = {}, per = {};
      for (var pass = 0; pass < 3 && items.length < 10; pass++) {
        pool.forEach(function (i) {
          if (items.length >= 10 || items.indexOf(i) >= 0) return;
          if (pass < 2 && i.g && groups[i.g]) return;
          if (pass === 0 && (per[i.lane] || 0) >= cap) return;
          items.push(i); if (i.g) groups[i.g] = 1; per[i.lane] = (per[i.lane] || 0) + 1;
        });
      }
    }
    var rt = R().ROUTES[route];
    return { id: pid, sprint: true, route: route, name: rt.name + ' sprint', minutes: 10, total: items.length,
      sections: [{ code: route, title: rt.name + ' · ' + rt.what, instructions: 'Ten items from the practice bank. Ten minutes. Same steps as the real thing.', route: route, items: items }] };
  }
  function flat(paper) {
    var out = [];
    paper.sections.forEach(function (s, si) { s.items.forEach(function (it) { out.push({ it: it, sec: s, si: si }); }); });
    return out;
  }
  function status(pid) {
    var st = lsGet(stateKey(pid));
    if (!st || st.uid !== uid() || st.done) return null;
    var left = st.start + st.minutes * 60000 - Date.now();
    return { left: left, answered: Object.keys(st.ans || {}).length, total: st.total, expired: left <= 0 };
  }

  /* ------------------------------------------------------------ paper run */
  function mountPaper(el, pid, cb) {
    cb = cb || {};
    var saved = lsGet(stateKey(pid));
    if (saved && (saved.uid !== uid() || saved.done)) saved = null;
    var paper = isSprint(pid) ? sprintPaper(pid, saved && saved.ids) : paperById(pid);
    if (!paper || !flat(paper).length) { el.innerHTML = '<div class="ex-empty">That paper is not available. <a href="#exam">Back to the Exam Hall</a></div>'; return { unmount: function () {} }; }
    if (!saved) return intro(el, paper, cb);
    return run(el, paper, saved, cb);
  }

  function intro(el, paper, cb) {
    var rt = paper.sprint ? R().ROUTES[paper.route] : null;
    el.innerHTML = '';
    var box = h('div', 'ex-intro' + (rt ? ' sprint' : ''));
    if (rt) box.style.setProperty('--rc', rt.color);
    var n = flat(paper).length;
    box.innerHTML = '<div class="ex-intro-card">' +
      '<div class="ex-kicker">' + (rt ? rt.icon + ' Route sprint' : '📝 Full paper') + '</div>' +
      '<h2>' + esc(paper.name) + '</h2>' +
      (paper.blurb ? '<p class="ex-blurb">' + esc(paper.blurb) + '</p>' : '') +
      '<div class="ex-facts"><span><b>' + n + '</b> items</span><span><b>' + paper.minutes + '</b> minutes</span><span><b>' + (rt ? '1 point' : '1.25 marks') + '</b> each</span></div>' +
      '<ul class="ex-rules">' +
      '<li>⏱ The clock starts now and keeps running if you leave, like the real exam. Your answers are saved as you go.</li>' +
      '<li>🎯 About one minute per question; never more than two. The ring by the item shows your pace.</li>' +
      '<li>✅ Marks are not deducted for wrong answers: answer every item.</li>' +
      '<li>📏 Options are printed shortest → longest. Length tells you nothing.</li>' +
      (rt ? '<li>' + rt.icon + ' Route: <b>' + rt.steps.map(function (s) { return s.l + ' ' + esc(s.word); }).join(' → ') + '</b></li>'
        : '<li>🗺 Time plan: Section I 14 min · Section II 46 min · Section III 18 min · 12 min to check.</li>') +
      '<li>✏️ On 14 March it is paper and pencil: same steps.</li></ul>' +
      '<div class="ex-intro-btns"><a class="ex-btn ghost" href="#exam">← Exam Hall</a><button type="button" class="ex-btn go">Start the clock</button></div></div>';
    el.appendChild(box);
    box.querySelector('.go').addEventListener('click', function () {
      var st = { v: 1, uid: uid(), id: paper.id, start: Date.now(), minutes: paper.minutes, total: flat(paper).length,
        ans: {}, flag: {}, ms: {}, cur: 0, ids: paper.sprint ? flat(paper).map(function (x) { return x.it.id; }) : null };
      lsSet(stateKey(paper.id), st);
      q('sfx')('whoosh');
      handle.inner = run(el, paper, st, cb);
    });
    var handle = { inner: null, unmount: function () { if (handle.inner) handle.inner.unmount(); } };
    return handle;
  }

  function run(el, paper, st, cb) {
    var list = flat(paper), N = list.length, dur = paper.minutes * 60000;
    var alive = true, ring = null, clockTimer = null, view = null;
    el.innerHTML = '';
    var root = h('div', 'ex' + (paper.sprint ? ' sprint' : ''));
    if (paper.sprint) root.style.setProperty('--rc', R().ROUTES[paper.route].color);
    root.innerHTML =
      '<div class="ex-head">' +
        '<div class="ex-title"><b>' + esc(paper.name) + '</b><span class="ex-sec"></span></div>' +
        '<div class="ex-clock" role="timer" aria-live="off"><span class="ex-clock-i">⏱</span><span class="ex-clock-t">--:--</span><small>left</small></div>' +
        '<div class="ex-head-btns"><button type="button" class="ex-btn small ex-gridbtn" aria-label="Answer grid">▦ <span class="ex-cnt">0</span>/' + N + '</button>' +
        '<button type="button" class="ex-btn small gold ex-submit">Submit</button></div>' +
      '</div>' +
      '<div class="ex-nav" role="tablist"></div>' +
      '<div class="ex-stage"></div>' +
      '<div class="ex-foot"><button type="button" class="ex-btn ghost ex-prev">← Prev</button>' +
        '<button type="button" class="ex-btn ghost ex-flag" aria-pressed="false">⚑ Flag</button>' +
        '<button type="button" class="ex-btn ex-nextb">Next →</button></div>';
    el.appendChild(root);
    var stage = root.querySelector('.ex-stage'), nav = root.querySelector('.ex-nav');
    var clockEl = root.querySelector('.ex-clock'), clockT = root.querySelector('.ex-clock-t');

    function save() { lsSet(stateKey(paper.id), st); }
    function left() { return st.start + dur - Date.now(); }
    function tick() {
      if (!alive) return;
      var l = left();
      clockT.textContent = fmtClock(l);
      clockEl.classList.toggle('low', l < (paper.sprint ? 2 : 10) * 60000);
      if (l <= 0) { submit(true); }
    }

    /* section navigator */
    function drawNav() {
      nav.innerHTML = '';
      paper.sections.forEach(function (s, si) {
        var idxs = []; list.forEach(function (x, i) { if (x.si === si) idxs.push(i); });
        var done = idxs.filter(function (i) { return st.ans[i] !== undefined; }).length;
        var b = h('button', 'ex-navb' + (list[st.cur].si === si ? ' on' : ''),
          '<i style="background:' + (R().ROUTES[s.route] || {}).color + '"></i>' + esc(paper.sprint ? s.title : s.code) +
          ' <small>' + done + '/' + idxs.length + '</small>');
        b.type = 'button';
        b.title = (PART_NAMES[s.code] || s.title || '');
        b.addEventListener('click', function () { go(idxs[0]); });
        nav.appendChild(b);
      });
      root.querySelector('.ex-cnt').textContent = Object.keys(st.ans).length;
    }

    function leaveItem() {
      if (ring) { st.ms[st.cur] = Math.round(ring.ms()); ring.destroy(); ring = null; }
    }
    function go(i) {
      if (i < 0 || i >= N) return;
      leaveItem();
      st.cur = i; save();
      draw();
    }
    function draw() {
      var x = list[st.cur], it = x.it, rt = R().ROUTES[it.route] || {};
      root.querySelector('.ex-sec').textContent = paper.sprint ? (R().laneName(it.route, it.lane)) :
        (x.sec.code + ' · ' + (PART_NAMES[x.sec.code] || ''));
      stage.innerHTML = '';
      var first = st.cur === 0 || list[st.cur - 1].si !== x.si;
      if (first && x.sec.instructions) {
        stage.appendChild(h('div', 'ex-instr', '<b>' + esc(x.sec.title || '') + '</b> ' + esc(x.sec.instructions)));
      }
      var holder = h('div', 'ex-itemwrap');
      stage.appendChild(holder);
      var num = paper.sprint ? (st.cur + 1) : (it.n || st.cur + 1);
      ring = R().paceRing(rt.color);
      var head = '<div class="ex-qhead"><span class="ex-qn" style="--rc:' + (rt.color || '#333') + '">' + rt.name + ' · Item ' + num + '</span></div>';
      view = R().item(holder, it, { split: true, number: num, head: head, onPick: function (i) {
        st.ans[st.cur] = i; save();
        view.select(i);
        q('sfx')('tap');
        drawNav(); drawGridIfOpen();
      } });
      view.q.querySelector('.ex-qhead').appendChild(ring.el);
      ring.reset(st.ms[st.cur] || 0).start();
      if (st.ans[st.cur] !== undefined) view.select(st.ans[st.cur]);
      var fl = root.querySelector('.ex-flag');
      fl.classList.toggle('on', !!st.flag[st.cur]);
      fl.setAttribute('aria-pressed', st.flag[st.cur] ? 'true' : 'false');
      root.querySelector('.ex-prev').disabled = st.cur === 0;
      var nx = root.querySelector('.ex-nextb');
      nx.textContent = st.cur === N - 1 ? 'Finish ✓' : 'Next →';
      drawNav();
      drawGridIfOpen();
      try {
        var topH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--top-h'), 10) || 0;
        if (stage.getBoundingClientRect().top < topH + 60) window.scrollTo(0, Math.max(0, root.getBoundingClientRect().top + window.pageYOffset - topH));
      } catch (e) {}
    }

    /* answer grid */
    var gridEl = null;
    function openGrid() {
      if (gridEl) { closeGrid(); return; }
      gridEl = h('div', 'ex-gridwrap');
      gridEl.innerHTML = '<div class="ex-grid" role="dialog" aria-label="Answer grid"><div class="ex-grid-h"><b>Answer grid</b>' +
        '<span class="ex-legend"><i class="a"></i>answered <i class="f"></i>flagged <i class="u"></i>blank</span>' +
        '<button type="button" class="ex-x" aria-label="Close">✕</button></div><div class="ex-cells"></div>' +
        '<div class="ex-grid-f"><button type="button" class="ex-btn gold ex-submit2">Submit paper</button></div></div>';
      root.appendChild(gridEl);
      gridEl.addEventListener('click', function (e) { if (e.target === gridEl) closeGrid(); });
      gridEl.querySelector('.ex-x').addEventListener('click', closeGrid);
      gridEl.querySelector('.ex-submit2').addEventListener('click', function () { closeGrid(); confirmSubmit(); });
      drawGridIfOpen();
    }
    function closeGrid() { if (gridEl && gridEl.parentNode) gridEl.parentNode.removeChild(gridEl); gridEl = null; }
    function drawGridIfOpen() {
      if (!gridEl) return;
      var cells = gridEl.querySelector('.ex-cells');
      cells.innerHTML = '';
      var lastSi = -1;
      list.forEach(function (x, i) {
        if (x.si !== lastSi) {
          lastSi = x.si;
          cells.appendChild(h('div', 'ex-cellsec', '<i style="background:' + (R().ROUTES[x.sec.route] || {}).color + '"></i>' + esc(paper.sprint ? x.sec.title : x.sec.code + ' · ' + (PART_NAMES[x.sec.code] || ''))));
        }
        var a = st.ans[i];
        var c = h('button', 'ex-cell' + (a !== undefined ? ' a' : '') + (st.flag[i] ? ' f' : '') + (i === st.cur ? ' cur' : ''),
          '<b>' + (paper.sprint ? i + 1 : (x.it.n || i + 1)) + '</b><small>' + (a !== undefined ? (a + 1) : '·') + '</small>');
        c.type = 'button';
        c.addEventListener('click', function () { closeGrid(); go(i); });
        cells.appendChild(c);
      });
    }

    /* submit */
    function confirmSubmit() {
      var blank = N - Object.keys(st.ans).length, flagged = Object.keys(st.flag).filter(function (k) { return st.flag[k]; }).length;
      var m = h('div', 'ex-modal');
      m.innerHTML = '<div class="ex-modal-c" role="dialog" aria-modal="true"><h3>Submit ' + esc(paper.name) + '?</h3>' +
        '<p>' + (blank ? '<b>' + blank + '</b> item' + (blank > 1 ? 's are' : ' is') + ' still blank. Marks are not deducted for wrong answers, so a guess can only help.' : 'Every item has an answer.') +
        (flagged ? '<br><b>' + flagged + '</b> flagged to check.' : '') + '</p>' +
        '<p class="ex-mut">' + fmtClock(left()) + ' left on the clock.</p>' +
        '<div class="ex-intro-btns"><button type="button" class="ex-btn ghost ex-back">Keep working</button><button type="button" class="ex-btn gold ex-yes">Submit now</button></div></div>';
      root.appendChild(m);
      m.querySelector('.ex-back').addEventListener('click', function () { m.parentNode.removeChild(m); });
      m.querySelector('.ex-yes').addEventListener('click', function () { m.parentNode.removeChild(m); submit(false); });
      m.querySelector('.ex-yes').focus();
    }
    var submitted = false;
    function submit(timeUp) {
      if (submitted) return; submitted = true;
      leaveItem();
      alive = false;
      clearInterval(clockTimer);
      document.removeEventListener('keydown', keys);
      var res = grade(paper, st, timeUp);
      st.done = true;
      lsDel(stateKey(paper.id));
      lsSet(resultKey(paper.id), res);
      report(paper, res, list);
      q('sfx')('stamp');
      try { if (/^#exam\//.test(location.hash) && location.hash !== '#exam/' + paper.id + '/result') history.replaceState(null, '', '#exam/' + paper.id + '/result'); } catch (e) {}
      showResult(el, paper, res, { fresh: true, timeUp: timeUp });
    }

    function keys(e) {
      if (!alive || !document.body.contains(root)) return;
      var t = e.target && e.target.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (root.querySelector('.ex-modal')) return;
      if (/^[1-4]$/.test(e.key)) { var b = stage.querySelectorAll('.rq-opt')[+e.key - 1]; if (b) { b.click(); e.preventDefault(); } }
      else if (e.key === 'ArrowRight') { go(st.cur + 1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { go(st.cur - 1); e.preventDefault(); }
      else if (e.key === 'Escape') closeGrid();
    }

    root.querySelector('.ex-prev').addEventListener('click', function () { go(st.cur - 1); });
    root.querySelector('.ex-nextb').addEventListener('click', function () { if (st.cur === N - 1) openGrid(); else go(st.cur + 1); });
    root.querySelector('.ex-flag').addEventListener('click', function () {
      if (st.flag[st.cur]) delete st.flag[st.cur]; else st.flag[st.cur] = 1;
      save(); q('sfx')('tap');
      var fl = root.querySelector('.ex-flag'); fl.classList.toggle('on', !!st.flag[st.cur]); fl.setAttribute('aria-pressed', st.flag[st.cur] ? 'true' : 'false');
      drawGridIfOpen();
    });
    root.querySelector('.ex-gridbtn').addEventListener('click', openGrid);
    root.querySelector('.ex-submit').addEventListener('click', confirmSubmit);
    document.addEventListener('keydown', keys);
    function onVis() { if (document.visibilityState === 'visible') tick(); else if (ring) { st.ms[st.cur] = Math.round(ring.ms()); save(); } }
    document.addEventListener('visibilitychange', onVis);

    if (left() <= 0) { submit(true); return { unmount: function () { document.removeEventListener('visibilitychange', onVis); } }; }
    clockTimer = setInterval(tick, 1000);
    tick();
    if (st.cur >= N) st.cur = 0;
    draw();
    return {
      unmount: function () {
        if (alive) { leaveItem(); save(); }
        alive = false; clearInterval(clockTimer);
        document.removeEventListener('keydown', keys);
        document.removeEventListener('visibilitychange', onVis);
      },
      _submit: submit
    };
  }

  /* ------------------------------------------------------------ grading */
  function grade(paper, st, timeUp) {
    var list = flat(paper), per = paper.sprint ? 1 : 1.25;
    var sections = {}, parts = {}, routes = {}, lanes = {}, wrong = [];
    var correct = 0;
    list.forEach(function (x, i) {
      var it = x.it, a = st.ans[i], ok = a === it.answer;
      if (ok) correct++;
      var sk = paper.sprint ? it.route : x.sec.code.split('-')[0];
      sections[sk] = sections[sk] || { c: 0, t: 0 }; sections[sk].t++; if (ok) sections[sk].c++;
      parts[x.sec.code] = parts[x.sec.code] || { c: 0, t: 0 }; parts[x.sec.code].t++; if (ok) parts[x.sec.code].c++;
      routes[it.route] = routes[it.route] || { c: 0, t: 0 }; routes[it.route].t++; if (ok) routes[it.route].c++;
      var lk = it.route + ':' + it.lane;
      lanes[lk] = lanes[lk] || { c: 0, t: 0 }; lanes[lk].t++; if (ok) lanes[lk].c++;
      if (!ok) wrong.push(i);
    });
    var total = list.length * per, marks = correct * per;
    return {
      paperId: paper.id, sprint: !!paper.sprint, at: new Date().toISOString(), timeUp: !!timeUp,
      correct: correct, n: list.length, marks: marks, total: total, pct: Math.round(marks / total * 1000) / 10,
      durationSec: Math.round(Math.min(Date.now() - st.start, paper.minutes * 60000) / 1000),
      ans: st.ans, flag: st.flag, ms: st.ms, ids: paper.sprint ? list.map(function (x) { return x.it.id; }) : null,
      sections: sections, parts: parts, routes: routes, lanes: lanes, wrong: wrong
    };
  }
  function report(paper, res, list) {
    list.forEach(function (x, i) {
      var it = x.it, a = res.ans[i];
      if (a === undefined || a === null) return; /* blanks score zero but are not logged as wrong answers */
      q('recordAnswer')({ itemId: it.id, route: it.route, lane: it.lane, tag: it.tag, level: it.level, type: it.type,
        correct: a === it.answer, given: a === undefined ? '(no answer)' : R().strip(it.options[a]), expected: R().strip(it.options[it.answer]),
        ms: res.ms[i] || 0, mode: 'quest' });
    });
    q('giveCard')('time-plan');
    var routes = {}; Object.keys(res.routes).forEach(function (k) { routes[k] = res.routes[k]; });
    if (paper.sprint) {
      var s = S();
      if (s) {
        s.mocks = s.mocks || {};
        var prev = s.mocks[paper.id] || {};
        s.mocks[paper.id] = { best: Math.max(prev.best || 0, res.pct), last: res.pct, at: R().today() };
      }
      q('save')('sprint');
      q('award')(5 + res.correct, 'Route sprint', 'sprint-' + paper.route + '-' + R().today());
    } else {
      var sec = {}; Object.keys(res.parts).forEach(function (k) { sec[k] = res.parts[k].c * 1.25; });
      q('recordMock')({ paperId: paper.id, marks: res.marks, total: 100, pct: res.pct, durationSec: res.durationSec, sections: sec, routes: routes });
      q('award')(20 + Math.round(res.marks / 5), 'Paper finished', 'exam-' + paper.id);
    }
  }

  /* ------------------------------------------------------------ results */
  function mountResult(el, pid) {
    var res = lsGet(resultKey(pid));
    var paper = res && (res.sprint ? sprintPaper(pid, res.ids) : paperById(pid));
    if (!res || !paper) { el.innerHTML = '<div class="ex-empty">No saved result for this paper yet. <a href="#exam">Back to the Exam Hall</a></div>'; return { unmount: function () {} }; }
    showResult(el, paper, res, {});
    return { unmount: function () {} };
  }

  function bar(label, c, t, color, sub) {
    var p = t ? Math.round(c / t * 100) : 0;
    return '<div class="ex-bar"><div class="ex-bar-l"><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
      '<div class="ex-bar-t"><i style="--w:' + p + '%;background:' + color + '"></i><span class="ex-bar-g" title="80% goal"></span></div>' +
      '<div class="ex-bar-v">' + c + '/' + t + '</div></div>';
  }

  function recommend(res) {
    var Qs = global.QUEST && global.QUEST.missions ? global.QUEST.missions : {};
    var lanes = Object.keys(res.lanes).map(function (k) { var v = res.lanes[k]; return { k: k, miss: v.t - v.c, rate: v.c / v.t }; })
      .filter(function (x) { return x.miss > 0; })
      .sort(function (a, b) { return b.miss - a.miss || a.rate - b.rate; });
    var used = {}, out = [];
    lanes.forEach(function (x) {
      if (out.length >= 3) return;
      var route = x.k.split(':')[0], lane = x.k.split(':')[1], mid = null, title = '';
      Object.keys(Qs).forEach(function (id) {
        var m = Qs[id]; if (mid) return;
        var ls = [].concat(m.lanes || [], m.lane ? [m.lane] : [], (m.practice && m.practice.lanes) || []);
        var r = (m.practice && m.practice.route) || (m.district || '').toUpperCase();
        if (ls.indexOf(lane) >= 0 && (!r || r === route)) { mid = id; title = m.title; }
      });
      var href = mid ? '#mission/' + mid : '#district/' + route.toLowerCase();
      if (used[href]) return;
      used[href] = 1;
      out.push({ route: route, lane: lane, miss: x.miss, href: href, title: title });
    });
    return out;
  }

  function showResult(el, paper, res, o) {
    o = o || {};
    var list = flat(paper);
    el.innerHTML = '';
    var root = h('div', 'ex-res');
    var goalMarks = paper.sprint ? Math.ceil(res.n * 0.8) : 80;
    var gap = paper.sprint ? Math.max(0, goalMarks - res.correct) : Math.max(0, 80 - res.marks);
    var needItems = paper.sprint ? gap : Math.ceil(gap / 1.25);
    var verdict = res.pct >= 80 ? 'Above the 80+ goal. Last year only 3.4% of candidates got here.'
      : res.pct >= 60 ? needItems + ' more right answer' + (needItems > 1 ? 's' : '') + ' and you are at the 80+ goal.'
      : res.pct >= 42.4 ? 'Above last year\'s national mean (42.4). ' + needItems + ' more right answers reach the 80+ goal.'
      : 'Every item below is a trap you can fix by route. ' + needItems + ' more right answers reach the 80+ goal.';
    var pctPos = Math.max(0, Math.min(100, res.pct));
    var hero = '<div class="ex-hero">' +
      (o.timeUp ? '<div class="ex-timeup">⏱ Time ran out, so your answers were submitted.</div>' : '') +
      '<div class="ex-kicker">' + esc(paper.name) + ' · result</div>' +
      '<div class="ex-score"><b class="ex-count" data-to="' + (paper.sprint ? res.correct : res.marks) + '">0</b><span>/ ' + (paper.sprint ? res.n : 100) + '</span></div>' +
      '<div class="ex-sub">' + res.correct + ' of ' + res.n + ' right · ' + res.pct + '% · ' + Math.round(res.durationSec / 60) + ' min used</div>' +
      '<div class="ex-goal"><div class="ex-goal-t"><i style="--w:' + pctPos + '%"></i>' +
        (paper.sprint ? '' : '<span class="m mean" style="left:42.4%"><em>TCAS69 mean 42.4</em></span>') +
        '<span class="m goal" style="left:80%"><em>Goal 80+</em></span><span class="m you" style="left:' + pctPos + '%"><em>You</em></span></div></div>' +
      '<p class="ex-verdict">' + verdict + '</p></div>';
    var secs = '';
    if (!paper.sprint) {
      secs = '<div class="ex-panel"><h3>Sections</h3>' + ['I', 'II', 'III'].map(function (k) {
        var v = res.sections[k] || { c: 0, t: 0 };
        return bar(SECTION_NAMES[k], v.c, v.t, '#0f1b2d', fmtMarks(v.c * 1.25) + ' / ' + fmtMarks(v.t * 1.25) + ' marks');
      }).join('') +
      '<details class="ex-parts"><summary>All nine parts</summary>' + Object.keys(res.parts).map(function (k) {
        var v = res.parts[k]; var s = paper.sections.filter(function (x) { return x.code === k; })[0];
        return bar(k + ' ' + (PART_NAMES[k] || ''), v.c, v.t, (R().ROUTES[s && s.route] || {}).color || '#555');
      }).join('') + '</details></div>';
    }
    var routes = '<div class="ex-panel"><h3>Routes</h3>' + ROUTE_ORDER.filter(function (r) { return res.routes[r]; }).map(function (r) {
      var v = res.routes[r], rt = R().ROUTES[r];
      return bar(rt.icon + ' ' + rt.name, v.c, v.t, rt.color, rt.what);
    }).join('') + '<div class="ex-lanes">' + Object.keys(res.lanes).sort().map(function (k) {
      var v = res.lanes[k], r = k.split(':')[0];
      return '<span class="ex-lane" style="--rc:' + R().ROUTES[r].color + '">' + R().laneName(r, k.split(':')[1]) + ' <b>' + v.c + '/' + v.t + '</b></span>';
    }).join('') + '</div></div>';
    var rec = recommend(res);
    var recs = rec.length ? '<div class="ex-panel"><h3>Fix these next</h3><div class="ex-recs">' + rec.map(function (r) {
      var rt = R().ROUTES[r.route];
      return '<a class="ex-rec" href="' + r.href + '" style="--rc:' + rt.color + '"><b>' + rt.name + ' · ' + R().laneName(r.route, r.lane) + '</b>' +
        '<small>' + r.miss + ' missed' + (r.title ? ' · mission: ' + esc(r.title) : '') + '</small><span>Go →</span></a>';
    }).join('') + '</div></div>' : '';
    root.innerHTML = hero + '<div class="ex-cols">' + secs + routes + '</div>' + recs +
      '<div class="ex-panel ex-review"><h3>Review ' + (res.wrong.length ? 'the ' + res.wrong.length + ' item' + (res.wrong.length > 1 ? 's' : '') + ' you missed' : '') + '</h3>' +
      (res.wrong.length ? '<p class="ex-mut">Open each one, read why, then tag the step that would have caught it. Tags go to My Traps.</p><div class="ex-filter"></div><div class="ex-wl"></div>'
        : '<p>Nothing to review: a clean paper. ✨</p>') + '</div>' +
      '<div class="ex-intro-btns end"><a class="ex-btn ghost" href="#exam">← Exam Hall</a>' +
      '<a class="ex-btn" href="#traps">My Traps</a>' + (paper.sprint ? '<a class="ex-btn gold ex-again" href="#exam/' + paper.id + '">Another sprint</a>' : '') + '</div>';
    el.appendChild(root);

    // count-up
    var cnt = root.querySelector('.ex-count'), to = +cnt.dataset.to, t0 = Date.now();
    if (R().reduced()) cnt.textContent = fmtMarks(to);
    else (function tk() { var k = Math.min(1, (Date.now() - t0) / 1100); var e = 1 - Math.pow(1 - k, 3); cnt.textContent = fmtMarks(Math.round(to * e * 4) / 4); if (k < 1 && document.body.contains(cnt)) requestAnimationFrame(tk); })();
    if (o.fresh && res.pct >= 50) setTimeout(function () { R().burst(cnt, 20); }, 600);
    requestAnimationFrame(function () { root.classList.add('in'); });

    // review list
    var wl = root.querySelector('.ex-wl'), filt = root.querySelector('.ex-filter');
    if (wl) {
      var current = 'ALL';
      var routesIn = {}; res.wrong.forEach(function (i) { routesIn[list[i].it.route] = (routesIn[list[i].it.route] || 0) + 1; });
      ['ALL'].concat(ROUTE_ORDER.filter(function (r) { return routesIn[r]; })).forEach(function (r) {
        var b = h('button', 'ex-fb' + (r === 'ALL' ? ' on' : ''), r === 'ALL' ? 'All ' + res.wrong.length : R().ROUTES[r].name + ' ' + routesIn[r]);
        b.type = 'button';
        if (r !== 'ALL') b.style.setProperty('--rc', R().ROUTES[r].color);
        b.addEventListener('click', function () { current = r; filt.querySelectorAll('.ex-fb').forEach(function (x) { x.classList.toggle('on', x === b); }); drawList(); });
        filt.appendChild(b);
      });
      var drawList = function () {
        wl.innerHTML = '';
        res.wrong.forEach(function (i) {
          var x = list[i]; if (!x) return; var it = x.it;
          if (current !== 'ALL' && it.route !== current) return;
          var a = res.ans[i], rt = R().ROUTES[it.route];
          var d = h('details', 'ex-w');
          d.style.setProperty('--rc', rt.color);
          d.innerHTML = '<summary><span class="ex-w-n">' + (paper.sprint ? i + 1 : (it.n || i + 1)) + '</span><span class="ex-w-r">' + rt.name + ' · ' + R().laneName(it.route, it.lane) + '</span>' +
            '<span class="ex-w-a">' + (a === undefined ? 'blank' : 'you ' + (a + 1)) + ' → <b>' + (it.answer + 1) + '</b></span></summary><div class="ex-w-b"></div>';
          d.addEventListener('toggle', function () {
            if (!d.open || d.dataset.drawn) return;
            d.dataset.drawn = '1';
            var b = d.querySelector('.ex-w-b');
            var box = h('div', '');
            b.appendChild(box);
            var v = R().item(box, it, { split: false, number: it.n || (i + 1) });
            v.lock(true);
            if (a !== undefined && a !== it.answer) v.mark(a, 'wrong');
            b.appendChild(h('div', 'pq-why', '<span class="pq-why-k">Why</span>' + (it.why || '')));
            if (global.QPractice) b.appendChild(global.QPractice.stepChips(it));
          });
          wl.appendChild(d);
        });
      };
      drawList();
    }
  }

  global.QExam = { mountPaper: mountPaper, mountResult: mountResult, status: status, paperById: paperById, isSprint: isSprint,
    lastResult: function (pid) { return lsGet(resultKey(pid)); }, fmtClock: fmtClock, PART_NAMES: PART_NAMES };
})(window);
