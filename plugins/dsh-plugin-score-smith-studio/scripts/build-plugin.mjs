// 从运行中的网页版 (8788) 提取真实曲目/分谱/分谱块 SVG，生成插件使用的：
//   1) 只读快照 SNAPSHOT（用于「只读快照」模式与诊断信息）；
//   2) 单文件自包含的 APP_HTML（内嵌 VexFlow、曲库数据、渲染器与 app.js，供插件面板里的
//      iframe 直接运行「调试台」：吉他六线谱可试改、人声简谱可试改、增减小节、空拍位插入音符、音高/时值等）。
// 用法（在插件根目录下，用 DSH 自带的 Node）：
//   node scripts/build-plugin.mjs            # 只读快照每个模式内嵌前 3 个可渲染分谱块 + 完整调试 APP
//   node scripts/build-plugin.mjs --blocks=all   # 只读快照内嵌全部分谱块
//   node scripts/build-plugin.mjs --web=<path>   # 指定 web 目录（默认 ../score-smith-3ends/web）
//   node scripts/build-plugin.mjs --web=D:\next\score-smith-plugin\.build-web   # 调试台 staging（首遍谱数据）
// 依赖：本机 8788 服务运行中；9333 端口的 headless Edge 调试实例运行中（见 README）。
// 重要：8788 站点注册了 Service Worker（且 fetch 用 ignoreSearch 命中旧缓存），构建前必须绕 SW + 清 HTTP 缓存，
// 否则会抓到旧 JS、把过期的页面数据打进插件。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSession } from './cdp-lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const arg = process.argv.find((a) => a.startsWith('--blocks='));
const raw = arg ? arg.split('=')[1] : '3';
const maxSheets = raw === 'all' ? Infinity : Math.max(1, parseInt(raw, 10) || 3);
const SOURCE = 'http://127.0.0.1:8788/index.html';
const webArg = process.argv.find((a) => a.startsWith('--web='));
const webDir = webArg ? path.resolve(webArg.split('=')[1]) : path.resolve(root, '..', 'score-smith-3ends', 'web');

// 把三端网页版 index.html 打包成一个单文件自包含 HTML：CSS、JS 全部内联，base 指向本机 8788 让音色采样等
// 相对资源照常加载（服务未开时 app.js 会自动回退合成音色）。
function buildAppHtml(dir) {
  const indexPath = path.join(dir, 'index.html');
  if (!fs.existsSync(indexPath)) throw new Error('找不到三端网页版 index.html：' + indexPath);
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(/^[ \t]*<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\r?\n/gm, '');
  const cssPath = path.join(dir, 'assets', 'css', 'app.css');
  const css = fs.readFileSync(cssPath, 'utf8').replace(/<\/style/gi, '<\\/style');
  const cssTag = '<link rel="stylesheet" href="assets/css/app.css">';
  if (!html.includes(cssTag)) throw new Error('index.html 缺少 app.css 链接');
  html = html.replace(cssTag, () => '<style>\n' + css + '\n</style>');
  const scripts = [];
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (_m, src) => {
    const p = path.join(dir, src);
    if (!fs.existsSync(p)) throw new Error('index.html 引用的脚本不存在：' + src);
    const js = fs.readFileSync(p, 'utf8').replace(/<\/script/gi, '<\\/script');
    scripts.push(src);
    return '<script>\n' + js + '\n</script>';
  });
  if (!scripts.length) throw new Error('index.html 没有可内联的脚本');
  if (!html.includes('<head>')) throw new Error('index.html 缺少 <head>');
  html = html.replace('<head>', '<head>\n  <base href="http://127.0.0.1:8788/">');
  return { html, scripts };
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const session = await openSession({ width: 1440, height: 900, url: SOURCE });
let snapshot;
try {
  // 8788 上有 Service Worker + HTTP 缓存；不绕开的话构建会拿到旧 JS/旧数据（测试时已踩过这个坑）。
  await session.send('Network.enable');
  await session.send('Network.setCacheDisabled', { cacheDisabled: true });
  await session.send('Network.setBypassServiceWorker', { bypass: true });
  await session.send('Network.clearBrowserCache');
  await session.evaluate(`(async () => {
    localStorage.clear();
    try { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); } catch (e) {}
    try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) {}
    return true;
  })()`);
  await session.load(SOURCE + '?fresh=' + Date.now());
  await session.sleep(900);
  snapshot = await session.evaluate(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const MAX = ${Number.isFinite(maxSheets) ? maxSheets : -1};
    const data = window.SCORE_DATA;
    if (!data) throw new Error('window.SCORE_DATA 不存在');
    const q = (sel) => document.querySelector(sel);
    const text = (sel) => q(sel)?.textContent?.trim() || '';
    const article = (b) => b.title || ('第 ' + b.startBar + '–' + b.endBar + ' 小节');
    const snapshot = {
      schema: 1,
      capturedAt: new Date().toISOString(),
      source: 'http://127.0.0.1:8788/',
      appVersion: text('#platformPillText'),
      generatedAt: data.generatedAt || null,
      policy: MAX < 0 ? 'all' : MAX,
      coverageLabel: MAX < 0 ? '全部可渲染分谱块' : ('每模式前 ' + MAX + ' 个可渲染分谱块'),
      songs: [],
    };
    const songIds = [...document.querySelectorAll('#songList [data-song]')].map((n) => n.dataset.song);
    // v0.6.6 默认进入跟练页，快照需要在分块视图里抓每个分谱块的内嵌 SVG。
    const blocksBtn = [...document.querySelectorAll('[data-view="blocks"]')].find((b) => !b.disabled);
    if (blocksBtn) { blocksBtn.click(); await sleep(450); }
    for (const songId of songIds) {
      q('#songList [data-song="' + songId + '"]').click();
      await sleep(520);
      const meta = data.songs.find((s) => s.id === songId);
      if (!meta) continue;
      const coverSvg = q('.hero-cover')?.innerHTML?.trim() || '';
      const song = {
        id: meta.id,
        title: meta.title,
        subtitle: meta.subtitle || '',
        artist: meta.artist || '',
        artistShort: meta.artistShort || meta.artist || '',
        genre: meta.genre || '',
        cover: meta.cover || '',
        coverSvg,
        status: meta.status,
        statusLabel: meta.statusLabel,
        keyLabel: meta.keyLabel,
        meterLabel: meta.meterLabel,
        tempoLabel: meta.tempoLabel,
        totalBars: meta.totalBars,
        durationLabel: meta.durationLabel,
        updatedDay: meta.updatedDay || '',
        scoreLabel: meta.scoreLabel || '',
        sourceDesc: meta.sourceDesc || '',
        partCount: meta.partCount,
        defaultPart: meta.defaultPart || (meta.parts[0] && meta.parts[0].id) || null,
        parts: [],
      };
      const partIds = [...document.querySelectorAll('#modeTabs [data-part]')].map((n) => n.dataset.part);
      for (const partId of partIds) {
        const pmeta = meta.parts.find((p) => p.id === partId);
        if (!pmeta) continue;
        const tab = q('#modeTabs [data-part="' + partId + '"]');
        if (!tab) continue;
        tab.click();
        await sleep(380);
        const empty = q('.empty-panel');
        const emptyState = empty ? {
          kicker: empty.querySelector('.empty-kicker')?.textContent?.trim() || '',
          title: empty.querySelector('.empty-title')?.textContent?.trim() || '',
          desc: empty.querySelector('.empty-desc')?.textContent?.trim() || '',
        } : null;
        const cards = [...document.querySelectorAll('.block-card')];
        const renderableIndexes = (pmeta.blocks || []).map((b, i) => ((b.noteCount || 0) > 0 ? i : -1)).filter((i) => i >= 0);
        const embeddedIndexes = renderableIndexes.slice(0, MAX < 0 ? renderableIndexes.length : MAX);
        const blocks = (pmeta.blocks || []).map((b, i) => {
          const card = cards.find((c) => Number(c.dataset.block) === i);
          const svgEl = embeddedIndexes.includes(i) ? card?.querySelector('.sheet-svg') : null;
          const svg = svgEl ? svgEl.outerHTML : null;
          const emptySheet = !!card?.querySelector('.sheet-empty, .sheet-error');
          return {
            index: i,
            n: b.n,
            title: article(b),
            meta: b.meta || '',
            noteCount: b.noteCount || 0,
            lyricCount: b.lyricCount || 0,
            status: b.status || 'draft',
            startBar: b.startBar,
            endBar: b.endBar,
            empty: (b.noteCount || 0) === 0,
            emptySheet,
            hasSvg: !!svg,
            svg,
          };
        });
        const part = {
          id: pmeta.id,
          name: pmeta.name,
          fullName: pmeta.fullName || pmeta.name,
          notation: pmeta.notation,
          kind: pmeta.kind,
          status: pmeta.status,
          statusLabel: pmeta.statusLabel,
          seal: pmeta.seal || '',
          noteCount: pmeta.noteCount || 0,
          barCount: pmeta.barCount || 0,
          durationLabel: pmeta.durationLabel || '',
          blockCount: pmeta.blockCount || 0,
          defaultBlock: pmeta.defaultBlock ?? 0,
          pendingReason: pmeta.pendingReason || '',
          embeddedIndexes,
          renderableIndexes,
          emptyState,
          blocks,
        };
        song.parts.push(part);
      }
      snapshot.songs.push(song);
    }
    return snapshot;
  })()`);
} finally {
  session.close();
}

// 统计与校验
const stats = { songs: snapshot.songs.length, parts: 0, blocks: 0, renderableBlocks: 0, embeddedSvgs: 0, svgBytes: 0 };
for (const s of snapshot.songs) {
  for (const p of s.parts) {
    stats.parts += 1;
    stats.blocks += p.blocks.length;
    stats.renderableBlocks += p.renderableIndexes.length;
    for (const b of p.blocks) {
      if (b.hasSvg && b.svg) { stats.embeddedSvgs += 1; stats.svgBytes += b.svg.length; }
    }
  }
}
snapshot.stats = stats;
snapshot.clientVersion = pkg.version;
snapshot.appMode = 'full-debug-v0.6.6-lowfret';
const emptyPart = snapshot.songs.flatMap((s) => s.parts).filter((p) => p.blocks.length === 0);
if (!stats.embeddedSvgs) throw new Error('没有提取到任何 SVG，检查 8788 页面状态');
if (emptyPart.length && !emptyPart.every((p) => p.emptyState)) throw new Error('空模式缺少 emptyState');

const snapshotPath = path.join(root, 'snapshot.json');
fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));

const app = buildAppHtml(webDir);

const templatePath = path.join(root, 'client.template.js');
const template = fs.readFileSync(templatePath, 'utf8');
const marker = '/*__SNAPSHOT__*/null';
if (!template.includes(marker)) throw new Error('client.template.js 缺少 SNAPSHOT 占位标记');
const appMarker = '/*__APP_HTML__*/""';
if (!template.includes(appMarker)) throw new Error('client.template.js 缺少 APP_HTML 占位标记');
const embedded = JSON.stringify(snapshot);
let client = template.replace(marker, () => embedded);
client = client.replace(appMarker, () => JSON.stringify(app.html));
const clientPath = path.join(root, 'client.js');
fs.writeFileSync(clientPath, client);

console.log(JSON.stringify({
  stats,
  coverage: snapshot.coverageLabel,
  snapshotBytes: fs.statSync(snapshotPath).size,
  clientBytes: fs.statSync(clientPath).size,
  appHtmlBytes: Buffer.byteLength(app.html, 'utf8'),
  inlinedScripts: app.scripts,
  appVersion: snapshot.appVersion,
  parts: snapshot.songs.flatMap((s) => s.parts.map((p) => ({
    song: s.id,
    id: p.id,
    notation: p.notation,
    blocks: p.blocks.length,
    renderable: p.renderableIndexes.length,
    embedded: p.embeddedIndexes,
    emptyState: p.emptyState ? p.emptyState.title : undefined,
  }))),
}, null, 2));
