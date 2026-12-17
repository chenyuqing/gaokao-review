#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "${1:-}" != "--skip-build" ]]; then scripts/build-app.sh release; fi
app_path="${2:-$PWD/dist/跃境.app}"
version=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app_path/Contents/Info.plist")
arch=$(lipo -archs "$app_path/Contents/MacOS/MoveQuest")
codesign --verify --deep --strict "$app_path"
image_path="$PWD/dist/MoveQuest-${version}-macOS-${arch// /-}.dmg"
staging=$(mktemp -d "$PWD/.build/dmg-staging.XXXXXX")
trap 'rm -rf "$staging"' EXIT
ditto "$app_path" "$staging/跃境.app"
ln -s /Applications "$staging/Applications"
cat > "$staging/安装说明.txt" <<'NOTE'
跃境 · MoveQuest

安装：将「跃境」拖到「Applications（应用程序）」文件夹，然后从应用程序打开。
更新：先退出旧版跃境，再拖入替换。活动记录保存在应用程序之外，更新会保留。

城市顺序：伊斯坦布尔（热身拉伸）、上海（超慢跑）、雅典（站姿有氧）、吉萨（弹力带）、伦敦（哑铃）、纽约（综合进阶）。
收集小物只在伊斯坦布尔第一关，保留原背包女孩；其他训练直接在城市场景播放真人透明动画。
上海：输入5分钟段数，默认2段=运动10分钟，段间休息30秒，最后一段直接完成；可分别开关180拍节拍器和原视频音频。
吉萨准备一条弹力带，伦敦准备轻哑铃；纽约跳跃默认关闭，可在开始前开启。
相机按当前动作提示取景。平举看肩肘，弯举看肩和手腕，抬膝无需脚踝。短暂漏检可以接着做，较长遮挡后请重新做一次往返。后踢腿和跳跃需拍到脚，空间不足可选后置0.5×。
训练键盘试玩：空格完成一次；拉伸按住空格保持、松开停止；Esc 暂停。
收集试玩：左右方向键换道。
运动完成后可查看时间、动作和活动记录。

相机：优先使用本地摄像头。没有系统摄像头时，点击查找相机与 iPhone。
iPhone 共享：手机打开跃境 → 连接 Mac → 等待 Mac 连接，保持前台、不锁屏。
在 Mac 选择手机，再在手机上允许连接。两端需要 Wi-Fi 与本地网络权限。
系统连续互通相机是另一个入口，使用它时按 Mac 页面的锁屏说明操作。

Flying Bird：正对镜头，只需脸部入镜。保持自然位置片刻，倒数后上下轻移头部控制飞行。
飞鸟玩法：选择旅伴、城市、难度和收集主题。练习不限生命，标准3颗心，挑战1颗心。
收集物：橘子、花生、瓜子、柿饼、红包、贝壳、海星、寄居蟹、海草、海玻璃会漂浮摇摆；普通10分，红包与寄居蟹50分。
飞鸟键盘试玩：↑ / ↓ 调整高度，松开悬停；空格回中，Esc 暂停。
NOTE
hdiutil create -ov -format UDZO -fs HFS+ -volname "跃境 ${version}" -srcfolder "$staging" "$image_path"
hdiutil verify "$image_path"
shasum -a 256 "$image_path" > "$image_path.sha256"
printf 'Built %s\n' "$image_path"
