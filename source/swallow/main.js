import { startGame } from './game.js';
const $ = (id) => document.getElementById(id);
let g = null, org = null, saved = false, maxCombo = 0;
const KEY = 'swallow-runs-v1';
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dseed = (day) => { let a = day * 2654435761 >>> 0; a = (a ^ (a >>> 15)) * 2246822519 >>> 0; a = (a ^ (a >>> 13)) * 3266489917 >>> 0; return (a ^ (a >>> 16)) >>> 0; };
const daily = () => { const s = dseed(today()); return { n: '오늘의 도전', time: [60, 75, 90, 105, 120][s % 5], goal: [6, 7, 8, 9, 10][(s >>> 4) % 5] }; };
const MODES = [{ n: '기본', time: 90, goal: 8 }, { n: '속전속결', time: 60, goal: 6 }, { n: '마라톤', time: 150, goal: 12 }, daily()];
const LV = [[0, '동네 먼지', '#8fe6ff'], [120, '골목 회오리', '#8fe6ff'], [350, '거리 청소부', '#9dffb8'], [750, '도시 삼키미', '#ffe08a'], [1400, '폭풍의 눈', '#ffa5d8'], [2400, '세상 끝 회오리', '#d3b8ff']];
const xpOf = (runs) => runs.reduce((a, x) => a + Math.floor(x.score / 10) + (x.win ? 50 : 0), 0);
const lvOf = (xp) => { let i = 0; while (i + 1 < LV.length && xp >= LV[i + 1][0]) i++; return i; };
let mode = 0;
try { mode = Math.min(3, Math.max(0, +localStorage.getItem('swallow-mode') || 0)); } catch {}
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
let storeOk = true;
const store = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-200))); const ok = localStorage.getItem(KEY) !== null; storeOk = storeOk && ok; return ok; } catch { storeOk = false; return false; } };
const fmt = (v, d = 0) => Number(v).toFixed(d);
function record(s) {
  const xp0 = xpOf(load()), runs = load(), inMode = (r) => (r.mode || 0) === mode && (mode !== 3 || r.day === today()), prev = runs.filter((r) => inMode(r) && r.win), best = Math.max(0, ...runs.filter(inMode).map((r) => r.score));
  const used = (g.timeLimit || 90) - s.time, bc = g.byCat || {};
  const run = { t: Date.now(), win: s.state === 'win', score: s.score, diam: s.diam, eaten: s.eaten, combo: Math.max(maxCombo, g.maxCombo || 0), used: Math.round(used * 10) / 10, mode, day: mode === 3 ? today() : 0, prop: bc.prop || 0, car: bc.car || 0, bld: bc.bld || 0 };
  runs.push(run); const ok = store(runs);
  const bits = [];
  if (run.score > best) bits.push('최고 점수 갱신!');
  if (run.win && (!prev.length || run.used < Math.min(...prev.map((r) => r.used)))) bits.push('최단 시간 기록!');
  $('rec').textContent = MODES[mode].n + ' ' + (runs.length) + '회차 · 최고 연속 x' + run.combo + (bits.length ? ' · ' + bits.join(' ') : '') + (lvOf(xpOf(runs)) > lvOf(xp0) ? ' · 레벨 업! ' + LV[lvOf(xpOf(runs))][1] : ' · +' + (Math.floor(run.score / 10) + (run.win ? 50 : 0)) + ' 경험치') + (ok ? '' : ' · 이 브라우저에서는 기록이 저장되지 않습니다');
}
function dash() {
  const r = load(), n = r.length, w = r.filter((x) => x.win);
  const sum = (k) => r.reduce((a, x) => a + x[k], 0);
  const bm = (k) => { const x = r.filter((v) => (v.mode || 0) === k); return x.length ? Math.max(...x.map((v) => v.score)) : '-'; };
  const tot = (k) => r.reduce((a, x) => a + (x[k] || 0), 0);
  const cards = [['플레이', n + '회'], ['달성', n ? Math.round(w.length / n * 100) + '%' : '-'], ['최고 점수', n ? Math.max(...r.map((x) => x.score)) : '-'], ['평균 점수', n ? Math.round(sum('score') / n) : '-'], ['최대 지름', n ? fmt(Math.max(...r.map((x) => x.diam)), 1) + 'm' : '-'], ['최단 달성', w.length ? fmt(Math.min(...w.map((x) => x.used)), 1) + '초' : '-'], ['삼킨 물체', sum('eaten') + '개'], ['최고 연속', n ? 'x' + Math.max(...r.map((x) => x.combo)) : '-'], ['총 시간', Math.round(sum('used') / 60 * 10) / 10 + '분'], ['기본 최고', bm(0)], ['속전속결 최고', bm(1)], ['마라톤 최고', bm(2)], ['오늘의 도전 최고', (() => { const x = r.filter((v) => v.mode === 3 && v.day === today()); return x.length ? Math.max(...x.map((v) => v.score)) : '-'; })()], ['소품 삼킴', tot('prop') + '개'], ['차량 삼킴', tot('car') + '개'], ['건물 삼킴', tot('bld') + '개']];
  const xp = xpOf(r), li = lvOf(xp), nx = LV[li + 1];
  $('lvl').innerHTML = '<b>' + LV[li][1] + '</b> · 레벨 ' + (li + 1) + '<br><span>경험치 ' + xp + (nx ? ' / 다음 ' + nx[0] : ' · 최고 레벨') + '</span>';
  $('lvl').style.borderColor = LV[li][2];
  $('cards').innerHTML = cards.map(([a, b]) => '<div class="cd"><b>' + b + '</b><span>' + a + '</span></div>').join('');
  const last = r.slice(-14), mx = Math.max(1, ...last.map((x) => x.score));
  $('chart').innerHTML = last.length ? last.map((x) => '<i class="' + (x.win ? '' : 'l') + '" style="height:' + Math.max(4, x.score / mx * 100) + '%"></i>').join('') : '<span style="margin:auto;font-size:13px">아직 기록이 없습니다</span>';
  $('recent').innerHTML = last.length ? '최근 점수 (파랑 달성, 빨강 시간 종료)<br>' + last.slice().reverse().slice(0, 6).map((x, i) => (n - i) + '회차 ' + x.score + '점 · ' + fmt(x.diam, 1) + 'm · ' + (MODES[x.mode || 0].n + ' · ' + (x.win ? '달성 ' + fmt(x.used, 1) + '초' : '시간 종료'))).join('<br>') : '';
  if (!storeOk) $('recent').innerHTML += '<br>이 브라우저에서는 기록이 저장되지 않습니다. 지난 기록은 남지 않습니다.';
  $('dash').style.display = 'flex';
}
const stats = (s) => {
  $('t').textContent = s.time + '초'; $('s').textContent = s.score + '점';
  $('fill').style.width = Math.max(0, Math.min(100, (s.diam - 1.8) / (s.goal - 1.8) * 100)) + '%';
  $('sub').textContent = s.diam + 'm / 목표 ' + s.goal + 'm';
  $('combo').textContent = s.combo > 1 ? 'x' + s.combo + ' 연속' : '';
  if (s.state === 'play' && s.combo > maxCombo) maxCombo = s.combo;
  if (s.state !== 'play') { if (!saved) { saved = true; record(s); } $('et').textContent = s.state === 'win' ? '목표 달성!' : '시간 종료'; $('es').textContent = s.score + '점 · 구멍 ' + s.diam + 'm · ' + s.eaten + '개 · 남은 ' + s.time + '초'; $('end').style.display = 'flex'; }
};
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
  g = await startGame(document.querySelector('canvas'), { onStats: stats });
  g.restart(); $('go').disabled = false; $('go').textContent = '시작';
} catch (e) { $('go').textContent = '실행할 수 없습니다'; document.querySelector('#start p').textContent = String(e.message || e); }
const showMode = () => document.querySelectorAll('.md').forEach((b) => b.classList.toggle('on', +b.dataset.m === mode));
document.querySelectorAll('.md').forEach((b) => { b.onclick = () => { mode = +b.dataset.m; try { localStorage.setItem('swallow-mode', String(mode)); } catch {} showMode(); }; });
document.querySelector('.md[data-m="3"] span').textContent = MODES[3].time + '초 · 지름 ' + MODES[3].goal + 'm';
showMode();
const apply = () => { g.setMode(MODES[mode].time, MODES[mode].goal); g.setTint(LV[lvOf(xpOf(load()))][2]); };
$('go').onclick = () => { if (!g) return; apply(); $('start').style.display = 'none'; $('hud').hidden = false; saved = false; maxCombo = 0; g.restart(); };
$('again').onclick = () => { apply(); $('end').style.display = 'none'; saved = false; maxCombo = 0; g.restart(); };
$('dbtn').onclick = dash; $('dbtn2').onclick = dash; $('dclose').onclick = () => { $('dash').style.display = 'none'; };
$('dreset').onclick = () => { if (confirm('기록을 모두 지울까요?')) { store([]); dash(); } };
addEventListener('keydown', (e) => { if (!g) return; g.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', (e) => { g && g.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
const cv = document.querySelector('canvas');
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); org = [e.clientX, e.clientY]; });
cv.addEventListener('pointermove', (e) => { if (!org || !g) return; const dx = e.clientX - org[0], dy = e.clientY - org[1], m = Math.hypot(dx, dy), k = Math.min(1, m / 50); g.inX = m ? dx / m * k : 0; g.inY = m ? dy / m * k : 0; });
const up = () => { org = null; if (g) { g.inX = 0; g.inY = 0; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
window.__g = g;
