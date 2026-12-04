# 高考英语 iOS

当前发布 **0.2.0（构建 4）**，包含本轮学习与独立复测优化。四科普通版和 CLI 版共 8 个 APK 见 `suite-2026.12.04-learning`。更新、安装与验证范围见 [统一发布说明](../../../docs/发布-2026-12-04-学习优化.md)。

以下保留工程说明与历史验证记录。

0.1.0（构建 2）的独立工程，应用标识 `cn.gaokao.english`，最低 iOS 17。
桌面名称为「高考英语」。网页课程、插画、单词发音和听力音频随包提供，学习记录与其他学科隔离。

## 构建

使用完整 Xcode。工程复用仓库中化学应用已固定版本的 iSH / Codex 运行组件；首次准备方法见 `../../../chemistry-app/mobile/ios/README.md`。本工程的构建脚本会校验组件，并只复制英语网页资源。

```sh
cd english-app/mobile/ios
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild \
  -project EnglishReview.xcodeproj -scheme EnglishReview \
  -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath build/ReleaseData CODE_SIGNING_ALLOWED=NO
```

该命令验证编译，不生成可直接安装的签名包。安装到 iPhone 前需在 Xcode 选择自己的开发团队和设备进行签名。2026-12-04 已将构建 2 的 Release 开发签名包覆盖安装到配对 iPhone 12，并取得系统启动成功回执。西瓜读书图标已接入 iOS、Android 图标资源及网页；未发布到 App Store / TestFlight。

## 离线音频检查

在仓库根目录执行，使用生产 `WKURLSchemeHandler` 和构建产物，在 macOS WebKit 内实际加载课程、解码插画、播放音频。测试采用临时浏览器存储，不读取真实模型凭据。

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun swiftc \
  english-app/mobile/ios/EnglishReview/LocalCourseware.swift \
  english-app/mobile/ios/Tests/LocalCoursewareSmoke.swift -o /tmp/english-webkit-smoke
/tmp/english-webkit-smoke \
  english-app/mobile/ios/build/ReleaseData/Build/Products/Release-iphoneos/EnglishReview.app/Web
```

本次最终安装包的 macOS WebKit 57 项检查通过，49 个网页资源与源码逐文件一致。Xcode 另外包含字节范围及启动页面测试，须在模拟器或设备执行；上述 macOS 检查与系统启动回执不等于 iPhone 真机交互验收。
