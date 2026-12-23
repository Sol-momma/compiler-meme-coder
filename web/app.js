// Meme Coder web demo: コマンドのボタン（ポーズの代わり）→ ミーム表示 → テンプレート挿入 → RUN で実行・AST表示。
// 画面の動きは nelda/main.py（insert_command / trigger / show_ast）に合わせている。
import { run, astTree, treeLines, tokenize, tokenKind, LangError } from "./lang.js";
import { DECK } from "./data.js";

// nelda/main.py の COMMANDS と同じ内容（発表スライド v17 のミーム名・ポーズとも一致）
const COMMANDS = {
  print: { name: "PRINT", meme: "DUCK", template: "print(|)", pose: "Point both index fingers at each other", key: "1" },
  set: { name: "SET", meme: "ROLL SAFE", template: "set | = ", pose: "Tap your temple with one finger", key: "2" },
  if: { name: "IF", meme: "MONKEY", template: "if | :", pose: "Index finger on your lips", key: "3" },
  else: { name: "ELSE", meme: "CRYING", template: "else :", pose: "Rub your eye with a fist", key: "4" },
  while: { name: "WHILE", meme: "FROG", template: "while | :", pose: "Press both palms together", key: "5" },
  end: { name: "END", meme: "CAT", template: "end", pose: "Two thumbs up", key: "6" },
  array: { name: "ARRAY", meme: "SHOCKED", template: "set arr = [|]", pose: "Both hands on your head", key: "7" },
  run: { name: "RUN", meme: "HEART", template: null, pose: "Finger heart with both hands", key: "8" },
  for: { name: "FOR", meme: "PINGU", template: "for | = 1 to 10 :", pose: "Cross both arms over your chest", key: "9" },
  inc: { name: "+1", meme: "ORANGUTAN", template: "|++", pose: "Raise ONE open hand above your head", key: "=" },
  dec: { name: "-1", meme: "THUMBS DOWN", template: "|--", pose: "One thumb down", key: "-" },
};
// スライド v17 では -1 のミーム名が THUMBS DOWN。ボタンの表示はスライドに合わせる。
const SLIDE_MEME = { dec: "THUMBS DOWN" };
const ORDER = ["print", "set", "if", "else", "while", "end", "array", "run", "for", "inc", "dec"];
// エディタの中でキーワードをミームの絵にする対応（main.py の INLINE）
const INLINE = { print: "print", set: "set", if: "if", else: "else", while: "while", end: "end", for: "for", "++": "inc", "--": "dec" };

const SAMPLES = {
  original: `# Strike a pose to insert a command, type the rest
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
`,
  demo: `set x = 3
while x > 0 :
    if x > 1 :
        print("high")
    else :
        print("low")
    end
    set x = x - 1
end
`,
  forloop: `# for, +1 and -1
set total = 0
for i = 1 to 5 :
    total++
    print("i =", i, "total =", total)
end
set x = 3
x--
print("x =", x)
`,
};

const $ = (id) => document.getElementById(id);
const editor = $("editor");
const highlight = $("highlight");
const gutter = $("gutter");
const codeWrap = $("code-wrap");
let activeLine = null;
let flashLine = null;

// ------------------------------------------------------------ editor --
function escapeHtml(s) {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
}

// 1行を、キーワードをミーム画像にしたHTMLにする。コメント（#以降）は置きかえない。
function renderLine(text) {
  const hash = text.indexOf("#");
  const code = hash >= 0 ? text.slice(0, hash) : text;
  const comment = hash >= 0 ? text.slice(hash) : "";
  const re = /(^|[^A-Za-z0-9_])(print|set|if|else|while|end|for)(?![A-Za-z0-9_])|(\+\+|--)/g;
  let html = "";
  let last = 0;
  for (const m of code.matchAll(re)) {
    const kw = m[2] || m[3];
    const at = m.index + (m[1] ? m[1].length : 0);
    html += escapeHtml(code.slice(last, at));
    html += `<span class="kw-icon" style="background-image:url(memes/${INLINE[kw]}.webp)" title="${escapeHtml(kw)}">${escapeHtml(kw)}</span>`;
    last = at + kw.length;
  }
  html += escapeHtml(code.slice(last));
  if (comment) html += `<span class="hl-comment">${escapeHtml(comment)}</span>`;
  return html;
}

function renderEditor() {
  const lines = editor.value.split("\n");
  highlight.innerHTML = lines
    .map((t, i) => {
      const n = i + 1;
      const cls = "hl-line" + (n === activeLine ? " active" : "") + (n === flashLine ? " hl-flash" : "");
      return `<span class="${cls}">${renderLine(t) || " "}</span>`;
    })
    .join("\n") + "\n";
  gutter.textContent = lines.map((_, i) => String(i + 1)).join("\n");
  syncScroll();
}

function syncScroll() {
  highlight.scrollTop = editor.scrollTop;
  highlight.scrollLeft = editor.scrollLeft;
  gutter.scrollTop = editor.scrollTop;
}

function lineStartOf(pos) { return editor.value.lastIndexOf("\n", pos - 1) + 1; }
function lineEndOf(pos) { const i = editor.value.indexOf("\n", pos); return i < 0 ? editor.value.length : i; }
function lineNumberOf(pos) { return editor.value.slice(0, pos).split("\n").length; }

function replaceRange(start, end, text, cursor) {
  editor.setRangeText(text, start, end, "end");
  if (cursor !== undefined) editor.setSelectionRange(cursor, cursor);
  renderEditor();
}

// main.py の insert_command と同じ規則でテンプレートを入れる
function insertCommand(cmd) {
  const v = editor.value;
  const pos = editor.selectionStart;
  const ls = lineStartOf(pos);
  const le = lineEndOf(pos);
  const text = v.slice(ls, le);
  let indent = text.length - text.trimStart().length;
  let start, end; // 置きかえる範囲
  if (text.trim()) {
    if (text.trimEnd().endsWith(":")) indent += 4;
    start = le; end = le; // 下に新しい行を開く
    var prefix = "\n";
  } else {
    start = ls; end = le; // 空行はそのまま使う
    var prefix = "";
  }
  if (cmd === "else" || cmd === "end") indent = Math.max(0, indent - 4);
  const template = COMMANDS[cmd].template;
  const [before, after = ""] = template.split("|");
  let body = prefix + " ".repeat(indent) + before + after;
  let cursor = start + prefix.length + indent + before.length;
  if (!template.includes("|")) {
    const nextIndent = cmd === "else" ? indent + 4 : indent;
    body += "\n" + " ".repeat(nextIndent);
    cursor = start + body.length;
  }
  replaceRange(start, end, body, cursor);
  flashLine = lineNumberOf(cursor > start ? Math.min(cursor, start + body.length) : start);
  if (!template.includes("|")) flashLine -= 1;
  renderEditor();
  setTimeout(() => { flashLine = null; renderEditor(); }, 600);
  editor.focus({ preventScroll: true });
}

let popupTimer = null;
let cameraOn = false; // camera.js が切り替える
function showMeme(cmd) {
  const c = COMMANDS[cmd];
  if (!cameraOn) $("stage-idle").hidden = true;
  const pop = $("stage-pop");
  pop.hidden = false;
  pop.classList.remove("pop-in");
  void pop.offsetWidth;
  pop.classList.add("pop-in");
  $("pop-img").src = `memes/${cmd}.webp`;
  $("pop-img").alt = `${SLIDE_MEME[cmd] || c.meme} meme`;
  $("pop-tag").textContent = SLIDE_MEME[cmd] || c.meme;
  $("pop-label").textContent = c.name;
  setStatus(`${SLIDE_MEME[cmd] || c.meme} -> ${c.name}`);
  clearTimeout(popupTimer);
  popupTimer = setTimeout(() => {
    pop.hidden = true;
    if (!cameraOn) $("stage-idle").hidden = false;
  }, 2500);
}

function setStatus(text) { $("status").textContent = text; }

function trigger(cmd) {
  showMeme(cmd);
  if (cmd === "run") runProgram();
  else insertCommand(cmd);
}

export { trigger, COMMANDS, SLIDE_MEME };
export function setCameraOn(on) {
  cameraOn = on;
  $("stage-idle").hidden = on;
  $("hud").hidden = !on;
}

// ------------------------------------------------------------ output --
let currentTab = "output";
function showTab(name) {
  currentTab = name;
  for (const b of document.querySelectorAll(".out-tabs button")) b.setAttribute("aria-selected", String(b.dataset.tab === name));
  for (const n of ["output", "ast", "tokens"]) $(`panel-${n}`).hidden = n !== name;
}

function runProgram() {
  const code = editor.value;
  const out = run(code);
  const panel = $("panel-output");
  panel.textContent = out === "" ? "(no output)" : out;
  panel.classList.toggle("error", out.startsWith("Error:"));
  renderAst(code);
  renderTokens(code);
  showTab("output");
}

function renderAst(code) {
  const box = $("panel-ast");
  box.innerHTML = "";
  const tree = astTree(code);
  if (typeof tree === "string") {
    box.textContent = tree;
    box.classList.add("error");
    return;
  }
  box.classList.remove("error");
  for (const l of treeLines(tree)) {
    const row = document.createElement("span");
    row.className = "node-line" + (l.hasKids ? " has-kids" : "");
    row.textContent = l.prefix;
    const lbl = document.createElement("span");
    lbl.className = "lbl";
    lbl.textContent = l.label;
    row.appendChild(lbl);
    // ノードに触れると、元のコードの行を光らせる（main.py の ast_hover）
    const light = (on) => { activeLine = on ? l.line : null; renderEditor(); };
    row.addEventListener("mouseenter", () => light(true));
    row.addEventListener("mouseleave", () => light(false));
    row.addEventListener("click", () => light(true));
    box.appendChild(row);
  }
}

function renderTokens(code) {
  const box = $("panel-tokens");
  let tokens;
  try {
    tokens = tokenize(code);
  } catch (e) {
    if (!(e instanceof LangError)) throw e;
    box.textContent = "Error: " + e.message;
    return;
  }
  const rows = tokens
    .filter((t) => t.type !== "EOF")
    .map((t) => `<tr><td>${t.line}</td><td>${tokenKind(t)}</td><td>${escapeHtml(t.type === "STRING" ? JSON.stringify(t.value) : String(t.value))}</td></tr>`)
    .join("");
  box.innerHTML = `<table><thead><tr><th>Line</th><th>Kind</th><th>Text</th></tr></thead><tbody>${rows}</tbody></table>`;
}

// --------------------------------------------------------- keyboard --
editor.addEventListener("input", () => { activeLine = null; renderEditor(); });
editor.addEventListener("scroll", syncScroll);
editor.addEventListener("keydown", (e) => {
  const v = editor.value;
  const s = editor.selectionStart;
  const en = editor.selectionEnd;
  if (e.key === "Enter" && s === en) {
    // ":" で終わる行の次は字下げを1段深くする（main.py の smart_enter）
    e.preventDefault();
    const ls = lineStartOf(s);
    const text = v.slice(ls, lineEndOf(s));
    let indent = text.length - text.trimStart().length;
    if (text.trimEnd().endsWith(":")) indent += 4;
    replaceRange(s, en, "\n" + " ".repeat(indent));
  } else if (e.key === "Tab") {
    // 行の残りにテンプレートがあればその先へ、なければ空白4つ（main.py の tab）
    e.preventDefault();
    const le = lineEndOf(s);
    if (v.slice(s, le).trim()) editor.setSelectionRange(le, le);
    else replaceRange(s, en, "    ");
  } else if (e.key === "Backspace" && s === en) {
    const ls = lineStartOf(s);
    const before = v.slice(ls, s);
    if (before && !before.trim()) {
      e.preventDefault();
      const n = ((before.length - 1) % 4) + 1;
      replaceRange(s - n, s, "");
    }
  }
});

window.addEventListener("keydown", (e) => {
  if (!$("view-demo").hidden) {
    if (e.key === "F5") { e.preventDefault(); trigger("run"); return; }
    if (e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key === "=" || e.key === "+" ? "=" : e.key;
      const cmd = ORDER.find((c) => COMMANDS[c].key === k);
      if (cmd) { e.preventDefault(); trigger(cmd); }
    }
    return;
  }
  if ($("view-slides").hidden) return;
  if (["ArrowRight", "PageDown", " ", "ArrowDown"].includes(e.key)) { e.preventDefault(); goSlide(slide + 1); }
  else if (["ArrowLeft", "PageUp", "ArrowUp"].includes(e.key)) { e.preventDefault(); goSlide(slide - 1); }
  else if (e.key === "Home") goSlide(0);
  else if (e.key === "End") goSlide(DECK.slides.length - 1);
  else if (e.key.toLowerCase() === "s") toggleSlideScript();
});

$("run").addEventListener("click", () => trigger("run"));
$("clear").addEventListener("click", () => {
  editor.value = "";
  $("panel-output").textContent = "";
  $("panel-ast").innerHTML = "";
  $("panel-tokens").innerHTML = "";
  renderEditor();
  editor.focus({ preventScroll: true });
});
$("meme-icons").addEventListener("change", (e) => codeWrap.classList.toggle("plain", !e.target.checked));
for (const b of document.querySelectorAll(".samples button")) {
  b.addEventListener("click", () => {
    editor.value = SAMPLES[b.dataset.sample];
    renderEditor();
    runProgram();
  });
}
for (const b of document.querySelectorAll(".out-tabs button")) b.addEventListener("click", () => showTab(b.dataset.tab));

const grid = $("meme-grid");
for (const cmd of ORDER) {
  const c = COMMANDS[cmd];
  const b = document.createElement("button");
  b.type = "button";
  b.className = "meme-btn";
  b.dataset.cmd = cmd;
  b.title = `${SLIDE_MEME[cmd] || c.meme}: ${c.pose}`;
  b.innerHTML = `<img src="memes/${cmd}.webp" alt="" width="64" height="64"><span class="m-name">${c.name}</span><span class="m-key">Ctrl+${c.key}</span>`;
  // スマホでボタンを押しても、エディタのカーソル位置を失わないようにする
  b.addEventListener("pointerdown", (e) => e.preventDefault());
  b.addEventListener("click", () => trigger(cmd));
  grid.appendChild(b);
}

// ------------------------------------------------------------ slides --
let slide = 0;
function scriptHtml(s) {
  let html = `<header><h2>${s.n}. ${escapeHtml(s.title)}</h2><span class="speaker">${escapeHtml(s.speaker)}</span></header>`;
  let inList = false;
  for (const p of s.parts) {
    if (p.kind === "step") {
      if (!inList) { html += "<ol>"; inList = true; }
      html += `<li>${escapeHtml(p.text)}</li>`;
      continue;
    }
    if (inList) { html += "</ol>"; inList = false; }
    if (p.kind === "heading") html += `<h3>${escapeHtml(p.text)}</h3>`;
    else if (p.kind === "code") html += `<pre>${escapeHtml(p.text)}</pre>`;
    else html += `<p>${escapeHtml(p.text)}</p>`;
  }
  if (inList) html += "</ol>";
  return html;
}

function goSlide(n) {
  slide = Math.max(0, Math.min(DECK.slides.length - 1, n));
  const s = DECK.slides[slide];
  $("slide-img").src = s.image;
  $("slide-img").alt = `Slide ${s.n}: ${s.slideTitle}`;
  $("slide-count").textContent = `${s.n} / ${DECK.slides.length}`;
  $("slide-script").innerHTML = scriptHtml(s);
  for (const b of $("thumbs").children) b.setAttribute("aria-current", String(Number(b.dataset.n) === slide));
  const target = `#slides/${s.n}`;
  if (location.hash !== target && location.hash.startsWith("#slides")) history.replaceState(null, "", target);
}

function toggleSlideScript(force) {
  const box = $("slide-script");
  const show = force ?? box.hidden;
  box.hidden = !show;
  $("slide-script-toggle").setAttribute("aria-pressed", String(show));
}

$("slide-prev").addEventListener("click", () => goSlide(slide - 1));
$("slide-next").addEventListener("click", () => goSlide(slide + 1));
$("slide-prev-hit").addEventListener("click", () => goSlide(slide - 1));
$("slide-next-hit").addEventListener("click", () => goSlide(slide + 1));
$("slide-script-toggle").addEventListener("click", () => toggleSlideScript());
$("slide-full").addEventListener("click", async () => {
  const el = $("view-slides");
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await el.requestFullscreen();
  } catch { /* iPhone の Safari は要素の全画面表示に対応していないので何もしない */ }
});

// スワイプで前後のスライドへ
let touchX = null;
$("slide-img").addEventListener("touchstart", (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
$("slide-img").addEventListener("touchend", (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 40) goSlide(slide + (dx < 0 ? 1 : -1));
}, { passive: true });

const thumbs = $("thumbs");
DECK.slides.forEach((s, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.n = String(i);
  b.setAttribute("aria-label", `Slide ${s.n}`);
  b.innerHTML = `<img src="${s.image}" alt="" loading="lazy" width="192" height="108"><span>${s.n}</span>`;
  b.addEventListener("click", () => goSlide(i));
  thumbs.appendChild(b);
});

const scriptList = $("script-list");
$("script-intro").textContent = DECK.intro.slice(1).join(" ");
for (const s of DECK.slides) {
  const card = document.createElement("article");
  card.className = "script-card";
  card.innerHTML = scriptHtml(s) + `<a href="#slides/${s.n}">Open slide ${s.n}</a>`;
  scriptList.appendChild(card);
}

// ------------------------------------------------------------ router --
function route() {
  const h = location.hash || "#demo";
  const view = h.startsWith("#slides") ? "slides" : h.startsWith("#script") ? "script" : "demo";
  for (const v of ["demo", "slides", "script"]) $(`view-${v}`).hidden = v !== view;
  for (const a of document.querySelectorAll(".tabs a")) {
    if (a.dataset.view === view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (view === "slides") {
    const m = h.match(/^#slides\/(\d+)/);
    goSlide(m ? Number(m[1]) - 1 : slide);
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

editor.value = SAMPLES.original;
renderEditor();
showTab("output");
route();

// カメラとポーズ判定は Start Camera を押したときだけ読み込む
import("./camera.js");
