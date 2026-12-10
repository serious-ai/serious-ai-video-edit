// B-roll kit for seek renderers: every draw is a pure function of t, so headless Chrome can render any frame.
// Load vendor/rough.js first, then this file. Works on a 2D canvas context `g` in logical units.
//
//   BK.camera(g, t, keys)            ease-in-out push/pan between keyframes {t, x, y, z}; call inside save/restore
//   BK.frame(g, img, crop, box, o)   a captured screen in a padded window: title bar, 12px radius, hairline border
//   BK.clip(dir, n, fps)             frames filmed by live_capture.py: await clip.at(t) gives the picture at t seconds
//   BK.cursor(g, t, path)            pointer that glides between points and rings on click
//   BK.spotlight(g, rect, a, W, H)   dim everything but one region
//   BK.marker(g, rect, p)            highlighter sweep behind a line, left to right
//   BK.drift(g, t, t0, cx, cy)       slow push-in on a held frame (about 0.8% a second)
//   BK.flow(g, t, p0, mid, p2)       dots travelling a path, an ambient loop on a held diagram
//   BK.enter(g, t, t0, draw)         blur-in entrance (transparent and blurred to sharp in 0.3 s)
//   BK.popout(g, img, crop, from, to, k, W, H)  lift a capture region out, enlarged, and dim the rest
//   ?texts=1 in the page URL         log drawn strings for texts.js and broll_lint.py
//   BK.scene(inputs, draw, o)        one scene on the brand stage, with canvas, fonts, background and clock done (library/ shapes use it)
//   BK.sketch(seed)                  rough.js shapes with a fixed seed, drawn stroke by stroke with BK.ink(g, shape, p)
(function () {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = p => 1 - Math.pow(1 - clamp(p), 3);
  const easeIO = p => { p = clamp(p); return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
  const r = (t, a, b) => ease((t - a) / ((b ?? a + .35) - a));
  const lerp = (a, b, p) => a + (b - a) * p;

  function camera(g, t, keys, W, H) {
    let k0 = keys[0], k1 = keys[0];
    for (let i = 0; i < keys.length; i++) { if (t >= keys[i].t) { k0 = keys[i]; k1 = keys[i + 1] || keys[i]; } }
    const d = k1.dur ?? Math.min(1.2, Math.max(.01, k1.t - k0.t));
    const p = k1 === k0 ? 1 : easeIO((t - (k1.t - d)) / d);
    const x = lerp(k0.x, k1.x, p), y = lerp(k0.y, k1.y, p), z = lerp(k0.z, k1.z, p);
    g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-x, -y);
    return { x, y, z };
  }

  // crop: [sx, sy, sw, sh] in image pixels. box: [x, y, w, h] where the screen content lands.
  // Slow push-in on a held frame, content layer only (Nick Saraev: 0.4 to 1.1% per second, so a still never looks frozen).
  function drift(g, t, t0, cx, cy, rate = .008) {
    const s = 1 + rate * Math.max(0, t - t0); g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy);
  }

  // Ambient loop: dots travelling a quadratic path through p0, mid, p2, so a held diagram keeps a pulse.
  function flow(g, t, p0, mid, p2, o = {}) {
    const c = [2 * mid[0] - (p0[0] + p2[0]) / 2, 2 * mid[1] - (p0[1] + p2[1]) / 2], n = o.n ?? 3, per = o.period ?? 1.6;
    g.save(); g.globalAlpha *= o.a ?? 1; g.fillStyle = o.color || '#FF5A1F';
    for (let i = 0; i < n; i++) {
      const u = (((t / per) + i / n) % 1 + 1) % 1, v = 1 - u;
      const x = v * v * p0[0] + 2 * v * u * c[0] + u * u * p2[0], y = v * v * p0[1] + 2 * v * u * c[1] + u * u * p2[1];
      g.globalAlpha = (o.a ?? 1) * Math.sin(u * Math.PI); g.beginPath(); g.arc(x, y, o.r ?? 6, 0, 7); g.fill();
    }
    g.restore();
  }

  function clip(dir, n, fps = 30) {
    const seen = new Map();
    return { dur: n / fps, at(t) {
      const i = Math.min(n, Math.max(1, Math.floor(t * fps) + 1));
      if (!seen.has(i)) {
        if (seen.size > 12) seen.delete(seen.keys().next().value);
        seen.set(i, new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error(`missing frame ${i} in ${dir}`)); im.src = `${dir}/${String(i).padStart(5, '0')}.jpg`; }));
      }
      return seen.get(i); } };
  }

  function frame(g, img, crop, box, o = {}) {
    const [x, y, w, h] = box, bar = o.bar ?? 34, pad = o.pad ?? 0, R = o.radius ?? 12;
    const X = x - pad, Y = y - bar - pad, Wd = w + pad * 2, Hd = h + bar + pad * 2;
    g.save(); g.globalAlpha *= o.a ?? 1;
    g.beginPath(); g.roundRect(X, Y, Wd, Hd, R); g.fillStyle = o.chrome || '#1A1917'; g.fill();
    g.save(); g.clip();
    if (img) g.drawImage(img, crop[0], crop[1], crop[2], crop[3], x, y, w, h);
    g.restore();
    g.lineWidth = 1.5; g.strokeStyle = o.border || 'rgba(255,255,255,.14)'; g.stroke();
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { g.beginPath(); g.arc(X + 22 + i * 20, Y + bar / 2, 6, 0, 7); g.fillStyle = o.dots === false ? '#55524C' : c; g.fill(); });
    if (o.title) { g.font = `600 15px ${o.font || 'I'}`; g.fillStyle = 'rgba(233,230,220,.7)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.title, X + Wd / 2, Y + bar / 2); }
    g.restore();
  }

  function cursor(g, t, path, o = {}) {
    if (t < path[0].t) return;
    let i = 0; while (i < path.length - 1 && t >= path[i + 1].t) i++;
    const a = path[i], b = path[i + 1] || a, d = b.glide ?? .7;
    const p = b === a ? 1 : easeIO((t - (b.t - d)) / d);
    const x = lerp(a.x, b.x, p), y = lerp(a.y, b.y, p), s = o.size || 22;
    for (const q of path) if (q.click && t >= q.t && t < q.t + .6) {
      const k = (t - q.t) / .6; g.save(); g.globalAlpha = 1 - k; g.strokeStyle = o.ring || '#FF5A1F'; g.lineWidth = 3;
      g.beginPath(); g.arc(q.x, q.y, 8 + 26 * ease(k), 0, 7); g.stroke(); g.restore();
    }
    g.save(); g.translate(x, y); g.scale(s / 22, s / 22);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 20); g.lineTo(5, 15.5); g.lineTo(8.6, 23); g.lineTo(11.6, 21.6); g.lineTo(8.1, 14.4); g.lineTo(14.6, 14.2); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#090519'; g.stroke(); g.restore();
  }

  function spotlight(g, rect, a, W, H, o = {}) {
    if (a <= 0) return; const [x, y, w, h] = rect, R = o.radius ?? 8;
    g.save(); g.globalAlpha = a * (o.dim ?? .62); g.beginPath(); g.rect(0, 0, W, H); g.roundRect(x, y, w, h, R); g.fillStyle = o.color || '#090519'; g.fill('evenodd'); g.restore();
    g.save(); g.globalAlpha = a; g.lineWidth = o.lw ?? 3; g.strokeStyle = o.line || '#FF5A1F'; g.beginPath(); g.roundRect(x, y, w, h, R); g.stroke(); g.restore();
  }

  // Blur-in, the house entrance seen in RoboNuggets: transparent and blurred to sharp in about 0.3 s.
  // Wrap the draw: BK.enter(g, t, t0, () => draw(), {dur, blur, rise}).
  function enter(g, t, t0, draw, o = {}) {
    const k = ease((t - t0) / (o.dur ?? .3)); if (k <= 0) return;
    g.save(); g.globalAlpha *= k; if (k < 1) g.filter = `blur(${((1 - k) * (o.blur ?? 12)).toFixed(2)}px)`;
    g.translate(0, (1 - k) * (o.rise ?? 0)); draw(); g.restore();
  }

  // Pop-out: lift a region of a capture out, enlarged, while the rest dims (about 55% black, RoboNuggets' main device).
  // crop: source rect in image px. from: where that region sits on screen now. to: where it lands, enlarged.
  function popout(g, img, crop, from, to, k, W, H, o = {}) {
    if (k <= 0) return; const e = ease(k), r = [0, 1, 2, 3].map(i => lerp(from[i], to[i], e));
    g.save(); g.globalAlpha = e * (o.dim ?? .55); g.fillStyle = o.shade || '#090519'; g.fillRect(-W, -H, W * 3, H * 3); g.restore();
    g.save(); if (e < 1) g.filter = `blur(${((1 - e) * 8).toFixed(2)}px)`;
    g.beginPath(); g.roundRect(r[0] - 14, r[1] - 12, r[2] + 28, r[3] + 24, 10); g.fillStyle = o.bg || '#FFFFFF'; g.fill();
    g.lineWidth = 2; g.strokeStyle = o.line || '#FF5A1F'; g.stroke();
    g.drawImage(img, crop[0], crop[1], crop[2], crop[3], r[0], r[1], r[2], r[3]); g.restore();
    return r;
  }

  function marker(g, rect, p, o = {}) {
    if (p <= 0) return; const [x, y, w, h] = rect;
    g.save(); g.globalAlpha = o.a ?? .38; g.fillStyle = o.color || '#FF5A1F'; g.fillRect(x, y, w * ease(p), h); g.restore();
  }

  // Rough shapes: build once with a fixed seed (rough.js otherwise re-randomizes every frame and the line boils).
  const lenCache = new WeakMap();
  function pathLen(d) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'path'); svg.setAttribute('d', d); return svg.getTotalLength();
  }
  function sketch(seed) {
    const gen = rough.generator();
    const base = { seed, roughness: 1.3, bowing: 1.1, strokeWidth: 3.2, stroke: '#0D1C37', hachureGap: 9, fillWeight: 2.2, disableMultiStroke: false };
    const wrap = d => { const paths = gen.toPaths(d).map(p => ({ ...p, path: new Path2D(p.d), len: pathLen(p.d) })); return { paths }; };
    return {
      rect: (x, y, w, h, o = {}) => wrap(gen.rectangle(x, y, w, h, { ...base, ...o })),
      line: (x1, y1, x2, y2, o = {}) => wrap(gen.line(x1, y1, x2, y2, { ...base, ...o })),
      ellipse: (x, y, w, h, o = {}) => wrap(gen.ellipse(x, y, w, h, { ...base, ...o })),
      path: (d, o = {}) => wrap(gen.path(d, { ...base, ...o })),
      poly: (pts, o = {}) => wrap(gen.polygon(pts, { ...base, ...o })),
      curve: (pts, o = {}) => wrap(gen.curve(pts, { ...base, ...o })),
    };
  }
  // Draw a sketch shape p (0..1) of the way through, strokes in order, like a pen.
  function ink(g, shape, p, o = {}) {
    if (p <= 0) return; const total = shape.paths.reduce((s, q) => s + q.len, 0); let left = total * clamp(p);
    g.save(); g.globalAlpha *= o.a ?? 1; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const q of shape.paths) {
      if (left <= 0) break; const show = Math.min(left, q.len); left -= q.len;
      g.strokeStyle = o.stroke || q.stroke; g.lineWidth = q.strokeWidth;
      g.setLineDash(show >= q.len ? [] : [show, q.len + 1]); g.stroke(q.path);
    }
    g.setLineDash([]); g.restore();
  }

  // ---- Scenes: the stage and drawing helpers Eps 336 and 337 each carried a copy of. library/*.html are built on these.
  // A scene is drawn on a 1560x1080 stage: the left of a 1920x1080 frame (the head card sits to the right), or scaled into a vertical.
  const C = { NAVY: '#0D1C37', INK: '#090519', ORANGE: '#FF5A1F', WHITE: '#FFFFFF', PAPER: '#F7F7F7', MUTED: '#A9B6C6', R1: '#122A4A', R2: '#1D3857', R3: '#294665', R5: '#436583' };
  const LW = 1560, LH = 1080, CX = LW / 2;
  function brush(g) {
    const font = (size, o) => `${o.it ? 'italic ' : ''}${o.w || 800} ${size}px ${o.f || 'M'}`;
    const tw = (s, size, o = {}) => { g.save(); g.font = font(size, o); const w = g.measureText(s).width; g.restore(); return w; };
    const fit = (s, size, maxw, o = {}) => Math.min(size, size * maxw / tw(s, size, o));
    const txt = (s, x, y, size, o = {}) => { g.save(); g.globalAlpha *= o.a ?? 1; g.font = font(size, o); g.fillStyle = o.c || C.WHITE; g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); g.restore(); };
    const lines = (s, size, maxw, o = {}) => s.split(' ').reduce((ls, w) => { const q = ls.length ? ls[ls.length - 1] + ' ' + w : w; if (ls.length && tw(q, size, o) <= maxw) ls[ls.length - 1] = q; else ls.push(w); return ls; }, []);
    const rr = (x, y, w, h, R) => { g.beginPath(); g.roundRect(x, y, w, h, R); };
    const box = (x, y, w, h, o = {}) => { g.save(); rr(x, y, w, h, o.r ?? 18); g.fillStyle = o.fill || (o.hot ? 'rgba(255,90,31,.16)' : 'rgba(18,42,74,.94)'); g.fill(); g.strokeStyle = o.line || (o.hot ? C.ORANGE : C.R3); g.lineWidth = o.lw || 2; g.stroke(); g.restore(); };
    const check = (x, y, s, a = 1, col = C.ORANGE) => { if (a <= 0) return; g.save(); g.globalAlpha *= clamp(a); g.strokeStyle = col; g.lineWidth = s * .2; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - s * .5, y); g.lineTo(x - s * .12, y + s * .38); g.lineTo(x + s * .55, y - s * .42); g.stroke(); g.restore(); };
    const rule = (x1, x2, y, p, lw = 7) => { if (p <= 0) return; g.save(); g.strokeStyle = C.ORANGE; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y); g.lineTo(lerp(x1, x2, ease(p)), y); g.stroke(); g.restore(); };
    const E = (t, t0, draw, o = {}) => enter(g, t, t0, draw, { rise: 10, blur: 10, ...o });
    const L = (t, t0, s, x, y, size, o = {}) => E(t, t0, () => txt(s, x, y, fit(s, size, o.maxw || 1440, o), o));
    // the scene's headline, top left: [white words, orange keyword]
    const head = (t, t0, [a, b]) => E(t, t0, () => { const z = fit(`${a} ${b}`, 50, 1432); txt(a, 64, 96, z, { al: 'left' }); txt(b, 64 + tw(a + ' ', z), 96, z, { al: 'left', c: C.ORANGE }); });
    // a whiteboard shape, sketched once per key (the key is its seed) and drawn on over dur seconds
    const made = {}, pen = (t, t0, key, make, dur = .7) => { if (t < t0) return; made[key] ||= make(sketch([...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 1e5, 7) + 1)); ink(g, made[key], (t - t0) / dur); };
    return { g, CX, ...C, tw, fit, txt, lines, rr, box, check, rule, E, L, head, pen };
  }
  function ground(g, W, H, paper) {
    const q = g.createRadialGradient(W * .42, H * .42, 60, W * .45, H * .5, Math.max(W, H) * .8); q.addColorStop(0, C.R1); q.addColorStop(.55, C.NAVY); q.addColorStop(1, C.INK);
    g.fillStyle = paper ? C.PAPER : q; g.fillRect(0, 0, W, H); g.fillStyle = paper ? 'rgba(13,28,55,.06)' : 'rgba(169,182,198,.05)';
    for (let x = 24; x < W; x += 48) for (let y = 24; y < H; y += 48) g.fillRect(x, y, 2, 2);
  }
  // inputs.start, inputs.end and every `at` are seconds on the raw recording clock. inputs.page is a picture to load, handed to draw as inputs.img.
  // Several BK.scene calls on one page play back to back, so a page can hold a whole stretch.
  const scenes = [], loads = []; let sg, sW, sH, sSC;
  function openStage() {
    const Q = new URLSearchParams(location.search), PW = +(Q.get('w') || 1920), PH = +(Q.get('h') || 1080), c = document.createElement('canvas');
    sW = PH / PW > .8 ? 1080 : 1920; sSC = PW / sW; sH = PH / sSC; c.width = PW; c.height = PH; c.style.display = 'block';
    document.body.style.margin = 0; document.body.append(c); sg = c.getContext('2d'); window.DUR = 0;
    for (const [n, f] of [['M', 'Montserrat'], ['I', 'Inter']]) { const face = new FontFace(n, `url(fonts/${f}.ttf)`, { weight: '100 900' }); document.fonts.add(face); loads.push(face.load()); }
    const at = ct => { const s = scenes.find(q => ct < q.to) || scenes[scenes.length - 1]; return [s, s.IN.start + ct - s.from]; };
    window.rawAt = ct => at(ct)[1];
    window.seek = ct => {
      const [s, t] = at(ct), { start, end } = s.IN, vs = sW === 1080 ? sW / LW : 1, g = sg;
      g.setTransform(sSC, 0, 0, sSC, 0, 0); g.globalAlpha = 1; g.filter = 'none'; ground(g, sW, sH, s.o.paper);
      g.save(); if (vs < 1) g.translate(0, (sH - LH * vs) / 2); g.scale(vs, vs); drift(g, t, start, CX, LH / 2, Math.min(.0045, .03 / (end - start))); s.draw(t, s.IN, s.b); g.restore();
      const f = Math.min(clamp((t - start) / .25), clamp((end - t) / .15)); if (f < 1) { g.globalAlpha = 1 - f; g.fillStyle = s.o.paper ? C.PAPER : C.NAVY; g.fillRect(0, 0, sW, sH); }
    };
  }
  function scene(IN, draw, o = {}) {
    if (!sg) openStage();
    scenes.push({ IN, draw, o, b: brush(sg), from: window.DUR, to: window.DUR += IN.end - IN.start });
    if (IN.page) loads.push(new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(IN.img = i); i.onerror = () => no(new Error('missing picture ' + IN.page)); i.src = IN.page; }));
    window.ready = Promise.all(loads);
  }

  // ?texts=1 logs every string drawn, so texts.js can hand the lint exactly what reached the screen
  if (/[?&]texts=1/.test(location.search)) {
    window.__texts = new Map(); const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...rest) {
      s = String(s);
      if (this.globalAlpha > .05 && s.trim()) {
        // the string's box on screen, in canvas pixels (texts.js renders at 1920x1080)
        const m = this.measureText(s), w = m.width, al = this.textAlign, x0 = al === 'center' ? x - w / 2 : al === 'right' || al === 'end' ? x - w : x;
        const T = this.getTransform(), pts = [[x0, y - m.actualBoundingBoxAscent], [x0 + w, y + m.actualBoundingBoxDescent]].map(([px, py]) => [T.a * px + T.c * py + T.e, T.b * px + T.d * py + T.f]);
        const box = [Math.min(pts[0][0], pts[1][0]), Math.min(pts[0][1], pts[1][1]), Math.max(pts[0][0], pts[1][0]), Math.max(pts[0][1], pts[1][1])].map(Math.round);
        if (!window.__texts.has(s)) window.__texts.set(s, box);
      }
      return fill.call(this, s, x, y, ...rest);
    };
  }

  window.BK = { clamp, ease, easeIO, r, lerp, camera, frame, clip, cursor, spotlight, marker, enter, popout, drift, flow, sketch, ink, scene };
})();
