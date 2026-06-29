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
