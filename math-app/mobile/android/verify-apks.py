"""Verify signed APK metadata, every courseware asset, and pinned CLI binaries."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import runpy
import subprocess
import zipfile
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--sdk", type=Path, required=True)
parser.add_argument("--packages", type=Path, required=True)
parser.add_argument("--certificate-sha256", help="Optional expected release certificate fingerprint")
parser.add_argument("--flavor", choices=("standard", "codex", "all"), default="standard", help="Release standard APK only by default; CLI is opt-in")
parser.add_argument("--version", default="0.11.1")
parser.add_argument("--version-code", type=int, default=15)
parser.add_argument("--lite", action="store_true")
args = parser.parse_args()
root = Path(__file__).resolve().parent
course = root.parent.parent
tools = args.sdk.resolve() / "build-tools/35.0.0"
files = ("index.html style.css visual.css visual-model.js visual-ui.js content.js learning-content.js learning-model.js learning-ui.js mock-content.js mock-model.js mock-ui.js progress.js app.js ios.js tutor.js tutor-personas.js tutor-model.js tutor-render.js tutor-transport.js tutor-settings.js tutor-images.js tutor-images.css manifest.webmanifest math-lite.js" if args.lite else "index.html style.css visual.css visual-model.js visual-ui.js content.js textbook-data.js textbook-guide.js textbook-guide.css learning-content.js learning-model.js learning-ui.js mock-content.js mock-model.js mock-ui.js book.js book-text-index.js book-render.js book-text.js book-ui.js book-offline.js progress.js app.js ios.js tutor.js tutor-personas.js tutor-model.js tutor-render.js tutor-transport.js tutor-settings.js tutor-images.js tutor-images.css manifest.webmanifest").split()
if args.lite:
    files = list(dict.fromkeys(files))
files += "knowledge-content.js knowledge-ui.js knowledge.css learning-map-data.js learning-map-model.js learning-map-ui.js learning-map.css".split()
files += [str(p.relative_to(course)) for p in (course / "assets/learning-maps").rglob("*") if p.is_file() and not p.name.startswith(".")]
files += ["assets/icons/" + n for n in "gaokao-math-1024.png tutor-avatar.png tutor-avatar-female.png".split()]
files += [str(p.relative_to(course)) for name in (("vendor",) if args.lite else ("vendor", "book")) for p in (course / name).rglob("*") if p.is_file() and not p.name.startswith(".")]
shared = runpy.run_path(str(root.parents[2] / "chemistry-app/mobile/android/prepare-codex.py"))
lite_index = None
if args.lite:
    lite_index = runpy.run_path(str(root.parent / "lite_index.py"))["render"]

def digest(file):
    h = hashlib.sha256()
    with file.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""): h.update(chunk)
    return h.hexdigest()

report = []
certificates = set()
for flavor in (("standard", "codex") if args.flavor == "all" else (args.flavor,)):
    suffix = "lite" if args.lite and flavor == "standard" else flavor
    apk = args.packages / f"gaokao-math-{args.version}-{suffix}.apk"
    metadata = subprocess.check_output([str(tools / "aapt"), "dump", "badging", str(apk)], text=True)
    assert f"name='cn.gaokao.math' versionCode='{args.version_code}' versionName='{args.version}'" in metadata
    assert "application-label:'高考数学'" in metadata and "sdkVersion:'26'" in metadata
    signature = subprocess.check_output([str(tools / "apksigner"), "verify", "--print-certs", str(apk)], text=True)
    cert = re.search(r"certificate SHA-256 digest: ([0-9a-f]+)", signature).group(1)
    certificates.add(cert)
    if args.certificate_sha256: assert cert == args.certificate_sha256
    with zipfile.ZipFile(apk) as package:
        for name in files:
            actual = package.read("assets/" + name)
            expected = lite_index((course / name).read_text()).encode() if args.lite and name == "index.html" else (course / name).read_bytes()
            assert hashlib.sha256(actual).hexdigest() == hashlib.sha256(expected).hexdigest(), name
        if args.lite:
            assert not any(n.startswith("assets/book/") or n == "assets/book" for n in package.namelist())
            assert b"book.js" not in package.read("assets/index.html")
        cli = sorted(n for n in package.namelist() if n.startswith("assets/codex/") or n.startswith("lib/"))
        assert not any(n.startswith("assets/mobile/") or n.startswith("assets/tmp/") or n.startswith("assets/tests/") for n in package.namelist())
        if flavor == "standard": assert not cli
        else:
            for abi, pinned in shared["PACKAGES"].items():
                h = hashlib.sha256()
                with package.open(f"lib/{abi}/libcodex.so") as stream:
                    for chunk in iter(lambda: stream.read(1024 * 1024), b""): h.update(chunk)
                assert h.hexdigest() == pinned[-1], abi
                assert package.getinfo(f"assets/codex/{abi}-support.tar").file_size > 0
            assert "native-code: 'arm64-v8a' 'x86_64'" in metadata
    report.append(dict(flavor=suffix, bytes=apk.stat().st_size, resources=len(files), cliFiles=len(cli), certificateSHA256=cert, sha256=digest(apk)))
assert len(certificates) == 1, "The two variants must use the same signing certificate"
path = args.packages / "package-verification.json"
path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
print(path.read_text())
