import { SITE } from './projects.js';
import { ROOM_PROJECTS, STAIRS } from './content.js';
import { initZine } from './zine.js';
import { openProject } from './window.js';
import { initHero } from './hero.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- fill copy from SITE ---------- */
$$('[data-site]').forEach((el) => { const v = SITE[el.dataset.site]; if (v != null) el.innerHTML = v; });
$('#contactMail').textContent = SITE.email;
$('#contactMail').href = 'mailto:' + SITE.email;
$('#contactLinks').innerHTML = SITE.socials.map((s) => `<a class="pill" href="${s.url}" target="_blank" rel="noopener"><span data-roll>${s.label} ↗</span></a>`).join('');
const resume = SITE.socials.find((s) => s.label === 'Résumé');
if (resume) $$('[data-site-link="Résumé"]').forEach((a) => (a.href = resume.url));
const bits = [SITE.taglineA, '✿', SITE.taglineB, '☆', 'Designer & maker', '✿', 'Currently: building my world', '☆'];
$('#marquee').innerHTML = [...bits, ...bits, ...bits, ...bits].map((b) => `<span>${b}</span>`).join('');

/* ---------- text roll on every pill (the site's signature hover) ---------- */
function rollify() {
  $$('[data-roll]:not(.roll)').forEach((el) => {
    const t = el.innerHTML;
    el.classList.add('roll');
    el.innerHTML = `<span>${t}</span><span aria-hidden="true">${t}</span>`;
  });
}
rollify();
addEventListener('roll:refresh', rollify);

/* ---------- loader (full intro on first visit, quick after) ---------- */
const loader = $('#loader');
const seen = sessionStorage.getItem('gwyn-seen');
function reveal() {
  loader.classList.add('done');
  document.body.classList.add('ready');
  setTimeout(() => loader.classList.add('gone'), 950);
}
if (seen || reduced) { loader.classList.add('gone'); requestAnimationFrame(() => document.body.classList.add('ready')); }
else {
  sessionStorage.setItem('gwyn-seen', '1');
  requestAnimationFrame(() => ($('.loader__bar i').style.width = '100%'));
  Promise.all([document.fonts.ready, new Promise((r) => setTimeout(r, 1300))]).then(reveal);
}

/* ---------- custom cursor ---------- */
const cursor = $('#cursor');
const cLabel = $('.cursor__label', cursor);
let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy, roomLabel = '';
if (finePointer && !reduced) document.body.classList.add('custom-cursor');
addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; });
addEventListener('pointerdown', () => cursor.classList.add('down'));
addEventListener('pointerup', () => cursor.classList.remove('down'));
function setLabel(t) { if (t) cLabel.textContent = t; cursor.classList.toggle('has-label', !!t); }
// the arrow turns into a pointing hand over anything you can click (and over hoverable things in the 3D room)
const CLICKABLE = 'a[href], button:not(:disabled), [role="button"], [role="slider"], summary, label[for], select, input[type="range"], input[type="checkbox"], input[type="file"], [data-cursor], .tvx__vid';
let overClickable = false;
const syncHand = () => cursor.classList.toggle('is-hand', overClickable || !!roomLabel);
addEventListener('pointerover', (e) => {
  overClickable = !!(e.target.closest && e.target.closest(CLICKABLE)); syncHand();
  if (roomLabel) return;
  const el = e.target.closest('[data-cursor]');
  setLabel(el ? el.dataset.cursor : '');
});
addEventListener('cursor:label', (e) => {
  const d = e.detail;   // a label, or { text, side } (side 'left' puts the bubble on the left of the cursor)
  roomLabel = (typeof d === 'string' ? d : d && d.text) || '';
  cursor.classList.toggle('label-left', !!(d && d.side === 'left'));
  setLabel(roomLabel); syncHand();
});

/* ---------- hero: mouse parallax + scroll drift ---------- */
const photo = $('#heroPhoto');
initHero({ root: photo, link: $('#heroHole'), meLink: $('#heroMe'), reduced }).catch((e) => console.warn('hero photo', e));
const title = $('.hero__title');
let mx = 0, my = 0, pmx = 0, pmy = 0;
addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

function frame() {
  cx += (tx - cx) * 0.35; cy += (ty - cy) * 0.35;
  cursor.style.transform = `translate(${cx - 3}px, ${cy - 2}px)`;
  if (!reduced) {
    pmx += (mx - pmx) * 0.06; pmy += (my - pmy) * 0.06;
    const s = Math.min(scrollY, innerHeight);
    photo.style.transform = `translate(${pmx * -22}px, ${pmy * -12 + s * 0.12}px) rotate(${pmx * -1.2}deg) scale(${1 + s / innerHeight * 0.06})`;
    title.style.transform = `translate(${pmx * 10}px, ${s * -0.18}px)`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- time of day: sunrise · day · sunset · night ----------
   Drives the site colours AND the light in the room. */
const PAL = {
  bg:    ['#fff3ea', '#ffffff', '#ffe9e1', '#0f0e12'],
  paper: ['#fbe4d4', '#f4efe6', '#f8d6cc', '#1b1a20'],
  soft:  ['#94806f', '#8a857c', '#957a7f', '#8f8a99'],
  stageA:['#fff0e2', '#fff3e8', '#ffd9c4', '#2a2440'],
  stageB:['#ffc9a8', '#f1d9c6', '#d98aa0', '#0d0b16'],
};
const NAMES = ['SUNRISE', 'DAY', 'SUNSET', 'NIGHT'];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixHex = (a, b, f) => 'rgb(' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * f)).join(',') + ')';
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pick = (arr, t) => { const i = Math.min(2, Math.floor(t)); let f = t - i; if (i === 2) f = smooth(0.3, 0.7, f); return mixHex(arr[i], arr[i + 1], f); };
const ranges = $$('.tod__range');
const mode = $('#modeToggle');
function setTod(t, from) {
  window.__tod = t;
  const b = document.body.style, night = t > 2.5;
  b.setProperty('--bg', pick(PAL.bg, t));
  b.setProperty('--paper', pick(PAL.paper, t));
  b.setProperty('--soft', pick(PAL.soft, t));
  b.setProperty('--stage-a', pick(PAL.stageA, t));
  b.setProperty('--stage-b', pick(PAL.stageB, t));
  b.setProperty('--ink', night ? '#f3efe7' : '#0e0e0e');
  b.setProperty('--tod', t / 3);
  document.body.classList.toggle('lights-off', night);
  ranges.forEach((r) => { if (r !== from) r.value = t; });
  $$('[data-tod-label]').forEach((l) => (l.textContent = NAMES[Math.round(t)]));
  if (mode) { mode.setAttribute('aria-pressed', night); $('.mode__txt', mode).textContent = night ? 'LIGHTS ON' : 'LIGHTS OFF'; }
  dispatchEvent(new CustomEvent('tod', { detail: t }));
}
ranges.forEach((r) => r.addEventListener('input', () => setTod(+r.value, r)));
// the switch jumps between day and night, easing through the slider (not on the page for now)
let todAnim = 0;
if (mode) mode.addEventListener('click', () => {
  const from = window.__tod, to = from > 2.5 ? 1 : 3, t0 = performance.now(), id = ++todAnim;
  const step = (now) => { if (id !== todAnim) return; const k = Math.min(1, (now - t0) / 900); setTod(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
});
window.__setTod = setTod;   // for local tuning only
// for now the site is always night, with the room's lights on
setTod(3);

/* ---------- zine ---------- */
let room = null, pendingFocus = null;
function findInRoom(key) {
  $('#world').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  pendingFocus = key;
}
const zineApi = initZine({ onOpen: (id) => openProject(id), onFind: findInRoom });

/* ---------- list view (accessible fallback for the room) ---------- */
const roomIds = ROOM_PROJECTS.filter((p) => p.status !== 'coming soon').map((p) => p.id);
$('#projectList').innerHTML = [
  ...ROOM_PROJECTS.filter((p) => p.status !== 'coming soon').map((p) => `<li><button class="pill" data-id="${p.id}"><span data-roll>${p.title} · ${p.kind}</span></button></li>`),
  '<li><button class="pill" data-act="tv"><span data-roll>Video work (TV)</span></button></li>',
  '<li><button class="pill" data-act="fridge"><span data-roll>Leave a fridge-magnet note</span></button></li>',
  ...STAIRS.map((s) => s.action === 'email'
    ? '<li><button class="pill" data-act="email"><span data-roll>Email me</span></button></li>'
    : `<li><a class="pill" href="${s.url}" ${/^https?:/.test(s.url) ? 'target="_blank" rel="noopener"' : ''}><span data-roll>${s.label} ↗</span></a></li>`),
].join('');
rollify();
$('#projectList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-id]'); if (b) return openProject(b.dataset.id, { list: roomIds });
  const a = e.target.closest('[data-act]'); if (!a) return;
  const P = await import('./room/panels.js');
  if (a.dataset.act === 'tv') P.openTv({});
  if (a.dataset.act === 'fridge') P.openFridge({});
  if (a.dataset.act === 'email') P.openEmail({});
});

/* ---------- 3D room: only load Three.js when you get close ---------- */
const io = new IntersectionObserver(async (entries) => {
  if (!entries.some((e) => e.isIntersecting)) return;
  io.disconnect();
  try {
    const m = await import('./room/index.js');
    room = await m.initRoom({ openProject, track: $('#worldTrack'), zineInfo: zineApi && zineApi.backCoverInfo });
    // "find it in my room" from the zine waits until the camera has arrived
    setInterval(() => { if (pendingFocus && room.mode === 'explore' && room.focusThing(pendingFocus)) pendingFocus = null; }, 300);
  } catch (err) {
    console.error(err);
    $('#worldLoading').textContent = "( MY ROOM COULDN'T LOAD. TRY THE LIST VIEW BELOW )";
    $('.world__list').open = true;
  }
}, { rootMargin: '900px 0px' });
io.observe($('#worldSection'));
