#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "${1:-}" != "--skip-build" ]]; then
  scripts/build-app.sh release
fi

app_path="${2:-$PWD/dist/西瓜活页.app}"
version=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app_path/Contents/Info.plist")
arch=$(lipo -archs "$app_path/Contents/MacOS/LivebookStudio")
codesign --verify --deep --strict "$app_path"

image_path="$PWD/dist/XiguaLivebook-${version}-macOS-${arch// /-}.dmg"
staging=$(mktemp -d "$PWD/.build/dmg-staging.XXXXXX")
trap 'rm -rf "$staging"' EXIT

ditto "$app_path" "$staging/西瓜活页.app"
ln -s /Applications "$staging/Applications"
cat > "$staging/安装说明.txt" <<'NOTE'
西瓜活页 · 全学科交互立体课本（macOS 版）

安装方法
1. 将「西瓜活页.app」拖入右侧「Applications（应用程序）」文件夹。
2. 首次打开若遇系统提示未签名开发者，可在「系统设置 -> 隐私与安全性」中点击仍要打开，或在应用程序中右键「打开」。
3. 课本数据、模型端点和学习进度保存在 ~/Library/Application Support/XiguaLivebook/，更新覆盖应用不会丢失资料。

内置示例与全学科导入
1. 在书架选择统编版《语文 一年级上册》，可查全册目录和原页，体验第六单元 3D 动画、点读、识字、书写和 8 种语文游戏。外研版《英语 七年级上册》也提供 3D 课堂。内置课本仅供个人学习使用。
2. 点击顶部「导入 PDF 制作活页」或直接把任意 PDF 课本拖入窗口，支持语文、数学、英语、物理、化学、生物、历史、政治、地理九大学科。
3. 文字版与扫描版 PDF 均支持自动提取目录、页面图像与文字坐标（扫描页自动启用 macOS Vision OCR）。

接入 LLM 模型端点
1. 点击顶部「配置模型端点」，支持 OpenAI Chat Completions (/chat/completions) 与 Responses API (/responses)。
2. 可使用快捷模板配置 OpenAI、DeepSeek、本地 Ollama (127.0.0.1:11434/v1) 或 LM Studio，点击「拉取 /models」自动获取可用模型并测试连通性。
3. 若暂时离线，可勾选「仅离线快速导读」，本地秒级提取原页图文与语音点读。
NOTE

hdiutil create -ov -format UDZO -fs HFS+ -volname "西瓜活页 ${version}" -srcfolder "$staging" "$image_path"
hdiutil verify "$image_path"
shasum -a 256 "$image_path" > "$image_path.sha256"
printf 'Built %s\n' "$image_path"
