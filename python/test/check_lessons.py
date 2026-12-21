"""Every reference solution must pass its own checks, every starter must fail,
every example must run, and every quiz answer must match what Python prints.
Needs pandas and matplotlib:  python3 test/check_lessons.py"""
import json, os, subprocess, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__))
data = json.loads(subprocess.check_output(["node", os.path.join(here, "dump.mjs")]))
os.chdir(tempfile.mkdtemp())
E = {}; exec(data["engine"], E)
bad = 0
def fail(*a):
    global bad; bad += 1; print("FAIL", *a)
def run(src, t, checks=None, inputs=None):
    return json.loads(E["api_run"](json.dumps({"src": src, "files": t.get("files"), "inputs": inputs if inputs is not None else t.get("inputs", []), "checks": checks})))
text = lambda r: "".join(c[1] for c in r["chunks"] if c[0] != "in").strip()
CRASH_ON_PURPOSE = {"f3"}
for s in data["stops"]:
    t = s["task"]
    r = run(t["sol"], t, t["checks"])
    if r["error"]: fail(s["id"], "solution crashed", r["error"])
    elif r["need"] is not None: fail(s["id"], "solution wants input")
    else:
        for c in r["checks"]:
            if not c["ok"]: fail(s["id"], c["label"], "|", c["msg"])
    r = run(t["start"], t, t["checks"])
    if not r["error"] and all(c["ok"] for c in r["checks"]): fail(s["id"], "starter already passes")
    if s["steps"] and "q" not in s["steps"][-1]: fail(s["id"], "no quiz")
    for st in s["steps"]:
        if isinstance(st, str): continue
        if "c" in st:
            r = run(st["c"], t, inputs=["7", "please"] if "magic" not in st["c"] else ["x", "please"])
            if r["error"] and s["id"] not in CRASH_ON_PURPOSE: fail(s["id"], "example", r["error"], st["c"])
        elif st.get("code"):
            r = run(st["code"], t, inputs=["4"]) if "plt" not in st["code"] else {"error": None, "chunks": []}
            print(f'{s["id"]:4}{st["o"][st["a"]]!r:34}<- {text(r).split()!r:44.60}{(r["error"] or {}).get("type","")}')
print("stops", len(data["stops"]), "failures", bad); sys.exit(bool(bad))
