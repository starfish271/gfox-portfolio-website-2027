/* =========================================================
   ZINE: a scroll-driven flip book built from PROJECTS.
   Leaf 0 front = cover. Leaf k front = project k right page,
   leaf k back = project k+1 left page. Last leaf back = back cover.
   ========================================================= */
import { PROJECTS } from './projects.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// small seeded random so the ransom-note letters look the same on every visit
function rng(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function ransom(text, p) {
  const r = rng(p.id);
  const fonts = ['700 1em var(--sans)', 'italic 400 1.1em var(--serif)', '700 .85em var(--mono)', '400 .95em var(--hand)'];
  const looks = [[p.color, '#111'], ['#111', '#fff'], ['#fff', '#111'], ['#ffd23f', '#111'], [p.paper, '#111']];
  const longest = Math.max(...text.split(' ').map((w) => w.length));
  const size = Math.min(2.5, 17 / longest).toFixed(2); // shrink long words so they never break
  return text.split(' ').map((word) => '<span class="rw">' + [...word].map((ch) => {
    const [bg, fg] = looks[Math.floor(r() * looks.length)];
    const f = fonts[Math.floor(r() * fonts.length)];
    return `<span style="background:${bg};color:${fg};font:${f};font-size:${size}em;transform:rotate(${(r() * 12 - 6).toFixed(1)}deg)">${esc(ch)}</span>`;
  }).join('') + '</span>').join('<span class="sp"></span>');
}

const cover = () => `
  <div class="page cover"><div class="grain"></div>
    <span class="staple" style="top:22%"></span><span class="staple" style="top:72%"></span>
    <div class="cover__top"><span>Issue Nº01</span><span>${PROJECTS.length} projects</span></div>
    <img class="cover__mascot" src="assets/img/mascot.svg" alt="">
    <h2 class="cover__title">GWYN<br>ZINE<em>selected works</em></h2>
    <div class="cover__bot">a small collection of things I made,<br>stapled together with love ✿</div>
  </div>`;

const leftPage = (p, i) => `
  <div class="page" style="background:${p.paper}"><div class="grain"></div>
    <div class="ransom">${ransom(p.title.toUpperCase(), p)}</div>
    <div class="yearsticker" style="background:${p.color}">${esc(p.year)}</div>
    <div class="photo" style="background:${p.color}">
      ${p.images && p.images[0] ? `<img src="${esc(p.images[0])}" alt="">` : '<div class="ph"></div><div class="ph-label">your project photo</div>'}
    </div>
    <span class="tape" style="left:20%;top:calc(38% - .7em);transform:rotate(-8deg)"></span>
    <span class="tape" style="right:16%;top:calc(38% - .5em);transform:rotate(6deg)"></span>
    <div class="caption">fig. ${String(i + 1).padStart(2, '0')}: ${esc(p.kind.toLowerCase())}</div>
    <span class="folio">${String(i * 2 + 2).padStart(2, '0')}</span>
  </div>`;

const rightPage = (p, i) => `
  <div class="page"><div class="grain"></div>
    <div class="pnum"><span>Nº ${String(i + 1).padStart(2, '0')}</span><span>${esc(p.year)}</span></div>
    <div class="pkind">${esc(p.kind)}</div>
    <div class="prole">${esc(p.role)}</div>
    <p class="pblurb">${esc(p.blurb)}</p>
    <ul class="pnotes">${p.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    <div class="pquote">"${esc(p.quote)}"</div>
    <div class="ptools">${p.tools.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
    <div class="pactions">
      <button class="pill" data-open="${p.id}" data-cursor="read"><span data-roll>READ MORE ↗</span></button>
      ${p.inRoom ? `<button class="pill" data-find="${p.inRoom}" data-cursor="go"><span data-roll>FIND IT IN MY ROOM ↓</span></button>` : ''}
    </div>
    <span class="folio">${String(i * 2 + 3).padStart(2, '0')}</span>
  </div>`;

const backCover = () => `
  <div class="page backcover"><div class="grain" style="mix-blend-mode:screen;opacity:.15"></div>
    <h3>thanks<br>for reading</h3>
    <p>the real stuff lives in my room →</p>
    <a class="pill" href="#world" data-cursor="come in"><span data-roll>COME IN ↓</span></a>
  </div>`;

export function initZine({ onOpen, onFind }) {
  const section = document.getElementById('zine');
  const book = document.getElementById('book');
  const wrap = book.parentElement;
  const count = document.getElementById('zineCount');
  const n = PROJECTS.length + 1; // number of leaves

  const leaves = [];
  for (let k = 0; k < n; k++) {
    const front = k === 0 ? cover() : rightPage(PROJECTS[k - 1], k - 1);
    const back = k === n - 1 ? backCover() : leftPage(PROJECTS[k], k);
    const leaf = document.createElement('div');
    leaf.className = 'leaf';
    leaf.innerHTML = `<div class="face face--front">${front}<i class="shade"></i></div><div class="face face--back">${back}<i class="shade"></i></div>`;
    book.appendChild(leaf);
    leaves.push({ el: leaf, front: leaf.children[0], back: leaf.children[1] });
  }
  window.dispatchEvent(new Event('roll:refresh'));

  // scroll length: one screen per leaf + a little rest at the start and end
  section.style.height = (n + 1.4) * 100 + 'svh';

  function size() {
    const r = wrap.getBoundingClientRect();
    const bw = Math.min(r.width * 0.98, r.height * 1.42, 1400);
    book.style.setProperty('--bw', bw + 'px');
    book.style.setProperty('--bh', bw / 1.42 + 'px');
    book.style.setProperty('--bf', bw / 62 + 'px');
  }

  let p = 0;
  function progress() {
    const r = section.getBoundingClientRect();
    const total = section.offsetHeight - innerHeight;
    const raw = clamp(-r.top / total, 0, 1) * n;
    const k = Math.floor(raw), fr = raw - k;
    // hold each spread for a moment, then turn the page
    return Math.min(n, k + clamp((fr - 0.18) / 0.64, 0, 1));
  }

  function render() {
    p = progress();
    leaves.forEach((l, i) => {
      const e = ease(clamp(p - i, 0, 1));
      l.el.style.setProperty('--r', -180 * e + 'deg');
      l.el.style.zIndex = e > 0.5 ? i + 1 : n - i;
      l.front.style.setProperty('--shade', e < 0.5 ? (e * 0.5).toFixed(3) : 0);
      l.back.style.setProperty('--shade', e > 0.5 ? ((1 - e) * 0.5).toFixed(3) : 0);
    });
    // a closed book sits centred: shift it while the cover / back cover turns
    let shift = 0;
    if (p < 1) shift = -25 * (1 - ease(p));
    else if (p > n - 1) shift = 25 * ease(p - (n - 1));
    book.style.setProperty('--shift', shift + '%');
    book.style.setProperty('--shadowL', p < 1 ? '50%' : p > n - 1 ? '0%' : '0%');
    book.style.setProperty('--shadowR', p > n - 1 ? '50%' : '0%');

    const idx = Math.round(p);
    count.textContent = idx === 0 ? 'COVER' : idx >= n ? 'BACK COVER'
      : `SPREAD ${idx}/${n - 1} · ${PROJECTS[idx - 1].title.toUpperCase()}`;
  }

  function goTo(spread) {
    spread = clamp(spread, 0, n);
    const total = section.offsetHeight - innerHeight;
    // land in the middle of a spread's "rest" window
    const t = spread === 0 ? 0 : (spread - 1 + 0.9) / n;
    scrollTo({ top: section.offsetTop + total * Math.min(1, t), behavior: 'smooth' });
  }

  document.getElementById('zinePrev').onclick = () => goTo(Math.round(p) - 1);
  document.getElementById('zineNext').onclick = () => goTo(Math.round(p) + 1);

  book.addEventListener('click', (e) => {
    const open = e.target.closest('[data-open]');
    const find = e.target.closest('[data-find]');
    if (open) return onOpen(open.dataset.open);
    if (find) return onFind(find.dataset.find);
    if (e.target.closest('a,button')) return;
    // click the right half to flip forward, left half to flip back
    const r = book.getBoundingClientRect();
    goTo(Math.round(p) + (e.clientX > r.left + r.width / 2 ? 1 : -1));
  });
  book.dataset.cursor = 'flip';

  addEventListener('keydown', (e) => {
    const r = section.getBoundingClientRect();
    if (r.top > 10 || r.bottom < innerHeight - 10) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(Math.round(p) + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(Math.round(p) - 1); }
  });

  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { render(); ticking = false; }); } }, { passive: true });
  addEventListener('resize', () => { size(); render(); });
  size(); render();
}
