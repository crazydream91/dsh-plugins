# 制谱师 · 自动迭代进程（可持续进程）

目标：把《将世事高枕》从「自动扒谱草稿」推进到「自动可弹编排 + 自检透明 + 跟练可用」的插件内闭环。用户不承担逐分谱质检；自动链负责发现、修正或明确报告问题。**用户确认前不发布三端、不推 GitHub。**

## 每轮循环（直到验收清单全部 PASS）

1. **看现状**：读取 `docs/ACCEPTANCE.md`、最近一次 `docs/iteration-log.md` 记录和真实测试日志，确认下一步最小可验收切片。
2. **改自动链优先**：所有能自动判定/自动修复的问题先做进制谱内核（`D:\dsh 大肥鱼\plugins\dsh-plugin-score-smith\py\`）：
   - 指法/可弹：`auto_tab.py`（自动 Capo 0–9、低把位编排：相对品位 ≤5、同音组跨度 ≤3、换把目标 ≤3、同弦唯一；放不下先八度移调、再移出并记 QA）。
   - 自检：`qa.json`（栅格、时值、重叠、空小节 + 分轨能量、吉他弦品合法性）。
   - 音符/节奏/小节：能自动修的在 `score_worker.py` 的 transcribe/build 链条里修；修不了的写入 QA，不静默吞掉。
3. **插件端集成**：调试和跟练只做在 `D:\next\score-smith-plugin\.build-web`（staging）与插件模板里；三端 `D:\next\score-smith-3ends\web` 不动。
4. **验证三件套/五件套（全部可复跑）**：以下命令均从 `D:\next\score-smith-plugin` 运行，先在 PowerShell 里设 `$node = 'C:\Users\USER\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'`、`$py = 'C:\dsh-tools\score-venv\Scripts\python.exe'`。
   - 自动链/QA 重算（样例）：`C:\dsh-tools\score-venv\Scripts\python.exe "D:\dsh 大肥鱼\plugins\dsh-plugin-score-smith\py\score_worker.py" build --project "D:\dsh 大肥鱼\scores\hoyo-pillow-sample16" --auto-tab --qa --no-preview`
   - 全曲自动链（重置原始转写后）：`C:\dsh-tools\score-venv\Scripts\python.exe scripts\prepare-full-auto.py`，再跑 `score_worker.py build --project "D:\dsh 大肥鱼\scores\hoyo-pillow-v2-auto" --auto-tab --qa --no-preview`
   - 数据生成：`C:\dsh-tools\score-venv\Scripts\python.exe scripts\build-firstpass-data.py`
   - QA 回归：`C:\dsh-tools\score-venv\Scripts\python.exe scripts\test_auto_qa.py`（20/20）
   - 浏览器主测试：`$node scripts\test-sample16.mjs`（19/19，需 8788 服务 `.build-web`）
   - 跟练测试：`$node scripts\test-practice.mjs`（18/18）
   - 内嵌独立：`$node scripts\test-embedded.mjs`（20/20，先重建 `client.js`）
   - 全部通过后另加：无 console error、真实 DSH 截图。日志分别写 `scripts/*.log`。
5. **重建插件**：`$node scripts\build-plugin.mjs --web=D:\next\score-smith-plugin\.build-web`（需 8788 服务 `.build-web` 与 9333 headless Edge；服务必须 pythonw + 重定向日志，禁止弹黑窗）。构建脚本先切到分块视图再抓内嵌 SVG，否则默认跟练视图抓不到 `.block-card`。
6. **真实 DSH 验收**：用 `pc_task activate` 切到 DSH 窗口；若前台被游戏占用（`pc_click`/eye_grab 抓到游戏），改用 UI Automation 找到并 Invoke「制谱师 · 调试台」按钮，再用 `PrintWindow` 抓 DSH 窗口；截图存 `refs/dsh-vXXX.png`，核对无布局/无渲染错误。标题可能由「制谱师 — DeepSeek Harness」变为「DeepSeek Harness」。
7. **记录**：每轮把改了什么、证据、剩余问题写进 `docs/iteration-log.md`；更新验收清单勾选状态。
8. **未达标 → 回到第 1 步**；全部达标且证据齐全 → 停止并通知用户验收，不发布。

## 2026-12-23 当前进度（v0.6.6，Round 3 完成）

- `docs/ACCEPTANCE.md` A/B/C/D 均已勾选并附证据路径；自动链、QA 回归（20/20）、staging 样例（19/19）、跟练（18/18）、内嵌（20/20）与真实 DSH 截图已齐。
- 用户 m09155 反馈「换把连续性没有修好」，给出参考指弹视频 `BV1a6r5YTEgd`（Jesson）。解析：标准调弦、前 50 秒相对变调夹 ≤5 品、同音组跨度 ≤3 品，推断为 Capo 4 + A 调指法（实际 D♭ 大调）。
- 16 小节样例自动低把位编排（v0.6.6）：**Capo 4 / A 调指法**、297/304 音（7 个移出、7 个八度移调）、0 坏音组、maxSpan 3、maxFret 5、**最大相邻换把 3.0 品、0 超限**；`qa.json` pass（0 错/0 警/3 提示）。
- 全曲 58 小节自动链 `hoyo-pillow-v2-auto` 仍为 **warn**（0 错误 / 2 警告 / 3 提示）：`tab_position_jump`（2 处换把超 3 品、最大 4.0 品，第 5、37 小节）与 other 第 23 小节有能量无转写；自动 Capo 1，吉他 1110/1158（48 移出、76 移调）。全曲自动编配还需继续改进，警告必须如实告知用户，不静默。
- 跟练高亮：v0.6.5 修复多框重叠，密集第 12 小节半速连续采样 26 次最多 1 个框；v0.6.6 继续由 `test-practice.log` 18/18 验证。
- 尚无真人听感/试弹验收；自动自检/低把位编排不等于音乐质量验收。三端和 GitHub 仍未动，等用户验收确认。

## 长任务与工具约束

- 后台服务/Edge 一律隐藏启动（pythonw / headless Edge / `-WindowStyle Hidden`），日志落文件；收工检查 `WindowsTerminal` 为 0。
- Node：`C:\Users\USER\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`
- Python：`C:\dsh-tools\score-venv\Scripts\python.exe`
- 跨 Service Worker 验证必须 `Network.setCacheDisabled` + `setBypassServiceWorker` + 清 localStorage/caches + `?fresh=`。
- 大目录/长构建使用后台任务并轮询；不阻塞等待。
- 所有 UI 结论以真实 headless/DSh 截图和断言为准；不以接口存在或“应该可用”当验收。

## 当前边界

- 三端产品与 GitHub 暂不发布；插件仅本机 DSH link。
- 无真人听感/试弹验收；自动自检是结构与可弹性检查，不能替代音乐质量判断；通知用户时要如实列明。
- 真实 DSH 面板内含用户旧草稿「晴天」，不与样例混淆，不改它。

## 交付物（达到验收后给用户）

- 插件 `client.js`（新版本）、`README.md`、`docs/ACCEPTANCE.md`（已勾选 + 证据路径）、`docs/iteration-log.md`。
- staging 数据与 `qa.json`、测试日志、`refs/` 下首页/跟练/DSH 截图。
- 明确的「已做 / 未做 / 已知限制」清单。
