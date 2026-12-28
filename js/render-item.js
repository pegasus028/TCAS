/* TCAS Quest — shared item renderer (workstream D).
   QRender.item(el, item, opts) draws one exam-style multiple-choice item:
   dialogue (with the asked-about blank lit), gapped passage, ad(s), visuals
   (bar / line / pie / table / flow), given text, stem and four options in
   their printed order. Also exports the route data (steps, lanes, colours),
   the one-minute pace ring and the star burst used by practice and exam. */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function strip(s) { return String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' '); }
  function reduced() {
    try { return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  /* ------------------------------------------------------------ routes */
  var ROUTES = {
    SAFE: { name: 'SAFE', what: 'Conversations', color: '#0f766e', soft: '#ccfbf1', icon: '💬', check: 'Echo',
      steps: [
        { l: 'S', word: 'Scan', icon: '🔍', ask: 'Scan the four: bubble, sticker or sign?' },
        { l: 'A', word: 'Ahead', icon: '⏩', ask: 'Jump ahead: what does the line after the blank need?' },
        { l: 'F', word: 'Flashback', icon: '⏪', ask: 'Flash back: who is talking, what just happened?' },
        { l: 'E', word: 'Echo', icon: '🔁', ask: 'Echo: say the line before, your answer and the line after as one exchange.' }] },
    SLOT: { name: 'SLOT', what: 'Text completion', color: '#1d4ed8', soft: '#dbeafe', icon: '⌨️', check: 'Try it',
      steps: [
        { l: 'S', word: 'Shape', icon: '🔍', ask: 'Shape: what changes across the four?' },
        { l: 'L', word: 'Left & right', icon: '↔️', ask: 'Left and right: what do the neighbours need?' },
        { l: 'O', word: 'Outside', icon: '🌐', ask: 'Outside: what does the wider sentence say?' },
        { l: 'T', word: 'Try it', icon: '🗣️', ask: 'Try it: read the whole sentence aloud.' }] },
    LINK: { name: 'LINK', what: 'Paragraph order', color: '#7c3aed', soft: '#ede9fe', icon: '🔗', check: 'Key check',
      steps: [
        { l: 'L', word: 'Leader', icon: '👑', ask: 'Leader: which sentence can open?' },
        { l: 'I', word: 'Identify hooks', icon: '🪝', ask: 'Identify hooks: what points back?' },
        { l: 'N', word: 'Next pairs', icon: '🔗', ask: 'Next pairs: which two must touch?' },
        { l: 'K', word: 'Key check', icon: '🔑', ask: 'Key check: read the chain aloud.' }] },
    HUNT: { name: 'HUNT', what: 'Reading', color: '#be185d', soft: '#fce7f3', icon: '🔎', check: 'Test it',
      steps: [
        { l: 'H', word: 'Head the question', icon: '🧭', ask: 'Head the question: what kind is it?' },
        { l: 'U', word: 'Underline and go', icon: '🖍️', ask: 'Underline and go: where is the answer?' },
        { l: 'N', word: 'Narrow it', icon: '✂️', ask: 'Narrow it: cross out the fakes.' },
        { l: 'T', word: 'Test it', icon: '✅', ask: 'Test it: can you point to the proof?' }] }
  };
  var LANES = {
    'SAFE:BUBBLE': { name: 'Bubble', icon: '💬', hint: 'a normal sentence or reaction' },
    'SAFE:STICKER': { name: 'Sticker', icon: '🧸', hint: 'an idiom: say its plain message' },
    'SAFE:SIGN': { name: 'Sign', icon: '🪧', hint: 'a linking phrase: which way does it point?' },
    'SLOT:FORM': { name: 'Form', icon: '🔤', hint: 'one word, different forms' },
    'SLOT:LINKWORD': { name: 'Link word', icon: '🔗', hint: 'linkers, pronouns, the / some, pairs' },
    'SLOT:ORDER': { name: 'Order', icon: '🔀', hint: 'same words, different order' },
    'SLOT:MEAN': { name: 'Meaning', icon: '💡', hint: 'different words, same type' },
    'LINK:LEADER': { name: 'Leader', icon: '👑', hint: 'which sentence opens' },
    'LINK:HOOKS': { name: 'Hooks', icon: '🪝', hint: 'pointers, signs, repeats' },
    'LINK:PAIRS': { name: 'Pairs', icon: '🔗', hint: 'which two must touch' },
    'HUNT:BIG': { name: 'Big picture', icon: '🎯', hint: 'main idea, purpose, tone' },
    'HUNT:DETAIL': { name: 'Detail & NOT', icon: '🔎', hint: 'facts, NOT / EXCEPT, conditions' },
    'HUNT:INFER': { name: 'Infer', icon: '🧠', hint: 'suggests, implies, best supports' },
    'HUNT:WORD': { name: 'Word', icon: '📖', hint: 'word meaning, it / this / they' },
    'HUNT:NUMBERS': { name: 'Numbers', icon: '📊', hint: 'tables, charts, sums' }
  };
  function laneName(route, lane) { var l = LANES[route + ':' + lane]; return l ? l.icon + ' ' + l.name : (lane || ''); }

  /* ------------------------------------------------------------ text bits */
  function gapSpan(n, on) {
    return '<span class="rq-gap' + (on ? ' on' : '') + '"><i>&#95;&#95;&#95;</i>' + (on ? '' : '') + '(' + n + ')<i>&#95;&#95;&#95;</i></span>';
  }
  function markText(text, blank) {
    var html = esc(text).replace(/___\((\d+)\)___/g, function (m, n) { return gapSpan(n, blank && ('(' + n + ')') === blank); });
    html = html.replace(/(&lt;br\s*\/?&gt;\s*){2,}/gi, '\n\n').replace(/&lt;br\s*\/?&gt;/gi, '\n');
    return html.replace(/_{3,}/g, '<span class="rq-gap on"><i>&#95;&#95;&#95;&#95;&#95;</i></span>');
  }
  function passageHtml(item) {
    var parts = String(item.passage).split(/\n\s*\n/);
    var h = '<div class="rq-passage' + (item.type === 'read' ? ' read' : '') + '">';
    parts.forEach(function (p, i) {
      var t = markText(p, item.blank).replace(/\n/g, '<br>');
      h += (i === 0 && parts.length > 1 && p.length < 120 && !/___/.test(p)) ? '<h4 class="rq-ptitle">' + t + '</h4>' : '<p>' + t + '</p>';
    });
    if (item.source) h += '<p class="rq-src">' + esc(item.source) + '</p>';
    return h + '</div>';
  }
  function dialogueHtml(item, chat) {
    var speakers = [];
    item.lines.forEach(function (l) { if (l.who !== 'Situation' && speakers.indexOf(l.who) < 0) speakers.push(l.who); });
    var h = '<div class="rq-dlg' + (chat ? ' chat' : '') + '">';
    item.lines.forEach(function (l) {
      if (l.who === 'Situation') { h += '<div class="rq-sit">' + esc(l.text) + '</div>'; return; }
      var txt = String(l.text), isThis = item.blank && txt.indexOf('___' + item.blank + '___') >= 0;
      var side = speakers.indexOf(l.who) % 2 ? 'r' : 'l';
      h += '<div class="rq-dl ' + side + (isThis ? ' this' : '') + '"><span class="rq-who">' + esc(l.who) + '</span>' +
        '<span class="rq-said">' + markText(txt, item.blank) + '</span></div>';
    });
    return h + '</div>';
  }

  /* ------------------------------------------------------------ ads */
  function adCard(a, label) {
    var h = '<div class="rq-ad">' + (label ? '<div class="rq-ad-label">' + esc(label) + '</div>' : '');
    if (a.brand) h += '<div class="rq-ad-brand">' + esc(a.brand) + '</div>';
    if (a.headline) h += '<div class="rq-ad-head">' + esc(a.headline) + '</div>';
    if (a.sub) h += '<div class="rq-ad-sub">' + esc(a.sub) + '</div>';
    (a.body || []).forEach(function (p) { h += '<p>' + esc(p) + '</p>'; });
    if (a.bullets && a.bullets.length) h += '<ul>' + a.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>';
    if (a.price) h += '<div class="rq-ad-price">' + esc(a.price) + '</div>';
    if (a.cta) h += '<div class="rq-ad-cta">' + esc(a.cta) + '</div>';
    if (a.fine) h += '<div class="rq-ad-fine">' + esc(a.fine) + '</div>';
    if (a.source) h += '<div class="rq-src">Source: ' + esc(a.source) + '</div>';
    return h + '</div>';
  }
  function adHtml(ad) {
    if (Array.isArray(ad)) return '<div class="rq-adpair">' + ad.map(function (a, i) { return adCard(a, 'Ad ' + 'AB'[i]); }).join('') + '</div>';
    return adCard(ad);
  }

  /* ------------------------------------------------------------ visuals */
  var PAL = ['#1d4ed8', '#d4a017', '#0f766e', '#be185d', '#7a8599', '#7c3aed', '#ea580c'];
  function fmt(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US'); }
  function legend(names) {
    return '<div class="rq-legend">' + names.map(function (n, i) {
      return '<span><i style="background:' + PAL[i % PAL.length] + '"></i>' + esc(n) + '</span>'; }).join('') + '</div>';
  }
  function xyChart(v) {
    var W = 560, H = 260, L = 46, R = 12, T = 16, B = 44, all = [];
    v.series.forEach(function (s) { all = all.concat(s.values.filter(function (x) { return x !== null; })); });
    var max = v.ymax || Math.max.apply(null, all), min = v.ymin !== undefined ? v.ymin : Math.min(0, Math.min.apply(null, all));
    var step = Math.pow(10, Math.floor(Math.log(max - min || 1) / Math.LN10)), ticks = (max - min) / step;
    if (ticks < 3) step /= 2; if (ticks > 8) step *= 2;
    max = Math.ceil(max / step) * step; min = Math.floor(min / step) * step;
    var n = v.labels.length, pw = W - L - R, ph = H - T - B, slot = pw / n;
    function y(val) { return T + ph - (val - min) / (max - min || 1) * ph; }
    var s = '<svg class="rq-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(v.title || 'chart') + '">';
    for (var g = min; g <= max + 1e-9; g += step) {
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g) + '" y2="' + y(g) + '" class="rq-grid"/>' +
        '<text x="' + (L - 6) + '" y="' + (y(g) + 4) + '" class="rq-tick" text-anchor="end">' + fmt(g) + '</text>';
    }
    v.labels.forEach(function (lab, i) {
      s += '<text x="' + (L + slot * (i + .5)) + '" y="' + (H - B + 16) + '" class="rq-tick" text-anchor="middle">' + esc(lab) + '</text>';
    });
    if (v.kind === 'bar') {
      var k = v.series.length, bw = Math.min(34, slot * .8 / k);
      v.series.forEach(function (se, j) {
        se.values.forEach(function (val, i) {
          if (val === null) return;
          var x = L + slot * (i + .5) - bw * k / 2 + bw * j, yy = y(Math.max(val, 0)), h = Math.abs(y(val) - y(0));
          s += '<rect x="' + x + '" y="' + yy + '" width="' + (bw - 2) + '" height="' + h + '" fill="' + PAL[j % PAL.length] + '" rx="2"/>' +
            '<text x="' + (x + bw / 2 - 1) + '" y="' + (yy - 4) + '" class="rq-val" text-anchor="middle">' + fmt(val) + '</text>';
        });
      });
    } else {
      v.series.forEach(function (se, j) {
        var pts = [];
        se.values.forEach(function (val, i) { if (val !== null) pts.push([L + slot * (i + .5), y(val), val]); });
        s += '<polyline fill="none" stroke="' + PAL[j % PAL.length] + '" stroke-width="2.5" points="' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '"/>';
        pts.forEach(function (p) {
          s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="' + PAL[j % PAL.length] + '"/>' +
            '<text x="' + p[0] + '" y="' + (p[1] - 8) + '" class="rq-val" text-anchor="middle">' + fmt(p[2]) + '</text>';
        });
      });
    }
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(min) + '" y2="' + y(min) + '" class="rq-axis"/></svg>';
    if (v.unit) s = '<div class="rq-unit">' + esc(v.unit) + '</div>' + s;
    return s + (v.series.length > 1 || v.series[0].name ? legend(v.series.map(function (x) { return x.name || ''; })) : '');
  }
  function pieChart(v) {
    var tot = v.slices.reduce(function (a, b) { return a + b.value; }, 0), a0 = -Math.PI / 2, cx = 120, cy = 120, r = 100;
    var s = '<div class="rq-pie"><svg class="rq-chart pie" viewBox="0 0 240 240" role="img" aria-label="' + esc(v.title || 'pie chart') + '">';
    v.slices.forEach(function (sl, i) {
      var a1 = a0 + sl.value / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
      var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      s += '<path d="M' + cx + ',' + cy + ' L' + x0 + ',' + y0 + ' A' + r + ',' + r + ' 0 ' + big + ' 1 ' + x1 + ',' + y1 + ' Z" fill="' + PAL[i % PAL.length] + '" stroke="#fff" stroke-width="2"/>';
      a0 = a1;
    });
    s += '</svg><ul class="rq-pkey">' + v.slices.map(function (sl, i) {
      return '<li><i style="background:' + PAL[i % PAL.length] + '"></i>' + esc(sl.label) + ' — <b>' + fmt(sl.value) + esc(v.unit || '') + '</b></li>';
    }).join('') + '</ul></div>';
    return s;
  }
  function tableHtml(v) {
    return '<div class="rq-tscroll"><table class="rq-table"><thead><tr>' + v.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + v.rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) { return '<td' + (i && /^[\d,.\s%$฿+\-–µg/³]+$/.test(String(c)) ? ' class="num"' : '') + '>' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function flowHtml(v) {
    function step(st) {
      if (typeof st === 'string') return '<div class="rq-fbox">' + esc(st) + '</div>';
      return '<div class="rq-fbox q">' + esc(st.q) + '</div><div class="rq-fsplit">' +
        '<div class="rq-fbranch"><div class="rq-fyn">If YES</div>' + (st.yes || []).map(step).join('<div class="rq-farrow">↓</div>') + '</div>' +
        '<div class="rq-fbranch"><div class="rq-fyn">If NO</div>' + (st.no || []).map(step).join('<div class="rq-farrow">↓</div>') + '</div></div>';
    }
    return '<div class="rq-flow">' + (v.steps || []).map(step).join('<div class="rq-farrow">↓</div>') + '</div>';
  }
  function visualHtml(v) {
    var body = v.kind === 'pie' ? pieChart(v) : v.kind === 'table' ? tableHtml(v) : v.kind === 'flow' ? flowHtml(v) : xyChart(v);
    return '<figure class="rq-visual">' + (v.title ? '<figcaption>' + esc(v.title) + '</figcaption>' : '') + body +
      (v.note ? '<div class="rq-note">Note: ' + esc(v.note) + '</div>' : '') + (v.source ? '<div class="rq-note">Source: ' + esc(v.source) + '</div>' : '') + '</figure>';
  }
  function simpleTable(t) {
    return '<div class="rq-tscroll"><table class="rq-table"><thead><tr>' + t.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + t.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (i ? ' class="num"' : '') + '>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }

  /* Everything above the stem: the shared stimulus. */
  function stimHtml(item, opts) {
    opts = opts || {};
    var h = '';
    if (item.lines) h += dialogueHtml(item, opts.chat);
    if (item.passage) h += passageHtml(item);
    if (item.ad) h += adHtml(item.ad);
    if (item.visual) h += visualHtml(item.visual);
    if (item.given) h += '<div class="rq-given">' + item.given + '</div>';
    if (item.table) h += simpleTable(item.table);
    return h;
  }
  function hasStim(item) { return !!(item.lines || item.passage || item.ad || item.visual || item.given || item.table); }

  /* Scroll a container so the lit gap sits in view (inside that container only). */
  function focusGap(container) {
    if (!container) return;
    var g = container.querySelector('.rq-gap.on') || container.querySelector('.rq-dl.this');
    if (!g) return;
    var scroller = container;
    while (scroller && scroller !== document.body) {
      var cs = getComputedStyle(scroller);
      if (/(auto|scroll)/.test(cs.overflowY) && scroller.scrollHeight > scroller.clientHeight + 4) break;
      scroller = scroller.parentElement;
    }
    if (scroller && scroller !== document.body) {
      var top = g.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      scroller.scrollTop = Math.max(0, top - scroller.clientHeight / 3);
    }
  }

  /* ------------------------------------------------------------ item */
  function item(el, it, opts) {
    opts = opts || {};
    el.innerHTML = '';
    var root = document.createElement('div');
    root.className = 'rq-item' + (opts.split && hasStim(it) ? ' split' : '');
    var stim = null;
    if (hasStim(it) && !opts.noStim) {
      stim = document.createElement('div');
      stim.className = 'rq-stim';
      stim.innerHTML = stimHtml(it, opts);
      root.appendChild(stim);
    }
    var q = document.createElement('div');
    q.className = 'rq-q';
    if (opts.head) q.innerHTML = opts.head;
    var stem = document.createElement('div');
    stem.className = 'rq-stem';
    stem.innerHTML = (opts.number ? '<span class="rq-num">' + opts.number + '.</span> ' : '') + (it.stem || '');
    q.appendChild(stem);
    var list = document.createElement('div');
    list.className = 'rq-opts';
    list.setAttribute('role', 'radiogroup');
    var btns = it.options.map(function (o, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rq-opt';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.dataset.i = i;
      b.innerHTML = '<span class="rq-k">' + (i + 1) + '</span><span class="rq-t">' + o + '</span>';
      b.addEventListener('click', function () {
        if (root.dataset.locked || b.classList.contains('out')) return;
        if (opts.onPick) opts.onPick(i, b);
      });
      list.appendChild(b);
      return b;
    });
    q.appendChild(list);
    root.appendChild(q);
    el.appendChild(root);
    if (stim) setTimeout(function () { focusGap(stim); }, 0);
    var api = {
      root: root, stim: stim, q: q, buttons: btns,
      select: function (i) {
        btns.forEach(function (b, j) { b.classList.toggle('sel', j === i); b.setAttribute('aria-checked', j === i ? 'true' : 'false'); });
      },
      mark: function (i, cls) { if (btns[i]) btns[i].classList.add(cls); },
      lock: function (showAnswer) {
        root.dataset.locked = '1';
        btns.forEach(function (b, i) { b.disabled = true; if (showAnswer && i === it.answer) b.classList.add('right'); });
      },
      unlock: function () { delete root.dataset.locked; btns.forEach(function (b) { if (!b.classList.contains('out')) b.disabled = false; }); },
      setEnabled: function (on) { root.classList.toggle('gated', !on); btns.forEach(function (b) { if (!b.classList.contains('out')) b.disabled = !on; }); }
    };
    return api;
  }

  /* ------------------------------------------------------------ pace ring */
  /* Fills over the first minute in the route colour, turns amber at 60 s and
     refills, and is red from 120 s. Tells the time; never scolds. */
  function paceRing(color) {
    var wrap = document.createElement('div');
    wrap.className = 'rq-pace';
    var C = 2 * Math.PI * 20;
    wrap.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" class="bg"/>' +
      '<circle cx="24" cy="24" r="20" class="fg" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + C.toFixed(2) + '"/></svg><span class="rq-pace-t">0:00</span>';
    wrap.title = 'About one minute per question; never more than two';
    var fg = wrap.querySelector('.fg'), txt = wrap.querySelector('.rq-pace-t');
    if (color) fg.style.stroke = color;
    var base = 0, startedAt = 0, timer = null;
    function ms() { return base + (startedAt ? Date.now() - startedAt : 0); }
    function draw() {
      var t = ms() / 1000, frac;
      wrap.classList.toggle('amber', t >= 60 && t < 120);
      wrap.classList.toggle('red', t >= 120);
      frac = t >= 120 ? 1 : (t % 60) / 60;
      fg.style.strokeDashoffset = (C * (1 - frac)).toFixed(2);
      var s = Math.floor(t);
      txt.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    }
    var api = {
      el: wrap,
      start: function () { if (!startedAt) startedAt = Date.now(); if (!timer) timer = setInterval(draw, 250); draw(); return api; },
      stop: function () { if (startedAt) { base += Date.now() - startedAt; startedAt = 0; } if (timer) { clearInterval(timer); timer = null; } draw(); return api; },
      reset: function (fromMs) { base = fromMs || 0; startedAt = startedAt ? Date.now() : 0; draw(); return api; },
      ms: ms,
      destroy: function () { if (timer) clearInterval(timer); timer = null; }
    };
    draw();
    return api;
  }

  /* ------------------------------------------------------------ star burst */
  function burst(target, n, emoji) {
    if (reduced() || !target || !document.body.contains(target)) return;
    var r = target.getBoundingClientRect();
    var host = document.createElement('div');
    host.className = 'rq-burst';
    host.style.left = (r.left + r.width / 2) + 'px';
    host.style.top = (r.top + r.height / 2) + 'px';
    n = n || 12;
    for (var i = 0; i < n; i++) {
      var p = document.createElement('span');
      var a = (i / n) * Math.PI * 2 + Math.random() * .4, d = 50 + Math.random() * 60;
      p.textContent = emoji || (i % 3 ? '★' : '✦');
      p.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px');
      p.style.setProperty('--dy', (Math.sin(a) * d).toFixed(0) + 'px');
      p.style.animationDelay = (Math.random() * 80).toFixed(0) + 'ms';
      host.appendChild(p);
    }
    document.body.appendChild(host);
    setTimeout(function () { if (host.parentNode) host.parentNode.removeChild(host); }, 1100);
  }

  /* Deterministic RNG + shuffle used for item picking. */
  function seedOf(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) {
    var a = typeof seed === 'number' ? seed : seedOf(seed);
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function shuffle(arr, rand) {
    var a = arr.slice(); rand = rand || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function today() {
    var d = new Date(Date.now() + 7 * 3600000); /* Bangkok calendar day */
    return d.toISOString().slice(0, 10);
  }
  var byId = null;
  function bankItem(id) {
    if (!byId) { byId = {}; (global.BANK || []).forEach(function (i) { byId[i.id] = i; }); (global.QPAPERS || []).forEach(function (p) { p.sections.forEach(function (s) { s.items.forEach(function (i) { if (!byId[i.id]) byId[i.id] = i; }); }); }); }
    return byId[id] || null;
  }

  global.QRender = {
    item: item, stimHtml: stimHtml, hasStim: hasStim, focusGap: focusGap, visualHtml: visualHtml,
    ROUTES: ROUTES, LANES: LANES, laneName: laneName, paceRing: paceRing, burst: burst,
    esc: esc, strip: strip, rng: rng, shuffle: shuffle, seedOf: seedOf, today: today, bankItem: bankItem, reduced: reduced
  };
})(window);
