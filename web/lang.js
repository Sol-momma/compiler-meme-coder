// Meme Coder mini language: lexer, parser (AST) and interpreter in JavaScript.
//
// meme_coder/mini_lang.py（本物）を JavaScript に移植したもの。トークンの切り方、文法、
// 演算子、AST の形、エラーメッセージ、組み込み関数の動きを本物に合わせている。
// 一致は tests/parity.test.mjs で、Python の mini_lang.py と出力を突き合わせて確かめる。

export const KEYWORDS = new Set(["print", "set", "if", "else", "while", "for", "end", "and", "or", "not", "true", "false"]);
const MAX_STEPS = 100000;

export class LangError extends Error {
  constructor(msg, line = null) {
    super(line ? "Line " + line + ": " + msg : msg);
    this.line = line;
  }
}

// Python の int と float を区別するための入れ物（表示と割り算の結果が変わる）
class Int {
  constructor(v) { this.v = v; }
  valueOf() { return this.v; }
}
const isBool = (v) => typeof v === "boolean";
const isInt = (v) => v instanceof Int;
const isFloat = (v) => typeof v === "number";
const isNum = (v) => isInt(v) || isFloat(v);          // Python では bool は int の仲間だが、ここでは別に扱う箇所がある
const isPyInt = (v) => isInt(v) || isBool(v);          // isinstance(v, int) は bool も True
const num = (v) => (isBool(v) ? (v ? 1 : 0) : v instanceof Int ? v.v : v);

// Python の str(float) に近い表示
function floatStr(x) {
  if (Number.isNaN(x)) return "nan";
  if (!Number.isFinite(x)) return x > 0 ? "inf" : "-inf";
  if (Number.isInteger(x) && Math.abs(x) < 1e16) return x.toFixed(1);
  let s = String(x);
  const m = s.match(/^(-?)(\d(?:\.\d+)?)e([+-])(\d+)$/);
  if (m) {
    const exp = Number(m[4]);
    if ((m[3] === "-" && exp < 5) || (m[3] === "+" && exp < 16)) {
      s = x.toFixed(m[3] === "-" ? exp + (m[2].split(".")[1] || "").length : 0);
    } else {
      s = m[1] + m[2] + "e" + m[3] + String(exp).padStart(2, "0");
    }
  }
  return s;
}

export function fmt(v, inner = false) {
  if (isBool(v)) return v ? "true" : "false";
  if (Array.isArray(v)) return "[" + v.map((x) => fmt(x, true)).join(", ") + "]";
  if (typeof v === "string" && inner) return '"' + v + '"'; // 本物と同じく、中の文字はそのまま
  if (isInt(v)) return String(v.v);
  if (isFloat(v)) return floatStr(v);
  return String(v);
}

const isDigit = (c) => c >= "0" && c <= "9";
const isAlpha = (c) => /\p{L}/u.test(c) || /\p{Nl}/u.test(c);  // Python の str.isalpha()
const isAlnum = (c) => /[\p{L}\p{N}]/u.test(c);

// ---------------------------------------------------------------- lexer --
export function tokenize(src) {
  const toks = [];
  let i = 0, line = 1;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === "\n") {
      toks.push(["NL", "\n", line]); line += 1; i += 1;
    } else if (c === " " || c === "\t" || c === "\r") {
      i += 1;
    } else if (c === "#") {
      while (i < n && src[i] !== "\n") i += 1;
    } else if (isDigit(c)) {
      let j = i;
      while (j < n && (isDigit(src[j]) || src[j] === ".")) j += 1;
      const text = src.slice(i, j);
      let value;
      if (text.includes(".")) {
        value = Number(text);
        if (Number.isNaN(value)) throw new LangError("could not convert string to float: '" + text + "'", null);
      } else {
        value = new Int(Number(text));
      }
      toks.push(["NUM", value, line]); i = j;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      const buf = [];
      while (j < n && src[j] !== c) {
        if (src[j] === "\n") throw new LangError("unterminated string", line);
        if (src[j] === "\\" && j + 1 < n) {
          j += 1;
          buf.push({ n: "\n", t: "\t" }[src[j]] ?? src[j]);
        } else {
          buf.push(src[j]);
        }
        j += 1;
      }
      if (j >= n) throw new LangError("unterminated string", line);
      toks.push(["STR", buf.join(""), line]); i = j + 1;
    } else if (isAlpha(c) || c === "_") {
      let j = i;
      while (j < n && (isAlnum(src[j]) || src[j] === "_")) j += 1;
      const word = src.slice(i, j);
      toks.push([KEYWORDS.has(word) ? "KW" : "NAME", word, line]); i = j;
    } else {
      const two = src.slice(i, i + 2);
      const after = src.slice(i + 2, i + 3);
      if ((two === "++" || two === "--") && !(after && (isAlnum(after) || "_(\"'" .includes(after)))) {
        toks.push(["OP", two, line]); i += 2;
      } else if (["==", "!=", "<=", ">="].includes(two)) {
        toks.push(["OP", two, line]); i += 2;
      } else if ("+-*/%<>=()[],:".includes(c)) {
        toks.push(["OP", c, line]); i += 1;
      } else {
        throw new LangError("unexpected character '" + c + "'", line);
      }
    }
  }
  toks.push(["NL", "\n", line]);
  toks.push(["EOF", null, line]);
  return toks;
}

// TOKENS タブ用の表示名
export function tokenKind([k]) {
  return { KW: "KEYWORD", NAME: "IDENTIFIER", NUM: "NUMBER", STR: "STRING", NL: "NEWLINE", EOF: "EOF", OP: "SYMBOL" }[k] ?? k;
}
export function tokenText([k, v]) {
  if (k === "NUM") return fmt(v);
  if (k === "STR") return JSON.stringify(v);
  if (k === "EOF") return "";
  if (k === "NL") return "\\n";
  return String(v);
}

// --------------------------------------------------------------- parser --
class Parser {
  constructor(toks) { this.t = toks; this.i = 0; }
  peek(kind = null, value = null) {
    const [k, v] = this.t[this.i];
    return (kind === null || k === kind) && (value === null || v === value);
  }
  next() { return this.t[this.i++]; }
  shown(k, v, eofWord) {
    if (k === "NL") return "end of line";
    if (k === "EOF" && eofWord) return "end of file";
    return "'" + fmt(v) + "'";
  }
  expect(kind, value = null) {
    if (!this.peek(kind, value)) {
      const [k, v, line] = this.t[this.i];
      throw new LangError("expected '" + (value || kind) + "' but found " + this.shown(k, v, true), line);
    }
    return this.next();
  }
  expectWord(word) {
    // 'to' と 'step' はキーワードではないので、変数名としても使える
    if (!this.peek("NAME", word)) {
      const [k, v, line] = this.t[this.i];
      throw new LangError("expected '" + word + "' but found " + this.shown(k, v, false), line);
    }
    return this.next();
  }
  skipNl() { while (this.peek("NL")) this.next(); }

  program() {
    const body = this.block([]);
    this.expect("EOF");
    return body;
  }
  block(stop) {
    const stmts = [];
    this.skipNl();
    while (!this.peek("EOF") && !stop.some((s) => this.peek("KW", s))) {
      stmts.push(this.statement());
      this.skipNl();
    }
    return stmts;
  }
  colonNl() {
    if (this.peek("OP", ":")) this.next();
    this.expect("NL");
  }
  statement() {
    const [, v, line] = this.t[this.i];
    if (this.peek("KW", "print")) {
      this.next(); this.expect("OP", "(");
      const args = this.args(")");
      this.expect("OP", ")");
      return ["print", args, line];
    }
    if (this.peek("KW", "if")) {
      this.next(); const cond = this.expr(); this.colonNl();
      const then = this.block(["else", "end"]);
      let other = [];
      if (this.peek("KW", "else")) {
        this.next(); this.colonNl();
        other = this.block(["end"]);
      }
      this.expect("KW", "end");
      return ["if", cond, then, other, line];
    }
    if (this.peek("KW", "while")) {
      this.next(); const cond = this.expr(); this.colonNl();
      const body = this.block(["end"]);
      this.expect("KW", "end");
      return ["while", cond, body, line];
    }
    if (this.peek("KW", "for")) {
      // for i = <start> to <stop> [step <step>] :  ... end （stop を含む）
      this.next();
      const name = this.expect("NAME")[1];
      this.expect("OP", "=");
      const start = this.expr();
      this.expectWord("to");
      const stop = this.expr();
      let step = null;
      if (this.peek("NAME", "step")) { this.next(); step = this.expr(); }
      this.colonNl();
      const body = this.block(["end"]);
      this.expect("KW", "end");
      return ["for", name, start, stop, step, body, line];
    }
    if (this.peek("KW", "else") || this.peek("KW", "end")) {
      throw new LangError("'" + v + "' without a matching 'if'/'while'", line);
    }
    // 代入: [set] x = ... または [set] a[i] = ...
    if (this.peek("KW", "set")) {
      this.next();
      if (!this.peek("NAME")) throw new LangError("'set' must be followed by a variable name", line);
      const name = this.next()[1];
      let index = null;
      if (this.peek("OP", "[")) { this.next(); index = this.expr(); this.expect("OP", "]"); }
      this.expect("OP", "=");
      return ["assign", name, index, this.expr(), line];
    }
    if (this.peek("NAME")) {
      const save = this.i;
      const name = this.next()[1];
      let index = null;
      if (this.peek("OP", "[")) { this.next(); index = this.expr(); this.expect("OP", "]"); }
      if (this.peek("OP", "=")) {
        this.next();
        return ["assign", name, index, this.expr(), line];
      }
      if (this.peek("OP", "++") || this.peek("OP", "--")) {
        const delta = this.next()[1] === "++" ? 1 : -1;
        return ["incr", name, index, delta, line];
      }
      this.i = save;
    }
    return ["expr", this.expr(), line];
  }
  args(closer) {
    const out = [];
    if (!this.peek("OP", closer)) {
      out.push(this.expr());
      while (this.peek("OP", ",")) { this.next(); out.push(this.expr()); }
    }
    return out;
  }
  // 優先順位: or < and < not < 比較 < + - < * / % < 単項 < 後置
  expr() {
    let left = this.and();
    while (this.peek("KW", "or")) { const line = this.next()[2]; left = ["bin", "or", left, this.and(), line]; }
    return left;
  }
  and() {
    let left = this.not();
    while (this.peek("KW", "and")) { const line = this.next()[2]; left = ["bin", "and", left, this.not(), line]; }
    return left;
  }
  not() {
    if (this.peek("KW", "not")) { const line = this.next()[2]; return ["un", "not", this.not(), line]; }
    return this.compare();
  }
  compare() {
    let left = this.add();
    while (["==", "!=", "<", ">", "<=", ">="].some((o) => this.peek("OP", o))) {
      const [, op, line] = this.next(); left = ["bin", op, left, this.add(), line];
    }
    return left;
  }
  add() {
    let left = this.mul();
    while (this.peek("OP", "+") || this.peek("OP", "-")) {
      const [, op, line] = this.next(); left = ["bin", op, left, this.mul(), line];
    }
    return left;
  }
  mul() {
    let left = this.unary();
    while (["*", "/", "%"].some((o) => this.peek("OP", o))) {
      const [, op, line] = this.next(); left = ["bin", op, left, this.unary(), line];
    }
    return left;
  }
  unary() {
    if (this.peek("OP", "-")) { const line = this.next()[2]; return ["un", "-", this.unary(), line]; }
    return this.postfix();
  }
  postfix() {
    let node = this.primary();
    while (this.peek("OP", "[")) {
      const line = this.next()[2]; const idx = this.expr(); this.expect("OP", "]");
      node = ["index", node, idx, line];
    }
    return node;
  }
  primary() {
    const [k, v, line] = this.t[this.i];
    if (k === "NUM" || k === "STR") { this.next(); return ["const", v]; }
    if (this.peek("KW", "true") || this.peek("KW", "false")) { this.next(); return ["const", v === "true"]; }
    if (k === "NAME") {
      this.next();
      if (this.peek("OP", "(")) {
        this.next(); const args = this.args(")"); this.expect("OP", ")");
        return ["call", v, args, line];
      }
      return ["var", v, line];
    }
    if (this.peek("OP", "(")) { this.next(); const e = this.expr(); this.expect("OP", ")"); return e; }
    if (this.peek("OP", "[")) { this.next(); const items = this.args("]"); this.expect("OP", "]"); return ["list", items]; }
    const got = k === "NL" ? "end of line" : "'" + fmt(v) + "'";
    throw new LangError("missing a value, found " + got, line);
  }
}

export function parse(source) {
  return new Parser(tokenize(source)).program();
}

// -------------------------------------------------------------- runtime --
const truthy = (v) => {
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "string") return v.length > 0;
  if (isBool(v)) return v;
  return num(v) !== 0;
};

function pyEq(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => pyEq(x, b[i]));
  if (Array.isArray(a) || Array.isArray(b)) return false;
  if (typeof a === "string" || typeof b === "string") return a === b;
  return num(a) === num(b);
}
function cmpVal(v) { return typeof v === "string" ? v : num(v); }

class TypeErr extends Error {}

class Interpreter {
  constructor() { this.env = new Map(); this.out = []; this.steps = 0; }
  runBlock(stmts) { for (const s of stmts) this.exec(s); }

  lookup(name, line) {
    if (!this.env.has(name)) throw new LangError("variable '" + name + "' is not defined", line);
    return this.env.get(name);
  }
  checkNumber(v, line) {
    if (isBool(v) || !isNum(v)) throw new LangError("++/-- only works on numbers, not " + fmt(v, true), line);
  }
  checkIndex(arr, i, line) {
    if (!Array.isArray(arr)) throw new LangError("[ ] only works on arrays", line);
    if (!isPyInt(i) || !(num(i) >= -arr.length && num(i) < arr.length)) {
      throw new LangError("index " + fmt(i) + " is out of range (length " + arr.length + ")", line);
    }
  }
  idx(arr, i) { const k = num(i); return k < 0 ? arr.length + k : k; }

  exec(s) {
    const kind = s[0];
    if (kind === "print") {
      this.out.push(s[1].map((a) => fmt(this.eval(a))).join(" "));
    } else if (kind === "assign") {
      const [, name, index, expr, line] = s;
      const value = this.eval(expr);
      if (index === null) this.env.set(name, value);
      else {
        const arr = this.lookup(name, line);
        const i = this.eval(index);
        this.checkIndex(arr, i, line);
        arr[this.idx(arr, i)] = value;
      }
    } else if (kind === "if") {
      const [, cond, then, other] = s;
      this.runBlock(truthy(this.eval(cond)) ? then : other);
    } else if (kind === "while") {
      const [, cond, body, line] = s;
      while (truthy(this.eval(cond))) {
        this.steps += 1;
        if (this.steps > MAX_STEPS) throw new LangError("loop ran more than " + MAX_STEPS + " times (infinite loop?)", line);
        this.runBlock(body);
      }
    } else if (kind === "for") {
      const [, name, start, stop, step, body, line] = s;
      let i = this.eval(start);
      const end = this.eval(stop);
      const st = step === null ? new Int(1) : this.eval(step);
      for (const v of [i, end, st]) {
        if (isBool(v) || !isNum(v)) throw new LangError("for only works with numbers", line);
      }
      if (num(st) === 0) throw new LangError("step cannot be 0", line);
      while (num(st) > 0 ? num(i) <= num(end) : num(i) >= num(end)) {
        this.steps += 1;
        if (this.steps > MAX_STEPS) throw new LangError("loop ran more than " + MAX_STEPS + " times (infinite loop?)", line);
        this.env.set(name, i);
        this.runBlock(body);
        i = addNum(i, st);
      }
    } else if (kind === "incr") {
      const [, name, index, delta, line] = s;
      if (index === null) {
        const v = this.lookup(name, line);
        this.checkNumber(v, line);
        this.env.set(name, addNum(v, new Int(delta)));
      } else {
        const arr = this.lookup(name, line);
        const i = this.eval(index);
        this.checkIndex(arr, i, line);
        const k = this.idx(arr, i);
        this.checkNumber(arr[k], line);
        arr[k] = addNum(arr[k], new Int(delta));
      }
    } else if (kind === "expr") {
      this.eval(s[1]);
    }
  }

  eval(e) {
    const kind = e[0];
    if (kind === "const") return e[1];
    if (kind === "var") return this.lookup(e[1], e[2]);
    if (kind === "list") return e[1].map((x) => this.eval(x));
    if (kind === "index") {
      const arr = this.eval(e[1]), i = this.eval(e[2]);
      this.checkIndex(arr, i, e[3]);
      return arr[this.idx(arr, i)];
    }
    if (kind === "un") {
      const [, op, x, line] = e;
      const v = this.eval(x);
      if (op === "not") return !truthy(v);
      if (!isNum(v) || isBool(v)) throw new LangError("'-' only works on numbers", line);
      return isInt(v) ? new Int(-v.v) : -v;
    }
    if (kind === "bin") return this.binop(e[1], e[2], e[3], e[4]);
    if (kind === "call") return this.call(e[1], e[2], e[3]);
    throw new LangError("unknown expression " + kind);
  }

  binop(op, l, r, line) {
    if (op === "and") return truthy(this.eval(l)) && truthy(this.eval(r));
    if (op === "or") return truthy(this.eval(l)) || truthy(this.eval(r));
    const a = this.eval(l), b = this.eval(r);
    try {
      if (op === "+") {
        if (typeof a === "string" && typeof b === "string") return a + b;
        if (typeof a === "string" || typeof b === "string") return fmt(a) + fmt(b);
        if (Array.isArray(a) || Array.isArray(b)) {
          if (!Array.isArray(a) || !Array.isArray(b)) throw new TypeErr();
          return a.concat(b);
        }
        if (isBool(a) && isBool(b)) return new Int(num(a) + num(b));
        return addNum(a, b);
      }
      if (op === "-") {
        if (typeof a === "string" || typeof b === "string" || Array.isArray(a) || Array.isArray(b)) throw new TypeErr();
        return subNum(a, b);
      }
      if (op === "*") return mulPy(a, b);
      if (op === "/" || op === "%") {
        if (!isPyNumLike(a) || !isPyNumLike(b)) throw new TypeErr();
        if (num(b) === 0) throw new LangError("division by zero", line);
        if (op === "%") {
          const m = num(a) - num(b) * Math.floor(num(a) / num(b)); // Python の % は割る数の符号になる
          return isPyInt(a) && isPyInt(b) ? new Int(m) : m;
        }
        const q = num(a) / num(b);
        return isPyInt(a) && isPyInt(b) && num(a) % num(b) === 0 ? new Int(q) : q;
      }
      if (op === "==") return pyEq(a, b);
      if (op === "!=") return !pyEq(a, b);
      if (["<", ">", "<=", ">="].includes(op)) {
        const bothStr = typeof a === "string" && typeof b === "string";
        const bothNum = isPyNumLike(a) && isPyNumLike(b);
        if (!bothStr && !bothNum) throw new TypeErr();
        if (bothStr) {
          // Python はコードポイント順
          const x = [...a], y = [...b];
          let c = 0;
          for (let k = 0; k < Math.min(x.length, y.length) && c === 0; k++) c = Math.sign(x[k].codePointAt(0) - y[k].codePointAt(0));
          if (c === 0) c = Math.sign(x.length - y.length);
          return op === "<" ? c < 0 : op === ">" ? c > 0 : op === "<=" ? c <= 0 : c >= 0;
        }
        const x = num(a), y = num(b);
        return op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y;
      }
    } catch (e) {
      if (e instanceof TypeErr) throw new LangError("cannot use '" + op + "' with " + fmt(a, true) + " and " + fmt(b, true), line);
      throw e;
    }
    throw new LangError("unknown operator '" + op + "'", line);
  }

  call(name, args, line) {
    const vals = args.map((a) => this.eval(a));
    try {
      if (name === "len") {
        const v = vals[0];
        if (vals.length !== 1 || !(Array.isArray(v) || typeof v === "string")) throw new TypeErr();
        return new Int(typeof v === "string" ? [...v].length : v.length);
      }
      if (name === "push") {
        if (vals.length !== 2 || !Array.isArray(vals[0])) throw new TypeErr();
        vals[0].push(vals[1]); return vals[0];
      }
      if (name === "pop") {
        if (vals.length !== 1 || !Array.isArray(vals[0]) || vals[0].length === 0) throw new TypeErr();
        return vals[0].pop();
      }
      if (name === "int") {
        if (vals.length !== 1) throw new TypeErr();
        const v = vals[0];
        if (isBool(v)) return new Int(num(v));
        if (isInt(v)) return v;
        if (isFloat(v)) return new Int(Math.trunc(v));
        if (typeof v === "string") {
          const t = v.trim().replace(/_/g, "");
          if (!/^[+-]?\d+$/.test(t)) throw new TypeErr();
          return new Int(Number(t));
        }
        throw new TypeErr();
      }
      if (name === "str") {
        if (vals.length !== 1) throw new TypeErr();
        return fmt(vals[0]);
      }
    } catch (e) {
      if (e instanceof TypeErr) throw new LangError("wrong arguments for " + name + "(...)", line);
      throw e;
    }
    throw new LangError("unknown function '" + name + "'", line);
  }
}
const isPyNumLike = (v) => isNum(v) || isBool(v);

function addNum(a, b) {
  if (!isPyNumLike(a) || !isPyNumLike(b)) throw new TypeErr();
  const r = num(a) + num(b);
  return isPyInt(a) && isPyInt(b) ? new Int(r) : r;
}
function subNum(a, b) {
  const r = num(a) - num(b);
  return isPyInt(a) && isPyInt(b) ? new Int(r) : r;
}
function mulPy(a, b) {
  // Python: 文字列や配列 × 整数 はくり返し
  const rep = (seq, k) => {
    const times = Math.max(0, num(k));
    if (typeof seq === "string") return seq.repeat(times);
    const out = [];
    for (let i = 0; i < times; i++) out.push(...seq);
    return out;
  };
  if ((typeof a === "string" || Array.isArray(a)) && isPyInt(b)) return rep(a, b);
  if ((typeof b === "string" || Array.isArray(b)) && isPyInt(a)) return rep(b, a);
  if (!isPyNumLike(a) || !isPyNumLike(b)) throw new TypeErr();
  const r = num(a) * num(b);
  return isPyInt(a) && isPyInt(b) ? new Int(r) : r;
}

// main.py の mini_lang.run(code) と同じ: 出力（またはエラー）を文字列で返す
export function run(source) {
  const it = new Interpreter();
  try {
    it.runBlock(new Parser(tokenize(source)).program());
    const out = it.out.join("\n");
    return out ? out : "(program finished, nothing printed)";
  } catch (e) {
    if (e instanceof LangError) {
      const prefix = it.out.join("\n");
      return (prefix ? prefix + "\n" : "") + "ERROR: " + e.message;
    }
    if (e instanceof RangeError) return "ERROR: expression nested too deeply";
    throw e;
  }
}

// ----------------------------------------------------------------- AST --
function target(name, index) {
  return index === null ? ["Var " + name, []] : ["Item " + name + "[ ]", [node(index)]];
}
function node(e) {
  const kind = e[0];
  if (kind === "const") return ["Const " + fmt(e[1], true), []];
  if (kind === "var") return ["Var " + e[1], []];
  if (kind === "list") return ["Array [ ]", e[1].map(node)];
  if (kind === "index") return ["Index [ ]", [node(e[1]), node(e[2])]];
  if (kind === "un") return ["Op " + e[1], [node(e[2])]];
  if (kind === "bin") return ["Op " + e[1], [node(e[2]), node(e[3])]];
  if (kind === "call") return ["Call " + e[1] + "()", e[2].map(node)];
  if (kind === "print") return ["print  (line " + e[2] + ")", e[1].map(node)];
  if (kind === "assign") return ["Assign =  (line " + e[4] + ")", [target(e[1], e[2]), node(e[3])]];
  if (kind === "incr") return [e[1] + (e[3] > 0 ? "++" : "--") + "  (line " + e[4] + ")", [target(e[1], e[2])]];
  if (kind === "if") {
    const kids = [["Condition", [node(e[1])]], ["Then", e[2].map(node)]];
    if (e[3].length) kids.push(["Else", e[3].map(node)]);
    return ["if  (line " + e[4] + ")", kids];
  }
  if (kind === "while") return ["while  (line " + e[3] + ")", [["Condition", [node(e[1])]], ["Body", e[2].map(node)]]];
  if (kind === "for") {
    const [, name, start, stop, step, body, line] = e;
    const kids = [["Var " + name, []], ["From", [node(start)]], ["To", [node(stop)]]];
    if (step !== null) kids.push(["Step", [node(step)]]);
    kids.push(["Body", body.map(node)]);
    return ["for  (line " + line + ")", kids];
  }
  if (kind === "expr") return ["Expression  (line " + e[2] + ")", [node(e[1])]];
  return [String(kind), []];
}

// main.py の mini_lang.ast_tree(code) と同じ: [ラベル, 子のリスト]、またはエラー文字列
export function astTree(source) {
  try {
    return ["Program", parse(source).map(node)];
  } catch (e) {
    if (e instanceof LangError) return "ERROR: " + e.message;
    if (e instanceof RangeError) return "ERROR: expression nested too deeply";
    throw e;
  }
}

// main.py の draw() と同じ罫線で木を文字にする。各行に元の行番号を持たせる。
export function treeLines(tree) {
  const out = [];
  const draw = (nd, prefix, last, root, src) => {
    const [label, kids] = nd;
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

// テスト用
export const _internal = { Int };
