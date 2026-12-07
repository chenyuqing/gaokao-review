# 高考单词

独立的背词 App，名称「高考单词」。本轮 Android 普通修复版为 **0.5.1（构建14）**。修复易错词、生词本练习范围、重看助教内容的提示记录，以及后台生图覆盖模型设置草稿的问题。学习记录、模型配置和应用标识与综合「高考英语」分别保存。

[0.5.1 安卓下载与验证范围](https://github.com/chenyuqing/gaokao-review/releases/tag/xigua-2026.12.07-chinese-vocab)。

## 功能

- 3,677 个高考标签词条、74 个学习单元，全部配有本地英式合成发音。
- 每日 10 / 20 / 30 / 50 个新词；先回忆、再揭晓、自评后安排复习。
- 搜索、分级筛选、生词本、易错词、词形和个人笔记。
- 听音辨义与拼写练习，每组最多 10 词；普通练习优先已学词，生词本包含未学收藏词，易错词专项覆盖列表中的遗忘词与错误词。
- 保存当前学习组、最近 7 天统计、JSON 备份与合并导入。
- 词汇助教带入当前单词、释义、词形、学习状态和笔记，支持搭配、例句、近义词辨析与记忆方法。
- 在「助教 → 模型设置」选择女教师或男助教，底部头像即时同步。支持 Responses / Chat Completions，含 CLI 的原生版本额外支持 Codex CLI。

复习间隔：记住了依次为 1、3、7、15、30、60 天；有印象退一级并在 1 天后复习；没记住重置阶段，10 分钟后再见。听辨和拼写分别记录并安排复习：答错10分钟后订正，随后独立延迟复测；同日正确、听过拼写提示或近期看过答案不会增长延迟复测次数。听辨正确不清除拼写待补强。卡片自评间隔保留，双项已复测要求两个维度分别有两次间隔至少24小时的独立成功，未测能力显示待检验。旧日志迁移时保留原记录，不补造独立性。

## 本地运行

在仓库根目录执行：

```sh
python3 math-app/scripts/serve.py --port 8802 --directory english-vocab-app
```

打开 `http://127.0.0.1:8802/`。网页首次使用需等待「我的 → 检查离线状态」显示词库与全部发音已保存；之后可断网背词、听音和拼写。原生应用直接使用随包资源。助教问答需要连接所配置的模型服务。

网页密钥只保存在当前页面会话内；iOS 使用 Keychain，Android 使用 Keystore 加密保存。导出学习记录不包含模型密钥。

## 词库与发音来源

词条取自 ECDICT 的精确 `gk` 标签，固定提交 `39cfb9672c0906b63569e0453c2e6abfb9ab182a`，保留 MIT 许可及源 CSV 哈希。它是词典分类词表，**不是广东省官方完整考纲**。简明释义中有 27 个常见功能词作了原创修正，其余沿用源词典；词条内容仍需持续校订。推荐顺序参考 BNC 词频，不是高考真题出现频次。

发音由 macOS Daniel 合成，全部 3,677 段约 21.2 MB；不是词典真人录音。多音词、缩写及专有名词可能存在读音差异。

- [固定来源信息](data/source.json)
- [ECDICT 许可](licenses/ECDICT-MIT.txt)
- [实施与验证记录](docs/实施-0.1.0.md)

## 构建与检查

```sh
node --test english-vocab-app/tests/*.test.cjs
python3 english-vocab-app/scripts/build-offline.py
```

修改网页、音频或 Service Worker 模板后重新生成离线清单。缓存版本包含所有资源及模板的内容哈希。原生包由同一份网页源码生成，构建时不复制测试、文档或开发配置。

重建词库需准备固定版本的 `ecdict.csv`、`LICENSE` 和含来源信息的 `source.json`：

```sh
python3 english-vocab-app/scripts/build-words.py /absolute/path/to/source-directory
python3 english-vocab-app/scripts/build-audio.py
python3 english-vocab-app/scripts/build-offline.py
```

音频脚本需要 macOS Daniel 声音及 ffmpeg，可跳过已经生成的文件。

[iOS 工程与构建说明](mobile/ios/README.md) · [Android 普通版与 CLI 版](mobile/android/README.md)

历史0.1.0发布完成 Android 双版本签名、包内资源与 CLI 哈希校验，iOS 首版 0.1.0（1）已安装到配对 iPhone 12 并成功启动；后续 iOS 构建及验证见 iOS 工程说明。真实服务商问答和原生 CLI 推理尚未在这个独立 App 中验收。详见[发布记录](docs/发布-0.1.0.md)。

2026-12-05更新：助教对话页顶部直接显示「麻辣女教师／温雅男助教」，选择自动保存并同步头像，保留问题和设置草稿。[七款人格入口验收](../docs/verification/2026-12-05-tutor-persona-entry.md)。
