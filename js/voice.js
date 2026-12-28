/* ===========================================================================
   voice.js — pre-recorded voice for story lines and lesson steps.
   Sonia (Azure en-GB-SoniaNeural) reads the lessons and her own lines; the crew
   (Ploy, Mint, Fah, Pim) have their own voices. Each clip is v/<fnv1a(text)>.mp3,
   listed in data/voice.js (window.VOICE_INDEX), so a changed sentence never
   plays an old recording. The voice switch sits in the top bar (saved).
   QVoice.say(text) · QVoice.stop() · QVoice.has(text) · QVoice.on([bool])
   =========================================================================== */
(function () {
  var KEY = 'tq.voice';
  var player = null, current = '';
  function fnv(s) {
    var bytes = unescape(encodeURIComponent(String(s)));
    var h = 0x811c9dc5;
    for (var i = 0; i < bytes.length; i++) {
      h ^= bytes.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  function enabled() { try { var v = localStorage.getItem(KEY); return v == null ? true : v === '1'; } catch (e) { return true; } }
  function setEnabled(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} paint(); if (!on) stop(); }
  function has(text) { return !!(text && window.VOICE_INDEX && window.VOICE_INDEX[fnv(text)]); }
  function ensure() {
    if (player) return player;
    player = document.createElement('audio');
    player.preload = 'auto';
    player.setAttribute('aria-hidden', 'true');
    player.style.display = 'none';
    document.body.appendChild(player);
    return player;
  }
  function stop() {
    current = '';
    if (player) { try { player.pause(); player.removeAttribute('src'); player.load(); } catch (e) {} }
    document.documentElement.classList.remove('voice-speaking');
  }
  function say(text, force) {
    if (!text) return false;
    if (!force && !enabled()) return false;
    if (!has(text)) return false;
    var p = ensure();
    var src = 'v/' + fnv(text) + '.mp3';
    current = src;
    try {
      p.pause();
      p.src = src;
      p.currentTime = 0;
      var pr = p.play();
      document.documentElement.classList.add('voice-speaking');
      p.onended = function () { if (current === src) document.documentElement.classList.remove('voice-speaking'); };
      if (pr && pr.catch) pr.catch(function () { document.documentElement.classList.remove('voice-speaking'); });
    } catch (e) { return false; }
    return true;
  }
  function sayWait(text, maxMs) {
    return new Promise(function (res) {
      if (!say(text)) return res(false);
      var done = false, p = player, t0 = Date.now();
      function fin(ev) { if (done) return; if (ev && ev.type === 'pause' && Date.now() - t0 < 400) return; done = true; p.removeEventListener('ended', fin); p.removeEventListener('error', fin); p.removeEventListener('pause', fin); res(true); }
      p.addEventListener('ended', fin); p.addEventListener('error', fin); p.addEventListener('pause', fin);
      setTimeout(fin, maxMs || 15000);
    });
  }
  var btn = null;
  function paint() {
    if (!btn) return;
    var on = enabled();
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = on ? '🗣' : '🔇';
    btn.title = on ? 'Voice on (Sonia and the crew read the story and lessons)' : 'Voice off';
  }
  function mountButton() {
    if (btn && document.body.contains(btn)) return;
    var right = document.querySelector('.tb-right');
    if (!right) return;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tb-btn tb-voice';
    btn.setAttribute('aria-label', 'Voice');
    btn.addEventListener('click', function () { setEnabled(!enabled()); if (window.Q && Q.sfx) Q.sfx('tap'); });
    var music = right.querySelector('[aria-label="Music"]');
    right.insertBefore(btn, music || right.firstChild);
    paint();
  }
  var mo = new MutationObserver(function () { mountButton(); });
  function start() { mountButton(); mo.observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('hashchange', stop);
  window.QVoice = { say: say, sayWait: sayWait, stop: stop, has: has, on: function (v) { if (v == null) return enabled(); setEnabled(!!v); }, hash: fnv };
})();
