# B-roll style for the Get Serious podcast

How Serious AI builds podcast B-roll, why, and how it gets better every week. Get Serious is Chris Duff's weekly show on enterprise AI (YouTube @seriousai). The episodes are talking head with no screen share, so B-roll covers about 60% of the runtime with Chris in a head card at top right.

Started November 26, 2026, from a frame-by-frame teardown of two creators whose B-roll keeps improving week over week. The full teardowns, with timestamps, sit beside this file in `teardowns/`. RoboNuggets (Jay E) builds his with a paid tool called Rubric and a Claude skill he calls "animate", and a review screen in his own videos shows a "Teach my /animate" toggle beside the comments on each clip (IMSYKloMFrE 8:55). The feedback ledger at the bottom of this file is our version of that loop.

## Who builds what (Chris, December 14, 2026)

B-roll is built in OpenAI, not Claude: "We should pretty much handle all B-roll within ChatGPT," apart from live capture of our own Claude work.

| Piece | Built by |
|---|---|
| Scene pages (library fills, new shapes, whiteboards, 3D sets) | GPT-6.3 Astra in Codex: `npx --yes @openai/codex@latest exec -m gpt-6.3-astra -c model_reasoning_effort='"high"' -s workspace-write -C <scene folder> "<brief>"`, signed in with Chris's ChatGPT account through `~/.codex`. The copy bundled in the ChatGPT app was 0.171 on December 14, 2026 and refused 6.3, so use the npm release |
| Scene pages when the ChatGPT plan is at its usage limit | Claude Opus 5.6 at Extra effort: `helpers/broll/opus_build.sh <prompt.txt> <scene folder>...` builds every folder at once. Astra stays the default (Chris, December 23, 2026). Blind on two Ep 339 scenes, Opus won 3 of 4 judgments and took 9 and 15 minutes against 5 and 6. Codex still exits 0 when it is cut off, so check with `tail -n 8 <log> \| grep "usage limit"`. To send a fix, start `python3 helpers/broll/looker.py <scene folder>` in the background, then run the `claude` line from `opus_build.sh` in that folder with `--resume <session_id from opus.json>` and the fix as the prompt |
| Drawn stills | GPT-6.3 Astra, with `astra_image.py illustration <out.png> "<brief>"` in the skills repo (`~/Developer/claude-skills/plugins/serious-ai/skills/serious-ai-thumbnail-concierge/scripts/`). It holds the drawn style and the palette, and takes about a minute |
| Moving shots | GPT-6.3 Astra in Codex, which writes and renders the motion in code. It has no video generator of its own, so a moving shot is a drawn set or an animated still |
| Live capture of Claude sessions, artifacts and the Desk | Claude, with `helpers/live_capture.py` ("Live capture" below) |

Claude runs the rest: picks the moments from the transcript, writes each brief with the house style and the exact words and numbers Chris said, runs Codex, renders with `render.js`, runs the lint, reviews every frame against this file, sends fixes back to the same Codex session (`npx --yes @openai/codex@latest exec resume --last -m gpt-6.3-astra -c model_reasoning_effort='"high"' -c sandbox_mode='"workspace-write"' -i <frame.png> "<fix>"`), and composites. Each scene brief ends with a finish line: don't stop until a rendered frame of every beat has been looked at, every element lands within 0.1 s of its word, nothing overlaps or leaves the stage, the lint is clean, and the point reads with the sound off. It won a blind four-way test on the Ep 339 opener on December 23, 2026 (162 of 200, against 155 for camera-move words, 152 for the plain brief and 131 for naming Three.js, two samples each). A build runs about 100K tokens, and ten in a row reached the ChatGPT plan's usage limit, so check the log after every run and switch to the Opus row above when it does. Every rule below binds the Codex output the same as it bound Claude's.

## Contents

- The house style: the rules every scene follows
- What we took from whom
- The kit: `helpers/broll/`
- The scene library: shapes Chris has approved, ready to fill
- Live capture: the real window on screen
- Whiteboard scenes
- The weekly loop and the feedback ledger

## The house style

1. **The brand, not the creators' palettes.** Serious Navy `#0D1C37`, Surveyor Orange `#FF5A1F`, Ink `#090519`, white, off-white `#F7F7F7`, the navy ramp. Montserrat for anything that reads as a headline or label, Inter for small text. Lint rule B4 holds this. The capture of a real app keeps that app's own colors, the way a document page keeps its own.
2. **One keyword per line is orange,** with a sketched orange underline on whiteboard scenes. Everything else is navy or white.
3. **Something new arrives about every 2 seconds** and the scene itself changes about every 3 to 10. A stretch where nothing moves for 5 seconds is a gap to fill with the next spoken beat. Each new element lands on the word that names it (find the word's start in the transcript, start the entrance there).
4. **Entrances blur in** (`BK.enter`, 0.3 s, ease-out). Strokes draw on. Nothing pops in from nothing, nothing bounces on UI. A held frame drifts in slowly (`BK.drift`, about 0.5 to 0.8% a second), and a held diagram keeps a small loop running (`BK.flow`).
5. **Things travel instead of cutting.** When the story moves something (the checks into the cloud), animate that move. Cut only when the scene changes topic.
6. **Show the real thing when Chris mentions it.** The real Claude Code window or artifact, filmed (live capture), a real document page with the passage highlighted or underlined as he reads it, a real number he said. When there is no real thing to film (a place, a moment, a feeling, a what-if), a drawn scene carries it: see "Drawn scenes" below. Every real source carries its pill in the window bar: what it is and its date.
7. **Callouts lift and dim.** To point at one line of a capture, lift it out enlarged with an orange rim while the rest dims to about 45% (`BK.popout`), then sweep the highlighter behind the words as he says them. Camera pushes (`BK.camera`) are for whiteboards and wide screen recordings.
8. **Every number on screen is one Chris says** (B1), no dashes or banned words on screen (B2), nothing flashes by (B3), nothing sits under the head card (B5).
9. **Warm beats stay on his face.** Stories about people, credit to a team, the turn into a pledge or a close. That one is judgment, so it stays prose.
10. **Draw each point in a form that fits it,** never one shape by habit. Three points can be a dial, a map, a ladder or a scoreboard. RoboNuggets' wildcard rule says the same: keep the palette and the voice, change the shape.
11. **Say a link, show the link.** When Chris names a link (the starter repo, Serious AI News, a page), a URL card carries the exact address while he says it, sized to read on a phone. The same link goes in the show notes and the pinned comment, because text in a video can't be clicked.

## What we took from whom

**RoboNuggets** (`teardowns/2026-11-26-robonuggets.md`):
- The pop-out callout: dim the capture to about 45%, lift the region enlarged with a blur that clears in 0.2 s, hold 1.5 to 2 s (OMfU5iq8Eik 4:33).
- Blur as the house entrance and transition (OMfU5iq8Eik 3:13).
- Elements that travel between scenes rather than cut (OMfU5iq8Eik 2:43, icons fly into the app window).
- The highlighter sweep behind key words in a lifted line (OMfU5iq8Eik 6:49).
- One accent color and one orange keyword per line (nT_oMAIZ3P4 0:50, 6:02).
- B-roll on screen for about 95% of the runtime with the face in a fixed corner card, something new every 2 s.
- The whole app window, not a text card (at053oNEsgc, watched December 9, 2026): sidebar, composer and artifact pane all in frame on a desktop background, then one line lifted large over the dimmed app. His window looks redrawn, not filmed: the sidebar names match his sample's invented clients and the clocks read 9:41. That is inferred from frames. Ours is the real window.
- A review loop where every round's comments teach the animation skill, and a "wildcard" rule that keeps palette and voice fixed while the scene shapes change (IMSYKloMFrE 12:06).

Not taken: his palette, his fonts (Outfit, DOTO), the dot terrain, the serif chapter grid. Those are his brand.

**Nick Saraev** (`teardowns/2026-11-26-nick-saraev.md`):
- One frame for every shot, with a source pill in the window bar ("domain · date") so every real source credits itself (4TnNitqm8uM 2:10, F7QcpCl0Lg4 3:18).
- A slow push-in on every held frame, on the content only, so a still never looks frozen. The teardown measured 0.4 to 1.1% a second within one shot. Not yet checked against our own renders: over a 40-second held whiteboard that rate crops the edges, so the sample uses 0.15%.
- The headline stack: big left-aligned lines with the last line in the accent color, revealed last ("turn it off.", 4TnNitqm8uM 2:06).
- Real documents two ways: a blurred page under a quote card with a highlighter sweep (4TnNitqm8uM 2:58), or a sharp page with an orange underline that reads along (4TnNitqm8uM 2:18).
- Diagrams built one element at a time, 0.5 to 0.7 s apart, with a small ambient loop (dots travelling a connector) while they hold.
- Usually one accent per frame, on the thing that matters.

Not taken: his warm-black arc background and coral accent, and his hard cuts between shots (we keep a quick blur or fade, from RoboNuggets). His face cam is on screen 9% of the Nov 20 essay and 25% of the Nov 25 demo, against under 3% for RoboNuggets. Ours sits near 40%, which the warm-beats rule decides.

## The kit: `helpers/broll/`

A scene page is one HTML canvas where every frame is a pure function of time, so headless Chrome can render any frame in any order. The page loads `broll/vendor/rough.js` and `broll/broll-kit.js` (copy or symlink the folder next to the page as `kit/`), exposes `window.ready`, `window.DUR`, `window.seek(ct)`, and `window.rawAt(ct)` when its clock is offset from the raw recording.

| Piece | Use |
|---|---|
| `BK.camera(g, t, keys, W, H)` | ease-in-out push and pan between keyframes `{t, x, y, z, dur}` |
| `BK.frame(g, img, crop, box, o)` | a capture in a padded window with a title bar and 12 px corners |
| `BK.clip(dir, n, fps)` | play a filmed clip: `await clip.at(t)` in an async `seek` gives the frame at t seconds |
| `BK.cursor(g, t, path)` | pointer that glides between points, with an orange ring on click |
| `BK.popout(g, img, crop, from, to, k, W, H)` | lift a region out, enlarged, and dim the rest |
| `BK.marker(g, rect, p)` | highlighter sweep, left to right |
| `BK.spotlight(g, rect, a, W, H)` | dim all but one region, in place |
| `BK.enter(g, t, t0, draw)` | blur-in entrance |
| `BK.drift(g, t, t0, cx, cy)` | slow push-in on a held frame |
| `BK.flow(g, t, p0, mid, p2)` | dots travelling a connector while a diagram holds |
| `BK.scene(inputs, draw, o)` | one scene on the brand stage: canvas, fonts, background, fades, drift and clock are done. The library shapes run on it |
| `BK.sketch(seed)` + `BK.ink(g, shape, p)` | rough.js shapes with a fixed seed, drawn stroke by stroke |

Render with `SCENES=scenes.html node helpers/broll/render.js 3840 2160 30 out.mp4 [t0 t1]` (split long tracks into four parallel chunks and join them with ffmpeg concat, `-c copy`), or `... still 12,40 prefix` for stills. Fonts come from `Serious AI/Media and Assets/Claude Design/` (Montserrat and Inter variable TTFs) into the page's `fonts/`.

**Before rendering**, `node helpers/broll/texts.js scenes.html texts.json`, then `python3 helpers/broll_lint.py texts.json --transcript <ep>-transcript.json --page scenes.html`. Fix every hit.

## The scene library

`helpers/broll/library/` holds one file per scene shape Chris has approved in a shipped episode (started December 10, 2026, Chris: "If it just makes sense to start building a library, just go ahead and do so"). Fill a shape instead of redrawing it. The gate approves an episode's B-roll as a whole, so the dates below are episode approvals.

| File | Use it for | From | Approved |
|---|---|---|---|
| `headline-stack.html` | a line worth reading whole, payoff last in orange | Ep 336, stretches 1 and 30 | Gate, December 3, 2026 |
| `url-card.html` | a link he names, underlined as he says it | Eps 336 and 337 | Gates, December 3 and 9, 2026 |
| `quote-card.html` | someone's words, with who and when | Eps 335 and 336 | Gates, November 25 and December 3, 2026 |
| `page-quote.html` | a real public page with one line lifted and highlighted | Ep 337, stretches 8, 12 and 13 | Gate, December 9, 2026 |
| `dials.html` | the episode's parts, one lit | Ep 333, stretches 7 and 8 | Gate, November 11, 2026 |
| `ladder.html` | steps in order, or something that climbs | Ep 336, stretch 2, and Ep 337, stretch 16 | Gates, December 3 and 9, 2026 |
| `scoreboard.html` | two numbers side by side | Ep 337, stretch 20 | Gate, December 9, 2026 |
| `triangle.html` | three parts that hold each other up | Ep 332, stretches 4 and 26 | Shipped November 5, 2026, after Chris's gate |
| `bars.html` | two or three amounts on one scale | Ep 337, stretch 14 | Gate, December 9, 2026 |
| `checklist.html` | rows that add up to a point | Ep 337, stretches 10 and 11 | Gate, December 9, 2026 |

**Fill one.**

1. Copy the file into the episode's scene folder, beside `kit/` and `fonts/` (`Montserrat.ttf` and `Inter.ttf`).
2. Change only the inputs at the top. `start`, `end` and every `at` are seconds on the raw recording clock, so each `at` is the start of the word that names the thing. Every word and number is a sample until you replace it.
3. Several filled shapes can share one page. Paste each `BK.scene(...)` call after the last and they play back to back. If a cut lands inside a scene, render the two sides as separate ranges.
4. Run the lint, then render, with the commands above. At 1080x1060 the same file renders the vertical.

Pick the shape that fits the point, never the same one by habit (house style 10). When none fits, draw a new scene on `BK.scene`.

**A new shape joins only after Chris approves it at the gate** and the episode ships. Then strip its words to samples, add the file and its row here. `tests/test_broll.py` runs every file in the folder in Chrome and fails on a script error, a lint hit, text off the stage or text on text.

## Live capture: the real window on screen

When Chris mentions work he did with Claude, film that window: the session in the Claude app, the artifact, the Notion page. `helpers/live_capture.py` makes every word on the page a grey bar except the lines the spec approves, films the one window, then reads every distinct frame back and deletes the clip if an unapproved word is legible.

1. **Pick the page.** Sessions about Serious AI's own tooling, our own boards. Never a page about a client or a patient, bars or not. Claude Code sessions open at claude.ai/code, and `~/.claude/projects/<project>/<id>.jsonl` finds one by date and phrase.
2. **Write the spec** next to the scene, in the private episode folder, never in this repo (it is public). Copy the two in `video-projects/2026-12-09-live-window-broll-sample/source/`. `labels` are whole menu items and buttons, `show` is passages, `moves` are the scrolls and clicks, `denylist` points at `plugins/serious-ai/hooks/session_capture_denylist.txt` in the claude-skills repo. Add every new client or prospect to that list. Approve a line only after reading it as a stranger would.
3. **An artifact** (the Priority Desk) films as a copy, with no clicks: save its page and the docs it reads, `replay page.html docs/ out.html`, then `record spec.json out/ 15 out.html`. Ticks on camera stay in the copy, so they show how the board works. Don't present them as work that got done.
4. **A signed-in page** (a Claude Code session, Notion) films in the signed-in Chrome: `serve spec.json` prints two snippets. Run the first in the tab, click the orange button twice, run the second once the pop-up loads, then start `record spec.json out/ 17` straight away. Close the pop-up and the tab after.
5. **Filming stays on the leftmost screen** (the vertical one), where the window hangs off the outer edge and still films at its full 2400 px. Chris can keep working, but nothing may cover the whole window.
6. **A rejected take** prints the word and keeps its frames in a temp folder. Look at them. Approve the line if it is safe, put a sliced header's y in `cuts`, or film again. Then delete that folder, since it can hold private text.
7. **In the scene**, `BK.clip` the frames into `BK.frame` with the page's name and date in the bar, glide `BK.cursor` to what the clip clicks (the recording leaves the pointer out), then `BK.popout` one line and sweep `BK.marker` as Chris says it. Type sits largest at a `zoom` of about 1.75 on a session and 1.9 on the Desk.

What the frame check can miss: an unapproved word of three letters or fewer, a name spelled like an approved word ("Marks" beside "mark"), and a line sliced by an edge, which gets only the private scan. The bars are the main protection, so look at a contact sheet of every clip before it goes in a scene.

For a screen recording Chris makes himself (a live demo), the open-source Screen Studio alternatives found on November 26, 2026 are OpenScreen (MIT, about 40,000 stars, macOS, Windows, Linux) and Reframed (MIT, macOS, spring-smoothed cursor, click-cluster auto-zoom). Both are desktop apps for recording, not for this pipeline.

## Drawn scenes

A place, a moment or an idea with nothing real to film gets drawn, and any subject fits: a practice back office drowning in claim forms, a waiting room, a city at dusk, an object close up. A viewer should see at a glance that it's an illustration. Real captures stay for work Chris actually did.

Why drawn (Chris, December 19, 2026): YouTube requires an AI label on a realistic AI scene ("a realistic scene that didn't actually occur") and doesn't require one on art that is clearly not realistic. The label sits under the title without saying which part is AI, so two stills in Ep 338 could make people think Chris himself is an avatar. A small "Illustration" tag on a photoreal picture doesn't lift the requirement.

Built in OpenAI like all B-roll ("Who builds what" above), in the brand palette. Two ways to make one, picked per shot:

1. **A generated illustration** (GPT-6.3 Astra): flat or isometric shapes, visible line or cut-paper edges, simplified people with no real person's likeness. Animate it with `BK.drift` or a slow push so it never sits frozen.
2. **A set in the browser** (`helpers/broll/sets/<name>/set.html`, the kit's `ready`/`DUR`/`seek` contract, rendered with `render.js`), shaded flat or like a paper model. Best for a place we return to, since it's reused across episodes and moves with a camera. `sets/back-office` is photoreal, so reshade it before it goes in an episode.

**A shot whose camera moves through a space gets a rough previs first.** Have GPT-6.3 Astra write a blocky C++ version from the beats with their seconds ("Keep to these times."), approve its timing, camera and layout from a contact sheet, then hand the previs video and sheet to the final builder. Tested December 29, 2026 on Ep 340's glass elevator, two builds per route: previs first won 4 of 4 blind judgments and took 7 and 9 fix rounds against 11 and 10. It adds about 3 minutes net and 70K Astra tokens per shot, so skip it for flat scenes. Opus 5.6 built all four finals.

**Run the flicker check on the rendered scene track before compositing:** `.venv/bin/python helpers/broll/flicker.py part_*.mp4`, then look at the five frames around each jump it names. Still frames can't show a one-frame bounce.

**Judge and review stills at 1920x1080.** The page draws at a fixed size, so any smaller render crops the frame instead of shrinking it. Resize afterward.

No readable text, logos or patient information inside a scene. Chris's gate approves drawn scenes like any other, and the ones he approves join `sets/` or the scene library.

**One flaw in a shot that is otherwise right: patch it, don't regenerate.** Give GPT-6.3 Astra in Codex a copy of the file and a brief in this shape: the one thing that is wrong and where it is, "write a small C++ program that fixes only that", "every pixel you don't need to change must decode to the same value as the original", and zoom in on the result beside the original before finishing. Ask for the patched file and a mask of what changed. Then check it yourself:

- **Zoom in on the patched spot.** A first round can leave traces. Name each one and send it back for another round.
- **Count the changed pixels outside the spot. It must print 0:** `magick original.png patched.png -fill black -draw "rectangle x0,y0 x1,y1" -compose difference -composite -separate -evaluate-sequence max -fill white +opaque black -format '%[fx:round(mean*w*h)]' info:`
- **On a clip, do one second first** and compare it with the original before the rest. The one-second step is RoboNuggets' practice (UYVDOcW9WvE, the section from 9:17). We have tested the patch on a still only.

If the layout, the camera or the 3D is wrong, go back to the set or the prompt. Tested December 19, 2026 on the Ep 338 conference table (rust-brown marks on a white cup): two runs, under two minutes, no pixel changed outside the cup. A regenerate from the same prompt returned a different room and lost all 10 blind judgments on fixing the cup and keeping the shot. An image edit of the original in Codex tied on looks but redrew the whole frame, with 98.6% of the pixels outside the cup changed.

## Whiteboard scenes

The newsletter's hand-drawn graphics (navy ink on off-white, orange hachure on the key panel, an orange swoosh under the key word, all-caps lettering) carry into video as whiteboard scenes: `BK.sketch` shapes on `#F7F7F7`, labels in Montserrat 800 caps (not a handwriting face: two fonts per asset), strokes drawn on as Chris names each thing, a gentle camera push toward the part he is talking about. Use them for a system or a flow (where the work runs, what checks it), and the dark navy stage for numbers, quotes and captures.

## The weekly loop and the feedback ledger

After each episode's gate, Chris's comments on the B-roll come back here, the way RoboNuggets' review comments teach his animate skill.

1. Log each comment in the ledger below with the date and episode.
2. If the rule is mechanical (a word, a number, a position, a color, a duration), add it to `helpers/broll_lint.py` with an id and a test in `tests/test_broll.py`, and cite the id in the ledger. Do not also write it as prose.
3. If it is judgment, write it into the house style above, merged with what is there, and delete what it replaces.
4. Each new episode renders, runs the lint, and is checked against the house style before the gate.

B1 (spoken numbers) was tested on unit cases and the Ep 334 sample, which has no numbers on screen. Its first real run is the next number-heavy episode, so read its hits closely that week.

| Date | Episode | Feedback | Source | Where it lives |
|---|---|---|---|---|
| November 4, 2026 | Ep 331 | B-roll on the opening and every proof point, on a second file, the clean master kept for clips | Chris, podcast-publish routine step 5B | Routine 5B |
| November 11, 2026 | Ep 333 | Draw the run sheet's points in a form that fits them, never a triangle by habit (a dial, a map, a ladder, a scoreboard) | Chris, podcast-publish routine step 5B.b | House style 10 (judgment) |
| November 16, 2026 | Ep 334 | Graphics made with the run sheet are the scenes for their beats, not drawn twice | Chris, routine step 5B.b | Routine 5B.b |
| November 16, 2026 | Ep 334 | Content stays inside the left 1560 of 1920 so the head card covers nothing | Ep 334 `prepared.json` (house practice, not a quoted comment) | B5 |
| November 25, 2026 | Ep 335 | Every number on screen is one Chris says on camera | Ep 335 README (house practice) | B1 |
| November 25, 2026 | Ep 335 | The warm beats stay on his face | Ep 335 README (house practice) | House style 9 (judgment) |
| November 26, 2026 | standing | Show the real work when he mentions it, never client data or PHI | Chris, the brief for this upgrade | Live capture, `session_scan.py` |
| November 26, 2026 | standing | No em dashes or banned words, brand colors and fonts only | Chris's voice rules and the brand skill | B2, B4 |
| December 2, 2026 | Ep 334 sample | On a session capture, pop the key line out over the dimmed window instead of zooming the camera. Camera zoom stays for screen recordings | Chris, approving the sample | House style 7 |
| December 2, 2026 | Ep 334 sample | Whiteboards on light paper (the newsletter look) for systems and flows, the navy stage for numbers, quotes and captures | Chris, approving the sample | Whiteboard scenes |
| December 2, 2026 | Ep 334 sample | A session insert is a re-render of the session's verbatim text, not a screenshot of the app | Chris, approving the sample | Replaced December 9, 2026 |
| December 3, 2026 | Ep 336 | On a how-to episode, the B-roll walks the steps in real Claude work (session captures of each step as he names it), built after recording from the transcript, never before | Chris, Ep 336 "podcast in" message | Routine 5B.b, house style 6 |
| December 3, 2026 | Ep 336 | When he names a link (a repo, Serious AI News), put the URL on screen as a card while he says it, and keep it in the show notes and a pinned comment, since video text can't be clicked | Chris, Ep 336 | House style 11 |
| December 9, 2026 | Ep 336 | The Claude footage "wasn't our system". Show the real thing (sessions, the Desk, routines, tasks closing) with anything private covered | Chris, the brief for live capture | Live capture, `live_capture.py` |
| December 9, 2026 | live capture sample | Keep filming windows on the vertical screen, off the main working screens | Chris, watching the tests | `spot` in `live_capture.py`, with a test |
| December 9, 2026 | Ep 337 | Pop-ups for filming open on the vertical screen, never the main one, unless there is no other way to record. A long page title had stopped the window from being moved | Chris, during filming | `titled` and `park` in `live_capture.py`, with a test |
| December 14, 2026 | none (Afterlight review) | Open B-roll to photoreal scenes of any kind, not only rooms, and start building them now rather than later | Chris, on the Nick Saraev Astra entry | Replaced December 19, 2026 |
| December 14, 2026 | none (Afterlight review) | Build B-roll in ChatGPT and Codex (GPT-6.3 Astra and ChatGPT Images), with Claude keeping only live capture of our own Claude work | Chris, same thread | "Who builds what" (judgment) |
| December 19, 2026 | Ep 338 still | One flaw in a photoreal shot gets patched in code by Astra, not regenerated, and everything outside the spot stays identical | Test Chris asked to run at once, from the RoboNuggets December 17, 2026 video | "Drawn scenes" |
| December 19, 2026 | Ep 338 | Scenes with nothing real to film are drawn, not photoreal, so no AI label suggests Chris is an avatar | Chris, after seeing the labels on X and YouTube | House style 6, "Drawn scenes" (judgment) |
| December 19, 2026 | none | "Even with alternative illustrations, I still want that done with 6.3 Astra. I want that to be the default for image and video generation across the map" | Chris, December 19 thread | "Who builds what" (judgment) |
| December 23, 2026 | Ep 339 | Put the study he cites on screen while he talks about it, and use Astra on high effort for everything | Chris, Ep 339 "podcast in" message | House style 6, "Who builds what" |
| December 23, 2026 | Ep 339 | Use Opus 5.6 on Extra when the ChatGPT plan runs out, with Astra still the default | Chris, after ten test builds reached the limit | "Who builds what" |
| December 29, 2026 | Ep 340 | A rough C++ previs before any shot whose camera moves through a space | Test from the RoboNuggets December 17, 2026 video | "Drawn scenes" |
