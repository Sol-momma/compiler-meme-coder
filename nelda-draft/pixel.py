"""
pixel.py - Retro pixel-art helpers (no font files needed).

  text_image()  : text drawn with a built-in 5x7 pixel font
  hearts_bar()  : 5 game hearts that fill from grey to red
  button_image(): chunky game-style button
  banner_image(): "GAME PLAY"-style title banner with clouds and stars
"""
from PIL import Image, ImageDraw, ImageFilter

# ---------------------------------------------------------------- palette ---
SKY = "#006cac"         # main background blue
SKY_DARK = "#0a3d78"    # panel borders
NAVY = "#062a55"        # text shadows, editor background
CYAN = "#b1fcff"        # title text
CLOUD = "#f0f9ff"
CLOUD_SHADE = "#cde8fa"
YELLOW = "#e0c34b"
YELLOW_DARK = "#8a6a14"
GREEN = "#64b332"
GREEN_DARK = "#398b3f"
DIRT = "#563926"
STAR = "#fef102"
INK = "#2b1d0e"         # dark outline
RED = "#e8253f"
RED_LIGHT = "#ff8fa0"
GREY = "#5f6b7a"
GREY_LIGHT = "#8b97a6"

# ------------------------------------------------------- 5x7 pixel font -----
_GLYPHS = {
    "A": "01110 10001 10001 11111 10001 10001 10001",
    "B": "11110 10001 10001 11110 10001 10001 11110",
    "C": "01110 10001 10000 10000 10000 10001 01110",
    "D": "11110 10001 10001 10001 10001 10001 11110",
    "E": "11111 10000 10000 11110 10000 10000 11111",
    "F": "11111 10000 10000 11110 10000 10000 10000",
    "G": "01110 10001 10000 10111 10001 10001 01111",
    "H": "10001 10001 10001 11111 10001 10001 10001",
    "I": "01110 00100 00100 00100 00100 00100 01110",
    "J": "00111 00010 00010 00010 00010 10010 01100",
    "K": "10001 10010 10100 11000 10100 10010 10001",
    "L": "10000 10000 10000 10000 10000 10000 11111",
    "M": "10001 11011 10101 10101 10001 10001 10001",
    "N": "10001 10001 11001 10101 10011 10001 10001",
    "O": "01110 10001 10001 10001 10001 10001 01110",
    "P": "11110 10001 10001 11110 10000 10000 10000",
    "Q": "01110 10001 10001 10001 10101 10010 01101",
    "R": "11110 10001 10001 11110 10100 10010 10001",
    "S": "01111 10000 10000 01110 00001 00001 11110",
    "T": "11111 00100 00100 00100 00100 00100 00100",
    "U": "10001 10001 10001 10001 10001 10001 01110",
    "V": "10001 10001 10001 10001 10001 01010 00100",
    "W": "10001 10001 10001 10101 10101 10101 01010",
    "X": "10001 10001 01010 00100 01010 10001 10001",
    "Y": "10001 10001 01010 00100 00100 00100 00100",
    "Z": "11111 00001 00010 00100 01000 10000 11111",
    "0": "01110 10001 10011 10101 11001 10001 01110",
    "1": "00100 01100 00100 00100 00100 00100 01110",
    "2": "01110 10001 00001 00010 00100 01000 11111",
    "3": "11111 00010 00100 00010 00001 10001 01110",
    "4": "00010 00110 01010 10010 11111 00010 00010",
    "5": "11111 10000 11110 00001 00001 10001 01110",
    "6": "00110 01000 10000 11110 10001 10001 01110",
    "7": "11111 00001 00010 00100 01000 01000 01000",
    "8": "01110 10001 10001 01110 10001 10001 01110",
    "9": "01110 10001 10001 01111 00001 00010 01100",
    " ": "00000 00000 00000 00000 00000 00000 00000",
    ".": "00000 00000 00000 00000 00000 01100 01100",
    ",": "00000 00000 00000 00000 01100 00100 01000",
    "!": "00100 00100 00100 00100 00100 00000 00100",
    "?": "01110 10001 00001 00010 00100 00000 00100",
    "-": "00000 00000 00000 11111 00000 00000 00000",
    "+": "00000 00100 00100 11111 00100 00100 00000",
    "=": "00000 00000 11111 00000 11111 00000 00000",
    ":": "00000 01100 01100 00000 01100 01100 00000",
    "(": "00010 00100 01000 01000 01000 00100 00010",
    ")": "01000 00100 00010 00010 00010 00100 01000",
    "[": "01110 01000 01000 01000 01000 01000 01110",
    "]": "01110 00010 00010 00010 00010 00010 01110",
    ">": "01000 00100 00010 00001 00010 00100 01000",
    "<": "00010 00100 01000 10000 01000 00100 00010",
    "/": "00001 00010 00010 00100 01000 01000 10000",
    "_": "00000 00000 00000 00000 00000 00000 11111",
    "'": "00100 00100 01000 00000 00000 00000 00000",
    '"': "01010 01010 00000 00000 00000 00000 00000",
    "*": "00000 10101 01110 11111 01110 10101 00000",
}
FONT = {k: [row for row in v.split()] for k, v in _GLYPHS.items()}


def _mask(text, scale):
    """White-on-black mask of the text, `scale` px per font pixel."""
    text = text.upper()
    w = max(1, len(text) * 6 - 1)
    img = Image.new("L", (w * scale, 7 * scale), 0)
    d = ImageDraw.Draw(img)
    for i, ch in enumerate(text):
        rows = FONT.get(ch, FONT["?"])
        for y, row in enumerate(rows):
            for x, bit in enumerate(row):
                if bit == "1":
                    x0, y0 = (i * 6 + x) * scale, y * scale
                    d.rectangle((x0, y0, x0 + scale - 1, y0 + scale - 1), fill=255)
    return img


def text_image(text, scale=3, fg=CYAN, outline=None, shadow=None, ol=None):
    """Pixel text as an RGBA image. Optional outline and drop shadow."""
    ol = ol if ol is not None else (max(1, scale // 2 + 1) if outline else 0)
    sh = max(1, scale // 2 + 1) if shadow else 0
    m = _mask(text, scale)
    pad = ol + sh
    big = Image.new("L", (m.width + 2 * pad, m.height + 2 * pad), 0)
    big.paste(m, (pad, pad))
    out = Image.new("RGBA", big.size, (0, 0, 0, 0))
    edge = big.filter(ImageFilter.MaxFilter(2 * ol + 1)) if ol else big
    if shadow:
        out.paste(Image.new("RGBA", big.size, shadow), (0, sh), edge)
    if outline:
        out.paste(Image.new("RGBA", big.size, outline), (0, 0), edge)
    out.paste(Image.new("RGBA", big.size, fg), (0, 0), big)
    return out


# ---------------------------------------------------------------- hearts ----
_HEART = [
    ".##.##.",
    "#######",
    "#######",
    "#######",
    ".#####.",
    "..###..",
    "...#...",
]


def heart_image(fill, scale=5):
    """One pixel heart. fill = 0..1, filled red from the bottom up, rest grey."""
    rows, cols = len(_HEART), len(_HEART[0])
    img = Image.new("RGBA", ((cols + 2) * scale, (rows + 2) * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def px(x, y, color):
        x0, y0 = (x + 1) * scale, (y + 1) * scale
        d.rectangle((x0, y0, x0 + scale - 1, y0 + scale - 1), fill=color)

    # outline: every empty cell next to a heart cell
    for y in range(-1, rows + 1):
        for x in range(-1, cols + 1):
            inside = 0 <= y < rows and 0 <= x < cols and _HEART[y][x] == "#"
            if inside:
                continue
            near = any(0 <= y + dy < rows and 0 <= x + dx < cols and _HEART[y + dy][x + dx] == "#"
                       for dy in (-1, 0, 1) for dx in (-1, 0, 1))
            if near:
                x0, y0 = (x + 1) * scale, (y + 1) * scale
                d.rectangle((x0, y0, x0 + scale - 1, y0 + scale - 1), fill=INK)
    red_rows = round(max(0.0, min(1.0, fill)) * rows)
    for y in range(rows):
        is_red = y >= rows - red_rows
        for x in range(cols):
            if _HEART[y][x] == "#":
                px(x, y, RED if is_red else GREY)
    # shine
    shine_red = rows - red_rows <= 1
    px(1, 1, RED_LIGHT if shine_red else GREY_LIGHT)
    px(2, 1, RED_LIGHT if shine_red else GREY_LIGHT)
    return img


def hearts_bar(progress, count=5, scale=5, gap=4):
    """`count` hearts; they turn red one after another as progress goes 0 -> 1."""
    k = max(0.0, min(1.0, progress)) * count
    hearts = [heart_image(k - i, scale) for i in range(count)]
    w = sum(h.width for h in hearts) + gap * (count - 1)
    out = Image.new("RGBA", (w, hearts[0].height), (0, 0, 0, 0))
    x = 0
    for h in hearts:
        out.paste(h, (x, 0), h)
        x += h.width + gap
    return out


# --------------------------------------------------------------- buttons ----
def button_image(label, fill=YELLOW, text=INK, text_outline=None, scale=2, pad=(14, 8)):
    """Chunky game button with a dark outline, highlight and bottom shadow."""
    t = text_image(label, scale, fg=text, outline=text_outline)
    w, h = t.width + 2 * pad[0], t.height + 2 * pad[1]
    b = 3
    img = Image.new("RGBA", (w + 2 * b, h + 2 * b + 3), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle((b, b + 3, w + b + 2, h + b + 3), fill=INK)              # drop shadow
    d.rectangle((0, 0, w + 2 * b - 1, h + 2 * b - 1), fill=INK)           # outline
    d.rectangle((b, b, w + b - 1, h + b - 1), fill=fill)                  # body
    d.rectangle((b, b, w + b - 1, b + 2), fill=_shade(fill, 1.25))        # top highlight
    d.rectangle((b, h + b - 4, w + b - 1, h + b - 1), fill=_shade(fill, 0.75))  # bottom shade
    img.paste(t, (b + pad[0], b + pad[1]), t)
    return img


def _shade(hex_color, k):
    hex_color = hex_color.lstrip("#")
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (0, 2, 4))
    return tuple(max(0, min(255, int(c * k))) for c in (r, g, b))


# ---------------------------------------------------------------- banner ----
_STAR = ["...#...", "...#...", ".#####.", "#######", ".#####.", ".##.##.", "##...##"]


def _blocks(d, pattern, x, y, s, color, shade=None):
    for j, row in enumerate(pattern):
        for i, c in enumerate(row):
            if c == "#":
                d.rectangle((x + i * s, y + j * s, x + i * s + s - 1, y + j * s + s - 1), fill=color)
            elif c == "s" and shade:
                d.rectangle((x + i * s, y + j * s, x + i * s + s - 1, y + j * s + s - 1), fill=shade)


_CLOUD = [
    "....####......",
    "..########.##.",
    ".#############",
    "##############",
    "ssssssssssssss",
]


def banner_image(width, height=96, title="MEME CODER", subtitle="CODE WITH MEMES"):
    img = Image.new("RGBA", (width, height), SKY)
    d = ImageDraw.Draw(img)
    # clouds and sparkles
    for cx, cy, s in ((40, 52, 5), (width - 260, 18, 6), (width // 2 + 300, 62, 4), (220, 10, 3)):
        _blocks(d, _CLOUD, cx, cy, s, CLOUD, CLOUD_SHADE)
    for sx, sy in ((150, 70), (width // 2 - 330, 20), (width // 2 + 250, 14), (width - 380, 70), (280, 50)):
        d.rectangle((sx - 1, sy - 6, sx + 1, sy + 6), fill="#fff6c8")
        d.rectangle((sx - 6, sy - 1, sx + 6, sy + 1), fill="#fff6c8")
    # top-left caption and top-right stars, like the GAME PLAY screen
    cap = text_image("COMPILER PROJECT", 2, fg=CLOUD)
    img.paste(cap, (14, 10), cap)
    for i in range(4):
        _blocks(d, _STAR, width - 130 + i * 30, 8, 3, STAR)
    # title
    t = text_image(title, 6, fg=CYAN, outline=NAVY, shadow="#03203f", ol=4)
    tx = (width - t.width) // 2
    img.paste(t, (tx, 8), t)
    s = text_image(subtitle, 2, fg=CYAN, outline=NAVY, ol=2)
    img.paste(s, ((width - s.width) // 2, 8 + t.height + 2), s)
    return img


# =============================================================== WINTER ====
# Winter theme: gradient sky, snowflakes, snowy pines, campfire, chest,
# snow-capped ground and wooden signs. Everything is drawn here, no image files.
W_SKY_TOP = (88, 172, 232)      # gradient top
W_SKY_BOTTOM = (205, 236, 255)  # gradient bottom
W_SNOW = "#f6fbff"
W_SNOW_SHADE = "#bcdcf0"
W_ICE = "#8fc3e6"
W_FRAME = "#ffffff"
W_FRAME_INNER = "#7fb4dc"
W_NAVY = "#0d2846"
W_WOOD = "#e8b464"
W_WOOD_DARK = "#9a6226"
W_WOOD_LINE = "#d39a46"
W_PINE = "#1f5a3c"
W_PINE_MID = "#2f7a50"
W_BARK = "#6b3f1f"
W_BUTTON = "#e2e9f0"

_FLAKE = [
    "...#...",
    ".#.#.#.",
    "..###..",
    "#######",
    "..###..",
    ".#.#.#.",
    "...#...",
]
_FIRE = [
    "....#....",
    "...##....",
    "...###.#.",
    "..#yy##..",
    ".##yyy##.",
    ".#yyWyy#.",
    "##yWWWy##",
    ".#yyWyy#.",
]
_LOGS = [
    "bb.....bb",
    ".bbb.bbb.",
    "...bbb...",
    ".bbb.bbb.",
    "bb.....bb",
]
_CHEST = [
    ".kkkkkkkkkk.",
    "kwwwwwwwwwwk",
    "kwwwwwwwwwwk",
    "kkkkkggkkkkk",
    "kwwwwggwwwwk",
    "kwwwwwwwwwwk",
    "kwwwwwwwwwwk",
    "kkkkkkkkkkkk",
]


def _grid(d, pattern, x, y, s, colors):
    for j, row in enumerate(pattern):
        for i, c in enumerate(row):
            if c in colors:
                d.rectangle((x + i * s, y + j * s, x + i * s + s - 1, y + j * s + s - 1), fill=colors[c])


def gradient(width, height, top=W_SKY_TOP, bottom=W_SKY_BOTTOM, band=6):
    """Vertical sky gradient in pixel-art bands."""
    img = Image.new("RGBA", (max(1, width), max(1, height)))
    d = ImageDraw.Draw(img)
    for y in range(0, height, band):
        t = y / max(1, height - 1)
        col = tuple(int(a + (b - a) * t) for a, b in zip(top, bottom))
        d.rectangle((0, y, width, y + band - 1), fill=col)
    return img


def snowfall(img, seed=7, density=1.0):
    """Big pixel snowflakes + small snow dots, same pattern every time (seeded)."""
    import random
    rnd = random.Random(seed)
    d = ImageDraw.Draw(img)
    w, h = img.size
    for _ in range(int(w * h / 2600 * density)):
        x, y, s = rnd.randrange(w), rnd.randrange(h), rnd.choice((2, 2, 3))
        d.rectangle((x, y, x + s - 1, y + s - 1), fill=(255, 255, 255, 230))
    for _ in range(int(w * h / 26000 * density)):
        x, y, s = rnd.randrange(w), rnd.randrange(h), rnd.choice((3, 4, 5))
        layer = Image.new("RGBA", (7 * s, 7 * s), (0, 0, 0, 0))
        _grid(ImageDraw.Draw(layer), _FLAKE, 0, 0, s, {"#": (255, 255, 255, 235)})
        img.alpha_composite(layer, (x, y))
    return img


def pine(scale=4):
    """Snow-covered pine tree (transparent background)."""
    tiers, w = 4, 17
    img = Image.new("RGBA", (w * scale, 26 * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s, y, cx = scale, 0, w // 2
    for t in range(tiers):
        rows = 4 + t
        for r in range(rows):
            half = 1 + r + t
            half = min(half, cx)
            x0, x1 = cx - half, cx + half
            d.rectangle((x0 * s, y * s, (x1 + 1) * s - 1, (y + 1) * s - 1), fill=W_PINE if r % 2 else W_PINE_MID)
            if r == 0 or (r == 1 and t > 0):            # snow on top of each tier
                d.rectangle((x0 * s, y * s, (x1 + 1) * s - 1, (y + 1) * s - 1), fill=W_SNOW)
            elif r == rows - 1:                         # snow drips on the tips
                d.rectangle((x0 * s, y * s, (x0 + 1) * s - 1, (y + 1) * s - 1), fill=W_SNOW)
                d.rectangle((x1 * s, y * s, (x1 + 1) * s - 1, (y + 1) * s - 1), fill=W_SNOW)
            y += 1
        y -= 1
    d.rectangle(((cx - 1) * s, y * s, (cx + 2) * s - 1, (y + 3) * s - 1), fill=W_BARK)
    return img.crop((0, 0, img.width, (y + 3) * s))


def campfire(scale=4):
    img = Image.new("RGBA", (9 * scale, 13 * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    _grid(d, _FIRE, 0, 0, scale, {"#": "#f2522e", "y": "#ffa623", "W": "#fff27a"})
    _grid(d, _LOGS, 0, 8 * scale, scale, {"b": "#6b3f1f"})
    return img


def chest(scale=4):
    img = Image.new("RGBA", (12 * scale, 8 * scale), (0, 0, 0, 0))
    _grid(ImageDraw.Draw(img), _CHEST, 0, 0, scale, {"k": "#5a3714", "w": "#b9782f", "g": "#f2cf47"})
    return img


def snow_ground(width, height=18, dirt=DIRT):
    """Snow cap with icicle-like drips over the dirt (top edge of the ground strip)."""
    import random
    rnd = random.Random(3)
    img = Image.new("RGBA", (max(1, width), height), dirt)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, width, 7), fill=W_SNOW)
    d.rectangle((0, 8, width, 9), fill=W_SNOW_SHADE)
    x = 0
    while x < width:
        w = rnd.choice((8, 12, 16))
        depth = rnd.choice((0, 4, 4, 8))
        d.rectangle((x, 10, x + w - 1, 10 + depth - 1), fill=W_SNOW_SHADE) if depth else None
        if rnd.random() < 0.25:                         # a bit of grass peeking out
            d.rectangle((x, 10 + depth, x + 3, 13 + depth), fill=GREEN)
        x += w
    return img


def sign_image(text, scale=2):
    """Small wooden sign with snow on top, used for section titles."""
    t = text_image(text, scale, fg=INK)
    w, h = t.width + 20, t.height + 14
    img = Image.new("RGBA", (w + 4, h + 4 + 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 4, w + 3, h + 7), fill=W_WOOD_DARK)
    d.rectangle((2, 6, w + 1, h + 5), fill=W_WOOD)
    for yy in range(6 + 6, h + 5, 7):
        d.rectangle((2, yy, w + 1, yy), fill=W_WOOD_LINE)
    d.rectangle((0, 0, w + 3, 5), fill=W_SNOW)           # snow on the sign
    d.rectangle((4, 6, 9, 7), fill=W_SNOW)
    d.rectangle((w - 10, 6, w - 3, 7), fill=W_SNOW)
    img.paste(t, (12, 11), t)
    return img


TITLE_SCALE = 6


def winter_banner(width, height=88, title="MEME CODER"):
    """Title banner with a transparent background (the sky shows through)."""
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    t = text_image(title, TITLE_SCALE, fg=W_SNOW, outline=W_NAVY, shadow="#06182e", ol=3)
    img.paste(t, ((width - t.width) // 2, (height - t.height) // 2), t)
    return img


def campfire_frames(scale=4, n=6):
    """Flickering campfire: n frames of a flame on crossed logs (transparent background)."""
    import random
    base = [2, 4, 6, 8, 9, 8, 6, 4, 2]
    frames = []
    for k in range(n):
        rnd = random.Random(k * 17 + 5)
        img = Image.new("RGBA", (9 * scale, 15 * scale), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        bottom = 9                                       # flame rows 0..9, logs below
        for c, b in enumerate(base):
            h = max(1, b + rnd.choice((-2, -1, 0, 0, 1)))
            for r in range(h):                           # r = cells above the bottom
                y = bottom - r
                if r >= h - 1:
                    col = "#e8381f"                      # red tips
                elif abs(c - 4) <= 1 and r < h - 3:
                    col = "#fff27a" if r < 2 else "#ffd23a"
                else:
                    col = "#ff8a1e"
                d.rectangle((c * scale, y * scale, (c + 1) * scale - 1, (y + 1) * scale - 1), fill=col)
        for _ in range(2):                               # sparks
            sx, sy = rnd.randrange(1, 8), rnd.randrange(0, 3)
            d.rectangle((sx * scale, sy * scale, sx * scale + scale // 2, sy * scale + scale // 2),
                        fill="#ffd23a")
        _grid(d, _LOGS, 0, 10 * scale, scale, {"b": "#6b3f1f"})
        frames.append(img)
    return frames


def snow_mound(d, x0, x1, y, h=8):
    """A small pixel snow bank the decor stands on."""
    d.rectangle((x0 + 8, y - h, x1 - 8, y - 1), fill=W_SNOW)
    d.rectangle((x0, y - h + 4, x1, y - 1), fill=W_SNOW)
    d.rectangle((x0, y - 2, x1, y - 1), fill=W_SNOW_SHADE)


def winter_scene(width, height, pines=(), mounds=(), seed=7, scale=3):
    """Full background: gradient sky + snow, snow banks [(x0, x1, y)] and pines [(x, ground_y)]."""
    img = snowfall(gradient(width, height), seed)
    d = ImageDraw.Draw(img)
    for x0, x1, y in mounds:
        snow_mound(d, x0, x1, y)
    p = pine(scale)
    for x, gy in pines:
        img.alpha_composite(p, (max(0, x), max(0, gy - p.height)))
    return img


# ------------------------------------------------- Santa, snowman, gifts --
_SLEIGH = [
    "......RRRW..........",
    ".....RRRRR..........",
    ".....WWWWW..........",
    ".....SSSS...........",
    ".....WWWW...........",
    "....RRRRRR..........",
    "KKKRRRRRRRRKKKKKKKK.",
    "KGGGGGGGGGGGGGGGGGK.",
    "KRRRRRRRRRRRRRRRRRKK",
    ".KRRRRRRRRRRRRRRRK.K",
    "..KKKKKKKKKKKKKKK..K",
    ".Y...............YY.",
    "YYYYYYYYYYYYYYYYYY..",
]
_DEER_TOP = [
    "..........a.a...",
    "...........aa...",
    "..........bbbb..",
    "..........bbbbbN",
    ".bbbbbbbbbbb....",
    "bbbbbbbbbbbb....",
    ".bbbbbbbbbb.....",
]
_DEER_LEGS = (["..b......b......", ".b.b....b.b....."],      # gallop frame A
              [".b........b.....", "b..b....b..b...."])      # gallop frame B
_SNOWMAN = [
    ".....KKKK.....",
    ".....KKKK.....",
    "....KKKKKK....",
    "....WWWWWW....",
    "...WWKWWKWW...",
    "...WWWOOWWW...",
    "...WWWWWWWW...",
    "....RRRRRR....",
    "..T.WWWWWW.T..",
    "...TWWKWWWT...",
    "...WWWWWWWW...",
    "..WWWWKWWWWW..",
    "..WWWWWWWWWW..",
    ".WWWWWWWWWWWW.",
    ".WWWWWKWWWWWW.",
    ".WWWWWWWWWWWW.",
    "..WWWWWWWWWW..",
    "...WWWWWWWW...",
]
_SANTA_COLORS = {"R": "#d62828", "W": "#ffffff", "S": "#f2c29b", "K": "#5a1010",
                 "G": "#f2c94c", "Y": "#c9a227", "a": "#e8d4a0", "b": "#8b5a2b", "N": "#ff2a2a"}


def santa_frames(scale=3):
    """Santa in his sleigh pulled by two reindeer (2 gallop frames, transparent)."""
    frames = []
    for legs in _DEER_LEGS:
        w, h = 20 + 3 + 16 + 2 + 16, 13
        img = Image.new("RGBA", (w * scale, h * scale), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        _grid(d, _SLEIGH, 0, 0, scale, _SANTA_COLORS)
        deer = _DEER_TOP + legs
        for k, x in enumerate((23, 41)):
            colors = dict(_SANTA_COLORS)
            if k == 0:
                colors["N"] = _SANTA_COLORS["b"]        # only the lead reindeer has the red nose
            _grid(d, deer, x * scale, 4 * scale, scale, colors)
        y = 9 * scale                                   # reins
        d.rectangle((19 * scale, y, 24 * scale, y + max(1, scale // 2)), fill="#f2c94c")
        d.rectangle((35 * scale, y, 42 * scale, y + max(1, scale // 2)), fill="#f2c94c")
        frames.append(img)
    return frames


def snowman(scale=3):
    img = Image.new("RGBA", (14 * scale, len(_SNOWMAN) * scale), (0, 0, 0, 0))
    _grid(ImageDraw.Draw(img), _SNOWMAN, 0, 0, scale,
          {"K": "#22262e", "W": "#ffffff", "O": "#ff8c1a", "R": "#d62828", "T": "#6b3f1f"})
    return img


def gift(scale=3, color="#2f9e44", ribbon="#f2c94c"):
    img = Image.new("RGBA", (8 * scale, 8 * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 2 * scale, 8 * scale - 1, 8 * scale - 1), fill=color)
    d.rectangle((3 * scale, 2 * scale, 5 * scale - 1, 8 * scale - 1), fill=ribbon)
    d.rectangle((0, 4 * scale, 8 * scale - 1, 5 * scale - 1), fill=ribbon)
    d.rectangle((2 * scale, 0, 3 * scale - 1, 2 * scale - 1), fill=ribbon)     # bow
    d.rectangle((5 * scale, 0, 6 * scale - 1, 2 * scale - 1), fill=ribbon)
    return img


# width of the big "MEME CODER" title in the banner (decor is placed around it)
TITLE_W = text_image("MEME CODER", TITLE_SCALE, fg=W_SNOW, outline=W_NAVY, shadow="#06182e", ol=3).width
