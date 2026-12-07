# 高考数学 iOS

当前源码及已安装 iOS 版本为 **0.11.0（构建 14）**。2026-12-06 已将正式轻量版覆盖安装到配对 iPhone 12，并确认系统启动成功。新增84条独立知识讲解、例题与小练；知识目录和12张学习图共用知识内容，保留43种方法训练和原学习记录，修复完整例题后的重复题。详见[知识点与学习图修复记录](../../docs/2026-12-06-iOS知识点与学习图修复.md)。

以下保留工程说明与历史验证记录。

## 2026-12-06 版本 0.11.0

- “知识点 / 学习图 / 方法训练”三个入口各司其职；75个专题图概念都有对应讲解，84条知识内容均有例题和不同的小练，并说明前置与后续联系。
- 11道完整推理绑定配套变式，101道方法检验保留旧题ID；按题保存待答草稿，可恢复未完成的其他题。知识小练不会伪造方法掌握记录。
- 125项JavaScript检查通过；最终轻量包通过320/390/430宽度的知识、学习图和方法流程检查。iPhone隔离检查通过三个重点知识页、12图离线解码、例题、小练、返回和数据保护；已查看自动检查截图。
- Release签名与随包资源一致性通过，设备清单确认为0.11.0（14），系统启动和运行进程确认成功。84条为入门讲解，不表示全部高考题型已覆盖。

独立应用：`cn.gaokao.math`，显示名「高考数学」。最低 iOS 17.0，与化学 App 并存。以下版本说明为历史记录；其中教材资源说明适用于标准版，当前安装的轻量版不包含教材目录。

## 2026-12-06 版本 0.10.0

- 用正式的 12 张数学学习图更新原学习图入口，保留箭头与 A、B、C 阅读顺序；支持放大、展开大图与节点定位。
- 复用 11 道原创完整例题，逐步展示推理，每步可回图高亮关联节点，返回后保留已展开步骤；节点还可进入现有方法检验和变式训练。
- 保留原学习记录；浏览学习图不增加掌握证据，揭示解答仍记录为已接触解答。
- 118 项 JavaScript 检查通过；最终轻量包在 320/390/430 宽度下，学习图每宽 413 项、原方法流程每宽 363 项 WebKit 检查通过。iPhone 隔离 WKWebView 检查通过，覆盖 12 图本地解码和代表例题的揭示、回图与返回。
- Release 轻量版签名、112 个随包 Web 文件与源码一致性检查通过；安装清单确认为 0.10.0（13），系统启动成功。完整物理触屏手势与横屏人工体验尚未验收。

## 2026-12-04 版本 0.6.0

包含当时的学习与独立复测优化。四科普通版和 CLI 版共 8 个 APK 见 `suite-2026.12.04-learning`。更新、安装与验证范围见 [统一发布说明](../../../docs/发布-2026-12-04-学习优化.md)。

## 2026-12-04 版本 0.5.0

新增可旋转、缩放、调整参数的离线几何实验室，覆盖线面角、二面角和异面直线角；保留助教与原学习数据。[更新与验证范围](../../docs/发布-0.5.0.md)。

Release 0.5.0（5）已覆盖安装到配对 iPhone 12，设备清单与系统启动回执确认成功；版本、离线打印体和真实 CLI 检查通过。几何手势与后台恢复测试因 XCTest UI runner 连接失败未执行，不能视为已通过。[安装记录](../../../docs/verification/2026-12-04-geometry-release/iphone-installation.json)。

## 2026-12-04 版本 0.4.0

- 新增35个方法节点的知识树、学习图、70道理解与迁移题，以及按作答证据安排的间隔复习。
- 首页和练习页新增「高考模拟卷」：助教分组生成19题，完整后开始120分钟计时；内置一套150分原创卷可离线作答。
- 交卷后选择题本地判分，填空等价性与解答题由助教给参考分，展示评分点、参考解答和五部分方法复盘。支持手动核分及跳转知识树。
- 98项JavaScript回归通过；知识树每宽度299项、模拟卷每宽度122项WebKit检查通过，覆盖320/390/430宽度。Release包3273个资源与源码一致，签名验证通过。
- 已覆盖安装0.4.0 (4)，保留原标识和签名团队。系统启动回执成功，原生版本、CLI可用性与离线打印体检查通过。更换模型后已保存19题整卷，真实阅卷13/13分与3个步骤依据通过；原4 MB流式响应限制已修复至32 MB，出卷支持最多两组并行（CLI保持顺序）；测试状态见 [安装与验收记录](../../docs/2026-12-04-模拟卷与手机安装.md)。

## 2026-12-03 版本 0.3.4

- 同步已读讲义顺延与旧缓存修复；当天完成进度保留，撤销已读后可重新安排。
- 58 项 JavaScript 回归通过，Release 构建与签名校验通过，3267 个包内资源与源码逐项一致。
- 最终安装包经 macOS 原生 WebKit 检查，706 页打印体、79 组补充解答和代表页的 21 幅配图加载通过。
- 已覆盖安装到配对 iPhone 12，安装版本 0.3.4 (2)，系统启动回执成功。沿用原应用标识及签名团队，未卸载或清空学习数据。
- 本轮没有重新运行 iPhone 模型联网问答；此前验证记录保留在下方 0.3.2 章节。

## 已实现

- WKWebView 加载随包课程、公式字体、图标与脚本，资源只复制明确白名单，不递归打包构建目录。
- 稳定本地地址 `gaokao-math://review/index.html`，学习记录按应用隔离。
- 适配刘海、底部手势区和键盘；网页提供「收起键盘」按钮。
- 「首页右上角人物按钮 → 我的与设置 → 应用版本」读取当前安装包的版本与构建号。
- 模型密钥存储到 Keychain，支持 Responses、Chat Completions 和设备内运行的真实 Codex CLI 0.130.0。
- 学习记录通过 iOS 分享面板导出 JSON。

教材当前包含706页打印体、79组独立补充解答及随包原页，配图审校仍在进行；基础互动练习、错题与复习计划另行保留。[0.2.0 实施记录](../../docs/内容融合-0.2.0.md)是此前阶段记录。

## 2026-12-03 版本 0.3.2 Codex CLI

在「助教 → 模型设置」选择 Codex CLI，填写服务商的 HTTPS Base URL、密钥和模型。仅支持编程客户端的服务商应使用该协议。获取模型列表时保留已选协议；Responses 和 Chat Completions 仍可分别使用。

- 原生能力检测读取实际运行组件，CLI 在设备内通过 iSH 执行。程序、运行库和 rootfs 与化学工程共享，学习数据和 Keychain 按数学应用隔离。
- 讲次原页通过 CLI 的真实 image 参数传入，保留最近三幅图及各轮图片与题干的对应关系；补充版原页沿用实际来源。临时图片和对话在本轮结束时清除。
- 简短回答仍保持完整的结构化信封，避免答案本身正确却无法显示。应用不开放 CLI shell 或文件修改工具。
- 模型错误保留具体原因、错误码和参数名，隐藏密钥；首次启动预留运行环境初始化时间，等待超时与主动停止分别显示。
- 保留 0.3.1 的离线打印体与补充解答加载修复。

首次从源码构建前，在仓库根目录准备共享组件（需 Python 3.11 和完整 Xcode）：

```sh
python3.11 chemistry-app/mobile/ios/Scripts/prepare_codex.py --platform all
python3.11 chemistry-app/mobile/ios/Scripts/verify_runtime.py --platform all
```

正式版本与离线网页包见 GitHub 的 math-v0.3.2 Release。iOS 采用开发签名安装到已配对 iPhone，公开 Release 提供源码工程及离线网页包；其他 iPhone 需使用自己的开发团队签名。没有 App Store 或 TestFlight 分发。

本次 55 项 JavaScript 回归、iPhone 三项基础检查及真实图片问答与连续追问通过。最终包的 706 页打印体、79 组解答、六册代表页的 21 幅图通过 macOS 原生 WebKit 加载检查。完整范围见 [0.3.2 发布记录](../../docs/发布-0.3.2.md)。

## 2026-12-03 版本 0.3.1 打印体加载修复

- 0.3.0 的 `WKURLSchemeHandler` 返回普通 `URLResponse`，WebKit 的 `fetch` 因而得到 `status=0`、`ok=false`；打印体和补充解答虽已随包安装，仍被网页层拒绝。
- 本地成功读取改为返回 `HTTPURLResponse` 200、正确的 MIME/UTF-8 与内容长度；缺失资源继续失败，网页层保留 `response.ok` 校验。
- 使用生产 `LocalCourseware.swift` 和实际安装包资源的原生 WebKit 回归测试，修复前重现六册及解答的同一错误；修复后706页、79组解答全部加载通过，六册代表页的22幅图正常解码。
- 回归运行在 macOS WebKit，不代替用户 iPhone 上的最终阅读确认。没有可用的 iOS Simulator runtime。

从此目录运行原生回归测试：

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun swiftc \
  MathReview/LocalCourseware.swift Tests/LocalCoursewareSmoke.swift \
  -o build/math-courseware-smoke
build/math-courseware-smoke "$PWD/build/ReleaseData/Build/Products/Release-iphoneos/MathReview.app/Web"
```

证据：`../../tmp/typeset/ios-courseware-before.json`、`ios-courseware-after.json`、`ios-031-package-verification.json`。

## 构建

使用完整 Xcode 打开 `MathReview.xcodeproj`，选择 MathReview scheme，设置自己的开发团队和目标设备。命令行示例：

```sh
cd /Volumes/JD5-1TB/gaokao/math-app/mobile/ios
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
xcodebuild -project MathReview.xcodeproj -scheme MathReview \
  -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath build/ReleaseData -allowProvisioningUpdates \
  DEVELOPMENT_TEAM=YOUR_TEAM_ID build
```

产物：`build/ReleaseData/Build/Products/Release-iphoneos/MathReview.app`。

课程复制脚本声明 `Web` 输出目录，课程更新后会触发安装包重新签名。构建后可使用 `codesign --verify --deep --strict build/ReleaseData/Build/Products/Release-iphoneos/MathReview.app` 校验签名。

## 2026-12-03 版本 0.2.0 本地验证

- Release 构建与签名严格校验通过，包内主要课程资源与当前源码一致。
- XCTest 脚本已更新为新版导航、题目与版本号，`build-for-testing` 编译通过；未运行真机测试。
- 内容与数据层 13 项自动检查全部通过；浏览器检查完成作答、上下文、错题、计划、筛选、导出、离线重载和计时恢复。
- 用户已暂停手机检查，本轮没有安装新包或启动 iPhone 操作。
- 日志：`build/ios-020-release-final.log`、`build/ios-020-build-for-testing.log`。

## 2026-12-03 旧版 0.1.2 安装记录

- Debug build-for-testing、Release build 均成功。
- Release 0.1.2 (1) 已安装到已配对的 iPhone 12；设备应用清单与启动回执均确认成功。
- 真机首页截图检查通过：页面正常加载、刘海避让、底栏背景贴底、中央助教头像突出。
- 真机键盘、分享、课程交互和版本页面尚未完成交互检查。XCTest runner 在建立连接前退出（code 74），测试方法未运行，不能算 UI 测试通过。
- 用户正在使用手机，要求先结束检查，因此停止镜像与进一步真机操作检查。
- 未配置真实模型服务，未验证真实服务端回答。

本地证据在忽略的 `build/` 目录：`ios-build.log`、`ios-release.log`、`install-release.json`、`launch-release.json`、`installed-apps.json`、`iphone-math-home.png`、`ios-test-retry.log`。
