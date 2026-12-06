/* Twinky — pixel Live2D-style preview (DEMO, live2d-preview/).
   Layered-sprite rig, NOT a real Live2D Cubism .moc3: Cubism Editor
   is Windows/macOS only (live2d.com system requirements), so no .moc3
   can be built in this Linux VM. The behaviour is Live2D-style all
   the same: layered pixel art, idle in place, blink, and a mouth that
   moves in lip-sync with the real Rumi Okubo voice clips.

   Layers (byte-identical copies of the approved Gemini round-14 art,
   same as the live repo's assets/): body / backhair / head (open eyes)
   / head_closed (happy ^^ eyes) / head_closed_mouth_half /
   head_closed_mouth_open. Speaking = happy eyes + mouth frame driven
   by the audio amplitude (Web Audio AnalyserNode). No drag, no
   turntable — 2D pixel art does not turn. Idle in place only: gentle
   breathing bob (translate only), blink every ~3-5s, an occasional
   subtle head tilt. Tap him -> he speaks (shuffle bag, no immediate
   repeat; the Japanese text always travels with its own clip) and the
   subtitle reveals word-by-word, karaoke-style, like the live site.

   Canvas 720x1000 (portrait, so the full body fits a phone). Source
   space is 1600x1600; S=0.45 draws the 1600-wide layer exactly 720
   wide. Hair top (source y=0) sits at canvas y=200. Legs are cut at
   the source bottom (y=1600 -> canvas y=920); a soft ground shadow
   at y~928 grounds the cut. */
(function () {
  'use strict';

  var W = 720, H = 1000;
  var S_NORMAL = 0.45, OX_NORMAL = 0, OY_NORMAL = 200;
  var PIVOT = { x: 800, y: 515 };

  var canvas, ctx;
  var img = {};
  var flatOk = false;
  var audioCache = {};

  // Web Audio lip-sync graph: <audio> -> MediaElementSource ->
  // Analyser -> Gain (mute) -> destination. If the graph cannot be
  // built (no AudioContext), playback still works through the plain
  // <audio> element and the mouth falls back to the word timings
  // (open inside a word unit, closed between units) — see audioMode.
  var actx = null, analyser = null, gainNode = null, analyserBuf = null;
  var audioMode = 'none'; // 'analyser' | 'timing'

  var state = {
    happyUntil: 0,        // timestamp: happy ^^ eyes (speaking)
    squash: 0,            // 0..1 squash-and-stretch on tap, decays fast
    muted: false,
    ready: false
  };

  // Speak state (clock-driven so the subtitle stays in sync even muted).
  var speak = {
    line: null,           // entry from window.VOICE_LINES
    startedAt: 0,         // performance.now() when the clip started
    audio: null
  };
  var bag = [];            // shuffle bag of VOICE_LINES indices
  var lastPlayed = -1;

  // Lip-sync mouth state: 0 closed, 1 half, 2 open. Smoothed RMS with
  // a 2-frame hysteresis so the mouth never flickers.
  var mouth = { cur: 0, pending: 0, pendingFrames: 0, rms: 0, smooth: 0 };
  var plays = [];          // clip files actually played (verify hook)

  // Spring physics (head), in canvas px / radians.
  var spring = {
    angle: 0, angVel: 0, angTarget: 0,
    dx: 0, dxVel: 0, dxTarget: 0,
    dy: 0, dyVel: 0, dyTarget: 0
  };
  var bobPhase = 0;
  var lastT = 0;

  // Blink cycle.
  var blinkAt = 0, blinkUntil = 0;

  // Occasional subtle head tilt (idle life, small impulse, spring settles).
  var nextTiltAt = 0;

  // Pointer tracking (tap only — no drag).
  var ptr = { down: false, sx: 0, sy: 0, t: 0 };

  function layout() { return { s: S_NORMAL, ox: OX_NORMAL, oy: OY_NORMAL }; }
  function toCanvasX(x) { var L = layout(); return L.ox + x * L.s; }
  function toCanvasY(y) { var L = layout(); return L.oy + y * L.s; }
  function toSrcX(cx) { var L = layout(); return (cx - L.ox) / L.s; }
  function toSrcY(cy) { var L = layout(); return (cy - L.oy) / L.s; }

  function loadImage(src) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }

  function lines() {
    return (window.VOICE_LINES && window.VOICE_LINES.length)
      ? window.VOICE_LINES
      : [];
  }

  function loadVoice(name) {
    var a = new Audio('assets/voice/' + name);
    a.preload = 'auto';
    a.load();
    audioCache[name] = a;
    return a;
  }

  // Build the Web Audio graph for one <audio> element (once per clip).
  // Returns true when the analyser path is live.
  function ensureAudioGraph(a) {
    if (audioMode === 'analyser') return true;
    try {
      if (!actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        actx = new AC();
        analyser = actx.createAnalyser();
        analyser.fftSize = 512;
        analyserBuf = new Uint8Array(analyser.fftSize);
        gainNode = actx.createGain();
        analyser.connect(gainNode);
        gainNode.connect(actx.destination);
      }
      if (actx.state === 'suspended') actx.resume();
      if (!a._srcNode) {
        a._srcNode = actx.createMediaElementSource(a);
        a._srcNode.connect(analyser);
      }
      audioMode = 'analyser';
      return true;
    } catch (e) {
      audioMode = 'timing';
      return false;
    }
  }

  function sampleRms() {
    if (audioMode !== 'analyser' || !analyser) return 0;
    analyser.getByteTimeDomainData(analyserBuf);
    var sum = 0;
    for (var i = 0; i < analyserBuf.length; i++) {
      var v = (analyserBuf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / analyserBuf.length);
  }

  // Mouth from the live amplitude (or from the word timings when the
  // analyser path is unavailable). 0 closed, 1 half, 2 open.
  function mouthTarget() {
    if (!speak.line) return 0;
    if (audioMode === 'analyser') {
      var r = mouth.smooth;
      if (r < 0.05) return 0;
      if (r < 0.14) return 1;
      return 2;
    }
    // Timing fallback: open while inside a word unit, closed between.
    var t = (performance.now() - speak.startedAt) / 1000;
    var words = speak.line.words || [];
    for (var i = 0; i < words.length; i++) {
      if (t >= words[i].t0 && t <= words[i].t1) return 2;
    }
    return 0;
  }

  function updateMouth() {
    var target = mouthTarget();
    if (target === mouth.cur) { mouth.pendingFrames = 0; return; }
    if (target === mouth.pending) {
      mouth.pendingFrames++;
      if (mouth.pendingFrames >= 2) {
        mouth.cur = target;
        mouth.pendingFrames = 0;
      }
    } else {
      mouth.pending = target;
      mouth.pendingFrames = 1;
    }
  }

  function drawFromBag() {
    var L = lines();
    if (!L.length) return -1;
    if (!bag.length) {
      bag = L.map(function (_, i) { return i; });
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
      }
      if (bag[bag.length - 1] === lastPlayed && bag.length > 1) {
        var k = Math.floor(Math.random() * (bag.length - 1));
        var t2 = bag[bag.length - 1]; bag[bag.length - 1] = bag[k]; bag[k] = t2;
      }
    }
    return bag.pop();
  }

  // How many characters of line.text are spoken at time t (seconds).
  // Copied verbatim from the live site's voice.js: the canonical text
  // is revealed proportionally across the Whisper word units.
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
    state.happyUntil = 0;
    mouth.cur = 0;
    mouth.smooth = 0;
    setSubtitle('', '', false);
  }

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
    state.happyUntil = state.speakingUntil; // happy ^^ eyes while speaking
    var a = audioCache[line.file] || loadVoice(line.file);
    speak.audio = a;
    ensureAudioGraph(a);
    if (gainNode) gainNode.gain.value = state.muted ? 0 : 1;
    if (!state.muted) {
      try {
        a.currentTime = 0;
        var p = a.play();
        if (p && p.catch) p.catch(function () {});
        plays.push(line.file);
      } catch (e) {}
    } else {
      plays.push(line.file + ' (muted)');
    }
    setSubtitle('', line.text, false);
  }

  // Subtitle reveal + hold + fade. Clock-driven so it stays in sync
  // even while muted (same as the live site's voice.js tick).
  function subtitleTick(now) {
    if (!speak.line) return;
    var elapsed = (now - speak.startedAt) / 1000;
    if (elapsed > speak.line.dur + 1.8) {
      speak.line = null;
      setSubtitle('', '', false);
    } else if (elapsed > speak.line.dur + 1.2) {
      setSubtitle(speak.line.text, '', true);
    } else {
      var n = visibleChars(speak.line, elapsed);
      setSubtitle(speak.line.text.slice(0, n), speak.line.text.slice(n), false);
    }
  }

  function inHead(x, y) {
    var ex = (x - 800) / 330, ey = (y - 300) / 300;
    if (ex * ex + ey * ey <= 1) return true;
    if (x >= 588 && x <= 703 && y >= 506 && y <= 721) return true;  // left braid
    if (x >= 898 && x <= 1012 && y >= 506 && y <= 721) return true; // right braid
    return false;
  }
  function inBody(x, y) {
    if (x >= 460 && x <= 1140 && y >= 490 && y <= 1448) return true; // torso core
    if (x >= 330 && x <= 1270 && y >= 1050 && y <= 1448) return true; // arms + hips flare
    return false;
  }

  // ---------- the one interaction: tap -> speak ----------
  function onTap(cx, cy) {
    var now = performance.now();
    state.squash = 0.35; // small squash-and-stretch, decays fast
    // Spring impulse: lean toward the touch point.
    var dirx = Math.max(-1, Math.min(1, (cx - toCanvasX(800)) / 200));
    spring.angVel += dirx * 1.2 + (Math.random() - 0.5) * 0.2;
    spring.dxVel += dirx * 40;
    spring.dyVel += -50;
    speakClip(null);
  }

  // ---------- render loop ----------
  function frame(t) {
    requestAnimationFrame(frame);
    if (!state.ready) return;
    var dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016);
    lastT = t;

    var now = performance.now();
    var L = layout();
    var S = L.s;

    // Idle bob: translate only, never stretch. Gentle, small amplitude.
    bobPhase += dt * 1.4;
    var bobAmp = 6; // 1600-space px -> 2.7 canvas px
    var bobY = Math.sin(bobPhase) * bobAmp;
    var sway = Math.sin(bobPhase * 0.65) * 0.012; // tiny head sway, radians

    // Occasional subtle head tilt: a small spring impulse every 6-10s.
    if (now >= nextTiltAt) {
      nextTiltAt = now + 6000 + Math.random() * 4000;
      spring.angVel += (Math.random() < 0.5 ? -1 : 1) * 0.5;
      spring.dxVel += (Math.random() < 0.5 ? -1 : 1) * 15;
    }

    // Blink scheduling.
    if (now >= blinkAt && now >= blinkUntil) {
      blinkUntil = now + 130;
      blinkAt = now + 2800 + Math.random() * 2200;
    }
    var speaking = !!speak.line && now < state.speakingUntil;
    var eyesClosed = speaking || now < blinkUntil || now < state.happyUntil;

    // Lip-sync: sample the analyser, smooth fast-attack / slow-release.
    if (speaking) {
      var r = sampleRms();
      mouth.rms = r;
      mouth.smooth = r > mouth.smooth
        ? mouth.smooth + (r - mouth.smooth) * 0.6
        : mouth.smooth + (r - mouth.smooth) * 0.15;
    } else {
      mouth.rms = 0;
      mouth.smooth = 0;
    }
    updateMouth();

    // Subtitle karaoke reveal.
    subtitleTick(now);

    // Spring integration (semi-implicit Euler, slightly underdamped).
    var k = 180, c = 15;
    spring.angVel += (-k * (spring.angle - spring.angTarget) - c * spring.angVel) * dt;
    spring.angle += spring.angVel * dt;
    spring.dxVel += (-k * (spring.dx - spring.dxTarget) - c * spring.dxVel) * dt;
    spring.dx += spring.dxVel * dt;
    spring.dyVel += (-k * (spring.dy - spring.dyTarget) - c * spring.dyVel) * dt;
    spring.dy += spring.dyVel * dt;
    spring.angle = Math.max(-0.10, Math.min(0.10, spring.angle));
    spring.dx = Math.max(-14, Math.min(14, spring.dx));
    spring.dy = Math.max(-10, Math.min(12, spring.dy));

    // Squash-and-stretch decay.
    state.squash = Math.max(0, state.squash - dt * 2.5);

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);

    // Soft ground shadow (static — does not bob with the sprite).
    ctx.fillStyle = 'rgba(10, 4, 20, 0.30)';
    ctx.beginPath(); ctx.ellipse(360, 928, 170, 12, 0, 0, Math.PI * 2); ctx.fill();

    var ox = L.ox, oy = L.oy + bobY * S;
    var px = ox + PIVOT.x * S, py = oy + PIVOT.y * S; // pivot, canvas px

    if (flatOk && (!img.body || !img.head)) {
      // Fallback: flat avatar, still bobs + blinks via overlay only.
      ctx.drawImage(img.flat, Math.round(ox), Math.round(oy), Math.round(1600 * S), Math.round(1600 * S));
    } else {
      // Body (torso + arms + shorts).
      if (img.body) ctx.drawImage(img.body, Math.round(ox), Math.round(oy), Math.round(1600 * S), Math.round(1600 * S));

      // Head group: rotate + spring + squash around the neck pivot.
      ctx.save();
      ctx.translate(Math.round(px + spring.dx * S), Math.round(py + spring.dy * S));
      ctx.rotate(spring.angle + sway);
      var sq = state.squash;
      if (sq > 0.01) ctx.scale(1 + 0.09 * sq, 1 - 0.10 * sq);
      ctx.translate(-Math.round(px), -Math.round(py));
      // Backhair (head-parented, under the head).
      if (img.backhair) ctx.drawImage(img.backhair, Math.round(ox), Math.round(oy), Math.round(1600 * S), Math.round(1600 * S));
      // Head: speaking -> happy eyes + lip-sync mouth frame;
      // idle blink -> happy eyes, mouth closed; else open eyes.
      var headImg;
      if (speaking) {
        headImg = mouth.cur === 2 ? (img.mouthOpen || img.head_closed)
          : mouth.cur === 1 ? (img.mouthHalf || img.head_closed)
          : img.head_closed;
      } else if (eyesClosed) {
        headImg = img.head_closed || img.head;
      } else {
        headImg = img.head;
      }
      if (headImg) ctx.drawImage(headImg, Math.round(ox), Math.round(oy), Math.round(1600 * S), Math.round(1600 * S));
      ctx.restore();
    }
  }

  // ---------- pointer handling (tap only) ----------
  function canvasPos(e) {
    var r = canvas.getBoundingClientRect();
    var cx = (e.clientX - r.left) * (W / r.width);
    var cy = (e.clientY - r.top) * (H / r.height);
    return { x: cx, y: cy };
  }

  function bindPointer() {
    canvas.addEventListener('pointerdown', function (e) {
      var p = canvasPos(e);
      ptr.down = true;
      ptr.sx = p.x; ptr.sy = p.y; ptr.t = performance.now();
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointerup', function (e) {
      if (!ptr.down) return;
      ptr.down = false;
      var p = canvasPos(e);
      var d = Math.hypot(p.x - ptr.sx, p.y - ptr.sy);
      if (d >= 8 || performance.now() - ptr.t > 600) return; // drag, not a tap
      var sx = toSrcX(p.x), sy = toSrcY(p.y);
      if (inHead(sx, sy) || inBody(sx, sy)) onTap(p.x, p.y);
    });
    canvas.addEventListener('pointercancel', function () { ptr.down = false; });
  }

  // ---------- init ----------
  function init() {
    canvas = document.getElementById('stage');
    if (!canvas) return;
    ctx = canvas.getContext('2d');

    var muteBtn = document.getElementById('mute-btn');
    if (muteBtn) {
      muteBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        state.muted = !state.muted;
        if (gainNode) gainNode.gain.value = state.muted ? 0 : 1;
        if (state.muted && speak.audio) {
          try { speak.audio.pause(); } catch (err) {}
        }
        muteBtn.querySelector('img').setAttribute('src',
          state.muted ? 'assets/speaker-off.png' : 'assets/speaker.png');
      });
    }

    Promise.all([
      loadImage('assets/backhair.png'), loadImage('assets/body.png'),
      loadImage('assets/head.png'), loadImage('assets/head_closed.png'),
      loadImage('assets/head_closed_mouth_half.png'),
      loadImage('assets/head_closed_mouth_open.png'),
      loadImage('assets/flat.webp')
    ]).then(function (imgs) {
      img.backhair = imgs[0]; img.body = imgs[1]; img.head = imgs[2];
      img.head_closed = imgs[3]; img.mouthHalf = imgs[4]; img.mouthOpen = imgs[5];
      img.flat = imgs[6]; flatOk = !!imgs[6];
      // Preload voice clips (gesture-safe playback needs them warm).
      lines().forEach(function (l) { loadVoice(l.file); });
      blinkAt = performance.now() + 2500;
      nextTiltAt = performance.now() + 6000;
      bindPointer();
      state.ready = true;
      requestAnimationFrame(frame);
    });
  }

  window.Rig = {
    init: init, speakClip: speakClip, stopSpeak: stopSpeak,
    _state: state, _spring: spring, _mouth: mouth, _speak: speak
  };
  window.__live2d = {
    get ready() { return state.ready; },
    get speaking() { return !!speak.line && performance.now() < state.speakingUntil; },
    get mouth() { return mouth.cur; },
    get rms() { return mouth.rms; },
    get smooth() { return mouth.smooth; },
    get audioMode() { return audioMode; },
    get line() { return speak.line ? speak.line.text : ''; },
    get plays() { return plays.slice(); }
  };
})();
