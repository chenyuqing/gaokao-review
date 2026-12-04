# 高考生物

西瓜高考的独立生物应用，面向2027届广东备考。首页采用天空蓝、浅青、暖金与奶油色；中央凸出助教入口，与其他学科一致。

当前Android版本 **0.1.1（构建2）**，提供普通版与Codex CLI版。[六科统一发布说明](../docs/发布-2026-12-05-生物与助教生图.md)。

## 已实现

- 9组、36个方法节点与前置学习图，72道原创答案＋依据双层检验题。
- 基础与迁移分别保存草稿；先独立回忆，再反馈订正，隔天复测。1/3/7/14/30天为经验调度，并非个人遗忘概率。
- 8个实验表达任务，原稿、参考要点、订正稿和自评独立记录。改动订正稿后需重新核对；助教可以读取当前原稿与订正稿。
- 减数分裂连续动画：核膜、纺锤体、同源分离、姐妹分离及胞质分裂；可暂停、拖动、变速和切换中期I取向。模型为2n=4动物精母细胞，不演示交叉互换。
- 单/双位点配子组合、光合净总量与呼吸曲线；公式和字体随包离线提供。
- 两种助教人格，多端点对话模型组与生图组。切换入口在输入框上方，助教可按需自动配图，支持对话内放大和保存图片。

## 实际画面

截图为390×844浏览器运行画面，使用测试记录；不代表iPhone触摸验证。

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

首版是方法训练，不是完整题库、官方真题或整套模拟卷。2027考试细目以当年正式文件为准。[知识树来源与范围](../curriculum/guangdong-2027/README.md)。减数分裂机制参照 OpenStax Biology 2e, 11.1 The Process of Meiosis；动画形态与时间作教学简化。

西瓜图标与首页插画是对仓库既有品牌参考的本地改编，本轮未成功生成新的AI品牌插画。手动云生图已验证成功；自动配图的普通回答、多图成功与中途失败已通过本地模拟流程测试。使用生图端点的同一密钥调用文字接口返回 HTTP 403，应用直接报错，真实文字模型到真实生图的完整链路尚未验证成功。iPhone触摸及原生图片分享尚未验证。[六科自动配图验证记录](../docs/verification/2026-12-05-auto-images.md)。

原创代码采用 [Apache License 2.0](../LICENSE)；第三方资源遵循各自的许可。
