# 高考英语词汇 iOS

独立工程 `VocabReview.xcodeproj`，scheme `VocabReview`，应用标识 `cn.gaokao.vocab`，桌面名称「高考英语词汇」，版本 0.1.0（1），最低 iOS 17。词库、发音和助教头像随包保存。2026-12-04 已通过开发签名安装到配对 iPhone 12，系统应用清单确认版本与构建号，启动回执成功。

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

产物为 `.mobile-tools/vocab-ios/Build/Products/Release-iphoneos/VocabReview.app`。上面的命令只验证编译；安装 iPhone 时将 `CODE_SIGNING_ALLOWED=NO` 改为 `-allowProvisioningUpdates DEVELOPMENT_TEAM=YOUR_TEAM_ID`，使用自己的开发团队签名。本轮已完成开发签名、严格签名检查、3,702 个包内网页资源比对及 iPhone 安装启动。未发布至 App Store / TestFlight，也不提供公开直装 IPA。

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

本轮 30 项检查通过，包括音频解码播放、Range、卡片保存和单词到助教再返回。macOS WebKit 检查不等于 iPhone 真机验收；原生 CLI 推理及设备导入导出尚待真机验证。
