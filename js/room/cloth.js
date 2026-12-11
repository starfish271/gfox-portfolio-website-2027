/* A tiny verlet cloth: the "e-rug" behaviour.
   Used for the floor rugs (drag them around, they bunch up), the bed sheet
   (drapes over the mattress) and the tapestry (hangs from the wall, swings). */
import * as THREE from 'three';

const G = -9.8;

export class Cloth {
  /**
   * @param {object} o
   *  width, height, segX, segY, material
   *  layout: 'floor' (lies flat, texture top → back of room) | 'hang' (pinned along the top edge)
   *  origin: Vector3 (floor: centre; hang: centre of the top edge)
   *  rotY: radians (floor only)
   *  planes: [{ n: Vector3, d }] keep dot(n, p) >= d
   *  boxes: [{ min: Vector3, max: Vector3 }] solid boxes the cloth rests on (e.g. a mattress)
   *  bend: 0..1 stiffness of the bending springs (rugs ≈ .5, sheets ≈ .08)
   *  friction: 0..1 how much floor contact slows sliding
   *  pinTop: (floor) keep the top edge fixed in place
   */
  constructor(o) {
    Object.assign(this, { bend: 0.4, friction: 0.55, damping: 0.985, planes: [], boxes: [], rotY: 0 }, o);
    const { width, height, segX, segY } = this;
    const nx = segX + 1, ny = segY + 1, n = nx * ny;
    this.nx = nx; this.ny = ny; this.n = n;
    this.geo = new THREE.PlaneGeometry(width, height, segX, segY);
    this.mesh = new THREE.Mesh(this.geo, this.material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.pos = new Float32Array(n * 3);
    this.prev = new Float32Array(n * 3);
    this.pinned = new Uint8Array(n);
    this.home = new Float32Array(n * 3);

    const c = Math.cos(this.rotY), s = Math.sin(this.rotY);
    for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
      const i = iy * nx + ix;
      const lx = (ix / segX - 0.5) * width;
      const ly = (iy / segY) * height;
      let x, y, z;
      if (this.layout === 'hang') {
        x = this.origin.x + lx; y = this.origin.y - ly; z = this.origin.z;
        if (iy === 0) this.pinned[i] = 1;
      } else {
        const lz = ly - height / 2;          // iy=0 (texture top) → towards the back (-z)
        x = this.origin.x + lx * c + lz * s;
        z = this.origin.z - lx * s + lz * c;
        y = this.origin.y;
        if (this.pinTop && iy === 0) this.pinned[i] = 1; // e.g. a sheet tucked in at the head of the bed
      }
      this.pos.set([x, y, z], i * 3);
    }
    this.prev.set(this.pos); this.home.set(this.pos);

    // springs: structural, shear, bend
    const L = [];
    const add = (a, b, k) => {
      const dx = this.pos[a * 3] - this.pos[b * 3], dy = this.pos[a * 3 + 1] - this.pos[b * 3 + 1], dz = this.pos[a * 3 + 2] - this.pos[b * 3 + 2];
      L.push(a, b, Math.hypot(dx, dy, dz), k);
    };
    for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
      const i = iy * nx + ix;
      if (ix < segX) add(i, i + 1, 1);
      if (iy < segY) add(i, i + nx, 1);
      if (ix < segX && iy < segY) { add(i, i + nx + 1, 0.9); add(i + 1, i + nx, 0.9); }
      if (ix < segX - 1) add(i, i + 2, this.bend);
      if (iy < segY - 1) add(i, i + 2 * nx, this.bend);
    }
    this.springs = new Float32Array(L);
    this.grab = -1;
    this.grabTarget = new THREE.Vector3();
    this.still = 0;
    this.sleeping = false;
    this.writeGeometry();
  }

  /** run the sim without drawing, e.g. so the sheet starts already draped */
  settle(steps = 200) { for (let i = 0; i < steps; i++) this.step(1 / 60, true); this.writeGeometry(); }

  wake() { this.sleeping = false; this.still = 0; }

  /** index of the particle nearest a raycast hit (uses the hit uv) */
  indexFromUv(uv) {
    const ix = Math.round(uv.x * (this.nx - 1));
    const iy = Math.round((1 - uv.y) * (this.ny - 1));
    return Math.max(0, Math.min(this.n - 1, iy * this.nx + ix));
  }
  particle(i, v = new THREE.Vector3()) { return v.fromArray(this.pos, i * 3); }

  startGrab(i) {
    // some cloths (the tucked-in bed sheet) only let you lift certain parts: grab the nearest one of those
    if (this.grabbable && !this.grabbable[i]) {
      let best = -1, bd = Infinity;
      const x = this.pos[i * 3], y = this.pos[i * 3 + 1], z = this.pos[i * 3 + 2];
      for (let j = 0; j < this.n; j++) {
        if (!this.grabbable[j]) continue;
        const d = (this.pos[j * 3] - x) ** 2 + (this.pos[j * 3 + 1] - y) ** 2 + (this.pos[j * 3 + 2] - z) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      if (best < 0) return;
      i = best;
    }
    if (this.pinned[i]) return;
    this.grab = i; this.particle(i, this.grabTarget); this.wake();
  }
  /** freeze the cloth where it is now: it becomes the rest shape for reset() */
  keepShape() { this.home.set(this.pos); this.prev.set(this.pos); }
  moveGrab(p) { this.grabTarget.copy(p); this.wake(); }
  endGrab() { this.grab = -1; this.wake(); }

  /** give one particle a push (hover wiggle, wind) */
  poke(i, v) {
    if (this.pinned[i]) return;
    this.prev[i * 3] -= v.x; this.prev[i * 3 + 1] -= v.y; this.prev[i * 3 + 2] -= v.z;
    this.wake();
  }

  reset() { this.pos.set(this.home); this.prev.set(this.home); this.wake(); }

  step(dt, silent) {
    if (this.sleeping && this.grab < 0) return false;
    const sub = 2, h = dt / sub;
    let moved = 0;
    for (let s = 0; s < sub; s++) moved = Math.max(moved, this.substep(h));
    if (!silent) {
      this.still = moved < 0.0006 ? this.still + 1 : 0;
      if (this.still > 45 && this.grab < 0) this.sleeping = true;
      this.writeGeometry();
    }
    return true;
  }

  substep(h) {
    const { pos, prev, pinned, n } = this;
    const g = G * h * h;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      if (pinned[i] || i === this.grab) continue;
      const k = i * 3;
      let vx = (pos[k] - prev[k]) * this.damping, vy = (pos[k + 1] - prev[k + 1]) * this.damping, vz = (pos[k + 2] - prev[k + 2]) * this.damping;
      if (this.touching(k)) { vx *= 1 - this.friction; vz *= 1 - this.friction; }
      prev[k] = pos[k]; prev[k + 1] = pos[k + 1]; prev[k + 2] = pos[k + 2];
      pos[k] += vx; pos[k + 1] += vy + g; pos[k + 2] += vz;
      moved = Math.max(moved, Math.abs(vx) + Math.abs(vy) + Math.abs(vz));
    }
    if (this.grab >= 0) {
      const k = this.grab * 3;
      prev[k] = pos[k]; prev[k + 1] = pos[k + 1]; prev[k + 2] = pos[k + 2];
      // ease toward the pointer so fast flicks don't explode the cloth
      pos[k] += (this.grabTarget.x - pos[k]) * 0.5;
      pos[k + 1] += (this.grabTarget.y - pos[k + 1]) * 0.5;
      pos[k + 2] += (this.grabTarget.z - pos[k + 2]) * 0.5;
      moved = 1;
    }
    const S = this.springs;
    for (let it = 0; it < 5; it++) {
      for (let j = 0; j < S.length; j += 4) {
        const a = S[j], b = S[j + 1], rest = S[j + 2], stiff = S[j + 3];
        const wa = pinned[a] || a === this.grab ? 0 : 1, wb = pinned[b] || b === this.grab ? 0 : 1;
        if (!(wa + wb)) continue;
        const ka = a * 3, kb = b * 3;
        const dx = pos[kb] - pos[ka], dy = pos[kb + 1] - pos[ka + 1], dz = pos[kb + 2] - pos[ka + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const f = ((len - rest) / len / (wa + wb)) * stiff;
        pos[ka] += dx * f * wa; pos[ka + 1] += dy * f * wa; pos[ka + 2] += dz * f * wa;
        pos[kb] -= dx * f * wb; pos[kb + 1] -= dy * f * wb; pos[kb + 2] -= dz * f * wb;
      }
      this.collide();
    }
    return moved;
  }

  touching(k) {
    for (const p of this.planes) if (p.n.y > 0.5 && p.n.x * this.pos[k] + p.n.y * this.pos[k + 1] + p.n.z * this.pos[k + 2] - p.d < 0.006) return true;
    for (const b of this.boxes) {
      const x = this.pos[k], y = this.pos[k + 1], z = this.pos[k + 2];
      if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && Math.abs(y - b.max.y) < 0.01) return true;
    }
    return false;
  }

  collide() {
    const { pos, n } = this;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      for (const p of this.planes) {
        const d = p.n.x * pos[k] + p.n.y * pos[k + 1] + p.n.z * pos[k + 2] - p.d - 0.004;
        if (d < 0) { pos[k] -= p.n.x * d; pos[k + 1] -= p.n.y * d; pos[k + 2] -= p.n.z * d; }
      }
      for (const b of this.boxes) {
        const x = pos[k], y = pos[k + 1], z = pos[k + 2], pad = 0.012;
        if (x > b.min.x - pad && x < b.max.x + pad && z > b.min.z - pad && z < b.max.z + pad && y < b.max.y + pad && y > b.min.y) {
          // push out through the nearest face (top or sides)
          const dTop = b.max.y + pad - y;
          const dx0 = x - (b.min.x - pad), dx1 = b.max.x + pad - x, dz0 = z - (b.min.z - pad), dz1 = b.max.z + pad - z;
          const m = Math.min(dTop, dx0, dx1, dz0, dz1);
          if (m === dTop) pos[k + 1] = b.max.y + pad;
          else if (m === dx0) pos[k] = b.min.x - pad;
          else if (m === dx1) pos[k] = b.max.x + pad;
          else if (m === dz0) pos[k + 2] = b.min.z - pad;
          else pos[k + 2] = b.max.z + pad;
        }
      }
    }
  }

  writeGeometry() {
    const a = this.geo.attributes.position;
    a.array.set(this.pos);
    a.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
    this.geo.computeBoundingBox();
  }
}
