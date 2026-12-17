/* Canvas-drawn textures for the room: wall words (in the site's fonts),
   rugs, the scoby lamp, the sky outside the window, gallery cards, etc. */
import * as THREE from 'three';

export const FONT = {
  sans: '"Inter Tight", system-ui, sans-serif',
  serif: '"Instrument Serif", Georgia, serif',
  mono: '"Space Mono", ui-monospace, monospace',
  hand: '"Permanent Marker", cursive',
};
export const INK = '#0e0e0e', ACCENT = '#F85D8E', PAPER = '#f4efe6';
export const WALL = '#141316', WALL_INK = '#f7f4ee';   // black walls, white lettering

export async function loadFonts() {
  await Promise.all([
    document.fonts.load(`700 100px ${FONT.sans}`),
    document.fonts.load(`600 100px ${FONT.sans}`),
    document.fonts.load(`italic 400 100px ${FONT.serif}`),
    document.fonts.load(`400 100px ${FONT.serif}`),
    document.fonts.load(`700 100px ${FONT.mono}`),
    document.fonts.load(`400 100px ${FONT.hand}`),
  ]).catch(() => {});
}

export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export function canvasTex(w, h, draw, opts = {}) {
  const c = makeCanvas(w, h);
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
  return t;
}

/* seeded random so the room looks the same on every visit */
export function rng(seed = 7) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function tracked(x, text, px, py, track) {
  // canvas letterSpacing is not everywhere yet: draw letter by letter
  let cx = px;
  for (const ch of text) { x.fillText(ch, cx, py); cx += x.measureText(ch).width + track; }
  return cx - px - track;
}
function trackedStroke(x, text, px, py, track) {
  let cx = px;
  for (const ch of text) { x.strokeText(ch, cx, py); cx += x.measureText(ch).width + track; }
}
function measureTracked(x, text, track) { let w = 0; for (const ch of text) w += x.measureText(ch).width + track; return w - track; }

/* ---------- wall words ---------- */
export function welcomeTex(lines, sub) {
  return canvasTex(2048, 1024, (x, w, h) => {
    x.fillStyle = WALL_INK; x.textBaseline = 'alphabetic';
    // both lines the same size: as big as fits (the second line starts after the two stars)
    const STAR = 320, track = (s) => -s * 0.06;
    x.font = `700 100px ${FONT.sans}`;
    const w1 = measureTracked(x, lines[0], track(100)) / 100, w2 = measureTracked(x, lines[1], track(100)) / 100;
    const s = Math.min(330, (w - 80) / w1, (w - 80 - STAR) / w2);
    x.font = `700 ${s}px ${FONT.sans}`;
    const y1 = 40 + s * 0.78, y2 = y1 + s * 0.98;
    tracked(x, lines[0], 40, y1, track(s));
    star(x, 120, y2 - s * 0.45, 62, WALL_INK, true); star(x, 270, y2 - s * 0.36, 46, ACCENT, true);
    x.fillStyle = WALL_INK; tracked(x, lines[1], 40 + STAR, y2, track(s));
    x.font = `italic 400 120px ${FONT.serif}`;
    x.fillText(sub, 46, y2 + 190);
  });
}
export function wordTex(text, { outline = false, size = 300, color = WALL_INK, w = 2048, h = 512, font = FONT.sans, weight = 700, track = -18 } = {}) {
  return canvasTex(w, h, (x) => {
    x.font = `${weight} ${size}px ${font}`;
    x.textBaseline = 'middle';
    const tw = measureTracked(x, text, track);
    const k = Math.min(1, (w - 60) / tw);
    x.font = `${weight} ${size * k}px ${font}`;
    const tw2 = measureTracked(x, text, track * k);
    x.fillStyle = color; x.strokeStyle = color; x.lineWidth = 12 * k; x.lineJoin = 'round';
    if (outline) trackedStroke(x, text, (w - tw2) / 2, h / 2, track * k);
    else tracked(x, text, (w - tw2) / 2, h / 2, track * k);
  });
}
// a two-line wall sign with a hand-drawn arrow underneath, pointing right (at the TV)
export function signTex(lines, { w = 1024, h = 768 } = {}) {
  return canvasTex(w, h, (x) => {
    x.fillStyle = WALL_INK; x.textBaseline = 'alphabetic';
    const size = 190;
    x.font = `700 ${size}px ${FONT.sans}`;
    const k = Math.min(1, ...lines.map((l) => (w - 40) / measureTracked(x, l, -12)));
    x.font = `700 ${size * k}px ${FONT.sans}`;
    lines.forEach((l, i) => tracked(x, l, 20, 190 + i * size * k * 0.92, -12 * k));
    // arrow: a loose curve swooping right, with an open head
    x.strokeStyle = WALL_INK; x.lineWidth = 22; x.lineCap = 'round'; x.lineJoin = 'round';
    const y0 = 190 + lines.length * size * k * 0.92 + 40;
    x.beginPath(); x.moveTo(120, y0); x.bezierCurveTo(260, y0 + 150, 620, y0 + 170, w - 90, y0 + 70); x.stroke();
    x.beginPath(); x.moveTo(w - 230, y0 + 20); x.lineTo(w - 90, y0 + 70); x.lineTo(w - 200, y0 + 175); x.stroke();
  });
}
export function star(x, cx, cy, r, color, fill) {
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  x.closePath();
  if (fill) { x.fillStyle = color; x.fill(); } else { x.strokeStyle = color; x.stroke(); }
}

/* ---------- surfaces ---------- */
export function floorTex() {
  // black and white checkerboard tiles with thin grout lines and a little wear
  return canvasTex(1024, 1024, (x, w, h) => {
    const r = rng(3), n = 8, t = w / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const dark = (i + j) % 2 === 1;
      x.fillStyle = dark ? '#1d1c20' : '#f4f1ea';
      x.fillRect(i * t, j * t, t, t);
      // soft sheen + speckle so the tiles don't look flat
      const g = x.createLinearGradient(i * t, j * t, (i + 1) * t, (j + 1) * t);
      g.addColorStop(0, dark ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.35)');
      g.addColorStop(1, 'rgba(0,0,0,.04)');
      x.fillStyle = g; x.fillRect(i * t, j * t, t, t);
      for (let k = 0; k < 60; k++) { x.fillStyle = dark ? `rgba(255,255,255,${r() * 0.05})` : `rgba(0,0,0,${r() * 0.04})`; x.fillRect(i * t + r() * t, j * t + r() * t, 2, 2); }
    }
    x.strokeStyle = 'rgba(120,115,110,.55)'; x.lineWidth = 3;
    for (let k = 0; k <= n; k++) {
      x.beginPath(); x.moveTo(k * t, 0); x.lineTo(k * t, h); x.stroke();
      x.beginPath(); x.moveTo(0, k * t); x.lineTo(w, k * t); x.stroke();
    }
  }, { repeat: [2, 2] });
}
export function wallTex(base = WALL) {
  return canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.02})`; x.fillRect(r() * w, r() * h, 2, 2); }
  }, { repeat: [3, 2] });
}
export function woodTex(c1 = '#b9824f', c2 = '#a8723f') {
  return canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = c1; x.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 40; i++) {
      x.strokeStyle = c2; x.globalAlpha = 0.25 + r() * 0.35; x.lineWidth = 1 + r() * 3;
      const y = r() * h; x.beginPath(); x.moveTo(0, y);
      x.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 20, w * 0.7, y + (r() - 0.5) * 20, w, y + (r() - 0.5) * 10); x.stroke();
    }
    x.globalAlpha = 1;
  });
}

/* ---------- rugs ---------- */
/* a rust-red floral rug, a nod to the desktop e-rug */
export function persianRug(w = 1024, h = 720) {
  const c = makeCanvas(w, h), x = c.getContext('2d'), r = rng(42);
  x.fillStyle = '#9a4a33'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '60,20,10' : '200,120,90'},${r() * 0.12})`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 8 + r() * 30); }
  // border
  x.strokeStyle = '#e9dcc0'; x.lineWidth = 10; x.strokeRect(28, 28, w - 56, h - 56);
  x.strokeStyle = '#2d3a55'; x.lineWidth = 22; x.strokeRect(52, 52, w - 104, h - 104);
  x.strokeStyle = '#e9dcc0'; x.lineWidth = 4; x.strokeRect(70, 70, w - 140, h - 140);
  // little florals
  for (let i = 0; i < 170; i++) {
    const px = 90 + r() * (w - 180), py = 90 + r() * (h - 180), s = 5 + r() * 9;
    const col = ['#efe3c8', '#d8c9a6', '#2d3a55', '#f2c66d'][Math.floor(r() * 4)];
    x.fillStyle = col;
    for (let p = 0; p < 6; p++) { const a = (p / 6) * Math.PI * 2; x.beginPath(); x.ellipse(px + Math.cos(a) * s, py + Math.sin(a) * s, s * 0.55, s * 0.3, a, 0, 7); x.fill(); }
    x.fillStyle = '#7a2f1f'; x.beginPath(); x.arc(px, py, s * 0.35, 0, 7); x.fill();
  }
  // medallion
  x.save(); x.translate(w / 2, h / 2);
  x.fillStyle = '#2d3a55'; x.beginPath(); x.ellipse(0, 0, 130, 95, 0, 0, 7); x.fill();
  x.strokeStyle = '#efe3c8'; x.lineWidth = 6; x.beginPath(); x.ellipse(0, 0, 112, 78, 0, 0, 7); x.stroke();
  x.fillStyle = '#f2c66d'; x.beginPath(); x.ellipse(0, 0, 40, 30, 0, 0, 7); x.fill();
  x.restore();
  return c;
}
// the floor rug: a woven body with a black/pink stripe at each end, and loose warp ends (fringe)
// past both short edges. The fringe area is transparent between the strands.
export const RUG_FRINGE = 64;                     // px of fringe at each end (rug body is 1280 tall)
export function connectRug(lines, w = 1024, h = 1280 + RUG_FRINGE * 2, photo = null) {
  const c = makeCanvas(w, h), x = c.getContext('2d'), r = rng(9), F = RUG_FRINGE, bh = h - F * 2;
  x.clearRect(0, 0, w, h);
  // warp ends: pairs of cream threads, knotted at the rug edge, a little uneven at the tips
  const fringe = (y0, dir) => {
    x.lineCap = 'round';
    for (let k = 0, X = 22; X < w - 18; X += 15, k++) {
      const len = F * (0.78 + r() * 0.2), sway = (r() - 0.5) * 6;
      x.strokeStyle = k % 2 ? '#e9dfcc' : '#f3ece0'; x.lineWidth = 4.5;
      [-2.5, 2.5].forEach((o) => { x.beginPath(); x.moveTo(X + o, y0); x.quadraticCurveTo(X + o + sway * 0.5, y0 + dir * len * 0.5, X + o + sway, y0 + dir * len); x.stroke(); });
      if (k % 2 === 0) { x.fillStyle = '#ddd2bd'; x.beginPath(); x.arc(X + 7, y0 + dir * 9, 6, 0, Math.PI * 2); x.fill(); }
    }
  };
  fringe(F, -1); fringe(h - F, 1);
  x.save(); x.translate(0, F);
  x.fillStyle = '#f3ece0'; x.fillRect(0, 0, w, bh);
  for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(80,60,40,${r() * 0.07})`; x.fillRect(r() * w, r() * bh, 2, 6 + r() * 10); }
  // your own photo, woven in edge to edge inside the border
  if (photo) {
    const iw = w - 140, ih = bh - 140, s = Math.max(iw / photo.width, ih / photo.height);
    x.save(); x.beginPath(); x.rect(70, 70, iw, ih); x.clip();
    x.drawImage(photo, 70 + (iw - photo.width * s) / 2, 70 + (ih - photo.height * s) / 2, photo.width * s, photo.height * s);
    x.globalAlpha = 0.16; for (let yy = 70; yy < bh - 70; yy += 6) { x.fillStyle = yy % 12 ? '#000' : '#fff'; x.fillRect(70, yy, iw, 2); }
    x.restore();
  }
  x.strokeStyle = INK; x.lineWidth = 14; x.strokeRect(40, 40, w - 80, bh - 80);
  x.lineWidth = 4; x.strokeRect(70, 70, w - 140, bh - 140);
  if (photo) { x.restore(); return c; }
  // tufted checker stripe at both ends
  const SY = 140, SH = 50;
  [SY, bh - SY - SH].forEach((y) => { for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? ACCENT : INK; x.fillRect(70 + (i * (w - 140)) / 12, y, (w - 140) / 12, SH); } });
  // the words (with a little picture icon), centred between the stripes
  const top = SY + SH, bottom = bh - SY - SH, blockH = 200 + 60 + 125 + 180 + 110 + 15;
  const T0 = top + (bottom - top - blockH) / 2;
  x.strokeStyle = INK; x.lineWidth = 16; x.lineJoin = 'round';
  x.strokeRect(w / 2 - 130, T0, 260, 200);
  x.fillStyle = ACCENT; x.beginPath(); x.arc(w / 2 + 60, T0 + 55, 26, 0, Math.PI * 2); x.fill();
  x.fillStyle = INK; x.beginPath(); x.moveTo(w / 2 - 122, T0 + 192); x.lineTo(w / 2 - 40, T0 + 95); x.lineTo(w / 2 + 20, T0 + 160); x.lineTo(w / 2 + 60, T0 + 125); x.lineTo(w / 2 + 122, T0 + 192); x.closePath(); x.fill();
  x.font = `700 170px ${FONT.sans}`; x.textBaseline = 'alphabetic';
  lines.forEach((l, i) => { const tw = measureTracked(x, l, -10); tracked(x, l, (w - tw) / 2, T0 + 385 + i * 180, -10); });
  x.font = `italic 400 64px ${FONT.serif}`;
  const sub = 'drag me · or click to add your photo';
  x.fillText(sub, (w - x.measureText(sub).width) / 2, T0 + 675);
  x.restore();
  return c;
}
export function fringeTex() {
  return canvasTex(256, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.strokeStyle = '#efe6d4'; x.lineWidth = 3;
    for (let i = 4; i < w; i += 7) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 1, h - 4); x.stroke(); }
  });
}

/* ---------- thermochromic bed sheet ---------- */
export function sheetLayers(w = 768, h = 640) {
  const base = makeCanvas(w, h), b = base.getContext('2d');
  const reveal = makeCanvas(w, h), v = reveal.getContext('2d');
  const yarn = (x, c1, c2) => {
    x.fillStyle = c1; x.fillRect(0, 0, w, h);
    x.fillStyle = c2; for (let i = 0; i < w; i += 24) x.fillRect(i, 0, 12, h);   // two-tone yarn
  };
  yarn(b, '#a3a7ae', 'rgba(70,75,85,.14)');      // resting: grey
  yarn(v, '#f7b3c9', 'rgba(200,70,120,.12)');     // warmed: light pink
  // hidden word woven in, shown as it warms up
  v.fillStyle = '#ffffff'; v.font = `700 ${h * 0.42}px ${FONT.sans}`; v.textBaseline = 'middle';
  const t = 'Hi'; v.fillText(t, (w - v.measureText(t).width) / 2, h * 0.5);
  // same tabby + twill weave as the loft carpet, at the same thread size
  const o = weaveOverlay(w, h, 8, 104);
  b.drawImage(o, 0, 0); v.drawImage(o, 0, 0);
  return { base, reveal };
}

/* ---------- woven carpet (tabby + twill bands, thermochromic) ---------- */
// thread shading only (light and shadow, mostly transparent), so it can sit over any colour or picture
export function weaveOverlay(w, h, s = 5, band = 64, allTwill = false) {
  const c = makeCanvas(w, h), x = c.getContext('2d'), r = rng(31);
  for (let j = 0; j * s < h; j++) {
    const twill = allTwill || Math.floor((j * s) / band) % 2 === 1;   // bands alternate: tabby, then 2/2 twill
    for (let i = 0; i * s < w; i++) {
      const over = twill ? ((i + j) % 4) < 2 : (i + j) % 2 === 0;
      const px = i * s, py = j * s;
      // the thread on top: weft runs across, warp runs down
      x.fillStyle = over ? `rgba(255,255,255,${0.12 + r() * 0.05})` : `rgba(0,0,0,${0.1 + r() * 0.05})`;
      if (over) x.fillRect(px, py + 1, s, s - 2); else x.fillRect(px + 1, py, s - 2, s);
      x.fillStyle = 'rgba(0,0,0,.16)';
      if (over) x.fillRect(px, py + s - 1, s, 1); else x.fillRect(px + s - 1, py, 1, s);
    }
    // a thin line between bands
    if (!allTwill && (j * s) % band === 0) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, j * s, w, 1); }
  }
  return c;
}
// base (resting colour) + reveal (colour when warmed by hovering); with a picture, reveal is its inverse
export function carpetLayers(w, h, img, overlay) {
  const base = makeCanvas(w, h), b = base.getContext('2d');
  const reveal = makeCanvas(w, h), v = reveal.getContext('2d');
  if (img) {
    const k = Math.max(w / img.width, h / img.height), dw = img.width * k, dh = img.height * k;
    b.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    v.drawImage(base, 0, 0);
    v.globalCompositeOperation = 'difference'; v.fillStyle = '#ffffff'; v.fillRect(0, 0, w, h);
    v.globalCompositeOperation = 'source-over';
  } else {
    const plain = (x, c1, c2) => {
      x.fillStyle = c1; x.fillRect(0, 0, w, h);
      x.fillStyle = c2; for (let i = 0; i < w; i += 10) x.fillRect(i, 0, 5, h);   // two-tone yarn
    };
    plain(b, '#e8578a', 'rgba(150,20,70,.14)');      // darker pink
    plain(v, '#a3a7ae', 'rgba(70,75,85,.14)');     // grey
  }
  b.drawImage(overlay, 0, 0); v.drawImage(overlay, 0, 0);
  return { base, reveal };
}

// downstairs floor: black + white checker tiles with the carpet weave; only the black tiles change colour (→ grey)
export function floorLayers(w, h, tilesAcross, overlay) {
  const base = makeCanvas(w, h), b = base.getContext('2d');
  const reveal = makeCanvas(w, h), v = reveal.getContext('2d');
  const t = w / tilesAcross;
  const paint = (x, dark) => {
    for (let j = 0; j * t < h; j++) for (let i = 0; i * t < w; i++) {
      x.fillStyle = (i + j) % 2 ? dark : '#f4f1ea';
      x.fillRect(Math.floor(i * t), Math.floor(j * t), Math.ceil(t) + 1, Math.ceil(t) + 1);
    }
    x.drawImage(overlay, 0, 0);
    x.strokeStyle = 'rgba(120,115,110,.45)'; x.lineWidth = 2;
    for (let k = 0; k * t <= w + 1; k++) {
      x.beginPath(); x.moveTo(k * t, 0); x.lineTo(k * t, h); x.stroke();
      x.beginPath(); x.moveTo(0, k * t); x.lineTo(w, k * t); x.stroke();
    }
  };
  paint(b, '#1d1c20');   // black
  paint(v, '#a3a7ae');   // grey
  return { base, reveal };
}

// downstairs floor: a zebra print woven in 2/2 twill. Each thread crossing is one cell; the stripes are
// drawn cell by cell, and along their edges only the twill's black floats show, so the edges step diagonally
// like a real jacquard. Only the black yarn changes colour (→ grey).
// the zebra stripe field: > 0 is black. span = width in metres, N = stripes along the spine
export function zebraField(span, N = 13) {
  // smooth value noise, for organic wobble in the stripes
  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b2 = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return (a + (b2 - a) * sx + (c - a) * sy + (a - b2 - c + d) * sx * sy) * 2 - 1;
  };
  const fbm = (x, y) => vnoise(x, y) * 0.6 + vnoise(x * 2.1 + 5.2, y * 2.1 - 1.3) * 0.3 + vnoise(x * 4.3 - 2.7, y * 4.3 + 8.1) * 0.1;
  const sm = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // a hide laid out along the room: a dark spine down the middle, stripes running out to both sides,
  // sweeping back more and more toward the tail end, with organic wobble, pinches and the odd fork
  const field = (mx, my) => {
    const u = (mx / span) * 2 - 1, vv = my / span, ax = Math.abs(u);
    const n1 = fbm(ax * 2.6 + 3, vv * 2.6), n2 = fbm(ax * 6 + 11, vv * 6 + 4);
    const bend = Math.pow(ax, 1.5) * (0.08 + 0.4 * sm(0.35, 1.05, vv)) - 0.06 * ax * (1 - sm(0, 0.3, vv));
    const phase = (vv - bend) * N + 0.6 * n1 + 0.12 * Math.sin(ax * 9 + vv * 4);
    let f = Math.sin(phase * 2 * Math.PI) + 0.55 * n2 + 0.35 * fbm(ax * 1.3 + 7, vv * 1.3 + 2) + 0.08;
    f += 0.9 * sm(0.13, 0.03, ax);                                     // light stripes taper and stop short of the spine
    if (ax < 0.02 + 0.01 * n1) f = 1;                                  // dark spine stripe
    return f;
  };
  return field;
}

export function zebraLayers(w, h, s, pxPerM, N = 13) {   // N: stripes along the spine (fewer = wider)
  const base = makeCanvas(w, h), b = base.getContext('2d');
  const reveal = makeCanvas(w, h), v = reveal.getContext('2d');
  const W0 = '#f4f1ea', B0 = '#1d1c20', G0 = '#a3a7ae';
  b.fillStyle = W0; b.fillRect(0, 0, w, h); v.fillStyle = W0; v.fillRect(0, 0, w, h);
  const field = zebraField(w / pxPerM, N);
  for (let j = 0; j * s < h; j++) for (let i = 0; i * s < w; i++) {
    const f = field((i + 0.5) * s / pxPerM, (j + 0.5) * s / pxPerM);
    const float = ((i + j) % 4) < 2;                              // black warp floats on top here
    const dark = f > 0.22 || (f > -0.22 && float);
    if (!dark) continue;
    b.fillStyle = B0; b.fillRect(i * s, j * s, s, s);
    v.fillStyle = G0; v.fillRect(i * s, j * s, s, s);
  }
  const o = weaveOverlay(w, h, s, 64, true);
  b.drawImage(o, 0, 0); v.drawImage(o, 0, 0);
  return { base, reveal };
}

/* ---------- tapestry (e-textiles wall hanging) ---------- */
export function tapestryCanvas(lit = 0, w = 1024, h = 768) {
  const c = makeCanvas(w, h), x = c.getContext('2d'), r = rng(21);
  x.fillStyle = '#2b2440'; x.fillRect(0, 0, w, h);
  // woven stripes
  const cols = ['#fb8fb0', '#f2c94c', '#7aa7ff', '#ff8fb1', '#5fd3b4'];
  for (let j = 0; j < h; j += 16) { x.fillStyle = cols[(j / 16) % cols.length | 0]; x.globalAlpha = j % 64 < 32 ? 0.18 : 0.08; x.fillRect(0, j, w, 10); }
  x.globalAlpha = 1;
  for (let i = 0; i < w; i += 5) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(i, 0, 1, h); }
  // copper traces
  x.strokeStyle = '#d08a4a'; x.lineWidth = 5; x.lineCap = 'round';
  for (let k = 0; k < 6; k++) { const y = 470 + k * 38; x.beginPath(); x.moveTo(60, y); for (let s = 60; s < w - 60; s += 60) x.lineTo(s + 30, y + (s % 120 ? 8 : -8)); x.stroke(); }
  // LED "pixels"
  for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 12; gx++) {
    const px = 110 + gx * 73, py = 495 + gy * 70, on = lit > 0 && r() < 0.35 + lit * 0.6;
    x.fillStyle = on ? cols[(gx + gy) % cols.length] : '#4a4160';
    if (on) { x.shadowColor = x.fillStyle; x.shadowBlur = 30 * lit; }
    x.beginPath(); x.arc(px, py, 13, 0, 7); x.fill(); x.shadowBlur = 0;
  }
  // words
  x.fillStyle = '#fff6e8';
  x.font = `italic 400 110px ${FONT.serif}`; x.fillText('E-textiles', 70, 170);
  x.font = `700 170px ${FONT.sans}`; tracked(x, 'PROJECTS', 64, 340, -10);
  x.font = `700 30px ${FONT.mono}`; x.fillText('( CLICK ME )', w - 300, 110);
  return c;
}

/* ---------- scoby ---------- */
export function scobyTex() {
  return canvasTex(512, 512, (x, w, h) => {
    const r = rng(17);
    const g = x.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, '#f5c77a'); g.addColorStop(1, '#b87a35'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      x.fillStyle = `rgba(${r() < 0.5 ? '120,70,20' : '255,230,170'},${0.08 + r() * 0.18})`;
      x.beginPath(); x.ellipse(r() * w, r() * h, 6 + r() * 40, 4 + r() * 22, r() * 3, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(90,50,10,.25)'; x.lineWidth = 2;
    for (let i = 0; i < 30; i++) { x.beginPath(); x.moveTo(r() * w, r() * h); x.quadraticCurveTo(r() * w, r() * h, r() * w, r() * h); x.stroke(); }
  });
}
export function aspenBarkTex() {
  return canvasTex(256, 512, (x, w, h) => {
    const r = rng(8);
    x.fillStyle = '#efeae0'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.05})`; x.fillRect(r() * w, r() * h, 1, 6); }
    for (let i = 0; i < 18; i++) { // the aspen "eyes"
      const px = r() * w, py = r() * h; x.fillStyle = '#2a2622';
      x.beginPath(); x.ellipse(px, py, 10 + r() * 16, 3 + r() * 4, 0, 0, 7); x.fill();
    }
  }, { repeat: [1, 1] });
}

/* ---------- sky outside the window (redrawn as time of day changes) ---------- */
export function drawSky(x, w, h, t) {
  // t: 0 sunrise · 1 day · 2 sunset · 3 night
  const K = [
    ['#ffb59c', '#ffe7b8'], ['#79c2ff', '#e8f6ff'], ['#5b3a8c', '#ff8a5b'], ['#0b1030', '#3b2d6b'],
  ];
  const i = Math.min(2, Math.floor(t)), f = t - i;
  const mix = (a, b) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), f).getHexString();
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, mix(K[i][0], K[i + 1][0])); g.addColorStop(1, mix(K[i][1], K[i + 1][1]));
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // sun / moon arc across the window
  const night = Math.max(0, Math.min(1, (t - 2.3) / 0.6));
  const sx = w * (0.15 + Math.min(t, 2) * 0.35), sy = h * (0.75 - Math.sin(Math.min(t, 2) / 2 * Math.PI) * 0.55);
  if (night < 1) { x.globalAlpha = 1 - night; x.fillStyle = t < 1.5 ? '#fff6d0' : '#ffd0a0'; x.shadowColor = '#fff1b0'; x.shadowBlur = 40; x.beginPath(); x.arc(sx, sy, w * 0.08, 0, 7); x.fill(); x.shadowBlur = 0; }
  if (night > 0) {
    x.globalAlpha = night; const r = rng(4);
    x.fillStyle = '#fff'; for (let s = 0; s < 70; s++) x.fillRect(r() * w, r() * h * 0.85, 2, 2);
    x.fillStyle = '#fff6d6'; x.beginPath(); x.arc(w * 0.72, h * 0.3, w * 0.09, 0, 7); x.fill();
    x.fillStyle = mix(K[i][0], K[i + 1][0]); x.beginPath(); x.arc(w * 0.76, h * 0.26, w * 0.085, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
  // clouds by day
  const day = Math.max(0, 1 - Math.abs(t - 1) * 1.4);
  if (day > 0) { x.globalAlpha = day * 0.9; x.fillStyle = '#fff'; [[0.25, 0.35, 0.09], [0.36, 0.31, 0.07], [0.7, 0.55, 0.08], [0.8, 0.52, 0.06]].forEach(([a, b, c]) => { x.beginPath(); x.arc(a * w, b * h, c * w, 0, 7); x.fill(); }); x.globalAlpha = 1; }
  // mountains (Colorado!)
  x.fillStyle = new THREE.Color('#3b3550').lerp(new THREE.Color('#0d0b1c'), night).getStyle();
  x.beginPath(); x.moveTo(0, h); x.lineTo(0, h * 0.78); x.lineTo(w * 0.2, h * 0.6); x.lineTo(w * 0.33, h * 0.72); x.lineTo(w * 0.52, h * 0.5);
  x.lineTo(w * 0.7, h * 0.7); x.lineTo(w * 0.85, h * 0.6); x.lineTo(w, h * 0.74); x.lineTo(w, h); x.fill();
}

/* ---------- gallery frame art (used until you add an image) ---------- */
export function posterCanvas(p, w = 512, h = 640) {
  const c = makeCanvas(w, h), x = c.getContext('2d'), r = rng(p.id.length * 13);
  x.fillStyle = p.paper || PAPER; x.fillRect(0, 0, w, h);
  x.fillStyle = p.color || ACCENT;
  for (let i = 0; i < 5; i++) { x.globalAlpha = 0.25 + r() * 0.5; x.beginPath(); x.arc(r() * w, r() * h * 0.7, 40 + r() * 140, 0, 7); x.fill(); }
  x.globalAlpha = 1; x.fillStyle = INK;
  x.font = `700 ${w * 0.13}px ${FONT.sans}`;
  const words = p.title.toUpperCase().split(' ');
  let y = h * 0.66;
  const lines = []; let line = '';
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > w * 0.86 && line) { lines.push(line); line = wd; } else line = t; }
  lines.push(line);
  lines.slice(-3).forEach((l, i) => x.fillText(l, w * 0.07, y + i * w * 0.13));
  x.font = `italic 400 ${w * 0.07}px ${FONT.serif}`; x.fillText(p.kind || '', w * 0.07, h - w * 0.06);
  return c;
}

/* ---------- stair labels ---------- */
export function stairLabelTex(label, w = 512, h = 128) {
  return canvasTex(w, h, (x) => {
    x.fillStyle = '#f7f1e6'; x.fillRect(0, 0, w, h);
    x.fillStyle = INK; x.font = `700 ${h * 0.62}px ${FONT.sans}`; x.textBaseline = 'middle';
    const tw = measureTracked(x, label, -3);
    tracked(x, label, (w - tw) / 2, h * 0.54, -3);
  });
}

/* ---------- zine cover ---------- */
// the zine lies face down on the coffee table: this is its back cover (replaced at runtime by a
// picture of the real back cover from the zine section, so the hand-off matches exactly)
export function zineBackTex() {
  return canvasTex(512, 720, (x, w, h) => {
    x.fillStyle = '#111'; x.fillRect(0, 0, w, h);
    const em = w / 31;
    x.fillStyle = '#fff'; x.textBaseline = 'middle';
    x.font = `600 ${em * 4}px ${FONT.sans}`;
    tracked(x, 'thanks', em * 2.2, h / 2 - em * 4.6, -em * 0.28);
    tracked(x, 'for reading', em * 2.2, h / 2 - em * 1.2, -em * 0.28);
    x.font = `italic 400 ${em * 1.4}px ${FONT.serif}`; x.fillText('the real stuff lives in my room →', em * 2.2, h / 2 + em * 1.6);
    x.strokeStyle = '#fff'; x.lineWidth = em * 0.1;
    x.beginPath(); (x.roundRect ? x.roundRect(em * 2.2, h / 2 + em * 3.1, em * 6.2, em * 1.7, em * 0.85) : x.rect(em * 2.2, h / 2 + em * 3.1, em * 6.2, em * 1.7)); x.stroke();
    x.font = `500 ${em}px ${FONT.sans}`; x.fillText('COME IN ↓', em * 2.9, h / 2 + em * 3.95);
  });
}
export function zineCoverTex() {
  return canvasTex(512, 700, (x, w, h) => {
    x.fillStyle = ACCENT; x.fillRect(0, 0, w, h);
    x.fillStyle = INK; x.font = `700 ${w * 0.3}px ${FONT.sans}`;
    tracked(x, 'GWYN', w * 0.06, h * 0.55, -10);
    x.font = `italic 400 ${w * 0.12}px ${FONT.serif}`; x.fillText('a zine', w * 0.08, h * 0.66);
    x.font = `700 ${w * 0.05}px ${FONT.mono}`; x.fillText('ISSUE 01', w * 0.08, h * 0.1);
  });
}

// downstairs floor: small hexagon tiles (cream, with soft-white tiles mixed in, white grout), made in dev/floor-lab.html.
// Returns base + reveal (each tile's own pink, for hover) + a tile map so hovering lights whole tiles.
export function hexFloor(w, ppm) {
  const C = ['#dfdcd6', '#ecf1ef'], GROUT = '#fefff6', HOVER = '#ffbbc9';
  const S = 0.22, LINE = 0.3, MIX = 0.57, GRAIN = 0.15;      // hex size (m), grout, how many mixed-in tiles, speckle
  const g = LINE * 0.12, SQ3 = Math.sqrt(3);
  const lcg = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };   // same sequence as the lab
  const hx = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  // every tile gets its own pink: the hover colour nudged in hue, saturation and lightness
  const hsl = ([r, gg, b]) => { r /= 255; gg /= 255; b /= 255; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((gg - b) / d) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4; } return [(h * 60 + 360) % 360, s, l]; };
  const rgb = (h, s, l) => { const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return [0, 8, 4].map((n) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))); };
  const [H0, S0, L0] = hsl(hx(HOVER)), hr = lcg(21);
  const base = makeCanvas(w, w), reveal = makeCanvas(w, w), bx = base.getContext('2d'), vx = reveal.getContext('2d');
  const bi = bx.createImageData(w, w), vi = vx.createImageData(w, w), bd = bi.data, vd = vi.data;
  const ids = new Int32Array(w * w), map = new Map(), cols = [], hov = [], cx = [], cy = [], pick = lcg(8);
  const gr = hx(GROUT), cs = C.map(hx);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const u = i / ppm / S, v = j / ppm / S, p = j * w + i, q = p * 4;
    const xq = SQ3 / 3 * u - v / 3, zq = 2 / 3 * v, yq = -xq - zq;
    let rx = Math.round(xq), ry = Math.round(yq), rz = Math.round(zq);
    const dx = Math.abs(rx - xq), dy = Math.abs(ry - yq), dz = Math.abs(rz - zq);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
    const du = Math.abs(u - SQ3 * (rx + rz / 2)), dv = Math.abs(v - 1.5 * rz);
    let c, hc, id = -1;
    if (Math.max(du * 2 / SQ3, du / SQ3 + dv) > 1 - g) { c = hc = gr; }
    else {
      const key = (rx + 5000) * 10000 + (rz + 5000);
      id = map.get(key);
      if (id === undefined) {
        id = cols.length; map.set(key, id);
        cols.push(cs[pick() < MIX * 0.35 ? 1 : 0]);
        const deep = hr() < 0.22;
        hov.push(rgb((H0 + (hr() - 0.5) * 28 + 360) % 360, Math.min(1, S0 * (0.75 + hr() * 0.5) + (deep ? 0.15 : 0)), Math.max(0.45, Math.min(0.92, L0 + (hr() - 0.5) * 0.16 - (deep ? 0.1 : 0)))));
        cx.push(SQ3 * (rx + rz / 2) * S * ppm / w); cy.push(1.5 * rz * S * ppm / w);
      }
      c = cols[id]; hc = hov[id];
    }
    ids[p] = id;
    bd[q] = c[0]; bd[q + 1] = c[1]; bd[q + 2] = c[2]; bd[q + 3] = 255;
    vd[q] = hc[0]; vd[q + 1] = hc[1]; vd[q + 2] = hc[2]; vd[q + 3] = 255;
  }
  bx.putImageData(bi, 0, 0); vx.putImageData(vi, 0, 0);
  // light speckle over both (identical dots, so only the colour changes on hover)
  [bx, vx].forEach((x) => { const r = lcg(36), n = Math.round(w * w * 0.02 * GRAIN);
    for (let k = 0; k < n; k++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.09)'; x.fillRect(r() * w, r() * w, 1 + r() * 2, 1 + r() * 2); } });
  // tile map at half resolution for the hover
  const M = w >> 1, half = new Int32Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) half[j * M + i] = ids[(j * 2 + 1) * w + i * 2 + 1];
  return { base, reveal, cells: { ids: half, m: M, cx: Float32Array.from(cx), cy: Float32Array.from(cy), r: 1.15 * SQ3 * S * ppm / w } };
}

// an animal-hide outline (head at the top, legs at the four corners, a tail at the bottom), for cutting rugs
export function hidePath(x, w, h) {
  // right half, x = offset from the centre line (0..0.5), y = 0 (head) .. 1 (tail)
  const half = [[0.06, 0.0], [0.11, 0.05], [0.2, 0.11], [0.38, 0.07], [0.49, 0.02], [0.47, 0.14], [0.36, 0.22], [0.31, 0.3],
    [0.34, 0.46], [0.34, 0.6], [0.31, 0.7], [0.41, 0.78], [0.49, 0.93], [0.39, 0.95], [0.24, 0.86], [0.13, 0.9], [0.05, 0.99]];
  const wob = [0, 0.01, -0.012, 0.015, -0.01, 0.012, 0, -0.012, 0.01, -0.008, 0.012, -0.01, 0.01, -0.012, 0.008, 0, 0];
  const pts = [...half.map(([a, b]) => [0.5 + a, b]), ...half.slice().reverse().map(([a, b], k) => [0.5 - a - wob[k], b + wob[k] * 0.6])];
  const P = pts.map(([a, b]) => [a * w, (0.02 + b * 0.96) * h]);
  x.beginPath();
  const mid = (i) => { const a = P[i % P.length], b = P[(i + 1) % P.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  x.moveTo(...mid(0));
  for (let i = 1; i <= P.length; i++) x.quadraticCurveTo(...P[i % P.length], ...mid(i));
  x.closePath();
}

// a furry zebra hide: soft stripes painted as thousands of short hairs combed out from the spine, a fuzzy outline,
// plus "shell" layers of hair tips stacked above it for real depth. Returns { base, shells: [canvas…], shadow }
// opts.shag: a solid creamy shag (long strands lying every which way) instead of the zebra print
export function furHide(w, h, pxPerM, N = 6, layers = 4, opts = {}) {
  const shag = !!opts.shag, r = rng(52), field = zebraField(w / pxPerM, N), WH = shag ? [243, 236, 222] : [244, 241, 234], BK = [29, 28, 32];
  const sm = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // shag colour: patches of warm tan drifting through white, with streaks, so it reads against the cream floor
  const hsh = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    const a = hsh(xi, yi), b = hsh(xi + 1, yi), c = hsh(xi, yi + 1), d = hsh(xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
  const TAN = [196, 150, 102], CARAMEL = [160, 112, 70], WHITE = [250, 247, 240];
  const shagCol = (px, py) => {
    const X = px / pxPerM, Y = py / pxPerM;
    const n = vn(X * 2.2 + 4, Y * 2.2) * 0.55 + vn(X * 4.6 + 7, Y * 4.6 - 2) * 0.3 + vn(X * 12 + 3, Y * 3 + 9) * 0.15;   // stretched octave: streaks
    const t = sm(0.4, 0.55, n), deep = sm(0.6, 0.74, n);
    return WHITE.map((c, k) => { const v = c + (TAN[k] - c) * t; return v + (CARAMEL[k] - v) * deep; });
  };
  // light pink speckles: small tufts scattered over the hide (on top of the tan/white, which stays as it is)
  const PINK = [[249, 196, 214], [244, 178, 202]], SP = 0.035;          // tuft size ~3 cm
  const speckled = (px, py) => {
    const X = px / pxPerM / SP, Y = py / pxPerM / SP, ci = Math.floor(X), cj = Math.floor(Y), hv = hsh(ci + 31.7, cj - 12.3);
    if (hv > 0.07) return shagCol(px, py);
    const cx = ci + 0.5 + (hsh(ci, cj + 5) - 0.5) * 0.4, cy = cj + 0.5 + (hsh(ci + 9, cj) - 0.5) * 0.4;
    return Math.hypot(X - cx, Y - cy) < 0.42 ? PINK[hv < 0.035 ? 0 : 1] : shagCol(px, py);
  };
  const col = shag ? speckled : (px, py) => { const d = sm(-0.08, 0.3, field(px / pxPerM, py / pxPerM)); return WH.map((c, k) => c + (BK[k] - c) * d); };
  const dir = shag ? () => { const a = r() * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; } : (px, py) => { const ax = (px - w / 2) / (w / 2), sx = Math.sign(ax) || 1;   // combed out from the spine, back toward the tail
    const dx = sx * Math.min(1, Math.abs(ax) * 4), dy = 0.55 + 0.3 * (py / h), l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
  // outline mask, with hairs sticking out past the edge
  const mask = makeCanvas(w, h), mx = mask.getContext('2d');
  mx.fillStyle = '#000'; if (opts.full) mx.fillRect(0, 0, w, h); else { hidePath(mx, w, h); mx.fill(); }   // full: no hide outline (upholstery)
  const md = mx.getImageData(0, 0, w, h).data, inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && md[((y | 0) * w + (x | 0)) * 4 + 3] > 0;
  const hl = pxPerM * (shag ? 0.04 : 0.018);                         // hair length: 4 cm shag, 1.8 cm hide                                          // hair length ~1.8 cm
  mx.strokeStyle = '#000'; mx.lineCap = 'round';
  for (let k = 0; k < w * h * 0.03; k++) {
    const x = r() * w, y = r() * h; if (!inside(x, y)) continue;
    const [dx, dy] = dir(x, y), L = hl * (0.6 + r() * 0.8), a = (r() - 0.5) * 0.9, c = Math.cos(a), sn = Math.sin(a);
    const ex = x + (dx * c - dy * sn) * L, ey = y + (dx * sn + dy * c) * L; if (inside(ex, ey)) continue;
    mx.lineWidth = 1 + r(); mx.beginPath(); mx.moveTo(x, y); mx.lineTo(ex, ey); mx.stroke();
  }
  // base: soft stripes, then layers of hairs on top
  const base = makeCanvas(w, h), bx = base.getContext('2d'), img = bx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = col(x, y), q = (y * w + x) * 4; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255; }
  bx.putImageData(img, 0, 0);
  if (shag) { bx.fillStyle = 'rgba(90,60,30,.25)'; bx.fillRect(0, 0, w, h); }          // shadowed roots between strands
  const hair = (x2, density, alpha, lenK) => {
    x2.lineCap = 'round';
    for (let k = 0; k < w * h * density; k++) {
      const x = r() * w, y = r() * h, c = col(x, y), sh = shag ? 0.8 + r() * 0.28 : 0.82 + r() * 0.3, [dx, dy] = dir(x, y);
      const L = hl * lenK * (0.5 + r()), a = (r() - 0.5) * 0.8, cs = Math.cos(a), sn = Math.sin(a);
      x2.strokeStyle = `rgba(${c.map((v) => Math.min(255, v * sh + (sh > 1.05 ? 20 : 0)) | 0).join(',')},${alpha})`;
      x2.lineWidth = 0.8 + r() * 1.2; x2.beginPath(); x2.moveTo(x, y); x2.lineTo(x + (dx * cs - dy * sn) * L, y + (dx * sn + dy * cs) * L); x2.stroke();
    }
  };
  hair(bx, 0.22, 0.8, 1);
  bx.globalCompositeOperation = 'destination-in'; bx.drawImage(mask, 0, 0); bx.globalCompositeOperation = 'source-over';
  // shells: sparser hair tips the higher they sit
  const shells = [];
  for (let i = 0; i < layers; i++) {
    const sc = makeCanvas(w, h), sx = sc.getContext('2d');
    hair(sx, 0.1 * (1 - i / (layers + 1)), 1, 0.45);
    sx.globalCompositeOperation = 'destination-in'; sx.drawImage(mask, 0, 0);
    shells.push(sc);
  }
  // soft contact shadow under the hide
  const pad = Math.round(w * 0.06), shadow = makeCanvas(w + pad * 2, h + pad * 2), shx = shadow.getContext('2d');
  shx.filter = `blur(${Math.round(pxPerM * 0.03)}px)`; shx.globalAlpha = 0.45; shx.drawImage(mask, pad, pad);
  return { base, shells, shadow, pad };
}

// white marble: soft grey clouding with thin, wandering grey veins (and a few faint gold-ish hairline ones)
export function marbleTex(w = 1024, h = 320, seed = 3, dark = false) {   // dark: black marble with white streaks
  const c = makeCanvas(w, h), x = c.getContext('2d'), img = x.createImageData(w, h), d = img.data;
  const hsh = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
  const vn = (a, b) => { const ai = Math.floor(a), bi = Math.floor(b), af = a - ai, bf = b - bi, sa = af * af * (3 - 2 * af), sb = bf * bf * (3 - 2 * bf);
    const p = hsh(ai, bi), q = hsh(ai + 1, bi), r = hsh(ai, bi + 1), s = hsh(ai + 1, bi + 1); return p + (q - p) * sa + (r - p) * sb + (p - q - r + s) * sa * sb; };
  const fbm = (a, b) => { let v = 0, amp = 0.5, f = 1; for (let o = 0; o < 5; o++) { v += vn(a * f, b * f) * amp; f *= 2.03; amp *= 0.5; } return v; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / h * 2.2, v = j / h * 2.2;
    const t = fbm(u, v), cloud = fbm(u * 0.6 + 9, v * 0.6 + 3);
    const vein = Math.abs(Math.sin((u * 0.9 + v * 0.45 + t * 3.2) * Math.PI));          // main veins
    const fine = Math.abs(Math.sin((u * 0.4 - v * 1.1 + fbm(u * 2 + 5, v * 2) * 4.5) * Math.PI * 1.6));
    const dv = Math.pow(1 - Math.min(1, vein * 9), 2) * 0.55 + Math.pow(1 - Math.min(1, fine * 16), 2) * 0.28;
    const q = (j * w + i) * 4;
    if (dark) { const g = 22 + cloud * 16 + dv * 300; d[q] = g; d[q + 1] = g; d[q + 2] = g + 3; d[q + 3] = 255; continue; }
    const g = 247 - cloud * 18 - dv * 105;
    d[q] = g; d[q + 1] = g - 1 - dv * 4; d[q + 2] = g + 2 - dv * 2; d[q + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
