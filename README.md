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
