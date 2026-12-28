/* TCAS Quest — district and mission views (workstream C).
   Registers Q.views.district (#district/<id>) and Q.views.mission (#mission/<id>). */
(function () {
  'use strict';
  var Q = window.Q || (window.Q = {});
  Q.views = Q.views || {};

  var PATH = ['link-1', 'link-2', 'safe-1', 'safe-2', 'safe-3', 'slot-1', 'slot-2', 'hunt-1', 'hunt-2'];
  var PARTS = [['story', 'Story', '💬'], ['learn', 'Learn', '📖'], ['lab', 'Lab', '🧪'], ['practice', 'Practice', '🎯']];
  var PART_STARS = { story: 2, learn: 3 };
  var COLORS = { SAFE: '#0f766e', SLOT: '#1d4ed8', LINK: '#7c3aed', HUNT: '#be185d', ALL: '#d4a017', EXAM: '#d4a017' };
  var SOFT = { SAFE: '#ccfbf1', SLOT: '#dbeafe', LINK: '#ede9fe', HUNT: '#fce7f3', ALL: '#fef3c7', EXAM: '#fef3c7' };
  var PEOPLE = {
    Ploy: { c: 'linear-gradient(135deg,#0f766e,#14b8a6)', me: true },
    Mint: { c: 'linear-gradient(135deg,#16a34a,#84cc16)' },
    Fah: { c: 'linear-gradient(135deg,#2563eb,#60a5fa)' },
    Pim: { c: 'linear-gradient(135deg,#db2777,#f472b6)' },
    Sonia: { c: 'radial-gradient(circle at 35% 30%,#ffe8a3,#d4a017)' }
  };
  var LANE_NAMES = { BUBBLE: '💬 Bubble', STICKER: '🧸 Sticker', SIGN: '🪧 Sign', FORM: '🔤 Form', ORDER: '🔀 Order', LINKWORD: '🔗 Link word', MEAN: '💡 Meaning',
    LEADER: '👑 Leader', HOOKS: '🪝 Hooks', PAIRS: '🔗 Pairs', BIG: '🎯 Big picture', DETAIL: '🔎 Detail', INFER: '🧠 Infer', WORD: '📖 Word', NUMBERS: '📊 Numbers' };
  var RM = false;
  try { RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ---------- helpers ---------- */
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (c) {
      if (c == null || c === false) return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  }
  function call(fn) { try { if (typeof Q[fn] === 'function') return Q[fn].apply(Q, [].slice.call(arguments, 1)); } catch (e) { if (window.console) console.warn('Q.' + fn, e); } }
  function quest() { return window.QUEST || {}; }
  function districts() { return quest().districts || []; }
  function district(id) { return districts().filter(function (d) { return d && d.id === id; })[0] || null; }
  function mission(id) { return (quest().missions || {})[id] || null; }
  function S() { return Q.S || {}; }
  function mstate(id) { return (S().missions || {})[id] || {}; }
  function isDone(id) { return !!mstate(id).practice; }
  function partsDone(id) { var m = mstate(id), n = 0; PARTS.forEach(function (p) { if (m[p[0]]) n++; }); return n; }
  function routeOf(d) { return String((d && d.route) || '').toUpperCase(); }
  function colorOf(d) { return (d && d.color) || COLORS[routeOf(d)] || '#d4a017'; }
  function softOf(d) { return SOFT[routeOf(d)] || '#fef3c7'; }
  function argId(params, r) {
    if (typeof params === 'string') return params;
    if (Array.isArray(params)) return params[0];
    if (params && params.id) return params.id;
    if (r && r.arg) return String(r.arg).split('/')[0];
    var hs = (location.hash || '').replace(/^#/, '').split('/');
    return hs[1] || '';
  }
  function signalOf(id) {
    var v = call('signal', id);
    if (typeof v === 'number') return v;
    var d = district(id); if (!d || !d.missions || !d.missions.length) return 0;
    var n = 0; d.missions.forEach(function (m) { n += partsDone(m); });
    return Math.round(n / (d.missions.length * 4) * 100);
  }
  function allSignals() { var o = {}; ['link', 'safe', 'slot', 'hunt', 'exam'].forEach(function (id) { o[id] = signalOf(id); }); return o; }
  function nextMissionAfter(id) {
    var i = PATH.indexOf(id);
    for (var k = 1; k <= PATH.length; k++) {
      var cand = PATH[(i + k) % PATH.length];
      if (cand !== id && mission(cand) && !isDone(cand)) return cand;
    }
    return null;
  }
  function firstOpen(d) {
    var ms = (d && d.missions) || [];
    for (var i = 0; i < ms.length; i++) if (!isDone(ms[i])) return ms[i];
    return null;
  }
  // award a part's stars once and record it on the mission
  function completePart(id, part, stars) {
    var m = mstate(id);
    var gained = 0;
    if (stars > 0) {
      var ok = call('award', stars, part === 'lab' ? 'Lab solved' : part === 'learn' ? 'Steps learned' : part === 'story' ? 'Story' : 'Practice', 'm:' + id + ':' + part);
      if (ok !== false) gained = stars;
    }
    var total = (m.stars || 0) + gained;
    call('missionDone', id, part, total);
    districtCards(mission(id) && mission(id).district);
    return gained;
  }
  // district-level cards (lead request): hooks when all LINK missions done, four-fakes when all HUNT missions done
  function districtCards(did) {
    var d = district(did); if (!d) return;
    var ms = d.missions || [];
    if (!ms.length || !ms.every(isDone)) return;
    if (did === 'link') call('giveCard', 'hooks');
    if (did === 'hunt') call('giveCard', 'four-fakes');
  }
  function personOf(who) {
    who = String(who || '');
    if (/^system$/i.test(who)) return { kind: 'sys' };
    if (/^sonia$/i.test(who)) return { kind: 'sonia', c: PEOPLE.Sonia.c };
    var p = PEOPLE[who] || { c: 'linear-gradient(135deg,#64748b,#94a3b8)' };
    return { kind: p.me ? 'me' : 'them', c: p.c };
  }
  function lineEl(l) {
    var p = personOf(l.who);
    if (p.kind === 'sys') return h('div', { class: 'qm-line is-sys' }, h('div', { class: 'qm-bub', text: l.text }));
    return h('div', { class: 'qm-line is-' + p.kind }, [
      h('span', { class: 'qm-av', style: 'background:' + p.c, text: p.kind === 'sonia' ? 'S' : String(l.who || '?').charAt(0) }),
      h('div', { class: 'qm-bub' }, [p.kind === 'me' ? null : h('span', { class: 'qm-who', text: p.kind === 'sonia' ? 'Sonia · inner voice' : l.who }), l.text])
    ]);
  }
  function chatHead(title, sub) {
    return h('div', { class: 'qm-chat-h' }, [
      h('span', { class: 'qm-chat-ava' }, ['Ploy', 'Mint', 'Fah', 'Pim'].map(function (n) { return h('i', { style: 'background:' + PEOPLE[n].c, text: n.charAt(0) }); })),
      h('div', {}, [h('b', { text: title }), h('span', { text: sub })])
    ]);
  }
  function staticChat(lines, title, sub) {
    return h('div', { class: 'qm-chat' }, [chatHead(title, sub), h('div', { class: 'qm-lines' }, (lines || []).map(lineEl))]);
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, RM ? 30 : ms); }); }

  /* =====================================================================
     DISTRICT VIEW
     ===================================================================== */
  var D = { theme: 'paper' };
  D.mount = function (el, params, r) {
    var id = argId(params, r);
    var d = district(id);
    D._alive = true;
    if (!d) {
      el.appendChild(h('div', { class: 'qm' }, h('div', { class: 'qm-empty' }, [h('h2', { text: 'District not found' }), h('p', { text: 'This part of the city is still loading.' }),
        h('button', { class: 'qm-btn qm-btn-main', type: 'button', onclick: function () { call('go', '#hq'); } }, 'Back to HQ')])));
      return;
    }
    var color = colorOf(d), route = routeOf(d);
    var root = h('div', { class: 'qm qm-district', 'data-district': d.id, style: '--rc:' + color + ';--rs:' + softOf(d) });
    // ---- hero with the 3D scene
    var hero = h('header', { class: 'qm-hero' });
    var sig = signalOf(d.id);
    mountScene(hero, d.id);
    hero.appendChild(h('div', { class: 'qm-shade' }));
    hero.appendChild(h('button', { class: 'qm-backbtn', type: 'button', onclick: function () { call('go', '#hq'); } }, '← City map'));
    hero.appendChild(h('div', { class: 'qm-hero-in' }, [
      h('span', { class: 'qm-rbadge', text: (d.icon ? d.icon + ' ' : '') + (route === 'ALL' ? 'All routes' : route + ' route') }),
      h('h1', { class: 'qm-h1', text: d.name || d.id }),
      h('p', { class: 'qm-place', text: d.place || '' }),
      h('div', { class: 'qm-signal' }, [h('span', { text: 'Signal' }), h('span', { class: 'qm-signal-bar' }, h('i', { style: 'width:' + sig + '%' })), h('b', { text: sig + '%' })])
    ]));
    root.appendChild(hero);
    // ---- body
    var wrap = h('div', { class: 'qm-wrap' });
    var ms = (d.missions || []).filter(mission);
    var allDone = ms.length > 0 && ms.every(isDone);
    wrap.appendChild(h('div', { class: 'qm-grid2' }, [
      h('div', {}, [
        d.problem ? h('div', { class: 'qm-problem' }, [h('div', { class: 'qm-k', text: 'What went wrong' }), h('p', { text: d.problem })]) : null
      ]),
      staticChat(d.intro, d.name || 'Crew chat', 'Road to 14 March · crew chat')
    ]));
    if (d.id === 'exam' || !ms.length) {
      wrap.appendChild(h('h2', { class: 'qm-h2', text: 'Ready when you are' }));
      wrap.appendChild(h('div', { class: 'qm-exam-cta' }, [
        h('button', { class: 'qm-btn qm-btn-gold', type: 'button', 'data-act': 'exam', onclick: function () { call('go', '#exam'); } }, '🏛️ Enter the Exam Hall'),
        h('button', { class: 'qm-btn', type: 'button', onclick: function () { call('go', '#daily'); } }, '📡 Daily Signal'),
        h('button', { class: 'qm-btn', type: 'button', onclick: function () { call('go', '#traps'); } }, '🪤 My Traps')
      ]));
      if (d.outro && d.outro.length) { wrap.appendChild(h('h2', { class: 'qm-h2', text: 'Sonia’s last word' })); wrap.appendChild(staticChat(d.outro, d.name, 'Before you begin')); }
      root.appendChild(wrap); el.appendChild(root); return;
    }
    var nextId = firstOpen(d);
    wrap.appendChild(h('h2', { class: 'qm-h2' }, ['Missions', h('small', { text: ms.filter(isDone).length + ' of ' + ms.length + ' done' })]));
    var list = h('div', { class: 'qm-missions' });
    ms.forEach(function (mid, i) {
      var m = mission(mid), st = mstate(mid), done = isDone(mid), pd = partsDone(mid);
      var card = h('button', { class: 'qm-mcard' + (done ? ' is-done' : '') + (mid === nextId ? ' is-next' : ''), type: 'button', 'data-mission': mid, onclick: function () { call('sfx', 'tap'); call('go', '#mission/' + mid); } }, [
        h('div', { class: 'qm-mtop' }, [h('span', { class: 'qm-mnum', text: 'Mission ' + (i + 1) + (done ? ' · ✓ done' : mid === nextId ? ' · next' : '') }), h('span', { class: 'qm-mstars', text: '★ ' + (st.stars || 0) })]),
        h('h3', { class: 'qm-mtitle', text: m.title }),
        h('div', { class: 'qm-lanes' }, (m.lanes || [m.lane]).filter(Boolean).map(function (l) { return h('span', { class: 'qm-lane', text: LANE_NAMES[l] || l }); })),
        m.goal ? h('p', { class: 'qm-mgoal', text: m.goal }) : null,
        h('div', { class: 'qm-parts' }, PARTS.map(function (p) { return h('span', { class: 'qm-part' + (st[p[0]] ? ' is-on' : '') }, [h('i'), p[1]]); })),
        h('span', { class: 'qm-mgo', text: done ? 'Replay ↺' : pd ? 'Continue → (' + pd + '/4)' : 'Start →' })
      ]);
      list.appendChild(card);
    });
    wrap.appendChild(list);
    // ---- boss lab
    if (d.boss) {
      var bossKey = d.boss.id || ('boss-' + d.id);
      var solved = !!(S().labs && S().labs[bossKey] && S().labs[bossKey].solved);
      var boss = h('div', { class: 'qm-boss' + (allDone ? '' : ' is-locked'), 'data-boss': d.id }, [
        h('div', { class: 'qm-k', text: allDone ? (solved ? '★ Boss lab · cleared' : '⚡ Boss lab · unlocked') : '🔒 Boss lab' }),
        h('h3', { text: d.boss.title || 'The final challenge' }),
        h('p', { text: allDone ? 'One long conversation, one lost message. Every step you have trained, all at once.' : 'Finish all ' + ms.length + ' missions here to unlock the boss lab.' }),
        allDone ? h('button', { class: 'qm-btn qm-btn-gold', type: 'button', 'data-act': 'boss', onclick: function () { openBoss(d); } }, solved ? 'Play again' : 'Take on the boss →') : null
      ]);
      wrap.appendChild(boss);
    }
    if (allDone && d.outro && d.outro.length) {
      wrap.appendChild(h('h2', { class: 'qm-h2', text: '📶 Signal restored' }));
      wrap.appendChild(staticChat(d.outro, d.name, 'Road to 14 March · crew chat'));
      var nx = nextMissionAfter(ms[ms.length - 1]);
      var nm = nx && mission(nx), nd = nm && district(nm.district);
      wrap.appendChild(h('div', { class: 'qm-nextbar' }, [h('span', { text: nd ? 'Next stop: ' + nd.name : 'All districts restored. Time for the Exam Hall.' }),
        h('button', { class: 'qm-btn qm-btn-main', type: 'button', onclick: function () { call('go', nd ? '#district/' + nd.id : '#exam'); } }, nd ? 'Go to ' + nd.name + ' →' : 'Exam Hall →')]));
    }
    root.appendChild(wrap);
    el.appendChild(root);
    D._root = root;
  };
  function mountScene(hero, id) {
    hero.appendChild(h('div', { class: 'qm-grad' }));
    var host = h('div', { class: 'qm-scene' });
    hero.appendChild(host);
    function mount3d() {
      var canvas = h('canvas', { class: 'qm-canvas', 'aria-hidden': 'true' });
      host.appendChild(canvas);
      D._scene = World3D.mountMap(canvas, { focus: id, signals: allSignals(), interactive: false, labels: false });
    }
    function mountFallback() {
      if (!(window.WorldFallback && typeof WorldFallback.mount === 'function')) return;
      var fb = h('div', { class: 'qm-fallback' });
      host.appendChild(fb);
      D._scene = WorldFallback.mount(fb, { focus: id, signals: allSignals(), interactive: false, labels: false });
    }
    try {
      if (window.World3D && typeof World3D.mountMap === 'function') { mount3d(); return; }
      mountFallback();
      // world3d.js is an ES module and loads after the classic scripts: upgrade to 3D when it arrives
      var onReady = function () {
        window.removeEventListener('world3d-ready', onReady);
        D._onReady = null;
        if (!host.isConnected || !window.World3D || typeof World3D.mountMap !== 'function') return;
        if (World3D.webgl === false) return; // no WebGL / reduced motion: keep the illustrated skyline
        try {
          if (D._scene && typeof D._scene.destroy === 'function') D._scene.destroy();
          while (host.firstChild) host.removeChild(host.firstChild);
          mount3d();
        } catch (e) { if (window.console) console.warn('district 3D upgrade', e); }
      };
      D._onReady = onReady;
      window.addEventListener('world3d-ready', onReady);
    } catch (e) { if (window.console) console.warn('district scene', e); }
  }
  function openBoss(d) {
    var sheet = h('div', { class: 'qm-sheet qm', role: 'dialog', 'aria-label': d.boss.title || 'Boss lab', style: '--rc:' + colorOf(d) + ';--rs:' + softOf(d) });
    var inner = h('div', { class: 'qm-sheet-in' });
    var ctl = null;
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    function close(quiet) { document.removeEventListener('keydown', onKey); if (ctl) ctl.destroy(); ctl = null; if (sheet.parentNode) sheet.parentNode.removeChild(sheet); document.body.style.overflow = ''; var was = D._sheet; D._sheet = null; if (was && quiet !== true) call('rerender'); }
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    inner.appendChild(h('button', { class: 'qm-sheet-x', type: 'button', onclick: function () { close(); } }, '✕ Close'));
    var host = h('div');
    inner.appendChild(host);
    sheet.appendChild(inner);
    document.body.appendChild(sheet);
    D._sheet = { close: close };
    ctl = window.QLabs ? QLabs.mount(host, d.boss, {
      key: d.boss.id || ('boss-' + d.id),
      onDone: function (res) {
        if (res.solved) {
          call('award', res.firstTry ? 20 : 10, 'Boss lab', 'boss:' + d.id);
          if (d.id === 'safe') call('giveCard', 'six-signs');
        }
        close();
      }
    }) : null;
    call('sfx', 'whoosh');
  }
  D.unmount = function () {
    if (D._sheet) { try { D._sheet.close(true); } catch (e) {} }
    if (D._onReady) { window.removeEventListener('world3d-ready', D._onReady); D._onReady = null; }
    if (D._scene && typeof D._scene.destroy === 'function') { try { D._scene.destroy(); } catch (e) {} }
    D._scene = null; D._root = null;
  };

  /* =====================================================================
     MISSION VIEW
     ===================================================================== */
  var M = { theme: 'paper' };
  M.mount = function (el, params, r) {
    var id = argId(params, r);
    var m = mission(id);
    var alive = { v: true };
    M._alive = alive;
    M._ctl = null;
    if (!m) {
      el.appendChild(h('div', { class: 'qm' }, h('div', { class: 'qm-empty' }, [h('h2', { text: 'Mission not found' }), h('p', { text: 'This mission is still loading.' }),
        h('button', { class: 'qm-btn qm-btn-main', type: 'button', onclick: function () { call('go', '#hq'); } }, 'Back to HQ')])));
      return;
    }
    var d = district(m.district) || { id: m.district, name: 'District', route: (m.practice && m.practice.route) || '' };
    var color = colorOf(d);
    var root = h('div', { class: 'qm qm-mission', 'data-mission': id, style: '--rc:' + color + ';--rs:' + softOf(d) });
    var stepper = h('div', { class: 'qm-stepper', role: 'tablist' });
    var top = h('div', { class: 'qm-top' }, h('div', { class: 'qm-top-in' }, [
      h('div', { class: 'qm-top-row' }, [
        h('button', { class: 'qm-top-back', type: 'button', onclick: function () { call('go', '#district/' + d.id); } }, '← ' + (d.name || 'Back')),
        h('div', { class: 'qm-top-t' }, [h('b', { text: m.title }), h('span', { text: routeOf(d) + ' · ' + (m.lanes || [m.lane]).filter(Boolean).map(function (l) { return (LANE_NAMES[l] || l).replace(/^\S+\s/, ''); }).join(' + ') })])
      ]),
      stepper
    ]));
    var body = h('div', { class: 'qm-body' });
    root.appendChild(top); root.appendChild(body);
    el.appendChild(root);
    var cur = null;
    var stepBtns = {};
    PARTS.forEach(function (p, i) {
      var b = h('button', { class: 'qm-st', type: 'button', role: 'tab', 'data-part': p[0], onclick: function () { show(p[0]); } }, [h('i', { text: String(i + 1) }), h('span', { text: p[1] })]);
      stepBtns[p[0]] = b; stepper.appendChild(b);
    });
    function refreshStepper() {
      var st = mstate(id);
      PARTS.forEach(function (p, i) {
        var b = stepBtns[p[0]];
        b.classList.toggle('is-done', !!st[p[0]]);
        b.classList.toggle('is-cur', cur === p[0]);
        b.querySelector('i').textContent = st[p[0]] && cur !== p[0] ? '✓' : String(i + 1);
      });
    }
    function clearBody() {
      if (M._ctl) { try { (M._ctl.destroy || M._ctl.unmount || function () {}).call(M._ctl); } catch (e) {} M._ctl = null; }
      while (body.firstChild) body.removeChild(body.firstChild);
    }
    function show(part) {
      if (!alive.v) return;
      clearBody();
      cur = part;
      refreshStepper();
      try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) { window.scrollTo(0, 0); }
      if (part === 'story') renderStory();
      else if (part === 'learn') renderLearn();
      else if (part === 'lab') renderLab();
      else if (part === 'practice') renderPractice();
      else if (part === 'reward') renderReward();
    }
    function nextPart(part) { var i = -1; PARTS.forEach(function (p, k) { if (p[0] === part) i = k; }); return PARTS[i + 1] ? PARTS[i + 1][0] : 'reward'; }
    function intro(title, text) { return h('div', { class: 'qm-intro' }, [h('h2', { text: title }), text ? h('p', { text: text }) : null]); }

    /* ---- 1 Story ---- */
    function renderStory() {
      var wrapS = h('div', { class: 'qm-story' });
      wrapS.appendChild(intro('Story', m.goal || ''));
      var lines = h('div', { class: 'qm-lines', 'aria-live': 'polite' });
      var foot = h('div', { class: 'qm-chat-foot' });
      var chat = h('div', { class: 'qm-chat' }, [chatHead('Road to 14 March', 'Ploy, Mint, Fah, Pim · Sonia'), lines, foot]);
      wrapS.appendChild(chat);
      body.appendChild(wrapS);
      var story = m.story || [];
      var shown = 0, skipping = false;
      var skip = h('button', { class: 'qm-btn qm-btn-ghost', type: 'button', 'data-act': 'skip', onclick: function () { skipping = true; finishStory(); } }, 'Skip story ▸▸');
      var go = h('button', { class: 'qm-btn qm-btn-main', type: 'button', 'data-act': 'next', disabled: true, onclick: function () { done(); } }, 'Continue to Learn →');
      foot.appendChild(skip); foot.appendChild(go);
      function finishStory() {
        if (skipping) { try { if (window.QVoice) QVoice.stop(); } catch (e) {} }
        while (shown < story.length) { lines.appendChild(lineEl(story[shown])); shown++; }
        var t = lines.querySelector('.qm-typing'); if (t) t.parentNode.removeChild(t);
        go.disabled = false; skip.style.display = 'none';
      }
      function done() { completePart(id, 'story', PART_STARS.story); show('learn'); }
      (async function play() {
        for (; shown < story.length;) {
          if (!alive.v || skipping || cur !== 'story') return;
          var l = story[shown];
          var p = personOf(l.who);
          if (p.kind !== 'sys' && shown > 0) {
            var t = h('div', { class: 'qm-typing' + (p.kind === 'me' ? ' is-me' : '') }, [h('i'), h('i'), h('i')]);
            if (p.kind === 'me') t.style.alignSelf = 'flex-end', t.style.marginLeft = '0';
            lines.appendChild(t);
            await wait(Math.min(1400, 450 + String(l.text).length * 9));
            if (t.parentNode) t.parentNode.removeChild(t);
          }
          if (!alive.v || skipping || cur !== 'story') return;
          lines.appendChild(lineEl(l));
          call('sfx', 'send');
          shown++;
          if (p.kind !== 'sys' && window.QVoice && QVoice.on() && QVoice.has(l.text)) { await QVoice.sayWait(l.text); await wait(200); }
          else await wait(350);
        }
        if (alive.v && cur === 'story') finishStory();
      })();
    }

    /* ---- 2 Learn ---- */
    function renderLearn() {
      body.appendChild(intro('Learn the route', 'Tap each step to flip it. Read all four, then try them in the lab.'));
      var grid = h('div', { class: 'qm-learn' });
      var learn = m.learn || [];
      var read = {};
      var bar = h('div', { class: 'qm-nextbar' });
      var count = h('span', { text: '0 of ' + learn.length + ' steps read' });
      var go = h('button', { class: 'qm-btn qm-btn-main', type: 'button', 'data-act': 'next', disabled: true, onclick: function () { completePart(id, 'learn', PART_STARS.learn); show('lab'); } }, 'Go to the Lab →');
      if (mstate(id).learn) go.disabled = false;
      learn.forEach(function (c, i) {
        var card = h('div', { class: 'qm-flip', role: 'button', tabindex: '0', 'data-learn': i, 'aria-label': 'Step ' + c.letter + ': ' + c.word + '. Tap to flip.' }, [
          h('span', { class: 'qm-read', text: '✓ read' }),
          h('div', { class: 'qm-flip-in' }, [
            h('div', { class: 'qm-face qm-front' }, [h('div', { class: 'qm-bigl', text: c.letter }), h('div', { class: 'qm-word', text: c.word }), h('p', { class: 'qm-ask', text: c.ask }), h('div', { class: 'qm-tap', text: 'Tap to flip ↻' })]),
            h('div', { class: 'qm-face qm-back' }, [h('div', { class: 'qm-k', text: c.letter + ' · ' + c.word }), h('p', { class: 'qm-explain', text: c.explain }), c.example ? h('p', { class: 'qm-ex', text: c.example }) : null])
          ])
        ]);
        card.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); card.click(); } });
        card.addEventListener('click', function () {
          card.classList.toggle('is-flipped');
          call('sfx', 'whoosh');
          try { if (window.QVoice) { if (card.classList.contains('is-flipped')) QVoice.say(c.explain); else QVoice.stop(); } } catch (e) {}
          if (!read[i]) {
            read[i] = 1; card.classList.add('is-read');
            var n = Object.keys(read).length;
            count.textContent = n + ' of ' + learn.length + ' steps read';
            if (n >= learn.length) { go.disabled = false; call('sfx', 'good'); }
          }
        });
        grid.appendChild(card);
      });
      body.appendChild(grid);
      bar.appendChild(count); bar.appendChild(go);
      body.appendChild(bar);
    }

    /* ---- 3 Lab ---- */
    function renderLab() {
      body.appendChild(intro('Lab: try it and see what happens', 'Walk the steps first. Then explore: every wrong option has a consequence.'));
      var host = h('div');
      body.appendChild(host);
      if (!window.QLabs || !m.lab) { host.appendChild(h('div', { class: 'qm-ph', text: 'The lab is loading…' })); return; }
      M._ctl = QLabs.mount(host, m.lab, {
        key: m.lab.id || ('lab-' + id),
        onDone: function (res) {
          completePart(id, 'lab', res.solved ? (res.firstTry ? 10 : 5) : 0);
          show('practice');
        }
      });
    }

    /* ---- 4 Practice ---- */
    function renderPractice() {
      body.appendChild(intro('Practice: 6 exam-style questions', 'The step cards fade out as you go. Stars: 10 first try, 5 second, 2 third.'));
      var host = h('div');
      body.appendChild(host);
      var spec = {};
      var src = m.practice || {};
      for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) spec[k] = src[k];
      spec.missionId = id;
      if (!spec.n) spec.n = 6;
      if (!window.QPractice || typeof QPractice.mount !== 'function') {
        host.appendChild(h('div', { class: 'qm-ph' }, [h('p', { text: 'Practice questions are still loading.' }),
          h('button', { class: 'qm-btn', type: 'button', onclick: function () { show('practice'); } }, 'Try again')]));
        return;
      }
      M._ctl = QPractice.mount(host, spec, {
        onDone: function (res) {
          res = res || {};
          var m0 = mstate(id);
          var prevBest = m0.pb || 0;
          var stars = Math.max(0, Math.round(res.stars || 0));
          var gain = Math.max(0, stars - prevBest);
          if (gain) call('award', gain, 'Practice');
          call('missionDone', id, 'practice', (m0.stars || 0) + gain);
          var bm = mstate(id); if (bm && Q.S) bm.pb = Math.max(prevBest, stars);
          if (m.card) call('giveCard', m.card);
          districtCards(m.district);
          show('reward');
        }
      });
    }

    /* ---- Reward: the earned card ---- */
    function renderReward() {
      PARTS.forEach(function (p) { stepBtns[p[0]].classList.remove('is-cur'); });
      var c = (quest().cards || {})[m.card] || { title: m.title, points: [], icon: '🃏' };
      var nx = nextMissionAfter(id);
      var nm = nx && mission(nx);
      var box = h('div', { class: 'qm-reward', 'data-reward': m.card || '' }, [
        h('h2', { text: '🃏 Review card earned' }),
        h('p', { text: 'Mission complete. This card is now in your Review Cards.' }),
        h('div', { class: 'qm-kcard' }, h('div', { class: 'qm-kcard-in' }, [
          h('div', { class: 'qm-kface qm-kfront' }, [
            h('div', { class: 'qm-kicon', text: c.icon || '🃏' }),
            h('div', { class: 'qm-kroute', text: (c.route || routeOf(d)) + ' · review card' }),
            h('div', { class: 'qm-ktitle', text: c.title }),
            h('ul', { class: 'qm-kpts' }, (c.points || []).map(function (p) { return h('li', { text: p }); })),
            c.example ? h('div', { class: 'qm-kex', text: c.example }) : null,
            h('span', { class: 'qm-shine' })
          ]),
          h('div', { class: 'qm-kface qm-kback', text: '★' })
        ])),
        h('div', { class: 'qm-row' }, [
          nm ? h('button', { class: 'qm-btn qm-btn-main', type: 'button', 'data-act': 'next-mission', onclick: function () { call('go', '#mission/' + nx); } }, 'Next mission: ' + nm.title + ' →')
            : h('button', { class: 'qm-btn qm-btn-gold', type: 'button', 'data-act': 'exam', onclick: function () { call('go', '#exam'); } }, 'All missions done: Exam Hall →'),
          h('button', { class: 'qm-btn', type: 'button', onclick: function () { call('go', '#district/' + d.id); } }, 'Back to ' + (d.name || 'district')),
          h('button', { class: 'qm-btn qm-btn-ghost', type: 'button', onclick: function () { call('go', '#cards'); } }, 'All cards')
        ])
      ]);
      body.appendChild(box);
      setTimeout(function () { call('sfx', 'card'); }, RM ? 0 : 500);
      cur = 'reward';
    }

    // start at the first unfinished part
    var st0 = mstate(id), start = 'story';
    for (var i = 0; i < PARTS.length; i++) { if (!st0[PARTS[i][0]]) { start = PARTS[i][0]; break; } }
    if (st0.practice) start = 'story';
    show(start);
  };
  M.unmount = function () {
    if (M._alive) M._alive.v = false;
    if (M._ctl) { try { (M._ctl.destroy || M._ctl.unmount || function () {}).call(M._ctl); } catch (e) {} M._ctl = null; }
  };

  Q.views.district = D;
  Q.views.mission = M;
  window.QMission = { PATH: PATH, nextMissionAfter: nextMissionAfter };
})();
