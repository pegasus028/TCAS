/* TCAS Quest — illustrated static skyline (workstream B).
   Used when WebGL is unavailable or the student prefers reduced motion.
   window.WorldFallback.mount(el, {focus, signals, onPick, interactive, labels}) -> {setFocus, setSignals, destroy}
   Classic script, no dependencies. Same five tappable landmarks as the 3D city. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var LM = {
    link: { name: 'Chain Bridge', route: 'LINK', color: '#7c3aed', glow: '#a78bfa', cx: 235, top: 300, box: [90, 250, 300, 270] },
    exam: { name: 'Exam Hall', route: 'EXAM', color: '#d4a017', glow: '#fcd34d', cx: 470, top: 250, box: [350, 210, 250, 300] },
    hunt: { name: 'Newsroom Tower', route: 'HUNT', color: '#be185d', glow: '#f472b6', cx: 668, top: 110, box: [560, 60, 220, 420] },
    slot: { name: 'Keyboard Workshop', route: 'SLOT', color: '#1d4ed8', glow: '#60a5fa', cx: 850, top: 290, box: [740, 240, 230, 260] },
    safe: { name: 'Chat Harbour', route: 'SAFE', color: '#0f766e', glow: '#2dd4bf', cx: 1060, top: 290, box: [950, 250, 230, 300] }
  };
  var IDS = ['link', 'safe', 'slot', 'hunt', 'exam'];
  var uid = 0;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function rand(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function injectStyle() {
    if (document.getElementById('wf-style')) return;
    var st = document.createElement('style'); st.id = 'wf-style';
    st.textContent = '.wf-root{position:relative;width:100%;height:100%;overflow:hidden;background:radial-gradient(1px 1px at 20% 12%,#e8eaff 50%,transparent 51%),radial-gradient(1px 1px at 70% 8%,#e8eaff 50%,transparent 51%),radial-gradient(1px 1px at 45% 22%,#e8eaff 50%,transparent 51%),radial-gradient(1px 1px at 85% 30%,#e8eaff 50%,transparent 51%),#0b1526;font-family:Inter,"Segoe UI",system-ui,sans-serif}' +
      '.wf-root svg{display:block;width:100%;height:100%}' +
      '.wf-lm{cursor:pointer;outline:none}' +
      '.wf-lm .wf-hl{opacity:0;transition:opacity .2s}' +
      '.wf-lm:hover .wf-hl,.wf-lm:focus-visible .wf-hl,.wf-lm.on .wf-hl{opacity:1}' +
      '.wf-lm:focus-visible .wf-pill rect{stroke-width:3}' +
      '.wf-root.wf-static .wf-lm{cursor:default}';
    document.head.appendChild(st);
  }

  function mount(host, opts) {
    opts = opts || {};
    injectStyle();
    var id = 'wf' + (++uid);
    var signals = Object.assign({}, opts.signals || {});
    var focus = opts.focus || 'hq';
    var root = document.createElement('div');
    root.className = 'wf-root' + (opts.interactive === false ? ' wf-static' : '');
    host.appendChild(root);
    var svg = el('svg', { viewBox: '0 0 1200 600', preserveAspectRatio: 'xMidYMid slice', role: 'group', 'aria-label': 'TCAS Quest city map: five landmarks' });
    root.appendChild(svg);
    var R = rand(42);
    var defs = el('defs', {}, svg);
    var sky = el('linearGradient', { id: id + 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    [['0', '#0b1526'], ['0.45', '#2b2b58'], ['0.72', '#6d4f80'], ['0.86', '#c27a7e'], ['0.95', '#eaa274']].forEach(function (s) { el('stop', { offset: s[0], 'stop-color': s[1] }, sky); });
    var sun = el('radialGradient', { id: id + 'sun' }, defs);
    el('stop', { offset: '0', 'stop-color': '#ffd7a0', 'stop-opacity': '0.95' }, sun); el('stop', { offset: '1', 'stop-color': '#ff9e6e', 'stop-opacity': '0' }, sun);
    var riv = el('linearGradient', { id: id + 'riv', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0', 'stop-color': '#3a3263' }, riv); el('stop', { offset: '1', 'stop-color': '#141f38' }, riv);
    var beam = el('linearGradient', { id: id + 'beam', x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
    el('stop', { offset: '0', 'stop-color': '#fff', 'stop-opacity': '0.85' }, beam); el('stop', { offset: '1', 'stop-color': '#fff', 'stop-opacity': '0' }, beam);
    var blur = el('filter', { id: id + 'blur', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: '14' }, blur);
    var win = el('pattern', { id: id + 'win', width: 14, height: 16, patternUnits: 'userSpaceOnUse' }, defs);
    el('rect', { x: 4, y: 5, width: 6, height: 7, fill: '#252c40' }, win);
    var winLit = el('pattern', { id: id + 'winl', width: 28, height: 32, patternUnits: 'userSpaceOnUse' }, defs);
    el('rect', { x: 4, y: 5, width: 6, height: 7, fill: '#ffd59a', opacity: '0.85' }, winLit);
    el('rect', { x: 18, y: 21, width: 6, height: 7, fill: '#ffe7c2', opacity: '0.7' }, winLit);

    // sky, sun, stars
    el('rect', { x: -400, y: 0, width: 2000, height: 520, fill: 'url(#' + id + 'sky)' }, svg);
    el('circle', { cx: 120, cy: 470, r: 170, fill: 'url(#' + id + 'sun)' }, svg);
    for (var i = 0; i < 70; i++) el('circle', { cx: R() * 1600 - 200, cy: R() * 220, r: R() * 1.2 + 0.4, fill: '#e8eaff', opacity: (0.3 + R() * 0.6).toFixed(2) }, svg);
    // far skyline
    var far = el('g', { fill: '#3a3560', opacity: '0.85' }, svg);
    for (var x = -400; x < 1600; x += 22 + R() * 30) { var h = 40 + R() * 110; el('rect', { x: x, y: 470 - h, width: 18 + R() * 30, height: h }, far); }
    // mid city with windows
    var mid = el('g', {}, svg);
    for (x = -400; x < 1600; x += 34 + R() * 26) {
      h = 30 + R() * 90; var w = 30 + R() * 30;
      el('rect', { x: x, y: 470 - h, width: w, height: h, fill: '#2b3250' }, mid);
      el('rect', { x: x, y: 470 - h, width: w, height: h, fill: 'url(#' + id + (R() < 0.55 ? 'winl' : 'win') + ')' }, mid);
    }
    // BTS track + train
    var bts = el('g', {}, svg);
    el('rect', { x: -400, y: 418, width: 2000, height: 9, fill: '#8d919c' }, bts);
    for (x = -380; x < 1600; x += 90) el('rect', { x: x, y: 427, width: 8, height: 45, fill: '#6f7380' }, bts);
    var tr = el('g', { transform: 'translate(780 398)' }, bts);
    for (i = 0; i < 4; i++) { el('rect', { x: i * 62, y: 0, width: 58, height: 20, rx: 4, fill: '#d9dde4' }, tr); el('rect', { x: i * 62 + 5, y: 4, width: 48, height: 7, fill: '#fff1d0' }, tr); el('rect', { x: i * 62, y: 15, width: 58, height: 3, fill: '#1e5f74' }, tr); }
    // ground + river
    el('rect', { x: -400, y: 470, width: 2000, height: 40, fill: '#262c3e' }, svg);
    el('rect', { x: -400, y: 470, width: 2000, height: 6, fill: '#4a4f5f' }, svg);
    el('rect', { x: -400, y: 508, width: 2000, height: 70, fill: 'url(#' + id + 'riv)' }, svg);
    el('rect', { x: -400, y: 576, width: 2000, height: 30, fill: '#242a38' }, svg);
    for (i = 0; i < 40; i++) el('rect', { x: R() * 1500 - 150, y: 515 + R() * 55, width: 20 + R() * 60, height: 1.6, fill: '#ffc9a0', opacity: (0.1 + R() * 0.3).toFixed(2) }, svg);
    // street lamps
    for (x = 20; x < 1200; x += 70) { el('rect', { x: x, y: 448, width: 2, height: 24, fill: '#2a2e38' }, svg); el('circle', { cx: x + 1, cy: 447, r: 7, fill: '#ffc98a', opacity: '0.25' }, svg); el('circle', { cx: x + 1, cy: 447, r: 2.4, fill: '#ffe2b0' }, svg); }
    // boat
    var boat = el('g', { transform: 'translate(560 532)' }, svg);
    el('path', { d: 'M0 0 H110 L124 -2 L112 14 H6 Z', fill: '#f1efe9' }, boat);
    el('rect', { x: 10, y: -14, width: 88, height: 14, fill: '#2a3346' }, boat);
    el('rect', { x: 14, y: -11, width: 80, height: 7, fill: '#ffd9a3' }, boat);
    el('rect', { x: 0, y: 18, width: 124, height: 3, fill: '#ffb36b', opacity: '0.35' }, boat);

    var groups = {};
    function lmGroup(lid) {
      var L = LM[lid];
      var g = el('g', { 'class': 'wf-lm', 'data-id': lid, role: 'button', tabindex: opts.interactive === false ? '-1' : '0' }, svg);
      var halo = el('ellipse', { cx: L.cx, cy: L.top + 70, rx: 120, ry: 120, fill: L.glow, filter: 'url(#' + id + 'blur)', opacity: '0.3', 'class': 'wf-halo' }, g);
      var bm = el('rect', { x: L.cx - 14, y: -60, width: 28, height: L.top + 60, fill: 'url(#' + id + 'beam)', opacity: '0', 'class': 'wf-beam' }, g);
      bm.style.mixBlendMode = 'screen';
      var art = el('g', { 'class': 'wf-art' }, g);
      groups[lid] = { g: g, halo: halo, beam: bm, art: art };
      return art;
    }
    var a;
    // LINK — Chain Bridge
    a = lmGroup('link');
    el('rect', { x: 90, y: 488, width: 300, height: 9, fill: '#7b7f8a' }, a);
    [170, 310].forEach(function (tx) { el('rect', { x: tx - 7, y: 300, width: 14, height: 215, fill: '#d6d1c7' }, a); el('rect', { x: tx - 11, y: 300, width: 22, height: 8, fill: '#e6dfcf' }, a); el('rect', { x: tx - 7, y: 360, width: 14, height: 6, fill: '#bdb7ab' }, a); });
    var cab = 'M90 486 Q130 420 170 302 Q240 470 310 302 Q350 420 390 486';
    el('path', { d: cab, fill: 'none', stroke: '#c4b5fd', 'stroke-width': 3.5, 'class': 'wf-glowline' }, a);
    el('path', { d: cab, fill: 'none', stroke: '#a78bfa', 'stroke-width': 10, opacity: '0.25', 'class': 'wf-glowline' }, a);
    for (x = 182; x < 300; x += 12) { var t = (x - 170) / 140, y = 302 + 4 * 84 * t * (1 - t) * 1.0; el('line', { x1: x, y1: y, x2: x, y2: 488, stroke: '#b9b3c9', 'stroke-width': 1 }, a); }
    el('rect', { x: 90, y: 497, width: 300, height: 3, fill: '#a78bfa', 'class': 'wf-glowline' }, a);
    // EXAM — Exam Hall with clock tower
    a = lmGroup('exam');
    el('rect', { x: 360, y: 400, width: 220, height: 72, fill: '#efe2c4' }, a);
    el('path', { d: 'M352 402 L470 372 L588 402 Z', fill: '#9c4430' }, a);
    for (i = 0; i < 9; i++) for (var j = 0; j < 3; j++) el('rect', { x: 372 + i * 23, y: 410 + j * 20, width: 12, height: 11, fill: R() < 0.5 ? '#ffd59a' : '#3a3a48' }, a);
    el('rect', { x: 448, y: 300, width: 44, height: 172, fill: '#f2e6ca' }, a);
    el('path', { d: 'M440 302 L470 250 L500 302 Z', fill: '#9c4430' }, a);
    el('circle', { cx: 470, cy: 330, r: 15, fill: '#fff6dc', stroke: '#d4a017', 'stroke-width': 3, 'class': 'wf-glowline' }, a);
    el('line', { x1: 470, y1: 330, x2: 463, y2: 322, stroke: '#2a2006', 'stroke-width': 3 }, a);
    el('line', { x1: 470, y1: 330, x2: 470, y2: 318, stroke: '#2a2006', 'stroke-width': 2 }, a);
    el('rect', { x: 456, y: 446, width: 28, height: 26, fill: '#ffd59a' }, a);
    // HUNT — Newsroom Tower
    a = lmGroup('hunt');
    el('rect', { x: 612, y: 400, width: 112, height: 72, fill: '#7a7286' }, a);
    el('rect', { x: 632, y: 120, width: 72, height: 282, fill: '#5d6178' }, a);
    el('rect', { x: 632, y: 120, width: 72, height: 282, fill: 'url(#' + id + 'winl)' }, a);
    el('rect', { x: 666, y: 72, width: 4, height: 48, fill: '#888' }, a);
    el('circle', { cx: 668, cy: 70, r: 4, fill: '#ff4d6d' }, a);
    el('rect', { x: 628, y: 260, width: 80, height: 14, fill: '#1d0614', stroke: '#be185d', 'stroke-width': 1.5 }, a);
    el('text', { x: 636, y: 271, fill: '#f9a8d4', 'font-size': 9, 'font-weight': 700 }, a).textContent = 'NEWS · POLL · PROOF ·';
    el('rect', { x: 640, y: 150, width: 56, height: 44, fill: '#12050d', stroke: '#be185d', 'stroke-width': 2, 'class': 'wf-glowline' }, a);
    [14, 22, 55, 9].forEach(function (v, k) { el('rect', { x: 646, y: 158 + k * 8, width: v * 0.8, height: 5, fill: k === 2 ? '#f472b6' : '#9d3b68' }, a); });
    el('rect', { x: 630, y: 120, width: 3, height: 282, fill: '#f472b6', 'class': 'wf-glowline' }, a);
    el('rect', { x: 703, y: 120, width: 3, height: 282, fill: '#f472b6', 'class': 'wf-glowline' }, a);
    // SLOT — Keyboard Workshop
    a = lmGroup('slot');
    el('rect', { x: 750, y: 300, width: 200, height: 172, fill: '#2c4778' }, a);
    for (i = 0; i < 10; i++) el('rect', { x: 750 + i * 20, y: 300, width: 1.5, height: 172, fill: '#1b2742' }, a);
    for (j = 0; j < 4; j++) el('rect', { x: 750, y: 300 + j * 30, width: 200, height: 22, fill: '#9cc3ff', opacity: '0.35', 'class': 'wf-glowfill' }, a);
    el('rect', { x: 762, y: 410, width: 176, height: 56, rx: 4, fill: '#07112b', stroke: '#60a5fa', 'stroke-width': 2, 'class': 'wf-glowline' }, a);
    for (j = 0; j < 3; j++) for (i = 0; i < 10 - j; i++) el('rect', { x: 770 + j * 8 + i * 16.5, y: 418 + j * 14, width: 13, height: 10, rx: 2, fill: '#0f2252', stroke: '#60a5fa', 'stroke-width': 0.8 }, a);
    // SAFE — Chat Harbour
    a = lmGroup('safe');
    el('rect', { x: 990, y: 430, width: 140, height: 42, fill: '#d8ccb4' }, a);
    el('rect', { x: 986, y: 426, width: 148, height: 6, fill: '#5b4a3c' }, a);
    el('path', { d: 'M986 438 H1134 L1140 452 H980 Z', fill: '#0f766e', 'class': 'wf-glowfill' }, a);
    el('rect', { x: 998, y: 454, width: 124, height: 14, fill: '#ffd59a' }, a);
    el('rect', { x: 1030, y: 476, width: 60, height: 6, fill: '#6e5340' }, a);
    for (x = 1034; x < 1090; x += 14) el('rect', { x: x, y: 482, width: 3, height: 30, fill: '#3b2e25' }, a);
    function bubble(bx, by, w, txt, bg, fg, tail) {
      var g = el('g', {}, a);
      el('rect', { x: bx, y: by, width: w, height: 30, rx: 15, fill: bg }, g);
      el('path', { d: tail ? 'M' + (bx + 14) + ' ' + (by + 28) + ' l-6 10 l16 -10 Z' : 'M' + (bx + w - 30) + ' ' + (by + 28) + ' l16 10 l-2 -10 Z', fill: bg }, g);
      el('text', { x: bx + w / 2, y: by + 20, fill: fg, 'font-size': 13, 'font-weight': 700, 'text-anchor': 'middle' }, g).textContent = txt;
    }
    bubble(965, 370, 112, 'Running late!', '#f8fafc', '#0f1b2d', true);
    bubble(1058, 336, 104, 'See you at 5', '#0f766e', '#ffffff', false);
    bubble(1000, 300, 58, '• • •', '#e2f5f1', '#0f766e', true);

    // walking girls (silhouettes: white blouse, navy skirt, long dark hair)
    function girl(gx, gy, flip) {
      var g = el('g', { transform: 'translate(' + gx + ' ' + gy + ')' + (flip ? ' scale(-1 1)' : '') }, svg);
      el('rect', { x: -1.6, y: -9, width: 1.4, height: 9, fill: '#d8a77f' }, g); el('rect', { x: 0.6, y: -9, width: 1.4, height: 9, fill: '#d8a77f' }, g);
      el('path', { d: 'M-3.2 -8 L3.4 -8 L2.4 -13 L-2.2 -13 Z', fill: '#1f2b4d' }, g);
      el('rect', { x: -2.4, y: -20, width: 4.8, height: 7.5, rx: 1.4, fill: '#f3f2ee' }, g);
      el('circle', { cx: 0, cy: -23, r: 2.4, fill: '#d8a77f' }, g);
      el('path', { d: 'M-2.6 -23 Q0 -27.5 2.6 -23 L2.4 -17 L-2.6 -17 Z', fill: '#17110f' }, g);
    }
    girl(420, 486, false); girl(432, 486, false); girl(900, 487, true); girl(1100, 474, true); girl(250, 486, true);

    // labels (pills)
    var pills = {};
    if (opts.labels !== false) {
      IDS.forEach(function (lid) {
        var L = LM[lid], g = groups[lid].g;
        var p = el('g', { 'class': 'wf-pill' }, g);
        var label = L.name + (L.route === 'EXAM' ? '' : ' · ' + L.route);
        var w = label.length * 7.4 + 34, py = (lid === 'link' ? 270 : L.top - 40);
        var hl = el('rect', { x: L.cx - w / 2 - 3, y: py - 3, width: w + 6, height: 32, rx: 16, fill: 'none', stroke: L.glow, 'stroke-width': 2, 'class': 'wf-hl' }, p);
        el('rect', { x: L.cx - w / 2, y: py, width: w, height: 26, rx: 13, fill: 'rgba(11,21,38,0.82)', stroke: 'rgba(255,255,255,0.25)' }, p);
        el('circle', { cx: L.cx - w / 2 + 14, cy: py + 13, r: 4.5, fill: L.glow }, p);
        var tx = el('text', { x: L.cx - w / 2 + 24, y: py + 17.5, fill: '#f6f4ef', 'font-size': 12.5, 'font-weight': 600 }, p);
        tx.textContent = label;
        var pc = el('text', { x: L.cx, y: py + 42, fill: '#f6f4ef', 'font-size': 11, 'text-anchor': 'middle', opacity: '0.85' }, p);
        pills[lid] = { pct: pc, hl: hl };
      });
    }
    IDS.forEach(function (lid) {
      var g = groups[lid].g;
      var t = el('title', {}, g); groups[lid].title = t;
      function act(e) { if (opts.interactive === false) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (opts.onPick) opts.onPick(lid); else api.setFocus(lid); }
      g.addEventListener('click', act); g.addEventListener('keydown', act);
    });

    function apply() {
      IDS.forEach(function (lid) {
        var s = clamp(Number(signals[lid]) || 0, 0, 100), k = s / 100, G = groups[lid];
        G.halo.setAttribute('opacity', (0.12 + 0.5 * k).toFixed(2));
        G.beam.setAttribute('opacity', s >= 100 ? '0.55' : '0');
        G.beam.setAttribute('fill', 'url(#' + id + 'beam)');
        G.beam.style.fill = '';
        G.art.style.filter = 'brightness(' + (0.72 + 0.4 * k).toFixed(2) + ')';
        var L = LM[lid];
        G.g.setAttribute('aria-label', L.name + ' (' + L.route + '), signal ' + Math.round(s) + ' percent');
        G.title.textContent = L.name + ' — signal ' + Math.round(s) + '%';
        G.g.classList.toggle('on', focus === lid);
        var pg = G.g.querySelector('.wf-pill'); if (pg) pg.style.display = (focus === 'hq' || focus === lid) ? '' : 'none';
        if (pills[lid]) pills[lid].pct.textContent = 'Signal ' + Math.round(s) + '%' + (s >= 100 ? ' ✓' : '');
      });
      // beam tint per landmark
      IDS.forEach(function (lid) { groups[lid].beam.style.color = LM[lid].glow; });
      if (focus !== 'hq' && LM[focus]) {
        var Lf = LM[focus], cw = root.clientWidth || 1200, ch = root.clientHeight || 600, asp = cw / ch;
        var y0 = (focus === 'link' ? 270 : Lf.top - 40) - 14, b = [Lf.box[0], y0, Lf.box[2], 530 - y0];
        var w = Math.max(b[2], b[3] * asp), h = w / asp; var cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
        svg.setAttribute('viewBox', (cx - w / 2).toFixed(1) + ' ' + (cy - h / 2).toFixed(1) + ' ' + w.toFixed(1) + ' ' + h.toFixed(1));
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      } else {
        var cw2 = root.clientWidth || 1200, ch2 = root.clientHeight || 600;
        // keep all five landmarks visible on narrow screens; crop sky on wide ones
        if (cw2 / ch2 < 2) { svg.setAttribute('viewBox', '40 40 1140 560'); svg.setAttribute('preserveAspectRatio', 'xMidYMax meet'); }
        else { svg.setAttribute('viewBox', '0 0 1200 600'); svg.setAttribute('preserveAspectRatio', 'xMidYMax slice'); }
      }
    }
    // tint beams via per-landmark gradients
    IDS.forEach(function (lid) {
      var gr = el('linearGradient', { id: id + 'beam' + lid, x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
      el('stop', { offset: '0', 'stop-color': LM[lid].glow, 'stop-opacity': '0.9' }, gr); el('stop', { offset: '1', 'stop-color': LM[lid].glow, 'stop-opacity': '0' }, gr);
    });
    var _apply = apply;
    apply = function () { _apply(); IDS.forEach(function (lid) { groups[lid].beam.setAttribute('fill', 'url(#' + id + 'beam' + lid + ')'); }); };
    apply();
    var ro = null;
    if ('ResizeObserver' in window) { ro = new ResizeObserver(function () { apply(); }); ro.observe(root); }

    var api = {
      el: root,
      setFocus: function (f) { focus = (LM[f] || f === 'hq') ? f : 'hq'; apply(); },
      setSignals: function (s) { signals = Object.assign({}, signals, s || {}); apply(); },
      destroy: function () { if (ro) ro.disconnect(); if (root.parentNode) root.parentNode.removeChild(root); }
    };
    return api;
  }

  window.WorldFallback = { mount: mount, landmarks: LM };
})();
