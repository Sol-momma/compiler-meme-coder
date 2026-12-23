// 11ポーズの判定（classify）と、誤爆防止の状態機械（HoldGate）。
// MediaPipe には依存しない純粋な関数・クラスなので、合成したランドマークでテストできる。
//
// 入力の形は元アプリ nelda/main.py の Detector.detect と同じ:
//   hands: 0〜2本。1本につき21点の [x, y]（画素、y は下向き）
//   pose : null、または33点の [x, y, visibility]
// ポーズの定義はスライド4（v17）と nelda/main.py の COMMANDS のポーズ説明。
// 本物の gestures.py はリポジトリに無いので、ルールとしきい値はここで決めたもの（実機で調整が必要）。

export const HOLD_MS = 700;      // この時間おなじポーズを保つと発火
export const COOLDOWN_MS = 1200; // 発火したあと、次に発火できるまでの時間
const GAP_MS = 150;              // 判定が一瞬抜けても、この時間までなら保持を続ける

export const CFG = {
  extendedRatio: 1.15, // 手首→指先 が 手首→第2関節 の何倍より長ければ「伸びている」
  foldedRatio: 1.0,    // 何倍より短ければ「曲がっている」
  minVisibility: 0.5,
};

const FINGERS = { index: [5, 6, 8], middle: [9, 10, 12], ring: [13, 14, 16], pinky: [17, 18, 20] };

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const palmSize = (h) => Math.max(1, dist(h[0], h[9]));
function handCenter(h) {
  const pts = [h[0], h[5], h[9], h[13], h[17]];
  return [pts.reduce((s, p) => s + p[0], 0) / 5, pts.reduce((s, p) => s + p[1], 0) / 5];
}

// 指の状態: 'up'（伸びている）/ 'down'（曲がっている）/ 'mid'
function fingerState(h, name) {
  const [, pip, tip] = FINGERS[name];
  const r = dist(h[0], h[tip]) / Math.max(1, dist(h[0], h[pip]));
  if (r > CFG.extendedRatio) return "up";
  if (r < CFG.foldedRatio) return "down";
  return "mid";
}
function fingers(h) {
  return Object.fromEntries(Object.keys(FINGERS).map((n) => [n, fingerState(h, n)]));
}
const isFist = (h) => Object.values(fingers(h)).every((s) => s === "down");
const isOpen = (h) => Object.values(fingers(h)).filter((s) => s === "up").length >= 3;
function isPointing(h) {
  const f = fingers(h);
  return f.index === "up" && f.middle !== "up" && f.ring !== "up" && f.pinky !== "up";
}
// 親指: 'up'（上向き）/ 'down'（下向き）/ null。ほかの4本が曲がっているときだけ見る。
function thumbDir(h) {
  if (!Object.values(fingers(h)).every((s) => s !== "up")) return null;
  const p = palmSize(h);
  const dy = h[4][1] - h[2][1]; // 親指の付け根(2)から先(4)へ
  if (dy < -0.35 * p && h[4][1] < h[0][1]) return "up";
  if (dy > 0.35 * p && h[4][1] > h[0][1]) return "down";
  return null;
}

// ------------------------------------------------------------ 体の点 --
const visible = (pose, i) => pose && pose[i] && (pose[i][2] ?? 1) >= CFG.minVisibility;
function face(pose) {
  if (!pose) return null;
  const eyes = [2, 5].filter((i) => visible(pose, i)).map((i) => pose[i]);
  const nose = visible(pose, 0) ? pose[0] : null;
  if (!eyes.length && !nose) return null;
  const ears = [7, 8].filter((i) => visible(pose, i)).map((i) => pose[i]);
  const mouth = [9, 10].filter((i) => visible(pose, i)).map((i) => pose[i]);
  const cx = eyes.length ? eyes.reduce((s, p) => s + p[0], 0) / eyes.length : nose[0];
  const eyeY = eyes.length ? eyes.reduce((s, p) => s + p[1], 0) / eyes.length : nose[1];
  let fw = ears.length === 2 ? Math.abs(ears[0][0] - ears[1][0]) : 0;
  if (fw < 10 && eyes.length === 2) fw = Math.abs(eyes[0][0] - eyes[1][0]) * 2.5;
  if (fw < 10) fw = 60;
  const mouthPt = mouth.length ? [mouth.reduce((s, p) => s + p[0], 0) / mouth.length, mouth.reduce((s, p) => s + p[1], 0) / mouth.length] : [cx, eyeY + 0.45 * fw];
  const topY = Math.min(...[0, 2, 5].filter((i) => visible(pose, i)).map((i) => pose[i][1]));
  return { cx, eyeY, fw, eyes, mouth: mouthPt, topY };
}
function shoulders(pose) {
  if (!visible(pose, 11) || !visible(pose, 12)) return null;
  const [x1, y1] = pose[11], [x2, y2] = pose[12];
  const sw = Math.abs(x1 - x2);
  if (sw < 20) return null;
  return { left: Math.min(x1, x2), right: Math.max(x1, x2), y: (y1 + y2) / 2, sw, p11: pose[11], p12: pose[12] };
}

// --------------------------------------------------------- 11のルール --
// 並び順が優先順位。形がはっきりしているもの（ハート・指さし合い・親指）を先に見る。

function isHeart(hands) { // RUN
  if (hands.length !== 2) return false;
  const [a, b] = hands;
  const s = (palmSize(a) + palmSize(b)) / 2;
  return dist(a[8], b[8]) < 0.6 * s && dist(a[4], b[4]) < 0.7 * s && dist(a[8], b[8]) < dist(a[0], b[0]);
}
function isPrint(hands) { // PRINT: 両手の人差し指を向け合う
  if (hands.length !== 2) return false;
  const [a, b] = hands;
  if (!isPointing(a) || !isPointing(b)) return false;
  const s = (palmSize(a) + palmSize(b)) / 2;
  return dist(a[8], b[8]) < 0.9 * s;
}
function isEnd(hands) { // END: 両手の親指を立てる
  return hands.length === 2 && hands.every((h) => thumbDir(h) === "up");
}
function isDec(hands) { // -1: 片手の親指を下
  return hands.length === 1 && thumbDir(hands[0]) === "down";
}
function isArray(hands, pose) { // ARRAY: 両手を頭に乗せる
  if (hands.length !== 2) return false;
  const f = face(pose);
  if (!f) return false;
  const cs = hands.map(handCenter);
  const high = cs.every((c) => c[1] < f.eyeY + 0.15 * f.fw);
  const sides = Math.abs(cs[0][0] - cs[1][0]) > 0.6 * f.fw;
  return high && sides;
}
function isFor(hands, pose) { // FOR: 両腕を胸の前でクロス
  const sh = shoulders(pose);
  if (!sh || !visible(pose, 15) || !visible(pose, 16)) return false;
  // 11 と 15、12 と 16 は同じ側の肩と手首。腕を組むと手首が反対側へ行く。
  const side11 = Math.sign(pose[11][0] - pose[12][0]);
  const w15 = pose[15], w16 = pose[16];
  const crossed = Math.sign(w15[0] - w16[0]) === -side11 && Math.abs(w15[0] - w16[0]) > 0.1 * sh.sw;
  const chest = (w) => w[1] > sh.y - 0.3 * sh.sw && w[1] < sh.y + 1.4 * sh.sw && w[0] > sh.left - 0.4 * sh.sw && w[0] < sh.right + 0.4 * sh.sw;
  return crossed && chest(w15) && chest(w16);
}
function isWhile(hands) { // WHILE: 両手のひらを合わせる
  if (hands.length !== 2) return false;
  const [a, b] = hands;
  const s = (palmSize(a) + palmSize(b)) / 2;
  if (dist(handCenter(a), handCenter(b)) > 1.1 * s) return false;
  // 手が縦向き（指が上）で、親指を立てていない
  return hands.every((h) => h[9][1] < h[0][1] - 0.3 * palmSize(h) && thumbDir(h) !== "up");
}
function isInc(hands, pose, h) { // +1: 開いた片手を頭の上へ
  const f = face(pose);
  const raised = hands.filter((hd) => {
    const c = handCenter(hd);
    const limit = f ? f.topY - 0.2 * palmSize(hd) : 0.25 * h;
    return c[1] < limit && hd[12][1] < hd[0][1];
  });
  return raised.length === 1 && isOpen(raised[0]);
}
// 顔まわり: 口（IF）→ 目（ELSE）→ こめかみ（SET）の順に分ける
function faceGesture(hands, pose) {
  const f = face(pose);
  if (!f || hands.length < 1) return null;
  for (const hd of hands) {
    const s = palmSize(hd);
    const tip = hd[8];
    if (isPointing(hd)) {
      if (dist(tip, f.mouth) < 0.5 * f.fw) return "if";
      // こめかみは目のすぐ横なので、目との距離ではなく「顔の横にあるか」で分ける
      const temple = Math.abs(tip[0] - f.cx) > 0.38 * f.fw && tip[1] < f.eyeY + 0.3 * f.fw && tip[1] > f.eyeY - 0.6 * f.fw;
      if (temple) return "set";
    }
    if (isFist(hd)) {
      const c = handCenter(hd);
      if (f.eyes.some((e) => dist(c, e) < 0.75 * f.fw || dist(hd[5], e) < 0.6 * f.fw) && c[1] > f.eyeY - 0.6 * f.fw) return "else";
    }
  }
  return null;
}

export function classify(hands, pose, w, h) {
  hands = (hands || []).filter((hd) => hd && hd.length >= 21);
  const info = { hands: hands.length };
  const hit = (label, rule) => { info.rule = rule; return [label, info]; };
  if (isHeart(hands)) return hit("run", "heart");
  if (isPrint(hands)) return hit("print", "index-to-index");
  if (isEnd(hands)) return hit("end", "two thumbs up");
  if (isDec(hands)) return hit("dec", "thumb down");
  if (isArray(hands, pose)) return hit("array", "hands on head");
  if (isFor(hands, pose)) return hit("for", "arms crossed");
  if (isWhile(hands)) return hit("while", "palms together");
  if (isInc(hands, pose, h)) return hit("inc", "open hand above head");
  const fg = faceGesture(hands, pose);
  if (fg) return hit(fg, "near face");
  return [null, info];
}

// ------------------------------------------------------- 状態機械 --
// 毎フレーム update(label, now) を呼ぶ。戻り値:
//   fired: このフレームで発火したコマンド（なければ null）
//   cand : いま保持しているポーズ
//   prog : 保持の進み具合 0〜1（ハートのゲージ）
//   cooling: クールダウン中か
export class HoldGate {
  constructor({ holdMs = HOLD_MS, cooldownMs = COOLDOWN_MS, gapMs = GAP_MS } = {}) {
    this.holdMs = holdMs;
    this.cooldownMs = cooldownMs;
    this.gapMs = gapMs;
    this.reset();
  }
  reset() {
    this.cand = null;
    this.since = 0;
    this.lastSeen = 0;
    this.coolUntil = -Infinity;
    this.needRelease = false; // 発火したポーズは、一度やめるまで次の保持を始めない
    this.firedLabel = null;
  }
  update(label, now) {
    const cooling = now < this.coolUntil;
    // 発火したポーズを一度やめたら、次の保持を受け付ける。
    // 判定が抜けた（null）ときは、gapMs より長く続いたときだけ「やめた」とみなす。
    if (this.needRelease) {
      const changed = label !== null && label !== this.firedLabel;
      const released = label === null && now - this.lastSeen > this.gapMs;
      if (changed || released) {
        this.needRelease = false;
        this.firedLabel = null;
      }
    }
    if (label === null) {
      if (this.cand && now - this.lastSeen > this.gapMs) this.cand = null;
    } else if (label !== this.cand) {
      this.cand = label;
      this.since = now;
      this.lastSeen = now;
    } else {
      this.lastSeen = now;
    }
    if (label !== null && this.cand === label) this.lastSeen = now;

    let prog = 0;
    let fired = null;
    if (this.cand) {
      prog = Math.min(1, (now - this.since) / this.holdMs);
      const blocked = this.needRelease && this.cand === this.firedLabel;
      if (prog >= 1 && !cooling && !blocked) {
        fired = this.cand;
        this.coolUntil = now + this.cooldownMs;
        this.needRelease = true;
        this.firedLabel = this.cand;
        this.cand = null;
        prog = 1;
      }
    }
    return { fired, cand: fired ?? this.cand, prog, cooling: now < this.coolUntil };
  }
}
