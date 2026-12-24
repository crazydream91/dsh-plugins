# 迭代记录

## Round 0 — 2026-12-23
- 建立可持续进程与验收清单：`docs/continuous-process.md`、`docs/ACCEPTANCE.md`。
- 已有基线（v0.6.3）：插件内 16 小节自动可弹样例（Capo 1、304/304 指法、QA pass），真实 DSH 已显示；staging 19/19、内嵌 16/16。
- 下一步：自动自检回归测试（A3）→ 跟练页初版（B1-B4）→ 全曲 58 小节自动链（A4）。

## Round 1 — 2026-12-23（v0.6.4）
### 做了什么
- 自动自检增强（内核 `auto_tab.py`）：每小节 `barStats`（音符数/时值分布）、单声部重叠检测 (`monophonic_overlap`)、`normalize_timing` 收短单声部重叠与对齐 0.25 拍栅格、分轨能量空小节警告 (`stem_energy_untranscribed`)。
- 全曲 58 小节自动链：新增 `scripts/prepare-full-auto.py`（从 `hoyo-pillow-v2-full` 重置原始转写），运行 `score_worker.py build --auto-tab --qa --no-preview` → `D:\dsh 大肥鱼\scores\hoyo-pillow-v2-auto`。结果：Capo 1、guitar 1158/1192 入指法（34 个不可同时按出的音被移除，完整位置在 `qa.json`），vocals 103、other 301；QA `warn`（0 错误 / 1 警告 `stem_energy_untranscribed` 在 other 第 23 小节 / 3 提示）。
- 插件 staging 跟练播放页：默认进入古典吉他跟练；逐小节 TAB + 和弦图、当前小节/TAB 音组/简谱高亮、点小节跳转起播、暂停/继续/停止/从头、1×/0.75×/0.5×、循环 1/2/4/8 小节/整段/不循环、简谱模式同样可跟练；高亮由 `scheduleHighlights` 与真实 onset 驱动。
- 插件 v0.6.4：`package.json`、`client.template.js`、`locale/zh.json`、`locale/en.json` 更新；`build-plugin.mjs` 在抓快照前切到分块视图；重建 `client.js` 1,357,670 B、`snapshot.json` 82,742 B。
- 测试：`test_auto_qa.py` 20/20；`test-sample16.mjs` 19/19；`test-practice.mjs` 17/17；`test-embedded.mjs` 20/20；真实 DSH 截图 `refs/dsh-v064-practice.png`、`refs/dsh-v064-practice-playing.png`。

### 证据（日志）
- `scripts/test_auto_qa.log`（20/20）
- `scripts/sample16-auto-build.log`、`scripts/v2-auto-rebuild.log`
- `scripts/build-sample16-v064.log`
- `scripts/test-sample16-v064-auto.log`（19/19）
- `scripts/test-practice.log`（17/17）
- `scripts/test-embedded-v064.log`（20/20）
- `D:\dsh 大肥鱼\scores\hoyo-pillow-v2-auto\qa.json`、`D:\dsh 大肥鱼\scores\hoyo-pillow-sample16\qa.json`

### 边界与剩余
- **没有真人听感/试弹验收**；自动自检是结构与可弹性检查，不能替代音乐质量判断。
- 全曲 58 小节 QA 仍有 1 条警告（other 23 小节疑似漏转写）与 3 条提示（空小节、34 音被移除、栅格/重叠自动修正）；不是静默通过。
- 高音旋律是自动识别的单声部骨架（32 音，前 8 小节空），不是短笛官方谱；吉他指法是自动求解，不是官方指法。
- 三端产品与 GitHub 未改/未发布；只改插件 staging 与内核。
- 真实 DSH 面板存在用户 localStorage 旧 view/块状态，故打开时可能停在合谱调试，需要点“跟练”切到跟练页；全新状态（清 localStorage）默认进跟练，headless 测试已验证。

## Round 2 — 2026-12-23（v0.6.5，用户反馈：换把跨度 + 多高亮框）
### 做了什么
- 用户 m08746 指出：① 相邻音组指法跨度仍过大（建议超出正常换把范围的音可能不属于该乐器，应走自动编配/替代方案）；② 跟练播放时出现多个高亮框，应同时只亮一个；③ 接受此前进度。
- 自动指法（`auto_tab.py`）：
  - 单音组评分改为低把位优先：`span*1.5 + fingers*1.0 + center*0.9 + max*0.15`。
  - 新增 `solve_track_path` 全程状态 DP（状态携带上一按弦手位/起音，空弦组不重置手位），转移代价 `0.25*delta + 60*(delta-allowed)`，允许位移 `5.0 + min(1.5, max(0, gap-0.5)*0.75)` 品。
  - `apply_to_model` 使用 DP 指法并写入 `positionPath/maxShift/positionJumps/positionJumpBars`；`audit_model` 新增 `tab_position_jump` 警告与 `maxPositionShift/positionJumps/positionJumpList`。
  - 浏览器 `tab-fingering.js` 同步低把位评分。
- 样例 16 小节：`maxShift 5.0`、`positionJumps 0`、304/304、0 坏音组、QA pass（0/0/1）；全曲 58 小节：1158/1192、Capo 1，仍有 20 处换把超限（最大 18.75 品；第 33、40–45、49、52 小节），QA warn（0 错 / 2 警 / 3 提示）——自动编配尚未实现，已列入 Round 3。
- 插件 staging 跟练单框（`app.js`）：`clearPracticeHighlights()`，跟练每个 onset 只保留当前高亮、定时器只用于结束；停播/切小节时清理；`.practice-bar.is-playing` 去掉整卡橙框（仅左侧细条），避免视觉上出现第二个框。
- 插件版本与文案：`0.6.5`（package / client.template / locale / app pill / build-plugin appMode），README 更新到 v0.6.5，验收清单同步。
### 证据（日志）
- `scripts/test_auto_qa.log`（20/20）
- `scripts/sample16-build-v065.log`（样例 pass，maxShift 5.0，jumps 0）
- `scripts/v2-auto-rebuild-v065.log`（全曲 warn：2 警告，20 处换把超限）
- `scripts/test-sample16-v065.log`（19/19）
- `scripts/test-practice.log`（18/18；第 12 小节半速单框采样 max=1）
- `scripts/test-embedded-v065.log`（20/20）
- `scripts/build-v065.log`（client.js 1,358,539 B，snapshot.json 82,744 B）
- `refs/practice-02b-single-box.png`
- `refs/dsh-v065-print.png`（真实 DSH：插件/内嵌 v0.6.5、默认跟练）、`refs/dsh-v065-playing.png`（播放推进）
### 边界
- 全曲自动编配（移出吉他轨/交给其它分谱/替代音）未做；20 处换把超限必须继续报告。
- 无真人听感/试弹验收；三端与 GitHub 未改、未发布。

## Round 3 — 2026-12-23（v0.6.6，用户反馈：换把连续性 / 参考视频低把位）
### 做了什么
- 用户 m09155：换把连续性仍未解决；给出指弹参考视频 https://www.bilibili.com/video/BV1a6r5YTEgd/ （Jesson《将世事高枕》），称前 50 秒相对变调夹没有超过 5 品、没有两个音跨度超过 3 品，且比自动谱更流畅简单。
- 参考解析（只作可弹约束与目标，不复制他人谱面）：下载 `refs/guitar-reference/reference.mp4`（137.65s，1920×1080，AV1/AAC），`reference-audio.wav`；标题/UP 信息来自 B 站。标准调弦；basic-pitch 全曲 1439 个音，前 50 秒 592 音；开放弦音高统计 44/49/54/59/63/68（G#2/C#3/F#3/B3/D#4/G#4）与 **Capo 4 + A 调指法** 吻合；Capo4 + ≤5 品 + 跨度≤3 能覆盖 489/591（82.7%）前 50 秒音，Capo1 仅 69.4%。`refs/guitar-reference/` 留有抽帧与 `bp/notes.json`。
- `auto_tab.py` 新自动编排：
  - 常量 `ARRANGE_MAX_FRET=5`、`ARRANGE_MAX_SPAN=3`、`ARRANGE_MAX_SHIFT=3.0`、`ARRANGE_LOW_SECONDS=50.0`。
  - 新增 `_arrange_candidates`、`_revoice_pitch`、`_arrange_group`、`_solve_arrange_path`、`_arrange_plan`、`arrange_guitar`；`apply_to_model` 用 `arrange_guitar`，Capo 0–9 按 `pruned + 0.5*revoiced` 等选优；同音组放不下先按 ±12/±24 八度移调找替代音，再不行才移出并记 `prunedBars`。
  - 写入 `meta.arrange` / `meta.autoTab`（`trials`、`positionPath`、`revoicedNotes`、`prunedBars`）；`audit_model` 增加 `tab_fret_out_of_position`、`tab_position_jump` 校验与 `auto_arranged` info。
  - 浏览器 `tab-fingering.js` 默认 maxSpan=3、低把位优先评分；`app.js` 版本与动态 Capo/QA 文案（v0.6.6）。
- 样例 16 小节重建（`D:\dsh 大肥鱼\scores\hoyo-pillow-sample16`）：Capo 4；304→297（7 移出、7 八度移调；整组移出 0）；maxSpan 3、maxFret 5、maxFingers 3、maxShift 3.0、positionJumps 0；`qa.json` **pass**（0 错/0 警/3 提示）；`prunedBars=[6,8,9,11,14,16]`；源转写备份 `refs/guitar-reference/sample16-before-reference-arrangement.json`。staging `data.js` 更新为 21,300 B，1 首/2 分谱/12 块。
- 全曲 58 小节重建（`hoyo-pillow-v2-auto`）：自动 Capo 1；吉他 1110/1158（48 移出、76 八度移调）；vocals 103、other 301；maxSpan 3、maxFret 5、maxFingers 4、maxShift 4.0、positionJumps 2；`qa.json` **warn**（0 错 / 2 警 / 3 info）：`tab_position_jump` 2 处（第 5、37 小节，最大 4.0 品）与 other 第 23 小节 `stem_energy_untranscribed`。
- 插件升 **v0.6.6**：`package.json`、`client.template.js`、`locale/zh.json`、`locale/en.json`、`build-plugin.mjs`（appMode `full-debug-v0.6.6-lowfret`）与 staging 平台 pill/引导文案同步；重建 `client.js` **1,357,981 B**、`snapshot.json` **82,380 B**、`appHtml` 1,177,256 B（5 个嵌入 SVG）。
- 测试：`test_auto_qa.py` **20/20 PASS**（样例 297/304、Capo 4、跨度≤3、品位≤5、0 换把）；`test-sample16.mjs` **19/19 PASS**；`test-practice.mjs` **18/18 PASS**；`test-embedded.mjs` **20/20 PASS**。
- 真实 DSH：Minecraft 占前台，`pc_click`/eye_grab 抓不到 DSH；改用 UI Automation Invoke 侧栏「制谱师 · 调试台」+ PrintWindow（hwnd 262838，窗口 2582×1550），截图 `refs/dsh-v066-practice.png`：插件/内嵌均为 **v0.6.6**，默认古典吉他跟练，16 小节/297 音/Capo 4，第 1 小节 0 品开放弦，和弦 `D♭ 指法 A`。本轮真实 DSH 只验证面板与默认跟练页，播放高亮由 headless/独立内嵌测试验证。

### 证据（日志）
- `scripts/test_auto_qa.log`（20/20）
- `scripts/v2-auto-rebuild-v066.log`（全曲 warn，2 处换把 + other 23 小节）
- `scripts/test-sample16-v066.log`（19/19）
- `scripts/test-practice.log`（18/18，单框 max=1）
- `scripts/test-embedded-v066.log`（20/20）
- `scripts/build-v066.log`（client.js 1,357,981 B、snapshot.json 82,380 B）
- `D:\dsh 大肥鱼\scores\hoyo-pillow-sample16\qa.json`、`D:\dsh 大肥鱼\scores\hoyo-pillow-v2-auto\qa.json`
- `refs/dsh-v066-practice.png`、`refs/practice-01-guitar.png`、`refs/practice-02b-single-box.png`、`refs/sample16-debug-01-tab.png`

### 边界与剩余
- 全曲仍有 2 处换把超 3 品（第 5、37 小节，最大 4.0 品）与 other 第 23 小节疑似漏转写；自动 Capo 1；48 移出 + 76 八度移调；全曲未嵌进插件。
- 样例 297/304（7 移出 + 7 移调）是自动低把位编排，不是逐音忠实还原，也不是官方谱。
- 无真人听感/试弹验收；自动低把位/自检不等于音乐质量验收。
- 三端产品与 GitHub 未改、未发布。

## Round 4 候选（后续）
- 全曲 2 处 `tab_position_jump`（第 5、37 小节）的自动编配：优先替代指法/局部换把，必要时把超出该乐器合理范围的音移出吉他轨或转交其它分谱，并记录 QA；不静默丢音。
- 处理全曲 other 第 23 小节 `stem_energy_untranscribed`：回听/补转写规则。
- 全曲 48 移出 + 76 八度移调的人工可解释性：在 `qa.json` 中逐条列出原音/替代音/原因，评估是否还需要更接近参考编配的替代方案。
- 三端同步/发布与 GitHub 推送：**等用户验收确认后**再做。
