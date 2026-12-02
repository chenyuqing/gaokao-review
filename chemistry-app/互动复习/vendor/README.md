# 助教离线渲染依赖

本目录直接打包到网页、Android assets 和 iOS 应用资源中。运行时不访问 CDN，也不需要 npm。

- markdown-it 15.0.3：官方 npm 包中的 `dist/browser/markdown-it.umd.min.js`。
- KaTeX 0.19.1：官方 npm 包中的 `dist/katex.min.js`、`dist/katex.min.css`、`dist/contrib/mhchem.min.js` 和全部 `dist/fonts/`。
- 来源仓库：`https://github.com/markdown-it/markdown-it`、`https://github.com/KaTeX/KaTeX`。
- 每个目录保留包内 LICENSE；`versions.json` 记录 npm 发布包版本和完整性校验值。浏览器脚本、样式及字体未经修改。

更新时下载固定版本，核验 npm 的 integrity，替换对应资源和许可证，并同步 `index.html` 与 `tests/tutor-render.cjs` 中的路径。运行 `node --test chemistry-app/tests/tutor*.cjs` 后，用手机宽度检查公式、表格和媒体；iOS 本地资源处理器必须允许字体 MIME 类型。
