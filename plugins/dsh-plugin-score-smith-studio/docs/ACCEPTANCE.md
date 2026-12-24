# 验收清单（插件内，用户确认前不发布）

状态标记：`[ ]` 未完成 / `[~]` 有初版待加强 / `[x]` 通过（附证据）。
本轮证据（2026-12-23，v0.6.6）：详见 `docs/iteration-log.md` Round 3。

## A. 自动扒谱 → 自动可弹

- [x] A1 `transcribe` 自动运行吉他 Auto-Tab 与 QA，不再需要在 UI 手工设 Capo/弦品；`build --auto-tab --qa` 可单独复算并写 `qa.json`。
  证据：`D:\dsh 大肥鱼\plugins\dsh-plugin-score-smith\py\score_worker.py` 的 `cmd_transcribe` 自动调用 `auto_tab.apply_to_model` + `write_qa`；`cmd_build --auto-tab --qa` 同样可复算；日志 `scripts/transcribe-auto-smoke2.log`（`transcribe` 自动路径实测，manifest 有 `autoTab`/`qa`）。
- [x] A2 16 小节样例自动结果（v0.6.6 参考式低把位）：Capo 4 / A 调指法、297/304 音（7 个移出、7 个八度移调，整组移出 0）、0 坏音组、同音组跨度 ≤3、相对品位 ≤5、**最大换把 3.0 品、0 超限**；`qa.json` 为 pass（0 错误 / 0 警告 / 3 提示：`melody_empty_bars`、`auto_arranged`、`auto_notes_pruned`）。证据：`D:\dsh 大肥鱼\scores\hoyo-pillow-sample16\qa.json`、`score.json` 的 `meta.arrange`/`meta.autoTab`、`scripts/test_auto_qa.log`（20/20，含 297/304、Capo 4 与 positionJumps=0）。
- [x] A3 自动自检回归测试：构造坏指法/跨度/同弦冲突、短音、栅格离格、静音空小节与有能量空小节，断言 `qa.json` 分别 fail/warn/info；脚本可重复运行。证据：`scripts\test_auto_qa.py` **20/20 PASS**（`scripts\test_auto_qa.log`）。
- [x] A4 全曲 58 小节走自动链（`score_worker.py` auto_tab + QA，不靠手工改音符），结果与 QA 状态写进项目；如仍有坏音组/警告，必须明确列出数量与位置，不静默通过，进度不依赖用户盯谱。
  证据：`D:\dsh 大肥鱼\scores\hoyo-pillow-v2-auto`（58 小节；vocals 103、guitar 1110、other 301）；自动 Capo 1、1110/1158 入指法（移出 48、八度移调 76，位置见 `qa.json` info）；**QA status=warn：0 错误 / 2 警告 / 3 提示**。两条警告：`stem_energy_untranscribed`（other 第 23 小节有能量无转写）与 `tab_position_jump`（吉他 2 处相邻换把超过 3 品目标，最大 4.0 品，第 5、37 小节），均已明示，不静默通过；日志 `scripts/v2-auto-rebuild-v066.log`。
- [x] A5 旋律/时值：自动链对不在 1/16 栅格的音与单声部重叠已可检测；对用户指出的“呆板/时值识别”有自动校验项（至少报告每小节时值分布与空小节，不与实际能量矛盾）。
  证据：`audit_model` 的 `barStats`（每小节音符数/时值分布）、`monophonicOverlaps`、`stem_energy_untranscribed`（分轨每小节 RMS 与空小节交叉检查）；`normalize_timing` 对齐 0.25 拍栅格并收短单声部重叠；全曲 42 音对齐、1 处重叠收短（`meta.autoTiming`）；回归见 `scripts/test_auto_qa.log` 中 per-bar rhythm / overlap / energy 用例。
- [x] A6 自动链脚本/命令在 `docs/continuous-process.md` 中可复跑，不依赖手工编辑 `score.json`。证据：`docs/continuous-process.md` 第五节与 `scripts/prepare-full-auto.py`。
- [x] A7 参考式低把位编排：按参考视频 `BV1a6r5YTEgd` 的可弹目标加入自动 Capo / 相对品位 ≤5 / 同音组跨度 ≤3 / 换把目标 ≤3 的编排，无法低把位安放的音自动八度移调或移出并记录；样例 16 小节 0 换把超限，全曲仅剩 2 处 4.0 品超限并写 QA。证据：`auto_tab.py` 的 `ARRANGE_MAX_FRET=5/ARRANGE_MAX_SPAN=3/ARRANGE_MAX_SHIFT=3.0` 与 `arrange_guitar`、`_arrange_plan`、`_solve_arrange_path`；`score.json` 的 `meta.arrange`/`meta.autoTab.trials`；样例/全曲 `qa.json`；`docs/iteration-log.md` Round 3。

## B. 跟练播放页（插件内）

- [x] B1 staging 应用有“跟练”视图/模式，吉他和弦带 + TAB（或简谱）同屏，默认进入古典吉他跟练。证据：`refs/practice-01-guitar.png`、`scripts/test-practice.log`（18/18，首项断言默认 view=practice/part=guitar）。
- [x] B2 播放时当前音组/音符与简谱同步高亮（同一时间轴驱动），**同一时间只亮一个音组**（v0.6.5 修复多框重叠；当前小节卡去掉整卡橙色边框，只保留左侧细条）；高亮位置来自真实数据。证据：`scripts/test-practice.log` 中第 12 小节半速连采 26 次 `.dbg-tab-hit.is-playhead` 最大为 1（`max=1`）、简谱 `.jp-note.is-active` 断言、截图 `refs/practice-02b-single-box.png`；代码 `app.js` 的 `clearPracticeHighlights()` 与 `scheduleHighlights`。
- [x] B3 点小节跳转并起播；循环范围（如 2/4/8 小节）；速度 1× / 0.75× / 0.5×；暂停/继续；停止；界面可操作。证据：`scripts/test-practice.log`（点第 3 小节起播、2/4/8 小节循环、0.5×、整段循环、暂停/停止、小节按钮）；截图 `refs/practice-02-bar3-playing.png`、`refs/practice-03-loop-bar.png`、`refs/practice-03b-loop2.png`。
- [x] B4 自动测试断言：播放不报错、高亮随拍推进、**同时最多 1 个音组框**、循环回跳、速度切换生效、点小节跳转、无 console error；截图存 `refs/`。证据：`scripts/test-practice.mjs` **18/18 PASS**（`scripts/test-practice.log`），`LOGS []`。
- [x] B5 内嵌测试 `test-embedded.mjs` 覆盖跟练入口与核心交互；重建 `client.js` 后在真实 DSH 打开并截图确认。证据：`scripts/test-embedded.mjs` **20/20 PASS**（`scripts/test-embedded-v066.log`）；重建 `client.js` 1,357,981 B；真实 DSH 显示插件 v0.6.6、内嵌 `调试台 v0.6.6`、默认古典吉他跟练、16 小节/297 音符/Capo 4；截图 `refs/dsh-v066-practice.png`（UIA Invoke + PrintWindow；本轮真实 DSH 只验证到面板/跟练默认页，播放高亮由 headless `test-practice.mjs` 18/18 与独立内嵌测试覆盖）。

## C. 插件交付与透明度

- [x] C1 QA 状态（自检通过/警告/未通过）在插件界面可见；Capo、指法求解状态可见。证据：hero 与分谱档案显示“自检 通过”和“变调夹 Capo 4”，跟练/调试 intro 显示 Capo 4、相对品位 ≤5、同音组跨度 ≤3、换把 ≤3 品、0 超限；截图 `refs/dsh-v066-practice.png`、`refs/practice-01-guitar.png`、`refs/sample16-debug-01-tab.png`。
- [x] C2 版本号、README、locale、模板说明同步；不得把自动草稿写成“已校订/官方指法”。证据：package `0.6.6`、`README.md`（v0.6.6）、`locale/zh.json`/`en.json`、`client.template.js`、`build-plugin.mjs` 的 appMode `full-debug-v0.6.6-lowfret` 已同步；README“边界”明确“自动扒谱草稿/自动低把位编排/非官方指法”、样例 7 移出/7 移调与全曲 2 处换把超 3 品、other 第 23 小节警告。
- [x] C3 所有数据/逻辑改动只在插件 staging 与内核插件；三端未改、未打包、未发布，GitHub 未推。证据：`D:\next\score-smith-3ends\web` 最新文件时间为 2026-12-21 13:14（本轮未改），`dist` 最新仍为 v0.6 包（2026-12-21 13:20）；本轮无 GitHub push。
- [x] C4 收尾时 `WindowsTerminal` 为 0（隐藏启动检查），服务与 Edge 清理或记录 PID/URL，证据日志齐备。证据：收尾检查 `WindowsTerminal count: 0`（2026-12-23 v0.6.6 复测）；8788 staging 服务 `pythonw` PID 1260（`.build-web`，日志 `scripts/staging-server.log`）；9333 headless Edge PID 19572（`D:\next\score-smith-3ends\.tmp-edge`），保留供复测；无可见控制台窗口。

## D. 通知用户前

- [x] D1 重跑全部测试并保留日志：数据生成、staging 交互、内嵌测试、QA 回归、DSH 截图。证据：`scripts/test_auto_qa.log`（20/20）、`scripts/v2-auto-rebuild-v066.log`、`scripts/test-sample16-v066.log`（19/19）、`scripts/test-practice.log`（18/18）、`scripts/test-embedded-v066.log`（20/20）、`scripts/build-v066.log`、`refs/dsh-v066-practice.png`、`refs/practice-02b-single-box.png`；样例 `qa.json` 在 `D:\dsh 大肥鱼\scores\hoyo-pillow-sample16\qa.json`。
- [x] D2 逐条对照本清单；未完成/受限项写入 README 并如实告知用户。证据：`README.md` 边界与已知限制（无真人听感/试弹；样例 16 小节 297/304、7 移出/7 移调、低把位 0 超限；全曲 QA 2 条警告：2 处换把超 3 品 + other 第 23 小节，48 移出/76 移调；自动草稿/非官方指法）。
- [x] D3 给用户可直接验收的入口：插件侧栏、默认跟练页、证据截图与文件路径。证据：DSH 左侧「制谱师 · 调试台」；`D:\next\score-smith-plugin\refs\`；`D:\next\score-smith-plugin\README.md`。
