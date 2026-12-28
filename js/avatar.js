/* ===========================================================================
   TCAS QUEST — avatar.js  (owner A)
   QAvatar.svg(opts) → SVG string of a Satriwithaya student (all-girls school):
   lavender-white short-sleeve blouse, navy pleated skirt, black belt, long
   dark hair in a ponytail with a ribbon, older-teen proportions (~7.5 heads).
   Locker items are drawn on. opts = {
     wear: [itemId | kind], items: QUEST.locker (to read names), height: px,
     skin: '#e8c3a2', hair: '#1c1512', title: 'aria label', pose: 'stand' }
   Kinds: cup, matcha, camera, headphones, tote, keychain, glasses, bow(+colour),
   plant, watch, sketchbook, sneakers, lamp.
   =========================================================================== */
(function () {
  'use strict';
  var uid = 0;

  var KINDS = [
    ['matcha', /matcha/i], ['cup', /cha.?yen|thai tea|tea|coffee|cup|drink|boba|latte/i],
    ['camera', /camera|film/i], ['headphones', /head.?phone|ear.?phone|headset|earbud/i],
    ['tote', /tote|bag/i], ['keychain', /key.?chain|key.?ring|charm/i], ['glasses', /glasses|specs|spectacle/i],
    ['bow', /bow|ribbon|scrunchie/i], ['plant', /plant|succulent|cactus|monstera/i], ['watch', /watch/i],
    ['sketchbook', /sketch|notebook|journal|planner|book/i], ['sneakers', /sneaker|shoe|trainer/i],
    ['lamp', /lamp|light/i]
  ];
  var SLOT = { cup: 'hand-r', matcha: 'hand-r', camera: 'neck', headphones: 'head', tote: 'shoulder', keychain: 'charm',
    glasses: 'eyes', bow: 'bow', plant: 'side-l', watch: 'wrist', sketchbook: 'hand-l', sneakers: 'feet', lamp: 'side-r' };
  var COLORS = { navy: '#24345f', pink: '#f2a7bf', rose: '#e07a9a', lavender: '#b9a7e8', purple: '#8b6fd6', violet: '#7c3aed',
    gold: '#d4a017', yellow: '#f3c94b', red: '#c8414b', maroon: '#7d2338', blue: '#4f7fd9', sky: '#8cc3f0', teal: '#2a9d8f',
    mint: '#9fdcc5', green: '#5aa36b', black: '#1d1d22', cream: '#f4ead3', white: '#ffffff', silver: '#c9ced6', peach: '#f4b896' };

  function kindOf(item) {
    if (!item) return null;
    if (typeof item === 'string') {
      for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0] === item) return item;
      item = { id: item };
    }
    if (item.kind && SLOT[item.kind]) return item.kind;
    var s = String(item.id || '') + ' ' + String(item.name || '');
    for (var j = 0; j < KINDS.length; j++) if (KINDS[j][1].test(s)) return KINDS[j][0];
    return null;
  }
  function colourOf(item, fallback) {
    if (!item) return fallback;
    if (item.color && /^#/.test(item.color)) return item.color;
    var s = (String(item.id || '') + ' ' + String(item.name || '') + ' ' + String(item.color || '')).toLowerCase();
    var keys = Object.keys(COLORS);
    for (var i = 0; i < keys.length; i++) if (s.indexOf(keys[i]) >= 0) return COLORS[keys[i]];
    return fallback;
  }
  function slotOf(item) { var k = kindOf(item); return k ? SLOT[k] : null; }

  function svg(opts) {
    opts = opts || {};
    var id = 'av' + (++uid);
    var skin = opts.skin || '#e9c4a3', skinS = opts.skinShade || '#d6a684', hair = opts.hair || '#1d1512';
    var list = (opts.items || (window.QUEST && window.QUEST.locker) || []);
    var byId = {};
    list.forEach(function (x) { if (x && x.id) byId[x.id] = x; });
    var worn = {};
    (opts.wear || []).forEach(function (w) {
      var item = typeof w === 'string' ? (byId[w] || w) : w;
      var k = kindOf(item);
      if (k) worn[k] = typeof item === 'string' ? { id: item } : item;
    });
    if (worn.matcha) { worn.cup = worn.matcha; worn.cup._matcha = 1; }
    var bowCol = worn.bow ? colourOf(worn.bow, '#24345f') : '#ffffff';
    var h = opts.height || 320, w = Math.round(h * 260 / 560);
    var p = [];
    p.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 560" width="' + w + '" height="' + h + '" role="img" aria-label="' + (opts.title || 'Your avatar: a Satriwithaya student') + '" class="qavatar">');
    p.push('<defs>' +
      '<linearGradient id="' + id + 'bl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e4e0f3"/><stop offset=".45" stop-color="#f7f6fd"/><stop offset="1" stop-color="#dcd7ef"/></linearGradient>' +
      '<linearGradient id="' + id + 'sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3866"/><stop offset="1" stop-color="#18213f"/></linearGradient>' +
      '<linearGradient id="' + id + 'hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a2a22"/><stop offset=".5" stop-color="' + hair + '"/><stop offset="1" stop-color="#0c0908"/></linearGradient>' +
      '<linearGradient id="' + id + 'lg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + skinS + '"/><stop offset=".5" stop-color="' + skin + '"/><stop offset="1" stop-color="' + skinS + '"/></linearGradient>' +
      '<radialGradient id="' + id + 'fc" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="' + skin + '"/><stop offset="1" stop-color="' + skinS + '"/></radialGradient>' +
      '<radialGradient id="' + id + 'gl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe7a3" stop-opacity=".9"/><stop offset="1" stop-color="#ffe7a3" stop-opacity="0"/></radialGradient>' +
      '</defs>');
    /* ground shadow */
    p.push('<ellipse cx="130" cy="542" rx="62" ry="9" fill="#000" opacity=".18"/>');

    /* side items behind */
    if (worn.lamp) p.push(lamp(id));
    if (worn.plant) p.push(plant());

    /* ponytail (behind) */
    p.push('<path d="M150 34 C176 40 180 78 172 112 C166 140 170 170 160 198 C156 208 150 206 151 196 C156 166 150 138 152 112 C154 86 150 60 142 44 Z" fill="url(#' + id + 'hr)"/>');
    /* back hair mass */
    p.push('<path d="M100 54 C98 22 118 12 132 12 C152 12 166 26 164 56 C164 74 160 92 156 100 L104 100 C100 90 100 72 100 54 Z" fill="' + hair + '"/>');

    /* tote strap + bag behind right arm */
    if (worn.tote) p.push(tote(worn.tote));

    /* legs */
    p.push('<path d="M104 370 C103 400 103 420 106 444 C108 470 108 496 110 520 L124 520 C124 498 126 474 127 450 C128 424 129 396 129 370 Z" fill="url(#' + id + 'lg)"/>');
    p.push('<path d="M131 370 C131 396 132 424 133 450 C134 474 136 498 136 520 L150 520 C152 496 152 470 154 444 C157 420 157 400 156 370 Z" fill="url(#' + id + 'lg)"/>');
    /* socks */
    p.push('<path d="M109 500 L125 500 L125 524 L109 524 Z M135 500 L151 500 L151 524 L135 524 Z" fill="#f7f7f5"/>');
    p.push('<path d="M109 503 L125 503 M135 503 L151 503" stroke="#e2e2de" stroke-width="2"/>');
    /* shoes */
    if (worn.sneakers) {
      p.push('<path d="M104 522 C104 516 110 514 116 516 L126 518 C128 528 128 534 126 538 L98 538 C95 532 98 526 104 522 Z" fill="#fbfbfb" stroke="#c9ccd3" stroke-width="1.5"/>');
      p.push('<path d="M134 518 L144 516 C150 514 156 516 156 522 C162 526 165 532 162 538 L134 538 C132 534 132 528 134 518 Z" fill="#fbfbfb" stroke="#c9ccd3" stroke-width="1.5"/>');
      p.push('<path d="M98 534 L127 534 M133 534 L163 534" stroke="' + colourOf(worn.sneakers, '#d4a017') + '" stroke-width="3"/>');
      p.push('<path d="M112 521 L120 524 M110 525 L119 528 M140 524 L148 521 M141 528 L150 525" stroke="#c9ccd3" stroke-width="1.4"/>');
    } else {
      p.push('<path d="M106 522 C106 518 112 517 118 518 L126 519 C127 528 127 533 126 537 L101 537 C99 531 101 525 106 522 Z" fill="#141416"/>');
      p.push('<path d="M134 519 L142 518 C148 517 154 518 154 522 C159 525 161 531 159 537 L134 537 C133 533 133 528 134 519 Z" fill="#141416"/>');
      p.push('<path d="M104 524 C108 522 114 521 120 522 M140 522 C146 521 152 522 156 524" stroke="#3a3a40" stroke-width="1.5" fill="none"/>');
    }

    /* skirt: navy, pleated, knee length */
    p.push('<path d="M100 240 L160 240 L190 386 C162 395 98 395 70 386 Z" fill="url(#' + id + 'sk)"/>');
    var pleats = [82, 94, 106, 118, 130, 142, 154, 166, 178];
    pleats.forEach(function (x, i) {
      var top = 104 + (x - 82) * 0.54;
      p.push('<path d="M' + top.toFixed(1) + ' 246 L' + x + ' 390" stroke="#121a33" stroke-width="' + (i % 2 ? 1.2 : 2) + '" opacity=".8"/>');
      if (i % 2 === 0) p.push('<path d="M' + (top + 3).toFixed(1) + ' 248 L' + (x + 4) + ' 389" stroke="#3a4a7e" stroke-width="1" opacity=".5"/>');
    });
    p.push('<path d="M70 386 C98 395 162 395 190 386" stroke="#121a33" stroke-width="2" fill="none"/>');

    /* torso: blouse */
    p.push('<path d="M98 112 C108 106 118 104 130 104 C142 104 152 106 162 112 C170 116 172 124 170 136 L164 176 C162 200 160 222 160 242 L100 242 C100 222 98 200 96 176 L90 136 C88 124 90 116 98 112 Z" fill="url(#' + id + 'bl)" stroke="#cbc5e2" stroke-width="1.2"/>');
    /* blouse folds + tuck */
    p.push('<path d="M106 228 C112 236 120 238 128 236 M134 236 C142 238 150 236 156 228" stroke="#cfc9e5" stroke-width="1.4" fill="none"/>');
    p.push('<path d="M112 150 C114 170 112 196 110 214 M150 150 C148 170 150 196 152 214" stroke="#dcd7ee" stroke-width="1.4" fill="none"/>');
    /* placket + buttons */
    p.push('<path d="M130 118 L130 238" stroke="#d3cde8" stroke-width="1.6"/>');
    [140, 168, 196, 222].forEach(function (y) { p.push('<circle cx="130" cy="' + y + '" r="2" fill="#ffffff" stroke="#bdb6d8" stroke-width=".8"/>'); });
    /* neck */
    p.push('<path d="M120 88 L120 108 C124 114 136 114 140 108 L140 88 Z" fill="' + skinS + '"/>');
    /* collar */
    p.push('<path d="M117 104 L130 122 L143 104 L150 110 L139 134 L130 122 L121 134 L110 110 Z" fill="#fbfaff" stroke="#c7c0e0" stroke-width="1.2" stroke-linejoin="round"/>');
    /* school pin */
    p.push('<g transform="translate(149 140)"><path d="M0 -6 L5 -2 L3.5 5 L-3.5 5 L-5 -2 Z" fill="#24345f" stroke="#d4a017" stroke-width="1.2"/><circle cx="0" cy="0" r="1.6" fill="#d4a017"/></g>');
    /* belt */
    p.push('<rect x="99" y="236" width="62" height="10" rx="2" fill="#121214"/>');
    p.push('<rect x="122" y="235" width="16" height="12" rx="2" fill="none" stroke="#c8ccd4" stroke-width="2.2"/>');
    p.push('<path d="M130 236 L130 246" stroke="#c8ccd4" stroke-width="1.6"/>');

    if (worn.keychain) p.push(keychain(worn.keychain));

    /* left arm (viewer's left) */
    p.push('<path d="M92 120 C82 126 78 146 78 168 L80 172 L100 172 L100 150 Z" fill="url(#' + id + 'bl)" stroke="#cbc5e2" stroke-width="1.2"/>');
    p.push('<path d="M80 170 C78 200 80 236 82 262 C84 280 84 292 86 304 L96 304 C96 292 98 278 98 262 C98 234 100 200 99 170 Z" fill="url(#' + id + 'lg)"/>');
    p.push('<path d="M85 302 C82 312 84 324 90 328 C96 330 100 322 98 312 L96 302 Z" fill="' + skin + '"/>');
    /* right arm */
    p.push('<path d="M168 120 C178 126 182 146 182 168 L180 172 L160 172 L160 150 Z" fill="url(#' + id + 'bl)" stroke="#cbc5e2" stroke-width="1.2"/>');
    p.push('<path d="M180 170 C182 200 180 236 178 262 C176 280 176 292 174 304 L164 304 C164 292 162 278 162 262 C162 234 160 200 161 170 Z" fill="url(#' + id + 'lg)"/>');
    p.push('<path d="M175 302 C178 312 176 324 170 328 C164 330 160 322 162 312 L164 302 Z" fill="' + skin + '"/>');
    /* sleeve hems */
    p.push('<path d="M79 170 L100 170 M160 170 L181 170" stroke="#c3bcdc" stroke-width="2"/>');

    if (worn.watch) p.push('<g><rect x="83" y="290" width="16" height="7" rx="2" fill="' + colourOf(worn.watch, '#2a2a30') + '"/><rect x="86" y="288" width="10" height="11" rx="3" fill="#f2efe6" stroke="#8d8f96" stroke-width="1.4"/><path d="M91 291 L91 294 L93 295" stroke="#333" stroke-width="1" fill="none"/></g>');
    if (worn.sketchbook) p.push(sketchbook(worn.sketchbook));
    if (worn.cup) p.push(cup(worn.cup));
    if (worn.camera) p.push(camera());

    /* head: ears, face */
    p.push('<ellipse cx="104" cy="64" rx="5" ry="8" fill="' + skinS + '"/><ellipse cx="156" cy="64" rx="5" ry="8" fill="' + skinS + '"/>');
    p.push('<path d="M106 50 C106 30 118 22 130 22 C142 22 154 30 154 50 C154 68 150 80 142 88 C137 93 134 95 130 95 C126 95 123 93 118 88 C110 80 106 68 106 50 Z" fill="url(#' + id + 'fc)"/>');
    /* brows, eyes, nose, lips, blush */
    p.push('<path d="M112 50 C116 47 122 47 126 49 M134 49 C138 47 144 47 148 50" stroke="#2a1d17" stroke-width="2.2" stroke-linecap="round" fill="none"/>');
    p.push('<path d="M113 60 C116 56 123 56 126 60 C123 63 116 63 113 60 Z M134 60 C137 56 144 56 147 60 C144 63 137 63 134 60 Z" fill="#fff"/>');
    p.push('<circle cx="119.5" cy="59.6" r="3.2" fill="#2b1d16"/><circle cx="140.5" cy="59.6" r="3.2" fill="#2b1d16"/>');
    p.push('<circle cx="120.6" cy="58.6" r="1" fill="#fff"/><circle cx="141.6" cy="58.6" r="1" fill="#fff"/>');
    p.push('<path d="M112.5 59.5 C116 55 123 55 126.5 59.5 M133.5 59.5 C137 55 144 55 147.5 59.5" stroke="#1b120e" stroke-width="1.6" fill="none" stroke-linecap="round"/>');
    p.push('<path d="M130 64 C129 70 127 73 128 75 C129 76 131 76 132.5 75.4" stroke="' + skinS + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>');
    p.push('<path d="M123 82 C127 85 133 85 137 82 C134 86.5 126 86.5 123 82 Z" fill="#c9767a"/>');
    p.push('<path d="M123 82 C127 80.6 133 80.6 137 82" stroke="#b25e63" stroke-width="1" fill="none"/>');
    p.push('<ellipse cx="114" cy="72" rx="6" ry="3.4" fill="#f09a9a" opacity=".22"/><ellipse cx="146" cy="72" rx="6" ry="3.4" fill="#f09a9a" opacity=".22"/>');

    if (worn.glasses) p.push('<g fill="none" stroke="' + colourOf(worn.glasses, '#2b2b33') + '" stroke-width="1.8"><rect x="110" y="53" width="18" height="13" rx="5"/><rect x="132" y="53" width="18" height="13" rx="5"/><path d="M128 58 C129.5 56.5 130.5 56.5 132 58 M110 57 L105 55 M150 57 L155 55"/></g><path d="M112 56 L117 55" stroke="#fff" stroke-width="1" opacity=".7"/>');

    /* front hair: side-swept fringe, framing strands */
    p.push('<path d="M104 58 C100 30 114 16 132 16 C150 16 162 30 157 58 C154 46 148 38 140 34 C130 44 116 48 108 50 C106 52 105 55 104 58 Z" fill="url(#' + id + 'hr)"/>');
    p.push('<path d="M104 56 C102 70 103 86 108 96 C109 84 108 70 108 58 Z M157 56 C159 70 158 84 154 94 C152 82 153 70 153 58 Z" fill="' + hair + '"/>');
    p.push('<path d="M118 22 C126 26 134 32 140 34 M126 18 C136 22 146 28 150 36" stroke="#4a362c" stroke-width="1.2" fill="none" opacity=".6"/>');
    /* hair tie + ribbon at the back-top */
    p.push('<g transform="translate(156 32) rotate(18)">' +
      '<path d="M0 0 C-12 -10 -16 2 -12 6 C-8 9 -3 5 0 0 Z" fill="' + bowCol + '" stroke="#b9b3cc" stroke-width="1"/>' +
      '<path d="M0 0 C10 -12 17 0 13 5 C9 9 3 5 0 0 Z" fill="' + bowCol + '" stroke="#b9b3cc" stroke-width="1"/>' +
      '<path d="M-1 1 L-6 16 L-2 14 L0 18 L1 2 Z M1 1 L7 15 L3 14 L2 18 Z" fill="' + bowCol + '" stroke="#b9b3cc" stroke-width=".8"/>' +
      '<circle cx="0" cy="0.5" r="3" fill="' + bowCol + '" stroke="#b9b3cc" stroke-width="1"/></g>');

    if (worn.headphones) p.push(headphones(worn.headphones));

    p.push('</svg>');
    return p.join('');
  }

  function cup(item) {
    var tea = item._matcha || /matcha/i.test(item.name || item.id || '') ? '#8fbf6a' : '#e8893a';
    return '<g transform="translate(158 262)">' +
      '<path d="M6 34 L28 34 L25 80 L9 80 Z" fill="#fff" fill-opacity=".55" stroke="#cfd6de" stroke-width="1.4"/>' +
      '<path d="M7.2 46 L26.8 46 L25 80 L9 80 Z" fill="' + tea + '"/>' +
      '<path d="M7 40 L27 40 L26.8 47 L7.2 47 Z" fill="#fbf3e6"/>' +
      '<path d="M5 34 C8 24 26 24 29 34 Z" fill="#fff" fill-opacity=".7" stroke="#cfd6de" stroke-width="1.2"/>' +
      '<path d="M19 30 L24 4" stroke="#f5f5f5" stroke-width="3.4" stroke-linecap="round"/><path d="M19 30 L24 4" stroke="#d4a017" stroke-width="1" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M10 52 L12 76" stroke="#fff" stroke-width="1.6" opacity=".5"/></g>' +
      '<path d="M163 312 C168 304 178 304 178 314 C178 322 170 326 164 322 Z" fill="#e9c4a3"/>';
  }
  function camera() {
    return '<path d="M114 106 C110 140 116 168 122 182 M146 106 C150 140 144 168 138 182" stroke="#3a2a22" stroke-width="2.4" fill="none"/>' +
      '<g transform="translate(110 178)"><rect x="0" y="0" width="40" height="26" rx="4" fill="#26272c"/><rect x="0" y="0" width="40" height="8" rx="3" fill="#c9ccd3"/>' +
      '<circle cx="20" cy="15" r="9" fill="#111" stroke="#9aa0aa" stroke-width="2"/><circle cx="20" cy="15" r="4" fill="#3d4a66"/><circle cx="18" cy="13" r="1.4" fill="#fff" opacity=".7"/>' +
      '<rect x="30" y="2" width="6" height="4" rx="1" fill="#e8e8e8"/></g>';
  }
  function headphones(item) {
    var c = colourOf(item, '#f1eee8');
    return '<path d="M102 62 C98 18 162 18 158 62" stroke="#2b2b33" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M102 62 C98 18 162 18 158 62" stroke="' + c + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<rect x="94" y="54" width="14" height="22" rx="6" fill="' + c + '" stroke="#8d8f96" stroke-width="1.2"/>' +
      '<rect x="152" y="54" width="14" height="22" rx="6" fill="' + c + '" stroke="#8d8f96" stroke-width="1.2"/>';
  }
  function tote(item) {
    var c = colourOf(item, '#efe6d2');
    return '<path d="M166 114 C178 150 188 190 194 226" stroke="#b9ad92" stroke-width="4" fill="none"/>' +
      '<path d="M158 120 C170 156 178 192 182 226" stroke="#b9ad92" stroke-width="4" fill="none"/>' +
      '<path d="M174 222 L214 222 L220 292 L170 292 Z" fill="' + c + '" stroke="#b9ad92" stroke-width="1.4"/>' +
      '<circle cx="195" cy="254" r="11" fill="none" stroke="#7c3aed" stroke-width="2"/><path d="M188 254 L202 254 M195 247 L195 261" stroke="#d4a017" stroke-width="2"/>';
  }
  function keychain(item) {
    var c = colourOf(item, '#f2a7bf');
    return '<path d="M106 246 L106 258" stroke="#c8ccd4" stroke-width="1.6"/><circle cx="106" cy="260" r="3" fill="none" stroke="#c8ccd4" stroke-width="1.4"/>' +
      '<g transform="translate(106 270)"><circle cx="-4" cy="-4" r="3" fill="' + c + '"/><circle cx="4" cy="-4" r="3" fill="' + c + '"/><circle cx="0" cy="2" r="6.5" fill="' + c + '"/><circle cx="-2" cy="1" r="1" fill="#333"/><circle cx="2" cy="1" r="1" fill="#333"/></g>';
  }
  function sketchbook(item) {
    var c = colourOf(item, '#7c3aed');
    return '<g transform="translate(58 236) rotate(-6)"><rect x="0" y="0" width="34" height="46" rx="3" fill="' + c + '"/><rect x="3" y="3" width="28" height="40" rx="2" fill="none" stroke="#fff" stroke-opacity=".35"/>' +
      '<path d="M0 4 L-3 4 M0 12 L-3 12 M0 20 L-3 20 M0 28 L-3 28 M0 36 L-3 36" stroke="#c8ccd4" stroke-width="2"/><path d="M9 16 L25 16 M9 22 L21 22" stroke="#fff" stroke-width="2" opacity=".6"/></g>' +
      '<path d="M80 248 C88 246 96 250 98 258 L96 270 C90 268 84 264 80 258 Z" fill="#e9c4a3"/>';
  }
  function plant() {
    return '<g transform="translate(14 452)"><path d="M6 52 L44 52 L40 88 L10 88 Z" fill="#c76f4a"/><rect x="3" y="46" width="44" height="9" rx="2" fill="#d98560"/>' +
      '<path d="M25 47 C12 30 6 14 12 4 C20 14 26 30 25 47 Z" fill="#4f8f5e"/><path d="M25 47 C34 28 44 18 52 18 C48 32 38 42 25 47 Z" fill="#5fa66e"/>' +
      '<path d="M25 47 C18 38 4 34 -2 36 C4 44 14 48 25 47 Z" fill="#3f7a4e"/><path d="M25 47 C26 30 30 16 36 10 C36 24 32 38 25 47 Z" fill="#6bb47a"/></g>';
  }
  function lamp(id) {
    return '<g transform="translate(196 420)"><ellipse cx="22" cy="20" rx="40" ry="34" fill="url(#' + id + 'gl)"/>' +
      '<path d="M4 30 L26 4 L44 18 L22 38 Z" fill="#d4a017"/><path d="M8 32 L22 38" stroke="#fff3c4" stroke-width="3"/>' +
      '<path d="M30 14 L40 70 L22 112" stroke="#2b2b33" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="22" cy="116" rx="18" ry="5" fill="#2b2b33"/><circle cx="40" cy="70" r="3.4" fill="#d4a017"/></g>';
  }

  window.QAvatar = { svg: svg, kind: kindOf, slot: slotOf, kinds: KINDS.map(function (k) { return k[0]; }) };
})();
