# 西瓜活页 · 外研版英语七年级上册（Starter、Unit 5 和 Unit 6）

首次使用请先完成[本地构建](#本地构建)。构建后用支持 WebGL 2 的 Chrome 打开同目录的 `index.html` 即可体验，请将 `index.html`、`style.css` 和 `assets/` 保持在同一文件夹内，无需启动本地服务。派生教材页面与合成音频仅供个人本地学习，请勿公开分发。

## 使用说明

### Unit 6 · The power of plants

在右侧单元菜单选择 Unit 6。可在《Within a plant》（P. 96–97，20 句，约 70 秒）和《What’s your cup of tea?》（P. 104–105，18 句，约 63 秒）之间切换。两篇共 48 个重点词语，互动课堂提供 5 个植物场景和 3 个茶文化场景，可听音定位。

教材 P. 98、99、102、103、106 共有 32 个原页填空，与随堂练习同步记录首次作答和订正情况。热身另有 6 题，植树节听力另有 4 题。P. 102 和 103 可在填空弹窗播放自编听力。植树节、玉米笔记及玉米用途的听力均为自编练习，听力填空答案以本地录音为准，未使用官方配套录音。课文、词汇与听力沿用 macOS `say` 离线合成。

写作提供植树节计划、家庭饮茶故事和植物海报三个独立草稿。草稿和自评保存在当前浏览器，选择题和填空进度仅在本次打开期间保留。课本原页默认双页显示，可在底部切换单页，用左右方向键翻页。

### Unit 5 与 Starter

默认进入 Unit 5《Fantastic friends》立体课本，场景从原始教材纸页上立体展开，初始静音自动循环。点击画面左下角扬声器开启朗读，点击回转箭头可从头有声播放，拖动画面旋转视角，点右上角定位图标复位。

- **两篇立体动画与 Starter 切换**。Unit 5 包含《Pigeon surprise》（教材 P. 80–81，27 句，约 77 秒）与《As dead as a dodo》（教材 P. 88–89，20 句，约 66 秒）。在右侧栏目顶部可切换两篇课文，也可以切回 Starter《Know your school》（P. 6–7，19 句，约 64 秒）的校园 3D 导览、平面地图与听音找地点游戏。
- **逐句点读与重点词汇**。点击右侧句子旁喇叭可单句点读并在该句结束后暂停，底部播放条支持连续朗读、调整语速和开关中文译文。点击字幕、课文或 3D 模型中的重点词可暂停查词并听发音，重点词汇列表支持收藏筛选、跳回对应原页以及回放例句动画。
- **随堂练习与写作自评**。Unit 5 提供热身（5 题）、阅读理解（6 题 + 8 题）、语法现在进行时（9 题）、听说（自编搜救犬 Bingjie 听力 4 题、元音词组 `/ɜː/` 与 `/ə/` 练习及导盲犬对话）和写作五个板块，选择题合计 32 道。写作支持动物配音稿、已灭绝动物故事、动物档案三种任务与单元自评勾选。
- **178 页课本原页与原页填空**。全书已预处理 178 个原页，教材页码比 PDF 页序少 5。Unit 5 的 P. 82、83、90 共有 23 个原页选词填空，作答状态与随堂练习同步。Starter P. 6–7（PDF 第 11、12 页）保留 3 个校园地点空框。目录搜索支持教材页码、PDF 页序、英文词与正文片段。
- **音频来源与存储边界**。Unit 5 课文、词汇、听说练习以及 Starter 课文和词汇均采用 macOS `say` 合成英语朗读，属于离线合成教学音轨，并非教材官方配套录音。原页其他单词点读、写作草稿朗读与校园判断题读题调用浏览器语音。词汇收藏、写作草稿、自评勾选、浏览页码和校园探索记录保存在当前浏览器 `localStorage` 中（若处于禁止本地存储的沙盒页面，则仅在当次打开期间保留填写内容并提示先复制草稿），选择题与原页填空进度仅在当次打开期间保存。
- **PDF 导入说明**。导入同版原书 PDF 时会通过 SHA-256 自动识别并回到本课。导入其他 PDF 会在浏览器内临时解析，支持翻页、可提取英文点读和已访问页搜索，暂不支持扫描件 OCR 或自动为任意新课文生成 3D 动画。

## 本地构建

完整构建需要 Node.js、Python 3、Pillow、NumPy、Poppler（`pdftotext`、`pdfimages`、`pdftoppm`）、macOS `say` 和 FFmpeg，端到端测试需要 Playwright 与本机 Chrome。构建产物与教材派生文件都在 `.gitignore` 忽略目录内，原始 PDF 始终只读。

已包含 `assets/` 成品资源时无需重新生成。如需从原始教材 PDF 完整重建，请在当前目录按顺序执行以下命令。

```sh
npm ci --ignore-scripts
python3 prepare.py "/path/to/2024版-（新版）-外研版-七年级英语-上册.pdf"
python3 prepare.py voice
node narration.mjs
python3 sky.py
node passages.mjs
node practice-voice.mjs
node build.mjs
```

各脚本职责与常用维护命令如下。

- `prepare.py` 抽取 178 页文字坐标、页图、校园图与头像，并以 `voice` 子命令生成 Starter 语音片段。`narration.mjs` 合成 Starter 导览音轨 `assets/tour.mp3` 与时间轴 `assets/cues.json`。`sky.py` 程序生成远景天空。
- `passages.mjs` 提取 Unit 5、6 的四篇课文，生成页码为 80、88、96、104 的 `assets/read-*.mp3` 和 `assets/readings.json`。加 `--check` 仅核对分句与页码。`practice-voice.mjs` 合成听说音频和 91 个重点词语短音。
- `build.mjs` 打包应用脚本、3D 场景和内嵌音频。Unit 6 的内容在 `unit5.js`、`exercises.js`、`workshop.js` 和 `speech.mjs`，场景在 `plants.js` 和 `unit6_scenes.js`。修改后执行 `node build.mjs`。项目绘制的四张静态地图随源码提供，其中 Unit 6 的两张保存在 `assets/plant-map.webp` 和 `assets/tea-map.webp`，构建脚本不会自动重绘。
- 运行 `python3 verify_unit6.py` 可核验两篇课文的字幕、朗读、重点词汇、7 种视口、听音找场景、32 个原页填空、听说练习、草稿及自评。可选参数为页面 URL 和截图目录名。桌面端可使用 `../livebook-macos/scripts/smoke-unit6.js` 检查内置课本与助教的联动。
- 运行 `python3 verify.py "/path/to/2024版-（新版）-外研版-七年级英语-上册.pdf"` 可回归测试 Starter 校园动画、互动练习、原页与真实 PDF 识别。运行 `python3 verify_unit5.py [页面URL] [截图目录名]` 可核验 Unit 5 两篇动画字幕、23 个原页填空、听说写作与 7 种视口尺寸（不传参数时默认测试同目录 `index.html`）。

Three.js、PDF.js、Lucide 与 Nunito 字体的许可文件随 `assets/` 一并提供。
