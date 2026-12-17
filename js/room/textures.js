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
  yarn(v, '#e8578a', 'rgba(150,20,70,.14)');      // warmed: pink, same as the carpet
  // hidden word woven in, shown as it warms up
  v.fillStyle = '#fff3c4'; v.font = `700 ${h * 0.42}px ${FONT.sans}`; v.textBaseline = 'middle';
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
export function zebraLayers(w, h, s, pxPerM) {
  const base = makeCanvas(w, h), b = base.getContext('2d');
  const reveal = makeCanvas(w, h), v = reveal.getContext('2d');
  const W0 = '#f4f1ea', B0 = '#1d1c20', G0 = '#a3a7ae';
  b.fillStyle = W0; b.fillRect(0, 0, w, h); v.fillStyle = W0; v.fillRect(0, 0, w, h);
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
  const span = w / pxPerM;
  // a hide laid out along the room: a dark spine down the middle, stripes running out to both sides,
  // sweeping back more and more toward the tail end, with organic wobble, pinches and the odd fork
  const field = (mx, my) => {
    const u = (mx / span) * 2 - 1, vv = my / span, ax = Math.abs(u);
    const n1 = fbm(ax * 2.6 + 3, vv * 2.6), n2 = fbm(ax * 6 + 11, vv * 6 + 4);
    const N = 13;                                                      // stripes along the spine
    const bend = Math.pow(ax, 1.5) * (0.08 + 0.4 * sm(0.35, 1.05, vv)) - 0.06 * ax * (1 - sm(0, 0.3, vv));
    const phase = (vv - bend) * N + 0.6 * n1 + 0.12 * Math.sin(ax * 9 + vv * 4);
    let f = Math.sin(phase * 2 * Math.PI) + 0.55 * n2 + 0.35 * fbm(ax * 1.3 + 7, vv * 1.3 + 2) + 0.08;
    f += 0.9 * sm(0.13, 0.03, ax);                                     // light stripes taper and stop short of the spine
    if (ax < 0.02 + 0.01 * n1) f = 1;                                  // dark spine stripe
    return f;
  };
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
