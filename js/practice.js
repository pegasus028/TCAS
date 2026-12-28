/* TCAS Quest — practice runner (workstream D, SPEC §4).
   QPractice.mount(el, spec, {onDone}) → {unmount}
   spec = {missionId, route, lanes:[...], tags:[...], n:6}  or  {items:[ids]}
   Fading scaffold: items 1–2 guided (tick each route step, in order, before
   answering), 3–4 steps folded away, 5–6 on your own with the pace ring.
   Stars 10 / 5 / 2 by try; three tries, tried options are crossed out. */
(function (global) {
  'use strict';
  var R = function () { return global.QRender; };
  function q(name) {
    var Q = global.Q;
    return Q && typeof Q[name] === 'function' ? Q[name].bind(Q) : function () {};
  }
  function uid() { var Q = global.Q; return (Q && Q.user && Q.user.id) || 'guest'; }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var STARS = [10, 5, 2];

  /* ------------------------------------------------------------ picking */
  function pick(spec) {
    var bank = global.BANK || [];
    if (spec.items && spec.items.length) {
      return spec.items.map(function (x) { return typeof x === 'object' ? x : R().bankItem(x); }).filter(Boolean);
    }
    var n = spec.n || 6;
    var lanes = spec.lanes && spec.lanes.length ? spec.lanes : null;
    var tags = spec.tags && spec.tags.length ? spec.tags : null;
    function filt(useLanes, useTags) {
      return bank.filter(function (i) {
        return (!spec.route || i.route === spec.route) &&
          (!useLanes || useLanes.indexOf(i.lane) >= 0) &&
          (!useTags || useTags.indexOf(i.tag) >= 0);
      });
    }
    var pool = filt(lanes, tags);
    if (pool.length < n) pool = filt(lanes, null);
    if (pool.length < n) pool = filt(null, null);
    var key = 'tq.pr.' + uid() + '.' + (spec.missionId || spec.route || 'mix');
    var run = 0;
    try { run = +(localStorage.getItem(key) || 0); localStorage.setItem(key, String(run + 1)); } catch (e) {}
    var order = R().shuffle(pool, R().rng(uid() + '|' + (spec.missionId || spec.route || '')));
    /* Rotate so each retry starts on fresh items, then mix lanes and avoid two
       blanks from the same passage when there is a choice. */
    var start = (run * n) % Math.max(1, order.length);
    order = order.slice(start).concat(order.slice(0, start));
    var out = [], groups = {}, laneCount = {};
    var lanesWanted = lanes || [];
    for (var pass = 0; pass < 3 && out.length < n; pass++) {
      for (var i = 0; i < order.length && out.length < n; i++) {
        var it = order[i];
        if (out.indexOf(it) >= 0) continue;
        if (pass === 0) {
          if (it.g && groups[it.g]) continue;
          if (lanesWanted.length > 1 && (laneCount[it.lane] || 0) >= Math.ceil(n / lanesWanted.length)) continue;
        }
        if (pass === 1 && it.g && groups[it.g]) continue;
        out.push(it);
        if (it.g) groups[it.g] = 1;
        laneCount[it.lane] = (laneCount[it.lane] || 0) + 1;
      }
    }
    return out;
  }

  function modeFor(spec, idx) {
    var s = spec.scaffold || (spec.items ? 'light' : 'fade');
    if (s === 'none') return 'free';
    if (s === 'light') return 'folded';
    return idx < 2 ? 'guided' : idx < 4 ? 'folded' : 'timed';
  }

  /* ------------------------------------------------------------ mount */
  function mount(el, spec, cb) {
    spec = spec || {}; cb = cb || {};
    var items = pick(spec);
    var state = { idx: 0, results: [], stars: 0, alive: true };
    var root = h('div', 'pq');
    el.innerHTML = '';
    el.appendChild(root);
    var ring = null, keyHandler = null;

    if (!items.length) {
      root.innerHTML = '<div class="pq-empty">No practice items found for this set.</div>';
      return { unmount: function () {} };
    }

    var top = h('div', 'pq-top');
    var body = h('div', 'pq-body');
    root.appendChild(top); root.appendChild(body);

    function drawTop() {
      var it = items[state.idx] || items[items.length - 1];
      var rt = R().ROUTES[it.route] || {};
      top.style.setProperty('--rc', rt.color || '#0f1b2d');
      var dots = items.map(function (x, i) {
        var r = state.results[i];
        var cls = r ? (r.firstTry ? 'ok' : r.stars ? 'mid' : 'no') : (i === state.idx ? 'cur' : '');
        return '<i class="pq-dot ' + cls + '" title="Item ' + (i + 1) + '"></i>';
      }).join('');
      top.innerHTML = '<span class="pq-route" style="background:' + (rt.color || '#334') + '">' + (rt.icon || '') + ' ' + (rt.name || it.route) + '</span>' +
        '<span class="pq-lane">' + R().laneName(it.route, it.lane) + '</span>' +
        '<span class="pq-dots" aria-label="Progress">' + dots + '</span>' +
        '<span class="pq-stars" aria-live="polite">★ <b>' + state.stars + '</b></span>';
    }

    function stepsBox(it, mode, onAllTicked) {
      var rt = R().ROUTES[it.route];
      if (!rt || mode === 'timed' || mode === 'free') return null;
      var box = h('div', 'pq-steps ' + mode);
      box.style.setProperty('--rc', rt.color);
      box.style.setProperty('--rs', rt.soft);
      if (mode === 'folded') {
        var d = h('details', 'pq-fold');
        d.innerHTML = '<summary><span class="pq-fold-l">' + rt.name + ' route</span>' +
          rt.steps.map(function (s) { return '<b>' + s.l + '</b>'; }).join('') + '<span class="pq-fold-h">show steps</span></summary>' +
          '<ol>' + rt.steps.map(function (s) { return '<li><b>' + s.l + '</b> ' + R().esc(s.ask) + '</li>'; }).join('') + '</ol>';
        box.appendChild(d);
        return box;
      }
      box.appendChild(h('div', 'pq-steps-h', '<b>' + rt.name + '</b> · tick each step as you do it'));
      var lane = R().LANES[it.route + ':' + it.lane];
      var next = 0;
      var btns = rt.steps.map(function (s, i) {
        var b = h('button', 'pq-step', '<span class="pq-step-l">' + s.l + '</span><span class="pq-step-t"><b>' + R().esc(s.word) + '</b><small>' +
          R().esc(s.ask.replace(/^[^:]+:\s*/, '').replace(/^./, function (c) { return c.toUpperCase(); })) + (i === 0 && lane && it.route !== 'LINK' ? ' <em>This one: ' + lane.icon + ' ' + R().esc(lane.name) + ' (' + R().esc(lane.hint) + ')</em>' : '') + '</small></span><span class="pq-tick">✓</span>');
        b.type = 'button';
        b.disabled = i > 0;
        b.addEventListener('click', function () {
          if (i !== next) return;
          b.classList.add('done'); b.disabled = true; next++;
          q('sfx')('tap');
          if (btns[next]) { btns[next].disabled = false; btns[next].focus({ preventScroll: true }); }
          else { box.classList.add('all'); onAllTicked(); }
        });
        box.appendChild(b);
        return b;
      });
      return box;
    }

    function showItem() {
      if (ring) { ring.destroy(); ring = null; }
      var it = items[state.idx], mode = modeFor(spec, state.idx);
      var rt = R().ROUTES[it.route] || { color: '#0f1b2d', steps: [] };
      drawTop();
      body.innerHTML = '';
      body.className = 'pq-body mode-' + mode;
      body.style.setProperty('--rc', rt.color);
      var bar = h('div', 'pq-bar');
      var label = mode === 'guided' ? 'Guided: follow the route' : mode === 'folded' ? 'Steps folded away: try them in your head' : mode === 'timed' ? 'On your own: about one minute' : 'Your turn';
      bar.innerHTML = '<span class="pq-n">' + (state.idx + 1) + ' / ' + items.length + '</span><span class="pq-mode">' + label + '</span>';
      ring = R().paceRing(rt.color);
      if (mode === 'timed' || spec.scaffold === 'light') bar.appendChild(ring.el);
      body.appendChild(bar);

      var grid = h('div', 'pq-grid');
      var itemBox = h('div', 'pq-itembox');
      var fb = h('div', 'pq-fb');
      fb.setAttribute('aria-live', 'polite');
      var tries = 0, done = false, t0 = Date.now(), recorded = false;
      var view;
      var steps = stepsBox(it, mode, function () {
        view.setEnabled(true);
        fb.innerHTML = '<div class="pq-note">Steps done. Now choose.</div>';
      });
      if (steps) grid.appendChild(steps);
      grid.appendChild(itemBox);
      body.appendChild(grid);
      body.appendChild(fb);
      var foot = h('div', 'pq-foot');
      body.appendChild(foot);

      view = R().item(itemBox, it, { chat: it.route === 'SAFE', onPick: onPick, split: false });
      if (mode === 'guided') {
        view.setEnabled(false);
        fb.innerHTML = '<div class="pq-note">Tick the ' + rt.name + ' steps first: the options unlock when you reach ' + R().esc(rt.check) + '.</div>';
      }
      ring.start();

      function record(correct, given) {
        if (recorded) return; recorded = true;
        q('recordAnswer')({
          itemId: it.id, route: it.route, lane: it.lane, tag: it.tag, level: it.level, type: it.type,
          correct: !!correct, given: R().strip(it.options[given]), expected: R().strip(it.options[it.answer]),
          ms: Date.now() - t0, mode: 'quest'
        });
      }
      function onPick(i, btn) {
        if (done) return;
        if (i === it.answer) {
          var stars = STARS[tries] || 0;
          record(tries === 0, i);
          view.mark(i, 'right');
          finish(stars, tries === 0);
          R().burst(btn, tries === 0 ? 14 : 8);
          q('sfx')(tries === 0 ? 'star' : 'good');
        } else {
          record(false, i);
          tries++;
          view.mark(i, 'wrong'); view.mark(i, 'out'); btn.disabled = true;
          q('sfx')('bad');
          if (tries >= 3) {
            view.mark(it.answer, 'right');
            finish(0, false, true);
          } else {
            fb.innerHTML = '<div class="pq-try"><b>Not that one.</b> ' + (3 - tries) + ' tr' + (3 - tries === 1 ? 'y' : 'ies') + ' left · next right answer earns ' + STARS[tries] + ' ★' +
              (it.hint ? '<div class="pq-hint">💡 ' + it.hint + '</div>' : '') + '</div>';
          }
        }
      }
      function finish(stars, firstTry, revealed) {
        done = true;
        ring.stop();
        view.lock(true);
        state.stars += stars;
        state.results[state.idx] = { id: it.id, stars: stars, firstTry: firstTry, tries: tries };
        drawTop();
        var head = firstTry ? '<div class="pq-win">✔ First try! <b>+' + stars + ' ★</b></div>'
          : stars ? '<div class="pq-win mid">✔ Got it on try ' + (tries + 1) + '. <b>+' + stars + ' ★</b></div>'
          : '<div class="pq-win no">The answer is ' + (it.answer + 1) + '. ' + (revealed ? 'Read why, then tag the step.' : '') + '</div>';
        var html = head + '<div class="pq-why"><span class="pq-why-k">Why</span>' + (it.why || '') + '</div>';
        fb.innerHTML = html;
        if (!firstTry) {
          q('addTrap')({ itemId: it.id, route: it.route, lane: it.lane, tag: it.tag, at: new Date().toISOString() });
          fb.appendChild(stepChips(it, 'pq'));
        }
        var nb = h('button', 'pq-next', state.idx + 1 < items.length ? 'Next item →' : 'See my result →');
        nb.type = 'button';
        nb.addEventListener('click', function () { state.idx++; if (state.idx < items.length) showItem(); else summary(); scrollTopOf(root); });
        foot.innerHTML = '';
        foot.appendChild(nb);
        setTimeout(function () { try { fb.scrollIntoView({ block: 'nearest', behavior: R().reduced() ? 'auto' : 'smooth' }); } catch (e) {} }, 30);
      }
    }

    function summary() {
      if (ring) { ring.destroy(); ring = null; }
      state.idx = items.length;
      drawTop();
      var correct = state.results.filter(function (r) { return r && r.firstTry; }).length;
      var total = items.length, rt = R().ROUTES[items[0].route] || {};
      body.className = 'pq-body pq-sum';
      var routesIn = {}; items.forEach(function (x) { routesIn[x.route] = 1; });
      var only = Object.keys(routesIn).length === 1 ? Object.keys(routesIn)[0] : '';
      var perfect = { SAFE: 'Perfect run. Every message landed.', SLOT: 'Perfect run. Every word fit its slot.', LINK: 'Perfect run. Every link held.', HUNT: 'Perfect run. Every answer had its proof.' }[only] || 'Perfect run. Every route held.';
      var msg = correct === total ? perfect : correct >= total * 0.66 ? 'Strong work. The route is becoming yours.' :
        correct >= total * 0.34 ? 'Good start. Your traps are saved, so the next round will be easier.' : 'Every miss is now in My Traps. Run it again and watch the stars climb.';
      body.innerHTML = '<div class="pq-sumcard" style="--rc:' + (rt.color || '#0f1b2d') + '">' +
        '<div class="pq-sum-stars">★ <b class="pq-count">0</b></div>' +
        '<div class="pq-sum-line">' + correct + ' of ' + total + ' right on the first try</div>' +
        '<div class="pq-sum-row">' + state.results.map(function (r, i) {
          return '<span class="pq-chip ' + (r.firstTry ? 'ok' : r.stars ? 'mid' : 'no') + '">' + (i + 1) + ' · ' + (r.stars ? '+' + r.stars + '★' : '0★') + '</span>'; }).join('') + '</div>' +
        '<p class="pq-sum-msg">' + msg + '</p></div>';
      var foot = h('div', 'pq-foot');
      var done = h('button', 'pq-next', cb.doneLabel || 'Continue →');
      done.type = 'button';
      done.addEventListener('click', function () {
        done.disabled = true;
        if (cb.onDone) cb.onDone({ correct: correct, total: total, stars: state.stars, results: state.results.slice() });
      });
      foot.appendChild(done);
      body.appendChild(foot);
      var cnt = body.querySelector('.pq-count'), target = state.stars, t0 = Date.now();
      if (R().reduced()) cnt.textContent = target;
      else (function tick() { if (!state.alive) return; var k = Math.min(1, (Date.now() - t0) / 900); cnt.textContent = Math.round(target * k); if (k < 1) requestAnimationFrame(tick); })();
      setTimeout(function () { if (state.alive && target) R().burst(body.querySelector('.pq-sum-stars'), 18); }, 200);
      q('sfx')(correct >= total / 2 ? 'card' : 'whoosh');
    }

    function scrollTopOf(node) { try { var topH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--top-h'), 10) || 0; var r = node.getBoundingClientRect(); if (r.top < topH) window.scrollBy(0, r.top - topH - 8); } catch (e) {} }

    keyHandler = function (e) {
      if (!state.alive || !document.body.contains(root)) return;
      var t = e.target && e.target.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[1-4]$/.test(e.key)) {
        var b = root.querySelectorAll('.rq-opt')[+e.key - 1];
        if (b && !b.disabled) { b.click(); e.preventDefault(); }
      } else if (e.key === 'Enter') {
        var nx = root.querySelector('.pq-next');
        if (nx && !nx.disabled && document.activeElement && document.activeElement.tagName !== 'BUTTON') { nx.click(); e.preventDefault(); }
      }
    };
    document.addEventListener('keydown', keyHandler);
    showItem();

    return {
      items: items,
      unmount: function () {
        state.alive = false;
        if (ring) ring.destroy();
        document.removeEventListener('keydown', keyHandler);
      }
    };
  }

  /* "Which step would have caught it?" — four step chips; saves the step on the trap. */
  function stepChips(it, prefix) {
    var rt = R().ROUTES[it.route];
    var wrap = document.createElement('div');
    wrap.className = 'rq-stepq';
    if (!rt) return wrap;
    wrap.innerHTML = '<div class="rq-stepq-h">Which step would have caught it?</div>';
    var row = document.createElement('div');
    row.className = 'rq-stepq-row';
    rt.steps.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rq-stepchip';
      b.style.setProperty('--rc', rt.color);
      b.innerHTML = '<b>' + s.l + '</b> ' + R().esc(s.word);
      b.title = s.ask;
      b.addEventListener('click', function () {
        row.querySelectorAll('.rq-stepchip').forEach(function (x) { x.classList.toggle('on', x === b); });
        q('addTrap')({ itemId: it.id, route: it.route, lane: it.lane, tag: it.tag, step: s.l, at: new Date().toISOString() });
        q('sfx')('snap');
        var note = wrap.querySelector('.rq-stepq-ok');
        if (!note) { note = document.createElement('div'); note.className = 'rq-stepq-ok'; wrap.appendChild(note); }
        note.textContent = 'Saved to My Traps: next time, slow down at ' + s.l + ' · ' + s.word + '.';
      });
      row.appendChild(b);
    });
    wrap.appendChild(row);
    return wrap;
  }

  global.QPractice = { mount: mount, pick: pick, stepChips: stepChips };
})(window);
