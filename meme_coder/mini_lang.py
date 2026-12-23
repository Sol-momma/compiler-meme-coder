"""
mini_lang.py - A TINY interpreter so the prototype runs end to end.

>>> When your team's PLY compiler is ready, just replace run(source) -> str. <<<

Syntax (blocks end with `end`; indentation is only for readability):

    # comment
    set x = 5            (the `set` keyword is optional: x = 5 also works)
    set arr = [1, 2, 3]
    arr[0] = 10
    print("x =", x, arr)
    if x > 3 and x < 10 :
        print("in range")
    else :
        print("out of range")
    end
    while x > 0 :
        set x = x - 1
    end

Built-ins: len(a), push(a, v), pop(a), int(v), str(v)
"""

KEYWORDS = {"print", "set", "if", "else", "while", "for", "end", "and", "or", "not", "true", "false"}
MAX_STEPS = 100_000


class LangError(Exception):
    def __init__(self, msg, line=None):
        super().__init__(f"Line {line}: {msg}" if line else msg)


# ---------------------------------------------------------------- LEXER ----
def tokenize(src):
    toks, i, line, n = [], 0, 1, len(src)
    while i < n:
        c = src[i]
        if c == "\n":
            toks.append(("NL", "\n", line)); line += 1; i += 1
        elif c in " \t\r":
            i += 1
        elif c == "#":
            while i < n and src[i] != "\n":
                i += 1
        elif c.isdigit():
            j = i
            while j < n and (src[j].isdigit() or src[j] == "."):
                j += 1
            text = src[i:j]
            toks.append(("NUM", float(text) if "." in text else int(text), line)); i = j
        elif c in "\"'":
            j, buf = i + 1, []
            while j < n and src[j] != c:
                if src[j] == "\n":
                    raise LangError("unterminated string", line)
                if src[j] == "\\" and j + 1 < n:
                    j += 1
                    buf.append({"n": "\n", "t": "\t"}.get(src[j], src[j]))
                else:
                    buf.append(src[j])
                j += 1
            if j >= n:
                raise LangError("unterminated string", line)
            toks.append(("STR", "".join(buf), line)); i = j + 1
        elif c.isalpha() or c == "_":
            j = i
            while j < n and (src[j].isalnum() or src[j] == "_"):
                j += 1
            word = src[i:j]
            toks.append(("KW" if word in KEYWORDS else "NAME", word, line)); i = j
        else:
            two = src[i:i + 2]
            after = src[i + 2:i + 3]
            if two in ("++", "--") and not (after and (after.isalnum() or after in "_(\"'")):
                toks.append(("OP", two, line)); i += 2      # x++ / x--
            elif two in ("==", "!=", "<=", ">="):
                toks.append(("OP", two, line)); i += 2
            elif c in "+-*/%<>=()[],:":
                toks.append(("OP", c, line)); i += 1
            else:
                raise LangError(f"unexpected character '{c}'", line)
    toks.append(("NL", "\n", line))
    toks.append(("EOF", None, line))
    return toks


# --------------------------------------------------------------- PARSER ----
class Parser:
    def __init__(self, toks):
        self.t, self.i = toks, 0

    def peek(self, kind=None, value=None):
        k, v, _ = self.t[self.i]
        return (kind is None or k == kind) and (value is None or v == value)

    def next(self):
        tok = self.t[self.i]; self.i += 1
        return tok

    def expect(self, kind, value=None):
        if not self.peek(kind, value):
            k, v, line = self.t[self.i]
            want = value or kind
            got = "end of line" if k == "NL" else ("end of file" if k == "EOF" else f"'{v}'")
            raise LangError(f"expected '{want}' but found {got}", line)
        return self.next()

    def expect_word(self, word):
        """'to' and 'step' are not keywords, so they can still be used as variable names."""
        if not self.peek("NAME", word):
            k, v, line = self.t[self.i]
            got = "end of line" if k == "NL" else f"'{v}'"
            raise LangError(f"expected '{word}' but found {got}", line)
        return self.next()

    def skip_nl(self):
        while self.peek("NL"):
            self.next()

    def program(self):
        body = self.block(stop=())
        self.expect("EOF")
        return body

    def block(self, stop):
        stmts = []
        self.skip_nl()
        while not self.peek("EOF") and not any(self.peek("KW", s) for s in stop):
            stmts.append(self.statement())
            self.skip_nl()
        return stmts

    def colon_nl(self):
        if self.peek("OP", ":"):
            self.next()
        self.expect("NL")

    def statement(self):
        _, v, line = self.t[self.i]
        if self.peek("KW", "print"):
            self.next(); self.expect("OP", "(")
            args = self.args(")")
            self.expect("OP", ")")
            return ("print", args, line)
        if self.peek("KW", "if"):
            self.next(); cond = self.expr(); self.colon_nl()
            then = self.block(stop=("else", "end"))
            other = []
            if self.peek("KW", "else"):
                self.next(); self.colon_nl()
                other = self.block(stop=("end",))
            self.expect("KW", "end")
            return ("if", cond, then, other, line)
        if self.peek("KW", "while"):
            self.next(); cond = self.expr(); self.colon_nl()
            body = self.block(stop=("end",))
            self.expect("KW", "end")
            return ("while", cond, body, line)
        if self.peek("KW", "for"):
            # for i = <start> to <stop> [step <step>] :   ... end   (stop is included)
            self.next()
            var = self.expect("NAME")[1]
            self.expect("OP", "=")
            start = self.expr()
            self.expect_word("to")
            stop = self.expr()
            step = None
            if self.peek("NAME", "step"):
                self.next(); step = self.expr()
            self.colon_nl()
            body = self.block(stop=("end",))
            self.expect("KW", "end")
            return ("for", var, start, stop, step, body, line)
        if self.peek("KW", "else") or self.peek("KW", "end"):
            raise LangError(f"'{v}' without a matching 'if'/'while'", line)
        # assignment: [set] x = ...  or  [set] a[i] = ...
        if self.peek("KW", "set"):
            self.next()
            if not self.peek("NAME"):
                raise LangError("'set' must be followed by a variable name", line)
            name = self.next()[1]
            index = None
            if self.peek("OP", "["):
                self.next(); index = self.expr(); self.expect("OP", "]")
            self.expect("OP", "=")
            return ("assign", name, index, self.expr(), line)
        if self.peek("NAME"):
            save = self.i
            name = self.next()[1]
            index = None
            if self.peek("OP", "["):
                self.next(); index = self.expr(); self.expect("OP", "]")
            if self.peek("OP", "="):
                self.next()
                return ("assign", name, index, self.expr(), line)
            if self.peek("OP", "++") or self.peek("OP", "--"):
                delta = 1 if self.next()[1] == "++" else -1
                return ("incr", name, index, delta, line)
            self.i = save
        return ("expr", self.expr(), line)

    def args(self, closer):
        out = []
        if not self.peek("OP", closer):
            out.append(self.expr())
            while self.peek("OP", ","):
                self.next(); out.append(self.expr())
        return out

    # Precedence: or < and < not < comparison < + - < * / % < unary < postfix
    def expr(self):
        left = self.and_()
        while self.peek("KW", "or"):
            line = self.next()[2]; left = ("bin", "or", left, self.and_(), line)
        return left

    def and_(self):
        left = self.not_()
        while self.peek("KW", "and"):
            line = self.next()[2]; left = ("bin", "and", left, self.not_(), line)
        return left

    def not_(self):
        if self.peek("KW", "not"):
            line = self.next()[2]
            return ("un", "not", self.not_(), line)
        return self.compare()

    def compare(self):
        left = self.add()
        while any(self.peek("OP", o) for o in ("==", "!=", "<", ">", "<=", ">=")):
            _, op, line = self.next(); left = ("bin", op, left, self.add(), line)
        return left

    def add(self):
        left = self.mul()
        while self.peek("OP", "+") or self.peek("OP", "-"):
            _, op, line = self.next(); left = ("bin", op, left, self.mul(), line)
        return left

    def mul(self):
        left = self.unary()
        while any(self.peek("OP", o) for o in ("*", "/", "%")):
            _, op, line = self.next(); left = ("bin", op, left, self.unary(), line)
        return left

    def unary(self):
        if self.peek("OP", "-"):
            line = self.next()[2]
            return ("un", "-", self.unary(), line)
        return self.postfix()

    def postfix(self):
        node = self.primary()
        while self.peek("OP", "["):
            line = self.next()[2]; idx = self.expr(); self.expect("OP", "]")
            node = ("index", node, idx, line)
        return node

    def primary(self):
        k, v, line = self.t[self.i]
        if k in ("NUM", "STR"):
            self.next(); return ("const", v)
        if self.peek("KW", "true") or self.peek("KW", "false"):
            self.next(); return ("const", v == "true")
        if k == "NAME":
            self.next()
            if self.peek("OP", "("):
                self.next(); args = self.args(")"); self.expect("OP", ")")
                return ("call", v, args, line)
            return ("var", v, line)
        if self.peek("OP", "("):
            self.next(); e = self.expr(); self.expect("OP", ")")
            return e
        if self.peek("OP", "["):
            self.next(); items = self.args("]"); self.expect("OP", "]")
            return ("list", items)
        got = "end of line" if k == "NL" else f"'{v}'"
        raise LangError(f"missing a value, found {got}", line)


# --------------------------------------------------------------- RUNTIME ---
def fmt(v, inner=False):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, list):
        return "[" + ", ".join(fmt(x, True) for x in v) + "]"
    if isinstance(v, str) and inner:
        return f'"{v}"'
    return str(v)


class Interpreter:
    def __init__(self):
        self.env, self.out, self.steps = {}, [], 0

    def run_block(self, stmts):
        for s in stmts:
            self.exec(s)

    def exec(self, s):
        kind = s[0]
        if kind == "print":
            self.out.append(" ".join(fmt(self.eval(a)) for a in s[1]))
        elif kind == "assign":
            _, name, index, expr, line = s
            value = self.eval(expr)
            if index is None:
                self.env[name] = value
            else:
                arr = self.lookup(name, line)
                i = self.eval(index)
                self.check_index(arr, i, line)
                arr[i] = value
        elif kind == "if":
            _, cond, then, other, _ = s
            self.run_block(then if self.truthy(self.eval(cond)) else other)
        elif kind == "while":
            _, cond, body, line = s
            while self.truthy(self.eval(cond)):
                self.steps += 1
                if self.steps > MAX_STEPS:
                    raise LangError(f"loop ran more than {MAX_STEPS} times (infinite loop?)", line)
                self.run_block(body)
        elif kind == "for":
            _, var, start, stop, step, body, line = s
            i, end = self.eval(start), self.eval(stop)
            st = 1 if step is None else self.eval(step)
            for v in (i, end, st):
                if isinstance(v, bool) or not isinstance(v, (int, float)):
                    raise LangError("for only works with numbers", line)
            if st == 0:
                raise LangError("step cannot be 0", line)
            while (i <= end) if st > 0 else (i >= end):
                self.steps += 1
                if self.steps > MAX_STEPS:
                    raise LangError(f"loop ran more than {MAX_STEPS} times (infinite loop?)", line)
                self.env[var] = i
                self.run_block(body)
                i += st
        elif kind == "incr":
            _, name, index, delta, line = s
            if index is None:
                v = self.lookup(name, line)
                self.check_number(v, line)
                self.env[name] = v + delta
            else:
                arr, i = self.lookup(name, line), self.eval(index)
                self.check_index(arr, i, line)
                self.check_number(arr[i], line)
                arr[i] += delta
        elif kind == "expr":
            self.eval(s[1])

    def lookup(self, name, line):
        if name not in self.env:
            raise LangError(f"variable '{name}' is not defined", line)
        return self.env[name]

    @staticmethod
    def truthy(v):
        return bool(v)

    @staticmethod
    def check_number(v, line):
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            raise LangError(f"++/-- only works on numbers, not {fmt(v, True)}", line)

    @staticmethod
    def check_index(arr, i, line):
        if not isinstance(arr, list):
            raise LangError("[ ] only works on arrays", line)
        if not isinstance(i, int) or not -len(arr) <= i < len(arr):
            raise LangError(f"index {fmt(i)} is out of range (length {len(arr)})", line)

    def eval(self, e):
        kind = e[0]
        if kind == "const":
            return e[1]
        if kind == "var":
            return self.lookup(e[1], e[2])
        if kind == "list":
            return [self.eval(x) for x in e[1]]
        if kind == "index":
            arr, i = self.eval(e[1]), self.eval(e[2])
            self.check_index(arr, i, e[3])
            return arr[i]
        if kind == "un":
            _, op, x, line = e
            v = self.eval(x)
            if op == "not":
                return not self.truthy(v)
            if not isinstance(v, (int, float)) or isinstance(v, bool):
                raise LangError("'-' only works on numbers", line)
            return -v
        if kind == "bin":
            return self.binop(*e[1:])
        if kind == "call":
            return self.call(*e[1:])
        raise LangError(f"unknown expression {kind}")

    def binop(self, op, l, r, line):
        if op == "and":
            return self.truthy(self.eval(l)) and self.truthy(self.eval(r))
        if op == "or":
            return self.truthy(self.eval(l)) or self.truthy(self.eval(r))
        a, b = self.eval(l), self.eval(r)
        try:
            if op == "+":
                if isinstance(a, str) or isinstance(b, str):
                    return fmt(a) + fmt(b)
                return a + b
            if op == "-": return a - b
            if op == "*": return a * b
            if op in ("/", "%"):
                if b == 0:
                    raise LangError("division by zero", line)
                if op == "%":
                    return a % b
                q = a / b
                return int(q) if isinstance(a, int) and isinstance(b, int) and a % b == 0 else q
            if op == "==": return a == b
            if op == "!=": return a != b
            if op == "<": return a < b
            if op == ">": return a > b
            if op == "<=": return a <= b
            if op == ">=": return a >= b
        except TypeError:
            raise LangError(f"cannot use '{op}' with {fmt(a, True)} and {fmt(b, True)}", line)
        raise LangError(f"unknown operator '{op}'", line)

    def call(self, name, args, line):
        vals = [self.eval(a) for a in args]
        try:
            if name == "len": return len(vals[0])
            if name == "push": vals[0].append(vals[1]); return vals[0]
            if name == "pop": return vals[0].pop()
            if name == "int": return int(vals[0])
            if name == "str": return fmt(vals[0])
        except (IndexError, TypeError, ValueError, AttributeError):
            raise LangError(f"wrong arguments for {name}(...)", line)
        raise LangError(f"unknown function '{name}'", line)


def run(source):
    """Run a program and return its output (or an error message)."""
    it = Interpreter()
    try:
        it.run_block(Parser(tokenize(source)).program())
        out = "\n".join(it.out)
        return out if out else "(program finished, nothing printed)"
    except LangError as e:
        prefix = "\n".join(it.out)
        return (prefix + "\n" if prefix else "") + f"ERROR: {e}"
    except RecursionError:
        return "ERROR: expression nested too deeply"


# ------------------------------------------------------------------ AST ----
def _target(name, index):
    return (f"Var {name}", []) if index is None else (f"Item {name}[ ]", [_node(index)])


def _node(e):
    """Turn one AST node (tuple) into (label, [children]) for drawing the tree."""
    kind = e[0]
    if kind == "const":
        return (f"Const {fmt(e[1], True)}", [])
    if kind == "var":
        return (f"Var {e[1]}", [])
    if kind == "list":
        return ("Array [ ]", [_node(x) for x in e[1]])
    if kind == "index":
        return ("Index [ ]", [_node(e[1]), _node(e[2])])
    if kind == "un":
        return (f"Op {e[1]}", [_node(e[2])])
    if kind == "bin":
        return (f"Op {e[1]}", [_node(e[2]), _node(e[3])])
    if kind == "call":
        return (f"Call {e[1]}()", [_node(a) for a in e[2]])
    if kind == "print":
        return (f"print  (line {e[2]})", [_node(a) for a in e[1]])
    if kind == "assign":
        _, name, index, expr, line = e
        return (f"Assign =  (line {line})", [_target(name, index), _node(expr)])
    if kind == "incr":
        _, name, index, delta, line = e
        return (f"{name}{'++' if delta > 0 else '--'}  (line {line})", [_target(name, index)])
    if kind == "if":
        _, cond, then, other, line = e
        kids = [("Condition", [_node(cond)]), ("Then", [_node(s) for s in then])]
        if other:
            kids.append(("Else", [_node(s) for s in other]))
        return (f"if  (line {line})", kids)
    if kind == "while":
        _, cond, body, line = e
        return (f"while  (line {line})", [("Condition", [_node(cond)]), ("Body", [_node(s) for s in body])])
    if kind == "for":
        _, var, start, stop, step, body, line = e
        kids = [(f"Var {var}", []), ("From", [_node(start)]), ("To", [_node(stop)])]
        if step is not None:
            kids.append(("Step", [_node(step)]))
        kids.append(("Body", [_node(s) for s in body]))
        return (f"for  (line {line})", kids)
    if kind == "expr":
        return (f"Expression  (line {e[2]})", [_node(e[1])])
    return (str(kind), [])


def ast_tree(source):
    """Return the program's AST as (label, [children]), or an error string on a syntax error."""
    try:
        return ("Program", [_node(s) for s in Parser(tokenize(source)).program()])
    except LangError as e:
        return f"ERROR: {e}"
    except (RecursionError, ValueError) as e:
        return f"ERROR: {e}"
