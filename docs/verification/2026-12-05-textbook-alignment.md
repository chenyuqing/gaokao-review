# 自备复习书目录对齐与内容修订验证

日期：2026年12月5日。范围：数学、物理、化学、生物、语文、英语、高考单词七款应用的课程内容与目录入口。本轮修改源码和离线资源，没有发布 Release、构建新的安装包或安装 iPhone。

本文件保留首轮验收时的内容数量与测试记录。同日继续新增的7个独立专题及当前数量见 [专题扩展验证](2026-12-05-textbook-expansion.md)；下文“尚未拆成专讲”的球切接、双星与生态工程已在续轮处理。

## 资料与内容范围

逐页检查了 `contents-textbook/` 的34张照片，包括六科复习书封面、封底和目录。倒置照片经旋转核对；OCR只作为查找辅助。照片是目录资料，不包含整本教材正文、完整题库或英语另册词表。

目录共整理477条主题：数学106、物理77、化学61、生物66、语文34、英语133。主题包括合并后的讲次、微专题、篇目与写作索引，不等同于477节已完成的专讲。每条记录书中页码、对应照片及应用内相关课程。目录原始结构、修改位置和内容边界见 [修订说明](../textbook/README.md)。

| 应用 | 实际内容修订 |
|---|---|
| 高考数学 | 35→40个方法、82→92道检验，补切线、二项式、全概率、空间体积比例及正态分布；新复习书页码与旧PDF页码分开 |
| 高考物理 | 32→39个方法、64→78道检验，补平衡、弹簧、电磁振荡、传感器、电源内阻实验、多用电表、原子能级；7个新方法均有公式、单位和适用条件 |
| 高考化学 | 219→229张复习卡，补实验、配位、电解、滴定及溶度积等内容；新卡显示复习书页码，不附虚构PPT来源 |
| 高考生物 | 36→48节、181→229个概念、72→96道检验，补分裂、代谢因素、遗传、调节与工程；明确胞质分裂和核分裂的区别 |
| 高考语文 | 32→35节、96→105个概念、64→70道检验，补戏剧、逻辑、散文方法，按照片关联五册篇目 |
| 高考英语 | 4→20个语法专题，新增16道练习；语法切换标签显示专题名称 |
| 高考单词 | 增加七册36单元主题索引；现有词库分组改称“练习组”，不冒充教材单元词表 |

## 自动验证

- 七应用相关回归：**190项通过，0失败**，日志 [final-tests.tap](2026-12-05-textbook-alignment/final-tests.tap)。
- 最终生物“胞质分裂”定义修订及重新编译后，重跑相关 **53项，全部通过**：[biology-final-tests.tap](2026-12-05-textbook-alignment/biology-final-tests.tap)。
- 旧题答案位置、选项、题目版本使用修订前摘要作对比，防止已有作答记录被改判。
- 目录链接均指向存在的课程，照片引用与页码格式经过检查。目录操作不写掌握记录，进入练习沿用原有记录逻辑。
- 新增诊断题检查答案与依据的双重提交；新增数学题做独立计算验算；公式严格TeX渲染检查通过。
- 生物、语文合计83个方法节点通过课程关系与评估数据检查。该检查证明结构有效，不代表已完整覆盖整本书。
- 136个应用根目录JavaScript文件语法检查及 `git diff --check` 通过。
- 七应用均加载共用目录资源；六款有Service Worker的应用包含目录资源。化学原生壳按整个互动复习目录打包。
- 数学固定的iOS和Android资源清单已加入目录文件；Android实际预备了3283个资源，复制结果与当前源码核对一致。这一步不等同于APK构建或设备安装。

完整测试命令：

```sh
node --test --test-reporter=tap \
  tests/textbook-alignment.test.cjs tests/biology-chinese-lifecycle.test.cjs \
  math-app/tests/learning.test.cjs math-app/tests/sw.test.cjs math-app/tests/content.test.cjs \
  physics-app/tests/progress.test.cjs physics-app/tests/presentation.test.cjs \
  biology-app/tests/foundations.test.cjs biology-app/tests/progress.test.cjs \
  chinese-app/tests/learning.test.cjs \
  english-app/tests/progress.test.cjs english-app/tests/offline.test.cjs \
  english-vocab-app/tests/model.test.cjs english-vocab-app/tests/offline.test.cjs \
  chemistry-app/tests/retrieval.test.cjs
node tools/check-curricula.cjs
```

## 实际浏览器交互与画面

使用本地独立测试地址，最终截图为390×844 CSS像素。截图均实际查看；不能以此代替iPhone原生触摸、键盘和安装验证。开发期间更新Service Worker后重新加载，确认最终内容已生效。

| 应用 | 实际走通的路径与结果 | 画面 |
|---|---|---|
| 数学 | 知识→目录搜索“二项式”→新题；重新加载后目录可用，公式无错误、无横向溢出 | [二项式](2026-12-05-textbook-alignment/math-binomial.png) |
| 物理 | 目录“电磁振荡”→基础题→同时选择答案和依据→提交；判定独立正确并安排隔天复测；展开公式及符号单位正常 | [LC公式](2026-12-05-textbook-alignment/physics-lc-formulas.png) |
| 化学 | 考点专题→目录“配合物”→配位数卡→查看答案→自评→下一张；来源显示第164页，不冒充教材原文 | [配位数](2026-12-05-textbook-alignment/chemistry-coordination.png) |
| 生物 | 目录“第14讲”→有丝分裂概念→盖住讲解→输入回忆→核对要点→自评；记录为阅读后巩固并安排隔天复习，没有增加独立验证 | [目录](2026-12-05-textbook-alignment/biology-directory.png)、[概念](2026-12-05-textbook-alignment/biology-lesson.png) |
| 语文 | 目录“雷雨”→戏剧讲解；概念、例子显示正常 | [戏剧](2026-12-05-textbook-alignment/chinese-drama.png) |
| 英语 | 学习→目录“主谓一致”→规则与练习；选择is并提交得到正确反馈，阅读过规则的练习保留提示标记 | [语法](2026-12-05-textbook-alignment/english-grammar.png) |
| 单词 | 词库→目录“Teenage Life”；提示未提供教材词表，无虚构学习链接 | [单元索引](2026-12-05-textbook-alignment/vocab-directory.png) |

本轮浏览器抽查发现并修复：化学新增卡没有旧教学专题映射，答案页曾直接读取 `unitsByCard.get(id).topic`，产生异常，按钮表现为无响应。现在仅在存在对应专题时显示旧真题扩展链接；229张卡的答案渲染均有回归覆盖，新卡答案、来源、自评和继续学习已实际走通。

## 未完成整书覆盖的部分

- 部分目录项连接的是相关基础方法，例如球切接、天体双星、生态工程，尚未拆成完整独立专讲。界面明确标示“相关讲解与训练”，不标为整讲已收录或已掌握。
- 英语36个主题没有另册词表，语文没有照片未列出的完整必背清单；未据此编造内容。
- 本轮没有逐字审核全部既有正文，也没有把这些复习书目录当作2027官方考试大纲。
- 没有进行新版原生安装或真机验收。当前已交付的是源码修订、资源打包清单和上述验证证据。

后续发布状态：本文记录的源码内容已纳入[七款普通版发布与手机升级](../发布-2026-12-05-教材目录与专题扩展.md)；原有验证范围和当时计数保留。
