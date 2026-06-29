import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

// wasm/モデルはまずCDNから取得（オフライン化したい場合は public/ にvendorしてパス差し替え）
const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export async function createHandLandmarker({ numHands = 2 } = {}) {
  const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
  return HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numHands,
  });
}

export function detect(landmarker, video, timestampMs) {
  const res = landmarker.detectForVideo(video, timestampMs);
  const out = [];
  const L = res.landmarks ?? [];
  for (let i = 0; i < L.length; i++) {
    out.push({
      landmarks: L[i],
      handedness: res.handednesses?.[i]?.[0]?.categoryName ?? 'Unknown',
    });
  }
  return out;
}
