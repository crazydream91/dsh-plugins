// 校验 client.js 里内嵌的单文件 v0.5 网页版能独立跑起来（不依赖 DSH）：解出 APP_HTML，用 headless Edge 打开并点进合谱调试。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSession } from './cdp-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
const a = client.indexOf('const APP_HTML = ');
const b = client.indexOf(';\n    const APP_SOURCE', a);
if (a < 0 || b < 0) throw new Error('client.js 里找不到 APP_HTML');
const appHtml = JSON.parse(client.slice(a + 'const APP_HTML = '.length, b));
const outDir = path.join(root, '.inspect');
fs.mkdirSync(outDir, { recursive: true });
const appPath = path.join(outDir, 'embedded-app.html');
fs.writeFileSync(appPath, appHtml);

const refs = path.join(root, 'refs');
const session = await openSession({ width: 1280, height: 840, url: 'file:///' + appPath.replace(/\\/g, '/') });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await sleep(600);
  const home = await session.evaluate(`(() => {
    const pill = document.querySelector('#platformPillText')?.textContent || '';
    const songs = [...document.querySelectorAll('#songList [data-song]')].map((n) => n.textContent.replace(/\\s+/g, ' ').trim().slice(0, 28));
    return { title: document.title, pill, songs, hasData: !!window.SCORE_DATA, hasDebug: typeof window.DebugScoreRenderer !== 'undefined', hasJianpu: typeof window.JianpuRenderer !== 'undefined', vw: innerWidth };
  })()`);
  await session.screenshot(path.join(refs, 'plugin-embedded-01-home.png'));

  await session.evaluate(`document.querySelector('[data-view="debug"]').click(); true`);
  await sleep(700);
  const debug = await session.evaluate(`(() => {
    const dock = document.querySelector('#debugDock');
    const paper = document.querySelector('.debug-paper');
    return {
      view: document.querySelector('.view-debug.is-active') ? 'debug' : 'other',
      dockHidden: dock ? dock.hidden : null,
      dockButtons: [...document.querySelectorAll('#debugDock [data-debug-act]')].map((n) => n.dataset.debugAct),
      notes: document.querySelectorAll('.jp-note').length,
      dashes: document.querySelectorAll('.jp-dash').length,
      selected: document.querySelectorAll('.jp-note.is-edit-selected, .jp-dash.is-edit-selected').length,
      intro: !!paper,
    };
  })()`);

  // 进入空拍位插入流程并确认按钮/槽位可用（不实际改谱，只验证 UI）
  const slots = await session.evaluate(`(() => {
    const btn = document.querySelector('#debugDock [data-debug-act="insert"]');
    const barsMinus = document.querySelector('#debugDock [data-debug-act="bars-minus"]');
    return { insertDisabled: btn ? btn.disabled : null, barsMinusDisabled: barsMinus ? barsMinus.disabled : null };
  })()`);
  await session.screenshot(path.join(refs, 'plugin-embedded-02-debug.png'));

  const result = { appHtmlBytes: Buffer.byteLength(appHtml, 'utf8'), home, debug, slots, logs: session.logs || [] };
  console.log(JSON.stringify(result, null, 2));
  const bad = (session.logs || []).filter((l) => /exception|error/i.test(l.kind + ' ' + l.text) && !/favicon|ERR_FILE_NOT_FOUND|soundfont|ERR_CONNECTION_REFUSED/i.test(l.text));
  if (!home.hasData || !home.hasDebug || debug.view !== 'debug' || debug.dockHidden !== false || !debug.notes) {
    console.error('FAIL: embedded app check failed');
    process.exitCode = 1;
  } else if (bad.length) {
    console.error('FAIL: page errors: ' + JSON.stringify(bad));
    process.exitCode = 1;
  } else {
    console.log('PASS: embedded app boots and enters debug view');
  }
} finally {
  session.close();
}
