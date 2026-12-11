/* Project "window": the in-depth card that opens from the zine and the room.
   It reads from both projects.js (zine) and content.js (room). */
import { PROJECTS } from './projects.js';
import { ROOM_PROJECTS } from './content.js';

const ALL = [...PROJECTS, ...ROOM_PROJECTS];
const win = document.getElementById('pwin');
const body = document.getElementById('pwinBody');
const backdrop = document.getElementById('pwinBackdrop');
const file = document.getElementById('pwinFile');
const bar = document.getElementById('pwinBar');

let list = [];   // ids you can step through with prev / next
let current = -1;
let closedCb = null;
let lastFocus = null;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const find = (id) => ALL.find((p) => p.id === id);

function videoEmbed(u) {
  let m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/);
  if (m) return `<iframe src="https://www.youtube-nocookie.com/embed/${m[1]}?rel=0" allow="fullscreen; picture-in-picture" allowfullscreen title="video"></iframe>`;
  m = u.match(/vimeo\.com\/(\d+)/);
  if (m) return `<iframe src="https://player.vimeo.com/video/${m[1]}" allow="fullscreen; picture-in-picture" allowfullscreen title="video"></iframe>`;
  return `<video src="${esc(u)}" controls playsinline></video>`;
}

function render(p) {
  const d = p.details || {};
  const n = list.length;
  const prev = n > 1 ? find(list[(current - 1 + n) % n]) : null;
  const next = n > 1 ? find(list[(current + 1) % n]) : null;
  win.style.setProperty('--pc', p.color || 'var(--accent)');
  file.textContent = p.id + '.project';
  const imgs = p.images && p.images.length ? p.images.slice(0, 3) : [null, null, null];
  const soon = p.status === 'coming soon';
  body.innerHTML = `
    <div class="pw-hero" style="background:${esc(p.color || '#ff5a1f')}"><div class="ph"></div>
      ${p.status ? `<span class="pw-status">${esc(p.status)}</span>` : ''}
      <h2 id="pwinTitle">${esc(p.title)}</h2><p>${esc(p.kind)}</p></div>
    ${soon ? `<div class="pw-sec"><p>${esc(p.blurb)}</p></div>` : `
    ${p.year || p.role || p.tools ? `<div class="pw-meta">
      <div><b>Year</b>${esc(p.year || '—')}</div>
      <div><b>Role</b>${esc(p.role || '—')}</div>
      <div><b>Tools</b>${(p.tools || []).map(esc).join(', ') || '—'}</div>
    </div>` : ''}
    ${p.video ? `<div class="pw-video">${videoEmbed(p.video)}</div>` : ''}
    <div class="pw-sec"><h3>Overview</h3><p>${esc(d.overview || p.blurb)}</p></div>
    ${p.video ? '' : `<div class="pw-gallery">
      ${imgs.map((src, k) => src ? `<div><img src="${esc(src)}" alt="" loading="lazy"></div>`
        : `<div style="background:${k ? esc(p.paper || '#f4efe6') : esc(p.color || '#ff5a1f')}"><span>image ${k + 1}</span></div>`).join('')}
    </div>`}
    ${p.demos && p.demos.length ? `<div class="pw-sec"><h3>Try it</h3>
      <div class="pw-demotabs">${p.demos.map((x, k) => `<button class="pill" data-demo="${k}"><span data-roll>${esc(x.label)}</span></button>`).join('')}</div>
      <div class="pw-demo" id="pwDemo"></div></div>` : ''}
    ${p.embed ? `<div class="pw-demo"><iframe src="${esc(p.embed)}" title="${esc(p.title)} demo" loading="lazy"></iframe></div>` : ''}
    ${d.process && d.process.length ? `<div class="pw-sec"><h3>Process</h3><ol class="pw-steps">${d.process.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}
    ${d.outcome ? `<div class="pw-sec"><h3>Outcome</h3><p>${esc(d.outcome)}</p></div>` : ''}
    ${d.links && d.links.length ? `<div class="pw-links">${d.links.map((l) => `<a class="pill" href="${esc(l.url)}" target="_blank" rel="noopener"><span data-roll>${esc(l.label)} ↗</span></a>`).join('')}</div>` : ''}`}
    ${n > 1 ? `<div class="pw-nav">
      <button class="pill" data-go="-1"><span data-roll>← ${esc(prev.title)}</span></button>
      <button class="pill" data-go="1"><span data-roll>${esc(next.title)} →</span></button>
    </div>` : ''}`;
  dispatchEvent(new Event('roll:refresh'));
  body.scrollTop = 0;
}

/** opts.list: ids for prev / next · opts.onClosed: called when the window closes */
export function openProject(id, opts = {}) {
  const p = find(id);
  if (!p) return;
  if (current < 0) lastFocus = document.activeElement;
  list = opts.list || (PROJECTS.some((x) => x.id === id) ? PROJECTS.map((x) => x.id) : [id]);
  if (!list.includes(id)) list = [id, ...list];
  current = list.indexOf(id);
  if (opts.onClosed !== undefined) closedCb = opts.onClosed;
  render(p);
  win.hidden = false;
  win.style.setProperty('--dx', '0px');
  win.style.setProperty('--dy', '0px');
  requestAnimationFrame(() => { win.classList.add('on'); backdrop.classList.add('on'); });
  document.getElementById('pwinClose').focus({ preventScroll: true });
  dispatchEvent(new CustomEvent('project:open', { detail: id }));
}

export function closeProject() {
  if (current < 0) return false;
  current = -1;
  win.classList.remove('on');
  backdrop.classList.remove('on');
  setTimeout(() => { if (current < 0) { win.hidden = true; body.innerHTML = ''; } }, 450);
  const cb = closedCb; closedCb = null;
  cb && cb();
  dispatchEvent(new Event('project:close'));
  lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
  return true;
}

body.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (b) {
    const k = (current + +b.dataset.go + list.length) % list.length;
    current = k; render(find(list[k]));
  }
  const dm = e.target.closest('[data-demo]');
  if (dm) {
    const p = find(list[current]);
    const demo = p.demos[+dm.dataset.demo];
    body.querySelector('#pwDemo').innerHTML = `<iframe src="${esc(demo.url)}" title="${esc(demo.label)}" loading="lazy"></iframe>`;
  }
});
document.getElementById('pwinClose').addEventListener('click', closeProject);
backdrop.addEventListener('click', closeProject);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && closeProject()) e.preventDefault(); });

/* drag the window around by its title bar, like a real little OS */
bar.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  const sx = e.clientX, sy = e.clientY;
  const ox = parseFloat(win.style.getPropertyValue('--dx')) || 0;
  const oy = parseFloat(win.style.getPropertyValue('--dy')) || 0;
  win.classList.add('dragging');
  const mv = (ev) => {
    win.style.setProperty('--dx', ox + ev.clientX - sx + 'px');
    win.style.setProperty('--dy', oy + ev.clientY - sy + 'px');
  };
  const up = () => { win.classList.remove('dragging'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
  addEventListener('pointermove', mv);
  addEventListener('pointerup', up);
});
