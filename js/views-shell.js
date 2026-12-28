/* ===========================================================================
   TCAS QUEST — views-shell.js  (owner A)
   Q.views.login · hq · briefing · cards · traps · locker
   =========================================================================== */
(function () {
  'use strict';
  var Q = window.Q;
  if (!Q) return;
  var el = Q.el, esc = Q.esc;
  function QD() { return window.QUEST || {}; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

  /* ------------------------------------------------ shared route facts */
  var ROUTES = {
    SAFE: { color: '#0f766e', what: 'conversations', items: 'Items 1–20', icon: '💬', district: 'safe',
      steps: [['S', 'Scan', 'Look at the four options only: 💬 bubble, 🧸 sticker or 🪧 sign?'],
              ['A', 'Ahead', 'Jump to the line after the blank: what does it need? The return answers the serve.'],
              ['F', 'Flashback', 'Scroll up: who is talking, and what just happened?'],
              ['E', 'Echo', 'Read the line before + your answer + the line after as one exchange.']] },
    SLOT: { color: '#1d4ed8', what: 'text completion', items: 'Items 61–75', icon: '⌨️', district: 'slot',
      steps: [['S', 'Shape', 'What changes across the four options? FORM, LINK-WORD, ORDER or MEAN.'],
              ['L', 'Left & right', 'What do the neighbour words need?'],
              ['O', 'Outside', 'Time words, linkers, meaning and agreement in the wider sentence.'],
              ['T', 'Try it', 'Read the whole sentence aloud in your head.']] },
    LINK: { color: '#7c3aed', what: 'paragraph order', items: 'Items 76–80', icon: '🔗', district: 'link',
      steps: [['L', 'Leader', 'Which sentence can open? General, no pointer (this, it), no linker (However).'],
              ['I', 'Identify hooks', 'Circle the pointers, signs and repeats.'],
              ['N', 'Next pairs', 'Which two must touch? Lock a pair and cut the orders that break it.'],
              ['K', 'Key check', 'Read the chain aloud from start to end.']] },
    HUNT: { color: '#be185d', what: 'all reading', items: 'Items 21–60', icon: '📰', district: 'hunt',
      steps: [['H', 'Head the question', 'What kind? BIG picture, DETAIL & NOT-EXCEPT, INFER, WORD or NUMBERS.'],
              ['U', 'Underline', 'Mark two key words, then go to that part of the text.'],
              ['N', 'Narrow it', 'Cross out the fakes: not there, twisted, too big or too small, true but off-question.'],
              ['T', 'Test it', 'Point to the proof.']] }
  };
  Q.ROUTES = Q.ROUTES || ROUTES;
  Q.stepName = Q.stepName || function (route, letter) {
    var r = ROUTES[String(route || '').toUpperCase()];
    if (!r || !letter) return letter || '';
    var s = r.steps.filter(function (x) { return x[0] === String(letter).toUpperCase(); })[0];
    return s ? s[1] : letter;
  };
  var PATH = [
    { id: 'briefing', name: 'Briefing', place: 'School · Chapter 0', route: 'ALL', color: '#d4a017', icon: '🗺️', hash: '#briefing' },
    { id: 'link', name: 'Chain Bridge', route: 'LINK', color: '#7c3aed', icon: '🔗' },
    { id: 'safe', name: 'Chat Harbour', route: 'SAFE', color: '#0f766e', icon: '💬' },
    { id: 'slot', name: 'Keyboard Workshop', route: 'SLOT', color: '#1d4ed8', icon: '⌨️' },
    { id: 'hunt', name: 'Newsroom Tower', route: 'HUNT', color: '#be185d', icon: '📰' },
    { id: 'exam', name: 'Exam Hall', route: 'ALL', color: '#d4a017', icon: '🏛️', hash: '#exam' }
  ];
  function pathInfo(p) {
    var d = (p.id === 'briefing' ? null : Q.district(p.id)) || {};
    return {
      id: p.id, name: d.name || p.name, place: d.place || p.place || '', route: String(d.route || p.route).toUpperCase(),
      color: d.color || p.color, icon: d.icon || p.icon, hash: p.hash || '#district/' + p.id,
      missions: arr(d.missions), problem: d.problem || ''
    };
  }

  var CREW = {
    Ploy: { c: '#d4a017', i: 'Pl' }, Mint: { c: '#34b38a', i: 'M' }, Fah: { c: '#4f9be8', i: 'F' },
    Pim: { c: '#e879a6', i: 'Pi' }, Sonia: { c: '#a78bfa', i: '✦' }, System: { c: '#64748b', i: '!' }
  };
  function crewTag(who) {
    var c = CREW[who] || { c: '#94a3b8', i: (who || '?').charAt(0) };
    return el('span', { class: 'crew-dot', style: { background: c.c }, 'aria-hidden': 'true' }, c.i);
  }

  /* Story overlay: lines one by one, always skippable. */
  function storyOverlay(lines, opts) {
    opts = opts || {};
    lines = arr(lines).filter(function (l) { return l && l.text; });
    if (!lines.length) { if (opts.onDone) opts.onDone(); return null; }
    var i = 0, closed = false;
    var list = el('div', { class: 'story-list', 'aria-live': 'polite' });
    var nextBtn = el('button', { class: 'btn btn-gold', type: 'button', id: 'story-next' }, 'Next ›');
    var skip = el('button', { class: 'btn btn-ghost', type: 'button', id: 'story-skip' }, 'Skip story');
    var box = el('div', { class: 'story-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title || 'Story' }, [
      el('div', { class: 'story-card' }, [
        el('div', { class: 'story-head' }, [el('span', { class: 'kicker' }, opts.kicker || 'Road to 14 March'), el('h2', {}, opts.title || 'Revision night')]),
        list,
        el('div', { class: 'story-actions' }, [skip, nextBtn])
      ])
    ]);
    function show() {
      var l = lines[i];
      var sys = l.who === 'System';
      var row = el('div', { class: 'story-line' + (sys ? ' sys' : '') + (l.who === 'Sonia' ? ' sonia' : '') + (l.who === 'Ploy' ? ' me' : '') }, sys ? [el('span', { class: 'sys-chip' }, l.text)] : [
        crewTag(l.who), el('div', { class: 'story-bubble' }, [el('b', {}, l.who), el('span', {}, l.text)])
      ]);
      list.appendChild(row);
      requestAnimationFrame(function () { row.classList.add('in'); });
      list.scrollTop = list.scrollHeight;
      nextBtn.textContent = i >= lines.length - 1 ? (opts.doneLabel || 'Let’s go') : 'Next ›';
      Q.sfx(sys ? 'snap' : 'send');
      if (!sys) { try { if (window.QVoice) QVoice.say(l.text); } catch (e) {} }
      row.addEventListener('click', function () { try { if (window.QVoice) QVoice.say(l.text, true); } catch (e) {} });
    }
    function close(finished) {
      if (closed) return; closed = true;
      try { if (window.QVoice) QVoice.stop(); } catch (e) {}
      if (box.parentNode) box.parentNode.removeChild(box);
      document.removeEventListener('keydown', key);
      if (opts.onDone) opts.onDone();
      if (finished === true && opts.onFinish) opts.onFinish();
    }
    function key(e) { if (e.key === 'Escape') close(); }
    nextBtn.addEventListener('click', function () { if (i >= lines.length - 1) close(true); else { i++; show(); } });
    skip.addEventListener('click', function () { close(); });
    document.addEventListener('keydown', key);
    document.body.appendChild(box);
    show();
    setTimeout(function () { try { nextBtn.focus({ preventScroll: true }); } catch (e) {} }, 50);
    return { close: close, el: box };
  }
  Q.storyOverlay = Q.storyOverlay || storyOverlay;

  /* =================================================================
     LOGIN
     ================================================================= */
  Q.views.login = {
    theme: 'dusk',
    mount: function (host) {
      var mode = 'in';
      var cd = Q.countdown();
      var msg = el('p', { class: 'form-msg', role: 'alert' });
      var fId = el('input', { id: 'li-id', name: 'id', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', placeholder: 'e.g. m6-ploy', required: true });
      var fPw = el('input', { id: 'li-pw', name: 'pw', type: 'password', autocomplete: 'current-password', placeholder: '••••', required: true });
      var fName = el('input', { id: 'li-name', name: 'name', autocomplete: 'nickname', placeholder: 'Your nickname', maxlength: '40' });
      var nameRow = el('label', { class: 'field', hidden: true }, [el('span', {}, 'Nickname'), fName]);
      var submit = el('button', { class: 'btn btn-gold btn-block', type: 'submit', id: 'li-submit' }, 'Sign in');
      var tabIn = el('button', { type: 'button', class: 'tab on', role: 'tab', 'aria-selected': 'true' }, 'Sign in');
      var tabNew = el('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': 'false', id: 'li-tab-new' }, 'Create account');
      var hint = el('p', { class: 'form-hint' });
      function setMode(m) {
        mode = m;
        tabIn.classList.toggle('on', m === 'in'); tabNew.classList.toggle('on', m === 'new');
        tabIn.setAttribute('aria-selected', m === 'in'); tabNew.setAttribute('aria-selected', m === 'new');
        nameRow.hidden = m !== 'new';
        submit.textContent = m === 'in' ? 'Sign in' : 'Create my account';
        fPw.setAttribute('autocomplete', m === 'in' ? 'current-password' : 'new-password');
        hint.textContent = m === 'in' ? 'Use the same student ID and password as the TCAS70 Launchpad. Your progress there stays safe.'
          : 'Pick an ID your teacher will recognise (3–24 letters, numbers, dots or dashes). Already on the TCAS70 Launchpad? Sign in instead.';
      }
      setMode('in');
      tabIn.addEventListener('click', function () { setMode('in'); msg.textContent = ''; Q.sfx('tap'); });
      tabNew.addEventListener('click', function () { setMode('new'); msg.textContent = ''; Q.sfx('tap'); });
      var form = el('form', { class: 'login-form', novalidate: true }, [
        el('div', { class: 'tabs', role: 'tablist' }, [tabIn, tabNew]),
        el('label', { class: 'field' }, [el('span', {}, 'Student ID'), fId]),
        el('label', { class: 'field' }, [el('span', {}, 'Password'), fPw]),
        nameRow, msg, submit, hint
      ]);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var id = fId.value.trim().toLowerCase(), pw = fPw.value;
        if (!id || !pw) { msg.textContent = 'Type your student ID and password.'; Q.sfx('bad'); return; }
        msg.textContent = '';
        submit.disabled = true; submit.classList.add('busy');
        submit.textContent = mode === 'in' ? 'Signing in…' : 'Creating…';
        var p = mode === 'in' ? Q.signIn(id, pw) : Q.register(id, pw, fName.value.trim() || id);
        p.then(function (r) {
          if (r && r.ok) { Q.sfx('good'); Q.go('#hq'); return; }
          msg.textContent = (r && r.error) || 'That did not work. Try again.';
          Q.sfx('bad');
        }, function () { msg.textContent = 'Can\'t reach the class server. Check your internet and try again.'; })
          .then(function () { submit.disabled = false; submit.classList.remove('busy'); setMode(mode); });
      });
      var guest = el('button', { class: 'btn btn-ghost btn-block', type: 'button', id: 'li-guest', onclick: function () { Q.sfx('tap'); Q.enterGuest(); Q.go('#hq'); } }, 'Try as guest');
      host.appendChild(el('div', { class: 'login-wrap' }, [
        el('div', { class: 'login-sky', 'aria-hidden': 'true', html: skylineSVG() }),
        el('section', { class: 'login-hero' }, [
          el('div', { class: 'login-avatar', 'aria-hidden': 'true', html: window.QAvatar ? QAvatar.svg({ height: 430 }) : '' }),
          el('div', { class: 'login-copy' }, [
            el('p', { class: 'kicker' }, 'TCAS70 A-Level English (82)'),
            el('h1', { class: 'login-title' }, ['TCAS ', el('span', {}, 'Quest')]),
            el('p', { class: 'login-sub' }, 'Road to 14 March. Four routes, one city, eighty questions.'),
            el('p', { class: 'login-days' }, cd.done ? 'Exam day — good luck!' : [el('b', {}, String(cd.days)), ' days to go · Sun 14 Mar 2027, 11:00'])
          ])
        ]),
        el('section', { class: 'login-card glass' }, [form, el('div', { class: 'or' }, el('span', {}, 'or')), guest,
          el('p', { class: 'form-hint small' }, 'Guest progress stays on this device only. Your teacher will not see it.')])
      ]));
      setTimeout(function () { try { if (window.innerWidth > 900) fId.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
  };

  /* A calm Bangkok skyline at dusk (SVG): login background and the last
     fallback for the HQ map when neither World3D nor WorldFallback exists. */
  function skylineSVG() {
    var b = [];
    var W = 1200, H = 420;
    b.push('<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">');
    b.push('<defs><linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1526" stop-opacity="0"/><stop offset=".55" stop-color="#3b2f5c" stop-opacity=".55"/><stop offset="1" stop-color="#e0915a" stop-opacity=".5"/></linearGradient>' +
      '<linearGradient id="rivg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#25345c"/><stop offset="1" stop-color="#0b1428"/></linearGradient></defs>');
    b.push('<rect width="' + W + '" height="' + H + '" fill="url(#skyg)"/>');
    b.push('<circle cx="940" cy="250" r="46" fill="#f6c27a" opacity=".5"/>');
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var x = 0;
    while (x < W) {
      var w = 40 + rnd() * 70, h = 60 + rnd() * 170;
      b.push('<rect x="' + x.toFixed(0) + '" y="' + (330 - h).toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" fill="#121d36"/>');
      for (var wy = 330 - h + 12; wy < 320; wy += 16) for (var wx = x + 8; wx < x + w - 8; wx += 12) if (rnd() < 0.2) b.push('<rect x="' + wx.toFixed(0) + '" y="' + wy.toFixed(0) + '" width="5" height="7" fill="#f3c77a" opacity="' + (0.35 + rnd() * 0.5).toFixed(2) + '"/>');
      x += w + 4;
    }
    b.push('<path d="M0 330 L1200 330 L1200 420 L0 420 Z" fill="url(#rivg)"/>');
    b.push('<path d="M0 362 Q300 352 600 364 T1200 358" stroke="#f3c77a" stroke-opacity=".16" stroke-width="2" fill="none"/>');
    b.push('<path d="M120 330 L120 250 M120 250 Q260 300 400 330 M120 250 Q40 290 0 312" stroke="#a78bfa" stroke-width="3" fill="none" opacity=".7"/>');
    b.push('<path d="M0 300 L1200 300" stroke="#33446c" stroke-width="5"/>');
    b.push('</svg>');
    return b.join('');
  }

  /* =================================================================
     HQ
     ================================================================= */
  var hqState = null;
  Q.views.hq = {
    theme: 'dusk',
    mount: function (host) {
      var S = Q.S, st = hqState = { timers: [], mapMode: '', alive: true };
      var hide = !!S.prefs.hideCountdown;
      var next = Q.nextStep();
      var rank = Q.rank();
      var nCards = Object.keys(S.cards).length, nCardsAll = Object.keys(obj(QD().cards)).length;

      /* countdown */
      var cdNums = {};
      function unit(k, label) { cdNums[k] = el('span', { class: 'cd-num', id: 'cd-' + k }, '00'); return el('div', { class: 'cd-unit' }, [cdNums[k], el('span', { class: 'cd-lab' }, label)]); }
      var cdGrid = el('div', { class: 'cd-grid', 'aria-hidden': 'true' }, [unit('days', 'days'), unit('hrs', 'hrs'), unit('min', 'min'), unit('sec', 'sec')]);
      var cdLive = el('p', { class: 'sr-only' });
      var cdDone = el('p', { class: 'cd-done', hidden: true }, 'Exam day — good luck!');
      var hideBtn = el('button', { type: 'button', class: 'link-btn cd-toggle', id: 'cd-toggle' });
      var cdBox = el('section', { class: 'countdown glass', 'aria-label': 'Countdown to the exam' }, [
        el('div', { class: 'cd-head' }, [el('span', { class: 'kicker' }, 'Countdown to TCAS70'), hideBtn]),
        el('div', { class: 'cd-body' }, [cdGrid, cdDone, cdLive,
          el('p', { class: 'cd-when' }, 'A-Level English (82) · Sunday 14 March 2027 · 11:00–12:30')])
      ]);
      function tick() {
        var c = Q.countdown();
        if (c.done) { cdGrid.hidden = true; cdDone.hidden = false; return; }
        cdNums.days.textContent = String(c.days); cdNums.hrs.textContent = pad(c.hrs); cdNums.min.textContent = pad(c.min); cdNums.sec.textContent = pad(c.sec);
        cdLive.textContent = c.days + ' days, ' + c.hrs + ' hours and ' + c.min + ' minutes to the exam';
      }
      function setHide(h) {
        hide = h; S.prefs.hideCountdown = h ? 1 : 0;
        cdBox.classList.toggle('collapsed', h);
        hideBtn.textContent = h ? 'Show countdown' : 'Hide countdown';
        hideBtn.setAttribute('aria-expanded', h ? 'false' : 'true');
      }
      hideBtn.addEventListener('click', function () { setHide(!hide); Q.sfx('tap'); Q.save('prefs'); });
      setHide(hide); tick();
      st.timers.push(setInterval(tick, 1000));

      /* greeting */
      var hour = new Date(Date.now() + 7 * 3600e3).getUTCHours();
      var hello = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
      var name = (Q.user && !Q.user.guest && (Q.P.displayName || Q.user.name)) || 'Guest';
      var line = crewLine(next);
      var greet = el('section', { class: 'hq-greet' }, [
        el('p', { class: 'kicker' }, hello + ', ' + name),
        el('h1', { class: 'hq-title' }, 'Road to 14 March'),
        el('div', { class: 'crew-line' }, [crewTag(line.who), el('p', {}, [el('b', {}, line.who + ': '), line.text])]),
        el('div', { class: 'hq-cta' }, [
          el('a', { class: 'btn btn-gold btn-lg', href: next.hash, id: 'hq-continue', onclick: function () { Q.sfx('tap'); } }, [el('span', {}, next.hash === '#briefing' ? 'Start here' : 'Continue'), el('small', {}, next.label)]),
          el('button', { class: 'btn btn-ghost', type: 'button', id: 'hq-story', onclick: function () { playStory('prologue'); } }, allMissionsDone() ? '▶ Prologue' : '▶ Story'),
          allMissionsDone() && arr(obj(QD().story).finale).length ? el('button', { class: 'btn btn-ghost', type: 'button', id: 'hq-finale', onclick: function () { playStory('finale'); } }, '▶ Finale') : null
        ])
      ]);

      /* map */
      var mapHost = el('div', { class: 'hq-map', id: 'hq-map' });
      var mapCard = el('section', { class: 'hq-mapcard', 'aria-label': 'City map: tap a district' }, [mapHost,
        el('p', { class: 'map-hint' }, 'Tap a landmark to fly in')]);

      /* signals */
      var meters = el('ol', { class: 'signals' });
      PATH.forEach(function (p, k) {
        var info = pathInfo(p), v = Q.signal(p.id);
        var R = ROUTES[info.route];
        meters.appendChild(el('li', {}, el('a', { class: 'sig' + (v >= 100 ? ' full' : ''), href: info.hash, style: { '--c': info.color }, dataset: { id: p.id }, onclick: function () { Q.sfx('tap'); } }, [
          el('span', { class: 'sig-ico', 'aria-hidden': 'true' }, info.icon),
          el('span', { class: 'sig-txt' }, [el('b', {}, info.name), el('small', {}, R ? info.route + ' · ' + R.what : (p.id === 'exam' ? 'All 9 types · 5 papers' : 'Exam map · master tree'))]),
          el('span', { class: 'sig-bar', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(v), 'aria-label': info.name + ' signal' }, el('i', { style: { width: v + '%' } })),
          el('span', { class: 'sig-pct' }, v + '%')
        ])));
      });

      /* rank */
      var rankBox = el('section', { class: 'rank glass' }, [
        el('div', { class: 'rank-top' }, [el('span', { class: 'kicker' }, 'Rank'), el('b', { class: 'rank-title', id: 'hq-rank' }, rank.title)]),
        el('div', { class: 'rank-bar' }, el('i', { style: { width: Math.round(rank.pct * 100) + '%' } })),
        el('p', { class: 'rank-sub' }, rank.next ? (rank.next.min - rank.xp) + ' ★ to ' + rank.next.title : 'Top rank reached'),
        el('div', { class: 'stat-row' }, [
          stat('★', S.stars, 'stars'), stat('🔥', S.streak, 'streak'), stat('🃏', nCards + (nCardsAll ? '/' + nCardsAll : ''), 'cards')
        ])
      ]);
      function stat(ic, n, lab) { return el('div', { class: 'stat' }, [el('span', { class: 'stat-n' }, [el('span', { 'aria-hidden': 'true' }, ic + ' '), String(n)]), el('span', { class: 'stat-l' }, lab)]); }

      /* tiles */
      var dailyDone = S.daily[Q.today()] != null;
      var nTraps = Object.keys(S.traps).length;
      var bestMock = 0; Object.keys(S.mocks).forEach(function (k) { bestMock = Math.max(bestMock, Number(S.mocks[k].best) || 0); });
      var tiles = el('section', { class: 'tiles', 'aria-label': 'Study tools' }, [
        tile('#daily', '📡', 'Daily Signal', dailyDone ? 'Sent today ✓' : '5 questions · about 5 min', dailyDone ? 'done' : 'hot'),
        tile('#exam', '🏛️', 'Exam Hall', bestMock ? 'Best ' + Math.round(bestMock) + '% · goal 80+' : '5 papers + route sprints'),
        tile('#vocab', '🔐', 'Vocab Vault', '280 TCAS words'),
        tile('#cards', '🃏', 'Review Cards', nCards + ' collected'),
        tile('#traps', '🪤', 'My Traps', nTraps ? nTraps + ' to retry' : 'Mistakes land here'),
        tile('#locker', '🎒', 'Locker', 'Spend your ★')
      ]);
      function tile(h, ic, t, sub, cls) {
        return el('a', { class: 'tile' + (cls ? ' ' + cls : ''), href: h, onclick: function () { Q.sfx('tap'); } }, [
          el('span', { class: 'tile-ico', 'aria-hidden': 'true' }, ic), el('b', {}, t), el('small', {}, sub)]);
      }

      host.appendChild(el('div', { class: 'hq' }, [
        el('div', { class: 'hq-glow', 'aria-hidden': 'true' }),
        el('div', { class: 'hq-grid' }, [
          el('div', { class: 'hq-left' }, [greet, cdBox]),
          el('div', { class: 'hq-right' }, [mapCard]),
          el('section', { class: 'glass sig-card' }, [el('div', { class: 'card-head' }, [el('h2', {}, 'Signal restored'), el('span', { class: 'muted' }, 'Recommended path')]), meters]),
          el('div', { class: 'hq-side' }, [rankBox, tiles])
        ])
      ]));

      mountMap(mapHost, st);
      st.onReady = function () { if (st.alive && st.mapMode !== '3d') mountMap(mapHost, st, true); };
      window.addEventListener('world3d-ready', st.onReady);

      /* first visit: prologue; all missions done: finale */
      if (!S.awarded['story:prologue'] && arr(obj(QD().story).prologue).length) {
        st.timers.push(setTimeout(function () { if (st.alive) playStory('prologue'); }, 600));
      } else if (!S.awarded['story:finale'] && allMissionsDone() && arr(obj(QD().story).finale).length) {
        st.timers.push(setTimeout(function () { if (st.alive) playStory('finale'); }, 600));
      }
    },
    unmount: function () {
      var st = hqState; if (!st) return;
      st.alive = false;
      st.timers.forEach(function (t) { clearInterval(t); clearTimeout(t); });
      if (st.onReady) window.removeEventListener('world3d-ready', st.onReady);
      teardownMap(st);
      if (st.overlay) { var o = st.overlay; st.overlay = null; o.close(); }
      hqState = null;
    }
  };
  function allMissionsDone() {
    var ms = Object.keys(obj(QD().missions));
    return ms.length > 0 && ms.every(function (id) { return Q.isMissionDone(id); });
  }
  function playStory(which) {
    var lines = arr(obj(QD().story)[which]);
    if (!lines.length) { Q.toast('The story is still loading.', 'info'); return; }
    var ov = storyOverlay(lines, {
      title: which === 'finale' ? 'The night before' : 'Revision night',
      kicker: which === 'finale' ? 'Finale' : 'Prologue · 75 days out',
      doneLabel: which === 'finale' ? 'To the Exam Hall' : 'Let’s go',
      onDone: function () { if (Q.S && !Q.S.awarded['story:' + which]) { Q.S.awarded['story:' + which] = 1; Q.save('story'); } },
      onFinish: which === 'finale' ? function () { if (hqState) hqState.overlay = null; Q.go('#exam'); } : null
    });
    if (hqState) hqState.overlay = ov;
  }
  function crewLine(next) {
    var S = Q.S;
    if (next.hash === '#briefing') return { who: 'Sonia', text: 'Start with the Briefing: the exam map, the master tree and a quick sorting game.' };
    if (next.district) {
      var d = Q.district(next.district) || {};
      var intro = arr(d.intro).filter(function (l) { return l.who === 'Sonia'; })[0] || arr(d.intro)[0];
      var done = arr(d.missions).filter(function (id) { return Q.isMissionDone(id); }).length;
      if (done === 0 && intro) return { who: intro.who, text: intro.text };
      return { who: 'Ploy', text: 'Next stop: ' + (d.name || 'the next district') + '. ' + (d.problem || '') };
    }
    if (Object.keys(S.mocks).length) return { who: 'Sonia', text: 'Every district has its signal back. Keep your paper scores climbing: one paper a week, then fix your traps.' };
    return { who: 'Sonia', text: 'All four routes are restored. Time for a full paper in the Exam Hall: 80 items, 90 minutes, pencil-and-paper rules.' };
  }

  function mapOpts(st) {
    return {
      focus: 'hq', signals: Q.signals(), interactive: true, labels: true,
      onPick: function (id) { if (!st.alive) return; Q.sfx('whoosh'); Q.go(id === 'exam' ? '#exam' : '#district/' + id); }
    };
  }
  function teardownMap(st) {
    try {
      if (st.mapMode === '3d' && window.World3D && World3D.destroy) World3D.destroy();
      if (st.mapMode === 'fallback') {
        if (st.fb && typeof st.fb.destroy === 'function') st.fb.destroy();
        else if (window.WorldFallback && WorldFallback.destroy) WorldFallback.destroy();
      }
    } catch (e) { console.warn('map teardown', e); }
    st.mapMode = ''; st.fb = null;
  }
  function mountMap(host, st, upgrade) {
    if (upgrade) teardownMap(st);
    host.innerHTML = '';
    if (window.World3D && typeof World3D.mountMap === 'function') {
      var canvas = el('canvas', { class: 'hq-canvas', 'aria-label': 'Animated 3D map of the city at dusk' });
      host.appendChild(canvas);
      try {
        var ok = World3D.mountMap(canvas, mapOpts(st));
        if (ok !== false) { st.mapMode = '3d'; return; }
      } catch (e) { console.warn('World3D failed, using fallback', e); }
      host.innerHTML = '';
    }
    if (window.WorldFallback && typeof WorldFallback.mount === 'function') {
      try { st.fb = WorldFallback.mount(host, mapOpts(st)); st.mapMode = 'fallback'; return; }
      catch (e) { console.warn('WorldFallback failed', e); host.innerHTML = ''; }
    }
    st.mapMode = 'css';
    host.appendChild(cssSkylineMap(st));
  }
  function cssSkylineMap(st) {
    var wrap = el('div', { class: 'css-map' });
    wrap.innerHTML = skylineSVG();
    var pins = [['link', 12], ['safe', 31], ['slot', 50], ['hunt', 69], ['exam', 88]];
    var sig = Q.signals();
    pins.forEach(function (p, k) {
      var info = pathInfo(PATH.filter(function (x) { return x.id === p[0]; })[0]);
      wrap.appendChild(el('button', { type: 'button', class: 'map-pin', style: { left: p[1] + '%', top: (k % 2 ? 44 : 30) + '%', '--c': info.color }, dataset: { id: p[0] },
        onclick: function () { mapOpts(st).onPick(p[0]); } }, [el('span', { class: 'pin-dot' }, info.icon), el('span', { class: 'pin-lab' }, [info.name, el('small', {}, (sig[p[0]] || 0) + '%')])]));
    });
    return wrap;
  }

  /* =================================================================
     BRIEFING
     ================================================================= */
  var SECTIONS = [
    { name: 'Section I', title: 'Listening & Speaking', items: '1–20', n: 20, min: 14,
      types: [['Short conversations', '1–12', 12, 'SAFE'], ['Long conversation', '13–20', 8, 'SAFE']] },
    { name: 'Section II', title: 'Reading', items: '21–60', n: 40, min: 46,
      types: [['Advertisements', '21–26', 6, 'HUNT', 5], ['Product / service review', '27–32', 6, 'HUNT', 6], ['News report', '33–38', 6, 'HUNT', 7],
              ['Visuals', '39–44', 6, 'HUNT', 6], ['General articles', '45–60', 16, 'HUNT', 22]] },
    { name: 'Section III', title: 'Writing', items: '61–80', n: 20, min: 18,
      types: [['Text completion', '61–75', 15, 'SLOT'], ['Paragraph organisation', '76–80', 5, 'LINK']] }
  ];
  function pts(n) { var p = n * 1.25; return p % 1 ? String(p) : String(p); }

  var briefState = null;
  Q.views.briefing = {
    theme: 'paper',
    mount: function (host) {
      var st = briefState = { timers: [], alive: true };
      var wrap = el('div', { class: 'wrap brief' });
      wrap.appendChild(el('header', { class: 'page-head' }, [
        el('p', { class: 'kicker' }, 'Chapter 0 · Briefing'),
        el('h1', {}, 'Know the paper. Then follow the tree.'),
        el('div', { class: 'crew-line light' }, [crewTag('Sonia'), el('p', {}, [el('b', {}, 'Sonia: '), 'Eighty questions, four routes. Before you answer anything, ask one thing: TYPE — what kind of question is this?'])])
      ]));

      /* exam map */
      var map = el('section', { class: 'card exam-map' }, [
        el('div', { class: 'card-head' }, [el('h2', {}, 'The exam map'), el('span', { class: 'muted' }, '80 items · 4 options · 90 min · 100 points')]),
        el('p', { class: 'muted small map-note' }, 'Each item is worth 1.25 points. Marks are not deducted for incorrect answers, so answer every question.')
      ]);
      var cols = el('div', { class: 'sec-cols' });
      var typeNo = 0;
      SECTIONS.forEach(function (s) {
        var rows = s.types.map(function (t) {
          typeNo++;
          return el('li', { class: 'type-row' }, [
            el('span', { class: 'type-n' }, String(typeNo)),
            el('span', { class: 'type-name' }, [el('b', {}, t[0]), el('small', {}, 'Items ' + t[1] + ' · ' + pts(t[2]) + ' pts' + (t[4] ? ' · ' + t[4] + ' min' : ''))]),
            el('span', { class: 'route-chip', style: { '--c': ROUTES[t[3]].color } }, t[3])
          ]);
        });
        cols.appendChild(el('div', { class: 'sec-col' }, [
          el('div', { class: 'sec-top' }, [el('b', {}, s.name), el('span', {}, s.title)]),
          el('div', { class: 'sec-meta' }, ['Items ' + s.items + ' · ', el('b', {}, pts(s.n) + ' pts'), ' · ' + s.min + ' min']),
          el('ol', { class: 'type-list' }, rows)
        ]));
      });
      map.appendChild(cols);
      var plan = [['Sec I', 14, '#0f766e'], ['Sec II', 46, '#be185d'], ['Sec III', 18, '#1d4ed8'], ['Check', 12, '#b8890f']];
      map.appendChild(el('div', { class: 'time-plan' }, [
        el('div', { class: 'tp-head' }, [el('b', {}, 'Time plan · 90 minutes'), el('span', { class: 'muted' }, 'About 1 minute a question, never more than 2')]),
        el('div', { class: 'tp-bar' }, plan.map(function (p) {
          return el('span', { style: { flex: String(p[1]), background: p[2] }, title: p[0] + ' ' + p[1] + ' min' }, [el('b', {}, p[0]), el('small', {}, p[1] + ' min')]);
        })),
        el('p', { class: 'tp-note' }, 'Reading split: ads 5 · review 6 · news 7 · visuals 6 · articles 22. Options are printed shortest → longest, and length tells you nothing.')
      ]));
      wrap.appendChild(map);

      /* master tree */
      var treeHost = el('div', { class: 'tree-host' });
      var treeBox = el('section', { class: 'card tree-card' }, [
        el('div', { class: 'card-head' }, [el('h2', {}, 'The master tree'), el('button', { class: 'link-btn', type: 'button', onclick: function () { drawTree(treeHost); Q.sfx('whoosh'); } }, '↻ Replay')]),
        el('p', { class: 'tree-rule' }, [el('b', {}, 'TYPE'), ' → follow its route → ', el('b', {}, 'stop as soon as one option is left'), ' → ', el('b', {}, 'CHECK'), '.'])
      ]);
      var legend = el('div', { class: 'route-legend' });
      ['SAFE', 'SLOT', 'LINK', 'HUNT'].forEach(function (r) {
        var R = ROUTES[r];
        legend.appendChild(el('div', { class: 'leg', style: { '--c': R.color } }, [
          el('div', { class: 'leg-top' }, [el('b', {}, r), el('span', {}, R.what + ' · ' + R.items)]),
          el('ol', {}, R.steps.map(function (s) { return el('li', {}, [el('span', { class: 'leg-l' }, s[0]), el('span', {}, [el('b', {}, s[1]), ' · ' + s[2]])]); }))
        ]));
      });
      treeBox.appendChild(el('div', { class: 'tree-layout' }, [treeHost, legend]));
      wrap.appendChild(treeBox);

      /* route sorter */
      var sorterBox = el('section', { class: 'card sorter-card', id: 'sorter' });
      wrap.appendChild(sorterBox);
      buildSorter(sorterBox, st);

      wrap.appendChild(el('div', { class: 'brief-end' }, [
        el('a', { class: 'btn btn-gold btn-lg', href: '#district/link', id: 'to-link', onclick: function () { Q.sfx('whoosh'); if (Q.S && !Q.S.awarded.briefing) { Q.S.awarded.briefing = 1; Q.save('briefing'); } } }, 'Start at Chain Bridge →'),
        el('p', { class: 'muted' }, 'Every district is open. The path only suggests an order: LINK → SAFE → SLOT → HUNT → Exam Hall.')
      ]));
      host.appendChild(wrap);
      drawTree(treeHost);
    },
    unmount: function () {
      if (!briefState) return;
      briefState.alive = false;
      briefState.timers.forEach(function (t) { clearTimeout(t); });
      briefState = null;
    }
  };

  function drawTree(host) {
    var order = ['SAFE', 'SLOT', 'LINK', 'HUNT'];
    var W = 360, X = [45, 135, 225, 315];
    var s = [];
    var d = 0;
    function delay(step) { d += step || 0.07; return 'style="--d:' + d.toFixed(2) + 's"'; }
    s.push('<svg class="tree-svg' + (reduced() ? ' still' : '') + '" viewBox="0 0 ' + W + ' 504" role="img" aria-label="The master tree: TYPE, then one of four routes SAFE, SLOT, LINK or HUNT, each with four steps; stop as soon as one option is left; then CHECK.">');
    s.push('<g class="t-node" ' + delay() + '><rect x="95" y="6" width="170" height="46" rx="23" fill="#0f1b2d"/><text x="180" y="27" text-anchor="middle" class="t-big" fill="#fff">TYPE</text><text x="180" y="43" text-anchor="middle" class="t-sm" fill="#cbd5e1">What kind of question?</text></g>');
    order.forEach(function (r, i) {
      s.push('<path class="t-line" pathLength="1" ' + delay() + ' d="M180 52 C180 76 ' + X[i] + ' 70 ' + X[i] + ' 94" stroke="' + ROUTES[r].color + '"/>');
    });
    order.forEach(function (r, i) {
      var x = X[i], R = ROUTES[r];
      s.push('<g class="t-node" ' + delay() + '><rect x="' + (x - 41) + '" y="94" width="82" height="44" rx="10" fill="' + R.color + '"/>' +
        '<text x="' + x + '" y="114" text-anchor="middle" class="t-big" fill="#fff">' + r + '</text>' +
        '<text x="' + x + '" y="129" text-anchor="middle" class="t-xs" fill="#fff" fill-opacity=".88">' + R.what + '</text></g>');
    });
    order.forEach(function (r, i) {
      var x = X[i], R = ROUTES[r];
      s.push('<path class="t-line" pathLength="1" ' + delay(0.02) + ' d="M' + x + ' 138 L' + x + ' 368" stroke="' + R.color + '" stroke-opacity=".3"/>');
    });
    for (var k = 0; k < 4; k++) {
      order.forEach(function (r, i) {
        var x = X[i], R = ROUTES[r], st = R.steps[k];
        var y = 160 + k * 56;
        var words = st[1].split(' '), l1 = st[1], l2 = '';
        if (st[1].length > 11 && words.length > 1) { var mid = Math.ceil(words.length / 2); l1 = words.slice(0, mid).join(' '); l2 = words.slice(mid).join(' '); }
        s.push('<g class="t-node" ' + delay(0.05) + '><circle cx="' + x + '" cy="' + y + '" r="12.5" fill="#fff" stroke="' + R.color + '" stroke-width="2.5"/>' +
          '<text x="' + x + '" y="' + (y + 4.6) + '" text-anchor="middle" class="t-letter" fill="' + R.color + '">' + st[0] + '</text>' +
          '<text x="' + x + '" y="' + (y + 25) + '" text-anchor="middle" class="t-step">' + esc(l1) + '</text>' +
          (l2 ? '<text x="' + x + '" y="' + (y + 35) + '" text-anchor="middle" class="t-step">' + esc(l2) + '</text>' : '') + '</g>');
      });
    }
    order.forEach(function (r, i) {
      s.push('<path class="t-line" pathLength="1" ' + delay(0.03) + ' d="M' + X[i] + ' 372 C' + X[i] + ' 392 180 386 180 406" stroke="' + ROUTES[r].color + '"/>');
    });
    s.push('<g class="t-node" ' + delay() + '><rect x="40" y="406" width="280" height="42" rx="10" fill="#fff7e0" stroke="#d4a017" stroke-width="2"/><text x="180" y="426" text-anchor="middle" class="t-mid" fill="#0f1b2d">One option left? STOP.</text><text x="180" y="440" text-anchor="middle" class="t-xs" fill="#7a6a3a">No need to finish every step</text></g>');
    s.push('<path class="t-line" pathLength="1" ' + delay() + ' d="M180 448 L180 462" stroke="#d4a017"/>');
    s.push('<g class="t-node" ' + delay() + '><rect x="116" y="462" width="128" height="38" rx="19" fill="#d4a017"/><text x="180" y="486" text-anchor="middle" class="t-big" fill="#0f1b2d">CHECK ✓</text></g>');
    s.push('</svg>');
    host.innerHTML = s.join('');
  }

  var GATE_INFO = { SAFE: 'conversation', SLOT: 'gap in a passage', LINK: 'order sentences', HUNT: 'reading' };
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function buildSorter(box, st) {
    box.innerHTML = '';
    var cards = arr(QD().sorter).map(function (c, i) { return { c: c, i: i }; }).filter(function (x) { return x.c && x.c.text && ROUTES[String(x.c.route).toUpperCase()]; });
    box.appendChild(el('div', { class: 'card-head' }, [el('h2', {}, 'Game: Route Sorter'), el('span', { class: 'muted' }, 'Best: ' + (Q.S.sorter.best || 0) + '/' + (cards.length || 12))]));
    if (!cards.length) { box.appendChild(el('p', { class: 'muted' }, 'The sorter cards are still loading. Refresh in a moment.')); return; }
    box.appendChild(el('div', { class: 'sorter-intro' }, [
      el('div', { class: 'gate-preview', 'aria-hidden': 'true' }, ['SAFE', 'SLOT', 'LINK', 'HUNT'].map(function (r) { return el('span', { style: { '--c': ROUTES[r].color } }, r); })),
      el('p', {}, 'Question cards fly in. Send each one through the right gate. That first decision is TYPE — the whole tree starts with one tap.'),
      el('button', { class: 'btn btn-gold', type: 'button', id: 'sorter-start', onclick: function () { Q.sfx('tap'); play(); } }, '▶ Play · ' + cards.length + ' cards')
    ]));

    function play() {
      var deck = shuffle(cards), idx = 0, first = 0, tries = 0, locked = false;
      box.innerHTML = '';
      var prog = el('span', { class: 'sorter-prog' });
      var score = el('span', { class: 'sorter-score' });
      var stage = el('div', { class: 'sorter-stage' });
      var fb = el('p', { class: 'sorter-fb', 'aria-live': 'polite' });
      var gates = el('div', { class: 'gates' });
      var gateBtns = {};
      ['SAFE', 'SLOT', 'LINK', 'HUNT'].forEach(function (r) {
        var b = el('button', { type: 'button', class: 'gate', style: { '--c': ROUTES[r].color }, dataset: { route: r }, onclick: function () { choose(r, b); } },
          [el('b', {}, r), el('small', {}, GATE_INFO[r])]);
        gateBtns[r] = b; gates.appendChild(b);
      });
      box.appendChild(el('div', { class: 'card-head' }, [el('h2', {}, 'Route Sorter'), el('span', { class: 'sorter-hud' }, [prog, score])]));
      box.appendChild(el('div', { class: 'sorter-panel' }, [stage, fb, gates]));
      function hud() { prog.textContent = 'Card ' + Math.min(idx + 1, deck.length) + ' / ' + deck.length; score.textContent = '★ ' + first; }
      function showCard() {
        tries = 0; locked = false; fb.textContent = ''; fb.className = 'sorter-fb';
        Object.keys(gateBtns).forEach(function (k) { gateBtns[k].disabled = false; gateBtns[k].classList.remove('no', 'yes'); });
        var c = deck[idx].c;
        var card = el('div', { class: 'qcard in', id: 'sorter-card', dataset: { key: String(deck[idx].i) } }, String(c.text).split('\n').map(function (l) { return el('p', {}, l); }));
        stage.innerHTML = ''; stage.appendChild(card);
        hud();
        Q.sfx('whoosh');
      }
      function choose(r, btn) {
        if (locked || !st.alive) return;
        var c = deck[idx].c, want = String(c.route).toUpperCase(), card = stage.querySelector('.qcard');
        tries++;
        if (r === want) {
          locked = true;
          if (tries === 1) first++;
          btn.classList.add('yes');
          fb.className = 'sorter-fb good'; fb.textContent = '✓ ' + (c.why || '');
          Q.sfx('good');
          Object.keys(gateBtns).forEach(function (k) { gateBtns[k].disabled = true; });
          if (card) { card.classList.remove('in', 'bounce'); card.style.setProperty('--tx', ((['SAFE', 'SLOT', 'LINK', 'HUNT'].indexOf(r) - 1.5) * 26) + '%'); card.classList.add('fly'); }
          hud();
          st.timers.push(setTimeout(function () {
            if (!st.alive) return;
            idx++;
            if (idx >= deck.length) finish(); else showCard();
          }, reduced() ? 1200 : 2000));
        } else {
          btn.classList.add('no'); btn.disabled = true;
          fb.className = 'sorter-fb bad'; fb.textContent = '✗ Not ' + r + '. ' + (c.why || 'Look again at what is missing.');
          Q.sfx('bad');
          if (card) { card.classList.remove('in', 'bounce'); void card.offsetWidth; card.classList.add('bounce'); }
        }
      }
      function finish() {
        var S = Q.S, prev = Number(S.sorter.best) || 0;
        S.sorter.best = Math.max(prev, first);
        S.awarded.briefing = 1;
        box.innerHTML = '';
        var gain = Math.max(0, first - prev);
        box.appendChild(el('div', { class: 'sorter-end', id: 'sorter-end' }, [
          el('div', { class: 'big-score' }, [el('b', {}, first + '/' + deck.length), el('span', {}, 'sorted on the first try')]),
          el('p', {}, first === deck.length ? 'Perfect. TYPE first, every time — that habit saves marks.' : first >= deck.length - 3 ? 'Strong. Think back to the cards that bounced: what gave their TYPE away?' : 'Good start. Read the reasons, then play again — TYPE is worth getting fast.'),
          el('div', { class: 'row-btns' }, [
            el('button', { class: 'btn btn-line', type: 'button', onclick: function () { Q.sfx('tap'); play(); } }, '↻ Play again'),
            el('a', { class: 'btn btn-gold', href: '#district/link', onclick: function () { Q.sfx('whoosh'); } }, 'Start at Chain Bridge →')
          ])
        ]));
        if (gain) Q.award(gain, 'Route Sorter'); else Q.save('sorter');
        if (first === deck.length) Q.award(10, 'Perfect sort', 'sorter:perfect');
        Q.giveCard('master-tree');
      }
      showCard();
    }
  }

  /* =================================================================
     REVIEW CARDS
     ================================================================= */
  function earnText(id, c) {
    if (c.earn) return c.earn;
    var ms = obj(QD().missions);
    var m = Object.keys(ms).map(function (k) { return ms[k]; }).filter(function (x) { return x && x.card === id; })[0];
    return m ? 'Finish mission ' + (m.title || m.id) + '.' : 'Keep going on the path to earn it.';
  }
  function routeColor(r) { r = String(r || '').toUpperCase(); return (ROUTES[r] && ROUTES[r].color) || '#b8890f'; }
  function cardFace(id, c, have) {
    return el('article', { class: 'rcard' + (have ? '' : ' locked'), style: { '--c': routeColor(c.route) }, tabindex: '0', role: 'button', 'aria-label': (c.title || id) + (have ? '' : ' (locked)'), dataset: { id: id } }, [
      el('div', { class: 'rc-band' }, [el('span', { class: 'rc-ico', 'aria-hidden': 'true' }, have ? (c.icon || '🃏') : '🔒'), el('span', { class: 'rc-route' }, c.route === 'ALL' ? 'MASTER' : (c.route || ''))]),
      el('h3', {}, c.title || id),
      have ? el('ul', { class: 'rc-pts' }, arr(c.points).slice(0, 3).map(function (p) { return el('li', {}, p); })) :
        el('p', { class: 'rc-earn' }, [el('b', {}, 'How to earn: '), earnText(id, c)]),
      have && c.example ? el('p', { class: 'rc-ex' }, c.example) : null
    ]);
  }
  function cardModal(id, c) {
    var box = el('div', { class: 'story-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': c.title || id, onclick: function (e) { if (e.target === box) close(); } }, [
      el('div', { class: 'rcard big', style: { '--c': routeColor(c.route) } }, [
        el('div', { class: 'rc-band' }, [el('span', { class: 'rc-ico' }, c.icon || '🃏'), el('span', { class: 'rc-route' }, c.route === 'ALL' ? 'MASTER' : (c.route || '')),
          el('button', { class: 'rc-close', type: 'button', 'aria-label': 'Close', onclick: function () { close(); } }, '×')]),
        el('h3', {}, c.title || id),
        el('ul', { class: 'rc-pts' }, arr(c.points).map(function (p) { return el('li', {}, p); })),
        c.example ? el('p', { class: 'rc-ex' }, [el('b', {}, 'Example  '), c.example]) : null
      ])
    ]);
    function close() { if (box.parentNode) box.parentNode.removeChild(box); document.removeEventListener('keydown', key); }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    document.body.appendChild(box);
    Q.sfx('flip');
    return close;
  }
  var cardsCloser = null;
  Q.views.cards = {
    theme: 'paper',
    mount: function (host) {
      var all = obj(QD().cards), ids = Object.keys(all), S = Q.S;
      var have = ids.filter(function (id) { return S.cards[id]; }).length;
      var filter = 'ALL';
      var grid = el('div', { class: 'rc-grid', id: 'rc-grid' });
      var chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by route' });
      [['ALL', 'All'], ['SAFE', 'SAFE'], ['SLOT', 'SLOT'], ['LINK', 'LINK'], ['HUNT', 'HUNT']].forEach(function (f) {
        chips.appendChild(el('button', { type: 'button', class: 'fchip' + (f[0] === 'ALL' ? ' on' : ''), style: { '--c': routeColor(f[0]) }, 'aria-pressed': f[0] === 'ALL' ? 'true' : 'false',
          onclick: function (e) { filter = f[0]; Array.prototype.forEach.call(chips.children, function (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); }); e.currentTarget.classList.add('on'); e.currentTarget.setAttribute('aria-pressed', 'true'); render(); Q.sfx('tap'); } }, f[1]));
      });
      function render() {
        if (cardsCloser) { cardsCloser(); cardsCloser = null; }
        grid.innerHTML = '';
        var list = ids.filter(function (id) { return filter === 'ALL' || String(all[id].route).toUpperCase() === filter; });
        list.sort(function (a, b) { return (S.cards[b] ? 1 : 0) - (S.cards[a] ? 1 : 0); });
        list.forEach(function (id) {
          var c = all[id], got = !!S.cards[id];
          var f = cardFace(id, c, got);
          function open() { if (got) cardsCloser = cardModal(id, c); else { Q.toast('Locked · ' + earnText(id, c), 'info'); Q.sfx('tap'); } }
          f.addEventListener('click', open);
          f.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
          grid.appendChild(f);
        });
        if (!list.length) grid.appendChild(el('p', { class: 'muted' }, ids.length ? 'No cards for this route yet.' : 'Review cards are still loading.'));
      }
      host.appendChild(el('div', { class: 'wrap' }, [
        el('header', { class: 'page-head' }, [el('p', { class: 'kicker' }, 'Review Cards'), el('h1', {}, have + ' of ' + ids.length + ' collected'),
          el('p', { class: 'lead' }, 'Each card is one rule you can use in the exam. Finish missions to collect them, then tap a card to study it.')]),
        el('div', { class: 'progress-line' }, el('i', { style: { width: (ids.length ? Math.round(have / ids.length * 100) : 0) + '%' } })),
        chips, grid
      ]));
      render();
    },
    unmount: function () { if (cardsCloser) { cardsCloser(); cardsCloser = null; } }
  };

  /* =================================================================
     MY TRAPS
     ================================================================= */
  var itemIndex = null;
  function findItem(id) {
    if (window.QRender && QRender.bankItem) { try { var r = QRender.bankItem(id); if (r) return r; } catch (e) {} }
    if (!itemIndex) {
      itemIndex = {};
      arr(window.BANK).forEach(function (i) { if (i && i.id) itemIndex[i.id] = i; });
      arr(window.QPAPERS).forEach(function (p) { arr(p && p.sections).forEach(function (s) { arr(s.items).forEach(function (i) { if (i && i.id && !itemIndex[i.id]) itemIndex[i.id] = i; }); }); });
    }
    return itemIndex[id] || null;
  }
  Q.findItem = Q.findItem || findItem;
  function plain(html) { var d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, ' $&'); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function itemPreview(it) {
    if (!it) return '';
    var stem = plain(it.stem);
    if (/^Choose the best option/i.test(stem) || !stem) {
      var ctx = '';
      if (it.lines && it.blank) { var l = arr(it.lines).filter(function (x) { return String(x.text).indexOf(it.blank) >= 0; })[0]; if (l) ctx = l.who + ': ' + plain(l.text); }
      else if (it.passage && it.blank) { var p = plain(it.passage), k = p.indexOf(it.blank); if (k >= 0) ctx = '…' + p.slice(Math.max(0, k - 70), k + 50) + '…'; }
      if (ctx) stem = ctx;
    }
    return stem.length > 170 ? stem.slice(0, 167) + '…' : stem;
  }
  var LANES = { BUBBLE: '💬 Bubble lane', STICKER: '🧸 Sticker lane', SIGN: '🪧 Sign lane', FORM: 'FORM lane', LINKWORD: 'LINK-WORD lane', ORDER: 'ORDER lane',
    MEAN: 'MEAN lane', LEADER: 'Leader', HOOKS: 'Hooks', PAIRS: 'Next pairs', BIG: 'BIG picture', DETAIL: 'DETAIL & NOT-EXCEPT', INFER: 'INFER', WORD: 'WORD', NUMBERS: 'NUMBERS' };
  function laneLabel(l) { return LANES[String(l).toUpperCase()] || String(l); }
  Q.laneLabel = Q.laneLabel || laneLabel;
  var trapsState = null;
  Q.views.traps = {
    theme: 'paper',
    mount: function (host) {
      var st = trapsState = { run: null };
      var S = Q.S;
      var wrap = el('div', { class: 'wrap' });
      host.appendChild(wrap);
      function stopRun() { if (st.run && st.run.unmount) { try { st.run.unmount(); } catch (e) {} } st.run = null; }
      function list() {
        stopRun();
        wrap.innerHTML = '';
        var ids = Object.keys(S.traps);
        ids.sort(function (a, b) { return String(S.traps[b].at).localeCompare(String(S.traps[a].at)); });
        var canRetry = ids.length && window.QPractice;
        var retry = el('button', { class: 'btn btn-gold', type: 'button', id: 'retry-traps', disabled: !canRetry, onclick: function () { Q.sfx('tap'); runRetry(ids.slice(0, 10)); } },
          ids.length ? 'Retry traps (' + Math.min(10, ids.length) + ')' : 'Retry traps');
        wrap.appendChild(el('header', { class: 'page-head' }, [el('p', { class: 'kicker' }, 'My Traps'),
          el('h1', {}, ids.length ? ids.length + (ids.length === 1 ? ' trap' : ' traps') + ' to beat' : 'No traps yet'),
          el('p', { class: 'lead' }, 'Every question you miss lands here with the step that would have caught it. Retry them until they stop catching you.'),
          ids.length ? el('div', { class: 'row-btns' }, [retry]) : null]));
        if (!ids.length) {
          wrap.appendChild(el('div', { class: 'card empty-card' }, [el('div', { class: 'empty-ico' }, '🪤'), el('p', {}, 'Nothing has caught you yet. Missed questions from missions, Daily Signal and the Exam Hall will appear here.'),
            el('a', { class: 'btn btn-gold', href: Q.nextStep().hash }, 'Go to your next step')]));
          return;
        }
        var groups = {};
        ids.forEach(function (id) { var r = String(S.traps[id].route || 'OTHER').toUpperCase(); if (!ROUTES[r]) r = 'OTHER'; (groups[r] = groups[r] || []).push(id); });
        ['LINK', 'SAFE', 'SLOT', 'HUNT', 'OTHER'].filter(function (r) { return groups[r]; }).forEach(function (r) {
          var R = ROUTES[r];
          var sec = el('section', { class: 'trap-group', dataset: { route: r } }, [
            el('h2', {}, [el('span', { class: 'route-chip', style: { '--c': routeColor(r) } }, r === 'OTHER' ? 'Other' : r), ' ', R ? R.what : '', el('span', { class: 'muted' }, ' · ' + groups[r].length)])
          ]);
          groups[r].forEach(function (id) {
            var t = S.traps[id], it = findItem(id);
            var stepTxt = t.step ? t.step + ' · ' + Q.stepName(r, t.step) : 'not tagged yet';
            sec.appendChild(el('div', { class: 'trap', style: { '--c': routeColor(r) } }, [
              el('div', { class: 'trap-main' }, [
                el('p', { class: 'trap-q' }, itemPreview(it) || ('Question ' + id)),
                el('div', { class: 'trap-meta' }, [
                  t.lane ? el('span', { class: 'tag' }, laneLabel(t.lane)) : null,
                  el('span', { class: 'trap-step' + (t.step ? '' : ' none') }, ['Step that catches it: ', el('b', {}, stepTxt)])
                ])
              ]),
              el('button', { class: 'icon-btn', type: 'button', title: 'I’ve got this one — remove', 'aria-label': 'Remove this trap', onclick: function () { Q.removeTrap(id); Q.sfx('tap'); list(); } }, '✓')
            ]));
          });
          wrap.appendChild(sec);
        });
      }
      function runRetry(ids) {
        if (!window.QPractice || !ids.length) return;
        wrap.innerHTML = '';
        var mount = el('div', { class: 'trap-run' });
        wrap.appendChild(el('header', { class: 'page-head slim' }, [el('button', { class: 'link-btn', type: 'button', onclick: list }, '← Back to My Traps'), el('h1', {}, 'Retry traps')]));
        wrap.appendChild(mount);
        try {
          st.run = QPractice.mount(mount, { items: ids, n: ids.length, mode: 'traps' }, {
            onDone: function (r) {
              var beat = 0;
              arr(r && r.results).forEach(function (x) { if (x && x.firstTry && x.id && S.traps[x.id]) { delete S.traps[x.id]; beat++; } });
              if (beat) { Q.toast(beat + (beat === 1 ? ' trap' : ' traps') + ' beaten', 'good'); Q.save('traps'); }
              setTimeout(function () { if (trapsState === st) { list(); window.scrollTo(0, 0); } }, 0);
            }
          });
        } catch (e) { console.error(e); list(); }
      }
      list();
    },
    unmount: function () {
      if (trapsState && trapsState.run && trapsState.run.unmount) { try { trapsState.run.unmount(); } catch (e) {} }
      trapsState = null;
    }
  };

  /* =================================================================
     LOCKER
     ================================================================= */
  function missionsDoneCount() { return Object.keys(obj(QD().missions)).filter(function (id) { return Q.isMissionDone(id); }).length; }
  Q.views.locker = {
    theme: 'dusk',
    mount: function (host) {
      var S = Q.S, items = arr(QD().locker).filter(function (x) { return x && x.id; });
      var preview = el('div', { class: 'locker-avatar', id: 'locker-avatar' });
      var starsEl = el('b', { id: 'locker-stars' });
      var grid = el('div', { class: 'locker-grid' });
      function wearOf() { return S.locker.wear.filter(function (id) { return S.locker.own.indexOf(id) >= 0; }); }
      function drawAvatar() { preview.innerHTML = window.QAvatar ? QAvatar.svg({ height: 440, wear: wearOf(), items: items, title: 'Your avatar' + (wearOf().length ? ' with ' + wearOf().length + ' locker items' : ' in school uniform') }) : ''; }
      function render() {
        starsEl.textContent = '★ ' + S.stars;
        grid.innerHTML = '';
        var done = missionsDoneCount();
        items.forEach(function (it) {
          var own = S.locker.own.indexOf(it.id) >= 0, wearing = S.locker.wear.indexOf(it.id) >= 0;
          var needs = Number(it.needs) || 0, lockedByMissions = needs > done;
          var cost = Number(it.cost) || 0, afford = S.stars >= cost;
          var btn;
          if (own) btn = el('button', { type: 'button', class: 'btn btn-sm ' + (wearing ? 'btn-gold' : 'btn-ghost'), 'aria-pressed': wearing ? 'true' : 'false', onclick: function () { toggleWear(it); } }, wearing ? 'Wearing ✓' : 'Wear');
          else if (lockedByMissions) btn = el('button', { type: 'button', class: 'btn btn-sm btn-ghost', disabled: true }, '🔒 ' + needs + ' missions');
          else btn = el('button', { type: 'button', class: 'btn btn-sm ' + (afford ? 'btn-gold' : 'btn-ghost'), disabled: !afford, onclick: function () { buy(it); } }, 'Buy · ★ ' + cost);
          grid.appendChild(el('div', { class: 'lk-item' + (own ? ' own' : '') + (wearing ? ' wearing' : '') + (lockedByMissions && !own ? ' locked' : ''), dataset: { id: it.id } }, [
            el('span', { class: 'lk-emoji', 'aria-hidden': 'true' }, it.emoji || '🎁'),
            el('b', {}, it.name || it.id),
            el('small', {}, own ? (wearing ? 'On your avatar' : 'In your locker') : lockedByMissions ? 'Opens after ' + needs + ' missions (' + done + ' done)' : (afford ? '★ ' + cost + ' · ready to buy' : '★ ' + cost + ' · ' + (cost - S.stars) + ' more to go')),
            btn
          ]));
        });
        if (!items.length) grid.appendChild(el('p', { class: 'muted' }, 'Locker items are still loading.'));
        drawAvatar();
      }
      function buy(it) {
        var cost = Number(it.cost) || 0;
        if (S.locker.own.indexOf(it.id) >= 0) return;
        if (!Q.spend(cost)) { Q.toast('Not enough ★ yet. Missions and the Daily Signal earn stars.', 'info'); Q.sfx('bad'); return; }
        S.locker.own.push(it.id);
        Q.toast((it.emoji || '') + ' ' + (it.name || it.id) + ' is yours', 'good');
        Q.sfx('card');
        toggleWear(it, true);
      }
      function toggleWear(it, forceOn) {
        var i = S.locker.wear.indexOf(it.id);
        if (i >= 0 && !forceOn) { S.locker.wear.splice(i, 1); Q.sfx('tap'); }
        else if (i < 0) {
          var slot = window.QAvatar ? QAvatar.slot(it) : null;
          if (slot) S.locker.wear = S.locker.wear.filter(function (id) { var o = items.filter(function (x) { return x.id === id; })[0]; return !o || QAvatar.slot(o) !== slot; });
          S.locker.wear.push(it.id);
          if (!forceOn) Q.sfx('good');
        }
        Q.save('locker');
        render();
      }
      host.appendChild(el('div', { class: 'wrap locker' }, [
        el('header', { class: 'page-head' }, [el('p', { class: 'kicker' }, 'Locker'), el('h1', {}, 'Style your study self'),
          el('p', { class: 'lead' }, ['You have ', starsEl, ' to spend. Your rank counts every star you have ever earned, so spending never lowers it.'])]),
        el('div', { class: 'locker-layout' }, [
          el('section', { class: 'glass locker-stage' }, [preview, el('p', { class: 'muted small' }, Q.rank().title + ' · ' + (Q.user.guest ? 'Guest' : (Q.P.displayName || Q.user.id)))]),
          grid])
      ]));
      render();
    }
  };

  /* Restored districts give their "Restore the signal at …" card;
     a finished paper or sprint gives the time-plan card. */
  var origMissionDone = Q.missionDone;
  if (origMissionDone && !origMissionDone._wrapped) {
    Q.missionDone = function (id) {
      var out = origMissionDone.apply(Q, arguments);
      try {
        var def = Q.mission(id), d = def && Q.district(def.district);
        if (d && Q.signal(d.id) >= 100) {
          var cards = obj(QD().cards);
          Object.keys(cards).forEach(function (cid) {
            if (cards[cid].earn && cards[cid].earn.indexOf('Restore the signal at ' + d.name) === 0) Q.giveCard(cid);
          });
        }
      } catch (e) {}
      return out;
    };
    Q.missionDone._wrapped = true;
  }
  var origMock = Q.recordMock;
  if (origMock && !origMock._wrapped) {
    Q.recordMock = function () { var x = origMock.apply(Q, arguments); try { if (x && obj(QD().cards)['time-plan']) Q.giveCard('time-plan'); } catch (e) {} return x; };
    Q.recordMock._wrapped = true;
  }
})();
