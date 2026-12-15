"""
main.py - Meme Coder: strike a pose in front of the camera -> a meme pops up ->
the matching command is inserted into the editor. Type the rest on the keyboard.

Run:  python main.py
Backup shortcuts (if the camera misbehaves): Ctrl+1..8, F5 = run the program.
"""
import math
import os
import sys
import time
import urllib.request
import tkinter as tk
import tkinter.font as tkfont

import cv2
import numpy as np
from PIL import Image, ImageTk, ImageSequence, ImageDraw, ImageFilter

if sys.platform == "win32":      # sharp rendering on HiDPI / 4K screens (no blurry Windows scaling)
    try:
        import ctypes
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass

import gestures
import mini_lang
import pixel as px

BASE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(BASE, "assets")
MODELS = os.path.join(BASE, "models")
MODEL_URLS = {
    "hand_landmarker.task": "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
                            "hand_landmarker/float16/latest/hand_landmarker.task",
    "pose_landmarker_lite.task": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/"
                                 "pose_landmarker_lite/float16/latest/pose_landmarker_lite.task",
}

CAM_W, CAM_H = 640, 480
POPUP_SIZE = 230          # size of the meme that pops up over the camera
POPUP_SECONDS = 2.5
THUMB_SIZE = 64
BANNER_W = 1200

# Command table: name, meme, template ("|" = where the cursor goes), how to pose
COMMANDS = {
    "print": ("PRINT", "DUCK", "print(|)", "Point both index\nfingers at each other"),
    "set":   ("SET", "ROLL SAFE", "set | = ", "Tap your temple\nwith one finger"),
    "if":    ("IF", "MONKEY", "if | :", "Index finger\non your lips"),
    "else":  ("ELSE", "CRYING", "else :", "Rub your eye\nwith a fist"),
    "while": ("WHILE", "FROG", "while | :", "Press both palms\ntogether"),
    "end":   ("END", "CAT", "end", "Two thumbs up"),
    "array": ("ARRAY", "SHOCKED", "set arr = [|]", "Both hands\non your head"),
    "run":   ("RUN", "HEART", None, "Finger heart\nwith both hands"),
    "for":   ("FOR", "DORMAMMU", "for | = 1 to 10 :", "Rock sign with BOTH\nhands at your chest"),
    "inc":   ("+1", "1-UP", "|++", "Raise ONE fist\nabove your head"),
    "dec":   ("-1", "EMOTIONAL DAMAGE", "|--", "One open hand\nflat on your chest"),
}
# DRAFT: longer caption shown in the status line when a command fires (default = meme name).
# Kept out of the pop-up tag on purpose: a long tag would not fit over the camera view.
CAPTIONS = {
    "for": "DORMAMMU, I'VE COME TO BARGAIN",
    "inc": "1-UP!",
    "dec": "EMOTIONAL DAMAGE!",
}
ORDER = ["print", "set", "if", "else", "while", "end", "array", "run", "for", "inc", "dec"]
KEYS = {"for": ("9", "9"), "inc": ("=", "equal"), "dec": ("-", "minus")}   # (shown, Tk key name)
# Keywords shown as a small meme picture inside the code editor (keyword -> command)
INLINE = {"print": "print", "set": "set", "if": "if", "else": "else", "while": "while",
          "end": "end", "for": "for", "++": "inc", "--": "dec"}
ICON_SIZE = 32

SAMPLE = """# Strike a pose to insert a command, type the rest
set x = 3
set arr = [1, 2, 3]
while x > 0 :
    print("x =", x)
    set x = x - 1
end
if len(arr) > 2 :
    print("long array:", arr)
else :
    print("short array")
end
"""

HAND_EDGES = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (5, 9), (9, 10),
              (10, 11), (11, 12), (9, 13), (13, 14), (14, 15), (15, 16), (13, 17), (17, 18),
              (18, 19), (19, 20), (0, 17)]
POSE_EDGES = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16)]
POSE_POINTS = [0, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]


# ------------------------------------------------------------------ helpers
def ensure_models():
    os.makedirs(MODELS, exist_ok=True)
    for name, url in MODEL_URLS.items():
        path = os.path.join(MODELS, name)
        if not os.path.exists(path):
            print(f"Downloading model {name} (first run only)...")
            try:
                urllib.request.urlretrieve(url, path)
            except Exception as e:
                if os.path.exists(path):
                    os.remove(path)
                print(f"  Download failed: {e}\n  Download it manually from {url}\n  and put it in {MODELS}")
                return False
    return True


def placeholder(cmd, size):
    img = Image.new("RGBA", (size, size), px.SKY_DARK)
    t = px.text_image(COMMANDS[cmd][0], 5, fg=px.CYAN, outline=px.NAVY)
    img.paste(t, ((size - t.width) // 2, size // 2 - t.height), t)
    s = px.text_image("NO IMAGE YET", 2, fg=px.CLOUD)
    img.paste(s, ((size - s.width) // 2, size // 2 + 14), s)
    return img


def sharp_thumb(cmd, size, fallback):
    """High-quality small picture of a meme: shrunk once from the ORIGINAL file with
    Lanczos and lightly sharpened (much crisper than shrinking the pop-up image again)."""
    for ext in ("gif", "png", "jpg", "jpeg", "webp"):
        path = os.path.join(ASSETS, f"{cmd}.{ext}")
        if os.path.exists(path):
            img = Image.open(path)
            img.seek(0)
            img = img.convert("RGBA")
            break
    else:
        img = fallback.copy()
    img.thumbnail((size, size), Image.LANCZOS)
    card = Image.new("RGBA", img.size, "white")     # transparent PNGs get a white card
    card.alpha_composite(img)
    return card.filter(ImageFilter.UnsharpMask(radius=1, percent=70, threshold=2))


def load_meme(cmd, size):
    """Load assets/<cmd>.gif|png|jpg - animated GIFs keep all their frames."""
    for ext in ("gif", "png", "jpg", "jpeg", "webp"):
        path = os.path.join(ASSETS, f"{cmd}.{ext}")
        if os.path.exists(path):
            img = Image.open(path)
            frames, durations = [], []
            for f in ImageSequence.Iterator(img):
                fr = f.convert("RGBA")
                fr.thumbnail((size, size))
                bg = Image.new("RGBA", fr.size, "white")   # transparent PNGs get a white card
                bg.paste(fr, (0, 0), fr)
                frames.append(bg)
                durations.append(max(f.info.get("duration", 100), 20) / 1000)
            return frames, durations
    return [placeholder(cmd, size)], [1.0]


def frame_at(frames, durations, t):
    """Pick the GIF frame for time t (seconds)."""
    t = t % sum(durations)
    for fr, du in zip(frames, durations):
        if t < du:
            return fr
        t -= du
    return frames[-1]


def framed(widget_parent, outer=px.W_FRAME, inner=px.W_FRAME_INNER):
    """A two-tone pixel border around a widget (returns the inner frame)."""
    f1 = tk.Frame(widget_parent, bg=outer, padx=2, pady=2)
    f2 = tk.Frame(f1, bg=inner, padx=3, pady=3)
    f2.pack(fill="both", expand=True)
    return f1, f2


# --------------------------------------------------------------- detector --
class Detector:
    def __init__(self):
        import mediapipe as mp
        from mediapipe.tasks import python as mp_python
        from mediapipe.tasks.python import vision
        self.mp = mp
        RM = vision.RunningMode.VIDEO
        self.hand = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=os.path.join(MODELS, "hand_landmarker.task")),
            running_mode=RM, num_hands=2, min_hand_detection_confidence=0.5,
            min_hand_presence_confidence=0.5, min_tracking_confidence=0.5))
        self.pose = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=os.path.join(MODELS, "pose_landmarker_lite.task")),
            running_mode=RM, num_poses=1))
        self.last_ts = 0

    def detect(self, bgr):
        h, w = bgr.shape[:2]
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        image = self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=rgb)
        ts = max(int(time.monotonic() * 1000), self.last_ts + 1)   # timestamps must increase
        self.last_ts = ts
        hr = self.hand.detect_for_video(image, ts)
        pr = self.pose.detect_for_video(image, ts)
        hands = [[(p.x * w, p.y * h) for p in lm] for lm in hr.hand_landmarks]
        pose = None
        if pr.pose_landmarks:
            pose = [(p.x * w, p.y * h, p.visibility if p.visibility is not None else 1.0)
                    for p in pr.pose_landmarks[0]]
        return hands, pose


# --------------------------------------------------------------------- app --
class App:
    def __init__(self, root, detector):
        self.root = root
        self.detector = detector
        self.stab = gestures.Stabilizer()
        self.pause_until = 0.0
        self.popup_cmd, self.popup_start = None, 0.0
        self.hud = ("", 0.0, False)          # (text, progress, paused)
        self.camera_on = True
        self.show_debug = False                 # F12 shows the pose numbers + skeleton
        self.cap = cv2.VideoCapture(0)
        if not self.cap.isOpened():
            self.cap = None

        self.memes = {c: load_meme(c, POPUP_SIZE) for c in ORDER}
        self.images = {}                      # keep PhotoImage references alive
        self.build_ui()
        msgs = []
        if detector is None:
            msgs.append("Could not start MediaPipe - keyboard shortcuts still work.")
        if self.cap is None:
            msgs.append("Could not open the camera - keyboard shortcuts still work.")
        if msgs:
            self.log("\n".join(msgs))
        self.loop()

    # ------------------------------------------------------------------- UI
    def photo(self, key, pil_img):
        self.images[key] = ImageTk.PhotoImage(pil_img)
        return self.images[key]

    def pixel_label(self, parent, key, text, scale=2, fg=px.CYAN, bg=px.SKY, outline=px.NAVY):
        return tk.Label(parent, image=self.photo(key, px.text_image(text, scale, fg=fg, outline=outline)),
                        bg=bg, bd=0)

    def pixel_button(self, parent, key, label, fill, text, text_outline, command):
        img = px.button_image(label, fill=fill, text=text, text_outline=text_outline)
        b = self.skin_leaf(tk.Label(parent, cursor="hand2"), img)
        b.bind("<Button-1>", lambda e: command())
        return b

    # ------------------------------------------------------ winter skin --
    # Tkinter has no transparent widgets. So every label/frame that sits on the
    # sky gets, as its picture, the exact piece of the winter background behind it
    # (plus its own text/button on top). Repainted whenever the layout changes.
    def skin_leaf(self, widget, content):
        """content: a PIL image (text, button...) or a function width -> image."""
        widget.configure(bd=0, padx=0, pady=0, highlightthickness=0, bg=px.W_ICE)
        self.skins[widget] = content
        return widget

    def skin_bg(self, container):
        """Show the winter background behind everything inside this frame."""
        lbl = tk.Label(container, bd=0, padx=0, pady=0, highlightthickness=0, anchor="nw", bg=px.W_ICE)
        lbl.place(x=0, y=0, relwidth=1, relheight=1)
        lbl.lower()
        self.skins[lbl] = None
        return container

    def sign_label(self, parent, key, text):
        return self.skin_leaf(tk.Label(parent), px.sign_image(text))

    def set_content(self, widget, content):
        self.skins[widget] = content
        self.painted.pop(widget, None)
        self.paint(widget)

    PINE_SCALE, FIRE_SCALE = 3, 5

    def background(self, top):
        w, h = top.winfo_width(), top.winfo_height()
        deco = self.title_decor()
        area = self.santa_area() if top is self.root else None
        key = (w, h, deco, area)
        if self.bgs.get(top, (None,))[0] != key:
            (px_, gy), (fx, fy) = deco
            pw = self.pine_w
            fw = self.fire_frames[self.FIRE_SCALE][0].width
            mounds = [(px_ - 10, px_ + pw + 10, gy + 4), (fx - 10, fx + fw + 10, gy + 4)]
            img = px.winter_scene(w, h, [(px_, gy)], mounds, scale=self.PINE_SCALE)
            if area:
                self.winter_corner(img, area)
            elif top is self.root:
                self.sleigh.place_forget()                # no room under the camera
            self.bgs[top] = (key, img)
            self.fire.place(x=fx, y=fy)
            self.fire.lift()
        return self.bgs[top][1]

    # ---- empty corner under the camera: snowman + gifts, Santa flying across --
    def santa_area(self):
        """(x, y, w, h) of the free space between the camera column and the ground."""
        left, ground = self.left_col, getattr(self.root, "ground", None)
        if ground is None:
            return None
        x, y = left.winfo_x(), left.winfo_y() + left.winfo_height() + 4
        w, h = left.winfo_width(), ground.winfo_y() - y
        return (x, y, w, h) if w > 50 and h > 30 else None

    def winter_corner(self, img, area):
        x, y, w, h = area
        man = self.snowman_img
        sleigh_h = self.santa[0].height + 2 * self.SANTA_BOB
        if h >= man.height + 6:                         # snowman + two gifts on the ground
            gy = y + h - 2
            mx = x + w - man.width - 10
            d = ImageDraw.Draw(img)
            px.snow_mound(d, mx - 110, x + w + 4, gy + 2)
            img.alpha_composite(man, (mx, gy - man.height))
            for i, g in enumerate(self.gift_imgs):
                img.alpha_composite(g, (mx - 30 - i * (g.width + 6) - g.width, gy - g.height))
        if h >= sleigh_h:                              # sky lane for the sleigh, above the snowman
            self.sleigh.place(x=x, y=y + 2, width=w, height=sleigh_h)
            self.sleigh.lift()
            self.sleigh_w = w
        else:
            self.sleigh.place_forget()

    SANTA_BOB = 4

    def animate_santa(self):
        self.santa_t += 1
        if self.sleigh.winfo_ismapped() and self.sleigh_w:
            frames, w = self.santa, self.sleigh_w
            sw, sh = frames[0].size
            cycle = w + sw + 240                       # short pause off-screen between passes
            x = (self.santa_t * 4) % cycle - sw
            bob = round(self.SANTA_BOB * math.sin(self.santa_t / 6))
            strip = Image.new("RGBA", (w, sh + 2 * self.SANTA_BOB), (0, 0, 0, 0))
            if -sw < x < w:                              # clip at both edges of the lane
                frame = frames[(self.santa_t // 4) % 2].crop((max(0, -x), 0, min(sw, w - x), sh))
                strip.alpha_composite(frame, (max(0, x), self.SANTA_BOB + bob))
            self.set_content(self.sleigh, strip)
        self.root.after(50, self.animate_santa)

    def title_decor(self):
        """MEME CODER in the middle: one pine on its left, one campfire on its right."""
        b = self.banner
        gy = b.winfo_y() + b.winfo_height() - 4
        title_l = b.winfo_x() + (b.winfo_width() - px.TITLE_W) // 2
        title_r = title_l + px.TITLE_W
        fire = self.fire_frames[self.FIRE_SCALE][0]
        return (title_l - 30 - self.pine_w, gy), (title_r + 30, gy - fire.height)

    def animate_fire(self):
        self.fire_i += 1
        if self.fire.winfo_ismapped():
            frames = self.fire_frames[self.FIRE_SCALE]
            self.set_content(self.fire, frames[self.fire_i % len(frames)])
        self.root.after(120, self.animate_fire)

    def paint(self, widget):
        if not widget.winfo_exists():
            self.skins.pop(widget, None)
            return
        content = self.skins[widget]
        top = widget.winfo_toplevel()
        if top.winfo_width() < 2:
            return
        x = widget.winfo_rootx() - top.winfo_rootx()
        y = widget.winfo_rooty() - top.winfo_rooty()
        if callable(content):
            content = content(max(1, widget.winfo_width()))
        if content is None:
            w, h = widget.winfo_width(), widget.winfo_height()
        else:
            w, h = content.size
        if w < 2 or h < 2:
            return
        bg = self.background(top)
        state = (x, y, w, h, id(content), id(bg))
        if self.painted.get(widget) == state:          # nothing changed: skip (less lag)
            return
        self.painted[widget] = state
        img = bg.crop((x, y, x + w, y + h))
        if content is not None:
            img.alpha_composite(content.convert("RGBA"))
        widget.configure(image=self.photo(f"skin_{widget}", img))

    def reskin(self, top=None):
        self._reskin_job = None
        for widget in list(self.skins):
            if widget.winfo_exists() and (top is None or widget.winfo_toplevel() is top):
                self.paint(widget)

    def schedule_reskin(self, event=None):
        if getattr(self, "_reskin_job", None):
            self.root.after_cancel(self._reskin_job)
        self._reskin_job = self.root.after(60, self.reskin)

    def build_ui(self):
        r = self.root
        r.title("Meme Coder - code with memes")
        r.configure(bg=px.W_ICE)
        self.skins, self.bgs, self.painted = {}, {}, {}
        self.pine_w = px.pine(self.PINE_SCALE).width
        self.fire_frames = {self.FIRE_SCALE: px.campfire_frames(self.FIRE_SCALE)}
        self.fire_i = 0
        self.root.after(500, self.animate_fire)
        root_bg = tk.Label(r, bd=0, padx=0, pady=0, highlightthickness=0, anchor="nw")
        root_bg.place(x=0, y=0, relwidth=1, relheight=1)
        self.skins[root_bg] = None
        r.bind("<Configure>", self.schedule_reskin, add="+")
        families = set(tkfont.families())
        mono_family = next((f for f in ("Consolas", "Cascadia Mono", "Menlo", "DejaVu Sans Mono", "Courier New")
                            if f in families), "TkFixedFont")
        mono = tkfont.Font(family=mono_family, size=14)
        code_font = tkfont.Font(family=mono_family, size=12)      # smaller code text, memes keep their size
        self.fonts = (code_font, mono)
        small = tkfont.Font(family=mono_family, size=9)

        # title banner
        self.banner = self.skin_leaf(tk.Label(r), px.winter_banner(BANNER_W))
        self.banner.grid(row=0, column=0, columnspan=2, pady=(4, 0))
        self.fire = self.skin_leaf(tk.Label(r), None)          # animated campfire (placed later)
        self.sleigh = self.skin_leaf(tk.Label(r), None)        # Santa flying under the camera
        self.sleigh_w, self.santa_t = 0, 0
        self.santa = px.santa_frames(4)
        self.snowman_img = px.snowman(3)
        self.gift_imgs = [px.gift(4), px.gift(4, "#d62828", "#f2c94c")]
        self.root.after(600, self.animate_santa)

        # left: camera + status
        left = self.left_col = self.skin_bg(tk.Frame(r, bg=px.W_ICE))
        left.grid(row=1, column=0, padx=(14, 10), pady=6, sticky="n")
        self.sign_label(left, "h_cam", "CAMERA").pack(anchor="w", pady=(0, 4))
        outer, inner = framed(left)
        outer.pack()
        self.cam_label = tk.Label(inner, bg="black", bd=0)
        self.cam_label.pack()
        self.status = self.skin_leaf(tk.Label(left), None)
        self.status.pack(anchor="w", pady=(8, 0))
        self.set_status("STRIKE A POSE!")

        # right: editor, buttons, output
        right = self.right_col = self.skin_bg(tk.Frame(r, bg=px.W_ICE))
        right.grid(row=1, column=1, padx=(0, 14), pady=6, sticky="nsew")
        # right column on a grid: CODE box and OUTPUT/AST box share the height 3 : 2
        right.columnconfigure(0, weight=1)
        right.rowconfigure(1, weight=3, uniform="boxes")
        right.rowconfigure(4, weight=2, uniform="boxes")
        self.sign_label(right, "h_code", "CODE").grid(row=0, column=0, sticky="w", pady=(0, 4))
        outer, inner = framed(right)
        outer.grid(row=1, column=0, sticky="nsew")
        self.editor = tk.Text(inner, width=50, height=18, font=code_font, bg=px.NAVY, fg="#e6fbff",
                              insertbackground=px.STAR, insertwidth=3, selectbackground="#2f7fd1",
                              undo=True, wrap="none", bd=0, padx=8, pady=6)
        self.editor.pack(fill="both", expand=True)
        self.editor.insert("1.0", SAMPLE)
        self.editor.tag_configure("flash", background="#1f5fa0")
        self.editor.bind("<KeyPress>", self.on_type, add="+")
        self.editor.bind("<Return>", self.smart_enter)
        self.editor.bind("<Tab>", self.tab)
        self.editor.bind("<BackSpace>", self.backspace)
        self.editor.bind("<KeyRelease>", lambda e: self.memeify(), add="+")
        self.editor.bind("<<Copy>>", self.copy_code)
        self.editor.bind("<<Cut>>", self.cut_code)
        self.editor.bind("<<Undo>>", self.undo_code)       # Tk's own undo can't track pictures,
        self.editor.bind("<<Redo>>", self.redo_code)       # so undo/redo work on the real code
        self.history, self.future = [], []
        self.root.after_idle(self.memeify)

        bar = self.skin_bg(tk.Frame(right, bg=px.W_ICE))
        bar.grid(row=2, column=0, sticky="ew", pady=10)
        self.pixel_button(bar, "b_run", "RUN  F5", px.GREEN, "#ffffff", px.INK,
                          lambda: self.trigger("run")).pack(side="left")
        self.pixel_button(bar, "b_clear", "CLEAR", px.W_BUTTON, px.INK, None,
                          lambda: self.editor.delete("1.0", "end")).pack(side="left", padx=10)
        self.cam_btn = self.pixel_button(bar, "b_cam", "CAMERA OFF", px.W_BUTTON, px.INK, None,
                                         self.toggle_camera)
        self.cam_btn.pack(side="left")
        r.bind_all("<F12>", lambda e: self.toggle_debug())

        # OUTPUT | AST: two wooden-sign tabs sharing one panel
        tabs = self.skin_bg(tk.Frame(right, bg=px.W_ICE))
        tabs.grid(row=3, column=0, sticky="w", pady=(0, 4))
        self.tab_signs = {}
        for name in ("OUTPUT", "AST"):
            lbl = self.skin_leaf(tk.Label(tabs, cursor="hand2"), None)
            lbl.pack(side="left", padx=(0, 8))
            lbl.bind("<Button-1>", lambda e, n=name: self.show_tab(n))
            self.tab_signs[name] = lbl
        outer, inner = framed(right)
        outer.grid(row=4, column=0, sticky="nsew")
        self.console = tk.Text(inner, width=50, height=12, font=mono, bg="#041a33", fg="#8dff6a",
                               state="disabled", bd=0, padx=8, pady=6)
        self.console.pack(fill="both", expand=True)
        self.ast_text = tk.Text(inner, width=50, height=12, font=mono, bg="#041a33", fg="#e6fbff",
                                state="disabled", bd=0, padx=8, pady=6, wrap="none", cursor="arrow")
        self.ast_text.tag_configure("node", foreground=px.STAR)
        self.ast_text.tag_configure("hover", background="#1f5fa0")
        self.editor.tag_configure("astline", background="#1f5fa0")
        self.show_tab("OUTPUT")

        # ground strip with the legend: meme + command + shortcut (click it; hover = how to pose)
        r.ground = self.skin_leaf(tk.Label(r), lambda w: px.snow_ground(w))      # snow on the ground
        r.ground.grid(row=2, column=0, columnspan=2, sticky="ew", pady=(6, 0))
        tk.Frame(r, bg="#3f2818", height=4).grid(row=3, column=0, columnspan=2, sticky="ew")
        legend = tk.Frame(r, bg=px.DIRT)
        legend.grid(row=4, column=0, columnspan=2, sticky="ew")
        inner_legend = tk.Frame(legend, bg=px.DIRT)
        inner_legend.pack(fill="x", padx=10, pady=8)
        for i, cmd in enumerate(ORDER):
            name, meme, _, how = COMMANDS[cmd]
            frames, _ = self.memes[cmd]
            th = sharp_thumb(cmd, THUMB_SIZE, frames[0])
            card = Image.new("RGBA", (THUMB_SIZE + 6, THUMB_SIZE + 6), px.INK)   # same size for all
            card.paste(th, (3 + (THUMB_SIZE - th.width) // 2, 3 + (THUMB_SIZE - th.height) // 2), th)
            cell = tk.Frame(inner_legend, bg=px.DIRT, cursor="hand2")
            cell.grid(row=0, column=i, sticky="n")                  # spread evenly
            inner_legend.columnconfigure(i, weight=1, uniform="legend")
            pic = tk.Label(cell, image=self.photo(f"th_{cmd}", card), bg=px.DIRT, bd=0)
            pic.pack(side="top")
            col = tk.Frame(cell, bg=px.DIRT)
            col.pack(side="top", pady=(3, 0))
            title = self.pixel_label(col, f"lg_{cmd}", name, 2, fg=px.STAR, bg=px.DIRT, outline=px.INK)
            title.pack()
            sub = tk.Label(col, text=f"Ctrl+{KEYS.get(cmd, (i + 1,))[0]}", font=small, fg=px.CLOUD, bg=px.DIRT)
            sub.pack()
            hint = f"{meme}: " + how.replace("\n", " ").upper()
            for w in (cell, pic, col, title, sub):
                w.bind("<Button-1>", lambda e, c=cmd: self.trigger(c))
                w.bind("<Enter>", lambda e, h=hint: self.set_status(h, small=True))
                w.bind("<Leave>", lambda e: self.set_status(self.last_status))
            r.bind_all(f"<Control-Key-{KEYS.get(cmd, (0, i + 1))[1]}>", lambda e, c=cmd: (self.trigger(c), "break")[1])
        r.bind_all("<F5>", lambda e: self.trigger("run"))

        r.columnconfigure(1, weight=1)
        r.rowconfigure(1, weight=1)
        self.cam_size = (CAM_W, CAM_H)
        self.root.after(250, self.fit_screen)     # after the pictures are painted (real sizes)

    def match_output(self):
        """Ask for an OUTPUT/AST box 2/3 as tall as the CODE box (the grid keeps 3 : 2)."""
        code_font, mono = self.fonts
        lines = int(self.editor.cget("height")) * code_font.metrics("linespace")
        n = max(3, round(lines * 2 / 3 / mono.metrics("linespace")))     # OUTPUT = 2/3 of CODE
        self.console.configure(height=n)
        self.ast_text.configure(height=n)

    def fit_screen(self):
        """On a small screen (not fullscreen), shrink the code/output boxes and then the
        camera view until the whole window, meme bar included, fits on the screen."""
        r = self.root
        self.match_output()
        self.reskin()
        avail = r.winfo_screenheight() - 90             # title bar + taskbar
        for _ in range(60):
            r.update_idletasks()
            if r.winfo_reqheight() <= avail:
                break
            left_h, right_h = self.left_col.winfo_reqheight(), self.right_col.winfo_reqheight()
            ed = int(self.editor.cget("height"))
            if right_h >= left_h and ed > 6:
                self.editor.configure(height=ed - 1)
                self.match_output()
            elif right_h < left_h and self.cam_size[1] > 270:
                h = self.cam_size[1] - 15
                self.cam_size = (h * CAM_W // CAM_H, h)
                self.cam_label.configure(image=self.photo("cam", Image.new("RGB", self.cam_size)))
            else:
                break
        r.update_idletasks()
        x = max(0, (r.winfo_screenwidth() - r.winfo_reqwidth()) // 2)
        r.geometry(f"+{x}+0")
        try:                                     # open maximized (full screen) by default
            r.state("zoomed")                    # Windows / macOS
        except tk.TclError:
            try:
                r.attributes("-zoomed", True)    # Linux
            except tk.TclError:
                pass

    def set_status(self, text, small=False):
        """Pixel status line under the camera. small=True is used for legend hover hints."""
        if not small:
            self.last_status = text
        img = px.text_image(text, 2, fg=px.W_SNOW, outline=px.W_NAVY)
        self.set_content(self.status, img)

    def log(self, text):
        self.console.configure(state="normal")
        self.console.delete("1.0", "end")
        self.console.insert("1.0", text)
        self.console.configure(state="disabled")

    def toggle_camera(self):
        self.camera_on = not self.camera_on
        label = "CAMERA OFF" if self.camera_on else "CAMERA ON"
        img = px.button_image(label, fill=px.W_BUTTON, text=px.INK)
        self.set_content(self.cam_btn, img)
        self.stab.reset()

    def toggle_debug(self):
        self.show_debug = not self.show_debug

    # ------------------------------------------------------------- keyboard
    def on_type(self, event=None):
        # While typing, pause pose detection so your hands don't fire commands
        if event is not None and event.keysym in ("Control_L", "Control_R", "F5"):
            return
        self.pause_until = time.monotonic() + gestures.CFG["typing_pause_seconds"]

    def line_info(self):
        text = self.code_of("insert linestart", "insert lineend")
        return text, len(text) - len(text.lstrip(" "))

    def smart_enter(self, event=None):
        self.on_type()
        text, indent = self.line_info()
        if text.rstrip().endswith(":"):      # after if/while/else: new line + indent
            self.editor.mark_set("insert", "insert lineend")
            indent += 4
        self.editor.insert("insert", "\n" + " " * indent)
        self.editor.see("insert")
        return "break"

    def tab(self, event=None):
        # Tab jumps past the rest of the template (e.g. out of "print(...)"),
        # otherwise it inserts 4 spaces.
        self.on_type()
        rest = self.code_of("insert", "insert lineend")
        if rest.strip():
            self.editor.mark_set("insert", "insert lineend")
        else:
            self.editor.insert("insert", "    ")
        return "break"

    def backspace(self, event=None):
        # In the indentation at the start of a line, Backspace removes one whole level (4 spaces)
        self.on_type()
        if self.editor.tag_ranges("sel"):
            return None                        # a selection: normal delete
        before = self.code_of("insert linestart", "insert")
        if before and not before.strip(" "):
            n = (len(before) - 1) % 4 + 1      # back to the previous multiple of 4
            self.editor.delete(f"insert -{n}c", "insert")
            return "break"
        return None

    # ------------------------------------------------------- insert command
    def insert_command(self, cmd):
        ed = self.editor
        text, indent = self.line_info()
        if text.strip():                      # current line has code -> open a new line below
            if text.rstrip().endswith(":"):
                indent += 4
            ed.mark_set("insert", "insert lineend")
            ed.insert("insert", "\n")
        else:                                  # empty line -> reuse it
            ed.delete("insert linestart", "insert lineend")
        if cmd in ("else", "end"):             # else/end step one level out
            indent = max(0, indent - 4)
        ed.insert("insert", " " * indent)

        start = ed.index("insert")
        template = COMMANDS[cmd][2]
        before, _, after = template.partition("|")
        ed.insert("insert", before)
        cursor = ed.index("insert")
        ed.insert("insert", after)
        if "|" in template:
            ed.mark_set("insert", cursor)      # cursor jumps to the slot you need to type
        else:                                  # else / end: start the next line already
            body = indent + 4 if cmd == "else" else indent
            ed.insert("insert", "\n" + " " * body)
        ed.tag_add("flash", start, f"{start} lineend")
        self.root.after(600, lambda: ed.tag_remove("flash", "1.0", "end"))
        self.memeify()
        ed.see("insert")
        ed.focus_set()

    # ------------------------------------------------ memes inside the code
    def code_of(self, start, end):
        """The real code between two editor indexes: each meme picture becomes its keyword again."""
        out = []
        for key, value, _ in self.editor.dump(start, end, text=True, image=True):
            if key == "text":
                out.append(value)
            elif key == "image":
                cmd = value.split("#")[0][len("kw_"):]
                out.append(next((k for k, c in INLINE.items() if c == cmd), ""))
        return "".join(out)

    def kw_icon(self, cmd):
        key = f"kw_{cmd}"
        if key not in self.images:
            frames, _ = self.memes[cmd]
            th = sharp_thumb(cmd, ICON_SIZE, frames[0])
            card = Image.new("RGBA", (th.width + 2, th.height + 2), px.STAR)
            card.paste(th, (1, 1), th)
            self.photo(key, card)
            tag = f"tag_{cmd}"                 # hover a picture = see which keyword it is
            name, meme = COMMANDS[cmd][0], COMMANDS[cmd][1]
            kw = next(k for k, c in INLINE.items() if c == cmd)
            self.editor.tag_bind(tag, "<Enter>",
                                 lambda e, h=f"{meme} = {kw.upper()}": self.set_status(h, small=True))
            self.editor.tag_bind(tag, "<Leave>", lambda e: self.set_status(self.last_status))
        return self.images[key]

    def memeify(self):
        """Swap every keyword in the code (not inside strings/comments) for its meme picture.
        A word right before the cursor is left alone until you finish typing it."""
        ed = self.editor
        cur_line, cur_col = map(int, ed.index("insert").split("."))
        last = int(ed.index("end-1c").split(".")[0])
        ident = lambda c: c is not None and (c.isalnum() or c == "_")
        for ln in range(1, last + 1):
            cells = []                          # one entry per column; None = a picture
            for key, value, _ in ed.dump(f"{ln}.0", f"{ln}.end", text=True, image=True):
                if key == "text":
                    cells.extend(value)
                elif key == "image":
                    cells.append(None)
            hits, i, n, quote = [], 0, len(cells), None
            while i < n:
                c = cells[i]
                if quote:                       # inside a string
                    quote = None if c == quote else quote
                    i += 1
                elif c in ('"', "'"):
                    quote, i = c, i + 1
                elif c == "#":                  # comment: stop
                    break
                elif c is not None and (c.isalpha() or c == "_"):
                    j = i
                    while j < n and ident(cells[j]):
                        j += 1
                    word = "".join(cells[i:j])
                    if word in INLINE and not (ln == cur_line and j == cur_col):
                        hits.append((i, j, INLINE[word]))
                    i = j
                elif c in ("+", "-") and i + 1 < n and cells[i + 1] == c:   # x++ / x--
                    k = i - 1
                    while k >= 0 and cells[k] == " ":
                        k -= 1
                    after = cells[i + 2] if i + 2 < n else ""
                    postfix = k >= 0 and (ident(cells[k]) or cells[k] == "]")
                    ends = not (after and (after.isalnum() or after in "_(\"'"))
                    if postfix and ends and not (ln == cur_line and i + 2 == cur_col):
                        hits.append((i, i + 2, INLINE[c * 2]))
                    i += 2
                else:
                    i += 1
            for i, j, cmd in reversed(hits):
                ed.delete(f"{ln}.{i}", f"{ln}.{j}")
                ed.image_create(f"{ln}.{i}", image=self.kw_icon(cmd), name=f"kw_{cmd}", padx=5, pady=3)
                ed.tag_add(f"tag_{cmd}", f"{ln}.{i}")
        code = self.code_of("1.0", "end-1c")      # remember this version for undo
        if not self.history or self.history[-1] != code:
            self.history = self.history[-199:] + [code]
            self.future.clear()

    def set_code(self, code):
        cursor = self.editor.index("insert")
        self.editor.delete("1.0", "end")
        self.editor.insert("1.0", code)
        self.editor.mark_set("insert", cursor)
        self.memeify()
        self.editor.see("insert")

    def undo_code(self, event=None):
        if len(self.history) > 1:
            self.future.append(self.history.pop())
            self.set_code(self.history[-1])
        return "break"

    def redo_code(self, event=None):
        if self.future:
            self.history.append(self.future.pop())
            self.set_code(self.history[-1])
        return "break"

    def copy_code(self, event=None):
        """Copy puts the real code (words, not pictures) on the clipboard."""
        try:
            a, b = self.editor.index("sel.first"), self.editor.index("sel.last")
        except tk.TclError:
            return "break"
        self.root.clipboard_clear()
        self.root.clipboard_append(self.code_of(a, b))
        return "break"

    def cut_code(self, event=None):
        if self.copy_code() and self.editor.tag_ranges("sel"):
            self.editor.delete("sel.first", "sel.last")
        return "break"

    def trigger(self, cmd):
        self.popup_cmd, self.popup_start = cmd, time.monotonic()
        name, meme = COMMANDS[cmd][0], COMMANDS[cmd][1]
        self.set_status(f"{CAPTIONS.get(cmd, meme)} -> {name}")
        if cmd == "run":
            code = self.code_of("1.0", "end-1c")
            self.log(mini_lang.run(code))          # <<< replace with your team's compiler
            self.show_ast(code)
        else:
            self.insert_command(cmd)

    # ---------------------------------------------------------------- AST --
    def show_tab(self, name):
        """Switch the bottom panel between the program OUTPUT and its AST."""
        self.tab = name
        for n, lbl in self.tab_signs.items():
            img = px.sign_image(n)
            if n != name:                          # inactive tab: faded sign
                a = img.getchannel("A").point(lambda v: v * 45 // 100)
                img.putalpha(a)
            self.set_content(lbl, img)
        show, hide = (self.console, self.ast_text) if name == "OUTPUT" else (self.ast_text, self.console)
        hide.pack_forget()
        show.pack(fill="both", expand=True)

    def show_ast(self, code):
        """Fill the AST tab. Hovering a node lights up its line in the code editor."""
        tree = mini_lang.ast_tree(code)
        t = self.ast_text
        t.configure(state="normal")
        t.delete("1.0", "end")
        for tag in t.tag_names():
            if tag.startswith("src"):
                t.tag_delete(tag)
        if isinstance(tree, str):                  # syntax error: show it instead of a tree
            t.insert("end", tree)
        else:
            def draw(node, prefix="", last=True, root=False, src=None):
                label, kids = node
                if "(line " in label:
                    src = int(label.rsplit("(line ", 1)[1].rstrip(")"))
                tags = (f"src{src}",) if src else ()
                t.insert("end", prefix + ("" if root else ("└─ " if last else "├─ ")), tags)
                t.insert("end", label + "\n", tags + (("node",) if kids else ()))
                child_prefix = prefix + ("" if root else ("   " if last else "│  "))
                for n, k in enumerate(kids):
                    draw(k, child_prefix, n == len(kids) - 1, src=src)
            draw(tree, root=True)
            for tag in t.tag_names():
                if tag.startswith("src"):
                    line = int(tag[3:])
                    t.tag_bind(tag, "<Enter>", lambda e, tg=tag, ln=line: self.ast_hover(tg, ln))
                    t.tag_bind(tag, "<Leave>", lambda e: self.ast_hover(None, None))
        t.configure(state="disabled")

    def ast_hover(self, tag, line):
        self.ast_text.tag_remove("hover", "1.0", "end")
        self.editor.tag_remove("astline", "1.0", "end")
        if tag:
            for a, b in zip(*[iter(self.ast_text.tag_ranges(tag))] * 2):
                self.ast_text.tag_add("hover", a, b)
            self.editor.tag_add("astline", f"{line}.0", f"{line}.0 lineend +1c")
            self.editor.see(f"{line}.0")

    # ---------------------------------------------------------- camera loop
    def loop(self):
        now = time.monotonic()
        frame = None
        if self.camera_on and self.cap is not None:
            ok, frame = self.cap.read()
            frame = cv2.resize(cv2.flip(frame, 1), (CAM_W, CAM_H)) if ok else None   # mirror

        info = {}
        if frame is None:
            frame = self.blank_frame()
            self.hud = ("", 0.0, False)
        elif self.detector is not None:
            hands, pose = self.detector.detect(frame)
            label, info = gestures.classify(hands, pose, CAM_W, CAM_H)
            self.draw_landmarks(frame, hands, pose)
            if now < self.pause_until:
                self.stab.reset()
                self.hud = ("PAUSED - TYPING", 0.0, True)
            else:
                fired, cand, prog = self.stab.update(label, now)
                if fired:
                    self.trigger(fired)
                self.hud = (COMMANDS[cand][0] if cand else "", prog, False)

        if self.show_debug and info:
            debug = "  ".join(f"{k}={v}" for k, v in info.items())
            cv2.putText(frame, debug, (10, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1)
        self.show(frame, now)
        self.root.after(10, self.loop)

    def blank_frame(self):
        if getattr(self, "_blank", None) is None:     # night-time winter sky, drawn once
            self._blank = px.snowfall(px.gradient(CAM_W, CAM_H, top=(16, 40, 78), bottom=(58, 108, 168)), 11)
        img = self._blank.copy()
        a = px.text_image("CAMERA OFF" if not self.camera_on else "NO CAMERA", 5,
                          fg=px.W_SNOW, outline=px.W_NAVY)
        b = px.text_image("USE CTRL+1..8 AND F5", 2, fg=px.W_SNOW, outline=px.W_NAVY)
        img.paste(a, ((CAM_W - a.width) // 2, CAM_H // 2 - 50), a)
        img.paste(b, ((CAM_W - b.width) // 2, CAM_H // 2 + 10), b)
        return cv2.cvtColor(np.array(img.convert("RGB")), cv2.COLOR_RGB2BGR)

    def draw_landmarks(self, frame, hands, pose):
        if not self.show_debug:
            return
        for pts in hands:
            for a, b in HAND_EDGES:
                cv2.line(frame, tuple(map(int, pts[a])), tuple(map(int, pts[b])), (128, 255, 100), 2)
            for p in pts:
                cv2.circle(frame, tuple(map(int, p)), 3, (255, 255, 255), -1)
        if pose:
            for a, b in POSE_EDGES:
                if pose[a][2] > 0.5 and pose[b][2] > 0.5:
                    cv2.line(frame, (int(pose[a][0]), int(pose[a][1])),
                             (int(pose[b][0]), int(pose[b][1])), (255, 220, 120), 2)
            for i in POSE_POINTS:
                if pose[i][2] > 0.5:
                    cv2.circle(frame, (int(pose[i][0]), int(pose[i][1])), 4, (255, 220, 120), -1)

    def draw_hud(self, img):
        """Bottom-left game panel: command name + 5 hearts that fill up red."""
        text, progress, paused = self.hud
        if paused:
            label = px.text_image("PAUSED - TYPING", 2, fg=px.CLOUD, outline=px.INK)
        elif text:
            label = px.text_image(f"{text}?" if progress < 1 else f"{text}!", 3,
                                  fg=px.STAR, outline=px.INK)
        else:
            label = px.text_image("STRIKE A POSE!", 2, fg=px.CYAN, outline=px.INK)
        hearts = px.hearts_bar(progress, count=5, scale=5)
        w = max(label.width, hearts.width) + 24
        h = label.height + hearts.height + 26
        x0, y0 = 10, CAM_H - h - 10
        panel = Image.new("RGBA", (w, h), (6, 42, 85, 190))
        d = ImageDraw.Draw(panel)
        d.rectangle((0, 0, w - 1, h - 1), outline=px.CYAN, width=2)
        panel.paste(label, (12, 9), label)
        panel.paste(hearts, (12, label.height + 15), hearts)
        img.paste(panel, (x0, y0), panel)

    def show(self, frame, now):
        img = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
        if self.detector is not None and (self.camera_on and self.cap is not None):
            self.draw_hud(img)
        # meme pop-up over the camera (like the TikTok video)
        if self.popup_cmd and now - self.popup_start < POPUP_SECONDS:
            t = now - self.popup_start
            frames, durs = self.memes[self.popup_cmd]
            meme = frame_at(frames, durs, t)
            scale = min(1.0, 0.6 + t * 3)                       # zoom-in when it appears
            meme = meme.resize((max(1, int(meme.width * scale)), max(1, int(meme.height * scale))))
            x = CAM_W - meme.width - 22
            y = (CAM_H - meme.height) // 2 - 30
            d = ImageDraw.Draw(img)
            d.rectangle((x - 7, y - 7, x + meme.width + 6, y + meme.height + 6), fill=px.INK)
            d.rectangle((x - 4, y - 4, x + meme.width + 3, y + meme.height + 3), fill="white")
            img.paste(meme, (x, y), meme)
            label = px.text_image(COMMANDS[self.popup_cmd][0], 4, fg=px.STAR, outline=px.INK)
            tag = px.button_image(COMMANDS[self.popup_cmd][1], fill=px.GREEN, text="#ffffff",
                                  text_outline=px.INK, scale=2, pad=(8, 4))
            cx = x + meme.width // 2
            img.paste(label, (cx - label.width // 2, y + meme.height + 12), label)
            img.paste(tag, (cx - tag.width // 2, y - tag.height // 2 - 8), tag)
        if self.cam_size != (CAM_W, CAM_H):                  # smaller view on small screens
            img = img.resize(self.cam_size)
        self.cam_label.configure(image=self.photo("cam", img))

    def close(self):
        if self.cap is not None:
            self.cap.release()
        self.root.destroy()


def main():
    detector = None
    if ensure_models():
        try:
            detector = Detector()
        except Exception as e:
            print("Could not start MediaPipe:", e, file=sys.stderr)
    root = tk.Tk()
    app = App(root, detector)
    root.protocol("WM_DELETE_WINDOW", app.close)
    root.mainloop()


if __name__ == "__main__":
    main()
