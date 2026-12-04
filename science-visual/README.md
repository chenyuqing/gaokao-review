# 理科场景渲染基础

首个接入应用是高考数学。`renderer.mjs` 使用 Three.js 0.187.0 与 OrbitControls，接收应用已经校验和计算的点、线、面、角及教学步骤。模型输出不会进入此文件执行。

```sh
npm ci --prefix science-visual
node science-visual/build.mjs
```

固定 esbuild 0.28.2，锁文件记录依赖完整性。构建输出为 `math-app/vendor/science-visual/science-3d.js`，同时复制 Three.js 的 MIT 许可。运行时无需 npm、CDN、ESM 导入或网络；iOS 自定义资源协议和 Android assets 均加载同一个 IIFE 文件。

数学侧的职责：

- `math-app/visual-model.js`：严格的场景协议、合法参数、几何计算、教学文案和状态正规化，可直接在 Node 中验证。
- `math-app/visual-ui.js`：预测、步骤、保存、受约束的助教变式、取消与超时、SVG 降级和学习记录连接。
- `math-app/visual.css`：沿用原应用主题；滑杆靠近模型，正视时单独突出辅助面。

渲染器按需绘制。拖动/缩放由 OrbitControls 处理，异面直线的平移使用 500ms 插值；减少动态效果偏好会跳过插值。离屏和后台停止绘制，离开页面释放观察器、监听器、几何体、材质及 WebGL 上下文。`webglcontextlost` 或无法创建渲染器时，UI 用同一组计算结果绘制 SVG。

模板仅包括正四棱锥线面角、带明确半平面的二面角、可平移的异面直线角。化学/物理模板尚未接入，也没有任意题目几何求解器。

验收与已知范围见 `docs/2026-12-04-几何实验室实现与验证.md`。
