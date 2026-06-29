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
