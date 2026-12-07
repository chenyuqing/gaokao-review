# 高考物理 Android

独立应用 `cn.gaokao.physics`，版本0.5.0（versionCode 7），最低Android 8.0。普通版与CLI版使用同一应用标识，使用同一签名时可以互相覆盖升级，学习记录保留。

2026-12-07普通版已同步 iOS 的111条知识与17张学习图，关联例题和练习；本轮跳过CLI版。[发布与验证](../../../docs/发布-2026-12-07-理科学习图与知识点.md)。

- `standard`：离线知识树、练习和实验；助教支持Responses与Chat Completions。
- `codex`：同样的学习内容，额外打包ARM64/x86_64的CLI组件。

使用JDK17、SDK35和Gradle8.10.2，在本目录运行：

```sh
./gradlew assembleStandardRelease assembleCodexRelease
```

`stage-web.py`仅复制应用静态资源，不打包测试、配置密钥和开发目录。CLI通过仓库共享脚本准备并核对固定哈希。发布签名用仓库外的持久证书，`release-apks.py`签名，`verify-apks.py`检查两个APK的版本、资源和CLI差异。

本次是否已构建、运行、签名或安装，以[验证记录](../../docs/verification.md)为准。未在首次开发时自动发布Release。
