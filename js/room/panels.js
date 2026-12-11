/* The 2D overlays that open on top of the room:
   TV guide + full-size TV, tapestry carousel, fridge-magnet keyboard,
   email window, rug tools. */
import { ROOM_PROJECTS, TV_CHANNELS, TAPESTRY, WALL_TEXT } from '../content.js';
import { SITE } from '../projects.js';
import { sendMessage, isLive } from '../backend.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const byId = (id) => ROOM_PROJECTS.find((p) => p.id === id);
const pwinOpen = () => document.getElementById('pwin').classList.contains('on');

let root;
function ui() {
  if (!root) { root = document.createElement('div'); root.id = 'roomUi'; document.body.appendChild(root); }
  return root;
}

/** generic panel: returns { el, close } */
function panel(cls, html, onClose) {
  const el = document.createElement('div');
  el.className = 'rpanel ' + cls;
  el.innerHTML = html;
  ui().appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  const key = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !pwinOpen()) close(); };
  addEventListener('keydown', key);
  let closed = false;
  function close() {
    if (closed) return; closed = true;
    removeEventListener('keydown', key);
    el.classList.remove('on');
    setTimeout(() => el.remove(), 400);
    onClose && onClose();
  }
  el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  dispatchEvent(new Event('roll:refresh'));
  return { el, close };
}

export function embedUrl(u) {
  if (!u) return '';
  let m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/);
  if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0`;
  m = u.match(/vimeo\.com\/(\d+)/);
  if (m) return `https://player.vimeo.com/video/${m[1]}?autoplay=1`;
  return u;
}

/* ---------- tapestry carousel ---------- */
export function openTapestry({ openProject, onClose }) {
  const items = TAPESTRY.map(byId).filter(Boolean);
  let i = 0;
  const p = panel('rp-tapestry', `
    <div class="tap" role="dialog" aria-label="Textile and electronics projects">
      <div class="tap__fringe"></div>
      <div class="tap__body">
        <span class="label tap__head">( E-TEXTILES PROJECTS )</span>
        <button class="tap__arrow" data-dir="-1" aria-label="Previous" data-cursor="prev">‹</button>
        <div class="tap__card" id="tapCard"></div>
        <button class="tap__arrow" data-dir="1" aria-label="Next" data-cursor="next">›</button>
        <span class="label tap__count" id="tapCount"></span>
      </div>
      <div class="tap__fringe"></div>
      <button class="pill rp-close" data-close><span data-roll>← BACK TO ROOM</span></button>
    </div>`, onClose);
  const card = p.el.querySelector('#tapCard'), count = p.el.querySelector('#tapCount');
  function show(k, dir = 0) {
    i = (k + items.length) % items.length;
    const it = items[i];
    card.style.setProperty('--dir', dir);
    card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    card.innerHTML = `
      <div class="tap__img" style="background:${esc(it.color)}">${it.images && it.images[0] ? `<img src="${esc(it.images[0])}" alt="">` : '<span>image</span>'}</div>
      <div class="tap__txt">
        <h3>${esc(it.title)}</h3><p class="tap__kind">${esc(it.kind)}</p>
        <p>${esc(it.blurb)}</p>
        <button class="pill" data-open="${it.id}" data-cursor="open"><span data-roll>OPEN PROJECT ↗</span></button>
      </div>`;
    count.textContent = `${i + 1} / ${items.length}`;
    dispatchEvent(new Event('roll:refresh'));
  }
  p.el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-dir]'); if (a) show(i + +a.dataset.dir, +a.dataset.dir);
    const o = e.target.closest('[data-open]'); if (o) openProject(o.dataset.open, { list: TAPESTRY });
  });
  const key = (e) => { if (pwinOpen()) return; if (e.key === 'ArrowLeft') show(i - 1, -1); if (e.key === 'ArrowRight') show(i + 1, 1); };
  addEventListener('keydown', key);
  let sx = null;
  card.addEventListener('pointerdown', (e) => (sx = e.clientX));
  card.addEventListener('pointerup', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 50) show(i + (e.clientX < sx ? 1 : -1), e.clientX < sx ? 1 : -1); sx = null; });
  show(0);
  const close = p.close;
  return { close: () => { removeEventListener('keydown', key); close(); } };
}

/* ---------- TV guide + full-size TV ---------- */
export function openTv({ onClose, onChannel }) {
  const p = panel('rp-tv', `
    <div class="tv" role="dialog" aria-label="TV guide">
      <div class="tv__screen" id="tvScreen"></div>
      <div class="tv__bar">
        <button class="pill" id="tvGuideBtn" hidden><span data-roll>← GUIDE</span></button>
        <span class="label">( GWYN TV )</span>
        <button class="pill" data-close><span data-roll>BACK TO ROOM ✕</span></button>
      </div>
    </div>`, () => { screen.innerHTML = ''; onClose && onClose(); });
  const screen = p.el.querySelector('#tvScreen'), guideBtn = p.el.querySelector('#tvGuideBtn');
  function guide() {
    guideBtn.hidden = true;
    screen.innerHTML = `<div class="tv__guide"><h3>CHANNELS</h3><div class="tv__grid">${TV_CHANNELS.map((c, i) => `
      <button class="tv__ch" data-ch="${i}" style="--c:${esc(c.color)}" data-cursor="watch">
        <span class="tv__num">CH ${String(i + 1).padStart(2, '0')}</span>
        <b>${esc(c.title)}</b><i>${esc(c.sub)}</i>
      </button>`).join('')}</div></div>`;
  }
  function play(i) {
    const c = TV_CHANNELS[i];
    onChannel && onChannel(i);
    guideBtn.hidden = false;
    if (c.src) screen.innerHTML = `<video src="${esc(c.src)}" controls autoplay playsinline></video>`;
    else if (c.embed) screen.innerHTML = `<iframe src="${esc(embedUrl(c.embed))}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(c.title)}"></iframe>`;
    else screen.innerHTML = `<div class="tv__static" style="--c:${esc(c.color)}"><b>${esc(c.title)}</b><span>add a video in js/content.js → TV_CHANNELS</span></div>`;
  }
  screen.addEventListener('click', (e) => { const b = e.target.closest('[data-ch]'); if (b) play(+b.dataset.ch); });
  guideBtn.addEventListener('click', guide);
  guide();
  return p;
}

/* ---------- fridge magnet keyboard ---------- */
const MAGNET_COLORS = ['#F85D8E', '#f2c94c', '#7aa7ff', '#5fd3b4', '#ff8fb1', '#b38cff'];
export function magnetColor(ch, k) { return MAGNET_COLORS[(ch.charCodeAt(0) * 7 + k * 3) % MAGNET_COLORS.length]; }

export function openFridge({ onType, onClose, onSent }) {
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM', '!?♥☆.,'];
  let text = '';
  const p = panel('rp-fridge', `
    <div class="fr" role="dialog" aria-label="Leave a fridge magnet note">
      <div class="fr__head"><span class="label">( ${esc(WALL_TEXT.fridgeHint)} )</span><span class="label fr__n" id="frN">0 / 80</span></div>
      <div class="fr__preview" id="frPrev" aria-live="polite"></div>
      <div class="fr__keys">
        ${rows.map((r) => `<div class="fr__row">${[...r].map((ch, k) => `<button class="mag" data-k="${ch}" style="--m:${magnetColor(ch, k)}">${ch}</button>`).join('')}</div>`).join('')}
        <div class="fr__row">
          <button class="mag mag--wide" data-k="⌫" style="--m:#ddd">⌫</button>
          <button class="mag mag--space" data-k=" " style="--m:#fff">SPACE</button>
          <button class="mag mag--send" data-send style="--m:#0e0e0e">SEND ✉</button>
        </div>
      </div>
      <input class="fr__from" id="frFrom" maxlength="60" placeholder="sign it (optional): your name or @">
      <p class="fr__status" id="frStatus">${isLive() ? 'Type with the magnets (or your keyboard). Only I can read these.' : 'DEMO MODE: notes stay in your browser until the backend is set up.'}</p>
      <button class="pill rp-close" data-close><span data-roll>← BACK TO ROOM</span></button>
    </div>`, () => { removeEventListener('keydown', key); onClose && onClose(); });
  const prev = p.el.querySelector('#frPrev'), n = p.el.querySelector('#frN'), status = p.el.querySelector('#frStatus'), from = p.el.querySelector('#frFrom');
  function set(t) {
    text = t.slice(0, 80);
    prev.innerHTML = [...text].map((c, k) => c === ' ' ? '<i class="sp"></i>' : `<span style="--m:${magnetColor(c, k)};--r:${((c.charCodeAt(0) * 13 + k * 7) % 14) - 7}deg">${esc(c)}</span>`).join('') || '<em>your note shows up here + on the freezer door</em>';
    n.textContent = `${text.length} / 80`;
    onType && onType(text);
  }
  function press(k) {
    if (k === '⌫') set(text.slice(0, -1));
    else set(text + k);
  }
  async function send() {
    if (!text.trim()) { status.textContent = 'Add a few magnets first!'; return; }
    status.textContent = 'Sending…';
    try {
      const r = await sendMessage({ kind: 'fridge', body: text, from: from.value });
      status.textContent = r.demo ? 'Saved (demo mode). Once the backend is set up, these go straight to Gwyn.' : 'Sent! Thank you ♥';
      onSent && onSent(text);
      setTimeout(() => set(''), 1600);
    } catch (e) { status.textContent = "Hmm, that didn't send. Try again in a sec?"; }
  }
  p.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]'); if (b) { press(b.dataset.k); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    if (e.target.closest('[data-send]')) send();
  });
  const key = (e) => {
    if (pwinOpen() || e.target === from) return;
    if (e.key === 'Backspace') { e.preventDefault(); press('⌫'); }
    else if (e.key === 'Enter') send();
    else if (e.key.length === 1 && /[\w !?.,♥☆'-]/.test(e.key)) { e.preventDefault(); press(e.key.toUpperCase()); }
  };
  addEventListener('keydown', key);
  set('');
  return p;
}

/* ---------- email window (bottom stair) ---------- */
export function openEmail({ onClose }) {
  const p = panel('rp-email', `
    <form class="mail" role="dialog" aria-label="Send Gwyn an email">
      <div class="pwin__bar mail__bar"><span class="pwin__dots"><i></i><i></i><i></i></span><span class="pwin__file">new_message.eml</span><button type="button" class="pwin__close" data-close aria-label="Close">✕</button></div>
      <label><span>TO</span><input value="Gwyn" disabled></label>
      <label><span>FROM</span><input name="from" type="email" required maxlength="200" placeholder="you@email.com" autocomplete="email"></label>
      <label><span>SUBJECT</span><input name="subject" maxlength="200" placeholder="hi gwyn!"></label>
      <textarea name="body" required maxlength="4000" rows="7" placeholder="say hello, ask about a project, pitch a collab…"></textarea>
      <div class="mail__foot">
        <a class="mail__alt" href="mailto:${esc(SITE.email)}">or use your own mail app ↗</a>
        <button class="pill" type="submit"><span data-roll>SEND ✉</span></button>
      </div>
      <p class="mail__status" aria-live="polite">${isLive() ? '' : 'DEMO MODE: the backend is not set up yet, so use the mail-app link for now.'}</p>
    </form>`, onClose);
  const f = p.el.querySelector('form'), st = p.el.querySelector('.mail__status');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    st.textContent = 'Sending…';
    try {
      const r = await sendMessage({ kind: 'email', from: d.get('from'), subject: d.get('subject'), body: d.get('body') });
      st.textContent = r.demo ? 'Saved in demo mode (not delivered yet).' : 'Sent! I\'ll get back to you soon ✿';
      if (!r.demo) setTimeout(p.close, 1400);
    } catch { st.textContent = 'That didn\'t send. Try the mail-app link instead?'; }
  });
  setTimeout(() => f.from.focus(), 300);
  return p;
}

/* ---------- rug tools (import a picture onto the e-rug) ---------- */
export function openRugTools({ onImage, onReset, onClose }) {
  const p = panel('rp-rug', `
    <div class="rugtools" role="dialog" aria-label="Carpet tools">
      <span class="label">( WOVEN CARPET )</span>
      <p>A tabby + twill weave with a thermochromic finish: hover to warm it up and change its colour. Weave your own picture into it and hovering shows the picture's inverse colours. Nothing is saved or uploaded.</p>
      <label class="pill rug__file"><input type="file" accept="image/*" hidden><span data-roll>IMPORT A PICTURE</span></label>
      <button class="pill" data-reset><span data-roll>RESET CARPET</span></button>
      <button class="pill" data-close><span data-roll>DONE ✓</span></button>
    </div>`, onClose);
  p.el.querySelector('input').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => onImage(img);
    img.src = URL.createObjectURL(file); // stays on this device
  });
  p.el.querySelector('[data-reset]').addEventListener('click', onReset);
  return p;
}

/* ---------- small "back to room" button for zoomed-in views ---------- */
export function backButton(label, onClick) {
  const p = panel('rp-back', `<button class="pill pill--big" data-close data-cursor="back"><span data-roll>← ${esc(label)}</span></button>`, onClick);
  return p;
}
