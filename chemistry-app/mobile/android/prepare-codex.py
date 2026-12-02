"""Stage pinned official CLI releases and their auxiliary files for Android."""
import hashlib
import os
from pathlib import Path
import shutil
import tarfile
import tempfile
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
CACHE = Path(os.environ.get("GAOKAO_CODEX_CACHE", ROOT / "build/codex-cache"))
VERSION = "0.172.0"
PACKAGES = {
    "arm64-v8a": ("arm64", "aarch64", "a8b1f955d79390f9649d680a914d7522518ccb2c4a5e9f6f723eb99626d3dd9a783f72adee011b2b86035e50c1a96b40d3df9f1a7214a56111b3a05a368f3a0c", "28c24ad7fb3bf29c95cd66a12e72d2219f06170efefae8b02002ceb50e2866b9"),
    "x86_64": ("x64", "x86_64", "609aba5b3dcf1575792d9d0e41cdffa3e829337a4b990ffc9fcb8cdb317f9b43bff33103fae48f4fc2e7d4a191aea47c43a7a89fd61d5a586e780ba755367e7a", "ad83b94c093f0cdd8176a6bc8005a461bdf23a759863e157d40f562b8a9d664d"),
}

def digest(path, algorithm):
    value = hashlib.new(algorithm)
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()

def stage(abi, arch, rust, archive_hash, binary_hash):
    name = f"codex-{VERSION}-linux-{arch}.tgz"
    archive = CACHE / name
    if not archive.exists() or digest(archive, "sha512") != archive_hash:
        with tempfile.NamedTemporaryFile(dir=CACHE, delete=False) as temp:
            partial = Path(temp.name)
        try:
            with urlopen("https://registry.npmjs.org/@openai/codex/-/" + name, timeout=120) as source, partial.open("wb") as out:
                shutil.copyfileobj(source, out)
            if digest(partial, "sha512") != archive_hash:
                raise ValueError("Official archive checksum mismatch: " + name)
            partial.replace(archive)
        finally:
            partial.unlink(missing_ok=True)
    binary = ROOT / "app/src/main/jniLibs" / abi / "libcodex.so"
    support = ROOT / "build/generated/codexAssets/codex" / (abi + "-support.tar")
    binary.parent.mkdir(parents=True, exist_ok=True)
    support.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(archive) as package, tarfile.open(support, "w") as aux:
        for member in package:
            if member.name == f"package/vendor/{rust}-unknown-linux-musl/bin/codex":
                with package.extractfile(member) as src, binary.open("wb") as out:
                    shutil.copyfileobj(src, out)
            else:
                aux.addfile(member, package.extractfile(member) if member.isfile() else None)
    if digest(binary, "sha256") != binary_hash:
        raise ValueError("Unexpected executable checksum: " + abi)
    binary.chmod(0o755)
    print("Verified", abi, VERSION)

if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    for abi, args in PACKAGES.items():
        stage(abi, *args)
