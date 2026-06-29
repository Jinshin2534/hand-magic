import * as THREE from 'three/webgpu';

export function createFrost(scene) {
  const waves = []; // { mesh, life }
  const geo = new THREE.SphereGeometry(1, 24, 16);

  function burst(origin, power = 1) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x99e6ff, transparent: true, opacity: 0.5, wireframe: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, origin.y, origin.z);
    mesh.scale.setScalar(0.1);
    scene.add(mesh);
    waves.push({ mesh, life: 1, max: 2 + power * 2 });
  }

  function update(dt) {
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.life -= dt * 1.5;
      const s = THREE.MathUtils.lerp(0.1, w.max, 1 - w.life);
      w.mesh.scale.setScalar(s);
      w.mesh.material.opacity = Math.max(0, w.life * 0.5);
      if (w.life <= 0) { scene.remove(w.mesh); w.mesh.material.dispose(); waves.splice(i, 1); }
    }
  }
  return { burst, update };
}
