/* Tiny binary-STL reader (all the room's table models are binary STL). Returns a non-indexed
   BufferGeometry with flat normals. Each triangle's 2-byte attribute becomes a material group
   (the table files use 1 = light pine, 2 = dark wood), so one mesh can have two woods. */
export function parseStl(THREE, buf) {
  const dv = new DataView(buf), n = dv.getUint32(80, true);
  const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9);
  // order the triangles by attribute so each material is one contiguous group
  const order = [...Array(n).keys()].sort((a, b) => dv.getUint16(84 + a * 50 + 48, true) - dv.getUint16(84 + b * 50 + 48, true));
  const groups = [];
  for (let s = 0; s < n; s++) {
    const i = order[s], o = 84 + i * 50, nx = dv.getFloat32(o, true), ny = dv.getFloat32(o + 4, true), nz = dv.getFloat32(o + 8, true);
    const at = dv.getUint16(o + 48, true);
    if (!groups.length || groups[groups.length - 1].at !== at) groups.push({ at, start: s * 3, count: 0 });
    groups[groups.length - 1].count += 3;
    for (let k = 0; k < 3; k++) {
      const p = o + 12 + k * 12, j = s * 9 + k * 3;
      pos[j] = dv.getFloat32(p, true); pos[j + 1] = dv.getFloat32(p + 4, true); pos[j + 2] = dv.getFloat32(p + 8, true);
      nor[j] = nx; nor[j + 1] = ny; nor[j + 2] = nz;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (!nor.some((v) => v !== 0)) g.computeVertexNormals();
  groups.forEach((gr) => g.addGroup(gr.start, gr.count, Math.max(0, gr.at - 1)));
  return g;
}
export async function loadStl(THREE, url) {
  const r = await fetch(url); if (!r.ok) throw new Error('stl ' + url + ' ' + r.status);
  return parseStl(THREE, await r.arrayBuffer());
}
