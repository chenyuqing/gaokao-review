# 高考生物

西瓜高考的独立生物应用，面向2027届广东备考。首页采用天空蓝、浅青、暖金与奶油色；中央凸出助教入口，与其他学科一致。

**iOS 0.4.0（构建10）**已于2026-12-07覆盖安装至iPhone 12并成功启动，真机测试通过。首页或知识树进入“知识点与学习图”：22张学习图、168处节点导读，联通原有课程、例题与迁移题，保留原学习记录。[iOS更新与验证记录](docs/2026-12-06-iOS知识点与学习图优化.md)。Android普通版现为**0.4.0（构建10）**，已同步上述知识点、学习图与例题联动，专用模拟器覆盖升级及记录保留检查通过。[Android发布与验证记录](../docs/发布-2026-12-07-理科学习图与知识点.md)。

以下内容已纳入本次手机版本；最新补充生态工程、光呼吸与C₃/C₄/CAM。[目录修订](../docs/textbook/README.md) · [专题验收](../docs/verification/2026-12-05-textbook-expansion.md)。

## 已实现

- 9组、50节基础讲解、238条概念定义与例子；首页直达，知识树可切换“概念入门／方法训练”，支持按术语搜索。
- 每节包含易混区别与回忆题。先保存自己的解释，再核对要点，自评后安排概念复习；与方法题进度分开，保留原学习记录。
- 50个方法节点与前置学习图，100道原创答案＋依据双层检验题。
- 基础与迁移分别保存草稿；先独立回忆，再反馈订正，隔天复测。1/3/7/14/30天为经验调度，并非个人遗忘概率。
- 8个实验表达任务，原稿、参考要点、订正稿和自评独立记录。改动订正稿后需重新核对；助教可以读取当前原稿与订正稿。
- 减数分裂连续动画：核膜、纺锤体、同源分离、姐妹分离及胞质分裂；可暂停、拖动、变速和切换中期I取向。模型为2n=4动物精母细胞，不演示交叉互换。
- 单/双位点配子组合、光合净总量与呼吸曲线；公式和字体随包离线提供。
- 两种助教人格，多端点对话模型组与生图组。切换入口在输入框上方，助教可按需自动配图，支持对话内放大和保存图片。

## 实际画面

截图为390×844浏览器运行画面，使用测试记录；不代表iPhone触摸验证。下方保留已发布版本的画面，其中36节点计数是旧版本；50节点及新增专题的截图见本轮专题验收。

| **今日学习** | **生物知识树** | **答案与依据双检验** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/home-sky.png"><img src="docs/screenshots/home-sky.png" alt="今日学习：从15分钟学习路线开始，优先安排到期复测与基础补强。" width="240"></a> | <a href="docs/screenshots/tree.png"><img src="docs/screenshots/tree.png" alt="生物知识树：9条主线连接36个方法节点，沿前置关系补齐理解。" width="240"></a> | <a href="docs/screenshots/practice.png"><img src="docs/screenshots/practice.png" alt="答案与依据双检验：先选结论，再说明依据；基础检验与迁移变式分别练习。" width="240"></a> |
| 从15分钟学习路线开始，优先安排到期复测与基础补强。 | 9条主线连接36个方法节点，沿前置关系补齐理解。 | 先选结论，再说明依据；基础检验与迁移变式分别练习。 |

| **连续减数分裂** | **光合与呼吸曲线** | **跨天复习与错因** |
|:---:|:---:|:---:|
| <a href="docs/screenshots/meiosis.png"><img src="docs/screenshots/meiosis.png" alt="连续减数分裂：观察同源与姐妹的分离，切换阶段并核对染色体和DNA计数。" width="240"></a> | <a href="docs/screenshots/photosynthesis.png"><img src="docs/screenshots/photosynthesis.png" alt="光合与呼吸曲线：拖动光强和呼吸参数，理解总光合、呼吸与净光合的关系。" width="240"></a> | <a href="docs/screenshots/review.png"><img src="docs/screenshots/review.png" alt="跨天复习与错因：订正后隔天独立回忆，根据实际表现调整后续复习间隔。" width="240"></a> |
| 观察同源与姐妹的分离，切换阶段并核对染色体和DNA计数。 | 拖动光强和呼吸参数，理解总光合、呼吸与净光合的关系。 | 订正后隔天独立回忆，根据实际表现调整后续复习间隔。 |

| **输入框旁切换模型** | **对话内生成学习图** |
|:---:|:---:|
| <a href="docs/screenshots/model-switch.png"><img src="docs/screenshots/model-switch.png" alt="输入框旁切换模型：独立选择对话组与生图组，下一次提问使用新配置。" width="240"></a> | <a href="docs/screenshots/image-reply-live.png"><img src="docs/screenshots/image-reply-live.png" alt="对话内生成学习图：真实云生图结果可放大和保存；截图记录手动生图验证。" width="240"></a> |
| 独立选择对话组与生图组，下一次提问使用新配置。 | 真实云生图结果可放大和保存；截图记录手动生图验证。 |

## 基本概念入口

首页点“从基本概念开始”，或在“知识树 → 概念入门”搜索术语。每节按“定义 → 例子 → 易混区别 → 自己解释”学习，再进入对应基础题或交互模型。助教会带入正在学习的概念和回忆原稿。

| 概念讲解 | 术语定位 | 回忆与复习 |
|:---:|:---:|:---:|
| <img src="docs/screenshots/concepts-cells.png" width="240" alt="细胞基本概念与章节目录"> | <img src="docs/screenshots/concepts-nucleus.png" width="240" alt="细胞核与核糖体的定义及例子"> | <img src="docs/screenshots/concepts-recall.png" width="240" alt="保存原稿后核对要点并安排复习"> |

以上为390×844浏览器实际操作截图。概念回忆属于自评，不会增加方法训练的“跨日验证”。[内容与验证记录](docs/foundations-0.1.2.md)。

## 运行与验证

在仓库根目录运行：

    python3 -m http.server 8089 --directory biology-app
    node --test biology-app/tests/*.test.cjs tests/*.test.cjs
    python3 biology-app/scripts/build-content.py
    python3 biology-app/scripts/build-offline.py

浏览器打开本地8089端口。测试学习记录可加参数 ?test=1，与正式学习记录隔离。原生工程见 [Android](mobile/android) 与 [iOS](mobile/ios)。Android普通版与Codex CLI版同包名同签名，可覆盖切换。

生图使用独立的 Images-compatible 端点。配置生图组后，助教在普通对话中自动判断是否需要图片，支持 Responses、Chat Completions 与 Codex CLI，不需要额外开关；手动「生成图片」入口仍保留。应用不设张数上限，多图逐张生成并显示。失败立即在对话中报错并停止余下图片，保留成功图片，不自动重试。请求中途切组不影响当前请求，下一次提问使用新组。网页版密钥只保留在页面会话，原生版本使用安全存储。聊天历史目前只在本次打开期间保留。

已用真实端点的 `image-2.6` 完成一次助教内生图：生成接口约44.8秒返回1536×1024图片，图片下载约1.5秒；对话显示、放大、关闭与保存均通过浏览器实测。[验证记录](docs/verification.md) · [实际生成图片](docs/screenshots/meiosis-generated-live.png)。

## 内容与验证边界

当前提供基础概念讲解与方法训练，不是完整教材、官方真题库或整套模拟卷。2027考试细目以当年正式文件为准。[知识树来源与范围](../curriculum/guangdong-2027/README.md)。减数分裂机制参照 OpenStax Biology 2e, 11.1 The Process of Meiosis；动画形态与时间作教学简化。

西瓜图标于2026-12-05通过 **Illo** 参考生图更新：角色操作显微镜，不拿西瓜片、不做进食动作，保持数学、化学等图标的绘本画风与四字标题。网页、iOS和Android资源已同步，新图标已随0.1.3安装到iPhone，Android两版安装包也已生成。首页插画仍保留原有品牌素材。[图标生成与安装记录](../branding/watermelon/icon-refresh-2026-12-05.md)。

当前源码图标已按用户要求将显微镜改为暖黄与象牙白，“高考生物”四字也改为黄色并加棕色细描边；该配色已随iOS 0.1.4（构建6）覆盖安装到iPhone并确认启动，已随0.2.0（构建8）加入本次普通版Release及iPhone升级。[新版预览与资源记录](../branding/watermelon/biology-icon-yellow-title-2026-12-05.md)。

手动云生图已验证成功；自动配图的普通回答、多图成功与中途失败已通过本地模拟流程测试。使用生图端点的同一密钥调用文字接口返回 HTTP 403，应用直接报错，真实文字模型到真实生图的完整链路尚未验证成功。iPhone触摸及原生图片分享尚未验证。[六科自动配图验证记录](../docs/verification/2026-12-05-auto-images.md)。

原创代码采用 [Apache License 2.0](../LICENSE)；第三方资源遵循各自的许可。

2026-12-05更新：助教对话页顶部直接显示「麻辣女教师／温雅男助教」，选择自动保存并同步头像，保留问题和设置草稿。[七款人格入口验收](../docs/verification/2026-12-05-tutor-persona-entry.md)。
