# ユビサキ魔法（hand-magic）設計書

- 日付: 2026-06-29
- 種別: 新規プロジェクト（あなたの作品置き場 `ranzo_project` 配下の小品）
- ステータス: 設計確定 → 実装プラン作成へ

## 1. コンセプト

Webカメラに手をかざすと、**自分の手の指先から魔法が噴き出す** AR サンドボックス。
目の前に浮かぶ的を、手の形（パー/チョキ/グー）を変えて属性を撃ち分けて壊して遊ぶ。
目的もスコアもない「ただ気持ちよく魔法を撃つ」体験。

- 画面の見せ方は **AR 合成**：鏡像のカメラ映像を背景に、その上に透過した three.js キャンバスを重ねて魔法を描画。
- **全処理は端末内で完結**（カメラ映像・推論結果を外部に送信しない）。これは UI でも明示する。
- 技術テーマは「**three.js r185 を使う**」。r185 の目玉である **WebGPU + TSL のボリュメトリック火炎 / Volumetric Lighting** を炎魔法の主役に据える。

## 2. スコープ（YAGNI）

含む:
- Web カメラからの片手/両手リアルタイム手検出（MediaPipe）
- 手の形 → 属性（炎/雷/氷）の判定と撃ち分け
- 指先からの魔法エフェクト（炎=volumetric、雷=連鎖、氷=衝撃波）
- 浮遊する的とその属性反応（燃える/弾ける/凍る・吹き飛ぶ）
- AR 合成表示、最小限の HUD、カメラ許可・WebGPU 非対応の案内

含まない（今回はやらない）:
- スコア・レベル・敵 AI・進行（サンドボックスのため）
- 物理エンジンの導入（軽い独自挙動で代替）
- ログイン・サーバ・保存・共有機能
- モバイル/タッチ対応の作り込み（PC + Chrome を主対象とする）

## 3. 操作モデル（手の形＝属性）

両手それぞれ独立に魔法を出せる（二刀流）。MediaPipe は最大 2 手を検出する。

| 手の形 | 属性 | 挙動 |
|---|---|---|
| ✋ パー | 🔥 炎 | 手のひら/指先からボリュメトリック火炎を**噴射し続ける**。的を加熱して燃やす |
| ✌️ チョキ | ⚡ 雷 | 指先から最寄りの的へ稲妻が走り、近くの的へ**連鎖**。即着弾・パチパチ系 |
| ✊ グー | ❄️ 氷/衝撃 | 握って**溜め** →（前に突き出すと）冷気の**衝撃波**を放ち、的を凍らせて押し飛ばす |

発射トリガー:
- 炎・雷: 手の形が安定認識され、手が画面内でアクティブな間は出しっぱなし（雷はレート制限つき）。
- 氷: グーで charge を蓄積 → 手を前方へ突き出す動き（前方向き速度のスパイク）を検知して発射 → クールダウン。
- 強さ（量・勢い）は手の移動速度に連動。
- 手の形の切り替えには**ヒステリシス**（数フレーム連続で同じ形が出てから確定）を入れ、属性のチラつきを防ぐ。

## 4. 的（サンドボックスの遊び相手）

目の前の空間に水晶/オーブが数個ふわふわ漂う。属性ごとに反応が異なる:

- 炎: 加熱（発光が増す）→ 一定で砕け散る（燃え尽き）
- 雷: 即ダメージ、近くの的へ連鎖して弾ける
- 氷/衝撃: 凍結（動きが鈍る/氷に包まれる）＋衝撃波で押し飛ぶ。凍った的は次の一撃で粉砕

壊れたら画面端から再湧きし、常に一定数を保つ。的数は調整可能。物理エンジンは使わず、ドリフト + 反発 + 押し出しの軽い独自挙動で表現する。

## 5. 画面・UX

- 背景: 鏡像にしたカメラ映像（`<video>` を CSS で水平反転、もしくは背面キャンバスに描画）。
- 前面: 透過した three.js（WebGPU）キャンバスに魔法・的・エフェクトを描画。
- HUD（最小限）:
  - 手ごとの現在属性アイコン（色つきチップ）
  - 撃破カウンタ（フィードバック用。目的ではない）
  - 手の骨格オーバーレイ表示トグル（デバッグ＆気持ちよさ用）
- 起動フロー:
  1. タイトル + 「カメラを許可して始める」ボタン（getUserMedia / WebGPU 初期化はユーザー操作起点で行う）
  2. WebGPU 非対応（`navigator.gpu` なし）→「Chrome / Edge で開いてね」案内
  3. カメラ拒否 → 親切なリトライ案内
  4. プライバシー注記: 「映像は端末内だけで処理し、外部に送りません」

## 6. アーキテクチャ / モジュール構成

あなたの他の three.js 作品（roji-stroll / maze-escape など）と同じ流儀: **Vite + 素の JS**、純粋ロジックは `src/lib/` に切り出して Vitest でテスト、three.js / カメラ周りはグルーとして分離。

```
hand-magic/
├─ index.html
├─ package.json
├─ vite.config.js            # server.port = 5195
├─ public/
│  └─ models/                # MediaPipe hand_landmarker.task（or CDN参照）
├─ src/
│  ├─ main.js                # エントリ：起動UI・許可・WebGPUチェック → app起動
│  ├─ app.js                 # 毎フレーム tracking→lib→render を配線。window.__app を公開
│  ├─ lib/                   # ★純粋ロジック（Vitestでテスト）
│  │  ├─ gesture.js          # 21関節 → 手の形（PAR/CHOKI/GU/NONE）＋指の伸展状態
│  │  ├─ mapping.js          # 正規化座標→画面/3D座標、鏡像化、スムージング
│  │  ├─ elements.js         # 属性定義・形→属性マップ・発射ステートマシン
│  │  ├─ hit.js              # 当たり判定の幾何（炎コーン/雷最寄り+連鎖/氷半径）
│  │  └─ targets.js          # 的の湧き/移動/属性反応（dt+被弾→新状態+イベント）
│  ├─ tracking/
│  │  ├─ camera.js           # getUserMedia / video セットアップ
│  │  └─ handLandmarker.js   # MediaPipe HandLandmarker 初期化・detectForVideo
│  └─ render/
│     ├─ renderer.js         # WebGPURenderer 初期化・透過合成
│     ├─ scene.js            # シーン・カメラ・ライティング
│     ├─ effects/
│     │  ├─ fire.js          # volumetric 火炎（フォールバック: TSLパーティクル炎）
│     │  ├─ lightning.js     # 稲妻ライン＋連鎖
│     │  └─ frost.js         # 冷気衝撃波
│     ├─ targets.js          # 的メッシュの生成・状態反映
│     └─ handOverlay.js      # 手の骨格オーバーレイ（トグル）
└─ docs/superpowers/specs/   # 本設計書
```

### 毎フレームのデータフロー（app.js）
1. video から現フレーム取得
2. `handLandmarker.detectForVideo(video, ts)` → 手ごとの 21 ランドマーク + 左右
3. `gesture.classify(landmarks)` → 手の形（ヒステリシス適用）
4. `elements.update(handState, gesture, motion, dt)` → 発射インテント（属性・原点・方向・強さ）
5. `hit.*` で発射インテント × 的位置 → 被弾リスト
6. `targets.update(dt, hits)` → 的の新状態 + イベント（shatter/freeze など）
7. `render/*` がエフェクトと的、AR 背景を更新して描画

### テスト用フック
`window.__app` に以下を公開:
- `feedLandmarks(framesOrLandmarks)`: カメラを介さず合成ランドマークを注入してパイプラインを駆動（ヘッドレス/手動検証用）
- `state`: 現在の手状態・的状態を読み取り、アサーションに使う
- `setOverlay(bool)` など最小限のデバッグ操作

## 7. 主要技術メモ

### three.js r185（WebGPU + TSL）
- import: `three/webgpu`（WebGPURenderer, ノードマテリアル）、`three/tsl`（TSL 関数）。
- `renderer = new WebGPURenderer({ canvas, alpha:true, antialias:true }); await renderer.init();`
- 炎: r185 の volumetric 火炎 / VolumetricLightingModel を使う。**正確なアドオンのパス・API名は r185 ソース（examples/jsm 配下）でセットアップ時に確認**し、本書では「volumetric 火炎アドオン」と総称する。不安定な場合は **TSL パーティクル炎へフォールバック**（effects/fire.js を差し替え可能な形に）。

### MediaPipe Tasks Vision
- `@mediapipe/tasks-vision` の `FilesetResolver` + `HandLandmarker`。
- `runningMode:'VIDEO'`, `numHands:2`、モデル `hand_landmarker.task`（public/models に配置 or CDN）。
- 毎フレーム `detectForVideo(video, timestampMs)` → `landmarks`（手ごと 21 点 x,y,z 正規化）, `handedness`。
- ランドマーク index: 0=手首、親指1-4、人差指5-8、中指9-12、薬指13-16、小指17-20（指先=4,8,12,16,20）。

### 手の形判定（gesture.js）
- 各指の「伸展」を判定: 指先と手首の距離 vs PIP と手首の距離（指先が十分遠ければ伸展）。親指は横方向で別判定。
- PAR: 人差〜小指の 4 本中 ≥4 伸展 / GU: ≤1 伸展 / CHOKI: 人差・中のみ伸展で薬・小は屈曲。
- ヒステリシス: 新しい形が N フレーム連続して初めて確定。

### 座標マッピング（mapping.js）
- セルフィ鏡像: `x' = 1 - x`。画面 px = `(x'*W, y*H)`。
- 3D: カメラ前方の固定深度平面へアンプロジェクト、または視野を合わせた perspective カメラで z 一定平面に配置。
- スムージング: lerp もしくは one-euro フィルタで指先位置の手ブレを低減。

## 8. テスト・検証方針

- **ユニット（Vitest）**: `src/lib/` を対象。
  - `gesture.js`: サンプル関節データ（パー/チョキ/グー/中間）で正しい形 + ヒステリシス挙動
  - `mapping.js`: 鏡像化・座標変換・スムージングの数値
  - `elements.js`: 発射ステートマシン（溜め→発射→クールダウン）の遷移
  - `hit.js`: 炎コーン/雷最寄り＋連鎖/氷半径の当たり判定
  - `targets.js`: 被弾→状態遷移・再湧き・イベント生成
- **手動 / 擬似ヘッドレス**: Web カメラ + WebGPU はヘッドレス不可。`window.__app.feedLandmarks(...)` + 固定フィクスチャでカメラ無し駆動し、状態遷移とエフェクト発火を確認。WebGPU 本体の見た目は実 Chrome で目視。
- スクショ等の共有は実 Chrome での目視確認をもって行う。

## 9. リスクと対策

- **Volumetric 火炎は最先端**: r185 アドオンの API はセットアップ時に実ソースで確認。effects/fire.js をインターフェース固定の差し替え可能モジュールにし、**不安定なら TSL パーティクル炎にフォールバック**。
- **WebGPU 非対応ブラウザ**: `navigator.gpu` チェックで早期に親切な案内（Chrome / Edge 推奨）。
- **ジェスチャのジッタ**: スムージング + 切替ヒステリシス + 「アクティブ判定」（手が画面内・手首が安定）で誤爆を抑制。
- **カメラ + WebGPU の共存**: MediaPipe は自前コンテキストで推論、three.js は別の WebGPU キャンバスで描画。`<video>` は背景 DOM として合成し干渉を避ける。
- **プライバシー懸念**: 端末内処理である旨を UI に明示。

## 10. 完成の定義（MVP）

- Chrome で開き、カメラ許可後、手をかざすと指先から魔法が出る。
- パー/チョキ/グーで炎/雷/氷が安定して撃ち分けられる（チラつかない）。
- 目の前の的を 3 属性それぞれで壊せる（燃える/連鎖で弾ける/凍って吹き飛ぶ）。
- 両手で同時に別属性を出せる。
- WebGPU 非対応 / カメラ拒否時に分かりやすい案内が出る。
- `src/lib/` の Vitest が全て green。

## 11. 想定スタック / 規約

- three.js r185（`three/webgpu` + `three/tsl`）、`@mediapipe/tasks-vision`、Vite、Vitest。
- 素の JS（ES Modules）、純粋ロジックは `src/lib/`。
- dev ポート: 5195。
- README に起動手順（`pnpm i` / `pnpm dev`、カメラ許可、Chrome 推奨）を記載。
