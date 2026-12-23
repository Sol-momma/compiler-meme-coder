"""tests/fixtures/gesture_cases.json の合成ランドマークを、本物の meme_coder/gestures.py と
web/gestures.js の両方で判定し、結果が一致するか確かめる。

使い方: python3 tests/gesture_parity.py
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "meme_coder"))
import gestures  # noqa: E402

cases = json.loads((ROOT / "tests" / "fixtures" / "gesture_cases.json").read_text())
js = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import {readFileSync} from 'node:fs';"
    "const {classify} = await import('./web/gestures.js');"
    "const c = JSON.parse(readFileSync('tests/fixtures/gesture_cases.json','utf8'));"
    "const o = {}; for (const [k,v] of Object.entries(c)) o[k] = classify(v.hands, v.pose, 640, 480)[0];"
    "console.log(JSON.stringify(o));",
], cwd=ROOT))

bad = 0
for name, c in cases.items():
    py = gestures.classify(c["hands"], c["pose"], 640, 480)[0]
    ok = py == js[name]
    bad += not ok
    print(f"{name:6} python={py!s:6} js={js[name]!s:6} {'OK' if ok else 'NG'}")
print("all match" if not bad else f"{bad} mismatch(es)")
sys.exit(1 if bad else 0)
