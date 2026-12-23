// Small helper: glue many coloured shapes into one mesh, so a whole street costs one draw call
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), C = new T.Color();
export class Geo {
  constructor() { this.list = []; }
  add(g, x, y, z, color, r) {
    if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv');
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(...(r || [0, 0, 0]))), ONE); g.applyMatrix4(M);
    C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.toArray(a, i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.list.push(g); return this;
  }
  box(w, h, d, x, y, z, c, r) { return this.add(new T.BoxGeometry(w, h, d), x, y, z, c, r); }
  cyl(a, b, h, seg, x, y, z, c, r) { return this.add(new T.CylinderGeometry(a, b, h, seg), x, y, z, c, r); }
  blob(rad, x, y, z, c, sy = 1) { let g = new T.IcosahedronGeometry(rad, 1); g.scale(1, sy, 1); g.computeVertexNormals(); return this.add(g, x, y, z, c); }
  quad(w, h, x, y, z, c, r) { return this.add(new T.PlaneGeometry(w, h), x, y, z, c, r); }
  // side silhouette (points are [forward, up]) stretched to a width: good for vehicle bodies
  side(pts, w, x, y, z, c) { const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))), g = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); g.clearGroups(); return this.add(g, x, y, z, c); }
  done() { const g = mergeGeometries(this.list); this.list = []; return g; }
}
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const FONT = '"Baloo Da 2","Kohinoor Bangla","Noto Sans Bengali","Nirmala UI","SolaimanLipi",sans-serif';
export const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
