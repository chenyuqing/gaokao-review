# 高考数学 Android

当前发布 **0.11.0（构建14）普通版·轻量内容**，包含12张学习图、84条知识讲解、11道完整推理与对应练习。资源与当前 iOS 包一致，不含整套离线 book/教材原页；本轮跳过 Codex CLI 版。[发布与验证](../../../docs/发布-2026-12-07-理科学习图与知识点.md)。

以下0.5.0安装包表和教材范围保留为历史工程记录，当前下载与内容范围以上述发布说明为准。

显示名「高考数学」，应用标识为 cn.gaokao.math，Android 8.0 及以上，版本 0.5.0（构建 5）。

| 安装包 | 内容 |
| --- | --- |
| gaokao-math-0.5.0-standard.apk | 普通版，Responses / Chat Completions，不含 CLI。 |
| gaokao-math-0.5.0-codex.apk | 完整版，额外内置 ARM64 / x86_64 的真实 Codex CLI 0.172.0。 |

两种包使用同一应用标识和发布证书，可互相覆盖切换并保留学习记录。需要 CLI 协议的服务商请选择完整版；使用普通版时，模型设置中的 CLI 选项不可用，已有 CLI 配置需要改用直接协议或切回完整版。两种包都可离线阅读全部随包教材：706 页打印体、79 组补充解答，以及原页和配图。模型提问需要联网。

网页资源通过稳定的 https://appassets.androidplatform.net 本地地址加载，模型密钥通过 Android Keystore 加密存储。教材原页由原生桥接读取；Responses、Chat Completions 和 CLI 均支持附图及最近三幅原页的连续追问。CLI 通过真实 image 参数接收图片，不把 base64 图片塞进文字提示词。数学助教不开放 shell、文件修改或应用工具。

「我的与设置」显示实际安装包版本和 Android 平台，并可通过系统文件保存界面导出学习记录 JSON。网页和原生容器共用课程、模型设置、人格选择和头像。

导出先将学习记录快照写入应用私有目录，再打开系统保存界面。等待选择位置时即使后台进程被系统回收，返回后仍可恢复保存；页面重建后使用原生提示反馈结果。保存完成或取消后删除快照，新导出时清理超过七天的遗留文件。

## 构建

使用 JDK 17、Android SDK 35 和 Python 3。设置 JAVA_HOME、ANDROID_HOME 后在此目录执行：

~~~sh
MATH_LITE=1 ./gradlew assembleStandardRelease
~~~

普通版不会下载或打包 CLI。完整版调用 prepare-codex.py，复用化学工程的固定版本清单与 SHA-512 / SHA-256 校验；可用 GAOKAO_CODEX_CACHE 指定已下载的官方归档缓存。请保持同一仓库中的 chemistry-app/mobile/android/prepare-codex.py 可用。

图标可在安装 Pillow 后运行 export-icons.py 从已批准原图重新导出。

stage-web.py 只复制发布白名单和教材目录，不打包临时文件、测试代码、iOS 工程或构建目录。产物在 app/build/outputs/apk/{standard,codex}/release/。

发布前使用自己的持久发布证书签名，密码通过私密文件读取：

~~~sh
python3 release-apks.py --lite --flavor standard --sdk "$ANDROID_HOME" \
  --keystore /private/path/release.p12 --pass-file /private/path/release.pass \
  --output /private/path/release-output
python3 verify-apks.py --lite --flavor standard --sdk "$ANDROID_HOME" --packages /private/path/release-output
~~~

两个版本需使用同一发布证书；请在仓库外妥善保存证书和密码，以便后续覆盖升级。

## 运行检查

~~~sh
./gradlew assembleStandardDebugAndroidTest
~~~

RuntimeProbe 在实际安装的 App 内检查图片转换、不完整 CLI 事件拒绝逻辑，以及导出快照恢复、重复恢复、取消和写入失败，再通过 adb reverse 的一次性本地通道接收检查脚本，执行真实 WebView / 原生桥接。运行正式 APK 时，测试 APK 也需使用同一证书签名。测试脚本和服务商密钥不进入 APK、命令参数或公开附件。

导出生命周期回归：打开系统保存界面后执行 `adb shell am kill cn.gaokao.math`，确认原进程退出，再点击保存；检查导出文件非空、JSON 有效、学习记录完整，并确认页面提示成功。不要用 `force-stop` 代替后台进程回收。

计划回归：将一篇讲义设为「明天再学」，次日标记已读，第三日确认不再作为未完成项进入计划；旧版遗留的已完成顺延和缓存计划也应自动清理。对应业务测试可在仓库根目录运行 `node --test math-app/tests/progress.test.cjs`。

公开发布的验证范围与分发说明见 [0.5.0 发布记录](../../docs/发布-0.5.0.md)。

## 2026-12-04 几何实验室发布

本次新增线面角、二面角、异面直线角三个离线三维教学模板。四科共八个 APK 见 `suite-2026.12.04-geometry`，范围与验证见 [统一发布说明](../../../docs/发布-2026-12-04-几何实验室.md)。

## 2026-12-04 前一版发布

本版已加入方法知识树、学习图、19 题模拟卷与助教出卷/参考评分。长 SSE 响应支持至 32 MiB，普通 JSON 限 4 MiB。

八个学科/版本 APK 统一见 `suite-2026.12.04`；详细更新和验证范围见仓库根目录 `docs/发布-2026-12-04-全学科.md`。
