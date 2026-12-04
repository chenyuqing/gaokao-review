# 高考英语 Android

当前发布 **0.2.0（构建 4）**，包含本轮学习与独立复测优化。四科普通版和 CLI 版共 8 个 APK 见 `suite-2026.12.04-learning`。更新、安装与验证范围见 [统一发布说明](../../../docs/发布-2026-12-04-学习优化.md)。

以下保留工程说明与历史验证记录。

版本 0.1.0（versionCode 2），应用标识 `cn.gaokao.english`，Android 8.0 及以上。

- `standard`：离线学习和 Responses / Chat Completions 助教，不含 CLI。
- `codex`：同样的学习内容，额外包含 ARM64 / x86_64 Codex CLI 组件。

两种构建使用相同包名。用同一证书签名后可覆盖切换，保留学习记录；不能作为两个独立应用并列安装。密钥使用 Android Keystore 加密保存。模型问答需要联网。

## 构建

使用 JDK 17、Android SDK 35。配置 `JAVA_HOME` 和 `ANDROID_HOME` 后，在此目录运行：

```sh
./gradlew assembleStandardRelease assembleCodexRelease
```

CLI 组件与化学应用共享固定版本的下载及哈希校验脚本，缓存可用 `GAOKAO_CODEX_CACHE` 指定。网页资源使用 `../../scripts/stage-web.py` 的白名单复制，不打包测试、开发目录或模型配置。

上述 Release 构建输出未签名 APK：

- `app/build/outputs/apk/standard/release/app-standard-release-unsigned.apk`
- `app/build/outputs/apk/codex/release/app-codex-release-unsigned.apk`

发布前使用 `release-apks.py` 与自己的发布证书签名，再运行 `verify-apks.py` 检查签名、包名、版本、全部课程文件及 CLI 哈希。不要把私钥或口令提交到仓库。

本轮仅完成编译和构建产物检查，尚未完成 Android 设备运行、真实服务商问答、签名分发或公开 Release。首批内容范围和验证记录见英语应用根目录 README。

本版已签名并纳入 `suite-2026.12.04` 全学科 Release；包含西瓜系列图标。验证范围见仓库根目录 `docs/发布-2026-12-04-全学科.md`。
