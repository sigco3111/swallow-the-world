import { startGame } from './game.js';
const $ = (id) => document.getElementById(id);
let g = null, org = null;
const stats = (s) => {
  $('t').textContent = s.time + '초'; $('s').textContent = s.score + '점';
  $('fill').style.width = Math.max(0, Math.min(100, (s.diam - 1.8) / (s.goal - 1.8) * 100)) + '%';
  $('sub').textContent = s.diam + 'm / 목표 ' + s.goal + 'm';
  $('combo').textContent = s.combo > 1 ? 'x' + s.combo + ' 연속' : '';
  if (s.state !== 'play') { $('et').textContent = s.state === 'win' ? '목표 달성!' : '시간 종료'; $('es').textContent = s.score + '점 · 구멍 ' + s.diam + 'm · ' + s.eaten + '개 · 남은 ' + s.time + '초'; $('end').style.display = 'flex'; }
};
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
  g = await startGame(document.querySelector('canvas'), { onStats: stats });
  g.restart(); $('go').disabled = false; $('go').textContent = '시작';
} catch (e) { $('go').textContent = '실행할 수 없습니다'; document.querySelector('#start p').textContent = String(e.message || e); }
$('go').onclick = () => { if (!g) return; $('start').style.display = 'none'; $('hud').hidden = false; g.restart(); };
$('again').onclick = () => { $('end').style.display = 'none'; g.restart(); };
addEventListener('keydown', (e) => { if (!g) return; g.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', (e) => { g && g.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
const cv = document.querySelector('canvas');
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); org = [e.clientX, e.clientY]; });
cv.addEventListener('pointermove', (e) => { if (!org || !g) return; const dx = e.clientX - org[0], dy = e.clientY - org[1], m = Math.hypot(dx, dy), k = Math.min(1, m / 50); g.inX = m ? dx / m * k : 0; g.inY = m ? dy / m * k : 0; });
const up = () => { org = null; if (g) { g.inX = 0; g.inY = 0; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
window.__g = g;
