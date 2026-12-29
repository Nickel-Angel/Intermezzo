# Intermezzo · 桌面版

React Native 0.83.10、React Native Windows 0.83.3、React Native macOS 0.83.2、React Native Elements 5（`@rneui/themed` 和 `@rneui/base`）。Windows 与 macOS 各有原生宿主工程，使用相同的 TypeScript 界面和局面逻辑。浏览器预览使用 React Native Web。三个入口都通过回环地址调用本项目内的 FastAPI、python-chess、Stockfish 与可选 Ollama。

## 这台 Windows 电脑

双击项目根目录的 **Intermezzo.exe**。单文件版包含 React Native 界面、Python 本地服务和 Stockfish。关闭窗口会一起结束服务。Windows x64 需要安装 Windows App Runtime 1.8。AI 讲师仍需另行配置 Ollama。

请将 EXE 放在可写目录。程序从 EXE 同级的 `library/` 读取棋谱，使用 `.local/session.json` 保存会话，并将导出文件写入 `exports/`。单文件版不包含个人数据。仅复制 EXE 到新目录会启用空棋谱库，迁移时请一并复制 `library/`。

从源码启动可使用 **start.cmd** 或 `npm run windows`，此时请保留终端窗口。`windows/x64/Release/` 内的同名文件是原生界面，依赖同目录的 DLL、Bundle 和单独启动的服务。

另可运行 `npm run preview` 构建并打开浏览器界面。也可以运行 `npm run server` 后手动访问 http://127.0.0.1:8766/ 。按 Ctrl+C 结束服务。预览和原生启动器都占用 8766，请一次启动一个。旧项目的 8765 服务可并行使用。

## 功能清单

| 模块 | 可用操作 |
| --- | --- |
| 棋盘与规则 | 点击两格或拖动，查看可走格、吃子、上一步、将军、王车易位、吃过路兵和四种升变。显示回合、双方名字和 Elo、已吃子、子力差、评分条及胜负或和棋标志。 |
| 视角与输入 | 手动翻转棋盘、坐标、玩家和评分条。设置 PGN 用户名后，仅黑方匹配时自动翻转，忽略大小写和首尾空格。支持首尾、前后步、重点步、返回主线。键盘可用左右方向键、Esc 和 Ctrl/Cmd+Enter。 |
| 单步分析 | Stockfish 多候选、深度、白方分数或杀棋、最佳箭头、分步演示、实战和试走评级。设置中可开关提示、选择 1 至 5 条候选并调整思考时间。实时评级只在当前界面显示。 |
| 全盘复盘 | PGN 逐手分析、胜率图跳转、双方精准度和估算表现分、单步精准度、最佳替代变例。九档包括妙手、精彩、最佳、优秀、良好、谱着、不精确、失误、昏招。表现分和评级沿用原项目的估算公式。 |
| 陪练 | 让 AI 走一步，或执白让黑方自动应手。目标 600 至 3000 Elo，低分段用 Skill Level 近似。 |
| 棋谱库 | 浏览多层目录、新建目录、查看笔记数和大小、快速打开或打开并复盘、粘贴 PGN、保存或另存主线、确认覆盖、删除棋谱及其伴生文件或空目录、导出注释 PGN。 |
| 变化与笔记 | 主线外试走保留原谱，按完整 UCI 路径展示变化。支持根节点、深层变化、Markdown 标题、强调、引用、列表及行内代码。蓝红黄绿四色箭头，同色重画移除、换色替换，可只保存箭头。查看状态下临时标记不入库。 |
| 本地讲师 | Ollama 模型扫描和切换、深度思考、自由提问、点评、查看思考与上下文、把回答带入笔记编辑器。输入含局面、吃子、悬空、捉双、将军和引擎应对的中文说明。 |
| 会话与命令行 | 恢复上次主线、所在变化、临时笔记、评分报告及偏好。支持清空缓存和新局。保留 CLI 的 list、inspect、set-note、batch-set、export-pgn 与试运行校验。 |

![复盘与变化笔记示例（本地浏览器预览）](docs/review.png)

## 数据与操作

- `library/openings/` 和 `library/games/` 是迁移时复制的独立棋谱库。后续不会自动与旧目录同步。启动时不读取旧版浏览器的 localStorage。
- 临时棋局或粘贴的棋谱可在「棋谱库」中输入名称保存。入库后编辑笔记会更新同名 `.notes.json`。保存的是主线与所有有笔记的节点，未注释的试走仅保留在当前会话。只用注释或箭头标记过的 PGN 变化可从稀疏树恢复。
- 在「编辑笔记」中点两格或拖动添加箭头。右键临时演示依赖平台鼠标事件。点击「保存笔记」写入，取消丢弃本次草稿。选择进入变化时可逐步查看后续讲解。
- `exports/` 接收独立的注释 PGN，同时导出文本会填入 PGN 输入框。会话在 `.local/session.json`，清空缓存不删除棋谱。避免在多个窗口同时编辑同一局。
- 具体批注流程见 [AGENTS.md](AGENTS.md)。在项目根目录执行 `.venv\Scripts\python.exe scripts/chess_notes.py list`。macOS 使用 `.venv/bin/python`。
- `app/` 下保留原服务。API 文档在 http://127.0.0.1:8766/docs 。新增 `/api/session`、`/api/parse-pgn` 和 `/api/export` 分别提供会话、免引擎打开和独立导出。请只在本机使用。

## 新电脑准备

使用 Node 22.13+ 或 Node 24、npm 和 Python 3.11+。复制源码时跳过 `node_modules`、`.local`、`.venv`、`dist` 和原生构建产物，按系统重装依赖。保留 `library`。Windows 引擎及其许可证、源码在 `engines/stockfish/stockfish/`。macOS 需单独安装适配的 Stockfish。设置 `STOCKFISH_PATH` 可指定可执行文件，另支持 `ENGINE_THREADS`、`ENGINE_HASH_MB`、`OLLAMA_BASE_URL`、`OLLAMA_MODEL`。本地 Ollama 默认使用 11434，讲师以外的模块不需要模型。

### Windows 重新构建

需要 Visual Studio C++ 桌面开发工具、Windows SDK 10.0.22621 或更高版本、Windows App Runtime 1.8 和 PowerShell 7。脚本支持 VS 2022 Build Tools v143，使用已安装的 SDK，生成未打包的 x64 Release 应用。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-windows.txt
npm.cmd ci
npm.cmd run package:windows
```

`npm run package:windows` 先构建原生界面，再将独立的 `Intermezzo.exe` 输出到项目根目录。重新打包前请关闭正在运行的 EXE。只构建原生界面可运行 `npm run build:windows`。

### macOS 14 及以上

需安装 Xcode、CocoaPods、支持目标架构的 Node 和 Python。在 Mac 上从项目根目录运行以下命令。

```sh
brew install stockfish
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci
npm run build:macos
npm run desktop:macos
```

开发模式可在一个终端运行 `npm run server`，另一个终端运行 `pod install --project-directory=macos` 和 `npm run macos`。若用 Xcode，打开生成的 `macos/ChessCoach.xcworkspace`，选择 ChessCoach-macOS。macOS 代码已在 Windows 上经 Metro 打包，尚需在 Mac 上验证原生构建和交互。

## 测试

```powershell
npm.cmd run check
npm.cmd test
.\.venv\Scripts\python.exe -m unittest discover -s tests
npm.cmd run build
npm.cmd run smoke
```

最后一项在 Windows 上使用本机 Edge 的无头模式，需空闲的 18766 测试端口与 Stockfish，操作的是临时棋谱库副本。界面源码位于 `src/`，原棋子资源位于 `assets/pieces.js`，重新生成本地棋子和箭头图片可执行 `node scripts/assets.cjs`。按钮图标由 `node scripts/icons.cjs` 生成。应用图标使用 `public/favicon.svg`，替换后运行 `npm run icons` 并重新构建，即可更新 Windows、macOS 和界面左上角的图标。
