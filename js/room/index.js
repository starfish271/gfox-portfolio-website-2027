/* =========================================================
   MY WORLD: a two-story loft built with Three.js.
   Everything you'll want to change (projects, links, videos, scans,
   positions) is in js/content.js, not here.
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Cloth } from './cloth.js';
import * as T from './textures.js';
import * as P from './panels.js';
import { buildWorld } from './build.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* lighting keyframes: 0 sunrise · 1 day · 2 sunset · 3 night */
const KF = {
  hemiSky: ['#ffd9bd', '#ffffff', '#ffc2a1', '#3a4378'],
  hemiGround: ['#8a6b5a', '#b9a593', '#7a5a6a', '#1a1626'],
  hemiI: [1.05, 1.3, 0.95, 0.32],
  sunColor: ['#ffb27a', '#fff3df', '#ff8a5a', '#93a8ff'],
  sunI: [2.1, 2.7, 2.0, 0.4],
  sunPos: [[14, 5, 3], [6, 14, 9], [2, 5, 14], [8, 12, 6]],
  practical: [0.4, 0.0, 0.5, 1.0],
  env: [0.4, 0.5, 0.36, 0.12],
};
const kfNum = (a, t) => { const i = Math.min(2, Math.floor(t)); return lerp(a[i], a[i + 1], t - i); };
const kfCol = (a, t, out) => { const i = Math.min(2, Math.floor(t)); return out.set(a[i]).lerp(new THREE.Color(a[i + 1]), t - i); };
const kfVec = (a, t, out) => { const i = Math.min(2, Math.floor(t)); return out.fromArray(a[i]).lerp(new THREE.Vector3().fromArray(a[i + 1]), t - i); };

export async function initRoom({ openProject, track, zineInfo }) {
  const stage = document.getElementById('worldStage');
  const canvas = document.getElementById('worldCanvas');
  const tip = document.getElementById('worldTip');
  const loading = document.getElementById('worldLoading');
  const touch = matchMedia('(pointer: coarse)').matches;
  const EDIT = new URLSearchParams(location.search).has('edit');

  await T.loadFonts();

  /* ---------- renderer / scene / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const HOME = { pos: new THREE.Vector3(), target: new THREE.Vector3(-0.2, 2.3, -0.6), dist: 23 };
  const HOME_DIR = new THREE.Vector3(1, 0.7, 1).normalize();

  /* ---------- pointer state (registered BEFORE OrbitControls so we can claim drags on cloth) ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2(9, 9);
  let controls;
  let hovered = null, inside = false, pointerDirty = false;
  let press = null;          // { hot, hit, x, y, id }
  let drag = null;           // { cloth, plane }
  let mode = 'intro';        // intro (before the first frame) · explore · busy (camera moving) · focus · gallery
  let look = null;           // drag-to-look in progress: { x, y, az, pol, moved }
  const setNdc = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  canvas.addEventListener('pointerdown', (e) => {
    setNdc(e);
    if (mode !== 'explore' && mode !== 'gallery') return;
    const hit = pickAt();
    press = { hot: hit && hit.hot, hit: hit && hit.hit, x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType };
    const onCloth = hit && hit.hot.cloth && e.pointerType === 'mouse' && !EDIT;
    if (mode === 'explore' && !onCloth && e.pointerType === 'mouse' && controls.enabled) look = { x: e.clientX, y: e.clientY, az: rig.azT, pol: rig.polT, moved: false };
  }, { capture: true });

  /* drag-to-look: works at every point of the scroll zoom, not just when fully zoomed out.
     The scroll sets the base view; dragging turns the camera around it (within the same limits the
     room always had), so scrolling and looking around never fight each other. */
  const rig = { az: 0, pol: 0, azT: 0, polT: 0 };
  const HOME_POL = Math.acos(new THREE.Vector3(1, 0.7, 1).normalize().y);
  const AZ_LIM = [0.08 - Math.PI / 4, Math.PI / 4 - 0.08], POL_LIM = [0.62 - HOME_POL, Math.PI / 2 - 0.04 - HOME_POL];
  controls = { enabled: true, target: new THREE.Vector3() };   // edit mode switches drag-look off while moving things
  if (touch) canvas.style.touchAction = 'pan-y';

  /* ---------- build the loft ---------- */
  const room = new THREE.Group(); scene.add(room);
  const hots = [];
  const W = buildWorld({ THREE, room, T, hot: (root, o) => { const h = { root, h: 0, target: 0, mats: null, ...o }; root.userData.hot = h; hots.push(h); return h; }, renderer });
  // mirror leaves: they reflect a dark room with a few small, very bright lights in it (lamp, window,
  // the star, the fairy lights), so most of them stay dark and the ones turned toward a light flash
  {
    const env = new RoomEnvironment();                     // the same reflections as everything else in the room…
    const spot = (dir, r, hex, k) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) }));
      m.position.copy(new THREE.Vector3(...dir).normalize().multiplyScalar(10)); env.add(m);
    };
    spot([0.3, 0.9, 0.2], 1.6, '#fff4e0', 42);    // ceiling light
    spot([1, 0.25, 0.4], 1.2, '#cfe0ff', 30);     // window
    spot([-0.6, 0.5, 0.6], 0.9, '#ffd27a', 36);   // the star
    spot([0.2, 0.1, 1], 1.1, '#fff1d6', 30);      // lamp downstairs
    spot([-0.9, 0.1, -0.3], 0.7, '#ff9cc0', 27);   // pink glow
    spot([0.5, -0.2, -1], 0.6, '#ffffff', 36);
    spot([-0.2, 0.7, -0.8], 0.5, '#ffe9b0', 36);
    // plus a scatter of small bright points (fairy lights / reflections), so more of them catch a glint
    const rr = T.rng(7), warm = ['#fff4e0', '#ffe2a8', '#ffffff', '#ffc6da', '#d6e6ff'];
    for (let i = 0; i < 28; i++) {
      const th = rr() * Math.PI * 2, y = rr() * 1.6 - 0.5;
      spot([Math.cos(th), y, Math.sin(th)], 0.25 + rr() * 0.35, warm[i % warm.length], 30);
    }
    const glint = pmrem.fromScene(env, 0.04).texture;      // …plus the bright points, which still flash at the room's dim level
    room.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.userData || !o.material.userData.mirror) return;
      o.material.envMap = glint; o.material.envMapIntensity = 0.32; o.material.needsUpdate = true;
    });
  }

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight('#ffffff', '#b9a593', 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3df', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  sun.target.position.set(0, 1.5, -1); scene.add(sun, sun.target);

  /* ---------- time of day ---------- */
  let tod = window.__tod ?? 1, todDrawn = -1;
  addEventListener('tod', (e) => { tod = e.detail; });
  const tmpC = new THREE.Color(), tmpV = new THREE.Vector3();
  // multipliers a local tuning page can change (the site itself just uses these defaults)
  const TUNE = { ambient: 1, sun: 1, lamps: 1, env: 1, exposure: 1, zoom: 1 };
  function applyTod() {
    hemi.color.copy(kfCol(KF.hemiSky, tod, tmpC));
    hemi.groundColor.copy(kfCol(KF.hemiGround, tod, tmpC));
    hemi.intensity = kfNum(KF.hemiI, tod) * TUNE.ambient;
    sun.color.copy(kfCol(KF.sunColor, tod, tmpC));
    sun.intensity = kfNum(KF.sunI, tod) * TUNE.sun;
    sun.position.copy(kfVec(KF.sunPos, tod, tmpV));
    scene.environmentIntensity = kfNum(KF.env, tod) * TUNE.env;
    W.setPractical(kfNum(KF.practical, tod) * TUNE.lamps);
    if (Math.abs(todDrawn - tod) > 0.01) { W.drawSky(tod); todDrawn = tod; }
  }

  /* ---------- picking ---------- */
  function allowed(h) {
    if (mode === 'gallery') return h.sub === 'gallery';
    return mode === 'explore' && (!h.sub || h.sub === 'gallery');   // the pictures work from the room view too
  }
  function pickAt() {
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObject(room, true);
    for (const hit of hits) {
      if (!hit.object.visible) continue;
      for (let o = hit.object; o; o = o.parent) {
        const h = o.userData.hot;
        if (h && allowed(h)) return { hot: h, hit };
      }
      return null; // something solid is in the way
    }
    return null;
  }
  function setHover(h) {
    if (h === hovered) return;
    if (hovered) hovered.target = 0;
    hovered = h;
    if (h) h.target = 1;
    canvas.style.cursor = h ? (h.cloth ? 'grab' : 'pointer') : (mode === 'explore' && !touch ? 'grab' : 'default');
    dispatchEvent(new CustomEvent('cursor:label', { detail: h ? { text: h.cursor ?? 'open', side: h.cursorSide || '' } : '' }));
    if (h) { tip.textContent = h.tip; tip.classList.add('on'); } else tip.classList.remove('on');
  }
  canvas.addEventListener('pointermove', (e) => {
    inside = true; setNdc(e); pointerDirty = true;
    if (look && press && !drag) {
      const dx = e.clientX - look.x, dy = e.clientY - look.y;
      if (!look.moved && Math.hypot(dx, dy) > 4) { look.moved = true; setHover(null); canvas.style.cursor = 'grabbing'; try { canvas.setPointerCapture(e.pointerId); } catch (er) {} }
      if (look.moved) {
        const k = (2 * Math.PI * 0.45) / canvas.clientHeight;
        rig.azT = clamp(look.az - dx * k, AZ_LIM[0], AZ_LIM[1]);
        rig.polT = clamp(look.pol - dy * k, POL_LIM[0], POL_LIM[1]);
      }
      return;
    }
    if (press && !drag && press.hot && press.hot.cloth && press.type === 'mouse' && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) startClothDrag(e);
    if (drag) moveClothDrag();
  });
  canvas.addEventListener('pointerleave', () => { inside = false; if (!drag) { ndc.set(9, 9); setHover(null); } });
  const up = (e) => {
    if (drag) { drag.cloth.endGrab(); drag = null; canvas.style.cursor = 'grab'; press = null; return; }
    const lk = look; look = null;
    if (lk && lk.moved) { canvas.style.cursor = 'grab'; pointerDirty = true; }
    if (!press) return;
    const p = press; press = null;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return;
    setNdc(e);
    const hit = pickAt();
    if (EDIT) { editPick(); return; }
    if (hit && hit.hot === p.hot) { setHover(null); hit.hot.click(hit.hit); }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => { if (drag) { drag.cloth.endGrab(); drag = null; } press = null; look = null; });

  /* ---------- dragging cloth (the e-rug interaction) ---------- */
  const plane = new THREE.Plane(), planeHit = new THREE.Vector3();
  function startClothDrag(e) {
    const { hot, hit } = press;
    const cloth = hot.cloth;
    const i = cloth.indexFromUv(hit.uv);
    if (cloth.layout === 'hang') plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), hit.point.clone().add(new THREE.Vector3(0, 0, 0.35)));
    else plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), hit.point.clone().add(new THREE.Vector3(0, hot.lift ?? 0.35, 0)));
    cloth.startGrab(i);
    drag = { cloth };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    tip.classList.remove('on');
  }
  function moveClothDrag() {
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, planeHit)) drag.cloth.moveGrab(planeHit);
  }

  /* ---------- camera moves + focus views ---------- */
  let tween = null;
  const camTarget = new THREE.Vector3().copy(HOME.target);
  function flyTo(pos, target, dur = 1.1, done, up = Y_UP, fov = 30) {
    tween = { fp: camera.position.clone(), ft: camTarget.clone(), tp: pos.clone(), tt: target.clone(), fu: camera.up.clone(), tu: up.clone(), ff: camera.fov, tf: fov, t: 0, dur, done };
  }
  // while zoomed in, the page must not scroll (it would drive the intro camera).
  // Blocking input instead of overflow:hidden keeps the sticky stage in place.
  const stopScroll = (e) => { if (!e.target.closest || !e.target.closest('.rpanel, .pwin')) e.preventDefault(); };
  const stopKeys = (e) => {
    if (e.target.closest && e.target.closest('input, textarea, .pwin__body')) return;
    if ([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) e.preventDefault();
  };
  let locked = false;
  function lockScroll(on) {
    if (on === locked) return; locked = on;
    const f = on ? addEventListener : removeEventListener;
    f('wheel', stopScroll, { passive: false });
    f('touchmove', stopScroll, { passive: false });
    f('keydown', stopKeys);
  }
  function focus(pos, target, nextMode, after) {
    mode = 'busy'; look = null; lockScroll(true); setHover(null);
    flyTo(pos, target, 1.15, () => { mode = nextMode; after && after(); });
  }
  function goHome() {
    mode = 'busy'; setHover(null);
    // back to wherever the scroll left the camera (fully zoomed out, or part way in)
    const b = basePose(scrollProgress(), true);
    flyTo(b.pos, b.target, 1.2, () => { mode = 'explore'; lockScroll(false); }, b.up, b.fov);
  }
  const center = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  /** fly to an object along the home view direction and open its card */
  function openCard(obj, id, list, dist = 4.2) {
    const c = center(obj);
    focus(c.clone().add(HOME_DIR.clone().multiplyScalar(dist)), c, 'focus', () =>
      openProject(id, { list, onClosed: goHome }));
  }
  // where a flat plane (like the TV screen) lands on the page, in CSS pixels
  const _v = new THREE.Vector3();
  function screenRect(m, w, h) {
    const cr = canvas.getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      _v.set(sx * w / 2, sy * h / 2, 0).applyMatrix4(m.matrixWorld).project(camera);
      const px = cr.left + (_v.x + 1) / 2 * cr.width, py = cr.top + (1 - _v.y) / 2 * cr.height;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function fridgePose(pr) {
    const box = new THREE.Box3().setFromObject(W.freezer), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const n = new THREE.Vector3(0.05, 0, 1).normalize(), tan = Math.tan(THREE.MathUtils.degToRad(30 / 2)), A = camera.aspect;
    const right = new THREE.Vector3().crossVectors(n.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, n.clone().negate()).normalize();
    const cr = canvas.getBoundingClientRect(), side = !matchMedia('(max-aspect-ratio:11/10)').matches;
    // the free part of the window (before the panel has opened, guess its size from the CSS)
    if (!pr) {
      const w = side ? Math.min(640, Math.max(innerWidth * 0.41, 400)) : Math.min(640, innerWidth * 0.96), h = side ? 420 : 380;
      pr = side ? { left: innerWidth - innerWidth * 0.03 - w, top: (innerHeight - h) / 2 } : { left: 0, top: innerHeight * 0.98 - h };
    }
    const top = Math.max(cr.top, 0) + 90;
    const reg = side ? { x0: cr.left + 16, x1: pr.left - 20, y0: top, y1: cr.bottom - 20 }
                     : { x0: cr.left + 12, x1: cr.right - 12, y0: top, y1: pr.top - 14 };
    const rw = Math.max(0.15, (reg.x1 - reg.x0) / cr.width), rh = Math.max(0.15, (reg.y1 - reg.y0) / cr.height);
    const ox = ((reg.x0 + reg.x1) / 2 - (cr.left + cr.width / 2)) / cr.width, oy = ((reg.y0 + reg.y1) / 2 - (cr.top + cr.height / 2)) / cr.height;
    const dw = Math.hypot(size.x, size.z) || size.x;
    const d = Math.max(size.y / (0.92 * rh * 2 * tan), dw / (0.92 * rw * 2 * tan * A));
    const visH = 2 * d * tan, visW = visH * A;
    const target = c.clone().addScaledVector(right, -ox * visW).addScaledVector(up, oy * visH);
    return [target.clone().addScaledVector(n, d), target];
  }
  function frontOf(obj, normal, dist, lift = 0.15) {
    const c = center(obj);
    return [c.clone().add(normal.clone().multiplyScalar(dist)).add(new THREE.Vector3(0, lift, 0)), c];
  }

  /* actions the world's hotspots call (see build.js) */
  W.bind({
    card: openCard,
    tapestry(obj) {
      const [p, c] = frontOf(obj, new THREE.Vector3(0.12, 0, 1).normalize(), 4.2);
      focus(p, c, 'focus', () => P.openTapestry({ openProject, onClose: goHome }));
    },
    // fly straight at the TV until its screen fills the view, then the player sits right on the screen
    tv() {
      const s = W.tvScreen; if (!s) return;
      const m = s.mesh; m.updateWorldMatrix(true, false);
      const c = m.getWorldPosition(new THREE.Vector3());
      const n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld);
      const tan = Math.tan(THREE.MathUtils.degToRad(30 / 2));
      const d = Math.max((s.h / 2) / tan, (s.w / 2) / (tan * camera.aspect)) * 1.04;
      focus(c.clone().addScaledVector(n, d), c, 'focus', () => {
        const start = W.tvNow(); W.tvHold(true);
        P.openTv({ start, rect: () => screenRect(m, s.w, s.h), onClose: (st) => { W.tvHold(false, st.ch, st.time); goHome(); } });
      });
    },
    // the freezer door fills the left of the view; the magnet keyboard sits to its right
    // (on tall screens the door sits in the top half, keyboard underneath)
    // the freezer door is fitted into whatever part of the window the magnet keyboard leaves free
    // (left of it on wide windows, above it on tall ones), and re-fitted when the window resizes
    fridge() {
      focus(...fridgePose(null), 'focus', () => {
        const panel = P.openFridge({ onType: W.writeFridge, onSent: W.fridgeSent, onClose: () => { removeEventListener('resize', onResize); goHome(); } });
        const box = panel.el.querySelector('.fr');
        function refit(snap) {
          const [pos, target] = fridgePose(box.getBoundingClientRect());
          if (snap === true) { camera.position.copy(pos); camTarget.copy(target); camera.lookAt(camTarget); } else flyTo(pos, target, 0.45);
        }
        // wait for the room to resize its camera + canvas first, then re-fit
        const onResize = () => requestAnimationFrame(() => requestAnimationFrame(() => refit(true)));
        addEventListener('resize', onResize);
        setTimeout(refit, 520);   // once the panel has slid in and has its real size
      });
    },
    gallery(obj) {
      const [p, c] = frontOf(W.galleryFrames || obj, new THREE.Vector3(0.05, 0.04, 1).normalize(), 4.6, 0);
      focus(p, c, 'gallery', () => { galleryBack = P.backButton('BACK TO ROOM', () => { galleryBack = null; goHome(); }); });
    },
    galleryFrame(id, list, wall) { if (mode === 'gallery') openProject(id, { list }); else W.actions.gallery(wall); },
    rugTools(obj, cloth, setImage, words = {}) {
      const c = center(obj);
      focus(c.clone().add(HOME_DIR.clone().multiplyScalar(5.5)), c, 'focus', () =>
        P.openRugTools({ ...words, onImage: setImage, onReset: () => { if (cloth) cloth.reset(); setImage(null); }, onClose: goHome }));
    },
    // the lamp by the couch: "connect" takes you to the fridge to leave a note
    connect() { W.actions.fridge(); },
    email() { P.openEmail({}); },
    link(url) {
      const local = !/^https?:/i.test(url);
      if (url === '#' || !url) { tip.textContent = 'link coming soon'; tip.classList.add('on'); setTimeout(() => tip.classList.remove('on'), 1400); return; }
      if (local) location.href = url; else window.open(url, '_blank', 'noopener');
    },
    zine() { document.getElementById('zine').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
  });
  let galleryBack = null;

  /* ---------- sizing ---------- */
  function computeHome() {
    const a = camera.aspect;
    const k = a < 1.25 ? Math.pow(1.25 / a, 0.9) : 1;
    HOME.pos.copy(HOME.target).add(HOME_DIR.clone().multiplyScalar(HOME.dist * k * TUNE.zoom));
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    computeHome();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  let visible = true;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { rootMargin: '200px' }).observe(stage);

  /* ---------- scroll: the zine page fades to the zine on the table → the whole room ---------- */
  // start: straight down over the zine on the coffee table, turned and zoomed so it sits exactly where
  // (and as big as) the closed back cover was on the zine page
  const Y_UP = new THREE.Vector3(0, 1, 0), FOV0 = 42;
  const zinePose = () => {
    const info = zineInfo && zineInfo();
    const z = W.zineCover();
    const h = stage.clientHeight, w = stage.clientWidth;
    let rect = info && info.rect;
    if (!rect) { const rh = h * 0.62; rect = { x: w / 2 - rh * 0.355, y: h / 2 - rh / 2, w: rh * 0.71, h: rh }; }
    if (info && info.canvas) W.setZineCover(info.canvas, info.key);
    const perPx = z.h / rect.h;                                       // metres per screen pixel at the zine
    const d = (h * perPx) / (2 * Math.tan((FOV0 * Math.PI) / 360));    // distance that makes it that big
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, -1, 0), z.up);
    const dx = rect.x + rect.w / 2 - w / 2, dy = rect.y + rect.h / 2 - h / 2;
    const target = z.pos.clone().addScaledVector(right, -dx * perPx).addScaledVector(z.up, dy * perPx);
    return { pos: target.clone().add(new THREE.Vector3(0, d, 0)), target, up: z.up };
  };
  // the camera for a scroll position: zine-on-the-table → whole room, then turned by drag-to-look
  const base = { p: -1, pos: new THREE.Vector3(), target: new THREE.Vector3(), up: new THREE.Vector3(), fov: 30, zp: new THREE.Vector3(), zt: new THREE.Vector3(), zu: new THREE.Vector3() };
  const _off = new THREE.Vector3(), _sph = new THREE.Spherical();
  function basePose(p, withLook) {
    if (p !== base.p || p === 0) {             // the zine pose reads the page, so only redo it when the scroll moves
      base.p = p; const z = zinePose(); base.zp.copy(z.pos); base.zt.copy(z.target); base.zu.copy(z.up);
    }
    const e = ease(p);
    base.pos.lerpVectors(base.zp, HOME.pos, e);
    base.target.lerpVectors(base.zt, HOME.target, e);
    base.up.lerpVectors(base.zu, Y_UP, e).normalize();
    base.fov = lerp(FOV0, 30, e);
    // looking around fades in as you pull away from the zine (straight down over it, turning makes no sense)
    const w = withLook ? ease(clamp01((p - 0.04) / 0.4)) : 0;
    if (w > 0 && (rig.az || rig.pol)) {
      _off.subVectors(base.pos, base.target); _sph.setFromVector3(_off);
      _sph.theta += rig.az * w; _sph.phi = clamp(_sph.phi + rig.pol * w, 0.05, Math.PI / 2 - 0.02);
      base.pos.copy(base.target).add(_off.setFromSpherical(_sph));
    }
    return base;
  }
  function scrollProgress() {
    if (!track) return 1;
    const r = track.getBoundingClientRect();
    // first screen: the zine page fades away over the room (camera holds on the zine on the table);
    // then the camera pulls back to the whole room
    return clamp01((-r.top - innerHeight) / (innerHeight * 1.2));
  }

  /* ---------- edit mode: drag things into place, copy the numbers ---------- */
  let editPick = () => {};
  if (EDIT) editPick = await setupEdit({ THREE, scene, camera, canvas, controls, ray, ndc, W, room });

  /* ---------- the loop ---------- */
  const clock = new THREE.Clock();
  let first = true;
  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    const t = clock.elapsedTime;

    // the scroll drives the zoom from the zine out to the room; the room is live the whole way
    if (mode === 'intro') mode = 'explore';
    if (tween) {
      tween.t += dt / tween.dur;
      const e = ease(Math.min(1, tween.t));
      camera.position.lerpVectors(tween.fp, tween.tp, e);
      camTarget.lerpVectors(tween.ft, tween.tt, e);
      camera.up.lerpVectors(tween.fu, tween.tu, e).normalize();
      camera.fov = lerp(tween.ff, tween.tf, e); camera.updateProjectionMatrix();
      camera.lookAt(camTarget);
      if (tween.t >= 1) { const d = tween.done; tween = null; d && d(); }
    } else if (mode === 'explore') {
      const k = Math.min(1, dt * 10);
      rig.az += (rig.azT - rig.az) * k; rig.pol += (rig.polT - rig.pol) * k;
      const b = basePose(scrollProgress(), true);
      camera.position.copy(b.pos); camTarget.copy(b.target); camera.up.copy(b.up);
      if (camera.fov !== b.fov) { camera.fov = b.fov; camera.updateProjectionMatrix(); }
      camera.lookAt(camTarget);
    } else camera.lookAt(camTarget);

    if (inside && pointerDirty && !drag && (mode === 'explore' || mode === 'gallery') && !press) { pointerDirty = false; const pk = pickAt(); setHover(pk ? pk.hot : null); }

    applyTod();
    W.update(dt, t, hots, hovered, ray, ndc, camera, inside);
    for (const h of hots) {
      h.h += (h.target - h.h) * Math.min(1, dt * 8);
      if (h.anim) h.anim(h.h, t, dt);
    }

    renderer.render(scene, camera);
    if (first) { first = false; loading.style.opacity = 0; }
  }
  tick();
  // handy in the browser console: __room.mode, __room.hots
  window.__room = {
    tune(key, v) {
      if (!(key in TUNE) || TUNE[key] === v) return;
      TUNE[key] = v;
      if (key === 'exposure') renderer.toneMappingExposure = v;
      if (key === 'zoom') computeHome();
    },
    get mode() { return mode; }, state: () => ({ inside, pointerDirty, press: !!press, drag: !!drag }), hots, camera, controls, pickAt, ndc, get hovered() { return hovered; },
    // where the freezer door is on the page (for checking the fridge view)
    freezerRect() {
      const b = new THREE.Box3().setFromObject(W.freezer), cr = canvas.getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
        const px = cr.left + (v.x + 1) / 2 * cr.width, py = cr.top + (1 - v.y) / 2 * cr.height; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
      return { left: Math.round(x0), top: Math.round(y0), right: Math.round(x1), bottom: Math.round(y1) };
    },
    snapshot() { renderer.render(scene, camera); return canvas.toDataURL('image/png'); },
    setFloor: (l, rough) => W.setFloorLayers(l, rough), floorSize: W.floorSize,
    raw() { ray.setFromCamera(ndc, camera); return ray.intersectObject(room, true).slice(0, 4).map((h) => [h.object.geometry.type, +h.distance.toFixed(2), h.object.parent && h.object.parent.name, !!h.object.material.transparent]); } };

  return {
    /** jump straight to something (used by the zine "find it" buttons + list view) */
    focusThing(key) {
      const h = hots.find((x) => x.key === key);
      if (!h || mode !== 'explore') return false;
      h.click();
      return true;
    },
    get mode() { return mode; },
  };
}

/* ---------- ?edit mode ---------- */
async function setupEdit({ THREE, scene, camera, canvas, controls, ray, ndc, W, room }) {
  const { TransformControls } = await import('three/addons/controls/TransformControls.js');
  const tc = new TransformControls(camera, canvas);
  tc.addEventListener('dragging-changed', (e) => { controls.enabled = !e.value; });
  scene.add(tc.getHelper());
  const box = document.createElement('div');
  box.className = 'editbox';
  box.innerHTML = `<b>EDIT MODE</b><p>Click an object, then drag the arrows. Keys: <kbd>W</kbd> move · <kbd>E</kbd> rotate · <kbd>R</kbd> scale. Copy the line into js/content.js → OBJECTS.</p><pre id="editOut">click something…</pre><button class="pill" id="editCopy"><span>COPY</span></button> <button class="pill" id="editExport"><span>EXPORT FOR BLENDER</span></button>`;
  document.body.appendChild(box);
  const out = box.querySelector('#editOut');
  const r2 = (v) => Math.round(v * 100) / 100;
  const deg = (v) => Math.round(THREE.MathUtils.radToDeg(v));
  function write() {
    const o = tc.object; if (!o) return;
    out.textContent = `${o.name}: { pos: [${o.position.toArray().map(r2).join(', ')}], rot: [${deg(o.rotation.x)}, ${deg(o.rotation.y)}, ${deg(o.rotation.z)}], scale: ${r2(o.scale.x)} },`;
  }
  tc.addEventListener('objectChange', () => { tc.object.scale.setScalar(tc.object.scale.x); write(); });
  box.querySelector('#editCopy').addEventListener('click', () => navigator.clipboard && navigator.clipboard.writeText(out.textContent));
  addEventListener('keydown', (e) => { const m = { w: 'translate', e: 'rotate', r: 'scale' }[e.key]; if (m) tc.setMode(m); });
  const download = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.split('/').pop(); a.click(); };
  box.querySelector('#editExport').addEventListener('click', async () => {
    tc.detach();
    out.textContent = 'exporting…';
    const n = await exportForBlender({ THREE, room, W, save: download });
    out.textContent = `saved room.glb + ${n} objects. Open them in Blender: File → Import → glTF.`;
  });
  window.__exportForBlender = (save) => { tc.detach(); return exportForBlender({ THREE, room, W, save }); };
  return () => {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(Object.values(W.slots), true)[0];
    if (!hit) return;
    let o = hit.object; while (o && !o.userData.slot) o = o.parent;
    if (o) { tc.attach(o); write(); }
  };
}

/* ---------- export the room (and each object on its own) as .glb for Blender ---------- */
async function exportForBlender({ THREE, room, W, save }) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const ex = new GLTFExporter();
  const glb = async (obj) => new Blob([await ex.parseAsync(obj, { binary: true, onlyVisible: true, maxTextureSize: 2048 })], { type: 'model/gltf-binary' });
  room.name = 'room';
  await save('blender/room.glb', await glb(room));
  let n = 0;
  for (const [key, g] of Object.entries(W.slots)) {
    // each object on its own, sitting at the origin, so it's easy to remodel
    const p = g.position.clone(), r = g.rotation.clone(), sc = g.scale.clone(), parent = g.parent;
    const holder = new THREE.Group(); holder.name = key;
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1);
    holder.add(g);
    try { await save(`blender/objects/${key}.glb`, await glb(holder)); n++; }
    finally { parent.add(g); g.position.copy(p); g.rotation.copy(r); g.scale.copy(sc); }
  }
  return n;
}
