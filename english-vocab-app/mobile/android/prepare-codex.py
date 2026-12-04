"""Reuse the shared pinned Android CLI components in the english build."""
from pathlib import Path
import runpy
import os

ROOT = Path(__file__).resolve().parent
SHARED = ROOT.parents[2] / "chemistry-app/mobile/android"
shared = runpy.run_path(str(SHARED / "prepare-codex.py"))
# runpy functions retain their source globals. Only the destination changes.
stage = shared["stage"]
stage.__globals__["ROOT"] = ROOT
cache = Path(os.environ.get("GAOKAO_CODEX_CACHE", SHARED / "build/codex-cache"))
stage.__globals__["CACHE"] = cache
cache.mkdir(parents=True, exist_ok=True)
for abi, args in shared["PACKAGES"].items():
    stage(abi, *args)
