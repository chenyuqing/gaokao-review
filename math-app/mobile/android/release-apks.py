"""Align and sign selected release APKs (standard by default) using an existing private signing key."""
import argparse
from pathlib import Path
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("--sdk", type=Path, required=True)
parser.add_argument("--keystore", type=Path, required=True)
parser.add_argument("--pass-file", type=Path, required=True)
parser.add_argument("--output", type=Path, required=True)
parser.add_argument("--version", default="0.11.0")
parser.add_argument("--flavor", choices=("standard", "codex", "all"), default="standard", help="Release standard APK only by default; CLI is opt-in")
parser.add_argument("--lite", action="store_true", help="Name the standard courseware build as the textbook-free lite APK")
args = parser.parse_args()
root = Path(__file__).resolve().parent
tools = args.sdk.resolve() / "build-tools/35.0.0"
args.output.mkdir(parents=True, exist_ok=True)
for flavor in (("standard", "codex") if args.flavor == "all" else (args.flavor,)):
    unsigned = root / f"app/build/outputs/apk/{flavor}/release/app-{flavor}-release-unsigned.apk"
    aligned = args.output / f"{flavor}-aligned.apk"
    suffix = "lite" if args.lite and flavor == "standard" else flavor
    output = args.output / f"gaokao-math-{args.version}-{suffix}.apk"
    subprocess.run([str(tools / "zipalign"), "-f", "-P", "16", "4", str(unsigned), str(aligned)], check=True)
    subprocess.run([str(tools / "apksigner"), "sign", "--ks", str(args.keystore.resolve()), "--ks-pass", "file:" + str(args.pass_file.resolve()), "--out", str(output), str(aligned)], check=True)
    subprocess.run([str(tools / "apksigner"), "verify", "--verbose", "--print-certs", str(output)], check=True)
    subprocess.run([str(tools / "zipalign"), "-c", "-P", "16", "4", str(output)], check=True)
    print(output)
