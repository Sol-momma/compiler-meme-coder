// web/gestures.js（meme_coder/gestures.py の移植）のテスト。
// 合成した手と体のランドマークは tests/fixtures/gesture_cases.json にあり、
// tests/gesture_parity.py で本物の gestures.py でも同じ結果になることを確かめられる。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classify, Stabilizer, CFG } from "../web/gestures.js";

const cases = JSON.parse(readFileSync(new URL("./fixtures/gesture_cases.json", import.meta.url), "utf8"));
const label = (c) => classify(c.hands, c.pose, 640, 480)[0];

const names = {
  print: "1 PRINT: 両手の人差し指を向け合う",
  set: "2 SET: 片手の指でこめかみ",
  if: "3 IF: 人差し指を唇に",
  else: "4 ELSE: グーで目をこする",
  while: "5 WHILE: 両手のひらを合わせる",
  end: "6 END: 両手の親指を立てる",
  array: "7 ARRAY: 両手を頭に乗せる",
  run: "8 RUN: 両手で指ハート",
  for: "9 FOR: 両腕を胸の前でクロス",
  inc: "10 +1: 開いた片手を頭の上へ",
  dec: "11 -1: 片手の親指を下",
};
for (const [cmd, title] of Object.entries(names)) {
  test(title, () => assert.equal(label(cases[cmd]), cmd));
}

test("手が無い・休めているときは何も判定しない", () => {
  assert.equal(label(cases.rest), null);
  assert.equal(classify([], null, 640, 480)[0], null);
});

test("保持: 0.7秒未満では発火せず、0.7秒で発火する", () => {
  assert.equal(CFG.hold_seconds, 0.7);
  const s = new Stabilizer();
  assert.equal(s.update("while", 0).fired, null);
  const mid = s.update("while", 699);
  assert.equal(mid.fired, null);
  assert.ok(mid.prog > 0.9 && mid.prog < 1);
  assert.equal(s.update("while", 700).fired, "while");
});

test("保持: 途中でポーズが変わると数え直す", () => {
  const s = new Stabilizer();
  s.update("while", 0);
  s.update("if", 500);
  assert.equal(s.update("if", 1100).fired, null);
  assert.equal(s.update("if", 1200).fired, "if");
});

test("クールダウン: 発火後1.2秒は再発火しない", () => {
  assert.equal(CFG.cooldown_seconds, 1.2);
  const s = new Stabilizer();
  s.update("end", 0);
  assert.equal(s.update("end", 700).fired, "end");
  // 手を下ろして（0.4秒以上）から別のポーズを0.7秒保つ
  for (let t = 750; t <= 1200; t += 50) s.update(null, t);
  s.update("print", 1250);
  assert.equal(s.update("print", 1899).fired, null);
  // クールダウンは 700 + 1200 = 1900 まで
  assert.equal(s.update("print", 1950).fired, "print");
});

test("同じポーズを保ち続けても連発せず、手を下ろすと繰り返せる", () => {
  const s = new Stabilizer();
  s.update("run", 0);
  assert.equal(s.update("run", 700).fired, "run");
  for (let t = 750; t <= 4000; t += 50) assert.equal(s.update("run", t).fired, null);
  for (let t = 4050; t <= 4500; t += 50) s.update(null, t);
  s.update("run", 4550);
  assert.equal(s.update("run", 5250).fired, "run");
});
