// Dhaka traffic: queues, sudden lane changes, buses that stop anywhere, wrong-way autos, people crossing with one hand up
import * as T from 'three'; import { Geo, clamp, lerp } from './geo.js'; import { TYPES, mat, person } from './models.js'; import { CH } from './city.js';
const LANES = [-9.1, -6.1, -2.95], rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
export function makeTraffic(S, city) {
  const list = [], peds = [], holes = [], pool = {}; let nextHole = -90, nextPed = -110, crossT = 0;
  const get = type => { const free = (pool[type] ||= []); if (free.length) return free.splice(Math.floor(Math.random() * free.length), 1)[0]; const t = TYPES[type], m = t.make(t.cols ? pick(t.cols) : '', Math.floor(Math.random() * 12)); S.add(m); return m; };
  const add = (type, x, z, dir, o = {}) => { const t = TYPES[type], m = get(type); m.visible = true; const v = { type, t, m, x, z, tx: x, dir, v: t.v * .7, vmax: t.v * rnd(.75, 1.05), rude: Math.random() < .22, hop: 0, spin: 0, stop: 0, next: rnd(2, 7), ...o }; list.push(v); return v; };
  const drop = i => { const v = list[i]; v.m.visible = false; pool[v.type].push(v.m); list.splice(i, 1); };
  const pm = ['#b0437a', '#2f6fb0', '#e0761b', '#2a9d6f'].map((c, i) => { const g = new Geo(); person(g, 0, 0, 0, c, '#33415c', { wave: 1, dress: i === 0 }); return g.done(); });
  const hg = new Geo(); for (let i = 0; i < 9; i++) hg.cyl(.18, .26, .1, 5, Math.cos(i * .7) * .95, .03, Math.sin(i * .7) * .75, '#77716a', [0, i, 0]); hg.cyl(.9, .9, .02, 14, 0, .025, 0, '#141518').cyl(.62, .62, .02, 12, .08, .032, 0, '#3c4a52'); const holeG = hg.done();
  hg.cyl(.05, .07, 1.7, 5, 0, .8, 0, '#5b4030', [.12, 0, .1]); for (let i = 0; i < 5; i++) hg.blob(.28, Math.sin(i) * .35, 1.3 + i * .12, Math.cos(i * 2) * .3, '#4b8f3f', .7); hg.box(.5, .35, .03, .2, 1.75, 0, '#e0202a'); const branchG = hg.done();
  const kindFor = () => { const r = Math.random(); return r < .2 ? 'rickshaw' : r < .36 ? 'bus' : r < .5 ? 'cng' : r < .58 ? 'auto' : r < .78 ? 'car' : r < .86 ? 'micro' : r < .95 ? 'bike' : 'truck'; };
  const clear = (x, z, gap) => !list.some(v => Math.abs(v.x - x) < 2 && Math.abs(v.z - z) < gap + v.t.len / 2);
  const T_ = { list, peds, holes,
    reset(z) { while (list.length) drop(0); peds.splice(0).forEach(p => S.remove(p.m)); holes.splice(0).forEach(h => S.remove(h.m)); nextHole = z - 90; nextPed = z - 120; },
    update(d, p, diff, ev) {
      for (let i = list.length - 1; i >= 0; i--) { const v = list[i]; if (v.z > p.z + 45 || v.z < p.z - 230 || Math.abs(v.x) > 48) drop(i); }
      const same = list.filter(v => v.dir === 1).length, opp = list.filter(v => v.dir === -1).length;
      if (same < 13 + diff * 9) { const behind = Math.random() < .12, z = p.z + (behind ? 38 : -rnd(list.length < 6 ? 45 : 130, 200)), x = pick(LANES), k = kindFor(); if (clear(x, z, 9)) add(k, x, z, 1, behind ? { v: 13, vmax: 14.5 } : {}); }
      if (opp < 13) { const z = p.z - rnd(120, 215), x = -pick(LANES); if (clear(x, z, 10)) add(kindFor(), x, z, -1); }
      if (Math.random() < d * (.05 + diff * .07) && !list.some(v => v.wrong)) add('auto', -10.65, p.z - 160, -1, { wrong: 1, v: 5.5, vmax: 5.5, rude: true });
      const jn = Math.floor((-p.z - 5) / CH); for (let n = jn; n < jn + 3; n++) if (city.kindAt(n) === 'junction' && city.red(n) && (crossT -= d) < 0) { crossT = rnd(.7, 1.6); const s = pick([-1, 1]); const zc = -n * CH - 30 + s * 4; if (!list.some(v => v.cross && v.cross === s && Math.abs(v.z - zc) < 3 && Math.abs(v.x + s * 42) < 11)) add(pick(['car', 'cng', 'rickshaw', 'micro', 'bike']), -s * 42, zc, 0, { cross: s, v: 9, vmax: 9 }); }
      for (const v of list) {
        v.hop = Math.max(0, v.hop - d * 2.2); v.spin = lerp(v.spin, 0, 1 - Math.exp(-2.5 * d));
        if (v.cross) { v.x += v.cross * v.v * d; v.m.position.set(v.x, Math.sin(v.hop * 3.14) * .5, v.z); v.m.rotation.set(0, -v.cross * Math.PI / 2 + v.spin, 0); continue; }
        let gap = 99, sp = v.vmax; const f = -v.dir;                                    // f: sign of travel along z
        for (const o of list) if (o !== v && !o.cross && !o.wrong && o.dir === v.dir && Math.abs(o.x - v.x) < (o.t.w || 1.36) / 2 + (v.t.w || 1.36) / 2 + .1) { const g = (o.z - v.z) * f - (o.t.len + v.t.len) / 2; if (g > -1 && g < gap) { gap = g; sp = o.v; } }
        if (v.dir === 1 && Math.abs(p.x - v.x) < 1.6) { const g = (p.z - v.z) * f - v.t.len / 2 - 1.4; if (g > -1 && g < gap) { gap = g; sp = p.v; } }
        for (const q of peds) if (Math.abs(q.x - v.x) < 1.9 && v.dir === 1) { const g = (q.z - v.z) * f - v.t.len / 2 - 1; if (g > 0 && g < gap) { gap = g; sp = 0; } }
        const n = Math.floor(-v.z / CH); if (!v.rude) for (const k of [n, n + f * -1]) if (city.kindAt(k) === 'junction' && city.red(k)) { const g = (-k * CH + (v.dir === 1 ? -14.6 : -45.4) - v.z) * f - v.t.len / 2; if (g > -.5 && g < 26 && g < gap) { gap = g; sp = 0; } }
        if (v.stop > 0) v.stop -= d; const want = v.stop > 0 ? 0 : gap < 2.2 ? 0 : Math.min(v.vmax, sp + (gap - 3) * .55); v.v = Math.max(0, v.v + clamp(want - v.v, -14 * d, 4 * d));
        if (v.dir === 1 && !v.wrong && (v.next -= d) < 0) { v.next = rnd(4, 11); const i = LANES.indexOf(v.tx);
          if (v.type === 'bus' && i > 0 && v.z < p.z - 8 && v.z > p.z - 60) { v.tx = LANES[0]; v.stop = 3.4; ev('bus', v); }     // "বামে প্লাস্টিক!"
          else if (gap < 12 && v.stop <= 0) { const j = clamp(i + pick([-1, 1]), 0, 2); if (clear(LANES[j], v.z, 7) && !(Math.abs(p.x - LANES[j]) < 2 && Math.abs(p.z - v.z) < 7)) v.tx = LANES[j]; } }
        const dx = clamp(v.tx - v.x, -2.6 * d, 2.6 * d) * Math.min(1, v.v / 3 + .15); v.x += dx; v.z += f * v.v * d;
        v.m.position.set(v.x, Math.sin(v.hop * 3.14) * .45 + Math.sin(v.z * 1.7) * .012, v.z); v.m.visible = !(v.z > p.z + 1 && v.z - v.t.len / 2 < p.z + 9 && Math.abs(v.x - p.x) < 2.6);   // never block the camera
        v.m.rotation.set(0, (v.dir === 1 ? 0 : Math.PI) - dx / (d + 1e-4) * .06 + v.spin, v.spin * .3); }
      if (p.z < nextHole + 190) { nextHole -= rnd(48, 105) - diff * 18; const j = city.kindAt(Math.floor(-nextHole / CH)) === 'junction'; if (!j) { const m = new T.Mesh(Math.random() < .35 ? branchG : holeG, mat); m.position.set(pick(LANES) + rnd(-.7, .7), .01, nextHole); m.receiveShadow = true; S.add(m); holes.push({ m, x: m.position.x, z: nextHole }); } }
      if (p.z < nextPed + 120) { nextPed -= rnd(70, 150) - diff * 30; const m = new T.Mesh(pick(pm), mat); m.castShadow = true; S.add(m); peds.push({ m, x: -12.2, z: nextPed, t: 0, s: rnd(1.3, 2), go: false }); }
      for (let i = holes.length - 1; i >= 0; i--) if (holes[i].z > p.z + 25) { S.remove(holes[i].m); holes.splice(i, 1); }
      for (let i = peds.length - 1; i >= 0; i--) { const q = peds[i]; q.t += d; if (!q.go && q.z > p.z - 46) q.go = true; if (q.jump > 0) { q.jump -= d; q.x -= 4.5 * d; } else if (q.go && q.x < -1.3) q.x += q.s * d; q.m.position.set(q.x, (q.jump > 0 ? Math.sin(q.jump * 5.2) * .6 : q.go && q.x < -1.3 ? Math.abs(Math.sin(q.t * 8)) * .07 : 0) + (q.x < -11.3 ? .24 : q.x > -1.3 ? .38 : 0), q.z); q.m.rotation.set(0, q.x < -1.3 ? -Math.PI / 2 + .5 : 0, q.jump > 0 ? .25 : Math.sin(q.t * 8) * .05); if (q.z > p.z + 20) { S.remove(q.m); peds.splice(i, 1); } }
    },
    hits(p) { // what is the CNG touching right now?
      const v = list.find(v => v.cross ? Math.abs(v.x - p.x) < v.t.len / 2 + .6 && Math.abs(v.z - p.z) < (v.t.w || 1.36) / 2 + 1.2 : Math.abs(v.x - p.x) < (v.t.w || 1.36) / 2 + .58 && Math.abs(v.z - p.z) < v.t.len / 2 + 1.22); if (v) return { kind: v.t.big ? 'big' : 'veh', v };
      const h = holes.find(h => !h.hit && Math.abs(h.x - p.x) < 1.15 && Math.abs(h.z - p.z) < 1.3); if (h) { h.hit = 1; return { kind: 'hole', h }; }
      const q = peds.find(q => !q.jump && Math.abs(q.x - p.x) < 1.15 && q.z < p.z + 1 && p.z - q.z < 1.6 + p.v * .28 && p.v > 2.5); if (q) { q.jump = .6; return { kind: 'ped', q }; } } };
  return T_; }
