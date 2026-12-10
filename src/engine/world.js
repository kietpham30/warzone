import * as THREE from 'three';
import { mulberry32, rand, pick } from '../util.js';
import { raycastAABB } from './collision.js';

function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function concreteTexture() {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(7);
    ctx.fillStyle = '#4a4e52';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 5200; i++) {
      const v = Math.floor(rng() * 46) - 23;
      ctx.fillStyle = `rgba(${128 + v},${130 + v},${132 + v},0.16)`;
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 2, 1 + rng() * 2);
    }
    ctx.strokeStyle = 'rgba(20,22,24,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 128);
      ctx.lineTo(s, i * 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * 128, 0);
      ctx.lineTo(i * 128, s);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(28,30,32,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      let x = rng() * s;
      let y = rng() * s;
      ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        x += (rng() - 0.5) * 40;
        y += rng() * 26;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, 6, 6);
}

function metalTexture(base = '#565c60') {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(21);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = `rgba(255,255,255,${rng() * 0.05})`;
      ctx.fillRect(0, rng() * s, s, 1);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(30,20,12,${rng() * 0.25})`;
      ctx.fillRect(rng() * s, rng() * s, rng() * 18, rng() * 4);
    }
  }, 2, 2);
}

function containerTexture(color) {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(99);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x, 0, 5, s);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(x + 7, 0, 3, s);
    }
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = `rgba(40,25,15,${rng() * 0.3})`;
      ctx.fillRect(rng() * s, rng() * s, rng() * 30, rng() * 8);
    }
  }, 3, 1);
}

function woodTexture() {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(4);
    ctx.fillStyle = '#7a5a36';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = 'rgba(40,25,10,0.5)';
      ctx.fillRect(0, y, s, 3);
    }
    for (let i = 0; i < 220; i++) {
      ctx.strokeStyle = `rgba(60,38,16,${rng() * 0.35})`;
      ctx.lineWidth = 1;
      const y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(rng() * s, y);
      ctx.lineTo(rng() * s, y + (rng() - 0.5) * 4);
      ctx.stroke();
    }
  }, 2, 2);
}

function hazardTexture() {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#1c1d1f';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#d9a520';
    ctx.save();
    ctx.translate(s / 2, s / 2);
    ctx.rotate(-Math.PI / 4);
    for (let i = -s; i < s; i += 56) {
      ctx.fillRect(i, -s, 26, s * 2);
    }
    ctx.restore();
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(0,0,0,0.4)');
    g.addColorStop(0.4, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 2, 1);
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.boxMeshes = [];
    this.spawns = [];
    this.patrol = [];
    this.lights = [];
    this.materials = {
      concrete: new THREE.MeshStandardMaterial({
        map: concreteTexture(),
        roughness: 0.92,
        metalness: 0.08,
        color: 0xb9bec4,
      }),
      metal: new THREE.MeshStandardMaterial({
        map: metalTexture('#4d5458'),
        roughness: 0.45,
        metalness: 0.75,
        color: 0xb8c0c6,
      }),
      crate: new THREE.MeshStandardMaterial({
        map: woodTexture(),
        roughness: 0.85,
        metalness: 0.05,
      }),
      hazard: new THREE.MeshStandardMaterial({
        map: hazardTexture(),
        roughness: 0.7,
        metalness: 0.25,
      }),
      containerA: new THREE.MeshStandardMaterial({ map: containerTexture('#7a3226'), roughness: 0.6, metalness: 0.55 }),
      containerB: new THREE.MeshStandardMaterial({ map: containerTexture('#2d4a63'), roughness: 0.6, metalness: 0.55 }),
      containerC: new THREE.MeshStandardMaterial({ map: containerTexture('#3d5238'), roughness: 0.6, metalness: 0.55 }),
    };
    this.build();
  }

  addBox(x, y, z, w, h, d, materialKey = 'concrete', opts = {}) {
    const { collide = true, surface = 'concrete', map } = opts;
    const material = map ? map : this.materials[materialKey] || this.materials.concrete;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.boxMeshes.push(mesh);
    if (collide) {
      this.colliders.push({
        min: new THREE.Vector3(x - w / 2, y, z - d / 2),
        max: new THREE.Vector3(x + w / 2, y + h, z + d / 2),
        surface,
      });
    }
    return mesh;
  }

  addBarrel(x, z, color = 0xb5471f) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 1.15, 14),
      new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.6 }),
    );
    body.position.y = 0.575;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.5, metalness: 0.8 });
    for (const y of [0.25, 0.9]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.08, 14), ringMat);
      ring.position.y = y;
      g.add(ring);
    }
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.colliders.push({
      min: new THREE.Vector3(x - 0.42, 0, z - 0.42),
      max: new THREE.Vector3(x + 0.42, 1.15, z + 0.42),
      surface: 'metal',
    });
  }

  addLightStrip(x, y, z, w, h, d, color = 0xff6a2b) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
  }

  build() {
    const scene = this.scene;
    scene.fog = new THREE.FogExp2(0x101820, 0.0072);

    // Bầu trời chạng vạng
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(420, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color(0x0a1826) },
          bottom: { value: new THREE.Color(0x3a2316) },
        },
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform vec3 top;
          uniform vec3 bottom;
          varying vec3 vWorld;
          void main() {
            float h = normalize(vWorld).y;
            float t = clamp(h * 1.6 + 0.22, 0.0, 1.0);
            gl_FragColor = vec4(mix(bottom, top, pow(t, 0.75)), 1.0);
          }`,
      }),
    );
    scene.add(sky);

    // Ánh sáng
    const hemi = new THREE.HemisphereLight(0x7fa2c4, 0x2b1c12, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffd2a1, 2.4);
    sun.position.set(38, 52, -26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -52;
    sun.shadow.camera.right = 52;
    sun.shadow.camera.top = 52;
    sun.shadow.camera.bottom = -52;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);
    this.lights.push(sun);

    const fill = new THREE.DirectionalLight(0x5d7fa8, 0.5);
    fill.position.set(-30, 24, 30);
    scene.add(fill);

    // Mặt sàn
    this.addBox(0, -1, 0, 92, 1, 92, 'concrete', { surface: 'concrete' });

    // Tường ngoài
    this.addBox(0, 0, -46, 92, 9, 2, 'concrete');
    this.addBox(0, 0, 46, 92, 9, 2, 'concrete');
    this.addBox(-46, 0, 0, 2, 9, 92, 'concrete');
    this.addBox(46, 0, 0, 2, 9, 92, 'concrete');

    // Dải đèn trang trí trên tường
    for (let x = -36; x <= 36; x += 12) {
      this.addLightStrip(x, 5.4, -44.85, 4.5, 0.14, 0.06, 0xff7a30);
      this.addLightStrip(x, 5.4, 44.85, 4.5, 0.14, 0.06, 0xff7a30);
    }
    for (let z = -36; z <= 36; z += 12) {
      this.addLightStrip(-44.85, 5.4, z, 0.06, 0.14, 4.5, 0x46b2ff);
      this.addLightStrip(44.85, 5.4, z, 0.06, 0.14, 4.5, 0x46b2ff);
    }

    // Tháp trung tâm
    this.buildCenterPlatform();

    // Cầu thang/catwalk phía đông
    this.buildCatwalk();

    // Container & vật cản
    this.addContainer(-27, 0, -8, 'containerA');
    this.addContainer(-27, 2.6, -8, 'containerB');
    this.addContainer(18, 0, -27, 'containerB');
    this.addContainer(26, 0, 14, 'containerC');
    this.addContainer(-11, 0, 33, 'containerA');
    this.addContainer(-30, 0, 24, 'containerC');

    // Tường che thấp
    this.addBox(-15, 0, -20, 11, 3.2, 1.2, 'concrete');
    this.addBox(13, 0, 19, 12, 3.2, 1.2, 'concrete');
    this.addBox(-4, 0, 40, 12, 2.6, 1.2, 'concrete');
    this.addBox(24, 0, -40, 12, 2.6, 1.2, 'concrete');
    this.addBox(-38, 0, -4, 1.2, 2.8, 12, 'concrete');
    this.addBox(38, 0, -18, 1.2, 2.8, 12, 'hazard');
    this.addBox(38, 0, 34, 1.2, 2.8, 10, 'hazard');

    // Rào chắn jersey
    const barrierSpots = [
      [8, 6, 0], [-9, -5, 1], [3, -14, 0], [20, 5, 1], [-20, 15, 0], [10, 30, 1], [-8, 24, 0],
    ];
    for (const [x, z, rot] of barrierSpots) {
      this.addBox(x, 0, z, rot ? 1.1 : 3.4, 1.15, rot ? 3.4 : 1.1, 'hazard', { surface: 'metal' });
    }

    // Thùng gỗ (crate)
    const crateClusters = [
      [-6, 10], [7, -8], [-20, -28], [6, 26], [30, -10], [-34, 8], [14, 34], [26, 30],
    ];
    for (const [cx, cz] of crateClusters) {
      const s = rand(1.5, 2.1);
      this.addBox(cx, 0, cz, s, s, s, 'crate', { surface: 'wood' });
      if (Math.random() < 0.7) {
        const s2 = s * 0.8;
        this.addBox(cx + s * 0.55, 0, cz + 0.2, s2, s2, s2, 'crate', { surface: 'wood' });
      }
      if (Math.random() < 0.5) {
        const s3 = s * 0.75;
        this.addBox(cx, s, cz, s3, s3, s3, 'crate', { surface: 'wood' });
      }
    }

    // Thùng phuy
    const barrels = [
      [-3, -6], [9, 3], [-13, 18], [21, 21], [-24, -20], [33, 2], [-33, 30], [16, -18], [-18, 38],
    ];
    barrels.forEach(([x, z], i) => this.addBarrel(x, z, i % 2 ? 0x2f5d7a : 0xb5471f));

    // Điểm hồi sinh
    this.spawns = [
      { pos: new THREE.Vector3(38, 0.1, 42), yaw: -Math.PI * 0.75 },
      { pos: new THREE.Vector3(-38, 0.1, 38), yaw: Math.PI * 0.75 },
      { pos: new THREE.Vector3(38, 0.1, -38), yaw: -Math.PI * 0.25 },
      { pos: new THREE.Vector3(-38, 0.1, -38), yaw: Math.PI * 0.25 },
      { pos: new THREE.Vector3(0, 0.1, 42.5), yaw: Math.PI },
      { pos: new THREE.Vector3(0, 0.1, -40), yaw: 0 },
      { pos: new THREE.Vector3(-40, 0.1, 0), yaw: Math.PI / 2 },
      { pos: new THREE.Vector3(40, 0.1, 0), yaw: -Math.PI / 2 },
      { pos: new THREE.Vector3(22, 0.1, 40), yaw: Math.PI * 0.8 },
      { pos: new THREE.Vector3(-22, 0.1, -40), yaw: -Math.PI * 0.2 },
    ];

    // Điểm tuần tra cho bot
    this.patrol = [
      [18, 18], [-18, 18], [18, -18], [-18, -18],
      [0, 22], [0, -24], [26, 0], [-26, 0],
      [34, 34], [-34, 34], [34, -34], [-34, -34],
      [12, 36], [-12, -34], [30, 26], [-30, -32],
    ].map(([x, z]) => new THREE.Vector3(x, 0.1, z));

    // Đèn điểm nhấn
    const accentLights = [
      { pos: [0, 6.5, 0], color: 0xff8a3c, intensity: 45, dist: 26 },
      { pos: [33, 7.5, -8], color: 0x4db2ff, intensity: 30, dist: 22 },
      { pos: [-25, 6.5, 18], color: 0xff6b2b, intensity: 28, dist: 20 },
    ];
    for (const l of accentLights) {
      const pl = new THREE.PointLight(l.color, l.intensity, l.dist, 1.6);
      pl.position.set(...l.pos);
      scene.add(pl);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        new THREE.MeshBasicMaterial({ color: l.color }),
      );
      bulb.position.set(...l.pos);
      scene.add(bulb);
    }
  }

  buildCenterPlatform() {
    // Bệ trung tâm cao 3.5m với 4 trụ đỡ
    for (const [px, pz] of [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]]) {
      this.addBox(px, 0, pz, 1, 3.3, 1, 'metal', { surface: 'metal' });
    }
    this.addBox(0, 3.1, 0, 14, 0.4, 14, 'metal', { surface: 'metal' });

    // Lan can có chừa lối lên ở phía nam và phía tây
    this.addBox(-4.5, 3.5, -6.9, 5, 1, 0.16, 'hazard');
    this.addBox(4.5, 3.5, -6.9, 5, 1, 0.16, 'hazard');
    this.addBox(6.9, 3.5, 0, 0.16, 1, 13.6, 'hazard');
    this.addBox(-6.9, 3.5, -4.5, 0.16, 1, 4.8, 'hazard');
    this.addBox(-6.9, 3.5, 4.5, 0.16, 1, 4.8, 'hazard');

    // Cầu thang phía nam
    for (let i = 0; i < 7; i++) {
      const h = (i + 1) * 0.5;
      const z = 12.5 - i * 0.86;
      this.addBox(0, 0, z, 3.4, h, 0.9, 'metal', { surface: 'metal' });
    }
    // Cầu thang phía tây
    for (let i = 0; i < 7; i++) {
      const h = (i + 1) * 0.5;
      const x = -12.5 + i * 0.86;
      this.addBox(x, 0, 0, 0.9, h, 3.4, 'metal', { surface: 'metal' });
    }

    // Vật tư trên bệ
    this.addBox(2.5, 3.5, -2.5, 1.6, 1.6, 1.6, 'crate', { surface: 'wood' });
    this.addBox(-3, 3.5, 2.6, 1.4, 1.4, 1.4, 'crate', { surface: 'wood' });
  }

  buildCatwalk() {
    // Sàn catwalk phía đông
    this.addBox(32, 4.3, 0, 3.6, 0.4, 52, 'metal', { surface: 'metal' });
    for (const z of [-20, 0, 20]) {
      this.addBox(32, 0, z, 0.8, 4.3, 0.8, 'metal', { surface: 'metal' });
    }
    // Lan can ngoài
    this.addBox(33.7, 4.7, 0, 0.14, 1.1, 52, 'hazard', { surface: 'metal' });
    // Lan can trong, chừa lối xuống ở z ~ 26
    this.addBox(30.3, 4.7, 3, 0.14, 1.1, 46, 'hazard', { surface: 'metal' });

    // Cầu thang phía bắc đi xuống
    for (let i = 0; i < 9; i++) {
      const h = (i + 1) * 0.52;
      const z = 34.5 - i * 1.0;
      this.addBox(32, 0, z, 3.4, h, 1.0, 'metal', { surface: 'metal' });
    }
    // Lối lên thứ hai ở giữa
    for (let i = 0; i < 9; i++) {
      const h = (i + 1) * 0.52;
      const x = 22.5 + i * 1.0;
      this.addBox(x, 0, 24, 1.0, h, 3.4, 'metal', { surface: 'metal' });
    }
    this.addBox(20, 0, 24, 1.4, 1.4, 1.4, 'crate', { surface: 'wood' });
  }

  addContainer(x, y, z, materialKey) {
    // Container 6.4 x 2.6 x 2.8
    this.addBox(x, y, z, 6.4, 2.6, 2.8, materialKey, { surface: 'metal' });
    this.addLightStrip(x, y + 2.45, z + 1.42, 5.8, 0.1, 0.04, 0x2b2f33);
  }

  raycast(origin, dir, maxDist) {
    return raycastAABB(origin, dir, maxDist, this.colliders);
  }

  randomSpawn(minDistFrom = null, minDist = 18) {
    const candidates = this.spawns.filter(
      (s) => !minDistFrom || s.pos.distanceTo(minDistFrom) > minDist,
    );
    return pick(candidates.length ? candidates : this.spawns);
  }
}
