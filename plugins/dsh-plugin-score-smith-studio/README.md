# 制谱师 · 调试台（DSH 测试版插件，v0.6.0）

给 DSH 桌面端用的**调试插件**：在左侧全局导航多一个「制谱师 · 调试台」图标。打开后默认直接在面板里运行**完整的 v0.6 三端前端**（iframe srcDoc 单文件，自包含 CSS/JS/VexFlow/曲库），即可在 DSH 内使用合谱调试；也可切换到**只读快照**（从真实三端网页抓取的曲目 / 分谱 / 分谱块 SVG）、**SVG 源码**与**调试数据**。

- 插件名：`@local/dsh-plugin-score-smith-debug`（package version `0.6.0`）
- 源码目录：`D:\next\score-smith-plugin`
- GitHub：`https://github.com/crazydream91/dsh-plugins` → `plugins/dsh-plugin-score-smith-studio/`

## 一、v0.6 修了什么

v0.5 插件内嵌的合谱调试与三端 v0.5 一样，存在「＋加小节 / －减小节」**只在最后一个人声分谱块（曲尾）可用**的问题——用户手机实拍底部按钮为灰后确认「假的」。v0.6 插件端同步修复：

- 内嵌应用升级 v0.6：在**任意人声分谱块末尾**都可加 / 减 1 小节（例如第 1 块 1–4 → 1–5，块 02 自动变 6–9），后续分谱块、音符 onset、吉他 / 钢琴等其它分谱、和弦表与总小节数一起顺移；空块也能加、能删回；刷新后保留；撤销 / 重做 / 恢复原谱可用；删到与基线一致会自动清掉「试改中」。
- 面板顶栏版本 `v0.6.0`，默认直接运行 v0.6；只读快照同步重新抓取自 v0.6 网页（2026-12-21）。
- 可继续在 DSH 内点空拍位插入新音符、改音级 / 升降 / 八度 / 时值 / 附点 / 延音 / 歌词、删除音符、变速试听（采样音色若连不上本机 8788 会回退合成并提示）。

**边界**：增减小节发生在「分谱块末尾」（块内中间小节暂不能单独删除）；仅人声模式可编辑，吉他 TAB / 和弦带只读合成；试改仅存在本机 localStorage（iframe srcDoc 的 localStorage 随 DSH 用户数据保留）。

## 二、安装与使用（本机 profile）

已安装到 DSH desktop profile；左侧栏点「制谱师 · 调试台」即可。重新安装/离线安装包时：

```powershell
# 需要本机 profile 的 pnpm 能解析既有依赖（本机用 tools 里的本地 registry 代理处理过 eac-design-world / dsh-eyes3 的版本差异；
# 该工具不在本仓库内，重装前请确认现有 profile 可直接 install_bundle）
# plugin_manager: install_bundle target = D:\next\score-smith-plugin，registry 使用 npmjs 或本机代理
```

- 首次安装会把 `@local/dsh-plugin-score-smith-debug` 以 `link:` 形式写入 DSH profile 的 `package.json` 并加入 bundles；插件 `cordis.patch.yml` 只新增一个插槽注册行（不改 DSH 主机代码与会话列表）。
- 本机侧栏现在只多出「制谱师 · 调试台」一项；不接管、不替换 DSH 自带的会话列表。

## 三、文件

| 文件 | 说明 |
|---|---|
| `package.json` | bundle 清单（`dsh.bundle.patch` + `dsh.client`；version `0.6.0`） |
| `cordis.patch.yml` | 插件注册行（insert 到 profile） |
| `index.js` | Host 空壳 `export function apply() {}`（不触碰 DSH 主机） |
| `client.template.js` | 客户端模板：侧栏图标 + 面板；`/*__APP_HTML__*/""` 与 `/*__SNAPSHOT__*/null` 占位由构建脚本替换 |
| `client.js` | 生成的运行时代码（模板 + 只读快照 + 内嵌单文件 v0.6 应用，约 1.95 MB） |
| `snapshot.json` | 只读快照数据（曲目 / 模式 / 分谱块 SVG / 诊断，约 643 KB） |
| `locale/zh.json`、`locale/en.json` | 插件页本地化文案 |
| `icon.svg` | 插件图标 |
| `refs/` | 验收截图：`dsh-v06-plugin.png`（真实 DSH v0.6）、`plugin-embedded-01-home.png`、`plugin-embedded-02-debug.png` 等 |
| `scripts/build-plugin.mjs` | 从本地 8788 抓 v0.6 网页快照 + 内联单文件 v0.6 应用 + 生成 `client.js` |
| `scripts/test-embedded.mjs` | 解出 APP_HTML，在 headless Edge 中独立启动并进入合谱调试 |
| `scripts/cdp-lib.mjs` | 无头 Edge CDP 工具 |

## 四、构建与验证

```powershell
# 依赖：本机 8788 网页版服务（pythonw tools\serve.py）与 9333 端口 headless Edge
cd D:\next\score-smith-plugin
$node = 'C:\Users\USER\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node scripts\build-plugin.mjs          # 生成 client.js（约 1.95 MB）、snapshot.json
& $node --check client.js
& $node scripts\test-embedded.mjs         # PASS: embedded app boots and enters debug view
```

v0.6 实测（2026-12-21）：

| 项目 | 结果 |
|---|---|
| 构建 | `scripts\build-plugin.mjs` exit 0；`client.js` 1,954,635 字节；`snapshot.appMode = 'full-debug-v0.6'`，`clientVersion = 0.6.0`；日志 `scripts\build-v06.log` |
| 内嵌测试 | `scripts\test-embedded.mjs` PASS：无头 Edge 1280×840，解出 APP_HTML；按钮含 add-bar / remove-bar；进入合谱调试、选中音符；console logs `[]`；日志 `scripts\test-embedded-v06.log` |
| 真实 DSH | 左侧栏「制谱师 · 调试台」→ 面板顶部「制谱师 · 合谱调试 v0.6.0 · 合谱调试」，内嵌应用右上「网页版 v0.6」，默认进入合谱调试，区块 01–03、加小节 / 减小节可见（`refs\dsh-v06-plugin.png`） |
| 共享前端 | 同一份 v0.6 前端自动验收 66/66（verify-debug2）+ 44/44（verify-debug3，含任意块加小节 / 空块删小节 / 刷新持久化）；插件端未在 DSH 内手动点完 44 项，核心交互由该验收覆盖 |
| 限制 | 增减小节只在分谱块末尾；只支持人声模式；TAB / 和弦带只读；无人工听审；音色采样依赖本机 8788 或回退合成 |

## 五、GitHub

- 仓库 `crazydream91/dsh-plugins` 的 `plugins/dsh-plugin-score-smith-studio/` 已同步 v0.6.0（`client.js`、模板、清单、脚本、README、refs、根 README/CHANGELOG 条目）。
- 本次发布提交与 tag 见仓库 CHANGELOG（`score-smith-studio-v0.6.0`）。

2026-12-21 · Score Smith DSH 调试插件 v0.6.0
