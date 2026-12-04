# 高考物理 iOS

独立工程`PhysicsReview.xcodeproj`，版本0.1.1（构建2），应用标识`cn.gaokao.physics`，最低iOS17。复用本仓库的WKWebView离线资源加载器、模型桥接、安全存储与嵌入式CLI组件。

Apple Silicon模拟器编译示例：

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild \
  -project PhysicsReview.xcodeproj -scheme PhysicsReview \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  ARCHS=arm64 CODE_SIGNING_ALLOWED=NO \
  -derivedDataPath build/Simulator build
```

CLI运行时使用`chemistry-app/mobile/ios/Runtime`与`Generated`的共享产物；准备方式见仓库开发指南。真机安装需要设置开发团队并签名，不能把模拟器构建或macOS WebKit检查算作iPhone真机验收。

`Tests/LocalCoursewareSmoke.swift`可在macOS中加载本地自定义协议资源并运行隔离WebKit集成测试。XCTest另外提供资源字节范围、图标读取，以及知识树启动、动画播放/暂停、图表滑杆、公式展开与助教入口检查。UI测试通过`--physics-ui-test`使用独立学习存储键。

2026年12月4日已完成真机Release签名构建和iPhone 12覆盖安装，系统启动回执与应用清单核对通过。USB连接下两项原生资源测试通过；UI Runner仍在用例执行前以code 74退出，未把触摸检查记为通过。测试结束后已恢复Release 0.1.0（1）并不带测试参数启动。

本轮实际执行情况见[验证记录](../../docs/verification.md)。
