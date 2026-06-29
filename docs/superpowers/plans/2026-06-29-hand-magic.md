# ユビサキ魔法（hand-magic）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Webカメラに手をかざすと指先から魔法（炎/雷/氷）が出て、目の前の的を撃ち分けて壊して遊ぶARサンドボックスを作る。

**Architecture:** 純粋ロジック（手の形判定・座標変換・属性ステートマシン・当たり判定・的の状態更新・フレーム合成）を `src/lib/` に切り出してVitestでTDD。MediaPipe HandLandmarkerでカメラから手のランドマークを取得し、three.js r185（WebGPU/TSL）で透過キャンバスに魔法・的を描画してカメラ映像に重ねる。`app.js` が毎フレーム tracking→lib→render を配線し、カメラ無しでも `window.__app.feedLandmarks()` で駆動・検証できる。

**Tech Stack:** Vite + 素のJS（ESM）、three.js r185（`three/webgpu` + `three/tsl`）、`@mediapipe/tasks-vision`、Vitest、pnpm。

## Global Constraints

- **three.js は r185（`three@0.185.0`）を使用。** WebGPUは `three/webgpu`、TSLは `three/tsl` から import する。
- **WebGPU必須**（主にChrome/Edge/新しめのSafari）。`navigator.gpu` が無い環境では描画せず案内を出す。
- **全処理は端末内で完結。** カメラ映像・推論結果を外部送信しない（MediaPipeのwasm/モデル取得を除く）。UIに明示する。
- **素のJS（ESM）。** フレームワーク不使用。純粋ロジックは `src/lib/` に置きVitestでテスト。
- **dev ポートは 5195。**
- **座標規約（全タスク共通）:**
  - MediaPipeランドマークは正規化座標 `x,y∈[0,1]`（x右・y下）、`z` は相対深度。21点・最大2手。
  - セルフィ鏡像のため画面/3Dへ写すときは `x' = 1 - x`。
  - 3Dワールドは右手系・カメラは原点付近で −z 方向を向く。的は z<0（手前奥）に配置。
- **属性/状態の文字列は列挙の値で統一**（`Element.FIRE==='FIRE'` 等）。タスク間で名前を変えない。

---

## File Structure

```
hand-magic/
├─ index.html                # エントリHTML（起動UIのマウント先 + canvas）
├─ package.json
├─ vite.config.js            # server.port=5195 + vitest設定
├─ public/                   # （任意）MediaPipe wasm/モデルをvendorする場合の置き場
├─ src/
│  ├─ main.js                # 起動UI・カメラ許可・WebGPUチェック → app起動
│  ├─ app.js                 # 毎フレーム配線・window.__app公開・eventsをrenderへ
│  ├─ lib/                   # ★純粋ロジック（Vitest）
│  │  ├─ gesture.js
│  │  ├─ mapping.js
│  │  ├─ elements.js
│  │  ├─ hit.js
│  │  ├─ targets.js
│  │  └─ pipeline.js
│  ├─ tracking/
│  │  ├─ camera.js
│  │  └─ handLandmarker.js
│  └─ render/
│     ├─ renderer.js
│     ├─ scene.js
│     ├─ targets.js
│     ├─ handOverlay.js
│     └─ effects/
│        ├─ fire.js
│        ├─ lightning.js
│        └─ frost.js
├─ tests/
│  ├─ helpers/hands.js       # 手のランドマーク・フィクスチャ生成
│  └─ lib/*.test.js
└─ docs/superpowers/{specs,plans}/
```

---

## Task 1: プロジェクト基盤（scaffolding）

**Files:**
- Create: `package.json`
- Create: `vite.config.js`
- Create: `index.html`
- Create: `src/main.js`（仮）
- Create: `.gitignore`

**Interfaces:**
- Consumes: なし
- Produces: `pnpm dev`（http://localhost:5195 で空ページ）、`pnpm test`（Vitestが起動し0件でも成功）。後続タスクが依存するディレクトリ構成。

- [ ] **Step 1: package.json を作成**

```json
{
  "name": "hand-magic",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "three": "0.185.0",
    "@mediapipe/tasks-vision": "^0.10.18"
  },
  "devDependencies": {
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  }
}
```

> 注: `@mediapipe/tasks-vision` の正確な最新版は `pnpm add` 時に解決される。`three` は r185 = `0.185.0` を固定。

- [ ] **Step 2: vite.config.js を作成（dev port + Vitest設定）**

```js
/// <reference types="vitest" />
import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5195, host: true },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
```

- [ ] **Step 3: index.html と仮の main.js、.gitignore を作成**

`index.html`:
```html
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ユビサキ魔法</title>
    <style>
      html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
    </style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

`src/main.js`（仮・後でTask 14で本実装）:
```js
document.getElementById('app').textContent = 'ユビサキ魔法 — setup OK';
```

`.gitignore`:
```
node_modules/
dist/
.DS_Store
```

- [ ] **Step 4: 依存をインストールして dev/test が動くことを確認**

Run:
```bash
cd hand-magic && pnpm install && pnpm test && pnpm dev
```
Expected:
- `pnpm test` → "No test files found" でも exit 0（Vitestが起動する）。
- `pnpm dev` → http://localhost:5195 で「ユビサキ魔法 — setup OK」が表示。確認後 Ctrl-C。

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: scaffold Vite + Vitest project (hand-magic)"
```

---

## Task 2: lib/gesture.js — 手の形判定

**Files:**
- Create: `tests/helpers/hands.js`
- Create: `tests/lib/gesture.test.js`
- Create: `src/lib/gesture.js`

**Interfaces:**
- Consumes: なし
- Produces:
  - `LM`（ランドマークindex定数）
  - `Gesture = { PAR:'PAR', CHOKI:'CHOKI', GU:'GU', NONE:'NONE' }`
  - `fingerStates(landmarks) -> { index, middle, ring, pinky: boolean }`
  - `classify(landmarks) -> Gesture値`
  - `createGestureSmoother(stableFrames=4) -> (rawGesture) -> 確定Gesture`
  - `tests/helpers/hands.js`: `buildHand({ index, middle, ring, pinky, thumb }) -> landmarks[21]`（後続タスクでも再利用）

- [ ] **Step 1: テスト用フィクスチャ `tests/helpers/hands.js` を作成**

```js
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
```

- [ ] **Step 2: 失敗するテスト `tests/lib/gesture.test.js` を作成**

```js
import { describe, it, expect } from 'vitest';
import { classify, fingerStates, Gesture, createGestureSmoother } from '../../src/lib/gesture.js';
import { HANDS, buildHand } from '../helpers/hands.js';

describe('classify', () => {
  it('パー（5本伸展）→ PAR', () => {
    expect(classify(HANDS.par())).toBe(Gesture.PAR);
  });
  it('チョキ（人差し+中指）→ CHOKI', () => {
    expect(classify(HANDS.choki())).toBe(Gesture.CHOKI);
  });
  it('グー（全屈曲）→ GU', () => {
    expect(classify(HANDS.gu())).toBe(Gesture.GU);
  });
  it('ランドマーク不足 → NONE', () => {
    expect(classify([])).toBe(Gesture.NONE);
    expect(classify(null)).toBe(Gesture.NONE);
  });
});

describe('fingerStates', () => {
  it('伸展している指だけ true', () => {
    const f = fingerStates(buildHand({ index: true, pinky: true }));
    expect(f).toEqual({ index: true, middle: false, ring: false, pinky: true });
  });
});

describe('createGestureSmoother', () => {
  it('stableFrames未満の単発ノイズでは確定値が変わらない', () => {
    const push = createGestureSmoother(3);
    expect(push(Gesture.GU)).toBe(Gesture.GU);   // 初回はそのまま確定扱い
    expect(push(Gesture.PAR)).toBe(Gesture.GU);  // 1フレーム目
    expect(push(Gesture.GU)).toBe(Gesture.GU);   // ノイズ解消
  });
  it('stableFrames連続で新しい形に確定する', () => {
    const push = createGestureSmoother(3);
    push(Gesture.GU);
    expect(push(Gesture.PAR)).toBe(Gesture.GU);
    expect(push(Gesture.PAR)).toBe(Gesture.GU);
    expect(push(Gesture.PAR)).toBe(Gesture.PAR); // 3連続で確定
  });
});
```

- [ ] **Step 3: テスト失敗を確認**

Run: `pnpm test -- tests/lib/gesture.test.js`
Expected: FAIL（`classify is not a function` など、`src/lib/gesture.js` 未作成）

- [ ] **Step 4: `src/lib/gesture.js` を実装**

```js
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
```

- [ ] **Step 5: テスト成功を確認**

Run: `pnpm test -- tests/lib/gesture.test.js`
Expected: PASS（全ケース green）

- [ ] **Step 6: Commit**

```bash
git add src/lib/gesture.js tests/lib/gesture.test.js tests/helpers/hands.js
git commit -m "feat(lib): hand gesture classification with hysteresis"
```

---

## Task 3: lib/mapping.js — 座標変換とスムージング

**Files:**
- Create: `tests/lib/mapping.test.js`
- Create: `src/lib/mapping.js`

**Interfaces:**
- Consumes: なし
- Produces:
  - `mirrorX(nx) -> number`（`1 - nx`）
  - `toScreen(landmark, width, height) -> { x, y }`（鏡像済みピクセル）
  - `toNDC(landmark) -> { x, y }`（x鏡像・y反転、各 [-1,1]）
  - `smooth(prev, next, alpha=0.4) -> { x, y, z }`（指数移動平均。prevがnullならnextのコピー）

- [ ] **Step 1: 失敗するテスト `tests/lib/mapping.test.js` を作成**

```js
import { describe, it, expect } from 'vitest';
import { mirrorX, toScreen, toNDC, smooth } from '../../src/lib/mapping.js';

describe('mirrorX', () => {
  it('0.25 → 0.75', () => expect(mirrorX(0.25)).toBeCloseTo(0.75));
});

describe('toScreen', () => {
  it('鏡像してピクセルへ', () => {
    expect(toScreen({ x: 0.25, y: 0.5 }, 800, 600)).toEqual({ x: 600, y: 300 });
  });
});

describe('toNDC', () => {
  it('中央は (0,0)', () => {
    const p = toNDC({ x: 0.5, y: 0.5 });
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(0);
  });
  it('左上の入力(0,0)は 鏡像で右上(1,1)', () => {
    const p = toNDC({ x: 0, y: 0 });
    expect(p.x).toBeCloseTo(1);
    expect(p.y).toBeCloseTo(1);
  });
});

describe('smooth', () => {
  it('prev=null は next のコピー', () => {
    expect(smooth(null, { x: 1, y: 2, z: 3 })).toEqual({ x: 1, y: 2, z: 3 });
  });
  it('alphaぶん next へ寄る', () => {
    const r = smooth({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 0.5);
    expect(r.x).toBeCloseTo(5);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `pnpm test -- tests/lib/mapping.test.js`
Expected: FAIL（`src/lib/mapping.js` 未作成）

- [ ] **Step 3: `src/lib/mapping.js` を実装**

```js
export function mirrorX(nx) { return 1 - nx; }

export function toScreen(landmark, width, height) {
  return { x: mirrorX(landmark.x) * width, y: landmark.y * height };
}

export function toNDC(landmark) {
  return { x: mirrorX(landmark.x) * 2 - 1, y: -(landmark.y * 2 - 1) };
}

export function smooth(prev, next, alpha = 0.4) {
  if (!prev) return { x: next.x, y: next.y, z: next.z ?? 0 };
  return {
    x: prev.x + (next.x - prev.x) * alpha,
    y: prev.y + (next.y - prev.y) * alpha,
    z: (prev.z ?? 0) + ((next.z ?? 0) - (prev.z ?? 0)) * alpha,
  };
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `pnpm test -- tests/lib/mapping.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/mapping.js tests/lib/mapping.test.js
git commit -m "feat(lib): coordinate mapping (mirror/screen/NDC) and smoothing"
```

---

## Task 4: lib/elements.js — 属性と発射ステートマシン

**Files:**
- Create: `tests/lib/elements.test.js`
- Create: `src/lib/elements.js`

**Interfaces:**
- Consumes: `Gesture`（gesture.js）
- Produces:
  - `Element = { FIRE:'FIRE', LIGHTNING:'LIGHTNING', FROST:'FROST', NONE:'NONE' }`
  - `gestureToElement(gesture) -> Element値`（PAR→FIRE, CHOKI→LIGHTNING, GU→FROST, それ以外→NONE）
  - `createCaster(opts) -> update(gesture, motion, dt) -> intent`
    - `motion = { speed:number, forward:number }`
    - `intent = { element, action:'stream'|'burst'|'none', power:number }`
    - opts: `{ thrustThreshold=0.04, cooldown=0.5, lightningInterval=0.12 }`

- [ ] **Step 1: 失敗するテスト `tests/lib/elements.test.js` を作成**

```js
import { describe, it, expect } from 'vitest';
import { Gesture } from '../../src/lib/gesture.js';
import { Element, gestureToElement, createCaster } from '../../src/lib/elements.js';

describe('gestureToElement', () => {
  it('形→属性の対応', () => {
    expect(gestureToElement(Gesture.PAR)).toBe(Element.FIRE);
    expect(gestureToElement(Gesture.CHOKI)).toBe(Element.LIGHTNING);
    expect(gestureToElement(Gesture.GU)).toBe(Element.FROST);
    expect(gestureToElement(Gesture.NONE)).toBe(Element.NONE);
  });
});

describe('createCaster: 炎', () => {
  it('パーの間は stream を出し続ける', () => {
    const up = createCaster();
    const i = up(Gesture.PAR, { speed: 0.1, forward: 0 }, 0.016);
    expect(i.element).toBe(Element.FIRE);
    expect(i.action).toBe('stream');
    expect(i.power).toBeGreaterThan(0);
  });
});

describe('createCaster: 雷', () => {
  it('lightningInterval ごとに burst（連続フレームでは間引かれる）', () => {
    const up = createCaster({ lightningInterval: 0.1 });
    const a = up(Gesture.CHOKI, { speed: 0 }, 0.05); // 0.05 < 0.1 → まだ
    const b = up(Gesture.CHOKI, { speed: 0 }, 0.06); // 累計0.11 → burst
    expect(a.action).toBe('none');
    expect(b.action).toBe('burst');
    expect(b.element).toBe(Element.LIGHTNING);
  });
});

describe('createCaster: 氷', () => {
  it('溜め不足や前方突き無しでは発射しない', () => {
    const up = createCaster({ thrustThreshold: 0.04 });
    const i = up(Gesture.GU, { speed: 0, forward: 0 }, 0.3); // charge=0.3だが forward=0
    expect(i.action).toBe('none');
  });
  it('溜め＋前方突きで burst、その後クールダウン中は出ない', () => {
    const up = createCaster({ thrustThreshold: 0.04, cooldown: 0.5 });
    up(Gesture.GU, { forward: 0 }, 0.3);                       // charge=0.3
    const fire = up(Gesture.GU, { forward: 0.1 }, 0.016);      // 突き → burst
    expect(fire.action).toBe('burst');
    expect(fire.element).toBe(Element.FROST);
    const blocked = up(Gesture.GU, { forward: 0.1 }, 0.016);   // cooldown中
    expect(blocked.action).toBe('none');
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `pnpm test -- tests/lib/elements.test.js`
Expected: FAIL（`src/lib/elements.js` 未作成）

- [ ] **Step 3: `src/lib/elements.js` を実装**

```js
import { Gesture } from './gesture.js';

export const Element = { FIRE: 'FIRE', LIGHTNING: 'LIGHTNING', FROST: 'FROST', NONE: 'NONE' };

const MAP = {
  [Gesture.PAR]: Element.FIRE,
  [Gesture.CHOKI]: Element.LIGHTNING,
  [Gesture.GU]: Element.FROST,
};

export function gestureToElement(gesture) {
  return MAP[gesture] ?? Element.NONE;
}

export function createCaster({ thrustThreshold = 0.04, cooldown = 0.5, lightningInterval = 0.12 } = {}) {
  let charge = 0;
  let cd = 0;
  let ltimer = 0;

  return function update(gesture, motion = {}, dt) {
    cd = Math.max(0, cd - dt);
    const element = gestureToElement(gesture);
    const speed = motion.speed ?? 0;
    const forward = motion.forward ?? 0;

    if (element === Element.FIRE) {
      charge = 0; ltimer = 0;
      return { element, action: 'stream', power: Math.min(1, 0.4 + speed * 5) };
    }
    if (element === Element.LIGHTNING) {
      charge = 0;
      ltimer -= dt;
      if (ltimer <= 0) { ltimer = lightningInterval; return { element, action: 'burst', power: 1 }; }
      return { element, action: 'none', power: 0 };
    }
    if (element === Element.FROST) {
      ltimer = 0;
      charge = Math.min(1, charge + dt);
      if (cd === 0 && forward > thrustThreshold && charge > 0.2) {
        const power = charge; charge = 0; cd = cooldown;
        return { element, action: 'burst', power };
      }
      return { element, action: 'none', power: 0 };
    }
    charge = 0; ltimer = 0;
    return { element: Element.NONE, action: 'none', power: 0 };
  };
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `pnpm test -- tests/lib/elements.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/elements.js tests/lib/elements.test.js
git commit -m "feat(lib): element mapping and per-hand casting state machine"
```

---

## Task 5: lib/hit.js — 当たり判定の幾何

**Files:**
- Create: `tests/lib/hit.test.js`
- Create: `src/lib/hit.js`

**Interfaces:**
- Consumes: なし（ターゲットは `{ id, pos:{x,y,z} }` の配列）
- Produces:
  - `coneHits(origin, dir, targets, {range=6, halfAngleRad=0.5}) -> [{ id, dist }]`（炎）
  - `chainHits(origin, targets, {range=8, chainRadius=2.5, maxChain=4}) -> [{ id }]`（雷：最寄り→連鎖）
  - `radiusHits(origin, targets, radius) -> [{ id, dist, push:{x,y,z} }]`（氷：半径内＋押し出し方向）

- [ ] **Step 1: 失敗するテスト `tests/lib/hit.test.js` を作成**

```js
import { describe, it, expect } from 'vitest';
import { coneHits, chainHits, radiusHits } from '../../src/lib/hit.js';

const T = (id, x, y, z) => ({ id, pos: { x, y, z } });

describe('coneHits', () => {
  it('正面・範囲内のみヒット、横や遠方は外れる', () => {
    const origin = { x: 0, y: 0, z: 0 };
    const dir = { x: 0, y: 0, z: -1 };
    const targets = [
      T('front', 0, 0, -3),   // 正面
      T('side', 3, 0, -0.2),  // ほぼ真横
      T('far', 0, 0, -50),    // 遠すぎ
    ];
    const ids = coneHits(origin, dir, targets).map(h => h.id);
    expect(ids).toContain('front');
    expect(ids).not.toContain('side');
    expect(ids).not.toContain('far');
  });
});

describe('chainHits', () => {
  it('最寄りから近接ターゲットへ連鎖する', () => {
    const origin = { x: 0, y: 0, z: 0 };
    const targets = [
      T('a', 0, 0, -1),    // 最寄り
      T('b', 1, 0, -1),    // a から距離1
      T('c', 2, 0, -1),    // b から距離1
      T('far', 20, 0, -1), // 連鎖外
    ];
    const ids = chainHits(origin, targets, { chainRadius: 1.5, maxChain: 4 }).map(h => h.id);
    expect(ids).toEqual(['a', 'b', 'c']);
  });
  it('範囲内に何も無ければ空', () => {
    expect(chainHits({ x: 0, y: 0, z: 0 }, [T('x', 0, 0, -100)], { range: 5 })).toEqual([]);
  });
});

describe('radiusHits', () => {
  it('半径内のみ、押し出し方向は外向き', () => {
    const origin = { x: 0, y: 0, z: 0 };
    const targets = [T('near', 1, 0, 0), T('out', 10, 0, 0)];
    const hits = radiusHits(origin, targets, 2);
    expect(hits.map(h => h.id)).toEqual(['near']);
    expect(hits[0].push.x).toBeCloseTo(1);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `pnpm test -- tests/lib/hit.test.js`
Expected: FAIL（`src/lib/hit.js` 未作成）

- [ ] **Step 3: `src/lib/hit.js` を実装**

```js
function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
function len(v) { return Math.hypot(v.x, v.y, v.z); }
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
function norm(v) { const l = len(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; }

export function coneHits(origin, dir, targets, { range = 6, halfAngleRad = 0.5 } = {}) {
  const d = norm(dir);
  const cosLimit = Math.cos(halfAngleRad);
  const out = [];
  for (const t of targets) {
    const v = sub(t.pos, origin);
    const dist = len(v);
    if (dist > range || dist < 1e-4) continue;
    if (dot(norm(v), d) >= cosLimit) out.push({ id: t.id, dist });
  }
  return out;
}

export function chainHits(origin, targets, { range = 8, chainRadius = 2.5, maxChain = 4 } = {}) {
  const inRange = targets.filter((t) => len(sub(t.pos, origin)) <= range);
  if (!inRange.length) return [];
  inRange.sort((a, b) => len(sub(a.pos, origin)) - len(sub(b.pos, origin)));
  const chain = [inRange[0]];
  const used = new Set([inRange[0].id]);
  while (chain.length < maxChain) {
    const last = chain[chain.length - 1];
    let next = null, best = Infinity;
    for (const t of targets) {
      if (used.has(t.id)) continue;
      const dd = len(sub(t.pos, last.pos));
      if (dd <= chainRadius && dd < best) { best = dd; next = t; }
    }
    if (!next) break;
    chain.push(next); used.add(next.id);
  }
  return chain.map((t) => ({ id: t.id }));
}

export function radiusHits(origin, targets, radius) {
  const out = [];
  for (const t of targets) {
    const v = sub(t.pos, origin);
    const d = len(v);
    if (d <= radius) out.push({ id: t.id, dist: d, push: norm(v) });
  }
  return out;
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `pnpm test -- tests/lib/hit.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/hit.js tests/lib/hit.test.js
git commit -m "feat(lib): hit geometry (cone/chain/radius)"
```

---

## Task 6: lib/targets.js — 的の状態とフィールド更新

**Files:**
- Create: `tests/lib/targets.test.js`
- Create: `src/lib/targets.js`

**Interfaces:**
- Consumes: なし
- Produces:
  - `TargetState = { NORMAL:'normal', BURNING:'burning', FROZEN:'frozen', BROKEN:'broken' }`
  - `spawnTarget(rng=Math.random) -> target`
    - `target = { id, pos:{x,y,z}, vel:{x,y,z}, state, heat, freeze, hp }`
  - `createField({count=8, rng=Math.random}) -> field { targets, count, rng }`
  - `updateField(field, dt, hits=[]) -> events[]`
    - `hits` item: `{ id, element, power, push? }`
    - `events` item: `{ type:'shatter'|'spark'|'freeze'|'spawn', ... }`（破壊/再湧きで field.targets を書き換える）

- [ ] **Step 1: 失敗するテスト `tests/lib/targets.test.js` を作成**

```js
import { describe, it, expect } from 'vitest';
import { createField, updateField, spawnTarget, TargetState } from '../../src/lib/targets.js';
import { Element } from '../../src/lib/elements.js';

// 決定的RNG（mulberry32）
function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('createField', () => {
  it('指定数のターゲットを作る', () => {
    const f = createField({ count: 5, rng: rng32(1) });
    expect(f.targets).toHaveLength(5);
    expect(f.targets[0].state).toBe(TargetState.NORMAL);
  });
});

describe('updateField: 雷', () => {
  it('十分な雷ヒットで破壊され shatter イベント＋再湧きで数が保たれる', () => {
    const f = createField({ count: 3, rng: rng32(2) });
    const id = f.targets[0].id;
    let events = updateField(f, 0.1, [{ id, element: Element.LIGHTNING, power: 1 }]); // hp1→0.5 spark
    events = updateField(f, 0.1, [{ id, element: Element.LIGHTNING, power: 1 }]);      // 0.5→0 shatter
    expect(events.some((e) => e.type === 'shatter')).toBe(true);
    expect(f.targets).toHaveLength(3); // 再湧きで維持
  });
});

describe('updateField: 氷→炎', () => {
  it('氷で凍結、もう一度氷で粉砕。凍結中は炎で解凍', () => {
    const f = createField({ count: 1, rng: rng32(3) });
    let id = f.targets[0].id;
    updateField(f, 0.1, [{ id, element: Element.FROST, power: 1, push: { x: 1, y: 0, z: 0 } }]);
    expect(f.targets[0].state).toBe(TargetState.FROZEN);

    // 炎で解凍（破壊せずNORMALへ）
    updateField(f, 0.1, [{ id, element: Element.FIRE, power: 0.1 }]);
    expect(f.targets[0].state).not.toBe(TargetState.FROZEN);
  });
});

describe('updateField: 炎', () => {
  it('加熱が閾値を超えると破壊', () => {
    const f = createField({ count: 1, rng: rng32(4) });
    const id = f.targets[0].id;
    let broke = false;
    for (let i = 0; i < 60 && !broke; i++) {
      const ev = updateField(f, 0.1, [{ id, element: Element.FIRE, power: 1 }]);
      broke = ev.some((e) => e.type === 'shatter');
    }
    expect(broke).toBe(true);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `pnpm test -- tests/lib/targets.test.js`
Expected: FAIL（`src/lib/targets.js` 未作成）

- [ ] **Step 3: `src/lib/targets.js` を実装**

```js
import { Element } from './elements.js';

export const TargetState = { NORMAL: 'normal', BURNING: 'burning', FROZEN: 'frozen', BROKEN: 'broken' };

let nextId = 1;

export function spawnTarget(rng = Math.random) {
  return {
    id: nextId++,
    pos: { x: (rng() * 2 - 1) * 4, y: (rng() * 2 - 1) * 2.5 + 0.5, z: -3 - rng() * 3 },
    vel: { x: (rng() * 2 - 1) * 0.2, y: (rng() * 2 - 1) * 0.1, z: 0 },
    state: TargetState.NORMAL,
    heat: 0, freeze: 0, hp: 1,
  };
}

export function createField({ count = 8, rng = Math.random } = {}) {
  const targets = [];
  for (let i = 0; i < count; i++) targets.push(spawnTarget(rng));
  return { targets, count, rng };
}

export function updateField(field, dt, hits = []) {
  const events = [];
  const byId = new Map(field.targets.map((t) => [t.id, t]));

  for (const h of hits) {
    const t = byId.get(h.id);
    if (!t || t.state === TargetState.BROKEN) continue;
    const power = h.power ?? 1;

    if (h.element === Element.FIRE) {
      if (t.state === TargetState.FROZEN) { t.state = TargetState.NORMAL; t.freeze = 0; continue; } // 解凍
      t.heat += power * dt * 1.5;
      t.state = TargetState.BURNING;
      if (t.heat >= 1) { t.state = TargetState.BROKEN; events.push({ type: 'shatter', cause: 'FIRE', pos: { ...t.pos } }); }
    } else if (h.element === Element.LIGHTNING) {
      t.hp -= 0.5;
      if (t.hp <= 0) { t.state = TargetState.BROKEN; events.push({ type: 'shatter', cause: 'LIGHTNING', pos: { ...t.pos } }); }
      else events.push({ type: 'spark', pos: { ...t.pos } });
    } else if (h.element === Element.FROST) {
      if (t.state === TargetState.FROZEN) { t.state = TargetState.BROKEN; events.push({ type: 'shatter', cause: 'FROST', pos: { ...t.pos } }); }
      else { t.state = TargetState.FROZEN; t.freeze = 1; events.push({ type: 'freeze', pos: { ...t.pos } }); }
      if (h.push) { t.vel.x += h.push.x * power * 2; t.vel.y += h.push.y * power * 2; t.vel.z += h.push.z * power * 2; }
    }
  }

  for (const t of field.targets) {
    if (t.state === TargetState.BROKEN) continue;
    const slow = t.state === TargetState.FROZEN ? 0.2 : 1;
    t.pos.x += t.vel.x * dt * slow; t.pos.y += t.vel.y * dt * slow; t.pos.z += t.vel.z * dt * slow;
    if (t.pos.x > 5) t.vel.x = -Math.abs(t.vel.x);
    if (t.pos.x < -5) t.vel.x = Math.abs(t.vel.x);
    if (t.pos.y > 3.5) t.vel.y = -Math.abs(t.vel.y);
    if (t.pos.y < -1.5) t.vel.y = Math.abs(t.vel.y);
  }

  const alive = field.targets.filter((t) => t.state !== TargetState.BROKEN);
  while (alive.length < field.count) {
    const n = spawnTarget(field.rng);
    alive.push(n);
    events.push({ type: 'spawn', id: n.id });
  }
  field.targets = alive;
  return events;
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `pnpm test -- tests/lib/targets.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/targets.js tests/lib/targets.test.js
git commit -m "feat(lib): target field state + element reactions + respawn"
```

---

## Task 7: lib/pipeline.js — フレーム合成（lib統合の心臓）

**Files:**
- Create: `tests/lib/pipeline.test.js`
- Create: `src/lib/pipeline.js`

**Interfaces:**
- Consumes: `classify`（gesture）、`Element`（elements）、`coneHits/chainHits/radiusHits`（hit）、`updateField`（targets）
- Produces:
  - `hitsForIntent(intent, origin, dir, targets) -> hits[]`（intent.elementで分岐）
  - `computeFrame(hands, field, dt, deps) -> { hands, hits, events }`
    - `hands` 入力 item: `{ landmarks, smoother?, caster }`（smoother/casterはタスク2,4の生成物）
    - `deps = { unproject(point)->{x,y,z}, handDir(landmarks)->{x,y,z}, motion(hand)->{speed,forward}, fingertipIndex=8 }`
    - 戻り `hands` item: `{ gesture, element, origin, dir, intent }`

- [ ] **Step 1: 失敗するテスト `tests/lib/pipeline.test.js` を作成**

```js
import { describe, it, expect } from 'vitest';
import { computeFrame } from '../../src/lib/pipeline.js';
import { createField } from '../../src/lib/targets.js';
import { createCaster, Element } from '../../src/lib/elements.js';
import { TargetState } from '../../src/lib/targets.js';
import { HANDS } from '../helpers/hands.js';

function rng32(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 指先を原点・正面に向ける単純な deps
const deps = {
  unproject: () => ({ x: 0, y: 0, z: 0 }),
  handDir: () => ({ x: 0, y: 0, z: -1 }),
  motion: () => ({ speed: 0.1, forward: 0 }),
  fingertipIndex: 8,
};

describe('computeFrame', () => {
  it('パーの手が正面の的を炎で加熱する', () => {
    const field = createField({ count: 1, rng: rng32(7) });
    field.targets[0].pos = { x: 0, y: 0, z: -2 }; // 正面・範囲内に固定
    const hands = [{ landmarks: HANDS.par(), caster: createCaster() }];
    const out = computeFrame(hands, field, 0.1, deps);
    expect(out.hands[0].element).toBe(Element.FIRE);
    expect(out.hits.some((h) => h.element === Element.FIRE)).toBe(true);
    expect(field.targets[0].state).toBe(TargetState.BURNING);
  });

  it('手が無ければ何も起きない', () => {
    const field = createField({ count: 2, rng: rng32(8) });
    const out = computeFrame([], field, 0.1, deps);
    expect(out.hits).toHaveLength(0);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `pnpm test -- tests/lib/pipeline.test.js`
Expected: FAIL（`src/lib/pipeline.js` 未作成）

- [ ] **Step 3: `src/lib/pipeline.js` を実装**

```js
import { classify } from './gesture.js';
import { Element } from './elements.js';
import { coneHits, chainHits, radiusHits } from './hit.js';
import { updateField } from './targets.js';

export function hitsForIntent(intent, origin, dir, targets) {
  if (!intent || intent.action === 'none') return [];
  if (intent.element === Element.FIRE) return coneHits(origin, dir, targets);
  if (intent.element === Element.LIGHTNING) return chainHits(origin, targets);
  if (intent.element === Element.FROST) return radiusHits(origin, targets, 1.5 + intent.power * 2);
  return [];
}

export function computeFrame(hands, field, dt, deps) {
  const fingertipIndex = deps.fingertipIndex ?? 8;
  const hitList = [];
  const handOut = [];

  for (const h of hands) {
    const raw = classify(h.landmarks);
    const gesture = h.smoother ? h.smoother(raw) : raw;
    const tip = h.landmarks?.[fingertipIndex];
    const origin = tip ? deps.unproject(tip) : null;
    const dir = deps.handDir ? deps.handDir(h.landmarks) : { x: 0, y: 0, z: -1 };
    const motion = deps.motion ? deps.motion(h) : { speed: 0, forward: 0 };
    const intent = h.caster(gesture, motion, dt);

    if (origin) {
      for (const hit of hitsForIntent(intent, origin, dir, field.targets)) {
        hitList.push({ ...hit, element: intent.element, power: intent.power });
      }
    }
    handOut.push({ gesture, element: intent.element, origin, dir, intent });
  }

  const events = updateField(field, dt, hitList);
  return { hands: handOut, hits: hitList, events };
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `pnpm test`（全lib通し）
Expected: PASS（gesture/mapping/elements/hit/targets/pipeline 全green）

- [ ] **Step 5: Commit**

```bash
git add src/lib/pipeline.js tests/lib/pipeline.test.js
git commit -m "feat(lib): per-frame pipeline composing gesture→element→hit→targets"
```

---

## Task 8: tracking — カメラ + MediaPipe HandLandmarker

**Files:**
- Create: `src/tracking/camera.js`
- Create: `src/tracking/handLandmarker.js`

**Interfaces:**
- Consumes: `@mediapipe/tasks-vision`
- Produces:
  - `startCamera(video, {width,height}) -> Promise<MediaStream>`
  - `createHandLandmarker({numHands=2}) -> Promise<HandLandmarker>`
  - `detect(landmarker, video, timestampMs) -> [{ landmarks:[{x,y,z}*21], handedness:'Left'|'Right' }]`

> ⚠️ ヘッドレス不可（カメラ必須）。検証は実Chromeで行う。

- [ ] **Step 1: `src/tracking/camera.js` を実装**

```js
export async function startCamera(video, { width = 1280, height = 720 } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width, height, facingMode: 'user' },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  return stream;
}
```

- [ ] **Step 2: `src/tracking/handLandmarker.js` を実装**

```js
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
```

> 注: tasks-vision のAPI（`FilesetResolver.forVisionTasks` / `HandLandmarker.createFromOptions` / `detectForVideo` / 結果の `landmarks`・`handednesses`）はインストール版で確認すること。形が違えば `detect()` の正規化部分だけ直す。

- [ ] **Step 3: 一時的な確認用フックを main.js に置いて手検出を目視**

`src/main.js` を一時的に差し替え:
```js
import { startCamera } from './tracking/camera.js';
import { createHandLandmarker, detect } from './tracking/handLandmarker.js';

const video = document.createElement('video');
video.playsInline = true; video.muted = true;
const out = document.createElement('pre');
out.style.cssText = 'position:fixed;top:8px;left:8px;color:#0f0;font:12px monospace;z-index:9';
document.body.append(out);

(async () => {
  await startCamera(video);
  const lm = await createHandLandmarker({ numHands: 2 });
  let last = -1;
  const loop = () => {
    const ts = performance.now();
    if (ts !== last) {
      const hands = detect(lm, video, ts);
      out.textContent = `hands: ${hands.length}\n` +
        hands.map((h) => `${h.handedness} tip=(${h.landmarks[8].x.toFixed(2)},${h.landmarks[8].y.toFixed(2)})`).join('\n');
      last = ts;
    }
    requestAnimationFrame(loop);
  };
  loop();
})();
```

- [ ] **Step 4: 実Chromeで手動検証**

Run: `pnpm dev` → Chromeで http://localhost:5195 を開く。
Expected:
- カメラ許可ダイアログ → 許可。
- 画面左上に `hands: 1`（手をかざすと）と指先座標が更新表示される。両手で `hands: 2`。
- コンソールに致命的エラーが出ていない。

確認できたら main.js の一時コードは破棄してよい（Task 14で本実装）。

- [ ] **Step 5: Commit**

```bash
git add src/tracking/camera.js src/tracking/handLandmarker.js
git commit -m "feat(tracking): webcam + MediaPipe HandLandmarker glue"
```

---

## Task 9: render — WebGPUレンダラ + シーン + AR背景

**Files:**
- Create: `src/render/renderer.js`
- Create: `src/render/scene.js`

**Interfaces:**
- Consumes: `three/webgpu`
- Produces:
  - `createRenderer(canvas) -> Promise<WebGPURenderer>`
  - `createScene(renderer) -> { scene, camera, unproject(point,{depth})->{x,y,z}, resize() }`
    - `unproject` は MediaPipe正規化座標（鏡像前）を受け取り、指定深度のワールド座標へ。lib側の `mapping.toNDC` を使う。

> ⚠️ WebGPU必須。検証は実Chrome。

- [ ] **Step 1: `src/render/renderer.js` を実装**

```js
import * as THREE from 'three/webgpu';

export async function createRenderer(canvas) {
  const renderer = new THREE.WebGPURenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0); // 透過：背景のカメラ映像を透かす
  await renderer.init();
  return renderer;
}
```

> 注: r185 の WebGPU入口が `three/webgpu`・クラス名 `WebGPURenderer`・`await renderer.init()` であることをインストール版で確認。

- [ ] **Step 2: `src/render/scene.js` を実装**

```js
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
```

- [ ] **Step 3: 一時確認コードで「カメラ映像の上に立方体」を表示**

`src/main.js` を一時差し替え（カメラ背景 + 回転する箱）:
```js
import * as THREE from 'three/webgpu';
import { startCamera } from './tracking/camera.js';
import { createRenderer } from './render/renderer.js';
import { createScene } from './render/scene.js';

const video = document.createElement('video');
video.playsInline = true; video.muted = true;
video.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1);z-index:0';
document.body.append(video);

const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:1';
document.body.append(canvas);

(async () => {
  await startCamera(video);
  const renderer = await createRenderer(canvas);
  const { scene, camera } = createScene(renderer);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xff5522 }));
  box.position.set(0, 0, -3);
  scene.add(box);
  const loop = () => { box.rotation.y += 0.02; renderer.render(scene, camera); requestAnimationFrame(loop); };
  loop();
})();
```

- [ ] **Step 4: 実Chromeで手動検証**

Run: `pnpm dev` → Chrome。
Expected:
- 鏡像のカメラ映像が背景に出て、その手前にオレンジの箱が回転。
- WebGPUエラーがコンソールに無い。`navigator.gpu` 非対応ブラウザでは箱が出ない（Task 14で案内を実装）。

確認できたら一時コードは破棄。

- [ ] **Step 5: Commit**

```bash
git add src/render/renderer.js src/render/scene.js
git commit -m "feat(render): WebGPU renderer + scene + AR background + unproject"
```

---

## Task 10: render/targets.js — 的メッシュと破壊バースト

**Files:**
- Create: `src/render/targets.js`

**Interfaces:**
- Consumes: `three/webgpu`、`field`（lib/targets）、`events`（lib/targets, pipeline）、`TargetState`
- Produces:
  - `createTargetRenderer(scene) -> { syncFromField(field), applyEvents(events), update(dt) }`
    - `syncFromField`: field.targets と内部メッシュを対応づけ（id基準で生成/位置反映/状態で色）
    - `applyEvents`: `shatter` で破片バースト、`freeze`/`spark` で軽い演出

> ⚠️ 目視検証。`window.__app.feedLandmarks` 連携はTask 14。

- [ ] **Step 1: `src/render/targets.js` を実装**

```js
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
```

- [ ] **Step 2: 一時確認コードで的を表示・自動で壊す**

`src/main.js` 一時差し替え（背景・レンダラはTask 9のものを流用 + field更新）:
```js
import { startCamera } from './tracking/camera.js';
import { createRenderer } from './render/renderer.js';
import { createScene } from './render/scene.js';
import { createField, updateField } from './lib/targets.js';
import { createTargetRenderer } from './render/targets.js';
import { Element } from './lib/elements.js';

const video = document.createElement('video'); video.playsInline = true; video.muted = true;
video.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1);z-index:0';
const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:1';
document.body.append(video, canvas);

(async () => {
  await startCamera(video);
  const renderer = await createRenderer(canvas);
  const { scene, camera } = createScene(renderer);
  const field = createField({ count: 8 });
  const tr = createTargetRenderer(scene);
  let prev = performance.now(), acc = 0;
  const loop = () => {
    const now = performance.now(); const dt = Math.min(0.05, (now - prev) / 1000); prev = now; acc += dt;
    // 2秒ごとに先頭ターゲットを雷で破壊して破片を確認
    let hits = [];
    if (acc > 2) { acc = 0; const t = field.targets[0]; if (t) hits = [{ id: t.id, element: Element.LIGHTNING, power: 1 }, { id: t.id, element: Element.LIGHTNING, power: 1 }]; }
    const events = updateField(field, dt, hits);
    tr.syncFromField(field); tr.applyEvents(events); tr.update(dt);
    renderer.render(scene, camera); requestAnimationFrame(loop);
  };
  loop();
})();
```

- [ ] **Step 3: 実Chromeで手動検証**

Run: `pnpm dev` → Chrome。
Expected:
- カメラ映像の手前に水色の多面体が8個ふわふわ浮遊。
- 2秒ごとに1個が弾けて黄色い破片が飛び散り、別の的が再湧きして数が保たれる。

確認後、一時コードは破棄。

- [ ] **Step 4: Commit**

```bash
git add src/render/targets.js
git commit -m "feat(render): target meshes + shatter/spark bursts"
```

---

## Task 11: render/handOverlay.js — 手の骨格オーバーレイ（2D）

**Files:**
- Create: `src/render/handOverlay.js`

**Interfaces:**
- Consumes: `mapping.toScreen`（lib）
- Produces:
  - `createHandOverlay(canvas2d) -> { draw(handsLandmarks), setVisible(bool), resize() }`
    - `handsLandmarks`: `[{ landmarks }]`。鏡像済みスクリーン座標で点と骨を描く。

> ⚠️ 目視検証。WebGPUと別の2D canvasに描く（描画競合を避ける）。

- [ ] **Step 1: `src/render/handOverlay.js` を実装**

```js
import { toScreen } from '../lib/mapping.js';

const BONES = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17],
];

export function createHandOverlay(canvas) {
  const ctx = canvas.getContext('2d');
  let visible = true;

  function resize() {
    canvas.width = window.innerWidth * (window.devicePixelRatio || 1);
    canvas.height = window.innerHeight * (window.devicePixelRatio || 1);
  }
  resize();
  window.addEventListener('resize', resize);

  function draw(hands) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!visible) return;
    const W = canvas.width, H = canvas.height;
    for (const h of hands) {
      const lm = h.landmarks;
      ctx.strokeStyle = 'rgba(120,220,255,0.7)'; ctx.lineWidth = 3;
      for (const [a, b] of BONES) {
        const pa = toScreen(lm[a], W, H), pb = toScreen(lm[b], W, H);
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const p of lm) { const s = toScreen(p, W, H); ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  function setVisible(v) { visible = v; if (!v) ctx.clearRect(0, 0, canvas.width, canvas.height); }
  return { draw, setVisible, resize };
}
```

- [ ] **Step 2: 実Chromeで手動検証（Task 8のtracking一時コードに重ねる）**

一時的に `src/main.js` でカメラ+landmarker（Task 8 Step3）に加え、2D canvasを重ねて `createHandOverlay(canvas2d).draw(hands)` を毎フレーム呼ぶ。
Run: `pnpm dev` → Chrome。
Expected:
- 自分の手に青い骨格と白い関節点が重なって追従する（鏡像で左右が自然）。

確認後、一時コードは破棄。

- [ ] **Step 3: Commit**

```bash
git add src/render/handOverlay.js
git commit -m "feat(render): 2D hand skeleton overlay"
```

---

## Task 12: render/effects/fire.js — 炎（r185 Volumetric + フォールバック）

**Files:**
- Create: `src/render/effects/fire.js`

**Interfaces:**
- Consumes: `three/webgpu`, `three/tsl`
- Produces:
  - `createFire(scene) -> { emit(origin, dir, power), update(dt) }`
    - `emit`: その地点・方向に炎を継続的に足す（streamで毎フレーム呼ばれる想定）
    - インターフェースは volumetric / fallback どちらの実装でも同一に保つ

> ⚠️ 目視検証。**まず r185 の volumetric 火炎を調べ、難しければ TSLパーティクル炎にフォールバック**（インターフェースは固定）。

- [ ] **Step 1: r185 の volumetric 火炎/ライティングのAPIを調査**

Run:
```bash
ls node_modules/three/examples/jsm | grep -iE 'volume|fire|smoke' || true
grep -rilE 'volumetric|fire' node_modules/three/examples/jsm | head -20
```
確認すること:
- volumetric 火炎の example/addon の正確なファイルパスと export 名。
- それが `WebGPURenderer` + TSL前提か、必要なノード（`VolumetricLightingModel` 等）。
- three.js公式の examples ページ（webgpu_volumetric / webgpu_fire 系）も併せて参照。

調査結果から実装可能と判断できれば Step 2a、難しい/不安定なら Step 2b（フォールバック）。**どちらを採用したかコミットメッセージに明記する。**

- [ ] **Step 2a（採用可能な場合）: volumetric 火炎で `createFire` を実装**

調査で判明した正確な import / セットアップに置き換えて実装する。骨子:
```js
import * as THREE from 'three/webgpu';
// import { /* 調査で判明したnode群 */ } from 'three/tsl';
// import { /* volumetric fire addon */ } from 'three/addons/....js';

export function createFire(scene) {
  // 調査結果に沿って volumetric 火炎オブジェクトを生成し scene に追加。
  // emit() で発生源の位置/向き/強さを更新、update(dt) で時間発展。
  const emitters = []; // {obj, life}
  function emit(origin, dir, power) { /* 火炎ボリュームの位置・強度を更新/追加 */ }
  function update(dt) { /* 寿命・ノイズ時間の更新 */ }
  return { emit, update };
}
```
> volumetric実装が確定するまでは Step 2b のフォールバックを先にコミットして全体を通し、その後 volumetric に差し替えるのが安全。

- [ ] **Step 2b（フォールバック）: TSLパーティクル炎で `createFire` を実装**

```js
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
```

- [ ] **Step 3: 実Chromeで手動検証（emitを定点で呼ぶ一時コード）**

`src/main.js` 一時差し替え: Task 9の背景+シーンに `createFire(scene)` を足し、毎フレーム `fire.emit({x:0,y:-0.5,z:-3},{x:0,y:1,z:0},1); fire.update(dt)` を呼ぶ。
Expected: 画面中央付近から炎が継続的に立ち上る（加算合成で明るい）。

確認後、一時コードは破棄。

- [ ] **Step 4: Commit**

```bash
git add src/render/effects/fire.js
git commit -m "feat(render): fire effect (TSL particle fallback / volumetric upgrade)"
```

---

## Task 13: render/effects/lightning.js + frost.js — 雷と氷

**Files:**
- Create: `src/render/effects/lightning.js`
- Create: `src/render/effects/frost.js`

**Interfaces:**
- Consumes: `three/webgpu`
- Produces:
  - `createLightning(scene) -> { strike(origin, points), update(dt) }`
    - `strike`: origin から経由点列（連鎖ヒットのワールド座標配列）へジグザグの稲妻を一瞬描く
  - `createFrost(scene) -> { burst(origin, power), update(dt) }`
    - `burst`: origin から冷気の波（広がって消える球/リング）を出す

> ⚠️ 目視検証。

- [ ] **Step 1: `src/render/effects/lightning.js` を実装**

```js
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
```

- [ ] **Step 2: `src/render/effects/frost.js` を実装**

```js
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
```

- [ ] **Step 3: 実Chromeで手動検証（定点で strike/burst を周期実行）**

一時コードで Task 9 のシーンに両effectを足し、1秒ごとに `lightning.strike({x:0,y:0,z:0}, [{x:1,y:0,z:-3},{x:2,y:0.5,z:-3}])` と `frost.burst({x:-1,y:0,z:-3},1)` を呼ぶ。
Expected: 一瞬光るジグザグの稲妻と、広がって消える氷の波が見える。

確認後、一時コードは破棄。

- [ ] **Step 4: Commit**

```bash
git add src/render/effects/lightning.js src/render/effects/frost.js
git commit -m "feat(render): lightning bolts and frost shockwave effects"
```

---

## Task 14: app.js — オーケストレーション + window.__app

**Files:**
- Create: `src/app.js`

**Interfaces:**
- Consumes: tracking（camera/handLandmarker）、render（renderer/scene/targets/handOverlay/effects）、lib（pipeline/targets/elements/gesture/mapping）
- Produces:
  - `createApp({ canvas3d, canvas2d, video, useCamera=true }) -> Promise<app>`
    - `app.start()` / `app.stop()`
    - `window.__app = { feedLandmarks(hands), state, setOverlay(bool), destroyedCount }`
    - `feedLandmarks(hands)`: `[{landmarks, handedness}]` を1フレーム分注入してパイプラインを進める（カメラ無し検証用）

> ⚠️ ここが配線の本体。pure合成は lib/pipeline（テスト済）。app.jsは「カメラ→pipeline→render」をつなぐ薄いグルー＋motion計算＋effect発火。

- [ ] **Step 1: `src/app.js` を実装**

```js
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
```

- [ ] **Step 2: カメラ無し駆動の手動検証（feedLandmarks）**

一時的に `src/main.js` で video/canvas3d/canvas2d を作って `createApp({...,useCamera:false}).then(a=>a.start())` を呼ぶ。
Chromeのコンソールで:
```js
// パーの手を正面に注入（helpers/hands.js のparと同等の21点を貼るか、簡易に index/middle/ring/pinky を伸ばした手を作る）
__app.feedLandmarks([{ handedness:'Right', landmarks: /* 21点 */ }]);
__app.state;          // targets と destroyed を確認
```
Expected:
- `__app.state.targets` が8件。
- 炎の手を数フレーム注入すると正面の的が BURNING→shatter し `destroyed` が増える。
- WebGPUの炎/破片が描画される。

> 21点を手で貼るのが面倒な場合、`tests/helpers/hands.js` の `HANDS.par()` をブラウザに読み込ませる一時exportを使う。

- [ ] **Step 3: 実Chromeでカメラあり検証**

一時 main.js を `useCamera:true` にして `pnpm dev`。
Expected: 手をかざす→パーで炎、チョキで雷、グー溜め→突きで氷。的が壊れる。両手同時可。

確認後、一時コードは破棄（Task 15で本番 main.js）。

- [ ] **Step 4: Commit**

```bash
git add src/app.js
git commit -m "feat(app): orchestration loop, motion calc, effect firing, __app test hook"
```

---

## Task 15: main.js + HUD + 起動/対応チェック

**Files:**
- Modify: `src/main.js`（本実装）
- Modify: `index.html`（HUD要素・スタイル）

**Interfaces:**
- Consumes: `createApp`（app.js）
- Produces: 起動UI（カメラ許可ボタン）、WebGPU/カメラ非対応の案内、HUD（属性チップ・撃破カウンタ・オーバーレイトグル）、プライバシー注記

- [ ] **Step 1: `index.html` に背景video・2canvas・HUDを追加**

```html
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ユビサキ魔法</title>
    <style>
      html, body { margin: 0; height: 100%; background: #050507; overflow: hidden; font-family: system-ui, sans-serif; color: #fff; }
      #video { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); z-index: 0; }
      #gl { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 1; }
      #overlay2d { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none; }
      #hud { position: fixed; top: 12px; left: 12px; z-index: 3; display: none; gap: 8px; align-items: center; }
      #hud .chip { background: rgba(0,0,0,0.5); border-radius: 999px; padding: 6px 12px; font-size: 13px; }
      #toggle { position: fixed; top: 12px; right: 12px; z-index: 3; display: none; }
      #start { position: fixed; inset: 0; z-index: 5; display: grid; place-content: center; gap: 16px; text-align: center; background: radial-gradient(circle at 50% 40%, #16161f, #050507); }
      #start h1 { font-size: 28px; margin: 0; }
      #start p { opacity: 0.8; font-size: 14px; max-width: 28em; line-height: 1.6; }
      #start button { font-size: 16px; padding: 12px 24px; border-radius: 999px; border: 0; cursor: pointer; background: #ff6a3d; color: #fff; }
      .hidden { display: none !important; }
    </style>
  </head>
  <body>
    <video id="video" playsinline muted></video>
    <canvas id="gl"></canvas>
    <canvas id="overlay2d"></canvas>

    <div id="hud">
      <span class="chip" id="chip-count">撃破 0</span>
      <span class="chip">✋炎 / ✌️雷 / ✊氷</span>
    </div>
    <label id="toggle"><input type="checkbox" id="overlay-toggle" checked /> 手の表示</label>

    <div id="start">
      <h1>ユビサキ魔法</h1>
      <p>カメラに手をかざすと指先から魔法が出ます。✋パーで炎、✌️チョキで雷、✊グーは溜めて前に突き出すと氷の衝撃波。映像は端末内だけで処理し、外部には送りません。</p>
      <button id="start-btn">カメラを許可して始める</button>
      <p id="start-error" style="color:#ff9; min-height: 1.5em;"></p>
    </div>

    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

- [ ] **Step 2: `src/main.js` を本実装**

```js
import { createApp } from './app.js';

const $ = (id) => document.getElementById(id);
const startScreen = $('start');
const startBtn = $('start-btn');
const startError = $('start-error');

function fail(msg) { startError.textContent = msg; }

startBtn.addEventListener('click', async () => {
  startError.textContent = '';
  if (!navigator.gpu) { fail('このブラウザはWebGPU非対応です。ChromeかEdgeの最新版で開いてください。'); return; }
  startBtn.disabled = true; startBtn.textContent = '起動中…';
  try {
    const app = await createApp({
      canvas3d: $('gl'),
      canvas2d: $('overlay2d'),
      video: $('video'),
      useCamera: true,
    });
    app.start();
    startScreen.classList.add('hidden');
    $('hud').style.display = 'flex';
    $('toggle').style.display = 'block';

    $('overlay-toggle').addEventListener('change', (e) => window.__app.setOverlay(e.target.checked));

    // 撃破カウンタの更新
    setInterval(() => { $('chip-count').textContent = `撃破 ${window.__app?.destroyedCount ?? 0}`; }, 300);
  } catch (err) {
    console.error(err);
    startBtn.disabled = false; startBtn.textContent = 'カメラを許可して始める';
    if (err && (err.name === 'NotAllowedError' || err.name === 'NotFoundError')) {
      fail('カメラを使用できませんでした。許可されているか確認して、もう一度お試しください。');
    } else {
      fail('起動に失敗しました。コンソールを確認してください。');
    }
  }
});
```

- [ ] **Step 3: 実Chromeで通し手動検証**

Run: `pnpm dev` → Chrome。
Expected:
- タイトル画面 →「カメラを許可して始める」→ 許可 → ゲーム開始。
- パー/チョキ/グーで炎/雷/氷が撃ち分けられ、的が壊れ「撃破 N」が増える。
- 「手の表示」チェックで骨格オーバーレイON/OFF。
- 別ブラウザ（WebGPU非対応想定）や許可拒否で、それぞれ案内文が出る。

- [ ] **Step 4: Commit**

```bash
git add index.html src/main.js
git commit -m "feat(ui): start screen, WebGPU/camera gating, HUD, overlay toggle"
```

---

## Task 16: README + 仕上げ

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: なし
- Produces: 起動手順・操作説明・既知の制約

- [ ] **Step 1: `README.md` を作成**

```markdown
# ユビサキ魔法（hand-magic）

Webカメラに手をかざすと、指先から魔法（炎・雷・氷）が出るARサンドボックス。
three.js r185（WebGPU）+ MediaPipe HandLandmarker。**映像は端末内だけで処理します。**

## 操作
- ✋ パー → 🔥 炎（噴射）
- ✌️ チョキ → ⚡ 雷（連鎖）
- ✊ グー → ❄️ 氷（溜めて前に突き出すと衝撃波）
- 両手同時に別属性を出せます。

## 動かす
```bash
pnpm install
pnpm dev   # http://localhost:5195 を Chrome / Edge で開く
```
WebGPU対応ブラウザ（Chrome/Edge最新版）が必要です。

## テスト
```bash
pnpm test  # src/lib の純粋ロジック
```

## 構成
- `src/lib/` … 純粋ロジック（手の形・座標・属性・当たり判定・的・フレーム合成）。Vitestでテスト。
- `src/tracking/` … カメラ + MediaPipe。
- `src/render/` … WebGPUレンダラ・的・エフェクト・手の骨格。
- `src/app.js` … 配線。`window.__app.feedLandmarks()` でカメラ無し検証可。
```

- [ ] **Step 2: 全テスト・dev最終確認**

Run: `pnpm test && pnpm dev`
Expected: 全テストgreen。Chromeで一通り遊べる。

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add README (usage, controls, structure)"
```

---

## Self-Review（計画の自己点検）

**1. Spec coverage（設計書の各項目に対応タスクがあるか）:**
- コンセプト/AR合成 → Task 9（透過レンダラ+背景）, 15（合成UI）
- 操作モデル（パー/チョキ/グー→炎/雷/氷、両手、溜め突き） → Task 2,4,7,14
- 的と属性反応（燃える/連鎖/凍る・吹き飛ぶ・再湧き） → Task 6,10,14
- 画面・HUD・起動フロー・WebGPU/カメラ案内・プライバシー → Task 15
- モジュール構成（lib/tracking/render/app） → Task 1〜16で網羅
- r185 WebGPU/TSL・volumetric火炎（フォールバック明記） → Task 9,12
- MediaPipe → Task 8
- テスト方針（lib=Vitest、カメラ/WebGPU=手動＋feedLandmarks） → 各libタスク + Task 14
- リスク（炎フォールバック・ジッタ・対応案内・プライバシー） → Task 12,2(ヒステリシス),15

→ 主要要件はすべて対応タスクあり。

**2. Placeholder scan:** 各コードステップに実コードを記載。volumetric火炎のみ「調査→実装 or フォールバック」だが、フォールバックの完全コードを掲載しているため空欄ではない。

**3. Type consistency:**
- `Element.FIRE/LIGHTNING/FROST/NONE`、`Gesture.PAR/CHOKI/GU/NONE`、`TargetState.normal/burning/frozen/broken` を全タスクで統一。
- `intent = {element, action, power}`、hits item `{id, element, power, push?}`、events `{type,...}` をhit/targets/pipeline/appで一致。
- `createCaster().update(gesture, motion, dt)`・`computeFrame(hands, field, dt, deps)` の引数順をapp.jsの呼び出しと一致。
- 色定数（STATE_COLOR / 各effect）は最終的な正しい16進値で記載済み。

問題は検出・修正済み。
