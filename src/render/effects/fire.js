import * as THREE from 'three/webgpu';

// 加算合成スプライトのGPUパーティクルで炎を表現（WebGPUで安定動作）
function flameTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,240,180,1)');
  grd.addColorStop(0.4, 'rgba(255,150,40,0.9)');
  grd.addColorStop(1, 'rgba(255,40,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createFire(scene) {
  const MAX = 600;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: flameTexture(), size: 0.5, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffffff,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  const parts = []; // {p:Vector3, v:Vector3, life}
  let head = 0;

  function emit(origin, dir, power) {
    const n = Math.ceil(2 + power * 6);
    const d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(origin.x, origin.y, origin.z);
      const v = d.clone().multiplyScalar(2 + power * 3)
        .add(new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5) + 0.5, (Math.random() - 0.5)));
      parts[head % MAX] = { p, v, life: 0.5 + Math.random() * 0.3 };
      head++;
    }
  }

  function update(dt) {
    for (const pt of parts) {
      if (!pt || pt.life <= 0) continue;
      pt.life -= dt; pt.p.addScaledVector(pt.v, dt); pt.v.multiplyScalar(0.92);
    }
    let k = 0;
    for (let i = 0; i < MAX; i++) {
      const pt = parts[i];
      if (pt && pt.life > 0) { pos[k * 3] = pt.p.x; pos[k * 3 + 1] = pt.p.y; pos[k * 3 + 2] = pt.p.z; k++; }
    }
    for (let j = k; j < MAX; j++) { pos[j * 3] = 0; pos[j * 3 + 1] = 0; pos[j * 3 + 2] = 9999; }
    geo.getAttribute('position').needsUpdate = true;
  }

  return { emit, update };
}
