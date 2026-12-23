# AGENTS.md

- 元のコード（`nelda/`）と下書き（`nelda-draft/`）は変えない。Web版は `web/` に置く。
- `web/data.js` は `scripts/build_web_data.py` で作る生成物。スライドや台本が変わったら作り直す。
- 変更したら `npm test` を通し、ブラウザで Demo / Slides / Script を確かめる。
- デプロイ先は Cloudflare Workers `meme-coder`（`meme-coder.sol-momma.com`）。秘密の値はリポジトリに入れない。
- 本物の `gestures.py` と `mini_lang.py` は `meme_coder/` にある。`web/gestures.js` と `web/lang.js` を変えたら `python3 tests/gesture_parity.py` と `node scripts/lang_parity.mjs` で本物と一致するか確かめる。
- `meme_coder/` は受け取ったまま置く（`.venv` と `__pycache__` は入れない）。
- `web/vendor/` は MediaPipe の配布物。更新するときはバージョンと LICENSE をそろえる。
