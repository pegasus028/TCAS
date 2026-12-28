/* TCAS Quest — teacher console (workstream D).
   Same Apps Script backend as the TCAS70 Launchpad (actions teacherLogin,
   roster, detail). Reads progress.quest (SPEC §2) and copes with students who
   have never opened TCAS Quest. If the server cannot be reached, a clearly
   labelled demo mode shows sample students so the console can still be shown. */
(function () {
  'use strict';
  var R = window.QRender;
  var esc = R.esc;
  var LS_URL = 'tq.apiUrl', SS_TOKEN = 'tq.tToken';
  var API_URL = window.MC_API_URL || '';
  try { var st = localStorage.getItem(LS_URL); if (st === 'off') API_URL = ''; else if (st) API_URL = st; } catch (e) {}
  var MISSIONS = (window.QUEST && window.QUEST.missions) || {};
  var MISSION_IDS = Object.keys(MISSIONS).length ? Object.keys(MISSIONS) : ['link-1', 'link-2', 'safe-1', 'safe-2', 'safe-3', 'slot-1', 'slot-2', 'hunt-1', 'hunt-2'];
  var ROUTES = ['SAFE', 'HUNT', 'SLOT', 'LINK'];
  var main = document.getElementById('tcMain'), modeEl = document.getElementById('tcMode'), outBtn = document.getElementById('tcOut');
  var state = { mode: 'none', students: [], sort: 'last', up: false, filter: '' };

  /* ------------------------------------------------------------ server */
  function post(action, payload) {
    payload = payload || {};
    try { var t = sessionStorage.getItem(SS_TOKEN); if (t) payload.teacherToken = t; } catch (e) {}
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    return fetch(API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload }), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { clearTimeout(timer); return j; }, function (e) { clearTimeout(timer); throw e; });
  }

  /* ------------------------------------------------------------ helpers */
  function num(x) { x = +x; return isFinite(x) ? x : 0; }
  function q(p) { return (p && p.quest && typeof p.quest === 'object') ? p.quest : null; }
  function daysAgo(iso) {
    if (!iso) return null;
    var t = Date.parse(iso); if (!isFinite(t)) return null;
    return Math.floor((Date.now() - t) / 86400000);
  }
  function ago(iso) {
    var d = daysAgo(iso);
    if (d === null) return '—';
    if (d <= 0) { var hrs = Math.floor((Date.now() - Date.parse(iso)) / 3600000); return hrs <= 0 ? 'just now' : hrs + ' h ago'; }
    return d === 1 ? 'yesterday' : d + ' days ago';
  }
  function routeColor(r) { return (R.ROUTES[r] || {}).color || '#555'; }
  function summarise(s) {
    var p = s.progress || {}, Qs = q(p), stats = p.stats || {};
    var o = { id: s.id, name: s.name || p.displayName || s.id, lastSeen: s.lastSeen || p.lastActiveDate || '', seen: num(stats.seen), correct: num(stats.correct), quest: !!Qs };
    if (!Qs) { o.missions = 0; o.stars = 0; o.streak = 0; o.dailyDays = 0; o.bestMock = null; o.weak = null; o.traps = 0; return o; }
    var ms = Qs.missions || {};
    o.missions = MISSION_IDS.filter(function (id) { return ms[id] && ms[id].practice; }).length;
    o.stars = num(Qs.stars);
    o.streak = num(Qs.streak);
    o.dailyDays = Object.keys(Qs.daily || {}).length;
    var best = null;
    Object.keys(Qs.mocks || {}).forEach(function (k) { if (/^q-m\d$/.test(k)) best = Math.max(best === null ? 0 : best, num(Qs.mocks[k].best)); });
    o.bestMock = best;
    var byRoute = {};
    Object.keys(Qs.laneStats || {}).forEach(function (k) {
      var r = k.split(':')[0], v = Qs.laneStats[k];
      byRoute[r] = byRoute[r] || { a: 0, c: 0 }; byRoute[r].a += num(v.a); byRoute[r].c += num(v.c);
    });
    var weak = null, wr = 2;
    Object.keys(byRoute).forEach(function (r) { var v = byRoute[r]; if (v.a >= 5 && v.c / v.a < wr) { wr = v.c / v.a; weak = r; } });
    o.weak = weak; o.weakRate = weak ? Math.round(wr * 100) : null;
    o.traps = Object.keys(Qs.traps || {}).length;
    return o;
  }

  /* ------------------------------------------------------------ demo data */
  function demoStudents() {
    var names = ['Kanokwan S.', 'Napasorn T.', 'Pimchanok R.', 'Thanyarat K.', 'Chanisara P.', 'Siriporn W.', 'Natcha L.', 'Pattaraporn M.', 'Warisa J.', 'Kamonchanok B.', 'Supitcha D.', 'Ploypailin N.'];
    var rnd = R.rng('tq-demo');
    var lanes = Object.keys(R.LANES);
    return names.map(function (n, i) {
      var id = 'm6' + (101 + i);
      var started = i !== 10;
      var p = { studentId: id, displayName: n, stats: { seen: 0, correct: 0, byTag: {} }, lastActiveDate: new Date(Date.now() - Math.floor(rnd() * 9) * 86400000).toISOString().slice(0, 10) };
      p.stats.seen = Math.floor(80 + rnd() * 400); p.stats.correct = Math.floor(p.stats.seen * (.4 + rnd() * .4));
      if (started) {
        var skill = .35 + rnd() * .5, Qs = { v: 1, stars: 0, streak: Math.floor(rnd() * 9), missions: {}, laneStats: {}, daily: {}, mocks: {}, traps: {}, cards: {} };
        var nm = Math.floor(rnd() * 10);
        MISSION_IDS.slice(0, nm).forEach(function (m) { Qs.missions[m] = { story: 1, learn: 1, lab: 1, practice: 1, stars: 20 + Math.floor(rnd() * 40), best: Math.floor(3 + rnd() * 4) }; Qs.stars += Qs.missions[m].stars; });
        lanes.forEach(function (lk) {
          var a = Math.floor(rnd() * 30), bias = /LINK:HOOKS|HUNT:INFER|SAFE:STICKER/.test(lk) ? -.18 : 0;
          if (a) Qs.laneStats[lk] = { a: a, c: Math.max(0, Math.min(a, Math.round(a * (skill + bias + (rnd() - .5) * .2)))) };
        });
        for (var d = 0; d < Math.floor(rnd() * 12); d++) Qs.daily[new Date(Date.now() - d * 86400000).toISOString().slice(0, 10)] = Math.floor(rnd() * 6);
        if (rnd() > .3) Qs.mocks['q-m1'] = { best: Math.round((25 + skill * 72) * 10) / 10, last: 0, at: '' };
        if (rnd() > .6) Qs.mocks['q-m2'] = { best: Math.round((35 + skill * 60) * 10) / 10, last: 0, at: '' };
                for (var t = 0; t < Math.floor(rnd() * 14); t++) {
          var lk2 = lanes[Math.floor(rnd() * lanes.length)], rt = lk2.split(':')[0];
          Qs.traps['demo-' + i + '-' + t] = { route: rt, lane: lk2.split(':')[1], tag: '', step: R.ROUTES[rt].steps[Math.floor(rnd() * 4)].l, at: '' };
        }
        Qs.stars += Object.keys(Qs.daily).length * 8;
        p.quest = Qs;
      }
      return { id: id, name: n, lastSeen: new Date(Date.now() - Math.floor(rnd() * 6 * 86400000)).toISOString(), progress: p };
    });
  }
  function demoDetail(id) {
    var s = state.raw.filter(function (x) { return x.id === id; })[0];
    var attempts = [], rnd = R.rng('d' + id);
    var lanes = Object.keys(R.LANES);
    var n = s && s.progress && s.progress.quest ? 12 : 0; /* no Quest answers for a student who has not started */
    for (var i = 0; i < n; i++) {
      var lk = lanes[Math.floor(rnd() * lanes.length)];
      var exp = 1 + Math.floor(rnd() * 4), ok = rnd() > .45, giv = ok ? exp : 1 + (exp + Math.floor(rnd() * 3)) % 4;
      attempts.push({ ts: new Date(Date.now() - i * 3600000 * 5).toISOString(), itemId: 'demo-item-' + i, route: lk.split(':')[0], lane: lk.split(':')[1], correct: ok ? 1 : 0, given: 'option ' + giv, expected: 'option ' + exp, mode: 'quest' });
    }
    return Promise.resolve({ ok: true, student: s, progress: s.progress, attempts: attempts, mocks: [] });
  }

  /* ------------------------------------------------------------ screens */
  function setMode(m, note) {
    state.mode = m;
    modeEl.className = 'tc-mode ' + m;
    modeEl.textContent = m === 'cloud' ? '● Live class data' : m === 'demo' ? '● Demo mode: sample data' : 'Not signed in';
    if (note) modeEl.title = note;
    outBtn.hidden = m === 'none';
  }

  function loginScreen(msg, offerDemo) {
    setMode('none');
    main.innerHTML = '<form class="tc-login" id="tcForm"><h2>Teacher sign-in</h2><p class="st-mut">Use the same teacher PIN as the TCAS70 Launchpad console. Students sign in to TCAS Quest with their existing TCAS70 accounts.</p>' +
      '<label for="tcPin" class="st-mut">Teacher PIN</label><input id="tcPin" type="password" inputmode="numeric" autocomplete="current-password" required>' +
      '<div class="tc-err" id="tcErr">' + (msg ? esc(msg) : '') + '</div>' +
      '<div class="ex-intro-btns"><button class="ex-btn gold" type="submit" id="tcGo">Sign in</button>' +
      (offerDemo || !API_URL ? '<button class="ex-btn ghost" type="button" id="tcDemo">Explore demo data</button>' : '') + '</div></form>';
    var f = document.getElementById('tcForm');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var pin = document.getElementById('tcPin').value.trim();
      if (!pin) return;
      if (!API_URL) { startDemo('No class server is set for this page.'); return; }
      var go = document.getElementById('tcGo'); go.disabled = true; go.textContent = 'Signing in…';
      post('teacherLogin', { pin: pin }).then(function (r) {
        if (r && r.ok) {
          try { sessionStorage.setItem(SS_TOKEN, r.teacherToken || r.token || ''); } catch (e) {}
          loadRoster();
        } else loginScreen((r && r.error) || 'Wrong teacher PIN.');
      }).catch(function (err) {
        loginScreen('Can\'t reach the class server (' + (err && err.message || err) + '). Check the internet connection and try again, or explore the demo data.', true);
      });
    });
    var d = document.getElementById('tcDemo');
    if (d) d.addEventListener('click', function () { startDemo('The class server could not be reached.'); });
    setTimeout(function () { var p = document.getElementById('tcPin'); if (p) p.focus(); }, 30);
  }

  function startDemo(why) {
    setMode('demo', why);
    state.raw = demoStudents();
    state.demoWhy = why;
    render();
  }

  function loadRoster() {
    main.innerHTML = '<div class="tc-panel">Loading the class…</div>';
    post('roster', {}).then(function (r) {
      if (!r || !r.ok) {
        if (r && /sign-in/i.test(r.error || '')) { try { sessionStorage.removeItem(SS_TOKEN); } catch (e) {} return loginScreen('Please sign in again.'); }
        return loginScreen((r && r.error) || 'The roster could not be loaded.', true);
      }
      setMode('cloud');
      state.raw = r.students || [];
      render();
    }).catch(function (err) {
      loginScreen('Can\'t reach the class server (' + (err && err.message || err) + ').', true);
    });
  }

  function diagnostics(list) {
    var lanes = {}, routes = {}, steps = {};
    list.forEach(function (s) {
      var Qs = q(s.progress); if (!Qs) return;
      Object.keys(Qs.laneStats || {}).forEach(function (k) {
        var v = Qs.laneStats[k]; if (!R.LANES[k]) return;
        lanes[k] = lanes[k] || { a: 0, c: 0 }; lanes[k].a += num(v.a); lanes[k].c += num(v.c);
        var r = k.split(':')[0]; routes[r] = routes[r] || { a: 0, c: 0 }; routes[r].a += num(v.a); routes[r].c += num(v.c);
      });
      Object.keys(Qs.traps || {}).forEach(function (id) {
        var t = Qs.traps[id]; if (!t || !t.step || !t.route) return;
        var k = t.route + ':' + t.step; steps[k] = (steps[k] || 0) + 1;
      });
    });
    return { lanes: lanes, routes: routes, steps: steps };
  }

  function render() {
    var list = state.raw.map(summarise);
    state.list = list;
    var started = list.filter(function (s) { return s.quest; }).length;
    var active7 = list.filter(function (s) { var d = daysAgo(s.lastSeen); return d !== null && d <= 7; }).length;
    var best = list.filter(function (s) { return s.bestMock !== null; });
    var avgBest = best.length ? Math.round(best.reduce(function (a, s) { return a + s.bestMock; }, 0) / best.length) : null;
    var over80 = best.filter(function (s) { return s.bestMock >= 80; }).length;
    var dg = diagnostics(state.raw);
    var laneRows = Object.keys(dg.lanes).map(function (k) { var v = dg.lanes[k]; return { k: k, a: v.a, wrong: v.a ? (v.a - v.c) / v.a : 0 }; })
      .filter(function (x) { return x.a >= 10; }).sort(function (a, b) { return b.wrong - a.wrong; }).slice(0, 6);
    var stepRows = Object.keys(dg.steps).map(function (k) { return { k: k, n: dg.steps[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
    var stepMax = stepRows.length ? stepRows[0].n : 1;

    main.innerHTML = (state.mode === 'demo' ? '<div class="tc-banner"><b>Demo mode.</b> ' + esc(state.demoWhy || '') + ' These are invented sample students, not your class. Nothing here is saved or sent. Sign out and sign in again when the internet is back to see live data.</div>' : '') +
      '<div class="tc-kpis">' +
      kpi(list.length, 'students on the roster') + kpi(started, 'have opened TCAS Quest') + kpi(active7, 'active in the last 7 days') +
      kpi(avgBest === null ? '—' : avgBest + '%', 'average best mock paper') + kpi(over80, 'at the 80+ goal on a paper') + '</div>' +
      '<div class="tc-grid2"><div class="tc-panel"><h3>Class diagnostics <small>where answers go wrong (lanes with 10+ answers)</small></h3><div class="tc-diag">' +
      (laneRows.length ? laneRows.map(function (x) {
        var r = x.k.split(':')[0], pct = Math.round(x.wrong * 100);
        return '<div class="tc-drow"><div><b style="color:' + routeColor(r) + '">' + r + ' · ' + esc(R.laneName(r, x.k.split(':')[1])) + '</b><br><small>' + pct + '% of ' + x.a + ' answers wrong</small></div>' +
          '<div class="t"><i style="width:' + pct + '%;background:' + routeColor(r) + '"></i></div><div class="v">' + pct + '%</div></div>';
      }).join('') : '<div class="tc-empty">Not enough TCAS Quest answers yet.</div>') +
      '</div></div><div class="tc-panel"><h3>Routes <small>right answers across the class</small></h3><div class="tc-diag">' +
      ROUTES.map(function (r) {
        var v = dg.routes[r] || { a: 0, c: 0 }, pct = v.a ? Math.round(v.c / v.a * 100) : 0;
        return '<div class="tc-drow"><div><b style="color:' + routeColor(r) + '">' + r + '</b> <small>' + esc((R.ROUTES[r] || {}).what || '') + '</small></div>' +
          '<div class="t"><i style="width:' + pct + '%;background:' + routeColor(r) + '"></i></div><div class="v">' + (v.a ? pct + '%' : '—') + '</div></div>';
      }).join('') + '</div><h3 style="margin-top:16px">Steps students say would have caught their misses</h3><div class="tc-diag">' +
      (stepRows.length ? stepRows.map(function (x) {
        var r = x.k.split(':')[0], l = x.k.split(':')[1], st = (R.ROUTES[r].steps.filter(function (s) { return s.l === l; })[0] || {}).word || l;
        return '<div class="tc-drow"><div><b style="color:' + routeColor(r) + '">' + r + ' ' + l + '</b> <small>' + esc(st) + '</small></div><div class="t"><i style="width:' + Math.round(x.n / stepMax * 100) + '%;background:' + routeColor(r) + '"></i></div><div class="v">' + x.n + '</div></div>';
      }).join('') : '<div class="tc-empty">No self-tagged traps yet.</div>') + '</div></div></div>' +
      '<div class="tc-panel"><h3>Roster <small>tap a student for detail</small></h3><div class="tc-tools"><input type="search" id="tcFind" placeholder="Search name or ID" aria-label="Search students" value="' + esc(state.filter) + '">' +
      (state.mode === 'cloud' ? '<button type="button" class="ex-btn small ghost" id="tcRefresh">↻ Refresh</button>' : '') +
      '<button type="button" class="ex-btn small" id="tcCsv">⬇ CSV</button></div><div class="tc-tscroll"><table class="tc-t" id="tcTable"></table></div></div>';
    document.getElementById('tcFind').addEventListener('input', function (e) { state.filter = e.target.value; drawTable(); });
    document.getElementById('tcCsv').addEventListener('click', csv);
    var rf = document.getElementById('tcRefresh'); if (rf) rf.addEventListener('click', loadRoster);
    drawTable();
  }
  function kpi(v, label) { return '<div class="tc-kpi"><b>' + v + '</b><small>' + esc(label) + '</small></div>'; }

  var COLS = [
    ['name', 'Name'], ['id', 'ID'], ['last', 'Last active'], ['missions', 'Missions /' + MISSION_IDS.length], ['stars', 'Stars'],
    ['streak', 'Streak'], ['dailyDays', 'Daily days'], ['bestMock', 'Best mock'], ['weak', 'Weakest route'], ['seen', 'Answers']];
  function sortVal(s, k) {
    if (k === 'last') { var t = Date.parse(s.lastSeen); return isFinite(t) ? t : 0; }
    if (k === 'weak') return s.weakRate === null || s.weakRate === undefined ? 999 : s.weakRate;
    var v = s[k]; return v === null || v === undefined ? -1 : (typeof v === 'string' ? v.toLowerCase() : v);
  }
  function drawTable() {
    var t = document.getElementById('tcTable'); if (!t) return;
    var f = state.filter.toLowerCase();
    var rows = state.list.filter(function (s) { return !f || s.name.toLowerCase().indexOf(f) >= 0 || String(s.id).toLowerCase().indexOf(f) >= 0; });
    rows.sort(function (a, b) { var x = sortVal(a, state.sort), y = sortVal(b, state.sort); var c = x < y ? -1 : x > y ? 1 : 0; return state.up ? c : -c; });
    t.innerHTML = '<thead><tr>' + COLS.map(function (c) { return '<th data-k="' + c[0] + '" class="' + (state.sort === c[0] ? 'on' + (state.up ? ' up' : '') : '') + '">' + esc(c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.map(function (s) {
        return '<tr data-id="' + esc(s.id) + '"><td><b>' + esc(s.name) + '</b>' + (s.quest ? '' : ' <span class="tc-tag">not started Quest</span>') + '</td><td>' + esc(s.id) + '</td><td>' + esc(ago(s.lastSeen)) + '</td>' +
          '<td class="num">' + (s.quest ? s.missions : '—') + '</td><td class="num">' + (s.quest ? s.stars : '—') + '</td><td class="num">' + (s.quest ? (s.streak ? '🔥 ' + s.streak : '0') : '—') + '</td>' +
          '<td class="num">' + (s.quest ? s.dailyDays : '—') + '</td><td class="num">' + (s.bestMock === null ? '—' : '<span class="tc-pill" style="background:' + (s.bestMock >= 80 ? '#dcfce7' : s.bestMock >= 50 ? '#fdf3d3' : '#fee2e2') + '">' + s.bestMock + '%</span>') + '</td>' +
          '<td>' + (s.weak ? '<span class="tc-rt" style="background:' + routeColor(s.weak) + '">' + s.weak + '</span> <small>' + s.weakRate + '%</small>' : '—') + '</td><td class="num">' + s.seen + '</td></tr>';
      }).join('') : '<tr><td colspan="' + COLS.length + '" class="tc-empty">No students match.</td></tr>') + '</tbody>';
    t.querySelectorAll('th').forEach(function (th) {
      th.addEventListener('click', function () { var k = th.dataset.k; if (state.sort === k) state.up = !state.up; else { state.sort = k; state.up = k === 'name' || k === 'id' || k === 'weak'; } drawTable(); });
    });
    t.querySelectorAll('tbody tr[data-id]').forEach(function (tr) { tr.addEventListener('click', function () { openDetail(tr.dataset.id); }); });
  }

  function csv() {
    var head = ['name', 'id', 'last_active', 'missions_done', 'stars', 'streak', 'daily_days', 'best_mock_pct', 'weakest_route', 'weakest_route_pct', 'answers', 'traps', 'started_quest'];
    var lines = [head.join(',')].concat(state.list.map(function (s) {
      return [s.name, s.id, s.lastSeen, s.missions, s.stars, s.streak, s.dailyDays, s.bestMock === null ? '' : s.bestMock, s.weak || '', s.weakRate === null || s.weakRate === undefined ? '' : s.weakRate, s.seen, s.traps, s.quest ? 'yes' : 'no']
        .map(function (v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',');
    }));
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tcas-quest-roster-' + R.today() + (state.mode === 'demo' ? '-DEMO' : '') + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.parentNode.removeChild(a); }, 500);
  }

  function openDetail(id) {
    var s = state.list.filter(function (x) { return x.id === id; })[0];
    var d = document.createElement('div');
    d.className = 'tc-drawer';
    d.innerHTML = '<div class="tc-dbody" role="dialog" aria-modal="true" aria-label="Student detail"><div class="tc-dhead"><h2>' + esc(s ? s.name : id) + ' <small class="st-mut">' + esc(id) + '</small></h2><button type="button" class="ex-btn small ghost" id="tcClose">Close ✕</button></div><div id="tcDet">Loading…</div></div>';
    document.body.appendChild(d);
    function close() { if (d.parentNode) d.parentNode.removeChild(d); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    d.querySelector('#tcClose').addEventListener('click', close);
    var p = state.mode === 'demo' ? demoDetail(id) : post('detail', { id: id });
    p.then(function (r) {
      var box = d.querySelector('#tcDet'); if (!box) return;
      if (!r || !r.ok) { box.innerHTML = '<p class="no">' + esc((r && r.error) || 'Could not load this student.') + '</p>'; return; }
      box.innerHTML = detailHtml(r);
    }).catch(function (err) {
      var box = d.querySelector('#tcDet'); if (box) box.innerHTML = '<p class="no">Can\'t reach the class server (' + esc(err && err.message || err) + ').</p>';
    });
  }

  function detailHtml(r) {
    var p = r.progress || {}, Qs = q(p);
    var h = '';
    if (!Qs) h += '<div class="tc-banner">This student has not opened TCAS Quest yet. Their TCAS70 Launchpad answers (' + num(p.stats && p.stats.seen) + ') are still counted.</div>';
    var ms = (Qs && Qs.missions) || {};
    h += '<div class="tc-panel"><h3>Missions</h3><table class="tc-mini"><thead><tr><th>Mission</th><th>Story</th><th>Learn</th><th>Lab</th><th>Practice</th><th>Stars</th></tr></thead><tbody>' +
      MISSION_IDS.map(function (id) {
        var m = ms[id] || {}, def = MISSIONS[id] || {};
        function c(x) { return x ? '<span class="ok">✓</span>' : '·'; }
        return '<tr><td><b>' + esc(id) + '</b> ' + esc(def.title || '') + '</td><td>' + c(m.story) + '</td><td>' + c(m.learn) + '</td><td>' + c(m.lab) + '</td><td>' + c(m.practice) + '</td><td>' + num(m.stars) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var mocks = (Qs && Qs.mocks) || {};
    var mk = Object.keys(mocks).sort();
    h += '<div class="tc-panel"><h3>Exam Hall</h3>' + (mk.length ? '<table class="tc-mini"><thead><tr><th>Paper</th><th>Best</th><th>Last</th><th>Date</th></tr></thead><tbody>' +
      mk.map(function (k) { var m = mocks[k]; return '<tr><td>' + esc(k) + '</td><td><b>' + num(m.best) + '%</b></td><td>' + num(m.last) + '%</td><td>' + esc(String(m.at || '').slice(0, 10)) + '</td></tr>'; }).join('') + '</tbody></table>'
      : '<div class="tc-empty">No papers or sprints yet.</div>') + '</div>';
    var ls = (Qs && Qs.laneStats) || {};
    var lk = Object.keys(ls).filter(function (k) { return R.LANES[k]; }).sort(function (a, b) { var x = ls[a], y = ls[b]; return (x.c / (x.a || 1)) - (y.c / (y.a || 1)); });
    h += '<div class="tc-panel"><h3>Lanes <small>weakest first</small></h3>' + (lk.length ? '<div class="tc-diag">' + lk.map(function (k) {
      var v = ls[k], r = k.split(':')[0], pct = v.a ? Math.round(v.c / v.a * 100) : 0;
      return '<div class="tc-drow"><div><b style="color:' + routeColor(r) + '">' + r + '</b> ' + esc(R.laneName(r, k.split(':')[1])) + '</div><div class="t"><i style="width:' + pct + '%;background:' + routeColor(r) + '"></i></div><div class="v">' + v.c + '/' + v.a + '</div></div>';
    }).join('') + '</div>' : '<div class="tc-empty">No answers in TCAS Quest yet.</div>') + '</div>';
    var traps = (Qs && Qs.traps) || {};
    var tk = Object.keys(traps).sort(function (a, b) { return String(traps[b].at || '').localeCompare(String(traps[a].at || '')); }).slice(0, 25);
    h += '<div class="tc-panel"><h3>My Traps <small>' + Object.keys(traps).length + ' saved</small></h3>' + (tk.length ? '<table class="tc-mini"><thead><tr><th>Item</th><th>Route · lane</th><th>Step tagged</th></tr></thead><tbody>' +
      tk.map(function (id) { var t = traps[id]; return '<tr><td>' + esc(id) + '</td><td>' + esc(t.route || '') + ' · ' + esc(t.lane || '') + '</td><td>' + (t.step ? '<b>' + esc(t.step) + '</b>' : '—') + '</td></tr>'; }).join('') + '</tbody></table>'
      : '<div class="tc-empty">No traps saved.</div>') + '</div>';
    var at = (r.attempts || []).filter(function (a) { return !a.mode || a.mode === 'quest'; }).slice(-30).reverse();
    h += '<div class="tc-panel"><h3>Recent TCAS Quest answers</h3>' + (at.length ? '<table class="tc-mini"><thead><tr><th>When</th><th>Item</th><th>Route</th><th></th><th>Given → expected</th></tr></thead><tbody>' +
      at.map(function (a) {
        return '<tr><td>' + esc(ago(a.ts)) + '</td><td>' + esc(a.itemId) + '</td><td>' + esc(a.route || a.topic || '') + '</td><td>' + (+a.correct ? '<span class="ok">✓</span>' : '<span class="no">✗</span>') + '</td><td>' + esc(String(a.given || '').slice(0, 40)) + (+a.correct ? '' : ' → ' + esc(String(a.expected || '').slice(0, 40))) + '</td></tr>';
      }).join('') + '</tbody></table>' : '<div class="tc-empty">No answers recorded yet.</div>') + '</div>';
    return h;
  }

  outBtn.addEventListener('click', function () {
    try { sessionStorage.removeItem(SS_TOKEN); } catch (e) {}
    state.raw = []; loginScreen('');
  });

  /* ------------------------------------------------------------ boot */
  if (/[?&]demo=1/.test(location.search)) startDemo('Opened with ?demo=1.');
  else {
    var tok = null; try { tok = sessionStorage.getItem(SS_TOKEN); } catch (e) {}
    if (tok && API_URL) loadRoster(); else loginScreen('');
  }
})();
