/* Drives an invisible copy of Google Chrome, for tests that need the real screen.
   It uses its own throw-away profile and never touches your own browser windows. */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));
const GAME = 'file://' + encodeURI(path.join(__dirname, '../game/index.html'));

module.exports = async function open({ url = GAME, w = 1024, h = 768, dpr = 2, phone = false } = {}) {
  if (!CHROME) throw new Error('Google Chrome was not found. Set CHROME to its path.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fairweather-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', `--window-size=${w},${h}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  process.on('exit', () => chrome.kill()); for (const s of ['SIGINT', 'SIGTERM', 'SIGALRM', 'SIGHUP', 'SIGPIPE']) process.once(s, () => process.exit(1)); // never leave a browser behind
  const address = await new Promise((resolve, reject) => { let s = ''; chrome.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) resolve(m[0]); }); chrome.on('exit', () => reject(new Error('Chrome closed: ' + s.slice(-300)))); });
  const ws = new WebSocket(address); await new Promise((r) => { ws.onopen = r; });
  let n = 0, session; const waiting = new Map(), logs = [], requests = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { const [ok, no] = waiting.get(d.id); waiting.delete(d.id); if (d.error) no(new Error(d.error.message)); else ok(d.result); } else if (d.method === 'Runtime.exceptionThrown') logs.push('error: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text)); else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) logs.push(d.params.type + ': ' + d.params.args.map((a) => a.description || a.value).join(' ')); else if (d.method === 'Network.requestWillBeSent') requests.push(d.params.request.url); };
  const send = (method, params = {}) => new Promise((ok, no) => { const id = ++n; waiting.set(id, [ok, no]); ws.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); session = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  for (const d of ['Page', 'Runtime', 'Network']) await send(d + '.enable');
  await send('Page.bringToFront'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // a tab in the background is slowed down
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: phone });
  if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const page = {
    logs, requests, send,
    async run(code) { const r = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    async shot(file) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
    async close() { try { ws.close(); } catch (e) { /* closing anyway */ } chrome.kill(); await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 1500); }); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); } catch (e) { /* the system clears its temporary folder by itself */ } },
  };
  await send('Page.navigate', { url }); await page.run('while(!document.body.classList.contains("ready")) await new Promise(r=>setTimeout(r,50))');
  return page;
};
