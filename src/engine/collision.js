import * as THREE from 'three';

const _tmp = new THREE.Vector3();

/** Giao tia với hộp AABB (slab method). dir phải đã chuẩn hoá. */
export function intersectAABB(origin, dir, min, max, out = {}) {
  let tmin = -Infinity;
  let tmax = Infinity;
  let hitAxis = -1;

  for (let a = 0; a < 3; a++) {
    const o = origin.getComponent(a);
    const d = dir.getComponent(a);
    const lo = min.getComponent(a);
    const hi = max.getComponent(a);
    if (Math.abs(d) < 1e-8) {
      if (o < lo || o > hi) return null;
      continue;
    }
    let t1 = (lo - o) / d;
    let t2 = (hi - o) / d;
    if (t1 > t2) {
      const swap = t1;
      t1 = t2;
      t2 = swap;
    }
    if (t1 > tmin) {
      tmin = t1;
      hitAxis = a;
    }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  const t = tmin >= 0 ? tmin : tmax >= 0 ? 0 : null;
  if (t === null) return null;

  out.t = t;
  out.normal = out.normal || new THREE.Vector3();
  out.normal.set(0, 0, 0);
  if (hitAxis >= 0 && tmin >= 0) {
    const d = dir.getComponent(hitAxis);
    out.normal.setComponent(hitAxis, d > 0 ? -1 : 1);
  } else {
    out.normal.set(0, 1, 0);
  }
  return out;
}

export function raycastAABB(origin, dir, maxDist, colliders) {
  let best = null;
  const hit = {};
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const res = intersectAABB(origin, dir, c.min, c.max, hit);
    if (!res || res.t < 0 || res.t > maxDist) continue;
    if (!best || res.t < best.t) {
      best = {
        t: res.t,
        normal: res.normal.clone(),
        collider: c,
        point: origin.clone().addScaledVector(dir, res.t),
      };
    }
  }
  return best;
}

export function lineOfSight(from, to, colliders) {
  _tmp.subVectors(to, from);
  const dist = _tmp.length();
  if (dist < 1e-4) return true;
  _tmp.multiplyScalar(1 / dist);
  const hit = raycastAABB(from, _tmp, dist - 0.15, colliders);
  return !hit;
}

export function pointInBox(p, min, max, pad = 0) {
  return (
    p.x >= min.x - pad &&
    p.x <= max.x + pad &&
    p.y >= min.y - pad &&
    p.y <= max.y + pad &&
    p.z >= min.z - pad &&
    p.z <= max.z + pad
  );
}
