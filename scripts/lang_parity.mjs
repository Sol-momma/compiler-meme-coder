// tests/lang_cases.json のプログラムを、本物の meme_coder/mini_lang.py と web/lang.js の両方で
// 実行し、run() の出力と ast_tree() の木が一致するか確かめる。
// 使い方: node scripts/lang_parity.mjs
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { run, astTree, tokenize } from "../web/lang.js";

const cases = JSON.parse(readFileSync(new URL("../tests/lang_cases.json", import.meta.url), "utf8"));
const py = JSON.parse(execFileSync("python3", ["-c", `
import json, sys
sys.path.insert(0, "meme_coder")
sys.dont_write_bytecode = True
import mini_lang
cases = json.load(open("tests/lang_cases.json"))
print(json.dumps([[mini_lang.run(c), mini_lang.ast_tree(c)] for c in cases]))
`], { encoding: "utf8" }));

let bad = 0;
cases.forEach((src, i) => {
  const jsRun = run(src);
  const jsAst = astTree(src);
  const [pyRun, pyAst] = py[i];
  const sameRun = jsRun === pyRun;
  const sameAst = JSON.stringify(jsAst) === JSON.stringify(pyAst);
  if (!sameRun || !sameAst) {
    bad++;
    console.log("MISMATCH", JSON.stringify(src));
    if (!sameRun) console.log("  run python:", JSON.stringify(pyRun), "\n  run js:    ", JSON.stringify(jsRun));
    if (!sameAst) console.log("  ast python:", JSON.stringify(pyAst), "\n  ast js:    ", JSON.stringify(jsAst));
  }
});
console.log(`${cases.length - bad}/${cases.length} programs match (run + AST)`);
process.exit(bad ? 1 : 0);
