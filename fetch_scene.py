"""Download only the four required scene files, checking local copies too."""
import hashlib
import json
import subprocess
from pathlib import Path

base = Path(__file__).resolve().parent / 'scenes'
for name, asset in json.loads((base / 'assets.json').read_text()).items():
    path = base / name
    tmp = path.with_suffix(path.suffix + '.part')
    source = path
    if not path.exists():
        print('Downloading', name, flush=True)
        subprocess.run(['curl','-fSL','--retry','3','--connect-timeout','20',
                        '--max-time','600',asset['url'],'-o',str(tmp)],check=True)
        source = tmp
    if hashlib.sha256(source.read_bytes()).hexdigest()!=asset['sha256']:
        raise SystemExit(f'SHA-256 mismatch: {source}. Check file before retrying.')
    if source == tmp:
        tmp.replace(path)
    print('Verified', name)
