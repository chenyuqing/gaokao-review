# 高考单词 Android

本轮普通修复版为 **0.5.1（构建14）**，覆盖易错词和生词本专项队列、助教提示记录及生图期间的设置草稿保护。使用原发布签名，可覆盖升级并保留记录。构建及签名脚本默认仅处理普通版。

以下保留工程说明与历史验证记录。

应用标识 `cn.gaokao.vocab`，当前源码桌面名称「高考单词」，版本 0.1.1（7），最低 Android 8。两种构建均保留词库、离线发音、学习记录及助教。

| 版本 | 模型连接 | 发布 APK |
| --- | --- | --- |
| standard | Responses / Chat Completions | 24,912,949 字节，约 23.8 MiB |
| codex | 直接接口及内置 ARM64 / x86_64 Codex CLI | 369,637,060 字节，约 352.5 MiB |

两版已使用相同发布证书签名，可覆盖切换并保留数据，不能同时安装为两个应用。普通版不包含 CLI 二进制，已有 CLI 配置需切换直接接口或使用完整版。本版同步四字名称、西瓜图标、突出发音按钮和逐格拼写。下载：[suite-2026.12.04 Release](https://github.com/chenyuqing/gaokao-review/releases/tag/suite-2026.12.04)。

## 构建

使用 JDK 17、Android SDK 35。在本目录运行：

```sh
./gradlew assembleStandardRelease assembleCodexRelease
```

输出为：

- `app/build/outputs/apk/standard/release/app-standard-release-unsigned.apk`
- `app/build/outputs/apk/codex/release/app-codex-release-unsigned.apk`

上面的构建产物未签名，发布时使用持久证书执行以下脚本。本轮两个发布 APK 已完成签名、16 KB 对齐、3,703 个资源逐项比对及两种架构 CLI 哈希校验；未进行 Android 真机运行验收。调试安装可构建 `assembleStandardDebug` 或 `assembleCodexDebug`。

```sh
python3 release-apks.py --sdk "$ANDROID_HOME" \
  --keystore /private/path/release.p12 --pass-file /private/path/release.pass \
  --output /private/path/release-output
python3 verify-apks.py --sdk "$ANDROID_HOME" --packages /private/path/release-output
```

签名密码从私密文件读取，不进入命令参数或仓库。两个版本必须使用同一证书，以便后续升级。

`stage-web.py` 调用共用词汇资源复制脚本；增量构建输入包括词库、音频和许可。`prepare-codex.py` 复用仓库化学 App 的固定版本下载与校验流程，普通版不执行 CLI 准备。CLI 组件许可随包提供。

[0.5.1 下载与验证范围](https://github.com/chenyuqing/gaokao-review/releases/tag/xigua-2026.12.07-chinese-vocab)
