# 高考复习系列

按学科组织的离线复习应用：高考数学、高考化学、高考英语、高考单词。四个应用均提供 Android 普通版和 Codex CLI 版。

**[2026-12-04 全学科 Release：8 个 APK](https://github.com/chenyuqing/gaokao-review/releases/tag/suite-2026.12.04)** · [更新内容与版本选择](docs/发布-2026-12-04-全学科.md)

| 学科 | 当前内容 | 获取方式 |
| --- | --- | --- |
| 化学 | 219 张知识卡、11 个专题、36 组考点、16 个分子模型、12 项交互实验、436 张关联课件原页 | [Android 安装包及版本记录](https://github.com/chenyuqing/gaokao-review/releases) · [iOS 工程](chemistry-app/mobile/ios) |
| 数学 | 0.4.0：方法知识树、学习图、19 题模拟卷、706 页打印体、79 组补充解答与助教 | [Android 安装包](https://github.com/chenyuqing/gaokao-review/releases/tag/suite-2026.12.04) · [数学应用](math-app) · [iOS 工程与安装说明](math-app/mobile/ios) · [设计调研](math-app/docs/广东高考数学产品设计调研.md) |
| 英语 | 0.1.0 原创训练预览：20 词、52 道客观题、3 个写作任务，离线听力、错题、分析与助教 | [英语应用与本地预览](english-app) · [iOS 工程](english-app/mobile/ios) · [Android 双版本工程](english-app/mobile/android) |
| 高考单词 | 独立 0.1.1 背词 App：3,677 个高考标签词条及离线发音、间隔复习、听辨、拼写、生词本与助教 | [Android 双版本下载](https://github.com/chenyuqing/gaokao-review/releases/tag/suite-2026.12.04) · [词汇应用与本地预览](english-vocab-app) · [iOS 工程](english-vocab-app/mobile/ios) |

## 化学怎么用

从「今日复习」开始，每轮最多 8 题，到期知识点优先。翻看答案后选择自评，全部完成时可以单独重练薄弱题。每张知识卡都可以打开关联课件原页。分子与实验页也可以直接发起相关考点练习。记忆曲线依据历次自评和复习间隔估算，复习记录保存在当前设备。

题库、模型、实验和课件原页随应用打包。广东真题分类训练、方程式和装置图库的外部链接在联网时使用。课件引用《课堂新坐标》2027 化学；原始 PowerPoint 文件由使用者自行提供。

## 化学助教（1.4）

手机桌面名称为「高考化学」，当前版本 **1.4（构建 9）**。在「助教 → 模型设置」选择麻辣一针见血女教师或温雅耐心男助教，选择自动保存，顶部和底部菜单头像即时同步；每次回答固定使用发送时的人格。女教师头像采用新的红框眼镜形象。

在底部点「助教 → 模型设置」，新建模型组，填写服务商提供的 Base URL 和密钥，获取模型列表后选择模型，也可以手动输入模型 ID。公网接口使用 HTTPS；本机和局域网网关支持 HTTP 及无密钥模式。只允许 Codex CLI 访问的模型请选择「Codex CLI」。配置支持切换，直接接口可选 Responses 或 Chat Completions。iOS 使用 Keychain，Android 使用 Keystore 加密保存密钥，网页密钥在关闭页面后失效。

从知识卡、分子或实验页面点「助教」会带入当前学习内容。助教可以查阅知识卡，并根据卡片记录引用课件标题和页码。点击「停止回答」可取消当次请求，点击重试会复用本题已查到的知识卡。CLI 模式在手机上启动随包提供的官方程序，iOS 通过应用内 iSH 解释器运行 ARM64 Linux 版。

在题目页点右下角「?」，会带入该题的完整题干、参考解析、考点讲评和课件页码，并预填本题的讲解问题。助教页可以展开检查上下文；每条提问单独附带当时的题目，切换题目后不会覆盖旧提问的资料。等待回答时，顶部原有的助教头像显示思考动效，完成、停止或出错后恢复静止。

模型请求失败会显示服务端提供的原因、错误码或参数名，密钥会隐藏。获取模型列表不会把已选 Codex CLI 自动改成直接协议。手机连接电脑网关时填写电脑的局域网地址，并允许本地网络访问。

在复习首页点标题下方的「版本」可查看版本号、构建号和运行平台；手机端直接读取当前安装包的信息。

首页从底部突出的助教头像进入对话，题目和互动页面保留右下角的疑问入口。iPhone 底部菜单背景延伸至屏幕底边，操作按钮避开系统手势区。

助教回答支持 Markdown 标题、嵌套列表、表格、引用和代码块，数学与化学公式使用随包提供的 KaTeX 和 mhchem 排版，支持 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 和 `\ce{...}`。长公式和表格可以横向滚动。图片与 GIF 使用 `![说明](HTTPS地址)`，视频使用 `[说明](HTTPS视频地址)`；媒体需联网加载，失败时保留原链接。原始 HTML 按文本显示，公式中的脚本和外部资源命令不启用。两端共用本地解析库及字体，不依赖 CDN。

助教模型与回答排版的离线回归检查：

```sh
node --test chemistry-app/tests/tutor*.cjs
```

## 本地运行

在仓库根目录执行以下命令，然后打开终端显示的本地端口，即可使用网页版。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory chemistry-app/互动复习
```

Android 提供两种安装包，均保留离线复习、题目上下文、公式排版与助教直接接口：

- `gaokao-chemistry-1.4-standard.apk`：普通版，不含 Codex CLI，使用 Responses / Chat Completions；适合多数用户。
- `gaokao-chemistry-1.4-codex.apk`：完整版，包含 ARM64 和 x86_64 的 Codex CLI，适合需要 CLI 协议的服务商。

两种包使用相同应用标识与签名，可覆盖切换并保留原应用数据，不能同时安装为两个应用。切换到普通版后，已有 CLI 模型配置需要改用直接接口或切回完整版。

Android 工程使用 JDK 17 和 Android SDK 35。仅完整版构建会下载并校验 Codex 0.172.0 组件；普通版构建不会下载或打包 CLI。配置好 Android SDK 后，可以分别构建开发包。

```sh
cd chemistry-app/mobile/android
./gradlew assembleStandardDebug
./gradlew assembleCodexDebug
```

iOS 工程支持 iOS 16.4 及以上。在 Apple Silicon Mac 上用完整 Xcode 和带 pip 的 Python 3.11 准备运行组件。首次构建需要下载并校验指定版本的 iSH、Alpine 和 Codex 0.130.0。设备和模拟器共用课件和 CLI 文件系统。

```sh
cd chemistry-app/mobile/ios
python3.11 Scripts/prepare_codex.py --platform all
python3.11 Scripts/verify_runtime.py --platform all
```

用 Xcode 打开工程，选择 Chemistry scheme 和自己的开发团队，即可运行到模拟器或已配对的 iPhone。两端均直接打包同一份复习内容。[Xcode 工程](chemistry-app/mobile/ios/Chemistry.xcodeproj)

复习流程的回归检查使用 Python Playwright。在已装有 Chromium 的 Playwright 环境下执行以下命令。也可以通过环境变量 `CHROME_BIN` 指定本地 Chrome 可执行文件。

```sh
python3 chemistry-app/tests/review.py
```

[化学复习源码](chemistry-app/互动复习) · [按题型整理的知识点](chemistry-app/按题型整理的化学知识点) · [手机设计稿](chemistry-app/手机设计稿)

## 数学预览
在仓库根目录运行以下命令，然后打开本地 8081 端口即可预览广东高考数学首版。

```sh
python3 -m http.server 8081 --bind 127.0.0.1 --directory math-app
```

首版设计依据与广东卷别说明见 [产品设计调研](math-app/docs/广东高考数学产品设计调研.md)。

数学当前版本为 **0.4.0 (4)**，新增方法知识树、学习图和完整原创模拟卷。Android 8.0 及以上提供普通版和 Codex CLI 完整版：普通版使用 Responses / Chat Completions，完整版额外内置 ARM64 / x86_64 的真实 Codex CLI 0.172.0。两个 APK 使用相同包名与发布证书，可覆盖切换并保留记录。安装包、构建方法与验证范围见 [Android 说明](math-app/mobile/android) 和 [全学科发布记录](docs/发布-2026-12-04-全学科.md)，统一发布标签为 suite-2026.12.04。

在「助教 → 模型设置」配置服务商、模型与人格，顶部及底部头像跟随人格选择。教材原页可随提问发送，并保留最近三幅图片用于连续追问。离线教材包含 706 页打印体和 79 组独立补充解答；配图审校和正式真题内容仍在建设。版本可在「首页右上角人物按钮 → 我的与设置 → 应用版本」查看。iOS 17.0 及以上工程使用 CLI 0.130.0，0.4.0 (4) 已在此前安装到配对 iPhone；安装与验证范围见 [iOS 说明](math-app/mobile/ios/README.md)。0.3.4 修复已读讲义反复进入复习计划及 Android 后台进程回收后的导出空文件问题。

十个核心页面与中央助教已完成首批融合，保留原有配色和突出的中央头像。每章提供一个基础单元、概念、分步例题和三道原创练习；学习分析基于逐次提交，错题可重练，学习计划可顺延。10 题计时自测支持暂存恢复、答题卡、标记和到时交卷。正式广东真题整卷、其他讲次及解答题评分仍在建设，当前训练不换算高考估分。新增模拟卷的 19 题、150 分、120 分钟流程、生成与参考评分范围见 [模拟卷说明](math-app/docs/2026-12-04-模拟卷与手机安装.md)。

[内容与导航融合方案](math-app/docs/内容与导航融合方案.md) · [0.2.0 实施与验证记录](math-app/docs/内容融合-0.2.0.md)

数学内容、公式、旧数据迁移和学习记录回归检查：

```sh
node --test math-app/tests/*.test.cjs
```

## 应用图标


化学 1.4 使用抱烧瓶的西瓜图标，数学使用抱三角尺的同系列图标，分别带「高考化学」「高考数学」文字。[化学 1024px 图标](chemistry-app/assets/icons/gaokao-chemistry-1024.png) · [数学 1024px 图标](math-app/assets/icons/gaokao-math-1024.png)

原参考图、角色说明和 Illo 提示词保存在 `branding/watermelon/`。安装 Pillow 后运行 `python3 branding/watermelon/export_icons.py`，可从已生成原图重建 1024px 图标与化学应用的 iOS / Android 图标资源；该命令不调用绘图接口。
