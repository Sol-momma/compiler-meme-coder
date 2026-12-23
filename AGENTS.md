# AGENTS.md

- 元のコード（`nelda/`）と下書き（`nelda-draft/`）は変えない。Web版は `web/` に置く。
- `web/data.js` は `scripts/build_web_data.py` で作る生成物。スライドや台本が変わったら作り直す。
- 変更したら `npm test` を通し、ブラウザで Demo / Slides / Script を確かめる。
- デプロイ先は Cloudflare Workers `meme-coder`（`meme-coder.sol-momma.com`）。秘密の値はリポジトリに入れない。
- `mini_lang.py` と `gestures.py` はまだ無い。届いたら `web/lang.js` と `web/gestures.js` の動きを本物と照らし合わせる。
- `web/vendor/` は MediaPipe の配布物。更新するときはバージョンと LICENSE をそろえる。
