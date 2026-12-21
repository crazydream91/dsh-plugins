// 单一 CDP 会话工具箱：视口覆盖在连接断开后会被 Edge 清掉，
// 所以一套验证/截图流程必须在同一个 WebSocket 会话里完成。
import fs from 'node:fs';
import path from 'node:path';

export async function openSession({ width = 1440, height = 900, url = 'http://127.0.0.1:8788/index.html', port = 9333 } = {}) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page' && /127\.0\.0\.1:8788/.test(t.url))
    || list.find((t) => t.type === 'page' && t.title && t.title.includes('制谱师'))
    || list.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  const logs = [];
  const eventWaiters = new Map();
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      logs.push({ kind: 'exception', text: d.exception?.description || d.text, line: d.lineNumber, url: d.url });
    } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) {
      logs.push({ kind: 'console.' + msg.params.type, text: msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ') });
    } else if (msg.method === 'Log.entryAdded') {
      const e = msg.params.entry;
      if (e.level === 'error' || e.level === 'warning') logs.push({ kind: 'log.' + e.level, text: e.text, url: e.url });
    }
    const waiters = eventWaiters.get(msg.method);
    if (waiters && waiters.length) waiters.shift()(msg.params);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitEvent = (method, timeout = 8000) => new Promise((resolve) => {
    const list = eventWaiters.get(method) || [];
    let done = false;
    const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, timeout);
    list.push((params) => { if (!done) { done = true; clearTimeout(timer); resolve(params); } });
    eventWaiters.set(method, list);
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const load = async (targetUrl = url) => {
    const loaded = waitEvent('Page.loadEventFired', 10000);
    await send('Page.navigate', { url: targetUrl });
    await loaded;
    await sleep(1100);
  };
  await load(url);
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    return res.result?.value;
  };
  const screenshot = async (outPath, { fullPage = false } = {}) => {
    const params = { format: 'png', fromSurface: true };
    if (fullPage) {
      const metrics = await send('Page.getLayoutMetrics');
      params.clip = { x: 0, y: 0, width: metrics.cssContentSize.width, height: metrics.cssContentSize.height, scale: 1 };
      params.captureBeyondViewport = true;
    }
    const shot = await send('Page.captureScreenshot', params);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
    return outPath;
  };
  const setViewport = async (w, h) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(250);
  };
  const close = () => { try { ws.close(); } catch { /* ignore */ } };
  return { send, evaluate, screenshot, sleep, load, setViewport, close, logs, page };
}

export const rect = (selector) => `(() => { const n = document.querySelector(${JSON.stringify(selector)}); if (!n) return null; const b = n.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })()`;
