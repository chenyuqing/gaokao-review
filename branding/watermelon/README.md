# 高考系列西瓜图标

由用户提供的 `reference.jpg` 锁定西瓜角色，使用 Illo 的参考图流程分别生成化学、数学图标。原始输出为 1254 × 1254；交付图标为不透明的 1024 × 1024 PNG。

- 化学：`../../chemistry-app/assets/icons/gaokao-chemistry-1024.png`，奶油背景，西瓜抱青蓝色烧瓶，文字「高考化学」。已应用到 iOS、Android。
- 数学：`../../math-app/assets/icons/gaokao-math-1024.png`，浅蓝背景，西瓜抱黄色三角尺，文字「高考数学」。供后续数学应用使用。

提示词保存在 `prompts/`；数学生成额外引用了化学成图，以保持角色与笔触一致。`manifest.jsonl` 保存生成来源。`export_icons.py` 使用 Pillow 离线缩放图标，并为 Android 自适应图标预留圆形蒙版安全区。
