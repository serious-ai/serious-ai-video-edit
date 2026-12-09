// Default-deny text on a live page before it is filmed. Paste into the page with the spec (reveal_js() in live_capture.py does that).
// Every letter turns transparent. Approved passages are painted back in their own colors, everything else becomes a plain bar.
// Uses the CSS Highlight API, so the page's DOM is never edited and a live page keeps running. Text that arrives later stays invisible until it matches.
((SPEC, W) => {
  const D = W.document, squash = s => s.replace(/\s+/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"'), labels = new Set(SPEC.labels.map(squash)), show = SPEC.show.map(squash).filter(Boolean);
  const off = W.__bk && W.__bk.off; if (off) off();
  const base = new W.CSSStyleSheet(), paint = new W.CSSStyleSheet(), still = new W.CSSStyleSheet();
  still.replaceSync('*,*::before,*::after{transition:none!important}'); // a fading color would be learned as transparent
  const skip = n => { const p = n.parentElement; return !p || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(p.tagName) || !n.data.trim(); };
  const nodes = () => { const w = D.createTreeWalker(D.body, 4), out = []; let n; while ((n = w.nextNode())) if (!skip(n)) out.push(n); return out; };
  const origin = new WeakMap(), colorOf = n => origin.get(n.parentElement), glyph = s => !/[\p{L}\p{N}]/u.test(s); // ticks, bullets and icon-font glyphs carry no words
  const learn = () => { base.disabled = true; for (const n of nodes()) { const p = n.parentElement; if (!origin.get(p)) origin.set(p, W.getComputedStyle(p).color); } base.disabled = false; };
  const range = (n, a, b) => new W.StaticRange({ startContainer: n, startOffset: a, endContainer: n, endOffset: b });
  let stats = {};
  const run = () => {
    learn();
    const list = nodes(), text = list.map(n => squash(n.data)).join('');
    const ok = new Uint8Array(text.length), found = {};
    for (const p of show) { let i = -1; found[p] = 0; while ((i = text.indexOf(p, i + 1)) >= 0) { ok.fill(1, i, i + p.length); found[p]++; } }
    let k = 0; const groups = new Map(), bars = [];
    for (const n of list) {
      const whole = labels.has(squash(n.data)) || glyph(n.data); let s = -1, st = null; const c = colorOf(n) || 'rgb(60,60,60)';
      const close = e => { if (s < 0) return; if (st) { if (!groups.has(c)) groups.set(c, []); groups.get(c).push(range(n, s, e)); } else bars.push(range(n, s, e)); s = -1; };
      for (let i = 0; i < n.data.length; i++) { if (/\s/.test(n.data[i])) continue; const v = whole || !!ok[k]; k++; if (s < 0) { s = i; st = v; } else if (v !== st) { close(i); s = i; st = v; } }
      close(n.data.length);
    }
    for (const key of [...W.CSS.highlights.keys()]) if (key.startsWith('bk-')) W.CSS.highlights.delete(key);
    let css = `::highlight(bk-bar){color:transparent;background-color:${SPEC.bar || 'rgba(128,128,120,.26)'}}`, g = 0;
    for (const [c, rs] of groups) { const name = `bk-s${g++}`; W.CSS.highlights.set(name, new W.Highlight(...rs)); css += `::highlight(${name}){color:${c}}`; }
    W.CSS.highlights.set('bk-bar', new W.Highlight(...bars)); paint.replaceSync(css);
    stats = { shown: [...groups.values()].flat().length, barred: bars.length, missing: SPEC.show.filter(p => !found[squash(p)]) };
  };
  // Letters are invisible everywhere, pseudo-elements, inputs and placeholders too. Pictures, frames and tooltips are hidden: nobody can approve what is inside them.
  base.replaceSync(`*:not(svg):not(svg *),*::before,*::after,*::placeholder{color:transparent!important;-webkit-text-fill-color:currentcolor!important;text-shadow:none!important;caret-color:transparent!important}
    svg,ul>li::marker{color:${SPEC.icon || '#7d7b74'}!important;-webkit-text-fill-color:currentcolor!important} svg text,iframe,video,canvas,object,embed{visibility:hidden!important} img,[style*="background-image"]{filter:blur(14px)!important}`);
  D.adoptedStyleSheets = [...D.adoptedStyleSheets, still, base, paint];
  if (SPEC.zoom) D.documentElement.style.zoom = SPEC.zoom;
  run();
  let due = 0; const obs = new W.MutationObserver(() => { W.clearTimeout(due); due = W.setTimeout(run, 60); });
  obs.observe(D.body, { childList: true, characterData: true, subtree: true });
  W.__bk = { run, stats: () => stats, off: () => { obs.disconnect(); for (const key of [...W.CSS.highlights.keys()]) if (key.startsWith('bk-')) W.CSS.highlights.delete(key); D.adoptedStyleSheets = D.adoptedStyleSheets.filter(s => s !== base && s !== paint && s !== still); D.documentElement.style.zoom = ''; } };
  // Moves happen on the live page while it is filmed: play([{at, to: 'a passage'} | {at, y} | {at, click: 'css selector'}], delay), times in seconds.
  W.__bk.play = async (moves, delay = 0) => {
    const el = [...D.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 100 && /auto|scroll/.test(W.getComputedStyle(e).overflowY)).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || D.scrollingElement;
    const find = q => { for (const n of nodes()) { const i = n.data.indexOf(q); if (i >= 0) { const r = D.createRange(); r.setStart(n, i); r.setEnd(n, i + q.length); return el.scrollTop + (r.getBoundingClientRect().top - W.innerHeight * .34) / (el === D.scrollingElement ? 1 : SPEC.zoom || 1); } } return null; };
    const glide = (y, dur) => { const y0 = el.scrollTop, t0 = W.performance.now(), step = t => { const p = Math.max(0, Math.min(1, (t - t0) / dur / 1000)), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; el.scrollTop = y0 + (y - y0) * e; if (p < 1) W.requestAnimationFrame(step); }; W.requestAnimationFrame(step); };
    // A long session only keeps the part near the screen on the page, so walk up until the first passage exists, then start the clock.
    const first = moves.find(m => m.to), nap = ms => new Promise(r => W.setTimeout(r, ms));
    if (first) { el.scrollTop = el.scrollHeight; await nap(400); while (find(first.to) === null && el.scrollTop > 0) { el.scrollTop -= el.clientHeight * .7; await nap(250); } const y = find(first.to); if (y !== null) el.scrollTop = y; await nap(600); run(); }
    for (const m of moves) W.setTimeout(() => { if (m.click) return D.querySelector(m.click).click(); const y = m.to ? find(m.to) : m.y; if (y !== null) glide(y, m.dur || 1.1); }, (delay + m.at) * 1000);
    return { hidden: D.hidden, top: el.scrollTop, max: el.scrollHeight - el.clientHeight, lost: moves.filter(m => m.to && find(m.to) === null).map(m => m.to) }; };
  return stats;
})
