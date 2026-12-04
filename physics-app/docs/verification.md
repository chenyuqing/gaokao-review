# 高考物理验证记录

验证日期：2026年12月4日。版本0.1.0（1）。此前的开发签名iOS Release已安装到用户iPhone 12；下述review修复已包含在0.1.1（2）：Android两版已签名并核验，iPhone已覆盖安装且启动成功；[五科统一Release已发布](https://github.com/chenyuqing/gaokao-review/releases/tag/xigua-2026.12.04-2331)，含10个APK及核验附件。此前两项真机原生资源测试通过，触摸自动测试受XCTest连接错误阻断，不能记为通过。


## Review修复回归（2026年12月4日晚）

- 到期节点、题型切换和实验中的迁移练习会启动新的检验，未完成草稿继续保留；从上次已交卷页面恢复启动也不自动展示旧答案。复习页的“查看方法与记录”读取最近的真实提交记录，不覆盖当前草稿；明确查看答案才记录曝光，页面显示的下次时间与更新后的状态一致。
- Android接入系统文件选择器，支持取消后重新选择；仅将系统选择的单个content URI交给文件输入。导入确认、取消和替换前备份保持原有校验。
- 原始记录导出使用独立原生操作；Android持久快照保存原始导出类型，恢复任务时仍按原字节写出。iOS和Android正常备份继续检查应用标识，原始导出保留8 MB上限。格式错误立即返回，导出超时使用导出提示。
- Android系统返回键先关闭确认框、模型设置、助教、节点或实验详情，回到相应上级页面；仅首页交还系统退出。
- 原生应用使用随包资源，不再注册未打包的service worker；网页版离线清单已重新生成。

| 本轮验证 | 结果及证据 |
| --- | --- |
| Node单元测试 | 29项通过；[日志](verification/review-fixes-node.txt) |
| Chromium回归 | 23项通过，覆盖到期节点、两种草稿、显式旧答卷和返回路径；[记录](verification/review-fixes-browser.json) |
| 冷启动与损坏记录 | 从已交卷节点重新加载后答案保持隐藏、任务仍到期；浏览器原始导出文件内容与损坏存储完全一致；[记录](verification/review-fixes-recovery.json) |
| Android真实文件流程 | 实际点击导入，取消系统选择器再打开，选择文件后取消确认，再次选择并确认导入；检查旧记录备份。原始损坏记录通过系统保存窗口导出，拉取文件后逐字节相等；[记录](verification/review-fixes-android-ui.json) |
| Android原生与WebView | 原生导出验证涵盖空字符串、截断JSON、错误结构、大小上限，以及重建快照对象后的恢复；26项WebView回归通过；[记录](verification/review-fixes-android.json) |
| Android系统返回 | 设置页面按实际系统Back键后仍在物理应用，回到首页；启动未出现错误缓存提示；[记录](verification/review-fixes-android-ui.json) |
| macOS WKWebView | 81项检查通过；[记录](verification/review-fixes-webkit.json) |
| 构建和资源 | standard/codex两个未签名Release及debug/test构建成功；iOS Simulator build-for-testing成功。三个应用包的89项Web资源与当前源文件一致；[记录](verification/review-fixes-builds.json) |

原生iOS新增原始导出校验XCTest已编译；本机没有可用iOS模拟器运行时，本轮未执行该XCTest；随后0.1.1（2）已重新覆盖安装用户iPhone并确认启动，未重新执行触摸测试。macOS WKWebView和iOS编译结果不等同于iPhone验收。

复现检验入口：`node physics-app/tests/review-fixture.cjs > /tmp/physics-review-fixture.json`，只向`?test=1`页面导入此文件，再运行`tests/review-regression.js`。Android须实际点击导入并通过系统选择器读取文件，不能使用DataTransfer代替这一入口；原生保存环节由RuntimeProbe的`export=true`辅助点击系统保存按钮。完整本机脚本、截图、原始字节和日志保留在`.mobile-tools/physics-fixes/`。

## 本次交付

- 32个方法节点的本地KaTeX公式卡，包括分式、根号、上下标、矢量、符号含义、单位及条件。
- 64道原创题中明确编写的数学表达使用内联排版，题目、选项和解析的答案索引保持不变；查看方法继续记录提示曝光。
- 五个实验均增加有单位的曲线与当前参数/时刻读数。平抛可切换水平位移、竖直位移、竖直速度；电路可切换功率、电压；磁场可比较半径与周期；机械波对照空间波形和固定质点时间曲线。
- 平抛、磁场、波支持0.25×、0.5×、1×真实物理时钟，关键时刻跳转、场景与图表两处时间滑杆。改参数暂停并保持物理时间，超过新过程终点时停在终点；离开页面、切入后台暂停。
- Sunset Drift配色、中央凸出半圆的助教入口、人格头像同步和学习草稿隔离继续保留。

![浏览器小屏效果：动画控制、功率曲线、公式卡](screenshots/physics-presentation-preview.png)

## 实际执行结果

| 环境 | 结果与范围 | 证据 |
| --- | --- | --- |
| Node | 29项通过：学习调度、草稿、导入、模型不变量、全部公式解析、曲线极端参数、时间倍率、HTML转义及三种协议mock | [测试日志](verification/node-tests.txt) |
| Chromium交互 | 26项检查通过：物理时钟、曲线数据、暂停/跳转、参数联动、曝光；另外通过鼠标真实拖动图表滑杆 | [交互记录](verification/browser-formulas-labs.json)、[拖动记录](verification/presentation-offline.json) |
| 小屏布局 | 320/390 CSS像素宽度，共74个页面检查（32节点+5实验，各两种宽度），无文档横向溢出、无公式错误；最终320宽度下播放速度和关键时刻按钮至少44×44像素，文字单行可读 | [布局记录](verification/formulas-layout.json)、[320截图](screenshots/projectile-controls-320.png) |
| 真实断网刷新 | 未缓存请求确实失败，刷新后公式、字体、波形、时间图表仍可使用；最终缓存版本`gaokao-physics-bd639d75dbb3`，90项缓存清单 | [离线记录](verification/presentation-offline.json) |
| macOS WKWebView | 自定义本地协议、非持久存储；81项检查通过，含公式、三种动画实际推进、图表同步、草稿、人格和导入取消/确认/备份 | [WebKit记录](verification/webkit-smoke.json) |
| Android模拟器 | 安装最终standard debug包，在实际Android WebView中84项检查通过，含公式、动画、图表时间同步、学习状态与助教人格；测试使用独立存储。Instrumentation同时运行原生图片编码、CLI事件解析和导出恢复检查 | [Android记录](verification/android-webview.json) |
| Android构建 | standard/codex两个未签名Release及standard debug/test包构建成功；两个发行构建的89项静态资源逐字节一致，普通版无CLI，CLI版含9项相关文件并核对两架构CLI二进制 | [包核验](verification/package-builds.json) |
| iOS构建 | ARM64模拟器目标Debug编译成功，89项静态资源逐字节核验通过；未在iOS模拟器中实际启动 | [包核验](verification/package-builds.json) |
| iPhone签名与安装 | ARM64真机Release签名构建成功，codesign严格核验和89项静态资源核验通过；测试后重新覆盖安装Release 0.1.0（1），普通启动成功，手机应用清单核对名称“高考物理”和版本一致 | [签名包](verification/iphone-package.json)、[安装记录](verification/iphone-installation.json) |
| iPhone原生资源测试 | USB连接下两项测试通过：本地资源字节范围解析，以及随包图标读取与200/206/416响应 | [真机测试记录](verification/iphone-ui.json) |
| iPhone界面与触摸 | 已查看最终Release真机截图，知识树、中文内容、主题配色和中央助教入口可见。无线、USB及USB单独重试中，UI Runner均在执行用例前断开（code 74），触摸测试执行数为0；屏幕查看工具的点击通道也未成功 | [真机截图](screenshots/iphone-release-knowledge-tree.png)、[阻断记录](verification/iphone-ui.json) |

81/84是断言检查数量，包含控件存在性检查，并非81/84个独立功能测试。Chromium窄视口截图也不是iPhone真机截图。

真机测试使用`--physics-ui-test`进入独立学习存储；测试后恢复不带测试参数的Release启动。没有卸载应用或清除正式学习数据。原始设备回执与xcresult保留在本机`.mobile-tools/physics-research/`，以上公开记录已去除设备标识与签名身份信息。

## 验证方式

```sh
node --test physics-app/tests/*.test.cjs
python3 physics-app/scripts/build-offline.py
python3 physics-app/scripts/stage-web.py /tmp/physics-web-stage
```

WebKit的可复现入口为`mobile/ios/Tests/LocalCoursewareSmoke.swift`，与`LocalCourseware.swift`一起用`swiftc`编译，传入stage目录。窗口需可见才能由WebKit实际提供动画帧；后台暂停属于应用预期行为。

Android使用`mobile/android/app/src/androidTest/java/cn/gaokao/physics/RuntimeProbe.java`，通过adb reverse的临时本地socket接收`tests/webview-smoke.js`。socket按行传递脚本时须用JSON字符串转义保留换行，不能将带单行注释的脚本直接拼成一行。等待原生模型设置页采用“控件实际出现”条件，不以固定100毫秒假定原生桥已返回。

浏览器测试使用`?test=1`。新SW安装完成后，需等它激活且旧物理缓存被清除，再刷新验证当前资源；缓存名字出现本身不代表新版本已接管。

## 物理模型边界

- 全部为二维理想模型，尚未加入可旋转3D几何或真实实验数据拟合。
- 平抛忽略空气阻力，取g=10 m/s²。示意图视野会自动缩放，曲线轴标保留真实数值。
- 受力模型只表示物体正在向右滑动的瞬间，不把负加速度画成立即向左运动，也不继续套用到停车后的状态。
- 电路为直流纯电阻模型，电源内阻大于零；图线包含R=0的短路边界，用户参数范围为0.5–12 Ω。
- 磁场为正电荷q=1 C、m=1 kg、B向纸面内的教学模型，非微观粒子真实量级；半径/周期图的横轴为速率，不是时间。
- 波形纵轴y/A为无量纲位移；追踪x=3 m处质点。独立设置频率和波长表示定义一列波，不表示在同一介质中随意改变波速。

## 未验证与未发布

尚未验证用户iPhone上的播放、滑杆拖动、公式展开等触摸操作、键盘、设备旋转与动态字体，未执行真实第三方模型请求，也未在本次验证中向真实服务发送配置密钥。真机安装、启动、截图与资源测试通过不能代替触摸验收。0.1.1（2）的两个APK已签名并核对版本、89项资源及CLI指纹；[Android报告](verification/release-011-android.json)。[iPhone覆盖安装与启动记录](verification/release-011-iphone.json)。[五科统一Release已发布](https://github.com/chenyuqing/gaokao-review/releases/tag/xigua-2026.12.04-2331)，含10个APK及核验附件。
