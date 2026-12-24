// 校验 client.js 里内嵌的调试台单文件前端能独立跑起来（不依赖 DSH）：
// 解出 APP_HTML，用 headless Edge 以 file:// 打开，确认内嵌的是《将世事高枕》16 小节可弹样例
// （古典吉他六线谱 Capo 4 / A 调指法 + 高音旋律简谱，2 分谱）；TAB 可点选/升高半音并撤销，旋律仍可试改。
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
const appUrl = 'file:///' + appPath.replace(/\\/g, '/');
const refs = path.join(root, 'refs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const session = await openSession({ width: 1280, height: 840, url: appUrl });
const evalv = (expr) => session.evaluate(expr);
const checks = [];
const check = (name, ok, extra = '') => {
  checks.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' | ' + extra : ''));
};
const waitFor = async (expr, timeout = 8000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalv(expr)) return true;
    await sleep(200);
  }
  return false;
};
try {
  await sleep(500);
  await evalv(`localStorage.clear(); true`);
  await session.load(appUrl + '?fresh=' + Date.now());
  await sleep(800);

  const home = await evalv(`(() => {
    const pill = document.querySelector('#platformPillText')?.textContent?.trim() || '';
    const songs = [...document.querySelectorAll('#songList [data-song]')].map((n) => ({
      id: n.dataset.song, text: n.textContent.replace(/\\s+/g, ' ').trim().slice(0, 40)
    }));
    const parts = [...document.querySelectorAll('#modeTabs [data-part]')].map((n) => n.dataset.part);
    return {
      title: document.title, pill, songs, parts,
      heroText: (document.querySelector('.hero')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 260),
      activePart: document.querySelector('#modeTabs [data-part].is-active')?.dataset.part || null,
      activeView: document.querySelector('[data-view].is-active')?.dataset.view || '',
      practiceBars: document.querySelectorAll('.practice-bar').length,
      practiceChips: document.querySelectorAll('.practice-chip').length,
      practiceFrets: document.querySelectorAll('.practice-bar[data-bar="1"] .dbg-fret').length,
      practiceChord: (document.querySelector('.practice-bar[data-bar="1"] .practice-chord')?.textContent || '').replace(/\\s+/g, ' ').trim(),
      practiceIntro: (document.querySelector('.practice-intro')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 200),
      practiceBarSheets: document.querySelectorAll('.practice-bar .practice-bar-sheet svg').length,
      hasData: !!window.SCORE_DATA, hasDebug: typeof window.DebugScoreRenderer !== 'undefined',
      hasJianpu: typeof window.JianpuRenderer !== 'undefined',
      hasTabFingering: typeof window.TabFingering?.positionsFor === 'function',
      hasTabRenderer: typeof window.DebugScoreRenderer?.positionsFor === 'function'
    };
  })()`);
  console.log('HOME', JSON.stringify(home));
  await session.screenshot(path.join(refs, 'plugin-embedded-01-practice.png'));
  check('single sample song embedded', home.hasData && home.songs.length === 1 && home.songs[0].id === 'hoyo-pillow-sample16');
  check('sample title and Capo 4 visible', /可弹样例/.test(home.heroText) && /Capo 4/.test(home.heroText), home.heroText.slice(0, 120));
  check('two parts embedded', home.parts.join(',') === 'vocals,guitar', home.parts.join(','));
  check('default part is classical guitar tab', home.activePart === 'guitar', String(home.activePart));
  check('TAB solver and renderers embedded', home.hasDebug && home.hasJianpu && home.hasTabRenderer && home.hasTabFingering);
  check('default view opens on guitar practice', home.activeView === 'practice' && home.practiceBars === 16 && home.practiceChips === 16, JSON.stringify({ view: home.activeView, bars: home.practiceBars, chips: home.practiceChips }));
  check('practice bar 1 shows TAB frets, chord and Capo 4 intro', home.practiceFrets >= 4 && home.practiceBarSheets >= 16 && /指法 A/.test(home.practiceChord) && /Capo 4/.test(home.practiceIntro), JSON.stringify({ frets: home.practiceFrets, chord: home.practiceChord }));

  // 跟练交互：点第 3 小节起播 → 当前小节高亮 → 暂停
  await evalv(`(() => { document.querySelector('[data-practice-start="3"]')?.click(); return true; })()`);
  const practiceStarted = await waitFor(`(() => {
    const b = document.querySelector('#practicePlayBtn');
    return !!b && /暂停/.test(b.textContent) && !!document.querySelector('.practice-bar.is-playing');
  })()`, 8000);
  await sleep(700);
  const practiceNow = await evalv(`(() => ({
    btn: (document.querySelector('#practicePlayBtn')?.textContent || '').trim(),
    playing: document.querySelector('.practice-bar.is-playing')?.dataset.bar || '',
    chip: (document.querySelector('.practice-chip.is-active')?.textContent || '').replace(/\\s+/g, ' ').trim(),
    now: (document.querySelector('#practiceNow')?.textContent || '').trim(),
    highlights: document.querySelectorAll('.practice-bar .is-playhead, .practice-bar .jp-note.is-active, .practice-bar .jp-dash.is-active').length,
    errors: [...document.querySelectorAll('.sheet-error')].map((e) => e.textContent)
  }))()`);
  console.log('PRACTICE', JSON.stringify({ started: practiceStarted, ...practiceNow }));
  await session.screenshot(path.join(refs, 'plugin-embedded-02-practice-playing.png'));
  check('practice starts playing on clicked bar 3', practiceStarted && /暂停/.test(practiceNow.btn) && practiceNow.playing === '3' && /第 3 小节/.test(practiceNow.now) && /^3\b/.test(practiceNow.chip) && practiceNow.errors.length === 0, JSON.stringify(practiceNow));
  // 第 3 小节只有一个音：改从第 1 小节（4 个音铺满小节）验证播放高亮，避免落在空拍导致误判。
  await evalv(`document.querySelector('[data-practice-act="toggle"]')?.click(); true`);
  await sleep(300);
  await evalv(`document.querySelector('[data-practice-start="1"]')?.click(); true`);
  const hlOk = await waitFor(`document.querySelectorAll('.practice-bar .is-playhead, .practice-bar .jp-note.is-active, .practice-bar .jp-dash.is-active').length > 0`, 6000);
  const hl = await evalv(`document.querySelectorAll('.practice-bar .is-playhead, .practice-bar .jp-note.is-active, .practice-bar .jp-dash.is-active').length`);
  check('practice playback highlights a real note group', hlOk && hl > 0, 'highlights=' + hl);
  await evalv(`document.querySelector('[data-practice-act="toggle"]')?.click(); true`);
  await sleep(400);

  await evalv(`document.querySelector('[data-view="debug"]').click(); true`);
  await sleep(800);
  const debug0 = await evalv(`(() => {
    const paper = document.querySelector('.debug-paper');
    const tabs = [...document.querySelectorAll('.debug-tag')].map((n) => n.textContent.trim()).slice(0, 4);
    return {
      view: document.querySelector('[data-view].is-active')?.dataset.view || '',
      part: document.querySelector('#modeTabs [data-part].is-active')?.dataset.part || null,
      dockVisible: (() => { const d = document.querySelector('#debugDock'); return !!d && !d.hidden; })(),
      paper: !!paper,
      layerTab: !!document.querySelector('.debug-layer-tab'),
      tabText: (document.querySelector('.debug-layer-tab')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 180),
      chords: [...document.querySelectorAll('.dbg-chord-name')].map((n) => n.textContent.trim()),
      ctx: (document.querySelector('.dbg-context')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 220),
      hits: document.querySelectorAll('.dbg-tab-hit').length,
      frets: document.querySelectorAll('.dbg-fret').length,
      slots: document.querySelectorAll('.dbg-tab-slot').length,
      keys: [...document.querySelectorAll('.dbg-key')].slice(0, 8).map((n) => n.textContent.trim()),
      selBoxes: document.querySelectorAll('.dbg-tab-box').length,
      tags: tabs,
      errors: [...document.querySelectorAll('.sheet-error')].map((e) => e.textContent)
    };
  })()`);
  console.log('DEBUG', JSON.stringify(debug0));
  await session.screenshot(path.join(refs, 'plugin-embedded-03-debug-tab.png'));
  check('debug view opens on guitar', debug0.view === 'debug' && debug0.part === 'guitar' && debug0.dockVisible && debug0.paper && debug0.errors.length === 0);
  check('TAB renders fret numbers and hit targets', debug0.layerTab && debug0.hits >= 5 && debug0.frets >= debug0.hits, `hits=${debug0.hits} frets=${debug0.frets}`);
  check('TAB has empty insertion slots', debug0.slots >= 4, `slots=${debug0.slots}`);
  check('Capo 4 shown in TAB and HUD', /Capo 4/.test(debug0.tabText) && /Capo 4/.test(debug0.ctx), debug0.ctx);
  check('TAB chord band uses Capo-4 A-shape names (A, Asus4)', debug0.chords.length >= 2 && debug0.chords[0] === 'A' && debug0.chords[1] === 'Asus4' && !debug0.chords.some((c) => /^Db/.test(c)), JSON.stringify(debug0.chords));
  check('TAB uses semitone keys (not 1-7)', debug0.keys.includes('♭ 半音') && debug0.keys.includes('♯ 半音'), JSON.stringify(debug0.keys));

  const sel = await evalv(`(() => {
    const hs = [...document.querySelectorAll('.dbg-tab-hit')];
    hs[3]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return { onset: hs[3]?.dataset.tabOnset || null };
  })()`);
  await sleep(400);
  const before = await evalv(`(() => ({ name: [...document.querySelectorAll('.dbg-sel-main b')].map((n) => n.textContent).join('+'), boxes: document.querySelectorAll('.dbg-tab-box').length }))()`);
  await evalv(`document.querySelector('[data-debug-act="accidental"][data-value="1"]')?.click(); true`);
  await sleep(500);
  const after = await evalv(`(() => ({ name: [...document.querySelectorAll('.dbg-sel-main b')].map((n) => n.textContent).join('+'), errors: [...document.querySelectorAll('.sheet-error')].map((e) => e.textContent), undoDisabled: document.querySelector('[data-debug-act="undo"]')?.disabled }))()`);
  console.log('EDIT', JSON.stringify({ sel, before, after }));
  check('TAB note selection shows render box', before.boxes === 1, 'boxes=' + before.boxes);
  check('TAB semitone edit works and is undoable', !!before.name && before.name !== after.name && after.undoDisabled === false, `${before.name} -> ${after.name}`);
  await evalv(`document.querySelector('[data-debug-act="undo"]')?.click(); true`);
  await sleep(400);

  // 切到高音旋律：仍是调试台，简谱（第 9–12 小节块）可试改，Capo 信息保留
  await evalv(`document.querySelector('#modeTabs [data-part="vocals"]').click(); true`);
  await sleep(600);
  await evalv(`(() => { const chip = document.querySelector('.debug-chip[data-debug-block="2"]'); if (chip) chip.click(); })()`);
  await sleep(700);
  const voc = await evalv(`(() => ({
    view: document.querySelector('[data-view].is-active')?.dataset.view || '',
    part: document.querySelector('#modeTabs [data-part].is-active')?.dataset.part || null,
    jpNotes: document.querySelectorAll('.debug-layer-jianpu .jp-note').length,
    jpSlots: document.querySelectorAll('.jp-slot').length,
    capo: /Capo 4/.test((document.querySelector('.part-head')?.textContent || '') + (document.querySelector('.debug-paper')?.textContent || '')),
    errors: [...document.querySelectorAll('.sheet-error')].map((e) => e.textContent)
  }))()`);
  console.log('VOCAL', JSON.stringify(voc));
  await session.screenshot(path.join(refs, 'plugin-embedded-04-melody.png'));
  check('vocal melody still debug-editable', voc.view === 'debug' && voc.part === 'vocals' && voc.jpNotes > 0 && voc.jpSlots > 0 && voc.errors.length === 0, `notes=${voc.jpNotes} slots=${voc.jpSlots}`);
  check('melody mode keeps Capo 4', voc.capo);

  const bad = (session.logs || []).filter((l) => /exception|console\.error|log\.error/i.test(l.kind + ' ' + (l.text || '')))
    .filter((l) => !/favicon|ERR_FILE_NOT_FOUND|soundfont|ERR_CONNECTION_REFUSED|Failed to fetch/i.test(l.text || ''));
  check('no page exceptions', bad.length === 0, JSON.stringify(bad.slice(0, 4)));
  const failed = checks.filter((c) => !c.ok);
  const result = {
    appHtmlBytes: Buffer.byteLength(appHtml, 'utf8'),
    song: home.songs[0],
    parts: home.parts,
    defaultPart: home.activePart,
    tabHits: debug0.hits,
    tabFrets: debug0.frets,
    tabSlots: debug0.slots,
    chords: debug0.chords,
    checks: checks.length,
    failed: failed.map((c) => c.name),
    logs: session.logs || []
  };
  console.log(JSON.stringify(result, null, 2));
  if (failed.length) {
    console.error('FAIL: embedded sample16 debug checks failed: ' + failed.map((c) => c.name).join(', '));
    process.exitCode = 1;
  } else {
    console.log('PASS: embedded sample16 debug bench boots, Capo/TAB edits + melody mode work (' + checks.length + '/' + checks.length + ')');
  }
} finally {
  session.close();
}
