import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = {
  white: 0xe9eefa, grey: 0xbfcadd, steel: 0x93a2b8, dark: 0x2b3340, joint: 0x39424f,
  orange: 0xff8a1e, blue: 0x2f7bff, cyan: 0x4fe3ff, black: 0x15181f,
  bDark: 0x4d5364, bYellow: 0xffc21a, bOrange: 0xff6a1a, bRed: 0xff3b1f,
  eGrey: 0x9fb2cc, eBlue: 0x5d6f8c, eOrange: 0xff8a2b, eRed: 0xff2d2d,
  neonPink: 0xff2fd0, neonCyan: 0x24e0ff, neonAmber: 0xffb13b, road: 0x1b1730
};

export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.45, metalness: o.metal ?? 0.12,
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1
  });
}
export function glow(color, ei = 1.35) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: ei, roughness: 0.25, metalness: 0 });
}
export function rb(w, h, d, r, m) {
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 2.02)), m);
}
export function cyl(rt, rbd, h, m, seg = 20) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rbd, h, seg), m);
}
export function sph(r, m, seg = 20) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.6))), m);
}
export function put(o, x, y, z, rx, ry, rz) {
  o.position.set(x, y, z);
  if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
  return o;
}
export function add(parent, ...kids) { kids.forEach(k => parent.add(k)); return parent; }
export function group(x, y, z) { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); return g; }

/* ---------- shared materials ---------- */
export const M = {
  white: mat(C.white), grey: mat(C.grey), steel: mat(C.steel, { metal: 0.45, rough: 0.35 }),
  dark: mat(C.dark, { rough: 0.55 }), joint: mat(C.joint, { metal: 0.6, rough: 0.35 }),
  orange: mat(C.orange), blue: mat(C.blue), black: mat(C.black, { rough: 0.7 }),
  cyan: glow(0x1ecfff, 1.5), eyeCyan: glow(0x22d3ff, 1.15),
  bDark: mat(C.bDark, { rough: 0.55 }), bYellow: mat(C.bYellow), bOrange: mat(C.bOrange), bRed: glow(0xff2a12, 1.7),
  eGrey: mat(C.eGrey), eBlue: mat(C.eBlue), eOrange: mat(C.eOrange), eRed: glow(0xff2a12, 1.8),
  pink: glow(C.neonPink, 1.5), neonCyan: glow(C.neonCyan, 1.5), amber: glow(C.neonAmber, 1.4)
};

/* ---------- PLAYER MECH ---------- */
export function buildPlayerMech() {
  const root = group(); root.name = 'playerMech';
  const body = group(); root.add(body);

  // pelvis + torso
  const pelvis = put(rb(1.05, 0.52, 0.72, 0.16, M.dark), 0, 1.78, 0);
  const torso = put(rb(1.55, 1.15, 0.92, 0.24, M.white), 0, 2.62, 0);
  const chestPlate = put(rb(1.12, 0.62, 0.16, 0.08, M.orange), 0, 2.78, 0.46);
  const belly = put(rb(0.95, 0.35, 0.7, 0.12, M.grey), 0, 2.06, 0.02);
  const core = put(cyl(0.17, 0.17, 0.09, M.cyan, 24), 0, 2.72, 0.55, Math.PI / 2);
  const coreRing = put(cyl(0.24, 0.24, 0.05, M.steel, 24), 0, 2.72, 0.53, Math.PI / 2);
  add(body, pelvis, torso, chestPlate, belly, core, coreRing);

  // vents on chest
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 2; i++) body.add(put(rb(0.12, 0.16, 0.05, 0.02, M.cyan), sx * 0.42, 2.95 - i * 0.22, 0.52));
  }

  // backpack + thrusters
  const pack = put(rb(0.92, 0.68, 0.34, 0.12, M.grey), 0, 2.72, -0.55);
  body.add(pack);
  for (const sx of [-1, 1]) {
    body.add(put(cyl(0.13, 0.15, 0.22, M.joint, 18), sx * 0.26, 2.45, -0.72, Math.PI / 2.4));
    body.add(put(cyl(0.1, 0.1, 0.05, M.cyan, 18), sx * 0.26, 2.36, -0.79, Math.PI / 2.4));
  }

  // shoulders
  for (const sx of [-1, 1]) {
    const sh = group(sx * 1.04, 3.05, 0);
    add(sh, put(rb(0.78, 0.74, 0.86, 0.22, M.white), 0, 0, 0),
      put(rb(0.66, 0.26, 0.66, 0.1, M.orange), 0, 0.38, 0),
      put(cyl(0.1, 0.1, 0.06, M.blue, 16), sx * 0.33, 0, 0, 0, 0, Math.PI / 2));
    body.add(sh);
  }

  // arms
  const arms = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -1 : 1;
    const arm = group(sx * 1.02, 2.72, 0);
    add(arm,
      put(rb(0.36, 0.62, 0.42, 0.12, M.grey), 0, -0.34, 0),
      put(sph(0.2, M.joint), 0, -0.72, 0),
      put(rb(0.6, 0.74, 0.6, 0.16, M.white), 0, -1.06, 0));
    if (side === 'R') {
      add(arm, put(cyl(0.23, 0.25, 0.78, M.steel, 22), 0, -1.15, 0.34, Math.PI / 2),
        put(cyl(0.16, 0.16, 0.12, M.black, 20), 0, -1.15, 0.74, Math.PI / 2),
        put(cyl(0.13, 0.13, 0.05, M.cyan, 20), 0, -1.15, 0.8, Math.PI / 2),
        put(rb(0.16, 0.16, 0.42, 0.05, M.orange), 0.26, -1.15, 0.24));
    } else {
      add(arm, put(rb(0.42, 0.34, 0.44, 0.12, M.steel), 0, -1.5, 0.02),
        put(rb(0.16, 0.28, 0.34, 0.06, M.joint), -0.12, -1.62, 0.06),
        put(rb(0.16, 0.28, 0.34, 0.06, M.joint), 0.12, -1.62, 0.06));
    }
    arms[side] = arm; body.add(arm);
  }

  // shoulder cannon
  const cannon = group(1.12, 3.42, -0.05);
  add(cannon, put(rb(0.34, 0.3, 0.5, 0.08, M.blue), 0, 0, 0),
    put(cyl(0.08, 0.08, 0.62, M.steel, 16), -0.1, 0.02, 0.34, Math.PI / 2),
    put(cyl(0.08, 0.08, 0.62, M.steel, 16), 0.1, 0.02, 0.34, Math.PI / 2),
    put(cyl(0.06, 0.06, 0.06, M.cyan, 14), -0.1, 0.02, 0.66, Math.PI / 2),
    put(cyl(0.06, 0.06, 0.06, M.cyan, 14), 0.1, 0.02, 0.66, Math.PI / 2));
  body.add(cannon);

  // head
  const head = group(0, 3.52, 0.04); head.scale.setScalar(1.16);
  add(head, put(rb(0.68, 0.56, 0.6, 0.18, M.white), 0, 0, 0),
    put(rb(0.6, 0.24, 0.1, 0.05, M.dark), 0, 0.02, 0.29),
    put(rb(0.46, 0.11, 0.1, 0.04, M.eyeCyan), 0, 0.02, 0.33),
    put(rb(0.2, 0.08, 0.1, 0.03, M.orange), 0, 0.24, 0.26),
    put(cyl(0.13, 0.13, 0.08, M.blue, 18), -0.38, -0.02, 0, 0, 0, Math.PI / 2),
    put(cyl(0.13, 0.13, 0.08, M.blue, 18), 0.38, -0.02, 0, 0, 0, Math.PI / 2),
    put(cyl(0.02, 0.02, 0.26, M.joint, 8), 0.24, 0.36, -0.1));
  body.add(head);

  // legs
  const legs = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -1 : 1;
    const leg = group(sx * 0.44, 1.66, 0);
    add(leg,
      put(rb(0.46, 0.72, 0.54, 0.16, M.white), 0, -0.4, 0),
      put(rb(0.34, 0.2, 0.12, 0.05, M.orange), 0, -0.18, 0.28),
      put(sph(0.22, M.joint), 0, -0.82, 0),
      put(rb(0.4, 0.6, 0.46, 0.14, M.grey), 0, -1.16, 0.01),
      put(rb(0.58, 0.32, 0.92, 0.14, M.white), 0, -1.55, 0.1),
      put(rb(0.5, 0.18, 0.28, 0.08, M.blue), 0, -1.55, 0.5),
      put(rb(0.3, 0.14, 0.22, 0.05, M.orange), 0, -1.42, -0.28));
    legs[side] = leg; body.add(leg);
  }

  root.userData = { body, head, arms, legs };
  return root;
}

/* ---------- BOSS ---------- */
export function buildBoss() {
  const root = group(); root.name = 'boss';
  const body = group(); root.add(body);

  // legs
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = group(sx * 1.15, 2.78, 0);
    legs.push(leg);
    add(leg,
      put(rb(1.25, 1.4, 1.3, 0.24, M.bDark), 0, -0.75, 0),
      put(sph(0.45, M.joint), 0, -1.5, 0.02),
      put(rb(1.05, 1.15, 1.15, 0.2, M.bDark), 0, -2.1, 0.02),
      put(rb(1.45, 0.6, 1.95, 0.2, M.bDark), 0, -2.72, 0.16),
      put(rb(1.2, 0.3, 0.5, 0.1, M.bYellow), 0, -2.7, 0.95));
    body.add(leg);
  }

  // pelvis + torso
  add(body,
    put(rb(2.1, 0.9, 1.6, 0.24, M.bDark), 0, 3.0, 0),
    put(rb(3.6, 2.4, 1.9, 0.4, M.bDark), 0, 4.4, 0),
    put(rb(2.5, 0.36, 1.95, 0.12, M.bYellow), 0, 3.28, 0),
    put(rb(1.2, 0.5, 0.4, 0.1, M.bOrange), 0, 5.3, 0.9));

  // furnace chest
  const furnace = group(0, 4.35, 0.94);
  add(furnace,
    put(rb(1.85, 1.7, 0.4, 0.12, M.black), 0, 0, 0),
    put(rb(1.35, 1.25, 0.14, 0.05, glow(0xff7a1a, 2.6)), 0, 0, 0.1));
  for (let i = 0; i < 5; i++) furnace.add(put(cyl(0.075, 0.075, 1.45, M.steel, 12), -0.52 + i * 0.26, 0, 0.24));
  body.add(furnace);

  // hazard stripes on the torso flanks
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      body.add(put(rb(0.16, 0.62, 0.5, 0.04, i % 2 ? M.bYellow : M.black), sx * (1.62 + i * 0.0), 4.05 + i * 0.0, -0.62));
    }
  }

  // shoulders
  for (const sx of [-1, 1]) {
    body.add(put(rb(1.25, 1.15, 1.45, 0.26, M.bDark), sx * 2.05, 5.1, 0));
    body.add(put(rb(0.95, 0.3, 1.15, 0.1, M.bYellow), sx * 2.05, 5.72, 0));
  }

  // head
  const head = group(0, 5.98, 0.18); head.scale.setScalar(1.1);
  add(head,
    put(rb(1.15, 0.9, 0.95, 0.16, M.bDark), 0, 0, 0),
    put(rb(0.36, 0.18, 0.1, 0.05, M.bRed), -0.28, 0.1, 0.5, 0, 0, 0.3),
    put(rb(0.36, 0.18, 0.1, 0.05, M.bRed), 0.28, 0.1, 0.5, 0, 0, -0.3),
    put(rb(0.95, 0.16, 0.12, 0.04, M.black), 0, -0.16, 0.5));
  for (let i = 0; i < 5; i++) head.add(put(rb(0.1, 0.3, 0.08, 0.03, glow(0xff8a2b, 1.6)), -0.3 + i * 0.15, -0.16, 0.54));
  body.add(head);
  body.add(put(cyl(0.42, 0.5, 0.45, M.joint, 14), 0, 5.45, 0.1));

  // gatling arm (right)
  const gat = group(2.9, 4.5, 0.1);
  add(gat,
    put(rb(1.05, 1.05, 1.3, 0.22, M.bDark), 0, 0, 0),
    put(cyl(0.62, 0.62, 0.18, M.steel, 24), 0, 0, 0.72, Math.PI / 2));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    gat.add(put(cyl(0.115, 0.115, 1.65, M.steel, 14), Math.cos(a) * 0.36, Math.sin(a) * 0.36, 1.5, Math.PI / 2));
    gat.add(put(cyl(0.1, 0.1, 0.08, glow(0xff8a2b, 1.6), 12), Math.cos(a) * 0.36, Math.sin(a) * 0.36, 2.32, Math.PI / 2));
  }
  body.add(gat);

  // fist arm (left)
  const fistArm = group(-2.9, 4.6, 0);
  add(fistArm,
    put(rb(0.85, 1.2, 0.85, 0.2, M.bDark), 0, 0.1, 0),
    put(sph(0.4, M.joint), 0, -0.65, 0),
    put(rb(1.25, 1.1, 1.15, 0.24, M.bDark), 0, -1.4, 0.05),
    put(rb(1.15, 0.35, 0.3, 0.1, M.bYellow), 0, -1.75, 0.42));
  for (let i = 0; i < 4; i++) fistArm.add(put(rb(0.26, 0.42, 0.3, 0.08, M.bDark), -0.42 + i * 0.28, -1.55, 0.62));
  body.add(fistArm);

  // missile pod on left shoulder
  const pod = group(-2.05, 6.1, -0.15);
  add(pod, put(rb(1.05, 0.75, 1.15, 0.18, M.bDark), 0, 0, 0));
  for (let i = 0; i < 4; i++) pod.add(put(cyl(0.13, 0.13, 0.16, M.bRed, 14), -0.26 + (i % 2) * 0.52, 0.4, -0.26 + Math.floor(i / 2) * 0.52, 0, 0, 0));
  body.add(pod);

  root.userData = { body, head, legs, gat, pod, furnace, fistArm };
  return root;
}

/* ---------- ENEMIES ---------- */
export function buildTrooper() {
  const root = group(); root.name = 'trooper';
  const b = group(); root.add(b);
  add(b, put(rb(0.52, 0.32, 0.42, 0.1, M.eBlue), 0, 1.24, 0),
    put(rb(0.9, 0.9, 0.52, 0.16, M.eBlue), 0, 1.86, 0),
    put(rb(0.55, 0.32, 0.12, 0.05, M.eOrange), 0, 1.95, 0.28),
    put(cyl(0.1, 0.1, 0.06, glow(0x6fe9ff, 2), 16), 0, 1.8, 0.32, Math.PI / 2));
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = group(sx * 0.24, 1.1, 0);
    legs.push(leg);
    add(leg, put(rb(0.24, 0.56, 0.3, 0.08, M.eGrey), 0, -0.3, 0),
      put(sph(0.13, M.joint), 0, -0.62, 0),
      put(rb(0.22, 0.5, 0.26, 0.07, M.eBlue), 0, -0.9, 0.02),
      put(rb(0.32, 0.16, 0.52, 0.06, M.eGrey), 0, -1.1, 0.1));
    b.add(leg);
  }
  // head with visor + grin
  const head = group(0, 2.5, 0);
  add(head, put(rb(0.52, 0.48, 0.48, 0.14, M.eGrey), 0, 0, 0),
    put(rb(0.46, 0.11, 0.07, 0.04, M.eRed), 0, 0.05, 0.24),
    put(cyl(0.1, 0.1, 0.06, M.eOrange, 14), -0.29, -0.02, 0, 0, 0, Math.PI / 2),
    put(cyl(0.1, 0.1, 0.06, M.eOrange, 14), 0.29, -0.02, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 5; i++) head.add(put(rb(0.055, 0.1, 0.05, 0.02, glow(0xffe9e0, 2.4)), -0.14 + i * 0.07, -0.14, 0.24));
  b.add(head);
  // arms: left blade, right fist
  const la = group(-0.55, 2.05, 0);
  add(la, put(rb(0.2, 0.5, 0.22, 0.06, M.eBlue), 0, -0.2, 0),
    put(rb(0.18, 0.5, 0.2, 0.06, M.eGrey), 0, -0.62, 0.02),
    put(rb(0.12, 0.95, 0.3, 0.03, M.steel), -0.02, -1.15, 0.14),
    put(rb(0.06, 0.9, 0.06, 0.02, glow(0xff5a2b, 1.8)), -0.09, -1.15, 0.14));
  const ra = group(0.55, 2.05, 0);
  add(ra, put(rb(0.2, 0.5, 0.22, 0.06, M.eBlue), 0, -0.2, 0),
    put(rb(0.18, 0.5, 0.2, 0.06, M.eGrey), 0, -0.62, 0.02),
    put(rb(0.26, 0.24, 0.26, 0.07, M.eGrey), 0, -0.9, 0.04));
  add(b, la, ra);
  root.userData = { body: b, head, legs, arms: { L: la, R: ra } };
  return root;
}

export function buildSpider() {
  const root = group(); root.name = 'spider';
  const b = group(); root.add(b);
  const bodyM = sph(0.6, M.eGrey, 24); bodyM.scale.set(1, 0.78, 1.15); bodyM.position.set(0, 0.86, 0);
  add(b, bodyM,
    put(rb(0.95, 0.3, 1.15, 0.12, M.eBlue), 0, 1.16, -0.02),
    put(sph(0.22, M.eRed, 20), 0, 0.9, 0.62),
    put(cyl(0.11, 0.11, 0.1, M.black, 16), 0, 0.9, 0.76, Math.PI / 2),
    put(rb(0.24, 0.2, 0.62, 0.06, M.eBlue), 0, 1.34, 0.1),
    put(cyl(0.07, 0.07, 0.5, M.steel, 12), 0, 1.36, 0.55, Math.PI / 2),
    put(rb(0.16, 0.1, 0.1, 0.03, M.eOrange), 0, 1.36, 0.3));
  for (const sx of [-1, 1]) b.add(put(sph(0.09, glow(0xff2d2d, 2.2)), sx * 0.28, 0.78, 0.52));
  // four legs, two segments each
  const legs = [[-0.55, 0.35], [0.55, 0.35], [-0.55, -0.35], [0.55, -0.35]];
  const hips = [];
  legs.forEach(([lx, lz], i) => {
    const hip = group(lx, 0.9, lz);
    hips.push(hip);
    const up = cyl(0.075, 0.1, 0.62, M.eBlue, 10); up.rotation.z = lx > 0 ? -0.95 : 0.95; up.rotation.x = lz > 0 ? 0.35 : -0.35;
    up.position.set(lx > 0 ? 0.26 : -0.26, -0.2, 0);
    const knee = sph(0.1, M.joint); knee.position.set(lx > 0 ? 0.5 : -0.5, -0.44, 0);
    const low = cyl(0.05, 0.09, 0.7, M.eGrey, 10); low.rotation.z = lx > 0 ? 0.45 : -0.45;
    low.position.set(lx > 0 ? 0.68 : -0.68, -0.78, 0);
    const foot = cyl(0.02, 0.07, 0.16, M.joint, 8); foot.position.set(lx > 0 ? 0.82 : -0.82, -1.1, 0);
    add(hip, up, knee, low, foot); b.add(hip);
  });
  root.userData = { body: b, legs: hips };
  return root;
}

export function buildHeavy() {
  const root = group(); root.name = 'heavy';
  const b = group(); root.add(b);
  add(b, put(rb(1.6, 1.3, 1.05, 0.26, M.eGrey), 0, 2.05, 0),
    put(rb(0.9, 0.55, 0.12, 0.06, M.eOrange), 0, 2.2, 0.5),
    put(rb(1.2, 0.4, 0.95, 0.14, M.eBlue), 0, 1.35, 0));
  const head = group(0, 2.85, 0.1);
  add(head, put(rb(0.62, 0.46, 0.5, 0.14, M.eBlue), 0, 0, 0),
    put(rb(0.14, 0.1, 0.08, 0.03, M.eRed), -0.15, 0.02, 0.24),
    put(rb(0.14, 0.1, 0.08, 0.03, M.eRed), 0.15, 0.02, 0.24));
  b.add(head);
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = group(sx * 0.55, 1.25, 0);
    legs.push(leg);
    add(leg, put(rb(0.55, 0.95, 0.68, 0.18, M.eBlue), 0, -0.4, 0),
      put(sph(0.24, M.joint), 0, -0.9, 0.02),
      put(rb(0.5, 0.7, 0.6, 0.16, M.eGrey), 0, -1.28, 0.02),
      put(rb(0.72, 0.36, 1.0, 0.14, M.eBlue), 0, -1.7, 0.12));
    b.add(leg);
  }
  // shield (left, held forward)
  const shield = group(-1.0, 2.05, 0.55);
  shield.rotation.y = 0.28;
  add(shield, put(rb(1.45, 1.85, 0.26, 0.18, M.eGrey), 0, 0, 0),
    put(rb(1.2, 0.35, 0.12, 0.06, M.eOrange), 0, 0.55, 0.16),
    put(rb(0.3, 0.3, 0.12, 0.06, M.eBlue), 0, -0.35, 0.16));
  b.add(shield);
  // right arm + rocket tube
  const ra = group(0.95, 2.2, 0);
  add(ra, put(rb(0.42, 0.85, 0.5, 0.14, M.eBlue), 0, -0.25, 0),
    put(rb(0.55, 0.5, 0.55, 0.16, M.eGrey), 0, -0.85, 0.05),
    put(cyl(0.3, 0.3, 1.0, M.eBlue, 20), 0.15, 0.55, 0.1, Math.PI / 2),
    put(cyl(0.27, 0.27, 0.1, M.black, 20), 0.15, 0.55, 0.62, Math.PI / 2));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ra.add(put(cyl(0.07, 0.07, 0.12, M.eRed, 10), 0.15 + Math.cos(a) * 0.15, 0.55 + Math.sin(a) * 0.15, 0.62, Math.PI / 2));
  }
  b.add(ra);
  root.userData = { body: b, head, legs, shield, arm: ra };
  return root;
}

/* ---------- NEON STREET BLOCK ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function windowTex(seed) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#2a2044'; g.fillRect(0, 0, w, h);
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) {
      const lit = rnd() > 0.55;
      const cols = ['#ffd479', '#8ef0ff', '#ff9de0', '#c9d8ff'];
      g.fillStyle = lit ? cols[Math.floor(rnd() * cols.length)] : '#332a52';
      g.fillRect(8 + x * 24, 8 + y * 17, 14, 9);
    }
  });
}
function billboardTex(seed) {
  const cols = [['#ff2fd0', '#7a1bff'], ['#24e0ff', '#2f7bff'], ['#ffb13b', '#ff6a1a'], ['#9dff4f', '#24e0ff']];
  const c = cols[seed % cols.length];
  return canvasTex(256, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, c[0]); grd.addColorStop(1, c[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(70, 64, 30, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(150, 40, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(20,10,40,0.8)'; g.fillRect(120, 70, 100, 14); g.fillRect(120, 94, 66, 12);
  });
}

export function buildSky() {
  const geo = new THREE.SphereGeometry(320, 32, 20);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(0x1b1136) }, mid: { value: new THREE.Color(0x5a2a8a) }, bot: { value: new THREE.Color(0x2a1230) } },
    vertexShader: 'varying float h; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); h = normalize(wp.xyz).y; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying float h; void main(){ float t = clamp(h*1.4+0.35,0.0,1.0); vec3 c = mix(bot, mid, smoothstep(0.0,0.45,t)); c = mix(c, top, smoothstep(0.45,1.0,t)); gl_FragColor = vec4(c,1.0); }'
  });
  const sky = new THREE.Mesh(geo, m); sky.name = 'sky';
  // stars
  const pos = [];
  for (let i = 0; i < 400; i++) {
    const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 0.85, r = 300;
    pos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sky.add(new THREE.Points(g2, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, opacity: 0.7, transparent: true })));
  return sky;
}

export function buildStreet(opts = {}) {
  const root = group(); root.name = 'street';
  const road = new THREE.Mesh(new THREE.PlaneGeometry(32, 190), mat(0x140f28, { rough: 0.18, metal: 0.55 }));
  road.rotation.x = -Math.PI / 2; road.receiveShadow = true; root.add(road);
  const dashM = glow(0xf2f6ff, 0.7);
  for (let i = -10; i < 11; i++) {
    const d = rb(0.3, 0.02, 2.8, 0.01, dashM); d.position.set(0, 0.02, i * 9); root.add(d);
  }
  for (const sx of [-1, 1]) {
    const walk = rb(7.5, 0.55, 190, 0.1, mat(0x332a55, { rough: 0.5 })); walk.position.set(sx * 19.7, 0.27, 0); walk.receiveShadow = true; root.add(walk);
    const curb = rb(0.24, 0.18, 190, 0.06, sx < 0 ? M.pink : M.neonCyan); curb.position.set(sx * 15.9, 0.55, 0); root.add(curb);
  }

  // buildings, set back from the road
  let seed = 3;
  for (const sx of [-1, 1]) {
    let z = -80;
    while (z < 84) {
      const w = 11 + ((seed * 37) % 7), h = 9 + ((seed * 53) % 13), d = 10 + ((seed * 29) % 6);
      const tex = windowTex(seed); tex.repeat.set(Math.max(1, w / 7), Math.max(1, h / 6));
      const bm = new THREE.MeshStandardMaterial({ color: 0x322a55, map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.62 });
      const b = rb(w, h, d, 0.4, bm); b.position.set(sx * (23.5 + d / 2), h / 2, z + w / 2);
      b.castShadow = true; b.receiveShadow = true; root.add(b);
      const stripM = [M.pink, M.neonCyan, M.amber][seed % 3];
      const v = rb(0.18, h * 0.8, 0.18, 0.06, stripM); v.position.set(sx * 23.4, h * 0.52, z + 0.4); root.add(v);
      const top = rb(w * 0.86, 0.16, 0.16, 0.06, stripM); top.position.set(sx * (23.5 + d / 2), h - 0.7, z + 0.4); root.add(top);
      // shopfront band at street level
      const shopM = mat([0x2a3a5c, 0x4a2a52, 0x2f4a44, 0x4a3a2a][seed % 4], { rough: 0.45 });
      const shop = rb(w * 0.94, 3.0, 1.4, 0.14, shopM); shop.position.set(sx * 22.9, 1.9, z + w / 2); root.add(shop);
      const awn = rb(w * 0.9, 0.3, 1.9, 0.1, [M.pink, M.amber, M.neonCyan][seed % 3]); awn.position.set(sx * 22.7, 3.5, z + w / 2); root.add(awn);
      const glowWin = rb(w * 0.7, 1.2, 0.16, 0.06, glow([0xffd479, 0x8ef0ff, 0xffb0e8][seed % 3], 1.1));
      glowWin.position.set(sx * 22.1, 2.1, z + w / 2); root.add(glowWin);
      if (seed % 2 === 0) {
        const bt = billboardTex(seed);
        const bb = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.62, w * 0.31), new THREE.MeshStandardMaterial({ map: bt, emissiveMap: bt, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.4 }));
        bb.position.set(sx * 23.2, h * 0.68, z + w / 2); bb.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2; root.add(bb);
      }
      z += w + 3; seed++;
    }
  }

  // far end of the street: cross buildings + big sign so there is no void
  for (let i = -3; i <= 3; i++) {
    const h = 12 + ((i + 5) * 7) % 14;
    const tex = windowTex(i + 40); tex.repeat.set(3, 2);
    const bm = new THREE.MeshStandardMaterial({ color: 0x2c2450, map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.65 });
    const b = rb(14, h, 12, 0.4, bm); b.position.set(i * 16, h / 2, -96); root.add(b);
  }
  const bigSign = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), new THREE.MeshStandardMaterial({ map: billboardTex(2), emissiveMap: billboardTex(2), emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.4 }));
  bigSign.position.set(0, 17, -88); root.add(bigSign);

  // monorail
  for (const sx of [-1, 1]) {
    const rail = rb(1.2, 0.55, 190, 0.14, mat(0x3b3160)); rail.position.set(sx * 13, 15, 0); root.add(rail);
    const line = rb(0.16, 0.16, 190, 0.06, sx < 0 ? M.neonCyan : M.pink); line.position.set(sx * 13, 14.65, 0); root.add(line);
  }
  for (let z = -75; z <= 75; z += 25) {
    const p = rb(1.1, 15, 1.1, 0.16, mat(0x3b3160)); p.position.set(-13, 7.5, z); p.castShadow = true; root.add(p);
  }

  // street lamps
  for (let z = -70; z <= 70; z += 18) for (const sx of [-1, 1]) {
    const zz = z + (sx > 0 ? 9 : 0);
    const pole = cyl(0.14, 0.18, 8, mat(0x35305a), 10); pole.position.set(sx * 15, 4.5, zz); root.add(pole);
    const arm = rb(2.2, 0.18, 0.18, 0.07, mat(0x35305a)); arm.position.set(sx * 14.0, 8.4, zz); root.add(arm);
    const lamp = rb(1.2, 0.24, 0.6, 0.09, glow(0xfff0c0, 1.7)); lamp.position.set(sx * 13.0, 8.28, zz); root.add(lamp);
  }

  // props
  const contCols = [0xff6a1a, 0x24e0ff, 0xff2fd0, 0xffc21a];
  for (let i = 0; i < 10; i++) {
    const c = rb(2.8, 2.6, 5.6, 0.22, mat(contCols[i % 4], { rough: 0.5 }));
    const sx = i % 2 ? 1 : -1;
    c.position.set(sx * 20.5, 1.9, -58 + i * 13); c.castShadow = true; c.receiveShadow = true; root.add(c);
  }
  for (let i = 0; i < 8; i++) {
    const b = rb(2.4, 1.0, 0.7, 0.1, mat(i % 2 ? 0xffb13b : 0x3a3363)); b.position.set((i % 2 ? 1 : -1) * 13.5, 1.05, -40 + i * 11); root.add(b);
  }
  for (let i = 0; i < 6; i++) {
    const cr = rb(1.6, 1.4, 1.6, 0.14, mat(0x8a5a2a, { rough: 0.8 })); cr.position.set((i % 2 ? 1 : -1) * 17.5, 1.2, -52 + i * 19); cr.castShadow = true; root.add(cr);
  }
  const fountain = group(-20.5, 0.55, 30);
  add(fountain, put(cyl(4.6, 5.0, 0.95, mat(0x3d3363), 28), 0, 0.45, 0),
    put(cyl(3.9, 3.9, 0.12, glow(0x2fe8ff, 1.3), 28), 0, 0.94, 0),
    put(cyl(0.7, 1.0, 1.7, mat(0x3d3363), 16), 0, 1.7, 0),
    put(sph(0.9, mat(0x3d3363), 16), 0, 2.6, 0));
  root.add(fountain);

  const steamM = new THREE.MeshStandardMaterial({ color: 0xdfe6ff, transparent: true, opacity: 0.13, roughness: 1, metalness: 0 });
  for (let i = 0; i < 16; i++) {
    const p = sph(0.8 + (i % 3) * 0.4, steamM, 12);
    p.position.set((i % 2 ? 1 : -1) * (12 + (i % 5) * 1.6), 1.0 + (i % 5) * 0.6, -66 + i * 8.6); root.add(p);
  }
  return root;
                                                     }
