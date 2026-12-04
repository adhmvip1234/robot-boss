/* Procedural animation rigs for every character: idle, walk, attack, hit, death. */
const REST = new WeakMap();
function rest(o) { if (!REST.has(o)) REST.set(o, o.rotation.clone()); return REST.get(o); }
function lerpTo(o, axis, target, k) { const r = rest(o); o.rotation[axis] += ((r[axis] + target) - o.rotation[axis]) * k; }

export class Rig {
  constructor(model, kind) {
    this.m = model; this.kind = kind;
    this.ud = model.userData || {};
    this.body = this.ud.body || model;
    this.phase = Math.random() * 6.28;
    this.atk = 0;      // 0..1 attack animation progress, driven by game
    this.hitT = 0;     // hit reaction timer
    this.deadT = -1;   // >=0 while dying
    this.spin = 0;
    this.restBodyPos = this.body.position.clone();
    this.restY = model.position.y;
  }

  /* opts: {speed, moving, attack (0..1 impulse set by game), dt} */
  update(dt, opts) {
    const o = opts || {};
    const sp = o.speed || 0;
    this.phase += dt * (2.2 + sp * 1.5);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    if (this.hitT > 0) this.hitT = Math.max(0, this.hitT - dt);
    if (this.atk > 0) this.atk = Math.max(0, this.atk - dt * 3.2);
    if (this.deadT >= 0) { this.deadT += dt; this._death(dt); return; }

    const walk = Math.min(1, sp / 3.2);
    const ud = this.ud, body = this.body;

    switch (this.kind) {
      case 'mech': {
        const legs = ud.legs || {}, arms = ud.arms || {};
        if (legs.L) { legs.L.rotation.x = rest(legs.L).x + s * 0.62 * walk; legs.R.rotation.x = rest(legs.R).x - s * 0.62 * walk; }
        if (arms.L) arms.L.rotation.x = rest(arms.L).x - s * 0.45 * walk - this.atk * 0.1;
        if (arms.R) arms.R.rotation.x = rest(arms.R).x + s * 0.45 * walk - this.atk * 0.55;
        body.position.y = this.restBodyPos.y + Math.abs(c) * 0.09 * walk + Math.sin(this.phase * 0.7) * 0.02;
        body.rotation.z = s * 0.03 * walk;
        body.position.z = this.restBodyPos.z - this.atk * 0.16;
        if (ud.head) { ud.head.rotation.y = Math.sin(this.phase * 0.5) * 0.08; ud.head.rotation.x = -0.05 + this.atk * 0.12; }
        break;
      }
      case 'trooper': {
        const legs = ud.legs || [], arms = ud.arms || {};
        if (legs[0]) { legs[0].rotation.x = rest(legs[0]).x + s * 0.7 * walk; legs[1].rotation.x = rest(legs[1]).x - s * 0.7 * walk; }
        if (arms.L) arms.L.rotation.x = rest(arms.L).x - s * 0.5 * walk;
        if (arms.R) arms.R.rotation.x = rest(arms.R).x + s * 0.5 * walk - this.atk * 1.5;
        body.position.y = this.restBodyPos.y + Math.abs(c) * 0.07 * walk;
        body.rotation.y = Math.sin(this.phase * 0.8) * 0.06;
        if (ud.head) ud.head.rotation.y = Math.sin(this.phase * 0.4) * 0.14;
        break;
      }
      case 'spider': {
        const legs = ud.legs || [];
        legs.forEach((h, i) => {
          const ph = this.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0);
          h.rotation.z = rest(h).z + Math.sin(ph) * 0.22 * walk;
          h.rotation.x = rest(h).x + Math.cos(ph) * 0.12 * walk;
        });
        body.position.y = this.restBodyPos.y + Math.abs(Math.sin(this.phase * 2)) * 0.05 * walk + Math.sin(this.phase * 0.9) * 0.02;
        body.position.z = this.restBodyPos.z - this.atk * 0.22;
        body.rotation.z = Math.sin(this.phase) * 0.05;
        break;
      }
      case 'heavy': {
        const legs = ud.legs || [];
        if (legs[0]) { legs[0].rotation.x = rest(legs[0]).x + s * 0.34 * walk; legs[1].rotation.x = rest(legs[1]).x - s * 0.34 * walk; }
        body.position.y = this.restBodyPos.y + Math.abs(c) * 0.1 * walk;
        body.rotation.z = s * 0.045 * walk;
        if (ud.shield) ud.shield.rotation.x = rest(ud.shield).x + Math.sin(this.phase * 0.8) * 0.04;
        if (ud.arm) ud.arm.rotation.x = rest(ud.arm).x - this.atk * 0.5;
        if (ud.head) ud.head.rotation.y = Math.sin(this.phase * 0.35) * 0.1;
        break;
      }
      case 'boss': {
        const legs = ud.legs || [];
        if (legs[0]) { legs[0].rotation.x = rest(legs[0]).x + s * 0.22 * walk; legs[1].rotation.x = rest(legs[1]).x - s * 0.22 * walk; }
        body.position.y = this.restBodyPos.y + Math.abs(c) * 0.12 * walk;
        body.rotation.z = s * 0.03 * walk;
        this.spin += dt * (2 + this.atk * 22);
        if (ud.gat) ud.gat.rotation.z = this.spin;
        if (ud.pod) ud.pod.rotation.x = rest(ud.pod).x - this.atk * 0.5;
        if (ud.fistArm) ud.fistArm.rotation.x = rest(ud.fistArm).x - Math.max(0, this.atk - 0.3) * 0.8;
        if (ud.head) ud.head.rotation.y = Math.sin(this.phase * 0.3) * 0.12;
        if (ud.furnace) ud.furnace.scale.setScalar(1 + Math.sin(this.phase * 2.4) * 0.03);
        break;
      }
    }
  }

  _death(dt) {
    const t = Math.min(1, this.deadT / 0.55);
    const e = t * t * (3 - 2 * t);
    switch (this.kind) {
      case 'mech': case 'trooper':
        this.body.rotation.x = -1.45 * e; this.m.position.y = this.restY - 0.15 * e; break;
      case 'spider':
        this.body.position.y = this.restBodyPos.y - 0.55 * e;
        (this.ud.legs || []).forEach((h, i) => { h.rotation.z = rest(h).z + (i % 2 ? -1 : 1) * 0.7 * e; });
        break;
      case 'heavy':
        this.body.rotation.x = 0.5 * e; this.m.position.y = this.restY - 0.45 * e; break;
      case 'boss':
        this.body.rotation.x = 0.35 * e; this.body.rotation.z = 0.18 * e; this.m.position.y = this.restY - 0.9 * e;
        if (this.ud.gat) this.ud.gat.rotation.z = this.spin += dt * 1.5;
        break;
    }
  }

  kill() { if (this.deadT < 0) this.deadT = 0; }
  hurt() { this.hitT = 0.18; this.atk = 0; }
  attack() { this.atk = 1; }
}
