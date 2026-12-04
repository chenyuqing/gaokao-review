from pathlib import Path
import subprocess
root=Path(__file__).resolve().parent
subprocess.run(['python3',str(root.parent.parent/'scripts/stage-web.py'),str(root/'build/generated/web')],check=True)
