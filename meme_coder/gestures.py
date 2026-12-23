"""
gestures.py - Pose recognition from MediaPipe landmarks.

This module does NOT depend on MediaPipe: it only takes lists of pixel
coordinates, so it can be tested on its own with fake data.

    hands : list of hands, each hand = 21 points (x, y)
    pose  : 33 body points (x, y, visibility), or None

Commands (each pose copies its meme):
    print  - duck       : both index fingers pointing at each other in front of the chest
    set    - roll safe  : tap your temple with one index finger
    if     - monkey     : index finger on your lips
    else   - crying     : rub your eye with a fist
    while  - frog       : press both palms together (praying)
    end    - cat        : two thumbs up
    array  - shocked    : both hands on your head
    run    - heart      : finger heart with both hands (index tips touch, thumb tips touch)
    for    - here we go again : cross both arms over your chest
    inc    - stonks     : raise ONE open hand above your head        (x++)
    dec    - not stonks : ONE thumb down                              (x--)
"""
import math

# ---------------------------------------------------------------------------
# CONFIG - tune the thresholds here if a pose is not recognised.
# Distances are ratios of the SHOULDER WIDTH (sw), so they do not depend on
# how far you stand from the camera.
# ---------------------------------------------------------------------------
CFG = {
    "hold_seconds": 1.0,          # hold a pose this long to confirm (fills 5 hearts)
    "release_seconds": 0.4,       # drop your hands this long to repeat the same command
    "cooldown_seconds": 1.0,      # pause after each command
    "typing_pause_seconds": 1.5,  # camera pauses while you type

    "finger_ext_ratio": 1.10,     # finger is straight if d(wrist, tip) > ratio * d(wrist, pip)
    "near_mouth": 0.28,           # if   : index tip to mouth
    "near_eye": 0.40,             # else : fist to eye
    "near_temple": 0.25,          # set  : index tip to temple
    "prayer_wrist": 0.45,         # while: wrists close together
    "prayer_tips": 0.25,          # while: middle fingertips close together
    "heart_tips": 0.22,           # run  : index tips touch AND thumb tips touch
    "duck_tips": 0.35,            # print: index tips close to each other
    "thumbs_apart": 0.45,         # end  : hands apart
    "head_reach": 0.90,           # array: wrists within this distance of the nose (sideways)
    "min_visibility": 0.5,
    "cross_margin": 0.10,         # for  : wrists cross over to the other side by at least this much
}

# MediaPipe Pose indices
NOSE, L_EYE, L_EYE_OUT, R_EYE, R_EYE_OUT, L_EAR, R_EAR, MOUTH_L, MOUTH_R = 0, 2, 3, 5, 6, 7, 8, 9, 10
L_SH, R_SH, L_WR, R_WR = 11, 12, 15, 16

# MediaPipe Hand indices
WRIST, THUMB_TIP, INDEX_MCP, INDEX_TIP, MIDDLE_MCP, MIDDLE_TIP = 0, 4, 5, 8, 9, 12
FINGERS = ((8, 6), (12, 10), (16, 14), (20, 18))  # (tip, pip) index/middle/ring/pinky


def _d(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def _mid(a, b):
    return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)


class Hand:
    """Features of one hand."""

    def __init__(self, pts):
        self.p = pts
        self.palm = max(_d(pts[WRIST], pts[MIDDLE_MCP]), 1e-6)
        r = CFG["finger_ext_ratio"]
        self.ext = [_d(pts[WRIST], pts[t]) > r * _d(pts[WRIST], pts[j]) for t, j in FINGERS]
        self.n_ext = sum(self.ext)
        idx = (0, 5, 9, 13, 17)
        self.center = (sum(pts[i][0] for i in idx) / 5, sum(pts[i][1] for i in idx) / 5)

    @property
    def open(self):            # flat open hand
        return self.n_ext >= 4

    @property
    def pointing(self):        # only the index finger is straight
        return self.ext[0] and not any(self.ext[1:])

    @property
    def thumbs_up(self):       # thumb points up, other four fingers folded
        if self.n_ext > 0:
            return False
        others_top = min(self.p[i][1] for i in range(5, 21))
        thumb_out = _d(self.p[THUMB_TIP], self.p[INDEX_MCP]) > 0.5 * self.palm
        return thumb_out and self.p[THUMB_TIP][1] < others_top - 0.15 * self.palm

    @property
    def thumbs_down(self):     # thumb points down, other four fingers folded
        if self.n_ext > 0:
            return False
        others_bottom = max(self.p[i][1] for i in range(5, 21))
        thumb_out = _d(self.p[THUMB_TIP], self.p[INDEX_MCP]) > 0.5 * self.palm
        return thumb_out and self.p[THUMB_TIP][1] > others_bottom + 0.15 * self.palm

    @property
    def fist(self):            # closed fist (index finger folded)
        return not self.ext[0] and self.n_ext <= 1 and not self.thumbs_up


def _vis(pose, *ids):
    return all(pose[i][2] >= CFG["min_visibility"] for i in ids)


def classify(hand_pts_list, pose, frame_w, frame_h):
    """Return (command name or None, debug info dict)."""
    hands = [Hand(p) for p in hand_pts_list]
    info = {"hands": len(hands)}

    # Ruler: shoulder width. If the shoulders are not visible, estimate from hand size.
    sw = None
    if pose and _vis(pose, L_SH, R_SH):
        sw = _d(pose[L_SH], pose[R_SH])
    elif hands:
        sw = hands[0].palm * 3.5
    if not sw:
        return None, info
    info["sw"] = round(sw)
    face = pose is not None and _vis(pose, L_EYE, R_EYE, MOUTH_L, MOUTH_R)
    mouth = _mid(pose[MOUTH_L], pose[MOUTH_R]) if face else None

    # ---- Two-hand poses (checked first: most specific) ---------------------
    if len(hands) >= 2:
        a, b = hands[0], hands[1]
        wrist_d = _d(a.p[WRIST], b.p[WRIST]) / sw
        index_d = _d(a.p[INDEX_TIP], b.p[INDEX_TIP]) / sw
        thumb_d = _d(a.p[THUMB_TIP], b.p[THUMB_TIP]) / sw
        middle_d = _d(a.p[MIDDLE_TIP], b.p[MIDDLE_TIP]) / sw
        info.update(wrist=round(wrist_d, 2), index=round(index_d, 2), thumb=round(thumb_d, 2))

        # Frog: both palms open and pressed together
        if a.open and b.open and wrist_d < CFG["prayer_wrist"] and middle_d < CFG["prayer_tips"]:
            return "while", info
        # Heart: fingers curled, index tips touch + thumb tips touch
        if (not a.open and not b.open and index_d < CFG["heart_tips"]
                and thumb_d < CFG["heart_tips"]):
            return "run", info
        # Duck: both index fingers point at each other, thumbs NOT touching, below the mouth
        below_mouth = mouth is None or min(a.p[INDEX_TIP][1], b.p[INDEX_TIP][1]) > mouth[1]
        if (a.pointing and b.pointing and index_d < CFG["duck_tips"]
                and thumb_d > CFG["heart_tips"] and below_mouth):
            return "print", info
        # Cat: two thumbs up, hands apart
        if a.thumbs_up and b.thumbs_up and wrist_d > CFG["thumbs_apart"]:
            return "end", info

    # ---- Shocked: both hands on the head (pose only) -----------------------
    if pose and _vis(pose, NOSE, L_SH, R_SH) and pose[L_WR][2] > 0.3 and pose[R_WR][2] > 0.3:
        sh_y = (pose[L_SH][1] + pose[R_SH][1]) / 2
        nose = pose[NOSE]
        on_head = all(
            pose[w][1] < sh_y - 0.2 * sw                       # above the shoulders
            and abs(pose[w][0] - nose[0]) < CFG["head_reach"] * sw
            for w in (L_WR, R_WR))
        apart = abs(pose[L_WR][0] - pose[R_WR][0]) > 0.4 * sw   # one on each side
        if on_head and apart:
            return "array", info

    # ---- Here we go again (FOR): arms crossed over the chest (pose only) ----
    if pose and _vis(pose, L_SH, R_SH) and pose[L_WR][2] > 0.3 and pose[R_WR][2] > 0.3:
        sh_dir = pose[L_SH][0] - pose[R_SH][0]
        wr_dir = pose[L_WR][0] - pose[R_WR][0]
        sh_y = (pose[L_SH][1] + pose[R_SH][1]) / 2
        on_chest = all(sh_y - 0.1 * sw < pose[w][1] < sh_y + 1.6 * sw for w in (L_WR, R_WR))
        if sh_dir * wr_dir < 0 and abs(wr_dir) > CFG["cross_margin"] * sw and on_chest:
            return "for", info

    # ---- One hand near the face (needs eyes + mouth) -----------------------
    if face:
        eyes = (pose[L_EYE], pose[R_EYE])
        # Roll safe: index fingertip on the temple (between outer eye corner and ear)
        temples = []
        if _vis(pose, L_EYE_OUT, L_EAR):
            temples.append(_mid(pose[L_EYE_OUT], pose[L_EAR]))
        if _vis(pose, R_EYE_OUT, R_EAR):
            temples.append(_mid(pose[R_EYE_OUT], pose[R_EAR]))
        for h in hands:
            if temples and h.ext[0]:
                dt = min(_d(h.p[INDEX_TIP], t) for t in temples) / sw
                dm = _d(h.p[INDEX_TIP], mouth) / sw
                if dt < CFG["near_temple"] and dt < dm:
                    info["temple"] = round(dt, 2)
                    return "set", info
        # Crying: fist on the eye
        for h in hands:
            de = min(_d(h.center, e) for e in eyes) / sw
            dm = _d(h.center, mouth) / sw
            if h.fist and de < CFG["near_eye"] and de < dm:
                info["eye"] = round(de, 2)
                return "else", info
        # Monkey: index finger on the lips
        for h in hands:
            dm = _d(h.p[INDEX_TIP], mouth) / sw
            de = min(_d(h.p[INDEX_TIP], e) for e in eyes) / sw
            if dm < CFG["near_mouth"] and dm < de:
                info["mouth"] = round(dm, 2)
                return "if", info

    # ---- Stonks (+1): exactly ONE open hand raised above the head -----------
    head_y = pose[NOSE][1] if (pose and _vis(pose, NOSE)) else 0.35 * frame_h
    raised = [h for h in hands if h.open and h.p[WRIST][1] < head_y]
    if len(raised) == 1 and not any(h.open for h in hands if h not in raised):
        return "inc", info
    # ---- Not stonks (-1): a thumb down (and no thumb up) --------------------
    if any(h.thumbs_down for h in hands) and not any(h.thumbs_up for h in hands):
        return "dec", info

    return None, info


class Stabilizer:
    """Debounce: hold a pose long enough to confirm it; after it fires, change pose
    or drop your hands before the same command can fire again."""

    def __init__(self):
        self.reset()

    def reset(self):
        self.candidate = None
        self.since = 0.0
        self.fired_label = None
        self.none_since = None
        self.cooldown_until = 0.0

    def update(self, label, now):
        """Return (command just fired or None, current candidate, progress 0..1)."""
        if label is None:
            if self.none_since is None:
                self.none_since = now
            if now - self.none_since >= CFG["release_seconds"]:
                self.fired_label = None
            self.candidate = None
            return None, None, 0.0
        self.none_since = None

        if label != self.candidate:
            self.candidate, self.since = label, now
        if label == self.fired_label or now < self.cooldown_until:
            return None, label, 1.0 if label == self.fired_label else 0.0

        progress = (now - self.since) / CFG["hold_seconds"]
        if progress >= 1.0:
            self.fired_label = label
            self.cooldown_until = now + CFG["cooldown_seconds"]
            return label, label, 1.0
        return None, label, progress
