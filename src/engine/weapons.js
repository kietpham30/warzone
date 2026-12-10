import * as THREE from 'three';
import { deg } from '../util.js';

/**
 * Thông số vũ khí được cân bằng theo cảm giác FPS thực tế:
 * độ giật (radian), độ tản (radian), nhịp bắn (phát/phút), thời gian nạp (giây).
 */
export const WEAPONS = [
  {
    id: 'pistol',
    slot: 1,
    name: 'M9 SIDEARM',
    short: 'M9',
    damage: 27,
    pellets: 1,
    rpm: 360,
    magSize: 15,
    reserveAmmo: 90,
    reloadTime: 1.6,
    spread: 0.0095,
    adsSpread: 0.0022,
    moveSpread: 0.026,
    recoil: 0.015,
    recoilYaw: 0.006,
    adsFov: 62,
    auto: false,
    headshotMult: 2.4,
    tracer: 0xffd27a,
    sound: { tone: 210, noise: 0.13, gain: 0.5, crack: 0.5 },
    model: { len: 0.42, w: 0.052, h: 0.1, color: 0x2a3038, accent: 0x8f9aa4, mag: 'pistol', scope: false, stock: false, wood: false },
  },
  {
    id: 'smg',
    slot: 2,
    name: 'VIPER SMG',
    short: 'SMG',
    damage: 17,
    pellets: 1,
    rpm: 920,
    magSize: 32,
    reserveAmmo: 160,
    reloadTime: 2.0,
    spread: 0.014,
    adsSpread: 0.005,
    moveSpread: 0.032,
    recoil: 0.008,
    recoilYaw: 0.0045,
    adsFov: 60,
    auto: true,
    headshotMult: 2.1,
    tracer: 0xffe08a,
    sound: { tone: 260, noise: 0.1, gain: 0.42, crack: 0.55 },
    model: { len: 0.62, w: 0.062, h: 0.12, color: 0x262c33, accent: 0x3f9c7a, mag: 'smg', scope: false, stock: true, wood: false },
  },
  {
    id: 'rifle',
    slot: 3,
    name: 'AK-47 RIFLE',
    short: 'AK',
    damage: 31,
    pellets: 1,
    rpm: 600,
    magSize: 30,
    reserveAmmo: 150,
    reloadTime: 2.35,
    spread: 0.011,
    adsSpread: 0.0028,
    moveSpread: 0.03,
    recoil: 0.021,
    recoilYaw: 0.0085,
    adsFov: 55,
    auto: true,
    headshotMult: 2.5,
    tracer: 0xffb347,
    sound: { tone: 170, noise: 0.17, gain: 0.62, crack: 0.8 },
    model: { len: 0.95, w: 0.066, h: 0.13, color: 0x241f1b, accent: 0x7a5230, mag: 'rifle', scope: false, stock: true, wood: true },
  },
  {
    id: 'shotgun',
    slot: 4,
    name: 'BREACHER 12',
    short: 'SG',
    damage: 12,
    pellets: 8,
    rpm: 78,
    magSize: 6,
    reserveAmmo: 36,
    reloadTime: 2.9,
    spread: 0.062,
    adsSpread: 0.045,
    moveSpread: 0.07,
    recoil: 0.052,
    recoilYaw: 0.02,
    adsFov: 68,
    auto: false,
    headshotMult: 1.6,
    falloffStart: 8,
    falloffEnd: 26,
    tracer: 0xffc46b,
    sound: { tone: 120, noise: 0.3, gain: 0.85, crack: 0.35 },
    model: { len: 0.88, w: 0.075, h: 0.135, color: 0x2b2622, accent: 0xb45a2a, mag: 'none', scope: false, stock: true, wood: true },
  },
  {
    id: 'sniper',
    slot: 5,
    name: 'LONGSHOT .338',
    short: 'SNP',
    damage: 118,
    pellets: 1,
    rpm: 48,
    magSize: 5,
    reserveAmmo: 25,
    reloadTime: 3.1,
    spread: 0.02,
    adsSpread: 0.0004,
    moveSpread: 0.055,
    recoil: 0.065,
    recoilYaw: 0.02,
    adsFov: 17,
    auto: false,
    scope: true,
    headshotMult: 2.0,
    tracer: 0xbfe3ff,
    sound: { tone: 95, noise: 0.34, gain: 0.95, crack: 1 },
    model: { len: 1.12, w: 0.06, h: 0.12, color: 0x1f2a26, accent: 0x4f7f6b, mag: 'sniper', scope: true, stock: true, wood: false },
  },
  {
    id: 'lmg',
    slot: 6,
    name: 'M249 LMG',
    short: 'LMG',
    damage: 24,
    pellets: 1,
    rpm: 780,
    magSize: 100,
    reserveAmmo: 200,
    reloadTime: 5.2,
    spread: 0.021,
    adsSpread: 0.007,
    moveSpread: 0.038,
    recoil: 0.013,
    recoilYaw: 0.007,
    adsFov: 58,
    auto: true,
    headshotMult: 2.0,
    tracer: 0xffd27a,
    sound: { tone: 150, noise: 0.16, gain: 0.55, crack: 0.7 },
    model: { len: 1.05, w: 0.08, h: 0.15, color: 0x2c312c, accent: 0x5b6b4f, mag: 'lmg', scope: false, stock: true, wood: false },
  },
  {
    id: 'launcher',
    slot: 7,
    name: 'GL-40 LAUNCHER',
    short: 'GL',
    damage: 30,
    pellets: 1,
    rpm: 55,
    magSize: 4,
    reserveAmmo: 12,
    reloadTime: 3.4,
    spread: 0.012,
    adsSpread: 0.005,
    moveSpread: 0.02,
    recoil: 0.05,
    recoilYaw: 0.015,
    adsFov: 65,
    auto: false,
    projectile: true,
    blastRadius: 7,
    blastDamage: 95,
    headshotMult: 1,
    tracer: 0xff8a5c,
    sound: { tone: 110, noise: 0.25, gain: 0.8, crack: 0.4 },
    model: { len: 0.72, w: 0.09, h: 0.17, color: 0x2f3830, accent: 0xd08a2e, mag: 'none', scope: false, stock: true, wood: false, drum: true },
  },
];

export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

const MAT_CACHE = new Map();
function mat(color, metalness = 0.6, roughness = 0.5) {
  const key = `${color}-${metalness}-${roughness}`;
  if (!MAT_CACHE.has(key)) {
    MAT_CACHE.set(
      key,
      new THREE.MeshStandardMaterial({ color, metalness, roughness }),
    );
  }
  return MAT_CACHE.get(key);
}

function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  return m;
}

/** Dựng súng góc nhìn thứ nhất từ hộp và trụ — đủ chi tiết để nhận diện từng loại. */
export function buildGunModel(def) {
  const g = new THREE.Group();
  const s = def.model;
  const bodyLen = s.len * 0.55;
  const bodyZ = -bodyLen * 0.5 - 0.04;

  const receiver = box(s.w, s.h, bodyLen, s.color, 0, 0, bodyZ);
  g.add(receiver);

  const topRail = box(s.w * 0.55, 0.014, bodyLen * 0.9, 0x111417, 0, s.h / 2 + 0.006, bodyZ);
  g.add(topRail);

  const barrelLen = s.len * 0.48;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, barrelLen, 10),
    mat(s.accent, 0.85, 0.35),
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, s.h * 0.16, bodyZ - bodyLen / 2 - barrelLen / 2 + 0.02);
  g.add(barrel);

  // Lòng bàn tay / báng súng
  if (s.stock) {
    g.add(box(s.w * 0.8, s.h * 0.85, s.len * 0.22, s.wood ? 0x6b4a2f : s.color, 0, -0.02, bodyLen * 0.55));
  }

  if (s.mag === 'pistol') {
    g.add(box(0.028, 0.1, 0.036, 0x171a1d, 0, -0.085, bodyZ + 0.02));
  } else if (s.mag === 'smg') {
    g.add(box(0.034, 0.16, 0.05, 0x1b1f23, 0, -0.12, bodyZ + 0.03));
  } else if (s.mag === 'rifle') {
    const m = box(0.04, 0.19, 0.075, 0x2a2320, 0, -0.14, bodyZ + 0.04);
    m.rotation.x = 0.18;
    g.add(m);
  } else if (s.mag === 'sniper') {
    g.add(box(0.032, 0.09, 0.05, 0x171c1a, 0, -0.095, bodyZ + 0.05));
  } else if (s.mag === 'lmg') {
    g.add(box(0.075, 0.115, 0.1, 0x232a23, 0, -0.11, bodyZ + 0.04));
  }

  // Ống phóng lựu
  if (s.drum) {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.06, 14),
      mat(0x3a4438, 0.5, 0.6),
    );
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, -0.02, bodyZ + 0.02);
    g.add(drum);
  }

  // Tay cầm
  const grip = box(0.034, 0.1, 0.045, 0x14171a, 0, -0.075, bodyZ + 0.15);
  grip.rotation.x = -0.3;
  g.add(grip);

  if (def.id !== 'pistol') {
    g.add(box(0.045, 0.04, 0.06, 0x14171a, 0, -0.055, bodyZ - bodyLen * 0.28));
  }

  // Kính ngắm
  if (s.scope) {
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, s.len * 0.42, 12),
      mat(0x0e1412, 0.8, 0.3),
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, s.h / 2 + 0.075, bodyZ + 0.03);
    g.add(scope);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.024, 14),
      new THREE.MeshBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: 0.55 }),
    );
    lens.position.set(0, s.h / 2 + 0.075, bodyZ + 0.03 - s.len * 0.21 - 0.001);
    lens.rotation.y = Math.PI;
    g.add(lens);
  } else if (def.id !== 'launcher') {
    g.add(box(0.018, 0.022, 0.05, 0x111417, 0, s.h / 2 + 0.03, bodyZ + 0.08));
  }

  // Bàn tay găng chiến thuật
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2c2a26, roughness: 0.9 });
  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.09), gloveMat);
  handR.position.set(0.005, -0.085, bodyZ + 0.16);
  handR.rotation.x = -0.25;
  g.add(handR);

  if (def.id !== 'pistol') {
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), gloveMat);
    handL.position.set(0, -0.075, bodyZ - bodyLen * 0.32);
    handL.rotation.x = 0.15;
    g.add(handL);
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, s.h * 0.16, bodyZ - bodyLen / 2 - barrelLen + 0.02);
  g.add(muzzle);

  return { group: g, muzzle };
}

export const HIP_POS = new THREE.Vector3(0.27, -0.235, -0.48);
export const ADS_POS = new THREE.Vector3(0, -0.105, -0.36);

export function adsOffsetFor(def) {
  if (def.scope) return new THREE.Vector3(0, -0.075, -0.3);
  return ADS_POS.clone();
}

export const RECOIL_DEG = deg(1);
