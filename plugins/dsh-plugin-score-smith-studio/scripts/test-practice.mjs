// 跟练播放页（按小节）在 staging 网页端里的验收脚本。
import { openSession } from './cdp-lib.mjs';
const out = 'D:/next/score-smith-plugin/refs/';
const base = 'http://127.0.0.1:8788/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await openSession({ width: 1440, height: 900, url: base });
const results = [];
const check = (name, ok, extra) => { results.push({ name, ok: !!ok, extra: extra || '' }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' | ' + extra : '')); };
const evalv = async (script) => page.evaluate(script);
const waitFor = async (script, timeout = 5000, interval = 100) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const v = await evalv(script);
    if (v) return v;
    await sleep(interval);
  }
  return null;
};
try {
  await page.send('Network.enable');
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Network.setBypassServiceWorker', { bypass: true });
  await page.send('Network.clearBrowserCache');
  await evalv(`(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); if (self.caches) for (const k of await caches.keys()) await caches.delete(k); localStorage.clear(); return true; })()`);
  await page.load(base + '?fresh=' + Date.now());
  await sleep(700);

  const boot = await evalv(`(() => ({
    view: document.querySelector('[data-view].is-active')?.dataset.view || '',
    part: document.querySelector('#modeTabs [data-part].is-active')?.dataset.part || ''
  }))()`);
  check('default view on first load is guitar practice', boot.view === 'practice' && boot.part === 'guitar', JSON.stringify(boot));
  await evalv(`document.querySelector('[data-view="practice"]').click()`);
  await sleep(900);
  const init = await evalv(`(() => ({
    view: document.querySelector('[data-view].is-active')?.dataset.view || '',
    appClass: document.getElementById('app')?.className || '',
    bars: document.querySelectorAll('.practice-bar').length,
    chips: document.querySelectorAll('.practice-chip').length,
    bar1Tabs: document.querySelectorAll('.practice-bar[data-bar="1"] .dbg-tab-svg').length,
    frets: document.querySelectorAll('.practice-bar[data-bar="1"] .dbg-fret').length,
    hits: document.querySelectorAll('.practice-bar[data-bar="1"] .dbg-tab-hit').length,
    title: (document.querySelector('.practice-bar[data-bar="1"]')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 120),
    chord: (document.querySelector('.practice-bar[data-bar="1"] .practice-chord-name')?.textContent || '').trim(),
    intro: (document.querySelector('.practice-intro')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 220),
    playBtn: (document.querySelector('#practicePlayBtn')?.textContent || '').trim(),
    heroHidden: getComputedStyle(document.querySelector('.hero')).display === 'none',
    composerHidden: document.getElementById('composerDock')?.hidden,
    errors: [...document.querySelectorAll('.sheet-error')].map(e => e.textContent),
    scrolls: document.querySelectorAll('.practice-scroll').length
  }))()`);
  console.log('INIT', JSON.stringify(init));
  check('practice view opens on guitar', init.view === 'practice' && init.appClass.includes('is-practice-view') && init.errors.length === 0);
  check('16 per-bar sections and 16 chips', init.bars === 16 && init.chips === 16, `bars=${init.bars} chips=${init.chips}`);
  check('bar 1 renders TAB with frets and hit targets', init.bar1Tabs === 1 && init.frets >= 4 && init.hits >= 4 && init.frets >= init.hits, `frets=${init.frets} hits=${init.hits}`);
  check('bar 1 shows chord + Capo 4 intro', /指法 A/.test(init.chord) && /Capo 4/.test(init.intro), init.chord + ' / ' + init.intro);
  check('hero hidden and composer hidden in practice', init.heroHidden && init.composerHidden);
  await page.screenshot(out + 'practice-01-guitar.png');

  // 从第 3 小节起播，验证当前小节 UI 与高亮
  await evalv(`document.querySelector('[data-practice-start="3"]').click()`);
  await sleep(400);
  const playing = await waitFor(`(() => { const b = document.querySelector('#practicePlayBtn'); return b && /暂停/.test(b.textContent) ? true : false; })()`, 8000);
  check('play starts from clicked bar (button becomes pause)', !!playing);
  const barState = await evalv(`(() => ({
    now: (document.querySelector('#practiceNow')?.textContent || '').trim(),
    playingBar: document.querySelector('.practice-bar.is-playing')?.dataset.bar || '',
    chip: document.querySelector('.practice-chip.is-active')?.dataset.practiceChip || '',
    loading: document.querySelector('#practicePlayBtn')?.textContent || ''
  }))()`);
  console.log('BAR', JSON.stringify(barState));
  check('bar 3 is marked playing and current', barState.playingBar === '3' && barState.chip === '3' && /第 3 小节/.test(barState.now), JSON.stringify(barState));
  const hl = await waitFor(`document.querySelectorAll('.practice-bar[data-bar="3"] .dbg-tab-hit.is-playhead').length > 0`, 4000, 60);
  check('TAB note group gets playhead highlight during playback', !!hl);
  await page.screenshot(out + 'practice-02-bar3-playing.png');

  // 音组高亮必须唯一：切到音符最密集的第 12 小节、半速播放，连续采样 .is-playhead 数量
  await evalv(`document.querySelector('[data-practice-speed="0.5"]').click()`);
  await sleep(200);
  await evalv(`document.querySelector('[data-practice-start="12"]').click()`);
  await waitFor(`(() => { const b = document.querySelector('#practicePlayBtn'); return b && /暂停/.test(b.textContent); })()`, 8000);
  let maxHl = 0;
  let sawHl = false;
  for (let i = 0; i < 26; i++) {
    const st = await evalv(`(() => ({ n: document.querySelectorAll('.dbg-tab-hit.is-playhead').length, box: document.querySelectorAll('.dbg-tab-box').length }))()`);
    if (st.n > maxHl) maxHl = st.n;
    if (st.n > 0) sawHl = true;
    await sleep(80);
  }
  check('exactly one TAB playhead box at a time (dense bar 12)', sawHl && maxHl === 1, `max=${maxHl}`);
  await page.screenshot(out + 'practice-02b-single-box.png');
  await evalv(`document.querySelector('[data-practice-speed="1"]').click()`);
  await sleep(250);
  await evalv(`document.querySelector('[data-practice-start="3"]').click()`);
  await waitFor(`(() => { const b = document.querySelector('#practicePlayBtn'); return b && /暂停/.test(b.textContent); })()`, 8000);
  await sleep(200);

  // 半速 + 循环本小节：等超过一次原速时长仍保持播放
  await evalv(`document.querySelector('[data-practice-speed="0.5"]').click()`);
  await sleep(700);
  const speedUi = await evalv(`(() => ({
    active: document.querySelector('.practice-speed.is-active')?.dataset.practiceSpeed || '',
    now: (document.querySelector('#practiceNow')?.textContent || '').trim(),
    playingBar: document.querySelector('.practice-bar.is-playing')?.dataset.bar || ''
  }))()`);
  console.log('SPEED', JSON.stringify(speedUi));
  check('half speed restarts at same bar', speedUi.active === '0.5' && /×0\.5/.test(speedUi.now), JSON.stringify(speedUi));
  await evalv(`document.querySelector('[data-practice-loop="bar"]').click()`);
  await sleep(500);
  const beforeLoop = Date.now();
  await sleep(5600); // 半速下 4/4 一小节约 4.8 秒，超过一次仍应循环播放
  const looped = await evalv(`(() => ({
    playing: !!document.querySelector('.practice-bar.is-playing'),
    bar: document.querySelector('.practice-bar.is-playing')?.dataset.bar || '',
    btn: (document.querySelector('#practicePlayBtn')?.textContent || '').trim(),
    now: (document.querySelector('#practiceNow')?.textContent || '').trim(),
    elapsed: ${Date.now() - beforeLoop}
  }))()`);
  console.log('LOOP', JSON.stringify(looped));
  check('single-bar loop keeps playing after one bar', looped.playing && looped.bar === '3' && /循环 1 小节/.test(looped.now), JSON.stringify(looped));
  await page.screenshot(out + 'practice-03-loop-bar.png');

  // 2 小节循环：在 ×1 速度下等两个小节（约 4.8 秒）循环回来仍保持播放
  await evalv(`document.querySelector('[data-practice-speed="1"]').click()`);
  await sleep(600);
  await evalv(`document.querySelector('[data-practice-loop="2"]').click()`);
  await sleep(700);
  await waitFor(`(() => { const b = document.querySelector('#practicePlayBtn'); return b && /暂停/.test(b.textContent); })()`, 8000);
  await sleep(5400);
  const loop2 = await evalv(`(() => ({
    playing: !!document.querySelector('.practice-bar.is-playing'),
    bar: document.querySelector('.practice-bar.is-playing')?.dataset.bar || '',
    btn: (document.querySelector('#practicePlayBtn')?.textContent || '').trim(),
    now: (document.querySelector('#practiceNow')?.textContent || '').trim()
  }))()`);
  console.log('LOOP2', JSON.stringify(loop2));
  check('2-bar loop keeps playing and stays in bars 3-4', loop2.playing && (loop2.bar === '3' || loop2.bar === '4') && /循环 2 小节/.test(loop2.now), JSON.stringify(loop2));
  await page.screenshot(out + 'practice-03b-loop2.png');
  await evalv(`document.querySelector('[data-practice-act="toggle"]').click()`);
  await sleep(300);

  // 点击小节正文（TAB 命中区）也从该小节起播，而不是调试编辑
  await evalv(`document.querySelector('[data-practice-loop="off"]').click()`);
  await evalv(`(() => { const n = document.querySelector('.practice-bar[data-bar="5"] .dbg-tab-hit'); n.dispatchEvent(new MouseEvent('click', { bubbles: true })); })()`);
  await sleep(500);
  const clickedBar = await evalv(`(() => ({
    bar: document.querySelector('.practice-bar.is-playing')?.dataset.bar || '',
    chip: document.querySelector('.practice-chip.is-active')?.dataset.practiceChip || '',
    debugDockHidden: !!document.getElementById('debugDock')?.hidden,
    debugBoxes: document.querySelectorAll('.dbg-tab-box').length
  }))()`);
  console.log('CLICK', JSON.stringify(clickedBar));
  check('clicking TAB inside a bar starts that bar (no debug edit)', clickedBar.bar === '5' && clickedBar.chip === '5' && clickedBar.debugDockHidden && clickedBar.debugBoxes === 0, JSON.stringify(clickedBar));
  await evalv(`document.querySelector('[data-practice-act="toggle"]').click()`);
  await sleep(300);

  // 切到高音旋律（简谱）：仍留跟练，空小节有占位
  await evalv(`document.querySelector('#modeTabs [data-part="vocals"]').click()`);
  await sleep(800);
  const voc = await evalv(`(() => ({
    view: document.querySelector('[data-view].is-active')?.dataset.view || '',
    part: document.querySelector('#modeTabs [data-part].is-active')?.dataset.part || '',
    bars: document.querySelectorAll('.practice-bar').length,
    empty: document.querySelectorAll('.practice-empty-bar').length,
    jpNotesBar9: document.querySelectorAll('.practice-bar[data-bar="9"] .jp-note').length,
    intro: (document.querySelector('.practice-intro')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 200),
    errors: [...document.querySelectorAll('.sheet-error')].map(e => e.textContent)
  }))()`);
  console.log('VOC', JSON.stringify(voc));
  check('melody keeps practice view with empty-bar placeholders', voc.view === 'practice' && voc.part === 'vocals' && voc.bars === 16 && voc.empty >= 8 && voc.errors.length === 0, JSON.stringify({ empty: voc.empty, jp: voc.jpNotesBar9 }));
  check('melody bar 9 shows jianpu notes', voc.jpNotesBar9 > 0);
  await evalv(`document.querySelector('[data-practice-start="9"]').click()`);
  await sleep(500);
  const vocPlaying = await waitFor(`(() => { const b = document.querySelector('#practicePlayBtn'); return b && /暂停/.test(b.textContent); })()`, 8000);
  const vocHl = await waitFor(`document.querySelectorAll('.practice-bar[data-bar="9"] .jp-note.is-active, .practice-bar[data-bar="9"] .jp-dash.is-active').length > 0`, 4000, 60);
  const vocState = await evalv(`(() => ({
    bar: document.querySelector('.practice-bar.is-playing')?.dataset.bar || '',
    chip: document.querySelector('.practice-chip.is-active')?.dataset.practiceChip || '',
    now: (document.querySelector('#practiceNow')?.textContent || '').trim()
  }))()`);
  console.log('VOCPLAY', JSON.stringify(vocState), 'hl=', !!vocHl);
  check('melody playback starts at bar 9 and highlights jianpu', !!vocPlaying && vocState.bar === '9' && vocState.chip === '9' && !!vocHl, JSON.stringify(vocState));
  await page.screenshot(out + 'practice-04-melody.png');
  await evalv(`document.querySelector('[data-practice-act="toggle"]').click()`);

  const errs = (page.logs || []).filter((l) => /exception|error/i.test(l.kind)).filter((l) => !/favicon|Local file|soundfont|connection refused/i.test(l.text || ''));
  console.log('LOGS', JSON.stringify(errs.slice(0, 10)));
  check('no console errors', errs.length === 0, errs.length + ' errors');
  const failed = results.filter((r) => !r.ok);
  console.log('SUMMARY', (results.length - failed.length) + '/' + results.length, 'passed');
  if (failed.length) process.exitCode = 1;
} finally {
  await page.close();
}
