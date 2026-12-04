#!/usr/bin/env python3
"""Build a content-versioned offline pack with all words and pronunciations."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[1]
files=['./']+[p.name for p in root.iterdir() if p.is_file() and p.suffix in ('.html','.css','.js','.webmanifest') and p.name!='sw.js']
files += [str(p.relative_to(root)) for folder in ['assets','vendor','data','licenses'] for p in (root/folder).rglob('*') if p.is_file() and not p.name.startswith('.')]
words=json.loads((root/'data/words.json').read_text())
assert all((root/'assets/audio'/f"{w['id']}.m4a").stat().st_size>1000 for w in words)
template=(root/'scripts/sw-template.js').read_text()
revision=hashlib.sha256(template.encode()+b''.join((f+'\n').encode()+(root/f).read_bytes() for f in sorted(files) if f!='./')).hexdigest()[:12]
source=template.replace('__REVISION__',revision).replace('__FILES__',json.dumps(sorted(files)))
(root/'sw.js').write_text(source)
print('Offline pack:',len(files),'assets, revision',revision)
