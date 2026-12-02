# 高考复习系列

按学科组织的离线复习应用。首个学科是高考化学，下一科计划开发高考数学。

| 学科 | 当前内容 | 获取方式 |
| --- | --- | --- |
| 化学 | 219 张知识卡、11 个专题、36 组考点、16 个分子模型、12 项交互实验、436 张关联课件原页 | [Android 安装包及版本记录](https://github.com/chenyuqing/gaokao-review/releases) · [iOS 工程](chemistry-app/mobile/ios) |
| 数学 | 规划中 | 待开发 |

## 化学怎么用

从「今日复习」开始，每轮最多 8 题，到期知识点优先。翻看答案后选择自评，全部完成时可以单独重练薄弱题。每张知识卡都可以打开关联课件原页。分子与实验页也可以直接发起相关考点练习。记忆曲线依据历次自评和复习间隔估算，复习记录保存在当前设备。

题库、模型、实验和课件原页随应用打包。广东真题分类训练、方程式和装置图库的外部链接在联网时使用。课件引用《课堂新坐标》2027 化学；原始 PowerPoint 文件由使用者自行提供。

## 本地运行

在仓库根目录执行以下命令，然后打开终端显示的本地端口，即可使用网页版。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory chemistry-app/互动复习
```

Android 工程使用 JDK 17 和 Android SDK 35。配置好 Android SDK 后，可以构建开发包。

```sh
cd chemistry-app/mobile/android
./gradlew assembleDebug
```

iOS 工程支持 iOS 16.4 及以上。用 Xcode 打开工程，选择 Chemistry scheme 和自己的开发团队，即可运行到模拟器或已配对的 iPhone。两端均直接打包同一份复习内容。[Xcode 工程](chemistry-app/mobile/ios/Chemistry.xcodeproj)

复习流程的回归检查使用 Python Playwright。在已装有 Chromium 的 Playwright 环境下执行以下命令。也可以通过环境变量 `CHROME_BIN` 指定本地 Chrome 可执行文件。

```sh
python3 chemistry-app/tests/review.py
```

[化学复习源码](chemistry-app/互动复习) · [按题型整理的知识点](chemistry-app/按题型整理的化学知识点) · [手机设计稿](chemistry-app/手机设计稿)
