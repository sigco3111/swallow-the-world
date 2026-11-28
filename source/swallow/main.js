import { startGame } from './game.js';
const $ = (id) => document.getElementById(id);
let g = null, org = null, saved = false, maxCombo = 0;
const KEY = 'swallow-runs-v1';
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dseed = (day) => { let a = day * 2654435761 >>> 0; a = (a ^ (a >>> 15)) * 2246822519 >>> 0; a = (a ^ (a >>> 13)) * 3266489917 >>> 0; return (a ^ (a >>> 16)) >>> 0; };
const daily = (day = today()) => { const s = dseed(day); return { n: '오늘의 도전', time: [60, 75, 90, 105, 120][s % 5], goal: [6, 7, 8, 9, 10][(s >>> 4) % 5] }; };
const DMODS = [{ n: '작게 시작', startR: 0.7, grow: 1.4 }, { n: '질주', speed: 1.3 }, { n: '점수 2배', score: 2 }, { n: '무거운 성장', grow: 0.8, score: 1.5 }, { n: '느긋한 걸음', speed: 0.85, grow: 1.3 }, { n: '폭풍 질주', speed: 1.2, startR: 0.8, score: 1.5 }];
const RV = 9;   // daily rule version: bump when the daily rules change so same-day records are not compared across rule sets
const dmod = (day = today()) => DMODS[(dseed(day) >>> 8) % DMODS.length];
const MODES = [{ n: '기본', time: 90, goal: 8 }, { n: '속전속결', time: 60, goal: 6 }, { n: '마라톤', time: 150, goal: 12 }, daily(), { n: '세상 삼키기', time: 180, goal: 16, mod: { n: '성장 x1.3', grow: 1.3 } }];
const LV = [[0, '동네 먼지', '#8fe6ff'], [120, '골목 회오리', '#8fe6ff'], [350, '거리 청소부', '#9dffb8'], [750, '도시 삼키미', '#ffe08a'], [1400, '폭풍의 눈', '#ffa5d8'], [2400, '세상 끝 회오리', '#d3b8ff']];
const gain = (x) => Math.floor(x.score / 10) + (x.win ? 50 : 0);
const lvOf = (xp) => { let i = 0; while (i + 1 < LV.length && xp >= LV[i + 1][0]) i++; return i; };
let mode = 0, cfg = null;   // cfg: snapshot taken when a run starts (mode, day, rule version, time, goal, modifier); everything about that run reads it, so a midnight crossing cannot mix days
try { mode = Math.min(MODES.length - 1, Math.max(0, +localStorage.getItem('swallow-mode') || 0)); } catch {}
const KEYP = 'swallow-prof-v1';
const blank = () => ({ v: 2, plays: 0, wins: 0, xp: 0, score: 0, eaten: 0, prop: 0, car: 0, bld: 0, used: 0, bestScore: 0, bestDiam: 0, bestCombo: 0, bestTime: null, modeBest: [0, 0, 0, 0, 0], modeTime: [null, null, null, null, null], dayBest: { day: 0, rv: 0, score: 0, time: null } });
const minT = (a, b) => (a == null ? b : b == null ? a : Math.min(a, b));
function addRun(p, x) {
  const okT = x.uv === 2 || !(x.orbs > 0);   // runs with time orbs saved before the fix have a wrong used time
  p.plays++; if (x.win) p.wins++; p.xp += gain(x); p.score += x.score; p.eaten += x.eaten; p.prop += x.prop || 0; p.car += x.car || 0; p.bld += x.bld || 0; p.orbs = (p.orbs || 0) + (x.orbs || 0); p.bombs = (p.bombs || 0) + (x.bombs || 0); p.gems = (p.gems || 0) + (x.gems || 0); p.mags = (p.mags || 0) + (x.mags || 0); if (okT) p.used += x.used;
  p.bestScore = Math.max(p.bestScore, x.score); p.bestDiam = Math.max(p.bestDiam, x.diam); p.bestCombo = Math.max(p.bestCombo, x.combo);
  const md = x.mode || 0, t = x.win && okT ? x.used : null;
  if (x.win && okT) p.bestTime = minT(p.bestTime, x.used);
  p.modeBest[md] = Math.max(p.modeBest[md] || 0, x.score); if (x.win && okT) p.modeTime[md] = minT(p.modeTime[md], x.used);
  if (md === 3) { if (p.dayBest.day !== x.day || p.dayBest.rv !== (x.rv || 1)) p.dayBest = { day: x.day, rv: x.rv || 1, score: 0, time: null }; p.dayBest.score = Math.max(p.dayBest.score, x.score); p.dayBest.time = minT(p.dayBest.time, t); }
  return p;
}
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
let storeOk = true;
const setKey = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); const ok = localStorage.getItem(k) !== null; storeOk = storeOk && ok; return ok; } catch { storeOk = false; return false; } };
const store = (a) => setKey(KEY, a.slice(-200));
// lifetime profile: totals, bests and experience live here, separate from the recent-run list (which keeps the last 200 for the chart)
let prof = null;
function loadProf() { const p = loadProf0(); while (p.modeBest.length < 5) p.modeBest.push(0); while (p.modeTime.length < 5) p.modeTime.push(null); return p; }
function loadProf0() {
  if (prof) return prof;
  try { const raw = localStorage.getItem(KEYP); if (raw) { prof = JSON.parse(raw); if (prof && prof.v === 2) return prof; if (prof && prof.v === 1) { const rr = load(); if (prof.plays <= rr.length) { prof = rr.reduce(addRun, blank()); } else {   // more plays than stored runs: the old time totals cannot be checked, so drop them and rebuild the time stats from the stored runs that have a valid time
      const t = rr.reduce(addRun, blank()); prof.v = 2; prof.timePartial = true; prof.used = t.used; prof.bestTime = t.bestTime; prof.modeTime = t.modeTime; prof.dayBest.time = t.dayBest.day === prof.dayBest.day && t.dayBest.rv === prof.dayBest.rv ? t.dayBest.time : null; } setKey(KEYP, prof); return prof; } } } catch {}
  prof = load().reduce(addRun, blank()); if (prof.plays) setKey(KEYP, prof);   // first load after this update: rebuild from existing records
  return prof;
}
const fmt = (v, d = 0) => Number(v).toFixed(d);
// every write re-reads storage first, so a second tab (or a cleared storage) is never overwritten by this tab's cached copy
function record(s) {
  prof = null; const p = loadProf(), xp0 = p.xp, runs = load();
  const used = g.elapsed || 0, bc = g.byCat || {}, mode = cfg.mode, day = cfg.day;
  const run = { t: Date.now(), win: s.state === 'win', score: s.score, diam: s.diam, eaten: s.eaten, combo: Math.max(maxCombo, g.maxCombo || 0), used: Math.round(used * 10) / 10, uv: 2, mode, day: mode === 3 ? day : 0, rv: mode === 3 ? cfg.rv : 0, mod: cfg.mod ? cfg.mod.n : '', orbs: g.orbs || 0, bombs: g.bombs || 0, gems: g.gems || 0, mags: g.mags || 0, prop: bc.prop || 0, car: bc.car || 0, bld: bc.bld || 0 };
  const bestS = mode === 3 ? (p.dayBest.day === day && p.dayBest.rv === cfg.rv ? p.dayBest.score : 0) : p.modeBest[mode];
  const bestT = mode === 3 ? (p.dayBest.day === day && p.dayBest.rv === cfg.rv ? p.dayBest.time : null) : p.modeTime[mode];
  addRun(p, run); runs.push(run); const ok = store(runs) & setKey(KEYP, p);
  const bits = [];
  if (run.score > bestS) bits.push('최고 점수 갱신!');
  if (run.win && (bestT == null || run.used < bestT)) bits.push('최단 시간 기록!');
  $('rec').textContent = (mode === 3 ? '오늘의 도전' : MODES[mode].n) + ' ' + p.plays + '회차 · 최고 연속 x' + run.combo + (bits.length ? ' · ' + bits.join(' ') : '') + (lvOf(p.xp) > lvOf(xp0) ? ' · 레벨 업! ' + LV[lvOf(p.xp)][1] : ' · +' + gain(run) + ' 경험치') + (ok ? '' : ' · 이 브라우저에서는 기록이 저장되지 않습니다');
}
function dash() {
  prof = null; const r = load(), p = loadProf(), n = p.plays, dayNow = p.dayBest.day === today() && p.dayBest.rv === RV;
  const cards = [['플레이', n + '회'], ['달성', n ? Math.round(p.wins / n * 100) + '%' : '-'], ['최고 점수', n ? p.bestScore : '-'], ['평균 점수', n ? Math.round(p.score / n) : '-'], ['최대 지름', n ? fmt(p.bestDiam, 1) + 'm' : '-'], ['최단 달성' + (p.timePartial ? '*' : ''), p.bestTime != null ? fmt(p.bestTime, 1) + '초' : '-'], ['삼킨 물체', p.eaten + '개'], ['최고 연속', n ? 'x' + p.bestCombo : '-'], ['총 시간' + (p.timePartial ? '*' : ''), Math.round(p.used / 60 * 10) / 10 + '분'], ['기본 최고', p.modeBest[0] || '-'], ['속전속결 최고', p.modeBest[1] || '-'], ['마라톤 최고', p.modeBest[2] || '-'], ['오늘의 도전 최고', dayNow && p.dayBest.score ? p.dayBest.score : '-'], ['소품 삼킴', p.prop + '개'], ['차량 삼킴', p.car + '개'], ['건물 삼킴', p.bld + '개'], ['시간 구슬', (p.orbs || 0) + '개'], ['폭탄 삼킴', (p.bombs || 0) + '개'], ['보석 삼킴', (p.gems || 0) + '개'], ['총 점수', p.score], ['판당 삼킨 물체', n ? Math.round(p.eaten / n) + '개' : '-'], ['세상 삼키기 최고', p.modeBest[4] || '-'], ['세상 삼키기 최단', p.modeTime[4] != null ? fmt(p.modeTime[4], 1) + '초' : '-'], ['최근 달성', r.filter((x) => x.win).length + '/' + r.length], ['자석 삼킴', (p.mags || 0) + '개'], ['달성 횟수', p.wins + '회'], ['시간 종료', (n - p.wins) + '회']];
  const xp = p.xp, li = lvOf(xp), nx = LV[li + 1];
  $('lvl').innerHTML = '<b>' + LV[li][1] + '</b> · 레벨 ' + (li + 1) + '<br><span>경험치 ' + xp + (nx ? ' / 다음 ' + nx[0] : ' · 최고 레벨') + '</span>';
  $('lvl').style.borderColor = LV[li][2];
  $('cards').innerHTML = cards.map(([a, b]) => '<div class="cd"><b>' + b + '</b><span>' + a + '</span></div>').join('');
  const last = r.slice(-14), mx = Math.max(1, ...last.map((x) => x.score));
  $('chart').innerHTML = last.length ? last.map((x) => '<i class="' + (x.win ? '' : 'l') + '" style="height:' + Math.max(4, x.score / mx * 100) + '%"></i>').join('') : '<span style="margin:auto;font-size:13px">아직 기록이 없습니다</span>';
  $('recent').innerHTML = last.length ? '최근 점수 (파랑 달성, 빨강 시간 종료)<br>' + last.slice().reverse().slice(0, 6).map((x, i) => (n - i) + '회차 ' + x.score + '점 · ' + fmt(x.diam, 1) + 'm · ' + (MODES[x.mode || 0].n + ' · ' + (x.win ? '달성 ' + (x.uv === 2 || !(x.orbs > 0) ? fmt(x.used, 1) + '초' : '시간 신뢰불가') : '시간 종료'))).join('<br>') : '';
  if (p.timePartial) $('recent').innerHTML += '<br>* 시간 기록은 이전 버전의 오류로 일부를 복원할 수 없어, 저장된 최근 기록 기준입니다. 점수와 경험치는 그대로입니다.';
  if (!storeOk) $('recent').innerHTML += '<br>이 브라우저에서는 기록이 저장되지 않습니다. 지난 기록은 남지 않습니다.';
  $('dash').style.display = 'flex';
}
const stats = (s) => {
  $('t').textContent = s.time + '초'; $('s').textContent = s.score + '점';
  $('fill').style.width = Math.max(0, Math.min(100, (s.diam - 1.8) / (s.goal - 1.8) * 100)) + '%';
  $('sub').textContent = s.diam + 'm / 목표 ' + s.goal + 'm' + (cfg && cfg.mod ? ' · ' + cfg.mod.n : '') + (s.mag > 0 ? ' · 자석 ' + s.mag + '초' : '');
  $('combo').textContent = s.msg ? s.msg : s.combo > 1 ? 'x' + s.combo + ' 연속' : '';
  if (s.state === 'play' && s.combo > maxCombo) maxCombo = s.combo;
  if (s.state !== 'play') { if (!saved) { saved = true; record(s); } $('et').textContent = s.state === 'win' ? '목표 달성!' : '시간 종료'; $('es').textContent = s.score + '점 · 구멍 ' + s.diam + 'm · ' + '삼킴 ' + s.eaten + '개 · ' + (s.state === 'win' ? '남은 ' + s.time + '초' : '목표까지 ' + Math.max(0, s.goal - s.diam).toFixed(1) + 'm 부족'); $('end').style.display = 'flex'; }
};
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
  g = await startGame(document.querySelector('canvas'), { onStats: stats });
  g.restart(); $('go').disabled = false; $('go').textContent = '시작';
} catch (e) { $('go').textContent = '실행할 수 없습니다'; document.querySelector('#start p').textContent = String(e.message || e); }
const showMode = () => { document.querySelectorAll('.md').forEach((b) => b.classList.toggle('on', +b.dataset.m === mode)); $('dnote').style.display = mode === 3 ? 'block' : 'none'; };
document.querySelectorAll('.md').forEach((b) => { b.onclick = () => { mode = +b.dataset.m; try { localStorage.setItem('swallow-mode', String(mode)); } catch {} showMode(); }; });
const cardDaily = () => { const d = daily(), mm = dmod(); MODES[3] = d; document.querySelector('.md[data-m="3"] span').textContent = d.time + '초 · 지름 ' + d.goal + 'm · ' + mm.n; };
cardDaily();
setInterval(cardDaily, 20000); document.addEventListener('visibilitychange', cardDaily);   // an open tab keeps the card in step with the date; the run itself uses its start snapshot
showMode();
const apply = () => { const day = today(); if (mode === 3) cardDaily(); const M = mode === 3 ? daily(day) : MODES[mode]; cfg = { mode, day, rv: RV, time: M.time, goal: M.goal, mod: mode === 3 ? dmod(day) : mode === 4 ? M.mod : null }; g.setMod(cfg.mod || {}); g.relayout(mode === 3 ? (dseed(day) % 997) + 1 : 0); g.setMode(cfg.time, cfg.goal); g.setTint(LV[lvOf(loadProf().xp)][2]); };
$('go').onclick = () => { if (!g) return; apply(); $('start').style.display = 'none'; $('hud').hidden = false; saved = false; maxCombo = 0; g.restart(); };
$('again').onclick = () => { apply(); $('end').style.display = 'none'; saved = false; maxCombo = 0; g.restart(); };
$('dbtn').onclick = dash; $('dbtn2').onclick = dash; $('dclose').onclick = () => { $('dash').style.display = 'none'; };
$('dreset').onclick = () => { if (confirm('기록을 모두 지울까요?')) { store([]); prof = blank(); setKey(KEYP, prof); dash(); } };
addEventListener('keydown', (e) => { if (!g) return; g.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', (e) => { g && g.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
const cv = document.querySelector('canvas');
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); org = [e.clientX, e.clientY]; });
cv.addEventListener('pointermove', (e) => { if (!org || !g) return; const dx = e.clientX - org[0], dy = e.clientY - org[1], m = Math.hypot(dx, dy), k = Math.min(1, m / 50); g.inX = m ? dx / m * k : 0; g.inY = m ? dy / m * k : 0; });
const up = () => { org = null; if (g) { g.inX = 0; g.inY = 0; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
window.__g = g;
