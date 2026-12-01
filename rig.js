/* Rigged 2D pixel character — PORT round (pixel-gemini, COMBINED design).
   Character: the COMBINED design (10-pixel-combined-face.jpg) — the
   character Janan chose 2026-12-01, replacing the profile character:
   soft pink hair, two LONG braided twintails to the waist tied with
   BIG BLACK bows at the braid ends (+ black bows at the head sides),
   a single ahoge curl, gold star hairpins, big round violet eyes,
   gentle smile, white oversized cropped hoodie with black checker
   sleeves, black belted shorts, black thigh-high stockings, black
   boots with pink trim, black choker with small pendant.
   Native grid 192x256 @9.375x from the 1792x2400 art, offset (224,32)
   into 1600x1600 @6x, CUT=70, PIVOT=(94,68) (chin/neck junction).
   Layers are rebuilt FROM the combined art (checks/port_build.py):
   head / backhair (long braids + bows + tails, flood-grown from the
   braid tops) / body / arms (hands) / head_closed (fresh smooth ^^
   arches, SAME width as the open eye — NEVER the source's stepped
   dashes) / head_half (blink half-closed) / head_blink (neutral
   blink closed: shallow U, never the happy ^^). Brow zone measures
   0 grey marks. The character is NEVER stretched: transforms are
   rotate/translate only.

   Interactions (round 2):
   - DRAG (mouse + touch) = ROTATE, Live2D-style. The head turns around
     the neck pivot up to +/-10 deg with spring physics and shifts slightly
     in the drag direction; the body counter-shifts a few px opposite the
     turn; the braids swing sideways with lag (their own slower spring).
     A vertical drag adds a small clamped up/down shift. On release
     everything springs back. Only the head rotates: rotating the thin
     pixel structures (braid bows/outlines, sleeve edges, fingers) by
     even 1-3 deg shatters them into fragments in this canvas, so the
     braids and body move by crisp translation instead (verified layer
     by layer). The head is thick enough to rotate cleanly.
   - TAP (no drag) on the character = HE SPEAKS. A real Rumi Okubo FGO
     clip plays and a subtitle line (plain text, NO bubble) below the
     character reveals word-by-word in sync with the audio. Every clip
     is paired with its own exact Japanese text (voice-lines.js).
     While a clip plays he shows the speaking ^^ eyes.

   Canvas 720x1000. Source space is 1600x1600; S=0.45 draws the 1600-wide
   layer exactly 720 wide. The native sprite (192x256) was placed at 6x
   scale, offset (224,32): hair top (native y=7, ahoge) at source y=74
   -> canvas y=266; boots bottom (native y=247) at source y=1514
   -> canvas y=948. Neck pivot (800,440) = native (94,68),
   the chin/neck junction. The stage is full-bleed (no framed card);
   the scene is a luxurious dark pink/navy space: radial spotlight
   from above, a glossy reflective floor under the legs, a 3-depth
   parallax starfield, gold hairlines, a gentle vignette (CSS).

   ROUND 3 LAYOUT: the canvas is position:fixed, inset:0, 100vw x 100dvh.
   W/H are the viewport CSS px; the backing store is W*DPR x H*DPR and
   the frame loop draws in CSS px (setTransform(DPR) each frame). The
   character scale S is computed from the viewport: the sprite's visible
   box is 744 source px wide (native x33-156) and 1446 tall (native
   y7-247, source y74-1520);
   S = min((W*0.96)/744, availableHeight/1446), where availableHeight is
   the viewport minus the header and bottom overlays. The character is
   centred in the free band, so the full body + subtitle + hint + footer
   fit above the fold on 1280x800, 437x972 and 390x844. */
(function () {
  'use strict';

  var W = 0, H = 0, DPR = 1;       // viewport CSS px + backing-store scale
  var S = 0.45, OX = 0, OY = 0;   // character layout (computed in resize())
  // Neck pivot (788,440) = native (94,68): the pivot the RotSprite
  // frames were rotated around (baked into the frames, not used live).
  // (Port round: the combined design's pivot is the chin/neck junction
  // at native (94,68); source position 224+94*6=788, 32+68*6=440.)
  var MAX_HEAD_DEG = 10;              // +/-10 deg head turn
  var MAX_HEAD_RAD = MAX_HEAD_DEG * Math.PI / 180;
  // Layer motion (see frame()): the head rotates; the braids and the body
  // move by translation (rotating thin pixel structures shatters them).
  var DRAG_RAD_PER_PX = MAX_HEAD_RAD / 200; // 200 canvas px of drag = full turn

  var canvas, ctx;
  var img = {};
  var disp = {};           // kept for compatibility; layers draw from img.*
  var flatOk = false;
  var audioCache = {};
  var reflectCv = null;    // offscreen canvas: flipped leg strip, faded
  var reflectH = 0;        // its height in CSS px
  var starCeil = 0;        // fix 5 (port round): stars live only above the
                           // subtitle's top edge - 8px (y < starCeil),
                           // measured from #subtitle in resize(). A star
                           // must never sit across the subtitle text.
  var starFloor = 0;       // fix 7 (round 6): stars also live only BELOW
                           // the top header band (y > starFloor); the #top
                           // overlay's bottom edge + 8px, set in resize().
                           // A star must never sit across the "Twinky"
                           // title text either.

  var state = {
    speakingUntil: 0,     // timestamp: speaking ^^ eyes while a clip plays
    muted: false,
    ready: false,
    dragging: false
  };

  // Fix 7: RotSprite turn frames. The head is pre-rendered at 9 angles
  // (-10,-7.5,-5,-2.5,0,2.5,5,7.5,10 deg) for both eye states, so the
  // turn is a crisp frame swap — never a live rotation, never bilinear.
  // Frame index = round(angleDeg / 2.5) + 4 (index 4 = 0 deg).
  var HEAD_FRAME_SUFFIX = ['m20', 'm15', 'm10', 'm05', '00',
                           'p05', 'p10', 'p15', 'p20'];
  // Fix 7b: speaking mouth shape (0 = closed smile, 1 = half, 2 = open),
  // cycled with the subtitle reveal; only the 0-deg head_closed frame
  // has mouth variants.
  var mouthShape = 0;

  // Spring physics (head), in canvas px / radians. Semi-implicit Euler,
  // slightly underdamped so the turn settles with a soft overshoot.
  var spring = {
    angle: 0, angVel: 0, angTarget: 0,
    dx: 0, dxVel: 0, dxTarget: 0,
    dy: 0, dyVel: 0, dyTarget: 0
  };
  // Braid spring: chases the head angle with a slower, looser spring so
  // the braids swing with lag and overshoot slightly past the head.
  var braid = { angle: 0, vel: 0 };
  var bobPhase = 0;
  var lastT = 0;

  // Blink cycle (round 15, research rules): a real blink has a
  // half-closed frame — open -> half -> closed(U) -> half -> open.
  // Close fast, open slow; the neutral blink uses the shallow U closed
  // eye, NEVER the happy ^ ^ (the idle would read as a permanent grin).
  // Blinking is suppressed while speaking (the ^ ^ eyes are frozen).
  // Phase: 0 open, 1 half-closing, 2 closed, 3 half-opening.
  var blinkAt = 0, blinkPhase = 0, blinkPhaseUntil = 0;

  // Occasional subtle head tilt (idle life, small impulse, spring settles).
  var nextTiltAt = 0;

  // Speak state (clock-driven so the subtitle stays in sync even muted).
  var speak = {
    line: null,       // entry from window.VOICE_LINES
    startedAt: 0,     // performance.now() when the clip started
    audio: null,
    faded: false
  };
  var bag = [];            // shuffle bag of VOICE_LINES indices
  var lastPlayed = -1;

  // Pointer tracking: drag vs tap is decided by movement, not location.
  var ptr = { down: false, sx: 0, sy: 0, t: 0, moved: false };

  // Scene: parallax starfield (3 depths) + glossy floor reflection.
  var stars = [];          // {x,y,size,depth,phase,speed,color}

  function layout() { return { s: S, ox: OX, oy: OY, w: W, h: H }; }

  // Compute the character scale + offset from the live viewport, then
  // rebuild the scene pieces that depend on them. Called at init and
  // on every window resize.
  function resize() {
    var r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    var topEl = document.getElementById('top');
    var botEl = document.getElementById('bottom');
    var topH = (topEl ? topEl.offsetHeight : 48) + 8;
    var botH = (botEl ? botEl.offsetHeight : 100) + 8;
    // Fix 5: the starfield ceiling is the SUBTITLE's top edge - 8px.
    // (Port round: measured from the #subtitle element itself, not from
    // #bottom's height — the round-19 star-in-subtitle flaw happened
    // because botH was measured before the fonts settled, so the band
    // sat too low and a star landed inside the subtitle text.)
    var subEl = document.getElementById('subtitle');
    starCeil = subEl
      ? Math.max(120, subEl.getBoundingClientRect().top - 8)
      : Math.max(120, H - botH);
    // Fix 7 (round 6): the starfield floor is the top overlay's bottom
    // edge + 8px, so none can ever sit across the "Twinky" title.
    starFloor = topH + 8;
    var avail = Math.max(200, H - topH - botH - 24);
    // Round-4 landscape headroom: on landscape viewports reserve 16px
    // more so the legs + reflection + subtitle + hint + footer breathe
    // above the fold. Portrait phones are untouched (no shrink there).
    if (W >= H) avail -= 16;
    // Visible sprite box (port round, combined design): 744 source px
    // wide (native x33-156 -> source x422-1166), 1446 tall (native
    // y7-247 -> source y74-1520). The sprite's top in source px is 74.
    S = Math.min((W * 0.96) / 744, avail / 1446);
    OX = (W - 1600 * S) / 2;
    // OY centres the sprite's VISIBLE box in the free band: the sprite
    // top is at source y74, so subtract it after centring the box.
    OY = topH + (avail - 1446 * S) / 2 - 74 * S;
    buildStars();
    buildReflection();
  }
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

  function loadVoice(name) {
    var a = new Audio('assets/voice/' + name);
    a.preload = 'auto';
    a.load();
    audioCache[name] = a;
    return a;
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
    speak.faded = false;
    state.speakingUntil = now + line.dur * 1000;
    var a = audioCache[line.file] || loadVoice(line.file);
    speak.audio = a;
    if (!state.muted) {
      try { a.currentTime = 0; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    setSubtitle('', line.text, false);
  }

  function inHead(x, y) {
    // Head ellipse from the measured combined head.png bbox
    // (source x 608-974, y 74-446): centre (791,260), radii 183x186.
    var ex = (x - 791) / 183, ey = (y - 260) / 186;
    if (ex * ex + ey * ey <= 1) return true;
    // Braids, from the measured combined backhair.png bbox (native
    // x 33-75 / 114-156, y 40-140 -> source): left braid + bow,
    // right braid + bow.
    if (x >= 422 && x <= 674 && y >= 272 && y <= 872) return true;  // left braid
    if (x >= 908 && x <= 1160 && y >= 272 && y <= 872) return true; // right braid
    return false;
  }
  function inBody(x, y) {
    // Two boxes from the measured combined body.png silhouette:
    // torso core (hoodie, shorts, legs, boots) + arms + hands band.
    if (x >= 620 && x <= 962 && y >= 452 && y <= 1514) return true; // torso core
    if (x >= 422 && x <= 1160 && y >= 698 && y <= 938) return true; // arms + hands
    return false;
  }

  // ---------- scene builders ----------
  function buildStars() {
    // 3 depths: far = small/dim/slow parallax, near = larger/brighter/faster.
    // Fix 8: more stars (94 -> 124), and half of them are biased to the
    // SIDE bands (x in [0, 0.3W] or [0.7W, W]) so the stage feels full
    // at the edges without cluttering the character in the centre.
    var defs = [
      { n: 60, size: 1, depth: 0.25, alpha: 0.45 },
      { n: 40, size: 2, depth: 0.55, alpha: 0.7 },
      { n: 24, size: 3, depth: 1.0, alpha: 0.95 }
    ];
    var colors = ['#ffffff', '#ffd6e8', '#ffe9a8'];
    stars = [];
    defs.forEach(function (d) {
      for (var i = 0; i < d.n; i++) {
        var sx;
        if (Math.random() < 0.5) {
          // Side band: left 30% or right 30% of the viewport.
          sx = Math.random() < 0.5
            ? Math.random() * W * 0.3
            : W * 0.7 + Math.random() * W * 0.3;
        } else {
          sx = Math.random() * W;
        }
        stars.push({
          // Fix 5 + fix 7: y is confined between the top header band
          // (starFloor) and the bottom UI band (starCeil), never over
          // the "Twinky" title or the subtitle / hint / footer.
          x: sx, y: starFloor + Math.random() * Math.max(1, starCeil - starFloor),
          size: d.size, depth: d.depth, alpha: d.alpha,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.9,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
    });
  }

  function buildReflection() {
    // Glossy floor: the boot strip of the source body layer
    // (source y 1400-1520, the lowest 120 source px of the sprite),
    // flipped vertically, fading out downward.
    // Rebuilt on every resize at the live scale; drawn at device
    // resolution so it stays crisp at DPR 2.75.
    if (!img.body || !S) return;
    var rh = Math.max(8, Math.round(120 * S)); // 120 source px tall
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(W * DPR));
    cv.height = Math.max(1, Math.round(rh * DPR));
    var c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.save();
    c.translate(0, cv.height);
    c.scale(1, -1);
    c.drawImage(img.body, 0, 1400, 1600, 120,
      OX * DPR, 0, 1600 * S * DPR, 120 * S * DPR);
    c.restore();
    // Fade mask: full at the top (touching the legs), gone at the bottom.
    c.globalCompositeOperation = 'destination-in';
    var g = c.createLinearGradient(0, 0, 0, cv.height);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, cv.width, cv.height);
    reflectCv = cv;
    reflectH = rh;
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

    // Occasional subtle head tilt: a small spring impulse every 6-10s.
    // Suppressed while the user is dragging (the drag owns the angle).
    if (!state.dragging && now >= nextTiltAt) {
      nextTiltAt = now + 6000 + Math.random() * 4000;
      spring.angVel += (Math.random() < 0.5 ? -1 : 1) * 0.5;
      spring.dxVel += (Math.random() < 0.5 ? -1 : 1) * 15;
    }

    // Blink scheduling (round 15): close fast (60ms to half), hold the
    // U closed eye 100ms, open slower (60ms half). Irregular 2.8-5s gaps.
    // Suppressed while speaking: a blink in progress is cancelled and
    // the next blink is pushed past the end of the line.
    var isSpeaking = now < state.speakingUntil;
    if (isSpeaking) {
      blinkPhase = 0;
      if (blinkAt < now + 400) blinkAt = now + 2800 + Math.random() * 2200;
    } else if (blinkPhase === 0 && now >= blinkAt) {
      blinkPhase = 1;
      blinkPhaseUntil = now + 60;
      blinkAt = now + 2800 + Math.random() * 2200;
    } else if (blinkPhase === 1 && now >= blinkPhaseUntil) {
      blinkPhase = 2;
      blinkPhaseUntil = now + 100;
    } else if (blinkPhase === 2 && now >= blinkPhaseUntil) {
      blinkPhase = 3;
      blinkPhaseUntil = now + 60;
    } else if (blinkPhase === 3 && now >= blinkPhaseUntil) {
      blinkPhase = 0;
    }

    // Head spring integration (semi-implicit Euler, slightly underdamped).
    var k = 180, c = 15;
    spring.angVel += (-k * (spring.angle - spring.angTarget) - c * spring.angVel) * dt;
    spring.angle += spring.angVel * dt;
    spring.dxVel += (-k * (spring.dx - spring.dxTarget) - c * spring.dxVel) * dt;
    spring.dx += spring.dxVel * dt;
    spring.dyVel += (-k * (spring.dy - spring.dyTarget) - c * spring.dyVel) * dt;
    spring.dy += spring.dyVel * dt;
    // Clamp: the head turn reads as a turn, never a wobble.
    spring.angle = Math.max(-MAX_HEAD_RAD, Math.min(MAX_HEAD_RAD, spring.angle));
    spring.dx = Math.max(-14, Math.min(14, spring.dx));
    spring.dy = Math.max(-10, Math.min(12, spring.dy));

    // Braid spring: chases the head angle, slower and looser, so the
    // braids swing with lag and overshoot a touch past the head.
    var bk = 90, bc = 8;
    braid.vel += (-bk * (braid.angle - spring.angle) - bc * braid.vel) * dt;
    braid.angle += braid.vel * dt;
    braid.angle = Math.max(-0.22, Math.min(0.22, braid.angle));

    // Subtitle reveal + hold + fade (clock-driven).
    if (speak.line) {
      var elapsed = (now - speak.startedAt) / 1000;
      if (elapsed > speak.line.dur + 1.8) {
        // Hold finished: clear the line.
        speak.line = null;
        setSubtitle('', '', false);
        mouthShape = 0;
      } else if (elapsed > speak.line.dur + 1.2) {
        setSubtitle(speak.line.text, '', true);
        mouthShape = 0;
      } else {
        var n = visibleChars(speak.line, elapsed);
        setSubtitle(speak.line.text.slice(0, n), speak.line.text.slice(n), false);
        // Mouth (fix 7b): Japanese limited animation — 3 shapes cycled
        // with the subtitle reveal (2 chars per step, closed -> half ->
        // open -> half). Closed once the clip ends (elapsed >= dur).
        mouthShape = (elapsed < speak.line.dur)
          ? [0, 1, 2, 1][Math.floor(n / 2) % 4] : 0;
      }
    } else {
      mouthShape = 0;
    }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);

    var ox = L.ox, oy = L.oy + bobY * S;
    // --- Layer transforms (round-2 fix, fix 7) ---
    // Only the HEAD turns. Rotating the thin pixel structures (braid
    // bows/outlines, sleeve edges, fingers, thigh skin) by even 1-3 deg
    // shatters them into scattered fragments in this canvas — verified
    // layer by layer (see verify/ notes). So the braids and the body move
    // by TRANSLATION instead, which stays pixel-crisp:
    //   head:    pre-rendered RotSprite frames at 9 angles (fix 7) —
    //            a crisp frame swap, never a live rotation.
    //   braids:  lagging sideways shift (braid spring * 45px/rad, ~+/-8px)
    //            — the swing, without rotating the thin tails/bows. Kept
    //            modest on purpose: the bows sit at the braid bottoms
    //            over the waist, and a wider swing drags them across the
    //            shorts/thigh edge as dark fragments.
    //   body+arms: small counter-shift opposite the head turn
    //            (-head * 20px/rad, ~-/+3.5px) — the counter-motion, no rotation.
    // The head's frame is the turn; the translations are the follow-through.
    var bodyShiftX = -spring.angle * 20 + spring.dx * S * 0.5;
    var bodyShiftY = spring.dy * S * 0.5;
    var braidShiftX = braid.angle * 45 + spring.dx * S * 0.8;
    var braidShiftY = spring.dy * S * 0.8;

    // (Fix 7: the head no longer rotates live. The turn is a pre-rendered
    // RotSprite frame, drawn with smoothing OFF at all times — the old
    // bilinear-while-turning softened the head and read as a rigid swivel.
    // The tiny idle sway is sub-frame at 2.5 deg steps, so it is dropped;
    // idle life comes from the bob and the tilt impulses, which move the
    // spring angle and therefore the frame.)

    // Spotlight glow from above, behind the character (drawn first).
    // Fix 8: widened (0.6 -> 0.75 of the viewport's short side) so the
    // stage breathes on desktop, centre slightly stronger to compensate.
    var glowR = Math.min(W, H) * 0.75;
    var glow = ctx.createRadialGradient(W / 2, H * 0.21, 10, W / 2, H * 0.21, glowR);
    glow.addColorStop(0, 'rgba(255, 190, 220, 0.34)');
    glow.addColorStop(0.55, 'rgba(255, 150, 200, 0.13)');
    glow.addColorStop(1, 'rgba(255, 150, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Fix 8: soft warm halo directly behind the character (gold, low
    // alpha) — a luminous backdrop that separates him from the dark
    // stage without adding any UI. Centred on the torso.
    var haloY = oy + 700 * S;
    var haloR = Math.max(200, 430 * S);
    var halo = ctx.createRadialGradient(W / 2, haloY, 10, W / 2, haloY, haloR);
    halo.addColorStop(0, 'rgba(255, 214, 170, 0.20)');
    halo.addColorStop(0.6, 'rgba(255, 190, 200, 0.08)');
    halo.addColorStop(1, 'rgba(255, 190, 200, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(W / 2 - haloR, haloY - haloR, haloR * 2, haloR * 2);

    // Parallax starfield (3 depths). The stars shift against the head
    // turn — near stars move most — which is what sells the 3D space.
    var sec = now / 1000;
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      var sx = st.x - spring.angle * 90 * st.depth;
      var sy = st.y - spring.dy * 0.35 * st.depth;
      // Wrap so a star that drifts off one edge re-enters on the other.
      // Fix 5 + fix 7: the vertical wrap stays BETWEEN the top header
      // band (starFloor) and the bottom UI band (starCeil), so parallax
      // can never carry a star across the title or the subtitle / hint /
      // footer text.
      sx = ((sx % W) + W) % W;
      sy = starFloor + (((sy - starFloor) % (starCeil - starFloor)) + (starCeil - starFloor)) % (starCeil - starFloor);
      var tw = 0.6 + 0.4 * Math.sin(sec * st.speed + st.phase);
      ctx.globalAlpha = st.alpha * tw;
      ctx.fillStyle = st.color;
      ctx.fillRect(Math.round(sx), Math.round(sy), st.size, st.size);
    }
    ctx.globalAlpha = 1;

    // Glossy floor: a soft pink glow under the legs + the mirrored
    // boot strip (subtle, fading). No flat ellipse.
    var feetY = oy + 1520 * S;
    var floorR = Math.max(90, 300 * S);
    var floorGlow = ctx.createRadialGradient(W / 2, feetY + 6, 4, W / 2, feetY + 6, floorR);
    floorGlow.addColorStop(0, 'rgba(255, 120, 180, 0.16)');
    floorGlow.addColorStop(1, 'rgba(255, 120, 180, 0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(W / 2 - floorR, feetY - 14, floorR * 2, 60);
    if (reflectCv) {
      ctx.globalAlpha = 0.22;
      ctx.drawImage(reflectCv, 0, Math.round(feetY), W, reflectH);
      ctx.globalAlpha = 1;
    }

    if (flatOk && (!img.body || !img.head)) {
      // Fallback: flat avatar, still bobs (no blink without layers).
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img.flat, Math.round(ox), Math.round(oy), Math.round(1600 * S), Math.round(1600 * S));
    } else {
      // Draw order (bottom -> top): body, backhair, ARMS, head.
      // The arms sit ABOVE the backhair so the hands render in front of
      // the braid tails, as in the reference. All three lower layers move
      // by pure translation (crisp, nearest-neighbour); only the head
      // rotates, with smoothing while it turns.
      ctx.imageSmoothingEnabled = false;
      // Body: small counter-shift opposite the head turn.
      if (img.body) ctx.drawImage(img.body,
        Math.round(ox + bodyShiftX), Math.round(oy + bodyShiftY),
        Math.round(1600 * S), Math.round(1600 * S));
      // Backhair: lagging sideways swing (translation, no rotation).
      if (img.backhair) ctx.drawImage(img.backhair,
        Math.round(ox + braidShiftX), Math.round(oy + braidShiftY),
        Math.round(1600 * S), Math.round(1600 * S));
      // Arms (hands): same counter-shift as the body, ABOVE the braids.
      if (img.arms) ctx.drawImage(img.arms,
        Math.round(ox + bodyShiftX), Math.round(oy + bodyShiftY),
        Math.round(1600 * S), Math.round(1600 * S));

      // Head: pre-rendered RotSprite frames (fix 7). The turn is baked
      // into the frames (Scale2x + rotate + palette-snap), so the head is
      // drawn with smoothing OFF at all times — no live rotation, no
      // bilinear softening, no rigid-swivel read. The frame is chosen by
      // the spring angle (nearest 2.5 deg step); the head's dx/dy shift
      // still applies as a crisp translation. Only the 0-deg frame swaps
      // in a mouth shape while speaking (Japanese limited animation).
      var headDeg = spring.angle * 180 / Math.PI;
      var fidx = Math.max(-4, Math.min(4, Math.round(headDeg / 2.5))) + 4;
      // Head frame (round 15): speaking shows the happy ^ ^ (frozen,
      // mouth cycles only); a blink shows half -> U -> half; otherwise open.
      var headImg;
      if (isSpeaking) {
        headImg = (img.headClosedFrames && img.headClosedFrames[fidx])
          || img.head_closed || img.head;
        if (fidx === 4) {
          if (mouthShape === 1 && img.mouthHalf) headImg = img.mouthHalf;
          else if (mouthShape === 2 && img.mouthOpen) headImg = img.mouthOpen;
        }
      } else if (blinkPhase === 1 || blinkPhase === 3) {
        headImg = (img.headHalfFrames && img.headHalfFrames[fidx])
          || img.head_half || img.head;
      } else if (blinkPhase === 2) {
        headImg = (img.headBlinkFrames && img.headBlinkFrames[fidx])
          || img.head_blink || img.head;
      } else {
        headImg = (img.headFrames && img.headFrames[fidx]) || img.head;
      }
      if (headImg) ctx.drawImage(headImg,
        Math.round(ox + spring.dx * S), Math.round(oy + spring.dy * S),
        Math.round(1600 * S), Math.round(1600 * S));
    }
  }

  // ---------- pointer handling: drag = rotate, tap = speak ----------
  function canvasPos(e) {
    // The canvas IS the viewport: client coords are canvas CSS px.
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function bindPointer() {
    canvas.addEventListener('pointerdown', function (e) {
      var p = canvasPos(e);
      ptr.down = true; ptr.moved = false;
      ptr.sx = p.x; ptr.sy = p.y; ptr.t = performance.now();
      state.dragging = false;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!ptr.down) return;
      var p = canvasPos(e);
      var dx = p.x - ptr.sx, dy = p.y - ptr.sy;
      if (!ptr.moved && Math.hypot(dx, dy) < 8) return;
      ptr.moved = true;
      state.dragging = true;
      // Horizontal drag turns him; vertical drag adds a small tilt.
      spring.angTarget = Math.max(-MAX_HEAD_RAD, Math.min(MAX_HEAD_RAD, dx * DRAG_RAD_PER_PX));
      spring.dxTarget = Math.max(-14, Math.min(14, dx * 0.05));
      spring.dyTarget = Math.max(-14, Math.min(14, dy * 0.15));
    });
    function endPointer(e) {
      if (!ptr.down) return;
      ptr.down = false;
      var wasDrag = ptr.moved || performance.now() - ptr.t > 600;
      state.dragging = false;
      // Release: everything springs back to center.
      spring.angTarget = 0; spring.dxTarget = 0; spring.dyTarget = 0;
      if (wasDrag) return;
      var p = canvasPos(e);
      var sx = toSrcX(p.x), sy = toSrcY(p.y);
      if (inHead(sx, sy) || inBody(sx, sy)) speakClip(null);
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', function () {
      ptr.down = false; state.dragging = false;
      spring.angTarget = 0; spring.dxTarget = 0; spring.dyTarget = 0;
    });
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
        var im = muteBtn.querySelector('img');
        if (im) im.setAttribute('src',
          state.muted ? 'assets/speaker-off.png' : 'assets/speaker.png');
        if (state.muted && speak.audio) {
          try { speak.audio.pause(); } catch (err) {}
        }
      });
    }

    // Fix 7 (round 15): RotSprite turn frames (9 angles x 4 eye states:
    // open / happy-closed / half / neutral-blink-closed) + the 2 mouth
    // variants (0 deg, happy only). Each frame is a mostly-transparent
    // 1600x1600 PNG (~20KB), so the 38 extra images are ~750KB total.
    var frameLoads = [];
    HEAD_FRAME_SUFFIX.forEach(function (sfx) {
      frameLoads.push(loadImage('assets/head_' + sfx + '.png'));
      frameLoads.push(loadImage('assets/head_' + sfx + '_closed.png'));
      frameLoads.push(loadImage('assets/head_' + sfx + '_half.png'));
      frameLoads.push(loadImage('assets/head_' + sfx + '_blink.png'));
    });
    frameLoads.push(loadImage('assets/head_closed_mouth_half.png'));
    frameLoads.push(loadImage('assets/head_closed_mouth_open.png'));
    Promise.all([
      loadImage('assets/backhair.png'), loadImage('assets/body.png'),
      loadImage('assets/head.png'), loadImage('assets/head_closed.png'),
      loadImage('assets/head_half.png'), loadImage('assets/head_blink.png'),
      loadImage('assets/arms.png'), loadImage('assets/flat.webp')
    ].concat(frameLoads)).then(function (imgs) {
      img.backhair = imgs[0]; img.body = imgs[1]; img.head = imgs[2];
      img.head_closed = imgs[3]; img.head_half = imgs[4];
      img.head_blink = imgs[5]; img.arms = imgs[6];
      img.flat = imgs[7]; flatOk = !!imgs[7];
      img.headFrames = [];
      img.headClosedFrames = [];
      img.headHalfFrames = [];
      img.headBlinkFrames = [];
      for (var i = 0; i < 9; i++) {
        img.headFrames.push(imgs[8 + i * 4]);
        img.headClosedFrames.push(imgs[9 + i * 4]);
        img.headHalfFrames.push(imgs[10 + i * 4]);
        img.headBlinkFrames.push(imgs[11 + i * 4]);
      }
      img.mouthHalf = imgs[44];
      img.mouthOpen = imgs[45];
      // Preload voice clips (gesture-safe playback needs them warm).
      lines().forEach(function (l) { loadVoice(l.file); });
      resize();
      // Port round: the star ceiling is measured from #subtitle's live
      // position — rebuild the stars once the fonts settle, so a late
      // font load can never leave stars sitting on the subtitle text
      // (the round-19 flaw).
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { resize(); });
      }
      blinkAt = performance.now() + 2500;
      nextTiltAt = performance.now() + 6000;
      bindPointer();
      var resizeTimer = null;
      window.addEventListener('resize', function () {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 120);
      });
      state.ready = true;
      requestAnimationFrame(frame);
    });
  }

  window.Rig = {
    init: init, speakClip: speakClip, stopSpeak: stopSpeak,
    visibleChars: visibleChars, _layout: layout,
    // Fix 7 (round 6): debug export for the harness — the mouth shape
    // the rig is drawing RIGHT NOW (0 closed / 1 half / 2 open), so the
    // speak-mid screenshots can be taken while the mouth is actually open.
    _mouth: function () { return mouthShape; },
    // Round 15: blink phase (0 open, 1 half, 2 U-closed, 3 half) + whether
    // the rig is speaking, so the harness can capture a real blink frame.
    _blinkPhase: function () { return blinkPhase; },
    _isSpeaking: function () { return performance.now() < state.speakingUntil; },
    _state: state, _spring: spring, _braid: braid, _speak: speak,
    _lines: lines, _img: img, _disp: disp, MAX_HEAD_RAD: MAX_HEAD_RAD
  };
})();
