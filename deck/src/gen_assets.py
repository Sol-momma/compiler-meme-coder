"""Pixel-art placeholder cards for the deck (uses the project's pixel.py read-only)."""
import sys; sys.dont_write_bytecode = True
import os, sys
sys.path.insert(0, "/workspace/yzu/compiler-final/nelda")
import pixel as px
from PIL import Image, ImageDraw

OUT = "/workspace/yzu/compiler-final/deck/assets"
os.makedirs(OUT, exist_ok=True)

def wrap(text, maxc):
    lines, cur = [], ""
    for w in text.split():
        if cur and len(cur) + 1 + len(w) > maxc:
            lines.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    lines.append(cur)
    return lines

def card(fname, keyword, meme, tag=None, faded=False, size=360):
    img = Image.new("RGBA", (size, size), px.INK)
    d = ImageDraw.Draw(img)
    d.rectangle((6, 6, size - 7, size - 7), fill=px.CLOUD)
    d.rectangle((12, 12, size - 13, size - 13), fill=px.NAVY if not faded else "#3a4656")
    # keyword
    k = px.text_image(keyword, 7, fg=px.STAR if not faded else "#c9c9c9", outline=px.INK)
    img.alpha_composite(k, ((size - k.width) // 2, 34))
    # meme name
    scale = 4 if max(len(l) for l in wrap(meme, 12)) <= 12 else 3
    maxc = 12 if scale == 4 else 16
    y = 34 + k.height + 26
    for line in wrap(meme, maxc):
        t = px.text_image(line, scale, fg=px.CLOUD, outline=px.INK)
        img.alpha_composite(t, ((size - t.width) // 2, y))
        y += t.height + 6
    top, bot = y + 10, size - 52
    for xx in range(30, size - 30, 16):
        d.rectangle((xx, top, xx + 7, top + 2), fill=px.GREY_LIGHT); d.rectangle((xx, bot, xx + 7, bot + 2), fill=px.GREY_LIGHT)
    for yy in range(top, bot, 16):
        d.rectangle((30, yy, 32, yy + 7), fill=px.GREY_LIGHT); d.rectangle((size - 33, yy, size - 31, yy + 7), fill=px.GREY_LIGHT)
    s = px.text_image("MEME IMAGE HERE", 2, fg=px.GREY_LIGHT)
    img.alpha_composite(s, ((size - s.width) // 2, size - 40))
    if tag:
        b = px.button_image(tag, fill=px.GREEN, text="#ffffff", text_outline=px.INK, scale=3, pad=(10, 6))
        img.alpha_composite(b, (size - b.width - 4, 0))
    img = img.resize((size * 2, size * 2), Image.NEAREST)
    img.save(os.path.join(OUT, fname))

COMMANDS = [
    ("print", "PRINT", "DUCK"), ("set", "SET", "ROLL SAFE"), ("if", "IF", "MONKEY"),
    ("else", "ELSE", "CRYING"), ("while", "WHILE", "FROG"), ("end", "END", "CAT"),
    ("array", "ARRAY", "SHOCKED"), ("run", "RUN", "HEART"), ("for", "FOR", "DORMAMMU"),
    ("inc", "+1", "1-UP"), ("dec", "-1", "EMOTIONAL DAMAGE"),
]
for c, k, m in COMMANDS:
    card(f"card_{c}.png", k, m)
# the memes these three commands used before (only for the "What's new" slide)
for c, k, m in (("for", "FOR", "HERE WE GO AGAIN"), ("inc", "+1", "STONKS"), ("dec", "-1", "NOT STONKS")):
    card(f"card_{c}_old.png", k, m, faded=True)

NEW = [("for", "FOR", "DORMAMMU"), ("inc", "+1", "1-UP"), ("dec", "-1", "EMOTIONAL DAMAGE")]
for c, k, m in NEW:
    card(f"card_{c}_new.png", k, m, tag="NEW")
# title logo
t = px.text_image("MEME CODER", 12, fg=px.CYAN, outline=px.NAVY, shadow="#03203f", ol=6)
t.save(os.path.join(OUT, "logo.png"))

# hearts (hold-the-pose progress)
for p, n in ((0.6, "hearts_60"), (1.0, "hearts_full")):
    px.hearts_bar(p, count=5, scale=10, gap=8).save(os.path.join(OUT, f"{n}.png"))

# pixel buttons used as step icons
for name, fill in (("POSE", px.YELLOW), ("MEME!", px.GREEN), ("CODE", px.CYAN), ("RUN F5", px.RED), ("AST", px.CYAN)):
    b = px.button_image(name, fill=fill, text=px.INK if fill != px.RED else "#ffffff",
                        text_outline=None if fill != px.RED else px.INK, scale=6, pad=(20, 12))
    b.save(os.path.join(OUT, "btn_" + name.split()[0].strip("!").lower() + ".png"))

# landmark diagram: body (pose) + one hand (21 points), pixel style
W, H = 520, 560
img = Image.new("RGBA", (W, H), px.NAVY)
d = ImageDraw.Draw(img)
P = {0: (260, 120), 2: (240, 104), 5: (280, 104), 7: (220, 112), 8: (300, 112), 9: (248, 146), 10: (272, 146),
     11: (180, 230), 12: (340, 230), 13: (130, 340), 14: (390, 330), 15: (150, 450), 16: (420, 200)}
EDG = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (7, 2), (2, 0), (0, 5), (5, 8), (9, 10)]
for a, b in EDG:
    d.line((P[a], P[b]), fill="#ffdc78", width=6)
for i, (x, y) in P.items():
    d.rectangle((x - 7, y - 7, x + 7, y + 7), fill="#ffdc78", outline=px.INK, width=2)
# open hand at point 16 (raised right hand)
hx, hy = 420, 200
hand = [(0, 0), (-22, -14), (-36, -32), (-46, -50), (-54, -66),
        (-14, -44), (-18, -72), (-20, -92), (-22, -110),
        (0, -48), (0, -80), (0, -102), (0, -122),
        (14, -44), (18, -74), (20, -94), (22, -112),
        (26, -36), (34, -58), (38, -74), (42, -88)]
hand = [(hx + x * 1.0, hy + y * 1.0) for x, y in hand]
HE = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (5, 9), (9, 10), (10, 11), (11, 12),
      (9, 13), (13, 14), (14, 15), (15, 16), (13, 17), (17, 18), (18, 19), (19, 20), (0, 17)]
for a, b in HE:
    d.line((hand[a], hand[b]), fill="#80ff64", width=4)
for x, y in hand:
    d.rectangle((x - 4, y - 4, x + 4, y + 4), fill="#ffffff")
img.save(os.path.join(OUT, "landmarks.png"))
print("ok", len(os.listdir(OUT)))
