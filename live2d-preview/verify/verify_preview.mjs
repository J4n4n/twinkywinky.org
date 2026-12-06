// Verification for live2d-preview: drives the local Chromium over CDP
// (Node's built-in WebSocket — no dependencies).
// Usage: PREVIEW_URL=http://127.0.0.1:8093/ node verify_preview.mjs
// Checks: console errors, failed requests, horizontal overflow, full-body
// fit, idle bob + blink in motion, tap -> subtitle karaoke + voice +
// LIP-SYNC (mouth state from the analyser AND mouth-region pixels on
// screen — the mouth must actually open and close with the audio),
// mouth returns to closed after speech, audioMode is 'analyser'.
// Screenshots land in this dir.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const PORT = 9334;
const URL = process.env.PREVIEW_URL || 'http://127.0.0.1:8093/';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(path) {
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`);
  return res.json();
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) {
        const { res, rej } = this.pending.get(d.id);
        this.pending.delete(d.id);
        d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result);
      } else if (d.method) {
        this.events.push(d);
      }
    };
  }
  call(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.call('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
    return r.result.value;
  }
}

const results = { checks: [] };
function check(name, ok, detail = '') {
  results.checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

async function main() {
  mkdirSync(DIR, { recursive: true });
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/live2d-preview-cdp-profile',
    '--autoplay-policy=no-user-gesture-required', 'about:blank',
  ], { stdio: 'ignore' });
  try {
    let targets = null;
    for (let i = 0; i < 40; i++) {
      await sleep(250);
      try { targets = await getJson('/json/list'); break; } catch { /* retry */ }
    }
    if (!targets) throw new Error('CDP did not come up');
    const page = targets.find((t) => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const cdp = new CDP(ws);
    await cdp.call('Page.enable');
    await cdp.call('Runtime.enable');
    await cdp.call('Network.enable');
    await cdp.call('Log.enable');

    async function setViewport(w, h, dpr, touch) {
      await cdp.call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true });
      await cdp.call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
    }
    async function shot(name) {
      const r = await cdp.call('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(DIR, name), Buffer.from(r.data, 'base64'));
      return join(DIR, name);
    }
    function consoleErrors() {
      return cdp.events.filter((e) =>
        (e.method === 'Runtime.exceptionThrown') ||
        (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
        (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
    }
    function failedRequests() {
      const failed = cdp.events.filter((e) => e.method === 'Network.loadingFailed' && !e.params.canceled);
      const bad = cdp.events.filter((e) => e.method === 'Network.responseReceived' && e.params.response.status >= 400);
      return { failed, bad };
    }
    async function tapAt(cx, cy) {
      await cdp.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 });
      await cdp.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1 });
    }

    // ---------- viewport 1: 390x844 (phone) ----------
    await setViewport(390, 844, 2, true);
    await cdp.call('Page.navigate', { url: URL });
    await sleep(2500);

    const ready = await cdp.eval(`window.__live2d && window.__live2d.ready`);
    check('rig ready', ready === true);

    const overflow = await cdp.eval(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })`);
    check('no horizontal overflow (390)', overflow.sw <= overflow.iw, `scrollWidth=${overflow.sw} innerWidth=${overflow.iw}`);

    const fit = await cdp.eval(`(() => {
      const r = document.getElementById('stage-wrap').getBoundingClientRect();
      return { stageTop: Math.round(r.top), stageBottom: Math.round(r.bottom), vpH: window.innerHeight };
    })()`);
    check('stage fits viewport height (390)', fit.stageBottom <= fit.vpH + 1, `stage ${fit.stageTop}..${fit.stageBottom} of ${fit.vpH}`);
    await shot('01-phone-390-rest.png');

    // ---------- idle motion: bob (two canvas snapshots 700ms apart) ----------
    const bob = await cdp.eval(`(async () => {
      const c = document.getElementById('stage');
      const x = c.getContext('2d');
      const snap = () => x.getImageData(0, 0, 720, 1000).data;
      const a = snap();
      await new Promise(r => setTimeout(r, 700));
      const b = snap();
      let diff = 0, n = 0;
      for (let i = 0; i < a.length; i += 16) {
        n++;
        if (Math.abs(a[i] - b[i]) > 12 || Math.abs(a[i+1] - b[i+1]) > 12 || Math.abs(a[i+2] - b[i+2]) > 12) diff++;
      }
      return { diff, sampled: n };
    })()`);
    check('idle bob moves pixels (700ms apart)', bob.diff > 50, `${bob.diff}/${bob.sampled} sampled px changed`);

    // ---------- blink watch: eye-region darkness over 9s ----------
    const blink = await cdp.eval(`(async () => {
      const c = document.getElementById('stage');
      const x = c.getContext('2d');
      const series = [];
      for (let k = 0; k < 75; k++) {
        let dark = 0;
        for (const [ex, ey, ew, eh] of [[310, 337, 28, 27], [387, 335, 32, 28]]) {
          const d = x.getImageData(ex, ey, ew, eh).data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = (d[i] + d[i+1] + d[i+2]) / 3;
            if (lum < 90) dark++;
          }
        }
        series.push(dark);
        await new Promise(r => setTimeout(r, 120));
      }
      const sorted = [...series].sort((a, b) => a - b);
      const med = sorted[Math.floor(sorted.length / 2)];
      const min = sorted[0];
      return { median: med, min, dip: med - min, n: series.length };
    })()`);
    check('blink visible (eye darkness dips)', blink.dip > 15, `median=${blink.median} min=${blink.min} dip=${blink.dip}`);

    // ---------- tap on the head -> speak + lip-sync ----------
    const headAt = await cdp.eval(`(() => {
      const r = document.getElementById('stage').getBoundingClientRect();
      return { x: Math.round(r.left + (360 / 720) * r.width), y: Math.round(r.top + (335 / 1000) * r.height) };
    })()`);
    await tapAt(headAt.x, headAt.y);
    await sleep(300);

    // Sample mouth state + RMS + mouth-region pixels for 3.5s of speech.
    // Mouth box, canvas coords: source mouth ~(745-855, 425-475) ->
    // canvas x = sx*0.45, y = 200 + sy*0.45 -> (335-385, 391-414).
    const lips = await cdp.eval(`(async () => {
      const c = document.getElementById('stage');
      const x = c.getContext('2d');
      const states = [], rmsMax = [];
      const darkSeries = [];
      let subMid = { done: '', todo: '' };
      let lineMid = '';
      const t0 = performance.now();
      while (performance.now() - t0 < 3500) {
        const L = window.__live2d;
        states.push(L.mouth);
        rmsMax.push(Math.round(L.rms * 1000) / 1000);
        const d = x.getImageData(335, 391, 50, 23).data;
        let dark = 0;
        for (let i = 0; i < d.length; i += 4) {
          const lum = (d[i] + d[i+1] + d[i+2]) / 3;
          if (lum < 90) dark++;
        }
        darkSeries.push(dark);
        // Capture the subtitle mid-speech (~1s in): the karaoke reveal
        // must be showing the line while the clip is still playing.
        if (performance.now() - t0 > 900 && performance.now() - t0 < 1100) {
          subMid = { done: document.getElementById('sub-done').textContent,
                     todo: document.getElementById('sub-todo').textContent };
          lineMid = window.__live2d.line;
        }
        await new Promise(r => setTimeout(r, 100));
      }
      const uniq = [...new Set(states)];
      const maxRms = Math.max(...rmsMax);
      const darkMin = Math.min(...darkSeries), darkMax = Math.max(...darkSeries);
      return { states: uniq, maxRms, darkMin, darkMax, darkSwing: darkMax - darkMin,
               mode: window.__live2d.audioMode, plays: window.__live2d.plays,
               line: lineMid, subMid };
    })()`);
    check('tap plays a voice clip', lips.plays.length > 0, lips.plays.join(', '));
    check('lip-sync uses the analyser path', lips.mode === 'analyser', `audioMode=${lips.mode}`);
    check('analyser hears the audio (RMS > 0.02)', lips.maxRms > 0.02, `maxRms=${lips.maxRms}`);
    check('mouth opens during speech (state 2 seen)', lips.states.includes(2), `states seen: [${lips.states.join(',')}]`);
    check('mouth closes too (state 0 seen)', lips.states.includes(0), `states seen: [${lips.states.join(',')}]`);
    check('mouth pixels actually change on screen', lips.darkSwing > 10, `dark px swing ${lips.darkMin}..${lips.darkMax}`);
    await shot('02-phone-390-speaking.png');

    // Subtitle: karaoke reveal captured mid-speech (the subtitle clears
    // at dur+1.8s, so a post-loop read would be empty by design).
    const sub = lips.subMid;
    check('subtitle shows the spoken line (karaoke, mid-speech)', (sub.done + sub.todo).length > 0 && (sub.done + sub.todo) === lips.line, `done=${JSON.stringify(sub.done)} todo=${JSON.stringify(sub.todo)} line=${JSON.stringify(lips.line)}`);

    // Mouth returns to closed after speech ends.
    await sleep(2500);
    const after = await cdp.eval(`({ mouth: window.__live2d.mouth, speaking: window.__live2d.speaking })`);
    check('mouth closed after speech ends', after.mouth === 0 && after.speaking === false, JSON.stringify(after));
    await shot('03-phone-390-after-speech.png');

    const errs1 = consoleErrors();
    const fr1 = failedRequests();
    check('no console errors (390)', errs1.length === 0, errs1.length ? JSON.stringify(errs1.slice(0, 2)) : '');
    check('no failed requests (390)', fr1.failed.length === 0 && fr1.bad.length === 0,
      `failed=${fr1.failed.length} http>=400=${fr1.bad.length}`);

    // ---------- viewport 2: 437x972 POCO X6 Pro, DPR 2.75 ----------
    await setViewport(437, 972, 2.75, true);
    await cdp.call('Page.navigate', { url: URL });
    await sleep(2500);
    const ov2 = await cdp.eval(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })`);
    check('no horizontal overflow (437)', ov2.sw <= ov2.iw, `scrollWidth=${ov2.sw} innerWidth=${ov2.iw}`);
    const fit2 = await cdp.eval(`(() => {
      const r = document.getElementById('stage-wrap').getBoundingClientRect();
      return { stageBottom: Math.round(r.bottom), vpH: window.innerHeight };
    })()`);
    check('stage fits viewport height (437)', fit2.stageBottom <= fit2.vpH + 1, `stage bottom ${fit2.stageBottom} of ${fit2.vpH}`);
    await shot('04-phone-437-rest.png');

    // Tap on the body (torso) on the POCO viewport — same speak reaction.
    const bodyAt = await cdp.eval(`(() => {
      const r = document.getElementById('stage').getBoundingClientRect();
      return { x: Math.round(r.left + (360 / 720) * r.width), y: Math.round(r.top + (560 / 1000) * r.height) };
    })()`);
    await tapAt(bodyAt.x, bodyAt.y);
    await sleep(500);
    const tap2 = await cdp.eval(`(() => {
      const s = document.getElementById('subtitle');
      return { shown: s.classList.contains('show'),
               text: document.getElementById('sub-done').textContent + document.getElementById('sub-todo').textContent,
               plays: window.__live2d.plays.length, mode: window.__live2d.audioMode };
    })()`);
    check('body tap also speaks (437)', tap2.shown && tap2.text.length > 0, JSON.stringify(tap2.text));
    check('analyser path live on 437 too', tap2.mode === 'analyser', `audioMode=${tap2.mode}`);
    await shot('05-phone-437-speaking.png');

    const errs2 = consoleErrors();
    const fr2 = failedRequests();
    check('no console errors (437)', errs2.length === 0, errs2.length ? JSON.stringify(errs2.slice(0, 2)) : '');
    check('no failed requests (437)', fr2.failed.length === 0 && fr2.bad.length === 0,
      `failed=${fr2.failed.length} http>=400=${fr2.bad.length}`);

    // ---------- desktop 1280x800 (record shot only) ----------
    await setViewport(1280, 800, 1, false);
    await cdp.call('Page.navigate', { url: URL });
    await sleep(2200);
    await shot('06-desktop-1280.png');

    ws.close();
    console.log('\n' + results.checks.filter((c) => !c.ok).length + ' FAILURES / ' + results.checks.length + ' checks');
    if (results.checks.some((c) => !c.ok)) process.exitCode = 1;
  } finally {
    chrome.kill('SIGKILL');
  }
}

main().catch((e) => { console.error('HARNESS ERROR:', e.message); process.exit(1); });
