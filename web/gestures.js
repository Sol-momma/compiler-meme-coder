// 11ポーズの判定（classify）と、誤爆防止の状態機械（Stabilizer）。
// meme_coder/gestures.py（本物）を JavaScript に移植したもの。判定式・しきい値・優先順位は本物と同じ。
// MediaPipe には依存せず、画素の座標のリストだけを受け取る。
//
//   hands : 手のリスト。1本 = 21点の [x, y]
//   pose  : 体の33点の [x, y, visibility]、または null
//
// 本物との違い（意図したもの）:
//   - hold_seconds は本物では 1.0 秒。発表デモ用の指定（0.6〜0.8秒）に合わせて 0.7 秒にした。
//   - cooldown_seconds は本物では 1.0 秒。同じく指定に合わせて 1.2 秒にした。
//   - Web では毎フレーム判定するので、判定が1フレームだけ抜けても保持が途切れないよう、
//     label が null のフレームは release_seconds（0.4秒）たつまで「なし」として扱わない。

export const CFG = {
  hold_seconds: 0.7, // 本物: 1.0
  release_seconds: 0.4,
  cooldown_seconds: 1.2, // 本物: 1.0
  typing_pause_seconds: 1.5,

  finger_ext_ratio: 1.10,
  near_mouth: 0.28,
  near_eye: 0.40,
  near_temple: 0.25,
  prayer_wrist: 0.45,
  prayer_tips: 0.25,
  heart_tips: 0.22,
  duck_tips: 0.35,
  thumbs_apart: 0.45,
  head_reach: 0.90,
  min_visibility: 0.5,
  cross_margin: 0.10,
};

// MediaPipe Pose の番号
const NOSE = 0, L_EYE = 2, L_EYE_OUT = 3, R_EYE = 5, R_EYE_OUT = 6, L_EAR = 7, R_EAR = 8, MOUTH_L = 9, MOUTH_R = 10;
const L_SH = 11, R_SH = 12, L_WR = 15, R_WR = 16;
// MediaPipe Hand の番号
const WRIST = 0, THUMB_TIP = 4, INDEX_MCP = 5, INDEX_TIP = 8, MIDDLE_MCP = 9, MIDDLE_TIP = 12;
const FINGERS = [[8, 6], [12, 10], [16, 14], [20, 18]];

const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const round = (x, n = 0) => { const k = 10 ** n; return Math.round(x * k) / k; };

export class Hand {
  constructor(pts) {
    this.p = pts;
    this.palm = Math.max(d(pts[WRIST], pts[MIDDLE_MCP]), 1e-6);
    const r = CFG.finger_ext_ratio;
    this.ext = FINGERS.map(([t, j]) => d(pts[WRIST], pts[t]) > r * d(pts[WRIST], pts[j]));
    this.n_ext = this.ext.filter(Boolean).length;
    const idx = [0, 5, 9, 13, 17];
    this.center = [idx.reduce((s, i) => s + pts[i][0], 0) / 5, idx.reduce((s, i) => s + pts[i][1], 0) / 5];
  }
  get open() { return this.n_ext >= 4; }
  get pointing() { return this.ext[0] && !this.ext.slice(1).some(Boolean); }
  get thumbs_up() {
    if (this.n_ext > 0) return false;
    let othersTop = Infinity;
    for (let i = 5; i < 21; i++) othersTop = Math.min(othersTop, this.p[i][1]);
    const thumbOut = d(this.p[THUMB_TIP], this.p[INDEX_MCP]) > 0.5 * this.palm;
    return thumbOut && this.p[THUMB_TIP][1] < othersTop - 0.15 * this.palm;
  }
  get thumbs_down() {
    if (this.n_ext > 0) return false;
    let othersBottom = -Infinity;
    for (let i = 5; i < 21; i++) othersBottom = Math.max(othersBottom, this.p[i][1]);
    const thumbOut = d(this.p[THUMB_TIP], this.p[INDEX_MCP]) > 0.5 * this.palm;
    return thumbOut && this.p[THUMB_TIP][1] > othersBottom + 0.15 * this.palm;
  }
  get fist() { return !this.ext[0] && this.n_ext <= 1 && !this.thumbs_up; }
}

const vis = (pose, ...ids) => ids.every((i) => pose[i][2] >= CFG.min_visibility);

export function classify(handPtsList, pose, frameW, frameH) {
  const hands = handPtsList.map((p) => new Hand(p));
  const info = { hands: hands.length };

  // 物差しは肩幅。肩が見えないときは手の大きさから見積もる。
  let sw = null;
  if (pose && vis(pose, L_SH, R_SH)) sw = d(pose[L_SH], pose[R_SH]);
  else if (hands.length) sw = hands[0].palm * 3.5;
  if (!sw) return [null, info];
  info.sw = round(sw);
  const face = pose !== null && pose !== undefined && vis(pose, L_EYE, R_EYE, MOUTH_L, MOUTH_R);
  const mouth = face ? mid(pose[MOUTH_L], pose[MOUTH_R]) : null;

  // ---- 両手のポーズ（いちばん特徴がはっきりしているので先に見る） ----
  if (hands.length >= 2) {
    const a = hands[0], b = hands[1];
    const wristD = d(a.p[WRIST], b.p[WRIST]) / sw;
    const indexD = d(a.p[INDEX_TIP], b.p[INDEX_TIP]) / sw;
    const thumbD = d(a.p[THUMB_TIP], b.p[THUMB_TIP]) / sw;
    const middleD = d(a.p[MIDDLE_TIP], b.p[MIDDLE_TIP]) / sw;
    Object.assign(info, { wrist: round(wristD, 2), index: round(indexD, 2), thumb: round(thumbD, 2) });

    // Frog: 開いた両手のひらを合わせる
    if (a.open && b.open && wristD < CFG.prayer_wrist && middleD < CFG.prayer_tips) return ["while", info];
    // Heart: 指を曲げ、人差し指の先どうし・親指の先どうしがつく
    if (!a.open && !b.open && indexD < CFG.heart_tips && thumbD < CFG.heart_tips) return ["run", info];
    // Duck: 両方の人差し指を向け合う。親指はついていない。口より下。
    const belowMouth = mouth === null || Math.min(a.p[INDEX_TIP][1], b.p[INDEX_TIP][1]) > mouth[1];
    if (a.pointing && b.pointing && indexD < CFG.duck_tips && thumbD > CFG.heart_tips && belowMouth) return ["print", info];
    // Cat: 両手の親指を立てる。手は離れている。
    if (a.thumbs_up && b.thumbs_up && wristD > CFG.thumbs_apart) return ["end", info];
  }

  // ---- Shocked: 両手を頭に（体の点だけ） ----
  if (pose && vis(pose, NOSE, L_SH, R_SH) && pose[L_WR][2] > 0.3 && pose[R_WR][2] > 0.3) {
    const shY = (pose[L_SH][1] + pose[R_SH][1]) / 2;
    const nose = pose[NOSE];
    const onHead = [L_WR, R_WR].every((w) => pose[w][1] < shY - 0.2 * sw && Math.abs(pose[w][0] - nose[0]) < CFG.head_reach * sw);
    const apart = Math.abs(pose[L_WR][0] - pose[R_WR][0]) > 0.4 * sw;
    if (onHead && apart) return ["array", info];
  }

  // ---- FOR: 両腕を胸の前でクロス（体の点だけ） ----
  if (pose && vis(pose, L_SH, R_SH) && pose[L_WR][2] > 0.3 && pose[R_WR][2] > 0.3) {
    const shDir = pose[L_SH][0] - pose[R_SH][0];
    const wrDir = pose[L_WR][0] - pose[R_WR][0];
    const shY = (pose[L_SH][1] + pose[R_SH][1]) / 2;
    const onChest = [L_WR, R_WR].every((w) => shY - 0.1 * sw < pose[w][1] && pose[w][1] < shY + 1.6 * sw);
    if (shDir * wrDir < 0 && Math.abs(wrDir) > CFG.cross_margin * sw && onChest) return ["for", info];
  }

  // ---- 顔の近くの片手（目と口が必要） ----
  if (face) {
    const eyes = [pose[L_EYE], pose[R_EYE]];
    // Roll safe: 人差し指の先をこめかみ（目尻と耳の間）に
    const temples = [];
    if (vis(pose, L_EYE_OUT, L_EAR)) temples.push(mid(pose[L_EYE_OUT], pose[L_EAR]));
    if (vis(pose, R_EYE_OUT, R_EAR)) temples.push(mid(pose[R_EYE_OUT], pose[R_EAR]));
    for (const h of hands) {
      if (temples.length && h.ext[0]) {
        const dt = Math.min(...temples.map((t) => d(h.p[INDEX_TIP], t))) / sw;
        const dm = d(h.p[INDEX_TIP], mouth) / sw;
        if (dt < CFG.near_temple && dt < dm) { info.temple = round(dt, 2); return ["set", info]; }
      }
    }
    // Crying: こぶしを目に
    for (const h of hands) {
      const de = Math.min(...eyes.map((e) => d(h.center, e))) / sw;
      const dm = d(h.center, mouth) / sw;
      if (h.fist && de < CFG.near_eye && de < dm) { info.eye = round(de, 2); return ["else", info]; }
    }
    // Monkey: 人差し指を唇に
    for (const h of hands) {
      const dm = d(h.p[INDEX_TIP], mouth) / sw;
      const de = Math.min(...eyes.map((e) => d(h.p[INDEX_TIP], e))) / sw;
      if (dm < CFG.near_mouth && dm < de) { info.mouth = round(dm, 2); return ["if", info]; }
    }
  }

  // ---- +1: 開いた片手だけを頭の上へ ----
  const headY = pose && vis(pose, NOSE) ? pose[NOSE][1] : 0.35 * frameH;
  const raised = hands.filter((h) => h.open && h.p[WRIST][1] < headY);
  if (raised.length === 1 && !hands.some((h) => !raised.includes(h) && h.open)) return ["inc", info];
  // ---- -1: 親指を下（親指を立てた手が無いとき） ----
  if (hands.some((h) => h.thumbs_down) && !hands.some((h) => h.thumbs_up)) return ["dec", info];

  return [null, info];
}

// 時間はミリ秒で受け取る（本物は秒）。
export class Stabilizer {
  constructor() { this.reset(); }
  reset() {
    this.candidate = null;
    this.since = 0;
    this.firedLabel = null;
    this.noneSince = null;
    this.cooldownUntil = 0;
  }
  // 戻り値: { fired, cand, prog, cooling }（本物は (fired, candidate, progress) の3つ）
  update(label, now) {
    const cooling = () => now < this.cooldownUntil;
    if (label === null) {
      if (this.noneSince === null) this.noneSince = now;
      if (now - this.noneSince >= CFG.release_seconds * 1000) {
        this.firedLabel = null;
        this.candidate = null;
        return { fired: null, cand: null, prog: 0, cooling: cooling() };
      }
      // Web 用の追加: 短い抜けは直前の候補を保つ
      label = this.candidate;
      if (label === null) return { fired: null, cand: null, prog: 0, cooling: cooling() };
    } else {
      this.noneSince = null;
    }

    if (label !== this.candidate) { this.candidate = label; this.since = now; }
    if (label === this.firedLabel || now < this.cooldownUntil) {
      return { fired: null, cand: label, prog: label === this.firedLabel ? 1 : 0, cooling: cooling() };
    }
    const progress = (now - this.since) / (CFG.hold_seconds * 1000);
    if (progress >= 1) {
      this.firedLabel = label;
      this.cooldownUntil = now + CFG.cooldown_seconds * 1000;
      return { fired: label, cand: label, prog: 1, cooling: true };
    }
    return { fired: null, cand: label, prog: progress, cooling: false };
  }
}

export const HoldGate = Stabilizer; // 以前の名前
export const HOLD_MS = CFG.hold_seconds * 1000;
export const COOLDOWN_MS = CFG.cooldown_seconds * 1000;
