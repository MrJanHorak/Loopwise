// Takes the README screenshots with headless Chrome or Edge, driven over the DevTools protocol (no extra packages).
//
//   npm run dev -- --port 5183        (in another terminal)
//   node scripts/screenshots.mjs [http://localhost:5183]
//
// Each shot starts from a fresh browser profile and clicks through the real UI, so it never touches your saved project.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const APP = process.argv[2] ?? 'http://localhost:5183';
const OUT = new URL('../docs/images/', import.meta.url);
const PORT = 9333;
const BROWSERS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** In-page helpers, available to every scene as `h`. */
const HELPERS = `window.h = {
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  button(text, root = document) {
    const all = [...root.querySelectorAll('button')].filter((x) => x.offsetParent !== null);
    const b = all.find((x) => x.textContent.trim() === text) ?? all.find((x) => x.textContent.trim().includes(text));
    if (!b) throw new Error('No button: ' + text);
    return b;
  },
  async click(text, root) { h.button(text, root).click(); await h.sleep(250); },
  async cell(row, step) { document.querySelector('[aria-label^="' + row + ' step ' + step + ',"]').click(); await h.sleep(60); },
  async stage(label) { document.querySelector('.stage[aria-label="' + label + '"]').click(); await h.sleep(300); },
  async startLesson(title) {
    await h.stage('Lessons');
    const card = [...document.querySelectorAll('.lesson-card')].find((c) => c.textContent.includes(title));
    await h.click('Start', card);
  },
  async select(el, value) {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await h.sleep(200);
  },
  async until(test, ms = 60000) {
    for (const end = Date.now() + ms; Date.now() < end; await h.sleep(250)) if (test()) return;
    throw new Error('Timed out');
  },
};
window.confirm = () => true;`;

const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true };

const SCENES = [
  {
    name: 'studio-lesson',
    size: DESKTOP,
    run: `await h.click("I'm new"); for (const s of [1, 5, 9, 13]) await h.cell('Kick', s); await h.cell('Clap', 5);`,
  },
  {
    name: 'mix-show-me',
    size: DESKTOP,
    run: `await h.click('I make music already'); await h.startLesson('Fix a muddy mix');
      const tip = [...document.querySelectorAll('.coach .tip')].find((t) => t.querySelector('button')); await h.click('Show me', tip);`,
  },
  {
    name: 'chords',
    size: DESKTOP,
    run: `await h.click('I make music already'); await h.select(document.querySelector('.style-field select'), 'rnb');
      await h.click('Load example'); await h.stage('Chords & melody');`,
  },
  {
    name: 'finish-compare',
    size: DESKTOP,
    run: `await h.click('I make music already'); await h.startLesson('Finish it and match a reference');
      await h.click('Measure'); await h.until(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('Measure again')));
      await h.click('Use the built-in'); await h.sleep(4000);`,
  },
  {
    name: 'lessons',
    size: DESKTOP,
    run: `await h.click('I make music already'); await h.stage('Lessons');
      for (const t of ['Your first house groove', 'Trap: half-time']) {
        const card = [...document.querySelectorAll('.lesson-card')].find((c) => c.textContent.includes(t)); await h.click('I know this', card);
      }`,
  },
  { name: 'phone', size: PHONE, run: `await h.click("I'm new"); for (const s of [1, 5, 9, 13]) await h.cell('Kick', s);` },
  { name: 'phone-guide', size: PHONE, run: `await h.click("I'm new"); document.querySelector('.peek').click(); await h.sleep(400);` },
];

/** A tiny DevTools protocol client over the browser's WebSocket. */
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = fail)));
  let id = 0;
  const waiting = new Map();
  const listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && waiting.has(msg.id)) {
      const { ok, fail } = waiting.get(msg.id);
      waiting.delete(msg.id);
      msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
    } else for (const l of listeners) l(msg);
  };
  return {
    send: (method, params = {}, sessionId) =>
      new Promise((ok, fail) => {
        waiting.set(++id, { ok, fail });
        ws.send(JSON.stringify({ id, method, params, sessionId }));
      }),
    once: (method) => new Promise((ok) => listeners.push((m) => m.method === method && ok(m.params))),
    close: () => ws.close(),
  };
}

async function main() {
  const exe = BROWSERS.find((b) => existsSync(b));
  if (!exe) throw new Error('No Chrome or Edge found. Set CHROME to its path.');
  const profile = mkdtempSync(join(tmpdir(), 'loopwise-shots-'));
  const browser = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--mute-audio', 'about:blank'], {
    stdio: 'ignore',
  });
  try {
    let version;
    for (let i = 0; i < 50 && !version; i++) version = await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.json(), () => sleep(200));
    const cdp = await connect(version.webSocketDebuggerUrl);
    for (const scene of SCENES) {
      // A fresh context per scene: empty storage, as on a first visit.
      const { browserContextId } = await cdp.send('Target.createBrowserContext');
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
      const send = (m, p) => cdp.send(m, p, sessionId);
      await send('Page.enable');
      await send('Emulation.setDeviceMetricsOverride', scene.size);
      const loaded = cdp.once('Page.loadEventFired');
      await send('Page.navigate', { url: APP });
      await loaded;
      await sleep(800);
      const result = await send('Runtime.evaluate', {
        expression: `(async () => { ${HELPERS}; ${scene.run}; await h.sleep(600); window.scrollTo(0, 0); await h.sleep(200); })()`,
        awaitPromise: true,
      });
      if (result.exceptionDetails) throw new Error(`${scene.name}: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`);
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(new URL(`${scene.name}.png`, OUT), Buffer.from(data, 'base64'));
      console.log(`docs/images/${scene.name}.png`);
      await cdp.send('Target.disposeBrowserContext', { browserContextId });
    }
    cdp.close();
  } finally {
    browser.kill();
    await sleep(500);
    rmSync(profile, { recursive: true, force: true });
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
