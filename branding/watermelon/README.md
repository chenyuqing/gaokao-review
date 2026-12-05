# 西瓜高考 · 品牌与视觉

**品牌名：西瓜高考 · XIGUA / GAOKAO**

**主张：把难题拆开，把知识学透。**

**学习节奏：先理解，再练习，隔天再想起。**

「西瓜高考」是系列名。各应用使用「高考数学」「高考化学」「高考物理」「高考英语」「高考单词」「高考生物」「高考语文」，保持四字、便于辨认。

![西瓜高考横幅](assets/xigua-gaokao-banner.png)

## 一个角色，七种学习身份

沿用用户参考图中的圆润西瓜角色：绿色条纹、头顶卷藤、大眼睛和友好表情。更换手持道具和背景来区分应用，不给每科重新发明角色。

| 应用 | 角色道具 / 背景 | 当前图标 |
|---|---|---|
| 高考数学 | 黄色三角尺 / 浅蓝 | [1024px PNG](../../math-app/assets/icons/gaokao-math-1024.png) |
| 高考化学 | 青蓝色烧瓶 / 奶油黄 | [1024px PNG](../../chemistry-app/assets/icons/gaokao-chemistry-1024.png) |
| 高考物理 | 红白磁铁 / 浅薄荷 | [1024px PNG](../../physics-app/assets/icons/physics-1024.png) |
| 高考英语 | 英语读本 / 浅桃色 | [1024px PNG](../../english-app/assets/icons/english-1024.png) |
| 高考单词 | ABC 卡片 / 浅绿 | [1024px PNG](../../english-vocab-app/assets/icons/icon-1024.png) |
| 高考生物 | 暖黄与象牙白显微镜、黄色标题 / 浅叶绿 | [1024px PNG](../../biology-app/assets/icons/biology-1024.png) |
| 高考语文 | 书本与毛笔 / 浅宣纸桃色 | [1024px PNG](../../chinese-app/assets/icons/chinese-1024.png) |

上述图标已接入各自应用工程。历史参考图、角色说明与 Illo 提示词位于 `reference.jpg`、`character.md` 和 `prompts/`。现有首页横幅保留最初的五个图标。

2026-12-05重新使用 **Illo** 生成生物与语文图标，以用户西瓜设定图中右上方空手形态锁定角色，再以数学、化学图标锁定画风和文字布局。两枚均不含西瓜片和进食动作；普通版与CLI版共用同科图标。详见[本轮图标记录](icon-refresh-2026-12-05.md)。

同日根据用户指定配色，再用Illo参考编辑生物图标：显微镜改为暖黄与象牙白，“高考生物”四字也改为黄色并加棕色细描边。当前资源和导出脚本已切换至黄色版；黄色版已随iOS 0.1.4（构建6）安装到iPhone，当前0.2.0（构建8）普通版Release与iPhone升级均已包含黄色配色。[配色更新记录](biology-icon-yellow-title-2026-12-05.md)。

## 首页视觉

| 色彩 | 值 | 用途 |
|---|---|---|
| 深瓜绿 | `#174B38` | 品牌名、主要文字 |
| 西瓜绿 | `#2E7052` | 识别线与强调 |
| 瓜瓤红 | `#E56E60` | 少量点缀 |
| 米白 | `#F6F7ED` | 品牌横幅底色 |
| 浅叶绿 | `#E4EDDA` | 学习节奏标签 |

首页先说明产品能帮助用户做什么，再提供五科下载、使用步骤与实际截图。构建命令和验证细节放在文档中。文案表达具体学习动作，不承诺提分，也不把内容预览写成完整题库。

图标保持原始比例，保留中文应用名。新素材沿用卷藤、条纹、脸型与道具规则。普通版与 CLI 版共用同一学科图标，以下载名称区分功能。

## 资源维护

`assets/xigua-gaokao-banner.png` 是仓库首页横幅，1600 × 640。可在装有 Pillow 的 macOS 上重新生成：

```sh
python3 branding/watermelon/render_readme_banner.py
```

脚本使用系统中文字体与已批准的图标，不调用生图接口。五科角色保持一致，标题和文案采用可重复生成的文字排版。

`export_icons.py` 保留原化学 / 数学图标导出流程；运行会重新导出对应应用资源，应只在更新图标时使用。英语和单词各自工程保留其当前图标资源。

生物与语文分别运行 `python3 biology-app/scripts/export-brand-icon.py`、`python3 chinese-app/scripts/export-brand-icon.py`，从本次生成原图导出网页、iOS与Android各尺寸；随后运行各科 `scripts/build-offline.py` 更新离线缓存。导出脚本不再裁切旧参考图并叠加徽章。
