/* Hero photo: the dome + me, drawn on a canvas.
   · the photo's edge tiles dissolve into the page colour (follows day / night)
   · hovering the dome leaves a trail that turns into an ASCII dot grid, then fades back
   · hovering me turns all of me into ASCII and I do a little jump
   · the hole is see-through; it glows brighter as you get close, and clicking it opens About

   Swap the photo: replace assets/img/hero/hero-plate.webp (background, hole cut out)
   and hero-me.webp (just you, transparent), then update HOLE below. */

const PLATE = 'assets/img/hero/hero-plate.webp';
const ME = 'assets/img/hero/hero-me.webp';
const ASPECT = 3 / 4;                                   // photo width / height
const HOLE = { x: 0.4884, y: 0.3189, rx: 0.09, ry: 0.051 }; // hole centre + radii, as fractions of the photo
const RAMP = '·:-=+*#%@';                               // light → dense
const TILES_ACROSS = 30;                                // size of the dissolving edge tiles

const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const rgb = (s) => { const m = s.match(/\d+(\.\d+)?/g); if (m) return m.slice(0, 3).map(Number); const h = s.trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };

export async function initHero({ root, link, reduced = false }) {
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
  let plateCells = null, meCells = null, meHit = null, heat = null;
  let plateRange = [0, 1], meRange = [0, 1];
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
  let bg = [255, 255, 255], night = false;

  function readColours() {
    const cs = getComputedStyle(document.body);
    bg = rgb(cs.getPropertyValue('--bg') || '#ffffff');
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
      // wider dissolve on the sides + top, a short one at the bottom
      tileEdge[k] = Math.min(side / 4.5, top / 4.5, bottom / 2);
      const dx = (i + 0.5) / tCols - HOLE.x, dy = ((j + 0.5) * tile / H - HOLE.y) * (H / W);
      tileCentre[k] = Math.hypot(dx, dy);
    }
    // colour per ASCII cell
    const pd = sample(plate, cols, rows), md = sample(me, cols, rows);
    plateCells = pd; meCells = md;
    plateRange = lumRange(pd, 0.5); meRange = lumRange(md, 0.35);
    // finer mask of me for hover tests
    meHit = { w: 150, h: 200, d: sample(me, 150, 200) };
    heat = new Float32Array(cols * rows);
    bake(intro);
    dirty = true;
  }

  // draw the photo with its edge tiles dissolved (k = intro progress 0..1)
  function bake(k) {
    bx.globalCompositeOperation = 'source-over';
    bx.clearRect(0, 0, W, H);
    bx.drawImage(plate, 0, 0, W, H);
    bx.globalCompositeOperation = 'destination-out';
    for (let j = 0; j < tRows; j++) for (let i = 0; i < tCols; i++) {
      const n = j * tCols + i;
      const edge = clamp(tileEdge[n] * 1.15 + (tileRnd[n] - 0.5) * 0.9);
      const grow = reduced ? 1 : clamp((k * 1.75 - tileCentre[n] - tileRnd[n] * 0.25) / 0.2);
      const a = smooth(edge) * smooth(grow);
      if (a >= 0.999) continue;
      bx.fillStyle = `rgba(0,0,0,${1 - a})`;
      bx.fillRect(Math.floor(i * tile), Math.floor(j * tile), Math.ceil(tile) + 1, Math.ceil(tile) + 1);
    }
    bx.globalCompositeOperation = 'source-over';
  }
  const tileAlpha = (ci, cj) => {   // visible amount of the tile under an ASCII cell
    const i = ci >> 1, j = cj >> 1, n = j * tCols + i;
    if (n < 0 || n >= tileEdge.length) return 0;
    return smooth(clamp(tileEdge[n] * 1.15 + (tileRnd[n] - 0.5) * 0.9));
  };

  /* ---------- interaction state ---------- */
  let px = -1, py = -1, inside = false, overMe = false, overHole = false;
  let glow = 0, glowTarget = 0;
  let ascii = 0, asciiTarget = 0, touchAsciiUntil = 0;
  let jumpT = -1;
  let intro = reduced ? 1 : 0;
  let dirty = true, label = '';

  const isMe = (u, v) => {
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    const x = Math.min(meHit.w - 1, (u * meHit.w) | 0), y = Math.min(meHit.h - 1, (v * meHit.h) | 0);
    return meHit.d[(y * meHit.w + x) * 4 + 3] > 120;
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
    asciiTarget = overMe ? 1 : 0;
    // light gets brighter as you approach, full when you touch the hole
    glowTarget = overHole ? 1 : Math.pow(clamp(1 - (d - 1) / 4.5), 2);
    if (e.pointerType === 'mouse') setLabel(overHole ? 'about me ↗' : overMe ? 'hi!' : '');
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
    inside = overMe = overHole = false; asciiTarget = 0; glowTarget = 0; setLabel(''); dirty = true;
  }
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerleave', onLeave);
  root.addEventListener('pointerdown', (e) => {
    onMove(e);
    if (overMe) { jump(); if (e.pointerType !== 'mouse') { asciiTarget = 1; touchAsciiUntil = performance.now() + 1800; } }
  });
  link.addEventListener('focus', () => { glowTarget = 1; dirty = true; });
  link.addEventListener('blur', () => { glowTarget = 0; dirty = true; });
  addEventListener('tod', readColours);
  new ResizeObserver(resize).observe(root.parentElement);
  readColours();
  resize();

  /* ---------- drawing ---------- */
  function charFor(r, g, b, range) {
    let l = clamp(((r * 0.3 + g * 0.59 + b * 0.11) / 255 - range[0]) / (range[1] - range[0]));
    if (!night) l = 1 - l;                       // dense where it's darker on a light page, brighter on a dark one
    return RAMP[Math.min(RAMP.length - 1, (l * RAMP.length) | 0)];
  }
  function inkFor(r, g, b, lift = 0) {
    if (night) { const k = 0.25 + lift; return `${(r + (255 - r) * k) | 0},${(g + (255 - g) * k) | 0},${(b + (255 - b) * k) | 0}`; }
    const k = 0.62 - lift * 0.2; return `${(r * k) | 0},${(g * k) | 0},${(b * k) | 0}`;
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
    const bgS = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(baked, 0, 0);
    const fs = cell * 1.08;
    ctx.font = `700 ${fs}px "Space Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    // dome trail → ASCII
    let warm = false;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const n = j * cols + i, h = heat[n];
      if (h <= 0.01) continue;
      warm = true;
      const o = n * 4, a = plateCells[o + 3] / 255 * tileAlpha(i, j);
      if (a < 0.05) continue;
      const k = clamp(h * 1.4) * a, x = i * cell, y = j * cell;
      ctx.fillStyle = `rgba(${bg[0]},${bg[1]},${bg[2]},${k})`;
      ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
      const r = plateCells[o], g = plateCells[o + 1], b = plateCells[o + 2];
      ctx.fillStyle = `rgba(${inkFor(r, g, b)},${k})`;
      ctx.fillText(charFor(r, g, b, plateRange), x + cell / 2, y + cell / 2 + cell * 0.04);
    }

    // me (photo ↔ ASCII), with the jump
    const p = jumpPose(jumpT);
    ctx.save();
    ctx.translate(W / 2, H);
    ctx.scale(p.sx, p.sy);
    ctx.translate(-W / 2, -H + p.y * H);
    if (ascii < 0.999) { ctx.globalAlpha = 1 - ascii; ctx.drawImage(me, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (ascii > 0.001) {
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const o = (j * cols + i) * 4, a = meCells[o + 3] / 255;
        if (a < 0.35) continue;
        const x = i * cell, y = j * cell, k = ascii * Math.min(1, a * 1.3);
        ctx.fillStyle = `rgba(${bg[0]},${bg[1]},${bg[2]},${k})`;
        ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
        const r = meCells[o], g = meCells[o + 1], b = meCells[o + 2];
        ctx.fillStyle = `rgba(${inkFor(r, g, b, 0.15)},${k})`;
        ctx.fillText(charFor(r, g, b, meRange), x + cell / 2, y + cell / 2 + cell * 0.04);
      }
    }
    ctx.restore();

    // light from the hole
    if (glow > 0.003) {
      const hx = HOLE.x * W, hy = HOLE.y * H, rx = HOLE.rx * W, ry = HOLE.ry * H, t = now / 1000;
      // the opening fills with light
      ctx.save();
      ctx.beginPath(); ctx.ellipse(hx, hy, rx * 1.02, ry * 1.08, 0, 0, Math.PI * 2);
      const core = ctx.createRadialGradient(hx, hy, 0, hx, hy, rx);
      core.addColorStop(0, `rgba(255,255,246,${glow})`);
      core.addColorStop(1, `rgba(255,214,236,${glow * 0.85})`);
      ctx.fillStyle = core; ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = night ? 'lighter' : 'screen';
      // rays
      const rays = 14;
      for (let r = 0; r < rays; r++) {
        const a0 = (r / rays) * Math.PI * 2 + t * 0.12 + Math.sin(t * 0.7 + r) * 0.05;
        const len = rx * (2.2 + 3.8 * glow) * (0.7 + 0.3 * Math.sin(t * 1.3 + r * 1.7));
        const wdt = 0.07 + 0.04 * Math.sin(r * 2.3);
        const gr = ctx.createRadialGradient(hx, hy, rx * 0.6, hx, hy, len);
        gr.addColorStop(0, `rgba(255,246,226,${0.42 * glow})`);
        gr.addColorStop(1, 'rgba(255,246,226,0)');
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(hx, hy);
        ctx.lineTo(hx + Math.cos(a0 - wdt) * len, hy + Math.sin(a0 - wdt) * len * 0.8);
        ctx.lineTo(hx + Math.cos(a0 + wdt) * len, hy + Math.sin(a0 + wdt) * len * 0.8);
        ctx.closePath(); ctx.fill();
      }
      // halo
      const R = rx * (1.6 + 3.2 * glow);
      const halo = ctx.createRadialGradient(hx, hy, rx * 0.5, hx, hy, R);
      halo.addColorStop(0, `rgba(255,250,235,${0.75 * glow})`);
      halo.addColorStop(0.45, `rgba(255,200,225,${0.28 * glow})`);
      halo.addColorStop(1, 'rgba(255,200,225,0)');
      ctx.fillStyle = halo; ctx.fillRect(hx - R, hy - R, R * 2, R * 2);
      ctx.restore();
    }
    return warm;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (intro < 1 && document.body.classList.contains('ready')) { intro = Math.min(1, intro + dt / 1.6); bake(intro); dirty = true; }
    if (touchAsciiUntil && now > touchAsciiUntil) { touchAsciiUntil = 0; overMe = false; asciiTarget = 0; }
    const ga = glowTarget > glow ? 6 : 2.5;
    if (Math.abs(glowTarget - glow) > 0.002) { glow += (glowTarget - glow) * Math.min(1, dt * ga); dirty = true; }
    if (Math.abs(asciiTarget - ascii) > 0.002) { ascii += (asciiTarget - ascii) * Math.min(1, dt * 9); dirty = true; } else ascii = asciiTarget;
    if (jumpT >= 0) { jumpT += dt; if (jumpT > 0.9) jumpT = -1; dirty = true; }
    if (glow > 0.003) dirty = true; // rays drift
    if (dirty && W) {
      dirty = false;
      const warm = draw(now, dt);
      if (warm) {
        // the trail cools down slowly, like the bed sheet
        for (let n = 0; n < heat.length; n++) if (heat[n] > 0) heat[n] = Math.max(0, heat[n] - dt * 0.4);
        dirty = true;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  root.classList.add('is-live');
}
