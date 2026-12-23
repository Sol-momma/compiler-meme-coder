# web/ — Meme Coder in the browser

Static web version for phones and browsers. Three views:

| View | URL | What it shows |
|---|---|---|
| Demo | `#demo` | Meme buttons (stand-ins for poses) insert command templates into the editor. RUN shows OUTPUT, AST and TOKENS. |
| Slides | `#slides/1` … `#slides/11` | Presentation v17 (`deck/meme-coder-presentation-v17.pptx`) as images, with the speaking script per slide. Arrow keys, swipe, thumbnails. |
| Script | `#script` | The full speaking script (`deck/meme-coder-presentation-script.docx`). |

## What is original and what is rebuilt

- Command names, memes, templates and shortcuts come from `nelda/main.py` (`COMMANDS`) and match slide 4 of v17.
- Editor behaviour (template insertion, smart Enter, Tab, Backspace, meme icons for keywords) follows `nelda/main.py`.
- Meme pictures are cropped from slide 4 of v17.
- `web/lang.js` is a JavaScript rebuild of the mini language. The original `mini_lang.py` is **not in this repository**, so behaviour not shown by the samples (error messages, operator details) is decided here.
- Camera pose detection is **not included**: `gestures.py` is not in this repository.

## Develop

```bash
npm test          # language tests (node:test)
npm run dev       # http://localhost:8765
npm run data      # rebuild web/data.js from the slides and the script
```

## Deploy

Cloudflare Workers static assets, custom domain `meme-coder.sol-momma.com` (`wrangler.jsonc`, `workers_dev: false`).

```bash
npx wrangler deploy
```
