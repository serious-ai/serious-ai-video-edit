#!/usr/bin/env python3
"""Live capture: film one real window (a Claude Code session, an artifact, a Notion page) for B-roll.

    python3 helpers/live_capture.py replay page.html docs/ out.html              # an artifact's real page on a local copy of its data
    python3 helpers/live_capture.py record spec.json out/ seconds out.html       # film that copy in the background, nobody has to click
    python3 helpers/live_capture.py serve spec.json                              # a signed-in page: hand it the script...
    python3 helpers/live_capture.py record spec.json out/ seconds                # ...and film it

Privacy runs the safe way round: nothing is legible unless the spec approves it.

    {"window": "Claude Code", "top": 124, "zoom": 1.5,
     "labels": ["Scheduled", "Priority Desk"],      whole-label matches (menu items, buttons)
     "show": ["All 67 Desk tests pass"],            passages, matched anywhere on the page
     "moves": [{"at": 1, "to": "What changed"}],    scroll to a passage, or {"at", "y"}, or {"at", "click": "css"}
     "cuts": [64],                                  px from the top of the clip where a fixed header slices scrolling text
     "ocr_ok": ["lntro"],                           words OCR misreads, added by hand after looking at the frame
     "denylist": "~/private/names.txt"}

Both ways first run the privacy scan on every approved line and stop on a hit. The page then gets `broll/reveal.js`, which turns all
text invisible, paints approved text back, shows the rest as bars and plays the spec's "moves".

Filming happens on the leftmost screen, full size, with the extra width hanging off its outer edge. The keyboard focus never moves.

- A copy made with `replay` films in its own throwaway Chrome, and nobody clicks anything.
- A signed-in page (a Claude Code session, Notion) films in the real Chrome. `serve` prints two snippets to run in the tab: the first adds
  a button, and two real clicks fetch the script and open the page in a clean pop-up window. The window parks itself.

`record` films the one window without the mouse pointer, crops `top` px of browser chrome, then reads every distinct frame with Apple
Vision. A legible word that is not in the approved text deletes the clip, and so does a blank window.
"""
import contextlib
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import session_scan  # noqa: E402

CACHE = os.path.expanduser("~/.cache/serious-ai-video-edit")
LATIN = str.maketrans("АаВСсЕеНКкМОоРрТХхУуІіЅѕ", "AaBCcEeHKkMOoPpTXxYyIiSs")  # Vision sometimes answers in Cyrillic look-alikes
WORD = re.compile(r"[^\W_]+")


def load_spec(path):
    with open(path, encoding="utf-8") as f:
        spec = json.load(f)
    spec.setdefault("labels", [])
    spec.setdefault("show", [])
    return spec


def check_spec(spec):
    """Privacy scan on every approved line. Returns hits. A missing denylist is an error: names can't be checked without it."""
    path = os.path.expanduser(spec.get("denylist") or os.environ.get("BROLL_DENYLIST") or "")
    deny = session_scan.load_denylist(path)
    if not deny:
        raise ValueError("no denylist: set \"denylist\" in the spec or $BROLL_DENYLIST")
    return [(k, m, line) for line in spec["labels"] + spec["show"] for k, m in session_scan.scan_text(line, deny)]


def reveal_js(spec):
    with open(os.path.join(HERE, "broll", "reveal.js"), encoding="utf-8") as f:
        js = f.read().rstrip().rstrip(";")
    keep = {k: spec[k] for k in ("labels", "show", "zoom", "bar", "icon", "moves") if k in spec}
    return f"window.__bkReveal = {js};\nwindow.__bkSpec = {json.dumps(keep, ensure_ascii=False)};\nwindow.__bkReveal(window.__bkSpec, window.__pop || window)"


PORT = 8799
OPEN_JS = """const b=document.createElement('button');b.textContent='film';b.style.cssText='position:fixed;left:0;top:0;width:260px;height:90px;z-index:2147483647;background:#FF5A1F;color:#fff';
const here=location.href,H='http://127.0.0.1:%(port)d';b.onclick=()=>{if(!window.__js)return window.open(H+'/ship','bkship','popup,width=300,height=200');b.remove();window.__pop=window.open(here,'bk','popup,left=%(left)d,top=%(top)d,width=1000,height=900')};
addEventListener('message',e=>{if(e.origin===H&&e.data.bk)window.__js=e.data.bk});window.__js='';document.body.append(b);'button ready'"""
RUN_JS = "const s=eval(window.__js);({...s,play:await window.__pop.__bk.play(window.__bkSpec.moves||[],%d)})"


def server(pages, go=None, port=0):
    """Local only. GET /go answers once filming has started."""
    import http.server

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/go" and go:
                go.wait(60)
            body = "go" if self.path == "/go" else pages.get(self.path.split("?")[0])
            self.send_response(200 if body else 404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write((body or "").encode())

        def log_message(self, *a):
            pass

    return http.server.ThreadingHTTPServer(("127.0.0.1", port), H)


def serve(spec):
    """/ship posts the script to the tab that opened it, so a strict page never has to load anything."""
    ship = "<script>opener.postMessage({bk:%s},'*');close()</script>" % json.dumps(reveal_js(spec)).replace("</", "<\\/")
    print("1) run in the tab, then click the orange button twice, 2 seconds apart (the first click fetches the script, the second opens the window):\n" + OPEN_JS % {"port": PORT, "left": side()[0] + SIZE[0] - 1040, "top": side()[1]}, flush=True)
    print("2) once the pop-up has loaded, run this, and start `record` as soon as it returns. Passages listed under play.lost aren't near the first one:\n" + RUN_JS % 5, flush=True)
    old = {w["id"] for w in windows()}
    threading.Thread(target=lambda: (whisk(old, spec.get("app", "Google Chrome")), park(wait_window(spec, 6000, .1))), daemon=True).start()
    server({"/ship": ship}, port=PORT).serve_forever()


@contextlib.contextmanager
def background(spec, page):
    """The replayed page in a throwaway Chrome, already redacted. Yields the event that starts its moves."""
    with open(page, encoding="utf-8") as f:
        html = f.read()
    run = "<script>addEventListener('load',()=>setTimeout(async()=>{%s;await fetch('/go');await window.__bk.play(window.__bkSpec.moves||[],0)},800))</script>" % reveal_js(spec).replace("</", "<\\/")
    go = threading.Event()
    srv, prof = server({"/": html + run}, go), tempfile.mkdtemp(prefix="livecap-chrome-")
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        subprocess.run(["open", "-g", "-n", "-a", "Google Chrome", "--args", f"--user-data-dir={prof}", f"--app=http://127.0.0.1:{srv.server_port}/", "--window-size=1000,900",
                        "--window-position=%d,%d" % (side()[0] + SIZE[0] - 1040, side()[1]), "--no-first-run", "--no-default-browser-check", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding"], check=True)
        yield go
    finally:
        go.set()
        subprocess.run(["pkill", "-f", prof])
        srv.shutdown()
        srv.server_close()
        time.sleep(1)
        shutil.rmtree(prof, ignore_errors=True)


def words(text):
    return [w.lower() for w in WORD.findall(text.replace("’", "").replace("'", ""))]


def distance_in(needle, hay):
    """Fewest edits that turn needle into some stretch of hay (Sellers' algorithm)."""
    row = [0] * (len(hay) + 1)
    for i, c in enumerate(needle, 1):
        prev, row[0] = row[0], i
        for j, h in enumerate(hay, 1):
            prev, row[j] = row[j], min(prev + (c != h), row[j] + 1, row[j - 1] + 1)
    return min(row)


class Approved:
    """What the spec lets a viewer read, with room for OCR misreads but not for a word that was never approved."""

    def __init__(self, spec):
        lines = spec["labels"] + spec["show"] + spec.get("ocr_ok", [])
        self.words = {w for line in lines for w in words(line)}
        self.text = "|".join("".join(words(line)) for line in lines)
        runs = [words(line) for line in lines]
        self.units = self.words | {"".join(r[i:i + n]) for r in runs for n in (2, 3) for i in range(len(r) - n + 1)}  # OCR often drops a space
        self.memo = {}

    def reads_as(self, s):
        if s not in self.memo:
            if len(s) < 9:  # short: a whole approved word give or take one letter, or a piece of one cut by an edge
                self.memo[s] = any(s in w for w in self.words) or (len(s) > 4 and any(
                    abs(len(u) - len(s)) < 2 and distance_in(f"^{s}$", f"^{u}$") < 2 for u in self.units))
            else:
                self.memo[s] = distance_in(s, self.text) <= max(1, len(s) // 8)
        return self.memo[s]

    def unapproved(self, line):
        """Words in an OCR line that can't be read as approved text, alone or with a neighbour on each side."""
        ws, bad = words(line), []
        for i, w in enumerate(ws):
            if len(w) < 3 or w in self.words or self.reads_as(w) or (len(ws) > 1 and self.reads_as("".join(ws[max(0, i - 1):i + 2]))):
                continue
            bad.append(w)
        return bad


def cut(r, spec, slop=8):
    """Is this line sliced by the top or bottom of the clip, or by a fixed header listed in the spec's "cuts"?"""
    if "box" not in r:
        return False
    top, bottom = r["box"][1], r["box"][1] + r["box"][3]
    return bottom > r["h"] - slop or any(top - slop < y < top + slop for y in [0] + spec.get("cuts", []))


def judge(rows, spec, deny=(), again=None):
    """{line: (why, frame)} for what must not ship. A private detail or denylisted name fails on one frame. Any other
    unapproved word fails once it reads the same in two distinct frames (a smear mid-scroll rarely does) and again(row), an
    enlarged second read of that line, still finds an unapproved word."""
    ok, bad, seen = Approved(spec), {}, {}
    rows = [{**r, "text": r["text"].translate(LATIN)} for r in rows]
    read = {w for r in rows for w in words(r["text"])} & ok.words
    if len(read) < 5:
        raise RuntimeError(f"only {len(read)} approved words are readable, so the window filmed blank or the script never ran")
    clean = "\n".join(spec["labels"] + spec["show"])
    for r in rows:
        for kind, m in session_scan.scan_text(r["text"], deny):
            if m.lower() not in clean.lower():
                bad[r["text"]] = (f"{kind}: {m}", r["file"])
        if cut(r, spec):  # half a line of letters reads as noise, so only the private scan above applies to it
            continue
        for w in ok.unapproved(r["text"]):
            seen.setdefault(w, {}).setdefault(r["file"], r)
    for w, files in seen.items():
        if len(files) < 2 or len(w) < 4:
            continue
        for f, r in files.items():
            if again is None or any(len(x) > 3 for line in again(r) for x in ok.unapproved(line.translate(LATIN))):
                bad.setdefault(r["text"], (f"not approved: {w}", f))
                break
    return bad


def look_again(r):
    """The line with a little room around it, three times the size."""
    x, y, w, h = r["box"]
    pad = max(8, int(h * .7))  # a first read that caught half the letters' height gets the whole line this time
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, "line.png")
        x0, y0 = max(0, int(x) - pad), max(0, int(y) - pad)
        subprocess.run(["ffmpeg", "-v", "error", "-i", r["file"], "-vf", f"crop=min({int(w) + 2 * pad}\\,iw-{x0}):min({int(h) + 2 * pad}\\,ih-{y0}):{x0}:{y0},scale=iw*3:-1:flags=lanczos", f], check=True)
        out = subprocess.run([tool(), "ocr", f], check=True, capture_output=True, text=True).stdout
    rows = [q for q in map(json.loads, out.splitlines()) if "text" in q]
    # the padding lets in slices of the lines above and below, which touch the edge of the crop
    inner = [q["text"] for q in rows if q["box"][1] > 6 and q["box"][1] + q["box"][3] < q["h"] - 6]
    return inner or [r["text"]]  # nothing readable the second time proves nothing, so the first read stands


def replay(page, docs, out):
    """The artifact's own page, unedited, on a local copy of its database. Writes stay in the tab, so a box can be ticked on
    camera without changing the real board. docs/ is what ArtifactData saves with out_dir (<collection>/<doc>.json)."""
    data = {}
    for f in glob.glob(os.path.join(docs, "**", "*.json"), recursive=True):
        with open(f, encoding="utf-8") as fh:
            d = json.load(fh)
        data[os.path.relpath(f, docs)[:-5]] = d["data"] if isinstance(d.get("data"), dict) else d
    stub = """<script>(()=>{const D=%s,L={};const snap=p=>({exists:p in D,id:p.split('/').pop(),data:()=>D[p]&&JSON.parse(JSON.stringify(D[p]))});
const doc=p=>({get:async()=>snap(p),onSnapshot(f){(L[p]=L[p]||[]).push(f);setTimeout(()=>f(snap(p)));return()=>{}},
set:async d=>{D[p]=d;fire(p)},update:async d=>{D[p]=Object.assign({},D[p],d);fire(p)}});
const all=c=>{const docs=Object.keys(D).filter(p=>p.slice(0,p.lastIndexOf('/'))===c).map(snap);return{docs,metadata:{fromCache:false},size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f)}},fire=p=>{const c=p.slice(0,p.lastIndexOf('/'));(L[p]||[]).forEach(f=>f(snap(p)));(L[c]||[]).forEach(f=>f(all(c)))};
const collection=c=>({doc:i=>doc(c+'/'+i),get:async()=>all(c),onSnapshot(f){(L[c]=L[c]||[]).push(f);setTimeout(()=>f(all(c)));return()=>{}}});
window.claude={use:async n=>n==='db'?{doc,collection}:null}})()</script>""" % json.dumps(data).replace("</", "<\\/")
    with open(page, encoding="utf-8") as f:
        html = f.read()
    m = re.search(r"<head[^>]*>", html)
    at = m.end() if m else 0
    with open(out, "w", encoding="utf-8") as f:
        f.write(html[:at] + stub + html[at:])
    return sorted(data)


def tool():
    src, exe = os.path.join(HERE, "broll", "window_ocr.swift"), os.path.join(CACHE, "window_ocr")
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(["swiftc", "-O", src, "-o", exe], check=True)
    return exe


def windows():
    return [json.loads(line) for line in subprocess.run([tool(), "windows"], check=True, capture_output=True, text=True).stdout.splitlines()]


def titled(title, name):
    """macOS shortens a long title in the middle ("live-artifact-hq: mention …t #324"), so compare the part before the dots."""
    head, dots, _ = title.lower().partition("…")
    return name.lower() in title.lower() or bool(dots and len(head) > 8 and (name.lower().startswith(head.strip()) or name.lower() in head))


def find_window(name, app="Google Chrome"):
    hits = [w for w in windows() if w["app"] == app and titled(w["title"], name)]
    if len(hits) != 1:
        raise ValueError(f"{len(hits)} {app} windows titled like {name!r}, need exactly one")
    return hits[0]


SIZE = (2400, 1320)


def spot(displays, w=SIZE[0]):
    """Where the filming window goes: on the leftmost screen, with any extra width hanging off its outer edge, so it films at
    full size even on a narrow vertical screen and stays off the screens people work on."""
    d = min(displays, key=lambda d: d["x"])
    return int(min(d["x"], d["x"] + d["w"] - w)), int(d["y"]) + 60


def side():
    return spot([json.loads(line) for line in subprocess.run([tool(), "displays"], check=True, capture_output=True, text=True).stdout.splitlines()])


def park(win):
    """Move, size and raise one window without touching the keyboard focus. Chrome stops painting a window that others cover completely."""
    (x, y), name = side(), json.dumps(win["title"].partition("…")[0].strip() or win["title"], ensure_ascii=False)
    script = f"""tell application "System Events" to tell (first process whose unix id is {win['pid']})
set position of (first window whose name contains {name}) to {{{x}, {y}}}
set size of (first window whose name contains {name}) to {{{SIZE[0]}, {SIZE[1]}}}
set position of (first window whose name contains {name}) to {{{x}, {y}}}
perform action "AXRaise" of (first window whose name contains {name})
end tell"""
    why = "it kept another size"
    for _ in range(20):  # a new window takes a moment to become scriptable, and macOS trims the first resize to the old screen
        r = subprocess.run(["osascript", "-e", script], capture_output=True, text=True, timeout=20)
        time.sleep(.5)
        now = [w for w in windows() if w["id"] == win["id"]]
        if not r.returncode and now and (now[0]["x"], now[0]["w"], now[0]["h"]) == (x, *SIZE):
            return
        why = r.stderr.strip() or why
    raise RuntimeError(f"can't park the window: {why} (if it says not allowed: System Settings, Privacy, Accessibility)")


def whisk(old, app, tries=12000):
    """Chrome opens the pop-up on the main screen whatever left= says. Move it to the side screen as soon as it exists, before its title loads."""
    x, y = side()[0] + SIZE[0] - 1040, side()[1]
    for _ in range(tries):
        new = [w for w in windows() if w["app"] == app and w["id"] not in old and w["w"] >= 900]
        if new:
            w = new[0]
            at = f"{{{int(w['x'])}, {int(w['y'])}}}"
            subprocess.run(["osascript", "-e", f'tell application "System Events" to tell (first process whose unix id is {w["pid"]}) to set position of (first window whose position is {at}) to {{{x}, {y}}}'],
                           capture_output=True, timeout=20)
            return
        time.sleep(.05)


def wait_window(spec, tries=40, nap=.5):
    for _ in range(tries):
        with contextlib.suppress(ValueError):
            return find_window(spec["window"], spec.get("app", "Google Chrome"))
        time.sleep(nap)
    raise RuntimeError(f"no window titled {spec['window']!r} opened")


def gate(frames, spec):
    """Read every frame given. Returns (what must not ship, frames read). Raises if any frame was not read."""
    todo = list(frames)
    n = max(1, min(6, len(todo)))
    jobs = [subprocess.Popen([tool(), "ocr"] + todo[i::n], stdout=subprocess.PIPE, text=True) for i in range(n)]
    rows = [json.loads(line) for j in jobs for line in j.communicate()[0].splitlines()]
    if any(j.returncode for j in jobs) or sum(1 for r in rows if r.get("done")) != len(todo) or not todo:
        raise RuntimeError("some frames were not read, so the clip can't be cleared")
    deny = session_scan.load_denylist(os.path.expanduser(spec.get("denylist") or os.environ.get("BROLL_DENYLIST") or ""))
    return judge([r for r in rows if "text" in r], spec, deny, look_again), len(todo)


def record(spec, out, seconds, page=None):
    if not page:
        win = find_window(spec["window"], spec.get("app", "Google Chrome"))
        park(win)
        return film(spec, out, seconds, win)
    with background(spec, page) as go:
        win = wait_window(spec)
        park(win)
        time.sleep(2)
        threading.Timer(1.5, go.set).start()
        return film(spec, out, seconds, win)


def film(spec, out, seconds, win):
    os.makedirs(out, exist_ok=True)
    with contextlib.suppress(FileNotFoundError):  # a rejected take must not leave the last one looking like the result
        os.remove(os.path.join(out, "clip.mp4"))
    shutil.rmtree(os.path.join(out, "frames"), ignore_errors=True)
    tmp = tempfile.mkdtemp(prefix="livecap-")  # mode 700; the uncropped recording never leaves it
    try:
        raw = os.path.join(tmp, "raw.mov")
        subprocess.run([tool(), "film", str(win["id"]), str(seconds), raw], check=True, timeout=seconds + 30)
        top = int(spec.get("top", 0))
        clip = os.path.join(tmp, "clip.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-vf", f"crop=trunc(iw/2)*2:trunc((ih-{top})/2)*2:0:{top},fps=30",
                        "-c:v", "libx264", "-crf", "12", "-preset", "medium", "-pix_fmt", "yuv420p", "-an", clip], check=True)
        fdir = os.path.join(tmp, "frames")
        os.makedirs(fdir)
        subprocess.run(["ffmpeg", "-v", "error", "-i", clip, "-q:v", "2", os.path.join(fdir, "%05d.jpg")], check=True)
        rdir = os.path.join(tmp, "read")  # skip only frames where no 8x8 block moved by more than compression noise
        os.makedirs(rdir)
        subprocess.run(["ffmpeg", "-v", "error", "-i", clip, "-vf", "mpdecimate=hi=64*6:lo=64*3:frac=0.002", "-fps_mode", "passthrough", "-q:v", "2",
                        os.path.join(rdir, "%05d.jpg")], check=True)
        bad, n = gate(sorted(glob.glob(os.path.join(rdir, "*.jpg"))), spec)
        if bad:
            for line, (why, f) in bad.items():
                print(f"{why} in {line!r} ({os.path.basename(f)})", file=sys.stderr)
            keep = tempfile.mkdtemp(prefix="livecap-rejected-")
            for f in {f for _, f in bad.values()}:
                shutil.copy(f, keep)
            sys.exit(f"clip deleted: something on screen was never approved. Look at the frames in {keep}, approve the line or cover it, delete that folder and film again")
        shutil.move(clip, os.path.join(out, "clip.mp4"))
        shutil.move(fdir, os.path.join(out, "frames"))
        print(f"{out}/clip.mp4 is clean: {n} distinct frames read")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main(argv):
    cmd = argv[0] if argv else ""
    if cmd == "replay":
        print("\n".join(replay(*argv[1:4])))
        return
    if cmd not in ("serve", "record"):
        sys.exit(__doc__)
    spec = load_spec(argv[1])
    hits = check_spec(spec)
    if hits:
        for k, m, line in hits:
            print(f"privacy scan: {k}: {m!r} in {line[:70]!r}", file=sys.stderr)
        sys.exit("stopped: an approved line holds something private")
    if cmd == "serve":
        serve(spec)
    else:
        record(spec, argv[2], int(argv[3]), argv[4] if len(argv) > 4 else None)


if __name__ == "__main__":
    main(sys.argv[1:])
