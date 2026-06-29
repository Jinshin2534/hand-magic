export const LM = {
  WRIST: 0,
  THUMB_CMC: 1, THUMB_MCP: 2, THUMB_IP: 3, THUMB_TIP: 4,
  INDEX_MCP: 5, INDEX_PIP: 6, INDEX_DIP: 7, INDEX_TIP: 8,
  MIDDLE_MCP: 9, MIDDLE_PIP: 10, MIDDLE_DIP: 11, MIDDLE_TIP: 12,
  RING_MCP: 13, RING_PIP: 14, RING_DIP: 15, RING_TIP: 16,
  PINKY_MCP: 17, PINKY_PIP: 18, PINKY_DIP: 19, PINKY_TIP: 20,
};

export const Gesture = { PAR: 'PAR', CHOKI: 'CHOKI', GU: 'GU', NONE: 'NONE' };

function dist(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = (a.z || 0) - (b.z || 0);
  return Math.hypot(dx, dy, dz);
}

// tipがpipより手首から遠ければ「伸展」とみなす（係数1.1でマージン）
export function fingerExtended(landmarks, tipIdx, pipIdx) {
  const wrist = landmarks[LM.WRIST];
  return dist(landmarks[tipIdx], wrist) > dist(landmarks[pipIdx], wrist) * 1.1;
}

export function fingerStates(landmarks) {
  return {
    index: fingerExtended(landmarks, LM.INDEX_TIP, LM.INDEX_PIP),
    middle: fingerExtended(landmarks, LM.MIDDLE_TIP, LM.MIDDLE_PIP),
    ring: fingerExtended(landmarks, LM.RING_TIP, LM.RING_PIP),
    pinky: fingerExtended(landmarks, LM.PINKY_TIP, LM.PINKY_PIP),
  };
}

export function classify(landmarks) {
  if (!landmarks || landmarks.length < 21) return Gesture.NONE;
  const f = fingerStates(landmarks);
  const count = [f.index, f.middle, f.ring, f.pinky].filter(Boolean).length;
  if (count >= 4) return Gesture.PAR;
  if (count <= 1) return Gesture.GU;
  if (f.index && f.middle && !f.ring && !f.pinky) return Gesture.CHOKI;
  return Gesture.NONE;
}

// 連続Nフレーム同じ形が出て初めて確定値を更新するヒステリシス
export function createGestureSmoother(stableFrames = 4) {
  let current = Gesture.NONE;
  let candidate = Gesture.NONE;
  let streak = 0;
  let initialized = false;
  return function push(raw) {
    if (!initialized) { current = raw; candidate = raw; initialized = true; return current; }
    if (raw === current) { candidate = current; streak = 0; return current; }
    if (raw === candidate) streak++; else { candidate = raw; streak = 1; }
    if (streak >= stableFrames) { current = candidate; streak = 0; }
    return current;
  };
}
