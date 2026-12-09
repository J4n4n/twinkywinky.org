/* Twinky — 3D character viewer with a living state loop.
   Three.js r170 via the import map in index.html (same version + CDN
   as the proven ~/workspace/twinkywinky-site/index.html template).
   Loads model_0_ht7f.glb (the pink-haired anime girl: static, single
   mesh, no skeleton or animation clips — so there is NO clip logic
   here; idle life comes from OrbitControls auto-rotate, a gentle bob,
   a head-bone glance, and the STATE LOOP below).
   - The renderer is transparent (alpha): the live site's dark pink
     gradient (body background in style.css) shows through, and the
     vignette overlay still sits on top of the canvas.
   - The model is centred by its bounding box (skinned-mesh union,
     template pattern) and fitted to the FREE BAND between the header
     (title + subtitle, now at the TOP) and the bottom chrome, so the
     full body + hint + footer fit above the fold on a phone portrait
     screen (fov 35).
   - STATE LOOP (the profile loop, all of it): the character cycles
     through four states, ~8 s each, forever:
       stand    — standing, looking around (full body, auto-rotate)
       computer — sitting behind the computer (desk + monitor props,
                  legs hidden behind the desk, typing bob)
       closeup  — close on her face, looking right at you
       turntable— slow full rotation, showing the outfit
     Drag rotates (OrbitControls, damping, auto-rotate when the state
     allows it, resumes ~3 s after release). Tap on the model (raycast,
     tap not drag) shows a short playful line in her voice in #subtitle
     at the TOP of the page — the line fits the CURRENT state and her
     personality (bright, cheerful, teasing). There is no voice at all
     (no audio, no mute button).
   - Loading: the hint line reads "Loading…" until the model is in,
     then the canvas fades in (.ready) and the hint text is restored.
     A 90 s load timeout shows a plain "please refresh" message. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

var MODEL_URL = 'model_0_ht7f.glb';
var LOAD_TIMEOUT_MS = 90000;

var stage = document.getElementById('stage');
var hintEl = document.getElementById('tap-hint');
var HINT_TEXT = hintEl ? hintEl.textContent : '';

var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.domElement.style.touchAction = 'none';
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

var scene = new THREE.Scene();
var camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

var controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minPolarAngle = Math.PI * 0.15;
controls.maxPolarAngle = Math.PI * 0.55;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.8;
var resumeT = null;
controls.addEventListener('start', function () {
  controls.autoRotate = false;
  if (resumeT) clearTimeout(resumeT);
});
controls.addEventListener('end', function () {
  resumeT = setTimeout(function () { controls.autoRotate = true; }, 3000);
});

// Lights (same family as the proven template, tuned for the dark stage).
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a5a7a, 1.4));
var sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(2, 3, 2);
scene.add(sun);
var fill = new THREE.DirectionalLight(0xffd9e8, 0.9);
fill.position.set(-2, 2, 2);
scene.add(fill);

var model = null;        // THREE.Group (g.scene)
var modelHeight = 1;     // world units, after fit
var bobBaseY = 0;
var headBone = null;
var headRest = null;     // the Head bone's rest rotation (offsets add to it)
var bobPhase = 0;

// ---------- state loop ----------
// One state per way she lives: standing and looking, sitting behind
// the computer, close up looking at you, and a slow turntable.
// Each state owns its framing, its desk visibility, its auto-rotate,
// its head-glance strength, and its tap lines (in her voice, about
// what she is doing right now).
var STATE_DEFS = [
  {
    name: 'stand', dur: 8000, dist: 1.0, targetY: 0.52,
    desk: false, autoRotate: true, autoRotateSpeed: 0.8, glance: 0.10,
    lines: [
      "Standing here, watching the world go by~",
      "Hmm~? Something up?",
      "Hehe~ hi there!",
      "What~? You called?",
      "Just standing here, looking cute~"
    ]
  },
  {
    name: 'computer', dur: 8000, dist: 0.80, targetY: 0.70,
    desk: true, autoRotate: false, autoRotateSpeed: 0.8, glance: 0.07,
    lines: [
      "One sec, I'm in the middle of something!",
      "Just finishing this~",
      "My computer and me, we're busy~",
      "Shh~ I'm concentrating!",
      "Almost done, I promise~"
    ]
  },
  {
    name: 'closeup', dur: 8000, dist: 0.42, targetY: 0.84,
    desk: false, autoRotate: false, autoRotateSpeed: 0.8, glance: 0.16,
    lines: [
      "You're really close~!",
      "Hi~! I can see you!",
      "What~? Something on my face?",
      "Hehe~ you're staring~"
    ]
  },
  {
    name: 'turntable', dur: 8000, dist: 1.0, targetY: 0.52,
    desk: false, autoRotate: true, autoRotateSpeed: 1.6, glance: 0.06,
    lines: [
      "Like my outfit~?",
      "Spin spin~!",
      "Check out the fit!",
      "Round and round~!"
    ]
  }
];
var stateIdx = 0;            // index into STATE_DEFS
var stateStartedAt = 0;      // performance.now() when the state began
var deskGroup = null;        // THREE.Group: desk + monitor + keyboard
// Camera transition (smooth glide between states, ~1 s of WALL time —
// driven by performance.now(), not by frame dt, so it still finishes
// in 1 s even when the frame rate is very low).
var trans = null;            // {start, fromPos, toPos, fromTg, toTg} or null

function stateDef() { return STATE_DEFS[stateIdx]; }

// Fit the model to the free band between the header and the bottom
// chrome, measured from the live DOM (same idea as rig.js resize()).
// Recentres the model (feet on y = 0, centred on x/z), sets the camera
// distance from the vertical + horizontal fit, and shifts the view so
// the model's centre lands on the free band's centre, not the
// viewport's. Keeps the current azimuth on refit (resize), else front.
// The current state's dist / targetY factors frame her per state
// (closeup pulls the camera in and up to her face; computer frames
// her upper body above the desk).
function fitModel() {
  if (!model) return;
  var st = stateDef();
  var topEl = document.getElementById('top');
  var botEl = document.getElementById('bottom');
  var topH = (topEl ? topEl.offsetHeight : 48) + 8;
  var botH = (botEl ? botEl.offsetHeight : 100) + 8;
  var W = window.innerWidth, H = window.innerHeight;
  var availH = Math.max(200, H - topH - botH);
  var bandCenterY = topH + availH / 2; // px from the top of the viewport

  scene.updateMatrixWorld(true);
  var box = new THREE.Box3();
  var found = false;
  model.traverse(function (o) {
    if (o.isSkinnedMesh) {
      o.skeleton.update();
      o.computeBoundingBox();
      box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));
      found = true;
    }
  });
  if (!found || box.isEmpty()) box.setFromObject(model);
  var size = box.getSize(new THREE.Vector3());
  var center = box.getCenter(new THREE.Vector3());
  // Recentre: feet on y = 0, centred on x/z. (Idempotent: a second fit
  // finds the centre already ~0 and min.y ~0.)
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;
  bobBaseY = model.position.y;
  modelHeight = size.y;
  scene.updateMatrixWorld(true);

  var targetY = size.y * st.targetY; // face height per state
  var tanHalf = Math.tan(camera.fov * Math.PI / 360);
  var aspect = W / H;
  var dV = size.y / (2 * tanHalf * (availH / H));
  var dH = size.x / (2 * tanHalf * aspect * 0.96);
  var dist = Math.max(dV, dH) * 1.04 * st.dist;
  var az = 0;
  try { az = controls.getAzimuthalAngle() || 0; } catch (e) {}
  var dir = new THREE.Vector3(Math.sin(az), 0.18, Math.cos(az)).normalize();
  var target = new THREE.Vector3(0, targetY, 0);
  camera.position.copy(target).addScaledVector(dir, dist);
  // Shift the view so the model's centre lands on the free band's
  // centre: the band sits above the viewport centre (the bottom chrome
  // is taller than the header), so the camera drops by that offset.
  var visH = 2 * dist * tanHalf;
  var shift = ((H / 2 - bandCenterY) / H) * visH;
  camera.position.y -= shift;
  controls.target.copy(target);
  controls.target.y -= shift;
  controls.minDistance = dist * 0.5;
  controls.maxDistance = dist * 2.0;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(W, H);
  controls.update();
}

// Return the camera position + target the current state wants, using
// the same fit math as fitModel but without moving anything (used to
// build the transition endpoints).
function stateCamera() {
  if (!model) return null;
  var st = stateDef();
  var topEl = document.getElementById('top');
  var botEl = document.getElementById('bottom');
  var topH = (topEl ? topEl.offsetHeight : 48) + 8;
  var botH = (botEl ? botEl.offsetHeight : 100) + 8;
  var W = window.innerWidth, H = window.innerHeight;
  var availH = Math.max(200, H - topH - botH);
  var bandCenterY = topH + availH / 2;
  scene.updateMatrixWorld(true);
  var box = new THREE.Box3().setFromObject(model);
  var size = box.getSize(new THREE.Vector3());
  var targetY = size.y * st.targetY;
  var tanHalf = Math.tan(camera.fov * Math.PI / 360);
  var aspect = W / H;
  var dV = size.y / (2 * tanHalf * (availH / H));
  var dH = size.x / (2 * tanHalf * aspect * 0.96);
  var dist = Math.max(dV, dH) * 1.04 * st.dist;
  var az = 0;
  try { az = controls.getAzimuthalAngle() || 0; } catch (e) {}
  var dir = new THREE.Vector3(Math.sin(az), 0.18, Math.cos(az)).normalize();
  var target = new THREE.Vector3(0, targetY, 0);
  var pos = target.clone().addScaledVector(dir, dist);
  var visH = 2 * dist * tanHalf;
  var shift = ((H / 2 - bandCenterY) / H) * visH;
  pos.y -= shift;
  target.y -= shift;
  return { pos: pos, target: target, dist: dist };
}

// Desk + computer for the "computer" state: a front panel (hides her
// legs so she reads as sitting), a desktop slab, a monitor with a
// softly glowing screen, and a keyboard. Built once, shown only in
// the computer state. Sizes are fractions of the model height so it
// scales with any character. The panel top sits just below her belt
// and the monitor stays clear of her body, so the desk frames her
// instead of swallowing her.
function buildDesk() {
  if (deskGroup || !model) return;
  var H = modelHeight;
  var g = new THREE.Group();
  var wood = new THREE.MeshStandardMaterial({ color: 0x3d2b26, roughness: 0.85, metalness: 0.05 });
  var woodTop = new THREE.MeshStandardMaterial({ color: 0x54403a, roughness: 0.7, metalness: 0.05 });
  var dark = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.6, metalness: 0.2 });
  var screen = new THREE.MeshBasicMaterial({ color: 0x9fc8ff });
  // Front panel: ground to just below her belt, hides her legs.
  var panel = new THREE.Mesh(new THREE.BoxGeometry(H * 0.58, H * 0.45, 0.05), wood);
  panel.position.set(0, H * 0.225, H * 0.30);
  g.add(panel);
  // Desktop slab on top of the panel.
  var top = new THREE.Mesh(new THREE.BoxGeometry(H * 0.62, 0.04, H * 0.30), woodTop);
  top.position.set(0, H * 0.46, H * 0.22);
  g.add(top);
  // Monitor: stand + screen, off to her left so her face stays clear.
  var stand = new THREE.Mesh(new THREE.BoxGeometry(0.03, H * 0.10, 0.03), dark);
  stand.position.set(-H * 0.18, H * 0.53, H * 0.20);
  g.add(stand);
  var mon = new THREE.Mesh(new THREE.BoxGeometry(H * 0.20, H * 0.15, 0.025), dark);
  mon.position.set(-H * 0.18, H * 0.655, H * 0.20);
  mon.rotation.y = 0.30;
  g.add(mon);
  var scr = new THREE.Mesh(new THREE.PlaneGeometry(H * 0.175, H * 0.125), screen);
  scr.position.set(-H * 0.18, H * 0.655, H * 0.20 + 0.014);
  scr.rotation.y = 0.30;
  g.add(scr);
  // Keyboard: a thin slab in front of her.
  var kb = new THREE.Mesh(new THREE.BoxGeometry(H * 0.24, 0.015, H * 0.08), dark);
  kb.position.set(H * 0.02, H * 0.485, H * 0.30);
  kb.rotation.y = -0.06;
  g.add(kb);
  g.visible = false;
  scene.add(g);
  deskGroup = g;
}

// Switch to state i (with a smooth ~1 s camera glide). Called by the
// loop timer and once at load.
function applyState(i) {
  stateIdx = ((i % STATE_DEFS.length) + STATE_DEFS.length) % STATE_DEFS.length;
  var st = stateDef();
  stateStartedAt = performance.now();
  if (deskGroup) deskGroup.visible = !!st.desk;
  controls.autoRotate = !!st.autoRotate;
  controls.autoRotateSpeed = st.autoRotateSpeed || 0.8;
  if (resumeT) { clearTimeout(resumeT); resumeT = null; }
  var cam = stateCamera();
  if (cam) {
    trans = {
      start: performance.now(),
      fromPos: camera.position.clone(), toPos: cam.pos,
      fromTg: controls.target.clone(), toTg: cam.target
    };
    controls.enabled = false;
  }
}

// Soft contact shadow under the feet (template pattern, dark tint for
// the dark stage). Created once, after the first fit.
function addGroundShadow() {
  var box = new THREE.Box3().setFromObject(model);
  var size = box.getSize(new THREE.Vector3());
  var cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  var g = cv.getContext('2d');
  var gr = g.createRadialGradient(128, 128, 10, 128, 128, 120);
  gr.addColorStop(0, 'rgba(0,0,0,0.38)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  var ground = new THREE.Mesh(
    new THREE.CircleGeometry(Math.max(0.25, size.x * 0.55), 32),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.002;
  scene.add(ground);
}

// ---------- tap = a line for the CURRENT state (raycast; tap, not drag) ----------
// No voice at all: a tap only writes a short English line into #subtitle
// (at the TOP of the page), where it stays for 4 s and then fades out.
// The line is picked at random (never the same one twice in a row) from
// the current state's lines — each one fits what she is doing right now
// and her personality (bright, cheerful, teasing). A new tap shows a
// new line. Tapping the desk / monitor in the computer state counts too.
var subtitleEl = document.getElementById('subtitle');
var tapTimer = null;
var lastLine = -1;
function showTapLine() {
  if (!subtitleEl) return;
  var lines = stateDef().lines;
  var i;
  do { i = Math.floor(Math.random() * lines.length); } while (i === lastLine && lines.length > 1);
  lastLine = i;
  subtitleEl.textContent = lines[i];
  subtitleEl.classList.remove('fade');
  subtitleEl.classList.add('show');
  if (tapTimer) clearTimeout(tapTimer);
  tapTimer = setTimeout(function () {
    subtitleEl.classList.remove('show');
    subtitleEl.classList.add('fade');
  }, 4000);
}
var ray = new THREE.Raycaster();
var ptr = new THREE.Vector2();
var downX = 0, downY = 0, downT = 0;
renderer.domElement.addEventListener('pointerdown', function (e) {
  downX = e.clientX; downY = e.clientY; downT = performance.now();
});
renderer.domElement.addEventListener('pointerup', function (e) {
  if (!model) return;
  var moved = Math.hypot(e.clientX - downX, e.clientY - downY);
  if (moved > 7 || performance.now() - downT > 400) return; // it was a drag
  var rect = renderer.domElement.getBoundingClientRect();
  ptr.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  ray.setFromCamera(ptr, camera);
  var targets = [model];
  if (deskGroup && deskGroup.visible) targets.push(deskGroup);
  if (ray.intersectObjects(targets, true).length) {
    showTapLine();
  }
});

// ---------- load ----------
if (hintEl) hintEl.textContent = 'Loading…';
var loadDone = false;
var loadTimer = setTimeout(function () {
  if (!loadDone && hintEl) {
    hintEl.textContent = 'Couldn’t load the model — please refresh.';
  }
}, LOAD_TIMEOUT_MS);

var loader = new GLTFLoader();
loader.load(MODEL_URL, function (g) {
  loadDone = true;
  clearTimeout(loadTimer);
  model = g.scene;
  scene.add(model);
  model.traverse(function (o) {
    if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; }
  });
  model.traverse(function (o) {
    if (o.isBone && o.name === 'Head') headBone = o;
  });
  if (headBone) headRest = headBone.rotation.clone();
  fitModel();
  addGroundShadow();
  buildDesk();
  applyState(0);
  renderer.domElement.classList.add('ready');
  if (hintEl) hintEl.textContent = HINT_TEXT;
}, undefined, function (err) {
  loadDone = true;
  clearTimeout(loadTimer);
  if (hintEl) hintEl.textContent = 'Couldn’t load the model — please refresh.';
  console.error('model_0_ht7f.glb failed to load', err);
});

// ---------- resize (debounced, like rig.js) ----------
var resizeTimer = null;
window.addEventListener('resize', function () {
  if (resizeTimer) clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function () {
    if (model) {
      fitModel();
    } else {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }
  }, 120);
});

// Debug handle (harmless in production): lets a test harness read the
// current state and jump to a state. window.__twinky.state() returns
// 'stand' | 'computer' | 'closeup' | 'turntable'. freeze(true) stops
// the auto-advance so a state can be screenshotted reliably.
var loopFrozen = false;
window.__twinky = {
  state: function () { return STATE_DEFS[stateIdx].name; },
  next: function () { applyState(stateIdx + 1); },
  go: function (name) {
    for (var i = 0; i < STATE_DEFS.length; i++) {
      if (STATE_DEFS[i].name === name) { applyState(i); return true; }
    }
    return false;
  },
  freeze: function (on) {
    loopFrozen = !!on;
    if (loopFrozen) stateStartedAt = performance.now();
    return loopFrozen;
  }
};

// ---------- render loop ----------
var clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  var dt = Math.min(clock.getDelta(), 0.05);
  var t = clock.elapsedTime;
  // Advance the state loop on schedule (unless frozen for a test).
  if (model && !loopFrozen && stateStartedAt && performance.now() - stateStartedAt > stateDef().dur) {
    applyState(stateIdx + 1);
  }
  // Smooth camera glide between states (wall-clock, ~1 s).
  if (trans) {
    var tt = Math.min(1, (performance.now() - trans.start) / 1000);
    var k = tt * tt * (3 - 2 * tt); // smoothstep
    camera.position.lerpVectors(trans.fromPos, trans.toPos, k);
    controls.target.lerpVectors(trans.fromTg, trans.toTg, k);
    if (tt >= 1) { trans = null; controls.enabled = true; }
  }
  if (model) {
    var st = stateDef();
    // Gentle idle bob (translate only, never stretch — as in rig.js).
    // In the computer state the bob is smaller and quicker, like typing.
    bobPhase += dt * (st.name === 'computer' ? 2.2 : 1.4);
    var amp = (st.name === 'computer' ? 0.004 : 0.008) * modelHeight;
    model.position.y = bobBaseY + Math.sin(bobPhase) * amp;
    // Subtle head glance, added to the bone's rest rotation.
    if (headBone && headRest) {
      headBone.rotation.y = headRest.y + Math.sin(t * 0.45) * st.glance;
      headBone.rotation.x = headRest.x + Math.sin(t * 0.33 + 1.2) * (st.glance * 0.4);
    }
  }
  controls.update();
  renderer.render(scene, camera);
}
loop();
