# CHANGELOG

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循语义化版本。

## 插件清单

| 插件 | 版本 | 说明 |
|---|---|---|
| `dsh-plugin-score-smith` | 0.1.0 | 听音制谱：分轨 → 识音 → 可编辑曲谱（五线谱 / 简谱 / 六线谱 / 鼓谱） |
| `dsh-plugin-score-smith-studio` | 0.6.0 | 制谱师 · 调试台：DSH 面板内嵌 v0.6 合谱调试（任意人声分谱块末尾加 / 减 1 小节并全局顺移、空拍位插入音符、音高 / 时值 / 技法 / 和弦 / 声部、撤销重做、草稿保存）+ 只读快照 / SVG 源码 / 调试 JSON；不改 DSH 主机与会话列表 |
| `dsh-plugin-stems` | 0.1.0 | 音轨分离：demucs 六轨拆分与混音 |
| `dsh-plugin-hello` | 0.1.0 | 最小可运行插件模板 |
| `qq-bridge` | — | QQ ↔ DSH 桥接（非插件，独立进程） |
| `voice` / `gen` | — | 语音克隆与本地出图脚本集 |

## [Unreleased]

### Added
- `dsh-plugin-score-smith-studio` 0.6.0：制谱师 · 调试台（测试版）更新。修正 v0.5「＋加小节 / －减小节」只对最后一个人声分谱块（曲尾）可用的问题（用户实拍手机截图指出按钮为灰，确认不可用）：现在**任意人声分谱块末尾**均可加 / 减 1 小节，后续分谱块、音符 onset、其它分谱（吉他 / 钢琴 / 鼓）、和弦表与总小节数一起顺移；空块也可加、可删回；刷新后保留；撤销 / 重做 / 恢复原谱可用；删到与基线一致时自动清除「试改中」。内嵌单文件前端升 v0.6、`client.js` 重新生成（约 1.95 MB）、只读快照重新抓取（v0.6），真实 DSH 面板已验证默认显示「v0.6.0 / 网页版 v0.6 / 合谱调试」。边界：增减小节仅发生在分谱块末尾（块内中间小节暂不能单独删）；仅人声可编辑；TAB / 和弦带只读合成。
- `dsh-plugin-score-smith-studio` 0.5.0：制谱师 · 调试台（测试版）。在 DSH 侧栏新增「制谱师 · 调试台」入口，默认在面板内以 `iframe srcDoc` 运行自包含的 v0.5 单文件应用（增减小节、空拍位插入音符、音级 / 升降 / 八度 / 时值 / 附点 / 延音 / 歌词、撤销 / 重做 / 恢复原谱、变速试听、草稿本地保存），可切换只读快照台（曲目 / 模式 / 分谱块 SVG / SVG 源码 / 调试数据 / 复制诊断 JSON），不修改 DSH 主机代码与会话列表。内嵌应用与只读快照均来自真实曲谱数据；`client.js` 约 1.9 MB，随仓库提供构建脚本 `scripts/build-plugin.mjs` 与无头验收 `scripts/test-embedded.mjs`。
- 仓库初始化：四个模块（插件 / QQ 桥接 / 语音 / 出图）
- `dsh-plugin-score-smith` 并入（0.1.0）：分轨、音高识别、量化、乐理库、MusicXML/MIDI 导出、多谱种排版
- `qq-bridge` 脱敏入库（`config.example.json`，不含 token 与白名单）

### 说明
- 版本以各插件 `package.json` 为准；发布时打 tag，如 `score-smith-v0.1.0`