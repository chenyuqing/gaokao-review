# 西瓜活页 macOS 1.0.2

从书架打开[一年级语文上册](../chinese-livebook/README.md)或[七年级英语上册](../english-livebook/README.md)，可阅读原页、观看 3D 课堂、点读和练习。应用也支持导入本地 PDF，生成目录、原页和互动内容。

## 第六单元语文游戏

在语文课堂选一课，点「语文游戏」。八种游戏根据本课的字表、词语和课文出题。点「查看课本」核对印刷页和对应位置，返回后可以继续答题。「老师选题」支持跨课组题和错字复习。口头拼读由老师或家长判断。

![第六单元游戏厅](../chinese-livebook/games-preview.png)

## 本地构建

需要 macOS 14 或更高版本、Xcode、Node.js、Python 3、Poppler 和 FFmpeg。请先按两个课程目录的构建说明，使用自己有权使用的同版教材 PDF，在本机生成两套课本资源。PDF、原页图、合成音频和含教材的安装包不在公开仓库中。

在本目录运行以下命令。打包脚本会把两个已构建的课程和书架一起放进应用。

~~~sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
scripts/build-dmg.sh
swift test
~~~

应用和安装镜像位于 `dist/`。只构建应用时运行 `scripts/build-app.sh release`。课程改动后，先重新构建对应课程，再打包应用。

## 测试

语文游戏的浏览器测试见 [check_games.py](../chinese-livebook/check_games.py)。在本目录可用独立的测试数据验证安装包内的游戏。

~~~sh
dist/西瓜活页.app/Contents/MacOS/LivebookStudio \
  --smoke-test-out="$PWD/.build/games.json" \
  --smoke-book-id=chinese \
  --smoke-js="$PWD/scripts/smoke-games.js" \
  --data-dir="$PWD/.build/games-data"
~~~

检查结果文件中的 `scriptResult.ok`。语文课堂使用 `smoke-chinese.js`，英语课堂使用 `smoke-unit6.js` 并将课本标识改为 `sample`。
