import * as THREE from 'three/webgpu';
import { TargetState } from '../lib/targets.js';

const STATE_COLOR = {
  [TargetState.NORMAL]: 0x66ccff,   // 'normal'
  [TargetState.BURNING]: 0xff6622,  // 'burning'
  [TargetState.FROZEN]: 0x88ddff,   // 'frozen'
};

export function createTargetRenderer(scene) {
  const meshes = new Map(); // id -> Mesh
  const bursts = [];        // { points, life }

  const geo = new THREE.IcosahedronGeometry(0.35, 0);

  function ensure(t) {
    let m = meshes.get(t.id);
    if (!m) {
      m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: STATE_COLOR[TargetState.NORMAL], roughness: 0.3, metalness: 0.1,
        emissive: 0x000000,
      }));
      scene.add(m);
      meshes.set(t.id, m);
    }
    return m;
  }

  function syncFromField(field) {
    const alive = new Set(field.targets.map((t) => t.id));
    for (const [id, m] of meshes) {
      if (!alive.has(id)) { scene.remove(m); m.material.dispose(); meshes.delete(id); }
    }
    for (const t of field.targets) {
      const m = ensure(t);
      m.position.set(t.pos.x, t.pos.y, t.pos.z);
      const c = STATE_COLOR[t.state] ?? STATE_COLOR[TargetState.NORMAL];
      m.material.color.setHex(c);
      m.material.emissive.setHex(t.state === TargetState.BURNING ? 0x441100 : 0x000000);
      m.rotation.x += 0.005; m.rotation.y += 0.008;
    }
  }

  function spawnBurst(pos, color) {
    const N = 40;
    const g = new THREE.BufferGeometry();
    const arr = new Float32Array(N * 3);
    const vel = [];
    for (let i = 0; i < N; i++) {
      arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
      vel.push(new THREE.Vector3((Math.random() * 2 - 1), (Math.random() * 2 - 1), (Math.random() * 2 - 1)).multiplyScalar(2));
    }
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const points = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.08, transparent: true }));
    scene.add(points);
    bursts.push({ points, vel, life: 1 });
  }

  function applyEvents(events) {
    for (const e of events) {
      if (e.type === 'shatter') {
        const color = e.cause === 'FIRE' ? 0xff6622 : e.cause === 'FROST' ? 0x88ddff : 0xffffaa;
        spawnBurst(e.pos, color);
      } else if (e.type === 'spark') {
        spawnBurst(e.pos, 0xffffaa);
      }
    }
  }

  function update(dt) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      const pos = b.points.geometry.getAttribute('position');
      for (let k = 0; k < pos.count; k++) {
        pos.setXYZ(k, pos.getX(k) + b.vel[k].x * dt, pos.getY(k) + b.vel[k].y * dt, pos.getZ(k) + b.vel[k].z * dt);
      }
      pos.needsUpdate = true;
      b.life -= dt * 1.5;
      b.points.material.opacity = Math.max(0, b.life);
      if (b.life <= 0) { scene.remove(b.points); b.points.geometry.dispose(); b.points.material.dispose(); bursts.splice(i, 1); }
    }
  }

  return { syncFromField, applyEvents, update };
}
