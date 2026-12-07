"""Generate the download catalog from public GitHub release metadata."""
import argparse
import datetime as dt
import json
import re
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--input", type=Path, help="Use a saved releases JSON list instead of GitHub")
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
repo = "chenyuqing/gaokao-review"
base = "https://github.com/" + repo
if args.input:
    releases = json.loads(args.input.read_text())
else:
    pages = json.loads(subprocess.check_output([
        "gh", "api", "--paginate", "--slurp", f"repos/{repo}/releases?per_page=100"
    ], text=True))
    releases = [release for page in pages for release in page]
releases = sorted(
    (r for r in releases if not r["draft"] and r.get("published_at")),
    key=lambda r: r["published_at"], reverse=True,
)
if not releases:
    raise SystemExit("No published releases; existing catalog left unchanged")
stable = next(r for r in releases if not r["prerelease"])
timezone = dt.timezone(dt.timedelta(hours=8))
apps = [
    ("高考语文", "gaokao-chinese"),
    ("高考数学", "gaokao-math"), ("高考化学", "gaokao-chemistry"),
    ("高考物理", "gaokao-physics"), ("高考生物", "gaokao-biology"), ("高考英语", "gaokao-english"), ("高考单词", "gaokao-english-vocab"),
]


def date(release):
    return dt.datetime.fromisoformat(release["published_at"].replace("Z", "+00:00")).astimezone(timezone).strftime("%Y-%m-%d %H:%M")


def packages(release, prefix):
    result = {}
    for asset in release["assets"]:
        match = re.fullmatch(re.escape(prefix) + r"-(\d+(?:\.\d+)*)(?:-(standard|codex|lite))?\.apk", asset["name"])
        if match:
            result["standard" if match[2] == "lite" else (match[2] or "standard")] = (match[1], asset)
    return result


lines = [
    "# 西瓜高考 · 版本与下载", "",
    "按实际发布时间从新到旧排列，时间均为北京时间。每一行是一场发布，点击日期查看对应版本。", "",
    f"**最新正式版：{date(stable)}** · [{stable['tag_name']}]({stable['html_url']})", "",
    "| 应用 | 版本 | 普通版 / APK |", "|---|---|---|",
]
for label, prefix in apps:
    match = next(((r, packages(r, prefix)) for r in releases if not r["prerelease"] and packages(r, prefix)), None)
    if not match:
        continue
    release, variants = match
    version = next(iter(variants.values()))[0]
    cells = []
    for flavor in ("standard",):
        item = variants.get(flavor)
        download_label = "下载·轻量内容" if item and item[1]["name"].endswith("-lite.apk") else "下载"
        cells.append(f"[{download_label} · {item[1]['size'] / 1048576:.1f} MiB]({item[1]['browser_download_url']})" if item else "—")
    lines.append(f"| {label} | {version} | {' | '.join(cells)} |")
lines += [
    "", "当前暂缓Codex CLI版构建与发布，仅提供新版普通版APK。标记为「轻量内容」的数学包不含整套离线教材原页，发行类型仍为普通版。历史CLI附件仍可从下方时间线进入对应版本。普通版可覆盖同包名、同签名的旧版；从CLI版切换后使用直接模型接口。iPhone更新通过开发签名安装，APK仅用于Android。", "",
    "## 发布时间线", "",
    "| 发布时间 | 范围与版本 | 更新内容 |", "|---|---|---|",
]
for release in releases:
    versions = []
    for label, prefix in apps:
        variants = packages(release, prefix)
        if variants:
            versions.append(label.removeprefix("高考") + " " + next(iter(variants.values()))[0])
    title = re.sub(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2} · ", "", release["name"] or release["tag_name"])
    title = title.replace("|", "\\|").replace("\n", " ")
    if release["prerelease"]:
        title += "（预发布）"
    lines.append(f"| [{date(release)}]({release['html_url']}) | {' / '.join(versions) or '网页包 / 源码'} | {title} |")
lines += [
    "", "历史版本保留原标签和下载地址。需要安装时优先使用顶部下载表；查看旧版变化时按时间线进入。", "",
    "此目录根据 GitHub 的 `published_at` 生成，不依赖标签名称的字母顺序。发布后运行 `python3 tools/update-release-catalog.py` 更新。", "",
]
path = root / "docs/版本下载.md"
path.write_text("\n".join(lines))
print(f"Generated {path} from {len(releases)} published releases")
