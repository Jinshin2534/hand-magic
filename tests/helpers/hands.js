// 21点ランドマークを生成。各指は手首から放射状に伸ばし、
// extended=true なら tip を遠く(0.20)、false なら近く(0.05)に置く。
// これにより gesture.js の「tip距離 > pip距離*1.1」判定が決定的になる。
const WRIST = { x: 0.5, y: 0.92, z: 0 };

// 指ごとの方向（画面上向き=yマイナス方向へ広がる）
const DIRS = {
  thumb:  { x: -0.6, y: -0.5 },
  index:  { x: -0.2, y: -1.0 },
  middle: { x:  0.0, y: -1.05 },
  ring:   { x:  0.2, y: -1.0 },
  pinky:  { x:  0.4, y: -0.9 },
};

function pt(dir, r) {
  return { x: WRIST.x + dir.x * r, y: WRIST.y + dir.y * r, z: 0 };
}

// flags: { index, middle, ring, pinky, thumb } 各boolean（省略時false）
export function buildHand(flags = {}) {
  const lm = new Array(21).fill(null);
  lm[0] = { ...WRIST };
  const place = (mcp, pip, dip, tip, dir, extended) => {
    lm[mcp] = pt(dir, 0.06);
    lm[pip] = pt(dir, 0.10);
    lm[dip] = pt(dir, extended ? 0.15 : 0.07);
    lm[tip] = pt(dir, extended ? 0.20 : 0.05);
  };
  // thumb: 1 cmc,2 mcp,3 ip,4 tip
  place(1, 2, 3, 4, DIRS.thumb, !!flags.thumb);
  place(5, 6, 7, 8, DIRS.index, !!flags.index);
  place(9, 10, 11, 12, DIRS.middle, !!flags.middle);
  place(13, 14, 15, 16, DIRS.ring, !!flags.ring);
  place(17, 18, 19, 20, DIRS.pinky, !!flags.pinky);
  return lm;
}

export const HANDS = {
  par:   () => buildHand({ index: true, middle: true, ring: true, pinky: true, thumb: true }),
  choki: () => buildHand({ index: true, middle: true }),
  gu:    () => buildHand({}),
};
