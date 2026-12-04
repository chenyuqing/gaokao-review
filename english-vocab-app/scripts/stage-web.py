#!/usr/bin/env python3
"""Ship only vocabulary application assets, never tests, profiles or build folders."""
import argparse,shutil
from pathlib import Path
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('destination',type=Path);args=parser.parse_args();dest=args.destination.resolve()
if dest==root or root.is_relative_to(dest):raise ValueError('Destination must not contain source')
if dest.exists():shutil.rmtree(dest)
dest.mkdir(parents=True)
for p in root.iterdir():
 if p.is_file() and p.suffix in ('.html','.css','.js','.webmanifest') and p.name!='sw.js':shutil.copy2(p,dest/p.name)
for name in ('assets','vendor','data','licenses'):shutil.copytree(root/name,dest/name,ignore=shutil.ignore_patterns('.DS_Store','._*'))
print('Staged',sum(p.is_file() for p in dest.rglob('*')),'vocabulary assets')
