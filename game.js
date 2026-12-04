/* Robot Boss / روبوت بوس — full game. All geometry from models.js, sound from audio.js. */
import * as THREE from 'three';
import { buildPlayerMech, buildBoss, buildTrooper, buildSpider, buildHeavy, buildStreet, buildSky } from './models.js';
import { Rig } from './anim.js';
import { Sfx } from './audio.js';

const P = new URLSearchParams(location.search);
const SHOT = P.get('shot');            // screenshot mode: menu | wave | boss | over
const audio = new Sfx();

/* ---------- renderer / scene ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2b1a46, 0.0052);
scene.add(buildSky());
const street = buildStreet(); scene.add(street);

function envTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#2b1c52'); grd.addColorStop(0.55, '#1a1130'); grd.addColorStop(1, '#0a0714');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  [['#ff2fd0', 90, 130, 80], ['#24e0ff', 340, 110, 70], ['#ffb13b', 210, 160, 60], ['#7a5cff', 440, 175, 80]].forEach(([col, x, y, r]) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  });
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(envTex()).texture;
scene.add(new THREE.HemisphereLight(0xb4a6ff, 0x352a52, 1.05));
const key = new THREE.DirectionalLight(0xfff2e0, 2.0); key.position.set(-10, 17, 12); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
const sc = key.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 90;
scene.add(key);
const fillL = new THREE.DirectionalLight(0x9fc4ff, 0.5); fillL.position.set(9, 8, 6); scene.add(fillL);
const playerLight = new THREE.PointLight(0x4fe3ff, 14, 18, 2); scene.add(playerLight);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 420);

/* ---------- player ---------- */
const player = buildPlayerMech();
player.position.set(0, 0, 8);
player.rotation.y = Math.PI;
scene.add(player);
const playerRig = new Rig(player, 'mech');

/* ---------- state ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('rb_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('rb_' + k, JSON.stringify(v)); } catch (e) {} }
};
const S = {
  phase: 'menu', hp: 100, maxHp: 100, score: 0, wave: 0, kills: 0, combo: 0,
  weapon: 0, weaponT: 0, fire: false, jx: 0, jy: 0, quality: store.get('q', 'auto'),
  sfx: store.get('sfx', true), music: store.get('music', true), boss: null, shake: 0,
  titan: 0, slow: 1
};
const Q = { low: { dpr: 0.8, shadows: false, parts: 8 }, mid: { dpr: 1.2, shadows: true, parts: 16 }, high: { dpr: 2, shadows: true, parts: 28 } };

function autoQuality() {
  const mem = navigator.deviceMemory || 2, cores = navigator.hardwareConcurrency || 4;
  if (mem <= 2 || cores <= 4) return 'low';
  if (mem <= 4) return 'mid';
  return 'high';
}
function effQuality() { return S.quality === 'auto' ? autoQuality() : S.quality; }

function applyQuality() {
  const cfg = Q[effQuality()];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cfg.dpr));
  renderer.shadowMap.enabled = cfg.shadows;
  key.castShadow = cfg.shadows;
  renderer.setSize(innerWidth, innerHeight);
  document.querySelectorAll('#qrow .opt').forEach(b => b.classList.toggle('on', b.dataset.q === S.quality));
}
applyQuality();

/* ---------- effects ---------- */
const sparkGeo = new THREE.SphereGeometry(0.085, 6, 5);
const MAT_HOT = new THREE.MeshBasicMaterial({ color: 0xffe08a });
const MAT_RED = new THREE.MeshBasicMaterial({ color: 0xff5a2b });
const MAT_SMOKE = new THREE.MeshBasicMaterial({ color: 0x6a5a86, transparent: true, opacity: 0.5 });
const fx = [];
function burst(pos, n, mat, spread = 6, up = 1) {
  const parts = Math.max(3, Math.round(n * Q[effQuality()].parts / 16));
  for (let i = 0; i < parts; i++) {
    const m = new THREE.Mesh(sparkGeo, mat); m.position.copy(pos); scene.add(m);
    fx.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread * 0.7 * up, (Math.random() - 0.5) * spread), life: 0.45 + Math.random() * 0.35, g: 9 });
  }
}
const flashGeo = new THREE.SphereGeometry(1, 10, 8);
function flash(pos, color, size, life, grow) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Mesh(flashGeo, m);
  s.scale.setScalar(size); s.position.copy(pos); scene.add(s);
  fx.push({ m: s, v: new THREE.Vector3(), life, grow: grow || 3, base: size, flash: true });
}
function explosion(pos, big) {
  flash(pos, 0xffb13b, big ? 1.4 : 0.7, big ? 0.4 : 0.3, big ? 2.6 : 3.2);
  burst(pos, big ? 26 : 14, MAT_HOT, big ? 16 : 11);
  burst(pos, big ? 14 : 7, MAT_RED, big ? 12 : 8);
  burst(pos, big ? 10 : 5, MAT_SMOKE, big ? 9 : 6, 1.4);
  const l = new THREE.PointLight(0xff8a2b, big ? 260 : 110, big ? 40 : 24, 2); l.position.copy(pos); scene.add(l);
  fx.push({ m: l, v: new THREE.Vector3(), life: big ? 0.5 : 0.32, light: big ? 260 : 110 });
  S.shake = Math.max(S.shake, big ? 0.55 : 0.22);
  audio.explode(big);
}

/* ---------- bullets ---------- */
const bGeo = new THREE.SphereGeometry(0.15, 7, 5);
const bMatP = new THREE.MeshBasicMaterial({ color: 0x9df2ff });
const bMatE = new THREE.MeshBasicMaterial({ color: 0xff4d4d });
const bMatR = new THREE.MeshBasicMaterial({ color: 0xffa62b });
const pbullets = [], ebullets = [];
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

function muzzleWorld(out) {
  out.set(1.02, 1.6, 0.95).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.rotation.y).add(player.position);
  return out;
}

const WEAPONS = [
  { name: 'مدفع', dmg: 17, cool: 0.15, n: 1, spread: 0, spd: 85, size: 1, color: 0x9df2ff, mat: bMatP },
  { name: 'شوزن', dmg: 11, cool: 0.44, n: 5, spread: 0.12, spd: 70, size: 0.8, color: 0xffd76a, mat: bMatP },
  { name: 'رشاش', dmg: 8, cool: 0.065, n: 1, spread: 0.035, spd: 95, size: 0.7, color: 0x8affc4, mat: bMatP }
];

/* ---------- input ---------- */
const $ = id => document.getElementById(id);
const joy = $('joy'), knob = $('knob'), fireBtn = $('fire');
let joyId = null;
function joyMove(e) {
  const r = joy.getBoundingClientRect(), t = (e.touches && e.touches[0]) || e;
  let dx = (t.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (t.clientY - (r.top + r.height / 2)) / (r.height / 2);
  const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
  S.jx = dx; S.jy = dy; knob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`;
}
function joyEnd() { S.jx = S.jy = 0; knob.style.transform = 'translate(0,0)'; }
joy.addEventListener('touchstart', e => { e.preventDefault(); joyId = 't'; joyMove(e); }, { passive: false });
joy.addEventListener('touchmove', e => { if (joyId === 't') { e.preventDefault(); joyMove(e); } }, { passive: false });
joy.addEventListener('touchend', () => { joyId = null; joyEnd(); });
joy.addEventListener('touchcancel', () => { joyId = null; joyEnd(); });
joy.addEventListener('mousedown', e => { joyId = 'm'; joyMove(e); });
addEventListener('mousemove', e => { if (joyId === 'm') joyMove(e); });
addEventListener('mouseup', () => { if (joyId === 'm') { joyId = null; joyEnd(); } });
const fireOn = e => { e.preventDefault(); S.fire = true; fireBtn.classList.add('on'); audio.init(); };
const fireOff = () => { S.fire = false; fireBtn.classList.remove('on'); };
fireBtn.addEventListener('touchstart', fireOn, { passive: false });
fireBtn.addEventListener('touchend', fireOff);
fireBtn.addEventListener('touchcancel', fireOff);
fireBtn.addEventListener('mousedown', fireOn);
addEventListener('mouseup', fireOff);
addEventListener('keydown', e => {
  if (e.code === 'Space') { S.fire = true; e.preventDefault(); }
  if (e.code === 'Escape' || e.key === 'p') togglePause();
});
addEventListener('keyup', e => { if (e.code === 'Space') S.fire = false; });

/* ---------- HUD ---------- */
function hud() {
  $('hpFill').style.width = Math.max(0, (S.hp / S.maxHp) * 100) + '%';
  $('hpTxt').textContent = 'الصحة ' + Math.max(0, Math.round(S.hp));
  $('score').textContent = 'النقاط ' + S.score;
  $('wave').textContent = S.boss ? 'الزعيم' : 'الموجة ' + S.wave;
  $('weap').textContent = WEAPONS[S.weapon].name + (S.weaponT > 0 ? ' · ' + Math.ceil(S.weaponT) + 'ث' : '');
  const bw = $('bossWrap');
  if (S.boss && !S.boss.dead) {
    bw.style.display = 'block';
    $('bossFill').style.width = Math.max(0, (S.boss.hp / S.boss.maxHp) * 100) + '%';
    $('bossName').textContent = 'الزعيم · ' + Math.max(0, Math.ceil(S.boss.hp));
  } else bw.style.display = 'none';
}

/* ---------- enemies ---------- */
const KINDS = {
  trooper: { build: buildTrooper, hp: 46, spd: 3.3, dmg: 6, keep: 12, range: 30, cool: [1.5, 2.6], bmat: bMatE, bspd: 26, score: 100, rig: 'trooper', y: 1.7 },
  spider: { build: buildSpider, hp: 28, spd: 5.3, dmg: 10, keep: 2.6, range: 3.4, cool: [0.9, 1.5], melee: true, score: 120, rig: 'spider', y: 0.9 },
  heavy: { build: buildHeavy, hp: 125, spd: 1.9, dmg: 16, keep: 15, range: 36, cool: [2.6, 3.8], bmat: bMatR, bspd: 19, score: 220, rig: 'heavy', y: 2.0, rocket: true }
};
const enemies = [];

function spawnEnemy(kindName, x, z) {
  const k = KINDS[kindName];
  const m = k.build();
  m.position.set(x, 0, z);
  m.rotation.y = 0;
  scene.add(m);
  const e = {
    kind: kindName, m, rig: new Rig(m, k.rig), hp: k.hp, maxHp: k.hp, spd: k.spd, dmg: k.dmg,
    score: k.score, cool: 1 + Math.random() * 2, dead: false, deadT: 0, k, hitT: 0
  };
  enemies.push(e);
  return e;
}

function spawnBoss(waveNo) {
  const m = buildBoss();
  const z = player.position.z - 26;
  m.position.set(0, 0, z);
  scene.add(m);
  const hp = 620 + Math.floor(waveNo / 5) * 260;
  const e = {
    kind: 'boss', m, rig: new Rig(m, 'boss'), hp, maxHp: hp, spd: 1.5, dmg: 14,
    cool: 2.2, dead: false, deadT: 0, score: 2000 + waveNo * 100, isBoss: true,
    k: { keep: 20, range: 60, y: 4.4 }
  };
  enemies.push(e); S.boss = e;
  audio.bossRoar();
  return e;
}

/* ---------- pickups ---------- */
const pickups = [];
function spawnPickup(pos, type) {
  const g = new THREE.Group();
  const col = type === 'hp' ? 0x38ff9e : 0xffd23b;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4, roughness: 0.3 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 18), new THREE.MeshBasicMaterial({ color: col }));
  ring.rotation.x = Math.PI / 2; g.add(box, ring);
  g.position.copy(pos); g.position.y = 1.1; scene.add(g);
  pickups.push({ m: g, type, life: 22, t: 0 });
}

/* ---------- waves ---------- */
function wavePlan(n) {
  const list = [];
  const count = Math.min(14, 3 + Math.floor(n * 1.3));
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    if (n >= 3 && r < 0.18 + Math.min(0.2, n * 0.02)) list.push('heavy');
    else if (r < 0.55) list.push('trooper');
    else list.push('spider');
  }
  return list;
}

let waveTimer = 0, pendingWave = false;
function nextWave() {
  S.wave++;
  hud();
  if (S.wave % 5 === 0) { spawnBoss(S.wave); audio.titan(); return; }
  audio.wave();
  const plan = wavePlan(S.wave);
  plan.forEach((kind, i) => {
    const x = -11 + (i / Math.max(1, plan.length - 1)) * 22 + (Math.random() - 0.5) * 5;
    const z = player.position.z - 20 - Math.random() * 24 - (i % 3) * 3;
    spawnEnemy(kind, x, z);
  });
}

/* ---------- firing ---------- */
let fireCool = 0;
function playerShoot() {
  const w = WEAPONS[S.weapon];
  const from = muzzleWorld(new THREE.Vector3());
  const tgt = S.locked && !S.locked.dead
    ? S.locked.m.position.clone().add(new THREE.Vector3(0, S.locked.k.y, 0))
    : from.clone().add(new THREE.Vector3(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y)).multiplyScalar(30));
  const base = tgt.sub(from).normalize();
  for (let i = 0; i < w.n; i++) {
    const dir = base.clone();
    if (w.spread) {
      dir.x += (Math.random() - 0.5) * w.spread * 2;
      dir.y += (Math.random() - 0.5) * w.spread;
      dir.z += (Math.random() - 0.5) * w.spread * 2;
      dir.normalize();
    }
    const b = new THREE.Mesh(bGeo, w.mat);
    b.scale.setScalar(w.size);
    b.position.copy(from); scene.add(b);
    pbullets.push({ m: b, v: dir.multiplyScalar(w.spd), life: 1.5, dmg: w.dmg });
  }
  flash(from, 0x9df2ff, 0.22, 0.1, 4);
  playerRig.attack();
  S.shake = Math.max(S.shake, 0.06);
  if (S.weapon === 2) audio.gatling(); else audio.shoot();
}

function enemyShoot(e) {
  const k = e.k;
  const from = e.m.position.clone().add(new THREE.Vector3(0, k.y, 0));
  const dir = player.position.clone().add(new THREE.Vector3(0, 2.2, 0)).sub(from).normalize();
  const b = new THREE.Mesh(bGeo, k.bmat);
  b.scale.setScalar(k.rocket ? 1.7 : 1);
  b.position.copy(from); scene.add(b);
  ebullets.push({ m: b, v: dir.multiplyScalar(k.bspd), life: 3.2, dmg: e.dmg, rocket: !!k.rocket, boss: !!e.isBoss });
  e.rig.attack();
  audio.enemyShoot();
}

function bossShoot(e) {
  const from = e.m.position.clone().add(new THREE.Vector3(0, 4.6, 1.6));
  for (let i = 0; i < 3; i++) {
    const dir = player.position.clone().add(new THREE.Vector3(0, 2.2, 0)).sub(from).normalize();
    dir.x += (Math.random() - 0.5) * 0.14; dir.y += (Math.random() - 0.5) * 0.06; dir.z += (Math.random() - 0.5) * 0.14;
    const b = new THREE.Mesh(bGeo, bMatR); b.scale.setScalar(1.5); b.position.copy(from); scene.add(b);
    ebullets.push({ m: b, v: dir.normalize().multiplyScalar(30), life: 3.5, dmg: 11, boss: true, rocket: true });
  }
  e.rig.attack(); audio.gatling();
}

/* ---------- damage ---------- */
function damageEnemy(e, dmg, at) {
  if (e.dead) return;
  e.hp -= dmg;
  e.hitT = 0.12;
  burst(at.clone(), 5, MAT_HOT, 4.5);
  audio.hit();
  if (e.hp <= 0) killEnemy(e);
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true; e.deadT = 0; e.rig.kill();
  S.kills++; S.score += e.score;
  S.combo = Math.min(5, S.combo + 1);
  const at = e.m.position.clone().add(new THREE.Vector3(0, e.k.y || 1.5, 0));
  explosion(at, !!e.isBoss);
  if (e.isBoss) {
    S.boss = null;
    for (let i = 0; i < 3; i++) setTimeout(() => explosion(e.m.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5)), true), 160 * i);
  }
  if (Math.random() < (e.isBoss ? 1 : 0.14)) spawnPickup(e.m.position.clone(), Math.random() < 0.55 ? 'hp' : 'weapon');
  hud();
}

function hurtPlayer(dmg, at) {
  if (S.phase !== 'play') return;
  S.hp -= dmg; S.combo = 0;
  S.shake = Math.max(S.shake, 0.3);
  audio.hurt();
  burst(at || player.position.clone().add(new THREE.Vector3(0, 2, 0)), 8, MAT_RED, 6);
  hud();
  if (S.hp <= 0) gameOver();
}

/* ---------- game flow ---------- */
function resetGame() {
  for (const e of enemies) scene.remove(e.m);
  enemies.length = 0;
  for (const b of pbullets) scene.remove(b.m); pbullets.length = 0;
  for (const b of ebullets) scene.remove(b.m); ebullets.length = 0;
  for (const p of pickups) scene.remove(p.m); pickups.length = 0;
  for (const f of fx) scene.remove(f.m); fx.length = 0;
  S.hp = S.maxHp = 100; S.score = 0; S.wave = 0; S.kills = 0; S.combo = 0; S.boss = null;
  S.weapon = 0; S.weaponT = 0; S.shake = 0; S.fire = false;
  player.position.set(0, 0, 8); player.rotation.y = Math.PI;
  playerRig.deadT = -1; playerRig.body.rotation.set(0, 0, 0); playerRig.body.position.copy(playerRig.restBodyPos);
  waveTimer = 0; pendingWave = false;
  hud();
}

function startGame() {
  audio.init();
  resetGame();
  $('menu').classList.remove('show'); $('over').classList.remove('show'); $('pause').classList.remove('show');
  S.phase = 'play';
  nextWave();
  if (document.documentElement.requestFullscreen && !document.fullscreenElement && !SHOT) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

function gameOver() {
  S.phase = 'over';
  playerRig.kill();
  explosion(player.position.clone().add(new THREE.Vector3(0, 2, 0)), true);
  audio.over();
  $('stat').innerHTML = `وصلت للموجة <b>${S.wave}</b><br>قتلت <b>${S.kills}</b> روبوت<br>نقاطك <b>${S.score}</b>`;
  setTimeout(() => { if (S.phase === 'over') $('over').classList.add('show'); }, 700);
}

function togglePause() {
  if (S.phase === 'play') { S.phase = 'pause'; $('pause').classList.add('show'); S.fire = false; }
  else if (S.phase === 'pause') { S.phase = 'play'; $('pause').classList.remove('show'); }
}

/* ---------- per-frame ---------- */
const clock = new THREE.Clock();
let camInit = false;
S.locked = null;

function step(dt) {
  if (S.phase !== 'play') { playerRig.update(dt, { speed: 0 }); return; }

  /* aim lock */
  let best = null, bd = 1e9;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = e.m.position.distanceTo(player.position);
    if (d < 48 && d < bd) { bd = d; best = e; }
  }
  if (best !== S.locked && best) audio.lock();
  S.locked = best;

  /* movement, camera relative */
  const yaw = Math.atan2(camera.position.x - player.position.x, camera.position.z - player.position.z);
  const mv = new THREE.Vector3(S.jx, 0, S.jy).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const moving = mv.lengthSq() > 0.02;
  if (moving) {
    mv.normalize();
    player.position.addScaledVector(mv, 9.6 * dt);
    player.position.x = THREE.MathUtils.clamp(player.position.x, -12.5, 12.5);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -95, 42);
  }
  if (S.locked) {
    const face = Math.atan2(S.locked.m.position.x - player.position.x, S.locked.m.position.z - player.position.z);
    player.rotation.y += Math.atan2(Math.sin(face - player.rotation.y), Math.cos(face - player.rotation.y)) * Math.min(1, dt * 8);
  } else if (moving) {
    const face = Math.atan2(mv.x, mv.z);
    player.rotation.y += Math.atan2(Math.sin(face - player.rotation.y), Math.cos(face - player.rotation.y)) * Math.min(1, dt * 9);
  }
  playerRig.update(dt, { speed: moving ? 9.6 : 0 });

  /* firing */
  fireCool -= dt;
  if (S.weaponT > 0) { S.weaponT -= dt; if (S.weaponT <= 0) { S.weapon = 0; hud(); } }
  if (S.fire && fireCool <= 0) { playerShoot(); fireCool = WEAPONS[S.weapon].cool; }

  /* player bullets */
  for (let i = pbullets.length - 1; i >= 0; i--) {
    const b = pbullets[i];
    b.m.position.addScaledVector(b.v, dt); b.life -= dt;
    let hit = false;
    for (const e of enemies) {
      if (e.dead) continue;
      const r = e.isBoss ? 4.2 : 1.5;
      if (b.m.position.distanceTo(tmp.copy(e.m.position).add(new THREE.Vector3(0, e.k.y || 1.6, 0))) < r) {
        damageEnemy(e, b.dmg, b.m.position.clone()); hit = true; break;
      }
    }
    if (hit || b.life <= 0) { scene.remove(b.m); pbullets.splice(i, 1); }
  }

  /* enemies */
  for (const e of enemies) {
    if (e.dead) {
      e.deadT += dt; e.rig.update(dt, {});
      if (e.deadT > 0.85) { scene.remove(e.m); e.deadT = -99; }
      continue;
    }
    const toP = tmp.copy(player.position).sub(e.m.position); toP.y = 0;
    const dist = toP.length();
    let spd = 0;
    if (dist > e.k.keep) {
      toP.normalize();
      e.m.position.addScaledVector(toP, e.spd * dt);
      spd = e.spd;
    }
    e.m.rotation.y = Math.atan2(player.position.x - e.m.position.x, player.position.z - e.m.position.z);
    e.rig.update(dt, { speed: spd });
    e.cool -= dt;
    if (e.cool <= 0 && dist < e.k.range) {
      if (e.k.melee) {
        if (dist < 3.6) { hurtPlayer(e.dmg, e.m.position.clone().add(new THREE.Vector3(0, 1.2, 0))); e.rig.attack(); }
        e.cool = e.k.cool[0] + Math.random() * (e.k.cool[1] - e.k.cool[0]);
      } else if (e.isBoss) {
        bossShoot(e); e.cool = 1.9 + Math.random() * 1.1;
      } else {
        enemyShoot(e); e.cool = e.k.cool[0] + Math.random() * (e.k.cool[1] - e.k.cool[0]);
      }
    }
  }
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].deadT === -99) enemies.splice(i, 1);

  /* enemy bullets */
  for (let i = ebullets.length - 1; i >= 0; i--) {
    const b = ebullets[i];
    b.m.position.addScaledVector(b.v, dt); b.life -= dt;
    if (b.m.position.distanceTo(tmp.copy(player.position).add(new THREE.Vector3(0, 2.2, 0))) < 1.55) {
      hurtPlayer(b.dmg, b.m.position.clone());
      if (b.rocket) explosion(b.m.position.clone(), false);
      else burst(b.m.position.clone(), 6, MAT_RED, 4.5);
      scene.remove(b.m); ebullets.splice(i, 1);
    } else if (b.life <= 0) { scene.remove(b.m); ebullets.splice(i, 1); }
  }

  /* pickups */
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.t += dt; p.life -= dt;
    p.m.rotation.y += dt * 2.2; p.m.position.y = 1.1 + Math.sin(p.t * 2.4) * 0.16;
    if (p.m.position.distanceTo(tmp.copy(player.position).add(new THREE.Vector3(0, 1.6, 0))) < 2.6) {
      if (p.type === 'hp') S.hp = Math.min(S.maxHp, S.hp + 30);
      else { S.weapon = 1 + Math.floor(Math.random() * 2); S.weaponT = 22; }
      audio.pickup(); hud();
      scene.remove(p.m); pickups.splice(i, 1); continue;
    }
    if (p.life <= 0) { scene.remove(p.m); pickups.splice(i, 1); }
  }

  /* particles */
  for (let i = fx.length - 1; i >= 0; i--) {
    const p = fx[i]; p.life -= dt;
    if (p.light) p.m.intensity = Math.max(0, p.light * (p.life / 0.45));
    else if (p.flash) { const k = 1 + (1 - p.life / 0.4) * p.grow; p.m.scale.setScalar(p.base * k); p.m.material.opacity = Math.max(0, p.life / 0.4) * 0.85; }
    else { p.m.position.addScaledVector(p.v, dt); p.v.y -= (p.g || 9) * dt; }
    if (p.life <= 0) { scene.remove(p.m); fx.splice(i, 1); }
  }

  /* waves */
  const alive = enemies.some(e => !e.dead);
  if (!alive) {
    if (!pendingWave) { pendingWave = true; waveTimer = S.wave % 5 === 0 ? 3.4 : 2.2; }
    waveTimer -= dt;
    if (waveTimer <= 0) { pendingWave = false; nextWave(); }
  } else pendingWave = false;

  /* camera */
  const aspect = innerWidth / innerHeight;
  const camDist = aspect < 1.9 ? 7.8 : 9.2, camUp = aspect < 1.9 ? 4.9 : 5.6;
  const back = new THREE.Vector3(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y)).multiplyScalar(-camDist);
  const want = player.position.clone().add(back).add(new THREE.Vector3(0, camUp, 0));
  if (!camInit) { camera.position.copy(want); camInit = true; } else camera.position.lerp(want, Math.min(1, dt * 5.5));
  if (S.shake > 0) {
    S.shake = Math.max(0, S.shake - dt * 1.6);
    camera.position.x += (Math.random() - 0.5) * S.shake;
    camera.position.y += (Math.random() - 0.5) * S.shake * 0.7;
  }
  camera.lookAt(player.position.x, player.position.y + 2.7, player.position.z);
  playerLight.position.copy(player.position).add(new THREE.Vector3(0, 3, -1.5));

  /* lock ring */
  const lm = $('lock');
  if (S.locked && !S.locked.dead) {
    const p = S.locked.m.position.clone().add(new THREE.Vector3(0, (S.locked.k.y || 1.6) + 2.2, 0)).project(camera);
    if (p.z < 1) {
      lm.style.display = 'block';
      lm.style.left = ((p.x * 0.5 + 0.5) * innerWidth) + 'px';
      lm.style.top = ((-p.y * 0.5 + 0.5) * innerHeight) + 'px';
    } else lm.style.display = 'none';
  } else lm.style.display = 'none';

  hud();
}

/* ---------- loop ---------- */
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  step(dt);
  renderer.render(scene, camera);
  if (!window.__ready) { window.__ready = true; document.title = 'ready'; }
}

/* ---------- UI wiring ---------- */
$('play').addEventListener('click', startGame);
$('again').addEventListener('click', startGame);
$('resume').addEventListener('click', togglePause);
$('pauseBtn').addEventListener('click', togglePause);
$('quit').addEventListener('click', () => { $('pause').classList.remove('show'); S.phase = 'menu'; resetGame(); $('menu').classList.add('show'); });
$('menuSettings').addEventListener('click', () => { $('menu').classList.remove('show'); $('settings').classList.add('show'); });
$('pauseSettings').addEventListener('click', () => { $('pause').classList.remove('show'); $('settings').classList.add('show'); });
$('closeSettings').addEventListener('click', () => {
  $('settings').classList.remove('show');
  $('menu').classList.add('show');
  if (S.phase === 'pause') $('pause').classList.add('show');
});
$('menuFull').addEventListener('click', () => {
  audio.init();
  if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
});
document.querySelectorAll('#qrow .opt').forEach(b => b.addEventListener('click', () => {
  S.quality = b.dataset.q; store.set('q', S.quality); applyQuality(); audio.ui();
}));
document.querySelectorAll('#srow .opt').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.s === 'sfx') { S.sfx = !S.sfx; store.set('sfx', S.sfx); audio.setOn(S.sfx); }
  else { S.music = !S.music; store.set('music', S.music); audio.setMusic(S.music); }
  audio.ui(); syncSettings();
}));
function syncSettings() {
  document.querySelectorAll('#qrow .opt').forEach(b => b.classList.toggle('on', b.dataset.q === S.quality));
  document.querySelectorAll('#srow .opt').forEach(b => b.classList.toggle('on', b.dataset.s === 'sfx' ? S.sfx : S.music));
}
syncSettings();
audio.setOn(S.sfx); audio.musicOn = S.music;

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && S.phase === 'play') togglePause(); });

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

/* screenshot / demo mode */
if (SHOT) {
  resetGame();
  S.phase = 'play';
  ['menu', 'settings', 'pause', 'over'].forEach(id => $(id).classList.remove('show'));
  if (SHOT === 'menu') { S.phase = 'menu'; $('menu').classList.add('show'); }
  else if (SHOT === 'boss') { S.wave = 4; nextWave(); }
  else if (SHOT === 'wave') { S.wave = 2; nextWave(); S.wave = 3; }
  else if (SHOT === 'over') { S.wave = 4; S.kills = 17; S.score = 2140; gameOver(); }
  const steps = Number(P.get('steps') || 150);
  if (SHOT !== 'menu') { S.fire = true; for (let i = 0; i < steps; i++) step(0.033); }
  hud();
}

tick();
