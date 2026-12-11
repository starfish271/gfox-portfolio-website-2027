/* =========================================================
   dom2svg: turns what's on screen into an editable SVG for Figma.
   Every box becomes a rectangle, every line of text a real text
   layer (in the site fonts), images stay images, and the 3D room
   becomes a picture. Layers are named after the page's classes.

   Use it from the browser console on any page of the site:
     const m = await import('/tools/dom2svg.js');
     m.downloadScreen('hero-day');      // saves hero-day.svg
   ========================================================= */

const SVGNS = 'http://www.w3.org/2000/svg';
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'BR']);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n2 = (v) => Math.round(v * 100) / 100;

export async function domToSvg({ root = document.body, width = innerWidth, height = innerHeight, skip = '.cursor, .world__loading, .loader, .editbox' } = {}) {
  const ids = new Map();
  const defs = [];
  const uid = (base) => {
    base = String(base || 'layer').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'layer';
    if (!/^[a-z_]/.test(base)) base = 'l-' + base;
    const k = (ids.get(base) || 0) + 1; ids.set(base, k);
    return k === 1 ? base : `${base}_${k}`;
  };
  const skipSel = skip;
  // freeze running animations where they are (finished ones are left alone)
  const anims = (document.getAnimations ? document.getAnimations() : []).filter((a) => a.playState === 'running');
  anims.forEach((a) => { try { a.pause(); } catch {} });

  const mctx = document.createElement('canvas').getContext('2d');
  const metricCache = new Map();
  function metrics(cs) {
    const f = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if (!metricCache.has(f)) {
      mctx.font = f; const m = mctx.measureText('Hgjy');
      metricCache.set(f, { a: m.fontBoundingBoxAscent, d: m.fontBoundingBoxDescent });
    }
    return metricCache.get(f);
  }

  const restore = [];
  const out = [];
  const pageBg = parseColor(bgOf(document.body) || bgOf(document.documentElement) || '#ffffff').c;
  const pageLight = lum(pageBg) > 0.5;
  INV = false;
  try {
    await walk(root, out, new DOMMatrix());
  } finally {
    restore.reverse().forEach((f) => f());
    anims.forEach((a) => { try { a.play(); } catch {} });
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="${SVGNS}" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs>${defs.join('\n')}</defs>
<g id="screen">
<rect id="page-background" x="0" y="0" width="${width}" height="${height}" fill="${bgOf(document.body) || bgOf(document.documentElement) || '#ffffff'}"/>
${out.join('\n')}
</g>
</svg>`;

  function bgOf(el) { const c = getComputedStyle(el).backgroundColor; return isClear(c) ? '' : c; }

  async function walk(el, sink, cum) {
    if (el.nodeType !== 1 || SKIP.has(el.tagName)) return;
    if (skipSel && el.matches(skipSel)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || +cs.opacity === 0) return;
    // the inside of a closed <details> isn't shown (only its <summary>)
    if (el.parentElement && el.parentElement.tagName === 'DETAILS' && !el.parentElement.open && el.tagName !== 'SUMMARY') return;

    // undo this element's transform while measuring; re-apply it on the group
    let tf = '';
    const hasTf = cs.transform !== 'none' || (cs.translate && cs.translate !== 'none') || (cs.rotate && cs.rotate !== 'none') || (cs.scale && cs.scale !== 'none');
    let m = null;
    if (hasTf) {
      m = new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform);
      if (cs.translate && cs.translate !== 'none') { const [tx, ty] = cs.translate.split(' ').map(parseFloat); m = new DOMMatrix().translate(tx || 0, ty || 0).multiply(m); }
      if (cs.rotate && cs.rotate !== 'none') { const deg = parseFloat(cs.rotate.split(' ').pop()); m = new DOMMatrix().rotate(deg || 0).multiply(m); }
      if (cs.scale && cs.scale !== 'none') { const [sx, sy] = cs.scale.split(' ').map(parseFloat); m = new DOMMatrix().scale(sx, sy ?? sx).multiply(m); }
      const prev = el.getAttribute('style');
      el.style.setProperty('transform', 'none', 'important');
      el.style.setProperty('translate', 'none', 'important');
      el.style.setProperty('rotate', 'none', 'important');
      el.style.setProperty('scale', 'none', 'important');
      el.style.setProperty('transition', 'none', 'important');
      restore.push(() => { if (prev === null) el.removeAttribute('style'); else el.setAttribute('style', prev); });
    }
    const r = el.getBoundingClientRect();
    let cum2 = cum;
    if (hasTf) {
      const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat);
      cum2 = cum.multiply(new DOMMatrix().translate(r.left + (ox || 0), r.top + (oy || 0)).multiply(m).translate(-(r.left + (ox || 0)), -(r.top + (oy || 0))));
      const cx = r.left + (ox || 0), cy = r.top + (oy || 0);
      const a = m.a, b = m.b, c = m.c, d = m.d, e = m.e, f = m.f;
      if (!(a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0))
        tf = ` transform="translate(${n2(cx)} ${n2(cy)}) matrix(${[a, b, c, d, e, f].map((v) => +v.toFixed(5)).join(' ')}) translate(${n2(-cx)} ${n2(-cy)})"`;
    }

    const prevInv = INV;
    if (cs.mixBlendMode === 'difference') INV = !INV && pageLight;
    try {
    // a face turned away from us (flipped zine pages) with a hidden back: skip it
    if (cs.backfaceVisibility === 'hidden' && cum2.m11 * cum2.m22 - cum2.m12 * cum2.m21 < 0) return;
    const visible = cs.visibility !== 'hidden';
    const g = [];
    const name = el.id || [...el.classList][0] || el.tagName.toLowerCase();
    const op = +cs.opacity < 1 ? ` opacity="${+(+cs.opacity).toFixed(3)}"` : '';

    const onScreen = r.right > 0 && r.bottom > 0 && r.left < width && r.top < height;
    if (visible && onScreen && r.width > 0 && r.height > 0) {
      paintBox(el, cs, r, g);
      await paintReplaced(el, cs, r, g);
    }

    // children (sorted by z-index so stacking roughly matches)
    if (!['IMG', 'CANVAS', 'VIDEO', 'IFRAME', 'svg', 'INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) {
      const kids = [...el.childNodes].map((n, i) => ({ n, i, z: n.nodeType === 1 ? zOf(n) : 0 }));
      kids.sort((p, q) => p.z - q.z || p.i - q.i);
      const inner = [];
      for (const { n } of kids) {
        if (n.nodeType === 3) { if (visible || true) textNode(n, inner); }
        else await walk(n, inner, cum2);
      }
      if (inner.length) {
        if (cs.overflow !== 'visible' && cs.overflowX !== 'visible' && r.width > 0) {
          const cid = uid(name + '-clip');
          defs.push(`<clipPath id="${cid}">${rectPath(r, radius(cs, r))}/></clipPath>`);
          g.push(`<g clip-path="url(#${cid})">${inner.join('\n')}</g>`);
        } else g.push(...inner);
      }
    }
    if (!g.length) return;
    sink.push(`<g id="${uid(name)}"${tf}${op}>\n${g.join('\n')}\n</g>`);
    } finally { INV = prevInv; }
  }

  function zOf(n) {
    const c = getComputedStyle(n);
    return c.position !== 'static' && c.zIndex !== 'auto' ? +c.zIndex : 0;
  }

  function radius(cs, r) {
    const v = parseFloat(cs.borderTopLeftRadius) || 0;
    return Math.min(v, r.width / 2, r.height / 2);
  }
  function rectPath(r, rx, inset = 0) {
    return `<rect x="${n2(r.left + inset)}" y="${n2(r.top + inset)}" width="${n2(Math.max(0, r.width - inset * 2))}" height="${n2(Math.max(0, r.height - inset * 2))}"${rx ? ` rx="${n2(Math.max(0, rx - inset))}"` : ''}`;
  }

  function paintBox(el, cs, r, g) {
    const rx = radius(cs, r);
    // hard drop shadows (the site's sticker look) and soft ones
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      for (const s of splitTop(cs.boxShadow).reverse()) {
        if (/inset/.test(s)) continue;
        const col = (s.match(/rgba?\([^)]*\)|#[0-9a-f]+/i) || ['#000'])[0];
        const nums = s.replace(col, '').trim().split(/\s+/).map(parseFloat);
        const [x = 0, y = 0, blur = 0, spread = 0] = nums;
        const sr = { left: r.left + x - spread, top: r.top + y - spread, width: r.width + spread * 2, height: r.height + spread * 2 };
        if (blur > 0) {
          const fid = uid('blur');
          defs.push(`<filter id="${fid}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${n2(blur / 2)}"/></filter>`);
          g.push(`${rectPath(sr, rx + spread)} ${fill(col)} filter="url(#${fid})" id="${uid('shadow')}"/>`);
        } else g.push(`${rectPath(sr, rx + spread)} ${fill(col)} id="${uid('shadow')}"/>`);
      }
    }
    if (!isClear(cs.backgroundColor)) g.push(`${rectPath(r, rx)} ${fill(cs.backgroundColor)} id="${uid('fill')}"/>`);
    const bi = cs.backgroundImage;
    if (bi && bi !== 'none') {
      for (const layer of splitTop(bi).reverse()) {
        const grad = gradient(layer, r);
        if (grad) g.push(`${rectPath(r, rx)} fill="url(#${grad})" id="${uid('gradient')}"/>`);
        const u = layer.match(/url\("?(.*?)"?\)/);
        if (u) g.push(`<image id="${uid('bg-image')}" href="${esc(u[1])}" x="${n2(r.left)}" y="${n2(r.top)}" width="${n2(r.width)}" height="${n2(r.height)}" preserveAspectRatio="${cs.backgroundSize === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice'}"/>`);
      }
    }
    // borders
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map((s) => ({ w: parseFloat(cs[`border${s}Width`]) || 0, c: cs[`border${s}Color`], st: cs[`border${s}Style`] }));
    const uniform = sides.every((s) => s.w === sides[0].w && s.c === sides[0].c && s.st === sides[0].st);
    if (uniform && sides[0].w > 0 && sides[0].st !== 'none' && !isClear(sides[0].c)) {
      const w = sides[0].w;
      g.push(`${rectPath(r, rx, w / 2)} fill="none" ${stroke(sides[0].c)} stroke-width="${w}"${sides[0].st === 'dashed' ? ` stroke-dasharray="${w * 3} ${w * 2}"` : sides[0].st === 'dotted' ? ` stroke-dasharray="${w} ${w}"` : ''} id="${uid('border')}"/>`);
    } else {
      const [t, rt, b, l] = sides;
      const line = (s, x1, y1, x2, y2) => { if (s.w > 0 && s.st !== 'none' && !isClear(s.c)) g.push(`<line x1="${n2(x1)}" y1="${n2(y1)}" x2="${n2(x2)}" y2="${n2(y2)}" ${stroke(s.c)} stroke-width="${s.w}" id="${uid('border')}"/>`); };
      line(t, r.left, r.top + t.w / 2, r.right, r.top + t.w / 2);
      line(rt, r.right - rt.w / 2, r.top, r.right - rt.w / 2, r.bottom);
      line(b, r.left, r.bottom - b.w / 2, r.right, r.bottom - b.w / 2);
      line(l, r.left + l.w / 2, r.top, r.left + l.w / 2, r.bottom);
    }
  }

  async function paintReplaced(el, cs, r, g) {
    const box = `x="${n2(r.left)}" y="${n2(r.top)}" width="${n2(r.width)}" height="${n2(r.height)}"`;
    if (el.tagName === 'IMG' && el.complete && el.naturalWidth) {
      const fit = cs.objectFit === 'cover' ? 'xMidYMid slice' : cs.objectFit === 'fill' ? 'none' : 'xMidYMid meet';
      g.push(`<image id="${uid(el.alt || 'image')}" ${box} preserveAspectRatio="${fit}" href="${await dataUrl(el.currentSrc || el.src)}"/>`);
    } else if (el.tagName === 'CANVAS') {
      let url = '';
      try { url = el.id === 'worldCanvas' && window.__room && window.__room.snapshot ? window.__room.snapshot() : el.toDataURL('image/png'); } catch {}
      if (url && url.length > 2000) g.push(`<image id="${uid(el.id || 'canvas')}" ${box} preserveAspectRatio="none" href="${url}"/>`);
    } else if (el.tagName === 'svg' || el instanceof SVGSVGElement) {
      const clone = el.cloneNode(true);
      const color = cs.color;
      clone.querySelectorAll('*').forEach((n) => {
        const c = getComputedStyle(el.querySelector(cssPath(n, clone)) || el);
        for (const p of ['fill', 'stroke']) {
          const v = n.getAttribute(p);
          if (v === 'currentColor' || (!v && c[p] && c[p] !== 'none' && p === 'fill')) n.setAttribute(p, v === 'currentColor' ? color : c[p]);
          if (!v && p === 'stroke' && c.stroke && c.stroke !== 'none') { n.setAttribute('stroke', c.stroke); n.setAttribute('stroke-width', c.strokeWidth); }
        }
      });
      const vb = el.getAttribute('viewBox') || `0 0 ${r.width} ${r.height}`;
      g.push(`<svg id="${uid([...el.classList][0] || 'icon')}" ${box} viewBox="${vb}" overflow="visible"${cs.fill && cs.fill !== 'none' ? ` fill="${cs.fill}"` : ''}${cs.stroke && cs.stroke !== 'none' ? ` stroke="${cs.stroke}" stroke-width="${cs.strokeWidth}"` : ''}>${clone.innerHTML}</svg>`);
    } else if (el.tagName === 'INPUT' && el.type === 'range') {
      const mid = r.top + r.height / 2, p = (el.value - el.min) / ((el.max - el.min) || 1);
      if (isClear(cs.backgroundColor) && (!cs.backgroundImage || cs.backgroundImage === 'none'))
        g.push(`<rect id="${uid('track')}" x="${n2(r.left)}" y="${n2(mid - 3)}" width="${n2(r.width)}" height="6" rx="3" ${fill(cs.color)}/>`);
      const th = Math.min(r.height, 22);
      g.push(`<circle id="${uid('thumb')}" cx="${n2(r.left + th / 2 + p * (r.width - th))}" cy="${n2(mid)}" r="${n2(th / 2 - 1)}" fill="#ffffff" ${stroke(cs.color)} stroke-width="2"/>`);
    } else if (['INPUT', 'TEXTAREA'].includes(el.tagName)) {
      const txt = el.value || el.placeholder || '';
      if (txt) {
        const m = metrics(cs), pl = parseFloat(cs.paddingLeft) || 0, pt = parseFloat(cs.paddingTop) || 0;
        const y = el.tagName === 'TEXTAREA' ? r.top + pt + m.a : r.top + r.height / 2 + (m.a - m.d) / 2;
        g.push(textEl(txt, r.left + pl + (parseFloat(cs.borderLeftWidth) || 0), y, cs, el.value ? cs.color : 'rgba(0,0,0,0.45)'));
      }
    } else if (el.tagName === 'VIDEO' || el.tagName === 'IFRAME') {
      g.push(`<rect id="${uid(el.tagName.toLowerCase())}" ${box} fill="#111111"/>`);
    }
  }

  function cssPath(n, rootClone) {
    const path = []; let x = n;
    while (x && x !== rootClone) { path.unshift(`:scope > :nth-child(${[...x.parentNode.children].indexOf(x) + 1})`); x = x.parentNode; }
    return path.join(' ').replace(/^:scope > /, ':scope > ');
  }

  function textNode(node, sink) {
    const raw = node.textContent;
    if (!raw.trim()) return;
    const el = node.parentElement, cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') return;
    // measure word by word, then group into lines
    const words = [];
    const re = /\S+/g; let mt;
    const range = document.createRange();
    while ((mt = re.exec(raw))) {
      range.setStart(node, mt.index); range.setEnd(node, mt.index + mt[0].length);
      const rects = [...range.getClientRects()].filter((q) => q.width > 0);
      if (!rects.length) continue;
      // a word can break across lines (rare): keep its first piece
      words.push({ s: mt[0], r: rects[0], all: rects });
    }
    if (!words.length) return;
    const lines = [];
    for (const w of words) {
      const L = lines[lines.length - 1];
      if (L && Math.abs(L.top - w.r.top) < w.r.height * 0.5 && w.r.left >= L.right - 2) { L.words.push(w.s); L.right = w.r.right; L.h = Math.max(L.h, w.r.height); }
      else lines.push({ top: w.r.top, left: w.r.left, right: w.r.right, h: w.r.height, words: [w.s] });
    }
    const m = metrics(cs);
    const tt = cs.textTransform;
    const tx = (s) => tt === 'uppercase' ? s.toUpperCase() : tt === 'lowercase' ? s.toLowerCase() : tt === 'capitalize' ? s.replace(/\b\w/g, (c) => c.toUpperCase()) : s;
    for (const L of lines) {
      const k = L.h / ((m.a + m.d) || L.h);
      const base = L.top + m.a * k;
      if (L.top > height + 50 || L.top + L.h < -50 || L.left > width + 50 || L.right < -50) continue;
      sink.push(textEl(tx(L.words.join(' ')), L.left, base, cs, cs.color, L.right - L.left));
    }
  }

  function textEl(s, x, y, cs, color, w) {
    const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    const ls = cs.letterSpacing && cs.letterSpacing !== 'normal' ? ` letter-spacing="${n2(parseFloat(cs.letterSpacing))}"` : '';
    const st = cs.fontStyle === 'italic' ? ' font-style="italic"' : '';
    const strokeW = parseFloat(cs.webkitTextStrokeWidth) || 0;
    const outline = strokeW > 0 ? ` ${stroke(cs.webkitTextStrokeColor)} stroke-width="${strokeW}"` : '';
    const fillC = cs.webkitTextFillColor && isClear(cs.webkitTextFillColor) ? 'fill="none"' : fill(color);
    return `<text id="${uid('text-' + s.slice(0, 24))}" x="${n2(x)}" y="${n2(y)}" font-family="${esc(fam)}" font-size="${n2(parseFloat(cs.fontSize))}" font-weight="${cs.fontWeight}"${st}${ls} ${fillC}${outline} xml:space="preserve">${esc(s)}</text>`;
  }

  function gradient(layer, r) {
    const lm = layer.match(/^(repeating-)?(linear|radial)-gradient\((.*)\)$/s);
    if (!lm || lm[1]) return null;
    const parts = splitTop(lm[3]);
    let angle = 180, first = parts[0].trim();
    let radial = lm[2] === 'radial';
    if (!radial && /deg|^to /.test(first)) {
      if (/deg/.test(first)) angle = parseFloat(first);
      else angle = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270, 'to top right': 45, 'to bottom right': 135, 'to bottom left': 225, 'to top left': 315 }[first] ?? 180;
      parts.shift();
    } else if (radial && !/^(rgb|#|hsl|transparent)/.test(first)) parts.shift();
    const stops = parts.map((p, i) => {
      const col = (p.match(/rgba?\([^)]*\)|#[0-9a-f]+|transparent/i) || ['#000'])[0];
      const pos = p.replace(col, '').trim();
      const off = pos.endsWith('%') ? parseFloat(pos) / 100 : pos.endsWith('px') ? parseFloat(pos) / (radial ? Math.max(r.width, r.height) : r.height) : i / Math.max(1, parts.length - 1);
      return `<stop offset="${n2(Math.max(0, Math.min(1, off)))}" ${stopColor(col)}/>`;
    }).join('');
    const id = uid('grad');
    if (radial) defs.push(`<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.7">${stops}</radialGradient>`);
    else {
      const a = (angle - 90) * Math.PI / 180, cx = Math.cos(a) / 2, cy = Math.sin(a) / 2;
      defs.push(`<linearGradient id="${id}" x1="${n2(0.5 - cx)}" y1="${n2(0.5 - cy)}" x2="${n2(0.5 + cx)}" y2="${n2(0.5 + cy)}">${stops}</linearGradient>`);
    }
    return id;
  }
}

/* ---------- helpers ---------- */
function splitTop(s) {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++; if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function isClear(c) { return !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c); }
function parseColor(c) {
  const m = c.match(/rgba?\(([^)]*)\)/);
  if (!m) return { c, a: 1 };
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  const hex = '#' + p.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  return { c: hex, a: p.length > 3 ? p[3] : 1 };
}
let INV = false;
const lum = (h) => { const v = parseInt(h.slice(1, 7), 16); return (((v >> 16) & 255) * 0.299 + ((v >> 8) & 255) * 0.587 + (v & 255) * 0.114) / 255; };
const inv = (h) => INV ? '#' + (0xffffff ^ parseInt(h.slice(1, 7), 16)).toString(16).padStart(6, '0') : h;
function fill(c) { const { c: h0, a } = parseColor(c); const h = inv(h0); return `fill="${h}"${a < 1 ? ` fill-opacity="${+a.toFixed(3)}"` : ''}`; }
function stroke(c) { const { c: h0, a } = parseColor(c); const h = inv(h0); return `stroke="${h}"${a < 1 ? ` stroke-opacity="${+a.toFixed(3)}"` : ''}`; }
function stopColor(c) { if (c === 'transparent') return 'stop-color="#000000" stop-opacity="0"'; const { c: h, a } = parseColor(c); return `stop-color="${h}"${a < 1 ? ` stop-opacity="${+a.toFixed(3)}"` : ''}`; }

const cache = new Map();
async function dataUrl(src) {
  if (src.startsWith('data:')) return src;
  if (cache.has(src)) return cache.get(src);
  const blob = await (await fetch(src)).blob();
  const url = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
  cache.set(src, url);
  return url;
}

/** save the current screen as an SVG file */
export async function downloadScreen(name = 'screen', opts) {
  const svg = await domToSvg(opts);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  a.download = `${name}.svg`; a.click();
  return svg.length;
}
