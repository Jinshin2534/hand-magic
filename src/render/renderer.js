import * as THREE from 'three/webgpu';

export async function createRenderer(canvas) {
  const renderer = new THREE.WebGPURenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0); // 透過：背景のカメラ映像を透かす
  await renderer.init();
  return renderer;
}
