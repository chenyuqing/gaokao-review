"""Copy the shared image UI into each independently packaged offline application."""
from pathlib import Path
import shutil
root=Path(__file__).resolve().parents[1]
folders=['chemistry-app/互动复习','math-app','english-app','english-vocab-app','physics-app','biology-app','chinese-app']
for folder in folders:
    for name in ['tutor-images.js','tutor-images.css']:
        shutil.copyfile(root/'shared'/name,root/folder/name)
print('Synced image tutor to',len(folders),'apps')
