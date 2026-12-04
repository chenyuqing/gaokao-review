# 高考单词 iOS

当前发布 **0.2.0（构建 9）**，包含本轮学习与独立复测优化。四科普通版和 CLI 版共 8 个 APK 见 `suite-2026.12.04-learning`。更新、安装与验证范围见 [统一发布说明](../../../docs/发布-2026-12-04-学习优化.md)。

以下保留工程说明与历史验证记录。

独立工程 `VocabReview.xcodeproj`，scheme `VocabReview`，应用标识 `cn.gaokao.vocab`，桌面名称「高考单词」，源码版本 0.1.1（7），最低 iOS 17。词库、发音和助教头像随包保存。2026-12-04 已将构建 6 的 Release 开发签名包覆盖安装到配对 iPhone 12，保留原有学习数据，系统启动回执成功。

本次更新加入西瓜 ABC 卡片图标，拼写练习可直接在亮绿色下划线上逐格输入字母。支持自动前进、退格、替换和粘贴；未填完整时提示补充，提交后保留输入。

## 构建

需要完整 Xcode。工程复用仓库化学应用固定版本的 iSH / Codex 运行组件；首次构建先按[仓库说明](../../../README.md)准备，或在仓库根目录执行：

```sh
python3.11 chemistry-app/mobile/ios/Scripts/prepare_codex.py --platform all
python3.11 chemistry-app/mobile/ios/Scripts/verify_runtime.py --platform all
```

然后构建词汇 App：

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild \
  -project english-vocab-app/mobile/ios/VocabReview.xcodeproj \
  -scheme VocabReview -configuration Release \
  -destination generic/platform=iOS \
  -derivedDataPath .mobile-tools/vocab-ios CODE_SIGNING_ALLOWED=NO
```

产物为 `.mobile-tools/vocab-ios/Build/Products/Release-iphoneos/VocabReview.app`。上面的命令只验证编译；安装 iPhone 时将 `CODE_SIGNING_ALLOWED=NO` 改为 `-allowProvisioningUpdates DEVELOPMENT_TEAM=YOUR_TEAM_ID`，使用自己的开发团队签名。本轮已完成开发签名、严格签名检查、3,703 个包内网页资源比对及 iPhone 安装启动。未发布至 App Store / TestFlight，也不提供公开直装 IPA。

## 本地 WebKit 验证

在仓库根目录执行以下命令，使用生产资源处理器加载已构建的 Web 目录。临时 WebKit 存储不会读取用户模型凭据。

```sh
mkdir -p .mobile-tools/vocab-source
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun swiftc \
  english-vocab-app/mobile/ios/VocabReview/LocalCourseware.swift \
  english-vocab-app/mobile/ios/Tests/LocalCoursewareSmoke.swift \
  -o .mobile-tools/vocab-source/webkit-smoke
.mobile-tools/vocab-source/webkit-smoke \
  .mobile-tools/vocab-ios/Build/Products/Release-iphoneos/VocabReview.app/Web
```

本轮构建 4 的 38 项检查通过，包括音频解码播放、Range、卡片保存、单词到助教再返回，以及 7 个可编辑横线格、亮绿色横线、自动前进、退格、未填完整不判题和重绘后保留输入。浏览器实际键盘测试已覆盖输入、替换、删除、粘贴及判题，详见 `../../docs/verification/spelling-inline.json`。

构建 5 将桌面名称、应用内标题和网页安装名称统一为「高考单词」，已校验安装包及手机应用清单中的名称、版本和资源，并成功启动。

iPhone XCTest 交互测试在建立 IDE 连接之前退出（code 74），未执行测试方法；不能将 macOS WebKit 检查或安装启动成功视为真机键盘测试通过。原生 CLI 推理及设备导入导出尚待真机验证。

构建 6 修复恢复已判题拼写时空白且不可编辑的问题：新提交保存实际拼写；旧题显示明确标注的参考拼写；已完成题目提示进入下一题。23 项词汇应用 Node 检查、38 项 WebKit 检查及浏览器实际输入后重载回归通过。iPhone 已覆盖安装并启动，真机键盘自动化仍未执行成功。
