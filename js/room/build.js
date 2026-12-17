/* Builds the loft: shell, furniture, projects-as-decor and their hover/click behaviour.
   Placeholder shapes are drawn for everything; set `model` in content.js to swap in a scan. */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Cloth } from './cloth.js';
import { loadStl } from './stl.js';
import * as C from '../content.js';
import { magnetColor } from './panels.js';

export function buildWorld({ THREE, room, T, hot }) {
  const W = { actions: {}, slots: {}, practical: 0 };
  const A = new Proxy({}, { get: (_, k) => (...a) => W.actions[k](...a) }); // late-bound actions
  const byId = (id) => C.ROOM_PROJECTS.find((p) => p.id === id) || { title: id, kind: '' };
  const ROOM_ORDER = ['thermo-textiles', 'scoby-purse', 'form-table', 'aspen-tree', 'tote-bags', 'safety-wings', 'next-design', 'mochi'];
  const deg = THREE.MathUtils.degToRad;

  /* ---------- helpers ---------- */
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...o });
  const M = (m) => (typeof m === 'string' ? std(m) : m);
  function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
    const me = new THREE.Mesh(geo, Array.isArray(m) ? m.map(M) : M(m));
    me.position.set(x, y, z); me.castShadow = me.receiveShadow = true;
    parent && parent.add(me); return me;
  }
  const box = (p, w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const cyl = (p, rt, rb, h, m, x, y, z, seg = 20) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, p);
  const ball = (p, r, m, x, y, z, s = [1, 1, 1]) => { const b = mesh(new THREE.SphereGeometry(r, 24, 16), m, x, y, z, p); b.scale.set(...s); return b; };
  const deco = (o) => { o.traverse((c) => { if (c.isMesh) c.raycast = () => {}; }); return o; };
  const texMat = (tex, o = {}) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, ...o });

  const loader = new GLTFLoader();
  /** a placeable thing: group (position from content.js) → pivot (hover animations) → placeholder or scan */
  function slot(key, build, parent = room, cfg = C.OBJECTS[key] || {}) {
    const g = new THREE.Group(); g.name = key; g.userData.slot = true;
    g.position.fromArray(cfg.pos || [0, 0, 0]);
    if (cfg.rot) g.rotation.set(deg(cfg.rot[0]), deg(cfg.rot[1]), deg(cfg.rot[2]));
    if (cfg.scale) g.scale.setScalar(cfg.scale);
    const pivot = new THREE.Group(); g.add(pivot); g.userData.pivot = pivot;
    build(pivot, g);
    parent.add(g); W.slots[key] = g;
    if (cfg.model) swapModel(pivot, cfg.model);
    return g;
  }
  function swapModel(pivot, url) {
    const parent = pivot.parent; parent.remove(pivot); pivot.updateMatrixWorld(true);
    const want = new THREE.Box3().setFromObject(pivot); parent.add(pivot);
    loader.load(url, (gltf) => {
      const model = gltf.scene;
      model.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; } });
      model.updateMatrixWorld(true);
      const has = new THREE.Box3().setFromObject(model);
      const ws = want.getSize(new THREE.Vector3()), hs = has.getSize(new THREE.Vector3());
      const s = Math.min(ws.x / hs.x, ws.y / hs.y, ws.z / hs.z) || 1;
      model.scale.multiplyScalar(s); model.updateMatrixWorld(true);
      const nb = new THREE.Box3().setFromObject(model);
      const wc = want.getCenter(new THREE.Vector3()), nc = nb.getCenter(new THREE.Vector3());
      model.position.add(new THREE.Vector3(wc.x - nc.x, want.min.y - nb.min.y, wc.z - nc.z));
      [...pivot.children].forEach((c) => { if (!c.userData.keep) pivot.remove(c); });
      pivot.add(model);
      pivot.userData.mats = null;
    }, undefined, (e) => console.warn('Could not load', url, e));
  }
  /** soft glow on hover for every material under a pivot */
  function glow(pivot, h, color = '#ffb38a', amt = 0.35) {
    if (!pivot.userData.mats) {
      const list = [];
      pivot.traverse((c) => {
        if (!c.isMesh || c.userData.noGlow) return;
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        const own = mats.map((m) => { const k = m.clone(); k.userData.base = k.emissive ? k.emissive.clone() : null; k.userData.bi = k.emissiveIntensity ?? 1; return k; });
        c.material = Array.isArray(c.material) ? own : own[0];
        own.forEach((m) => m.emissive && list.push(m));
      });
      pivot.userData.mats = list; pivot.userData.glowCol = new THREE.Color(color);
    }
    for (const m of pivot.userData.mats) { m.emissive.copy(m.userData.base).lerp(pivot.userData.glowCol, Math.min(1, h * 1.5)); m.emissiveIntensity = m.userData.bi + h * amt; }
  }

  /* ---------- dimensions ---------- */
  const H = 6.4, LY = 2.9, LZ = -1.6;
  const STEPS = 10, RISE = LY / STEPS, RUN = 0.36, SX0 = 0.8, SZ = -1.0, SD = 1.2;
  const INK = '#151515';

  /* ---------- shell ---------- */
  // downstairs floor: small cream hexagon tiles; hovering lights the tile under the pointer (and softly the ring
  // around it) in its own pink
  const FW = 1536, FHW = 256;
  let floorL = T.hexFloor(FW, FW / 10.6);
  const floorC = T.makeCanvas(FW, FW), floorX = floorC.getContext('2d'); floorX.drawImage(floorL.base, 0, 0);
  const fHeatC = T.makeCanvas(FHW, FHW), fHeatX = fHeatC.getContext('2d');
  const fTmpC = T.makeCanvas(FW, FW), fTmpX = fTmpC.getContext('2d');
  const floorTex = new THREE.CanvasTexture(floorC); floorTex.colorSpace = THREE.SRGBColorSpace; floorTex.anisotropy = 8;
  const side = std('#2a292e');
  box(room, 10.6, 0.36, 10.6, [side, side, std('#c9c9cc'), side, side, side], 0, -0.18, 0);
  const floorTop = mesh(new THREE.PlaneGeometry(10.6, 10.6), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1 }), 0, 0.002, 0, room);
  floorTop.rotation.x = -Math.PI / 2; floorTop.castShadow = false; floorTop.receiveShadow = true;
  let fWarm = 0, fFrame = 0;
  // optional per-tile heating: the floor can come with a map of which pixel belongs to which tile (fish scale,
  // hex…), and then hovering warms whole tiles near the pointer instead of a soft blob
  let cell = null;
  const floorHeatAt = (uv) => {
    if (cell) {
      // the tile under the pointer is fully lit and stays lit while the pointer rests there;
      // the ring of tiles touching it glows softly; everything else fades out quickly
      const px = uv.x, py = 1 - uv.y, R2 = cell.r * cell.r, m = cell.m;
      const under = cell.ids[Math.min(m - 1, Math.floor(py * m)) * m + Math.min(m - 1, Math.floor(uv.x * m))];
      const hold = [];
      let best = under, bd = 1e9;
      for (let i = 0; i < cell.n; i++) {
        const dx = cell.cx[i] - px, dy = cell.cy[i] - py, d2 = dx * dx + dy * dy;
        if (d2 < bd) { bd = d2; if (under < 0) best = i; }
        if (d2 < R2) hold.push(i);
      }
      cell.hold = hold.map((i) => [i, i === best ? 1 : 0.3]);
      fWarm = 9; return;
    }
    fHeatX.globalCompositeOperation = 'source-over';
    const x = uv.x * FHW, y = (1 - uv.y) * FHW, rr = FHW * 0.033;
    const g = fHeatX.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    fHeatX.fillStyle = g; fHeatX.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    fWarm = 7;
  };
  function updateFloorHeat(dt) {
    if (fWarm <= 0) return;
    if (cell) {
      fWarm -= dt;
      const k = Math.min(1, dt * 12);
      if (cell.hold) { fWarm = 9; cell.hold.forEach(([i, v]) => { cell.target[i] = Math.max(cell.target[i], v); }); }
      for (let i = 0; i < cell.n; i++) {
        cell.target[i] = Math.max(0, cell.target[i] - dt * 2.4);           // the trail is gone in under half a second
        cell.heat[i] += (cell.target[i] - cell.heat[i]) * k;                // each tile fades in/out as one piece
      }
      if (++fFrame % 3) return;
      const d = cell.img.data, ids = cell.ids, H = cell.heat;
      for (let p = 0, q = 3; p < ids.length; p++, q += 4) { const id = ids[p]; d[q] = id >= 0 ? H[id] * 255 : 0; }
      cell.mx.putImageData(cell.img, 0, 0);
      floorX.drawImage(floorL.base, 0, 0);
      fTmpX.globalCompositeOperation = 'source-over'; fTmpX.clearRect(0, 0, FW, FW); fTmpX.drawImage(floorL.reveal, 0, 0);
      fTmpX.globalCompositeOperation = 'destination-in'; fTmpX.imageSmoothingEnabled = false; fTmpX.drawImage(cell.mc, 0, 0, FW, FW); fTmpX.imageSmoothingEnabled = true;
      floorX.drawImage(fTmpC, 0, 0);
      floorTex.needsUpdate = true;
      return;
    }
    fWarm -= dt;
    if (++fFrame % 5 === 0) { fHeatX.globalCompositeOperation = 'destination-out'; fHeatX.fillStyle = 'rgba(0,0,0,.06)'; fHeatX.fillRect(0, 0, FHW, FHW); }
    if (fWarm <= 0) fHeatX.clearRect(0, 0, FHW, FHW);
    floorX.drawImage(floorL.base, 0, 0);
    fTmpX.globalCompositeOperation = 'source-over'; fTmpX.clearRect(0, 0, FW, FW); fTmpX.drawImage(floorL.reveal, 0, 0);
    fTmpX.globalCompositeOperation = 'destination-in'; fTmpX.drawImage(fHeatC, 0, 0, FW, FW);
    floorX.drawImage(fTmpC, 0, 0);
    floorTex.needsUpdate = true;
  }
  // swap the floor's pattern ({ base, reveal } canvases at FW × FW; reveal = its hover colours), e.g. from dev/floor-lab.html
  W.floorSize = FW;
  W.setFloorLayers = (l, rough) => {
    floorL = l; floorX.drawImage(l.base, 0, 0); floorTex.needsUpdate = true; fHeatX.clearRect(0, 0, FHW, FHW);
    // l.cells = { ids: Int32Array(m*m) tile index per pixel (-1 = grout), m, cx, cy: tile centres (0..1), r: hover reach (0..1) }
    cell = null;
    if (l.cells) {
      const c = l.cells, n = c.cx.length, mc = T.makeCanvas(c.m, c.m), mx = mc.getContext('2d'), img = mx.createImageData(c.m, c.m);
      for (let q = 0; q < img.data.length; q += 4) { img.data[q] = img.data[q + 1] = img.data[q + 2] = 255; }
      cell = { ...c, n, mc, mx, img, heat: new Float32Array(n), target: new Float32Array(n), hold: null };
    }
    if (rough != null) floorTop.material.roughness = rough;
  };
  W.setFloorLayers(floorL);
  const wallTex = T.wallTex();
  const wallM = texMat(wallTex, { color: '#ffffff' });
  const edge = std(INK);
  box(room, 0.3, H, 10.6, [wallM, wallM, edge, wallM, edge, wallM], -5.15, H / 2, 0);
  box(room, 10.6, H, 0.3, [edge, wallM, edge, wallM, wallM, wallM], 0, H / 2, -5.15);
  box(room, 0.04, 0.16, 10, '#2a292d', -4.98, 0.08, 0.3);              // skirting
  box(room, 10, 0.16, 0.04, '#2a292d', 0, 0.08, -4.98);
  box(room, 0.04, 0.16, 4.55, '#2a292d', -4.98, LY + 0.08, -2.675);
  box(room, 10, 0.16, 0.04, '#2a292d', 0, LY + 0.08, -4.98);

  // loft slab
  const loftTop = std('#e8578a');   // covered by the woven carpet (see the loft section)
  const loftSide = std('#f3ece1');
  box(room, 10, 0.25, 3.4, [loftSide, loftSide, loftTop, std('#efe7da'), loftSide, loftSide], 0, LY - 0.125, -3.3);
  // stair top + its supporting wall run all the way to the left wall (no railing, no columns)
  const TOPX = SX0 - STEPS * RUN;   // where the last step ends
  const landTop = loftTop;
  box(room, TOPX + 5, LY, SD, [loftSide, loftSide, landTop, loftSide, loftSide, loftSide], (TOPX - 5) / 2, LY / 2, SZ);
  deco(box(room, 10 - (TOPX + 5), 0.04, 0.04, INK, (TOPX + 5) / 2, LY, LZ));
  deco(box(room, TOPX + 5, 0.04, 0.04, INK, (TOPX - 5) / 2, LY, SZ + SD / 2));
  /* ---------- practical lights (string lights, lamps) ---------- */
  const practicals = [];
  const bulbs = [];
  {
    const g = new THREE.Group(); room.add(g);
    const cols = ['#ffd27a', '#fb8fb0', '#fff1c4', '#ff8fb1'];
    for (let i = 0; i <= 44; i++) {
      const x = -2.7 + (i / 44) * 7.6, seg = ((x + 2.7) % 1.27) / 1.27;
      const y = LY - 0.3 - Math.sin(seg * Math.PI) * 0.16;
      const m = new THREE.MeshStandardMaterial({ color: cols[i % 4], emissive: cols[i % 4], emissiveIntensity: 0.2 });
      bulbs.push(m);
      mesh(new THREE.SphereGeometry(0.035, 10, 8), m, x, y, LZ + 0.06, g).castShadow = false;
    }
    deco(g);
    const fillLoft = new THREE.PointLight('#ffcf9a', 0, 9, 1.4); fillLoft.position.set(-0.5, 4.3, -2.6); room.add(fillLoft);
    const fillLiving = new THREE.PointLight('#ffcf9a', 0, 9, 1.4); fillLiving.position.set(-1.8, 2.3, 1.4); room.add(fillLiving);
    practicals.push((k) => { fillLoft.intensity = k * 7; fillLiving.intensity = k * 6; });
  }

  /* ---------- wall words (in the site fonts) ---------- */
  const decal = (tex, w, h, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; m.raycast = () => {};
    room.add(m); return m;
  };
  decal(T.welcomeTex(C.WALL_TEXT.welcome, C.WALL_TEXT.welcomeSub), 5.4, 2.7, -4.985, 4.95, 1.45, Math.PI / 2);

  /* ---------- window (sky follows the time of day) ---------- */
  const skyC = T.makeCanvas(512, 420), skyX = skyC.getContext('2d');
  const skyTex = new THREE.CanvasTexture(skyC); skyTex.colorSpace = THREE.SRGBColorSpace;
  slot('window', (p) => {
    const glass = mesh(new THREE.PlaneGeometry(1.6, 1.3), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }), 0, 0, 0.012, p);
    glass.castShadow = false;
    [[1.78, 0.1, 0, 0.7], [1.78, 0.1, 0, -0.7], [0.1, 1.5, 0.84, 0], [0.1, 1.5, -0.84, 0], [0.05, 1.3, 0, 0], [1.6, 0.05, 0, 0.12]].forEach(([w, h, x, y]) => box(p, w, h, 0.08, '#ffffff', x, y, 0.04));
    box(p, 1.95, 0.07, 0.24, '#ffffff', 0, -0.76, 0.1);
    deco(p);
  });
  W.drawSky = (t) => { T.drawSky(skyX, skyC.width, skyC.height, t); skyTex.needsUpdate = true; };

  /* =====================================================
     LOFT (upstairs): bed, sheet, tapestry, star lamp, table, aspen, rug, rack
     ===================================================== */
  const wood = texMat(T.woodTex(), { color: '#ffffff' });
  const woodDark = texMat(T.woodTex('#8a5a35', '#6e4527'), { color: '#ffffff' });
  // table woods: light pine boards + the dark brown legs/rails (also the bed frame)
  const pine = texMat(T.woodTex('#d8c690', '#c4ae74'), { color: '#ffffff' });
  // leather (couch, stool seats): soft sheen with a fine pebbled grain
  const grain = (() => { const c = T.makeCanvas(256, 256), x = c.getContext('2d'), r = T.rng(91); x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 2600; k++) { const v = 90 + r() * 90 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(r() * 256, r() * 256, 1 + r() * 2.2, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; })();
  const leather = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0, bumpMap: grain, bumpScale: 0.6 });
  const stain = texMat(T.woodTex('#7a4326', '#663519'), { color: '#ffffff' });

  // bed
  let mattressBox, frameBox;
  const bed = slot('bed', (p) => {
    box(p, 1.78, 0.26, 2.28, stain, 0, 0.19, 0);   // same dark brown as the downstairs tables
    [[-0.82, -1.06], [0.82, -1.06], [-0.82, 1.06], [0.82, 1.06]].forEach(([x, z]) => box(p, 0.1, 0.08, 0.1, woodDark, x, 0.04, z));
    box(p, 1.62, 0.3, 2.14, '#f6f3ee', 0, 0.47, 0.02);
    box(p, 1.84, 1.05, 0.1, stain, 0, 0.62, -1.08);
    ball(p, 0.32, '#ffffff', -0.4, 0.69, -0.78, [1, 0.32, 0.58]);
    ball(p, 0.32, '#fde3d6', 0.4, 0.69, -0.78, [1, 0.32, 0.58]);
  });
  {
    const b = bed.position;
    mattressBox = { min: new THREE.Vector3(b.x - 0.81, b.y + 0.32, b.z - 1.05), max: new THREE.Vector3(b.x + 0.81, b.y + 0.62, b.z + 1.09) };
    frameBox = { min: new THREE.Vector3(b.x - 0.89, b.y + 0.06, b.z - 1.14), max: new THREE.Vector3(b.x + 0.89, b.y + 0.32, b.z + 1.14) };
  }

  // thermochromic sheet (drag it; hover warms it up and reveals the hidden design)
  const SW = 768, SH = 640;
  const layers = T.sheetLayers(SW, SH);
  const sheetC = T.makeCanvas(SW, SH), sheetX = sheetC.getContext('2d');
  sheetX.drawImage(layers.base, 0, 0);
  const heatC = T.makeCanvas(96, 80), heatX = heatC.getContext('2d');
  const tmpC = T.makeCanvas(SW, SH), tmpX = tmpC.getContext('2d');
  const sheetTex = new THREE.CanvasTexture(sheetC); sheetTex.colorSpace = THREE.SRGBColorSpace; sheetTex.anisotropy = 8;
  // the sheet starts under the pillows, covers the mattress and hangs over the open side and the foot
  // (the bed's left side is against the wall, so that edge is tucked in between the mattress and the wall)
  const SHEET_HEAD = -0.9;                          // z of the edge tucked under the pillows (bed space)
  const sheetLen = 1.09 - SHEET_HEAD + 0.3;
  const sheet = new Cloth({
    width: 1.94, height: sheetLen, segX: 22, segY: 26, layout: 'floor', bend: 0.05, friction: 0.9, pinTop: true,
    origin: new THREE.Vector3(bed.position.x - 0.79 + 0.97, mattressBox.max.y + 0.03, bed.position.z + SHEET_HEAD + sheetLen / 2),
    material: new THREE.MeshStandardMaterial({ map: sheetTex, side: THREE.DoubleSide, roughness: 0.92 }),
    planes: [{ n: new THREE.Vector3(0, 1, 0), d: LY }, { n: new THREE.Vector3(1, 0, 0), d: -4.97 }, { n: new THREE.Vector3(0, 0, 1), d: -4.97 }],
    boxes: [mattressBox, frameBox],
  });
  sheet.settle(420);
  {
    // tuck it in: the wall edge, the foot, the corners and the head stay put; only the open side can be lifted
    const bx = bed.position.x, bz = bed.position.z, top = mattressBox.max.y;
    sheet.grabbable = new Uint8Array(sheet.n);
    for (let i = 0; i < sheet.n; i++) {
      const x = sheet.pos[i * 3] - bx, y = sheet.pos[i * 3 + 1], z = sheet.pos[i * 3 + 2] - bz;
      const side = x > 0.72, wall = i % sheet.nx < 2, foot = z > 0.98, head = z < SHEET_HEAD + 0.25;
      if (wall || (foot && (side || y < top - 0.02)) || (head && side)) sheet.pinned[i] = 1;   // wall edge, foot drape + corners tucked
      else if (side) sheet.grabbable[i] = 1;                                              // the side drapes lift
    }
    sheet.keepShape();
    sheet.writeGeometry();
  }
  room.add(sheet.mesh);
  let warm = 0;
  const heatAt = (uv) => {
    heatX.globalCompositeOperation = 'source-over';
    const x = uv.x * 96, y = (1 - uv.y) * 80;
    const g = heatX.createRadialGradient(x, y, 0, x, y, 15);
    g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    heatX.fillStyle = g; heatX.fillRect(0, 0, 96, 80);
    warm = 7;
  };
  let heatFrame = 0;
  function updateHeat(dt) {
    if (warm <= 0) return;
    warm -= dt;
    if (++heatFrame % 5 === 0) { heatX.globalCompositeOperation = 'destination-out'; heatX.fillStyle = 'rgba(0,0,0,.06)'; heatX.fillRect(0, 0, 96, 80); }
    if (warm <= 0) heatX.clearRect(0, 0, 96, 80);
    sheetX.drawImage(layers.base, 0, 0);
    tmpX.globalCompositeOperation = 'source-over'; tmpX.clearRect(0, 0, SW, SH); tmpX.drawImage(layers.reveal, 0, 0);
    tmpX.globalCompositeOperation = 'destination-in'; tmpX.drawImage(heatC, 0, 0, SW, SH);
    sheetX.drawImage(tmpC, 0, 0);
    sheetTex.needsUpdate = true;
  }
  const sheetHot = hot(sheet.mesh, {
    key: 'sheet', tip: 'Color-changing textiles · hover to warm it up, drag it, click to read', cursor: 'warm me up',
    cloth: sheet, lift: 0.3, click: () => A.card(sheet.mesh, 'thermo-textiles', ROOM_ORDER, 4),
  });

  // tapestry (hangs from a rod, swings when you pull it)
  const tapPos = new THREE.Vector3().fromArray(C.OBJECTS.tapestry.pos);
  cyl(room, 0.025, 0.025, 2.15, INK, tapPos.x, tapPos.y + 0.04, tapPos.z + 0.04).rotation.z = Math.PI / 2;
  const ledC = T.makeCanvas(1024, 768), ledX = ledC.getContext('2d');
  ledX.fillStyle = '#000'; ledX.fillRect(0, 0, 1024, 768);
  const ledCols = ['#fb8fb0', '#f2c94c', '#7aa7ff', '#ff8fb1', '#5fd3b4'];
  for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 12; gx++) { ledX.fillStyle = ledCols[(gx + gy) % 5]; ledX.shadowColor = ledX.fillStyle; ledX.shadowBlur = 24; ledX.beginPath(); ledX.arc(110 + gx * 73, 495 + gy * 70, 14, 0, 7); ledX.fill(); }
  const tapTex = new THREE.CanvasTexture(T.tapestryCanvas(0)); tapTex.colorSpace = THREE.SRGBColorSpace; tapTex.anisotropy = 8;
  const ledTex = new THREE.CanvasTexture(ledC); ledTex.colorSpace = THREE.SRGBColorSpace;
  const tapMat = new THREE.MeshStandardMaterial({ map: tapTex, emissiveMap: ledTex, emissive: '#ffffff', emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.95 });
  const tapestry = new Cloth({
    width: 1.85, height: 1.4, segX: 18, segY: 14, layout: 'hang', bend: 0.2, damping: 0.98,
    origin: tapPos, material: tapMat, planes: [{ n: new THREE.Vector3(0, 0, 1), d: tapPos.z - 0.03 }],
  });
  tapestry.mesh.castShadow = false;
  tapestry.settle(60);
  room.add(tapestry.mesh);
  let lastPoke = 0;
  hot(tapestry.mesh, {
    key: 'tapestry', tip: 'E-textiles projects · click to browse, or tug it', cursor: 'browse',
    cloth: tapestry, click: () => A.tapestry(tapestry.mesh),
    anim(h, t) {
      tapMat.emissiveIntensity = h * 1.8 + W.practical * 0.5 + (h > 0.05 ? Math.sin(t * 9) * 0.2 * h : 0);
      if (h > 0.5 && t - lastPoke > 0.9) { lastPoke = t; const i = tapestry.n - 1 - Math.floor(Math.random() * tapestry.nx); tapestry.poke(i, new THREE.Vector3(0, 0, 0.012)); }
    },
  });

  // scoby star lamp
  slot('starLamp', (p, g) => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.24 : 0.56; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4 });
    const scoby = T.scobyTex();
    const m = new THREE.MeshStandardMaterial({ map: scoby, emissiveMap: scoby, emissive: '#ffb347', emissiveIntensity: 0.1, roughness: 0.6 });
    const star = mesh(geo, m, 0, 0, 0.02, p);
    star.userData.noGlow = true;
    const light = new THREE.PointLight('#ffb347', 0, 7, 1.5); light.position.set(0, 0, 0.6); p.add(light);
    cyl(p, 0.008, 0.008, 1.3, INK, 0.05, -0.95, 0.03); // cord
    hot(g, {
      key: 'starLamp', tip: 'Scoby star lamp · biodesign purse project', cursor: 'light me',
      click: () => A.card(g, 'scoby-purse', ROOM_ORDER, 4),
      anim(h, t) {
        m.emissiveIntensity = 0.08 + W.practical * 0.9 + h * (2.2 + Math.sin(t * 14) * 0.15);
        light.intensity = W.practical * 3 + h * 9;
        p.rotation.z = Math.sin(t * 2.4) * 0.06 * h;
        p.scale.setScalar(1 + 0.06 * h);
      },
    });
  });

  // wooden table (from the form project) + aspen tree sculpture on top
  /* the slatted wooden tables (STL models in assets/models). They load in the background and drop
     into their spots; each is scaled so its top sits at the given height (the long side runs along x).
     fit: { h } keeps the model's proportions · { w, d, h } stretches it to that size. */
  const stlCache = {};
  const _bs = new THREE.Vector3();
  // light pine for the boards along the slats, dark stained wood for the legs + cross rails (like the SketchUp model)
  // the finished bedside table: blue-gray boards + light pink boards
  const slate = texMat(T.woodTex('#a3a7ae', '#9096a0'), { color: '#ffffff' });   // the bed sheet's grey
  const rose = texMat(T.woodTex('#f6c1d3', '#eeb0c5'), { color: '#ffffff' });   // light pink
  const LUMBER = 0.58 / 18;                                        // metres per model unit, taken from the TV console's height (0.58 m for 18 units)
  // table heights at that scale (model heights 18 / 20 units), for whatever sits on top
  const TOP = { side: 18 * LUMBER, tall: 20 * LUMBER };
  W.tableTop = TOP;
  function stlTable(p, file, fit = {}, mat = [pine, stain]) {
    (stlCache[file] ||= loadStl(THREE, 'assets/models/' + file + '.stl')).then((g0) => {
      const g = g0.clone();
      g.rotateX(-Math.PI / 2);                                     // the files are Z-up
      g.computeBoundingBox(); g.boundingBox.getSize(_bs);
      if (_bs.z > _bs.x) { g.rotateY(Math.PI / 2); g.computeBoundingBox(); g.boundingBox.getSize(_bs); }
      const b = g.boundingBox;
      g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
      // every table shares one lumber scale (metres per model unit) so the 2x2 boards match everywhere;
      // n > 1 sets that many copies end to end (the TV console is two units side by side)
      const k = LUMBER, n = fit.n || 1;
      g.scale(fit.w ? fit.w / _bs.x : k, k, fit.d ? fit.d / _bs.z : k);   // the TV console is stretched to the TV's width
      // wood grain without UVs in the file: project the texture from whichever side each face points
      const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2), U = 0.7;
      for (let i = 0; i < P.count; i++) {
        const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
        const [a, c] = ay >= ax && ay >= az ? [P.getX(i), P.getZ(i)] : ax >= az ? [P.getZ(i), P.getY(i)] : [P.getX(i), P.getY(i)];
        uv[i * 2] = a / U; uv[i * 2 + 1] = c / U;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      for (let c = 0; c < n; c++) {
        const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true;
        m.position.x = (c - (n - 1) / 2) * _bs.x * k; p.add(m);
      }
      for (let o = p; o; o = o.parent) delete o.userData.mats;   // hover glow re-collects its materials now the table is here
    }).catch((e) => console.warn('table model', file, e));
  }
  const bedTable = slot('bedTable', (p, g) => {
    stlTable(p, 'side-table');   // same slatted table as the ones by the couch
    hot(g, {
      key: 'bedTable', tip: 'Wooden table · from my form project', cursor: 'open',
      click: () => A.card(g, 'form-table', ROOM_ORDER, 4.2),
      anim(h, t) { p.rotation.y = Math.sin(t * 8) * 0.04 * h; glow(p, h); },
    });
  });
  slot('aspen', (p, g) => {
    const bark = T.aspenBarkTex();
    const trunk = cyl(p, 0.04, 0.065, 1.15, texMat(bark), 0, 0.575, 0, 14);
    [[0.6, 0.5, 0.35], [0.75, -0.6, 0.3], [0.9, 0.4, -0.5], [0.82, -0.3, -0.45]].forEach(([y, rz, rx]) => {
      const b = cyl(p, 0.012, 0.022, 0.42, texMat(bark), Math.sin(rz) * 0.18, y + 0.18, Math.sin(rx) * 0.15, 8);
      b.rotation.z = -rz; b.rotation.x = rx;
    });
    // leaves are little round mirrors: thin discs, fully metallic, catching the room's lights as they turn
    const mirror = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.04 });
    mirror.userData.mirror = true;   // index.js gives these a dark reflection map with a few bright lights to glint with
    const leaves = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.004, 24), mirror, 160);
    const r = T.rng(12), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    const tints = ['#ffffff', '#f4f6fa', '#eef1f6', '#fbf7f2'];
    for (let i = 0; i < 160; i++) {
      const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 0.36, y = 1.0 + (r() - 0.4) * 0.5, sc = 0.8 + r() * 0.4;
      e.set(r() * 3, r() * 3, r() * 3); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), q, new THREE.Vector3(sc, 1, sc));
      leaves.setMatrixAt(i, m4); leaves.setColorAt(i, col.set(tints[i % tints.length]));
    }
    leaves.castShadow = true; p.add(leaves);
    hot(g, {
      key: 'aspen', tip: 'Cut from the Same Cloth · aspen tree textile sculpture', cursor: 'open',
      click: () => A.card(g, 'aspen-tree', ROOM_ORDER, 3.6),
      anim(h, t) { p.rotation.z = Math.sin(t * 3.2) * 0.05 * h; leaves.rotation.y += 0.02 * h; trunk.scale.x = 1; },
    });
  });

  // the loft carpet: wall-to-wall tabby + twill weave with a picture woven in (screen pixels by default),
  // thermochromic (hover shows the picture's inverse colours); click to weave your own picture into it
  const CX0 = -5, CX1 = 5, CZ0 = -5, CZ1 = SZ + SD / 2;           // loft + stair landing
  const CW = 1600, CH = Math.round(CW * (CZ1 - CZ0) / (CX1 - CX0)), HW = 200, HH = Math.round(HW * CH / CW);
  const weaveO = T.weaveOverlay(CW, CH);
  let carpet = T.carpetLayers(CW, CH, null, weaveO);
  const carpetC = T.makeCanvas(CW, CH), carpetX = carpetC.getContext('2d');
  carpetX.drawImage(carpet.base, 0, 0);
  const cHeatC = T.makeCanvas(HW, HH), cHeatX = cHeatC.getContext('2d');
  const cTmpC = T.makeCanvas(CW, CH), cTmpX = cTmpC.getContext('2d');
  const carpetTex = new THREE.CanvasTexture(carpetC); carpetTex.colorSpace = THREE.SRGBColorSpace; carpetTex.anisotropy = 8;
  const carpetMat = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 1 });
  // flat pieces whose UVs follow world position, so the one texture runs across the loft and the landing
  const carpetPiece = (x0, x1, z0, z1, y = LY) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + (x0 + x1) / 2, z = pos.getZ(i) + (z0 + z1) / 2;
      uv.setXY(i, (x - CX0) / (CX1 - CX0), 1 - (z - CZ0) / (CZ1 - CZ0));
    }
    const m = new THREE.Mesh(g, carpetMat);
    m.position.set((x0 + x1) / 2, y + 0.004, (z0 + z1) / 2);
    m.receiveShadow = true;
    return m;
  };
  const carpetMesh = new THREE.Group(); carpetMesh.name = 'carpet';
  carpetMesh.add(carpetPiece(CX0 + 0.01, CX1, CZ0 + 0.01, LZ), carpetPiece(CX0 + 0.01, TOPX, LZ, CZ1));
  room.add(carpetMesh);
  let cWarm = 0, cFrame = 0;
  const carpetHeatAt = (uv) => {
    cHeatX.globalCompositeOperation = 'source-over';
    const x = uv.x * HW, y = (1 - uv.y) * HH, rr = HW * 0.035;
    const g = cHeatX.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    cHeatX.fillStyle = g; cHeatX.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    cWarm = 7;
  };
  function drawCarpet() {
    carpetX.drawImage(carpet.base, 0, 0);
    cTmpX.globalCompositeOperation = 'source-over'; cTmpX.clearRect(0, 0, CW, CH); cTmpX.drawImage(carpet.reveal, 0, 0);
    cTmpX.globalCompositeOperation = 'destination-in'; cTmpX.drawImage(cHeatC, 0, 0, CW, CH);
    carpetX.drawImage(cTmpC, 0, 0);
    carpetTex.needsUpdate = true;
  }
  function updateCarpetHeat(dt) {
    if (cWarm <= 0) return;
    cWarm -= dt;
    if (++cFrame % 5 === 0) { cHeatX.globalCompositeOperation = 'destination-out'; cHeatX.fillStyle = 'rgba(0,0,0,.06)'; cHeatX.fillRect(0, 0, HW, HH); }
    if (cWarm <= 0) cHeatX.clearRect(0, 0, HW, HH);
    drawCarpet();
  }
  // the default carpet picture (a close-up of screen pixels); "reset" in the carpet tools goes back to it
  let carpetDefault = null;
  const setRugImage = (img) => {
    carpet = T.carpetLayers(CW, CH, img || carpetDefault, weaveO);
    cHeatX.clearRect(0, 0, HW, HH); cWarm = 0;
    drawCarpet();
  };
  { const im = new Image(); im.onload = () => { carpetDefault = im; setRugImage(null); }; im.src = 'assets/img/room/carpet-pixels.jpg'; }
  const carpetHot = hot(carpetMesh, {
    key: 'carpet', tip: 'Woven carpet · tabby + twill, colour-changing · hover to warm it up, click to weave in your own picture', cursor: '',
    click: () => A.rugTools(carpetMesh, null, setRugImage),
  });

  // clothing rack
  slot('rack', (p) => {
    [-1.15, 1.15].forEach((x) => {
      cyl(p, 0.025, 0.025, 1.75, INK, x, 0.875, 0, 10);
      box(p, 0.05, 0.04, 0.6, INK, x, 0.02, 0);
    });
    cyl(p, 0.022, 0.022, 2.34, INK, 0, 1.74, 0, 10).rotation.z = Math.PI / 2;
    C.RACK.forEach((r, i) => {
      const x = (i - 1) * 0.72;
      slot('rack-' + r.garment, (gp, gg) => {
        // hanger
        const hk = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 6, 16, Math.PI * 1.4), std('#c9c9c9', { metalness: 0.6, roughness: 0.3 }));
        hk.position.set(0, 0.03, 0); hk.rotation.z = -0.3; gp.add(hk); hk.userData.keep = true;
        const bar = box(gp, 0.44, 0.016, 0.016, '#e8e2d8', 0, -0.13, 0); bar.userData.keep = true;
        [-1, 1].forEach((s) => { const a = box(gp, 0.25, 0.016, 0.016, '#e8e2d8', s * 0.11, -0.065, 0); a.rotation.z = s * 0.52; a.userData.keep = true; });
        garment(gp, r.garment);
        hot(gg, {
          key: 'rack-' + r.garment, tip: `${byId(r.project).title} · ${byId(r.project).kind}`, cursor: 'try it on',
          click: () => A.card(gg, r.project, ROOM_ORDER, 3.4),
          anim(h, t) { gp.rotation.x = Math.sin(t * 4.5) * 0.16 * h; gp.rotation.y = Math.sin(t * 2.2) * 0.25 * h; glow(gp, h, '#ffe0c8', 0.2); },
        });
      }, p, { pos: [x, 1.74, 0], model: r.model });
    });
  });
  function garment(p, kind) {
    if (kind === 'tote') {
      const tex = T.canvasTex(512, 560, (x, w, h) => {
        x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h);
        for (let i = 0; i < w; i += 5) { x.fillStyle = 'rgba(0,0,0,.04)'; x.fillRect(i, 0, 1, h); }
        x.fillStyle = '#3f8f5a'; x.beginPath(); x.arc(w / 2, h * 0.45, 150, 0, 7); x.fill();
        x.fillStyle = '#efe6d2'; x.font = `700 70px ${T.FONT.sans}`; x.textAlign = 'center'; x.fillText('LOVE', w / 2, h * 0.42); x.fillText('LOCAL', w / 2, h * 0.55);
        x.fillStyle = '#151515'; x.font = `700 34px ${T.FONT.mono}`; x.fillText('COMMUNITY TOTE', w / 2, h * 0.86);
      });
      const bag = box(p, 0.46, 0.5, 0.04, [std('#e6dcc6'), std('#e6dcc6'), std('#e6dcc6'), std('#e6dcc6'), texMat(tex), std('#e6dcc6')], 0, -0.6, 0);
      [-0.12, 0.12].forEach((sx) => { const s = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), std('#d8ccb2')); s.position.set(sx, -0.35, 0); s.castShadow = true; p.add(s); });
      bag.rotation.x = 0.02;
    } else if (kind === 'jacket') {
      const tex = T.canvasTex(512, 600, (x, w, h) => {
        x.fillStyle = '#5b7db1'; x.fillRect(0, 0, w, h);
        for (let i = 0; i < h; i += 4) { x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, i, w, 1); }
        // two wings of safety pins
        x.strokeStyle = '#e9edf2'; x.lineWidth = 3; x.lineCap = 'round';
        [-1, 1].forEach((s) => {
          for (let row = 0; row < 7; row++) for (let k = 0; k < 9 - row; k++) {
            const a = (row / 7) * 1.2 + 0.2, len = 26;
            const cx = w / 2 + s * (40 + k * 22 + row * 6), cy = 140 + row * 52 + k * 10;
            x.save(); x.translate(cx, cy); x.rotate(s * a); x.beginPath(); x.moveTo(0, -len / 2); x.lineTo(0, len / 2); x.stroke();
            x.beginPath(); x.arc(0, len / 2, 3, 0, 7); x.stroke(); x.restore();
          }
        });
        x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
      });
      const denim = std('#5b7db1');
      box(p, 0.62, 0.72, 0.13, [denim, denim, denim, denim, texMat(tex), denim], 0, -0.52, 0);
      [-1, 1].forEach((s) => { const sl = cyl(p, 0.075, 0.085, 0.62, denim, s * 0.38, -0.5, 0, 12); sl.rotation.z = s * 0.22; });
      box(p, 0.42, 0.08, 0.15, '#4d6c9c', 0, -0.17, 0);
    } else {
      const tex = T.canvasTex(512, 640, (x, w, h) => {
        x.clearRect(0, 0, w, h);
        x.setLineDash([18, 14]); x.lineWidth = 8; x.strokeStyle = '#151515';
        x.beginPath(); x.moveTo(170, 40); x.lineTo(60, 120); x.lineTo(110, 230); x.lineTo(140, 210); x.lineTo(140, 600); x.lineTo(372, 600); x.lineTo(372, 210); x.lineTo(402, 230); x.lineTo(452, 120); x.lineTo(342, 40); x.quadraticCurveTo(256, 110, 170, 40); x.stroke();
        x.setLineDash([]); x.fillStyle = '#151515'; x.font = `700 150px ${T.FONT.sans}`; x.textAlign = 'center'; x.fillText('?', w / 2, 380);
        x.font = `italic 400 54px ${T.FONT.serif}`; x.fillText('coming soon', w / 2, 480);
      });
      const ghost = mesh(new THREE.PlaneGeometry(0.62, 0.78), new THREE.MeshStandardMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, roughness: 1 }), 0, -0.55, 0, p);
      ghost.castShadow = false;
    }
  }

  /* =====================================================
     STAIRS (each labelled step is a link) + GALLERY WALL on their side
     ===================================================== */
  // stair treads are carpeted too (same woven texture + colour change); the unlabelled steps belong to the carpet
  const riser = std('#f7f1e6'), tread = loftTop;
  const treadOf = new Map();
  for (let i = 0; i < STEPS; i++) {
    const g = new THREE.Group(); room.add(g);
    const h = (i + 1) * RISE;
    box(g, RUN, h, SD, [riser, riser, tread, riser, riser, riser], SX0 - (i + 0.5) * RUN, h / 2, SZ);
    deco(box(g, 0.03, 0.03, SD, INK, SX0 - i * RUN - 0.005, h, SZ));
    const top = carpetPiece(SX0 - (i + 1) * RUN, SX0 - i * RUN, SZ - SD / 2, SZ + SD / 2, h);
    const s = C.STAIRS[i];
    if (!s) { carpetMesh.add(top); continue; }
    g.add(top);
    const lm = new THREE.MeshStandardMaterial({ map: T.stairLabelTex(s.label), emissive: '#F85D8E', emissiveIntensity: 0, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
    const label = mesh(new THREE.PlaneGeometry(SD - 0.06, RISE - 0.04), lm, SX0 - i * RUN + 0.003, i * RISE + RISE / 2, SZ, g);
    label.rotation.y = Math.PI / 2; label.castShadow = false;
    treadOf.set(hot(g, {
      key: 'stair-' + s.label.toLowerCase(),
      tip: s.action === 'email' ? 'EMAIL · write me a message' : `${s.label} ↗`,
      cursor: s.label.toLowerCase(),
      click: () => (s.action === 'email' ? A.email() : A.link(s.url)),
      anim(hh) { lm.emissiveIntensity = hh * 0.55; label.position.x = SX0 - i * RUN + 0.003 + hh * 0.02; },
    }), top);
  }
  // gallery wall: a panel following the staircase silhouette
  const gallery = new THREE.Group(); room.add(gallery);
  const frameList = [];   // { fg, inner, glow } for the hover glow
  {
    const s = new THREE.Shape();
    s.moveTo(SX0, 0);
    for (let i = 0; i < STEPS; i++) { s.lineTo(SX0 - i * RUN, (i + 1) * RISE); s.lineTo(SX0 - (i + 1) * RUN, (i + 1) * RISE); }
    s.lineTo(-4.99, LY); s.lineTo(-4.99, 0); s.closePath();
    const wall = mesh(new THREE.ShapeGeometry(s), std('#dfe6d6'), 0, 0, SZ + SD / 2 + 0.004, gallery);
    wall.castShadow = false;
    const frames = new THREE.Group(); gallery.add(frames); W.galleryFrames = frames;
    C.GALLERY.forEach((f, i) => {
      const p = byId(f.project);
      const fg = new THREE.Group(); fg.position.set(f.x, f.y, SZ + SD / 2 + 0.02); frames.add(fg);
      const inner = new THREE.Group(); fg.add(inner);
      frameList.push({ fg, inner, glow: 0 });
      box(inner, f.w + 0.06, f.h + 0.06, 0.03, INK, 0, 0, 0);
      let tex;
      if (f.image) { tex = new THREE.TextureLoader().load(f.image); tex.colorSpace = THREE.SRGBColorSpace; }
      else { tex = new THREE.CanvasTexture(T.posterCanvas(p)); tex.colorSpace = THREE.SRGBColorSpace; }
      const art = mesh(new THREE.PlaneGeometry(f.w, f.h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), 0, 0, 0.017, inner);
      art.castShadow = false;
      hot(fg, {
        sub: 'gallery', key: 'frame-' + f.project, tip: `${p.title} · ${p.kind}`, cursor: 'look',
        // from the room: zooms into the wall · once you're at the wall: opens the project
        click: () => A.galleryFrame(f.project, C.GALLERY.map((x) => x.project), gallery),
        anim(h, t) { inner.rotation.z = Math.sin(t * 5 + i) * 0.035 * h; inner.position.z = 0.06 * h; inner.scale.setScalar(1 + 0.05 * h); },
      });
    });
  }
  // (the wall itself isn't clickable: only the pictures are)

  /* =====================================================
     LIVING ROOM (downstairs)
     ===================================================== */
  // thermochromic couch: light pink leather that turns grey where the pointer passes, then fades back.
  // a short trail of warm spots (world positions) is fed to the material's shader
  const COUCH_N = 12, couchHot = { p: Array.from({ length: COUCH_N }, () => new THREE.Vector3(0, -99, 0)), a: new Array(COUCH_N).fill(0), i: 0, last: new THREE.Vector3(0, -99, 0) };
  const couchU = { hotP: { value: couchHot.p }, hotA: { value: couchHot.a }, hotCol: { value: new THREE.Color('#8c8f96') } };
  const thermo = (m) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, couchU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform vec3 hotP[${COUCH_N}]; uniform float hotA[${COUCH_N}]; uniform vec3 hotCol;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
{ float ht = 0.0; for (int i = 0; i < ${COUCH_N}; i++) ht += hotA[i] * smoothstep(0.42, 0.16, distance(vWP, hotP[i]));
  diffuseColor.rgb = mix(diffuseColor.rgb, hotCol, clamp(ht, 0.0, 1.0)); }`);
    };
    m.customProgramCacheKey = () => 'couch-thermo';
    return m;
  };
  const couchWarm = (pt) => {
    if (pt.distanceTo(couchHot.last) < 0.06) { couchHot.a[(couchHot.i + COUCH_N - 1) % COUCH_N] = 1; return; }
    couchHot.last.copy(pt); couchHot.p[couchHot.i].copy(pt); couchHot.a[couchHot.i] = 1; couchHot.i = (couchHot.i + 1) % COUCH_N;
  };
  const couchCool = (dt) => { for (let i = 0; i < COUCH_N; i++) couchHot.a[i] = Math.max(0, couchHot.a[i] - dt * 0.4); };
  slot('couch', (p) => {
    const fabric = thermo(leather('#f6c1d3')), cushion = thermo(leather('#f9cbda'));   // light pink leather, warms to grey
    box(p, 1.8, 0.34, 0.85, fabric, 0, 0.25, 0);
    [-0.43, 0.43].forEach((x) => box(p, 0.85, 0.16, 0.7, cushion, x, 0.5, 0.06));
    box(p, 1.8, 0.56, 0.22, fabric, 0, 0.62, -0.32);
    [-0.92, 0.92].forEach((x) => box(p, 0.18, 0.56, 0.85, fabric, x, 0.36, 0));
    [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]].forEach(([x, z]) => cyl(p, 0.03, 0.02, 0.08, woodDark, x, 0.04, z, 8));
    ball(p, 0.17, '#e8578a', -0.62, 0.68, -0.12, [1, 1, 0.45]).rotation.z = 0.3; // throw pillow (hot pink, so it shows on the light couch)
  });
  slot('mochi', (p, g) => {
    const white = std('#fffaf3', { roughness: 0.95 });
    ball(p, 0.2, white, 0, 0.16, 0, [1, 0.8, 0.95]);
    [-1, 1].forEach((s) => { const e = ball(p, 0.07, white, s * 0.085, 0.33, -0.02, [0.5, 1.4, 0.5]); e.rotation.z = -s * 0.25; });
    [-1, 1].forEach((s) => { ball(p, 0.018, INK, s * 0.065, 0.2, 0.17); ball(p, 0.03, '#ffb3c7', s * 0.11, 0.15, 0.15, [1, 0.5, 0.3]); });
    hot(g, {
      key: 'mochi', tip: 'Mochi · interactive demos inside', cursor: 'squish',
      click: () => A.card(g, 'mochi', ROOM_ORDER, 3),
      anim(h, t) { const s = Math.sin(t * 11) * h; p.scale.set(1 + 0.07 * s, 1 - 0.09 * s, 1 + 0.07 * s); p.position.y = Math.abs(Math.sin(t * 5.5)) * 0.1 * h; glow(p, h, '#ffd6e2', 0.15); },
    });
  });
  slot('sideTableL', (p) => stlTable(p, 'side-table'));
  slot('sideTableR', (p) => stlTable(p, 'side-table'));
  // coffee table in front of the couch: low and wide, magazines stacked on the shelf, the zine on top
  slot('zineTable', (p) => {
    stlTable(p, 'coffee-table', { w: 40 * LUMBER * 1.3, d: 30 * LUMBER * 1.3 });   // 30% larger across, same height
  });
  // the zine, lying face down so its back cover shows (the zine section hands over to it on scroll).
  // The cover is unlit so it matches the page version exactly.
  const zineCoverMat = new THREE.MeshBasicMaterial({ map: T.zineBackTex(), toneMapped: false });
  let zineCoverMesh = null, zineCoverKey = '';
  W.setZineCover = (canvas, key) => {
    if (!canvas || key === zineCoverKey) return;
    zineCoverKey = key;
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (zineCoverMat.map) zineCoverMat.map.dispose();
    zineCoverMat.map = t; zineCoverMat.needsUpdate = true;
  };
  // centre of the cover's top face + which way is "up" on it
  W.zineCover = () => {
    zineCoverMesh.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3(0, 0.003, 0).applyMatrix4(zineCoverMesh.matrixWorld);
    const q = zineCoverMesh.getWorldQuaternion(new THREE.Quaternion());
    return { pos, up: new THREE.Vector3(0, 0, -1).applyQuaternion(q).setY(0).normalize(), h: 0.336 };
  };
  const zine = slot('zine', (p, g) => {
    const page = std('#fffdf8');
    // 20% smaller than the first version (0.3 × 0.42 m)
    box(p, 0.24, 0.014, 0.336, page, 0, 0.007, 0);
    const hinge = new THREE.Group(); hinge.position.set(-0.12, 0.016, 0); p.add(hinge);
    zineCoverMesh = box(hinge, 0.24, 0.006, 0.336, [page, page, zineCoverMat, page, page, page], 0.12, 0, 0);
    zineCoverMesh.userData.noGlow = true;
    hot(g, {
      key: 'zine', tip: 'The zine · click to flip through it', cursor: 'read me',
      click: () => A.zine(),
      anim(h, t) { hinge.rotation.z = h * 0.55 + Math.sin(t * 6) * 0.04 * h; p.position.y = 0.04 * h; },
    });
  });
  W.zinePos = () => zine.getWorldPosition(new THREE.Vector3());

  // TV (plays the video channels on loop)
  const tvC = T.makeCanvas(512, 288), tvX = tvC.getContext('2d');
  const tvTex = new THREE.CanvasTexture(tvC); tvTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false });
  // each channel's small silent copy plays on the screen; when a clip ends the TV flips to the next channel
  const vids = C.TV_CHANNELS.map((c, i) => {
    const src = c.tv || c.src; if (!src) return null;
    const v = document.createElement('video');
    Object.assign(v, { src, muted: true, loop: false, playsInline: true, crossOrigin: 'anonymous', preload: i === 0 ? 'auto' : 'none' });
    v.addEventListener('ended', () => { if (tvCh === i) { tvClock = 0; tvCh = (tvCh + 1) % C.TV_CHANNELS.length; } v.currentTime = 0; });
    const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace;
    return { v, t };
  });
  let tvCh = 0, tvClock = 0, tvLight;
  // TV on a little stand, sitting on a low wooden console against the wall
  slot('tv', (p, g) => {
    const D = 0.55, top = TOP.side;
    // the long two-bay slatted table, stretched a little lengthways so the wide TV sits on it
    { const tg = new THREE.Group(); tg.position.set(0, 0, D / 2); p.add(tg); stlTable(tg, 'tv-table', { w: 2.6, d: D }); }
    const metal = std('#4a4950');                                                   // same dark grey as the frame
    box(p, 0.75, 0.03, 0.3, metal, 0, top + 0.015, D / 2);                         // stand foot
    box(p, 0.14, 0.26, 0.06, metal, 0, top + 0.15, D / 2 - 0.04);                 // stand neck
    const tvg = new THREE.Group(); tvg.position.set(0, top + 0.24 + 0.8575, D / 2); p.add(tvg);
    box(tvg, 2.9, 1.715, 0.07, std('#4a4950'), 0, 0, 0);                           // bezel: dark grey
    const scr = mesh(new THREE.PlaneGeometry(2.772, 1.561), screenMat, 0, 0, 0.037, tvg);
    scr.castShadow = false; scr.userData.noGlow = true;
    W.tvScreen = { mesh: scr, w: 2.772, h: 1.561 };                                  // the room zooms onto this
    tvLight = new THREE.PointLight('#9fc6ff', 0, 5, 1.6); tvLight.position.set(0, 0, 0.9); tvg.add(tvLight);
    hot(g, {
      key: 'tv', tip: 'Video work · click for the TV guide', cursor: 'watch',
      click: () => A.tv(tvg),
      anim(h) { screenMat.color.setScalar(1 + 0.25 * h); tvg.position.z = D / 2 + 0.04 * h; },
    });
  });
  function drawTv(t) {
    const c = C.TV_CHANNELS[tvCh], w = 512, h = 288, x = tvX;
    x.fillStyle = c.color; x.fillRect(0, 0, w, h);
    const bars = ['#fff', '#f2c94c', '#5fd3b4', '#7aa7ff', '#ff8fb1', '#F85D8E', '#151515'];
    bars.forEach((b, i) => { x.fillStyle = b; x.globalAlpha = 0.25; x.fillRect((i * w) / 7, 0, w / 7, h * 0.18); });
    x.globalAlpha = 1; x.fillStyle = '#151515';
    x.font = `700 20px ${T.FONT.mono}`; x.fillText(`CH ${String(tvCh + 1).padStart(2, '0')}  ▶ ON LOOP`, 22, h * 0.32);
    x.font = `700 58px ${T.FONT.sans}`; x.fillText(c.title.toUpperCase(), 22, h * 0.62);
    x.font = `italic 400 30px ${T.FONT.serif}`; x.fillText(c.sub, 24, h * 0.78);
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.25})`; x.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2); }
    x.fillStyle = 'rgba(0,0,0,.12)'; for (let y = (t * 40) % 4; y < h; y += 4) x.fillRect(0, y, w, 1);
    tvTex.needsUpdate = true;
  }
  W.tvChannel = (i) => { tvCh = i; tvClock = 0; if (vids[i]) vids[i].v.currentTime = 0; };
  // while you're watching up close the room's own loop pauses; on the way out it carries on from
  // whatever channel + moment you were watching
  let tvHeld = false;
  W.tvNow = () => ({ ch: tvCh, time: vids[tvCh] ? vids[tvCh].v.currentTime : 0 });
  W.tvHold = (on, ch, time) => {
    tvHeld = on;
    if (on) { vids.forEach((v) => v && v.v.pause()); return; }
    if (ch != null) { tvCh = ch; tvClock = 0; const v = vids[ch]; if (v && time != null && isFinite(time)) { try { v.v.currentTime = time; } catch (e) {} } }
  };
  // bookshelf tucked under the loft
  {
    const g = new THREE.Group(); g.position.set(-4.0, 0, -4.72); room.add(g);
    box(g, 1.7, 1.9, 0.5, '#f3ece1', 0, 0.95, 0);
    const r = T.rng(30), cols = ['#F85D8E', '#151515', '#7aa7ff', '#f2c94c', '#e8b4a0', '#5fd3b4'];
    [0.45, 1.05, 1.62].forEach((y) => { let x = -0.75; while (x < 0.7) { const w = 0.05 + r() * 0.05, h = 0.32 + r() * 0.16; box(g, w, h, 0.36, cols[Math.floor(r() * 6)], x + w / 2, y - 0.22 + h / 2, 0.05); x += w + 0.01; } });
  }

  /* =====================================================
     KITCHEN (under the loft) + FRIDGE MAGNETS
     ===================================================== */
  // kitchen countertops: polished black marble with white streaks
  const marbleT = new THREE.CanvasTexture(T.marbleTex(1024, 320, 3, true)); marbleT.colorSpace = THREE.SRGBColorSpace; marbleT.anisotropy = 8;
  const marble = new THREE.MeshStandardMaterial({ map: marbleT, roughness: 0.18, metalness: 0, envMapIntensity: 0.6 });
  slot('kitchen', (p) => {
    const white = std('#f7f3ec');
    box(p, 2.2, 0.88, 0.6, white, 0, 0.44, 0);
    for (let i = -1; i <= 1; i++) deco(box(p, 0.008, 0.8, 0.01, INK, i * 0.55, 0.44, 0.305));
    box(p, 2.26, 0.05, 0.66, marble, 0, 0.905, 0.01);   // countertop: black marble
    box(p, 0.5, 0.02, 0.36, '#9aa3ab', 0.45, 0.93, 0.03);
    cyl(p, 0.015, 0.015, 0.28, '#c9c9c9', 0.45, 1.07, -0.18, 8);
    box(p, 1.5, 0.04, 0.26, wood, -0.2, 1.6, -0.17);
    ['#F85D8E', '#f2c94c', '#ffffff', '#5fd3b4'].forEach((c, i) => cyl(p, 0.06, 0.06, 0.18, c, -0.75 + i * 0.22, 1.71, -0.17, 14));
    ball(p, 0.13, '#ffffff', -0.55, 0.98, 0.05, [1, 0.45, 1]);
    ['#F85D8E', '#f2c94c', '#ff8fb1'].forEach((c, i) => ball(p, 0.05, c, -0.6 + i * 0.05, 1.04, 0.05 + (i % 2) * 0.04));
    cyl(p, 0.008, 0.008, 0.45, INK, -0.1, 2.42, 0.32, 6);
    const shade = cyl(p, 0.04, 0.17, 0.16, '#F85D8E', -0.1, 2.15, 0.32, 20);
    const bulbM = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffd27a', emissiveIntensity: 0.2 });
    ball(p, 0.05, bulbM, -0.1, 2.08, 0.32);
    const pl = new THREE.PointLight('#ffd27a', 0, 6, 1.5); pl.position.set(-0.1, 2.0, 0.4); p.add(pl);
    practicals.push((k) => { pl.intensity = 1 + k * 7; bulbM.emissiveIntensity = 0.3 + k * 2; });
    shade.castShadow = false;
  });
  // fridge: the freezer door shows magnet messages
  const fzC = T.makeCanvas(512, 380), fzX = fzC.getContext('2d');
  const fzTex = new THREE.CanvasTexture(fzC); fzTex.colorSpace = THREE.SRGBColorSpace; fzTex.anisotropy = 8;
  let fridgeBounce = 0;
  function drawMagnets(text, hint = false) {
    fzX.clearRect(0, 0, 512, 380);
    const lines = [];
    text.split(' ').forEach((wd) => { const l = lines[lines.length - 1]; if (l != null && (l + ' ' + wd).length <= 9) lines[lines.length - 1] = l ? l + ' ' + wd : wd; else lines.push(wd); });
    const L = lines.slice(-5), size = 56, r = T.rng(text.length + 3);
    fzX.font = `700 ${size * 0.8}px ${T.FONT.sans}`; fzX.textAlign = 'center'; fzX.textBaseline = 'middle';
    L.forEach((ln, li) => [...ln].forEach((ch, k) => {
      if (ch === ' ') return;
      const x = 34 + k * 50 + (r() - 0.5) * 6, y = 44 + li * 70 + (r() - 0.5) * 8;
      fzX.save(); fzX.translate(x, y); fzX.rotate((r() - 0.5) * 0.3);
      fzX.globalAlpha = hint ? 0.55 : 1;
      fzX.fillStyle = 'rgba(0,0,0,.25)'; fzX.fillRect(-20, -24, 44, 52);
      fzX.fillStyle = magnetColor(ch, k + li); fzX.fillRect(-22, -27, 44, 52);
      fzX.fillStyle = '#151515'; fzX.fillText(ch, 0, 0);
      fzX.restore();
    }));
    fzTex.needsUpdate = true;
  }
  drawMagnets(C.WALL_TEXT.fridgeHint, true);
  W.writeFridge = (text) => drawMagnets(text || C.WALL_TEXT.fridgeHint, !text);
  W.fridgeSent = () => { fridgeBounce = 1; };
  const fridge = slot('fridge', (p, g) => {
    const body = std('#bfe3cf', { roughness: 0.45 });
    box(p, 0.86, 1.95, 0.7, body, 0, 0.975, 0);
    deco(box(p, 0.84, 0.015, 0.02, INK, 0, 1.33, 0.352));
    box(p, 0.04, 0.32, 0.05, '#e9e9e9', -0.36, 1.12, 0.37);
    box(p, 0.04, 0.2, 0.05, '#e9e9e9', -0.36, 1.48, 0.37);
    const door = mesh(new THREE.PlaneGeometry(0.8, 0.58), new THREE.MeshStandardMaterial({ map: fzTex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), 0.02, 1.64, 0.352, p);
    door.castShadow = false; door.userData.noGlow = true;
    W.freezer = door;
    // a polaroid + a couple of magnets on the lower door
    const pol = mesh(new THREE.PlaneGeometry(0.2, 0.24), std('#ffffff'), 0.15, 0.95, 0.353, p); pol.rotation.z = 0.12;
    mesh(new THREE.PlaneGeometry(0.16, 0.15), std('#fb8fb0'), 0.15, 0.97, 0.354, p).rotation.z = 0.12;
    hot(g, {
      key: 'fridge', tip: 'My fridge · leave me a note in magnets', cursor: 'leave a note',
      click: () => A.fridge(),
      anim(h, t) {
        door.position.z = 0.352 + 0.02 * Math.max(h, fridgeBounce);
        door.rotation.z = Math.sin(t * 20) * 0.015 * fridgeBounce;
        fridgeBounce = Math.max(0, fridgeBounce - 0.01);
        glow(p, h, '#ffffff', 0.12);
      },
    });
  });
  slot('island', (p) => {
    box(p, 2.2, 0.9, 0.62, '#f7f3ec', 0, 0.45, 0);
    box(p, 2.34, 0.05, 0.74, marble, 0, 0.925, 0);   // island top: black marble
    [-0.5, 0.5].forEach((x) => {
      cyl(p, 0.2, 0.2, 0.06, leather('#1c1b1e'), x, 0.7, 0.72, 20);   // black leather seat, same as the couch
      [0, 2.1, 4.2].forEach((a) => { const l = cyl(p, 0.015, 0.015, 0.7, INK, x + Math.cos(a) * 0.13, 0.35, 0.72 + Math.sin(a) * 0.13, 6); l.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); });
    });
  });

  // the big floor rug: drag it around, or click to put your own photo on it
  const fr = C.OBJECTS.floorRug.pos;
  const frTex = new THREE.CanvasTexture(T.connectRug(C.WALL_TEXT.rug)); frTex.colorSpace = THREE.SRGBColorSpace; frTex.anisotropy = 8;
  const floorRug = new Cloth({
    width: 3.0, height: 3.75 * (1280 + T.RUG_FRINGE * 2) / 1280, segX: 18, segY: 25, layout: 'floor', bend: 0.55, friction: 0.65,   // the extra length is the fringe
    origin: new THREE.Vector3(fr[0], fr[1] + 0.01, fr[2]), rotY: deg((C.OBJECTS.floorRug.rot || [0, 0, 0])[1]),
    material: new THREE.MeshStandardMaterial({ map: frTex, side: THREE.DoubleSide, roughness: 1, alphaTest: 0.5 }),
    planes: [
      { n: new THREE.Vector3(0, 1, 0), d: 0 }, { n: new THREE.Vector3(1, 0, 0), d: -4.96 }, { n: new THREE.Vector3(-1, 0, 0), d: -4.96 },
      { n: new THREE.Vector3(0, 0, 1), d: -0.35 }, { n: new THREE.Vector3(0, 0, -1), d: -4.96 },
    ],
  });
  room.add(floorRug.mesh);
  const setFloorRugImage = (img) => {
    const src = T.connectRug(C.WALL_TEXT.rug, undefined, undefined, img || null);
    const cx = frTex.image.getContext('2d'); cx.clearRect(0, 0, src.width, src.height); cx.drawImage(src, 0, 0); frTex.needsUpdate = true;
  };
  hot(floorRug.mesh, {
    key: 'floorRug', tip: 'Make it yours · drag the rug around, or click to put your own photo on it', cursor: 'add photo',
    cloth: floorRug, lift: 0.5,
    click: () => A.rugTools(floorRug.mesh, floorRug, setFloorRugImage, { title: 'YOUR RUG', what: 'RUG',
      text: 'Put your own photo on the rug, then drag it around the room. Your photo stays on your device: nothing is saved or uploaded.' }),
  });

  // living-room rug: a tan-and-white shag in a hide shape, under the coffee table
  {
    const zr = C.OBJECTS.zebraRug, RW = 3.2, RD = 4.1, PPM = 240;
    const fur = T.furHide(Math.round(RW * PPM), Math.round(RD * PPM), PPM, 6, 5, { shag: true });
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const hide = new THREE.Group(); hide.name = 'zebraRug';
    hide.position.set(zr.pos[0], zr.pos[1], zr.pos[2]); hide.rotation.y = deg((zr.rot || [0, 0, 0])[1]);
    const layer = (map, y, sx = RW, sz = RD, opts = {}) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), new THREE.MeshStandardMaterial({ map, roughness: 1, ...opts }));
      m.rotation.x = -Math.PI / 2; m.position.y = y; hide.add(m); return m;
    };
    const sp = fur.pad / PPM;
    const sh = layer(tex(fur.shadow), 0.004, RW + sp * 2, RD + sp * 2, { color: '#000', transparent: true, depthWrite: false });
    sh.material.map.colorSpace = THREE.NoColorSpace; sh.userData.noPick = true;
    layer(tex(fur.base), 0.007, RW, RD, { alphaTest: 0.5 }).receiveShadow = true;
    fur.shells.forEach((c, i) => { const m = layer(tex(c), 0.011 + i * 0.006, RW, RD, { alphaTest: 0.5 }); m.userData.noPick = true; m.receiveShadow = true; });
    room.add(hide);
  }

  /* ---------- the "connect" lamp: unplugged until you hover, then it plugs itself in and lights up ---------- */
  {
    const tbl = room.getObjectByName('sideTableR');
    const lamp = new THREE.Group(); tbl.userData.pivot.add(lamp); lamp.position.set(0.03, TOP.side, -0.06);
    const brass = std('#b08a4a');
    cyl(lamp, 0.085, 0.095, 0.03, brass, 0, 0.015, 0, 24);                 // base
    cyl(lamp, 0.012, 0.012, 0.34, brass, 0, 0.2, 0, 8);                    // stem
    const bulbM = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffcf80', emissiveIntensity: 0 });
    const bulb = mesh(new THREE.SphereGeometry(0.04, 16, 12), bulbM, 0, 0.39, 0, lamp); bulb.userData.noGlow = true;
    const shadeM = new THREE.MeshStandardMaterial({ color: '#f1e3c8', emissive: '#ffbf66', emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.9 });
    const shade = mesh(new THREE.CylinderGeometry(0.1, 0.165, 0.2, 28, 1, true), shadeM, 0, 0.42, 0, lamp); shade.userData.noGlow = true;
    const glow = new THREE.PointLight('#ffc477', 0, 4.5, 1.6); glow.position.set(0, 0.4, 0); lamp.add(glow);
    // wall socket low on the stair wall behind the table
    tbl.updateWorldMatrix(true, true);
    const WALLZ = SZ + SD / 2 + 0.006, base = lamp.localToWorld(new THREE.Vector3(0, 0.01, -0.07));
    const socket = new THREE.Vector3(base.x + 0.28, 0.24, WALLZ);
    box(room, 0.11, 0.15, 0.012, '#f4f1ea', socket.x, socket.y, WALLZ + 0.006);
    [-0.02, 0.02].forEach((dx) => box(room, 0.008, 0.022, 0.004, '#555', socket.x + dx, socket.y, WALLZ + 0.014));
    // the plug + cord: lying on the floor when off, pushed into the socket when on
    const plug = new THREE.Group(); room.add(plug);
    box(plug, 0.05, 0.034, 0.07, '#efeae0', 0, 0, 0);
    [-0.012, 0.012].forEach((dx) => box(plug, 0.005, 0.01, 0.03, '#c9c3b5', dx, 0, -0.05));
    const plugOff = new THREE.Vector3(base.x + 0.45, 0.018, WALLZ + 0.32), plugOn = new THREE.Vector3(socket.x, socket.y, WALLZ + 0.07);
    const cordM = std('#232227');
    let cord = null, lastH = -1;
    const P0 = new THREE.Vector3(), P1 = new THREE.Vector3();
    function layCord(h) {
      plug.position.lerpVectors(plugOff, plugOn, h); plug.position.y += Math.sin(h * Math.PI) * 0.12;
      plug.rotation.set(-Math.PI / 2 * (1 - h), 0, 0);            // lying flat → pointing at the wall
      const tail = plug.localToWorld(P0.set(0, 0, 0.035));
      const pts = [base.clone(), base.clone().add(new THREE.Vector3(0, 0, -0.06)), new THREE.Vector3(base.x, 0.02, WALLZ + 0.05)];
      pts.push(P1.set((base.x + tail.x) / 2, 0.015, WALLZ + 0.05 + (1 - h) * 0.22).clone(), tail.clone());
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.007, 6);
      if (cord) { cord.geometry.dispose(); cord.geometry = geo; } else { cord = new THREE.Mesh(geo, cordM); room.add(cord); }
    }
    layCord(0);
    hot(lamp, {
      key: 'lamp', tip: 'Want to connect? · click to leave me a note on the fridge', cursor: 'connect', cursorSide: 'left',   // keeps the plug + socket in view
      click: () => A.connect(),
      anim(h, t) {
        plug.updateMatrixWorld();
        const hh = Math.round(h * 100) / 100; if (hh !== lastH) { lastH = hh; layCord(Math.min(1, h * 1.6)); }
        const on = Math.max(0, Math.min(1, (h - 0.55) / 0.3));       // lights up once the plug is in
        bulbM.emissiveIntensity = on * 3; shadeM.emissiveIntensity = on * (1.1 + Math.sin(t * 11) * 0.04);
        glow.intensity = on * 4.5;
      },
    });
  }

  /* ---------- per-frame ---------- */
  const cloths = [sheet, tapestry, floorRug];
  const couchMeshes = new Set(); W.slots.couch.traverse((o) => { if (o.isMesh && o.material.customProgramCacheKey) couchMeshes.add(o); });
  const hitList = [];
  let tvAcc = 0;
  W.setPractical = (k) => { W.practical = k; };
  let lastFx = NaN, lastFy = NaN;
  W.update = (dt, t, hots, hovered, ray, ndc, camera, inside) => {
    for (const c of cloths) c.step(Math.min(dt, 1 / 30));
    if (hovered === sheetHot) {
      ray.setFromCamera(ndc, camera);
      hitList.length = 0;
      const hit = sheet.mesh.raycast(ray, hitList) || hitList[0];
      if (hitList[0] && hitList[0].uv) heatAt(hitList[0].uv);
    }
    updateHeat(dt);
    const stepTop = hovered && treadOf.get(hovered);
    if (hovered === carpetHot || stepTop) {
      ray.setFromCamera(ndc, camera);
      hitList.length = 0;
      (stepTop ? [stepTop] : carpetMesh.children).forEach((m) => m.raycast(ray, hitList));
      hitList.sort((p, q) => p.distance - q.distance);
      if (hitList[0] && hitList[0].uv) carpetHeatAt(hitList[0].uv);
    }
    updateCarpetHeat(dt);
    couchCool(dt);
    // the floor isn't clickable, so warm it when the pointer is over it and nothing else
    if (cell && cell.hold && (!inside || hovered)) cell.hold = null;        // pointer left the floor
    if (inside && !hovered && (ndc.x !== lastFx || ndc.y !== lastFy)) {
      lastFx = ndc.x; lastFy = ndc.y;
      ray.setFromCamera(ndc, camera);
      const h = ray.intersectObject(room, true).find((i) => i.object.visible && !i.object.userData.noPick);
      if (h && h.object === floorTop && h.uv) floorHeatAt(h.uv);
      else {
        if (cell) cell.hold = null;
        if (h && couchMeshes.has(h.object)) couchWarm(h.point);
      }
    }
    updateFloorHeat(dt);
    // the picture frame under the pointer glows (from the room view or the zoomed-in gallery)
    let lit = null;
    if (hovered && hovered.sub === 'gallery') {
      ray.setFromCamera(ndc, camera);
      const hh = ray.intersectObject(W.galleryFrames, true)[0];
      if (hh) lit = frameList.find((f) => { let o = hh.object; while (o) { if (o === f.fg) return true; o = o.parent; } return false; });
    }
    for (const f of frameList) {
      const tgt = f === lit ? 1 : 0;
      if (f.glow === tgt) continue;
      f.glow += Math.sign(tgt - f.glow) * Math.min(Math.abs(tgt - f.glow), dt * 5);
      glow(f.inner, f.glow, '#fff1dc', 0.6);
    }
    const k = W.practical;
    bulbs.forEach((m, i) => (m.emissiveIntensity = 0.15 + k * (1.8 + Math.sin(t * 2 + i) * 0.5)));
    practicals.forEach((f) => f(k));
    // TV: cycle channels on loop
    if (!tvHeld) {
    tvClock += dt;
    const vid = vids[tvCh];
    // channels without a video show their title card for 7 s; videos play to the end (with a safety cap)
    if (tvClock > (vid ? 120 : 7)) { tvClock = 0; tvCh = (tvCh + 1) % C.TV_CHANNELS.length; }
    // get the next channel's clip ready
    const nxt = vids[(tvCh + 1) % vids.length]; if (nxt && nxt.v.preload === 'none') nxt.v.preload = 'auto';
    vids.forEach((v, i) => { if (v && i !== tvCh && !v.v.paused) v.v.pause(); });
    if (vid && vid.v.readyState >= 2) { if (screenMat.map !== vid.t) screenMat.map = vid.t; if (vid.v.paused) vid.v.play().catch(() => {}); }
    else {
      if (vid && vid.v.paused) vid.v.play().catch(() => {});
      if (screenMat.map !== tvTex) screenMat.map = tvTex;
      tvAcc += dt; if (tvAcc > 1 / 24) { tvAcc = 0; drawTv(t); }
    }
    }
    if (tvLight) tvLight.intensity = 0.3 + k * 2.5 + Math.sin(t * 13) * 0.15 * k;
  };
  W.bind = (actions) => { W.actions = actions; };
  return W;
}
