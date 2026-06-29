import { startCamera } from './tracking/camera.js';
import { createHandLandmarker, detect } from './tracking/handLandmarker.js';
import { createRenderer } from './render/renderer.js';
import { createScene } from './render/scene.js';
import { createTargetRenderer } from './render/targets.js';
import { createHandOverlay } from './render/handOverlay.js';
import { createFire } from './render/effects/fire.js';
import { createLightning } from './render/effects/lightning.js';
import { createFrost } from './render/effects/frost.js';
import { createField } from './lib/targets.js';
import { computeFrame } from './lib/pipeline.js';
import { createCaster, Element } from './lib/elements.js';
import { createGestureSmoother } from './lib/gesture.js';

export async function createApp({ canvas3d, canvas2d, video, useCamera = true }) {
  const renderer = await createRenderer(canvas3d);
  const view = createScene(renderer);
  const targetRenderer = createTargetRenderer(view.scene);
  const overlay = createHandOverlay(canvas2d);
  const fire = createFire(view.scene);
  const lightning = createLightning(view.scene);
  const frost = createFrost(view.scene);
  const field = createField({ count: 8 });

  let landmarker = null;
  if (useCamera) { await startCamera(video); landmarker = await createHandLandmarker({ numHands: 2 }); }

  // handednessごとに smoother/caster/前フレーム指先 を保持
  const handCtx = new Map(); // key -> { smoother, caster, prevTip }
  function ctxFor(key) {
    if (!handCtx.has(key)) handCtx.set(key, { smoother: createGestureSmoother(4), caster: createCaster(), prevTip: null });
    return handCtx.get(key);
  }

  let destroyed = 0;
  let running = false;
  let prev = performance.now();

  // 入力 hands（[{landmarks,handedness}]）→ pipeline → render
  function step(rawHands, dt) {
    const hands = rawHands.map((h, i) => {
      const key = h.handedness ?? `h${i}`;
      const c = ctxFor(key);
      // motion: 指先(index tip=8)の前フレーム差分から speed と forward(=画面手前向き)を概算
      const tip = h.landmarks?.[8];
      let speed = 0, forward = 0;
      if (tip && c.prevTip) {
        const dx = tip.x - c.prevTip.x, dy = tip.y - c.prevTip.y, dz = (tip.z ?? 0) - (c.prevTip.z ?? 0);
        speed = Math.hypot(dx, dy) / Math.max(dt, 1e-3);
        forward = (-dz); // MediaPipeはカメラに近いほどzが小さい → 前方突き出しで負方向
      }
      c.prevTip = tip ? { x: tip.x, y: tip.y, z: tip.z ?? 0 } : c.prevTip;
      return { landmarks: h.landmarks, smoother: c.smoother, caster: c.caster, _motion: { speed, forward } };
    });

    const deps = {
      unproject: (p) => view.unproject(p, { depth: -3 }),
      handDir: () => ({ x: 0, y: 0, z: -1 }), // 簡易：常に画面奥へ。後で手のひら法線に改良可
      motion: (h) => h._motion,
      fingertipIndex: 8,
    };

    const out = computeFrame(hands, field, dt, deps);

    // 発射インテント → effect発火
    for (const h of out.hands) {
      if (!h.origin) continue;
      if (h.element === Element.FIRE && h.intent.action === 'stream') fire.emit(h.origin, h.dir, h.intent.power);
      if (h.element === Element.LIGHTNING && h.intent.action === 'burst') {
        const pts = out.hits.filter((x) => x.element === Element.LIGHTNING)
          .map((x) => field.targets.find((t) => t.id === x.id)).filter(Boolean).map((t) => t.pos);
        if (pts.length) lightning.strike(h.origin, pts);
      }
      if (h.element === Element.FROST && h.intent.action === 'burst') frost.burst(h.origin, h.intent.power);
    }

    destroyed += out.events.filter((e) => e.type === 'shatter').length;

    targetRenderer.syncFromField(field);
    targetRenderer.applyEvents(out.events);
    targetRenderer.update(dt);
    fire.update(dt); lightning.update(dt); frost.update(dt);
    overlay.draw(rawHands);
    renderer.render(view.scene, view.camera);

    if (window.__app) window.__app.destroyedCount = destroyed;
    return out;
  }

  function loop() {
    if (!running) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    let rawHands = [];
    if (landmarker && video.readyState >= 2) rawHands = detect(landmarker, video, now);
    step(rawHands, dt);
    requestAnimationFrame(loop);
  }

  const app = {
    start() { running = true; prev = performance.now(); loop(); },
    stop() { running = false; },
  };

  // 検証フック：カメラ無しでも1フレーム進められる
  window.__app = {
    feedLandmarks(rawHands) { step(rawHands ?? [], 1 / 60); },
    get state() { return { targets: field.targets, destroyed }; },
    setOverlay(v) { overlay.setVisible(v); },
    destroyedCount: 0,
  };

  return app;
}
