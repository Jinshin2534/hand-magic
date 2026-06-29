import * as THREE from 'three/webgpu';
import { toNDC } from '../lib/mapping.js';

export function createScene(renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, -1);

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const key = new THREE.PointLight(0xffffff, 30, 0, 2);
  key.position.set(2, 3, 2);
  scene.add(key);

  // 正規化ランドマーク(鏡像前) → 指定深度のワールド座標
  function unproject(point, { depth = -3 } = {}) {
    const ndc = toNDC(point); // x鏡像・y反転
    const v = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(camera);
    const dir = v.sub(camera.position).normalize();
    const dist = (depth - camera.position.z) / dir.z;
    return camera.position.clone().add(dir.multiplyScalar(dist));
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  return { scene, camera, unproject, resize };
}
