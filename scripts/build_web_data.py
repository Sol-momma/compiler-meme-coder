"""発表スライド v17 と台本 docx から、Web版が読む web/data.js を作る。

使い方: python3 scripts/build_web_data.py
スライド画像は先に LibreOffice で PDF にしてから書き出す:
  soffice --headless --convert-to pdf --outdir /tmp/v17 deck/meme-coder-presentation-v17.pptx
  pdftoppm -r 144 -jpeg -jpegopt quality=86 /tmp/v17/meme-coder-presentation-v17.pdf web/slides/slide
"""
import json
import re
from pathlib import Path

import docx
from pptx import Presentation

ROOT = Path(__file__).resolve().parent.parent


def slide_titles():
    pres = Presentation(ROOT / "deck" / "meme-coder-presentation-v17.pptx")
    titles = []
    for s in pres.slides:
        texts = [sh.text_frame.text.strip() for sh in s.shapes if sh.has_text_frame and sh.text_frame.text.strip()]
        titles.append(texts[0].split("\n")[0] if texts else "")
    return titles


def script_by_slide():
    doc = docx.Document(ROOT / "deck" / "meme-coder-presentation-script.docx")
    slides, cur, intro = {}, None, []
    for p in doc.paragraphs:
        text = p.text.strip()
        if not text:
            continue
        m = re.match(r"Slide (\d+)\s+(.*?)\s*\|\s*(Speaker \d+)", text)
        if m:
            cur = int(m.group(1))
            slides[cur] = {"title": m.group(2), "speaker": m.group(3), "parts": []}
        elif cur is None:
            intro.append(text)
        else:
            kind = "heading" if p.style.name.startswith("Heading") else "step" if p.style.name.startswith("List") else "text"
            if "\n" in p.text.strip():
                kind = "code"
            slides[cur]["parts"].append({"kind": kind, "text": p.text.strip("\n")})
    return intro, slides


def main():
    titles = slide_titles()
    intro, script = script_by_slide()
    data = {
        "intro": intro,
        "slides": [
            {
                "n": i,
                "image": f"slides/slide-{i:02d}.jpg",
                "slideTitle": titles[i - 1],
                **script.get(i, {"title": "", "speaker": "", "parts": []}),
            }
            for i in range(1, len(titles) + 1)
        ],
    }
    out = ROOT / "web" / "data.js"
    out.write_text("// 自動生成: scripts/build_web_data.py（元: deck/meme-coder-presentation-v17.pptx, deck/meme-coder-presentation-script.docx）\n"
                   "export const DECK = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"wrote {out.relative_to(ROOT)} ({len(data['slides'])} slides)")


if __name__ == "__main__":
    main()
