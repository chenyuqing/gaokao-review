<p align="center">
  <img src="branding/watermelon/assets/xigua-gaokao-banner.png" alt="西瓜高考：把难题拆开，把知识学透。独立学科应用，同一个随身助教。" width="100%">
</p>

<h1 align="center">🍉 西瓜高考</h1>
<p align="center"><strong>先理解，再练习，隔天再想起。</strong></p>
<p align="center"><a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-4C9BD6.svg" alt="Apache License 2.0"></a></p>
<p align="center">语文 · 数学 · 化学 · 物理 · 生物 · 英语 · 单词<br>离线学习，随身助教，一次解决一个具体问题。</p>
<p align="center">
  <a href="#下载与安装"><strong>下载最新版</strong></a> ·
  <a href="#选一个应用开始">认识各科应用</a> ·
  <a href="#应用画面与学习流程">应用截图</a> ·
  <a href="#每个应用都有两种助教风格">助教风格</a> ·
  <a href="#怎么开始">开始使用</a> ·
  <a href="docs/版本下载.md">按时间找版本</a> ·
  <a href="docs/开发指南.md">开发指南</a> ·
  <a href="livebook-macos/README.md">西瓜活页 macOS</a> ·
  <a href="fitness-quest-macos/README.md">跃境 iOS / macOS</a> ·
  <a href="https://github.com/chenyuqing/gaokao-review/issues">反馈问题</a>
</p>

---

西瓜高考是一组面向高考复习的独立应用。用方法树串起数学知识，转动图形看清空间关系，在化学模型里观察结构，在物理实验里验证规律，在英语练习和单词复习中反复提取记忆。助教保留在每个应用里，能带着当前题目或学习内容继续讲解。

**2026年12月07日 · 高考语文 Android 0.3.2、高考单词 Android 0.5.1。** 语文修复键盘遮挡和教材助教上下文，单词修复易错词与生词本练习队列。[语文和单词发布说明](https://github.com/chenyuqing/gaokao-review/releases/tag/xigua-2026.12.07-chinese-vocab)

**2026年12月07日 · 高考英语 Android 0.5.1。** 修复每日阅读与听力续做、学习备份恢复和助教模型组切换。[英语发布说明](https://github.com/chenyuqing/gaokao-review/releases/tag/xigua-2026.12.07-english)

**2026年12月07日 · 理科 Android 真机系统栏修复。** 数学 0.11.1、化学 1.9.1 修复 Android 11 系统栏图标不可见问题；物理 0.5.0、生物 0.4.0 复用原包。四科核心学习流程、记录保留、返回键及真实 AI 文字对话已在 OnePlus 7 Pro 上验证；实体屏触摸和软键盘体验尚未完整验收。仅发布普通版，跳过 Codex CLI 版。[本次发布说明](docs/发布-2026-12-07-Android真机系统栏修复.md) · [真机报告](docs/verification/2026-12-07-oneplus/README.md)

**本次内容：** 数学12图/84条知识、物理17图/111条知识、化学19图/144条概念、生物22图/168处节点导读；均联通对应例题或现有练习。[Android验证与截图](docs/verification/2026-12-07-science-android/README.md)

## 选一个应用开始

**语文、数学、化学、物理、生物、英语、单词统一提供下载。** 每款应用都保留中央助教入口、两种人格，以及输入框附近的对话模型组和生图模型组切换。

| 应用 | 适合怎样复习 | 已发布安装包包含 |
|---|---|---|
| **📜 高考语文** | 从文本依据出发理解、默写与写作，跨天检验记忆 | 35节讲解、105条概念、70道原创双层题、20组默写片段、10项读写任务与助教 |
| **📐 高考数学** | 找到方法之间的联系，把空间问题转成可计算的问题 | 12 张学习图、84 条知识讲解、11 道完整推理、43 个方法/101 道练习、几何与模拟卷；当前为不含教材原页的轻量内容包 |
| **🧪 高考化学** | 用知识卡、模型和实验理解结构与反应，再安排复习 | 19 张学习图、144 条概念讲解与小练、229 张知识卡、分子模型、交互实验、关联课件与助教 |
| **🧲 高考物理** | 从研究对象、过程和适用条件出发，用实验与变式建立理解 | 17 张学习图、111 条知识讲解、41 个方法、82 道双层检验题、5 个二维实验与助教 |
| **🌱 高考生物** | 连接细胞、遗传、稳态、生态与实验，用过程模型解释机制 | 22 张学习图、168 处节点导读、50 节讲解/238 条概念、100 道双层题、3 个模型与助教 |
| **📖 高考英语** | 练阅读、听力、语法和写作，带着问题找助教 | 原创训练预览：20 个词汇、20个语法专题、68 道客观题、3 个写作任务、离线听力与错题；总分口径 150 分 |
| **🔤 高考单词** | 听发音、回想词义、逐字母拼写，复习到期词汇 | 3,677 个词条及离线发音、间隔复习、听辨、亮绿色下划线拼写、生词本与助教 |

[高考语文](chinese-app/README.md)与[高考生物](biology-app/README.md)均已加入统一下载。以下每个应用至少有六张核心页面截图，可直接了解学习流程。

各科应用可以同时安装。各自保存学习记录和模型设置，数据目前不在应用之间自动同步。

七款对话页顶部现已直接显示「麻辣女教师／温雅男助教」，切换同步头像、保留草稿。[入口修复与验证](docs/verification/2026-12-05-tutor-persona-entry.md)

## 下载与安装

下表按科目列出当前普通版 APK。

| 应用 | 版本 / 构建 | 普通版 APK | 大小 |
|---|---|---|---|
| 高考语文 | 0.3.2 / 8 | [下载](https://github.com/chenyuqing/gaokao-review/releases/download/xigua-2026.12.07-chinese-vocab/gaokao-chinese-0.3.2-standard.apk) | 3.4 MiB |
| 高考数学 | 0.11.1 / 15 | [下载·轻量内容](https://github.com/chenyuqing/gaokao-review/releases/download/xigua-2026.12.07-oneplus/gaokao-math-0.11.1-lite.apk) | 15.7 MiB |
| 高考化学 | 1.9.1 / 16 | [下载](https://github.com/chenyuqing/gaokao-review/releases/download/xigua-2026.12.07-oneplus/gaokao-chemistry-1.9.1-standard.apk) | 49.5 MiB |
| 高考物理 | 0.5.0 / 7 | [下载](https://github.com/chenyuqing/gaokao-review/releases/download/xigua-2026.12.07-oneplus/gaokao-physics-0.5.0-standard.apk) | 23.4 MiB |
| 高考生物 | 0.4.0 / 10 | [下载](https://github.com/chenyuqing/gaokao-review/releases/download/xigua-2026.12.07-oneplus/gaokao-biology-0.4.0-standard.apk) | 21.0 MiB |
| 高考英语 | 0.5.1 / 9 | [下载](https://github.com/chenyuqing/gaokao-review/releases/download/xigua-2026.12.07-english/gaokao-english-0.5.1-standard.apk) | 3.0 MiB |
| 高考单词 | 0.5.1 / 14 | [下载](https://github.com/chenyuqing/gaokao-review/releases/download/xigua-2026.12.07-chinese-vocab/gaokao-english-vocab-0.5.1-standard.apk) | 23.8 MiB |

普通版包含离线学习和助教，可使用 Responses / Chat Completions 接口。数学继续采用当前 iOS 的轻量内容范围，不含整套离线 book/教材原页；文件名 `lite` 表示内容范围，仍属普通版。四科新包共约 109.6 MiB。相同包名、相同持久签名可覆盖更新；从历史 CLI 版切换后需选择直接模型接口。

[按时间查看所有版本](docs/版本下载.md) · [理科 Release 与校验文件](https://github.com/chenyuqing/gaokao-review/releases/tag/xigua-2026.12.07-oneplus) · [理科真机验证范围](docs/verification/2026-12-07-oneplus/README.md)。历史 Codex CLI 附件可从对应旧版本下载。

**iPhone / iPad**：本次发布 Android APK，四科内容以此前更新的 iOS 包为基准逐文件核对。iOS 仍使用开发签名安装，目前没有 App Store、TestFlight 或通用 IPA 下载。[iOS构建入口](docs/开发指南.md#ios)

## 怎么开始

1. **先离线试一轮。** 打开应用，读一张卡、做一道题或背几个词；随包课程、公式字体和音频可离线使用。
2. **需要讲解时再配置助教。** 进入「助教 → 模型设置」，填写服务商地址、密钥与模型，选择对应接口。人格可直接在对话页顶部切换。
3. **先自己想，再展开提示。** 数学几何先预测辅助线，单词先回想再拼写；不确定的地方交给助教解释。
4. **回来复习。** 学习记录保存在当前设备，按各应用的到期任务、错题或生词本继续。重要记录建议定期导出。

模型问答与在线媒体需要联网。iOS 密钥保存在 Keychain，Android 使用 Keystore 加密保存；网页版密钥仅在当前页面会话中使用。

## 应用画面与学习流程

以下为实际运行的应用界面：每款至少六张核心截图，点击可看原图。截图使用独立演示记录，不含个人作答、模型密钥或私人对话。

截图中部分节点数量来自历史版本；当前教材专题画面见本轮验收记录。截图为390×844窄屏网页版，原生系统状态栏、键盘与版本标签可能不同；发行版本以下载表为准。截图用于介绍界面，不代表iPhone触摸测试已通过。[截图来源与范围](docs/screenshots/README.md)

[语文](#高考语文) · [数学](#高考数学) · [化学](#高考化学) · [物理](#高考物理) · [生物](#高考生物) · [英语](#高考英语) · [单词](#高考单词)

### 高考语文

**先读懂，再作答，把每个判断写出依据。**

从35节概念与方法出发，练习答案与依据双层检验、诗文默写和限时写作。概念自评、方法客观题与默写分别安排复习；先保留原稿，再看参考、订正，隔天独立检验。

| **今日学习** | **基本概念** | **方法检验** |
|:---:|:---:|:---:|
| <a href="chinese-app/docs/screenshots/home.png"><img src="chinese-app/docs/screenshots/home.png" alt="语文首页与学习路线" width="240"></a> | <a href="chinese-app/docs/screenshots/concepts.png"><img src="chinese-app/docs/screenshots/concepts.png" alt="论点论据论证的定义与例子" width="240"></a> | <a href="chinese-app/docs/screenshots/practice.png"><img src="chinese-app/docs/screenshots/practice.png" alt="同时检验答案与文本依据" width="240"></a> |
| 进入默写、练笔与到期复习。 | 用具体例子理解概念，再尝试回忆。 | 先选答案，再说明依据。 |

| **逐字默写核对** | **限时练笔** | **间隔复习** |
|:---:|:---:|:---:|
| <a href="chinese-app/docs/screenshots/recitation.png"><img src="chinese-app/docs/screenshots/recitation.png" alt="默写的增删错字核对" width="240"></a> | <a href="chinese-app/docs/screenshots/writing.png"><img src="chinese-app/docs/screenshots/writing.png" alt="限时写作与原稿保存" width="240"></a> | <a href="chinese-app/docs/screenshots/review.png"><img src="chinese-app/docs/screenshots/review.png" alt="概念方法默写分别复习" width="240"></a> |
| 理解诗文后提取记忆，定位错字。 | 先自己写，保存原稿后查看参考。 | 区分当天订正与跨天独立通过。 |

[语文内容、助教与构建说明](chinese-app/README.md)

### 高考数学

**先选方法，再做变式，把知识连成树与图。**

从知识树找到薄弱方法，先做理解检验，再看条件与推理。学习图显示前置与后续方法；几何实验室可以旋转模型、改变参数；模拟卷把方法放回限时作答中。

| **今日学习** | **方法知识树** | **前置学习图** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/math/home.png"><img src="docs/screenshots/math/home.png" alt="今日学习：从推荐方法开始，也可进入模拟考试。" width="240"></a> | <a href="docs/screenshots/math/tree.png"><img src="docs/screenshots/math/tree.png" alt="方法知识树：按十章定位方法，不把复习停留在目录上。" width="240"></a> | <a href="docs/screenshots/math/graph.png"><img src="docs/screenshots/math/graph.png" alt="前置学习图：看懂先补什么，以及这个方法后面会用在哪里。" width="240"></a> |
| 从推荐方法开始，也可进入模拟考试。 | 按十章定位方法，不把复习停留在目录上。 | 看懂先补什么，以及这个方法后面会用在哪里。 |

| **理解与迁移检验** | **三维几何实验** | **19题模拟卷** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/math/method.png"><img src="docs/screenshots/math/method.png" alt="理解与迁移检验：先判断结论，再检查适用条件与等号。" width="240"></a> | <a href="docs/screenshots/math/geometry.png"><img src="docs/screenshots/math/geometry.png" alt="三维几何实验：旋转图形、寻找投影和辅助线，验证角度关系。" width="240"></a> | <a href="docs/screenshots/math/mock.png"><img src="docs/screenshots/math/mock.png" alt="19题模拟卷：150分、120分钟；支持内置原创卷及助教出卷。" width="240"></a> |
| 先判断结论，再检查适用条件与等号。 | 旋转图形、寻找投影和辅助线，验证角度关系。 | 150分、120分钟；支持内置原创卷及助教出卷。 |

### 高考化学

**先回忆，再解释；把微观结构和实验操作看清楚。**

知识卡从具体问题切入，揭晓后给出判断依据与相关课件。分子模型帮助理解空间构型，交互实验呈现操作条件和现象；记忆记录把学过的内容带回后续复习。

| **复习首页** | **问题知识卡** | **答案与判断依据** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/chemistry/home.png"><img src="docs/screenshots/chemistry/home.png" alt="复习首页：今日复习、专题、分子模型与独立检验集中进入。" width="240"></a> | <a href="docs/screenshots/chemistry/card.png"><img src="docs/screenshots/chemistry/card.png" alt="问题知识卡：先看题设数据，独立判断，不急着打开答案。" width="240"></a> | <a href="docs/screenshots/chemistry/answer.png"><img src="docs/screenshots/chemistry/answer.png" alt="答案与判断依据：用具体范围和分步解释，连接反应与条件。" width="240"></a> |
| 今日复习、专题、分子模型与独立检验集中进入。 | 先看题设数据，独立判断，不急着打开答案。 | 用具体范围和分步解释，连接反应与条件。 |

| **可旋转分子** | **交互化学实验** | **记忆与复习记录** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/chemistry/molecule.png"><img src="docs/screenshots/chemistry/molecule.png" alt="可旋转分子：观察甲烷等模型，辨认构型与成键特点。" width="240"></a> | <a href="docs/screenshots/chemistry/experiment.png"><img src="docs/screenshots/chemistry/experiment.png" alt="交互化学实验：逐滴操作酸碱滴定，观察终点与操作误差。" width="240"></a> | <a href="docs/screenshots/chemistry/review.png"><img src="docs/screenshots/chemistry/review.png" alt="记忆与复习记录：按知识点查看学习情况，安排后续回忆。" width="240"></a> |
| 观察甲烷等模型，辨认构型与成键特点。 | 逐滴操作酸碱滴定，观察终点与操作误差。 | 按知识点查看学习情况，安排后续回忆。 |

### 高考物理

**研究对象 → 过程 → 规律 → 条件 → 迁移。**

从41个方法节点组织物理理解。每道检验同时要求选择答案和依据；五个二维实验把参数、动画、图表联动起来，公式卡说明符号、单位与适用范围。复习会区分刚看过解析后的订正和跨天独立通过。

| **今日学习路线** | **物理知识树** | **答案与依据双检验** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/physics/home.png"><img src="docs/screenshots/physics/home.png" alt="今日学习路线：15或30分钟，优先安排到期复测与基础补强。" width="240"></a> | <a href="docs/screenshots/physics/tree.png"><img src="docs/screenshots/physics/tree.png" alt="物理知识树：七条主线连接32个节点，搜索概念和公式。" width="240"></a> | <a href="docs/screenshots/physics/practice.png"><img src="docs/screenshots/physics/practice.png" alt="答案与依据双检验：不仅选结果，也要说明支持结论的理由。" width="240"></a> |
| 15或30分钟，优先安排到期复测与基础补强。 | 七条主线连接32个节点，搜索概念和公式。 | 不仅选结果，也要说明支持结论的理由。 |

| **平抛过程动画** | **参数与曲线联动** | **规范公式卡** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/physics/projectile.png"><img src="docs/screenshots/physics/projectile.png" alt="平抛过程动画：按真实物理时间播放、暂停，跳到关键时刻。" width="240"></a> | <a href="docs/screenshots/physics/circuit.png"><img src="docs/screenshots/physics/circuit.png" alt="参数与曲线联动：改变外电阻，观察功率、电压与当前状态点。" width="240"></a> | <a href="docs/screenshots/physics/formulas.png"><img src="docs/screenshots/physics/formulas.png" alt="规范公式卡：分式、根号、上下标，配合变量、单位和边界。" width="240"></a> |
| 按真实物理时间播放、暂停，跳到关键时刻。 | 改变外电阻，观察功率、电压与当前状态点。 | 分式、根号、上下标，配合变量、单位和边界。 |

### 高考生物

**沿知识树追问机制，用模型与证据检查理解。**

从细胞、代谢、遗传走到稳态、生态与实验，先独立完成答案与依据双层检验，再看过程模型、记录错因，隔天回来复测。减数分裂采用2n=4的教学模型，可暂停、切阶段、拖动时间轴与变速。

| **今日学习** | **生物知识树** | **答案与依据双检验** |
|:---:|:---:|:---:|
| <a href="biology-app/docs/screenshots/home-sky.png"><img src="biology-app/docs/screenshots/home-sky.png" alt="今日学习：从15分钟学习路线开始，优先安排到期复测与基础补强。" width="240"></a> | <a href="biology-app/docs/screenshots/tree.png"><img src="biology-app/docs/screenshots/tree.png" alt="生物知识树：9条主线连接36个方法节点，沿前置关系补齐理解。" width="240"></a> | <a href="biology-app/docs/screenshots/practice.png"><img src="biology-app/docs/screenshots/practice.png" alt="答案与依据双检验：先选结论，再说明依据；基础检验与迁移变式分别练习。" width="240"></a> |
| 从15分钟学习路线开始，优先安排到期复测与基础补强。 | 9条主线连接36个方法节点，沿前置关系补齐理解。 | 先选结论，再说明依据；基础检验与迁移变式分别练习。 |

| **连续减数分裂** | **光合与呼吸曲线** | **跨天复习与错因** |
|:---:|:---:|:---:|
| <a href="biology-app/docs/screenshots/meiosis.png"><img src="biology-app/docs/screenshots/meiosis.png" alt="连续减数分裂：观察同源与姐妹的分离，切换阶段并核对染色体和DNA计数。" width="240"></a> | <a href="biology-app/docs/screenshots/photosynthesis.png"><img src="biology-app/docs/screenshots/photosynthesis.png" alt="光合与呼吸曲线：拖动光强和呼吸参数，理解总光合、呼吸与净光合的关系。" width="240"></a> | <a href="biology-app/docs/screenshots/review.png"><img src="biology-app/docs/screenshots/review.png" alt="跨天复习与错因：订正后隔天独立回忆，根据实际表现调整后续复习间隔。" width="240"></a> |
| 观察同源与姐妹的分离，切换阶段并核对染色体和DNA计数。 | 拖动光强和呼吸参数，理解总光合、呼吸与净光合的关系。 | 订正后隔天独立回忆，根据实际表现调整后续复习间隔。 |

| **概念入门** | **定义与例子** | **独立回忆与自评** |
|:---:|:---:|:---:|
| <a href="biology-app/docs/screenshots/concepts-cells.png"><img src="biology-app/docs/screenshots/concepts-cells.png" alt="生物基本概念目录" width="240"></a> | <a href="biology-app/docs/screenshots/concepts-nucleus.png"><img src="biology-app/docs/screenshots/concepts-nucleus.png" alt="细胞核核糖体定义与例子" width="240"></a> | <a href="biology-app/docs/screenshots/concepts-recall.png"><img src="biology-app/docs/screenshots/concepts-recall.png" alt="先保存自己的解释再核对自评" width="240"></a> |
| 从36节讲解、181条定义入手。 | 对照易混区别，连接结构与功能。 | 自评单独记账，不冒充客观题通过。 |

[生物内容、模型条件与构建说明](biology-app/README.md)

### 高考英语

**词汇、语法、阅读、听力和写作连起来练。**

以150分科目口径设置学习目标。阅读先定位原文依据，听力支持离线音频和重复精听，写作围绕题目要求留下自己的草稿，再带着内容请助教点评。当前是原创训练预览，内容规模见上方应用表。

| **今日学习计划** | **英语知识地图** | **阅读理解** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/english/home.png"><img src="docs/screenshots/english/home.png" alt="今日学习计划：把词汇、阅读、语法与精听拆成短任务。" width="240"></a> | <a href="docs/screenshots/english/map.png"><img src="docs/screenshots/english/map.png" alt="英语知识地图：从知识分类切入，查看各模块练习进度。" width="240"></a> | <a href="docs/screenshots/english/reading.png"><img src="docs/screenshots/english/reading.png" alt="阅读理解：读原文、辨主旨与细节，提交时定位依据。" width="240"></a> |
| 把词汇、阅读、语法与精听拆成短任务。 | 从知识分类切入，查看各模块练习进度。 | 读原文、辨主旨与细节，提交时定位依据。 |

| **离线精听** | **应用文与续写** | **带上下文的助教** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/english/listening.png"><img src="docs/screenshots/english/listening.png" alt="离线精听：先听音频再答题，需要时重听和核对原文。" width="240"></a> | <a href="docs/screenshots/english/writing.png"><img src="docs/screenshots/english/writing.png" alt="应用文与续写：先审题和列要点，再独立完成写作草稿。" width="240"></a> | <a href="docs/screenshots/english/tutor.png"><img src="docs/screenshots/english/tutor.png" alt="带上下文的助教：把当前材料或作文带进对话，追问具体问题。" width="240"></a> |
| 先听音频再答题，需要时重听和核对原文。 | 先审题和列要点，再独立完成写作草稿。 | 把当前材料或作文带进对话，追问具体问题。 |

### 高考单词

**听清楚、想起来、拼出来，再分别复测。**

3,677个词条配离线发音。背词页用醒目的大按钮重听；拼写直接在亮绿色下划线上逐字母输入。卡片、听辨、拼写分别保存进度和复习安排，切换入口会进入对应练习。

| **每日背词计划** | **醒目的发音按钮** | **词库与生词本** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/vocab/home.png"><img src="docs/screenshots/vocab/home.png" alt="每日背词计划：设置新词目标，查看今日已学和到期词汇。" width="240"></a> | <a href="docs/screenshots/vocab/card.png"><img src="docs/screenshots/vocab/card.png" alt="醒目的发音按钮：先听、先回想，再揭晓词义；发音可反复听。" width="240"></a> | <a href="docs/screenshots/vocab/library.png"><img src="docs/screenshots/vocab/library.png" alt="词库与生词本：搜索英文或中文释义，收藏和筛选需要巩固的词。" width="240"></a> |
| 设置新词目标，查看今日已学和到期词汇。 | 先听、先回想，再揭晓词义；发音可反复听。 | 搜索英文或中文释义，收藏和筛选需要巩固的词。 |

| **听音辨义** | **逐字母下划线拼写** | **分能力复习** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/vocab/listening.png"><img src="docs/screenshots/vocab/listening.png" alt="听音辨义：先听本地音频，再辨认词义，单独记录听辨能力。" width="240"></a> | <a href="docs/screenshots/vocab/spelling.png"><img src="docs/screenshots/vocab/spelling.png" alt="逐字母下划线拼写：ability对应7条下划线；图中输入了前三个字母。" width="240"></a> | <a href="docs/screenshots/vocab/review.png"><img src="docs/screenshots/vocab/review.png" alt="分能力复习：听辨和拼写各自安排复测，避免入口串跳。" width="240"></a> |
| 先听本地音频，再辨认词义，单独记录听辨能力。 | ability对应7条下划线；图中输入了前三个字母。 | 听辨和拼写各自安排复测，避免入口串跳。 |

## 每个应用都有两种助教风格

**统一入口：底部中央「助教」→ 右上角「模型设置」→「选择讲解风格」。** 物理也包含这两种风格。点击即保存，无需修改模型配置；回到对话后，助教头像和底部图标同步切换。回答进行中需等本次回答结束再切换。

| 风格 | 怎样讲解 |
|---|---|
| **麻辣一针见血女教师** | 先指出错因与关键条件，再给直接、可执行的解法；评价解题方法，不羞辱学生。 |
| **温雅耐心男助教** | 把推理拆成容易跟上的小步，用例子解释原因，逐步引导自检。 |

风格只改变讲解方式；知识准确性、上下文和引用要求保持一致。各科独立保存所选风格和模型配置，生物开发版也已接入；后续语文沿用这两种风格。

| **在模型设置中切换** | **女教师与底栏同步** | **男助教风格** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/physics/personas.png"><img src="docs/screenshots/physics/personas.png" alt="在模型设置中切换：两种风格并列显示，选中后自动保存。" width="240"></a> | <a href="docs/screenshots/physics/tutor-spicy.png"><img src="docs/screenshots/physics/tutor-spicy.png" alt="女教师与底栏同步：物理助教已切到女教师，底栏头像一起更新。" width="240"></a> | <a href="docs/screenshots/physics/tutor.png"><img src="docs/screenshots/physics/tutor.png" alt="男助教风格：同一入口切回温雅耐心男助教。" width="240"></a> |
| 两种风格并列显示，选中后自动保存。 | 物理助教已切到女教师，底栏头像一起更新。 | 同一入口切回温雅耐心男助教。 |

助教需要你自己的在线模型服务；界面截图没有伪造模型回复。[全科助教一致性检查](docs/verification/2026-12-04-personas.json)。

## 当前边界

- 英语仍是原创训练预览；数学的正式真题内容和教材配图审校继续完善。应用中的原创模拟卷不是官方预测卷，AI 评分是参考评分。
- 三维实验室当前支持三个数学几何模板。任意题目自动建模、新化学三维模板尚未实现。物理已提供首版应用和五个二维交互模型，尚非全课标题库或整套模拟卷。
- 复习安排基于设备内的作答与自评记录。看过解析、操作过动画，不自动等于已经掌握。

## 统一助教与学习配图

**高考生物与高考语文** 均已实现独立应用，沿用西瓜品牌、中央助教与两种讲解风格。语文提供默写和限时练笔，生物提供基本概念与过程模型。

| **输入框旁切换模型** | **对话内生成学习图** |
|:---:|:---:|
| <a href="biology-app/docs/screenshots/model-switch.png"><img src="biology-app/docs/screenshots/model-switch.png" alt="输入框旁切换模型：独立选择对话组与生图组，下一次提问使用新配置。" width="240"></a> | <a href="biology-app/docs/screenshots/image-reply-live.png"><img src="biology-app/docs/screenshots/image-reply-live.png" alt="对话内生成学习图：真实云生图结果可放大和保存；截图记录手动生图验证。" width="240"></a> |
| 独立选择对话组与生图组，下一次提问使用新配置。 | 真实云生图结果可放大和保存；截图记录手动生图验证。 |

生物九张核心页面见上方[高考生物](#高考生物)；这两张展示独立模型组和已完成的真实云生图。截图来自浏览器，手机原生分享尚待实测。

七款应用均可在「模型设置」中保存多个独立端点，输入框上方直接切换「对话模型组 / 生图模型组」。配置生图组后，助教会按提问内容自动判断是否配图，支持 Responses、Chat Completions 与 Codex CLI，无需额外开关；也可手动点击「生成图片」。应用不设生图张数上限，按模型规划逐张生成、显示，并可放大和保存。某张失败立即报错、停止余下图片，保留已经成功的结果，不自动重试。当前请求使用发起时的配置；切换后下一次请求才使用新组。生图要求服务商支持 Images-compatible 接口。

生物助教已通过一次真实云生图验证：`image-2.6` 生成1536×1024教学图，对话显示、放大和保存均可用；此结果来自浏览器，手机原生分享尚待实测。[实际图片与验证记录](biology-app/docs/verification.md)。

自动配图已通过本地模拟的普通回答、多图成功与中途失败流程。真实生图端点用同一密钥调用文字接口时返回 HTTP 403，应用直接报错；真实文字模型到真实生图的完整联动尚未验证成功。[六科自动配图验证记录](docs/verification/2026-12-05-auto-images.md)。

| 应用 | 内容底稿 | 训练重点 |
|---|---|---|
| 高考语文 | [8组、35个方法节点](curriculum/guangdong-2027/chinese.json) | 阅读证据、文言翻译、诗歌鉴赏、默写、语言运用与作文改写 |
| 高考生物 | [9组、50个方法节点](curriculum/guangdong-2027/biology.json) | 机制解释、遗传推理、图表与实验、规范表达及交互过程 |

两科分别保存不同能力的练习进度，采用独立回忆、反馈订正、跨天复测与迁移检验。2027年度未核验的考试细目保持待确认，不把一月合格性考试或往年安排混作六月高考依据。[开发规格](docs/2027-广东语文生物开发计划.md) · [来源与范围](curriculum/guangdong-2027/README.md)。

## 开发与文档

| 想做什么 | 从这里进入 |
|---|---|
| 本地运行、测试与手机构建 | [开发指南](docs/开发指南.md) |
| 查看最新变更及十四个安装包的验证范围 | [本次发布说明](docs/发布-2026-12-05-语文与生物修复.md) |
| 数学 Android / iOS 工程 | [Android](math-app/mobile/android) · [iOS](math-app/mobile/ios) |
| 化学代码与课程 | [互动复习](chemistry-app/互动复习) · [知识点](chemistry-app/按题型整理的化学知识点) |
| 物理代码、知识来源与验证 | [高考物理](physics-app) · [来源](physics-app/docs/sources.md) · [验证](physics-app/docs/verification.md) |
| 语文代码、默写与限时练笔 | [高考语文](chinese-app/README.md) |
| 生物代码、动画与内容范围 | [高考生物](biology-app/README.md) |
| 英语 / 单词代码及内容说明 | [高考英语](english-app) · [高考单词](english-vocab-app) |
| 西瓜角色、图标与首页视觉 | [品牌规范与资源](branding/watermelon) |

教材、词库、字体、渲染库及 CLI 的来源与许可说明以对应目录为准；公开仓库不代表第三方内容可以任意再分发。发现错误或遇到使用问题，欢迎在 [Issues](https://github.com/chenyuqing/gaokao-review/issues) 中附上应用版本、复现步骤和截图，请勿上传模型密钥。

## 开源协议

本项目的原创代码采用 **[Apache License 2.0](LICENSE)** 开源。

第三方教材、词库、字体、渲染库、CLI 及其他引用资源仍遵循各自的许可和版权声明，详见相应目录中的 LICENSE、NOTICE 与来源说明。
