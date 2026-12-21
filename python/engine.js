// The Python side. ENGINE_PY runs inside Pyodide, in a Web Worker made from
// WORKER_SRC, so an endless loop can never freeze the page.
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/';

const ENGINE_PY = String.raw`
import sys, os, io, ast, re, json, time, base64, codeop, builtins, random, traceback, warnings
os.environ["MPLBACKEND"] = "Agg"
warnings.filterwarnings("ignore")
YOU = "main.py"

class NeedInput(BaseException): pass
class TimeUp(BaseException): pass

MEANING = {
 "NameError": "Python has never heard of that name. Check the spelling and capitals, that you created it on an earlier line, and that text has quotes round it.",
 "SyntaxError": "Python could not read this line at all. Look for a missing colon, quote or bracket, on this line or the one just above.",
 "IndentationError": "The spaces at the start of a line are off. Lines inside an if, loop or function start with 4 spaces, and lines in the same block line up exactly.",
 "TabError": "Tabs and spaces are mixed. Use 4 spaces.",
 "TypeError": "Two kinds of data were mixed in a way that does not work, such as text + number, or a function got the wrong number of inputs.",
 "ValueError": "Right kind of data, impossible value. The classic is int('hello').",
 "IndexError": "You asked for a position the list does not have. Counting starts at 0, so the last position is len(...) - 1.",
 "KeyError": "That key is not in the dictionary, or that column is not in the table. Check spelling and capitals.",
 "ZeroDivisionError": "You divided by zero. Guard against it with an if.",
 "AttributeError": "That kind of value has no such method. Check the spelling after the dot, and what type the value really is.",
 "ModuleNotFoundError": "Python cannot find that module. Check the spelling of the import.",
 "UnboundLocalError": "The function changes a variable that lives outside it. Pass it in and return it, or declare it global.",
 "FileNotFoundError": "No file with that name here. Check the spelling, including .csv.",
}

class State:
    def __init__(s, inputs, limit, record):
        s.inputs = list(inputs); s.pos = 0; s.chunks = []; s.size = 0; s.printed = []
        s.need = None; s.timeup = False; s.end = time.time() + limit; s.limit = limit
        s.record = record; s.steps = []; s.figs = []; s.pngs = []
    def write(s, kind, text):
        s.size += len(text)
        if s.size > 60000:
            s.timeup = "output"; raise TimeUp()
        if s.chunks and s.chunks[-1][0] == kind: s.chunks[-1][1] += text
        else: s.chunks.append([kind, text])

ST = None

class Out(io.TextIOBase):
    def __init__(s, kind): s.kind = kind
    def writable(s): return True
    def write(s, t):
        ST.write(s.kind, t)
        if s.kind == "out": ST.printed.append(t)
        return len(t)

def fake_input(prompt=""):
    st = ST
    if st.pos < len(st.inputs):
        a = st.inputs[st.pos]; st.pos += 1
        st.write("out", str(prompt)); st.write("in", a + "\n")
        return a
    st.need = str(prompt)
    raise NeedInput()

def show(v):
    try:
        n = type(v).__name__
        if n == "DataFrame": return "table, %d rows x %d columns" % v.shape
        if n == "Series": return "column of %d values" % len(v)
        if isinstance(v, (int, float, str, bool, type(None), list, tuple, dict, set)):
            r = repr(v)
            return r if len(r) < 90 else r[:87] + "..."
        if callable(v): return "function"
        return n
    except Exception: return "?"

def snapshot(ns):
    return {k: show(v) for k, v in list(ns.items()) if not k.startswith("__") and type(v).__name__ != "module"}

def tracer(frame, event, arg):
    if frame.f_code.co_filename != YOU: return None
    st = ST
    if time.time() > st.end:
        st.timeup = "time"; raise TimeUp()
    if st.record and event in ("line", "return") and len(st.steps) < 300:
        if event == "line" or frame.f_code.co_name == "<module>":
            st.steps.append([frame.f_lineno if event == "line" else 0, snapshot(frame.f_locals),
                             "" if frame.f_code.co_name == "<module>" else frame.f_code.co_name])
    return tracer

def grab_figs(*a, **k):
    if "matplotlib.pyplot" not in sys.modules: return
    plt = sys.modules["matplotlib.pyplot"]; t0 = time.time()
    for n in plt.get_fignums():
        f = plt.figure(n); ST.figs.append(f)
        if ST.record is not None:
            b = io.BytesIO(); f.savefig(b, format="png", dpi=110, bbox_inches="tight", facecolor="white")
            ST.pngs.append(base64.b64encode(b.getvalue()).decode())
        plt.close(f)
    ST.end += time.time() - t0  # drawing time does not count as the learner's

def prep(src):
    if re.search(r"\bpandas\b", src):
        import pandas as pd
        pd.set_option("display.width", 74, "display.max_columns", 12)
    if "matplotlib" in src or ".plot" in src:
        import matplotlib.pyplot as plt
        plt.close("all"); plt.show = grab_figs

def explain(e):
    name = type(e).__name__; line = None
    if isinstance(e, SyntaxError): line = e.lineno; msg = e.msg
    else:
        msg = str(e)
        for f, l in traceback.walk_tb(e.__traceback__):
            if f.f_code.co_filename == YOU: line = l
    if len(msg) > 400: msg = msg[:400] + "..."
    kind = name if name in MEANING else next((c.__name__ for c in type(e).__mro__ if c.__name__ in MEANING), "")
    return {"type": name, "msg": msg, "line": line, "meaning": MEANING.get(kind, "")}

def guarded(st, fn):
    global ST
    ST = st; old = sys.stdout, sys.stderr, builtins.input
    sys.stdout, sys.stderr, builtins.input = Out("out"), Out("err"), fake_input
    err = None
    try:
        sys.settrace(tracer)
        try: fn()
        finally: sys.settrace(None)
        grab_figs()
    except (NeedInput, TimeUp): pass
    except SystemExit: pass
    except BaseException as e: err = explain(e)
    finally:
        sys.settrace(None)
        sys.stdout, sys.stderr, builtins.input = old
    if st.need is not None: err = None
    elif st.timeup == "time":
        err = {"type": "Stopped", "msg": "still running after %d seconds" % st.limit, "line": None, "meaning": "This is almost always a while loop whose condition never becomes False. Check that something inside the loop changes the variable you are testing."}
    elif st.timeup == "output":
        err = {"type": "Stopped", "msg": "far too much output", "line": None, "meaning": "A loop is printing without ever ending. Check what is supposed to stop it."}
    return err

def write_files(files):
    for n, t in (files or {}).items():
        with open(n, "w") as f: f.write(t)

NS = {"__name__": "__main__"}
FILES = {}

def execute(src, inputs, limit, record, overrides=None, seed=7):
    st = State(inputs, limit, record); ns = {"__name__": "__main__"}
    prep(src); random.seed(seed)
    def go():
        tree = ast.parse(src, YOU)
        for k, v in (overrides or {}).items():
            for node in tree.body:
                if isinstance(node, ast.Assign) and len(node.targets) == 1 and getattr(node.targets[0], "id", None) == k:
                    node.value = ast.copy_location(ast.parse(repr(v), mode="eval").body, node.value)
                    ast.increment_lineno(node.value, 0); break
            else: raise AssertionError("Keep the line that sets " + k + " at the top. The tests change its value.")
        ast.fix_missing_locations(tree)
        exec(compile(tree, YOU, "exec"), ns)
    err = guarded(st, go)
    return st, ns, err

class Result:
    def __init__(s, st, ns, err):
        s.g = ns; s.out = "".join(st.printed); s.error = err; s.figs = st.figs; s.need = st.need
        s.lines = [l.strip() for l in s.out.splitlines() if l.strip()]

def nums(t): return [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", t)]
def near(a, b, tol=0.006):
    try: return abs(float(a) - float(b)) <= tol
    except Exception: return False

def run_checks(src, res, checks):
    def rerun(inputs=(), files=None, **ov):
        if files: write_files(files)
        try: st, ns, err = execute(src, inputs, 3, None, ov)
        finally: write_files(FILES)
        if err and err["type"] == "AssertionError" and err["msg"].startswith("Keep the line"): raise AssertionError(err["msg"])
        what = ", ".join("%s = %r" % kv for kv in ov.items()) or ("typing " + ", then ".join(map(repr, inputs)) if inputs else "different data")
        if err: raise AssertionError("With %s it crashed: %s: %s" % (what, err["type"], err["msg"]))
        if st.need is not None: raise AssertionError("With %s it asked for more input than expected." % what)
        return Result(st, ns, err)
    def need(name, kind=None):
        if name not in res.g: raise AssertionError("There is no variable or function called %s yet. Spelling and capitals count." % name)
        v = res.g[name]
        if kind and (not isinstance(v, kind) or (kind is int and isinstance(v, bool))):
            want = kind.__name__ if isinstance(kind, type) else " or ".join(k.__name__ for k in kind)
            raise AssertionError("%s should be %s, but it is %s." % (name, want, type(v).__name__))
        return v
    def call(name, *a, **k):
        f = need(name)
        if not callable(f): raise AssertionError(name + " should be a function.")
        global ST
        st = State([], 3, None); box = []
        err = guarded(st, lambda: box.append(f(*a, **k)))
        args = ", ".join([repr(x) for x in a] + ["%s=%r" % kv for kv in k.items()])
        if err: raise AssertionError("%s(%s) crashed: %s: %s" % (name, args, err["type"], err["msg"]))
        return box[0] if box else None
    def expect(name, args, want, **k):
        shown = ", ".join([repr(x) for x in args] + ["%s=%r" % kv for kv in k.items()])
        got = call(name, *args, **k)
        ok = near(got, want) if isinstance(want, float) else (got == want and type(got) == type(want))
        if not ok: raise AssertionError("%s(%s) should return %r, but returned %r.%s" % (name, shown, want, got, " Did you print instead of return?" if got is None else ""))
    def uses(*kinds): return any(isinstance(n, tuple(getattr(ast, k) for k in kinds)) for n in ast.walk(TREE))
    def axes():
        if not res.figs: raise AssertionError("No chart was drawn yet.")
        return res.figs[-1].axes
    TREE = ast.parse(src)
    env = dict(g=res.g, out=res.out, lines=res.lines, src=src, rerun=rerun, need=need, call=call, expect=expect,
               uses=uses, axes=axes, nums=nums, near=near, re=re)
    done = []
    for label, code in checks:
        try:
            exec(compile(code, "check", "exec"), dict(env)); done.append({"label": label, "ok": True, "msg": ""})
        except AssertionError as e: done.append({"label": label, "ok": False, "msg": str(e) or "Not yet."})
        except BaseException as e: done.append({"label": label, "ok": False, "msg": "Could not test this yet (%s: %s)." % (type(e).__name__, str(e)[:160])})
    return done

def api_run(p):
    global NS, FILES
    p = json.loads(p); FILES = p.get("files") or {}; write_files(FILES)
    st, ns, err = execute(p["src"], p.get("inputs", []), 6, True, seed=p.get("seed", 7))
    NS = ns
    r = {"chunks": st.chunks, "error": err, "need": st.need, "pngs": st.pngs, "steps": st.steps}
    if p.get("checks") and not err and st.need is None:
        r["checks"] = run_checks(p["src"], Result(st, dict(ns), err), p["checks"])
    return json.dumps(r)

def api_repl(p):
    src = json.loads(p)["src"]
    old = sys.stderr
    try: code = codeop.compile_command(src, YOU, "single")
    except (SyntaxError, ValueError, OverflowError) as e: return json.dumps({"chunks": [], "error": explain(e), "pngs": []})
    if code is None: return json.dumps({"more": True})
    prep(src); st = State([], 6, False)
    err = guarded(st, lambda: exec(code, NS))
    if st.need is not None: err = {"type": "Note", "msg": "input() works in the editor, not at the >>> prompt.", "line": None, "meaning": ""}
    if err: err["line"] = None
    return json.dumps({"chunks": st.chunks, "error": err, "pngs": st.pngs})
`;

const WORKER_SRC = `
const URL_ = ${JSON.stringify(PYODIDE_URL)}, ENGINE = ${JSON.stringify(ENGINE_PY)};
let py, packs;
const boot = (async () => {
  importScripts(URL_ + 'pyodide.js');
  py = await loadPyodide({ indexURL: URL_ });
  py.runPython(ENGINE);
  postMessage({ type: 'ready' });
})().catch(e => postMessage({ type: 'dead', msg: String(e && e.message || e) }));
const wantPacks = () => packs ??= (async () => {
  postMessage({ type: 'packs' });
  await py.loadPackage(['pandas', 'matplotlib'], { messageCallback() {} });
  await py.runPythonAsync('import pandas, matplotlib.pyplot');
  postMessage({ type: 'packs-ready' });
})().catch(e => { packs = null; throw e; });
onmessage = async ({ data: { id, call, arg } }) => {
  await boot;
  if (!py) return;
  try {
    if (call === 'packs' || /pandas|matplotlib/.test(arg.src || '')) await wantPacks();
    postMessage({ id, result: call === 'packs' ? {} : JSON.parse(py.globals.get('api_' + call)(JSON.stringify(arg))) });
  } catch (e) { postMessage({ id, result: { chunks: [], pngs: [], error: { type: 'Problem', msg: String(e.message || e).slice(-300), line: null, meaning: 'If this mentions loading or fetching, check your internet connection and run it again.' } } }); }
};
`;

// One worker, one queue. stop() kills a stuck run and starts a clean Python.
const Py = {
  waiting: new Map(), n: 0, listeners: [], state: 'loading',
  set(s) { this.state = s; this.listeners.forEach(f => f(s)); },
  start() {
    this.w = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })));
    this.set('loading');
    this.w.onmessage = ({ data: d }) => {
      if (d.type === 'packs') return this.set('packs');
      if (d.type === 'dead') return this.set('dead');
      if (d.type) return this.set('ready');
      this.waiting.get(d.id)?.(d.result); this.waiting.delete(d.id);
    };
  },
  call(call, arg = {}) { return new Promise(r => { const id = ++this.n; this.waiting.set(id, r); this.w.postMessage({ id, call, arg }); }); },
  stop() { this.w.terminate(); for (const r of this.waiting.values()) r({ stopped: true, chunks: [], pngs: [] }); this.waiting.clear(); this.start(); },
};
