// web/gestures.js のテスト。合成した手と体のランドマークで、11ポーズの判定と保持・クールダウンを確かめる。
import test from "node:test";
import assert from "node:assert/strict";
import { classify, HoldGate, HOLD_MS, COOLDOWN_MS } from "../web/gestures.js";

const W = 640, H = 480;

// まっすぐ立てた手を作る。cx, cy は手のひらの中心あたり。size は手の大きさ。
// state: 各指 'up' / 'down'、thumb: 'up' / 'down' / 'side'
function hand(cx, cy, state = {}, thumb = "side", size = 60) {
  const h = new Array(21);
  h[0] = [cx, cy + size];                       // 手首
  const tx = cx - size * 0.45;
  h[1] = [tx, cy + size * 0.7];
  h[2] = [tx - size * 0.1, cy + size * 0.45];   // 親指の付け根
  if (thumb === "up") { h[3] = [tx - size * 0.15, cy + size * 0.1]; h[4] = [tx - size * 0.2, cy - size * 0.3]; }
  else if (thumb === "down") { h[3] = [tx - size * 0.15, cy + size * 0.9]; h[4] = [tx - size * 0.2, cy + size * 1.3]; }
  else { h[3] = [tx - size * 0.35, cy + size * 0.3]; h[4] = [tx - size * 0.6, cy + size * 0.15]; }
  ["index", "middle", "ring", "pinky"].forEach((name, k) => {
    const x = cx + (k - 1.5) * size * 0.28;
    const base = 5 + k * 4;
    h[base] = [x, cy];
    h[base + 1] = [x, cy - size * 0.4];
    if ((state[name] ?? "up") === "up") { h[base + 2] = [x, cy - size * 0.7]; h[base + 3] = [x, cy - size * 0.95]; }
    else { h[base + 2] = [x, cy - size * 0.2]; h[base + 3] = [x, cy + size * 0.1]; }
  });
  return h;
}
const ALL_UP = {};
const FIST = { index: "down", middle: "down", ring: "down", pinky: "down" };
const POINT = { index: "up", middle: "down", ring: "down", pinky: "down" };

// 手の指先などを指定の位置へ動かす
function moveTip(h, idx, x, y) { h[idx] = [x, y]; return h; }
function translate(h, dx, dy) { return h.map(([x, y]) => [x + dx, y + dy]); }

// 正面を向いた上半身。顔の中心 x=320、目の高さ y=140、肩 y=250、肩幅 160。
function pose({ wrists = [[450, 460], [190, 460]] } = {}) {
  const p = Array.from({ length: 33 }, () => [0, 0, 0]);
  p[0] = [320, 150, 1];
  p[2] = [305, 140, 1]; p[5] = [335, 140, 1];
  p[7] = [280, 145, 1]; p[8] = [360, 145, 1];
  p[9] = [312, 172, 1]; p[10] = [328, 172, 1];
  p[11] = [400, 250, 1]; p[12] = [240, 250, 1];
  p[13] = [430, 340, 1]; p[14] = [210, 340, 1];
  p[15] = [...wrists[0], 1]; p[16] = [...wrists[1], 1];
  return p;
}

const label = (hands, ps = pose()) => classify(hands, ps, W, H)[0];

test("1 PRINT: 両手の人差し指を向け合う", () => {
  const a = hand(270, 330, POINT), b = hand(370, 330, POINT);
  moveTip(a, 8, 315, 273); moveTip(b, 8, 325, 273);
  assert.equal(label([a, b]), "print");
});

test("2 SET: 片手の指でこめかみ", () => {
  const a = hand(390, 230, POINT);
  moveTip(a, 8, 362, 132);
  assert.equal(label([a]), "set");
});

test("3 IF: 人差し指を唇に", () => {
  const a = hand(330, 270, POINT);
  moveTip(a, 8, 321, 176);
  assert.equal(label([a]), "if");
});

test("4 ELSE: グーで目をこする", () => {
  assert.equal(label([hand(300, 165, FIST)]), "else");
});

test("5 WHILE: 両手のひらを合わせる", () => {
  assert.equal(label([hand(305, 330), hand(335, 330)]), "while");
});

test("6 END: 両手の親指を立てる", () => {
  assert.equal(label([hand(230, 330, FIST, "up"), hand(410, 330, FIST, "up")]), "end");
});

test("7 ARRAY: 両手を頭に乗せる", () => {
  assert.equal(label([hand(260, 110), hand(380, 110)]), "array");
});

test("8 RUN: 両手で指ハート", () => {
  const a = hand(280, 330, POINT), b = hand(360, 330, POINT);
  moveTip(a, 8, 316, 272); moveTip(b, 8, 324, 272);
  moveTip(a, 4, 312, 345); moveTip(b, 4, 328, 345);
  assert.equal(label([a, b]), "run");
});

test("9 FOR: 両腕を胸の前でクロス", () => {
  // 画像の左にある肩(12)の手首(16)が右へ、右の肩(11)の手首(15)が左へ
  assert.equal(label([], pose({ wrists: [[290, 330], [350, 330]] })), "for");
});

test("10 +1: 開いた片手を頭の上へ", () => {
  assert.equal(label([hand(420, 60, ALL_UP)]), "inc");
});

test("11 -1: 片手の親指を下", () => {
  assert.equal(label([hand(420, 300, FIST, "down")]), "dec");
});

test("手が無い・休めているときは何も判定しない", () => {
  assert.equal(label([]), null);
  assert.equal(label([hand(450, 440)]), null);
  assert.equal(label([hand(230, 420), hand(410, 420)]), null);
});

test("保持: 0.7秒未満では発火せず、0.7秒で発火する", () => {
  const g = new HoldGate();
  assert.equal(HOLD_MS, 700);
  assert.equal(g.update("while", 0).fired, null);
  const mid = g.update("while", 699);
  assert.equal(mid.fired, null);
  assert.ok(mid.prog > 0.9 && mid.prog < 1);
  assert.equal(g.update("while", 700).fired, "while");
});

test("保持: 途中でポーズが変わると数え直す", () => {
  const g = new HoldGate();
  g.update("while", 0);
  g.update("if", 500);
  assert.equal(g.update("if", 1100).fired, null);
  assert.equal(g.update("if", 1200).fired, "if");
});

test("クールダウン: 発火後1.2秒は再発火しない", () => {
  const g = new HoldGate();
  assert.equal(COOLDOWN_MS, 1200);
  g.update("end", 0);
  assert.equal(g.update("end", 700).fired, "end");
  // 一度ポーズをやめて、すぐ別のポーズを0.7秒以上保っても、クールダウン中は発火しない
  g.update(null, 800);
  g.update("print", 1000);
  assert.equal(g.update("print", 1700).fired, null);
  assert.equal(g.update("print", 1899).fired, null);
  assert.equal(g.update("print", 1900).fired, "print");
});

test("クールダウン: 同じポーズを保ち続けても連発しない", () => {
  const g = new HoldGate();
  g.update("run", 0);
  assert.equal(g.update("run", 700).fired, "run");
  for (let t = 750; t <= 4000; t += 50) assert.equal(g.update("run", t).fired, null);
  g.update(null, 4100); g.update(null, 4300);
  g.update("run", 4400);
  assert.equal(g.update("run", 5100).fired, "run");
});
