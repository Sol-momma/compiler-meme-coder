# web/ — Meme Coder in the browser

Static web version for phones and browsers. Three views:

| View | URL | What it shows |
|---|---|---|
| Demo | `#demo` | Camera pose detection (Start Camera) and the meme buttons insert command templates into the editor. RUN shows OUTPUT, AST and TOKENS. |
| Slides | `#slides/1` … `#slides/11` | Presentation v17 (`deck/meme-coder-presentation-v17.pptx`) as images, with the speaking script per slide. Arrow keys, swipe, thumbnails. |
| Script | `#script` | The full speaking script (`deck/meme-coder-presentation-script.docx`). |

## What is original and what is rebuilt

- Command names, memes, templates and shortcuts come from `nelda/main.py` (`COMMANDS`) and match slide 4 of v17.
- Editor behaviour (template insertion, smart Enter, Tab, Backspace, meme icons for keywords) follows `nelda/main.py`.
- Meme pictures are cropped from slide 4 of v17.
- `web/lang.js` is a JavaScript port of `meme_coder/mini_lang.py` (tokens, grammar, operators, AST shape, error messages, built-ins). `node scripts/lang_parity.mjs` runs 54 programs through both and checks that output and AST match.
- Camera pose detection runs in the browser with MediaPipe Tasks Vision (`web/camera.js`). The 11 pose rules and the hold/cooldown state machine are in `web/gestures.js`. The rules, thresholds and priority order are ported from `meme_coder/gestures.py`; `python3 tests/gesture_parity.py` checks that both give the same label for the test landmarks. Hold time (0.7 s) and cooldown (1.2 s) follow the web demo spec; the desktop app uses 1.0 s for both.
- Hold a pose for 0.7 s to fire it; after firing, nothing fires for 1.2 s, and the same pose must be released before it can fire again. Detection pauses for 1.5 s while typing.
- `web/vendor/` holds `@mediapipe/tasks-vision` 1.5.0 (Apache-2.0, see `LICENSE`) and the `hand_landmarker` / `pose_landmarker_lite` models, served from the same origin (no CDN). Largest file is about 13.8 MB, under the 25 MiB Workers static assets limit.

## Develop

```bash
npm test          # language + gesture tests (node:test)
node scripts/lang_parity.mjs      # compare web/lang.js with meme_coder/mini_lang.py
python3 tests/gesture_parity.py   # compare web/gestures.js with meme_coder/gestures.py
npm run dev       # http://localhost:8765
npm run data      # rebuild web/data.js from the slides and the script
```

## Deploy

Cloudflare Workers static assets, custom domain `meme-coder.sol-momma.com` (`wrangler.jsonc`, `workers_dev: false`).

```bash
npx wrangler deploy
```
