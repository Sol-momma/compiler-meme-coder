// Meme Coder mini language: lexer, parser (AST) and interpreter, ported to plain JavaScript.
//
// 注意: 本物のコンパイラ mini_lang.py はリポジトリに無い（Neruda さん待ち）。
// ここでは nelda/main.py の COMMANDS・SAMPLE、発表スライド v17、台本 docx に出てくる
// 文法と出力（デモプログラム → "high / high / low"）だけを根拠に、同じ動きになるよう作り直している。
// 根拠のない細かい仕様（エラー文の文言など）は、このファイルの中で決めたもの。

export const KEYWORDS = ["set", "print", "if", "else", "while", "for", "to", "end", "and", "or", "not"];

export class LangError extends Error {
  constructor(message, line) {
    super(message);
    this.line = line;
  }
}

// ---------------------------------------------------------------- lexer --
// 1行ずつ読み、トークンの列にする。改行（NEWLINE）が文の区切り。
export function tokenize(source) {
  const tokens = [];
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  lines.forEach((raw, idx) => {
    const line = idx + 1;
    let i = 0;
    let count = 0;
    while (i < raw.length) {
      const c = raw[i];
      if (c === " " || c === "\t") { i++; continue; }
      if (c === "#") break; // 行末までのコメント
      const start = i;
      if (c === '"' || c === "'") {
        i++;
        let s = "";
        while (i < raw.length && raw[i] !== c) {
          if (raw[i] === "\\" && i + 1 < raw.length) { s += raw[i + 1]; i += 2; }
          else { s += raw[i++]; }
        }
        if (i >= raw.length) throw new LangError(`Line ${line}: string is not closed`, line);
        i++;
        tokens.push({ type: "STRING", value: s, line, col: start });
      } else if (/[0-9]/.test(c)) {
        while (i < raw.length && /[0-9.]/.test(raw[i])) i++;
        const text = raw.slice(start, i);
        if (!/^\d+(\.\d+)?$/.test(text)) throw new LangError(`Line ${line}: bad number '${text}'`, line);
        tokens.push({ type: "NUMBER", value: Number(text), line, col: start });
      } else if (/[A-Za-z_]/.test(c)) {
        while (i < raw.length && /[A-Za-z0-9_]/.test(raw[i])) i++;
        const text = raw.slice(start, i);
        tokens.push({ type: KEYWORDS.includes(text) ? "KEYWORD" : "IDENT", value: text, line, col: start });
      } else {
        const two = raw.slice(i, i + 2);
        if (["++", "--", "==", "!=", "<=", ">="].includes(two)) {
          tokens.push({ type: "OP", value: two, line, col: start });
          i += 2;
        } else if ("+-*/%<>=()[],:".includes(c)) {
          tokens.push({ type: "OP", value: c, line, col: start });
          i++;
        } else {
          throw new LangError(`Line ${line}: unexpected character '${c}'`, line);
        }
      }
      count++;
    }
    if (count > 0) tokens.push({ type: "NEWLINE", value: "\\n", line });
  });
  tokens.push({ type: "EOF", value: "", line: lines.length });
  return tokens;
}

// 字句解析の結果を表で見せるための、種類の名前
export function tokenKind(t) {
  if (t.type === "KEYWORD") return "KEYWORD";
  if (t.type === "IDENT") return "IDENTIFIER";
  if (t.type === "NUMBER") return "NUMBER";
  if (t.type === "STRING") return "STRING";
  if (t.type === "NEWLINE") return "NEWLINE";
  if (t.type === "EOF") return "EOF";
  return "SYMBOL";
}

// --------------------------------------------------------------- parser --
// 再帰下降パーサ。ブロックは ":" で始まり "end" で終わる（字下げは見ない）。
class Parser {
  constructor(tokens) { this.t = tokens; this.i = 0; }
  peek(k = 0) { return this.t[this.i + k]; }
  next() { return this.t[this.i++]; }
  isOp(v, k = 0) { const t = this.peek(k); return t.type === "OP" && t.value === v; }
  isKw(v, k = 0) { const t = this.peek(k); return t.type === "KEYWORD" && t.value === v; }
  shown(t) { return t.type === "NEWLINE" ? "end of line" : t.type === "EOF" ? "end of program" : t.value; }
  expectOp(v) {
    if (!this.isOp(v)) throw new LangError(`Line ${this.peek().line}: expected '${v}'`, this.peek().line);
    return this.next();
  }
  skipNewlines() { while (this.peek().type === "NEWLINE") this.next(); }

  parseProgram() {
    const body = [];
    this.skipNewlines();
    while (this.peek().type !== "EOF") {
      if (this.isKw("end") || this.isKw("else")) {
        throw new LangError(`Line ${this.peek().line}: '${this.peek().value}' without a matching block`, this.peek().line);
      }
      body.push(this.parseStatement());
      this.skipNewlines();
    }
    return { kind: "Program", body, line: 1 };
  }

  endOfStatement() {
    const t = this.peek();
    if (t.type === "NEWLINE" || t.type === "EOF") return;
    throw new LangError(`Line ${t.line}: unexpected '${this.shown(t)}'`, t.line);
  }

  parseBlock(stopAtElse) {
    const body = [];
    this.skipNewlines();
    while (!(this.isKw("end") || (stopAtElse && this.isKw("else")) || this.peek().type === "EOF")) {
      body.push(this.parseStatement());
      this.skipNewlines();
    }
    return body;
  }

  parseStatement() {
    const t = this.peek();
    let node;
    if (this.isKw("set")) node = this.parseSet();
    else if (this.isKw("print")) node = this.parsePrint();
    else if (this.isKw("if")) node = this.parseIf();
    else if (this.isKw("while")) node = this.parseWhile();
    else if (this.isKw("for")) node = this.parseFor();
    else if (t.type === "IDENT" && this.peek(1).type === "OP" && ["++", "--"].includes(this.peek(1).value)) {
      const name = this.next();
      const op = this.next();
      node = { kind: op.value === "++" ? "Increment" : "Decrement", name: name.value, line: t.line };
    } else if (this.isKw("else") || this.isKw("end")) {
      throw new LangError(`Line ${t.line}: '${t.value}' without a matching block`, t.line);
    } else {
      throw new LangError(`Line ${t.line}: unexpected '${this.shown(t)}' at the start of a statement`, t.line);
    }
    this.endOfStatement();
    return node;
  }

  parseSet() {
    const kw = this.next();
    const name = this.next();
    if (name.type !== "IDENT") throw new LangError(`Line ${kw.line}: expected a variable name after 'set'`, kw.line);
    this.expectOp("=");
    if (this.isOp("[")) {
      this.next();
      const items = [];
      if (!this.isOp("]")) {
        items.push(this.parseExpr());
        while (this.isOp(",")) { this.next(); items.push(this.parseExpr()); }
      }
      this.expectOp("]");
      return { kind: "SetArray", name: name.value, items, line: kw.line };
    }
    const value = this.parseExpr();
    return { kind: "Set", name: name.value, value, line: kw.line };
  }

  parsePrint() {
    const kw = this.next();
    this.expectOp("(");
    const args = [];
    if (!this.isOp(")")) {
      args.push(this.parseExpr());
      while (this.isOp(",")) { this.next(); args.push(this.parseExpr()); }
    }
    this.expectOp(")");
    return { kind: "Print", args, line: kw.line };
  }

  parseHeaderColon() {
    if (!this.isOp(":")) throw new LangError(`Line ${this.peek().line}: expected ':'`, this.peek().line);
    this.next();
  }

  parseIf() {
    const kw = this.next();
    const cond = this.parseExpr();
    this.parseHeaderColon();
    const then = this.parseBlock(true);
    let otherwise = null;
    if (this.isKw("else")) {
      this.next();
      this.parseHeaderColon();
      otherwise = this.parseBlock(false);
    }
    if (!this.isKw("end")) throw new LangError(`Line ${this.peek().line}: expected 'end' to close 'if' (line ${kw.line})`, this.peek().line);
    this.next();
    return { kind: "If", cond, then, otherwise, line: kw.line };
  }

  parseWhile() {
    const kw = this.next();
    const cond = this.parseExpr();
    this.parseHeaderColon();
    const body = this.parseBlock(false);
    if (!this.isKw("end")) throw new LangError(`Line ${this.peek().line}: expected 'end' to close 'while' (line ${kw.line})`, this.peek().line);
    this.next();
    return { kind: "While", cond, body, line: kw.line };
  }

  parseFor() {
    const kw = this.next();
    const name = this.next();
    if (name.type !== "IDENT") throw new LangError(`Line ${kw.line}: expected a variable name after 'for'`, kw.line);
    this.expectOp("=");
    const from = this.parseExpr();
    if (!this.isKw("to")) throw new LangError(`Line ${this.peek().line}: expected 'to' in 'for'`, this.peek().line);
    this.next();
    const to = this.parseExpr();
    this.parseHeaderColon();
    const body = this.parseBlock(false);
    if (!this.isKw("end")) throw new LangError(`Line ${this.peek().line}: expected 'end' to close 'for' (line ${kw.line})`, this.peek().line);
    this.next();
    return { kind: "For", name: name.value, from, to, body, line: kw.line };
  }

  // 式: or → and → not → 比較 → 足し引き → 掛け割り → 単項 → 基本
  parseExpr() { return this.parseOr(); }
  parseOr() {
    let left = this.parseAnd();
    while (this.isKw("or")) { const op = this.next().value; left = { kind: "Binary", op, left, right: this.parseAnd(), line: left.line }; }
    return left;
  }
  parseAnd() {
    let left = this.parseNot();
    while (this.isKw("and")) { const op = this.next().value; left = { kind: "Binary", op, left, right: this.parseNot(), line: left.line }; }
    return left;
  }
  parseNot() {
    if (this.isKw("not")) { const t = this.next(); return { kind: "Unary", op: "not", expr: this.parseNot(), line: t.line }; }
    return this.parseCompare();
  }
  parseCompare() {
    let left = this.parseAdd();
    while (this.peek().type === "OP" && ["==", "!=", "<", ">", "<=", ">="].includes(this.peek().value)) {
      const op = this.next().value;
      left = { kind: "Binary", op, left, right: this.parseAdd(), line: left.line };
    }
    return left;
  }
  parseAdd() {
    let left = this.parseMul();
    while (this.isOp("+") || this.isOp("-")) {
      const op = this.next().value;
      left = { kind: "Binary", op, left, right: this.parseMul(), line: left.line };
    }
    return left;
  }
  parseMul() {
    let left = this.parseUnary();
    while (this.isOp("*") || this.isOp("/") || this.isOp("%")) {
      const op = this.next().value;
      left = { kind: "Binary", op, left, right: this.parseUnary(), line: left.line };
    }
    return left;
  }
  parseUnary() {
    if (this.isOp("-")) { const t = this.next(); return { kind: "Unary", op: "-", expr: this.parseUnary(), line: t.line }; }
    return this.parsePrimary();
  }
  parsePrimary() {
    let node = this.parseAtom();
    while (this.isOp("[")) {
      this.next();
      const index = this.parseExpr();
      this.expectOp("]");
      node = { kind: "Index", target: node, index, line: node.line };
    }
    return node;
  }
  parseAtom() {
    const t = this.peek();
    if (t.type === "NUMBER") { this.next(); return { kind: "Number", value: t.value, line: t.line }; }
    if (t.type === "STRING") { this.next(); return { kind: "String", value: t.value, line: t.line }; }
    if (t.type === "IDENT") {
      this.next();
      if (this.isOp("(")) {
        this.next();
        const args = [];
        if (!this.isOp(")")) {
          args.push(this.parseExpr());
          while (this.isOp(",")) { this.next(); args.push(this.parseExpr()); }
        }
        this.expectOp(")");
        return { kind: "Call", name: t.value, args, line: t.line };
      }
      return { kind: "Variable", name: t.value, line: t.line };
    }
    if (this.isOp("(")) {
      this.next();
      const e = this.parseExpr();
      this.expectOp(")");
      return e;
    }
    throw new LangError(`Line ${t.line}: expected a value but found '${this.shown(t)}'`, t.line);
  }
}

export function parse(source) {
  const tokens = tokenize(source);
  return { tokens, ast: new Parser(tokens).parseProgram() };
}

// ------------------------------------------------------------ AST text --
// main.py の show_ast と同じ形: (ラベル, 子のリスト)。ラベルの末尾に "(line N)" を付ける。
function exprLabel(e) {
  switch (e.kind) {
    case "Number": return String(e.value);
    case "String": return JSON.stringify(e.value);
    case "Variable": return e.name;
    case "Binary": return `${exprLabel(e.left)} ${e.op} ${exprLabel(e.right)}`;
    case "Unary": return `${e.op === "-" ? "-" : "not "}${exprLabel(e.expr)}`;
    case "Index": return `${exprLabel(e.target)}[${exprLabel(e.index)}]`;
    case "Call": return `${e.name}(${e.args.map(exprLabel).join(", ")})`;
    default: return e.kind;
  }
}

export function toTree(ast) {
  const L = (text, line) => `${text} (line ${line})`;
  const conv = (n) => {
    switch (n.kind) {
      case "Program": return ["program", n.body.map(conv)];
      case "Set": return [L(`set ${n.name} = ${exprLabel(n.value)}`, n.line), []];
      case "SetArray": return [L(`set ${n.name} = [${n.items.map(exprLabel).join(", ")}]`, n.line), []];
      case "Print": return [L(`print(${n.args.map(exprLabel).join(", ")})`, n.line), []];
      case "Increment": return [L(`${n.name}++`, n.line), []];
      case "Decrement": return [L(`${n.name}--`, n.line), []];
      case "If": {
        const kids = [["then", n.then.map(conv)]];
        if (n.otherwise) kids.push(["else", n.otherwise.map(conv)]);
        return [L(`if ${exprLabel(n.cond)}`, n.line), kids];
      }
      case "While": return [L(`while ${exprLabel(n.cond)}`, n.line), [["body", n.body.map(conv)]]];
      case "For": return [L(`for ${n.name} = ${exprLabel(n.from)} to ${exprLabel(n.to)}`, n.line), [["body", n.body.map(conv)]]];
      default: return [n.kind, []];
    }
  };
  return conv(ast);
}

// main.py の draw() と同じ罫線で木を文字にする。各行に元の行番号を持たせる。
export function treeLines(tree) {
  const out = [];
  const draw = (node, prefix, last, root, src) => {
    const [label, kids] = node;
    const m = label.match(/\(line (\d+)\)$/);
    if (m) src = Number(m[1]);
    const branch = root ? "" : (last ? "└─ " : "├─ ");
    out.push({ prefix: prefix + branch, label, line: src ?? null, hasKids: kids.length > 0 });
    const childPrefix = prefix + (root ? "" : (last ? "   " : "│  "));
    kids.forEach((k, i) => draw(k, childPrefix, i === kids.length - 1, false, src));
  };
  draw(tree, "", true, true, null);
  return out;
}

// ---------------------------------------------------------- interpreter --
const MAX_STEPS = 200000; // 終わらないループでブラウザが固まらないようにする上限

function fmt(v) {
  if (Array.isArray(v)) return "[" + v.map(fmt).join(", ") + "]";
  if (typeof v === "boolean") return v ? "true" : "false";
  return String(v);
}

function same(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  return a === b;
}

class Interp {
  constructor() { this.vars = new Map(); this.out = []; this.steps = 0; }
  tick(line) { if (++this.steps > MAX_STEPS) throw new LangError(`Line ${line}: too many steps (possible infinite loop)`, line); }
  get(name, line) {
    if (!this.vars.has(name)) throw new LangError(`Line ${line}: variable '${name}' is not set`, line);
    return this.vars.get(name);
  }
  num(v, line) {
    if (typeof v !== "number") throw new LangError(`Line ${line}: expected a number but got ${fmt(v)}`, line);
    return v;
  }
  truthy(v) { return Array.isArray(v) ? v.length > 0 : Boolean(v); }

  eval(e) {
    switch (e.kind) {
      case "Number": return e.value;
      case "String": return e.value;
      case "Variable": return this.get(e.name, e.line);
      case "Unary": {
        const v = this.eval(e.expr);
        return e.op === "-" ? -this.num(v, e.line) : !this.truthy(v);
      }
      case "Index": {
        const arr = this.eval(e.target);
        const idx = this.num(this.eval(e.index), e.line);
        if (!Array.isArray(arr)) throw new LangError(`Line ${e.line}: only arrays can be indexed`, e.line);
        if (idx < 0 || idx >= arr.length) throw new LangError(`Line ${e.line}: index ${idx} is out of range`, e.line);
        return arr[idx];
      }
      case "Call": {
        if (e.name !== "len") throw new LangError(`Line ${e.line}: unknown function '${e.name}'`, e.line);
        if (e.args.length !== 1) throw new LangError(`Line ${e.line}: len() takes one argument`, e.line);
        const v = this.eval(e.args[0]);
        if (Array.isArray(v) || typeof v === "string") return v.length;
        throw new LangError(`Line ${e.line}: len() needs an array or a string`, e.line);
      }
      case "Binary": return this.binary(e);
      default: throw new LangError(`Line ${e.line}: cannot evaluate ${e.kind}`, e.line);
    }
  }

  binary(e) {
    if (e.op === "and") return this.truthy(this.eval(e.left)) && this.truthy(this.eval(e.right));
    if (e.op === "or") return this.truthy(this.eval(e.left)) || this.truthy(this.eval(e.right));
    const a = this.eval(e.left);
    const b = this.eval(e.right);
    switch (e.op) {
      case "+":
        if (typeof a === "string" || typeof b === "string") return fmt(a) + fmt(b);
        if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
        return this.num(a, e.line) + this.num(b, e.line);
      case "-": return this.num(a, e.line) - this.num(b, e.line);
      case "*": return this.num(a, e.line) * this.num(b, e.line);
      case "/": {
        const d = this.num(b, e.line);
        if (d === 0) throw new LangError(`Line ${e.line}: division by zero`, e.line);
        return this.num(a, e.line) / d;
      }
      case "%": return this.num(a, e.line) % this.num(b, e.line);
      case "==": return same(a, b);
      case "!=": return !same(a, b);
      case "<": case ">": case "<=": case ">=": {
        let x = a, y = b;
        if (!(typeof x === "string" && typeof y === "string")) { x = this.num(a, e.line); y = this.num(b, e.line); }
        return e.op === "<" ? x < y : e.op === ">" ? x > y : e.op === "<=" ? x <= y : x >= y;
      }
      default: throw new LangError(`Line ${e.line}: unknown operator ${e.op}`, e.line);
    }
  }

  block(stmts) { for (const s of stmts) this.stmt(s); }

  stmt(s) {
    this.tick(s.line);
    switch (s.kind) {
      case "Set": this.vars.set(s.name, this.eval(s.value)); break;
      case "SetArray": this.vars.set(s.name, s.items.map((x) => this.eval(x))); break;
      case "Print": this.out.push(s.args.map((a) => fmt(this.eval(a))).join(" ")); break;
      case "Increment": this.vars.set(s.name, this.num(this.get(s.name, s.line), s.line) + 1); break;
      case "Decrement": this.vars.set(s.name, this.num(this.get(s.name, s.line), s.line) - 1); break;
      case "If":
        if (this.truthy(this.eval(s.cond))) this.block(s.then);
        else if (s.otherwise) this.block(s.otherwise);
        break;
      case "While":
        while (this.truthy(this.eval(s.cond))) { this.tick(s.line); this.block(s.body); }
        break;
      case "For": {
        const from = this.num(this.eval(s.from), s.line);
        const to = this.num(this.eval(s.to), s.line);
        const step = from <= to ? 1 : -1; // 終わりの値も含む（1 to 10 なら10回）
        for (let i = from; step > 0 ? i <= to : i >= to; i += step) {
          this.tick(s.line);
          this.vars.set(s.name, i);
          this.block(s.body);
        }
        break;
      }
      default: throw new LangError(`Line ${s.line}: unknown statement ${s.kind}`, s.line);
    }
  }
}

// main.py の mini_lang.run(code) と同じ役目: 出力（またはエラー）を文字列で返す
export function run(source) {
  try {
    const { ast } = parse(source);
    const it = new Interp();
    it.block(ast.body);
    return it.out.join("\n");
  } catch (e) {
    if (e instanceof LangError) return "Error: " + e.message;
    throw e;
  }
}

// main.py の mini_lang.ast_tree(code) と同じ役目: 木、またはエラー文字列
export function astTree(source) {
  try {
    return toTree(parse(source).ast);
  } catch (e) {
    if (e instanceof LangError) return "Error: " + e.message;
    throw e;
  }
}
