/* Twinky voice lines — tap-to-speak.
   Ported verbatim (logic) from rig.js (the 2D pixel rig), minus the
   canvas/blink/spring parts. Every clip is a genuine Rumi Okubo FGO
   line, paired with its own exact Japanese text in voice-lines.js
   (wiki-canonical, Whisper-timed word units). Random order uses a
   shuffle bag (no immediate repeat); the TEXT always travels with its
   own clip — a random clip never gets a random line.
   The subtitle reveals word-by-word in sync with the audio
   (visibleChars), holds 1.2 s, then fades. The reveal is clock-driven
   so it stays in sync even while muted.
   Exposes window.TwinkyVoice; the 3D viewer (viewer.js) calls
   speakClip() on a tap and tick(now) every frame. */
(function () {
  'use strict';

  var audioCache = {};
  var state = {
    muted: false,
    speakingUntil: 0     // timestamp: subtitle stays up while a clip plays
  };

  // Speak state (clock-driven so the subtitle stays in sync even muted).
  var speak = {
    line: null,       // entry from window.VOICE_LINES
    startedAt: 0,     // performance.now() when the clip started
    audio: null
  };
  var bag = [];            // shuffle bag of VOICE_LINES indices
  var lastPlayed = -1;

  function loadVoice(name) {
    var a = new Audio('assets/voice/' + name);
    a.preload = 'auto';
    a.load();
    audioCache[name] = a;
    return a;
  }

  function preload() {
    lines().forEach(function (l) { loadVoice(l.file); });
  }

  function lines() {
    return (window.VOICE_LINES && window.VOICE_LINES.length)
      ? window.VOICE_LINES
      : [];
  }

  function drawFromBag() {
    var L = lines();
    if (!L.length) return -1;
    if (!bag.length) {
      bag = L.map(function (_, i) { return i; });
      // Fisher-Yates shuffle.
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
      }
      // No immediate repeat across the bag boundary.
      if (bag[bag.length - 1] === lastPlayed && bag.length > 1) {
        var k = Math.floor(Math.random() * (bag.length - 1));
        var t2 = bag[bag.length - 1]; bag[bag.length - 1] = bag[k]; bag[k] = t2;
      }
    }
    return bag.pop();
  }

  // How many characters of line.text are spoken at time t (seconds).
  // The canonical text is revealed proportionally across the Whisper
  // word units: each unit reveals its share of the canonical characters,
  // interpolated linearly inside the unit so the reveal is continuous.
  function visibleChars(line, t) {
    var words = line.words;
    var totalW = 0, i;
    for (i = 0; i < words.length; i++) totalW += words[i].w.length;
    var totalT = line.text.length;
    if (t <= 0 || !totalW) return 0;
    var cum = 0;
    for (i = 0; i < words.length; i++) {
      var w = words[i];
      if (t < w.t0) return Math.round(cum / totalW * totalT);
      if (t <= w.t1) {
        var frac = (t - w.t0) / Math.max(0.001, w.t1 - w.t0);
        return Math.round((cum + frac * w.w.length) / totalW * totalT);
      }
      cum += w.w.length;
    }
    return totalT;
  }

  function setSubtitle(done, todo, fade) {
    var d = document.getElementById('sub-done');
    var td = document.getElementById('sub-todo');
    var sub = document.getElementById('subtitle');
    if (!d || !td || !sub) return;
    if (d.textContent !== done) d.textContent = done;
    if (td.textContent !== todo) td.textContent = todo;
    sub.classList.toggle('fade', !!fade);
    sub.classList.toggle('show', done.length > 0 || todo.length > 0);
  }

  function stopSpeak() {
    if (speak.audio) {
      try { speak.audio.pause(); speak.audio.currentTime = 0; } catch (e) {}
    }
    speak.audio = null;
    speak.line = null;
    state.speakingUntil = 0;
    setSubtitle('', '', false);
  }

  // Play clip `idx` (or draw the next one from the bag when idx is null).
  // A new clip always replaces the old one cleanly: previous audio stops,
  // the reveal resets, the subtitle is rebuilt from the new line.
  function speakClip(idx) {
    var L = lines();
    if (!L.length) return;
    if (idx == null) idx = drawFromBag();
    if (idx < 0 || idx >= L.length) return;
    stopSpeak();
    var line = L[idx];
    lastPlayed = idx;
    speak.line = line;
    var now = performance.now();
    speak.startedAt = now;
    state.speakingUntil = now + line.dur * 1000;
    var a = audioCache[line.file] || loadVoice(line.file);
    speak.audio = a;
    if (!state.muted) {
      try { a.currentTime = 0; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    setSubtitle('', line.text, false);
  }

  // Subtitle reveal + hold + fade. Called every frame by viewer.js.
  function tick(now) {
    if (!speak.line) return;
    var elapsed = (now - speak.startedAt) / 1000;
    if (elapsed > speak.line.dur + 1.8) {
      // Hold finished: clear the line.
      speak.line = null;
      setSubtitle('', '', false);
    } else if (elapsed > speak.line.dur + 1.2) {
      setSubtitle(speak.line.text, '', true);
    } else {
      var n = visibleChars(speak.line, elapsed);
      setSubtitle(speak.line.text.slice(0, n), speak.line.text.slice(n), false);
    }
  }

  function isSpeaking() {
    return performance.now() < state.speakingUntil;
  }

  function setMuted(m) {
    state.muted = !!m;
    var btn = document.getElementById('mute-btn');
    if (btn) {
      var im = btn.querySelector('img');
      if (im) im.setAttribute('src',
        state.muted ? 'assets/speaker-off.png' : 'assets/speaker.png');
    }
    if (state.muted && speak.audio) {
      try { speak.audio.pause(); } catch (e) {}
    }
  }

  function bindMute() {
    var btn = document.getElementById('mute-btn');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setMuted(!state.muted);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindMute);
  } else {
    bindMute();
  }

  window.TwinkyVoice = {
    speakClip: speakClip, stopSpeak: stopSpeak, tick: tick,
    setMuted: setMuted, isMuted: function () { return state.muted; },
    isSpeaking: isSpeaking, preload: preload,
    visibleChars: visibleChars, _speak: speak, _state: state
  };
})();
