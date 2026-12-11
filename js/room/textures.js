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
    x.fillStyle = INK; x.textBaseline = 'alphabetic';
    x.font = `700 250px ${FONT.sans}`;
    tracked(x, lines[0], 40, 270, -16);
    // line 2: outlined, with two stars
    x.font = `700 330px ${FONT.sans}`;
    x.lineWidth = 12; x.strokeStyle = INK; x.lineJoin = 'round';
    star(x, 120, 470, 62, INK, true); star(x, 270, 500, 46, ACCENT, true);
    trackedStroke(x, lines[1], 360, 620, -20);
    x.font = `italic 400 120px ${FONT.serif}`;
    x.fillText(sub, 46, 800);
  });
}
export function wordTex(text, { outline = false, size = 300, color = INK, w = 2048, h = 512, font = FONT.sans, weight = 700, track = -18 } = {}) {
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
export function wallTex(base = '#fbf6ef') {
  return canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.025})`; x.fillRect(r() * w, r() * h, 2, 2); }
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
export function connectRug(lines, w = 1024, h = 1280) {
  const c = makeCanvas(w, h), x = c.getContext('2d'), r = rng(9);
  x.fillStyle = '#f3ece0'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(80,60,40,${r() * 0.07})`; x.fillRect(r() * w, r() * h, 2, 6 + r() * 10); }
  x.strokeStyle = INK; x.lineWidth = 14; x.strokeRect(40, 40, w - 80, h - 80);
  x.lineWidth = 4; x.strokeRect(70, 70, w - 140, h - 140);
  // tufted checker strip
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? ACCENT : INK; x.fillRect(70 + (i * (w - 140)) / 12, h - 190, (w - 140) / 12, 50); }
  // arrow pointing to the kitchen (towards the back of the room = top of texture)
  x.fillStyle = INK;
  x.beginPath(); x.moveTo(w / 2, 150); x.lineTo(w / 2 + 110, 300); x.lineTo(w / 2 + 40, 300); x.lineTo(w / 2 + 40, 420);
  x.lineTo(w / 2 - 40, 420); x.lineTo(w / 2 - 40, 300); x.lineTo(w / 2 - 110, 300); x.closePath(); x.fill();
  x.font = `700 170px ${FONT.sans}`; x.textBaseline = 'alphabetic';
  lines.forEach((l, i) => { const tw = measureTracked(x, l, -10); tracked(x, l, (w - tw) / 2, 640 + i * 180, -10); });
  x.font = `italic 400 64px ${FONT.serif}`;
  const sub = 'drag me · or click to leave a note';
  x.fillText(sub, (w - x.measureText(sub).width) / 2, h - 250);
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
  const weave = (x, c1, c2) => {
    x.fillStyle = c1; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 6) { x.fillStyle = i % 12 ? c2 : 'rgba(255,255,255,.08)'; x.globalAlpha = 0.35; x.fillRect(i, 0, 2, h); }
    for (let j = 0; j < h; j += 6) { x.fillStyle = c2; x.globalAlpha = 0.18; x.fillRect(0, j, w, 2); }
    x.globalAlpha = 1;
  };
  weave(b, '#9aa0a8', '#7d838c');               // cool: grey
  weave(v, '#ff8fb1', '#ff6f9c');               // warm: pink
  // hidden design woven in: a colour block + the word "Hi"
  v.fillStyle = '#ffd34d'; v.fillRect(0, h * 0.72, w, h * 0.1);
  v.fillStyle = '#F85D8E'; v.fillRect(0, h * 0.82, w, h * 0.05);
  v.fillStyle = '#fff3c4'; v.font = `700 ${h * 0.42}px ${FONT.sans}`; v.textBaseline = 'middle';
  const t = 'Hi'; v.fillText(t, (w - v.measureText(t).width) / 2, h * 0.42);
  // folded top band
  [b, v].forEach((x) => { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, 0, w, h * 0.1); });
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
export function zineCoverTex() {
  return canvasTex(512, 700, (x, w, h) => {
    x.fillStyle = ACCENT; x.fillRect(0, 0, w, h);
    x.fillStyle = INK; x.font = `700 ${w * 0.3}px ${FONT.sans}`;
    tracked(x, 'GWYN', w * 0.06, h * 0.55, -10);
    x.font = `italic 400 ${w * 0.12}px ${FONT.serif}`; x.fillText('a zine', w * 0.08, h * 0.66);
    x.font = `700 ${w * 0.05}px ${FONT.mono}`; x.fillText('ISSUE 01', w * 0.08, h * 0.1);
  });
}
