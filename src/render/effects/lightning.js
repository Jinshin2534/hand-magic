import * as THREE from 'three/webgpu';

function jagged(a, b, segments = 6, jitter = 0.25) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    if (i !== 0 && i !== segments) {
      p.x += (Math.random() - 0.5) * jitter;
      p.y += (Math.random() - 0.5) * jitter;
      p.z += (Math.random() - 0.5) * jitter;
    }
    pts.push(p);
  }
  return pts;
}

export function createLightning(scene) {
  const bolts = []; // { line, life }
  const mat = new THREE.LineBasicMaterial({ color: 0xbbddff, transparent: true, blending: THREE.AdditiveBlending });

  function strike(origin, points) {
    const o = new THREE.Vector3(origin.x, origin.y, origin.z);
    let prev = o;
    for (const pt of points) {
      const target = new THREE.Vector3(pt.x, pt.y, pt.z);
      const geo = new THREE.BufferGeometry().setFromPoints(jagged(prev, target));
      const line = new THREE.Line(geo, mat.clone());
      scene.add(line);
      bolts.push({ line, life: 0.15 });
      prev = target;
    }
  }

  function update(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      b.line.material.opacity = Math.max(0, b.life / 0.15);
      if (b.life <= 0) { scene.remove(b.line); b.line.geometry.dispose(); b.line.material.dispose(); bolts.splice(i, 1); }
    }
  }
  return { strike, update };
}
