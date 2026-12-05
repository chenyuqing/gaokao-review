# 高考语文 · 西瓜高考

**先读懂，再作答，把每个判断写出依据。** 独立的语文学习 App，版本 **0.2.0（build 5）**。面向2027广东备考，采用纸色、墨绿与朱红界面，中央半圆助教入口与西瓜系列保持一致。

## 学习内容

| 模块 | 学什么、怎么练 |
|---|---|
| 信息阅读 | 观点、论据、论证，限定词核对，推断边界与多材料比较 |
| 文学阅读 | 叙述者与视角，人物细节，情节结构及语言效果 |
| 文言阅读 | 实词虚词、句法省略、断句与翻译 |
| 古诗鉴赏 | 意象意境、抒情主体、情感变化、写法与比较 |
| 背诵默写 | 先理解后提取，字形辨析，情境定位与跨篇复习 |
| 语言运用 | 选词搭配、病句、衔接、概括与得体表达 |
| 作文论证 | 审题立意，证据与推理，回应反方，修改迁移 |
| 整本书与综合阅读 | 人物关系、文本引证、信息来源与专题探究 |

当前版本有 **35节讲解、105条定义与例子、70道原创双层选择题、20组古诗文默写片段、10项开放读写任务**。每个方法节点都能先学习基本概念，再做基础题和迁移题；前置关系用于提示补强，不限制自由学习。教材目录和新增的戏剧、逻辑、散文专题已纳入本次普通版APK与iPhone升级，详见[目录修订与验证](../docs/textbook/README.md)。

## 应用画面

以下为390px浏览器真实操作截图，使用隔离测试记录。

| 首页 | 基本概念 | 方法检验 |
|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="240" alt="纸色朱红首页和默写练笔入口"> | <img src="docs/screenshots/concepts.png" width="240" alt="论点论据论证的定义与例子"> | <img src="docs/screenshots/practice.png" width="240" alt="答案与依据同时检验并说明错因"> |

| 默写核对 | 限时练笔 | 间隔复习 |
|:---:|:---:|:---:|
| <img src="docs/screenshots/recitation.png" width="240" alt="默写错字契与锲的逐字提示"> | <img src="docs/screenshots/writing.png" width="240" alt="作文任务与计时原稿"> | <img src="docs/screenshots/review.png" width="240" alt="默写概念和方法分开安排复习"> |

助教会带入当前题目、概念或写作原稿与订正稿；两种人格、多个对话端点和独立生图模型组保留，切换入口在对话输入框附近。

<img src="docs/screenshots/tutor.png" width="320" alt="语文助教与独立模型组入口">

## 关键流程

- **概念回忆**：盖住讲解，用自己的话解释，再核对、自评。阅读不直接记为掌握。
- **方法练习**：答案和判断依据都正确才通过；基础题与迁移题分别保存草稿。看过提示的作答记为订正，跨天独立通过不同变式后才标记跨日验证。
- **默写**：20组精选公有领域片段，注明作品、作者和必要异文说明。忽略标点空白，检查汉字增删错漏。结果不能代替学校指定教材版本与篇目要求。
- **读写**：10项短答、翻译、赏析、提纲和论证段任务；可选5/10/20分钟，刷新后按原截止时间继续。先保存原稿，再显示参考。新一轮会归档原稿与订正稿，可重新查看。
- **间隔复习**：答错约10分钟后订正，独立答对后按1/3/7/14/30天逐步调整。概念自评、方法客观题与默写各自记账，不相互冒充掌握。
- **助教**：麻辣一针见血女教师／温雅耐心男助教；人格头像同步。支持Responses、Chat Completions和原生Codex CLI，按需自动生图，不设张数上限，失败直接报错。
- **离线与隐私**：课程和字体随包离线使用，模型调用需联网。学习记录只在本机，支持备份导入导出；密钥不进学习备份。网页密钥仅保留在本次页面会话，原生使用安全存储。

## 开发与构建

```sh
python3 chinese-app/scripts/build-content.py
python3 chinese-app/scripts/build-offline.py
node --test chinese-app/tests/*.test.cjs tests/*.test.cjs
python3 -m http.server 8094 --bind 127.0.0.1 --directory chinese-app
```

加 `?test=1` 使用隔离学习记录。内容源为 `foundations/core.json`、`data/practice.json`，结构来自 `../curriculum/guangdong-2027/chinese.json`；`content.js` 与 `sw.js` 为生成文件。

Android工程在 `mobile/android/`，使用SDK 35、JDK 17，可构建 `assembleStandardRelease` 和 `assembleCodexRelease`。包名均为 `cn.gaokao.chinese`，两版使用同一持久签名，可覆盖切换。签名入口为 `release-apks.py`，包及CLI哈希检查用 `verify-apks.py`。

iOS工程为 `mobile/ios/ChineseReview.xcodeproj`，scheme `ChineseReview`，最低iOS 17，bundle ID `cn.gaokao.chinese`。CLI复用仓库已固定的原生运行时；使用自己的开发团队签名。详见[开发指南](../docs/开发指南.md)。

## 内容与验证边界

这是**基础概念与方法训练首版**，不是完整教材、官方真题库或整套模拟卷。现代短材料为原创微型情境，古诗文原文注明作品。默写片段参考历史课标篇目结构精选，不宣称已核验2027广东全部必背清单；2025课标逐条映射和完整学科审校仍待完成。2026分值时长仅作历史参考，不自动当作2027已确定规则。

开放题展示参考要点并保留合理不同表达，不按关键词命中数自动给官方分数。复习间隔是经验规则，不是测量个人遗忘率。助教实际推理质量取决于配置的模型，应对照原文判断。

[首版功能验证记录](docs/verification/0.1.0.md) · [课程来源](../curriculum/guangdong-2027/sources.json)。历史0.1.2提供Android普通版与Codex CLI版，随七款应用合集发布；iPhone安装和启动结果见[当时发布与验证记录](../docs/发布-2026-12-05-语文与生物修复.md)。iPhone完整触摸操作尚未验证。

图标于2026-12-05通过 **Illo** 参考生图更新：西瓜角色拿书本、用毛笔书写，不拿西瓜片、不做进食动作，保持系列绘本画风与四字标题。网页、iOS和Android资源已同步，新图标已随0.1.1安装到iPhone，Android两版安装包也已生成；首版截图与验证记录对应0.1.0。[图标生成与安装记录](../branding/watermelon/icon-refresh-2026-12-05.md)。原创代码采用 [Apache License 2.0](../LICENSE)，第三方运行时、字体及库遵循各自许可。

当前发布与安装记录见[七款普通版Release](../docs/发布-2026-12-05-教材目录与专题扩展.md)；Codex CLI版APK暂缓发布。

2026-12-05更新：助教对话页顶部直接显示「麻辣女教师／温雅男助教」，选择自动保存并同步头像，保留问题和设置草稿。[七款人格入口验收](../docs/verification/2026-12-05-tutor-persona-entry.md)。
