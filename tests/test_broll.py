import importlib.util
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

HELPERS = Path(__file__).parents[1] / "helpers"


def load(name):
    spec = importlib.util.spec_from_file_location(name, HELPERS / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


scan = load("session_scan")
live = load("live_capture")
lint = load("broll_lint")


class SessionScanTests(unittest.TestCase):
    def test_flags_private_details(self):
        text = "mail jane@clinic.org, see /Users/someone/notes and app.notion.com/p/abc, MRN 4471, call 512-555-0199"
        kinds = {k for k, _ in scan.scan_text(text)}
        self.assertTrue({"email", "home path", "private link", "patient identifier", "phone"} <= kinds)

    def test_denylist_is_whole_word_and_case_blind(self):
        self.assertEqual(scan.scan_text("met with acme health today", ["Acme Health"]), [("denylist", "acme health")])
        self.assertEqual(scan.scan_text("acmehealthy snacks", ["Acme Health"]), [])

    def test_clean_text_passes(self):
        self.assertEqual(scan.scan_text("Cloud threads get none of the hooks or permission rules."), [])

    def test_scans_metadata_not_only_messages(self):
        with tempfile.NamedTemporaryFile("w", suffix=".jsonl", delete=False) as f:
            f.write(json.dumps({"cwd": "/Users/someone/x", "message": {"content": "hi"}}) + "\n")
        texts = scan.texts_from_jsonl(f.name)
        self.assertTrue(any(scan.scan_text(t) for t in texts))


SPEC = {"labels": ["Priority Desk", "Scheduled"], "show": [
    "Algorithm spot check: one gate trips. This change adds a check and removes nothing, so it's decision 1.",
    "Covering set too would have blocked tonight's end-of-day run."]}


def seen(*lines, n=2):
    return [{"text": t, "file": "0.jpg"} for t in SPEC["show"]] + [{"text": t, "file": f"{i}.jpg"} for t in lines for i in range(n)]


class LiveCaptureTests(unittest.TestCase):
    def test_approved_text_passes_with_ocr_misreads(self):
        self.assertEqual({}, live.judge(seen("PriorityDesk", "Algorihm spot checki one gate trips. This change ads a check",
                                             "Covering set too would have blocked tonight'slend-of-day run"), SPEC))

    def test_a_name_nobody_approved_fails(self):
        for line in ("Jordan Alvarez", "Alvarez Family Dental", "Algorithm spot check: Alvarez one gate trips",
                     "Andre",  # its letters sit inside "check and removes"
                     "Thang"):  # one letter away from part of "change", not from a whole word
            self.assertTrue(live.judge(seen(line), SPEC), line)

    def test_smear_in_one_frame_passes_but_a_denylisted_name_does_not(self):
        self.assertEqual({}, live.judge(seen("TIACUTE NUCTTIIOLO", n=1), SPEC))
        self.assertTrue(live.judge(seen("ACM", n=1), SPEC, ["ACM"]))
        self.assertTrue(live.judge(seen("pat@example.com", n=1), SPEC))

    def test_a_second_read_clears_a_garble_but_not_a_name(self):
        self.assertEqual({}, live.judge(seen("nove ands bobkes"), SPEC, again=lambda r: ["Covering set too"]))
        self.assertTrue(live.judge(seen("Alvarez Dental"), SPEC, again=lambda r: ["Alvarez Dentol"]))
        self.assertTrue(live.judge(seen("Alvarez", n=1), SPEC, ["Alvarez"], again=lambda r: ["Priority Desk"]))

    def test_cyrillic_look_alikes_read_as_latin(self):
        self.assertEqual({}, live.judge(seen("Рriоritу Dеsk"), SPEC))
        self.assertTrue(live.judge(seen("Асmе", n=1), SPEC, ["Acme"]))

    def test_films_on_the_leftmost_screen_without_spilling_right(self):
        main, tall = {"x": 0, "y": 0, "w": 2560, "h": 1440}, {"x": -1080, "y": 0, "w": 1080, "h": 1920}
        self.assertEqual((-2400, 60), live.spot([main, tall]))
        self.assertEqual((0, 60), live.spot([main]))

    def test_shortened_title_still_parks(self):
        # Ep 337: macOS shortened a long page title, nothing matched, and the pop-up sat on the main screen
        self.assertTrue(live.titled("live-artifact-hq: mention Install …t #324 · owner/repo", "live-artifact-hq: mention Install as app"))
        self.assertTrue(live.titled("Claude Code", "claude code"))
        self.assertFalse(live.titled("Inbox … mail", "live-artifact-hq"))

    def test_a_blank_window_is_not_a_clean_one(self):
        with self.assertRaises(RuntimeError):
            live.judge([], SPEC)

    def test_a_sliced_line_is_only_scanned_for_private_words(self):
        rows = seen() + [{"text": t, "file": f"{i}.jpg", "box": [0, 60, 90, 12], "h": 1000} for t in ("thernultind", "Acme") for i in range(3)]
        self.assertEqual({"thernultind", "Acme"}, set(live.judge(rows, SPEC)))
        self.assertEqual({"Acme"}, set(live.judge(rows, {**SPEC, "cuts": [64]}, ["Acme"])))

    def test_spec_with_a_private_line_stops_and_needs_a_denylist(self):
        with tempfile.NamedTemporaryFile("w", suffix=".txt") as f:
            f.write("Alvarez\n")
            f.flush()
            hits = live.check_spec({"labels": [], "show": ["Call Alvarez today"], "denylist": f.name})
        self.assertEqual("denylist", hits[0][0])
        with self.assertRaises(ValueError):
            live.check_spec({"labels": [], "show": ["x"], "denylist": "/nope"})

    def test_replay_keeps_the_page_and_escapes_the_data(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "docs", "plan"))
            with open(os.path.join(d, "docs", "plan", "current.json"), "w") as f:
                json.dump({"data": {"headline": "</script>hi"}}, f)
            with open(os.path.join(d, "page.html"), "w") as f:
                f.write("<html><head><title>Desk</title></head><body>x</body></html>")
            self.assertEqual(["plan/current"], live.replay(os.path.join(d, "page.html"), os.path.join(d, "docs"), os.path.join(d, "out.html")))
            out = Path(d, "out.html").read_text()
        self.assertIn("<title>Desk</title></head><body>x</body></html>", out)
        self.assertEqual(1, out.count("</script>"))

    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_replay_serves_a_collection(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "docs", "runs"))
            for n in ("a", "b"):
                with open(os.path.join(d, "docs", "runs", n + ".json"), "w") as f:
                    json.dump({"data": {"name": n}}, f)
            with open(os.path.join(d, "page.html"), "w") as f:
                f.write("<html><head></head><body></body></html>")
            live.replay(os.path.join(d, "page.html"), os.path.join(d, "docs"), os.path.join(d, "out.html"))
            stub = Path(d, "out.html").read_text().split("<script>")[1].split("</script>")[0]
        js = "globalThis.window=globalThis;" + stub + """;(async()=>{const c=(await window.claude.use('db')).collection('runs');
await c.doc('a').update({seen:1});const s=await c.get();console.log(JSON.stringify(s.docs.map(x=>[x.id,x.data()])))})()"""
        out = subprocess.run(["node", "-e", js], check=True, capture_output=True, text=True).stdout
        self.assertEqual([["a", {"name": "a", "seen": 1}], ["b", {"name": "b"}]], sorted(json.loads(out)))


def frames(*pairs, step=0.25):
    return {"step": step, "frames": [{"t": t, "texts": list(ts)} for t, ts in pairs]}


def held(text, t0, t1, step=0.25):
    out, t = [], t0
    while t <= t1:
        out.append((t, [text]))
        t += step
    return out


class BrollLintTests(unittest.TestCase):
    WORDS = [{"type": "word", "text": w, "start": s} for w, s in
             [("staff", 10.0), ("felt", 10.4), ("twelve", 10.8), ("times", 11.1), ("faster,", 11.4), ("2,500", 30.0), ("changes", 30.5)]]

    def rules(self, probs):
        return [p[0] for p in probs]

    def test_spoken_numbers_pass_and_unspoken_fail(self):
        ok = lint.lint(frames(*held("12x FASTER", 9, 13)), self.WORDS)
        self.assertEqual(ok, [])
        bad = lint.lint(frames(*held("30,000 A DAY", 9, 13)), self.WORDS, window=5)
        self.assertEqual(self.rules(bad), ["B1"])

    def test_numerals_with_commas_match(self):
        self.assertEqual(lint.lint(frames(*held("2,500 A DAY", 28, 32)), self.WORDS), [])

    def test_dates_are_exempt(self):
        self.assertEqual(lint.lint(frames(*held("SESSION, NOVEMBER 16, 2026", 9, 13)), self.WORDS), [])

    def test_dash_and_banned_word(self):
        probs = lint.lint(frames(*held("Fast — genuinely", 9, 13)))
        self.assertEqual(sorted(self.rules(probs)), ["B2", "B2"])

    def test_flash_is_caught(self):
        self.assertEqual(self.rules(lint.lint(frames((5.0, ["BLINK"])))), ["B3"])

    def test_text_under_head_card(self):
        f = {"step": .25, "frames": [{"t": t, "texts": [{"s": "LEFT", "box": [110, 120, 600, 180]}, {"s": "RIGHT", "box": [1500, 300, 1700, 340]}]} for t in (1, 1.25, 1.5, 1.75)]}
        self.assertEqual([(r, w) for r, w, _ in lint.lint(f)], [("B5", "RIGHT")])

    def test_palette_and_fonts(self):
        page = "@font-face{font-family:M;src:url(fonts/Montserrat.ttf)}@font-face{font-family:X;src:url(fonts/Comic.ttf)} c='#0D1C37' d='#6FA8DC'"
        probs = lint.lint(frames(), None, page)
        self.assertEqual(sorted((r, w) for r, w, _ in probs), [("B4", "#6FA8DC"), ("B4", "fonts/Comic.ttf")])


LIBRARY = HELPERS / "broll" / "library"
CHROME = os.environ.get("CHROME") or next((c for c in (
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", shutil.which("google-chrome")) if c and os.path.exists(c)), None)


def any_font():
    """The brand fonts aren't in this repo. $BROLL_FONTS points at a folder with both, and any system TTF stands in without it."""
    for d in ("/usr/share/fonts", "/System/Library/Fonts"):
        hit = next(iter(sorted(Path(d).rglob("LiberationSans-Bold.ttf")) or sorted(Path(d).rglob("*.ttf"))), None)
        if hit:
            return hit
    raise RuntimeError("no .ttf found to stand in for the brand fonts")


# GitHub always has Chrome and node, so a missing one fails there instead of skipping the check.
@unittest.skipUnless(os.environ.get("CI") or (CHROME and shutil.which("node")), "needs Chrome and node")
class SceneLibraryTests(unittest.TestCase):
    """Each shape runs in real Chrome the way an episode runs it: copied beside kit/ and fonts/."""

    def sample(self, name, html, fonts=True):
        with tempfile.TemporaryDirectory() as d:
            os.symlink(HELPERS / "broll", os.path.join(d, "kit"))
            os.mkdir(os.path.join(d, "fonts"))
            for f in ("Montserrat.ttf", "Inter.ttf") if fonts else ():
                own = os.environ.get("BROLL_FONTS")
                os.symlink(Path(own, f) if own else any_font(), os.path.join(d, "fonts", f))
            Path(d, name).write_text(html, encoding="utf-8")
            run = subprocess.run(["node", "kit/texts.js", name, "out.json"], cwd=d, capture_output=True, text=True, timeout=120,
                                 env={**os.environ, "CHROME": CHROME or ""})
            return run, json.loads(Path(d, "out.json").read_text()) if run.returncode == 0 else None

    def test_every_shape_draws_and_passes_the_lint(self):
        shapes = sorted(LIBRARY.glob("*.html"))
        self.assertTrue(shapes)
        for shape in shapes:
            with self.subTest(shape=shape.stem):
                html = shape.read_text(encoding="utf-8")
                run, texts = self.sample(shape.name, html)
                self.assertEqual(0, run.returncode, run.stderr)
                self.assertEqual([], lint.lint(texts, None, html))
                held = [(x["s"], x["box"]) for x in texts["frames"][-2]["texts"]]
                self.assertGreater(len(held), 1)
                for i, (s, b) in enumerate(held):
                    self.assertTrue(b[0] >= 0 and b[1] >= 0 and b[2] <= 1560 and b[3] <= 1080, f"{s} leaves the stage: {b}")
                    for s2, c in held[i + 1:]:
                        self.assertFalse(b[0] < c[2] and c[0] < b[2] and b[1] < c[3] and c[1] < b[3], f"{s} overlaps {s2}")

    def test_a_broken_page_or_missing_font_fails_the_sampler(self):
        html = (LIBRARY / "ladder.html").read_text(encoding="utf-8")
        self.assertNotEqual(0, self.sample("x.html", html, fonts=False)[0].returncode)
        self.assertNotEqual(0, self.sample("x.html", html.replace("BK.scene", "BK.nope"))[0].returncode)
        self.assertNotEqual(0, self.sample("x.html", html.replace("IN.steps.forEach", "IN.gone.forEach"))[0].returncode)


if __name__ == "__main__":
    unittest.main()
