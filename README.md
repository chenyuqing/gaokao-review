<p align="center">
  <img src="branding/watermelon/assets/xigua-gaokao-banner.png" alt="西瓜高考：把难题拆开，把知识学透。四个独立应用，同一个随身助教。" width="100%">
</p>

<h1 align="center">🍉 西瓜高考</h1>
<p align="center"><strong>先理解，再练习，隔天再想起。</strong></p>
<p align="center">数学 · 化学 · 英语 · 单词<br>离线学习，随身助教，一次解决一个具体问题。</p>
<p align="center">
  <a href="https://github.com/chenyuqing/gaokao-review/releases/latest"><strong>下载最新版</strong></a> ·
  <a href="#选一个应用开始">认识四个应用</a> ·
  <a href="#怎么开始">开始使用</a> ·
  <a href="docs/版本下载.md">按时间找版本</a> ·
  <a href="docs/开发指南.md">开发指南</a> ·
  <a href="https://github.com/chenyuqing/gaokao-review/issues">反馈问题</a>
</p>

---

西瓜高考是一组面向高考复习的独立应用。用方法树串起数学知识，转动图形看清空间关系，在化学模型里观察结构，在英语练习和单词复习中反复提取记忆。助教保留在每个应用里，能带着当前题目或学习内容继续讲解。

**本次更新：四科学习与复习优化。** 数学增加迁移变式和模拟卷失分跟进，化学加入“判断＋依据”独立检验，英语阅读需要定位原文依据，单词听辨与拼写分别安排复测。同步修复单词入口串跳、数学练习草稿覆盖和英语错题筛选失效。[查看完整更新](docs/发布-2026-12-04-学习优化.md)

## 选一个应用开始

| 应用 | 适合怎样复习 | 目前包含 |
|---|---|---|
| **📐 高考数学** | 找到方法之间的联系，把空间问题转成可计算的问题 | 35 个方法节点、82 道理解与迁移练习、3 个几何模板、19 题模拟卷、706 页打印体与助教 |
| **🧪 高考化学** | 用知识卡、模型和实验理解结构与反应，再安排复习 | 219 张知识卡、6 道判断与依据题、16 个分子模型、12 项交互实验、436 张关联课件原页与助教 |
| **📖 高考英语** | 练阅读、听力、语法和写作，带着问题找助教 | 原创训练预览：20 个词汇、52 道客观题、3 个写作任务、离线听力与错题；总分口径 150 分 |
| **🔤 高考单词** | 听发音、回想词义、逐字母拼写，复习到期词汇 | 3,677 个词条及离线发音、间隔复习、听辨、亮绿色下划线拼写、生词本与助教 |

四个应用可以同时安装。各自保存学习记录和模型设置，数据目前不在应用之间自动同步。

## 下载与安装

**Android 一次发布四科、每科两版，共 8 个 APK。** 下方链接对应本次 `suite-2026.12.04-learning` 发布。

| 应用 | 版本 | 普通版 | Codex CLI 版 |
|---|---|---|---|
| 高考数学 | **0.6.0** | [下载 APK](https://github.com/chenyuqing/gaokao-review/releases/download/suite-2026.12.04-learning/gaokao-math-0.6.0-standard.apk) | [下载 APK](https://github.com/chenyuqing/gaokao-review/releases/download/suite-2026.12.04-learning/gaokao-math-0.6.0-codex.apk) |
| 高考化学 | 1.5 | [下载 APK](https://github.com/chenyuqing/gaokao-review/releases/download/suite-2026.12.04-learning/gaokao-chemistry-1.5-standard.apk) | [下载 APK](https://github.com/chenyuqing/gaokao-review/releases/download/suite-2026.12.04-learning/gaokao-chemistry-1.5-codex.apk) |
| 高考英语 | 0.2.0 | [下载 APK](https://github.com/chenyuqing/gaokao-review/releases/download/suite-2026.12.04-learning/gaokao-english-0.2.0-standard.apk) | [下载 APK](https://github.com/chenyuqing/gaokao-review/releases/download/suite-2026.12.04-learning/gaokao-english-0.2.0-codex.apk) |
| 高考单词 | 0.2.0 | [下载 APK](https://github.com/chenyuqing/gaokao-review/releases/download/suite-2026.12.04-learning/gaokao-english-vocab-0.2.0-standard.apk) | [下载 APK](https://github.com/chenyuqing/gaokao-review/releases/download/suite-2026.12.04-learning/gaokao-english-vocab-0.2.0-codex.apk) |

- **普通版**：包含离线学习和助教，可使用 Responses / Chat Completions 接口，体积更小。
- **Codex CLI 版**：额外内置 CLI，适合要求通过 Codex CLI 接入的模型服务商。模型服务仍需自行配置。
- 同一科的两版使用相同包名与签名，可直接覆盖切换并保留记录，不能同时作为两个应用安装。由 CLI 版切到普通版后，需要改选直接接口。

[按时间查看所有版本](docs/版本下载.md) · [最新 Release 与校验文件](https://github.com/chenyuqing/gaokao-review/releases/latest) · [本次验证范围](docs/发布-2026-12-04-学习优化.md#验证范围)

**iPhone / iPad**：仓库提供各科 iOS 工程，使用 Xcode 和自己的开发团队签名安装到设备。目前没有 App Store、TestFlight 或通用 IPA 下载。[iOS 构建入口](docs/开发指南.md#ios)

## 怎么开始

1. **先离线试一轮。** 打开应用，读一张卡、做一道题或背几个词；随包课程、公式字体和音频可离线使用。
2. **需要讲解时再配置助教。** 进入「助教 → 模型设置」，填写服务商地址、密钥与模型，选择对应接口和助教人格。
3. **先自己想，再展开提示。** 数学几何先预测辅助线，单词先回想再拼写；不确定的地方交给助教解释。
4. **回来复习。** 学习记录保存在当前设备，按各应用的到期任务、错题或生词本继续。重要记录建议定期导出。

模型问答与在线媒体需要联网。iOS 密钥保存在 Keychain，Android 使用 Keystore 加密保存；网页版密钥仅在当前页面会话中使用。

## 看看数学几何实验室

| 线面角：找投影 | 异面直线角：平移到同点 |
|:---:|:---:|
| <img src="docs/verification/2026-12-04-geometry/line-plane-front.png" alt="正视辅助面，找到侧棱与投影之间的线面角" width="320"> | <img src="docs/verification/2026-12-04-geometry/skew-front.png" alt="平移异面直线到同一点，取不超过90度的角" width="320"> |

以上为实际应用的浏览器验证截图。三个模板支持参数调整、分步解释和离线保存，助教生成的是模板内的参数变式。[实现与检查记录](docs/2026-12-04-几何实验室实现与验证.md)

## 当前边界

- 英语仍是原创训练预览；数学的正式真题内容和教材配图审校继续完善。应用中的原创模拟卷不是官方预测卷，AI 评分是参考评分。
- 三维实验室当前支持三个数学几何模板。任意题目自动建模、新化学三维模板及物理应用尚未实现。
- 复习安排基于设备内的作答与自评记录。看过解析、操作过动画，不自动等于已经掌握。

## 开发与文档

| 想做什么 | 从这里进入 |
|---|---|
| 本地运行、测试与手机构建 | [开发指南](docs/开发指南.md) |
| 查看最新变更及八个安装包的验证范围 | [本次发布说明](docs/发布-2026-12-04-学习优化.md) |
| 数学 Android / iOS 工程 | [Android](math-app/mobile/android) · [iOS](math-app/mobile/ios) |
| 化学代码与课程 | [互动复习](chemistry-app/互动复习) · [知识点](chemistry-app/按题型整理的化学知识点) |
| 英语 / 单词代码及内容说明 | [高考英语](english-app) · [高考单词](english-vocab-app) |
| 西瓜角色、图标与首页视觉 | [品牌规范与资源](branding/watermelon) |

教材、词库、字体、渲染库及 CLI 的来源与许可说明以对应目录为准；公开仓库不代表第三方内容可以任意再分发。发现错误或遇到使用问题，欢迎在 [Issues](https://github.com/chenyuqing/gaokao-review/issues) 中附上应用版本、复现步骤和截图，请勿上传模型密钥。
