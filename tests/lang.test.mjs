// web/lang.js（ミニ言語の字句解析・構文解析・実行）のテスト。
// 期待する出力は、リポジトリにある main.py の SAMPLE と発表スライド v17・台本のデモプログラムから取っている。
import test from "node:test";
import assert from "node:assert/strict";
import { run, astTree, treeLines, tokenize, tokenKind } from "../web/lang.js";

const DEMO = `set x = 3
while x > 0 :
    if x > 1 :
        print("high")
    else :
        print("low")
    end
    set x = x - 1
end
`;

const SAMPLE = `# Strike a pose to insert a command, type the rest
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
`;

test("デモプログラム（スライド9・台本）は high / high / low を出す", () => {
  assert.equal(run(DEMO), "high\nhigh\nlow");
});

test("main.py の SAMPLE は x を数え下げ、配列の長さで分岐する", () => {
  assert.equal(run(SAMPLE), "x = 3\nx = 2\nx = 1\nlong array: [1, 2, 3]");
});

test("for は終わりの値を含み、++ と -- は変数を1ずつ変える", () => {
  assert.equal(run("for i = 1 to 3 :\n    print(i)\nend\n"), "1\n2\n3");
  assert.equal(run("set n = 5\nn++\nn++\nn--\nprint(n)"), "6");
});

test("コメントと空行は無視する", () => {
  assert.equal(run("# only a comment\n\nprint(1 + 2 * 3)\n"), "7");
});

test("字句解析はキーワード・名前・記号を分け、コメントを捨てる", () => {
  const kinds = tokenize('set x = "a" # c').filter((t) => t.type !== "EOF").map(tokenKind);
  assert.deepEqual(kinds, ["KEYWORD", "IDENTIFIER", "SYMBOL", "STRING", "NEWLINE"]);
});

test("AST は main.py が読む (ラベル, 子) の形で、ラベルに行番号を持つ", () => {
  const tree = astTree(DEMO);
  assert.equal(tree[0], "program");
  const lines = treeLines(tree).map((l) => l.prefix + l.label);
  assert.equal(lines[0], "program");
  assert.ok(lines.includes("└─ while x > 0 (line 2)"));
  assert.ok(lines.some((l) => l.includes('print("low") (line 6)')));
});

test("文法エラーと実行エラーは Error: で始まる文字列になる", () => {
  assert.match(run("if x > 1\n    print(1)\nend"), /^Error: Line 1: expected ':'/);
  assert.match(run("while x > 0 :\n    print(x)\n"), /^Error: .*expected 'end'/);
  assert.match(run("print(y)"), /^Error: Line 1: variable 'y' is not set/);
  assert.match(astTree("end"), /^Error: /);
});

test("終わらないループは上限で止まる", () => {
  assert.match(run("while 1 > 0 :\nend"), /too many steps/);
});
