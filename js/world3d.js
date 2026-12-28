// TCAS Quest — 3D city at dusk (workstream B). ES module.
// API: window.World3D = { mountMap(canvas, opts) -> handle, setFocus(id), setSignals(obj), destroy(), stats() }
// opts = { focus:'hq'|'link'|'safe'|'slot'|'hunt'|'exam', signals:{link:0..100,...}, onPick(id), interactive:true, labels:true }
// Dispatches window event 'world3d-ready' ({detail:{webgl}}) once three.js has loaded (or failed -> SVG fallback).
// All geometry is procedural; all textures are drawn on canvases. three.js 0.160.0 pinned from jsDelivr.

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
let THREE = null;

const IDS = ['link', 'safe', 'slot', 'hunt', 'exam'];
const LM = {
  link: { name: 'Chain Bridge', route: 'LINK', color: '#7c3aed', glow: '#a78bfa', anchor: [-26, 30, 0], light: [-26, 12, 0], hit: [-26, 14, 0, 14, 30, 54] },
  safe: { name: 'Chat Harbour', route: 'SAFE', color: '#0f766e', glow: '#2dd4bf', anchor: [22, 21, 21], light: [22, 7, 13], hit: [22, 8, 15, 18, 18, 24] },
  slot: { name: 'Keyboard Workshop', route: 'SLOT', color: '#1d4ed8', glow: '#60a5fa', anchor: [34, 26, -38], light: [34, 8, -27], hit: [34, 12, -38, 30, 26, 18] },
  hunt: { name: 'Newsroom Tower', route: 'HUNT', color: '#be185d', glow: '#f472b6', anchor: [-2, 62, -44], light: [-2, 30, -33], hit: [-2, 30, -44, 24, 62, 20] },
  exam: { name: 'Exam Hall', route: 'EXAM', color: '#d4a017', glow: '#fcd34d', anchor: [-6, 34, 38], light: [-6, 9, 30], hit: [-6, 15, 40, 44, 32, 16] }
};
// Camera presets: target, yaw (0 = camera south of target, looking north), pitch, distance
const PRESETS = {
  hq:   { t: [2, 10, -6],   yaw: 0.55, pitch: 0.4,  dist: 150 },
  link: { t: [-26, 12, 0],  yaw: -1.2, pitch: 0.2,  dist: 66 },
  safe: { t: [22, 7, 17],   yaw: 2.3,  pitch: 0.3,  dist: 50 },
  slot: { t: [34, 11, -38], yaw: 0.3,  pitch: 0.2,  dist: 56 },
  hunt: { t: [-2, 32, -44], yaw: 0.45, pitch: 0.16, dist: 82 },
  exam: { t: [-6, 12, 40],  yaw: 0.2,  pitch: 0.2,  dist: 62 }
};

// ---------- small helpers ----------
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const RW = 13; // river half width
function rz(x) { return 3 * Math.sin(x / 28) + 1.5 * Math.sin(x / 61 + 1); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function angLerp(a, b, t) { let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * t; }

function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz_ = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz_)), new THREE.Vector3(sx, sy, sz));
  return m;
}

// Geometry merger with vertex colours
class Mg {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  add(geo, m, color, us = 1, vs = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv ? g.attributes.uv.array : null;
    const col = new THREE.Color(color);
    const cnt = P.length / 3;
    for (let i = 0; i < cnt; i++) {
      this.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      this.n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
      this.c.push(col.r, col.g, col.b);
      if (U) this.u.push(U[i * 2] * us, U[i * 2 + 1] * vs); else this.u.push(0, 0);
    }
    g.dispose();
    return this;
  }
  quad(a, b, c, d, n, uv, color) { // a,b,c,d CCW from the front; uv=[u0,v0,u1,v1]
    const col = new THREE.Color(color);
    const [u0, v0, u1, v1] = uv || [0, 0, 1, 1];
    const pts = [a, b, c, a, c, d], uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]];
    for (let i = 0; i < 6; i++) { this.p.push(...pts[i]); this.n.push(...n); this.c.push(col.r, col.g, col.b); this.u.push(...uvs[i]); }
  }
  // textured walls of a box (window tiles of tw x th metres), plus a roof into roofMg
  walls(x, y0, z, w, h, d, color, tw, th, roofMg, roofColor, ou = 0, ov = 0) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y0 + h;
    const vh = h / th;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [ou, ov, ou + w / tw, ov + vh], color);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [ou + .37, ov, ou + .37 + w / tw, ov + vh], color);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [ou + .61, ov, ou + .61 + d / tw, ov + vh], color);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [ou + .13, ov, ou + .13 + d / tw, ov + vh], color);
    if (roofMg) roofMg.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], null, roofColor || '#2a2f3d');
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeBoundingSphere();
    return g;
  }
  get empty() { return this.p.length === 0; }
}

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.userData.ctx = g; t.userData.draw = draw;
  return t;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const FONT = '"Inter", "Segoe UI", system-ui, sans-serif';

// ---------- textures ----------
function makeTextures() {
  const R = rng(7);
  const T = {};
  // window tile: 8 columns x 8 floors
  const lit = [];
  for (let i = 0; i < 64; i++) { const r = R(); lit.push(r < 0.26 ? (r < 0.04 ? 2 : 1) : 0); }
  const winDraw = (emissive) => (g, w, h) => {
    g.fillStyle = emissive ? '#000' : '#9aa1b3'; g.fillRect(0, 0, w, h);
    const cw = w / 8, ch = h / 8;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const L = lit[j * 8 + i];
      const x = i * cw + cw * 0.22, y = j * ch + ch * 0.28, ww = cw * 0.56, hh = ch * 0.46;
      if (emissive) {
        if (L) { g.fillStyle = L === 2 ? '#cfe4ff' : (R() < .5 ? '#ffcf8c' : '#ffe2b4'); g.globalAlpha = 0.65 + R() * 0.35; g.fillRect(x, y, ww, hh); g.globalAlpha = 1; }
      } else {
        g.fillStyle = L ? '#f3e1c0' : '#262d3d'; g.fillRect(x, y, ww, hh);
        g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x, y, ww, 3);
      }
    }
  };
  T.win = canvasTex(256, 256, winDraw(false), true);
  T.winE = canvasTex(256, 256, winDraw(true), true);
  // soft round glow
  T.glow = canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  // vertical fade for beams / reflections
  T.fade = canvasTex(16, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  T.streak = canvasTex(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const g2 = g.createLinearGradient(0, 0, 0, h);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.25, 'rgba(0,0,0,.9)'); g2.addColorStop(0.5, 'rgba(0,0,0,.5)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = g2; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < h; y += 6) { g.fillStyle = `rgba(0,0,0,${0.2 + R() * 0.6})`; g.fillRect(0, y, w, 3); }
  });
  // water ripples (bump)
  T.ripple = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = R() * w, y = R() * h, l = 4 + R() * 18;
      g.strokeStyle = R() < .5 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)'; g.lineWidth = 1 + R();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (R() - .5) * 2); g.stroke();
    }
  }, true);
  // keyboard façade (SLOT)
  T.keys = canvasTex(1024, 384, (g, w, h) => {
    g.fillStyle = '#07112b'; g.fillRect(0, 0, w, h);
    // suggestion bar
    g.fillStyle = '#0d1f4d'; g.fillRect(0, 0, w, 86);
    const sug = ['their', 'there', "they're"];
    sug.forEach((s, i) => {
      const x = 20 + i * 330, on = i === 1;
      rr(g, x, 14, 310, 58, 14); g.fillStyle = on ? '#3b82f6' : '#132a63'; g.fill();
      g.fillStyle = on ? '#ffffff' : '#bcd3ff'; g.font = `600 36px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x + 155, 44);
    });
    const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
    const kw = 88, kh = 64, gap = 10;
    rows.forEach((row, r) => {
      const x0 = (w - (row.length * (kw + gap) - gap)) / 2, y = 104 + r * (kh + gap);
      for (let i = 0; i < row.length; i++) {
        const x = x0 + i * (kw + gap);
        rr(g, x, y, kw, kh, 10); g.fillStyle = '#0f2252'; g.fill();
        g.strokeStyle = '#60a5fa'; g.lineWidth = 3; g.stroke();
        g.fillStyle = '#e6efff'; g.font = `600 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(row[i], x + kw / 2, y + kh / 2 + 1);
      }
    });
    rr(g, 262, 104 + 3 * (kh + gap), 500, 52, 10); g.fillStyle = '#123069'; g.fill(); g.strokeStyle = '#93c5fd'; g.lineWidth = 3; g.stroke();
  });
  // glass curtain wall (SLOT)
  T.glass = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f7fb0'); gr.addColorStop(1, '#2c4778');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b2742';
    for (let x = 0; x <= w; x += 32) g.fillRect(x - 2, 0, 4, h);
    for (let y = 0; y <= h; y += 64) g.fillRect(0, y - 3, w, 6);
  }, true);
  T.glassE = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      const gr = g.createLinearGradient(0, y, 0, y + 64); gr.addColorStop(0, 'rgba(120,170,255,0.15)'); gr.addColorStop(0.75, 'rgba(170,205,255,0.75)'); gr.addColorStop(1, 'rgba(120,170,255,0.2)');
      g.fillStyle = gr; g.fillRect(0, y + 4, w, 58);
      for (let k = 0; k < 4; k++) { if (R() < 0.6) { g.fillStyle = 'rgba(255,236,200,0.85)'; g.fillRect(R() * w, y + 30, 18 + R() * 30, 22); } }
    }
    g.fillStyle = '#000';
    for (let x = 0; x <= w; x += 32) g.fillRect(x - 2, 0, 4, h);
    for (let y = 0; y <= h; y += 64) g.fillRect(0, y - 3, w, 6);
  }, true);
  // news ticker (HUNT)
  T.ticker = canvasTex(2048, 128, (g, w, h) => {
    g.fillStyle = '#1d0614'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#be185d'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6);
    g.font = `700 60px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    const msg = ['NEWSROOM TOWER', 'FORWARDED POST: WHERE IS THE PROOF?', 'POLL OPEN NOW', 'HEAD · UNDERLINE · NARROW · TEST'];
    let x = 30;
    msg.forEach((m, i) => { g.fillStyle = i % 2 ? '#ffe4ef' : '#f9a8d4'; g.fillText(m, x, h / 2 + 2); x += g.measureText(m).width + 40; g.fillStyle = '#f472b6'; g.beginPath(); g.arc(x, h / 2, 9, 0, 7); g.fill(); x += 40; });
  }, true);
  // poll screen (HUNT)
  T.poll = canvasTex(512, 384, (g, w, h) => {
    g.fillStyle = '#12050d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#be185d'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#f472b6'; g.font = `800 40px ${FONT}`; g.textBaseline = 'top'; g.fillText('LIVE POLL', 30, 26);
    g.fillStyle = '#ef4444'; g.beginPath(); g.arc(w - 50, 48, 12, 0, 7); g.fill();
    g.fillStyle = '#ffe4ef'; g.font = `600 30px ${FONT}`; g.fillText('Which option has proof?', 30, 80);
    const v = [14, 22, 55, 9];
    ['A', 'B', 'C', 'D'].forEach((L, i) => {
      const y = 140 + i * 56;
      g.fillStyle = '#ffe4ef'; g.font = `700 30px ${FONT}`; g.fillText(L, 30, y + 6);
      g.fillStyle = '#3a0f25'; g.fillRect(74, y, 340, 40);
      g.fillStyle = i === 2 ? '#f472b6' : '#9d3b68'; g.fillRect(74, y, 340 * v[i] / 60, 40);
      g.fillStyle = '#ffe4ef'; g.font = `600 26px ${FONT}`; g.fillText(v[i] + '%', 426, y + 8);
    });
  });
  // clock (EXAM) showing 11:00
  T.clock = canvasTex(256, 256, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#3a2a06'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(c, c, c - 14, 0, 7); g.fill();
    g.strokeStyle = '#d4a017'; g.lineWidth = 8; g.beginPath(); g.arc(c, c, c - 10, 0, 7); g.stroke();
    g.strokeStyle = '#2a2006'; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = i % 3 ? 4 : 8; g.beginPath(); g.moveTo(c + Math.sin(a) * (c - 26), c - Math.cos(a) * (c - 26)); g.lineTo(c + Math.sin(a) * (c - 44), c - Math.cos(a) * (c - 44)); g.stroke(); }
    const hand = (a, l, wd) => { g.lineWidth = wd; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l); g.stroke(); };
    hand(-Math.PI / 6, 60, 12); hand(0, 92, 7);
    g.fillStyle = '#d4a017'; g.beginPath(); g.arc(c, c, 10, 0, 7); g.fill();
  });
  // chat bubbles (SAFE)
  const bubble = (text, bg, fg, tail) => canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 16;
    rr(g, 16, 16, w - 32, h - 80, 56); g.fillStyle = bg; g.fill();
    g.beginPath(); if (tail === 'l') { g.moveTo(70, h - 70); g.lineTo(52, h - 18); g.lineTo(130, h - 70); } else { g.moveTo(w - 130, h - 70); g.lineTo(w - 52, h - 18); g.lineTo(w - 70, h - 70); } g.fill();
    g.shadowBlur = 0;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (text === '...') { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w / 2 - 70 + i * 70, (h - 64) / 2 + 8, 22, 0, 7); g.fill(); } }
    else { g.font = `700 64px ${FONT}`; g.fillText(text, w / 2, (h - 64) / 2 + 10); }
  });
  T.b1 = bubble('Running late!', '#f8fafc', '#0f1b2d', 'l');
  T.b2 = bubble('See you at 5', '#0f766e', '#ffffff', 'r');
  T.b3 = bubble('...', '#e2f5f1', '#0f766e', 'l');
  const sign = (text, color, glow, w = 1024, h = 160, size = 96) => canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = glow; g.shadowBlur = 28; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 4);
    g.shadowBlur = 8; g.fillText(text, w / 2, h / 2 + 4);
  });
  T.sSafe = sign('CHAT HARBOUR', '#ccfbf1', '#2dd4bf');
  T.sSlot = sign('KEYBOARD WORKSHOP', '#dbeafe', '#60a5fa', 1400, 160, 92);
  T.sHunt = sign('NEWSROOM', '#ffe4ef', '#f472b6');
  T.sExam = sign('EXAM HALL', '#fff3c4', '#fcd34d');
  T.flag = canvasTex(96, 64, (g, w, h) => { const s = ['#a51931', '#f4f5f8', '#2d2a4a', '#f4f5f8', '#a51931'], hh = [1, 1, 2, 1, 1]; let y = 0; s.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, y, w, h * hh[i] / 6); y += h * hh[i] / 6; }); });
  T.train = canvasTex(256, 32, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let x = 6; x < w; x += 30) { g.fillStyle = '#fff4dc'; g.globalAlpha = 0.7 + R() * 0.3; g.fillRect(x, 6, 22, 20); }
    g.globalAlpha = 1;
  }, true);
  return T;
}

// keep district camera sight-lines clear of filler buildings and trees
function occludes(x, z, top, r) {
  for (const id of IDS) {
    const p = PRESETS[id];
    for (const k of [1, 1.35, 1.75]) {
      const d = p.dist * k, cp = Math.cos(p.pitch);
      const P = [p.t[0] + Math.sin(p.yaw) * cp * d, p.t[1] + Math.sin(p.pitch) * d, p.t[2] + Math.cos(p.yaw) * cp * d];
      const dx = p.t[0] - P[0], dz = p.t[2] - P[2], L2 = dx * dx + dz * dz;
      let u = ((x - P[0]) * dx + (z - P[2]) * dz) / L2;
      if (u < -0.08 || u > 0.8) continue;
      u = Math.max(0, u);
      const qx = P[0] + dx * u, qz = P[2] + dz * u;
      const off = Math.hypot(x - qx, z - qz);
      if (u < 0.45 && off < r + 6 + (0.45 - u) * 40) return true; // keep a cone in front of the lens clear
      if (off > r + 5 + u * 6) continue;
      const lineY = P[1] + (p.t[1] - P[1]) * u;
      if (top > lineY - 4) return true;
    }
  }
  return false;
}

// ---------- build the world (once; cached across mounts) ----------
let WORLD = null;
function buildWorld() {
  const T = makeTextures();
  const R = rng(20261229);
  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#3d3766');
  scene.fog = new THREE.Fog(FOG, 140, 420);
  scene.background = FOG.clone();
  const anim = [];
  const lms = {};
  const nearHide = []; // sprites that would loom too large right in front of another district's lens

  // shared materials
  const vc = new THREE.MeshLambertMaterial({ vertexColors: true });
  const vcWin = new THREE.MeshLambertMaterial({ vertexColors: true, map: T.win, emissiveMap: T.winE, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.85 });
  const glowBasic = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c), toneMapped: false, fog: true });

  // sky dome
  const skyGeo = new THREE.SphereGeometry(800, 32, 16);
  const sky = new THREE.Mesh(skyGeo, new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color('#0b1526') }, mid: { value: new THREE.Color('#33305e') },
      hor: { value: new THREE.Color('#8a5a86') }, sun: { value: new THREE.Color('#ffb27a') },
      ground: { value: FOG.clone() }, sunDir: { value: new THREE.Vector3(-0.92, 0.05, 0.38).normalize() }
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sun; uniform vec3 ground; uniform vec3 sunDir; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c;
        if (h < 0.0) c = mix(ground, ground*0.7, clamp(-h*4.0,0.0,1.0));
        else { c = mix(hor, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.18, 0.75, h)); }
        float s = max(dot(normalize(vP), sunDir), 0.0);
        float band = 1.0 - smoothstep(0.0, 0.35, abs(h));
        c += sun * (pow(s, 6.0) * 0.55 * band + pow(s, 64.0) * 0.8);
        c = mix(c, ground, (1.0 - smoothstep(-0.02, 0.06, h)) * 0.6);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);
  // stars
  {
    const pts = [];
    for (let i = 0; i < 260; i++) { const a = R() * Math.PI * 2, e = 0.25 + R() * 1.2; pts.push(Math.cos(a) * Math.cos(e) * 700, Math.sin(e) * 700, Math.sin(a) * Math.cos(e) * 700); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const st = new THREE.Points(g, new THREE.PointsMaterial({ color: '#e8eaff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false, depthWrite: false }));
    st.frustumCulled = false; scene.add(st);
  }

  // lights
  scene.add(new THREE.HemisphereLight('#a3aaf0', '#3a2f48', 1.8));
  const sunL = new THREE.DirectionalLight('#ffad78', 2.1); sunL.position.set(-120, 38, 50); scene.add(sunL);
  const fill = new THREE.DirectionalLight('#6b7bd6', 0.5); fill.position.set(80, 60, -60); scene.add(fill);

  // ---- ground, river, embankments, roads
  const ground = new Mg(), paving = new Mg(), bank = new Mg();
  const STEP = 6, X0 = -330, X1 = 330;
  for (let x = X0; x < X1; x += STEP) {
    const a = rz(x), b = rz(x + STEP);
    ground.quad([x, 0, a - RW], [x + STEP, 0, b - RW], [x + STEP, 0, -340], [x, 0, -340], [0, 1, 0], null, '#232a3c');
    ground.quad([x, 0, 340], [x + STEP, 0, 340], [x + STEP, 0, b + RW], [x, 0, a + RW], [0, 1, 0], null, '#242a38');
    // promenades
    paving.quad([x, 0.04, a - RW], [x + STEP, 0.04, b - RW], [x + STEP, 0.04, b - RW - 4.5], [x, 0.04, a - RW - 4.5], [0, 1, 0], null, '#4a4f5f');
    paving.quad([x, 0.04, a + RW + 4.5], [x + STEP, 0.04, b + RW + 4.5], [x + STEP, 0.04, b + RW], [x, 0.04, a + RW], [0, 1, 0], null, '#4a4f5f');
    // embankment walls
    bank.quad([x, -1.6, a - RW], [x + STEP, -1.6, b - RW], [x + STEP, 0, b - RW], [x, 0, a - RW], [0, 0, 1], null, '#5a5e6b');
    bank.quad([x + STEP, -1.6, b + RW], [x, -1.6, a + RW], [x, 0, a + RW], [x + STEP, 0, b + RW], [0, 0, -1], null, '#5a5e6b');
  }
  // roads
  const road = (x0, z0, x1, z1) => paving.quad([x0, 0.05, z1], [x1, 0.05, z1], [x1, 0.05, z0], [x0, 0.05, z0], [0, 1, 0], null, '#191e2b');
  road(-330, -29, 330, -21);        // north avenue (under BTS)
  road(-330, 26, 330, 31);          // south road
  road(-330, -70, 330, -62);        // BTS avenue
  road(-30, -120, -22, -14);        // bridge approach north
  road(-30, 14, -22, 120);          // bridge approach south
  road(12, -140, 18, -29);          // cross street north
  road(58, -140, 64, -29);
  road(8, 31, 13, 140);
  // lane dashes
  for (let x = -330; x < 330; x += 8) paving.quad([x, 0.07, -24.85], [x + 3.5, 0.07, -24.85], [x + 3.5, 0.07, -25.15], [x, 0.07, -25.15], [0, 1, 0], null, '#9a8f6a');
  scene.add(new THREE.Mesh(ground.build(), vc), new THREE.Mesh(paving.build(), vc), new THREE.Mesh(bank.build(), vc));

  // water
  {
    const wm = new Mg();
    for (let x = X0; x < X1; x += STEP) {
      const a = rz(x), b = rz(x + STEP);
      wm.quad([x, -0.7, a + RW], [x + STEP, -0.7, b + RW], [x + STEP, -0.7, b - RW], [x, -0.7, a - RW], [0, 1, 0], [x / 22, 0, (x + STEP) / 22, 26 / 22], '#ffffff');
    }
    const wmat = new THREE.MeshPhongMaterial({ color: '#1b2a4a', specular: '#ffb08a', shininess: 90, bumpMap: T.ripple, bumpScale: 0.25, emissive: '#0b1430' });
    const water = new THREE.Mesh(wm.build(), wmat);
    scene.add(water);
    anim.push((t) => { T.ripple.offset.set(t * 0.012, t * 0.004); });
  }

  // ---- generic city blocks
  const walls = new Mg(), roofs = new Mg(), roofBits = new Mg();
  const tints = ['#6b7389', '#5d6680', '#76707e', '#617079', '#7d7a86', '#58627a', '#8a8190'];
  const excl = [[34, -38, 22], [-2, -44, 18], [-6, 40, 30], [22, 22, 14], [-26, 0, 10]];
  const blocked = (x, z, r) => {
    if (Math.abs(z - rz(x)) < RW + 7 + r) return true;
    if (z > -31 - r && z < -19 + r) return true;            // riverside avenue
    if (z > -71 - r && z < -61 + r) return true;            // BTS avenue
    if (z > 24 - r && z < 33 + r) return true;              // south road
    if (Math.abs(x + 26) < 6 + r) return true;              // bridge approach
    if ((Math.abs(x - 15) < 5 + r || Math.abs(x - 61) < 5 + r) && z < 0) return true;
    if (Math.abs(x - 10.5) < 4.5 + r && z > 0) return true;
    for (const e of excl) if (Math.hypot(x - e[0], z - e[1]) < e[2] + r) return true;
    return false;
  };
  const city = (side) => {
    for (let z = side < 0 ? -36 : 38; side < 0 ? z > -190 : z < 170; z += side * (14 + R() * 4)) {
      for (let x = -230; x < 230; x += 11 + R() * 6) {
        const w = 7 + R() * 7, d = 7 + R() * 6;
        const cx = x + w / 2, cz = z + side * d / 2;
        if (blocked(cx, cz, Math.max(w, d) / 2)) continue;
        const dc = Math.hypot(cx - 4, cz + 2);
        if (dc < 105 && R() < 0.25) continue; // breathing space: small parks between blocks
        if (dc >= 105 && R() < 0.5) continue;
        let h;
        if (side < 0) h = dc < 105 ? 7 + R() * 11 + (R() < 0.1 ? 8 : 0) : 8 + R() * 10 + (dc > 170 ? R() * 25 : 0);
        else h = dc < 105 ? 4.5 + R() * 6 : 5 + R() * 7;
        h = Math.round(h / 3.5) * 3.5 + 0.5;
        if (occludes(cx, cz, h, Math.max(w, d) / 2)) continue;
        walls.walls(cx, 0, cz, w, h, d, tints[(R() * tints.length) | 0], 24, 28, roofs, '#2b3040', R() * 8, R() * 8);
        if (R() < 0.5) roofBits.add(new THREE.BoxGeometry(1, 1, 1), M(cx + (R() - .5) * w * .4, h + 0.8, cz + (R() - .5) * d * .4, 0, 0, 0, 2 + R() * 2, 1.6, 2 + R() * 2), '#3a3f4f');
        if (h > 40 && R() < 0.5) roofBits.add(new THREE.CylinderGeometry(0.15, 0.15, 6, 4), M(cx, h + 3, cz), '#555');
      }
    }
  };
  city(-1); city(1);
  // distant skyline ring
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 + R() * 0.03, r = 230 + R() * 90;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (Math.abs(cz - rz(cx)) < RW + 20) continue;
    const w = 12 + R() * 16, h = 25 + R() * 70;
    walls.walls(cx, 0, cz, w, h, w, '#4a4f66', 24, 28, roofs, '#262a38', R() * 8, R() * 8);
  }
  scene.add(new THREE.Mesh(walls.build(), vcWin), new THREE.Mesh(roofs.build(), vc), new THREE.Mesh(roofBits.build(), vc));

  // ---- trees (instanced)
  {
    const spots = [];
    for (let x = -150; x < 150; x += 9 + R() * 4) {
      if (Math.abs(x + 26) < 8) continue;
      const zn = rz(x) - RW - 5.6, zs = rz(x) + RW + 5.6;
      if (!(x > 12 && x < 32)) spots.push([x, zs]);
      spots.push([x, zn]);
    }
    for (let x = -150; x < 150; x += 12) { spots.push([x, -30.5]); spots.push([x + 6, -19.5]); spots.push([x + 3, -71.5]); }
    // school yard + park
    for (let i = 0; i < 16; i++) spots.push([-30 + R() * 50, 50 + R() * 16]);
    for (let i = 0; i < 6; i++) spots.push([-26 + i * 8 + (i > 2 ? 12 : 0), 31.8]);
    for (let i = 0; i < 18; i++) spots.push([40 + R() * 30, 38 + R() * 25]);
    const ok = spots.filter(([x, z]) => !(Math.hypot(x + 6, z - 40) < 23 && z < 47) && !(Math.abs(x - 22) < 9 && z > 10 && z < 28) && !(Math.abs(x + 26) < 7) && !(x > 16 && x < 52 && z > -35 && z < -16) && !occludes(x, z, 6, 2.5));
    const crownG = new THREE.IcosahedronGeometry(1, 1);
    const trunkG = new THREE.CylinderGeometry(0.18, 0.28, 1, 5);
    const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshLambertMaterial({ color: '#ffffff' }), ok.length);
    const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshLambertMaterial({ color: '#3b2f2a' }), ok.length);
    const greens = ['#2f4a3a', '#36513b', '#2b4436', '#3d5a40', '#314d44'].map(c => new THREE.Color(c));
    ok.forEach(([x, z], i) => {
      const s = 1.6 + R() * 1.4, h = 2.2 + R() * 1.6;
      trunks.setMatrixAt(i, M(x, h / 2, z, 0, 0, 0, 1, h, 1));
      crowns.setMatrixAt(i, M(x, h + s * 0.55, z, 0, R() * 3, 0, s * 1.25, s * 0.85, s * 1.25));
      crowns.setColorAt(i, greens[(R() * greens.length) | 0]);
    });
    scene.add(crowns, trunks);
  }

  // ---- street lights (merged poles + one Points for halos + ground pools)
  {
    const poles = new Mg(), halo = [], pools = new Mg();
    const lamp = (x, z, ry) => {
      poles.add(new THREE.CylinderGeometry(0.09, 0.12, 6, 5), M(x, 3, z), '#2a2e38');
      poles.add(new THREE.BoxGeometry(1.4, 0.12, 0.12), M(x + Math.cos(ry) * 0.6, 6, z + Math.sin(ry) * 0.6, 0, -ry, 0), '#2a2e38');
      const lx = x + Math.cos(ry) * 1.2, lz = z + Math.sin(ry) * 1.2;
      halo.push(lx, 5.85, lz);
      pools.quad([lx - 3.5, 0.09, lz + 3.5], [lx + 3.5, 0.09, lz + 3.5], [lx + 3.5, 0.09, lz - 3.5], [lx - 3.5, 0.09, lz - 3.5], [0, 1, 0], [0, 0, 1, 1], '#ffffff');
    };
    for (let x = -140; x < 140; x += 14) {
      if (Math.abs(x + 26) < 6) continue;
      lamp(x, rz(x) - RW - 1.2, Math.PI / 2); lamp(x + 7, rz(x + 7) + RW + 1.2, -Math.PI / 2);
    }
    for (let x = -140; x < 140; x += 20) lamp(x, 31.6, -Math.PI / 2);
    scene.add(new THREE.Mesh(poles.build(), vc));
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(halo, 3));
    scene.add(new THREE.Points(hg, new THREE.PointsMaterial({ color: '#ffc98a', size: 3.2, map: T.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
    scene.add(new THREE.Mesh(pools.build(), new THREE.MeshBasicMaterial({ map: T.glow, color: '#7a5a3a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  }

  // ---- BTS skytrain
  {
    const g = new Mg(), Z = -66, Y = 12;
    g.add(new THREE.BoxGeometry(1, 1, 1), M(0, Y, Z, 0, 0, 0, 660, 1.4, 6.5), '#8d919c');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(0, Y + 0.95, Z - 3.1, 0, 0, 0, 660, 0.6, 0.25), '#a5a9b3');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(0, Y + 0.95, Z + 3.1, 0, 0, 0, 660, 0.6, 0.25), '#a5a9b3');
    for (let x = -324; x <= 324; x += 18) {
      g.add(new THREE.BoxGeometry(1, 1, 1), M(x, Y / 2, Z, 0, 0, 0, 1.6, Y, 1.6), '#7d818c');
      g.add(new THREE.BoxGeometry(1, 1, 1), M(x, Y - 0.9, Z, 0, 0, 0, 2.2, 0.8, 6), '#7d818c');
    }
    // station near the cross street
    g.add(new THREE.BoxGeometry(1, 1, 1), M(-62, Y + 0.6, Z, 0, 0, 0, 40, 0.5, 12), '#9096a2');
    g.add(new THREE.CylinderGeometry(6, 6, 34, 10, 1, true, -Math.PI / 2, Math.PI), M(-62, Y + 1.5, Z, 0, 0, Math.PI / 2, 0.75, 1, 1.05), '#6f7686');
    scene.add(new THREE.Mesh(g.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    const strip = new THREE.Mesh(new THREE.BoxGeometry(34, 0.18, 0.18), glowBasic('#a7f3d0')); strip.position.set(-62, Y + 0.9, Z + 6.2); scene.add(strip);
    // train
    const train = new THREE.Group();
    const tb = new Mg();
    for (let i = 0; i < 4; i++) {
      tb.add(new THREE.BoxGeometry(1, 1, 1), M(i * 12.6, 1.75, 0, 0, 0, 0, 12, 3.1, 2.9), '#d9dde4');
      tb.add(new THREE.BoxGeometry(1, 1, 1), M(i * 12.6, 0.75, 0, 0, 0, 0, 12.05, 0.5, 2.95), '#1e5f74');
    }
    train.add(new THREE.Mesh(tb.build(), vc));
    const wmat = new THREE.MeshBasicMaterial({ map: T.train, color: '#fff2d6', toneMapped: false });
    T.train.repeat.set(1.5, 1);
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.2), wmat);
      p.position.set(i * 12.6, 2.2, s * 1.47); if (s < 0) p.rotation.y = Math.PI; train.add(p);
    }
    const head = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-6.1, 1.5, 0.8, -6.1, 1.5, -0.8, 43.9, 1.5, .8, 43.9, 1.5, -.8], 3)),
      new THREE.PointsMaterial({ color: '#fff7e0', size: 3, map: T.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    train.add(head);
    train.position.set(-300, Y + 0.7, Z + 1.6);
    scene.add(train);
    anim.push((t) => {
      const cyc = 46, p = (t % cyc) / cyc; // 0..1
      const dir = Math.floor(t / cyc) % 2 === 0 ? 1 : -1;
      const k = ease(clamp(p * 1.15, 0, 1));
      const x = -300 + k * 560;
      train.position.x = dir > 0 ? x : -40 - x;
      train.position.z = Z + (dir > 0 ? 1.6 : -1.6);
    });
  }

  // ---- landmark helpers
  const addLm = (id) => {
    const L = LM[id];
    const group = new THREE.Group(); scene.add(group);
    const glowMats = [];
    const gm = (c) => { const m = glowBasic(c || L.glow); m.userData.base = m.color.clone(); glowMats.push(m); return m; };
    const light = new THREE.PointLight(L.glow, 60, 55, 1.4); light.position.set(...L.light); scene.add(light);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: L.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.4 }));
    halo.position.set(L.anchor[0], L.anchor[1] - 6, L.anchor[2]); halo.scale.set(26, 26, 1); scene.add(halo);
    // beam
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.6, 220, 16, 1, true),
      new THREE.MeshBasicMaterial({ map: T.fade, color: L.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, opacity: 0, fog: false }));
    beam.position.set(L.anchor[0], 110, L.anchor[2]); beam.visible = false; scene.add(beam);
    const [hx, hy, hz, hw, hh, hd] = L.hit;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(hx, hy, hz); hit.userData.id = id; scene.add(hit);
    lms[id] = { id, group, glowMats, light, halo, beam, hit, extra: [] , sig: 0, target: 0 };
    return { group, gm, lm: lms[id] };
  };
  const sprite = (tex, w, h) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(w, h, 1); return s; };
  const signMesh = (tex, w, h, mat) => {
    const g = new THREE.Group();
    const m = mat || new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    b.rotation.y = Math.PI; g.add(a, b); return g;
  };
  const streak = (x, z, color, w, l, op) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: T.streak, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, -0.6, z); scene.add(m); return m;
  };

  // ---- LINK: Chain Bridge (suspension bridge with violet light chains)
  {
    const { group, gm, lm } = addLm('link');
    const X = -26, DY = 5.6, g = new Mg();
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, DY, 0, 0, 0, 0, 11, 1.2, 56), '#7b7f8a');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, DY + 0.65, 0, 0, 0, 0, 7, 0.1, 56), '#1b1f2a');
    for (const s of [-1, 1]) {
      g.add(new THREE.BoxGeometry(1, 1, 1), M(X + s * 5.3, DY + 1.2, 0, 0, 0, 0, 0.15, 1.1, 56), '#555a66');
      for (const tz of [-10.5, 10.5]) {
        g.add(new THREE.BoxGeometry(1, 1, 1), M(X + s * 4.6, 14, tz, 0, 0, 0, 1.5, 28, 1.7), '#d6d1c7');
        g.add(new THREE.BoxGeometry(1, 1, 1), M(X + s * 4.6, 28.6, tz, 0, 0, 0, 1.9, 1.2, 2.1), '#e6dfcf');
      }
    }
    for (const tz of [-10.5, 10.5]) {
      g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 19, tz, 0, 0, 0, 9.2, 1.1, 1.2), '#d6d1c7');
      g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 26.5, tz, 0, 0, 0, 9.2, 1.4, 1.2), '#d6d1c7');
      g.add(new THREE.BoxGeometry(1, 1, 1), M(X, -0.2, tz, 0, 0, 0, 13, 1.4, 5), '#6e6c70');
    }
    group.add(new THREE.Mesh(g.build(), vc));
    // cables: catenary-ish spline, glowing violet
    const cableMat = gm('#c4b5fd');
    const bulbs = [];
    for (const s of [-1, 1]) {
      const cx = X + s * 4.6;
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const z = -27 + i * (54 / 40); let y;
        const az = Math.abs(z);
        if (az > 10.5) y = 6.6 + (28.6 - 6.6) * Math.pow((27 - az) / 16.5, 1.35);
        else y = 9.0 + (28.6 - 9.0) * Math.pow(az / 10.5, 2);
        pts.push(new THREE.Vector3(cx, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.22, 5), cableMat));
      // hangers + bulbs
      const hg = new Mg();
      for (let z = -9.5; z <= 9.5; z += 1.9) {
        const y = 9.0 + (28.6 - 9.0) * Math.pow(Math.abs(z) / 10.5, 2);
        hg.add(new THREE.BoxGeometry(1, 1, 1), M(cx, (DY + 1 + y) / 2, z, 0, 0, 0, 0.06, y - DY - 1, 0.06), '#b9b3c9');
      }
      for (const sgn of [-1, 1]) for (let z = 12.4; z <= 25; z += 2.1) {
        const y = 6.6 + (28.6 - 6.6) * Math.pow((27 - z) / 16.5, 1.35);
        hg.add(new THREE.BoxGeometry(1, 1, 1), M(cx, (DY + 1 + y) / 2, sgn * z, 0, 0, 0, 0.06, y - DY - 1, 0.06), '#b9b3c9');
      }
      group.add(new THREE.Mesh(hg.build(), vc));
      for (let i = 0; i <= 40; i += 2) bulbs.push(pts[i].x, pts[i].y + 0.2, pts[i].z);
    }
    // deck edge LEDs
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 56), gm()); e.position.set(X + s * 5.55, DY - 0.4, 0); group.add(e); }
    for (const tz of [-10.5, 10.5]) for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.2, 26, 0.2), gm()); e.position.set(X + s * 4.6 + s * 0.8, 15, tz + 0.9); group.add(e); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3));
    const bm = new THREE.PointsMaterial({ color: '#c4b5fd', size: 2.4, map: T.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    group.add(new THREE.Points(bg, bm)); lm.extra.push({ mat: bm, prop: 'opacity', lo: 0.25, hi: 1 });
    const s1 = streak(X - 4.6, rz(X) + 0, '#a78bfa', 4, 24, 0.5), s2 = streak(X + 4.6, rz(X), '#a78bfa', 4, 24, 0.5);
    lm.extra.push({ mat: s1.material, prop: 'opacity', lo: 0.08, hi: 0.6 }, { mat: s2.material, prop: 'opacity', lo: 0.08, hi: 0.6 });
  }

  // ---- SAFE: Chat Harbour (pier + café + chat-bubble signs)
  {
    const { group, gm, lm } = addLm('safe');
    const X = 22, g = new Mg(), bz = rz(X) + RW; // south bank edge
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 0.5, bz - 6.5, 0, 0, 0, 7, 0.35, 14), '#6e5340');
    for (let z = bz - 13; z <= bz; z += 3) for (const s of [-1, 1]) g.add(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 5), M(X + s * 3.2, -0.5, z), '#3b2e25');
    // pier shelter
    for (const s of [-1, 1]) for (const z of [bz - 12.5, bz - 8.5]) g.add(new THREE.BoxGeometry(1, 1, 1), M(X + s * 2.8, 2.2, z, 0, 0, 0, 0.25, 3.4, 0.25), '#cbd5d1');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 4.05, bz - 10.5, 0.0, 0, 0, 7.6, 0.35, 6), '#7d8a8c');
    // café
    const cz = bz + 7.5;
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 2.6, cz, 0, 0, 0, 14, 5.2, 8), '#d8ccb4');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 5.45, cz, 0, 0, 0, 14.6, 0.5, 8.6), '#5b4a3c');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 0.25, cz - 6, 0, 0, 0, 14, 0.3, 4), '#6e5340'); // terrace deck
    for (let i = -2; i <= 2; i++) { g.add(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 10), M(X + i * 2.6, 1.0, cz - 6.2), '#e8e2d6'); g.add(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 4), M(X + i * 2.6, 0.55, cz - 6.2), '#333'); }
    group.add(new THREE.Mesh(g.build(), vc));
    // teal awning (glows a little with signal)
    const aw = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.25, 3.2), new THREE.MeshLambertMaterial({ color: '#0f766e', emissive: '#0f766e', emissiveIntensity: 0.3 }));
    aw.position.set(X, 4.1, cz - 5.2); aw.rotation.x = -0.28; group.add(aw); lm.extra.push({ mat: aw.material, prop: 'emissiveIntensity', lo: 0.08, hi: 0.8 });
    // warm windows
    const win = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ color: '#ffd59a', toneMapped: false }));
    win.position.set(X, 2.4, cz - 4.02); win.rotation.y = Math.PI; group.add(win);
    const win2 = win.clone(); win2.position.z = cz - 4.03; win2.rotation.y = 0; win2.position.y = 2.4; win2.position.z = cz - 4.05; group.add(win2);
    // sign
    const sg = signMesh(T.sSafe, 11, 1.7, gm('#ffffff')); sg.children.forEach(c => { c.material = new THREE.MeshBasicMaterial({ map: T.sSafe, transparent: true, depthWrite: false, toneMapped: false }); });
    sg.position.set(X, 6.6, cz - 4.2); group.add(sg); lm.extra.push({ mat: sg.children[0].material, prop: 'opacity', lo: 0.35, hi: 1 });
    // string lights over terrace
    const sl = [];
    for (let i = 0; i <= 20; i++) { const x = X - 7 + i * 0.7; sl.push(x, 3.6 - Math.sin(i / 20 * Math.PI) * 0.6, cz - 7.8); }
    for (let i = 0; i <= 16; i++) { const z = bz - 13 + i * 0.85; sl.push(X - 3.3, 2.4, z, X + 3.3, 2.4, z); }
    const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.Float32BufferAttribute(sl, 3));
    const sm = new THREE.PointsMaterial({ color: '#99f6e4', size: 1.3, map: T.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    group.add(new THREE.Points(sgeo, sm)); lm.extra.push({ mat: sm, prop: 'opacity', lo: 0.3, hi: 1 });
    // chat bubbles floating above the café
    const bub = [[T.b1, -6.2, 10.8, 0], [T.b2, 5.6, 12.6, 1.3], [T.b3, -0.6, 15.6, 2.4]].map(([tx, dx, y, ph]) => {
      const s = sprite(tx, 7.6, 3.8); s.position.set(X + dx, y, cz - 1); group.add(s); s.userData.y = y; s.userData.ph = ph; return s;
    });
    anim.push((t) => { bub.forEach(s => { s.position.y = s.userData.y + Math.sin(t * 0.9 + s.userData.ph) * 0.35; }); });
    nearHide.push(...bub);
    bub.forEach(s => lm.extra.push({ mat: s.material, prop: 'opacity', lo: 0.45, hi: 1 }));
    const s1 = streak(X, bz - 10, '#5eead4', 7, 18, 0.4); lm.extra.push({ mat: s1.material, prop: 'opacity', lo: 0.08, hi: 0.5 });
    // moored express boat
    const mb = new Mg();
    mb.add(new THREE.BoxGeometry(1, 1, 1), M(0, 0, 0, 0, 0, 0, 16, 1.4, 3.6), '#e9e3d8');
    mb.add(new THREE.BoxGeometry(1, 1, 1), M(0, -0.45, 0, 0, 0, 0, 16.1, 0.4, 3.65), '#c2410c');
    mb.add(new THREE.BoxGeometry(1, 1, 1), M(-0.5, 1.5, 0, 0, 0, 0, 11, 1.6, 3.0), '#dfe5ea');
    mb.add(new THREE.BoxGeometry(1, 1, 1), M(-0.5, 2.4, 0, 0, 0, 0, 11.6, 0.2, 3.4), '#c2410c');
    const moored = new THREE.Mesh(mb.build(), vc); moored.position.set(X - 13, -0.2, bz - 10.5); group.add(moored);
    const mw = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.8), new THREE.MeshBasicMaterial({ color: '#ffe0aa', toneMapped: false }));
    mw.position.set(X - 13.5, 1.5, bz - 8.97); group.add(mw);
  }

  // ---- SLOT: Keyboard Workshop (glass co-working building, keyboard façade)
  {
    const { group, gm, lm } = addLm('slot');
    const X = 34, Z = -38, W = 28, H = 21, D = 14;
    const glassMat = new THREE.MeshPhongMaterial({ map: T.glass, emissiveMap: T.glassE, emissive: new THREE.Color('#9cc3ff'), emissiveIntensity: 0.8, specular: '#c8d8ff', shininess: 70 });
    const gw = new Mg(); gw.walls(X, 0, Z, W, H, D, '#ffffff', 14, 14, null);
    const glass = new THREE.Mesh(gw.build(), glassMat); group.add(glass);
    lm.extra.push({ mat: glassMat, prop: 'emissiveIntensity', lo: 0.25, hi: 1.1 });
    const g = new Mg();
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, H + 0.3, Z, 0, 0, 0, W + 1, 0.6, D + 1), '#2b3346');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X + 6, H + 1.6, Z - 2, 0, 0, 0, 8, 2.2, 5), '#39415a');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 0.2, Z + D / 2 + 3, 0, 0, 0, W + 4, 0.4, 6), '#3d4352'); // plaza
    group.add(new THREE.Mesh(g.build(), vc));
    // keyboard façade
    const kmat = new THREE.MeshBasicMaterial({ map: T.keys, toneMapped: false });
    const kb = new THREE.Mesh(new THREE.PlaneGeometry(24, 9), kmat); kb.position.set(X, 6.2, Z + D / 2 + 0.08); group.add(kb);
    kmat.userData.base = new THREE.Color('#ffffff'); lm.glowMats.push(kmat);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.3, 0.3), gm()); frame.position.set(X, 10.85, Z + D / 2 + 0.2); group.add(frame);
    const frame2 = frame.clone(); frame2.position.y = 1.55; group.add(frame2);
    // roof sign
    const sg = signMesh(T.sSlot, 20, 2.3); sg.position.set(X, H + 2.6, Z + D / 2 - 0.5); group.add(sg);
    lm.extra.push({ mat: sg.children[0].material, prop: 'opacity', lo: 0.35, hi: 1 });
    // corner light fins
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.25, H, 0.25), gm()); f.position.set(X + s * (W / 2 + 0.1), H / 2, Z + D / 2 + 0.1); group.add(f); }
  }

  // ---- HUNT: Newsroom Tower (ticker band + live poll screen)
  {
    const { group, gm, lm } = addLm('hunt');
    const X = -2, Z = -44;
    const w = new Mg(), r = new Mg();
    w.walls(X, 0, Z, 24, 9, 19, '#7a7286', 24, 28, r, '#2c2f3d', 1, 0);
    w.walls(X, 9, Z, 15, 46, 14, '#5d6178', 24, 28, r, '#2c2f3d', 3.3, 1);
    w.walls(X, 55, Z, 11, 3, 10, '#4b4f63', 24, 28, r, '#2c2f3d', 0, 0);
    group.add(new THREE.Mesh(w.build(), vcWin), new THREE.Mesh(r.build(), vc));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 10, 5), new THREE.MeshLambertMaterial({ color: '#777' })); mast.position.set(X, 63, Z); group.add(mast);
    const blink = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: '#ff4d6d', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    blink.position.set(X, 68.2, Z); blink.scale.set(4, 4, 1); group.add(blink);
    anim.push((t) => { blink.material.opacity = (t % 1.6) < 0.25 ? 1 : 0.12; });
    // ticker band around the tower
    T.ticker.repeat.set(0.42, 1);
    const tmat = new THREE.MeshBasicMaterial({ map: T.ticker, toneMapped: false });
    tmat.userData.base = new THREE.Color('#ffffff'); lm.glowMats.push(tmat);
    const band = (px, pz, ry, len) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.4), tmat); p.position.set(px, 30.5, pz); p.rotation.y = ry; group.add(p); };
    band(X, Z + 7.12, 0, 15.1); band(X, Z - 7.12, Math.PI, 15.1); band(X + 7.62, Z, Math.PI / 2, 14.1); band(X - 7.62, Z, -Math.PI / 2, 14.1);
    anim.push((t) => { T.ticker.offset.x = (t * 0.035) % 1; });
    // poll screen (south face) + north face too
    const pm = new THREE.MeshBasicMaterial({ map: T.poll, toneMapped: false }); pm.userData.base = new THREE.Color('#ffffff'); lm.glowMats.push(pm);
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(13, 9.75), pm); ps.position.set(X, 43.5, Z + 7.15); group.add(ps);
    const ps2 = ps.clone(); ps2.position.z = Z - 7.15; ps2.rotation.y = Math.PI; group.add(ps2);
    // podium sign + rose fins
    const sg = signMesh(T.sHunt, 12, 1.9); sg.position.set(X, 10.4, Z + 9.6); group.add(sg);
    lm.extra.push({ mat: sg.children[0].material, prop: 'opacity', lo: 0.35, hi: 1 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, 46, 0.3), gm()); f.position.set(X + sx * 7.6, 32, Z + sz * 7.1); group.add(f); }
    const crown = gm();
    [[0, 7.15, 15.4, 0.35], [0, -7.15, 15.4, 0.35]].forEach(([dx, dz, w, t]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, t, t), crown); b.position.set(X + dx, 55, Z + dz); group.add(b); });
    [[7.65, 0], [-7.65, 0]].forEach(([dx, dz]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 14.4), crown); b.position.set(X + dx, 55, Z + dz); group.add(b); });
  }

  // ---- EXAM: Exam Hall (school building, clock tower at 11:00)
  {
    const { group, gm, lm } = addLm('exam');
    const X = -6, Z = 40;
    const w = new Mg(), r = new Mg(), g = new Mg();
    w.walls(X, 0, Z, 42, 11, 12, '#efe2c4', 24, 28.8, r, '#a4492f', 0.25, 0);
    w.walls(X, 0, Z - 2, 8, 24, 8, '#f2e6ca', 24, 28.8, r, '#a4492f', 0.5, 0.25);
    group.add(new THREE.Mesh(w.build(), vcWin));
    // pitched roof (prism)
    const prism = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
    g.add(prism, M(X, 12.6, Z, 0, 0, Math.PI / 2, 3.6, 43.5, 8.2), '#6b382d');
    g.add(new THREE.ConeGeometry(6.4, 7, 4), M(X, 27.5, Z - 2, 0, Math.PI / 4, 0), '#6b382d');
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 0.15, Z - 13, 0, 0, 0, 46, 0.3, 14), '#585346'); // forecourt
    g.add(new THREE.BoxGeometry(1, 1, 1), M(X, 0.4, Z - 7.2, 0, 0, 0, 10, 0.8, 3), '#cfc4ab'); // steps
    g.add(new THREE.CylinderGeometry(0.1, 0.12, 14, 5), M(X + 14, 7, Z - 15), '#cfd2d8'); // flagpole
    group.add(new THREE.Mesh(g.build(), vc));
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshLambertMaterial({ map: T.flag, side: THREE.DoubleSide }));
    fl.position.set(X + 15.5, 12.8, Z - 15); group.add(fl);
    anim.push((t) => { fl.rotation.y = Math.sin(t * 1.3) * 0.18; });
    // clock faces
    const cm = new THREE.MeshBasicMaterial({ map: T.clock, toneMapped: false }); cm.userData.base = new THREE.Color('#ffffff'); lm.glowMats.push(cm);
    const cf = [[0, -4.06, Math.PI], [0, 4.06, 0], [4.06, 0, Math.PI / 2], [-4.06, 0, -Math.PI / 2]];
    cf.forEach(([dx, dz, ry]) => { const c = new THREE.Mesh(new THREE.CircleGeometry(2.6, 28), cm); c.position.set(X + dx, 20.5, Z - 2 + dz); c.rotation.y = ry; group.add(c); });
    // gold trims
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.3, 8.4), gm()); t1.position.set(X, 24.05, Z - 2); group.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(42.4, 0.22, 0.22), gm()); t2.position.set(X, 11.1, Z - 6.1); group.add(t2);
    const sg = signMesh(T.sExam, 9, 1.4); sg.position.set(X, 9.4, Z - 6.25); group.add(sg);
    const sg2 = signMesh(T.sExam, 9, 1.4, sg.children[0].material); sg2.position.set(X, 9.4, Z + 6.25); group.add(sg2);
    lm.extra.push({ mat: sg.children[0].material, prop: 'opacity', lo: 0.4, hi: 1 });
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(42.4, 0.22, 0.22), t2.material); t3.position.set(X, 11.1, Z + 6.1); group.add(t3);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.2), new THREE.MeshBasicMaterial({ color: '#ffd59a', toneMapped: false })); door.position.set(X, 1.6, Z + 6.04); group.add(door);
    const fin = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: '#fcd34d', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); fin.position.set(X, 31.5, Z - 2); fin.scale.set(5, 5, 1); group.add(fin);
    lm.extra.push({ mat: fin.material, prop: 'opacity', lo: 0.2, hi: 1 });
  }

  // ---- river boat (slow dinner cruise)
  {
    const b = new Mg();
    b.add(new THREE.BoxGeometry(1, 1, 1), M(0, 0.2, 0, 0, 0, 0, 18, 1.6, 5), '#f1efe9');
    b.add(new THREE.ConeGeometry(2.5, 4, 4, 1), M(10.6, 0.2, 0, 0, Math.PI / 4, -Math.PI / 2, 1, 1, 1.4), '#f1efe9');
    b.add(new THREE.BoxGeometry(1, 1, 1), M(-0.5, 1.8, 0, 0, 0, 0, 14, 1.8, 4.2), '#2a3346');
    b.add(new THREE.BoxGeometry(1, 1, 1), M(-0.5, 2.85, 0, 0, 0, 0, 15, 0.25, 4.8), '#e9e5dc');
    const boat = new THREE.Group();
    boat.add(new THREE.Mesh(b.build(), vc));
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(13.4, 1.1), new THREE.MeshBasicMaterial({ color: '#ffd9a3', toneMapped: false })); p.position.set(-0.5, 1.85, s * 2.12); if (s < 0) p.rotation.y = Math.PI; boat.add(p); }
    const lp = []; for (let i = 0; i < 16; i++) lp.push(-7.5 + i, 3.2, 2.3, -7.5 + i, 3.2, -2.3);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    boat.add(new THREE.Points(lg, new THREE.PointsMaterial({ color: '#ffd28a', size: 1.2, map: T.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
    const ref = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), new THREE.MeshBasicMaterial({ map: T.streak, color: '#ffb36b', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    ref.rotation.x = -Math.PI / 2; ref.rotation.z = Math.PI / 2; ref.position.y = -0.55;
    boat.add(ref);
    scene.add(boat);
    anim.push((t) => {
      const x = -170 + ((t * 2.4) % 340);
      boat.position.set(x, -0.6, rz(x) - 4.5);
      boat.rotation.y = -Math.atan((rz(x + 1) - rz(x - 1)) / 2);
      ref.position.x = 0;
    });
  }

  // ---- walking girls (white blouse, navy skirt, dark long hair / ponytail) — instanced parts
  {
    const SK = '#d8a77f', BL = '#f3f2ee', NV = '#1f2b4d', HR = '#17110f', SH = '#151515', SO = '#f0f0f0';
    const body = (pony) => {
      const g = new Mg();
      g.add(new THREE.CylinderGeometry(0.15, 0.25, 0.44, 10), M(0, 0.74, 0), NV);                 // skirt (knee length)
      g.add(new THREE.CylinderGeometry(0.17, 0.145, 0.5, 10), M(0, 1.18, 0, 0, 0, 0, 1, 1, 0.72), BL); // blouse
      g.add(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(0, 1.42, 0, 0, 0, 0, 1.15, 0.45, 0.8), BL); // shoulders
      g.add(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 6), M(0, 1.5, 0), SK);
      g.add(new THREE.SphereGeometry(0.105, 12, 8), M(0, 1.62, 0.01, 0, 0, 0, 0.9, 1.08, 0.98), SK);   // head
      g.add(new THREE.SphereGeometry(0.115, 12, 8), M(0, 1.65, -0.018, 0, 0, 0, 0.95, 1.05, 1.0), HR); // hair cap
      if (pony) {
        g.add(new THREE.CylinderGeometry(0.04, 0.025, 0.36, 6), M(0, 1.52, -0.13, 0.35, 0, 0), HR);
        g.add(new THREE.SphereGeometry(0.05, 6, 4), M(0, 1.69, -0.11), HR);
      } else {
        g.add(new THREE.BoxGeometry(0.23, 0.42, 0.07), M(0, 1.43, -0.085, 0.08, 0, 0), HR);
      }
      g.add(new THREE.BoxGeometry(0.07, 0.07, 0.02), M(0, 1.36, 0.095), NV); // small bow
      return g.build();
    };
    const leg = new Mg();
    leg.add(new THREE.CylinderGeometry(0.055, 0.045, 0.72, 6), M(0, -0.38, 0), SK);
    leg.add(new THREE.CylinderGeometry(0.048, 0.048, 0.14, 6), M(0, -0.74, 0), SO);
    leg.add(new THREE.BoxGeometry(0.09, 0.07, 0.2), M(0, -0.83, 0.04), SH);
    const arm = new Mg();
    arm.add(new THREE.CylinderGeometry(0.055, 0.05, 0.2, 6), M(0, -0.08, 0), BL);
    arm.add(new THREE.CylinderGeometry(0.038, 0.032, 0.46, 6), M(0, -0.4, 0), SK);
    const paths = [
      [[-58, rz(-58) - RW - 2.4], [-34, rz(-34) - RW - 2.4]],
      [[-50, rz(-50) - RW - 3.2], [-12, rz(-12) - RW - 3.2]],
      [[2, rz(2) + RW + 2.2], [14, rz(14) + RW + 2.2]],
      [[30, rz(30) + RW + 2.6], [52, rz(52) + RW + 2.6]],
      [[22.8, rz(22) + RW - 12], [22.8, rz(22) + RW + 1]],
      [[-22.6, -20, 6.85], [-22.6, 20, 6.85]],
      [[-23.6, 18, 6.85], [-23.6, -16, 6.85]],
      [[-22, 30.5], [6, 30.5]],
      [[-18, 31.2], [2, 31.2]],
      [[-16, 33.8], [6, 33.8]],
      [[20, -31], [48, -31]],
      [[18, -32], [40, -32]]
    ];
    const N = paths.length;
    const mat = vc;
    const bodyA = new THREE.InstancedMesh(body(false), mat, N), bodyB = new THREE.InstancedMesh(body(true), mat, N);
    const legs = new THREE.InstancedMesh(leg.build(), mat, N * 2), arms = new THREE.InstancedMesh(arm.build(), mat, N * 2);
    [bodyA, bodyB, legs, arms].forEach(m => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; });
    const girls = paths.map((p, i) => ({ a: p[0], b: p[1], y: p[0][2] || 0, ph: R(), sp: 0.55 + R() * 0.25, pony: i % 2 === 1 }));
    const hide = M(0, -999, 0, 0, 0, 0, 0.001, 0.001, 0.001);
    const B = new THREE.Matrix4(), L = new THREE.Matrix4(), tmp = new THREE.Matrix4();
    const SC = 1.25;
    anim.push((t) => {
      girls.forEach((g, i) => {
        const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1], len = Math.hypot(dx, dz);
        const tt = (t * g.sp * 1.3 / len + g.ph) % 2;
        const fwd = tt < 1; const k = fwd ? tt : 2 - tt;
        const x = g.a[0] + dx * k, z = g.a[1] + dz * k;
        const head = Math.atan2(fwd ? dx : -dx, fwd ? dz : -dz);
        B.compose(new THREE.Vector3(x, g.y + 0.85 * SC * 0 + 0.0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), head), new THREE.Vector3(SC, SC, SC));
        const sw = Math.sin(t * g.sp * 1.3 * 5.2 + g.ph * 6.28) * 0.42;
        const bob = Math.abs(Math.cos(t * g.sp * 1.3 * 5.2 + g.ph * 6.28)) * 0.02;
        tmp.makeTranslation(0, bob, 0);
        const Bb = B.clone().multiply(tmp);
        (g.pony ? bodyB : bodyA).setMatrixAt(i, Bb); (g.pony ? bodyA : bodyB).setMatrixAt(i, hide);
        L.copy(Bb).multiply(tmp.makeTranslation(-0.085, 0.86, 0)).multiply(new THREE.Matrix4().makeRotationX(sw)); legs.setMatrixAt(i * 2, L);
        L.copy(Bb).multiply(tmp.makeTranslation(0.085, 0.86, 0)).multiply(new THREE.Matrix4().makeRotationX(-sw)); legs.setMatrixAt(i * 2 + 1, L);
        L.copy(Bb).multiply(tmp.makeTranslation(-0.2, 1.4, 0)).multiply(new THREE.Matrix4().makeRotationX(-sw * 0.7)).multiply(new THREE.Matrix4().makeRotationZ(-0.1)); arms.setMatrixAt(i * 2, L);
        L.copy(Bb).multiply(tmp.makeTranslation(0.2, 1.4, 0)).multiply(new THREE.Matrix4().makeRotationX(sw * 0.7)).multiply(new THREE.Matrix4().makeRotationZ(0.1)); arms.setMatrixAt(i * 2 + 1, L);
      });
      bodyA.instanceMatrix.needsUpdate = bodyB.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
    });
    scene.add(bodyA, bodyB, legs, arms);
  }

  // redraw text textures once web fonts (Inter) are ready
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
    ['keys', 'ticker', 'poll', 'b1', 'b2', 'b3', 'sSafe', 'sSlot', 'sHunt', 'sExam'].forEach(k => {
      const t = T[k]; if (!t || !t.userData.draw) return;
      const c = t.image; t.userData.ctx.clearRect(0, 0, c.width, c.height); t.userData.draw(t.userData.ctx, c.width, c.height); t.needsUpdate = true;
    });
  }).catch(() => {});
  return { scene, anim, lms, T, nearHide };
}

// ---------- runtime ----------
const S = {
  renderer: null, canvas: null, camera: null, opts: {}, focus: 'hq', signals: {}, raf: 0,
  visible: true, onScreen: true, layer: null, pills: {}, tip: null, io: null, ro: null, off: [],
  cam: null, fly: null, user: { yaw: 0, pitch: 0, idle: 0 }, drag: null, hover: null, last: 0, t: 0,
  fps: { n: 0, acc: 0, value: 0 }, lost: new WeakSet(), fallback: null, lastTris: 0, lastCalls: 0
};
let webglOK = null;

function injectStyle() {
  if (document.getElementById('w3d-style')) return;
  const st = document.createElement('style'); st.id = 'w3d-style';
  st.textContent = `.w3d-layer{position:absolute;pointer-events:none;overflow:hidden;z-index:2;font-family:${FONT}}
.w3d-pill{position:absolute;left:0;top:0;pointer-events:auto;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border:1px solid rgba(255,255,255,.22);background:rgba(11,21,38,.72);color:#f6f4ef;font:600 12px/1 ${FONT};padding:6px 10px 6px 8px;border-radius:999px;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.35);transition:opacity .25s, background .2s;will-change:transform}
.w3d-pill:hover,.w3d-pill:focus-visible,.w3d-pill.on{background:rgba(11,21,38,.92);outline:none;border-color:var(--c)}
.w3d-pill:focus-visible{box-shadow:0 0 0 3px var(--c)}
.w3d-pill i{width:9px;height:9px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c);flex:none}
.w3d-pill b{font-weight:700;font-size:10px;letter-spacing:.06em;opacity:.8}
.w3d-pill.dim{opacity:.0;pointer-events:none}
.w3d-pill::after{content:"";position:absolute;left:50%;bottom:-5px;width:8px;height:8px;margin-left:-4px;background:inherit;border-right:1px solid rgba(255,255,255,.22);border-bottom:1px solid rgba(255,255,255,.22);transform:rotate(45deg)}
.w3d-tip{position:absolute;left:0;top:0;pointer-events:none;min-width:150px;background:rgba(9,16,30,.94);color:#f6f4ef;border:1px solid var(--c);border-radius:12px;padding:9px 12px;font:500 12px/1.35 ${FONT};box-shadow:0 10px 30px rgba(0,0,0,.45);opacity:0;transition:opacity .15s;transform:translate(-9999px,0)}
.w3d-tip.show{opacity:1}
.w3d-tip strong{display:block;font-size:14px;font-weight:700;margin-bottom:2px}
.w3d-tip .bar{height:5px;border-radius:3px;background:rgba(255,255,255,.15);margin:6px 0 4px;overflow:hidden}
.w3d-tip .bar span{display:block;height:100%;background:var(--c)}
.w3d-tip em{font-style:normal;opacity:.7;font-size:11px}
@media (max-width:520px){.w3d-pill{font-size:11px;padding:5px 8px 5px 7px}.w3d-pill b{display:none}}`;
  document.head.appendChild(st);
}

function sigOf(id) { const v = Number((S.signals || {})[id]); return isFinite(v) ? clamp(v, 0, 100) : 0; }

function placeLayer() {
  if (!S.layer || !S.canvas) return;
  const c = S.canvas;
  S.layer.style.left = c.offsetLeft + 'px'; S.layer.style.top = c.offsetTop + 'px';
  S.layer.style.width = c.offsetWidth + 'px'; S.layer.style.height = c.offsetHeight + 'px';
}

function makeLayer(canvas, opts) {
  injectStyle();
  const parent = canvas.parentElement;
  if (parent && getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
  const layer = document.createElement('div'); layer.className = 'w3d-layer';
  parent.appendChild(layer);
  S.layer = layer; S.pills = {};
  if (opts.labels !== false) {
    IDS.forEach(id => {
      const L = LM[id];
      const b = document.createElement('button'); b.type = 'button'; b.className = 'w3d-pill'; b.dataset.id = id;
      b.style.setProperty('--c', L.color === '#0f766e' ? '#14b8a6' : L.glow);
      b.setAttribute('aria-label', `${L.name} (${L.route}), signal ${sigOf(id)} percent`);
      b.innerHTML = `<i></i>${L.name}<b>${L.route === 'EXAM' ? '' : L.route}</b>`;
      if (opts.interactive === false) b.tabIndex = -1;
      b.addEventListener('click', (e) => { e.stopPropagation(); if (opts.interactive === false) return; pick(id); });
      b.addEventListener('mouseenter', () => showTip(id));
      b.addEventListener('mouseleave', () => hideTip());
      layer.appendChild(b); S.pills[id] = b;
    });
  }
  const tip = document.createElement('div'); tip.className = 'w3d-tip'; tip.setAttribute('role', 'status'); layer.appendChild(tip); S.tip = tip;
  placeLayer();
}

function showTip(id, px, py) {
  if (!S.tip) return;
  const L = LM[id], s = Math.round(sigOf(id));
  S.tip.style.setProperty('--c', L.color === '#0f766e' ? '#14b8a6' : L.glow);
  S.tip.innerHTML = `<strong>${L.name}</strong>${L.route === 'EXAM' ? 'Mock exams' : L.route + ' route'} · signal ${s}%<div class="bar"><span style="width:${s}%"></span></div><em>${s >= 100 ? 'Signal restored ✓' : 'Tap to enter'}</em>`;
  S.tip.classList.add('show');
  S.hover = { id, px, py };
  positionTip();
}
function hideTip() { if (S.tip) S.tip.classList.remove('show'); S.hover = null; }
function positionTip() {
  if (!S.hover || !S.tip || !S.camera) return;
  const w = S.canvas.clientWidth, h = S.canvas.clientHeight;
  let x, y;
  if (S.hover.px != null) { x = S.hover.px + 14; y = S.hover.py + 14; }
  else { const p = project(S.hover.id); x = p.x + 12; y = p.y + 8; }
  const tw = S.tip.offsetWidth || 170, th = S.tip.offsetHeight || 70;
  x = clamp(x, 6, w - tw - 6); y = clamp(y, 6, h - th - 6);
  S.tip.style.transform = `translate(${x}px,${y}px)`;
}

const _v = { v: null };
let _np = null;
function project(id, which) {
  const v = _v.v || (_v.v = new THREE.Vector3());
  if (which === 'hit') { const h = LM[id].hit; v.set(h[0], h[1] * 0.75, h[2]); } else v.set(...LM[id].anchor);
  v.project(S.camera);
  const w = S.canvas.clientWidth, h = S.canvas.clientHeight;
  return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, z: v.z, on: v.z < 1 && v.x > -1.15 && v.x < 1.15 && v.y > -1.1 && v.y < 1.4 };
}

function updatePills() {
  if (!S.layer) return;
  const w = S.canvas.clientWidth;
  const items = [];
  IDS.forEach(id => {
    const b = S.pills[id]; if (!b) return;
    const p = project(id);
    const show = p.on && (S.focus === 'hq' || S.focus === id);
    b.classList.toggle('dim', !show);
    b.classList.toggle('on', S.focus === id || (S.hover && S.hover.id === id));
    if (!b._w) { b._w = b.offsetWidth; b._h = b.offsetHeight; }
    items.push({ b, x: p.x, y: p.y, w: b._w || 110, h: b._h || 24, show });
  });
  // de-overlap: nudge pills upwards when they collide
  items.sort((a, b) => b.y - a.y);
  for (let i = 0; i < items.length; i++) {
    const a = items[i]; if (!a.show) continue;
    a.x = clamp(a.x, a.w / 2 + 4, w - a.w / 2 - 4);
    for (let j = 0; j < i; j++) {
      const o = items[j]; if (!o.show) continue;
      if (Math.abs(a.x - o.x) < (a.w + o.w) / 2 + 4 && Math.abs(a.y - o.y) < a.h + 6) a.y = o.y - a.h - 8;
    }
    a.y = Math.max(a.y, a.h + 8);
  }
  items.forEach(a => { a.b.style.transform = `translate(${(a.x - a.w / 2).toFixed(1)}px,${(a.y - a.h - 8).toFixed(1)}px)`; });
}

function presetFor(id) {
  const p = PRESETS[id] || PRESETS.hq;
  const c = S.canvas, aspect = Math.max(0.3, (c.clientWidth || 1) / (c.clientHeight || 1));
  let dist = p.dist, pitch = p.pitch, fov = 40;
  const hq = id === 'hq', ref = hq ? 1.75 : 1.5;
  if (aspect < ref) {
    // narrow canvas: widen the vertical FOV (keeps the camera close, no occluders), then back off only if needed
    const refEff = Math.min(ref, Math.max(hq ? 1.25 : 1.0, aspect * 1.6));
    const need = Math.tan(20 * Math.PI / 180) * refEff / aspect, cap = Math.tan(36 * Math.PI / 180);
    fov = 2 * Math.atan(Math.min(need, cap)) * 180 / Math.PI;
    if (need > cap) dist *= need / cap;
    if (hq && aspect < 0.9) pitch += 0.1;
  }
  if (aspect > 2.2) { // wide header strips: cap the horizontal FOV at ~80° (no fisheye edges) and step back (telephoto)
    fov = Math.min(40, 2 * Math.atan(Math.tan(40 * Math.PI / 180) / aspect) * 180 / Math.PI);
    const k = 1 - 0.2 * clamp((aspect - 2.2) / 1.3, 0, 1);
    dist *= Math.tan(20 * Math.PI / 180) / Math.tan(fov * Math.PI / 360) * k;
  }
  // wide strips (district headers carry title text on the left): sit the landmark right of centre
  const sh = (!hq && aspect > 2.2) ? -0.2 * dist * Math.tan(fov * Math.PI / 360) * aspect : 0;
  return { tx: p.t[0], ty: p.t[1], tz: p.t[2], yaw: p.yaw, pitch, dist, fov, sh };
}

function setFocus(id) {
  if (!LM[id] && id !== 'hq') id = 'hq';
  S.focus = id;
  if (S.pending) S.pending.opts = Object.assign({}, S.pending.opts, { focus: id });
  if (S.fallback) { S.fallback.setFocus && S.fallback.setFocus(id); return; }
  if (!S.camera) return;
  const to = presetFor(id);
  if (id === 'hq' && S.cam) to.yaw = S.cam.yaw; // keep orbiting from where we are
  S.fly = { from: Object.assign({}, S.cam), to, t0: S.t, dur: S.cam ? 1.9 : 0 };
  S.user.yaw = 0; S.user.pitch = 0;
  if (!S.cam) S.cam = Object.assign({}, to);
}

function setSignals(sig) {
  S.signals = Object.assign({}, S.signals, sig || {});
  if (S.pending) S.pending.opts = Object.assign({}, S.pending.opts, { signals: S.signals });
  if (S.fallback && S.fallback.setSignals) S.fallback.setSignals(S.signals);
  if (WORLD) IDS.forEach(id => { WORLD.lms[id].target = sigOf(id) / 100; });
  IDS.forEach(id => { const b = S.pills[id]; if (b) b.setAttribute('aria-label', `${LM[id].name} (${LM[id].route}), signal ${Math.round(sigOf(id))} percent`); });
}

function pick(id) {
  if (S.opts.onPick) { try { S.opts.onPick(id); } catch (e) { setTimeout(() => { throw e; }); } }
  else setFocus(id);
}

const ray = { r: null, v: null };
function raycastAt(px, py) {
  if (!WORLD || !S.camera) return null;
  ray.r = ray.r || new THREE.Raycaster(); ray.v = ray.v || new THREE.Vector2();
  const w = S.canvas.clientWidth, h = S.canvas.clientHeight;
  ray.v.set(px / w * 2 - 1, -(py / h) * 2 + 1);
  ray.r.setFromCamera(ray.v, S.camera);
  const hits = ray.r.intersectObjects(IDS.map(id => WORLD.lms[id].hit), false);
  return hits.length ? hits[0].object.userData.id : null;
}

function bindInput(canvas) {
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); S.off.push(() => el.removeEventListener(ev, fn, o)); };
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.style.touchAction = 'pan-y';
  on(canvas, 'pointerdown', (e) => { const [x, y] = pos(e); S.drag = { x, y, x0: x, y0: y, t: performance.now(), moved: false, id: e.pointerId }; });
  on(canvas, 'pointermove', (e) => {
    const [x, y] = pos(e);
    if (S.drag) {
      const dx = x - S.drag.x, dy = y - S.drag.y;
      if (Math.hypot(x - S.drag.x0, y - S.drag.y0) > 6) S.drag.moved = true;
      if (S.drag.moved) {
        try { canvas.setPointerCapture(S.drag.id); } catch (_) {}
        if (S.focus === 'hq') S.cam.yaw -= dx * 0.006; else S.user.yaw = clamp(S.user.yaw - dx * 0.005, -0.6, 0.6);
        S.user.pitch = clamp(S.user.pitch + dy * 0.003, -0.12, 0.18);
        S.user.idle = 0; hideTip();
      }
      S.drag.x = x; S.drag.y = y;
      return;
    }
    if (e.pointerType === 'mouse' && S.opts.interactive !== false) {
      const id = raycastAt(x, y);
      canvas.style.cursor = id ? 'pointer' : 'grab';
      if (id) showTip(id, x, y); else if (S.hover && S.hover.px != null) hideTip();
    }
  });
  const up = (e) => {
    if (!S.drag) return;
    const d = S.drag; S.drag = null;
    try { canvas.releasePointerCapture(d.id); } catch (_) {}
    if (!d.moved && performance.now() - d.t < 700 && S.opts.interactive !== false) {
      const [x, y] = pos(e);
      const id = raycastAt(x, y);
      if (id) { showTip(id, x, y); pick(id); } else hideTip();
    }
  };
  on(canvas, 'pointerup', up); on(canvas, 'pointercancel', () => { S.drag = null; });
  on(canvas, 'pointerleave', () => { if (!S.drag && S.hover && S.hover.px != null) hideTip(); });
  on(document, 'visibilitychange', () => { S.visible = !document.hidden; kick(); });
  on(window, 'resize', () => resize());
  if ('IntersectionObserver' in window) { S.io = new IntersectionObserver((en) => { S.onScreen = en[0].isIntersecting; kick(); }, { threshold: 0 }); S.io.observe(canvas); }
  if ('ResizeObserver' in window) { S.ro = new ResizeObserver(() => resize()); S.ro.observe(canvas); }
}

function resize() {
  if (!S.renderer || !S.canvas) return;
  const w = S.canvas.clientWidth, h = S.canvas.clientHeight;
  if (!w || !h) return;
  S.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  S.renderer.setSize(w, h, false);
  S.camera.aspect = w / h; S.camera.updateProjectionMatrix();
  placeLayer();
  IDS.forEach(id => { const b = S.pills[id]; if (b) b._w = 0; });
  if (S.cam) { const to = presetFor(S.focus); S.cam.dist = to.dist; S.cam.pitch = to.pitch; S.cam.fov = to.fov; S.cam.sh = to.sh; if (S.fly) S.fly.to = Object.assign(to, S.focus === 'hq' ? { yaw: S.fly.to.yaw } : {}); }
}

function kick() { if (!S.raf && S.renderer && S.visible && S.onScreen) { S.last = performance.now(); S.raf = requestAnimationFrame(frame); } }

function frame(now) {
  S.raf = 0;
  if (!S.renderer) return;
  if (!S.canvas.isConnected) { destroy(); return; }
  if (!S.visible || !S.onScreen) return; // resumes via kick()
  const real = Math.max(0, (now - S.last) / 1000), dt = Math.min(0.1, real); S.last = now; S.t += dt;
  // fps meter (real time)
  S.fps.n++; S.fps.acc += real; if (S.fps.acc >= 1) { S.fps.value = Math.round(S.fps.n / S.fps.acc); S.fps.n = 0; S.fps.acc = 0; }
  step(dt);
  S.renderer.render(WORLD.scene, S.camera);
  S.lastTris = S.renderer.info.render.triangles; S.lastCalls = S.renderer.info.render.calls;
  updatePills(); if (S.hover && S.hover.px == null) positionTip();
  S.raf = requestAnimationFrame(frame);
}

function step(dt) {
  const t = S.t;
  // camera
  const c = S.cam;
  if (S.fly) {
    const f = S.fly, k = f.dur ? clamp((t - f.t0) / f.dur, 0, 1) : 1, e = ease(k);
    c.tx = f.from.tx + (f.to.tx - f.from.tx) * e; c.ty = f.from.ty + (f.to.ty - f.from.ty) * e; c.tz = f.from.tz + (f.to.tz - f.from.tz) * e;
    c.yaw = angLerp(f.from.yaw, f.to.yaw, e); c.pitch = f.from.pitch + (f.to.pitch - f.from.pitch) * e;
    // arc up a little mid-flight for a nicer fly-over
    c.dist = f.from.dist + (f.to.dist - f.from.dist) * e + Math.sin(e * Math.PI) * 18 * (f.dur ? 1 : 0);
    c.fov = (f.from.fov || 40) + ((f.to.fov || 40) - (f.from.fov || 40)) * e;
    c.sh = (f.from.sh || 0) + ((f.to.sh || 0) - (f.from.sh || 0)) * e;
    if (k >= 1) { S.fly = null; c.dist = f.to.dist; c.fov = f.to.fov; c.sh = f.to.sh || 0; }
  } else if (S.focus === 'hq') {
    if (!S.drag) c.yaw += dt * 0.045;
  }
  S.user.idle += dt;
  if (!S.drag && S.user.idle > 2.5) { S.user.yaw *= Math.pow(0.25, dt); S.user.pitch *= Math.pow(0.25, dt); }
  const sway = S.focus === 'hq' ? 0 : Math.sin(t * 0.25) * 0.05;
  const yaw = c.yaw + S.user.yaw + sway, pitch = clamp(c.pitch + S.user.pitch, 0.04, 1.25);
  const cp = Math.cos(pitch), sh = c.sh || 0;
  const tx = c.tx + Math.cos(yaw) * sh, tz = c.tz - Math.sin(yaw) * sh; // pan along the camera's right vector
  S.camera.position.set(tx + Math.sin(yaw) * cp * c.dist, c.ty + Math.sin(pitch) * c.dist, tz + Math.cos(yaw) * cp * c.dist);
  S.camera.lookAt(tx, c.ty, tz);
  if (c.fov && Math.abs(S.camera.fov - c.fov) > 0.01) { S.camera.fov = c.fov; S.camera.updateProjectionMatrix(); }
  const fk = Math.max(1, c.dist / 150); WORLD.scene.fog.near = 140 * fk; WORLD.scene.fog.far = 420 * fk;
  // world animation
  WORLD.anim.forEach(fn => fn(t, dt));
  WORLD.nearHide.forEach(o => { o.visible = S.focus === 'safe' || S.focus === 'hq' || o.getWorldPosition(_np).distanceTo(S.camera.position) > 70; });
  // signals → glow
  IDS.forEach(id => {
    const L = WORLD.lms[id];
    L.sig += (L.target - L.sig) * Math.min(1, dt * 2.5);
    const s = L.sig;
    const flick = s < 0.3 ? (Math.sin(t * 13 + id.length) > 0.93 ? 0.6 : 1) : 1;
    const k = (0.22 + 0.9 * s) * flick;
    L.glowMats.forEach(m => m.color.copy(m.userData.base).multiplyScalar(k));
    L.extra.forEach(x => { x.mat[x.prop] = (x.lo + (x.hi - x.lo) * s) * (x.prop === 'opacity' ? flick : 1); });
    L.light.intensity = (25 + 260 * s) * flick;
    const focusBoost = S.focus === id ? 1.25 : 1;
    L.halo.material.opacity = (0.1 + 0.45 * s) * focusBoost;
    const full = s > 0.995;
    L.beam.visible = full || L.beam.material.opacity > 0.01;
    L.beam.material.opacity += ((full ? 0.32 : 0) - L.beam.material.opacity) * Math.min(1, dt * 2);
    L.beam.rotation.y = t * 0.3;
  });
}

function makeRenderer(canvas) {
  if (!_np) _np = new THREE.Vector3();
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25;
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}

function hasWebGL() {
  if (webglOK !== null) return webglOK;
  try { const c = document.createElement('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); webglOK = !!gl; if (gl && gl.getExtension('WEBGL_lose_context')) gl.getExtension('WEBGL_lose_context').loseContext(); }
  catch (e) { webglOK = false; }
  return webglOK;
}
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function mountFallback(canvas, opts) {
  makeLayer(canvas, Object.assign({}, opts, { labels: false }));
  S.layer.style.pointerEvents = 'auto';
  canvas.style.visibility = 'hidden';
  if (window.WorldFallback && window.WorldFallback.mount) {
    S.fallback = window.WorldFallback.mount(S.layer, Object.assign({}, opts, { focus: S.focus, signals: S.signals, onPick: (id) => pick(id) }));
  } else {
    S.fallback = { setFocus() {}, setSignals() {}, destroy() {} };
  }
  const on = (el, ev, fn) => { el.addEventListener(ev, fn); S.off.push(() => el.removeEventListener(ev, fn)); };
  on(window, 'resize', placeLayer);
  if ('ResizeObserver' in window) { S.ro = new ResizeObserver(placeLayer); S.ro.observe(canvas); }
}

function mountMap(canvas, opts) {
  opts = opts || {};
  if (!canvas || !canvas.getContext) throw new Error('World3D.mountMap needs a <canvas>');
  destroy();
  if (S.lost.has(canvas)) { // a canvas whose context we released: swap in a fresh clone
    const c2 = canvas.cloneNode(false); canvas.replaceWith(c2); canvas = c2;
  }
  S.canvas = canvas; S.opts = opts; S.focus = opts.focus && (LM[opts.focus] || opts.focus === 'hq') ? opts.focus : 'hq';
  S.signals = Object.assign({}, opts.signals || {});
  S.cam = null; S.fly = null; S.user = { yaw: 0, pitch: 0, idle: 9 }; S.hover = null;
  if (!API.ready && opts.fallback !== true && !reducedMotion()) { // three.js still loading: mount when it arrives
    S.pending = { canvas, opts };
    return handle(canvas, false);
  }
  const useFallback = opts.fallback === true || reducedMotion() || !THREE || !hasWebGL();
  if (useFallback) { mountFallback(canvas, opts); return handle(canvas, true); }
  try {
    if (!WORLD) WORLD = buildWorld();
    S.renderer = makeRenderer(canvas);
  } catch (e) {
    console.warn('World3D: WebGL unavailable, using illustrated fallback.', e && e.message);
    if (S.renderer) { try { S.renderer.dispose(); } catch (_) {} S.renderer = null; }
    mountFallback(canvas, opts); return handle(canvas, true);
  }
  S.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 2000);
  makeLayer(canvas, opts);
  canvas.style.visibility = '';
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); }, { once: true });
  bindInput(canvas);
  resize();
  setSignals(S.signals);
  IDS.forEach(id => { WORLD.lms[id].sig = WORLD.lms[id].target; });
  setFocus(S.focus); S.fly = null;
  S.visible = !document.hidden; S.onScreen = true;
  kick();
  return handle(canvas, false);
}

let mountSeq = 0;
function handle(canvas, fb) {
  const my = S.mountId = ++mountSeq;
  const live = () => S.mountId === my; // a stale handle (its canvas was replaced by a newer mount) does nothing
  return {
    canvas, fallback: fb, stats,
    setFocus: (id) => { if (live()) setFocus(id); },
    setSignals: (sg) => { if (live()) setSignals(sg); },
    destroy: () => { if (live()) destroy(); },
    project: (id, which) => (live() && S.camera) ? project(id, which) : null,
    pick: (id) => { if (live()) pick(id); }
  };
}

function stats() {
  return { webgl: !!S.renderer, fallback: !!S.fallback, focus: S.focus, fps: S.fps.value, triangles: S.lastTris, calls: S.lastCalls, pixelRatio: S.renderer ? S.renderer.getPixelRatio() : 0, running: !!S.raf, flying: !!S.fly, t: +S.t.toFixed(2) };
}

function destroy() {
  S.pending = null;
  if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0;
  S.off.forEach(f => f()); S.off = [];
  if (S.io) S.io.disconnect(); if (S.ro) S.ro.disconnect(); S.io = S.ro = null;
  if (S.fallback) { try { S.fallback.destroy(); } catch (_) {} S.fallback = null; }
  if (S.layer) { S.layer.remove(); S.layer = null; S.pills = {}; S.tip = null; }
  if (S.renderer) {
    try { S.renderer.dispose(); S.renderer.forceContextLoss(); } catch (_) {}
    if (S.canvas) S.lost.add(S.canvas);
    S.renderer = null;
  }
  if (S.canvas) S.canvas.style.visibility = '';
  S.camera = null; S.canvas = null; S.hover = null; S.drag = null;
}

const API = { mountMap, setFocus, setSignals, destroy, stats, ready: false, webgl: null, version: '20261229a' };
window.World3D = API;

(async () => {
  try { THREE = await import(THREE_URL); }
  catch (e) { console.warn('World3D: three.js could not load; the illustrated fallback will be used.'); THREE = null; }
  API.ready = true; API.webgl = !!THREE && hasWebGL() && !reducedMotion();
  if (S.pending) { const p = S.pending, id = S.mountId; S.pending = null; if (p.canvas.isConnected) { mountMap(p.canvas, p.opts); S.mountId = id; } }
  window.dispatchEvent(new CustomEvent('world3d-ready', { detail: { webgl: API.webgl } }));
})();
