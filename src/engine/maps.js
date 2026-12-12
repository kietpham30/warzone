import * as THREE from 'three';
import { rand } from '../util.js';

/**
 * Thông tin hiển thị + không khí từng bản đồ.
 * Toàn bộ map nằm trong sân 92x92 với tường ngoài, spawn cách xa nhau và
 * điểm tuần tra rải khắp các tuyến chính để bot không dồn một chỗ.
 */
export const MAPS = {
  industrial: {
    id: 'industrial',
    name: 'TỔ HỢP CÔNG NGHIỆP',
    tag: 'Industrial Complex',
    desc: 'Kho hàng, container và giàn thép. Giao tranh tầm trung, nhiều vật che và lối vòng.',
    fog: { color: 0x101820, density: 0.0072 },
    sky: { top: 0x0a1826, bottom: 0x3a2316 },
    sun: { color: 0xffd2a1, intensity: 2.4, pos: [38, 52, -26] },
    hemi: { sky: 0x7fa2c4, ground: 0x2b1c12, intensity: 0.85 },
    fill: { color: 0x5d7fa8, intensity: 0.5, pos: [-30, 24, 30] },
    dust: 0x9fb4c4,
    accent: '#ff8a3c',
    stats: 'Tầm trung · Container · Giàn thép',
  },
  desert: {
    id: 'desert',
    name: 'CĂN CỨ SA MẠC',
    tag: 'Desert Military Base',
    desc: 'Doanh trại, tháp canh và sân rộng. Giao tranh tầm xa, ít vật che — cẩn thận bị tỉa.',
    fog: { color: 0xd8bb8c, density: 0.0042 },
    sky: { top: 0x5186b6, bottom: 0xf0c27e },
    sun: { color: 0xffe3b3, intensity: 2.9, pos: [34, 46, 20] },
    hemi: { sky: 0xc0d9ee, ground: 0x8a6b42, intensity: 0.9 },
    fill: { color: 0x8faccc, intensity: 0.35, pos: [-28, 20, -24] },
    dust: 0xd9c8a5,
    accent: '#ffcf6b',
    stats: 'Tầm xa · Tháp canh · Sân mở',
  },
  urban: {
    id: 'urban',
    name: 'CHIẾN KHU ĐÔ THỊ',
    tag: 'Urban Warzone',
    desc: 'Phố, hẻm và nhà có mái. Nhiều lối vòng, nhà 2 tầng có cầu thang lên mái để bắn tỉa.',
    fog: { color: 0x151d26, density: 0.0078 },
    sky: { top: 0x152238, bottom: 0x3a2a2c },
    sun: { color: 0xc4d6ee, intensity: 1.9, pos: [-26, 40, 24] },
    hemi: { sky: 0x6286b0, ground: 0x1c1614, intensity: 0.7 },
    fill: { color: 0x8a6a4c, intensity: 0.4, pos: [30, 18, -30] },
    dust: 0xa8b4c0,
    accent: '#7fb4ff',
    stats: 'Đô thị · Mái nhà · Hẻm hẹp',
  },
  harbor: {
    id: 'harbor',
    name: 'CẢNG BIỂN',
    tag: 'Harbor Terminal',
    desc: 'Bến cảng rộng 140m: kho hàng kín cho điểm bom A, bãi container cho điểm bom B. Nhiều tuyến chính và hẻm giữa các container.',
    half: 70,
    fog: { color: 0x0a1720, density: 0.0046 },
    sky: { top: 0x081826, bottom: 0x4a2e20 },
    sun: { color: 0xffd0a0, intensity: 2.5, pos: [58, 74, -42] },
    hemi: { sky: 0x7fa2c4, ground: 0x1f2a2e, intensity: 0.85 },
    fill: { color: 0x69b7d8, intensity: 0.5, pos: [-50, 28, 46] },
    dust: 0x9fc0cf,
    accent: '#4fd2ff',
    stats: 'Rộng 140m · 2 điểm bom · Kho + bãi container',
  },
  fortress: {
    id: 'fortress',
    name: 'PHÁO ĐÀI CỔ',
    tag: 'Ancient Fortress',
    desc: 'Pháo đài đá rộng 140m: sân trong là điểm bom A, hầm chỉ huy là điểm bom B. Tường thành, tháp và hành lang tạo nhiều hướng tấn công.',
    half: 70,
    fog: { color: 0x1a1410, density: 0.005 },
    sky: { top: 0x1b2238, bottom: 0x6a3c22 },
    sun: { color: 0xffc58a, intensity: 2.3, pos: [-52, 64, 38] },
    hemi: { sky: 0x9db0cc, ground: 0x3a2a1c, intensity: 0.8 },
    fill: { color: 0xb08a5c, intensity: 0.45, pos: [44, 26, -48] },
    dust: 0xd0b590,
    accent: '#ffb347',
    stats: 'Rộng 140m · 2 điểm bom · Sân + hầm',
  },
};

export const MAP_IDS = ['industrial', 'desert', 'urban', 'harbor', 'fortress'];

const V = (x, z, yaw = 0) => ({ pos: new THREE.Vector3(x, 0.1, z), yaw });

export function buildMap(world) {
  if (world.mapId === 'desert') buildDesert(world);
  else if (world.mapId === 'urban') buildUrban(world);
  else if (world.mapId === 'harbor') buildHarbor(world);
  else if (world.mapId === 'fortress') buildFortress(world);
  else buildIndustrial(world);
}

// ---------------------------------------------------------------- industrial

function buildIndustrial(world) {
  // Mặt sàn
  world.addBox(0, -1, 0, 92, 1, 92, 'concrete', { surface: 'concrete' });

  // Tường ngoài
  world.addBox(0, 0, -46, 92, 9, 2, 'concrete');
  world.addBox(0, 0, 46, 92, 9, 2, 'concrete');
  world.addBox(-46, 0, 0, 2, 9, 92, 'concrete');
  world.addBox(46, 0, 0, 2, 9, 92, 'concrete');

  // Dải đèn trang trí trên tường
  for (let x = -36; x <= 36; x += 12) {
    world.addLightStrip(x, 5.4, -44.85, 4.5, 0.14, 0.06, 0xff7a30);
    world.addLightStrip(x, 5.4, 44.85, 4.5, 0.14, 0.06, 0xff7a30);
  }
  for (let z = -36; z <= 36; z += 12) {
    world.addLightStrip(-44.85, 5.4, z, 0.06, 0.14, 4.5, 0x46b2ff);
    world.addLightStrip(44.85, 5.4, z, 0.06, 0.14, 4.5, 0x46b2ff);
  }

  centerPlatform(world);
  catwalk(world);

  // Container & vật cản
  world.addContainer(-27, 0, -8, 'containerA');
  world.addContainer(-27, 2.6, -8, 'containerB');
  world.addContainer(18, 0, -27, 'containerB');
  world.addContainer(26, 0, 14, 'containerC');
  world.addContainer(-11, 0, 33, 'containerA');
  world.addContainer(-30, 0, 24, 'containerC');

  // Tường che thấp
  world.addBox(-15, 0, -20, 11, 3.2, 1.2, 'concrete');
  world.addBox(13, 0, 19, 12, 3.2, 1.2, 'concrete');
  world.addBox(-4, 0, 40, 12, 2.6, 1.2, 'concrete');
  world.addBox(24, 0, -40, 12, 2.6, 1.2, 'concrete');
  world.addBox(-38, 0, -4, 1.2, 2.8, 12, 'concrete');
  world.addBox(38, 0, -18, 1.2, 2.8, 12, 'hazard');
  world.addBox(38, 0, 34, 1.2, 2.8, 10, 'hazard');

  // Rào chắn jersey
  const barrierSpots = [
    [8, 6, 0], [-9, -5, 1], [3, -14, 0], [20, 5, 1], [-20, 15, 0], [10, 30, 1], [-8, 24, 0],
  ];
  for (const [x, z, rot] of barrierSpots) {
    world.addBox(x, 0, z, rot ? 1.1 : 3.4, 1.15, rot ? 3.4 : 1.1, 'hazard', { surface: 'metal' });
  }

  // Thùng gỗ
  const crateClusters = [
    [-6, 10], [7, -8], [-20, -28], [6, 26], [30, -10], [-34, 8], [14, 34], [26, 30],
  ];
  for (const [cx, cz] of crateClusters) {
    const s = rand(1.5, 2.1);
    world.addBox(cx, 0, cz, s, s, s, 'crate', { surface: 'wood' });
    if (Math.random() < 0.7) {
      const s2 = s * 0.8;
      world.addBox(cx + s * 0.55, 0, cz + 0.2, s2, s2, s2, 'crate', { surface: 'wood' });
    }
    if (Math.random() < 0.5) {
      const s3 = s * 0.75;
      world.addBox(cx, s, cz, s3, s3, s3, 'crate', { surface: 'wood' });
    }
  }

  // Thùng phuy
  const barrels = [
    [-3, -6], [9, 3], [-13, 18], [21, 21], [-24, -20], [33, 2], [-33, 30], [16, -18], [-18, 38],
  ];
  barrels.forEach(([x, z], i) => world.addBarrel(x, z, i % 2 ? 0x2f5d7a : 0xb5471f));

  // Chi tiết nhà máy: ống tường, van, dầm trần, biển hiệu
  world.addPipe([[-43, 6.2, -44.4], [43, 6.2, -44.4]], 0.16, 0x6f767c);
  world.addPipe([[-43, 5.85, -44.45], [43, 5.85, -44.45]], 0.09, 0x8a5a2e);
  world.addPipe([[-43, 6.45, 44.4], [43, 6.45, 44.4]], 0.14, 0x2e6a8a);
  world.addPipe([[-44.4, 6.4, -24], [-44.4, 6.4, 24]], 0.13, 0x6f767c);
  world.addPipe([[44.35, 6.1, -24], [44.35, 6.1, 24]], 0.1, 0x8a5a2e);
  world.addValve(-18, 6.2, -44.22, 0);
  world.addValve(20, 6.2, -44.22, 0);
  world.addValve(2, 6.45, 44.22, Math.PI);
  for (const z of [-24, 0, 24]) {
    world.addBox(0, 8.22, z, 88, 0.3, 0.35, 'metal', { collide: false });
  }
  world.addBox(44.25, 5.85, 0, 0.3, 0.14, 48, 'metal', { collide: false });
  world.addSign(0, 3.9, -44.9, 3.6, 1.5, 'SECTOR 7', { fg: '#ffb347' });
  world.addSign(30, 3.9, -44.9, 2.2, 1.2, 'KEEP CLEAR', { fg: '#ffcf6b' });
  world.addSign(0, 3.9, 44.9, 5.2, 1.4, 'CAUTION · FORKLIFTS', { fg: '#ff8a3c', rotY: Math.PI });
  world.addSign(-44.9, 3.9, 30, 2.4, 1.3, 'BAY 2', { fg: '#46b2ff', rotY: Math.PI / 2 });
  world.addHangingLamp(-20, 7.1, -24);
  world.addHangingLamp(20, 7.1, 24);
  world.addHangingLamp(0, 7.1, 0, 0x9fd0ff);

  // Vật tư, lốp xe, điều hòa trên container
  world.addPallet(24, 36, 0.2);
  world.addPallet(-38, 30, -0.15, 1);
  world.addPallet(5, -36, 0.5);
  world.addTires(42, 20, 4);
  world.addTires(-42, -20, 3);
  world.addAC(18, 3.02, -27);
  world.addAC(26, 3.02, 14, Math.PI);
  world.addAC(-27, 5.62, -8);

  world.addBombSite('A', -20, 24, 3.4, 0xffb347);
  world.addBombSite('B', 8, -30, 3.4, 0xffb347);

  world.spawns = [
    V(38, 42, -Math.PI * 0.75),
    V(-38, 38, Math.PI * 0.75),
    V(38, -38, -Math.PI * 0.25),
    V(-38, -38, Math.PI * 0.25),
    V(0, 42.5, Math.PI),
    V(0, -40, 0),
    V(-40, 0, Math.PI / 2),
    V(40, 0, -Math.PI / 2),
    V(22, 40, Math.PI * 0.8),
    V(-22, -40, -Math.PI * 0.2),
  ];

  world.patrol = [
    [18, 18], [-18, 18], [18, -18], [-18, -18],
    [0, 22], [0, -24], [26, 0], [-26, 0],
    [34, 34], [-34, 34], [34, -34], [-34, -34],
    [12, 36], [-12, -34], [30, 26], [-30, -32],
  ].map(([x, z]) => new THREE.Vector3(x, 0.1, z));

  world.addPointLight([0, 6.5, 0], 0xff8a3c, 45, 26);
  world.addPointLight([33, 7.5, -8], 0x4db2ff, 30, 22);
  world.addPointLight([-25, 6.5, 18], 0xff6b2b, 28, 20);
}

function centerPlatform(world) {
  for (const [px, pz] of [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]]) {
    world.addBox(px, 0, pz, 1, 3.3, 1, 'metal', { surface: 'metal' });
  }
  world.addBox(0, 3.1, 0, 14, 0.4, 14, 'metal', { surface: 'metal' });

  world.addBox(-4.5, 3.5, -6.9, 5, 1, 0.16, 'hazard');
  world.addBox(4.5, 3.5, -6.9, 5, 1, 0.16, 'hazard');
  world.addBox(6.9, 3.5, 0, 0.16, 1, 13.6, 'hazard');
  world.addBox(-6.9, 3.5, -4.5, 0.16, 1, 4.8, 'hazard');
  world.addBox(-6.9, 3.5, 4.5, 0.16, 1, 4.8, 'hazard');

  for (let i = 0; i < 7; i++) {
    const h = (i + 1) * 0.5;
    world.addBox(0, 0, 12.5 - i * 0.86, 3.4, h, 0.9, 'metal', { surface: 'metal' });
  }
  for (let i = 0; i < 7; i++) {
    const h = (i + 1) * 0.5;
    world.addBox(-12.5 + i * 0.86, 0, 0, 0.9, h, 3.4, 'metal', { surface: 'metal' });
  }

  world.addBox(2.5, 3.5, -2.5, 1.6, 1.6, 1.6, 'crate', { surface: 'wood' });
  world.addBox(-3, 3.5, 2.6, 1.4, 1.4, 1.4, 'crate', { surface: 'wood' });
}

function catwalk(world) {
  world.addBox(32, 4.3, 0, 3.6, 0.4, 52, 'metal', { surface: 'metal' });
  for (const z of [-20, 0, 20]) {
    world.addBox(32, 0, z, 0.8, 4.3, 0.8, 'metal', { surface: 'metal' });
  }
  world.addBox(33.7, 4.7, 0, 0.14, 1.1, 52, 'hazard', { surface: 'metal' });
  world.addBox(30.3, 4.7, 3, 0.14, 1.1, 46, 'hazard', { surface: 'metal' });

  for (let i = 0; i < 9; i++) {
    const h = (i + 1) * 0.52;
    world.addBox(32, 0, 34.5 - i * 1.0, 3.4, h, 1.0, 'metal', { surface: 'metal' });
  }
  for (let i = 0; i < 9; i++) {
    const h = (i + 1) * 0.52;
    world.addBox(22.5 + i * 1.0, 0, 24, 1.0, h, 3.4, 'metal', { surface: 'metal' });
  }
  world.addBox(20, 0, 24, 1.4, 1.4, 1.4, 'crate', { surface: 'wood' });
}

// ---------------------------------------------------------------- desert

function buildDesert(world) {
  // Cát
  world.addBox(0, -1, 0, 92, 1, 92, 'sand', { surface: 'concrete' });

  // Tường bao căn cứ
  world.addBox(0, 0, -46, 92, 6, 2, 'sandstone');
  world.addBox(0, 0, 46, 92, 6, 2, 'sandstone');
  world.addBox(-46, 0, 0, 2, 6, 92, 'sandstone');
  world.addBox(46, 0, 0, 2, 6, 92, 'sandstone');
  for (let x = -36; x <= 36; x += 18) {
    world.addLightStrip(x, 4.2, -44.85, 4.0, 0.12, 0.06, 0xffb347);
    world.addLightStrip(x, 4.2, 44.85, 4.0, 0.12, 0.06, 0xffb347);
  }
  for (let z = -36; z <= 36; z += 18) {
    world.addLightStrip(-44.85, 4.2, z, 0.06, 0.12, 4.0, 0x8fd0ff);
    world.addLightStrip(44.85, 4.2, z, 0.06, 0.12, 4.0, 0x8fd0ff);
  }

  // Doanh trại + nhà chỉ huy + kho tiếp vận
  world.addRoom(-20, -16, 15, 10, 3.4, { doors: ['s', 'e'], mat: 'sandstone' });
  world.addRoom(18, -15, 12, 9, 3.2, { doors: ['n', 'w'], mat: 'sandstone' });
  world.addRoom(2, 26, 16, 10, 4.0, { doors: ['s'], mat: 'sandstone' });
  world.addRoom(-26, 4, 8, 7, 3.0, { doors: ['e'], mat: 'metal', thickness: 0.4 });
  world.addBox(-18, 3.4, -11.5, 3.6, 0.8, 2.2, 'sandbag', { surface: 'concrete' });
  world.addBox(15, 3.2, -12, 3.0, 0.8, 2.0, 'sandbag', { surface: 'concrete' });

  // Tháp canh có cầu thang lên sàn
  for (const [px, pz] of [[-30, 28], [-26, 28], [-30, 32], [-26, 32]]) {
    world.addBox(px, 0, pz, 0.6, 4.0, 0.6, 'metal', { surface: 'metal' });
  }
  world.addBox(-28, 4.0, 30, 6, 0.35, 6, 'metal', { surface: 'metal' });
  world.addRoofRailings(-28, 30, 6, 6, 4.35, 's');
  world.addStairs(-28, 41.55, { steps: 10, stepH: 0.44, stepD: 0.9, width: 2.2, dir: 's', mat: 'metal' });

  // Bao cát phòng thủ
  world.addBox(-6, 0, -2, 7, 1.05, 1.1, 'sandbag', { surface: 'concrete' });
  world.addBox(7, 0, 7, 1.1, 1.05, 7, 'sandbag', { surface: 'concrete' });
  world.addBox(24, 0, -30, 8, 1.05, 1.1, 'sandbag', { surface: 'concrete' });
  world.addBox(-34, 0, 20, 1.1, 1.05, 6, 'sandbag', { surface: 'concrete' });
  world.addBox(12, 0, 22, 6, 1.05, 1.1, 'sandbag', { surface: 'concrete' });
  world.addBox(-14, 0, 12, 5, 1.05, 1.1, 'sandbag', { surface: 'concrete' });

  // Rào chắn & container
  world.addBox(0, 0, -10, 3.4, 1.1, 0.9, 'hazard', { surface: 'metal' });
  world.addBox(30, 0, 4, 0.9, 1.1, 3.4, 'hazard', { surface: 'metal' });
  world.addBox(-30, 0, -14, 3.4, 1.1, 0.9, 'hazard', { surface: 'metal' });
  world.addContainer(-38, 0, -4, 'containerC');
  world.addContainer(32, 0, 18, 'containerA');
  world.addContainer(12, 0, -34, 'containerB');

  // Thùng & phuy
  for (const [cx, cz] of [[30, -8], [-36, 34], [6, 36], [24, 10]]) {
    const s = rand(1.4, 1.9);
    world.addBox(cx, 0, cz, s, s, s, 'crate', { surface: 'wood' });
    if (Math.random() < 0.6) world.addBox(cx + s * 0.6, 0, cz + 0.2, s * 0.75, s * 0.75, s * 0.75, 'crate', { surface: 'wood' });
  }
  world.addBarrel(-36, -24, 0x4a5a3a);
  world.addBarrel(30, 30, 0xb5471f);
  world.addBarrel(-4, -24, 0x2f5d7a);
  world.addBarrel(18, 32, 0x4a5a3a);

  // Chi tiết căn cứ: tháp ăng-ten, xe tiếp liệu, lều, tấm pin, cột cờ
  world.addAntenna(28, 34, 8);
  world.addTruck(-32, -30, 0x5c6547);
  world.addTent(36, 6, 5.5, 4.5, 2.6, -0.2);
  solarPanel(world, 16, 3.55, -17);
  solarPanel(world, 20, 3.55, -13, 0.35);
  solarPanel(world, -22, 3.75, -18, 0.2);
  flagPole(world, 8, 34);
  world.addPipe([[-30, 4.35, 31], [-30, 6.3, 31]], 0.04, 0x3c4348);
  world.addBox(-27, 4.3, 28.95, 0.85, 0.4, 0.5, 'metal', { collide: false });
  world.addLightStrip(-27, 4.45, 28.68, 0.7, 0.28, 0.06, 0xfff1c4);
  // HESCO chắn ngang tuyến giữa đông
  world.addBox(16, 0, -24, 5, 1.4, 1.2, 'sandbag', { surface: 'concrete' });
  world.addBox(21.5, 0, -22.5, 1.2, 1.4, 4.5, 'sandbag', { surface: 'concrete' });
  // Biển hiệu + vật tư
  world.addSign(0, 3.1, -44.9, 4.6, 1.2, 'RESTRICTED AREA', { fg: '#ffcf6b' });
  world.addSign(-44.9, 3.1, 0, 2.8, 1.1, 'CHECKPOINT', { fg: '#8fd0ff', rotY: Math.PI / 2 });
  world.addPallet(34, 26, 0.15);
  world.addPallet(-38, 12, -0.4);
  world.addTires(40, 24, 3);

  world.addBombSite('A', 2, 26, 3.2, 0xffcf6b);
  world.addBombSite('B', 20, 18, 3.2, 0xffcf6b);

  world.spawns = [
    V(38, 42, -Math.PI * 0.75),
    V(-38, 42, Math.PI * 0.75),
    V(38, -42, -Math.PI * 0.25),
    V(-38, -42, Math.PI * 0.25),
    V(0, 40, Math.PI),
    V(0, -40, 0),
    V(-40, 0, Math.PI / 2),
    V(40, 0, -Math.PI / 2),
    V(24, 38, Math.PI * 0.85),
    V(-14, -38, -Math.PI * 0.1),
  ];

  world.patrol = [
    [0, 10], [0, -6], [20, 0], [-16, 0],
    [30, 30], [-34, -40], [8, -12], [30, -30],
    [-12, 32], [22, 10], [-32, 10], [0, 34],
    [14, -30], [-8, -26], [36, -14], [-20, 22],
  ].map(([x, z]) => new THREE.Vector3(x, 0.1, z));

  world.addPointLight([2, 4.7, 26], 0xffb45e, 34, 22);
  world.addPointLight([-28, 5.6, 30], 0x9fd0ff, 22, 18);
  world.addPointLight([-26, 3.6, 4], 0xffaa5e, 16, 12);
}

// ---------------------------------------------------------------- urban

function buildUrban(world) {
  // Đường nhựa
  world.addBox(0, -1, 0, 92, 1, 92, 'asphalt', { surface: 'concrete' });

  // Tường ngoài cao, bao kín chiến khu
  world.addBox(0, 0, -46, 92, 8, 2, 'concrete');
  world.addBox(0, 0, 46, 92, 8, 2, 'concrete');
  world.addBox(-46, 0, 0, 2, 8, 92, 'concrete');
  world.addBox(46, 0, 0, 2, 8, 92, 'concrete');
  for (let x = -32; x <= 32; x += 16) {
    world.addLightStrip(x, 5.0, -44.85, 3.4, 0.12, 0.06, 0xffb066);
    world.addLightStrip(x, 5.0, 44.85, 3.4, 0.12, 0.06, 0xffb066);
  }

  // 4 khối nhà quanh ngã tư, mái bằng đều leo được bằng cầu thang ngoài
  urbanBuilding(world, { x: -24, z: -22, w: 16, d: 12, h: 3.8, doors: ['e', 'n'], mat: 'brick', stair: 'n' });
  urbanBuilding(world, { x: 22, z: -22, w: 14, d: 12, h: 3.8, doors: ['w', 'n'], mat: 'concreteDark', stair: 'e' });
  urbanBuilding(world, { x: -24, z: 22, w: 14, d: 12, h: 3.8, doors: ['s'], mat: 'brick', stair: 'w' });
  urbanBuilding(world, { x: 22, z: 22, w: 16, d: 12, h: 3.8, doors: ['w', 's'], mat: 'concreteDark', stair: 's' });

  // Khối nhà phụ trên mái + vật tư (che chắn cho người bắn tỉa)
  world.addBox(26, 4.1, 25, 5, 2.4, 4.8, 'concreteDark');
  world.addBox(20, 4.1, 24, 1.6, 1.6, 1.6, 'crate', { surface: 'wood' });
  world.addBox(-20, 4.1, -24, 1.7, 1.7, 1.7, 'crate', { surface: 'wood' });
  world.addBox(-27, 4.1, 22, 1.5, 1.5, 1.5, 'crate', { surface: 'wood' });

  // Xe bỏ hoang giữa phố
  addCar(world, -2, 10, true);
  addCar(world, 12, -2, false);

  // Thùng rác, rào chắn, thùng hàng
  addDumpster(world, -10, -9);
  addDumpster(world, 8, 9);
  world.addBox(4, 0, -7, 3.2, 1.05, 0.9, 'hazard', { surface: 'metal' });
  world.addBox(-4, 0, 7, 0.9, 1.05, 3.2, 'hazard', { surface: 'metal' });
  for (const [cx, cz] of [[6, 20], [-6, -22], [20, 10], [-20, 10]]) {
    const s = rand(1.4, 1.8);
    world.addBox(cx, 0, cz, s, s, s, 'crate', { surface: 'wood' });
  }
  world.addBarrel(-14, 4, 0x2f5d7a);
  world.addBarrel(14, -4, 0xb5471f);

  // Đèn đường
  streetLamp(world, 10, 16);
  streetLamp(world, -10, -16);
  streetLamp(world, 16, -10);
  streetLamp(world, -16, 10);

  // Dây điện võng giữa các cột đèn
  world.addWire([10.3, 5.25, 16], [16.3, 5.25, -10], 0.9);
  world.addWire([-16.3, 5.25, 10], [-10.3, 5.25, -16], 0.9);
  world.addWire([10.3, 5.25, 16], [-16.3, 5.25, 10], 1.25);
  world.addWire([16.3, 5.25, -10], [-10.3, 5.25, -16], 1.25);

  // Biển neon quanh ngã tư
  world.addSign(-15.9, 2.7, -19, 2.2, 1.0, 'BAR', { fg: '#ff5fb0', bg: '#170d16', glow: true, rotY: Math.PI / 2 });
  world.addSign(14.9, 2.9, -19, 3.0, 1.1, 'HOTEL', { fg: '#57dfff', bg: '#0b1418', glow: true, rotY: -Math.PI / 2 });
  world.addSign(-16.9, 2.6, 25, 1.8, 0.9, '24/7', { fg: '#ffd25f', bg: '#171207', glow: true, rotY: Math.PI / 2 });
  world.addSign(13.9, 2.85, 25, 3.2, 1.0, 'NOODLES', { fg: '#ff8f4d', bg: '#180d08', glow: true, rotY: -Math.PI / 2 });

  // Điều hòa, mái hiên
  world.addAC(-15.7, 2.4, -26, Math.PI / 2);
  world.addAC(15.3, 2.4, -26, -Math.PI / 2);
  world.addAC(25, 2.2, 28.3, 0);
  world.addAC(-29, 2.3, 15.7, Math.PI);
  const awningE = world.addBox(-15.05, 2.72, -22, 1.7, 0.08, 3, 'hazard', { collide: false });
  awningE.rotation.z = -0.16;
  const awningW = world.addBox(14.05, 2.72, -22, 1.7, 0.08, 3, 'hazard', { collide: false });
  awningW.rotation.z = 0.16;
  const awningSW = world.addBox(13.05, 2.72, 22, 1.7, 0.08, 3, 'hazard', { collide: false });
  awningSW.rotation.z = 0.16;
  const awningS = world.addBox(-24, 2.72, 28.95, 3, 0.08, 1.7, 'hazard', { collide: false });
  awningS.rotation.x = 0.16;

  // Bồn nước + ống thông hơi trên mái
  world.addWaterTank(-28, 4.1, 25, 1.1, 2);
  world.addPipe([[18, 4.1, 26], [18, 5.2, 26]], 0.18, 0x6a7178);
  world.addBox(18, 5.2, 26, 0.55, 0.12, 0.55, 'metal', { collide: false });

  // Nội thất trong nhà
  world.addBox(-28, 0, -24, 3, 0.82, 1.2, 'crate', { surface: 'wood' });
  world.addBox(-31.3, 0, -20, 0.45, 1.9, 4.5, 'metal', { surface: 'metal' });
  world.addBox(20, 0, 25, 2.4, 0.8, 1.1, 'crate', { surface: 'wood' });
  world.addBox(29.3, 0, 24, 0.45, 1.8, 4.2, 'metal', { surface: 'metal' });

  // Vật tư trong hẻm
  addCar(world, -32, 6, true);
  world.addPallet(28, 6, 0.3);
  world.addPallet(-26, 6, -0.2, 1);
  world.addTires(-20, -8, 3);
  world.addTires(26, -4, 2);

  // Đèn trong nhà
  world.addPointLight([-24, 2.6, -22], 0xffb066, 14, 10);
  world.addPointLight([22, 2.6, 22], 0xffb066, 14, 10);

  world.addBombSite('A', 0, 28, 3.2, 0x7fb4ff);
  world.addBombSite('B', 0, -28, 3.2, 0x7fb4ff);

  world.spawns = [
    V(0, 40, Math.PI),
    V(0, -40, 0),
    V(40, 0, -Math.PI / 2),
    V(-40, 0, Math.PI / 2),
    V(38, 38, -Math.PI * 0.75),
    V(-38, 38, Math.PI * 0.75),
    V(38, -38, -Math.PI * 0.25),
    V(-38, -38, Math.PI * 0.25),
    V(0, 24, Math.PI),
    V(0, -24, 0),
  ];

  world.patrol = [
    [0, 32], [0, 18], [0, -18], [0, -32],
    [18, 0], [30, 0], [-18, 0], [-30, 0],
    [10, 14], [-10, -14], [18, 14], [-18, 14],
    [18, -14], [-18, -14], [12, 0], [-12, 0],
  ].map(([x, z]) => new THREE.Vector3(x, 0.1, z));
}

// ---------------------------------------------------------------- harbor (140x140)

function buildHarbor(world) {
  world.addBox(0, -1, 0, 140, 1, 140, 'asphalt', { surface: 'concrete' });

  // Tường ngoài bến cảng
  world.addBox(0, 0, -70, 140, 9, 3, 'concrete');
  world.addBox(0, 0, 70, 140, 9, 3, 'concrete');
  world.addBox(-70, 0, 0, 3, 9, 140, 'concrete');
  world.addBox(70, 0, 0, 3, 9, 140, 'concrete');
  for (let x = -58; x <= 58; x += 16) {
    world.addLightStrip(x, 5.6, -68.4, 5.2, 0.14, 0.06, 0x4fd2ff);
    world.addLightStrip(x, 5.6, 68.4, 5.2, 0.14, 0.06, 0x4fd2ff);
  }
  for (let z = -58; z <= 58; z += 16) {
    world.addLightStrip(-68.4, 5.6, z, 0.06, 0.14, 5.2, 0xff8a3c);
    world.addLightStrip(68.4, 5.6, z, 0.06, 0.14, 5.2, 0xff8a3c);
  }

  // Nhà kho A: điểm bom nằm giữa kho, ba cửa ra vào
  world.addRoom(-38, -30, 34, 26, 6.4, {
    doors: ['n', 's', 'e'], mat: 'concreteDark', thickness: 0.6, gap: 3.6,
  });
  world.addBox(-52, 0, -40, 2.6, 2.2, 2.6, 'crate', { surface: 'wood' });
  world.addBox(-24, 0, -40, 2.4, 2.0, 2.4, 'crate', { surface: 'wood' });
  world.addBox(-52, 0, -20, 2.4, 2.0, 2.4, 'crate', { surface: 'wood' });
  world.addBox(-26, 0, -21, 2.8, 2.4, 2.8, 'crate', { surface: 'wood' });
  world.addBox(-49, 0, -30, 0.6, 2.4, 9, 'metal', { surface: 'metal' });
  world.addBox(-27, 0, -30, 0.6, 2.4, 9, 'metal', { surface: 'metal' });
  world.addHangingLamp(-46, 5.9, -30);
  world.addHangingLamp(-30, 5.9, -30, 0x9fd0ff);
  world.addPointLight([-38, 5.2, -30], 0xffd7a0, 36, 24);
  world.addBombSite('A', -38, -30, 3.7, 0xffb347);
  world.addSign(-38, 3.6, -16.5, 3.2, 1.3, 'SITE A', { fg: '#ffcf6b' });
  world.addSign(-20.4, 3.4, -30, 2.8, 1.2, 'CẤM VÀO', { fg: '#ff8a3c', rotY: -Math.PI / 2 });

  // Bãi container B: vòng container bảo vệ quanh điểm bom
  world.addContainer(22, 0, 30, 'containerA');
  world.addContainer(36, 0, 45, 'containerC');
  world.addContainer(48, 0, 32, 'containerB');
  world.addContainer(34, 0, 15, 'containerA');
  world.addContainer(50, 0, 19, 'containerC');
  world.addContainer(30, 2.62, 15, 'containerB');
  world.addBox(27, 0, 38, 2.2, 2.0, 2.2, 'crate', { surface: 'wood' });
  world.addBox(42, 0, 39, 2.6, 2.2, 2.6, 'crate', { surface: 'wood' });
  world.addBox(25, 0, 24, 2.2, 1.8, 2.2, 'crate', { surface: 'wood' });
  world.addBox(43, 0, 23, 2.4, 2.0, 2.4, 'crate', { surface: 'wood' });
  world.addBombSite('B', 34, 30, 3.9, 0x4fd2ff);
  world.addPointLight([34, 6.4, 30], 0x4fd2ff, 46, 30);
  world.addSign(34, 3.5, 15.7, 3.2, 1.3, 'SITE B', { fg: '#8fd0ff' });
  world.addSign(22.7, 3.2, 30, 2.6, 1.2, 'BAY 04', { fg: '#8fd0ff', rotY: -Math.PI / 2 });

  // Tuyến giữa: các hàng container và vật che
  world.addContainer(0, 0, -8, 'containerB');
  world.addContainer(12, 0, 6, 'containerC');
  world.addContainer(-12, 0, 16, 'containerA');
  world.addContainer(20, 0, -12, 'containerB');
  world.addContainer(-26, 0, 4, 'containerC');
  world.addContainer(6, 0, 34, 'containerA');
  world.addContainer(56, 0, -20, 'containerC');
  for (const [cx, cz] of [[-6, -22], [4, 16], [-18, 30], [18, 44], [-44, 36], [44, -36], [-30, -8], [58, 46]]) {
    const s = rand(1.5, 2.2);
    world.addBox(cx, 0, cz, s, s, s, 'crate', { surface: 'wood' });
    if (Math.random() < 0.6) world.addBox(cx + s * 0.6, 0, cz + 0.3, s * 0.75, s * 0.75, s * 0.75, 'crate', { surface: 'wood' });
  }
  for (const [bx, bz] of [[-2, 28], [16, 24], [52, 0], [-56, 8], [28, -34], [-16, -48], [48, 52]]) {
    world.addBarrel(bx, bz, Math.random() < 0.5 ? 0x2f5d7a : 0xb5471f);
  }

  // Cầu cảng, xe nâng, tháp đèn
  world.addBox(0, 0, -56, 34, 0.35, 1.2, 'hazard', { collide: false });
  world.addBox(0, 0, -54.5, 34, 0.12, 0.12, 'metal', { collide: false });
  world.addTruck(8, 50, 0x3e5660);
  world.addTruck(-16, -52, 0x5a5f44);
  world.addPallet(24, 54, 0.2, 1);
  world.addPallet(-46, 48, -0.3);
  world.addTires(57, 54, 4);
  world.addTires(-58, -20, 3);
  world.addAC(36, 2.75, 14.82);
  world.addAC(22, 2.75, 31.5, Math.PI);
  world.addAntenna(58, 58, 10);
  world.addAntenna(-60, 54, 9);
  world.addPipe([[-21.2, 6.1, -43], [-21.2, 6.1, -17]], 0.16, 0x6f767c);
  world.addValve(-21.2, 6.1, -30, Math.PI / 2);
  world.addSign(0, 3.4, 68.4, 6.2, 1.5, 'HARBOR TERMINAL · KHU 4', { fg: '#8fd0ff', rotY: Math.PI });
  world.addSign(-68.4, 3.2, 40, 3.6, 1.3, 'PIER 2', { fg: '#ff8a3c', rotY: Math.PI / 2 });
  world.addPointLight([0, 7.5, -8], 0xff8a3c, 42, 26);
  world.addPointLight([-46, 6.8, 52], 0x4fd2ff, 30, 22);
  world.addPointLight([56, 6.8, -48], 0xffb066, 30, 22);

  world.attackerSpawns = [
    V(-40, 60, Math.PI),
    V(-10, 62, Math.PI),
    V(20, 60, Math.PI),
    V(48, 58, -Math.PI * 0.8),
    V(-58, 54, Math.PI * 0.8),
  ];
  world.defenderSpawns = [
    V(-38, -15, Math.PI),
    V(-58, -34, Math.PI / 2),
    V(-20, -46, 0),
    V(28, 46, Math.PI),
    V(50, 24, Math.PI / 2),
    V(22, 20, 0),
  ];
  world.spawns = [
    ...world.attackerSpawns,
    ...world.defenderSpawns,
    V(0, 40, Math.PI),
    V(-30, 10, Math.PI / 2),
    V(30, -10, -Math.PI / 2),
    V(0, -60, 0),
    V(60, 0, -Math.PI / 2),
    V(-60, 20, Math.PI / 2),
  ];
  world.patrol = [
    [-38, -30], [-38, -10], [-52, -34], [-20, -38], [-10, 0], [0, -14],
    [12, 6], [-18, 18], [20, -10], [34, 30], [34, 16], [28, 42],
    [44, 30], [50, 18], [10, 30], [0, 50], [-20, 50], [-40, 44],
    [0, 60], [58, 54], [58, -30], [-56, -58], [0, -62], [30, -50],
    [-20, -56], [62, 10],
  ].map(([x, z]) => new THREE.Vector3(x, 0.1, z));
}

// ---------------------------------------------------------------- fortress (140x140)

function buildFortress(world) {
  world.addBox(0, -1, 0, 140, 1, 140, 'concrete', { surface: 'concrete' });

  // Tường thành cao, tháp bốn góc
  world.addBox(0, 0, -70, 140, 10, 3, 'sandstone');
  world.addBox(0, 0, 70, 140, 10, 3, 'sandstone');
  world.addBox(-70, 0, 0, 3, 10, 140, 'sandstone');
  world.addBox(70, 0, 0, 3, 10, 140, 'sandstone');
  for (const x of [-64, 64]) {
    for (const z of [-64, 64]) {
      world.addBox(x, 0, z, 12, 13, 12, 'sandstone');
      for (let i = -5; i <= 5; i += 2.5) {
        world.addBox(x + i, 13, z - 5.4, 1.6, 0.9, 1.2, 'sandstone', { collide: false });
        world.addBox(x + i, 13, z + 5.4, 1.6, 0.9, 1.2, 'sandstone', { collide: false });
      }
    }
  }
  for (let x = -56; x <= 56; x += 14) {
    world.addLightStrip(x, 6.2, -68.4, 4.4, 0.14, 0.06, 0xffb347);
    world.addLightStrip(x, 6.2, 68.4, 4.4, 0.14, 0.06, 0xffb347);
  }
  for (let z = -48; z <= 48; z += 14) {
    world.addLightStrip(-68.4, 6.2, z, 0.06, 0.14, 4.4, 0xffcf6b);
    world.addLightStrip(68.4, 6.2, z, 0.06, 0.14, 4.4, 0xffcf6b);
  }

  // Hầm B: kín, hai cửa, điểm bom trong hầm
  world.addRoom(32, -30, 20, 16, 4.2, {
    doors: ['w', 's'], mat: 'sandstone', thickness: 0.7, gap: 3.2,
  });
  world.addBox(41, 0, -36, 2.2, 1.9, 2.2, 'crate', { surface: 'wood' });
  world.addBox(24, 0, -36, 2.0, 1.8, 2.0, 'crate', { surface: 'wood' });
  world.addBox(32, 0, -36.6, 7, 1.0, 1.0, 'sandbag', { surface: 'concrete' });
  world.addHangingLamp(32, 4.0, -30, 0xffc06b);
  world.addPointLight([32, 3.6, -30], 0xffb066, 32, 22);
  world.addBombSite('B', 32, -30, 3.5, 0xffcf6b);
  world.addSign(32, 3.3, -21.5, 3.0, 1.2, 'SITE B · HẦM', { fg: '#ffcf6b' });
  world.addBox(21.4, 0, -24, 1.2, 2.2, 1.2, 'metal', { surface: 'metal' });
  world.addBox(42.6, 0, -24, 1.2, 2.2, 1.2, 'metal', { surface: 'metal' });

  // Sân trong A: tường thấp, cột đá, bao cát
  world.addBombSite('A', -30, 30, 4.2, 0xffb347);
  world.addBox(-46, 0, 18, 1.1, 1.6, 20, 'sandstone', { surface: 'concrete' });
  world.addBox(-14, 0, 18, 1.1, 1.6, 20, 'sandstone', { surface: 'concrete' });
  world.addBox(-30, 0, 43, 18, 1.4, 1.1, 'sandstone', { surface: 'concrete' });
  world.addBox(-42, 0, 24, 5, 1.05, 1.1, 'sandbag', { surface: 'concrete' });
  world.addBox(-18, 0, 39, 5, 1.05, 1.1, 'sandbag', { surface: 'concrete' });
  world.addBox(-38, 0, 39, 1.1, 1.05, 5, 'sandbag', { surface: 'concrete' });
  for (const [px, pz] of [[-48, 14], [-44, 14], [-40, 14], [-20, 14], [-16, 14]]) {
    world.addBox(px, 0, pz, 1.3, 5.4, 1.3, 'sandstone');
    world.addBox(px, 5.4, pz, 1.8, 0.3, 1.8, 'sandstone', { collide: false });
  }
  world.addSign(-30, 3.4, 43.4, 3.4, 1.3, 'SITE A', { fg: '#ffcf6b', rotY: Math.PI });
  world.addPointLight([-30, 6.2, 30], 0xffb347, 42, 28);

  // Tuyến giữa và các bức tường đổ
  world.addBox(-8, 0, 38, 1.2, 2.4, 24, 'sandstone');
  world.addBox(-8, 0, 10, 1.2, 2.4, 12, 'sandstone');
  world.addBox(8, 0, -38, 1.2, 2.4, 24, 'sandstone');
  world.addBox(8, 0, -10, 1.2, 2.4, 12, 'sandstone');
  world.addBox(0, 0, 2, 9, 1.4, 1.1, 'sandstone', { surface: 'concrete' });
  world.addBox(0, 0, -2, 9, 1.4, 1.1, 'sandstone', { surface: 'concrete' });
  world.addBox(16, 0, 12, 1.1, 1.4, 8, 'sandstone', { surface: 'concrete' });
  world.addBox(-18, 0, -14, 1.1, 1.4, 8, 'sandstone', { surface: 'concrete' });
  for (const [cx, cz] of [[-2, -18], [14, -2], [-16, 8], [20, 34], [-52, 48], [48, -52], [22, 48], [-24, -46]]) {
    const s = rand(1.5, 2.2);
    world.addBox(cx, 0, cz, s, s, s, 'crate', { surface: 'wood' });
    if (Math.random() < 0.55) world.addBox(cx + s * 0.6, 0, cz + 0.2, s * 0.7, s * 0.7, s * 0.7, 'crate', { surface: 'wood' });
  }
  for (const [bx, bz] of [[6, 30], [-10, -26], [44, 14], [-44, -42], [52, 46], [-52, -10], [18, -52]]) {
    world.addBarrel(bx, bz, Math.random() < 0.5 ? 0x4a5a3a : 0xb5471f);
  }
  world.addTruck(-18, -52, 0x5c6547);
  world.addTruck(52, 40, 0x6a5c45);
  world.addTent(-52, 52, 6, 5, 2.8, 0.3);
  world.addTent(52, -56, 5, 4.5, 2.6, -0.2);
  flagPole(world, 0, 58);
  flagPole(world, -30, 16);
  world.addPallet(46, 54, 0.3, 1);
  world.addPallet(-56, 34, -0.2);
  world.addTires(62, 34, 4);
  world.addTires(-48, 62, 3);
  world.addAntenna(56, 58, 9);
  world.addSign(0, 3.6, 68.4, 6.0, 1.5, 'FORTRESS · CỔNG NAM', { fg: '#ffcf6b', rotY: Math.PI });
  world.addPointLight([0, 7.4, 0], 0xff8a3c, 40, 26);
  world.addPointLight([-52, 6.6, 52], 0xffb066, 28, 20);
  world.addPointLight([52, 6.6, -52], 0xffb066, 28, 20);

  world.attackerSpawns = [
    V(-28, 62, Math.PI),
    V(0, 64, Math.PI),
    V(28, 62, Math.PI),
    V(54, 54, -Math.PI * 0.8),
    V(-54, 54, Math.PI * 0.8),
  ];
  world.defenderSpawns = [
    V(-30, 18, Math.PI),
    V(-48, 34, Math.PI / 2),
    V(-14, 40, 0),
    V(32, -20, Math.PI),
    V(18, -30, Math.PI / 2),
    V(46, -38, 0),
  ];
  world.spawns = [
    ...world.attackerSpawns,
    ...world.defenderSpawns,
    V(0, 40, Math.PI),
    V(-20, 0, Math.PI / 2),
    V(20, 0, -Math.PI / 2),
    V(0, -58, 0),
    V(60, 8, -Math.PI / 2),
    V(-60, 8, Math.PI / 2),
  ];
  world.patrol = [
    [-30, 30], [-30, 14], [-42, 34], [-18, 34], [0, 20], [0, -20],
    [16, 8], [-16, -8], [32, -30], [32, -18], [18, -28], [46, -30],
    [0, 50], [-30, 52], [30, 52], [-52, 20], [52, 20], [0, -50],
    [52, -52], [-52, -52], [44, 10], [-44, 0], [14, -48], [-16, -40],
  ].map(([x, z]) => new THREE.Vector3(x, 0.1, z));
}

function urbanBuilding(world, { x, z, w, d, h, doors, mat, stair }) {
  world.addRoom(x, z, w, d, h, { doors, mat });
  world.addRoofRailings(x, z, w, d, h + 0.3, stair);

  const steps = 9;
  const stepH = (h + 0.3) / steps;
  const stepD = 0.9;
  const reach = (steps - 0.5) * stepD;
  if (stair === 'n') {
    world.addStairs(x, z - d / 2 - reach, { steps, stepH, stepD, width: 2, dir: 's' });
  } else if (stair === 's') {
    world.addStairs(x, z + d / 2 + reach, { steps, stepH, stepD, width: 2, dir: 'n' });
  } else if (stair === 'e') {
    world.addStairs(x + w / 2 + reach, z, { steps, stepH, stepD, width: 2, dir: 'w' });
  } else {
    world.addStairs(x - w / 2 - reach, z, { steps, stepH, stepD, width: 2, dir: 'e' });
  }
}

function addCar(world, x, z, alongZ) {
  if (alongZ) {
    world.addBox(x, 0.35, z, 1.9, 0.75, 4.4, 'metal', { surface: 'metal' });
    world.addBox(x, 1.1, z + 0.1, 1.7, 0.62, 2.2, 'glass', { surface: 'metal' });
  } else {
    world.addBox(x, 0.35, z, 4.4, 0.75, 1.9, 'metal', { surface: 'metal' });
    world.addBox(x + 0.1, 1.1, z, 2.2, 0.62, 1.7, 'glass', { surface: 'metal' });
  }
  const wx = alongZ ? 0.8 : 1.5;
  const wz = alongZ ? 1.5 : 0.8;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      world.addBox(x + sx * wx, 0, z + sz * wz, 0.35, 0.4, 0.6, 'metal', { collide: false, surface: 'metal' });
    }
  }
}

function addDumpster(world, x, z) {
  world.addBox(x, 0, z, 2.4, 1.4, 1.3, 'metal', { surface: 'metal' });
  world.addBox(x, 1.4, z, 2.5, 0.12, 1.4, 'hazard', { surface: 'metal' });
}

function streetLamp(world, x, z) {
  world.addBox(x, 0, z, 0.16, 5.4, 0.16, 'metal', { surface: 'metal' });
  world.addBox(x + 0.35, 5.3, z, 0.8, 0.12, 0.3, 'metal', { collide: false });
  world.addLightStrip(x + 0.6, 5.15, z, 0.26, 0.16, 0.26, 0xffc06b);
  world.addPointLight([x + 0.6, 5.05, z], 0xffb066, 22, 17);
}

function solarPanel(world, x, y, z, rotY = 0) {
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.5), world.materials.glass);
  panel.position.set(x, y, z);
  panel.rotation.x = -0.35;
  panel.rotation.y = rotY;
  panel.castShadow = true;
  panel.receiveShadow = true;
  world.group.add(panel);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      world.addBox(x + sx * 0.85, y - 0.42, z + sz * 0.45, 0.07, 0.4, 0.07, 'metal', {
        collide: false,
      });
    }
  }
}

function flagPole(world, x, z) {
  world.addBox(x, 0, z, 0.14, 6, 0.14, 'metal', { surface: 'metal' });
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xb23a2e, side: THREE.DoubleSide, roughness: 0.9 }),
  );
  flag.position.set(x + 0.97, 5.1, z);
  flag.castShadow = true;
  world.group.add(flag);
}
