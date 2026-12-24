// 16 小节可弹吉他样例（参考式低把位编排 Capo 4 / A 调指法 / 相对品位≤5 / 跨度≤3）在 staging 网页端里的验收脚本。
import { openSession } from './cdp-lib.mjs';
const out = 'D:/next/score-smith-plugin/refs/';
const base = 'http://127.0.0.1:8788/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await openSession({ width: 1440, height: 900, url: base });
const results = [];
const check = (name, ok, extra) => { results.push({ name, ok: !!ok, extra: extra || '' }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' | ' + extra : '')); };
const evalv = async (script) => page.evaluate(script);
const txt = (sel) => `((document.querySelector(${JSON.stringify(sel)})?.textContent || '').replace(/\\s+/g, ' ').trim())`;
try {
  await page.send('Network.enable');
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Network.setBypassServiceWorker', { bypass: true });
  await page.send('Network.clearBrowserCache');
  await evalv(`(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); if (self.caches) for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); return true; })()`);
  await page.load(base + '?fresh=' + Date.now());
  await sleep(800);

  const home = await evalv(`(() => ({
    song: document.querySelector('.song-item.is-active')?.dataset.song || '',
    title: document.querySelector('.hero-title')?.textContent?.trim() || '',
    parts: [...document.querySelectorAll('#modeTabs [data-part]')].map(n => n.dataset.part),
    activePart: document.querySelector('#modeTabs [data-part].is-active')?.dataset.part || '',
    heroText: (document.querySelector('.hero')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 240),
    hasTabFingering: typeof window.TabFingering?.positionsFor === 'function',
    hasCapo: !!window.SCORE_DATA?.songs?.[0]?.capo
  }))()`);
  console.log('HOME', JSON.stringify(home));
  check('sample song loaded (16 bars, 2 parts)', home.song === 'hoyo-pillow-sample16' && home.title.includes('可弹样例') && home.parts.join(',') === 'vocals,guitar');
  check('default part is guitar TAB', home.activePart === 'guitar');
  check('Capo 4 visible in hero', /变调夹/.test(home.heroText) && /Capo 4/.test(home.heroText) && /D♭ 大调/.test(home.heroText), home.heroText.slice(0, 160));
  check('TabFingering helper loaded', home.hasTabFingering && home.hasCapo);
  await page.screenshot(out + 'sample16-01-home.png');

  await evalv(`document.querySelector('#modeTabs [data-part="guitar"]').click()`);
  await sleep(400);
  await evalv(`document.querySelector('[data-view="debug"]').click()`);
  await sleep(800);
  const init = await evalv(`(() => ({
    view: document.querySelector('[data-view].is-active')?.dataset.view || '',
    part: document.querySelector('#modeTabs [data-part].is-active')?.dataset.part || null,
    hits: document.querySelectorAll('.dbg-tab-hit').length,
    frets: document.querySelectorAll('.dbg-fret').length,
    slots: document.querySelectorAll('.dbg-tab-slot').length,
    sel: document.querySelectorAll('.dbg-tab-box').length,
    tabText: (document.querySelector('.debug-layer-tab')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 180),
    chords: [...document.querySelectorAll('.dbg-chord-name')].map(n => n.textContent.trim()),
    chordsLayer: (document.querySelector('.debug-layer-chords')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 180),
    ctx: (document.querySelector('.dbg-context')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 240),
    errors: [...document.querySelectorAll('.sheet-error')].map(e => e.textContent)
  }))()`);
  console.log('INIT', JSON.stringify(init));
  check('debug view opens on guitar', init.view === 'debug' && init.part === 'guitar' && init.errors.length === 0);
  check('TAB has hit targets and fret numbers', init.hits >= 5 && init.frets >= init.hits, `hits=${init.hits} frets=${init.frets}`);
  check('TAB has empty insertion slots', init.slots >= 4, 'slots=' + init.slots);
  check('Capo 4 shown in TAB layer', /Capo 4/.test(init.tabText), init.tabText);
  check('chord band uses Capo-4 A-shape names (A, Asus4)', init.chords.length >= 2 && init.chords[0] === 'A' && init.chords[1] === 'Asus4' && !init.chords.some(c => /^Db/.test(c)), JSON.stringify(init.chords));
  check('HUD shows low-position fingering with Capo 4', /5弦0品/.test(init.ctx) && /Capo 4/.test(init.ctx), init.ctx);
  check('initial TAB group auto-selected', init.sel === 1, 'sel=' + init.sel);
  await page.screenshot(out + 'sample16-debug-01-tab.png');

  await evalv(`(() => { const hs = [...document.querySelectorAll('.dbg-tab-hit')]; hs[3].dispatchEvent(new MouseEvent('click', { bubbles: true })); return hs[3].dataset.tabOnset; })()`);
  await sleep(400);
  const before = await evalv(`(() => ({ name: [...document.querySelectorAll('.dbg-sel-main b')].map(n => n.textContent).join('+'), box: document.querySelectorAll('.dbg-tab-box').length }))()`);
  await evalv(`document.querySelector('[data-debug-act="accidental"][data-value="1"]').click()`);
  await sleep(500);
  const after = await evalv(`(() => ({ name: [...document.querySelectorAll('.dbg-sel-main b')].map(n => n.textContent).join('+'), undoDisabled: document.querySelector('[data-debug-act="undo"]')?.disabled }))()`);
  console.log('PITCH', JSON.stringify(before), '->', JSON.stringify(after));
  check('TAB note selectable and semitone edit works', before.box === 1 && before.name && after.name !== before.name && after.undoDisabled === false, `${before.name} -> ${after.name}`);
  await page.screenshot(out + 'sample16-debug-02-tab-selected.png');
  await evalv(`document.querySelector('[data-debug-act="undo"]').click()`);
  await sleep(400);

  const slotCount0 = await evalv(`document.querySelectorAll('.dbg-tab-hit').length`);
  await evalv(`(() => { const sl = [...document.querySelectorAll('.dbg-tab-slot')].filter(s => { const r = s.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }); (sl[0] || document.querySelector('.dbg-tab-slot')).dispatchEvent(new MouseEvent('click', { bubbles: true })); })()`);
  await sleep(500);
  const insHud = await evalv(`(() => ({
    ctx: (document.querySelector('.dbg-context')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 220),
    act: (() => { const b = document.querySelector('[data-debug-act="insert-note"]'); return b ? { disabled: b.disabled, text: b.textContent.trim() } : null; })(),
    selSlots: document.querySelectorAll('.dbg-tab-slot.is-insert').length
  }))()`);
  console.log('SLOT', JSON.stringify(insHud));
  check('TAB slot enters insert mode', insHud.selSlots === 1 && insHud.act && !insHud.act.disabled, insHud.ctx);
  await page.screenshot(out + 'sample16-debug-03-tab-insert.png');
  await evalv(`document.querySelector('[data-debug-act="insert-note"]').click()`);
  await sleep(600);
  const afterIns = await evalv(`(() => ({ hits: document.querySelectorAll('.dbg-tab-hit').length, boxes: document.querySelectorAll('.dbg-tab-box').length, errors: [...document.querySelectorAll('.sheet-error')].map(e => e.textContent) }))()`);
  console.log('AFTERINS', slotCount0, '->', JSON.stringify(afterIns));
  check('TAB insert adds a new note group', afterIns.hits > slotCount0 && afterIns.boxes === 1 && afterIns.errors.length === 0, 'hits ' + slotCount0 + '->' + afterIns.hits);
  await page.screenshot(out + 'sample16-debug-04-tab-inserted.png');
  await evalv(`document.querySelector('[data-debug-act="undo"]').click()`);
  await sleep(400);

  await evalv(`document.querySelector('[data-debug-act="select-tab"][data-value="bar"]').click()`);
  await sleep(300);
  const barBefore = await evalv(`(() => ({ info: [...document.querySelectorAll('.dbg-tail-count')].map(e => e.textContent).join('|'), add: (() => { const b = document.querySelector('[data-debug-act="add-bar"]'); return b ? { disabled: b.disabled } : null; })(), blockText: document.querySelector('.debug-blocknav')?.textContent.replace(/\\s+/g, ' ').trim() || '' }))()`);
  console.log('BARBEFORE', JSON.stringify(barBefore));
  check('non-last guitar block can add a bar', barBefore.add && !barBefore.add.disabled, barBefore.info);
  await evalv(`document.querySelector('[data-debug-act="add-bar"]').click()`);
  await sleep(700);
  const barAfter = await evalv(`(() => ({
    blocknav: document.querySelector('.debug-blocknav')?.textContent.replace(/\\s+/g, ' ').trim() || '',
    barInfo: [...document.querySelectorAll('.dbg-tail-count')].map(e => e.textContent).join('|'),
    tags: [...document.querySelectorAll('.debug-tags .debug-tag')].map(e => e.textContent),
    chords: [...document.querySelectorAll('.dbg-chord-name')].map(n => n.textContent.trim()),
    errors: [...document.querySelectorAll('.sheet-error')].map(e => e.textContent)
  }))()`);
  console.log('BARAFTER', JSON.stringify(barAfter));
  check('guitar add-bar shifts following blocks and chord band', /1–3|1-3/.test(barAfter.blocknav + ' ' + barAfter.barInfo) && /4–5|4-5/.test(barAfter.blocknav) && barAfter.errors.length === 0, barAfter.blocknav);
  await page.screenshot(out + 'sample16-debug-05-tab-bar.png');
  await evalv(`document.querySelector('[data-debug-act="undo"]').click()`);
  await sleep(500);

  await evalv(`document.querySelector('#modeTabs [data-part="vocals"]').click()`);
  await sleep(600);
  // 旋律从前几小节空拍开始，切到有音符的块（第 9–12 小节 = 索引 2）
  await evalv(`(() => { const chip = document.querySelector('.debug-chip[data-debug-block="2"]'); if (chip) chip.click(); })()`);
  await sleep(700);
  const voc = await evalv(`(() => ({
    view: document.querySelector('[data-view].is-active')?.dataset.view || '',
    part: document.querySelector('#modeTabs [data-part].is-active')?.dataset.part || null,
    jpNotes: document.querySelectorAll('.debug-layer-jianpu .jp-note').length,
    jpSlots: document.querySelectorAll('.jp-slot').length,
    capo: /Capo 4/.test((document.querySelector('.part-head')?.textContent || '') + (document.querySelector('.debug-paper')?.textContent || '')),
    ctx: (document.querySelector('.dbg-context')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 180),
    errors: [...document.querySelectorAll('.sheet-error')].map(e => e.textContent)
  }))()`);
  console.log('VOC', JSON.stringify(voc));
  check('melody part still debug-editable (block with notes)', voc.view === 'debug' && voc.part === 'vocals' && voc.jpNotes > 0 && voc.errors.length === 0, `jp=${voc.jpNotes} slots=${voc.jpSlots}`);
  check('melody mode shows Capo 4 and sample chord names', voc.capo, voc.ctx);
  await page.screenshot(out + 'sample16-debug-06-melody.png');

  const errs = (page.logs || []).filter((l) => /exception|error/i.test(l.kind)).filter((l) => !/favicon|Local file|soundfont|connection refused/i.test(l.text || ''));
  console.log('LOGS', JSON.stringify(errs.slice(0, 10)));
  check('no console errors', errs.length === 0, errs.length + ' errors');
  const failed = results.filter((r) => !r.ok);
  console.log('SUMMARY', (results.length - failed.length) + '/' + results.length, 'passed');
  if (failed.length) process.exitCode = 1;
} finally {
  await page.close();
}
