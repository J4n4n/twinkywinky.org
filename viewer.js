/* Twinky — 3D character viewer. Replaces the 2D pixel rig (rig.js).
   Three.js r170 via the import map in index.html (same version + CDN
   as the proven ~/workspace/twinkywinky-site/index.html template).
   Loads model_0_ht7f.glb (the pink-haired anime girl: static, single
   mesh, no skeleton or animation clips — so there is NO clip logic
   here; idle life comes from OrbitControls auto-rotate, a gentle bob,
   and no head-bone glance since this model has no bones).
   - The renderer is transparent (alpha): the live site's dark pink
     gradient (body background in style.css) shows through, and the
     vignette overlay still sits on top of the canvas.
   - The model is centred by its bounding box (skinned-mesh union,
     template pattern) and fitted to the FREE BAND between the header
     and the bottom chrome, so the full body + subtitle + hint + footer
     fit above the fold on a phone portrait screen (fov 35).
   - Drag rotates (OrbitControls, damping, auto-rotate when idle,
     resumes ~3 s after release). Tap on the model (raycast, tap not
     drag) shows a short playful line in her voice in #subtitle — there
     is no voice at all (no audio, no mute button).
   - Loading: the hint line reads "Loading…" until the model is in,
     then the canvas fades in (.ready) and the hint text is restored.
     A 30 s load timeout shows a plain "please refresh" message. */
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

// Fit the model to the free band between the header and the bottom
// chrome, measured from the live DOM (same idea as rig.js resize()).
// Recentres the model (feet on y = 0, centred on x/z), sets the camera
// distance from the vertical + horizontal fit, and shifts the view so
// the model's centre lands on the free band's centre, not the
// viewport's. Keeps the current azimuth on refit (resize), else front.
function fitModel() {
  if (!model) return;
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

  var targetY = size.y * 0.52; // look slightly above mid-body (face height)
  var tanHalf = Math.tan(camera.fov * Math.PI / 360);
  var aspect = W / H;
  var dV = size.y / (2 * tanHalf * (availH / H));
  var dH = size.x / (2 * tanHalf * aspect * 0.96);
  var dist = Math.max(dV, dH) * 1.04;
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

// ---------- tap = a playful line in her voice (raycast; tap, not drag) ----------
// No voice at all: a tap only writes a short English line into #subtitle,
// where it stays for 4 s and then fades out. The line is picked at random
// (never the same one twice in a row) from her in-character reactions —
// bright, cheerful, teasing, the way she is. A new tap shows a new line.
var TAP_LINES = [
  "Hey~! That tickles!",
  "Poke poke~!",
  "Hehe~ hi there!",
  "What~? You called?",
  "Careful, I'm ticklish!",
  "You found me~!",
  "Again~? Okay, okay!",
  "Hmm~? Something up?"
];
var subtitleEl = document.getElementById('subtitle');
var tapTimer = null;
var lastLine = -1;
function showTapLine() {
  if (!subtitleEl) return;
  var i;
  do { i = Math.floor(Math.random() * TAP_LINES.length); } while (i === lastLine && TAP_LINES.length > 1);
  lastLine = i;
  subtitleEl.textContent = TAP_LINES[i];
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
  if (ray.intersectObject(model, true).length) {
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

// ---------- render loop ----------
var clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  var dt = Math.min(clock.getDelta(), 0.05);
  var t = clock.elapsedTime;
  if (model) {
    // Gentle idle bob (translate only, never stretch — as in rig.js).
    bobPhase += dt * 1.4;
    model.position.y = bobBaseY + Math.sin(bobPhase) * 0.008 * modelHeight;
    // Subtle head glance, added to the bone's rest rotation.
    if (headBone && headRest) {
      headBone.rotation.y = headRest.y + Math.sin(t * 0.45) * 0.10;
      headBone.rotation.x = headRest.x + Math.sin(t * 0.33 + 1.2) * 0.04;
    }
  }
  controls.update();
  renderer.render(scene, camera);
}
loop();
