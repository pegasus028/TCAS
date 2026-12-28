/* TCAS Quest — study views (workstream D): Q.views.daily, Q.views.exam, Q.views.vocab */
(function (global) {
  'use strict';
  var R = function () { return global.QRender; };
  function q(name) { var Q = global.Q; return Q && typeof Q[name] === 'function' ? Q[name].bind(Q) : function () {}; }
  function S() { var Q = global.Q; return (Q && Q.S) || {}; }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return R().esc(s); }
  function args(params) {
    if (params == null) return [];
    if (Array.isArray(params)) return params.join('/').split('/').filter(Boolean);
    if (typeof params === 'object') return String(params.arg || params.id || params[0] || '').split('/').filter(Boolean);
    return String(params).split('/').filter(Boolean);
  }
  var EXAM_AT = Date.parse('2027-03-14T04:00:00Z');
  function daysLeft() { return Math.max(0, Math.round((Date.parse('2027-03-14T00:00:00Z') - Date.parse(R().today() + 'T00:00:00Z')) / 86400000)); }
  var ROUTE_ORDER = ['SAFE', 'HUNT', 'SLOT', 'LINK'];

  if (!global.Q) global.Q = {};
  if (!global.Q.views) global.Q.views = {};

  /* ============================================================ Exam Hall */
  var examView = {
    handle: null,
    mount: function (el, params) {
      var a = args(params);
      el.classList.add('study-host');
      if (examView.handle && examView.handle.unmount) examView.handle.unmount();
      if (a[0] && a[1] === 'result') { examView.handle = global.QExam.mountResult(el, a[0]); return; }
      if (a[0]) { examView.handle = global.QExam.mountPaper(el, a[0], {}); return; }
      examView.handle = null;
      hall(el);
    },
    unmount: function () { if (examView.handle && examView.handle.unmount) examView.handle.unmount(); examView.handle = null; }
  };

  function hall(el) {
    var s = S(), papers = global.QPAPERS || [];
    el.innerHTML = '';
    var root = h('div', 'st-page hall');
    var plan = [['I', 14, '#0f766e', 'Section I · 14 min'], ['II', 46, '#be185d', 'Section II · 46 min'], ['III', 18, '#1d4ed8', 'Section III · 18 min'], ['✓', 12, '#d4a017', 'Check · 12 min']];
    root.innerHTML = '<header class="st-hero hall-hero"><div class="st-kicker">🏛 Exam Hall</div>' +
      '<h1>Sit the real thing, one route at a time.</h1>' +
      '<p>TCAS70 A-Level English (82) · Sunday 14 March 2027 · 11:00–12:30 · 80 items · 90 minutes · 100 points. ' +
      '<b class="st-days">' + daysLeft() + ' days to go.</b></p>' +
      '<div class="hall-plan" aria-label="Time plan">' + plan.map(function (p) {
        return '<span style="flex:' + p[1] + ';background:' + p[2] + '" title="' + p[3] + '"><b>' + p[0] + '</b> ' + p[1] + '′</span>'; }).join('') + '</div>' +
      '<p class="st-mut">About one minute per question; never more than two. Marks are not deducted for wrong answers. Options are printed shortest → longest: length tells you nothing.</p></header>' +
      '<h2 class="st-h2">Full papers <small>80 items · 90 minutes · the clock keeps running if you leave</small></h2><div class="hall-papers"></div>' +
      '<h2 class="st-h2">Route sprints <small>10 items from the practice bank · 10 minutes</small></h2><div class="hall-sprints"></div>';
    el.appendChild(root);
    var pw = root.querySelector('.hall-papers');
    papers.forEach(function (p, i) {
      var st = global.QExam.status(p.id), best = s.mocks && s.mocks[p.id], last = global.QExam.lastResult(p.id);
      var c = h('div', 'hall-card');
      var badge = st ? (st.expired ? '<span class="hall-badge warn">Time is up · open to submit</span>' : '<span class="hall-badge live">In progress · ' + global.QExam.fmtClock(st.left) + ' left · ' + st.answered + '/' + st.total + '</span>')
        : best ? '<span class="hall-badge">Best ' + best.best + '%</span>' : '<span class="hall-badge new">Not sat yet</span>';
      var tag = p.name.split('·')[1] ? p.name.split('·')[1].trim() : '';
      c.innerHTML = '<div class="hall-num">' + (i + 1) + '</div><div class="hall-body"><h3>' + esc(tag || p.name) + '</h3><div class="hall-sub">Paper ' + (i + 1) + ' · 80 items · 90 min</div>' +
        '<p>' + esc(p.blurb || '') + '</p>' + badge + '<div class="hall-btns">' +
        '<a class="ex-btn' + (st ? ' gold' : '') + '" href="#exam/' + p.id + '">' + (st ? 'Resume' : best ? 'Sit again' : 'Start paper') + '</a>' +
        (last ? '<a class="ex-btn ghost" href="#exam/' + p.id + '/result">Last result · ' + last.pct + '%</a>' : '') + '</div></div>';
      pw.appendChild(c);
    });
    var sw = root.querySelector('.hall-sprints');
    ROUTE_ORDER.forEach(function (r) {
      var rt = R().ROUTES[r], id = 'sprint-' + r, st = global.QExam.status(id), best = s.mocks && s.mocks[id];
      var last = global.QExam.lastResult(id);
      var c = h('div', 'hall-sprint');
      c.style.setProperty('--rc', rt.color); c.style.setProperty('--rs', rt.soft);
      c.innerHTML = '<span class="hs-icon">' + rt.icon + '</span><b>' + rt.name + ' sprint</b><small>' + esc(rt.what) + ' · ' +
        rt.steps.map(function (x) { return x.l; }).join('·') + '</small>' +
        '<span class="hs-meta">' + (st ? 'In progress · ' + global.QExam.fmtClock(st.left) + ' left' : best ? 'Best ' + best.best + '%' : '10 items · 10 min') + '</span>' +
        '<span class="hs-btns"><a class="hs-go" href="#exam/' + id + '">' + (st ? 'Resume' : best ? 'Go again' : 'Start') + ' →</a>' +
        (last ? '<a class="hs-last" href="#exam/' + id + '/result">Last result · ' + last.pct + '%</a>' : '') + '</span>';
      sw.appendChild(c);
    });
  }

  /* ============================================================ Daily Signal */
  function dailyItems(day) {
    var bank = global.BANK || [], rand = R().rng('daily|' + day), out = [];
    ROUTE_ORDER.forEach(function (r) {
      var pool = bank.filter(function (i) { return i.route === r; });
      if (pool.length) out.push(pool[Math.floor(rand() * pool.length)]);
    });
    var ls = S().laneStats || {}, weak = null, worst = 2;
    Object.keys(ls).forEach(function (k) {
      var v = ls[k]; if (!v || v.a < 3) return;
      var rate = v.c / v.a; if (rate < worst) { worst = rate; weak = k; }
    });
    var lanes = Object.keys(R().LANES);
    if (!weak) weak = lanes[Math.floor(rand() * lanes.length)];
    var wr = weak.split(':')[0], wl = weak.split(':')[1];
    var pool2 = bank.filter(function (i) { return i.route === wr && i.lane === wl && out.indexOf(i) < 0 && !out.some(function (o) { return o.g && o.g === i.g; }); });
    if (pool2.length) out.push(pool2[Math.floor(rand() * pool2.length)]);
    return { items: out, weak: weak };
  }

  var dailyView = {
    handle: null,
    mount: function (el) {
      var self = dailyView;
      if (self.handle) { self.handle.unmount(); self.handle = null; }
      el.classList.add('study-host');
      var day = R().today(), s = S();
      var pick = dailyItems(day);
      el.innerHTML = '';
      var root = h('div', 'st-page daily');
      function metaHtml() { var s3 = S(); return daysLeft() + ' days to 14 March · streak <b>🔥 ' + (s3.streak || 0) + '</b> · signals sent <b>' + Object.keys(s3.daily || {}).length + '</b>'; }
      var lane = R().LANES[pick.weak] || {};
      root.innerHTML = '<header class="st-hero daily-hero"><div class="daily-radar" aria-hidden="true"><i></i><i></i><i></i><b>📡</b></div>' +
        '<div><div class="st-kicker">Daily Signal · ' + day + '</div><h1>Five items. One for each route, plus your weakest lane.</h1>' +
        '<p class="daily-meta">' + metaHtml() + '</p>' +
        '<div class="daily-lanes">' + pick.items.map(function (it, i) {
          var rt = R().ROUTES[it.route];
          return '<span style="--rc:' + rt.color + '">' + (i < 4 ? rt.icon + ' ' + rt.name : '🎯 ' + (lane.name || 'Extra')) + '</span>'; }).join('') + '</div></div></header>' +
        '<div class="daily-stage"></div>';
      el.appendChild(root);
      var stage = root.querySelector('.daily-stage');
      function doneCard(score, fresh) {
        var meta = root.querySelector('.daily-meta'); if (meta) meta.innerHTML = metaHtml();
        stage.innerHTML = '<div class="daily-done"><div class="daily-done-i">📶</div><h2>Day ' + Object.keys(S().daily || {}).length + ': signal sent.</h2>' +
          '<p>You scored <b>' + score + ' / ' + pick.items.length + '</b> today. Streak <b>🔥 ' + (S().streak || 0) + '</b>.</p>' +
          '<p class="st-mut">A new signal opens tomorrow (Bangkok time). Your misses are in My Traps.</p>' +
          '<div class="ex-intro-btns"><a class="ex-btn ghost" href="#hq">← HQ</a><a class="ex-btn" href="#traps">My Traps</a><button type="button" class="ex-btn ghost daily-again">Practise again (no stars)</button></div></div>';
        stage.querySelector('.daily-again').addEventListener('click', function () { start(true); });
        if (fresh) setTimeout(function () { R().burst(stage.querySelector('.daily-done-i'), 18); }, 120);
      }
      function start(replay) {
        if (self.handle) self.handle.unmount();
        self.handle = global.QPractice.mount(stage, { items: pick.items.map(function (i) { return i.id; }), scaffold: 'light' }, {
          doneLabel: replay ? 'Done' : 'Send today\'s signal 📡',
          onDone: function (r) {
            if (!replay) {
              var s2 = S();
              s2.daily = s2.daily || {};
              if (s2.daily[day] === undefined) s2.daily[day] = r.correct;
              q('award')(5 + r.stars, 'Daily Signal', 'daily-' + day);
              q('save')('daily');
              q('sfx')('send');
            }
            doneCard(S().daily && S().daily[day] !== undefined ? S().daily[day] : r.correct, !replay);
          }
        });
      }
      if (s.daily && s.daily[day] !== undefined) doneCard(s.daily[day], false);
      else {
        stage.innerHTML = '<div class="daily-start"><p>About five minutes. Steps are folded away, the pace ring is on. Today\'s set is the same for the whole class, so you can compare notes after.</p>' +
          '<button type="button" class="ex-btn gold daily-go">Start today\'s signal</button></div>';
        stage.querySelector('.daily-go').addEventListener('click', function () { start(false); });
      }
    },
    unmount: function () { if (dailyView.handle) dailyView.handle.unmount(); dailyView.handle = null; }
  };

  /* ============================================================ Vocab Vault */
  var vocabView = {
    mount: function (el) {
      el.classList.add('study-host');
      var words = global.WORDS || [], themes = global.WORD_THEMES || {};
      var theme = 'all', query = '';
      el.innerHTML = '';
      var root = h('div', 'st-page vault');
      root.innerHTML = '<header class="st-hero vault-hero"><div class="st-kicker">🔐 Vocab Vault</div><h1>' + words.length + ' words that keep turning up in TCAS.</h1>' +
        '<p>Tap a card to flip it. Pick a theme, then take a 10-word quiz for stars.</p>' +
        '<div class="vault-tools"><input type="search" class="vault-q" placeholder="Search a word or meaning" aria-label="Search words">' +
        '<button type="button" class="ex-btn gold vault-quiz">Quiz me · 10 words</button></div></header>' +
        '<div class="vault-chips" role="tablist"></div><div class="vault-stage"></div><div class="vault-grid"></div>';
      el.appendChild(root);
      var chips = root.querySelector('.vault-chips'), grid = root.querySelector('.vault-grid'), stage = root.querySelector('.vault-stage');
      function countOf(t) { return words.filter(function (w) { return t === 'all' || w.theme === t; }).length; }
      ['all'].concat(Object.keys(themes)).forEach(function (t) {
        var b = h('button', 'vault-chip' + (t === 'all' ? ' on' : ''), esc(t === 'all' ? 'All' : themes[t]) + ' <small>' + countOf(t) + '</small>');
        b.type = 'button'; b.dataset.t = t;
        b.addEventListener('click', function () {
          theme = t; chips.querySelectorAll('.vault-chip').forEach(function (x) { x.classList.toggle('on', x === b); });
          stage.innerHTML = ''; draw(); q('sfx')('tap');
        });
        chips.appendChild(b);
      });
      function shown() {
        var qq = query.toLowerCase();
        return words.filter(function (w) {
          return (qq || theme === 'all' || w.theme === theme) && (!qq || w.w.toLowerCase().indexOf(qq) >= 0 || String(w.meaning).toLowerCase().indexOf(qq) >= 0);
        });
      }
      function draw() {
        grid.innerHTML = '';
        var list = shown();
        if (!list.length) { grid.innerHTML = '<p class="st-mut">No word matches that search.</p>'; return; }
        list.forEach(function (w) {
          var c = h('button', 'vcard');
          c.type = 'button';
          c.setAttribute('aria-label', w.w + ': tap to flip');
          c.innerHTML = '<span class="vc-in"><span class="vc-f"><b>' + esc(w.w) + '</b><small>' + esc(w.pos) + '</small><em>' + esc(w.cefr) + '</em><i>' + esc(themes[w.theme] || '') + '</i></span>' +
            '<span class="vc-b"><b>' + esc(w.meaning) + '</b><span class="vc-th" lang="th">' + esc(w.thai) + '</span><span class="vc-ex">“' + esc(w.example) + '”</span></span></span>';
          c.addEventListener('click', function () { c.classList.toggle('flip'); q('sfx')('tap'); });
          grid.appendChild(c);
        });
      }
      root.querySelector('.vault-q').addEventListener('input', function (e) { query = e.target.value.trim(); draw(); });
      root.querySelector('.vault-quiz').addEventListener('click', function () { quiz(stage, theme, words, themes); try { stage.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} });
      draw();
    }
  };

  function quiz(stage, theme, words, themes) {
    var pool = words.filter(function (w) { return theme === 'all' || w.theme === theme; });
    if (pool.length < 10) pool = words;
    var rand = Math.random;
    var picks = R().shuffle(pool, rand).slice(0, 10);
    var idx = 0, correct = 0;
    stage.innerHTML = '';
    var box = h('div', 'vq');
    stage.appendChild(box);
    function distractors(w) {
      var same = words.filter(function (x) { return x !== w && x.theme === w.theme && x.pos === w.pos; });
      var others = words.filter(function (x) { return x !== w && same.indexOf(x) < 0; });
      var d = R().shuffle(same, rand).slice(0, 3);
      if (d.length < 3) d = d.concat(R().shuffle(others, rand).slice(0, 3 - d.length));
      return d;
    }
    function show() {
      if (idx >= picks.length) return end();
      var w = picks[idx], toWord = idx % 2 === 0;
      var opts = R().shuffle([w].concat(distractors(w)), rand);
      box.innerHTML = '<div class="vq-top"><span>Word ' + (idx + 1) + ' / ' + picks.length + '</span><span>★ ' + correct * 2 + '</span><button type="button" class="vq-x" aria-label="Close quiz">✕</button></div>' +
        '<div class="vq-q">' + (toWord ? '<small>Which word means…</small><b>' + esc(w.meaning) + '</b>' : '<small>What does this word mean?</small><b class="vq-w">' + esc(w.w) + ' <em>' + esc(w.pos) + '</em></b>') + '</div>' +
        '<div class="vq-opts">' + opts.map(function (o, i) { return '<button type="button" class="rq-opt" data-i="' + i + '"><span class="rq-k">' + (i + 1) + '</span><span class="rq-t">' + esc(toWord ? o.w : o.meaning) + '</span></button>'; }).join('') + '</div><div class="vq-fb"></div>';
      box.querySelector('.vq-x').addEventListener('click', function () { stage.innerHTML = ''; });
      var answered = false;
      box.querySelectorAll('.vq-opts .rq-opt').forEach(function (b) {
        b.addEventListener('click', function () {
          if (answered) return; answered = true;
          var o = opts[+b.dataset.i], ok = o === w;
          box.querySelectorAll('.vq-opts .rq-opt').forEach(function (x) { x.disabled = true; if (opts[+x.dataset.i] === w) x.classList.add('right'); });
          if (!ok) b.classList.add('wrong');
          if (ok) { correct++; R().burst(b, 8); q('sfx')('good'); } else q('sfx')('bad');
          var fb = box.querySelector('.vq-fb');
          fb.innerHTML = '<div class="vq-card"><b>' + esc(w.w) + '</b> <em>' + esc(w.pos) + ' · ' + esc(w.cefr) + '</em><div>' + esc(w.meaning) + '</div><div class="vc-th" lang="th">' + esc(w.thai) + '</div><div class="vc-ex">“' + esc(w.example) + '”</div></div>';
          var nb = h('button', 'ex-btn vq-next', idx + 1 < picks.length ? 'Next word →' : 'See my score →');
          nb.type = 'button';
          nb.addEventListener('click', function () { idx++; show(); });
          fb.appendChild(nb);
          nb.focus({ preventScroll: true });
        });
      });
    }
    function end() {
      var stars = correct * 2;
      box.innerHTML = '<div class="vq-end"><div class="vq-big">★ ' + stars + '</div><p><b>' + correct + ' / ' + picks.length + '</b> words right' +
        (theme !== 'all' ? ' in ' + esc(themes[theme] || theme) : '') + '.</p><p class="st-mut">' +
        (correct >= 8 ? 'Vault cracked. These words are yours.' : 'Flip the cards you missed, then try again.') + '</p>' +
        '<div class="ex-intro-btns"><button type="button" class="ex-btn ghost vq-close">Close</button><button type="button" class="ex-btn gold vq-again">Another 10</button></div></div>';
      if (stars) q('award')(stars, 'Vocab quiz', 'vocab-' + R().today() + '-' + theme);
      R().burst(box.querySelector('.vq-big'), 14);
      box.querySelector('.vq-close').addEventListener('click', function () { stage.innerHTML = ''; });
      box.querySelector('.vq-again').addEventListener('click', function () { quiz(stage, theme, words, themes); });
    }
    show();
  }

  /* ============================================================ Quick drill: #practice/<missionId> */
  var practiceView = {
    theme: 'paper',
    handle: null,
    mount: function (el, params) {
      el.classList.add('study-host');
      if (practiceView.handle) practiceView.handle.unmount();
      var id = args(params)[0] || '';
      var m = global.QUEST && global.QUEST.missions && global.QUEST.missions[id];
      var spec = m && m.practice ? Object.assign({ missionId: id }, m.practice) : null;
      if (!spec && /^(SAFE|HUNT|SLOT|LINK)$/i.test(id)) spec = { missionId: 'drill-' + id.toUpperCase(), route: id.toUpperCase(), n: 6 };
      el.innerHTML = '';
      var root = h('div', 'st-page drill');
      if (!spec) { root.innerHTML = '<div class="ex-empty">That drill does not exist. <a href="#hq">Back to HQ</a></div>'; el.appendChild(root); return; }
      var rt = R().ROUTES[spec.route] || {};
      var back = m ? '#mission/' + id : '#hq';
      root.innerHTML = '<div class="drill-head"><a class="ex-btn small ghost" href="' + back + '">← ' + (m ? esc(m.title) : 'HQ') + '</a>' +
        '<span class="st-kicker" style="color:' + (rt.color || '') + '">Quick drill · ' + esc(rt.name || '') + '</span></div><div class="drill-stage"></div>';
      el.appendChild(root);
      practiceView.handle = global.QPractice.mount(root.querySelector('.drill-stage'), spec, {
        doneLabel: m ? 'Back to the mission →' : 'Back to HQ →',
        onDone: function (r) {
          if (m) q('missionDone')(id, 'practice', r.stars);
          else q('award')(Math.round(r.stars / 2), 'Quick drill', 'drill-' + spec.route + '-' + R().today());
          q('go')(back);
        }
      });
    },
    unmount: function () { if (practiceView.handle) practiceView.handle.unmount(); practiceView.handle = null; }
  };
  if (!global.Q.views.practice) global.Q.views.practice = practiceView;

  global.Q.views.exam = examView;
  global.Q.views.daily = dailyView;
  global.Q.views.vocab = vocabView;
  global.QStudy = { dailyItems: dailyItems };
})(window);
