/* TCAS Quest — consequence labs (workstream C).
   window.QLabs.mount(el, lab, {onDone(result), key?}) -> {destroy()}
   lab.type: 'safe' | 'slot' | 'link' | 'hunt'  (shapes: SPEC §5)
   Guided mode walks the route's gates; Explore mode lets her try every option and see what happens. */
(function () {
  'use strict';

  var ROUTES = {
    safe: { name: 'SAFE', color: '#0f766e', soft: '#ccfbf1', tag: 'Send it and watch the reply', check: 'E',
      steps: [['S', 'Scan', 'Scan the four: bubble, sticker or sign?'], ['A', 'Ahead', 'Jump ahead: what does the line after need?'],
        ['F', 'Flashback', 'Flash back: who is talking, what just happened?'], ['E', 'Echo', 'Echo: line before + answer + line after.']] },
    slot: { name: 'SLOT', color: '#1d4ed8', soft: '#dbeafe', tag: 'Drop it in: neighbours glow or crack', check: 'T',
      steps: [['S', 'Shape', 'Shape: what changes across the four?'], ['L', 'Left & right', 'Left and right: what do the neighbours need?'],
        ['O', 'Outside', 'Outside: what does the wider sentence say?'], ['T', 'Try it', 'Try it: read the whole sentence aloud.']] },
    link: { name: 'LINK', color: '#7c3aed', soft: '#ede9fe', tag: 'Build the chain: a bad link snaps', check: 'K',
      steps: [['L', 'Leader', 'Leader: which sentence can open?'], ['I', 'Identify hooks', 'Identify hooks: what points back?'],
        ['N', 'Next pairs', 'Next pairs: which two must touch?'], ['K', 'Key check', 'Key check: read the chain aloud.']] },
    hunt: { name: 'HUNT', color: '#be185d', soft: '#fce7f3', tag: 'Stamp the fakes, then live the choice', check: 'T',
      steps: [['H', 'Head', 'Head the question: what kind is it?'], ['U', 'Underline', 'Underline two key words and go.'],
        ['N', 'Narrow', 'Narrow it: cross out the fakes.'], ['T', 'Test', 'Test it: point to the proof.']] }
  };
  var FAKES = {
    'not-there': { label: 'NOT THERE', icon: '❌', tip: 'The text never says it.' },
    'twisted': { label: 'TWISTED', icon: '🔄', tip: 'Real words from the text, wrong meaning.' },
    'too-big': { label: 'TOO BIG OR SMALL', icon: '📏', tip: 'Too general, too strong, or missing a condition.' },
    'off-question': { label: 'OFF-QUESTION', icon: '🎯', tip: 'True, but it answers a different question.' }
  };
  var LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  var KIND = { bubble: ['💬', 'bubble'], sticker: ['🧸', 'sticker'], sign: ['🪧', 'sign'] };
  var EXAM_LINE = 'In the exam it\u2019s paper and pencil: same steps.';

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
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    if (kids == null) return;
    if (!Array.isArray(kids)) kids = [kids];
    kids.forEach(function (c) {
      if (c == null || c === false) return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
  }
  function clear(el) { while (el && el.firstChild) el.removeChild(el.firstChild); }
  function sfx(n) { try { if (window.Q && typeof Q.sfx === 'function') Q.sfx(n); } catch (e) {} }
  function award(n, reason, key) { try { if (window.Q && typeof Q.award === 'function') Q.award(n, reason, key); } catch (e) {} }
  function toast(t, k) { try { if (window.Q && typeof Q.toast === 'function') Q.toast(t, k); } catch (e) {} }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, RM ? Math.min(ms, 80) : ms); }); }
  function restart(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function nowTime(offsetMin) {
    var d = new Date(Date.now() - (offsetMin || 0) * 60000);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function scrollNear(el) {
    if (!el || !el.scrollIntoView) return;
    try {
      var r = el.getBoundingClientRect(), vh = window.innerHeight || 800;
      var sheet = document.querySelector('.ql-coach.is-sheet');
      var bottomLimit = vh - (sheet ? Math.min(sheet.getBoundingClientRect().height, vh * 0.5) : 0) - 12;
      var topLimit = 12;
      ['.topbar', '.qm-top'].forEach(function (sel) { var e = document.querySelector(sel); if (e) { var b = e.getBoundingClientRect(); if (b.height && b.top < 200) topLimit = Math.max(topLimit, b.bottom + 8); } });
      if (r.top < topLimit || r.bottom > bottomLimit) {
        var y = window.pageYOffset + r.top - Math.max(topLimit + 10, (bottomLimit - r.height) / 2);
        window.scrollTo({ top: Math.max(0, y), behavior: RM ? 'auto' : 'smooth' });
      }
    } catch (e) {}
  }
  function burst(host, anchor, n) {
    if (!host || RM) return;
    var hr = host.getBoundingClientRect(), ar = (anchor || host).getBoundingClientRect();
    var cx = ar.left - hr.left + ar.width / 2, cy = ar.top - hr.top + ar.height / 2;
    var layer = h('div', { class: 'ql-burst', style: 'left:' + cx + 'px;top:' + cy + 'px' });
    n = n || 14;
    for (var i = 0; i < n; i++) {
      var ang = (Math.PI * 2 * i) / n + Math.random() * 0.4, dist = 60 + Math.random() * 70;
      layer.appendChild(h('span', { style: '--dx:' + Math.round(Math.cos(ang) * dist) + 'px;--dy:' + Math.round(Math.sin(ang) * dist) + 'px;--d:' + Math.round(Math.random() * 120) + 'ms', text: i % 3 ? '★' : '✦' }));
    }
    host.appendChild(layer);
    setTimeout(function () { if (layer.parentNode) layer.parentNode.removeChild(layer); }, 1400);
  }
  function stepName(R, letter) {
    for (var i = 0; i < R.steps.length; i++) if (R.steps[i][0] === letter) return R.steps[i][1];
    return letter || '';
  }

  /* =====================================================================
     ENGINE
     ===================================================================== */
  function mount(el, lab, opts) {
    opts = opts || {};
    lab = lab || {};
    var type = ROUTES[lab.type] ? lab.type : 'safe';
    var R = ROUTES[type];
    var key = opts.key || lab.id || (type + ':' + (lab.title || 'lab'));
    var st = { alive: true, run: 0, gi: 0, out: {}, tried: {}, seen: {}, solved: false, firstTry: true, mode: 'guided', busy: false, done: false, stoppedEarly: false };
    var gates = Array.isArray(lab.gates) && lab.gates.length ? lab.gates : autoGates(lab, R);

    var root = h('section', { class: 'ql ql-' + type, style: '--rc:' + R.color + ';--rs:' + R.soft, 'data-lab': type });
    var head = h('header', { class: 'ql-head' });
    var chips = h('div', { class: 'ql-steps', role: 'list' });
    var modePill = h('span', { class: 'ql-mode', text: 'Guided' });
    R.steps.forEach(function (s) {
      chips.appendChild(h('span', { class: 'ql-step', 'data-step': s[0], role: 'listitem', title: s[2] }, [h('b', { text: s[0] }), h('span', { text: s[1] })]));
    });
    add(head, [
      h('div', { class: 'ql-head-row' }, [h('span', { class: 'ql-badge', text: R.name + ' lab' }), modePill]),
      h('h3', { class: 'ql-title', text: lab.title || R.tag }),
      h('p', { class: 'ql-sub', text: R.tag }),
      chips
    ]);
    var body = h('div', { class: 'ql-body' });
    var stageCol = h('div', { class: 'ql-stagecol' });
    var stage = h('div', { class: 'ql-stage' });
    var coach = h('aside', { class: 'ql-coach', 'aria-live': 'polite' });
    var coachIn = h('div', { class: 'ql-coach-in' });
    var handle = h('button', { class: 'ql-handle', type: 'button', 'aria-label': 'Show or hide the coach', onclick: function () { coach.classList.toggle('is-min'); } }, h('span'));
    add(coach, [handle, coachIn]);
    add(stageCol, stage);
    add(body, [stageCol, coach]);
    add(root, [head, body]);
    clear(el);
    el.appendChild(root);

    function setSheet() { coach.classList.toggle('is-sheet', (window.innerWidth || 1000) < 900); }
    setSheet();
    window.addEventListener('resize', onResize);
    function onResize() { setSheet(); if (impl.relayout) impl.relayout(); }

    /* ----- api for route implementations ----- */
    var api = {
      lab: lab, R: R, st: st, root: root, stage: stage, h: h, wait: wait,
      isOut: function (i) { return !!st.out[i]; },
      alive: function (tok) { return st.alive && (tok == null || tok === st.run); },
      commit: function (i, force) { commit(i, force); },
      crossOut: crossOut,
      remaining: remaining,
      gate: function () { return st.mode === 'guided' ? gates[st.gi] : null; },
      coachNote: coachNote,
      flashStep: flashStep,
      burst: function (a) { burst(root, a); }
    };
    var impl = IMPL[type](api);
    add(stage, impl.stage);
    var N = impl.count();

    function remaining() {
      var r = [];
      for (var i = 0; i < N; i++) if (!st.out[i]) r.push(i);
      return r;
    }
    function crossOut(i, reason, letter) {
      if (st.out[i]) return;
      st.out[i] = { reason: reason || '', step: letter || '' };
      if (impl.markOut) impl.markOut(i, st.out[i]);
    }
    function isCorrect(x) { return impl.isCorrect(x); }
    function setStepState(letter, cls) {
      var c = chips.querySelector('[data-step="' + letter + '"]');
      if (!c) return;
      if (cls === 'active') Array.prototype.forEach.call(chips.children, function (n) { n.classList.remove('is-active'); });
      c.classList.add('is-' + cls);
    }
    function flashStep(letter) {
      var c = chips.querySelector('[data-step="' + letter + '"]');
      if (!c) return;
      restart(c, 'is-caught');
    }
    function coachNote(html, kind) {
      var n = coachIn.querySelector('.ql-note');
      if (!n) return;
      n.className = 'ql-note' + (kind ? ' is-' + kind : '');
      n.innerHTML = html;
      restart(n, 'ql-pop');
    }

    /* ----- guided gates ----- */
    function renderGate() {
      if (!st.alive || st.mode !== 'guided' || st.solved) return;
      var g = gates[st.gi];
      if (!g) return renderCommitPrompt();
      var confirmOnly = remaining().length <= 1;
      if (confirmOnly) st.stoppedEarly = true;
      setStepState(g.step, 'active');
      clear(coachIn);
      var name = stepName(R, g.step);
      var box = h('div', { class: 'ql-gate', 'data-gate': g.step });
      add(box, [
        h('div', { class: 'ql-gate-top' }, [h('span', { class: 'ql-sonia', text: 'S', title: 'Sonia' }), h('div', {}, [
          h('div', { class: 'ql-gate-k' }, [h('b', { text: g.step }), ' · ' + name, confirmOnly ? h('em', { text: ' · one left: confirm it' }) : null]),
          h('p', { class: 'ql-gate-ask', text: g.ask || stepAsk(R, g.step) })])])
      ]);
      coachIn.appendChild(box);
      var note = h('div', { class: 'ql-note' });
      function showChoices() {
        if (!st.alive || gates[st.gi] !== g) return;
        var list = h('div', { class: 'ql-choices ql-pop' });
        (g.choices && g.choices.length ? g.choices : [{ label: 'Got it', correct: true }]).forEach(function (c, ci) {
          var b = h('button', { class: 'ql-choice', type: 'button', 'data-ci': ci }, c.label);
          b.addEventListener('click', function () { pickChoice(g, c, b, list); });
          list.appendChild(b);
        });
        box.insertBefore(list, note);
      }
      var already = (g.removes || []).filter(function (i) { return st.out[i]; });
      if (already.length && already.length === (g.removes || []).length) {
        box.appendChild(h('p', { class: 'ql-already', text: '✓ Already crossed out by your earlier try: ' + already.map(function (i) { return impl.label(i); }).join(', ') + '. Answer to confirm the step.' }));
      }
      box.appendChild(note);
      var handled = impl.interactiveGate && impl.interactiveGate(g, box, function () { gateDone(g); }, showChoices, note);
      if (!handled) showChoices();
      coachIn.appendChild(footer());
    }
    function pickChoice(g, c, b, list) {
      if (st.busy || b.disabled) return;
      if (c.correct) {
        Array.prototype.forEach.call(list.children, function (x) { x.disabled = true; });
        b.classList.add('is-right');
        sfx('snap');
        var gone = (g.removes || []).filter(function (i) { return !st.out[i]; });
        var pre = (g.removes || []).filter(function (i) { return st.out[i]; });
        var why = String(c.why || '');
        if (!gone.length && pre.length) why = why.replace(/\s*Cross (it|them|that one|these)( out)?[^.]*\.\s*$/i, '').replace(/\s*Cross out [^.]*\.\s*$/i, '');
        coachNote('<b>Yes.</b> ' + esc(why) + (gone.length ? ' <span class="ql-cut">✂ Crossed out: ' + gone.map(function (i) { return impl.label(i); }).join(', ') + '</span>'
          : pre.length ? ' <span class="ql-cut">✓ ' + pre.map(function (i) { return impl.label(i); }).join(', ') + ' was already crossed out by your earlier try.</span>' : ''), 'good');
        if (g.step === 'N' && gone.length && impl.stampStage) {
          // Narrow it: the student stamps each fake herself before the route goes on
          coachNote('<b>Yes.</b> ' + esc(c.why || '') + ' <span class="ql-cut">Now stamp ' + (gone.length > 1 ? 'them' : 'it') + ': tap ' + gone.map(function (i) { return impl.label(i); }).join(', ') + ' and pick the fake.</span>', 'good');
          impl.stampStage(g, gone, list.parentNode, function () { if (st.alive && gates[st.gi] === g) gateDone(g); });
          return;
        }
        st.busy = true;
        var tok = st.run;
        (async function () {
          for (var k = 0; k < gone.length; k++) {
            var i = gone[k];
            crossOut(i, impl.reasonFor(i, g), g.step);
            if (impl.focusOption) scrollNear(impl.focusOption(i));
            await wait(420);
          }
          if (impl.onGateDone) await impl.onGateDone(g);
          await wait(gone.length ? 700 : 900);
          st.busy = false;
          if (st.alive && tok === st.run) gateDone(g);
        })();
      } else {
        b.disabled = true;
        b.classList.add('is-wrong');
        restart(b, 'ql-shake');
        sfx('bad');
        coachNote('<b>Not quite.</b> ' + esc(c.why || 'Look again at the step question.'), 'bad');
      }
    }
    function gateDone(g) {
      setStepState(g.step, 'done');
      st.gi++;
      renderGate();
    }
    function renderCommitPrompt() {
      clear(coachIn);
      var left = remaining();
      var box = h('div', { class: 'ql-gate ql-commit' });
      var msg;
      if (left.length === 1) {
        msg = 'One option left: ' + impl.label(left[0]) + '. ' + (impl.commitVerb || 'Commit it') + '.';
        if (impl.highlight) impl.highlight(left[0]);
      } else msg = 'Your turn: ' + (impl.commitHint || 'choose the option you think fits') + '.';
      add(box, [
        h('div', { class: 'ql-gate-top' }, [h('span', { class: 'ql-sonia', text: 'S' }), h('div', {}, [
          h('div', { class: 'ql-gate-k' }, [h('b', { text: '✓' }), ' · stop and commit']),
          h('p', { class: 'ql-gate-ask', text: msg })])]),
        left.length === 1 && impl.commitButton !== false ? h('button', { class: 'ql-btn ql-btn-main', type: 'button', 'data-act': 'commit', onclick: function () { commit(left[0]); } }, (impl.commitVerb || 'Commit') + ' ' + impl.label(left[0]) + ' →') : null,
        h('div', { class: 'ql-note' })
      ]);
      coachIn.appendChild(box);
      coachIn.appendChild(footer());
    }
    function footer() {
      return h('p', { class: 'ql-foot' }, [h('span', { text: 'Tip: you can tap an option at any time to commit it and see what happens.' })]);
    }

    /* ----- commit / consequences ----- */
    async function commit(x, force) {
      if (!st.alive) return;
      if (st.busy) {
        if (st.solved) {   // explore tap during an animation: play it as soon as we are idle
          st.queued = x;
          Array.prototype.forEach.call(coachIn.querySelectorAll('.ql-seen-chip'), function (c) { c.classList.toggle('is-queued', String(c.getAttribute('data-seen')) === String(x)); });
        }
        return;
      }
      var idx = typeof x === 'number' ? x : (impl.indexOf ? impl.indexOf(x) : -1);
      if (!force && st.mode === 'guided' && idx >= 0 && st.out[idx] && !st.tried[idx] && !st.solved) {
        coachNote('That one is crossed out: ' + esc(st.out[idx].reason || ''), 'bad');
        sfx('bad');
        return;
      }
      st.busy = true;
      var tok = ++st.run;
      if (impl.reset) impl.reset();
      var ok = isCorrect(x);
      root.classList.add('is-playing');
      try { await impl.consequence(x, tok, ok); } catch (e) { if (window.console) console.warn('lab consequence', e); }
      root.classList.remove('is-playing');
      if (!st.alive || tok !== st.run) { st.busy = false; return; }
      if (idx >= 0) markSeen(idx);
      if (!st.solved) {
        if (ok) {
          st.solved = true;
          sfx('good');
          burst(root, impl.anchor ? impl.anchor() : stage);
          R.steps.forEach(function (s) { setStepState(s[0], 'done'); });
          renderSolved(x);
          if (impl.checkAnim) { try { await impl.checkAnim(x, tok); } catch (e) {} }
          saveLab();
        } else {
          st.firstTry = false;
          sfx('bad');
          var w = impl.wrongInfo(x);
          if (w.step) flashStep(w.step);
          if (idx >= 0) { st.tried[idx] = 1; crossOut(idx, w.why, w.step); }
          renderWrong(x, w);
          saveLab();
        }
      } else {
        renderExplore(x, ok);
        saveLab();
      }
      st.busy = false;
      if (st.queued != null && st.alive) { var q = st.queued; st.queued = null; setTimeout(function () { commit(q); }, 30); }
    }
    function markSeen(i) {
      if (st.seen[i]) return;
      st.seen[i] = 1;
      if (impl.markSeen) impl.markSeen(i);
    }
    function seenCount() { return Object.keys(st.seen).length; }
    function renderWrong(x, w) {
      clear(coachIn);
      var box = h('div', { class: 'ql-result is-bad', 'data-result': 'wrong' }, [
        h('div', { class: 'ql-result-k' }, [h('span', { class: 'ql-catch', text: w.step || '?' }), h('b', { text: 'Caught by ' + (w.step ? w.step + ' · ' + stepName(R, w.step) : 'the route') })]),
        h('p', { text: w.why || 'That one does not fit.' }),
        w.extra || null,
        h('div', { class: 'ql-row' }, [
          h('button', { class: 'ql-btn ql-btn-main', type: 'button', 'data-act': 'retry', onclick: retry }, 'Try again ↺')
        ])
      ]);
      coachIn.appendChild(box);
      coach.classList.remove('is-min');
      restart(box, 'ql-pop');
    }
    function retry() {
      if (st.busy) return;
      st.queued = null;
      st.run++;
      if (impl.reset) impl.reset();
      sfx('whoosh');
      renderGate();
    }
    function renderSolved(x) {
      clear(coachIn);
      st.mode = 'explore';
      modePill.textContent = 'Explore';
      modePill.classList.add('is-explore');
      root.classList.add('is-explore');
      Object.keys(st.out).forEach(function (i) { if (impl.unmarkOut) impl.unmarkOut(+i); });
      var box = h('div', { class: 'ql-result is-good', 'data-result': 'solved' }, [
        h('div', { class: 'ql-result-k' }, [h('span', { class: 'ql-catch is-good', text: '★' }), h('b', { text: st.firstTry ? 'Right first time!' : 'Got it!' })]),
        h('p', { text: impl.rightWhy ? impl.rightWhy(x) : 'That one fits every step.' }),
        exploreBox()
      ]);
      coachIn.appendChild(box);
      coach.classList.remove('is-min');
      restart(box, 'ql-pop');
      checkAllSeen(box);
    }
    function checkAllSeen(box) {
      if (seenCount() >= N && !st.allSeen) {
        st.allSeen = true;
        award(10, 'lab-explore', 'lab-explore:' + key);
        sfx('star');
        burst(root, box.querySelector('.ql-seen'));
        var n = h('p', { class: 'ql-allseen', text: '🏅 All ' + N + ' consequences seen: +10 ★' });
        box.insertBefore(n, box.querySelector('.ql-explore'));
      }
    }
    function exploreBox() {
      var wrap = h('div', { class: 'ql-explore' });
      add(wrap, [
        h('p', { class: 'ql-explore-h' }, [h('b', { text: 'Explore: try the others, see what happens.' }), ' See every consequence for ', h('span', { class: 'ql-plus', text: '+10 ★' }), '.']),
        h('div', { class: 'ql-seen' }, impl.allKeys().map(function (i) {
          return h('button', { class: 'ql-seen-chip' + (st.seen[i] ? ' is-seen' : ''), type: 'button', 'data-seen': i, onclick: function () { commit(i); } }, [st.seen[i] ? '✓ ' : '', impl.label(i)]);
        })),
        h('p', { class: 'ql-seen-n', text: 'Seen ' + seenCount() + ' of ' + N }),
        h('div', { class: 'ql-row' }, [
          h('button', { class: 'ql-btn ql-btn-main', type: 'button', 'data-act': 'finish', onclick: finish }, 'Finish lab ✓')
        ]),
        h('p', { class: 'ql-exam', text: '✏️ ' + (lab.examNote || EXAM_LINE) })
      ]);
      return wrap;
    }
    function renderExplore(x, ok) {
      clear(coachIn);
      var info = ok ? null : impl.wrongInfo(x);
      var box = h('div', { class: 'ql-result ' + (ok ? 'is-good' : 'is-bad'), 'data-result': 'explore' }, [
        h('div', { class: 'ql-result-k' }, ok ? [h('span', { class: 'ql-catch is-good', text: '✓' }), h('b', { text: impl.label(x) + ' is the one that fits' })]
          : [h('span', { class: 'ql-catch', text: info.step || '?' }), h('b', { text: impl.label(x) + ': caught by ' + (info.step ? info.step + ' · ' + stepName(R, info.step) : 'the route') })]),
        h('p', { text: ok ? (impl.rightWhy ? impl.rightWhy(x) : '') : info.why }),
        ok ? null : (info.extra || null),
        exploreBox()
      ]);
      coachIn.appendChild(box);
      if (info && info.step) flashStep(info.step);
      checkAllSeen(box);
    }
    function finish() {
      if (st.done) return;
      st.done = true;
      saveLab();
      sfx('tap');
      var res = { solved: st.solved, firstTry: st.solved && st.firstTry, seen: seenCount(), total: N, allSeen: seenCount() >= N };
      if (typeof opts.onDone === 'function') opts.onDone(res);
    }
    function saveLab() {
      try {
        if (!window.Q || !Q.S) return;
        Q.S.labs = Q.S.labs || {};
        var rec = Q.S.labs[key] || (Q.S.labs[key] = { seen: [] });
        Object.keys(st.seen).forEach(function (i) { if (rec.seen.indexOf(+i) < 0) rec.seen.push(+i); });
        if (st.solved) rec.solved = 1;
        if (typeof Q.save === 'function') Q.save('lab');
      } catch (e) {}
    }

    renderGate();
    if (impl.start) impl.start();
    return {
      destroy: function () {
        st.alive = false; st.run++;
        window.removeEventListener('resize', onResize);
        if (impl.destroy) impl.destroy();
        if (root.parentNode) root.parentNode.removeChild(root);
      },
      state: st
    };
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function stepAsk(R, letter) { for (var i = 0; i < R.steps.length; i++) if (R.steps[i][0] === letter) return R.steps[i][2]; return ''; }
  function autoGates(lab, R) {
    // Fallback when a lab has no gates: one gate per step, removing the options whose `step` is that letter.
    var opts = lab.type === 'link' ? (lab.orders || []).map(function (o) { return lab.wrong && lab.wrong[o] ? { step: lab.wrong[o].step } : { correct: true }; }) : (lab.options || []);
    return R.steps.map(function (s) {
      var rm = [];
      opts.forEach(function (o, i) { if (!o.correct && o.step === s[0]) rm.push(i); });
      return { step: s[0], ask: s[2], choices: [{ label: rm.length ? 'Apply this step' : 'Checked', correct: true, why: '' }], removes: rm };
    });
  }

  /* =====================================================================
     SAFE — the phone chat
     ===================================================================== */
  function SAFE(api) {
    var lab = api.lab, opts = lab.options || [];
    var people = lab.people || { me: 'Ploy', them: 'Friend' };
    var before = lab.before || [], after = lab.after || [];
    var other = function (f) { return f === 'me' ? 'them' : 'me'; };
    // A line after the gap that starts in lower case carries on the lost message itself (sign lane: "On top of that, they gave…").
    var cont = !!(after[0] && /^[a-z]/.test(String(after[0].text || '').trim()));
    var blankFrom = lab.blankFrom || (cont ? after[0].from : after[0] ? other(after[0].from) : (before.length ? other(before[before.length - 1].from) : 'me'));
    var replyIdx = -1;
    for (var ri = cont ? 1 : 0; ri < after.length; ri++) if (after[ri].from !== blankFrom) { replyIdx = ri; break; }
    var replier = replyIdx >= 0 ? after[replyIdx].from : other(blankFrom);
    var t0 = before.length + after.length + 3, tGap = 0;
    function bubble(from, text, cls, minute) {
      var t = minute != null ? minute : t0--;
      return h('div', { class: 'ql-b ql-b-' + from + (cls ? ' ' + cls : '') }, [
        h('div', { class: 'ql-b-in' }, [h('span', { class: 'ql-b-t', text: text }), h('span', { class: 'ql-b-meta' }, [nowTime(Math.max(0, t)), from === 'me' ? h('span', { class: 'ql-tick', text: ' ✓✓' }) : null])])
      ]);
    }
    var bars = h('span', { class: 'ql-bars', 'aria-label': 'signal' }, [h('i'), h('i'), h('i'), h('i')]);
    var status = h('span', { class: 'ql-ph-status', text: 'online' });
    var name = people.them || 'Friend';
    var top = h('div', { class: 'ql-ph-top' }, [
      h('span', { class: 'ql-ph-back', text: '‹' }),
      h('span', { class: 'ql-ph-av', text: name.charAt(0) }),
      h('div', { class: 'ql-ph-who' }, [h('b', { text: name }), status]),
      bars
    ]);
    var chat = h('div', { class: 'ql-ph-chat' });
    chat.appendChild(h('div', { class: 'ql-day', text: 'Today' }));
    var beforeEls = before.map(function (m) { var b = bubble(m.from, m.text); chat.appendChild(b); return b; });
    tGap = t0--;
    var lost = h('div', { class: 'ql-lost', text: '⚠ Connection lost · 1 message didn\u2019t load' });
    var gap = h('div', { class: 'ql-b ql-b-' + blankFrom + ' ql-b-gap' + (cont ? ' is-cont' : '') }, h('div', { class: 'ql-b-in' }, cont ? [h('span', { class: 'ql-gapchip', text: '? ? ?' }), ' ', h('span', { class: 'ql-b-t', text: after[0].text })] : h('span', { class: 'ql-b-t', text: '? ? ?' })));
    var slotHost = h('div', { class: 'ql-slothost' });
    add(chat, [lost, gap, slotHost]);
    var afterWrap = h('div', { class: 'ql-afterwrap' }, [h('div', { class: 'ql-recov', text: 'recovered after the drop' })]);
    var afterEls = after.map(function (m, k) { if (cont && k === 0) return null; var b = bubble(m.from, m.text); afterWrap.appendChild(b); return b; }).filter(Boolean);
    chat.appendChild(afterWrap);
    var live = h('div', { class: 'ql-live' });
    chat.appendChild(live);

    var sugg = h('div', { class: 'ql-sugg' });
    var suggHead = h('div', { class: 'ql-sugg-h' }, [h('span', { text: '✨ AI suggestions' }), h('em', { text: 'Which one did ' + (blankFrom === 'me' ? (people.me || 'Ploy') : name) + ' really send?' })]);
    var optEls = opts.map(function (o, i) {
      var k = KIND[o.kind] || KIND.bubble;
      var b = h('button', { class: 'ql-opt ql-sg', type: 'button', 'data-opt': i }, [
        h('span', { class: 'ql-let', text: LETTERS[i] }),
        h('span', { class: 'ql-kind', title: k[1], text: k[0] }),
        h('span', { class: 'ql-opt-t', text: o.text }),
        h('span', { class: 'ql-why' })
      ]);
      b.addEventListener('click', function () { api.commit(i); });
      return b;
    });
    add(sugg, [suggHead].concat(optEls));
    var input = h('div', { class: 'ql-ph-input' }, [h('span', { class: 'ql-ph-plus', text: '+' }), h('span', { class: 'ql-ph-field', text: 'Message' }), h('span', { class: 'ql-ph-send', text: '➤' })]);
    var phone = h('div', { class: 'ql-phone' }, [top, chat, sugg, input]);

    function setSignal(n) { Array.prototype.forEach.call(bars.children, function (b, i) { b.classList.toggle('on', i < n); }); }
    setSignal(1);

    return {
      stage: phone,
      count: function () { return opts.length; },
      allKeys: function () { return opts.map(function (_, i) { return i; }); },
      label: function (i) { return LETTERS[i]; },
      isCorrect: function (i) { return !!(opts[i] && opts[i].correct); },
      reasonFor: function (i, g) { return (opts[i] && opts[i].why) || ''; },
      wrongInfo: function (i) { var o = opts[i] || {}; return { step: o.step, why: o.why }; },
      rightWhy: function (i) { return (opts[i] && opts[i].why) || 'It answers what came before and sets up what comes after.'; },
      commitVerb: 'Send',
      anchor: function () { return slotHost; },
      focusOption: function (i) { return optEls[i]; },
      markOut: function (i, o) {
        var e = optEls[i]; if (!e) return;
        e.classList.add('is-out');
        e.querySelector('.ql-why').textContent = (o.step ? o.step + ' · ' : '') + (o.reason || '');
        restart(e, 'ql-strike');
      },
      unmarkOut: function (i) { var e = optEls[i]; if (e) e.classList.remove('is-out'); },
      markSeen: function (i) { if (optEls[i]) optEls[i].classList.add('is-seen'); },
      highlight: function (i) { optEls.forEach(function (e, k) { e.classList.toggle('is-pulse', k === i); }); },
      onGateDone: function (g) { if (g.step === 'S') { phone.classList.add('kinds-on'); sfx('whoosh'); } return Promise.resolve(); },
      reset: function () {
        clear(slotHost); clear(live);
        gap.style.display = ''; lost.style.display = '';
        afterWrap.style.display = ''; afterWrap.classList.remove('is-real');
        afterEls.forEach(function (e) { e.classList.remove('ql-in', 'is-echo'); });
        beforeEls.forEach(function (e) { e.classList.remove('is-echo'); });
        phone.classList.remove('is-shake', 'is-good');
        status.textContent = 'online';
        setSignal(1);
        optEls.forEach(function (e) { e.classList.remove('is-pulse', 'is-picked'); });
      },
      consequence: async function (i, tok, ok) {
        var o = opts[i] || {};
        optEls[i] && optEls[i].classList.add('is-picked');
        gap.style.display = 'none'; lost.style.display = 'none';
        afterWrap.style.display = 'none';
        var sent = bubble(blankFrom, o.text, 'ql-in ql-sentb', tGap);
        if (cont) { var tx = sent.querySelector('.ql-b-t'); tx.textContent = ''; add(tx, [h('mark', { class: 'ql-sentpart', text: o.text }), ' ' + after[0].text]); }
        else sent.querySelector('.ql-b-t').classList.add('ql-sentpart-solo');
        slotHost.appendChild(sent);
        sfx('send');
        scrollNear(sent);
        await wait(650); if (!api.alive(tok)) return;
        var replyFrom = replier;
        status.textContent = 'typing…';
        var dots = h('div', { class: 'ql-b ql-b-' + replyFrom + ' ql-typing' }, h('div', { class: 'ql-b-in' }, [h('i'), h('i'), h('i')]));
        live.appendChild(dots);
        await wait(1150); if (!api.alive(tok)) return;
        if (dots.parentNode) dots.parentNode.removeChild(dots);
        status.textContent = 'online';
        if (ok) {
          afterWrap.style.display = ''; afterWrap.classList.add('is-real');
          for (var k = 0; k < afterEls.length; k++) {
            restart(afterEls[k], 'ql-in');
            await wait(380); if (!api.alive(tok)) return;
          }
          setSignal(4); phone.classList.add('is-good');
        } else {
          var rep = bubble(replyFrom, o.reply || 'Wait, what? Wrong chat?', 'ql-in ql-confused', Math.max(0, tGap - 1));
          live.appendChild(rep);
          await wait(260); if (!api.alive(tok)) return;
          restart(phone, 'is-shake');
          live.appendChild(h('div', { class: 'ql-readstamp', text: 'Read ' + nowTime(0) + ' · ' + (o.kind ? (KIND[o.kind] || KIND.bubble)[0] : '💬') + ' this didn\u2019t land' }));
          setSignal(0);
          scrollNear(rep);
        }
      },
      checkAnim: async function (i, tok) {
        // Echo: line before + answer + line after as one exchange
        await wait(500);
        var seq = [beforeEls[beforeEls.length - 1], slotHost.firstChild, afterEls[0]].filter(Boolean);
        api.flashStep('E');
        for (var k = 0; k < seq.length; k++) {
          if (!api.alive(tok)) return;
          seq[k].classList.add('is-echo');
          sfx('tap');
          await wait(520);
        }
        live.appendChild(h('div', { class: 'ql-echo-note', text: '🔁 Echo: before + answer + after read as one exchange' }));
      }
    };
  }

  /* =====================================================================
     SLOT — keyboard suggestions
     ===================================================================== */
  function SLOT(api) {
    var lab = api.lab, opts = lab.options || [];
    var before = lab.before || '', after = lab.after || '';
    var outside = (lab.outside || '').trim();
    function toks(str, base) {
      var out = [], re = /\S+/g, m;
      while ((m = re.exec(str))) out.push({ w: m[0], s: base + m.index, e: base + m.index + m[0].length });
      return out;
    }
    var full = before + ' \u2063 ' + after;
    var bT = toks(before, 0), aT = toks(after, before.length + 3);
    var oS = -1, oE = -1;
    if (outside) {
      var at = full.toLowerCase().indexOf(outside.toLowerCase());
      if (at >= 0) { oS = at; oE = at + outside.length; }
    }
    var sent = h('p', { class: 'ql-sent' });
    function tokEl(t) {
      var cls = 'ql-tok';
      if (oS >= 0 && t.s < oE && t.e > oS) cls += ' ql-out-clue';
      return h('span', { class: cls, text: t.w });
    }
    var bEls = bT.map(tokEl), aEls = aT.map(tokEl);
    var slotWord = h('span', { class: 'ql-slotw', text: '' });
    var slot = h('span', { class: 'ql-gapbox' }, [slotWord]);
    bEls.forEach(function (e) { sent.appendChild(e); sent.appendChild(document.createTextNode(' ')); });
    sent.appendChild(slot);
    aEls.forEach(function (e) { sent.appendChild(document.createTextNode(' ')); sent.appendChild(e); });
    var left = bEls[bEls.length - 1], right = aEls[0];
    if (left) left.classList.add('ql-nb'); if (right) right.classList.add('ql-nb');
    var clueEls = bEls.concat(aEls).filter(function (e) { return e.classList.contains('ql-out-clue'); });
    if (left && left.classList.contains('ql-out-clue') && clueEls.length > 1) {} // overlap is fine
    var status = h('div', { class: 'ql-doc-status', text: 'Autocorrect scrambled this gap. Which suggestion really fits?' });
    var doc = h('div', { class: 'ql-doc' }, [
      h('div', { class: 'ql-doc-head' }, [h('span', { class: 'ql-doc-dot' }), h('span', { class: 'ql-doc-dot' }), h('span', { class: 'ql-doc-dot' }), h('b', { text: lab.docTitle || 'Draft · autosaved' })]),
      sent, status
    ]);
    var sugBar = h('div', { class: 'ql-sugbar' });
    var optEls = opts.map(function (o, i) {
      var b = h('button', { class: 'ql-opt ql-sug', type: 'button', 'data-opt': i }, [h('span', { class: 'ql-let', text: LETTERS[i] }), h('span', { class: 'ql-opt-t', text: o.text }), h('span', { class: 'ql-why' })]);
      b.addEventListener('click', function () { api.commit(i); });
      sugBar.appendChild(b);
      return b;
    });
    var keys = h('div', { class: 'ql-keys', 'aria-hidden': 'true' }, ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map(function (row, ri) {
      return h('div', { class: 'ql-krow' }, (ri === 2 ? ['⇧'] : []).concat(row.split('')).concat(ri === 2 ? ['⌫'] : []).map(function (c) { return h('span', { class: 'ql-key', text: c }); }));
    }).concat([h('div', { class: 'ql-krow' }, [h('span', { class: 'ql-key ql-key-w', text: '123' }), h('span', { class: 'ql-key ql-key-space', text: 'space' }), h('span', { class: 'ql-key ql-key-w', text: 'return' })])]));
    var kb = h('div', { class: 'ql-kb' }, [h('div', { class: 'ql-kb-h', text: 'Suggestions' }), sugBar, keys]);
    var wrap = h('div', { class: 'ql-slotwrap' }, [doc, kb]);
    var cracks = [];
    function crack(el) {
      if (!el) return;
      el.classList.add('is-crack');
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ql-crack');
      svg.setAttribute('viewBox', '0 0 100 40');
      svg.setAttribute('preserveAspectRatio', 'none');
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M2 22 L18 14 L30 26 L44 10 L56 24 L70 12 L82 26 L98 16');
      p.setAttribute('pathLength', '1');
      svg.appendChild(p);
      el.appendChild(svg);
      cracks.push(svg);
    }
    function clearMarks() {
      cracks.forEach(function (c) { if (c.parentNode) c.parentNode.removeChild(c); });
      cracks = [];
      bEls.concat(aEls).forEach(function (e) { e.classList.remove('is-ok', 'is-crack', 'is-clue', 'is-clue-bad', 'is-sweep'); });
      slot.classList.remove('is-filled', 'is-ok', 'is-bad', 'is-preview', 'is-sweep');
      sent.classList.remove('is-glitch');
    }
    async function sweep(tok) {
      var all = bEls.concat([slot]).concat(aEls);
      for (var k = 0; k < all.length; k++) {
        if (!api.alive(tok)) return;
        all[k].classList.add('is-sweep');
        (function (e) { setTimeout(function () { e.classList.remove('is-sweep'); }, RM ? 0 : 520); })(all[k]);
        await wait(110);
      }
      await wait(450);
    }
    return {
      stage: wrap,
      count: function () { return opts.length; },
      allKeys: function () { return opts.map(function (_, i) { return i; }); },
      label: function (i) { return LETTERS[i]; },
      isCorrect: function (i) { return !!(opts[i] && opts[i].correct); },
      reasonFor: function (i) { return (opts[i] && opts[i].why) || ''; },
      wrongInfo: function (i) { var o = opts[i] || {}; return { step: o.step, why: o.why }; },
      rightWhy: function (i) { return (opts[i] && opts[i].why) || 'Neighbours and the wider sentence all agree.'; },
      commitVerb: 'Drop in',
      anchor: function () { return slot; },
      focusOption: function (i) { return optEls[i]; },
      markOut: function (i, o) {
        var e = optEls[i]; if (!e) return;
        e.classList.add('is-out');
        e.querySelector('.ql-why').textContent = (o.step ? o.step + ' · ' : '') + (o.reason || '');
        restart(e, 'ql-strike');
      },
      unmarkOut: function (i) { var e = optEls[i]; if (e) e.classList.remove('is-out'); },
      markSeen: function (i) { if (optEls[i]) optEls[i].classList.add('is-seen'); },
      highlight: function (i) { optEls.forEach(function (e, k) { e.classList.toggle('is-pulse', k === i); }); },
      onGateDone: async function (g) {
        if (g.step === 'L') { [left, right].forEach(function (e) { if (e) restart(e, 'is-look'); }); }
        if (g.step === 'O') { clueEls.forEach(function (e) { e.classList.add('is-clue'); }); }
        if (g.step === 'T') {
          var r = api.remaining();
          if (r.length === 1) { slotWord.textContent = opts[r[0]].text; slot.classList.add('is-filled', 'is-preview'); await sweep(api.st.run); }
        }
      },
      reset: function () { clearMarks(); slotWord.textContent = ''; status.textContent = 'Autocorrect scrambled this gap. Which suggestion really fits?'; status.className = 'ql-doc-status'; optEls.forEach(function (e) { e.classList.remove('is-pulse', 'is-picked'); }); },
      consequence: async function (i, tok, ok) {
        var o = opts[i] || {};
        optEls[i] && optEls[i].classList.add('is-picked');
        sfx('tap');
        slotWord.textContent = o.text;
        slot.classList.add('is-filled');
        restart(slot, 'is-drop');
        scrollNear(doc);
        await wait(520); if (!api.alive(tok)) return;
        if (ok) {
          [left, right].forEach(function (e) { if (e) e.classList.add('is-ok'); });
          clueEls.forEach(function (e) { e.classList.add('is-clue'); });
          slot.classList.add('is-ok');
          status.textContent = '✓ Neighbours glow: everything agrees.';
          status.className = 'ql-doc-status is-good';
          sfx('snap');
        } else {
          slot.classList.add('is-bad');
          var c = o.clash;
          if (c === 'left') crack(left);
          else if (c === 'right') crack(right);
          else if (c === 'outside') { clueEls.forEach(function (e) { e.classList.add('is-clue-bad'); }); if (!clueEls.length) crack(slot); }
          else crack(slot);
          restart(sent, 'is-glitch');
          sfx('snap');
          status.textContent = c === 'outside' ? '✗ The wider sentence disagrees: ' + (outside ? '\u201c' + outside + '\u201d' : 'look outside') + '.' : c === 'left' ? '✗ Crack: \u201c' + (left ? left.textContent : '') + '\u201d can\u2019t sit next to it.' : c === 'right' ? '✗ Crack: \u201c' + (right ? right.textContent : '') + '\u201d can\u2019t follow it.' : '✗ It doesn\u2019t fit the gap.';
          status.className = 'ql-doc-status is-bad';
        }
      },
      checkAnim: async function (i, tok) {
        await wait(350);
        api.flashStep('T');
        await sweep(tok);
        if (api.alive(tok)) { status.textContent = '🗣 Try it: the whole sentence reads smoothly aloud.'; }
      }
    };
  }

  /* =====================================================================
     LINK — build the chain
     ===================================================================== */
  function LINK(api) {
    var lab = api.lab;
    var S = lab.sentences || {};
    var letters = Object.keys(S).sort();
    var orders = lab.orders || [];
    var answer = lab.answer || '';
    var hooks = lab.hooks || [];
    var placed = []; // letters in chain order
    var pool = h('div', { class: 'ql-pool' });
    var chain = h('div', { class: 'ql-chain' });
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ql-lines');
    var slotsEls = [];
    function sentenceNodes(L) {
      var text = S[L] || '';
      var hs = hooks.filter(function (k) { return k.in === L && k.word; });
      if (!hs.length) return [text];
      var nodes = [], rest = text;
      // wrap the first occurrence of each hook word (in order of appearance)
      var marks = [];
      hs.forEach(function (k) { var at = text.toLowerCase().indexOf(String(k.word).toLowerCase()); if (at >= 0) marks.push({ at: at, len: k.word.length, k: k }); });
      marks.sort(function (a, b) { return a.at - b.at; });
      var pos = 0;
      marks.forEach(function (m) {
        if (m.at < pos) return;
        nodes.push(text.slice(pos, m.at));
        nodes.push(h('span', { class: 'ql-hook', 'data-hook': hooks.indexOf(m.k), text: text.substr(m.at, m.len) }));
        pos = m.at + m.len;
      });
      nodes.push(text.slice(pos));
      return nodes;
    }
    var cardEls = {};
    letters.forEach(function (L) {
      var c = h('button', { class: 'ql-card', type: 'button', 'data-card': L }, [h('span', { class: 'ql-card-l', text: L }), h('span', { class: 'ql-card-t' }, sentenceNodes(L))]);
      c.addEventListener('click', function () { tapCard(L); });
      cardEls[L] = c;
      pool.appendChild(c);
    });
    for (var i = 0; i < letters.length; i++) {
      var s = h('div', { class: 'ql-cslot', 'data-slot': i }, [h('span', { class: 'ql-slot-n', text: String(i + 1) })]);
      slotsEls.push(s);
      chain.appendChild(s);
    }
    chain.appendChild(svg);
    var orderBar = h('div', { class: 'ql-orders' });
    var optEls = orders.map(function (o, i) {
      var b = h('button', { class: 'ql-opt ql-ord', type: 'button', 'data-opt': i }, [h('span', { class: 'ql-let', text: String(i + 1) }), h('span', { class: 'ql-opt-t', text: o.split('').join(' – ') }), h('span', { class: 'ql-why' })]);
      b.addEventListener('click', function () { api.commit(i); });
      orderBar.appendChild(b);
      return b;
    });
    var verdict = h('div', { class: 'ql-verdict' });
    var wrap = h('div', { class: 'ql-linkwrap' }, [
      h('div', { class: 'ql-linkgrid' }, [
        h('div', { class: 'ql-col' }, [h('div', { class: 'ql-colh' }, [h('b', { text: 'Messages' }), h('span', { text: ' arrived out of order: tap to place' })]), pool]),
        h('div', { class: 'ql-col' }, [h('div', { class: 'ql-colh' }, [h('b', { text: 'Your chain' }), h('span', { text: ' tap a card to take it back' })]), chain, verdict])
      ]),
      h('div', { class: 'ql-colh ql-colh-ord' }, [h('b', { text: 'The exam prints four orders.' }), h('span', { text: ' Tap one to test it.' })]),
      orderBar
    ]);
    var lastOrder = '';
    function render() {
      letters.forEach(function (L) { cardEls[L].classList.toggle('is-placed', placed.indexOf(L) >= 0); });
      slotsEls.forEach(function (s, i) {
        var old = s.querySelector('.ql-card');
        var L = placed[i];
        if (old && old.getAttribute('data-card') !== L) s.removeChild(old);
        if (L && !s.querySelector('.ql-card')) {
          var c = h('button', { class: 'ql-card is-in', type: 'button', 'data-card': L }, [h('span', { class: 'ql-card-l', text: L }), h('span', { class: 'ql-card-t' }, sentenceNodes(L))]);
          c.addEventListener('click', function () { untap(L); });
          s.appendChild(c);
        }
        s.classList.toggle('is-full', !!L);
      });
    }
    function tapCard(L) {
      if (api.st.busy) return;
      if (placed.indexOf(L) >= 0) return untap(L);
      if (lastOrder) { clearLines(); lastOrder = ''; verdict.textContent = ''; verdict.className = 'ql-verdict'; }
      placed.push(L);
      sfx('tap');
      render();
      if (placed.length === letters.length) {
        var o = placed.join('');
        var idx = orders.indexOf(o);
        setTimeout(function () { api.commit(idx >= 0 ? idx : o, true); }, 250);
      }
    }
    function untap(L) {
      if (api.st.busy) return;
      placed = placed.filter(function (x) { return x !== L; });
      clearLines(); lastOrder = ''; verdict.textContent = ''; verdict.className = 'ql-verdict';
      chain.classList.remove('is-good', 'is-bad');
      render();
    }
    function orderOf(x) { return typeof x === 'number' ? orders[x] : String(x); }
    function clearLines() { while (svg.firstChild) svg.removeChild(svg.firstChild); Array.prototype.forEach.call(chain.querySelectorAll('.ql-hook'), function (e) { e.classList.remove('is-hold', 'is-snap'); }); slotsEls.forEach(function (s) { s.classList.remove('is-snapped', 'is-key'); }); }
    function evalOrder(o) {
      var res = [];
      hooks.forEach(function (k, hi) {
        var pi = o.indexOf(k.in), pt = o.indexOf(k.to);
        if (pi < 0) return;
        res.push({ k: k, hi: hi, pi: pi, pt: pt, holds: pt >= 0 && pt === pi - 1 });
      });
      return res;
    }
    function svgEl(tag, attrs) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var a in attrs) e.setAttribute(a, attrs[a]); return e; }
    function drawLines(o, animate) {
      clearLines();
      var cr = chain.getBoundingClientRect();
      svg.setAttribute('width', cr.width); svg.setAttribute('height', cr.height);
      svg.setAttribute('viewBox', '0 0 ' + cr.width + ' ' + cr.height);
      var ev = evalOrder(o);
      ev.forEach(function (r, n) {
        var card = slotsEls[r.pi].querySelector('.ql-card');
        if (!card) return;
        var hw = card.querySelector('.ql-hook[data-hook="' + r.hi + '"]') || card;
        var hr = hw.getBoundingClientRect();
        var x1 = hr.left - cr.left + Math.min(hr.width / 2, 30), y1 = hr.top - cr.top + 2;
        var d, cls, mid = null;
        if (r.holds) {
          var tr = slotsEls[r.pt].getBoundingClientRect();
          var y2 = tr.bottom - cr.top - 4;
          d = 'M' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (y1 - 10) + ', ' + (x1 + 14) + ' ' + (y2 + 10) + ', ' + (x1 + 14) + ' ' + y2;
          cls = 'ql-ln is-hold';
          hw.classList.add('is-hold');
        } else {
          var gx = cr.width - 14;
          var ty;
          if (r.pt >= 0 && r.pt < r.pi) { var tr2 = slotsEls[r.pt].getBoundingClientRect(); ty = tr2.top - cr.top + tr2.height / 2; }
          else ty = Math.max(10, (slotsEls[r.pi].getBoundingClientRect().top - cr.top) - 22);
          d = 'M' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (y1 - 26) + ', ' + gx + ' ' + (y1 - 6) + ', ' + gx + ' ' + ((y1 + ty) / 2) + ' S ' + (gx - 4) + ' ' + ty + ', ' + (gx - 18) + ' ' + ty;
          cls = 'ql-ln is-snap';
          mid = { x: gx, y: (y1 + ty) / 2, nothing: !(r.pt >= 0 && r.pt < r.pi) };
          hw.classList.add('is-snap');
          slotsEls[r.pi].classList.add('is-snapped');
        }
        var p = svgEl('path', { d: d, class: cls, pathLength: '1', style: animate && !RM ? 'animation-delay:' + (n * 220) + 'ms' : 'stroke-dashoffset:0' });
        svg.appendChild(p);
        if (r.holds) svg.appendChild(svgEl('path', { d: d, class: 'ql-ln-links', style: animate && !RM ? 'animation-delay:' + (n * 220 + 250) + 'ms' : 'opacity:1' }));
        if (mid) {
          var g = svgEl('g', { class: 'ql-snapmark', transform: 'translate(' + mid.x + ' ' + mid.y + ')', style: 'animation-delay:' + (n * 220 + 300) + 'ms' });
          g.appendChild(svgEl('circle', { r: '11' }));
          var t = svgEl('text', { 'text-anchor': 'middle', y: '4' }); t.textContent = mid.nothing ? '?' : '✂';
          g.appendChild(t);
          svg.appendChild(g);
        }
      });
      return ev;
    }
    function autoWrong(o) {
      var ev = evalOrder(o);
      for (var i = 0; i < o.length; i++) {
        for (var j = 0; j < ev.length; j++) {
          var r = ev[j];
          if (r.pi === i && !r.holds) {
            if (i === 0) return { step: 'L', why: o[0] + ' can\u2019t open: \u201c' + r.k.word + '\u201d reaches back to something that isn\u2019t there yet.' };
            return { step: 'I', why: '\u201c' + r.k.word + '\u201d in ' + r.k.in + ' points back to ' + r.k.to + ', so ' + r.k.to + ' must come right before it. ' + (r.k.why || '') };
          }
        }
      }
      return { step: 'K', why: 'Every hook holds, but read it aloud: the story jumps. Try another pair.' };
    }
    async function placeOrder(o, tok) {
      if (placed.join('') === o) return;
      placed = [];
      render();
      for (var i = 0; i < o.length; i++) {
        if (!api.alive(tok)) return;
        placed.push(o[i]);
        render();
        sfx('tap');
        await wait(170);
      }
    }
    var ro = null;
    return {
      stage: wrap,
      count: function () { return orders.length; },
      allKeys: function () { return orders.map(function (_, i) { return i; }); },
      label: function (i) { return typeof i === 'number' ? (orders[i] || '').split('').join('–') : String(i).split('').join('–'); },
      isCorrect: function (x) { return orderOf(x) === answer; },
      indexOf: function (x) { return orders.indexOf(String(x)); },
      reasonFor: function (i) { var w = lab.wrong && lab.wrong[orders[i]]; return w ? w.why : ''; },
      wrongInfo: function (x) { var o = orderOf(x); var w = lab.wrong && lab.wrong[o]; return w ? { step: w.step, why: w.why } : autoWrong(o); },
      rightWhy: function () { return 'Every hook holds: each pointer has its partner right before it. ' + (lab.answerWhy || ''); },
      commitVerb: 'Test',
      commitHint: 'build the chain, or tap one of the four printed orders',
      anchor: function () { return chain; },
      focusOption: function (i) { return optEls[i]; },
      markOut: function (i, o) {
        var e = optEls[i]; if (!e) return;
        e.classList.add('is-out');
        e.querySelector('.ql-why').textContent = (o.step ? o.step + ' · ' : '') + (o.reason || '');
        restart(e, 'ql-strike');
      },
      unmarkOut: function (i) { var e = optEls[i]; if (e) e.classList.remove('is-out'); },
      markSeen: function (i) { if (optEls[i]) optEls[i].classList.add('is-seen'); },
      highlight: function (i) { optEls.forEach(function (e, k) { e.classList.toggle('is-pulse', k === i); }); },
      onGateDone: function (g) { if (g.step === 'I' || g.step === 'L') { wrap.classList.add('hooks-on'); } return Promise.resolve(); },
      reset: function () {
        clearLines(); verdict.textContent = ''; verdict.className = 'ql-verdict';
        chain.classList.remove('is-good', 'is-bad');
        optEls.forEach(function (e) { e.classList.remove('is-pulse', 'is-picked'); });
        if (api.st.mode === 'guided' && !api.st.busy) { placed = []; render(); }
      },
      consequence: async function (x, tok, ok) {
        var o = orderOf(x);
        if (typeof x === 'number' && optEls[x]) optEls[x].classList.add('is-picked');
        wrap.classList.add('hooks-on');
        scrollNear(chain);
        await placeOrder(o, tok); if (!api.alive(tok)) return;
        await wait(250);
        lastOrder = o;
        var ev = drawLines(o, true);
        await wait(300 + ev.length * 220);
        if (!api.alive(tok)) return;
        if (ok) {
          chain.classList.add('is-good');
          verdict.textContent = '🔗 Chain holds: ' + o.split('').join(' → ');
          verdict.className = 'ql-verdict is-good';
          sfx('snap');
        } else {
          chain.classList.add('is-bad');
          restart(chain, 'is-shake');
          sfx('snap');
          var w = lab.wrong && lab.wrong[o] ? lab.wrong[o] : autoWrong(o);
          verdict.textContent = '💥 Snap! ' + (w.why || '');
          verdict.className = 'ql-verdict is-bad';
        }
      },
      checkAnim: async function (x, tok) {
        await wait(400);
        api.flashStep('K');
        for (var i = 0; i < slotsEls.length; i++) {
          if (!api.alive(tok)) return;
          slotsEls[i].classList.add('is-key');
          await wait(420);
        }
        if (api.alive(tok)) verdict.textContent = '🔑 Key check: read aloud, it tells one story.';
      },
      relayout: function () { if (lastOrder) drawLines(lastOrder, false); },
      start: function () {
        try { if (window.ResizeObserver) { ro = new ResizeObserver(function () { if (lastOrder) drawLines(lastOrder, false); }); ro.observe(chain); } } catch (e) {}
      },
      destroy: function () { if (ro) ro.disconnect(); }
    };
  }

  /* =====================================================================
     HUNT — stamp the fakes, then live the choice
     ===================================================================== */
  function HUNT(api) {
    var lab = api.lab, opts = lab.options || [];
    var T = lab.text || {};
    var kind = T.kind || 'post';
    var proof = (lab.proof || '').trim();
    var keywords = (lab.keywords || []).map(function (k) { return String(k).toLowerCase(); });
    var senEls = [], proofEl = null;
    function splitSentences(p) {
      var m = String(p).match(/[^.!?]+(?:[.!?]+["'\u201d)]*|$)\s*/g);
      return m ? m.filter(function (s) { return s.trim(); }) : [String(p)];
    }
    function markText(str) {
      // wrap the proof substring and keyword hits
      var nodes = [];
      var pl = proof ? str.toLowerCase().indexOf(proof.toLowerCase()) : -1;
      if (pl >= 0) {
        nodes = nodes.concat(markKeys(str.slice(0, pl)));
        proofEl = h('mark', { class: 'ql-proof' }, markKeys(str.substr(pl, proof.length)));
        nodes.push(proofEl);
        nodes = nodes.concat(markKeys(str.slice(pl + proof.length)));
      } else nodes = markKeys(str);
      return nodes;
    }
    function markKeys(str) {
      if (!keywords.length || !str) return [str];
      var re = new RegExp('\\b(' + keywords.map(escRe).join('|') + ')\\b', 'ig');
      var parts = str.split(re), out = [];
      parts.forEach(function (p, i) { if (!p) return; if (i % 2) out.push(h('span', { class: 'ql-khit', text: p })); else out.push(p); });
      return out;
    }
    function paraEl(p) {
      var el = h('p', { class: 'ql-tp' });
      var full = String(p);
      // keep proof intact: if proof spans sentences, treat paragraph as one sentence
      var parts = proof && full.toLowerCase().indexOf(proof.toLowerCase()) >= 0 && splitSentences(proof).length > 1 ? [full] : splitSentences(full);
      parts.forEach(function (s) {
        var se = h('span', { class: 'ql-sen' }, markText(s));
        se.addEventListener('click', function () { onSentence(se); });
        senEls.push(se);
        el.appendChild(se);
      });
      return el;
    }
    var textCard = h('article', { class: 'ql-text ql-text-' + kind });
    if (kind === 'post') textCard.appendChild(h('div', { class: 'ql-fwd', text: '↪ ' + (T.from || 'Forwarded many times') }));
    if (kind === 'news') textCard.appendChild(h('div', { class: 'ql-mast', text: T.from || 'The City Post' }));
    if (kind === 'ad') textCard.appendChild(h('div', { class: 'ql-adtag', text: T.from || 'Advertisement' }));
    if (T.title) textCard.appendChild(h('h4', { class: 'ql-ttitle', text: T.title }));
    (T.paragraphs || []).forEach(function (p) { textCard.appendChild(paraEl(p)); });
    if (T.table && T.table.head) {
      var tb = h('table', { class: 'ql-table' }, [
        h('thead', {}, h('tr', {}, T.table.head.map(function (c) { return h('th', { text: c }); }))),
        h('tbody', {}, (T.table.rows || []).map(function (r) { return h('tr', {}, r.map(function (c) { var td = h('td', {}, markText(String(c))); return td; })); }))
      ]);
      textCard.appendChild(h('div', { class: 'ql-tablewrap' }, tb));
    }
    if (kind === 'post' && lab.poll) {
      textCard.appendChild(h('div', { class: 'ql-poll' }, lab.poll.map(function (p) { return h('div', { class: 'ql-poll-r' }, [h('span', { text: p.text }), h('b', { text: p.pct + '%' }), h('i', { style: 'width:' + p.pct + '%' })]); })));
    }
    var community = h('div', { class: 'ql-cnote-host' });
    // question with tappable words
    var qWrap = h('div', { class: 'ql-q' });
    var laneChip = h('span', { class: 'ql-lanechip' });
    var qText = h('p', { class: 'ql-qt' });
    var qWordEls = [];
    (function () {
      var q = lab.question || '';
      var spans = [];
      // mark keyword phrases first
      var lower = q.toLowerCase(), marks = [];
      keywords.forEach(function (k, ki) { var at = lower.indexOf(k); if (at >= 0) marks.push({ at: at, end: at + k.length, ki: ki }); });
      var re = /[A-Za-z0-9'’%-]+|[^A-Za-z0-9'’%-]+/g, m;
      while ((m = re.exec(q))) {
        var w = m[0];
        if (/^[A-Za-z0-9'’%-]+$/.test(w)) {
          var ki = -1;
          marks.forEach(function (mk) { if (m.index >= mk.at && m.index < mk.end) ki = mk.ki; });
          var sp = h('span', { class: 'ql-qw', 'data-k': ki, text: w });
          sp.addEventListener('click', function () { onQWord(this); });
          qWordEls.push(sp);
          qText.appendChild(sp);
        } else qText.appendChild(document.createTextNode(w));
      }
    })();
    add(qWrap, [h('div', { class: 'ql-q-h' }, [h('b', { text: 'Question' }), laneChip]), qText]);
    var optList = h('div', { class: 'ql-hopts' });
    var optEls = opts.map(function (o, i) {
      var stamp = h('span', { class: 'ql-stamp' });
      var b = h('button', { class: 'ql-opt ql-hopt', type: 'button', 'data-opt': i }, [h('span', { class: 'ql-let', text: LETTERS[i] }), h('span', { class: 'ql-opt-t', text: o.text }), h('span', { class: 'ql-why' }), stamp]);
      b.addEventListener('click', function () { onOption(i); });
      optList.appendChild(b);
      return b;
    });
    var menu = null;
    var liveBox = h('div', { class: 'ql-livebox' });
    var wrap = h('div', { class: 'ql-huntwrap' }, [
      h('div', { class: 'ql-hcol' }, [textCard, community]),
      h('div', { class: 'ql-hcol' }, [qWrap, optList, liveBox])
    ]);
    var mode = null, gateCb = null, keysLit = {}, stampSet = null, hintEl = null;
    function hintDone(t) { if (hintEl) { hintEl.textContent = t; hintEl.classList.add('is-done'); } }

    function onQWord(sp) {
      if (mode !== 'U') { restart(sp, 'is-tapped'); return; }
      var ki = +sp.getAttribute('data-k');
      if (ki < 0) { restart(sp, 'ql-shake'); sfx('bad'); api.coachNote('Not that one. Pick words that tell you <b>what</b> to find.', 'bad'); return; }
      if (keysLit[ki]) return;
      keysLit[ki] = 1;
      qWordEls.forEach(function (e) { if (+e.getAttribute('data-k') === ki) e.classList.add('is-key'); });
      sfx('snap');
      wrap.classList.add('keys-' + ki);
      Array.prototype.forEach.call(textCard.querySelectorAll('.ql-khit'), function (e) {
        if (e.textContent.toLowerCase() === keywords[ki]) { e.classList.add('is-lit'); }
      });
      var n = Object.keys(keysLit).length;
      var need = Math.min(2, keywords.length);
      api.coachNote(n >= need ? '<b>Key words underlined.</b> Now go to the part of the text they point to (or a synonym of them).' : 'Good: <b>' + esc(keywords[ki]) + '</b>. One more key word.', 'good');
      if (n >= need) {
        mode = null;
        wrap.classList.remove('is-underlining');
        hintDone('✓ Key words underlined. Where do they point?');
        setTimeout(function () {
          if (proofEl) proofEl.classList.add('is-zone');
          var lit = proofEl || textCard.querySelector('.ql-khit.is-lit');
          if (lit) scrollNear(lit);
          sfx('whoosh');
        }, 450);
        setTimeout(function () { if (gateCb) { var cb = gateCb; gateCb = null; cb(); } }, 1200);
      }
    }
    function onSentence(se) {
      if (mode !== 'T') return;
      var hasProof = proofEl && se.contains(proofEl);
      if (hasProof) {
        se.classList.add('is-proof');
        proofEl.classList.add('is-found');
        sfx('good');
        api.coachNote('<b>Proof found.</b> Now test each option left against these exact words.', 'good');
        mode = null;
        textCard.classList.remove('is-tapmode');
        hintDone('✓ Proof found. Now test the options against it.');
        setTimeout(function () { if (gateCb) { var cb = gateCb; gateCb = null; cb(); } }, 900);
      } else {
        restart(se, 'ql-shake'); sfx('bad');
        api.coachNote('That line doesn\u2019t prove the answer. Look for the words that match your key words.', 'bad');
      }
    }
    function closeMenu() { if (menu && menu.parentNode) menu.parentNode.removeChild(menu); menu = null; }
    function onOption(i) {
      if (mode === 'N' && !api.isOut(i)) {
        // open the stamp menu under this option
        closeMenu();
        var e = optEls[i];
        menu = h('div', { class: 'ql-menu' }, Object.keys(FAKES).map(function (f) {
          return h('button', { class: 'ql-mstamp', type: 'button', 'data-fake': f, onclick: function (ev) { ev.stopPropagation(); doStamp(i, f); } }, [FAKES[f].icon + ' ', FAKES[f].label]);
        }).concat([h('button', { class: 'ql-mpick', type: 'button', 'data-act': 'pick', onclick: function (ev) { ev.stopPropagation(); closeMenu(); api.commit(i); } }, '✔ This is the answer')]));
        e.parentNode.insertBefore(menu, e.nextSibling);
        sfx('tap');
        return;
      }
      api.commit(i);
    }
    function doStamp(i, f) {
      var o = opts[i] || {}, e = optEls[i];
      closeMenu();
      if (o.correct) {
        restart(e, 'ql-bounce'); sfx('bad');
        api.coachNote('Careful: this one <b>has proof</b> in the text. Don\u2019t stamp it.', 'bad');
        return;
      }
      if (o.fake && o.fake !== f) {
        restart(e, 'ql-bounce'); sfx('bad');
        e._miss = (e._miss || 0) + 1;
        api.coachNote('Not ' + FAKES[f].label + '. ' + (e._miss >= 2 ? 'Hint: it is <b>' + FAKES[o.fake].label + '</b>: ' + FAKES[o.fake].tip : 'Is it in the text? Twisted? Too big or small? Off the question?'), 'bad');
        return;
      }
      var stamp = e.querySelector('.ql-stamp');
      stamp.textContent = FAKES[f].label;
      stamp.className = 'ql-stamp is-on ql-fake-' + f;
      e.classList.add('has-stamp');
      sfx('stamp');
      api.crossOut(i, o.why || FAKES[f].tip, 'N');
      api.coachNote('<b>' + FAKES[f].label + '.</b> ' + esc(o.why || FAKES[f].tip), 'good');
      if (stampSet) {
        delete stampSet[i];
        if (!Object.keys(stampSet).length) {
          mode = null; wrap.classList.remove('is-stamping');
          hintDone('✓ Stamped. Narrowed down.');
          setTimeout(function () { if (gateCb) { var cb = gateCb; gateCb = null; cb(); } }, 1000);
        }
      }
    }
    var LANE_ICON = { BIG: '🎯 BIG PICTURE', DETAIL: '🔎 DETAIL', DET: '🔎 DETAIL', INFER: '🧠 INFER', INF: '🧠 INFER', WORD: '📖 WORD', NUMBERS: '📊 NUMBERS', NUM: '📊 NUMBERS' };
    return {
      stage: wrap,
      count: function () { return opts.length; },
      allKeys: function () { return opts.map(function (_, i) { return i; }); },
      label: function (i) { return LETTERS[i]; },
      isCorrect: function (i) { return !!(opts[i] && opts[i].correct); },
      reasonFor: function (i) { return (opts[i] && opts[i].why) || ''; },
      wrongInfo: function (i) {
        var o = opts[i] || {};
        var f = FAKES[o.fake];
        var extra = h('div', { class: 'ql-cnote-mini' }, [f ? h('span', { class: 'ql-stamp is-on ql-fake-' + o.fake, text: f.label }) : null, proof ? h('q', { text: proof }) : null]);
        return { step: o.step || 'N', why: o.why || (f ? f.tip : ''), extra: extra };
      },
      rightWhy: function (i) { return (opts[i] && opts[i].why) || 'You can point to the proof.'; },
      commitVerb: 'Choose',
      anchor: function () { return liveBox; },
      focusOption: function (i) { return optEls[i]; },
      markOut: function (i, o) {
        var e = optEls[i]; if (!e) return;
        e.classList.add('is-out');
        e.querySelector('.ql-why').textContent = (o.step ? o.step + ' · ' : '') + (o.reason || '');
        var f = opts[i] && FAKES[opts[i].fake];
        var stamp = e.querySelector('.ql-stamp');
        if (f && !stamp.classList.contains('is-on')) {
          stamp.textContent = f.label;
          stamp.className = 'ql-stamp is-on ql-fake-' + opts[i].fake;
          e.classList.add('has-stamp');
          sfx('stamp');
        }
      },
      unmarkOut: function (i) { var e = optEls[i]; if (e) e.classList.remove('is-out'); },
      markSeen: function (i) { if (optEls[i]) optEls[i].classList.add('is-seen'); },
      highlight: function (i) { optEls.forEach(function (e, k) { e.classList.toggle('is-pulse', k === i); }); },
      interactiveGate: function (g, box, done, showChoices, note) {
        var then = g.choices && g.choices.length ? showChoices : done;
        function hint(t) { hintEl = h('p', { class: 'ql-gate-do', text: t }); box.insertBefore(hintEl, note); }
        if (g.step === 'U' && keywords.length) {
          mode = 'U'; gateCb = then; keysLit = {};
          wrap.classList.add('is-underlining');
          hint('👆 First tap the two key words in the question.');
          scrollNear(qWrap);
          return true;
        }
        if (g.step === 'N' && !(g.choices && g.choices.length)) {
          var targets = (g.removes && g.removes.length ? g.removes : opts.map(function (o, i) { return o.correct ? -1 : i; })).filter(function (i) { return i >= 0 && !api.isOut(i); });
          if (!targets.length) return false;
          mode = 'N'; gateCb = done; stampSet = {};
          targets.forEach(function (i) { stampSet[i] = 1; });
          wrap.classList.add('is-stamping');
          box.insertBefore(h('div', { class: 'ql-legend' }, Object.keys(FAKES).map(function (f) { return h('span', { class: 'ql-leg' }, [h('b', { text: FAKES[f].icon + ' ' + FAKES[f].label }), ' ' + FAKES[f].tip]); })), note);
          hint('👆 Tap an option, then pick its stamp. Stamp ' + targets.length + ' fake' + (targets.length > 1 ? 's' : '') + '.');
          scrollNear(optList);
          return true;
        }
        if (g.step === 'T' && proofEl) {
          mode = 'T'; gateCb = then;
          textCard.classList.add('is-tapmode');
          hint('👆 First tap the line in the text that holds the proof.');
          scrollNear(textCard);
          return true;
        }
        return false;
      },
      stampStage: function (g, targets, box, done) {
        mode = 'N'; gateCb = done; stampSet = {};
        targets.forEach(function (i) { stampSet[i] = 1; });
        wrap.classList.add('is-stamping');
        var note = box.querySelector('.ql-note');
        box.insertBefore(h('div', { class: 'ql-legend ql-pop' }, Object.keys(FAKES).map(function (f) { return h('span', { class: 'ql-leg' }, [h('b', { text: FAKES[f].icon + ' ' + FAKES[f].label }), ' ' + FAKES[f].tip]); })), note);
        hintEl = h('p', { class: 'ql-gate-do', text: '👆 Stamp the fake' + (targets.length > 1 ? 's' : '') + ': tap ' + targets.map(function (i) { return LETTERS[i]; }).join(', ') + ', then pick its stamp.' });
        box.insertBefore(hintEl, note);
        scrollNear(optEls[targets[0]]);
        setTimeout(function () { if (mode === 'N' && stampSet && stampSet[targets[0]]) onOption(targets[0]); }, RM ? 0 : 500);
      },
      onGateDone: function (g) {
        if (g.step === 'H') {
          var lane = lab.lane || '';
          laneChip.textContent = LANE_ICON[lane] || lane;
          laneChip.classList.add('is-on');
        }
        return Promise.resolve();
      },
      reset: function () {
        if (mode) { mode = null; gateCb = null; stampSet = null; wrap.classList.remove('is-stamping', 'is-underlining'); textCard.classList.remove('is-tapmode'); }
        closeMenu(); clear(liveBox); clear(community);
        textCard.classList.remove('is-cn');
        if (proofEl) proofEl.classList.remove('is-pulse');
        optEls.forEach(function (e) { e.classList.remove('is-pulse', 'is-picked', 'is-lived'); });
      },
      consequence: async function (i, tok, ok) {
        var o = opts[i] || {};
        closeMenu();
        optEls[i].classList.add('is-picked');
        sfx('tap');
        await wait(250); if (!api.alive(tok)) return;
        var card = h('div', { class: 'ql-lived ' + (ok ? 'is-good' : 'is-bad') }, [
          h('div', { class: 'ql-lived-k', text: ok ? '✔ Live the choice' : '✗ Live the choice' }),
          h('p', { text: o.live || (ok ? 'It works out: the text backs you up.' : 'It goes wrong: the text never promised that.') })
        ]);
        liveBox.appendChild(card);
        restart(card, 'ql-pop');
        scrollNear(card);
        if (!ok) {
          await wait(700); if (!api.alive(tok)) return;
          var f = FAKES[o.fake];
          var cn = h('div', { class: 'ql-cnote' }, [
            h('div', { class: 'ql-cnote-h' }, [h('span', { text: '👥' }), h('b', { text: 'Readers added context' })]),
            f ? h('span', { class: 'ql-stamp is-on is-thud ql-fake-' + o.fake, text: f.label }) : null,
            h('p', { text: o.why || (f ? f.tip : 'Check the text again.') }),
            proof ? h('p', { class: 'ql-cnote-q' }, ['The text actually says: ', h('q', { text: proof })]) : null
          ]);
          community.appendChild(cn);
          sfx('stamp');
          textCard.classList.add('is-cn');
          if (proofEl) restart(proofEl, 'is-pulse');
        }
      },
      checkAnim: async function (i, tok) {
        await wait(300);
        api.flashStep('T');
        if (proofEl) { proofEl.classList.add('is-found'); restart(proofEl, 'is-pulse'); }
      },
      destroy: function () { closeMenu(); }
    };
  }

  var IMPL = { safe: SAFE, slot: SLOT, link: LINK, hunt: HUNT };
  window.QLabs = { mount: mount, ROUTES: ROUTES, FAKES: FAKES, EXAM_LINE: EXAM_LINE };
})();
