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

export const ATTACHMENTS = {
  optic: {
    label: 'Ống ngắm',
    options: [
      { id: 'default', name: 'Mặc định' },
      { id: 'iron', name: 'Thước sắt' },
      { id: 'reddot', name: 'Red Dot' },
      { id: 'scope', name: 'Kính ngắm' },
    ],
  },
  muzzle: {
    label: 'Đầu nòng',
    options: [
      { id: 'none', name: 'Không' },
      { id: 'suppressor', name: 'Giảm thanh' },
      { id: 'compensator', name: 'Bù giật' },
    ],
  },
  grip: {
    label: 'Tay nắm',
    options: [
      { id: 'none', name: 'Không' },
      { id: 'vertical', name: 'Thẳng đứng' },
      { id: 'angled', name: 'Nghiêng' },
    ],
  },
  mag: {
    label: 'Băng đạn',
    options: [
      { id: 'standard', name: 'Tiêu chuẩn' },
      { id: 'extended', name: 'Mở rộng +40%' },
      { id: 'fast', name: 'Nạp nhanh' },
    ],
  },
  skin: {
    label: 'Lớp sơn',
    options: [
      { id: 'standard', name: 'Nguyên bản' },
      { id: 'woodland', name: 'Rừng' },
      { id: 'desert', name: 'Sa mạc' },
      { id: 'night', name: 'Đêm' },
      { id: 'neon', name: 'Neon' },
    ],
  },
  charm: {
    label: 'Móc treo',
    options: [
      { id: 'none', name: 'Không' },
      { id: 'bullet', name: 'Đạn đồng' },
      { id: 'star', name: 'Ngôi sao' },
    ],
  },
};

export const DEFAULT_LOADOUT = {
  optic: 'default',
  muzzle: 'none',
  grip: 'none',
  mag: 'standard',
  skin: 'standard',
  charm: 'none',
};

const SKINS = {
  standard: null,
  woodland: { body: 0x36422f, accent: 0x6f8a4f, wood: 0x5a3d24 },
  desert: { body: 0x8b7a5b, accent: 0xc9a86b, wood: 0x7c5a33 },
  night: { body: 0x141a20, accent: 0x3f5666, wood: 0x241b16 },
  neon: { body: 0x241f33, accent: 0x8b5cff, wood: 0x3a2b4f },
};

export function resolveOptic(def, loadout = {}) {
  const choice = loadout.optic || 'default';
  if (choice !== 'default') return choice;
  if (def.model.scope) return 'scope';
  if (def.id === 'rifle' || def.id === 'smg' || def.id === 'lmg') return 'reddot';
  return 'iron';
}

/** Thông số sau khi gắn phụ kiện; không sửa def gốc. */
export function computeWeaponStats(def, loadout = {}) {
  const lo = { ...DEFAULT_LOADOUT, ...loadout };
  const optic = resolveOptic(def, lo);
  const stats = { ...def, optic, suppressed: lo.muzzle === 'suppressor' };
  if (optic === 'scope') {
    stats.scope = true;
    stats.adsFov = def.id === 'sniper' ? def.adsFov : Math.max(22, Math.min(def.adsFov, 30));
  } else {
    stats.scope = false;
    if (def.scope) stats.adsFov = optic === 'reddot' ? 58 : 52;
  }
  if (lo.muzzle === 'suppressor') {
    stats.recoil *= 0.82;
    stats.recoilYaw *= 0.82;
    stats.spread *= 0.92;
    stats.adsSpread *= 0.95;
  } else if (lo.muzzle === 'compensator') {
    stats.recoil *= 0.75;
    stats.recoilYaw *= 0.75;
    stats.spread *= 1.05;
    stats.adsSpread *= 1.05;
  }
  if (lo.grip === 'vertical') {
    stats.moveSpread *= 0.8;
    stats.spread *= 0.95;
  } else if (lo.grip === 'angled') {
    stats.recoil *= 0.88;
    stats.recoilYaw *= 0.88;
  }
  if (lo.mag === 'extended') {
    stats.magSize = Math.round(def.magSize * 1.4);
    stats.reloadTime = def.reloadTime * 1.15;
  } else if (lo.mag === 'fast') {
    stats.reloadTime = def.reloadTime * 0.75;
  }
  return stats;
}


const MAT_CACHE = new Map();
function mat(color, metalness = 0.7, roughness = 0.45) {
  const key = `${color}-${metalness}-${roughness}`;
  if (!MAT_CACHE.has(key)) {
    MAT_CACHE.set(
      key,
      new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 1.25 }),
    );
  }
  return MAT_CACHE.get(key);
}

function box(parent, w, h, d, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

function cyl(parent, rTop, rBottom, h, material, x = 0, y = 0, z = 0, axis = 'z', seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  else if (axis === 'x') m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/**
 * Dựng súng góc nhìn thứ nhất với thân máy, ốp tay, báng, ống ngắm và
 * chi tiết nhỏ (ray, cửa thoát vỏ, cò, tay cầm găng). Mỗi loại có bố cục
 * riêng để nhận diện ngay từ góc nhìn thứ nhất.
 */
export function buildGunModel(def, loadout = {}) {
  const g = new THREE.Group();
  const s = def.model;
  const id = def.id;
  const lo = { ...DEFAULT_LOADOUT, ...loadout };
  const optic = resolveOptic(def, lo);
  const skin = SKINS[lo.skin] || null;
  const bodyLen = s.len * 0.55;
  const bodyZ = -bodyLen * 0.5 - 0.04;
  const frontZ = bodyZ - bodyLen / 2;
  const barrelLen = s.len * 0.46;
  const brakeLen = id === 'pistol' ? 0 : 0.055;
  const muzzleZ = frontZ - barrelLen - brakeLen - 0.012;

  const metal = mat(skin ? skin.body : s.color, 0.84, 0.36);
  const accentMetal = mat(skin ? skin.accent : s.accent, 0.9, 0.3);
  const darkSteel = mat(0x16191c, 0.88, 0.4);
  const poly = mat(0x191d20, 0.12, 0.8);
  const woodMat = mat(skin ? skin.wood : 0x6b4527, 0.03, 0.62);
  const glove = mat(0x2d2b27, 0.02, 0.92);

  // Thân máy hai tầng
  box(g, s.w, s.h * 0.68, bodyLen, metal, 0, -s.h * 0.16, bodyZ);
  const upper = box(g, s.w * 0.95, s.h * 0.56, bodyLen * 0.97, metal, 0, s.h * 0.15, bodyZ);

  // Ray trên nắp máy
  const railY = s.h / 2 + 0.008;
  box(g, s.w * 0.52, 0.012, bodyLen * 0.86, darkSteel, 0, railY, bodyZ);
  for (let i = 0; i < 7; i++) {
    const z = bodyZ - bodyLen * 0.38 + (i / 6) * bodyLen * 0.76;
    box(g, s.w * 0.56, 0.009, 0.016, darkSteel, 0, railY + 0.011, z);
  }

  // Nòng + đầu nòng
  const barrelR = id === 'sniper' ? 0.0145 : id === 'lmg' ? 0.016 : 0.012;
  cyl(g, barrelR, barrelR, barrelLen, accentMetal, 0, s.h * 0.1, frontZ - barrelLen / 2);
  if (brakeLen > 0) {
    cyl(g, barrelR * 1.62, barrelR * 1.62, brakeLen, darkSteel, 0, s.h * 0.1, frontZ - barrelLen - brakeLen / 2);
    cyl(g, barrelR * 1.78, barrelR * 1.78, 0.012, accentMetal, 0, s.h * 0.1, frontZ - barrelLen - brakeLen + 0.01);
  }

  // Đầu nòng: giảm thanh hoặc bù giật
  if (lo.muzzle === 'suppressor') {
    const supLen = id === 'pistol' ? 0.13 : 0.17;
    cyl(g, barrelR * 2.0, barrelR * 2.0, supLen, darkSteel, 0, s.h * 0.1, frontZ - barrelLen - supLen / 2, 'z', 14);
    cyl(g, barrelR * 1.7, barrelR * 1.7, 0.018, accentMetal, 0, s.h * 0.1, frontZ - barrelLen - supLen + 0.01, 'z', 12);
    for (let i = 0; i < 3; i++) {
      cyl(g, barrelR * 1.55, barrelR * 1.55, 0.008, darkSteel, 0, s.h * 0.1, frontZ - barrelLen - supLen * 0.28 - i * 0.035, 'z', 12);
    }
  } else if (lo.muzzle === 'compensator' && id !== 'pistol') {
    const compLen = 0.09;
    cyl(g, barrelR * 1.6, barrelR * 1.75, compLen, darkSteel, 0, s.h * 0.1, frontZ - barrelLen - compLen / 2, 'z', 12);
    for (let i = 0; i < 3; i++) {
      box(g, barrelR * 2.4, 0.008, 0.014, accentMetal, 0, s.h * 0.1 + barrelR * 1.5, frontZ - barrelLen - 0.02 - i * 0.026);
    }
  }

  // Ống tiếp đạn của shotgun + khóa gas
  if (id === 'shotgun') {
    cyl(g, 0.014, 0.014, barrelLen * 0.82, darkSteel, 0, -0.014, frontZ - barrelLen * 0.4);
  }
  if (id === 'rifle' || id === 'lmg') {
    box(g, s.w * 0.5, 0.03, 0.05, darkSteel, 0, s.h * 0.1 + 0.028, frontZ - barrelLen * 0.62);
  }

  // Ốp lót tay và ray phụ
  if (id !== 'pistol' && id !== 'launcher') {
    const hgLen = barrelLen * 0.52;
    const hgZ = frontZ - hgLen * 0.42;
    box(g, s.w * 0.8, s.h * 0.46, hgLen, s.wood ? woodMat : poly, 0, s.h * 0.02, hgZ);
    for (let i = 0; i < 3; i++) {
      box(g, s.w * 0.86, 0.012, 0.026, darkSteel, 0, s.h * 0.02 + s.h * 0.235, hgZ - hgLen * 0.32 + i * hgLen * 0.32);
    }
    if (lo.grip === 'vertical') {
      const gz = frontZ - barrelLen * 0.62;
      cyl(g, 0.018, 0.022, 0.1, poly, 0, -s.h * 0.32, gz, 'y', 12);
      box(g, 0.05, 0.014, 0.04, darkSteel, 0, -s.h * 0.32 - 0.052, gz);
    } else if (lo.grip === 'angled') {
      const gz = frontZ - barrelLen * 0.6;
      box(g, 0.028, 0.085, 0.06, poly, 0, -s.h * 0.3, gz, 0.65);
      box(g, 0.034, 0.02, 0.05, darkSteel, 0, -s.h * 0.3 - 0.048, gz + 0.02, 0.65);
    }
  }

  // Báng súng: ống đệm + báng + đệm vai
  if (s.stock) {
    const tubeLen = s.len * 0.12;
    const stockMat = s.wood ? woodMat : poly;
    cyl(g, 0.018, 0.018, tubeLen, darkSteel, 0, s.h * 0.02, bodyZ + bodyLen / 2 + tubeLen / 2);
    const stockZ = bodyZ + bodyLen / 2 + tubeLen + s.len * 0.075;
    box(g, s.w * 0.82, s.h * 0.92, s.len * 0.17, stockMat, 0, -s.h * 0.06, stockZ);
    box(g, s.w * 0.86, s.h * 0.3, 0.028, darkSteel, 0, -s.h * 0.05, stockZ + s.len * 0.085);
    box(g, s.w * 0.55, 0.03, s.len * 0.05, stockMat, 0, s.h * 0.22, stockZ - s.len * 0.03);
  }

  // Tay cầm, cò và vành bảo vệ cò
  box(g, 0.036, 0.115, 0.055, poly, 0, -s.h * 0.62, bodyZ + bodyLen * 0.3, -0.32);
  box(g, 0.014, 0.028, 0.014, darkSteel, 0, -s.h * 0.54, bodyZ + bodyLen * 0.1);
  box(g, 0.014, 0.012, 0.07, darkSteel, 0, -s.h * 0.62, bodyZ + bodyLen * 0.16);

  // Hộp đạn theo từng loại
  if (s.mag === 'pistol') {
    box(g, 0.03, 0.014, 0.04, darkSteel, 0, -s.h * 0.7 - 0.055, bodyZ + bodyLen * 0.3, -0.32);
  } else if (s.mag === 'smg') {
    box(g, 0.036, 0.16, 0.05, poly, 0, -s.h * 0.55, bodyZ + bodyLen * 0.08);
    box(g, 0.04, 0.012, 0.056, darkSteel, 0, -s.h * 0.55 - 0.078, bodyZ + bodyLen * 0.08);
  } else if (s.mag === 'rifle') {
    box(g, 0.042, 0.11, 0.072, poly, 0, -s.h * 0.55, bodyZ + bodyLen * 0.08, 0.22);
    box(g, 0.04, 0.1, 0.066, poly, 0, -s.h * 0.55 - 0.1, bodyZ + bodyLen * 0.11, 0.45);
  } else if (s.mag === 'sniper') {
    box(g, 0.034, 0.09, 0.052, darkSteel, 0, -s.h * 0.55, bodyZ + bodyLen * 0.08);
    box(g, 0.04, 0.01, 0.06, accentMetal, 0, -s.h * 0.55 - 0.05, bodyZ + bodyLen * 0.08);
  } else if (s.mag === 'lmg') {
    box(g, 0.09, 0.115, 0.125, poly, 0, -s.h * 0.5, bodyZ + bodyLen * 0.02);
    box(g, 0.012, 0.05, 0.1, accentMetal, 0, -s.h * 0.42, bodyZ + bodyLen * 0.12, 0.35);
  }

  // Băng đạn mở rộng / nạp nhanh (chi tiết nhìn thấy)
  if (s.mag !== 'none' && lo.mag === 'extended') {
    const ey = s.mag === 'lmg' ? -s.h * 0.62 : -s.h * 0.68;
    box(g, s.mag === 'lmg' ? 0.1 : 0.048, 0.09, s.mag === 'lmg' ? 0.12 : 0.06, poly, 0, ey, bodyZ + bodyLen * 0.1);
    box(g, s.mag === 'lmg' ? 0.104 : 0.052, 0.012, s.mag === 'lmg' ? 0.124 : 0.064, accentMetal, 0, ey - 0.05, bodyZ + bodyLen * 0.1);
  } else if (s.mag !== 'none' && lo.mag === 'fast') {
    box(g, 0.05, 0.016, 0.062, accentMetal, 0, -s.h * 0.52, bodyZ + bodyLen * 0.1);
  }

  // Móc treo trang trí
  if (lo.charm !== 'none') {
    const cx = s.w / 2 + 0.012;
    const cz = bodyZ + bodyLen * 0.32;
    cyl(g, 0.0025, 0.0025, 0.055, darkSteel, cx, s.h * 0.06, cz, 'y', 6);
    if (lo.charm === 'bullet') {
      const gold = mat(0xd8a94a, 0.9, 0.25);
      cyl(g, 0.009, 0.007, 0.04, gold, cx, s.h * 0.06 - 0.045, cz, 'y', 10);
      cyl(g, 0.005, 0.009, 0.012, gold, cx, s.h * 0.06 - 0.068, cz, 'y', 10);
    } else {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.016),
        new THREE.MeshStandardMaterial({ color: 0xc23a2e, metalness: 0.7, roughness: 0.3 }),
      );
      star.position.set(cx, s.h * 0.06 - 0.055, cz);
      star.rotation.z = Math.PI / 4;
      g.add(star);
    }
  }

  // Cửa thoát vỏ, tay kéo khóa nòng, cần chọn chế độ bắn
  box(g, 0.004, 0.02, 0.06, darkSteel, s.w / 2 + 0.002, s.h * 0.12, bodyZ + bodyLen * 0.12);
  box(g, 0.01, 0.014, 0.05, accentMetal, -s.w / 2 - 0.007, s.h * 0.17, bodyZ + bodyLen * 0.3);
  cyl(g, 0.011, 0.011, 0.012, darkSteel, -s.w / 2 - 0.006, -s.h * 0.12, bodyZ + bodyLen * 0.22, 'x', 10);

  // Ống phóng lựu: nòng dày + ổ đạn
  if (s.drum) {
    cyl(g, 0.046, 0.046, s.len * 0.55, accentMetal, 0, s.h * 0.05, frontZ - s.len * 0.26);
    const drum = cyl(g, 0.055, 0.055, 0.07, poly, 0, -s.h * 0.16, bodyZ + bodyLen * 0.05, 'x', 16);
    drum.rotation.z = Math.PI / 2;
    box(g, 0.032, 0.1, 0.045, poly, 0, -s.h * 0.5, frontZ - bodyLen * 0.3, -0.1);
  }

  // Bipod gập (LMG, sniper)
  if (id === 'lmg' || id === 'sniper') {
    for (const sx of [-1, 1]) {
      box(g, 0.008, 0.008, 0.16, darkSteel, sx * 0.03, -s.h * 0.28, frontZ - barrelLen * 0.38, 0.5);
    }
  }

  // Khóa nòng sniper
  let bolt = null;
  if (id === 'sniper') {
    bolt = cyl(g, 0.008, 0.008, 0.07, darkSteel, s.w / 2 + 0.02, s.h * 0.12, bodyZ + bodyLen * 0.34, 'x', 8);
    cyl(g, 0.012, 0.012, 0.014, accentMetal, s.w / 2 + 0.052, s.h * 0.12, bodyZ + bodyLen * 0.34, 'x', 8);
  }

  // Kính ngắm
  let sightY;
  if (optic === 'scope') {
    sightY = railY + 0.088;
    const scopeLen = s.len * 0.4;
    const scopeZ = bodyZ - s.len * 0.02;
    cyl(g, 0.034, 0.034, scopeLen, darkSteel, 0, sightY, scopeZ, 'z', 18);
    cyl(g, 0.043, 0.035, 0.06, darkSteel, 0, sightY, scopeZ - scopeLen / 2 - 0.02, 'z', 18);
    cyl(g, 0.037, 0.037, 0.05, darkSteel, 0, sightY, scopeZ + scopeLen / 2 + 0.014, 'z', 18);
    box(g, 0.03, 0.045, 0.05, darkSteel, 0, railY + 0.028, scopeZ - 0.07);
    box(g, 0.03, 0.045, 0.05, darkSteel, 0, railY + 0.028, scopeZ + 0.07);
    cyl(g, 0.015, 0.015, 0.032, accentMetal, 0, sightY + 0.04, scopeZ, 'y', 12);
    cyl(g, 0.012, 0.012, 0.028, accentMetal, 0.038, sightY, scopeZ, 'x', 12);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.031, 20),
      new THREE.MeshStandardMaterial({
        color: 0x1a2a33,
        emissive: 0x2a6cff,
        emissiveIntensity: 0.55,
        metalness: 1,
        roughness: 0.05,
      }),
    );
    lens.position.set(0, sightY, scopeZ + scopeLen / 2 + 0.04);
    g.add(lens);
  } else if (optic === 'reddot') {
    // Red dot sight
    sightY = railY + 0.062;
    const dotZ = bodyZ + bodyLen * 0.16;
    box(g, 0.032, 0.024, 0.085, darkSteel, 0, railY + 0.014, dotZ);
    cyl(g, 0.022, 0.022, 0.058, darkSteel, 0, sightY, dotZ, 'z', 16);
    for (const sx of [-1, 1]) {
      box(g, 0.007, 0.05, 0.062, darkSteel, sx * 0.026, sightY, dotZ);
    }
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.019, 16),
      new THREE.MeshStandardMaterial({
        color: 0x0a1410,
        emissive: 0x3dff88,
        emissiveIntensity: 0.8,
        metalness: 1,
        roughness: 0.05,
      }),
    );
    lens.position.set(0, sightY, dotZ + 0.0295);
    g.add(lens);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0035, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    );
    dot.position.set(0, sightY + 0.004, dotZ + 0.02);
    g.add(dot);
  } else {
    // Điểm ruồi / thước ngắm sắt
    sightY = railY + 0.014;
    if (id !== 'launcher') {
      box(g, 0.006, 0.03, 0.008, darkSteel, 0, railY + 0.02, frontZ - barrelLen * 0.92);
      box(g, 0.006, 0.026, 0.008, darkSteel, 0, railY + 0.018, bodyZ + bodyLen * 0.34);
      box(g, 0.022, 0.006, 0.008, darkSteel, 0, railY + 0.028, bodyZ + bodyLen * 0.34);
    }
    if (id === 'pistol') {
      for (let i = 0; i < 4; i++) {
        box(g, 0.002, 0.03, 0.008, darkSteel, s.w / 2 + 0.001, -s.h * 0.02, bodyZ + bodyLen * 0.18 + i * 0.028);
      }
    }
  }

  // Găng tay chiến thuật: tay phải ở cò, tay trái đỡ ốp lót
  const handR = box(g, 0.048, 0.062, 0.078, glove, 0.004, -s.h * 0.6, bodyZ + bodyLen * 0.32, -0.3);
  for (let i = 0; i < 3; i++) {
    box(g, 0.05, 0.013, 0.02, glove, 0.004, handR.position.y + 0.012 - i * 0.016, handR.position.z - 0.035, -0.2);
  }
  box(g, 0.012, 0.035, 0.02, glove, 0.03, handR.position.y + 0.02, handR.position.z + 0.01, 0.2);
  if (id !== 'pistol') {
    box(g, 0.046, 0.05, 0.075, glove, 0, -s.h * 0.26, frontZ - barrelLen * 0.36, 0.18);
    box(g, 0.012, 0.03, 0.028, glove, 0.028, -s.h * 0.2, frontZ - barrelLen * 0.36, 0.1);
  }

  // Thanh ray phía sau (che bớt khoảng trống giữa báng và thân)
  if (s.stock) {
    box(g, 0.02, 0.02, s.len * 0.1, darkSteel, 0, -s.h * 0.28, bodyZ + bodyLen * 0.48);
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, s.h * 0.1, muzzleZ);
  g.add(muzzle);

  const parts = {};
  if (id === 'pistol') {
    parts.slide = { mesh: upper, baseZ: upper.position.z, travel: 0.04 };
  }
  if (bolt) parts.bolt = { mesh: bolt, baseZ: bolt.position.z, travel: 0.028 };

  const ads = new THREE.Vector3(0, -sightY, optic === 'scope' ? -0.3 : -0.35);
  return { group: g, muzzle, ads, parts };
}

export const HIP_POS = new THREE.Vector3(0.27, -0.235, -0.48);
export const ADS_POS = new THREE.Vector3(0, -0.11, -0.35);

export const RECOIL_DEG = deg(1);
