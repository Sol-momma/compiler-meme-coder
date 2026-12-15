"""
gestures_proposal.py - DRAFT ONLY (not wired into main.py, not tested on a camera).

Proposed pose rules for the three new memes:
    for  = DORMAMMU          : rock sign (index + pinky up) with BOTH hands at chest height
    inc  = 1-UP              : ONE fist raised above the head
    dec  = EMOTIONAL DAMAGE  : ONE open hand flat on the chest

The real gestures.py was NOT available when this was written. Everything below is
written only against what main.py shows about the data:

    hands, pose = Detector.detect(frame)      # frame is mirrored (cv2.flip) and 640x480
    label, info = gestures.classify(hands, pose, CAM_W, CAM_H)
    fired, cand, prog = gestures.Stabilizer().update(label, now)

    hands : list (0..2 items) of 21 (x, y) tuples, pixel coordinates, y grows downward.
            MediaPipe hand landmark order: 0 wrist, 1-4 thumb, 5-8 index, 9-12 middle,
            13-16 ring, 17-20 pinky (MCP, PIP, DIP, TIP). No handedness is passed.
    pose  : None, or 33 (x, y, visibility) tuples (MediaPipe Pose order:
            0 nose, 2/5 eyes, 11/12 shoulders, 13/14 elbows, 15/16 wrists, ...).
    label : a key of COMMANDS ("for", "inc", ...) or None (assumed: main.py does
            COMMANDS[cand] on the Stabilizer output).
    info  : dict of debug numbers, printed on the camera with F12.

How to merge (when gestures.py arrives):
  1. Remove the old rules for "for" (arms crossed), "inc" (one open hand raised) and
     "dec" (thumb down) from gestures.classify, or they will still fire.
  2. Call classify_new(hands, pose, w, h) inside gestures.classify. Put it BEFORE the
     rules it can be confused with: "array" (both hands on head), "else" (fist at eye),
     "while" (palms together), "run" (finger heart). If the existing code already has
     helpers such as finger_up()/palm_size(), use those instead of the ones here.
  3. Move NEW_CFG into gestures.CFG and tune the numbers with F12 on the real camera.
"""
import math

# All distances are relative (divided by palm size or shoulder width), so they do not
# depend on how far the person stands from the camera. Starting values, not tuned.
NEW_CFG = {
    "extended_ratio": 1.15,    # finger is UP when wrist->tip > ratio * wrist->pip
    "folded_ratio": 1.00,      # finger is DOWN when wrist->tip < ratio * wrist->pip
    "min_visibility": 0.5,     # pose points below this are ignored
    "above_head_palms": 0.5,   # 1-UP: hand centre this many palm sizes above the nose/eyes
    "chest_top": 0.15,         # chest box, in shoulder widths below the shoulder line
    "chest_bottom": 1.10,
    "chest_side_margin": 0.10, # chest box is a bit narrower than the shoulders
    "rock_top": -0.30,         # Dormammu: hands from a little above the shoulders ...
    "rock_bottom": 1.40,       # ... down to the stomach (shoulder widths)
}

FINGERS = {"index": (5, 6, 8), "middle": (9, 10, 12), "ring": (13, 14, 16), "pinky": (17, 18, 20)}


# ----------------------------------------------------------------- helpers --
def _d(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def palm_size(hand):
    """Wrist (0) to middle-finger MCP (9): a scale for this hand."""
    return max(1.0, _d(hand[0], hand[9]))


def hand_center(hand):
    pts = [hand[i] for i in (0, 5, 9, 13, 17)]
    return (sum(p[0] for p in pts) / 5, sum(p[1] for p in pts) / 5)


def finger_state(hand, name, cfg=NEW_CFG):
    """'up', 'down' or 'unsure'. Uses distances to the wrist, so it also works when the
    hand is tilted (not only when fingers point straight up)."""
    _, pip, tip = FINGERS[name]
    r = _d(hand[0], hand[tip]) / max(1.0, _d(hand[0], hand[pip]))
    if r > cfg["extended_ratio"]:
        return "up"
    if r < cfg["folded_ratio"]:
        return "down"
    return "unsure"


def fingers(hand, cfg=NEW_CFG):
    return {n: finger_state(hand, n, cfg) for n in FINGERS}


def is_rock_sign(hand, cfg=NEW_CFG):
    f = fingers(hand, cfg)
    return f["index"] == "up" and f["pinky"] == "up" and f["middle"] == "down" and f["ring"] == "down"


def is_fist(hand, cfg=NEW_CFG):
    return all(s == "down" for s in fingers(hand, cfg).values())


def is_open(hand, cfg=NEW_CFG):
    return sum(s == "up" for s in fingers(hand, cfg).values()) >= 3


def _visible(pose, i, cfg=NEW_CFG):
    return pose is not None and pose[i][2] >= cfg["min_visibility"]


def shoulders(pose, cfg=NEW_CFG):
    """(left_x, right_x, shoulder_y, shoulder_width) or None if not visible."""
    if not (_visible(pose, 11, cfg) and _visible(pose, 12, cfg)):
        return None
    (x1, y1, _), (x2, y2, _) = pose[11], pose[12]
    sw = abs(x1 - x2)
    if sw < 20:                                     # side view / too far: not reliable
        return None
    return min(x1, x2), max(x1, x2), (y1 + y2) / 2, sw


def head_y(pose, cfg=NEW_CFG):
    """Highest visible face point (nose / eyes), or None."""
    ys = [pose[i][1] for i in (0, 2, 5) if _visible(pose, i, cfg)]
    return min(ys) if ys else None


# ------------------------------------------------------------- the 3 rules --
def is_dormammu(hands, pose, w, h, cfg=NEW_CFG):
    """FOR: both hands make the rock sign, at chest height."""
    if len(hands) != 2 or not all(is_rock_sign(hd, cfg) for hd in hands):
        return False
    sh = shoulders(pose, cfg)
    ys = [hand_center(hd)[1] for hd in hands]
    if sh is None:                                  # no body: just "not near the top"
        return all(y > 0.25 * h for y in ys)
    _, _, sy, sw = sh
    return all(sy + cfg["rock_top"] * sw <= y <= sy + cfg["rock_bottom"] * sw for y in ys)


def is_one_up(hands, pose, w, h, cfg=NEW_CFG):
    """INC: exactly one hand above the head, and it is a fist."""
    top = head_y(pose, cfg)
    raised = []
    for hd in hands:
        cy = hand_center(hd)[1]
        limit = (top - cfg["above_head_palms"] * palm_size(hd)) if top is not None else 0.25 * h
        if cy < limit:
            raised.append(hd)
    return len(raised) == 1 and is_fist(raised[0], cfg)


def _in_chest(pt, sh, cfg=NEW_CFG):
    lx, rx, sy, sw = sh
    m = cfg["chest_side_margin"] * sw
    return (lx + m <= pt[0] <= rx - m) and (sy + cfg["chest_top"] * sw <= pt[1] <= sy + cfg["chest_bottom"] * sw)


def is_emotional_damage(hands, pose, w, h, cfg=NEW_CFG):
    """DEC: exactly one open hand on the chest. Needs the shoulders (pose)."""
    sh = shoulders(pose, cfg)
    if sh is None:
        return False
    on_chest = [hd for hd in hands if _in_chest(hand_center(hd), sh, cfg)]
    if len(on_chest) != 1 or not is_open(on_chest[0], cfg):
        return False
    # both wrists on the chest = arms crossed / hands together, not this pose
    wrists = [pose[i] for i in (15, 16) if _visible(pose, i, cfg)]
    return sum(_in_chest(p, sh, cfg) for p in wrists) <= 1


def classify_new(hands, pose, w, h, cfg=NEW_CFG):
    """Returns (label or None, info). Order matters: the most specific rule first."""
    info = {}
    if hands:
        info["fing"] = "|".join("".join({"up": "1", "down": "0", "unsure": "?"}[s]
                                        for s in fingers(hd, cfg).values()) for hd in hands)
    for label, rule in (("for", is_dormammu), ("inc", is_one_up), ("dec", is_emotional_damage)):
        if rule(hands, pose, w, h, cfg):
            return label, info
    return None, info


# --------------------------------------------- quick check with fake data --
def _fake_hand(cx, cy, up, size=60):
    """Upright hand: wrist at the bottom. up = dict finger -> True (extended) / False."""
    hand = [(cx, cy + size)] + [(cx - size * 0.5, cy + size * 0.6)] * 4      # wrist + thumb
    for k, name in enumerate(FINGERS):
        x = cx + (k - 1.5) * size * 0.3
        mcp, pip = (x, cy), (x, cy - size * 0.4)
        if up.get(name):
            dip, tip = (x, cy - size * 0.7), (x, cy - size * 0.95)
        else:                                       # curled back toward the palm
            dip, tip = (x, cy - size * 0.2), (x, cy + size * 0.1)
        hand += [mcp, pip, dip, tip]
    return hand


def _fake_pose(w=640, h=480):
    p = [(0.0, 0.0, 0.0)] * 33
    p[0], p[2], p[5] = (320, 150, 1), (305, 140, 1), (335, 140, 1)
    p[11], p[12] = (400, 250, 1), (240, 250, 1)
    p[15], p[16] = (450, 460, 1), (190, 460, 1)          # wrists down by default
    return p


if __name__ == "__main__":
    ALL = dict.fromkeys(FINGERS, True)
    NONE = dict.fromkeys(FINGERS, False)
    ROCK = {"index": True, "middle": False, "ring": False, "pinky": True}
    pose = _fake_pose()
    cases = {
        "for": ([_fake_hand(270, 330, ROCK), _fake_hand(370, 330, ROCK)], pose),
        "inc": ([_fake_hand(420, 60, NONE)], pose),
        "dec": ([_fake_hand(330, 320, ALL)], pose),
        None: ([_fake_hand(420, 60, ALL)], pose),      # open hand raised = old STONKS pose
    }
    for want, (hands, ps) in cases.items():
        got, info = classify_new(hands, ps, 640, 480)
        print(f"want={want!s:5} got={got!s:5} {'OK' if got == want else 'NG'}  {info}")
