/* 制谱师 · 调试台 — DSH 测试版插件（v0.6.6 参考式低把位自动编排 + 指法连续性 + 跟练播放 + 调试台 + 只读快照）。
 * 运行时代码由 scripts/build-plugin.mjs 把 SNAPSHOT 和单文件 APP_HTML 注入本模板后写入 client.js。
 * 默认在面板内用 iframe srcDoc 运行调试台完整前端（16 小节可弹样例：古典吉他六线谱 Capo 1 + 高音旋律简谱；
 * TAB 可点音组改音高/时值、点空拍位加音、分谱块末尾增减小节；简谱可试改；撤销重做/草稿自动保存）；
 * 也可切到只读快照与调试信息。不会修改会话列表、不会访问 DSH host。调试改动先在插件内验收，定稿后再发布三端。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-plugin-score-smith-debug',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useMemo, useRef, useEffect, useCallback } = React;

    const SNAPSHOT = /*__SNAPSHOT__*/null;
    const APP_HTML = /*__APP_HTML__*/"";
    const APP_SOURCE = 'http://127.0.0.1:8788/';
    const NS = 'score-smith-debug';
    const PANEL_ID = 'score-smith-debug';
    const VERSION = (SNAPSHOT && SNAPSHOT.clientVersion) || '0.1.0';

    const DICT = {
      zh: {
        title: '制谱师 · 调试台',
        badge: '测试版',
        openWeb: '打开完整网页版',
        openWebShort: '在网页版查看',
        copyDiag: '复制诊断',
        copiedDiag: '诊断信息已复制',
        copyFailed: '复制失败，请在「数据」页手动复制',
        notice: '只读快照：不改会话列表，也不改 DSH 主机；谱面来自本机三端网页版的真实渲染结果。',
        appTitle: '制谱师 · 调试台',
        appHint: 'v0.6.6 参考式低把位编排 + 跟练（16 小节）：默认进入古典吉他跟练，逐小节播放、1×/0.75×/0.5× 变速、循环 1/2/4/8 小节或整段 · 自动选 Capo 4 / A 调指法（相对品位≤5、同音组跨度≤3、换把≤3 品、0 超限、QA 通过）· 跟练高亮同时只亮一个音组 · 可切合谱调试试改音符/时值/空拍/小节 · 只读快照留存',
        appSnapshot: '只读快照',
        appOpen: '打开合谱调试',
        appNewWindow: '新窗口打开',
        appIframeTitle: '制谱师 · 合谱调试',
        dataPrefix: '数据源',
        songs: '曲目',
        songParts: '{n} 个分谱 · {status}',
        footStats: '{songs} 首曲目 · {parts} 个模式 · {blocks} 个分谱块',
        embedFoot: '内嵌 SVG {embedded} / 可渲染 {total}',
        readonly: '只读快照',
        snapshotLabel: '快照概况',
        metaKey: '调式',
        metaMeter: '拍号',
        metaTempo: '速度',
        metaBars: '小节',
        metaDuration: '时长',
        barsUnit: '小节',
        songWord: '曲目',
        partModes: '分谱模式',
        scoreBlocks: '分谱块',
        noBlocksShort: '该模式没有分谱块',
        viewLabel: '视图',
        viewSheet: '谱面',
        viewSvg: 'SVG 源码',
        viewData: '数据',
        debugBar: '调试栏',
        embeddedTag: '内嵌 SVG',
        notEmbeddedTag: '未内嵌',
        emptyTag: '空拍',
        blockAria: '分谱块 {n} · {title} · {state}',
        copySvg: '复制 SVG',
        copied: '已复制',
        nothingToCopy: '当前没有可复制的内容',
        statusReady: '已校订',
        statusDraft: '初稿',
        statusPending: '待确认',
        statusEmpty: '空拍',
        emptyBlockTitle: '这一块是空拍',
        emptyBlockDesc: '当前曲谱数据里，这个分谱块还没有可记谱的音符；三端网页版也显示为空拍。',
        notEmbeddedTitle: '这块谱面没有内嵌到调试快照',
        notEmbeddedDesc: '为了控制插件体积，快照只内嵌了部分分谱块。要看全部谱面，可以打开完整网页版，或重新生成快照：',
        embedHint: '当前模式已内嵌 {embedded} / {renderable} 个可渲染分谱块。',
        pendingKicker: 'PENDING · 未生成',
        noBlocksTitle: '这个模式还没有可显示的谱面',
        noBlocksDesc: '它已经登记在曲目里，但还没有拆分出可渲染的分谱块。',
        sourceTitle: 'SVG 源码',
        dataTitle: '调试数据',
        dataMeta: '快照 + 当前选择（不含 SVG 正文）',
        copyData: '复制数据',
        debugTitle: '调试信息',
        selection: '当前选择',
        kSong: '曲目',
        kPart: '模式',
        kBlock: '分谱块',
        kView: '视图',
        snapshotInfo: '快照',
        coverage: '覆盖策略',
        embeddedLabel: '内嵌进度',
        embedStats: '内嵌 {embedded} / 可渲染 {renderable}',
        scaleStats: '{songs} 首 · {parts} 模式 · {blocks} 块',
        svgBytes: '内嵌 SVG 体积',
        capturedLabel: '抓取时间',
        appVersionLabel: '网页版版本',
        hostEnv: '宿主环境',
        viewport: '视口',
        slotInfo: '插槽',
        actionLog: '操作日志',
        copyDiagJson: '复制诊断 JSON',
        fatalTitle: '快照没有载入',
        fatalDesc: '请重新运行 node scripts/build-plugin.mjs 生成 client.js 后再启用插件。',
      },
      en: {
        title: 'Score Smith · Debug Bench',
        badge: 'TEST BUILD',
        openWeb: 'Open full web app',
        openWebShort: 'Open in web app',
        copyDiag: 'Copy diagnostics',
        copiedDiag: 'Diagnostics copied',
        copyFailed: 'Copy failed — copy manually from the Data tab',
        notice: 'Read-only snapshot: session list and DSH host are untouched. Scores come from the real local web app render.',
        appTitle: 'Score Smith · Debug Bench',
        appHint: 'v0.6.6 reference-style low-position arrangement + practice (16 bars): opens on guitar practice with per-bar playback, 1×/0.75×/0.5× speed, 1/2/4/8-bar or full-range loops · automatic Capo 4 / A-shape fingering (≤5th position, ≤3-fret group span, ≤3-fret shifts, 0 violations, QA passed) · only one note-group highlight at a time · switch to the debug bench to edit notes/durations/slots/bars · read-only snapshot kept',
        appSnapshot: 'Read-only snapshot',
        appOpen: 'Open debug workbench',
        appNewWindow: 'Open in new window',
        appIframeTitle: 'Score Smith · Score Debug',
        dataPrefix: 'Source',
        songs: 'Songs',
        songParts: '{n} parts · {status}',
        footStats: '{songs} songs · {parts} modes · {blocks} blocks',
        embedFoot: 'Embedded SVGs {embedded} / {total} renderable',
        readonly: 'Read-only snapshot',
        snapshotLabel: 'Snapshot',
        metaKey: 'Key',
        metaMeter: 'Meter',
        metaTempo: 'Tempo',
        metaBars: 'Bars',
        metaDuration: 'Length',
        barsUnit: 'bars',
        songWord: 'Song',
        partModes: 'Part modes',
        scoreBlocks: 'Score blocks',
        noBlocksShort: 'No blocks in this mode',
        viewLabel: 'View',
        viewSheet: 'Sheet',
        viewSvg: 'SVG source',
        viewData: 'Data',
        debugBar: 'Debug',
        embeddedTag: 'SVG embedded',
        notEmbeddedTag: 'Not embedded',
        emptyTag: 'Empty',
        blockAria: 'Score block {n} · {title} · {state}',
        copySvg: 'Copy SVG',
        copied: 'Copied',
        nothingToCopy: 'Nothing to copy',
        statusReady: 'Reviewed',
        statusDraft: 'Draft',
        statusPending: 'Pending',
        statusEmpty: 'Empty',
        emptyBlockTitle: 'This block is empty',
        emptyBlockDesc: 'The score data has no notatable notes in this block yet; the web app also shows an empty bar here.',
        notEmbeddedTitle: 'This sheet is not in the debug snapshot',
        notEmbeddedDesc: 'To keep the plugin small, only some blocks are embedded. Open the full web app, or rebuild the snapshot with all blocks:',
        embedHint: '{embedded} of {renderable} renderable blocks are embedded for this mode.',
        pendingKicker: 'PENDING · NOT GENERATED',
        noBlocksTitle: 'No sheet blocks in this mode yet',
        noBlocksDesc: 'The mode is registered on this song, but no renderable score blocks have been split out yet.',
        sourceTitle: 'SVG source',
        dataTitle: 'Debug data',
        dataMeta: 'Snapshot + current selection (SVG body omitted)',
        copyData: 'Copy data',
        debugTitle: 'Debug info',
        selection: 'Selection',
        kSong: 'Song',
        kPart: 'Mode',
        kBlock: 'Block',
        kView: 'View',
        snapshotInfo: 'Snapshot',
        coverage: 'Coverage',
        embeddedLabel: 'Embedded',
        embedStats: 'Embedded {embedded} / renderable {renderable}',
        scaleStats: '{songs} songs · {parts} modes · {blocks} blocks',
        svgBytes: 'Embedded SVG size',
        capturedLabel: 'Captured',
        appVersionLabel: 'Web version',
        hostEnv: 'Host',
        viewport: 'Viewport',
        slotInfo: 'Slots',
        actionLog: 'Action log',
        copyDiagJson: 'Copy debug JSON',
        fatalTitle: 'Snapshot is missing',
        fatalDesc: 'Run node scripts/build-plugin.mjs to generate client.js, then enable the plugin again.',
      },
    };

    const CSS = `
      .ssdbg-root {
        /* DSH 的 bg-* token 会随宿主主题变成透明/半透明（壁纸会透出来），
         * 调试台自带深色工作区底色，只借用宿主的壁纸氛围做一层毛玻璃，不再直接拿 bg token 当不透明背景。 */
        --ssdbg-bg: #12100e;
        --ssdbg-layer: rgba(27, 24, 20, .80);
        --ssdbg-layer2: rgba(42, 37, 31, .88);
        --ssdbg-overlay: #26221d;
        --ssdbg-border: rgba(246, 232, 208, .12);
        --ssdbg-border2: rgba(246, 232, 208, .22);
        --ssdbg-text: #f3ede2;
        --ssdbg-text2: #c1b6a4;
        --ssdbg-text3: #938675;
        --ssdbg-success: #5cc59a;
        --ssdbg-warn: #d9a441;
        --ssdbg-error: #e0625a;
        --ssdbg-accent: #e8683c;
        --ssdbg-ink: #1f1711;
        --ssdbg-serif: "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif;
        --ssdbg-sans: "Noto Sans SC", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif;
        --ssdbg-mono: "Cascadia Code", "Cascadia Mono", Consolas, "SFMono-Regular", "Menlo", monospace;
        --ssdbg-latin: "Palatino Linotype", "Iowan Old Style", Georgia, "Times New Roman", serif;
        height: 100%;
        min-height: 0;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        flex: 1 1 auto;
        align-self: stretch;
        contain: inline-size; /* 不把内部谱面/卡片的最小内容宽传给 DSH 的主槽，避免把主区撑出窗口 */
        overflow-x: hidden;
        overflow-y: auto;
        background:
          radial-gradient(1100px 420px at 88% -8%, rgba(232, 104, 60, .11), transparent 62%),
          linear-gradient(165deg, rgba(18, 16, 14, .955), rgba(12, 11, 10, .975));
        backdrop-filter: blur(22px) saturate(1.12);
        color: var(--ssdbg-text);
        font-family: var(--ssdbg-sans);
        -webkit-font-smoothing: antialiased;
        scrollbar-width: thin;
        scrollbar-color: var(--ssdbg-border2) transparent;
      }
      .ssdbg-root *, .ssdbg-root *::before, .ssdbg-root *::after { box-sizing: border-box; }
      .ssdbg-root button { font: inherit; }
      .ssdbg-root :where(button, a, pre[tabindex]):focus-visible { outline: 2px solid var(--ssdbg-accent); outline-offset: 2px; }
      .ssdbg-wrap { width: 100%; max-width: 1360px; min-width: 0; margin: 0 auto; padding: 22px clamp(14px, 2.2vw, 30px) 38px; display: flex; flex-direction: column; gap: 12px; }
      .ssdbg-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
      .ssdbg-brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
      .ssdbg-brandmark { width: 40px; height: 40px; border-radius: 12px; background: linear-gradient(145deg, #f07a4a, #d8522d); color: #fff7ec; display: inline-flex; align-items: center; justify-content: center; box-shadow: 0 8px 20px -10px rgba(232,104,60,.65); flex: none; }
      .ssdbg-kicker { display: block; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; color: var(--ssdbg-text3); font-weight: 650; }
      .ssdbg-title { margin: 2px 0 0; font: 600 22px/1.2 var(--ssdbg-serif); letter-spacing: .02em; color: var(--ssdbg-text); }
      .ssdbg-head-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .ssdbg-testpill { display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 11px; border-radius: 999px; border: 1px solid var(--ssdbg-border); background: var(--ssdbg-layer); color: var(--ssdbg-text2); font-size: 11px; font-weight: 600; letter-spacing: .04em; white-space: nowrap; }
      .ssdbg-testpill::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--ssdbg-accent); box-shadow: 0 0 0 3px rgba(232,104,60,.15); }
      .ssdbg-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--ssdbg-border2); background: var(--ssdbg-layer); color: var(--ssdbg-text); font: 500 12.5px/1 var(--ssdbg-sans); text-decoration: none; cursor: pointer; transition: background .15s, border-color .15s, color .15s, transform .1s; white-space: nowrap; }
      .ssdbg-btn:hover { background: var(--ssdbg-layer2); border-color: var(--ssdbg-text3); }
      .ssdbg-btn:active { transform: translateY(1px); }
      .ssdbg-btn.is-primary { background: var(--ssdbg-accent); color: #1d130d; border-color: transparent; font-weight: 650; }
      .ssdbg-btn.is-primary:hover { background: #f07a4a; border-color: transparent; }
      .ssdbg-btn.is-small { min-height: 28px; padding: 0 9px; border-radius: 8px; font-size: 11.5px; gap: 5px; }
      .ssdbg-btn.is-wide { width: 100%; }
      .ssdbg-notice { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 12px; border: 1px solid var(--ssdbg-border); background: var(--ssdbg-layer); border-radius: 12px; font-size: 11.5px; color: var(--ssdbg-text2); line-height: 1.55; }
      .ssdbg-notice-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--ssdbg-accent); flex: none; }
      .ssdbg-notice-main { flex: 1 1 280px; min-width: 0; }
      .ssdbg-notice-meta { color: var(--ssdbg-text3); white-space: nowrap; }
      .ssdbg-layout { display: grid; grid-template-columns: 228px minmax(0, 1fr); gap: 16px; align-items: start; min-width: 0; max-width: 100%; }
      .ssdbg-songs { position: sticky; top: 12px; background: var(--ssdbg-layer); border: 1px solid var(--ssdbg-border); border-radius: 16px; padding: 10px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
      .ssdbg-songs-head { display: flex; align-items: center; justify-content: space-between; padding: 4px 4px 2px; }
      .ssdbg-section-label { font-size: 10.5px; letter-spacing: .1em; text-transform: uppercase; font-weight: 650; color: var(--ssdbg-text3); }
      .ssdbg-count { font: 12px/1 var(--ssdbg-mono); color: var(--ssdbg-text3); }
      .ssdbg-songlist { display: flex; flex-direction: column; gap: 4px; }
      .ssdbg-song { display: flex; align-items: center; gap: 9px; width: 100%; min-width: 0; padding: 8px 8px 8px 9px; border-radius: 12px; border: 1px solid transparent; background: transparent; color: inherit; text-align: left; cursor: pointer; position: relative; transition: background .15s, border-color .15s; }
      .ssdbg-song:hover { background: var(--ssdbg-layer2); }
      .ssdbg-song.is-active { background: var(--ssdbg-layer2); border-color: var(--ssdbg-border2); }
      .ssdbg-song.is-active::before { content: ''; position: absolute; left: -1px; top: 12px; bottom: 12px; width: 3px; border-radius: 3px; background: var(--ssdbg-accent); }
      .ssdbg-cover { width: 42px; height: 42px; border-radius: 10px; overflow: hidden; flex: none; background: var(--ssdbg-layer2); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); }
      .ssdbg-cover svg, .ssdbg-hero-cover svg { display: block; width: 100%; height: 100%; }
      .ssdbg-song-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .ssdbg-song-title { font: 600 13px/1.3 var(--ssdbg-serif); color: var(--ssdbg-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ssdbg-song-sub { font-size: 11px; line-height: 1.35; color: var(--ssdbg-text2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 148px; }
      .ssdbg-song-meta { font-size: 10.5px; line-height: 1.35; color: var(--ssdbg-text3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 148px; }
      .ssdbg-songs-foot { border-top: 1px solid var(--ssdbg-border); padding: 10px 4px 2px; display: flex; flex-direction: column; gap: 3px; }
      .ssdbg-foot-kicker { font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: var(--ssdbg-text3); font-weight: 650; }
      .ssdbg-foot-line { font-size: 11px; line-height: 1.5; color: var(--ssdbg-text2); }
      .ssdbg-foot-line.is-dim { color: var(--ssdbg-text3); }
      .ssdbg-foot-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--ssdbg-text3); margin-top: 2px; }
      .ssdbg-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--ssdbg-success); flex: none; }
      .ssdbg-main { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
      .ssdbg-hero { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border: 1px solid var(--ssdbg-border); background: var(--ssdbg-layer); border-radius: 18px; min-width: 0; }
      .ssdbg-hero-cover { width: 78px; height: 78px; border-radius: 16px; overflow: hidden; flex: none; box-shadow: 0 12px 26px -16px rgba(0,0,0,.65), inset 0 0 0 1px rgba(255,255,255,.08); }
      .ssdbg-hero-body { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
      .ssdbg-hero-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .ssdbg-hero-title { margin: 0; font: 600 clamp(24px, 2.2vw, 31px)/1.15 var(--ssdbg-serif); letter-spacing: .02em; color: var(--ssdbg-text); overflow-wrap: anywhere; }
      .ssdbg-hero-sub { margin: 0; font: italic 12px/1.45 var(--ssdbg-latin); color: var(--ssdbg-text2); overflow-wrap: anywhere; }
      .ssdbg-meta { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 7px 0 0; padding: 0; }
      .ssdbg-meta-item { display: flex; flex-direction: column; gap: 2px; }
      .ssdbg-meta-label { font-size: 10px; letter-spacing: .06em; color: var(--ssdbg-text3); margin: 0; }
      .ssdbg-meta-value { margin: 0; font: 600 12.5px/1.35 var(--ssdbg-mono); color: var(--ssdbg-text); white-space: nowrap; }
      .ssdbg-hero-side { align-self: flex-start; display: flex; flex-direction: column; align-items: flex-end; gap: 5px; flex: none; }
      .ssdbg-badge { display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; border-radius: 999px; border: 1px solid var(--ssdbg-border); font-size: 10.5px; line-height: 1.2; color: var(--ssdbg-text2); white-space: nowrap; }
      .ssdbg-badge::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: currentColor; opacity: .8; }
      .ssdbg-badge.is-ready { color: var(--ssdbg-success); }
      .ssdbg-badge.is-draft { color: var(--ssdbg-warn); }
      .ssdbg-modes { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 6px; border: 1px solid var(--ssdbg-border); background: var(--ssdbg-layer); border-radius: 14px; }
      .ssdbg-modes-label { font-size: 10.5px; letter-spacing: .08em; color: var(--ssdbg-text3); font-weight: 650; padding-left: 8px; white-space: nowrap; }
      .ssdbg-parttabs { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
      .ssdbg-part { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px 0 7px; border-radius: 10px; border: 1px solid transparent; background: transparent; color: var(--ssdbg-text2); font: 500 12.5px/1 var(--ssdbg-sans); cursor: pointer; transition: background .15s, color .15s, border-color .15s; }
      .ssdbg-part:hover { background: var(--ssdbg-layer2); color: var(--ssdbg-text); }
      .ssdbg-part.is-active { background: #f2e7d3; color: var(--ssdbg-ink); border-color: #f2e7d3; font-weight: 650; }
      .ssdbg-part-mono { width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; background: rgba(127,127,127,.17); font: 600 11px/1 var(--ssdbg-serif); }
      .ssdbg-part.is-active .ssdbg-part-mono { background: rgba(60, 40, 20, .13); }
      .ssdbg-part-sep { opacity: .3; font-size: 11px; }
      .ssdbg-part-kind { font-size: 11px; color: var(--ssdbg-text3); }
      .ssdbg-part.is-active .ssdbg-part-kind { color: #62513f; opacity: 1; }
      .ssdbg-status-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ssdbg-text3); flex: none; margin-left: 1px; }
      .ssdbg-status-dot.is-ready { background: var(--ssdbg-success); }
      .ssdbg-status-dot.is-draft { background: var(--ssdbg-accent); }
      .ssdbg-status-dot.is-pending { background: transparent; box-shadow: inset 0 0 0 1.5px var(--ssdbg-text3); }
      .ssdbg-toolbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px 14px; flex-wrap: wrap; padding: 0 2px; }
      .ssdbg-blockgroup { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; flex: 1 1 260px; }
      .ssdbg-tool-label { font-size: 10.5px; letter-spacing: .08em; color: var(--ssdbg-text3); font-weight: 650; white-space: nowrap; }
      .ssdbg-blockchips { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; min-width: 0; }
      .ssdbg-chip { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 8px; border-radius: 9px; border: 1px solid var(--ssdbg-border); background: var(--ssdbg-layer); color: var(--ssdbg-text2); font: 500 12px/1 var(--ssdbg-mono); cursor: pointer; transition: background .15s, border-color .15s, color .15s; }
      .ssdbg-chip:hover { background: var(--ssdbg-layer2); color: var(--ssdbg-text); }
      .ssdbg-chip.is-active { border-color: var(--ssdbg-accent); background: rgba(232,104,60,.14); color: var(--ssdbg-text); box-shadow: inset 0 0 0 1px rgba(232,104,60,.22); }
      .ssdbg-chipmark { width: 6px; height: 6px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--ssdbg-text3); flex: none; }
      .ssdbg-chipmark.is-embedded { background: var(--ssdbg-accent); box-shadow: none; }
      .ssdbg-chipmark.is-empty { opacity: .55; }
      .ssdbg-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .ssdbg-viewtabs { display: flex; align-items: center; gap: 2px; padding: 3px; border-radius: 11px; border: 1px solid var(--ssdbg-border); background: var(--ssdbg-layer); }
      .ssdbg-viewbtn { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 9px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--ssdbg-text2); font: 500 11.5px/1 var(--ssdbg-sans); cursor: pointer; white-space: nowrap; }
      .ssdbg-viewbtn:hover { color: var(--ssdbg-text); }
      .ssdbg-viewbtn.is-active { background: var(--ssdbg-layer2); border-color: var(--ssdbg-border2); color: var(--ssdbg-text); font-weight: 600; }
      .ssdbg-debugtoggle { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--ssdbg-border); background: transparent; color: var(--ssdbg-text2); font: 500 11.5px/1 var(--ssdbg-sans); cursor: pointer; white-space: nowrap; }
      .ssdbg-debugtoggle:hover { color: var(--ssdbg-text); background: var(--ssdbg-layer); }
      .ssdbg-debugtoggle.is-on { color: var(--ssdbg-text); border-color: var(--ssdbg-border2); background: var(--ssdbg-layer); }
      .ssdbg-work { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-items: start; min-width: 0; }
      .ssdbg-work.has-debug { grid-template-columns: minmax(0, 1fr) 262px; }
      .ssdbg-viewer { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
      .ssdbg-paper { background-color: #f7f0e2; background-image: radial-gradient(rgba(112,86,55,.055) 1px, transparent 1px); background-size: 5px 5px; color: #261f17; border-radius: 18px; border: 1px solid rgba(63,46,27,.22); box-shadow: 0 18px 42px -26px rgba(0,0,0,.7), inset 0 1px 0 rgba(255,255,255,.6); padding: 16px 20px 20px; overflow: hidden; min-height: 300px; display: flex; flex-direction: column; }
      .ssdbg-paper-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
      .ssdbg-paper-id { display: flex; align-items: baseline; gap: 10px; min-width: 0; }
      .ssdbg-paper-no { font: italic 600 22px/1 var(--ssdbg-latin); color: #c05a32; letter-spacing: .02em; flex: none; }
      .ssdbg-paper-titles { min-width: 0; }
      .ssdbg-paper-title { margin: 0; font: 600 17px/1.3 var(--ssdbg-serif); color: #221b14; overflow-wrap: anywhere; }
      .ssdbg-paper-meta { margin: 2px 0 0; font-size: 11.5px; color: #776a58; line-height: 1.45; }
      .ssdbg-paper-tags { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
      .ssdbg-tag { display: inline-flex; align-items: center; height: 23px; padding: 0 8px; border-radius: 999px; border: 1px solid rgba(70,52,31,.22); color: #6e5f4c; font-size: 10.5px; white-space: nowrap; background: rgba(255,252,244,.35); }
      .ssdbg-tag.is-draft { color: #a45728; border-color: rgba(164,87,40,.35); }
      .ssdbg-tag.is-ready { color: #416b4d; border-color: rgba(65,107,77,.35); }
      .ssdbg-tag.is-accent { color: #a84a24; border-color: rgba(192,90,50,.42); background: rgba(232,104,60,.08); }
      .ssdbg-paper-copy { display: inline-flex; align-items: center; gap: 4px; height: 23px; padding: 0 7px; border-radius: 999px; border: 1px solid rgba(70,52,31,.2); background: transparent; color: #6f604d; font: 500 10.5px/1 var(--ssdbg-sans); cursor: pointer; }
      .ssdbg-paper-copy:hover { color: #33271c; border-color: rgba(70,52,31,.45); background: rgba(255,255,255,.3); }
      .ssdbg-paper-rule { height: 1px; background: linear-gradient(90deg, rgba(71,53,31,.23), rgba(71,53,31,.08)); margin: 12px 0 4px; flex: none; }
      .ssdbg-paper-body { padding-top: 4px; flex: 1; display: flex; flex-direction: column; justify-content: center; min-width: 0; }
      .ssdbg-paper-body svg, .ssdbg-paper-body .sheet-svg { width: 100%; height: auto; display: block; }
      .ssdbg-emptybody { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; padding: 22px 16px 18px; min-height: 190px; }
      .ssdbg-empty-ico { width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; border: 1px solid rgba(104,80,50,.25); color: #a85a34; background: rgba(255,252,244,.4); }
      .ssdbg-empty-title { margin: 0; font: 600 18px/1.35 var(--ssdbg-serif); color: #241c14; overflow-wrap: anywhere; }
      .ssdbg-empty-desc { margin: 0; max-width: 560px; font-size: 12.5px; line-height: 1.75; color: #6c5e4c; overflow-wrap: anywhere; }
      .ssdbg-empty-kicker { display: inline-flex; align-items: center; height: 23px; padding: 0 9px; border-radius: 999px; border: 1px solid rgba(104,80,50,.24); color: #8b5a35; font: 500 10px/1 var(--ssdbg-sans); letter-spacing: .09em; text-transform: uppercase; background: rgba(255,252,244,.35); }
      .ssdbg-cmd { display: inline-block; max-width: 100%; padding: 5px 9px; border-radius: 7px; border: 1px solid rgba(104,80,50,.2); background: rgba(255,252,244,.55); color: #5b4632; font: 500 11px/1.5 var(--ssdbg-mono); overflow-wrap: anywhere; text-align: left; }
      .ssdbg-empty-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 2px; }
      .ssdbg-paper-link { display: inline-flex; align-items: center; gap: 5px; height: 32px; padding: 0 12px; border-radius: 9px; border: 1px solid rgba(76,56,33,.3); color: #3b2c1c; font: 600 11.5px/1 var(--ssdbg-sans); text-decoration: none; background: rgba(255,252,244,.45); }
      .ssdbg-paper-link:hover { background: rgba(255,255,255,.72); border-color: rgba(76,56,33,.5); }
      .ssdbg-surface { background: var(--ssdbg-layer); border: 1px solid var(--ssdbg-border); border-radius: 18px; overflow: hidden; min-width: 0; display: flex; flex-direction: column; min-height: 300px; }
      .ssdbg-surface-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--ssdbg-border); flex-wrap: wrap; }
      .ssdbg-surface-title { font: 600 14px/1.3 var(--ssdbg-serif); color: var(--ssdbg-text); }
      .ssdbg-surface-meta { font-size: 11px; color: var(--ssdbg-text3); margin-top: 2px; line-height: 1.4; overflow-wrap: anywhere; }
      .ssdbg-surface-actions { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
      .ssdbg-surface-bytes { font: 11px/1 var(--ssdbg-mono); color: var(--ssdbg-text3); }
      .ssdbg-pre { margin: 0; padding: 14px 16px 18px; background: transparent; color: var(--ssdbg-text2); font: 11.5px/1.65 var(--ssdbg-mono); white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; max-height: 560px; overflow: auto; tab-size: 2; flex: 1; }
      .ssdbg-surface .ssdbg-empty-title { color: var(--ssdbg-text); }
      .ssdbg-surface .ssdbg-empty-desc { color: var(--ssdbg-text2); }
      .ssdbg-surface .ssdbg-empty-ico { color: var(--ssdbg-text2); border-color: var(--ssdbg-border); background: var(--ssdbg-layer2); }
      .ssdbg-surface .ssdbg-empty-kicker { color: var(--ssdbg-text2); border-color: var(--ssdbg-border); background: transparent; }
      .ssdbg-surface .ssdbg-cmd { background: var(--ssdbg-layer2); border-color: var(--ssdbg-border); color: var(--ssdbg-text2); }
      .ssdbg-surface .ssdbg-paper-link { color: var(--ssdbg-text); border-color: var(--ssdbg-border2); background: var(--ssdbg-layer2); }
      .ssdbg-surface .ssdbg-paper-link:hover { border-color: var(--ssdbg-text3); }
      .ssdbg-debug { position: sticky; top: 12px; display: flex; flex-direction: column; gap: 11px; padding: 13px; border: 1px solid var(--ssdbg-border); background: var(--ssdbg-layer); border-radius: 16px; min-width: 0; }
      .ssdbg-debug-head { display: flex; align-items: center; gap: 7px; font: 600 12.5px/1.3 var(--ssdbg-sans); color: var(--ssdbg-text); }
      .ssdbg-livedot { width: 6px; height: 6px; border-radius: 50%; background: var(--ssdbg-success); box-shadow: 0 0 0 3px rgba(75,191,147,.14); flex: none; }
      .ssdbg-debug-mode { margin-left: auto; font-size: 10px; color: var(--ssdbg-text3); letter-spacing: .08em; text-transform: uppercase; border: 1px solid var(--ssdbg-border); border-radius: 999px; padding: 2px 7px; white-space: nowrap; }
      .ssdbg-debug-section { display: flex; flex-direction: column; gap: 5px; padding-top: 10px; border-top: 1px solid var(--ssdbg-border); min-width: 0; }
      .ssdbg-debug-label { font-size: 10px; letter-spacing: .1em; text-transform: uppercase; font-weight: 650; color: var(--ssdbg-text3); }
      .ssdbg-kvrow { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; font-size: 11.5px; line-height: 1.5; min-width: 0; }
      .ssdbg-kvkey { color: var(--ssdbg-text3); flex: none; }
      .ssdbg-kvval { color: var(--ssdbg-text); text-align: right; min-width: 0; overflow-wrap: anywhere; }
      .ssdbg-kvval.is-mono { font-family: var(--ssdbg-mono); font-size: 11px; }
      .ssdbg-progress { height: 5px; border-radius: 999px; background: var(--ssdbg-layer2); overflow: hidden; margin: 2px 0 3px; box-shadow: inset 0 0 0 1px var(--ssdbg-border); }
      .ssdbg-progress > span { display: block; height: 100%; border-radius: 999px; background: var(--ssdbg-accent); }
      .ssdbg-log { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; max-height: 124px; overflow: auto; }
      .ssdbg-log li { display: flex; gap: 6px; align-items: baseline; font: 10.5px/1.5 var(--ssdbg-mono); color: var(--ssdbg-text2); min-width: 0; }
      .ssdbg-logtime { color: var(--ssdbg-text3); flex: none; }
      .ssdbg-logtext { overflow-wrap: anywhere; }
      .ssdbg-debug-actions { display: flex; flex-direction: column; gap: 6px; padding-top: 2px; }
      .ssdbg-toast { position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 7px; padding: 9px 14px; border-radius: 12px; border: 1px solid var(--ssdbg-border2); background: var(--ssdbg-overlay); color: var(--ssdbg-text); font: 500 12px/1.3 var(--ssdbg-sans); box-shadow: 0 16px 40px -16px rgba(0,0,0,.7); z-index: 60; max-width: calc(100vw - 32px); backdrop-filter: blur(10px); }
      .ssdbg-fatal { display: flex; flex-direction: column; gap: 8px; align-items: center; justify-content: center; min-height: 260px; text-align: center; padding: 30px; color: var(--ssdbg-text2); }
      @media (max-width: 1420px) {
        .ssdbg-work.has-debug { grid-template-columns: minmax(0, 1fr); }
        .ssdbg-debug { position: static; }
      }
      @media (max-width: 980px) {
        .ssdbg-wrap { padding: 16px 12px 28px; }
        .ssdbg-layout { grid-template-columns: minmax(0, 1fr); }
        .ssdbg-songs { position: static; }
        .ssdbg-songlist { flex-direction: row; overflow-x: auto; padding-bottom: 2px; }
        .ssdbg-song { flex: 0 0 auto; width: 214px; }
        .ssdbg-hero { align-items: flex-start; }
        .ssdbg-hero-cover { width: 58px; height: 58px; border-radius: 12px; }
        .ssdbg-hero-side { align-items: flex-start; }
        .ssdbg-paper { padding: 13px 13px 15px; }
      }
      @media (max-width: 560px) {
        .ssdbg-head-actions { width: 100%; }
        .ssdbg-title { font-size: 19px; }
        .ssdbg-notice-meta { white-space: normal; }
        .ssdbg-paper-head { flex-direction: column; }
        .ssdbg-paper-tags { justify-content: flex-start; }
        .ssdbg-viewtabs { flex-wrap: wrap; }
      }
      @media (prefers-reduced-motion: reduce) {
        .ssdbg-root * { transition: none !important; animation: none !important; }
      }
      /* ---------- v0.6 合谱调试（完整交互 iframe）外壳 ---------- */
      .ssdbg-apphost {
        --ssdbg-serif: "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif;
        --ssdbg-sans: "Noto Sans SC", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif;
        box-sizing: border-box;
        position: relative;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        flex: 1 1 auto;
        align-self: stretch;
        height: 100%;
        min-height: 0;
        display: flex;
        flex-direction: column;
        contain: inline-size;
        overflow: hidden;
        background: #12100d;
        color: #f3ede2;
        font-family: var(--ssdbg-sans);
      }
      .ssdbg-apphost *, .ssdbg-apphost *::before, .ssdbg-apphost *::after { box-sizing: border-box; }
      .ssdbg-appbar {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
        flex-wrap: wrap;
        padding: 8px 12px;
        background: #181511;
        border-bottom: 1px solid #2c251d;
      }
      .ssdbg-appbrand { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
      .ssdbg-appbrand strong { font: 600 14px/1.2 var(--ssdbg-serif); color: #f4ead8; letter-spacing: .02em; }
      .ssdbg-appbrand .ssdbg-appbadge { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 999px; background: rgba(232, 104, 60, .16); color: #f0a27f; font-size: 10.5px; font-weight: 650; letter-spacing: .04em; white-space: nowrap; }
      .ssdbg-appbrand em { font-style: normal; font-size: 11px; line-height: 1.5; color: #b7a895; }
      .ssdbg-appbar-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .ssdbg-apphost .ssdbg-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 28px; padding: 0 9px; border-radius: 8px; border: 1px solid #3b3228; background: #241f1a; color: #f3ede2; font: 500 11.5px/1 var(--ssdbg-sans); text-decoration: none; cursor: pointer; white-space: nowrap; }
      .ssdbg-apphost .ssdbg-btn:hover { background: #2f2821; border-color: #6b5a49; }
      .ssdbg-apphost .ssdbg-btn:active { transform: translateY(1px); }
      .ssdbg-apphost .ssdbg-btn:focus-visible { outline: 2px solid #e8683c; outline-offset: 2px; }
      .ssdbg-apphost .ssdbg-btn.is-primary { background: #e8683c; color: #1d130d; border-color: transparent; font-weight: 650; }
      .ssdbg-apphost .ssdbg-btn.is-primary:hover { background: #f07a4a; }
      .ssdbg-appframe { flex: 1 1 auto; display: block; width: 100%; min-height: 0; border: 0; background: #12100d; }
      @media (max-width: 720px) {
        .ssdbg-appbar { padding: 6px 8px; }
        .ssdbg-appbrand em { display: none; }
      }
    `;

    /* ---------- 工具函数 ---------- */
    const cx = (...xs) => xs.filter(Boolean).join(' ');
    const pad2 = (n) => String(n).padStart(2, '0');
    const fmt = (t, key, vars) => {
      let s = t(key);
      if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
      return s;
    };
    const formatBytes = (n) => {
      if (!Number.isFinite(n)) return '—';
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
      return (n / 1048576).toFixed(2) + ' MB';
    };
    const statusKey = (s) => (s === 'ready' ? 'statusReady' : s === 'pending' ? 'statusPending' : s === 'empty' ? 'statusEmpty' : 'statusDraft');
    const PART_MONO = { vocals: '人', piano: '钢', guitar: '吉', bass: '贝', drums: '鼓', other: '其' };
    const monoOf = (part) => PART_MONO[part.id] || (part.name || '谱').slice(0, 1);
    const partsOf = (song) => (song && Array.isArray(song.parts) ? song.parts : []);
    const pickPart = (song) => {
      const parts = partsOf(song);
      return parts.find((p) => p.id === song.defaultPart) || parts[0] || null;
    };
    const pickBlockIndex = (part) => {
      if (!part) return null;
      if (part.embeddedIndexes && part.embeddedIndexes.length) return part.embeddedIndexes[0];
      if (part.renderableIndexes && part.renderableIndexes.length) return part.renderableIndexes[0];
      if (part.blocks && part.blocks.length) return part.blocks[0].index;
      return null;
    };
    const blockOf = (part, index) => (part && Array.isArray(part.blocks) ? part.blocks.find((b) => b.index === index) || null : null);
    const blockRange = (block) => String((block && block.meta) || '').split(' · ')[0];
    const blockTitle = (block) => (block && block.title && block.title !== blockRange(block) ? block.title + ' · ' + block.meta : (block ? block.meta : ''));
    const localTime = (iso) => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso || '—');
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    };
    const clockTime = (ts) => {
      const d = new Date(ts);
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
    };

    const VIEWS = [
      { id: 'sheet', key: 'viewSheet', icon: 'sheet' },
      { id: 'source', key: 'viewSvg', icon: 'code' },
      { id: 'data', key: 'viewData', icon: 'braces' },
    ];

    /* ---------- 图标（全部内联手绘，无外部依赖） ---------- */
    function Ico({ name, size = 14 }) {
      const base = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false };
      if (name === 'copy') return h('svg', base, h('rect', { x: 9, y: 9, width: 11, height: 11, rx: 2.2 }), h('path', { d: 'M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15' }));
      if (name === 'external') return h('svg', base, h('path', { d: 'M14 5h5v5' }), h('path', { d: 'M19 5l-8 8' }), h('path', { d: 'M11 7H7.5A2.5 2.5 0 0 0 5 9.5v7A2.5 2.5 0 0 0 7.5 19h7a2.5 2.5 0 0 0 2.5-2.5V13' }));
      if (name === 'check') return h('svg', base, h('path', { d: 'M5 12.5l4.2 4.2L19 7' }));
      if (name === 'sheet') return h('svg', base, h('path', { d: 'M9 18.5V6.5l9-2.2v11.4' }), h('ellipse', { cx: 6.8, cy: 18.4, rx: 2.2, ry: 1.7 }), h('ellipse', { cx: 15.8, cy: 15.6, rx: 2.2, ry: 1.7 }));
      if (name === 'code') return h('svg', base, h('path', { d: 'M8.5 7L4 12l4.5 5' }), h('path', { d: 'M15.5 7L20 12l-4.5 5' }), h('path', { d: 'M13.2 5.2l-2.4 13.6' }));
      if (name === 'braces') return h('svg', base, h('path', { d: 'M9 5.5c-2 0-3 .9-3 2.6v2c0 1.4-.7 2.2-2 2.4 1.3.2 2 1 2 2.4v2c0 1.7 1 2.6 3 2.6' }), h('path', { d: 'M15 5.5c2 0 3 .9 3 2.6v2c0 1.4.7 2.2 2 2.4-1.3.2-2 1-2 2.4v2c0 1.7-1 2.6-3 2.6' }));
      if (name === 'sliders') return h('svg', base, h('path', { d: 'M4 7h10M18 7h2M4 12h2M10 12h10M4 17h7M15 17h5' }), h('circle', { cx: 16, cy: 7, r: 2 }), h('circle', { cx: 8, cy: 12, r: 2 }), h('circle', { cx: 13, cy: 17, r: 2 }));
      if (name === 'info') return h('svg', base, h('circle', { cx: 12, cy: 12, r: 8.5 }), h('path', { d: 'M12 11v5' }), h('circle', { cx: 12, cy: 7.7, r: 0.9, fill: 'currentColor', stroke: 'none' }));
      return h('svg', base, h('circle', { cx: 12, cy: 12, r: 8 }));
    }

    function BrandMark({ size = 40 }) {
      const s = size;
      return h('span', { className: 'ssdbg-brandmark', style: { width: s, height: s }, 'aria-hidden': true },
        h('svg', { width: s * 0.58, height: s * 0.58, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false },
          h('path', { d: 'M5 8h14M5 12h14M5 16h8' }),
          h('path', { d: 'M15.5 4.5v9.2' }),
          h('path', { d: 'M15.5 4.5c2.5.3 4 1.7 4.5 4' }),
          h('ellipse', { cx: 13.5, cy: 14.2, rx: 2.4, ry: 1.8, transform: 'rotate(-18 13.5 14.2)', fill: 'currentColor', stroke: 'none' })
        )
      );
    }

    function SidebarIcon({ size }) {
      const s = size || 20;
      return h('svg', { width: s, height: s, viewBox: '0 0 36 36', fill: 'none', xmlns: 'http://www.w3.org/2000/svg', 'aria-hidden': true, focusable: false, style: { display: 'block' } },
        h('path', { d: 'M6 22.2c4-2 8-2 12 0s8 2 12 0', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', opacity: .9 }),
        h('path', { d: 'M6 27.2c4-2 8-2 12 0s8 2 12 0', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', opacity: .45 }),
        h('path', { d: 'M21.2 7.2v13.2', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' }),
        h('path', { d: 'M21.2 7.2c3.7.3 6.1 2.4 7 6.2', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' }),
        h('ellipse', { cx: 17.5, cy: 20.4, rx: 4.2, ry: 3.1, transform: 'rotate(-18 17.5 20.4)', fill: 'currentColor' }),
        h('circle', { cx: 9, cy: 11, r: 2.2, fill: '#e8683c' })
      );
    }

    function MetaItem({ label, value }) {
      return h('div', { className: 'ssdbg-meta-item' },
        h('dt', { className: 'ssdbg-meta-label' }, label),
        h('dd', { className: 'ssdbg-meta-value' }, value || '—')
      );
    }

    function KV({ k, v, mono }) {
      return h('div', { className: 'ssdbg-kvrow' },
        h('span', { className: 'ssdbg-kvkey' }, k),
        h('span', { className: cx('ssdbg-kvval', mono && 'is-mono') }, v)
      );
    }

    function EmptyArt() {
      return h('svg', { width: 132, height: 58, viewBox: '0 0 132 58', fill: 'none', 'aria-hidden': true, focusable: false, style: { display: 'block', opacity: .9 } },
        h('path', { d: 'M4 18c14-7 26-7 40 0s26 7 40 0 26-7 44 0', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', opacity: .38 }),
        h('path', { d: 'M4 29c14-7 26-7 40 0s26 7 40 0 26-7 44 0', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', opacity: .3 }),
        h('path', { d: 'M4 40c14-7 26-7 40 0s26 7 40 0 26-7 44 0', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', opacity: .22 }),
        h('path', { d: 'M78 9v20', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
        h('path', { d: 'M78 9c5 .5 8.5 3.3 9.7 8.4', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
        h('ellipse', { cx: 72.5, cy: 29, rx: 5.5, ry: 4, transform: 'rotate(-18 72.5 29)', fill: 'currentColor' })
      );
    }

    /* ---------- 主面板 ---------- */
    function ScoreSmithPanel(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key;
      const hasData = !!(SNAPSHOT && Array.isArray(SNAPSHOT.songs) && SNAPSHOT.songs.length);
      const songs = hasData ? SNAPSHOT.songs : [];
      const firstSong = songs[0] || null;
      const firstPart = pickPart(firstSong);

      const [songId, setSongId] = useState(firstSong ? firstSong.id : null);
      const [partId, setPartId] = useState(firstPart ? firstPart.id : null);
      const [blockIndex, setBlockIndex] = useState(pickBlockIndex(firstPart));
      const [view, setView] = useState('sheet');
      const [debugOpen, setDebugOpen] = useState(true);
      const [log, setLog] = useState(() => [{ at: Date.now(), text: 'panel.mount' }]);
      const [toast, setToast] = useState(null);
      const [viewport, setViewport] = useState(null);
      const [mode, setMode] = useState(APP_HTML ? 'app' : 'snapshot');
      const timerRef = useRef(null);

      useEffect(() => {
        const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
        update();
        window.addEventListener('resize', update);
        return () => {
          window.removeEventListener('resize', update);
          if (timerRef.current) clearTimeout(timerRef.current);
        };
      }, []);

      const record = useCallback((text) => {
        setLog((prev) => [{ at: Date.now(), text }, ...prev].slice(0, 12));
      }, []);
      const showToast = useCallback((message) => {
        setToast(message);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setToast(null), 2200);
      }, []);

      const selectedSong = songs.find((s) => s.id === songId) || firstSong;
      const selectedPart = partsOf(selectedSong).find((p) => p.id === partId) || pickPart(selectedSong);
      const selectedBlock = blockOf(selectedPart, blockIndex);
      const totalBlocks = selectedSong ? partsOf(selectedSong).length : 0;
      const partEmbedded = selectedPart && selectedBlock ? selectedPart : null;
      const embeddedInPart = partEmbedded ? selectedPart.embeddedIndexes.length : 0;
      const renderableInPart = partEmbedded ? selectedPart.renderableIndexes.length : 0;
      const embedPct = renderableInPart ? Math.round((embeddedInPart / renderableInPart) * 100) : 0;

      const selectionPayload = useMemo(() => ({
        song: selectedSong ? {
          id: selectedSong.id, title: selectedSong.title, artist: selectedSong.artist,
          keyLabel: selectedSong.keyLabel, meterLabel: selectedSong.meterLabel, tempoLabel: selectedSong.tempoLabel,
          totalBars: selectedSong.totalBars, durationLabel: selectedSong.durationLabel, status: selectedSong.status,
          statusLabel: selectedSong.statusLabel, updatedDay: selectedSong.updatedDay,
        } : null,
        part: selectedPart ? {
          id: selectedPart.id, name: selectedPart.name, notation: selectedPart.notation, kind: selectedPart.kind,
          status: selectedPart.status, statusLabel: selectedPart.statusLabel, noteCount: selectedPart.noteCount,
          barCount: selectedPart.barCount, blockCount: selectedPart.blockCount, durationLabel: selectedPart.durationLabel,
          renderableIndexes: selectedPart.renderableIndexes, embeddedIndexes: selectedPart.embeddedIndexes,
          emptyState: selectedPart.emptyState || null, pendingReason: selectedPart.pendingReason || '',
        } : null,
        block: selectedBlock ? {
          index: selectedBlock.index, n: selectedBlock.n, title: selectedBlock.title, meta: selectedBlock.meta,
          noteCount: selectedBlock.noteCount, lyricCount: selectedBlock.lyricCount, status: selectedBlock.status,
          empty: selectedBlock.empty, hasSvg: selectedBlock.hasSvg,
          svgBytes: selectedBlock.svg ? selectedBlock.svg.length : 0,
        } : null,
        view,
      }), [selectedSong, selectedPart, selectedBlock, view]);

      const dataPayload = useMemo(() => ({
        snapshot: {
          schema: SNAPSHOT.schema, capturedAt: SNAPSHOT.capturedAt, source: SNAPSHOT.source,
          appVersion: SNAPSHOT.appVersion, generatedAt: SNAPSHOT.generatedAt,
          coverageLabel: SNAPSHOT.coverageLabel, clientVersion: SNAPSHOT.clientVersion,
          stats: SNAPSHOT.stats,
        },
        selection: selectionPayload,
      }), [selectionPayload]);
      const dataJson = useMemo(() => JSON.stringify(dataPayload, null, 2), [dataPayload]);

      const diagPayload = useMemo(() => ({
        plugin: '@local/dsh-plugin-score-smith-debug',
        version: VERSION,
        snapshot: {
          schema: SNAPSHOT.schema, capturedAt: SNAPSHOT.capturedAt, source: SNAPSHOT.source,
          appVersion: SNAPSHOT.appVersion, coverageLabel: SNAPSHOT.coverageLabel, stats: SNAPSHOT.stats,
        },
        selection: {
          songId: selectedSong && selectedSong.id,
          partId: selectedPart && selectedPart.id,
          blockIndex: selectedBlock ? selectedBlock.index : null,
          view,
        },
        host: viewport ? { viewport: viewport.w + 'x' + viewport.h, panelId: PANEL_ID } : { panelId: PANEL_ID },
        log: log.map((x) => ({ at: new Date(x.at).toISOString(), text: x.text })),
      }), [selectedSong, selectedPart, selectedBlock, view, viewport, log]);
      const diagJson = useMemo(() => JSON.stringify(diagPayload, null, 2), [diagPayload]);

      const copyText = useCallback(async (text, okKey) => {
        let ok = false;
        try {
          await navigator.clipboard.writeText(text);
          ok = true;
        } catch (err) {
          try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            ok = document.execCommand('copy');
            document.body.removeChild(ta);
          } catch (err2) {
            ok = false;
          }
        }
        if (ok) {
          showToast(t(okKey));
          record('clipboard.copy:ok');
        } else {
          showToast(t('copyFailed'));
          record('clipboard.copy:failed');
        }
      }, [t, showToast, record]);

      const selectSong = (id) => {
        if (!selectedSong || id === selectedSong.id) return;
        const song = songs.find((s) => s.id === id);
        if (!song) return;
        const part = pickPart(song);
        setSongId(id);
        setPartId(part ? part.id : null);
        setBlockIndex(pickBlockIndex(part));
        record('song.select:' + id);
      };
      const selectPart = (id) => {
        if (!selectedSong || !selectedPart || id === selectedPart.id) return;
        const part = partsOf(selectedSong).find((p) => p.id === id);
        if (!part) return;
        setPartId(id);
        setBlockIndex(pickBlockIndex(part));
        record('part.select:' + id);
      };
      const selectBlock = (idx) => {
        if (idx === blockIndex) return;
        setBlockIndex(idx);
        record('block.select:' + idx);
      };
      const selectView = (next) => {
        if (next === view) return;
        setView(next);
        record('view.change:' + next);
      };
      const toggleDebug = () => {
        const next = !debugOpen;
        setDebugOpen(next);
        record('debug.toggle:' + (next ? 'on' : 'off'));
      };
      const copySvg = () => {
        if (selectedBlock && selectedBlock.svg) copyText(selectedBlock.svg, 'copied');
        else showToast(t('nothingToCopy'));
      };
      const copyData = () => copyText(dataJson, 'copied');
      const copyDiag = () => copyText(diagJson, 'copiedDiag');

      if (!hasData) {
        return h('div', { className: 'ssdbg-root', 'data-plugin': PANEL_ID, role: 'region', 'aria-label': t('title') },
          h('style', null, CSS),
          h('div', { className: 'ssdbg-wrap' },
            h('div', { className: 'ssdbg-fatal' },
              h(Ico, { name: 'info', size: 26 }),
              h('h2', { style: { margin: 0, font: '600 20px/1.4 var(--ssdbg-serif)' } }, t('fatalTitle')),
              h('p', { style: { margin: 0, fontSize: 12.5 } }, t('fatalDesc'))
            )
          )
        );
      }

      const chipBlocks = selectedPart ? selectedPart.blocks.filter((b) => b.hasSvg) : [];
      const hasBlocks = chipBlocks.length > 0;
      const currentPartName = selectedPart ? selectedPart.name + ' · ' + selectedPart.notation : '—';

      /* 空态/缺失态的正文 */
      const renderEmptyBody = (surface, kicker, title, desc, extra) => h('div', { className: cx('ssdbg-emptybody', surface && 'is-surface') },
        h('span', { className: 'ssdbg-empty-ico' }, h(Ico, { name: 'info', size: 20 })),
        kicker ? h('span', { className: 'ssdbg-empty-kicker' }, kicker) : null,
        h('h4', { className: 'ssdbg-empty-title' }, title),
        h('p', { className: 'ssdbg-empty-desc' }, desc),
        extra || null,
        h('div', { className: 'ssdbg-empty-actions' },
          h('a', { className: 'ssdbg-paper-link', href: SNAPSHOT.source, target: '_blank', rel: 'noopener noreferrer' }, t('openWebShort'))
        )
      );
      const embedHintNode = selectedPart ? h('p', { className: 'ssdbg-empty-desc', style: { fontSize: 11.5, opacity: .85 } }, fmt(t, 'embedHint', { embedded: embeddedInPart, renderable: renderableInPart })) : null;
      const missingHint = h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7, maxWidth: '100%' } },
        h('code', { className: 'ssdbg-cmd' }, 'node scripts/build-plugin.mjs --blocks=all'),
        embedHintNode
      );

      let viewer = null;
      if (!selectedPart) {
        viewer = h('section', { className: 'ssdbg-paper ssdbg-paper-pending' },
          h('div', { className: 'ssdbg-paper-body' }, h(EmptyArt, null),
            renderEmptyBody(false, t('pendingKicker'), t('noBlocksTitle'), t('noBlocksDesc'))
          )
        );
      } else if (view === 'data') {
        viewer = h('section', { className: 'ssdbg-surface' },
          h('header', { className: 'ssdbg-surface-head' },
            h('div', null,
              h('div', { className: 'ssdbg-surface-title' }, t('dataTitle')),
              h('div', { className: 'ssdbg-surface-meta' }, t('dataMeta'))
            ),
            h('div', { className: 'ssdbg-surface-actions' },
              h('span', { className: 'ssdbg-surface-bytes' }, formatBytes(dataJson.length)),
              h('button', { type: 'button', className: 'ssdbg-btn is-small', onClick: copyData }, h(Ico, { name: 'copy', size: 13 }), t('copyData'))
            )
          ),
          h('pre', { className: 'ssdbg-pre', tabIndex: 0, 'aria-label': t('dataTitle') }, dataJson)
        );
      } else if (view === 'source') {
        if (selectedBlock && selectedBlock.hasSvg && selectedBlock.svg) {
          viewer = h('section', { className: 'ssdbg-surface' },
            h('header', { className: 'ssdbg-surface-head' },
              h('div', null,
                h('div', { className: 'ssdbg-surface-title' }, t('sourceTitle')),
                h('div', { className: 'ssdbg-surface-meta' }, selectedSong.title + ' · ' + selectedPart.name + ' · ' + pad2(selectedBlock.n) + ' ' + selectedBlock.title)
              ),
              h('div', { className: 'ssdbg-surface-actions' },
                h('span', { className: 'ssdbg-surface-bytes' }, formatBytes(selectedBlock.svg.length)),
                h('button', { type: 'button', className: 'ssdbg-btn is-small', onClick: copySvg }, h(Ico, { name: 'copy', size: 13 }), t('copySvg'))
              )
            ),
            h('pre', { className: 'ssdbg-pre', tabIndex: 0, 'aria-label': t('sourceTitle') }, selectedBlock.svg)
          );
        } else {
          let body;
          if (!selectedBlock) {
            body = renderEmptyBody(true, selectedPart.emptyState ? selectedPart.emptyState.kicker : t('pendingKicker'),
              selectedPart.emptyState ? selectedPart.emptyState.title : t('noBlocksTitle'),
              selectedPart.emptyState ? selectedPart.emptyState.desc : (selectedPart.pendingReason || t('noBlocksDesc')));
          } else if (selectedBlock.empty) {
            body = renderEmptyBody(true, t('emptyTag'), t('emptyBlockTitle'), t('emptyBlockDesc'));
          } else {
            body = renderEmptyBody(true, t('notEmbeddedTag'), t('notEmbeddedTitle'), t('notEmbeddedDesc'), missingHint);
          }
          viewer = h('section', { className: 'ssdbg-surface' },
            h('header', { className: 'ssdbg-surface-head' },
              h('div', null,
                h('div', { className: 'ssdbg-surface-title' }, t('sourceTitle')),
                h('div', { className: 'ssdbg-surface-meta' }, selectedSong.title + ' · ' + currentPartName)
              )
            ),
            body
          );
        }
      } else {
        /* sheet view */
        if (!selectedBlock) {
          const es = selectedPart.emptyState;
          viewer = h('article', { className: 'ssdbg-paper ssdbg-paper-pending' },
            h('header', { className: 'ssdbg-paper-head' },
              h('div', { className: 'ssdbg-paper-id' },
                h('span', { className: 'ssdbg-paper-no' }, monoOf(selectedPart)),
                h('div', { className: 'ssdbg-paper-titles' },
                  h('h3', { className: 'ssdbg-paper-title' }, selectedPart.fullName || selectedPart.name),
                  h('p', { className: 'ssdbg-paper-meta' }, selectedPart.notation + ' · ' + selectedPart.barCount + ' ' + t('barsUnit') + ' · ' + selectedPart.noteCount + ' 音符')
                )
              ),
              h('div', { className: 'ssdbg-paper-tags' },
                h('span', { className: 'ssdbg-tag is-draft' }, selectedPart.statusLabel || t(statusKey(selectedPart.status)))
              )
            ),
            h('div', { className: 'ssdbg-paper-rule' }),
            h('div', { className: 'ssdbg-paper-body' },
              h('div', { style: { display: 'flex', justifyContent: 'center', paddingTop: 8, color: '#b0764f' } }, h(EmptyArt, null)),
              renderEmptyBody(false, es ? es.kicker : t('pendingKicker'), es ? es.title : t('noBlocksTitle'), es ? es.desc : (selectedPart.pendingReason || t('noBlocksDesc')))
            )
          );
        } else if (selectedBlock.hasSvg && selectedBlock.svg) {
          viewer = h('article', { className: 'ssdbg-paper' },
            h('header', { className: 'ssdbg-paper-head' },
              h('div', { className: 'ssdbg-paper-id' },
                h('span', { className: 'ssdbg-paper-no' }, pad2(selectedBlock.n)),
                h('div', { className: 'ssdbg-paper-titles' },
                  h('h3', { className: 'ssdbg-paper-title' }, selectedBlock.title),
                  h('p', { className: 'ssdbg-paper-meta' }, selectedBlock.meta)
                )
              ),
              h('div', { className: 'ssdbg-paper-tags' },
                h('span', { className: cx('ssdbg-tag', 'is-' + selectedBlock.status) }, t(statusKey(selectedBlock.status))),
                h('span', { className: 'ssdbg-tag is-accent' }, t('embeddedTag')),
                h('button', { type: 'button', className: 'ssdbg-paper-copy', onClick: copySvg, title: t('copySvg'), 'aria-label': t('copySvg') }, h(Ico, { name: 'copy', size: 12 }), t('copySvg'))
              )
            ),
            h('div', { className: 'ssdbg-paper-rule' }),
            h('div', { className: 'ssdbg-paper-body', key: selectedSong.id + ':' + selectedPart.id + ':' + selectedBlock.index, dangerouslySetInnerHTML: { __html: selectedBlock.svg } })
          );
        } else if (selectedBlock.empty) {
          viewer = h('article', { className: 'ssdbg-paper' },
            h('header', { className: 'ssdbg-paper-head' },
              h('div', { className: 'ssdbg-paper-id' },
                h('span', { className: 'ssdbg-paper-no' }, pad2(selectedBlock.n)),
                h('div', { className: 'ssdbg-paper-titles' },
                  h('h3', { className: 'ssdbg-paper-title' }, selectedBlock.title),
                  h('p', { className: 'ssdbg-paper-meta' }, selectedBlock.meta)
                )
              ),
              h('div', { className: 'ssdbg-paper-tags' },
                h('span', { className: 'ssdbg-tag is-draft' }, selectedPart.statusLabel || t('statusDraft')),
                h('span', { className: 'ssdbg-tag' }, t('emptyTag'))
              )
            ),
            h('div', { className: 'ssdbg-paper-rule' }),
            h('div', { className: 'ssdbg-paper-body' },
              h('div', { style: { display: 'flex', justifyContent: 'center', paddingTop: 8, color: '#b0764f' } }, h(EmptyArt, null)),
              renderEmptyBody(false, t('emptyTag'), t('emptyBlockTitle'), t('emptyBlockDesc'), embedHintNode)
            )
          );
        } else {
          viewer = h('article', { className: 'ssdbg-paper' },
            h('header', { className: 'ssdbg-paper-head' },
              h('div', { className: 'ssdbg-paper-id' },
                h('span', { className: 'ssdbg-paper-no' }, pad2(selectedBlock.n)),
                h('div', { className: 'ssdbg-paper-titles' },
                  h('h3', { className: 'ssdbg-paper-title' }, selectedBlock.title),
                  h('p', { className: 'ssdbg-paper-meta' }, selectedBlock.meta)
                )
              ),
              h('div', { className: 'ssdbg-paper-tags' },
                h('span', { className: cx('ssdbg-tag', 'is-' + selectedBlock.status) }, t(statusKey(selectedBlock.status))),
                h('span', { className: 'ssdbg-tag' }, t('notEmbeddedTag'))
              )
            ),
            h('div', { className: 'ssdbg-paper-rule' }),
            h('div', { className: 'ssdbg-paper-body' },
              renderEmptyBody(false, t('notEmbeddedTag'), t('notEmbeddedTitle'), t('notEmbeddedDesc'), missingHint)
            )
          );
        }
      }

      const debugPanel = debugOpen ? h('aside', { className: 'ssdbg-debug', id: 'ssdbg-debugpanel', 'aria-label': t('debugTitle') },
        h('div', { className: 'ssdbg-debug-head' },
          h('span', { className: 'ssdbg-livedot', 'aria-hidden': true }),
          h('span', null, t('debugTitle')),
          h('span', { className: 'ssdbg-debug-mode' }, t('readonly'))
        ),
        h('div', { className: 'ssdbg-debug-section' },
          h('div', { className: 'ssdbg-debug-label' }, t('selection')),
          h(KV, { k: t('kSong'), v: selectedSong ? selectedSong.title : '—' }),
          h(KV, { k: t('kPart'), v: currentPartName }),
          h(KV, { k: t('kBlock'), v: selectedBlock ? pad2(selectedBlock.n) + ' · ' + selectedBlock.title : (selectedPart ? '—' : '—') }),
          h(KV, { k: t('kView'), v: t(VIEWS.find((v) => v.id === view).key) })
        ),
        h('div', { className: 'ssdbg-debug-section' },
          h('div', { className: 'ssdbg-debug-label' }, t('snapshotInfo')),
          h(KV, { k: t('coverage'), v: SNAPSHOT.coverageLabel || '—' }),
          h('div', { className: 'ssdbg-kvrow' },
            h('span', { className: 'ssdbg-kvkey' }, t('embeddedLabel')),
            h('span', { className: 'ssdbg-kvval is-mono' }, fmt(t, 'embedStats', { embedded: embeddedInPart, renderable: renderableInPart }))
          ),
          h('div', { className: 'ssdbg-progress', role: 'progressbar', 'aria-label': t('embeddedLabel'), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': embedPct },
            h('span', { style: { width: embedPct + '%' } })
          ),
          h(KV, { k: t('snapshotLabel'), v: fmt(t, 'scaleStats', { songs: SNAPSHOT.stats.songs, parts: SNAPSHOT.stats.parts, blocks: SNAPSHOT.stats.blocks }) }),
          h(KV, { k: t('svgBytes'), v: formatBytes(SNAPSHOT.stats.svgBytes), mono: true }),
          h(KV, { k: t('appVersionLabel'), v: SNAPSHOT.appVersion || '—' }),
          h(KV, { k: t('capturedLabel'), v: localTime(SNAPSHOT.capturedAt), mono: true })
        ),
        h('div', { className: 'ssdbg-debug-section' },
          h('div', { className: 'ssdbg-debug-label' }, t('hostEnv')),
          h(KV, { k: t('viewport'), v: viewport ? viewport.w + ' × ' + viewport.h : '—', mono: true }),
          h(KV, { k: t('slotInfo'), v: 'sidebar.panellist → main:' + PANEL_ID, mono: true })
        ),
        h('div', { className: 'ssdbg-debug-section' },
          h('div', { className: 'ssdbg-debug-label' }, t('actionLog')),
          h('ol', { className: 'ssdbg-log' }, log.map((x, i) =>
            h('li', { key: x.at + ':' + i }, h('span', { className: 'ssdbg-logtime' }, clockTime(x.at)), h('span', { className: 'ssdbg-logtext' }, x.text))
          ))
        ),
        h('div', { className: 'ssdbg-debug-actions' },
          h('button', { type: 'button', className: 'ssdbg-btn is-small is-wide', onClick: copyDiag }, h(Ico, { name: 'copy', size: 13 }), t('copyDiagJson')),
          h('a', { className: 'ssdbg-btn is-small is-wide', href: SNAPSHOT.source, target: '_blank', rel: 'noopener noreferrer' }, h(Ico, { name: 'external', size: 13 }), t('openWeb'))
        )
      ) : null;

      if (mode === 'app' && APP_HTML) {
        return h('div', { className: 'ssdbg-apphost', 'data-plugin': PANEL_ID, 'data-mode': 'app', role: 'region', 'aria-label': t('appTitle') },
          h('style', null, CSS),
          h('div', { className: 'ssdbg-appbar' },
            h('div', { className: 'ssdbg-appbrand' },
              h(BrandMark, { size: 22 }),
              h('strong', null, t('appTitle')),
              h('span', { className: 'ssdbg-appbadge' }, 'v' + VERSION + ' · 调试台'),
              h('em', null, t('appHint'))
            ),
            h('div', { className: 'ssdbg-appbar-actions' },
              h('button', { type: 'button', className: 'ssdbg-btn', onClick: () => setMode('snapshot') }, h(Ico, { name: 'braces', size: 12 }), t('appSnapshot')),
              h('a', { className: 'ssdbg-btn', href: APP_SOURCE, target: '_blank', rel: 'noopener noreferrer' }, h(Ico, { name: 'external', size: 12 }), t('appNewWindow'))
            )
          ),
          h('iframe', { className: 'ssdbg-appframe', title: t('appIframeTitle'), srcDoc: APP_HTML })
        );
      }

      return h('div', { className: 'ssdbg-root', 'data-plugin': PANEL_ID, role: 'region', 'aria-label': t('title') },
        h('style', null, CSS),
        h('div', { className: 'ssdbg-wrap' },
          h('header', { className: 'ssdbg-head' },
            h('div', { className: 'ssdbg-brand' },
              h(BrandMark, { size: 40 }),
              h('div', { className: 'ssdbg-brand-text' },
                h('span', { className: 'ssdbg-kicker' }, 'SCORE SMITH · DSH PLUGIN'),
                h('h1', { className: 'ssdbg-title' }, t('title'))
              )
            ),
            h('div', { className: 'ssdbg-head-actions' },
              h('span', { className: 'ssdbg-testpill' }, t('badge') + ' · v' + VERSION),
              APP_HTML ? h('button', { type: 'button', className: 'ssdbg-btn is-primary', onClick: () => setMode('app') }, h(Ico, { name: 'sliders', size: 14 }), t('appOpen')) : null,
              h('a', { className: 'ssdbg-btn', href: SNAPSHOT.source, target: '_blank', rel: 'noopener noreferrer' }, h(Ico, { name: 'external', size: 14 }), t('openWeb')),
              h('button', { type: 'button', className: 'ssdbg-btn', onClick: copyDiag }, h(Ico, { name: 'copy', size: 14 }), t('copyDiag'))
            )
          ),
          h('div', { className: 'ssdbg-notice' },
            h('span', { className: 'ssdbg-notice-dot', 'aria-hidden': true }),
            h('span', { className: 'ssdbg-notice-main' }, t('notice')),
            h('span', { className: 'ssdbg-notice-meta' }, t('dataPrefix') + ' ' + (SNAPSHOT.appVersion || '—') + ' · ' + localTime(SNAPSHOT.capturedAt))
          ),
          h('div', { className: 'ssdbg-layout' },
            h('aside', { className: 'ssdbg-songs', 'aria-label': t('songs') },
              h('div', { className: 'ssdbg-songs-head' },
                h('span', { className: 'ssdbg-section-label' }, t('songs')),
                h('span', { className: 'ssdbg-count' }, String(songs.length))
              ),
              h('div', { className: 'ssdbg-songlist' }, songs.map((song) => {
                const active = selectedSong && song.id === selectedSong.id;
                return h('button', {
                  key: song.id, type: 'button', className: cx('ssdbg-song', active && 'is-active'),
                  onClick: () => selectSong(song.id), 'aria-pressed': !!active, title: song.title,
                },
                  h('span', { className: 'ssdbg-cover', 'aria-hidden': true, dangerouslySetInnerHTML: { __html: song.coverSvg || '' } }),
                  h('span', { className: 'ssdbg-song-info' },
                    h('span', { className: 'ssdbg-song-title' }, song.title),
                    h('span', { className: 'ssdbg-song-sub' }, song.artistShort || song.artist),
                    h('span', { className: 'ssdbg-song-meta' }, fmt(t, 'songParts', { n: partsOf(song).length, status: song.statusLabel }))
                  )
                );
              })),
              h('div', { className: 'ssdbg-songs-foot' },
                h('span', { className: 'ssdbg-foot-kicker' }, t('snapshotLabel')),
                h('div', { className: 'ssdbg-foot-line' }, fmt(t, 'footStats', { songs: SNAPSHOT.stats.songs, parts: SNAPSHOT.stats.parts, blocks: SNAPSHOT.stats.blocks })),
                h('div', { className: 'ssdbg-foot-line is-dim' }, fmt(t, 'embedFoot', { embedded: SNAPSHOT.stats.embeddedSvgs, total: SNAPSHOT.stats.renderableBlocks })),
                h('div', { className: 'ssdbg-foot-badge' }, h('span', { className: 'ssdbg-dot', 'aria-hidden': true }), t('readonly'))
              )
            ),
            h('main', { className: 'ssdbg-main' },
              selectedSong ? h('section', { className: 'ssdbg-hero' },
                h('div', { className: 'ssdbg-hero-cover', 'aria-hidden': true, dangerouslySetInnerHTML: { __html: selectedSong.coverSvg || '' } }),
                h('div', { className: 'ssdbg-hero-body' },
                  h('div', { className: 'ssdbg-hero-top' },
                    h('span', { className: 'ssdbg-kicker' }, (selectedSong.genre || t('songWord')) + ' · ' + t('songWord'))
                  ),
                  h('h2', { className: 'ssdbg-hero-title' }, selectedSong.title),
                  h('p', { className: 'ssdbg-hero-sub' }, (selectedSong.subtitle ? selectedSong.subtitle + ' · ' : '') + (selectedSong.artist || '')),
                  h('dl', { className: 'ssdbg-meta' },
                    h(MetaItem, { label: t('metaKey'), value: selectedSong.keyLabel }),
                    h(MetaItem, { label: t('metaMeter'), value: selectedSong.meterLabel }),
                    h(MetaItem, { label: t('metaTempo'), value: selectedSong.tempoLabel }),
                    h(MetaItem, { label: t('metaBars'), value: selectedSong.totalBars + ' ' + t('barsUnit') }),
                    h(MetaItem, { label: t('metaDuration'), value: selectedSong.durationLabel })
                  )
                ),
                h('div', { className: 'ssdbg-hero-side' },
                  h('span', { className: cx('ssdbg-badge', 'is-' + selectedSong.status) }, selectedSong.statusLabel || t(statusKey(selectedSong.status))),
                  h('span', { className: 'ssdbg-badge' }, selectedSong.scoreLabel || selectedSong.updatedDay)
                )
              ) : null,
              selectedSong ? h('div', { className: 'ssdbg-modes' },
                h('span', { className: 'ssdbg-modes-label' }, t('partModes')),
                h('div', { className: 'ssdbg-parttabs', role: 'group', 'aria-label': t('partModes') }, partsOf(selectedSong).map((part) => {
                  const active = selectedPart && selectedPart.id === part.id;
                  return h('button', {
                    key: part.id, type: 'button', className: cx('ssdbg-part', active && 'is-active'),
                    onClick: () => selectPart(part.id), 'aria-pressed': !!active,
                    title: part.fullName + ' · ' + part.notation + ' · ' + (part.statusLabel || ''),
                  },
                    h('span', { className: 'ssdbg-part-mono', 'aria-hidden': true }, monoOf(part)),
                    h('span', { className: 'ssdbg-part-name' }, part.name),
                    h('span', { className: 'ssdbg-part-sep', 'aria-hidden': true }, '|'),
                    h('span', { className: 'ssdbg-part-kind' }, part.notation),
                    h('span', { className: cx('ssdbg-status-dot', 'is-' + part.status), 'aria-hidden': true })
                  );
                }))
              ) : null,
              selectedSong ? h('div', { className: 'ssdbg-toolbar' },
                h('div', { className: 'ssdbg-blockgroup' },
                  h('span', { className: 'ssdbg-tool-label' }, t('scoreBlocks')),
                  hasBlocks ? h('div', { className: 'ssdbg-blockchips', role: 'group', 'aria-label': t('scoreBlocks') }, chipBlocks.map((b) => {
                    const active = b.index === blockIndex;
                    const state = b.hasSvg ? t('embeddedTag') : (b.empty ? t('emptyTag') : t('notEmbeddedTag'));
                    return h('button', {
                      key: b.index, type: 'button',
                      className: cx('ssdbg-chip', active && 'is-active'),
                      onClick: () => selectBlock(b.index), 'aria-pressed': active,
                      title: blockTitle(b) + ' · ' + state,
                      'aria-label': fmt(t, 'blockAria', { n: pad2(b.n), title: blockTitle(b), state }),
                    },
                      h('span', null, pad2(b.n)),
                      h('span', { className: cx('ssdbg-chipmark', b.hasSvg && 'is-embedded', b.empty && 'is-empty'), 'aria-hidden': true })
                    );
                  })) : h('span', { className: 'ssdbg-paper-meta', style: { color: 'var(--ssdbg-text3)', margin: 0 } }, t('noBlocksShort'))
                ),
                h('div', { className: 'ssdbg-tools' },
                  h('div', { className: 'ssdbg-viewtabs', role: 'group', 'aria-label': t('viewLabel') }, VIEWS.map((v) =>
                    h('button', {
                      key: v.id, type: 'button', className: cx('ssdbg-viewbtn', view === v.id && 'is-active'),
                      onClick: () => selectView(v.id), 'aria-pressed': view === v.id,
                    }, h(Ico, { name: v.icon, size: 13 }), h('span', null, t(v.key)))
                  )),
                  h('button', {
                    type: 'button', className: cx('ssdbg-debugtoggle', debugOpen && 'is-on'),
                    onClick: toggleDebug, 'aria-pressed': debugOpen, 'aria-controls': debugOpen ? 'ssdbg-debugpanel' : undefined,
                  }, h(Ico, { name: 'sliders', size: 14 }), t('debugBar'))
                )
              ) : null,
              selectedSong ? h('div', { className: cx('ssdbg-work', debugOpen && 'has-debug') },
                h('div', { className: 'ssdbg-viewer' }, viewer),
                debugPanel
              ) : null
            )
          )
        ),
        toast ? h('div', { className: 'ssdbg-toast', role: 'status', 'aria-live': 'polite' }, h(Ico, { name: 'check', size: 14 }), toast) : null
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, 'zh', DICT.zh));
        ctx.effect(() => ctx.locale.register(NS, 'en', DICT.en));
        const bound = ctx.locale.bind(NS);
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 5,
          label: () => bound('title'),
          locale: NS,
        }, (ownerProps) => h(SidebarIcon, { size: ownerProps && ownerProps.size })));
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ t: bound }),
        }, (ownerProps) => h(ScoreSmithPanel, Object.assign({}, ownerProps, {
          t: ownerProps && typeof ownerProps.t === 'function' ? ownerProps.t : bound,
        }))));
      },
    };
  },
});
