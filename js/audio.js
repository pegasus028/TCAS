/* ===========================================================================
   TCAS QUEST — audio.js  (owner A)
   Web Audio only, no files. Music = soft, long, warm pad chords (lo-fi
   "study with me" mood), off by default, starts only after a tap, and dips
   while any speech or <audio>/<video> is playing. Effects = short and soft.
   window.QAudio = { unlock(), music(on), sfx(name), duck(on), playing }
   =========================================================================== */
(function () {
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, musicBus = null, fxBus = null, verb = null;
  var musicOn = false, loopTimer = null, chordIdx = 0, voices = [], duckN = 0, duckPoll = null;
  var MUSIC_VOL = 0.16, DUCK_VOL = 0.04;

  function init() {
    if (ctx || !AC) return ctx;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.4;
      musicBus.connect(lp);
      verb = makeVerb();
      var dry = ctx.createGain(); dry.gain.value = 0.75; lp.connect(dry); dry.connect(master);
      if (verb) { var wet = ctx.createGain(); wet.gain.value = 0.5; lp.connect(verb); verb.connect(wet); wet.connect(master); }
      fxBus = ctx.createGain(); fxBus.gain.value = 0.5; fxBus.connect(master);
    } catch (e) { ctx = null; }
    return ctx;
  }
  function makeVerb() {
    try {
      var len = Math.floor(ctx.sampleRate * 2.6), buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (var c = 0; c < 2; c++) {
        var d = buf.getChannelData(c);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
      }
      var cv = ctx.createConvolver(); cv.buffer = buf; return cv;
    } catch (e) { return null; }
  }
  function unlock() {
    if (!init()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
  }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* Dmaj9 – Bm9 – Gmaj7 – A6sus : warm, unresolved, calm. 9 s each. */
  var CHORDS = [
    [50, 57, 61, 64, 66], [47, 54, 57, 61, 62], [43, 50, 54, 57, 62], [45, 52, 54, 57, 62]
  ];
  var CHORD_SEC = 9;

  function padChord(notes, t) {
    var out = [];
    notes.forEach(function (m, i) {
      [-5, 5].forEach(function (det, k) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = i === 0 ? 'sine' : (k ? 'triangle' : 'sine');
        o.frequency.value = mtof(m + (i === 0 ? -12 : 0));
        o.detune.value = det;
        var peak = (i === 0 ? 0.11 : 0.05) / 2;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 3.2);
        g.gain.setValueAtTime(peak, t + CHORD_SEC - 0.6);
        g.gain.linearRampToValueAtTime(0.0001, t + CHORD_SEC + 3.4);
        o.connect(g); g.connect(musicBus);
        o.start(t); o.stop(t + CHORD_SEC + 3.6);
        out.push(o);
      });
    });
    /* a soft high "glass" note now and then */
    if (Math.random() < 0.6) {
      var o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = 'sine'; o2.frequency.value = mtof(notes[2 + Math.floor(Math.random() * 3)] + 12);
      var s = t + 2 + Math.random() * 4;
      g2.gain.setValueAtTime(0.0001, s); g2.gain.linearRampToValueAtTime(0.018, s + 0.05); g2.gain.exponentialRampToValueAtTime(0.0001, s + 3);
      o2.connect(g2); g2.connect(musicBus); o2.start(s); o2.stop(s + 3.1);
    }
    return out;
  }
  function loop() {
    if (!musicOn || !ctx) return;
    var t = ctx.currentTime + 0.05;
    voices = voices.concat(padChord(CHORDS[chordIdx % CHORDS.length], t));
    if (voices.length > 80) voices = voices.slice(-40);
    chordIdx++;
    loopTimer = setTimeout(loop, CHORD_SEC * 1000);
  }
  function setMusicGain() {
    if (!ctx) return;
    var target = musicOn ? (duckN > 0 ? DUCK_VOL : MUSIC_VOL) : 0;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(target, ctx.currentTime, musicOn ? 0.6 : 0.4);
  }
  function music(on) {
    if (on && !init()) return false;
    if (!ctx) return false;
    if (on === musicOn) return musicOn;
    musicOn = !!on;
    if (musicOn) {
      unlock();
      chordIdx = 0;
      loop();
      startDuckPoll();
    } else {
      clearTimeout(loopTimer);
      var now = ctx.currentTime;
      voices.forEach(function (o) { try { o.stop(now + 1.5); } catch (e) {} });
      voices = [];
      stopDuckPoll();
    }
    setMusicGain();
    return musicOn;
  }

  /* --- ducking: speech synthesis, <audio>/<video> elements, or explicit */
  var playingMedia = [];
  function mediaPlay(e) { var t = e.target; if (t && /^(AUDIO|VIDEO)$/.test(t.tagName) && playingMedia.indexOf(t) < 0) { playingMedia.push(t); refreshDuck(); } }
  function mediaStop(e) { var i = playingMedia.indexOf(e.target); if (i >= 0) { playingMedia.splice(i, 1); refreshDuck(); } }
  document.addEventListener('play', mediaPlay, true);
  document.addEventListener('pause', mediaStop, true);
  document.addEventListener('ended', mediaStop, true);
  var explicitDuck = 0, speaking = false;
  function refreshDuck() {
    duckN = explicitDuck + playingMedia.length + (speaking ? 1 : 0);
    setMusicGain();
  }
  function startDuckPoll() {
    stopDuckPoll();
    duckPoll = setInterval(function () {
      var s = !!(window.speechSynthesis && window.speechSynthesis.speaking);
      if (s !== speaking) { speaking = s; refreshDuck(); }
    }, 400);
  }
  function stopDuckPoll() { if (duckPoll) clearInterval(duckPoll); duckPoll = null; }
  function duck(on) { explicitDuck = Math.max(0, explicitDuck + (on ? 1 : -1)); refreshDuck(); }

  /* ------------------------------------------------------------ effects */
  function tone(freq, start, dur, type, vol, glideTo) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, start);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + Math.min(0.012, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(fxBus);
    o.start(start); o.stop(start + dur + 0.05);
  }
  function noise(start, dur, vol, f0, f1, type) {
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur)), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, start); if (f1) f.frequency.exponentialRampToValueAtTime(f1, start + dur);
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, start); g.gain.linearRampToValueAtTime(vol, start + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f); f.connect(g); g.connect(fxBus); src.start(start); src.stop(start + dur + 0.02);
  }
  var FX = {
    tap: function (t) { tone(880, t, 0.06, 'sine', 0.12, 660); },
    good: function (t) { tone(659.3, t, 0.18, 'triangle', 0.22); tone(830.6, t + 0.09, 0.28, 'triangle', 0.22); tone(987.8, t + 0.18, 0.4, 'sine', 0.16); },
    bad: function (t) { tone(311, t, 0.22, 'triangle', 0.2, 262); tone(233, t + 0.12, 0.32, 'sine', 0.16, 196); },
    star: function (t) { [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { tone(f, t + i * 0.06, 0.35, 'sine', 0.12); }); },
    whoosh: function (t) { noise(t, 0.38, 0.22, 400, 2400, 'bandpass'); },
    snap: function (t) { noise(t, 0.07, 0.4, 2600, 1200, 'highpass'); tone(196, t, 0.12, 'square', 0.06, 98); },
    send: function (t) { tone(520, t, 0.12, 'sine', 0.2, 1040); tone(1040, t + 0.08, 0.1, 'sine', 0.08); },
    stamp: function (t) { tone(110, t, 0.18, 'sine', 0.4, 55); noise(t, 0.09, 0.3, 900, 300, 'lowpass'); },
    card: function (t) { [784, 988, 1175, 1568, 1976].forEach(function (f, i) { tone(f, t + i * 0.05, 0.5, 'triangle', 0.08); }); },
    tick: function (t) { tone(1500, t, 0.03, 'sine', 0.05); },
    flip: function (t) { noise(t, 0.12, 0.18, 1800, 900, 'bandpass'); }
  };
  function sfx(name) {
    if (!init()) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    var f = FX[name] || FX.tap;
    try { f(ctx.currentTime + 0.01); } catch (e) {}
  }

  window.QAudio = {
    unlock: unlock, music: music, sfx: sfx, duck: duck,
    get playing() { return musicOn; },
    get ducked() { return duckN > 0; },
    names: Object.keys(FX)
  };
})();
