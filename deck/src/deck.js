// Meme Coder - CS321 final presentation draft. Build: node deck.js
const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");
const A = (f) => path.join(__dirname, "..", "assets", f);
const OUT = process.argv[2] || path.join(__dirname, "..", "meme-coder-final-v2-raw.pptx");

function pngSize(f) { const b = fs.readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }

const INK = "1D1D1F", GREY = "6E6E73", LINE = "D2D2D7", BG = "FFFFFF", SOFT = "F5F5F7";
const BLUE = "0071E3", NAVY = "062A55", STAR = "FEF102";
const F = "Inter", MONO = "JetBrains Mono";
const W = 13.333, M = 0.6;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = "Meme Coder - CS321 Final Project";
pres.author = "[Team members]";
pres.defineSlideMaster({ title: "BASE", background: { color: BG }, objects: [] });

function newSlide(title, sub) {
  const s = pres.addSlide({ masterName: "BASE" });
  if (title) s.addText(title, { x: M, y: 0.4, w: W - 2 * M, h: 0.85, fontFace: F, fontSize: 40, bold: true, color: INK, margin: 0, objectName: "title" });
  if (sub) s.addText(sub, { x: M, y: 1.25, w: W - 2 * M, h: 0.5, fontFace: F, fontSize: 20, color: GREY, margin: 0, objectName: "sub" });
  return s;
}
function img(s, f, x, y, w, name, h) {
  const z = pngSize(A(f));
  s.addImage({ path: A(f), x, y, w, h: h || (w * z.h) / z.w, objectName: name || f });
  return (w * z.h) / z.w;
}
function pageNo(s, n) {
  s.addText(String(n), { x: W - 1.1, y: 7.0, w: 0.5, h: 0.3, fontFace: F, fontSize: 12, color: GREY, align: "right", margin: 0 });
}

// ---------- 1. Title
{
  const s = pres.addSlide({ masterName: "BASE" });
  s.background = { color: NAVY };
  const lw = 10;
  const lh = img(s, "logo.png", (W - lw) / 2, 1.5, lw, "logo");
  s.addText("Code with your body. Compile with memes.", { x: M, y: 1.7 + lh + 0.35, w: W - 2 * M, h: 0.7, fontFace: F, fontSize: 32, bold: true, color: "FFFFFF", align: "center", margin: 0, objectName: "a1_tag" });
  img(s, "hearts_full.png", (W - 3.2) / 2, 4.55, 3.2, "a1_hearts");
  s.addText("CS321 Compiler  ·  Final Project  ·  Dec 17, 2026", { x: M, y: 5.6, w: W - 2 * M, h: 0.5, fontFace: F, fontSize: 20, color: "C7D7EA", align: "center", margin: 0 });
  s.addText("[Team members]", { x: M, y: 6.15, w: W - 2 * M, h: 0.5, fontFace: F, fontSize: 20, color: "C7D7EA", align: "center", margin: 0 });
  s.addNotes(`[~0:40] [Speaker: ___]
Hi everyone. We are [team name / members]. Our project is called Meme Coder.
The idea is simple: you strike a pose in front of the camera, a meme pops up, and a line of code appears in the editor.
Then our small compiler lexes it, parses it, shows the syntax tree, and runs it.
Let me show you how it works.`);
}

// ---------- 2. Idea
{
  const s = newSlide("What if a pose could write code?");
  const lines = [
    ["Typing keywords is boring.", "a1_l1"],
    ["Everyone already speaks meme.", "a2_l2"],
    ["1 pose = 1 meme = 1 keyword", "a3_l3"],
  ];
  lines.forEach(([t, n], i) => s.addText(t, { x: M, y: 1.9 + i * 1.15, w: 6.6, h: 0.9, fontFace: F, fontSize: i === 2 ? 30 : 28, bold: i === 2, color: i === 2 ? BLUE : INK, margin: 0, valign: "middle", objectName: n }));
  // mini flow on the right: POSE -> card -> code
  img(s, "btn_pose.png", 8.0, 1.85, 2.2, "a3_f1");
  s.addText("↓", { x: 8.6, y: 2.75, w: 1.0, h: 0.5, fontFace: F, fontSize: 28, color: GREY, align: "center", margin: 0, objectName: "a3_f2" });
  img(s, "card_while.png", 8.15, 3.25, 1.9, "a3_f3");
  s.addText("↓", { x: 8.6, y: 5.18, w: 1.0, h: 0.5, fontFace: F, fontSize: 28, color: GREY, align: "center", margin: 0, objectName: "a3_f4" });
  s.addText("while x > 0 :", { x: 7.35, y: 5.7, w: 3.5, h: 0.7, fontFace: MONO, fontSize: 24, bold: true, color: "FFFFFF", fill: { color: NAVY }, align: "center", margin: 0, objectName: "a3_f5" });
  s.addText("Press both palms together", { x: 10.4, y: 2.0, w: 2.4, h: 0.8, fontFace: F, fontSize: 16, color: GREY, margin: 0, objectName: "a3_f6" });
  pageNo(s, 2);
  s.addNotes(`[~0:50] [Speaker: ___]
(click) Writing code means typing the same keywords again and again. That is a bit boring.
(click) But memes are something everybody understands. A meme is like a word everyone already knows.
(click) So we made a rule: one pose gives one meme, and one meme is one keyword.
For example, press both palms together, the FROG meme pops up, and "while" is written for you.
Meme image to drop in later: the FROG card = the frog meme we use for "while" (the card is only a placeholder).`);
}

// ---------- 3. Live demo flow
{
  const s = newSlide("Live demo: pose → meme → code → run");
  const steps = [
    ["btn_pose.png", "Hold a pose", "5 hearts fill up, then it fires once"],
    ["btn_meme.png", "A meme pops up", "over the camera view"],
    ["btn_code.png", "Code appears", "the keyword shows as a meme icon"],
    ["btn_run.png", "Run it", "finger heart or F5: Output + AST"],
  ];
  const cw = 2.85, gap = (W - 2 * M - 4 * cw) / 3;
  steps.forEach(([f, t, d], i) => {
    const x = M + i * (cw + gap);
    s.addText(String(i + 1), { x, y: 1.75, w: 0.6, h: 0.6, fontFace: F, fontSize: 24, bold: true, color: "FFFFFF", fill: { color: BLUE }, align: "center", valign: "middle", margin: 0, shape: pres.shapes.OVAL, objectName: `a${i + 1}_n${i}` });
    img(s, f, x, 2.65, 2.3, `a${i + 1}_b${i}`);
    s.addText(t, { x, y: 3.85, w: cw, h: 0.6, fontFace: F, fontSize: 26, bold: true, color: INK, margin: 0, objectName: `a${i + 1}_t${i}` });
    s.addText(d, { x, y: 4.45, w: cw, h: 0.9, fontFace: F, fontSize: 18, color: GREY, margin: 0, valign: "top", objectName: `a${i + 1}_d${i}` });
  });
  img(s, "hearts_60.png", M, 5.45, 2.4, "a1_hearts");
  s.addShape(pres.shapes.LINE, { x: M, y: 6.3, w: W - 2 * M, h: 0, line: { color: LINE, width: 1 } });
  s.addText("If the camera fails: Ctrl+1–8 (and Ctrl+9 / = / −) insert commands, F5 runs.", { x: M, y: 6.45, w: W - 2 * M, h: 0.45, fontFace: F, fontSize: 18, color: GREY, margin: 0 });
  pageNo(s, 3);
  s.addNotes(`[~2:00 incl. live demo] [Speaker: ___ + demo driver: ___]
Now a quick live demo. There are four steps.
(click) One: hold a pose. The hearts at the bottom of the camera fill up. When all five are red, the command fires once.
(click) Two: the meme pops up over the camera.
(click) Three: the code appears in the editor. The keyword itself is shown as a small meme picture.
(click) Four: make a finger heart with both hands, or press F5. The program runs. We see the output and the syntax tree.
Demo plan (switch to the app): set -> for -> +1 -> end -> print -> run. Then open the AST tab and hover a node.
If the camera does not work in the classroom, we use the keyboard shortcuts on the bottom line.`);
}

// ---------- 4. Commands grid
{
  const s = newSlide("11 memes = 11 keywords", "Each pose inserts a code template. You type the rest.");
  const cmds = [
    ["print", "print( )"], ["set", "set x = "], ["if", "if … :"], ["else", "else :"], ["while", "while … :"], ["end", "end"],
    ["array", "set arr = [ ]"], ["for", "for i = 1 to 10 :"], ["inc", "x++"], ["dec", "x--"], ["run", "(runs the code)"],
  ];
  const cw = 1.75, gx = (W - 2 * M - 6 * cw) / 5;
  cmds.forEach(([c, t], i) => {
    const row = i < 6 ? 0 : 1, col = i < 6 ? i : i - 6;
    const x = M + col * (cw + gx) + (row === 1 ? (cw + gx) / 2 : 0);
    const y = 2.0 + row * 2.6;
    img(s, `card_${c}.png`, x, y, cw, `a${row + 1}_c${i}`);
    s.addText(t, { x: x - 0.2, y: y + cw + 0.08, w: cw + 0.4, h: 0.4, fontFace: MONO, fontSize: 14, color: INK, align: "center", margin: 0, objectName: `a${row + 1}_t${i}` });
  });
  pageNo(s, 4);
  s.addNotes(`[~0:50] [Speaker: ___]
Our language has eleven commands, and every command is a meme.
Print is the duck. Set is Roll Safe, the guy tapping his head. If is the monkey. Else is crying. While is the frog. End is the cat.
(click) Array is the shocked face. For is Dormammu, plus one is 1-UP, and minus one is Emotional Damage. These three are new. Run is the heart.
When you strike a pose, the template under each card is inserted, and the cursor jumps to the blank. You type the rest on the keyboard.
Real meme images to drop into the cards: DUCK, ROLL SAFE, MONKEY (side-eye / covering mouth), CRYING, FROG, CAT, SHOCKED, HEART, plus FOR = Doctor Strange "Dormammu, I've come to bargain", +1 = Super Mario green 1-UP mushroom, -1 = Steven He "EMOTIONAL DAMAGE". Use the same files the team has in assets/.`);
}

// ---------- 5. Example program
{
  const s = newSlide("A tiny program, written with poses");
  const code = [
    ["set", "set total = 0"], ["for", "for i = 1 to 5 :"], ["set", "    set total = total + i"], ["end", "end"],
    ["set", "set lives = 3"], ["dec", "lives--"], ["print", 'print("total =", total)'], ["print", 'print("lives =", lives)'],
  ];
  const x0 = M, y0 = 1.7, lh = 0.56;
  s.addShape(pres.shapes.RECTANGLE, { x: x0, y: y0 - 0.15, w: 7.6, h: code.length * lh + 0.3, fill: { color: NAVY }, line: { color: NAVY } });
  code.forEach(([c, t], i) => {
    img(s, `card_${c}.png`, x0 + 0.15, y0 + i * lh + 0.04, 0.46, `icon${i}`);
    s.addText(t, { x: x0 + 0.8, y: y0 + i * lh, w: 6.7, h: lh, fontFace: MONO, fontSize: 20, color: "E6FBFF", margin: 0, valign: "middle" });
  });
  s.addText("Output", { x: 8.75, y: 1.55, w: 4, h: 0.5, fontFace: F, fontSize: 22, bold: true, color: INK, margin: 0, objectName: "a1_oh" });
  s.addText("total = 15\nlives = 2", { x: 8.75, y: 2.1, w: 4.0, h: 1.2, fontFace: MONO, fontSize: 24, color: "8DFF6A", fill: { color: "041A33" }, margin: 0.15, valign: "middle", objectName: "a1_out" });
  s.addText("AST (part)", { x: 8.75, y: 3.6, w: 4, h: 0.5, fontFace: F, fontSize: 22, bold: true, color: INK, margin: 0, objectName: "a2_ah" });
  s.addText("Program\n├─ Set total\n├─ For i = 1 to 5\n│  └─ Set total\n├─ Dec lives\n└─ Print …", { x: 8.75, y: 4.15, w: 4.0, h: 2.35, fontFace: MONO, fontSize: 17, color: "E6FBFF", fill: { color: "041A33" }, margin: 0.15, valign: "top", objectName: "a2_ast" });
  pageNo(s, 5);
  s.addNotes(`[~0:50] [Speaker: ___]
Here is a small program. The icons on the left show which pose wrote each line.
We set total to zero. The Dormammu meme starts a loop from 1 to 5 - again and again - and we add i each time. END closes the loop.
Then lives is three, and Emotional Damage takes one away, so it becomes two. PRINT shows the results.
(click) The output is total equals 15 and lives equals 2.
(click) And this is part of the syntax tree our parser builds.
NOTE for the team: please run this exact program once in the app and copy the real output and the real AST labels here. The AST text on the slide is a sketch, not copied from the program.`);
}

// ---------- 6. Pipeline
{
  const s = newSlide("From a pose to a running program", "The camera is the new keyboard. The rest is a real compiler.");
  const st = [
    ["Pose", "camera + MediaPipe"], ["Keyword", "pose → command"], ["Source", "template in the editor"],
    ["Lexer", "text → tokens"], ["Parser", "tokens → tree"], ["AST", "shown in the AST tab"], ["Run", "walk the tree → output"],
  ];
  const bw = 1.5, gap = (W - 2 * M - 7 * bw) / 6, y = 2.9;
  st.forEach(([t, d], i) => {
    const x = M + i * (bw + gap);
    const back = i >= 3;
    s.addText(t, { x, y, w: bw, h: 1.0, fontFace: F, fontSize: 20, bold: true, color: back ? "FFFFFF" : INK, fill: { color: back ? BLUE : SOFT }, line: { color: back ? BLUE : LINE, width: 1 }, align: "center", valign: "middle", margin: 0, shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.12, objectName: `a${i + 1}_box${i}` });
    s.addText(d, { x: x - 0.1, y: y + 1.12, w: bw + 0.2, h: 0.8, fontFace: F, fontSize: 15, color: GREY, align: "center", valign: "top", margin: 0, objectName: `a${i + 1}_d${i}` });
    if (i < 6) s.addText("→", { x: x + bw, y, w: gap, h: 1.0, fontFace: F, fontSize: 22, color: GREY, align: "center", valign: "middle", margin: 0, objectName: `a${i + 2}_ar${i}` });
  });
  const bx = (i) => M + i * (bw + gap);
  s.addShape(pres.shapes.LINE, { x: bx(0), y: 2.45, w: bx(2) + bw - bx(0), h: 0, line: { color: GREY, width: 2 } });
  s.addText("Input side (new)", { x: bx(0), y: 2.0, w: 4.5, h: 0.4, fontFace: F, fontSize: 18, bold: true, color: GREY, margin: 0 });
  s.addShape(pres.shapes.LINE, { x: bx(3), y: 2.45, w: bx(6) + bw - bx(3), h: 0, line: { color: BLUE, width: 2 } });
  s.addText("Compiler side (CS321)", { x: bx(3), y: 2.0, w: 5, h: 0.4, fontFace: F, fontSize: 18, bold: true, color: BLUE, margin: 0 });
  s.addText("Memes live only on screen: each meme icon becomes its keyword again before lexing.", { x: M, y: 5.6, w: W - 2 * M, h: 0.9, fontFace: F, fontSize: 22, color: INK, margin: 0, objectName: "a8_note" });
  pageNo(s, 6);
  s.addNotes(`[~1:10] [Speaker: ___]
This is the whole pipeline, from left to right.
(click) The camera sees a pose. (click) The pose becomes a command name, like "while". (click) The command puts a code template into the editor. That is our source code.
From here it is the classic compiler from this course.
(click) The lexer cuts the text into tokens. (click) The parser builds a tree from the tokens. (click) That is the abstract syntax tree, and we show it in the AST tab. (click) Finally the interpreter walks the tree and prints the output.
(click) One detail: the memes are only on the screen. Before lexing, each meme picture is turned back into its real keyword, so the compiler only sees normal text.
NOTE for the team: please check the lexer/parser/interpreter wording against the compiler module (mini_lang.py), which was not in the files we read.`);
}

// ---------- 7. Pose detection
{
  const s = newSlide("How the camera understands a pose");
  img(s, "landmarks.png", M, 1.55, 4.6, "pic");
  const items = [
    ["1  Find the points", "MediaPipe Hands: 21 points per hand, 2 hands.\nMediaPipe Pose: face, shoulders, elbows, wrists."],
    ["2  Check simple rules", "Which fingers are up? Where is the hand (head, lips, eye, chest)? Are both hands touching?"],
    ["3  Hold to confirm", "The same pose must stay for a moment (hearts bar). Typing pauses detection."],
  ];
  items.forEach(([h, d], i) => {
    const y = 1.6 + i * 1.75;
    s.addText(h, { x: 5.8, y, w: 6.9, h: 0.55, fontFace: F, fontSize: 26, bold: true, color: i === 2 ? BLUE : INK, margin: 0, objectName: `a${i + 1}_h${i}` });
    s.addText(d, { x: 5.8, y: y + 0.6, w: 6.9, h: 1.05, fontFace: F, fontSize: 19, color: GREY, margin: 0, valign: "top", objectName: `a${i + 1}_d${i}` });
  });
  s.addText("F12: show the skeleton and the numbers", { x: M, y: 6.55, w: 4.6, h: 0.4, fontFace: F, fontSize: 14, color: GREY, margin: 0 });
  pageNo(s, 7);
  s.addNotes(`[~1:00] [Speaker: ___]
How does the camera understand a pose? Three steps.
(click) First, Google's MediaPipe finds points on your body. For each hand we get 21 points, for up to two hands. The pose model gives us the face, shoulders, elbows and wrists.
(click) Second, we check simple rules. For example: which fingers are up, where the hand is - on the head, on the lips, near the eye - and whether both hands touch each other.
(click) Third, you must hold the pose for a short moment. The hearts bar fills up, and then the command fires only once. Also, when you type on the keyboard, detection pauses, so your hands do not insert random code.
If something goes wrong, F12 shows the skeleton and the numbers.
NOTE for the team: the exact rules are in gestures.py, which was not in the files we read. Please check this slide with it.`);
}

// ---------- 8. Creativity
{
  const s = newSlide("What makes it creative");
  const t = [
    ["Your body is the keyboard", "Poses are a new way to type syntax."],
    ["Memes are the keywords", "The editor shows meme icons. Copy gives back real code."],
    ["New syntax", "for i = 1 to 10 :\nx++     x--"],
    ["You can see the compiler", "AST tab: hover a node and its line lights up."],
  ];
  const cw = (W - 2 * M - 0.4) / 2, ch = 2.15;
  t.forEach(([h, d], i) => {
    const x = M + (i % 2) * (cw + 0.4), y = 1.6 + Math.floor(i / 2) * (ch + 0.35);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: cw, h: ch, fill: { color: SOFT }, line: { color: SOFT }, rectRadius: 0.15, objectName: `a${i + 1}_bg${i}` });
    const vis = ["btn_pose.png", "card_set.png", "card_inc.png", "btn_ast.png"][i];
    const btn = vis.startsWith("btn"), vw = btn ? 1.5 : 1.0;
    img(s, vis, x + cw - vw - 0.35, y + (btn ? 1.1 : 0.95), vw, `a${i + 1}_v${i}`);
    s.addText(h, { x: x + 0.4, y: y + 0.3, w: cw - 0.8, h: 0.55, fontFace: F, fontSize: 28, bold: true, color: INK, margin: 0, objectName: `a${i + 1}_h${i}` });
    s.addText(d, { x: x + 0.4, y: y + 0.95, w: cw - 2.4, h: 1.0, fontFace: i === 2 ? MONO : F, fontSize: i === 2 ? 22 : 20, color: i === 2 ? BLUE : GREY, margin: 0, valign: "top", objectName: `a${i + 1}_d${i}` });
  });
  pageNo(s, 8);
  s.addNotes(`[~1:00] [Speaker: ___]
Twenty percent of the grade is creativity, so here are our four creative points.
(click) One: your body is the keyboard. A pose is a new way to write syntax.
(click) Two: memes are the keywords. In the editor, keywords are shown as meme pictures. But when you copy the code, you get the real text back.
(click) Three: new syntax. We added a for loop with "to", and plus-plus and minus-minus.
(click) Four: you can see the compiler working. In the AST tab, when you hover a node, the matching line in the code lights up.`);
}

// ---------- 9. What's new: memes
{
  const s = newSlide("What's new: 3 fresher memes", "Same commands. New memes and poses that match the meaning.");
  const cols = [
    ["for", "FOR", "Dormammu loop", "Both hands: rock sign (index + pinky up) in front of chest", "a1"],
    ["inc", "+1", "1-UP (Super Mario)", "Raise ONE fist above your head", "a2"],
    ["dec", "−1", "Emotional Damage", "One hand flat on your chest", "a3"],
  ];
  const cw = (W - 2 * M) / 3;
  cols.forEach(([c, k, name, pose, a], i) => {
    const x = M + i * cw;
    img(s, `card_${c}_old.png`, x + 0.1, 2.1, 1.1, `${a}_old${i}`);
    s.addText("→", { x: x + 1.25, y: 2.1, w: 0.6, h: 1.1, fontFace: F, fontSize: 30, color: GREY, align: "center", valign: "middle", margin: 0, objectName: `${a}_ar${i}` });
    img(s, `card_${c}_new.png`, x + 1.9, 1.85, 1.9, `${a}_new${i}`);
    s.addText(name, { x: x + 0.1, y: 4.05, w: cw - 0.3, h: 0.6, fontFace: F, fontSize: 26, bold: true, color: INK, margin: 0, objectName: `${a}_n${i}` });
    s.addText(pose, { x: x + 0.1, y: 4.7, w: cw - 0.3, h: 0.9, fontFace: F, fontSize: 18, color: GREY, margin: 0, valign: "top", objectName: `${a}_p${i}` });
  });
  s.addText("Grey = old meme.  Dark blue = new meme and new pose.", { x: M, y: 6.4, w: W - 2 * M, h: 0.4, fontFace: F, fontSize: 16, color: GREY, margin: 0 });
  pageNo(s, 9);
  s.addNotes(`[~0:50] [Speaker: ___]
What's new: we changed three memes to ones that fit the meaning better, with new poses.
(click) For a loop, we use Dormammu from Doctor Strange: "Dormammu, I've come to bargain" - he lives the same moment again and again. That is exactly a loop. Pose: both hands make the rock sign in front of your chest, like his magic hands.
(click) For plus one, we use 1-UP from Super Mario: you get one more life. Pose: raise one fist above your head, like Mario jumping to hit a block.
(click) For minus one, we use "Emotional Damage": you lose one heart. Pose: put one hand flat on your chest, like it hurts.
Images to drop in (the slide only has pixel placeholders, no copyrighted images): 
- FOR: Doctor Strange "Dormammu, I've come to bargain" still.
- +1: the green 1-UP mushroom from Super Mario.
- -1: Steven He "EMOTIONAL DAMAGE" frame.
NOTE for the team: the pose rules for these three are a draft (nelda-draft/gestures_proposal.py). Test them on the real camera before the talk.`);
}

// ---------- 10. Challenges
{
  const s = newSlide("Challenges and how we solved them");
  const rows = [
    ["Hands fire commands while typing", "Pause detection while the keyboard is used"],
    ["Detection flickers frame to frame", "Hold the pose until the hearts are full"],
    ["Meme pictures inside the code", "Map each picture back to its keyword"],
    ["The camera may fail in class", "Keyboard shortcuts for every command"],
  ];
  s.addText("Problem", { x: M, y: 1.55, w: 5.8, h: 0.45, fontFace: F, fontSize: 18, bold: true, color: GREY, margin: 0 });
  s.addText("Fix", { x: 7.0, y: 1.55, w: 5.7, h: 0.45, fontFace: F, fontSize: 18, bold: true, color: BLUE, margin: 0 });
  rows.forEach(([p, f], i) => {
    const y = 2.1 + i * 1.12;
    s.addShape(pres.shapes.LINE, { x: M, y, w: W - 2 * M, h: 0, line: { color: LINE, width: 1 } });
    s.addText(p, { x: M, y: y + 0.12, w: 5.8, h: 0.85, fontFace: F, fontSize: 22, color: INK, margin: 0, valign: "middle", objectName: `a${i + 1}_p${i}` });
    s.addText("→", { x: 6.4, y: y + 0.12, w: 0.5, h: 0.85, fontFace: F, fontSize: 22, color: GREY, margin: 0, valign: "middle", objectName: `a${i + 1}_a${i}` });
    s.addText(f, { x: 7.0, y: y + 0.12, w: 5.7, h: 0.85, fontFace: F, fontSize: 22, bold: true, color: INK, margin: 0, valign: "middle", objectName: `a${i + 1}_f${i}` });
  });
  pageNo(s, 10);
  s.addNotes(`[~0:50] [Speaker: ___]
We had four main problems.
(click) First, when you type, your hands are in front of the camera, so commands fired by accident. Fix: we pause detection while you use the keyboard.
(click) Second, detection flickers from frame to frame. Fix: you must hold the pose until all five hearts are full.
(click) Third, the editor shows pictures instead of keywords, but the compiler needs text. Fix: before compiling, each picture is turned back into its keyword. Undo, copy and cut also use the real code.
(click) Fourth, the camera may not work in the classroom. Fix: every command also has a keyboard shortcut.
(Optional, if the team has time: add "similar poses get mixed up" and how the rules were tuned.)`);
}

// ---------- 11. Conclusion
{
  const s = pres.addSlide({ masterName: "BASE" });
  s.background = { color: NAVY };
  s.addText("Memes in. Programs out.", { x: M, y: 1.0, w: W - 2 * M, h: 1.0, fontFace: F, fontSize: 48, bold: true, color: "FFFFFF", align: "center", margin: 0 });
  const pts = ["A pose is a new kind of input syntax", "Behind it: lexer → parser → AST → run", "Fun to watch, and you can see the compiler work"];
  pts.forEach((t, i) => s.addText(t, { x: 2.0, y: 2.45 + i * 0.75, w: W - 4.0, h: 0.6, fontFace: F, fontSize: 24, color: "C7D7EA", align: "center", margin: 0, objectName: `a${i + 1}_k${i}` }));
  img(s, "hearts_full.png", (W - 3.2) / 2, 4.85, 3.2, "a4_h");
  s.addText("Thank you!  Questions?", { x: M, y: 5.75, w: W - 2 * M, h: 0.8, fontFace: F, fontSize: 36, bold: true, color: STAR, align: "center", margin: 0, objectName: "a4_q" });
  s.addText("[Team members]", { x: M, y: 6.6, w: W - 2 * M, h: 0.45, fontFace: F, fontSize: 18, color: "C7D7EA", align: "center", margin: 0 });
  s.addNotes(`[~0:30] [Speaker: ___]
To sum up.
(click) A pose is a new kind of input syntax.
(click) Behind the fun part, it is a real compiler: lexer, parser, syntax tree, and run.
(click) It is fun to watch, and you can actually see the compiler working.
(click) Thank you for listening. Any questions?`);
}

pres.writeFile({ fileName: OUT }).then((f) => console.log("wrote", f));
