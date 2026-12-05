# 复习书专题扩展与续接验收

日期：2026年12月5日。接续[目录对齐首轮](2026-12-05-textbook-alignment.md)，完成上一段对话中已写入、尚未结束浏览器验收的7个独立专题。本轮交付为当前本地源码、文档、离线资源与验证证据；没有构建或发布新的APK，也没有安装iPhone。

## 内容与范围

| 应用 | 续补内容 | 当前源码总量 |
|---|---|---|
| 数学 | 球切接、柯西不等式、斐波那契递推；每节含基础题、迁移题、3步完整推导 | 43个方法、98道检验 |
| 物理 | 理想圆轨道双星、同平面两次点火变轨；每节含答案与依据双重检验、公式、单位和适用条件 | 41个方法、82道检验 |
| 生物 | 生态工程、光呼吸与C₃/C₄/CAM；新增9个概念，配回忆要点与基础/迁移题 | 50节讲解、238个概念、100道检验 |

数学斐波那契目录已改连独立递推课程。球切接只覆盖长方体外接球与正四面体内外接球，双星只讨论理想圆轨道；没有将这些专讲描述为所有切接、多星或整本教材覆盖。

共用目录增加“本条学习范围”，并纳入搜索。仍未形成专讲的同构构造、三余弦定理、阿氏圆、圆锥曲线第二定义、相对论、部分气体过程、浓硫酸、检查点调控、DNA粗提取及基因编辑等，在相关目录中写明边界。英语36个教材主题继续只作索引，未推定另册词表。

## 自动验证

- **367项通过，0失败，0跳过**：[测试日志](2026-12-05-textbook-expansion/regression-tests.txt)。
- 生物50节点、语文35节点共85节点通过课程依赖与评估结构检查。
- 136个应用根目录JavaScript文件通过语法检查；`git diff --check`通过。
- 旧题选项、答案位置、依据答案和版本与两轮修订前摘要比对，未改变已有作答的判分含义。
- 新数学题以长方体/正四面体坐标、单位圆参数、分式等号点和台阶走法枚举验算；双星同时验证两颗星的力方程，变轨比较验证圆轨道速率、周期与能量符号。
- 34张原始照片的文件大小与SHA-256均匹配来源清单。

执行命令：

```sh
node --test tests/*.test.cjs math-app/tests/*.test.cjs \
  physics-app/tests/*.test.cjs biology-app/tests/*.test.cjs \
  chinese-app/tests/*.test.cjs english-app/tests/*.test.cjs \
  english-vocab-app/tests/*.test.cjs chemistry-app/tests/*.test.cjs
node tools/check-curricula.cjs
git diff --check
```

## 浏览器实际操作

使用独立本地地址`127.0.0.1:8769`，物理和生物使用`?test=1`隔离记录；数学延续上一段对话在此测试地址中的记录。七个专题均从复习书目录搜索后进入，以真实点击提交，没有直接调用内部提交函数。截图为390×844 CSS像素，16张截图已作视觉检查；公式页面没有KaTeX错误，所查页面没有横向溢出。

| 专题 | 完成的操作与反馈 | 画面 |
|---|---|---|
| 球切接 | 基础题正确→完整推导→迁移题正确；看过方法后的迁移题标记有提示 | [推导](2026-12-05-textbook-expansion/math-sphere-contact-method.png) · [反馈](2026-12-05-textbook-expansion/math-sphere-contact-transfer.png) |
| 柯西不等式 | 单位圆最值题正确→推导和等号点→分式迁移题正确 | [推导](2026-12-05-textbook-expansion/math-cauchy-method.png) · [反馈](2026-12-05-textbook-expansion/math-cauchy-transfer.png) |
| 斐波那契 | 第7项题正确→递推与初值→5级台阶迁移题正确 | [推导](2026-12-05-textbook-expansion/math-fibonacci-method.png) · [反馈](2026-12-05-textbook-expansion/math-fibonacci-transfer.png) |
| 双星 | 只选答案时阻止提交；补齐依据后通过；查看公式后迁移题标记订正 | [基础题](2026-12-05-textbook-expansion/physics-binary-stars-basic.png) · [公式](2026-12-05-textbook-expansion/physics-binary-stars-formulas.png) |
| 卫星变轨 | 只选答案时阻止提交；补齐依据后通过；查看公式后迁移题标记订正 | [基础题](2026-12-05-textbook-expansion/physics-orbit-transfer-basic.png) · [公式](2026-12-05-textbook-expansion/physics-orbit-transfer-formulas.png) |
| 生态工程 | 5概念→盖住讲解→输入原稿→参考要点→自评安排隔天回忆；基础及迁移题通过 | [概念](2026-12-05-textbook-expansion/biology-ecological-engineering-lesson.png) · [回忆](2026-12-05-textbook-expansion/biology-ecological-engineering-recall.png) · [迁移](2026-12-05-textbook-expansion/biology-ecological-engineering-transfer.png) |
| 光呼吸与碳固定途径 | 4概念→回忆→参考与自评；基础及迁移题通过，读后作答记为巩固/订正 | [概念](2026-12-05-textbook-expansion/biology-photorespiration-pathways-lesson.png) · [回忆](2026-12-05-textbook-expansion/biology-photorespiration-pathways-recall.png) · [迁移](2026-12-05-textbook-expansion/biology-photorespiration-pathways-transfer.png) |

此前自动点击卡在数学提交按钮：按钮中心与固定底栏重叠。将页面正常滚动、使按钮位于可点击区域后，提交与反馈正常。本轮没有改写产品点击行为；该检查不等于原生手机触摸验收。

物理截图中的“请同时选择答案与判断依据”短暂提示，来自故意缺少依据的负向检查；随后补齐依据已成功提交，截图上绿色结果是最终作答反馈。

操作结果：[数学](2026-12-05-textbook-expansion/math-browser.json) · [物理](2026-12-05-textbook-expansion/physics-browser.json) · [生物](2026-12-05-textbook-expansion/biology-browser.json) · [截图总览](2026-12-05-textbook-expansion/browser-contact-sheet.jpg)。浏览器验收未调用在线助教或生图服务。

## 离线与原生资源

浏览器启用离线网络后分别重新加载数学、物理、生物，三者仍加载当前43/41/50节点、教材目录与页面，且由Service Worker控制。[断网结果](2026-12-05-textbook-expansion/offline-browser.json)。完成检查后已恢复在线网络并关闭本轮浏览器空间。

数学Android暂存目录中的课程、学习UI与目录资源逐文件匹配当前源码。物理重新暂存94项资源，生物101项；这两科的入口、课程和目录文件也与源码匹配。暂存是打包前检查，不代表APK或iOS构建、安装已完成。

源码摘要、截图摘要与测试范围见[验收清单](2026-12-05-textbook-expansion/manifest.json)。README与各科文档已区分当前源码和已发布安装包；首轮验证文档保留原始计数，并链接本次续轮结果。

后续发布状态：本文记录的源码内容已纳入[七款普通版发布与手机升级](../发布-2026-12-05-教材目录与专题扩展.md)；原有验证范围和当时计数保留。
