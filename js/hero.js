/* Hero photo: the dome + me, drawn on a canvas.
   · the photo is a round cluster of tiles around the hole that dissolves into the page colour
   · hovering the dome leaves a trail of ASCII letters in the page colour, then fades back
   · getting close to me makes me glow like the hole (brighter the closer you get); hovering me makes me jump
   · the hole is see-through and glows brighter as you get close; clicking it enters the site (the zine)
   · clicking me opens About

   Swap the photo: replace assets/img/hero/hero-plate.webp (background, hole cut out)
   and hero-me.webp (just you, transparent), then update HOLE below. */

const PLATE = 'assets/img/hero/hero-plate.webp';
const ME = 'assets/img/hero/hero-me.webp';
const ASPECT = 3 / 4;                                   // photo width / height
const HOLE = { x: 0.4884, y: 0.3189, rx: 0.09, ry: 0.051 }; // hole centre + radii, as fractions of the photo
const RAMP = '·:-=+*#%@';                               // light → dense
const TILES_ACROSS = 30;                                // size of the dissolving tiles
const BLOB = 0.64;                                      // how far the tiles reach from the hole (fraction of photo width)
const LIGHT = [255, 244, 222];                          // colour of the glow (warm white)

const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const rgb = (s) => { const m = s.match(/\d+(\.\d+)?/g); if (m) return m.slice(0, 3).map(Number); const h = s.trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };

export async function initHero({ root, link, meLink, reduced = false }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Gwyn reaching up toward a glowing hole in a rainbow-tiled dome');
  root.prepend(canvas);
  const ctx = canvas.getContext('2d');

  // place the About link over the hole (keyboard + screen readers get a real link)
  Object.assign(link.style, {
    left: (HOLE.x - HOLE.rx) * 100 + '%', top: (HOLE.y - HOLE.ry) * 100 + '%',
    width: HOLE.rx * 200 + '%', height: HOLE.ry * 200 + '%',
  });

  const [plate, me] = await Promise.all([load(PLATE), load(ME)]);

  /* ---------- sizing + baked layers ---------- */
  let W = 0, H = 0, dpr = 1, tile = 0, cell = 0, cols = 0, rows = 0, tCols = 0, tRows = 0;
  let tileRnd = null, tileEdge = null, tileCentre = null;
  let plateCells = null, meHit = null, meDist = null, heat = null, tileA = null;
  let plateRange = [0, 1];
  // 5th–95th percentile brightness of a layer, so each layer uses the whole character ramp
  function lumRange(d, minA) {
    const v = [];
    for (let o = 0; o < d.length; o += 4) if (d[o + 3] / 255 > minA) v.push((d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 255);
    if (!v.length) return [0, 1];
    v.sort((a, b) => a - b);
    const lo = v[(v.length * 0.05) | 0], hi = v[(v.length * 0.95) | 0];
    return [lo, Math.max(lo + 0.05, hi)];
  }
  const baked = document.createElement('canvas'), bx = baked.getContext('2d');
  const tmp = document.createElement('canvas'), tx = tmp.getContext('2d', { willReadFrequently: true });
  let bg = [255, 255, 255], ink = [14, 14, 14], night = false;
  // glow layers around my outline: a tight rim and a soft aura
  const aura = document.createElement('canvas'), ax = aura.getContext('2d');
  const rim = document.createElement('canvas'), rx3 = rim.getContext('2d');
  // me with my bottom edge faded out (used while I'm in the air)
  const lift = document.createElement('canvas'), lx = lift.getContext('2d');
  // the hole's light is drawn small, faded at its edges, then scaled up (soft edges, no hard wedges)
  const LS = 3;
  const glowC = document.createElement('canvas'), gx = glowC.getContext('2d');

  function readColours() {
    const cs = getComputedStyle(document.body);
    bg = rgb(cs.getPropertyValue('--bg') || '#ffffff');
    ink = rgb(cs.getPropertyValue('--ink') || '#0e0e0e');
    night = (bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11) < 110;
    dirty = true;
  }

  function sample(img, cw, ch) {
    tmp.width = cw; tmp.height = ch;
    tx.clearRect(0, 0, cw, ch);
    tx.imageSmoothingQuality = 'high';
    tx.drawImage(img, 0, 0, cw, ch);
    return tx.getImageData(0, 0, cw, ch).data;
  }

  function resize() {
    const r = root.getBoundingClientRect();
    const h = r.height, w = h * ASPECT;
    if (!h) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = Math.round(w * dpr); H = Math.round(h * dpr);
    canvas.width = W; canvas.height = H;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    root.style.width = w + 'px';
    baked.width = W; baked.height = H;
    tCols = TILES_ACROSS; tile = W / tCols; tRows = Math.ceil(H / tile);
    cell = tile / 2; cols = tCols * 2; rows = Math.ceil(H / cell);
    // per-tile randomness + how close each tile is to the edge / centre
    tileRnd = new Float32Array(tCols * tRows); tileEdge = new Float32Array(tCols * tRows); tileCentre = new Float32Array(tCols * tRows);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let j = 0; j < tRows; j++) for (let i = 0; i < tCols; i++) {
      const k = j * tCols + i;
      tileRnd[k] = rnd();
      const side = Math.min(i, tCols - 1 - i), top = j, bottom = tRows - 1 - j;
      tileEdge[k] = Math.min(side / 2, top / 2, bottom / 2);   // never a hard edge at the photo border
      const dx = (i + 0.5) / tCols - HOLE.x, dy = ((j + 0.5) * tile / H - HOLE.y) * (H / W);
      tileCentre[k] = Math.hypot(dx, dy);
    }
    // how much of each tile shows once the intro is done: a round, ragged cluster around the hole
    tileA = new Float32Array(tCols * tRows);
    for (let n = 0; n < tileA.length; n++) tileA[n] = tileShown(n, 1);
    // colour per ASCII cell
    const pd = sample(plate, cols, rows);
    plateCells = pd; plateRange = lumRange(pd, 0.5);
    // finer mask of me for hover tests, plus how far every point is from me
    meHit = { w: 150, h: 200, d: sample(me, 150, 200) };
    meDist = distanceField(meHit);
    // glow layers
    buildGlow();
    heat = new Float32Array(cols * rows);
    bake(intro);
    dirty = true;
  }

  function tileShown(n, k) {
    if (reduced) k = 1;
    const edge = smooth(clamp(tileEdge[n] + (tileRnd[n] - 0.5) * 0.6));
    const grow = smooth(clamp((k * BLOB - tileCentre[n] - tileRnd[n] * 0.25) / 0.2));
    return edge * grow;
  }
  // chamfer distance from every mask cell to the nearest pixel of me (in mask cells)
  function distanceField({ w, h, d }) {
    const D = new Float32Array(w * h), BIG = 1e6;
    for (let n = 0; n < w * h; n++) D[n] = d[n * 4 + 3] > 120 ? 0 : BIG;
    const a = 1, b = Math.SQRT2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = y * w + x; let v = D[n];
      if (x > 0) v = Math.min(v, D[n - 1] + a);
      if (y > 0) { v = Math.min(v, D[n - w] + a); if (x > 0) v = Math.min(v, D[n - w - 1] + b); if (x < w - 1) v = Math.min(v, D[n - w + 1] + b); }
      D[n] = v;
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const n = y * w + x; let v = D[n];
      if (x < w - 1) v = Math.min(v, D[n + 1] + a);
      if (y < h - 1) { v = Math.min(v, D[n + w] + a); if (x < w - 1) v = Math.min(v, D[n + w + 1] + b); if (x > 0) v = Math.min(v, D[n + w - 1] + b); }
      D[n] = v;
    }
    return D;
  }
  // my silhouette in the glow colour at low resolution; scaling it back up makes it soft (works in every browser)
  function silhouette(c, x, scale) {
    c.width = Math.max(8, Math.round(W * scale)); c.height = Math.max(8, Math.round(H * scale));
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(me, 0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = `rgb(${LIGHT})`; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-over';
  }
  function buildGlow() {
    glowC.width = Math.ceil(W / LS); glowC.height = Math.ceil(H / LS);
    lift.width = W; lift.height = H;
    silhouette(rim, rx3, 1 / 6);
    silhouette(aura, ax, 1 / 16);
  }

  // the light: soft rays + a bright halo, used by the hole and by me
  function light(c, x, y, r, k, t, rays, seed) {
    const L = LIGHT.join(',');
    // rays take the brightest value where they overlap (not the sum), so there are no bright seams
    const op = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighten';
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI * 2 + t * 0.12 + Math.sin(t * 0.7 + i + seed) * 0.05 + seed;
      const len = r * (2.6 + 5.2 * k) * (0.7 + 0.3 * Math.sin(t * 1.3 + i * 1.7 + seed));
      const wdt = 0.08 + 0.045 * Math.sin(i * 2.3 + seed);
      const gr = c.createRadialGradient(x, y, r * 0.5, x, y, len);
      gr.addColorStop(0, `rgba(${L},${0.8 * k})`);
      gr.addColorStop(1, `rgba(${L},0)`);
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(x, y);
      c.lineTo(x + Math.cos(a0 - wdt) * len, y + Math.sin(a0 - wdt) * len * 0.8);
      c.lineTo(x + Math.cos(a0 + wdt) * len, y + Math.sin(a0 + wdt) * len * 0.8);
      c.closePath(); c.fill();
    }
    c.globalCompositeOperation = op;
    const R = r * (2 + 4.5 * k);
    const halo = c.createRadialGradient(x, y, r * 0.3, x, y, R);
    halo.addColorStop(0, `rgba(255,255,250,${Math.min(1, 1.1 * k)})`);
    halo.addColorStop(0.35, `rgba(${L},${0.55 * k})`);
    halo.addColorStop(0.7, `rgba(255,205,228,${0.18 * k})`);
    halo.addColorStop(1, 'rgba(255,205,228,0)');
    c.fillStyle = halo; c.fillRect(x - R, y - R, R * 2, R * 2);
  }

  // draw the photo with its tiles dissolved (k = intro progress 0..1)
  function bake(k) {
    bx.globalCompositeOperation = 'source-over';
    bx.clearRect(0, 0, W, H);
    bx.drawImage(plate, 0, 0, W, H);
    bx.globalCompositeOperation = 'destination-out';
    for (let j = 0; j < tRows; j++) for (let i = 0; i < tCols; i++) {
      const n = j * tCols + i;
      const a = tileShown(n, k);
      if (a >= 0.999) continue;
      bx.fillStyle = `rgba(0,0,0,${1 - a})`;
      bx.fillRect(Math.floor(i * tile), Math.floor(j * tile), Math.ceil(tile) + 1, Math.ceil(tile) + 1);
    }
    bx.globalCompositeOperation = 'source-over';
  }
  const tileAlpha = (ci, cj) => {   // visible amount of the tile under an ASCII cell
    const i = ci >> 1, j = cj >> 1, n = j * tCols + i;
    if (n < 0 || n >= tileEdge.length) return 0;
    return tileA[n];
  };

  /* ---------- interaction state ---------- */
  let px = -1, py = -1, inside = false, overMe = false, overHole = false;
  let glow = 0, glowTarget = 0;
  let meGlow = 0, meGlowTarget = 0, touchGlowUntil = 0;
  let jumpT = -1;
  let intro = reduced ? 1 : 0;
  let dirty = true, label = '';

  const isMe = (u, v) => {
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    const x = Math.min(meHit.w - 1, (u * meHit.w) | 0), y = Math.min(meHit.h - 1, (v * meHit.h) | 0);
    return meHit.d[(y * meHit.w + x) * 4 + 3] > 120;
  };
  const meNear = (u, v) => {   // distance to me, as a fraction of the photo width
    const x = clamp((u * meHit.w) | 0, 0, meHit.w - 1), y = clamp((v * meHit.h) | 0, 0, meHit.h - 1);
    return meDist[y * meHit.w + x] / meHit.w;
  };
  const holeDist = (u, v) => Math.hypot((u - HOLE.x) / HOLE.rx, (v - HOLE.y) / HOLE.ry);
  const jump = () => { if (!reduced && (jumpT < 0 || jumpT > 0.6)) jumpT = 0; };
  const setLabel = (t) => { if (t !== label) { label = t; dispatchEvent(new CustomEvent('cursor:label', { detail: t })); } };

  function onMove(e) {
    const r = canvas.getBoundingClientRect();
    const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    inside = u >= 0 && u <= 1 && v >= 0 && v <= 1;
    const d = holeDist(u, v);
    overHole = d <= 1.05;
    const me2 = !overHole && isMe(u, v);
    if (me2 && !overMe) jump();
    overMe = me2;
    // I glow as you come closer, fully when you're on me
    meGlowTarget = overMe ? 1 : overHole ? 0 : Math.pow(clamp(1 - meNear(u, v) / 0.2), 2) * 0.75;
    // light gets brighter as you approach, full when you touch the hole
    glowTarget = overHole ? 1 : Math.pow(clamp(1 - (d - 1) / 4.5), 2);
    if (e.pointerType === 'mouse') setLabel(overHole ? 'enter ↓' : overMe ? 'about me ↗' : '');
    // dome trail: warm up the cells around the cursor
    if (!overMe && !overHole && inside) {
      const cx = u * cols, cy = v * H / cell, R = 4.2;
      for (let j = Math.max(0, (cy - R) | 0); j <= Math.min(rows - 1, (cy + R) | 0); j++)
        for (let i = Math.max(0, (cx - R) | 0); i <= Math.min(cols - 1, (cx + R) | 0); i++) {
          const f = 1 - Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / R;
          if (f > 0) { const n = j * cols + i; heat[n] = Math.min(1.25, heat[n] + f * 0.55); }
        }
    }
    px = u; py = v; dirty = true;
  }
  function onLeave() {
    inside = overMe = overHole = false; meGlowTarget = 0; glowTarget = 0; setLabel(''); dirty = true;
  }
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerleave', onLeave);
  let lastPointer = 'mouse';
  root.addEventListener('pointerdown', (e) => {
    lastPointer = e.pointerType || 'mouse';
    onMove(e);
    if (overMe) { jump(); if (e.pointerType !== 'mouse') { meGlowTarget = 1; touchGlowUntil = performance.now() + 1800; } }
  });
  // clicking me opens About (on touch, after the jump so you see it)
  root.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const r = canvas.getBoundingClientRect();
    if (!isMe((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)) return;
    const go = () => { location.href = meLink ? meLink.href : 'about.html'; };
    if (lastPointer !== 'mouse' && !reduced) setTimeout(go, 480); else go();
  });
  link.addEventListener('focus', () => { glowTarget = 1; dirty = true; });
  link.addEventListener('blur', () => { glowTarget = 0; dirty = true; });
  if (meLink) {
    meLink.addEventListener('focus', () => { meGlowTarget = 1; dirty = true; });
    meLink.addEventListener('blur', () => { meGlowTarget = 0; dirty = true; });
  }
  addEventListener('tod', readColours);
  new ResizeObserver(resize).observe(root.parentElement);
  readColours();
  resize();

  /* ---------- drawing ---------- */
  function charFor(r, g, b, range) {
    let l = clamp(((r * 0.3 + g * 0.59 + b * 0.11) / 255 - range[0]) / (range[1] - range[0]));
    return RAMP[Math.min(RAMP.length - 1, (l * RAMP.length) | 0)];
  }
  // letter in the page colour, with a faint shadow in the text colour so it reads on the tiles
  const sh = () => Math.max(1, dpr * 0.8);
  function glyph(ch, x, y, k) {
    ctx.fillStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${0.28 * k})`;
    ctx.fillText(ch, x + sh(), y + sh());
    ctx.fillStyle = `rgba(${bg[0]},${bg[1]},${bg[2]},${k})`;
    ctx.fillText(ch, x, y);
  }

  // the jump: squash, launch, hang, land, settle
  function jumpPose(t) {
    if (t < 0) return { y: 0, sx: 1, sy: 1 };
    const s = t / 0.9;
    if (s >= 1) return { y: 0, sx: 1, sy: 1 };
    if (s < 0.14) { const q = Math.sin((s / 0.14) * Math.PI / 2); return { y: 0, sx: 1 + 0.035 * q, sy: 1 - 0.05 * q }; }
    if (s < 0.8) { const a = (s - 0.14) / 0.66, up = Math.sin(a * Math.PI); return { y: -0.085 * up, sx: 1 - 0.02 * up, sy: 1 + 0.04 * up * (1 - a) }; }
    const b = (s - 0.8) / 0.2, q = Math.sin(b * Math.PI); return { y: 0, sx: 1 + 0.03 * q, sy: 1 - 0.04 * q };
  }

  function draw(now, dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(baked, 0, 0);
    const fs = cell * 1.4;
    ctx.font = `700 ${fs}px "Space Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    // dome trail: the photo turns into pixels with ASCII letters on top
    let warm = false;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const n = j * cols + i, h = heat[n];
      if (h <= 0.01) continue;
      warm = true;
      const o = n * 4, a = plateCells[o + 3] / 255 * tileAlpha(i, j);
      if (a < 0.05) continue;
      const k = clamp(h * 1.4) * a, x = i * cell, y = j * cell;
      const r = plateCells[o], g = plateCells[o + 1], b = plateCells[o + 2];
      ctx.fillStyle = `rgba(${r},${g},${b},${k})`;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
      glyph(charFor(r, g, b, plateRange), x + cell / 2, y + cell / 2 + cell * 0.04, k);
    }

    // light from the hole (behind me)
    if (glow > 0.003) {
      const hx = HOLE.x * W, hy = HOLE.y * H, rx = HOLE.rx * W, ry = HOLE.ry * H, t = now / 1000;
      // the opening fills with light
      ctx.save();
      ctx.beginPath(); ctx.ellipse(hx, hy, rx * 1.02, ry * 1.08, 0, 0, Math.PI * 2);
      const core = ctx.createRadialGradient(hx, hy, 0, hx, hy, rx);
      core.addColorStop(0, `rgba(255,255,252,${glow * 0.92})`);
      core.addColorStop(1, `rgba(${LIGHT.join(',')},${glow * 0.92})`);
      ctx.fillStyle = core; ctx.fill();
      ctx.restore();
      // rays + halo, small and soft, fading out well before the photo's edge
      const gw = glowC.width, gh = glowC.height;
      gx.setTransform(1, 0, 0, 1, 0, 0);
      gx.globalCompositeOperation = 'source-over';
      gx.clearRect(0, 0, gw, gh);
      gx.setTransform(1 / LS, 0, 0, 1 / LS, 0, 0);
      gx.globalCompositeOperation = 'lighter';
      light(gx, hx, hy, rx, glow * 0.82, t, 16, 0);
      gx.setTransform(1, 0, 0, 1, 0, 0);
      gx.globalCompositeOperation = 'destination-in';
      const fade = gx.createRadialGradient(hx / LS, hy / LS, W * 0.08 / LS, hx / LS, hy / LS, W * 0.5 / LS);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(0.55, 'rgba(0,0,0,0.55)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      gx.fillStyle = fade; gx.fillRect(0, 0, gw, gh);
      gx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(glowC, 0, 0, W, H);
      ctx.restore();
    }

    // me, with the jump and a glowing outline
    const p = jumpPose(jumpT);
    ctx.save();
    ctx.translate(W / 2, H);
    ctx.scale(p.sx, p.sy);
    ctx.translate(-W / 2, -H + p.y * H);
    if (meGlow > 0.003) {
      const pulse = 0.94 + 0.06 * Math.sin(now / 1000 * 2.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = Math.min(1, meGlow * 0.4 * pulse);   // soft spread
      ctx.drawImage(aura, -W * 0.035, -H * 0.016, W * 1.07, H * 1.032);
      ctx.globalAlpha = Math.min(1, meGlow * 0.8 * pulse);
      ctx.drawImage(aura, -W * 0.012, -H * 0.006, W * 1.024, H * 1.012);
      ctx.globalAlpha = Math.min(1, meGlow * 0.95 * pulse);
      ctx.drawImage(rim, -W * 0.006, -H * 0.003, W * 1.012, H * 1.006);
      ctx.restore();
    }
    if (p.y < -0.001) {
      // in the air: fade my bottom edge so the cut-off doesn't show
      const f = Math.min(1, -p.y / 0.085), fh = H * (0.04 + 0.1 * f);
      lx.globalCompositeOperation = 'source-over';
      lx.clearRect(0, 0, W, H);
      lx.drawImage(me, 0, 0, W, H);
      lx.globalCompositeOperation = 'destination-out';
      const g = lx.createLinearGradient(0, H - fh, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
      lx.fillStyle = g; lx.fillRect(0, H - fh, W, fh);
      lx.globalCompositeOperation = 'source-over';
      ctx.drawImage(lift, 0, 0);
    } else ctx.drawImage(me, 0, 0, W, H);
    ctx.restore();
    return warm;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (intro < 1 && document.body.classList.contains('ready')) { intro = Math.min(1, intro + dt / 1.6); bake(intro); dirty = true; }
    if (touchGlowUntil && now > touchGlowUntil) { touchGlowUntil = 0; overMe = false; meGlowTarget = 0; }
    const ga = glowTarget > glow ? 6 : 2.5;
    if (Math.abs(glowTarget - glow) > 0.002) { glow += (glowTarget - glow) * Math.min(1, dt * ga); dirty = true; }
    if (Math.abs(meGlowTarget - meGlow) > 0.002) { meGlow += (meGlowTarget - meGlow) * Math.min(1, dt * (meGlowTarget > meGlow ? 6 : 2.5)); dirty = true; } else meGlow = meGlowTarget;
    if (meGlow > 0.003) dirty = true; // the light moves
    if (jumpT >= 0) { jumpT += dt; if (jumpT > 0.9) jumpT = -1; dirty = true; }
    if (glow > 0.003) dirty = true; // rays drift
    if (dirty && W) {
      dirty = false;
      const warm = draw(now, dt);
      if (warm) {
        // the trail cools down slowly, like the bed sheet
        for (let n = 0; n < heat.length; n++) if (heat[n] > 0) heat[n] = Math.max(0, heat[n] - dt * 0.85);
        dirty = true;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  root.classList.add('is-live');
}
