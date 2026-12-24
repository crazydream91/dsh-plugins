# 制谱师 · 调试台（DSH 测试版插件，v0.6.6）

给 DSH 桌面端用的**调试插件**：左侧全局导航多一个「制谱师 · 调试台」。打开默认运行**完整的内嵌前端**（iframe srcDoc 单文件，自包含 CSS/JS/VexFlow/数据/渲染器），内嵌《将世事高枕 The World at Bay Beyond the Pillow》**16 小节可弹样例**；默认进入**跟练播放页**，可切**分块/连续谱页**、**合谱调试**与**只读快照**。

- 插件名：`@local/dsh-plugin-score-smith-debug`（package version `0.6.6`）
- 源码目录：`D:\next\score-smith-plugin`
- GitHub：`https://github.com/crazydream91/dsh-plugins` → `plugins/dsh-plugin-score-smith-studio/`（v0.6.6 已发布，tag `score-smith-studio-v0.6.6`；上一发布 v0.6.0）

## 一、v0.6.6 做了什么

### 0. 自动链：音频 → 自动音符 → 低把位自动编排 → 自动自检

参考视频：Jesson《【原神】奶奶快乐曲！茜特菈莉房间の小曲指弹！《将世事高枕》》`BV1a6r5YTEgd`。前 50 秒相对变调夹不超过 5 品、任意音组跨度不超过 3 品、换把尽量不超过 3 品；片段分析推断为**标准调弦 + Capo 4 + A 调指法**（实际音高 D♭ 大调）。插件没有复制官方/他人谱面，只用这个可弹目标约束自动编排。

- `D:\dsh 大肥鱼\plugins\dsh-plugin-score-smith\py\auto_tab.py`：
  - 自动 Capo：遍历 0–9 品；按「未分配音 + 0.5 × 八度移调数 → 保留音数 → 整组移出数 → 跨度 → 品位 → 手位」选优。样例自动选 **Capo 4 / A 调指法**；全曲自动选 **Capo 1 / C 调指法**。
  - 低把位自动编排（`arrange_guitar` / `_arrange_plan` / `_solve_arrange_path`）：
    - 相对品位 **≤ 5**、同音组左手跨度 **≤ 3**、相邻手位目标位移 **≤ 3 品**；同弦不重复、每音组最多 4 个音位（同品按横按计 1 指）。
    - 全程 DP 优先保留全部音、低把位、少移动、少换把；**同音组**若低把位放不下，先做 ±12/±24 八度移调寻找替代音，再放不下才移除并记录小节。
    - 自动修复结果写入 `meta.arrange`、`meta.capo`、`meta.capoLabel`、`meta.autoTab`（`trials`、`positionPath`、`revoicedNotes`、`prunedBars`）；`audit_model` 校验 `tab_fret_out_of_position`、`tab_position_jump` 等并在 `qa.json` 报告。
  - 自动时值整理 `normalize_timing`：对齐 0.25 拍栅格；单声部同拍多音只留最长一个、前音收短；写入 `meta.autoTiming`。
- 自动自检 `audit_model` / `qa.json`：1/16 栅格、极短音、重复音、吉他弦品合法性、小节数一致性、和弦覆盖、每小节时值分布 `barStats`、单声部重叠、分轨能量空小节、低把位/换把检查。
- 内核 `score_worker.py` 的 `transcribe` 自动执行 `apply_to_model` + `write_qa`；`build` 支持 `--auto-tab` / `--qa` / `--no-preview`；`autoTab`/`autoTiming`/QA 写进项目。浏览器内 `assets/js/tab-fingering.js` 同步低把位优先评分（默认跨度 ≤3），试改后即时重算，优先沿用 `score.json` 里的 `s`/`f`。

**样例 16 小节**（`D:\dsh 大肥鱼\scores\hoyo-pillow-sample16`）：
- 古典吉他：304 个转写音 → **297 个**（7 个移出，7 个八度移调，整组移出 0）；**Capo 4**、和弦带按指法名 A/Asus4/Dsus2/Amaj7/Bm7/E7 等；156 个起奏组；`maxSpan 3`、`maxFingers 3`、`maxFret 5`、`maxShift 3.0`、`positionJumps 0`。
- `qa.json` **pass**（0 错误 / 0 警告 / 3 提示：`melody_empty_bars`、`auto_arranged`、`auto_notes_pruned`）；prunedBars = 第 6、8–9、11、14、16 小节；7 个移出与 7 个移调明细在 `score.json` 的 `meta.autoTab`。
- 高音旋律简谱 32 音（第 9 小节进入；前 8 小节为前奏无声，自动单声部骨架，非短笛官方谱）。

**全曲 58 小节**（`D:\dsh 大肥鱼\scores\hoyo-pillow-v2-auto`）：
- Capo 1；guitar 1110/1158（自动移出 48、八度移调 76）；vocals 103、other 301；`maxSpan 3`、`maxFret 5`、`maxShift 4.0`、`positionJumps 2`。
- `qa.json` **warn**（0 错误 / **2 警告** / 3 提示）：
  1. `tab_position_jump`：2 处相邻手位超过目标 3 品（最大 4.0 品，第 5、37 小节；`jumps` 中给出 from/to/onset）。
  2. `stem_energy_untranscribed`：other 第 23 小节有能量但无转写。
- 这表示全曲自动链已押到低把位、但仍有 2 处换把超 3 品与 1 处疑似漏转写，**不能宣称全曲已完全解决**；全曲数据未嵌进插件。

### 1. 跟练播放页（插件内，默认入口）

- 默认打开**古典吉他 · 六线谱跟练**：每小节一张卡，含和弦图（按 Capo 指法名，如 `D♭ 指法 A`）、TAB 品位数字、当前小节/当前音组高亮。
- 逐小节播放：点小节卡或小节号起播；播放/暂停、从头、停止；速度 `1× / 0.75× / 0.5×`；循环 `不循环 / 1 小节 / 2 / 4 / 8 小节 / 整段`。
- **同一时间只高亮一个音组**（v0.6.5 修复，v0.6.6 继续验证）：跟练模式下先清上一个高亮再亮当前 onset，停播/切小节时清理；TAB 高亮 `.dbg-tab-hit.is-playhead`，简谱 `.jp-note.is-active` / `.jp-dash.is-active`；当前小节卡只留左侧细条，不再整卡橙框。
- 简谱模式（高音旋律）也可切跟练：空小节显示占位卡，有音小节按 onset 高亮。
- 高亮、循环、速度、点小节跳转由真实音频时间轴与真实谱面数据驱动，不是演示动画。

### 2. 合谱调试（试改草稿，不改 `score.json`）

- 吉他 TAB：点音组选中 → `♭/♯ 半音`、低/高八度、时值、附点；空拍位 `＋ 插入音符`；当前分谱块末尾 `＋ 加小节 / － 减 1 小节`（全局顺移）；弦/品按低把位求解自动重算（试改后的新音不保证仍 ≤5 品/跨度≤3，属于用户试改草稿）。支持撤销/重做/恢复原谱。
- 高音旋律简谱：音级 1–7、升降、八度、时值、附点、延音横线、歌词、插入、删除、试听。
- 所有试改只写入本机 `localStorage` 草稿（不改 `data.js`/`score.json`），切换曲目/刷新仍保留，可“恢复原谱”。
- 增减小节目前只支持“当前分谱块末尾”；块内中间小节尚不能单独删；插入也只支持当前分谱块内的空拍位。
- TAB 排版按起奏拍间距排布（`TabStave soft` + 不可见 `GhostNote` 补拍位），长音后补空拍；**不显示休止符符号**。

### 3. 数据与展示

- 内嵌 16 小节样例：1 首（`hoyo-pillow-sample16`）、2 分谱：`高音旋律`（简谱，4 块，32 音）与 `古典吉他`（六线谱，8 块，297 音，Capo 4）。源为官方录音的旧分轨重扒前 16 小节，属**自动扒谱草稿 + 自动低把位编排**，不是官方原谱/官方指法。
- 曲目 hero 与分谱档案显示 `变调夹 Capo 4`、`自检 通过`；分谱档案“自动自检”行显示 `通过 · 0 错误 / 0 警告 / 3 提示`。
- DSH iframe（`window.self !== window.top`）顶部 pill 显示 `调试台 v0.6.6`，避免和网页版混淆。
- `scripts/build-plugin.mjs` 抓快照前先绕 Service Worker/HTTP 缓存、清 localStorage/caches 并切“分块”视图；测试脚本同样绕缓存（`Network.setCacheDisabled` + `setBypassServiceWorker` + 清 localStorage/caches + `?fresh=`）。

## 二、边界（如实说明）

- **无真人听感/试弹验收**：自动自检检查结构、时值网格、可弹指法、低把位/换把约束与分轨能量一致性，不等于音乐质量验收；“不呆板/更好听”仍需用户试听判断。
- **样例 16 小节**已达到 Capo 4、相对品位 ≤5、跨度 ≤3、换把 ≤3、0 超限；但这是自动**编排**：304 个转写音中移出 7 个、7 个做八度移调，不是逐音忠实还原，也不是官方谱。
- **全曲 58 小节仍不完整**：自动 Capo 1，移出 48 音、八度移调 76 音；仍有 **2 处换把超 3 品（最大 4.0，第 5、37 小节）** 和 **other 第 23 小节疑似漏转写**（QA warn，0 错/2 警/3 提示）。全曲自动编配（换替代音/转交其它分谱/更合理编排）还需继续迭代；不能宣称全曲可弹。
- **自动草稿**：高音旋律是自动识别的单声部骨架（32 音，前 8 小节为前奏无声，不是短笛原谱）；吉他为自动指法，不是官方指法，无真人试弹。
- **没有人工校订或人工修谱**：本版不依赖用户逐分谱把关；找不准/放不下的音由自动链报告（warn/info）而不是由用户校正。
- **发布状态（v0.6.6 存档）**：三端 v0.6.6（web / Windows 桌面 / Android 安装包 + 源码包）与本插件 v0.6.6 已同步发布；GitHub 仓库已更新到 v0.6.6。全曲 58 小节的低把位 / 少换把自动编排仍未达标（见上），是下一阶段工作，不作为本存档的已完成项。
- 内嵌前端不打包采样音色；采样音色依赖本机 8788（`soundfonts`），连不上会回退合成并提示。
- 内嵌的只是 16 小节样例，不是全曲 58 小节；全曲自动链数据在 `D:\dsh 大肥鱼\scores\hoyo-pillow-v2-auto`，未嵌进插件。
- 真实 DSH 面板内保留用户本地 `localStorage`：若之前停在合谱调试视图，重新打开仍可能停在调试视图；点分谱头“跟练”即可，全新状态默认进跟练（headless 测试已验证）。
- 真实 DSH 本轮截图时前台被 Minecraft 占用，使用 UI Automation Invoke 打开面板 + PrintWindow 抓窗；只在真实 DSH 验证了 v0.6.6 面板/跟练默认页，播放高亮在 headless 测试 18/18 与独立内嵌测试中验证。
- Android 端从未在真机/模拟器运行验证（沿用 v0.6 说明）。

## 三、安装与使用（本机 profile）

已安装到 DSH desktop profile（`C:\Users\USER\.dsh\profiles\desktop\package.json` 中 `link:D:/next/score-smith-plugin`）；左侧栏点「制谱师 · 调试台」即可。v0.6.6 `client.js` 已在真实 DSH 中生效（无需重启 DSH 进程）。

```powershell
# 首次/重装时参考：
# plugin_manager: install_bundle target = D:\next\score-smith-plugin
```

## 四、文件

| 文件 | 说明 |
|---|---|
| `package.json` | bundle 清单（version `0.6.6`） |
| `cordis.patch.yml` | 插件注册行 |
| `index.js` | Host 空壳 `export function apply() {}`（不触碰 DSH 主机） |
| `client.template.js` | 客户端模板：侧栏图标 + 面板；`/*__APP_HTML__*/""` 与 `/*__SNAPSHOT__*/null` 占位由构建脚本替换 |
| `client.js` | 生成的运行时代码（模板 + 只读快照 + 内嵌单文件应用，1,357,981 字节） |
| `snapshot.json` | 只读快照数据（1 首歌 / 2 分谱 / 12 块，82,380 字节；每模式内嵌前 3 块） |
| `.build-web/` | 插件调试台 staging 前端（由三端 v0.6 web 复制并加调试/跟练/低把位改动，不发布；`data.js` 21,300 B） |
| `locale/zh.json`、`locale/en.json` | 插件页本地化文案（v0.6.6） |
| `scripts/build-firstpass-data.py` | 从 `D:\dsh 大肥鱼\scores\hoyo-pillow-sample16\score.json` 生成 staging `data.js`（含 `qa`、`capo`、s/f） |
| `scripts/prepare-full-auto.py` | 重置全曲原始转写并准备 58 小节自动链项目 `hoyo-pillow-v2-auto` |
| `scripts/build-plugin.mjs` | 抓本地 8788 快照 + 内联单文件应用 + 生成 `client.js`（`--web` 可指定目录） |
| `scripts/test-sample16.mjs` | staging 16 小节样例交互验收（19 项） |
| `scripts/test-practice.mjs` | staging 跟练播放页验收（18 项，含“同时只 1 个音组框”密集小节采样） |
| `scripts/test-embedded.mjs` | 解出 APP_HTML 在 headless 中独立启动并验收（20 项） |
| `scripts/test_auto_qa.py` | 自动自检/自动指法回归（20 项） |
| `docs/continuous-process.md`、`docs/ACCEPTANCE.md`、`docs/iteration-log.md` | 可持续进程、验收清单（含证据）、迭代记录 |

## 五、构建与验证

```powershell
$node = 'C:\Users\USER\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
$py   = 'C:\dsh-tools\score-venv\Scripts\python.exe'
cd D:\next\score-smith-plugin

# 1) 本地 8788 服务 .build-web（pythonw 隐藏，脚本/日志在 scripts\staging-server.log）
# 2) 样例自动链/QA 复算
& $py 'D:\dsh 大肥鱼\plugins\dsh-plugin-score-smith\py\score_worker.py' build --project 'D:\dsh 大肥鱼\scores\hoyo-pillow-sample16' --auto-tab --qa --no-preview
# 3) 重新生成 staging 数据
& $py scripts\build-firstpass-data.py
# 4) 重建插件
& $node scripts\build-plugin.mjs --web=D:\next\score-smith-plugin\.build-web
& $node --check client.js
# 5) 测试
& $py scripts\test_auto_qa.py          # 20/20
& $node scripts\test-sample16.mjs      # 19/19（需 8788）
& $node scripts\test-practice.mjs      # 18/18（需 8788 与 9333）
& $node scripts\test-embedded.mjs      # 20/20
```

v0.6.6 实测（2026-12-23）：

| 项目 | 结果 |
|---|---|
| 自动链/QA（样例） | 16 小节：Capo 4、297/304、0 坏音组、maxSpan 3、maxFingers 3、maxFret 5、最大换把 3.0 品、0 超限；`qa.json` pass（0 错/0 警/3 提示）；`D:\dsh 大肥鱼\scores\hoyo-pillow-sample16\qa.json`、`scripts/test_auto_qa.log` |
| 自动链/QA（全曲） | `hoyo-pillow-v2-auto` 58 小节；Capo 1；guitar 1110/1158（移出 48、移调 76）；vocals 103；other 301；QA **warn**（0 错 / **2 警**：`tab_position_jump` 2 处最大 4.0 品第 5、37 小节 + other 第 23 小节 / 3 提示）；`scripts/v2-auto-rebuild-v066.log` |
| 自动自检回归 | `scripts/test_auto_qa.py` **20/20 PASS**；`scripts/test_auto_qa.log` |
| 构建 | `build-plugin.mjs` exit 0；songs=1 parts=2 blocks=12 renderableBlocks=10 embeddedSvgs=5；client.js 1,357,981 B；snapshot.json 82,380 B；`scripts/build-v066.log` |
| 样例交互 | `test-sample16.mjs` **19/19 PASS**（默认吉他、Capo 4、TAB 7 音组/7 品位/4 空槽、和弦带 A/Asus4、HUD 5弦0品、半音改+撤销、空槽插入、非末块加小节全曲顺移、切旋律可编辑、`LOGS=[]`）；`scripts/test-sample16-v066.log` |
| 跟练测试 | `test-practice.mjs` **18/18 PASS**（默认进跟练、16 小节卡、点小节起播、TAB/简谱高亮、**密集第 12 小节 26 次采样最多 1 个框**、0.5×、1/2 小节循环、点击 TAB 小节奏、无 console error）；`scripts/test-practice.log`；`refs/practice-02b-single-box.png` |
| 内嵌独立 | `test-embedded.mjs` **20/20 PASS**；`scripts/test-embedded-v066.log`；截图 `refs/plugin-embedded-01-practice.png`、`-02-practice-playing.png`、`-03-debug-tab.png`、`-04-melody.png` |
| 真实 DSH | 左侧「制谱师 · 调试台」显示插件 **v0.6.6**；内嵌 pill `调试台 v0.6.6`；默认古典吉他跟练页、16 小节/297 音符、Capo 4、和弦 `D♭ 指法 A`；截图 `refs/dsh-v066-practice.png`（UIA Invoke + PrintWindow，因前台让位给 Minecraft）；播放高亮在 headless 18/18 验证，本轮未在真实 DSH 重放 |
| 收尾检查 | `WindowsTerminal=0`；本地 8788（`tools\serve.py` 服务三端 web）+ 9333（headless Edge）可用；三端 v0.6.6 四件套已打包；GitHub 已推送 v0.6.6 |

## 六、GitHub

- 本次发布：`crazydream91/dsh-plugins` → `plugins/dsh-plugin-score-smith-studio/`，v0.6.6（自动低把位编排 + 单框高亮 + 跟练页），tag `score-smith-studio-v0.6.6`。
- 上次发布：v0.6.0（commit `d19fd42`，tag `score-smith-studio-v0.6.0`）。
- 全曲仍有 2 处换把超 3 品与 other 第 23 小节能量警告；v0.6.6 是已验收样例 + 三端存档，不声称全曲已解决，后续版本继续自动编配。

2026-12-23 · Score Smith DSH 调试插件 v0.6.6
