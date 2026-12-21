# 制谱师 · 调试台（DSH 测试版插件，v0.5）

给 DSH 桌面端用的**调试插件**：在左侧全局导航多一个「制谱师 · 调试台」图标。打开后默认直接在面板里运行**完整的三端 v0.5「合谱调试」**——增减小节、空拍位插入音符、音高 / 时值 / 技法 / 和弦 / 声部、撤销 / 重做 / 恢复原谱、草稿自动保存；也可以切到**只读快照 / SVG 源码 / 调试数据**，查看从本机三端网页版真实渲染结果提取的分谱块与诊断信息。

- **不改会话列表**：不接管、覆盖或移动 `sidebar.session.*` / 会话列表里的任何东西。
- **不改 DSH 主机**：Host 半边是空壳（`index.js` 只有 `export function apply() {}`），不触碰官方插件行，`cordis.patch.yml` 只新增自己的一行。
- **自包含**：内嵌单文件网页版（CSS / JS / VexFlow / 曲库数据 / 本地采样音色映射全部内联，约 1.9 MB 的 `client.js`）；唯一外链是「打开完整网页版」（本机 8788 端口）和音乐采样 `base href="http://127.0.0.1:8788/"`。
- **测试版定位**：方便调试和验收，不是完整产品；正式三端入口见 `D:\next\score-smith-3ends`。
- **状态**：已装进当前 DSH `desktop` profile（侧栏入口位于「插件市场」与「自动化任务」之间），GitHub 发布位置：<https://github.com/crazydream91/dsh-plugins>（`plugins/dsh-plugin-score-smith-studio/`）。

## 两种模式

面板顶部有两个模式按钮：

### 1. 合谱调试（默认）

- 面板内用 `iframe srcDoc` 运行**同一个单文件 v0.5 网页版**（不依赖 8788 服务即可打开界面；音色采样通过 `base` 指向本机 8788，服务未开时应用自动回退合成音色并 toast 提示）。
- 功能与三端 v0.5 相同：
  - 人声简谱：**曲尾增减小节**（仅最后一个分谱块）、**点空拍位插入音符**（自动收窄时值）、音级 / 升降 / 八度 / 时值 / 附点 / 延音 / 歌词、上一音 / 下一音 / 删除、撤销 / 重做 / 恢复原谱、变速试听；空分谱块也可点空拍槽写入第一个音符。
  - 吉他六线谱模式：调试 TAB（由真实吉他音符合成，x 音符头 + 符干符梁）、自动和弦带（算法推导和弦图，明确标注「非源谱指法」）；人声简谱作为可编辑旋律层同屏显示。
  - 每行小节数（自动 / 1 / 2）、和弦名 / 指型 / 人声层 / 吉他层 / 歌词开关；钢琴 / 鼓 / 其他乐器的调试入口禁用并回退。
  - 草稿保存在**本 iframe 自己的 localStorage**（与独立浏览器 / 桌面端的草稿互不相通）；不写回 `score.js` / `data.js` / `score.json`。
- 顶部按钮：「只读快照」切到快照面板；「打开完整网页版」在新标签页打开 `http://127.0.0.1:8788/`。

### 2. 只读快照

与 v0.4 相同的只读调试台：

1. **曲目**：3 首真实曲目（小星星 / 剩下的盛夏 / 将世事高枕），带真实封面、模式数与状态。
2. **分谱工作区**：曲目信息 → 分谱模式（人声 / 钢琴 / 吉他 / 鼓 / 其他）→ 分谱块编号 → 谱面预览。
   - 「谱面」：内嵌的 SVG 真实排版结果，放在暖色纸张上。
   - 「SVG 源码」：可滚动、可复制的原始 SVG。
   - 「数据」：快照信息 + 当前选择 + 分谱块元数据（不含 SVG 正文）。
3. **调试栏**：当前选择、快照覆盖与内嵌进度、宿主视口、操作日志、一键复制诊断 JSON。

快照默认内嵌**每个模式前 3 个可渲染分谱块**（共 21 张 SVG，约 540 KB；`snapshot.json` 约 643 KB）。数据来自 `http://127.0.0.1:8788/` 的真实渲染结果，**只读快照不会随三端内容自动更新**，三端曲谱改动后重跑构建脚本即可。未内嵌的分谱块、空拍块和「其他」待确认模式都给出对应空态说明，不伪造谱面。

## 已在真实 DSH 与无头浏览器里验证

- 入口：侧栏「制谱师 · 调试台」，`sidebar.panellist` 与 `main` 两个 slot 注册成功（`id` / `key` 均为 `score-smith-debug`，不占用会话或官方 key）。
- 快照模式（v0.4 实机验证）：小星星人声↔钢琴切换、剩下的盛夏（25 块但只列 3 个内嵌块）、将世事高枕 5 个模式与「其他 · 待确认音色」空态、SVG 源码视图、数据视图、调试栏收起/展开、复制诊断（`clipboard.copy:ok`）；视口无横向溢出。
- 内嵌合谱调试模式（v0.5）：`scripts/test-embedded.mjs` 在 1280×840 headless Edge 中解出 `APP_HTML` 并验证：应用可启动、进入「合谱调试」、选中音符、点空拍槽进入待写入、点「＋ 写入新音符」后音符数 14 → 15、撤销/重做/删除/加减小节按钮可用，控制台无报错；**PASS**。
- 内嵌合谱调试模式（v0.5，真实 DSH 桌面窗口）：2026-12-21 在 DSH 侧栏点击「制谱师 · 调试台」，面板顶部显示「制谱师 · 合谱调试 v0.5.0 · 合谱调试」，默认嵌入完整 v0.5 应用（网页版 v0.5）；进入「合谱调试」后可见合谱总览、和弦带、C4 选中 HUD、音级 / 升降 / 八度 / 时值 / 附点 / 延音 / `＋ 插入音符` / `＋ 加小节` / `－ 减小节` 按钮，页面无横向溢出。截图：`refs/dsh-v05-plugin.png`（默认内嵌）、`refs/dsh-v05-plugin-debug.png`（合谱调试视图）。
- 证据截图：`refs/dsh-final-plugin.png`（v0.4 只读调试台）、`refs/dsh-real-02-piano.png`、`refs/dsh-real-03-shengxia.png`；内嵌模式自测截图 `refs/plugin-embedded-01-home.png`、`refs/plugin-embedded-02-debug.png`、`refs/dsh-v05-plugin.png`、`refs/dsh-v05-plugin-debug.png`。
- 未在真实 DSH 里验证的：浅色主题观感（固定深色暖调 + 纸墨配色，不做主题切换）、英文界面完整截图、插件内嵌模式在 DSH iframe 里的音色试听听感（无头浏览器只验证了功能链路与采样加载，未做人耳听审）。

## 安装

**从本地安装（当前机器已装）：**

在 DSH 中让 Agent 安装工作区包：

```text
plugin_manager action=install_bundle target=D:\next\score-smith-plugin
```

或在 **插件 → 添加插件** 里选择本目录。若 DSH 提示需要重启，重启一次即可；停用或卸载走插件页。

**从 GitHub 获取源码 / 发布副本：**

```powershell
git clone https://github.com/crazydream91/dsh-plugins.git
# 目录：plugins/dsh-plugin-score-smith-studio/
```

发布目录含构建好的 `client.js`，可直接作为本地 bundle 目录使用（需自行把该目录链接 / 安装进 DSH profile；它没有发布到 npm，`@local/...` 是本地测试包名）。

> 本机历史安装时 profile 曾把 `protobufjs` 的 install 脚本设为忽略（`pnpm-workspace.yaml` 的 `allowBuilds` 为 false，未执行任何第三方 install 脚本）；如重装遇到 `ERR_PNPM_IGNORED_BUILDS`，那是 profile 内其它依赖的构建脚本提示，与本插件无关。

## 调试 / 重建

`client.js` 由 `client.template.js` + `snapshot.json` + 单文件 `APP_HTML` 生成。改了模板 / 三端 web 后重跑：

```powershell
# 前置：三端网页版 8788 服务在跑；另有一个 9333 端口的 headless Edge（干净 profile）
$node = 'C:\Users\USER\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
cd D:\next\score-smith-plugin
& $node scripts\build-plugin.mjs              # 每模式前 3 个可渲染分谱块（默认）
& $node scripts\build-plugin.mjs --blocks=all # 全部 97 个可渲染块都内嵌（约 2.6 MB SVG）
& $node scripts\test-embedded.mjs             # 无头浏览器验证内嵌 v0.5 应用
& $node --check client.js                     # 语法检查
```

如果 9333 的 headless Edge 没开着，可这样启动（不会弹可见窗口）：

```powershell
Start-Process -FilePath 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' -ArgumentList @(
  '--headless=new','--remote-debugging-port=9333',
  '--user-data-dir=D:\next\score-smith-3ends\.tmp-edge',
  '--window-size=1440,900','--no-first-run','--no-default-browser-check',
  '--disable-gpu','--hide-scrollbars','http://127.0.0.1:8788/index.html'
)
```

生成脚本做的事：

1. 用 CDP 在干净页面选择 3 首曲目 × 全部模式，读取真实 DOM 中每个分谱块 `.sheet-svg` 的 `outerHTML` 与 `SCORE_DATA` 元数据，写入 `snapshot.json`；
2. 把 `..\score-smith-3ends\web\` 的 `index.html`、`app.css`、全部 JS（含 VexFlow、`data.js`、渲染器）内联成单文件 `APP_HTML`（音色采样保留 `base href="http://127.0.0.1:8788/"`）；
3. 替换 `client.template.js` 里的 `/*__SNAPSHOT__*/null` 与 `/*__APP_HTML__*/""` 生成 `client.js`。不改三端源文件。

改完并重跑生成脚本后，DSH 的客户端热更新会重新加载 bundle（主面板可能回到会话页，重新点侧栏「制谱师 · 调试台」即可）；若面板没刷新，去 DSH 插件页禁用再启用或重启 DSH。`client.js` 经 profile 的 junction 指向本目录，所以改这里就是改已安装版本。

## 当前快照

| 曲目 | 模式 | 分谱块 | 可渲染块 | 内嵌（默认） |
| --- | --- | ---: | ---: | ---: |
| 小星星 | 人声（简谱）、钢琴（五线谱） | 3 + 3 | 6 | 6 |
| 剩下的盛夏 | 人声（简谱） | 25 | 25 | 3 |
| 将世事高枕 | 人声、钢琴、吉他、鼓、其他 | 14 + 15 + 29 + 14 + 0 | 11 + 14 + 29 + 12 + 0 | 3 × 4 = 12 |
| **合计** | **8 个模式** | **103** | **97** | **21** |

抓取自 `http://127.0.0.1:8788/`（网页版 v0.5，2026-12-21）。数据是只读快照，不会随三端内容自动更新。

## 限制（如实说明）

- 测试版插件**不是**三端应用本身：内嵌模式虽能运行完整合谱调试，但没有分轨识谱、音频文件导出、MusicXML / MIDI、账号同步；完整能力去「打开完整网页版」或桌面 / 安卓端。
- 内嵌 iframe 里的草稿保存在该 iframe 的 localStorage，与浏览器 / 桌面 / 安卓端自己的草稿互不相通，也不写回 `data.js` / `score.json`。
- 音色依赖本机 8788 服务提供采样；服务未开时自动回退合成音色。
- 默认快照只内嵌每模式前 3 个可渲染块；要看全部请切「打开完整网页版」，或用 `--blocks=all` 重建。
- 曲目内容（标题、模式名、状态标签等）来自真实中文曲谱数据，切到英文界面时数据仍保持原文，只有插件界面文案会变英文。
- 只读快照不写 DSH 状态；关掉再打开回到默认第一首曲目 / 第一个模式 / 第一块（合谱调试模式的草稿另存于 iframe localStorage）。
- 不含 `tools/` 下的 DSH 窗口抓图脚本（原 `dsh-win.ps1` 等已随清理移除，本目录不含该文件）。

## 文件

| 文件 | 作用 |
| --- | --- |
| `package.json` | bundle 清单（`dsh.bundle.patch` + `dsh.client`；name `@local/dsh-plugin-score-smith-debug`，version `0.5.0`） |
| `cordis.patch.yml` | 只新增 `score-smith-debug` 一行 |
| `index.js` | Host 空壳（无副作用） |
| `client.js` | 生成的运行时代码（模板 + 内嵌快照 + 内嵌单文件 v0.5 应用，约 1.9 MB） |
| `client.template.js` | 面板源码模板（改这里再重建） |
| `snapshot.json` | 当前只读快照（调试可读） |
| `scripts/build-plugin.mjs` | 从 8788 网页版抓快照 + 内联 v0.5 应用 + 生成 `client.js` |
| `scripts/test-embedded.mjs` | 无头浏览器验收内嵌应用（解出 APP_HTML，跑完整调试流程） |
| `locale/zh.json`, `locale/en.json` | 插件列表里的标题与说明 |
| `icon.svg` | 插件图标（36×36，原创：音符 + 谱线 + 调试点） |
| `README.md` | 本文件 |
| `refs/` | 验收截图与自测输出（不参与插件运行） |

## 设计与安全边界

- 外壳用本插件自带的不透明深色暖调配色（DSH 在壁纸主题下部分 `--dsw-alias-bg-*` / `label-*` token 是透明或高对比配色，会让正文不可读）；纸墨配色固定。代价是**不适配浅色主题**，测试版有意取舍。
- 内嵌合谱调试使用 `iframe srcDoc` 加载**本插件自己打包的单文件应用**（不加载外部 URL，不使用宿主控制的 iframe 页面）；没有 `sandbox` 属性，因为应用需要同源 localStorage 保存草稿。应用代码不访问 `window.parent` / DSH DOM；仅使用自己的 DOM、localStorage、fetch `http://127.0.0.1:8788/` 的音色与 `window.open` 打开完整网页版（由用户点击触发）。
- 只读模式不使用 iframe：不 require Harness 的 Client UI 包，不挂到 `document.body`，不写其他插件的 DOM；`navigator.clipboard` 只在用户点击复制时使用，兜底复制会短暂创建一个屏幕外 textarea 并在复制后移除。
- 新增 slot 条目都使用独立 `id` / `key` `score-smith-debug`，不占用任何官方 key。
- 插件目录 `D:\next\score-smith-plugin` 即插件源；发布副本在 GitHub `crazydream91/dsh-plugins` 的 `plugins/dsh-plugin-score-smith-studio/`。

## 许可与署名

- 插件代码为本项目原创，测试版随 `crazydream91/dsh-plugins` 仓库发布（个人项目，供学习参考，具体许可以仓库根许可为准）。
- 内嵌应用中的 VexFlow（MIT）与 FluidR3_GM 采样（MIT / 来源 `gleitz/midi-js-soundfonts`）署名见三端 `web/assets` 内相应 LICENSE / README。
