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
const MODES = [{ n: '기본', time: 90, goal: 8 }, { n: '속전속결', time: 60, goal: 6 }, { n: '마라톤', time: 150, goal: 12 }, daily(), { n: '세상 삼키기', time: 180, goal: 16, mod: { n: '성장 x1.3', grow: 1.3 } }, { n: '이야기 모드', time: 0, goal: 0 }, { n: '회차 도전', time: 90, goal: 8 }];
const LV = [[0, '동네 먼지', '#8fe6ff'], [120, '골목 회오리', '#8fe6ff'], [350, '거리 청소부', '#9dffb8'], [750, '도시 삼키미', '#ffe08a'], [1400, '폭풍의 눈', '#ffa5d8'], [2400, '세상 끝 회오리', '#d3b8ff']];

// scenario mode: five chapters. Each chapter re-skins and re-populates the same city (floor tint, kept share of props, cars and buildings, clusters, landmarks, pickup counts), so the maps differ in feel and content but share the same geometry
const OBJ = { size: '지름', eat: '삼키기', score: '점수', gems: '보석' };
const MP = {   // interim map variants (floor tint, kept share, clusters, landmarks, pickup counts); separate-geometry maps replace these one by one
  park: { tint: 0xbff0b8, keep: { prop: 1, car: 0.5 }, orbs: 8, bombs: 0, gems: 3, mags: 1, rain: 0, cl: [], lm: false },
  alley: { id: 'plaza', keep: { prop: 1, car: 1 }, orbs: 9, bombs: 2, gems: 5, mags: 2, rain: 0, cl: [1], lm: false },
  lot: { id: 'lot', orbs: 10, bombs: 4, gems: 4, mags: 2, rain: 1, cl: [1, 2], lm: false },
  yard: { id: 'harbor', orbs: 10, bombs: 6, gems: 5, mags: 3, rain: 3, cl: [1, 2], lm: false },
  con: { id: 'construction', orbs: 10, bombs: 6, gems: 5, mags: 3, rain: 3, lm: true },
  amu: { id: 'amusement', orbs: 9, bombs: 3, gems: 4, mags: 2, rain: 2, lm: false },
  town: { id: 'town', orbs: 10, bombs: 6, gems: 5, mags: 3, rain: 3, cl: [1, 2], lm: true },
  park2: { id: 'park', keep: { prop: 1, car: 1 }, orbs: 10, bombs: 6, gems: 5, mags: 3, rain: 3, cl: [1, 2], lm: true },
};
const G12 = { n: '성장 x1.2', grow: 1.2 }, G13 = { n: '성장 x1.3', grow: 1.3 };
const STORY = [
  { n: '동네 먼지의 아침', map: 'park', obj: 'size', goal: 4, time: 70, seed: 11, intro: '작은 먼지 회오리가 공원에서 눈을 떴어요. 벤치와 상자부터 삼켜 보세요. 아직 폭탄은 없어요.', outro: '먼지는 이제 골목으로 나갈 만큼 커졌어요.' },
  { n: '공원 대청소', map: 'park', obj: 'eat', goal: 60, time: 70, seed: 12, intro: '공원에 쓰레기가 가득해요. 크기는 신경 쓰지 말고 60개를 삼키세요.', outro: '공원이 깨끗해졌어요. 이제 골목으로 가요.' },
  { n: '골목 대청소', map: 'alley', obj: 'size', goal: 6, time: 80, seed: 23, intro: '골목에 자동차가 가득해요. 가시 폭탄이 두 개 숨어 있으니 빨간 고리를 조심하세요.', outro: '골목이 깨끗해졌어요. 멀리 주차장이 보여요.' },
  { n: '보석 도둑', map: 'alley', obj: 'gems', goal: 3, time: 80, seed: 24, intro: '골목 어딘가에 보라 보석이 흩어져 있어요. 3개를 찾아 삼키세요.', outro: '보석을 모았어요. 주차장이 기다려요.' },
  { n: '주차장 소동', map: 'lot', obj: 'size', goal: 7, time: 90, seed: 37, intro: '주차장의 차들이 길을 막았어요. 하늘에서 하얀 고리가 커지면 곧 폭탄이 떨어져요.', outro: '차들이 사라졌어요. 하지만 점수가 아직 모자라요.' },
  { n: '점수 사냥', map: 'lot', obj: 'score', goal: 2500, time: 90, seed: 38, intro: '차를 삼켜 연속 점수를 쌓으세요. 2500점이 목표예요.', outro: '큰 점수를 냈어요. 이제 공사장으로 가요.' },
  { n: '공사장 정리', map: 'con', obj: 'eat', goal: 110, time: 100, seed: 41, intro: '공사장에 물건이 쌓여 있어요. 폭탄이 쏟아지니 110개를 삼키며 피하세요.', outro: '공사장이 한결 깨끗해졌어요.' },
  { n: '공사장 비상', map: 'con', obj: 'size', goal: 10, time: 110, seed: 42, mod: G12, intro: '공사장에서 폭탄이 쏟아져요. 물탱크와 쓰레기통을 삼켜 힘을 모으세요. 성장이 조금 빨라요.', outro: '공사장도 말끔해졌어요. 이제 도심으로 가요.' },
  { n: '놀이공원 개장', map: 'amu', obj: 'size', goal: 9, time: 110, seed: 51, mod: G12, intro: '놀이공원이 문을 열었어요. 매점과 벤치부터 삼키며 커지세요. 마지막엔 코스터까지!', outro: '놀이공원이 조용해졌어요. 이제 도심으로 가요.' },
  { n: '도심 대소동', map: 'town', obj: 'score', goal: 6000, time: 120, seed: 52, mod: G12, intro: '도심을 휩쓸어 6000점을 만드세요. 보석과 큰 건물이 큰 점수를 줘요.', outro: '도심이 들썩였어요. 마지막 준비를 해요.' },
  { n: '돌아온 공원', map: 'park2', obj: 'size', goal: 11, time: 100, seed: 53, mod: G13, intro: '처음의 공원으로 돌아왔어요. 이제 시간이 짧아요. 처음보다 훨씬 빨리 커야 해요.', outro: '공원이 작아 보여요. 이제 세상 끝으로.' },
  { n: '세상 끝 회오리', map: 'town', obj: 'size', goal: 15, time: 150, seed: 54, mod: G13, intro: '마지막 장이에요. 공원 한가운데 큰 건물까지 모두 삼켜서 세상 끝에 닿으세요.', outro: '회오리는 세상 끝까지 닿았어요. 이야기는 여기서 끝나요.' },
];
const STK = 'swallow-story-v1';
const storyLoad = () => { let s = null; try { s = JSON.parse(localStorage.getItem(STK)); } catch {} if (!s || !Array.isArray(s.stars)) s = { v: 1, stars: STORY.map(() => 0), best: STORY.map(() => 0) }; while (s.stars.length < STORY.length) { s.stars.push(0); s.best.push(0); } return s; };
const storyStars = (win, left, time) => (!win ? 0 : left >= time * 0.55 ? 3 : left >= time * 0.3 ? 2 : 1);
const objText = (S) => S.obj === 'size' ? '지름 ' + S.goal + 'm' : S.obj === 'eat' ? '삼키기 ' + S.goal + '개' : S.obj === 'score' ? S.goal + '점' : '보석 ' + S.goal + '개';
const nextStage = () => { const s = storyLoad(); let i = 0; while (i < STORY.length - 1 && s.stars[i] > 0) i++; return i; };
let stage = 0;
const gain = (x) => Math.floor(x.score / 10) + (x.win ? 50 : 0);
const lvOf = (xp) => { let i = 0; while (i + 1 < LV.length && xp >= LV[i + 1][0]) i++; return i; };
let mode = 0, cfg = null;   // cfg: snapshot taken when a run starts (mode, day, rule version, time, goal, modifier); everything about that run reads it, so a midnight crossing cannot mix days
try { mode = Math.min(MODES.length - 1, Math.max(0, +localStorage.getItem('swallow-mode') || 0)); } catch {}
const KEYP = 'swallow-prof-v1';
const blank = () => ({ v: 2, plays: 0, wins: 0, xp: 0, score: 0, eaten: 0, prop: 0, car: 0, bld: 0, used: 0, bestScore: 0, bestDiam: 0, bestCombo: 0, bestTime: null, modeBest: [0, 0, 0, 0, 0, 0, 0], modeTime: [null, null, null, null, null, null, null], dayBest: { day: 0, rv: 0, score: 0, time: null } });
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
function loadProf() { const p = loadProf0(); while (p.modeBest.length < 7) p.modeBest.push(0); while (p.modeTime.length < 7) p.modeTime.push(null); return p; }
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
  if (mode === 5) { run.stage = cfg.stage; }
  addRun(p, run); runs.push(run); const ok = store(runs) & setKey(KEYP, p);
  let storyBit = '', starsHtml = '';
  if (mode === 5) { const sd = storyLoad(), k = cfg.stage, st = storyStars(run.win, s.time, cfg.time); const had = sd.stars[k]; sd.stars[k] = Math.max(sd.stars[k], st); sd.best[k] = Math.max(sd.best[k], run.score); setKey(STK, sd); storyBit = run.win ? (cfg.stage + 1) + '장 클리어' + (st > had && had > 0 ? ' · 별 갱신' : '') : ''; starsHtml = run.win ? '<div class="stars">' + '★'.repeat(st) + '<i>' + '★'.repeat(3 - st) + '</i></div>' : ''; $('story').textContent = run.win ? STORY[k].outro : ''; $('next').style.display = run.win && k < STORY.length - 1 ? 'inline-block' : 'none'; } else { $('story').textContent = ''; $('next').style.display = 'none'; }
  let nrBit = ''; pkE.style.display = 'none'; $('again').style.display = ''; $('again').textContent = '다시 하기';
  if (mode === 6) { if (run.win) { NR.best = Math.max(NR.best, NR.round); NR.round++; NR.pend = true; NR.map = MAPLIST[(Math.random() * MAPLIST.length) | 0].id; NR.seed = 1 + ((Math.random() * 996) | 0); nrBit = (NR.round - 1) + '회차 클리어'; if (['s', 't', 'g'].every((k) => NR.b[k] >= NRCAP)) NR.pend = false; pkE.style.display = NR.pend ? 'block' : 'none'; $('again').style.display = NR.pend ? 'none' : ''; $('again').textContent = '다음 회차 시작'; } else { nrBit = NR.round + '회차에서 종료 · 최고 ' + NR.best + '회차'; const keep = NR.best, kb = NR.b; NR = nrNew(); NR.best = keep; NR.b = kb; $('again').textContent = '새 회차 도전'; } nrSave(); nrRefresh(); }
  const bits = [];
  if (run.score > bestS) bits.push('최고 점수 갱신!');
  if (run.win && (bestT == null || run.used < bestT)) bits.push('최단 시간 기록!');
  $('again').classList.toggle('s', mode === 5 && run.win && $('next').style.display !== 'none');
  const chips = [['m', mode === 3 ? '오늘의 도전' : MODES[mode].n]];
  if (storyBit) chips.push(['m', storyBit]);
  if (nrBit) chips.push(['m', nrBit]);
  bits.forEach((b) => chips.push(['hi', b]));
  chips.push(['', '최고 연속 x' + run.combo]);
  if (mode !== 6) chips.push(['', '누적 ' + p.plays + '판']);
  const lvUp = lvOf(p.xp) > lvOf(xp0);
  if (!lvUp) chips.push(['xp', '+' + gain(run) + ' 경험치']);
  if (!ok) chips.push(['bad', '이 브라우저에서는 기록이 저장되지 않습니다']);
  const lvHtml = lvUp ? '<div class="lvup" style="border-color:' + LV[lvOf(p.xp)][2] + '"><small>레벨 업!</small><b style="color:' + LV[lvOf(p.xp)][2] + '">' + LV[lvOf(p.xp)][1] + '</b><span>레벨 ' + (lvOf(p.xp) + 1) + (LV[lvOf(p.xp) + 1] ? ' · 다음 ' + LV[lvOf(p.xp) + 1][1] + '까지 경험치 ' + (LV[lvOf(p.xp) + 1][0] - p.xp) : ' · 최고 레벨') + '</span></div>' : '';
  $('rec').innerHTML = starsHtml + lvHtml + '<div class="chips">' + chips.map(([k, t]) => '<span class="chip ' + k + '">' + t + '</span>').join('') + '</div>';
}

// per-mode dashboard: tab -1 is the overall view; tabs 0..6 follow MODES. Best score and best time come from the lifetime profile; counts, averages and the chart come from the stored recent runs (up to 200)
let dashTab = -1;
const dtabs = document.createElement('div'); dtabs.id = 'dtabs'; dtabs.className = 'row';
$('lvl').parentNode.insertBefore(dtabs, $('cards'));
const TABN = ['전체', '기본', '속전속결', '마라톤', '오늘의 도전', '세상 삼키기', '이야기', '회차 도전'];
const tabMode = (t) => t - 1;
const renderTabs = () => { dtabs.innerHTML = TABN.map((n, i) => '<button type="button" class="tb' + (i - 1 === dashTab ? ' on' : '') + '" data-t="' + (i - 1) + '">' + n + '</button>').join(''); dtabs.querySelectorAll('button').forEach((b) => { b.onclick = () => { dashTab = +b.dataset.t; dash(); }; }); };
function dashMode(r, p) {
  const md = dashTab, rs = r.filter((x) => (x.mode || 0) === md), n = rs.length, w = rs.filter((x) => x.win).length, sum = (f) => rs.reduce((a, x) => a + f(x), 0);
  const okT = (x) => x.win && (x.uv === 2 || !(x.orbs > 0));
  const bt = md === 3 ? (rs.filter(okT).length ? Math.min(...rs.filter(okT).map((x) => x.used)) : null) : p.modeTime[md];
  const bs = md === 3 ? (n ? Math.max(...rs.map((x) => x.score)) : 0) : p.modeBest[md];
  let cards;
  if (md === 5) { const sd = storyLoad(); cards = [['클리어한 장', sd.stars.filter((v) => v > 0).length + ' / ' + STORY.length], ['별 합계', sd.stars.reduce((a, v) => a + v, 0) + ' / ' + STORY.length * 3], ['최고 점수', (n || bs) ? bs : '-'], ['플레이 (최근)', n + '회'], ['달성률 (최근)', n ? Math.round(w / n * 100) + '%' : '-'], ['최대 지름 (최근)', n ? fmt(Math.max(...rs.map((x) => x.diam)), 1) + 'm' : '-']]; }
  else if (md === 6) { cards = [['최고 회차', NR.best + '회차'], ['현재 회차', NR.round + '회차'], ['보너스 합', (NR.b.s + NR.b.t + NR.b.g) + ' / ' + NRCAP * 3], ['최고 점수', (n || bs) ? bs : '-'], ['플레이 (최근)', n + '회'], ['클리어 (최근)', w + '회']]; }
  else { cards = [['플레이 (최근)', n + '회'], ['달성률 (최근)', n ? Math.round(w / n * 100) + '%' : '-'], ['최고 점수', (n || bs) ? bs : '-'], ['평균 점수 (최근)', n ? Math.round(sum((x) => x.score) / n) : '-'], ['최대 지름 (최근)', n ? fmt(Math.max(...rs.map((x) => x.diam)), 1) + 'm' : '-'], ['최단 달성', bt != null ? fmt(bt, 1) + '초' : '-'], ['최고 연속 (최근)', n ? 'x' + Math.max(...rs.map((x) => x.combo || 0)) : '-'], ['평균 삼킴 (최근)', n ? Math.round(sum((x) => x.eaten) / n) + '개' : '-'], ['최근 10판 달성률', n ? Math.round(rs.slice(-10).filter((x) => x.win).length / Math.min(10, n) * 100) + '%' : '-']]; }
  $('cards').innerHTML = '<div class="dgrid">' + cards.map(([a, b]) => '<div class="cd"><b>' + b + '</b><span>' + a + '</span></div>').join('') + '</div>';
  const last = rs.slice(-14), mx = Math.max(1, ...last.map((x) => x.score));
  $('chart').innerHTML = last.length ? last.map((x) => '<i class="' + (x.win ? '' : 'l') + '" style="height:' + Math.max(4, x.score / mx * 100) + '%"></i>').join('') : '<span style="margin:auto;font-size:13px">이 모드의 기록이 아직 없습니다</span>';
  $('recent').innerHTML = (last.length ? TABN[md + 1] + ' 최근 점수 (파랑 달성, 빨강 시간 종료)<br>' + last.slice().reverse().slice(0, 6).map((x) => x.score + '점 · ' + fmt(x.diam, 1) + 'm · ' + (x.win ? '달성 ' + (okT(x) ? fmt(x.used, 1) + '초' : '시간 신뢰불가') : '시간 종료') + (x.mod ? ' · ' + x.mod : '')).join('<br>') : '') + '<br>* 점수와 시간 최고는 전체 기록, 나머지는 저장된 최근 기록 기준입니다.';
}
function dash() {
  prof = null; const r = load(), p = loadProf(), n = p.plays, dayNow = p.dayBest.day === today() && p.dayBest.rv === RV;
  const sd = storyLoad();
  const secs = [
    ['요약', [['플레이', n + '회'], ['달성', n ? Math.round(p.wins / n * 100) + '%' : '-'], ['최고 점수', n ? p.bestScore : '-'], ['평균 점수', n ? Math.round(p.score / n) : '-'], ['최대 지름', n ? fmt(p.bestDiam, 1) + 'm' : '-'], ['최단 달성' + (p.timePartial ? '*' : ''), p.bestTime != null ? fmt(p.bestTime, 1) + '초' : '-'], ['최고 연속', n ? 'x' + p.bestCombo : '-'], ['총 시간' + (p.timePartial ? '*' : ''), Math.round(p.used / 60 * 10) / 10 + '분'], ['판당 삼킨 물체', n ? Math.round(p.eaten / n) + '개' : '-'], ['총 점수', p.score]]],
    ['진행', [['이야기 클리어', sd.stars.filter((v) => v > 0).length + '/' + STORY.length + '장'], ['이야기 별', sd.stars.reduce((a, b) => a + b, 0) + '/' + STORY.length * 3], ['이야기 최고', p.modeBest[5] || '-'], ['회차 최고', NR.best + '회차'], ['오늘의 도전 최고', dayNow && p.dayBest.score ? p.dayBest.score : '-'], ['세상 삼키기 최고', p.modeBest[4] || '-']]],
    ['삼킴 분류', [['소품', p.prop + '개'], ['차량', p.car + '개'], ['건물', p.bld + '개']]],
    ['아이템', [['시간 구슬', (p.orbs || 0) + '개'], ['폭탄', (p.bombs || 0) + '개'], ['보석', (p.gems || 0) + '개'], ['자석', (p.mags || 0) + '개']]],
  ];
  $('cards').innerHTML = secs.map(([t, cs]) => '<div class="dsec">' + t + '</div><div class="dgrid">' + cs.map(([a, b]) => '<div class="cd"><b>' + b + '</b><span>' + a + '</span></div>').join('') + '</div>').join('');
  const xp = p.xp, li = lvOf(xp), nx = LV[li + 1];
  $('lvl').innerHTML = '<b>' + LV[li][1] + '</b> · 레벨 ' + (li + 1) + '<br><span>경험치 ' + xp + (nx ? ' / 다음 ' + nx[0] : ' · 최고 레벨') + '</span>';
  $('lvl').style.borderColor = LV[li][2];
  const last = r.slice(-14), mx = Math.max(1, ...last.map((x) => x.score));
  $('chart').innerHTML = last.length ? last.map((x) => '<i class="' + (x.win ? '' : 'l') + '" style="height:' + Math.max(4, x.score / mx * 100) + '%"></i>').join('') : '<span style="margin:auto;font-size:13px">아직 기록이 없습니다</span>';
  $('recent').innerHTML = last.length ? '최근 점수 (파랑 달성, 빨강 시간 종료)<br>' + last.slice().reverse().slice(0, 6).map((x, i) => (n - i) + '회차 ' + x.score + '점 · ' + fmt(x.diam, 1) + 'm · ' + (MODES[x.mode || 0].n + ' · ' + (x.win ? '달성 ' + (x.uv === 2 || !(x.orbs > 0) ? fmt(x.used, 1) + '초' : '시간 신뢰불가') : '시간 종료'))).join('<br>') : '';
  if (p.timePartial) $('recent').innerHTML += '<br>* 시간 기록은 이전 버전의 오류로 일부를 복원할 수 없어, 저장된 최근 기록 기준입니다. 점수와 경험치는 그대로입니다.';
  if (!storeOk) $('recent').innerHTML += '<br>이 브라우저에서는 기록이 저장되지 않습니다. 지난 기록은 남지 않습니다.';
  renderTabs(); if (dashTab >= 0) dashMode(r, p);
  $('dash').style.display = 'flex';
}
const stats = (s) => {
  const ob = cfg && cfg.mode === 5 && cfg.obj !== 'size' ? cfg.obj : '', pr = ob === 'eat' ? s.eaten : ob === 'score' ? s.score : ob === 'gems' ? (g.gems || 0) : 0;
  $('t').textContent = s.time + '초'; $('s').textContent = s.score + '점';
  $('fill').style.width = Math.max(0, Math.min(100, ob ? pr / cfg.target * 100 : (s.diam - 1.8) / (s.goal - 1.8) * 100)) + '%';
  $('sub').textContent = (ob ? OBJ[ob] + ' ' + pr + ' / 목표 ' + cfg.target + ' · ' + s.diam + 'm' : s.diam + 'm / 목표 ' + s.goal + 'm') + (cfg && cfg.mod ? ' · ' + cfg.mod.n : '') + (s.mag > 0 ? ' · 자석 ' + s.mag + '초' : '');
  const FICON = { orb: '●', mag: '◎', gem: '◆', bomb: '▲' };
  if (s.msg) { const f = $('flash'); if (f.dataset.msg !== s.msg) { f.dataset.msg = s.msg; f.className = ''; f.innerHTML = '<i>' + (FICON[s.msgKind] || '●') + '</i>' + s.msg; f.className = 'show ' + (s.msgKind || ''); } } else { $('flash').className = ''; $('flash').dataset.msg = ''; }
  $('combo').textContent = s.combo > 1 ? 'x' + s.combo + ' 연속' : '';
  $('combo').className = s.combo > 1 ? 'on' : '';
  if (s.state === 'play' && s.combo > maxCombo) maxCombo = s.combo;
  if (s.state !== 'play') { if (!saved) { saved = true; record(s); } $('et').textContent = s.state === 'win' ? '목표 달성!' : '시간 종료'; $('es').innerHTML = '<div class="tiles"><div><b>' + s.score + '</b><span>점수</span></div><div><b>' + s.diam + 'm</b><span>지름</span></div><div><b>' + s.eaten + '</b><span>삼킴</span></div></div><div class="res ' + s.state + '">' + (s.state === 'win' ? '남은 ' + s.time + '초' : ob ? '목표까지 ' + OBJ[ob] + ' ' + Math.max(0, cfg.target - pr) + (ob === 'eat' || ob === 'gems' ? '개' : '점') + ' 부족' : '목표까지 ' + Math.max(0, s.goal - s.diam).toFixed(1) + 'm 부족') + '</div>'; $('end').style.display = 'flex'; }
};
const ldSet = (f, msg) => { const b = $('ldfill'); if (b) b.style.width = Math.round(f * 100) + '%'; const m = $('ldmsg'); if (m && msg) m.textContent = msg; };
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
  g = await startGame(document.querySelector('canvas'), { onStats: stats, onProgress: (f) => ldSet(f, f < 0.8 ? '모델 불러오는 중… ' + Math.round(f / 0.8 * 100) + '%' : '효과 준비 중…') });
  g.restart(); $('go').disabled = false; $('go').textContent = '시작';
  document.body.classList.remove('busy'); const ld = $('ld'); if (ld) ld.style.display = 'none';
  window.__ready = true;
} catch (e) { $('go').textContent = '실행할 수 없습니다'; ldSet(1, '불러오기에 실패했어요. 새로고침 해 주세요.'); document.querySelector('#start p').textContent = String(e.message || e); window.__err = String(e && e.message || e); }
const SNM = { park: '공원', alley: '중앙 광장', lot: '주차장', yard: '항구 창고', town: '시가지', park2: '공원', con: '공사 현장', amu: '놀이공원' };   // chapter card labels; independent maps replace these names in unit 2
const renderStages = () => {
  const sd = storyLoad(); let h = ''; if (stage > 0 && !(sd.stars[stage - 1] > 0)) stage = nextStage();   // never leave a locked chapter selected
  STORY.forEach((S, i) => { const open = i === 0 || sd.stars[i - 1] > 0, n = sd.stars[i] || 0; h += '<button type="button" class="sg' + (i === stage ? ' on' : '') + (open ? '' : ' lk') + '" data-i="' + i + '"' + (open ? '' : ' disabled') + '><b>' + (i + 1) + '</b><span class="nm">' + SNM[S.map] + '</span><span class="st">' + (open ? '<em>' + '★'.repeat(n) + '</em><i>' + '★'.repeat(3 - n) + '</i>' : '잠김') + '</span></button>'; });
  $('sgl').innerHTML = h; $('dlgtxt').textContent = STORY[stage].intro; $('sgt').innerHTML = '<b>' + (stage + 1) + '장 ' + STORY[stage].n + '</b><br><span>' + STORY[stage].time + '초 · 목표 ' + objText(STORY[stage]) + (STORY[stage].mod ? ' · ' + STORY[stage].mod.n : '') + '</span>';
  document.querySelectorAll('.sg').forEach((b) => { b.onclick = () => { stage = +b.dataset.i; renderStages(); }; });
};
$('hero').onclick = () => { mode = 5; try { localStorage.setItem('swallow-mode', '5'); } catch {} window.__stageSet = false; showMode(); $('go').click(); };
$('hbtn').onclick = () => { const h = $('help'); h.open = !h.open; if (h.open) h.scrollIntoView({ block: 'end' }); };
const MAPLIST = [{ id: 'park', n: '공원' }, { id: 'plaza', n: '중앙 광장' }, { id: 'lot', n: '주차장 단지' }, { id: 'harbor', n: '항구 창고' }, { id: 'town', n: '시가지' }, { id: 'construction', n: '공사 현장' }, { id: 'amusement', n: '놀이공원' }, { id: 'forest', n: '숲 마을' }, { id: 'desert', n: '사막 주유소' }, { id: 'farm', n: '농장' }, { id: 'snow', n: '설산 마을' }, { id: 'space', n: '우주 기지' }];   // free-mode picker; new maps are appended here
let freeMap = 'park'; try { const s = localStorage.getItem('swallow-map'); if (MAPLIST.some((q) => q.id === s)) freeMap = s; } catch {}
const mpick = document.createElement('div'); mpick.id = 'mpick'; mpick.className = 'row'; mpick.style.display = 'none';
mpick.innerHTML = '<span>맵</span>' + MAPLIST.map((q) => '<button type="button" class="mp" data-id="' + q.id + '">' + q.n + '</button>').join('');
$('modes').after(mpick);
const showMap = () => mpick.querySelectorAll('.mp').forEach((b) => b.classList.toggle('on', b.dataset.id === freeMap));
mpick.querySelectorAll('.mp').forEach((b) => { b.onclick = () => { freeMap = b.dataset.id; try { localStorage.setItem('swallow-map', freeMap); } catch {} showMap(); }; });

// 회차 도전 (multi-round): every round is a random map with a random layout; a cleared round lets you carry one bonus into the next, a failed round ends the run
const NRK = 'swallow-nr-v1'; const NRCAP = 5;   // bonuses persist across failed runs, at most 5 picks per kind
const nrNew = () => ({ v: 1, round: 1, b: { s: 0, t: 0, g: 0 }, best: 0, pend: false, map: MAPLIST[(Math.random() * MAPLIST.length) | 0].id, seed: 1 + ((Math.random() * 996) | 0) });
let NR; try { NR = JSON.parse(localStorage.getItem(NRK)); } catch {}
if (!NR || NR.v !== 1 || !MAPLIST.some((q) => q.id === NR.map)) NR = nrNew();
const nrSave = () => { try { localStorage.setItem(NRK, JSON.stringify(NR)); } catch {} };
const nrGoal = () => Math.min(12, 8 + Math.floor((NR.round - 1) / 2));
const nrMod = () => ({ n: NR.round + '회차 · ' + MAPLIST.find((q) => q.id === NR.map).n, startR: 0.9 + 0.12 * NR.b.s, grow: 1 + 0.06 * NR.b.g });
const nrSub = () => '회차 ' + NR.round + ' · 최고 ' + NR.best + '회차<br><u>크기 +' + (NR.b.s * 0.24).toFixed(1) + 'm</u><u>시간 +' + NR.b.t * 5 + '초</u><u>성장 +' + NR.b.g * 6 + '%</u>';
const pickBox = (id) => { const d = document.createElement('div'); d.className = 'nrp'; d.id = id; d.style.display = 'none'; d.innerHTML = '<div class="nrh">다음 회차로 가져갈 보너스를 고르세요 (종류마다 최대 5번)</div><div class="pkw">' + [['s', '시작 크기', '+0.24m'], ['t', '제한 시간', '+5초'], ['g', '성장 속도', '+6%']].map(([k, a, b]) => '<button type="button" class="pk" data-k="' + k + '">' + a + '<br><span>' + b + '</span></button>').join('') + '</div>'; return d; };
const pkS = pickBox('nrpS'), pkE = pickBox('nrpE');
$('go').parentNode.parentNode.insertBefore(pkS, $('go').parentNode); $('again').parentNode.insertBefore(pkE, $('again'));
const nrRefresh = () => { const need = NR.pend; [pkS, pkE].forEach((d) => d.querySelectorAll('button').forEach((b) => { const c = NR.b[b.dataset.k] >= NRCAP; b.style.opacity = c ? 0.4 : 1; b.firstChild.nodeValue = ({ s: '시작 크기', t: '제한 시간', g: '성장 속도' })[b.dataset.k] + ' ' + NR.b[b.dataset.k] + '/' + NRCAP; })); pkS.style.display = need && mode === 6 ? 'block' : 'none'; if (need && mode === 6) setTimeout(() => pkS.scrollIntoView({ block: 'end' }), 0); if (mode === 6) { $('go').style.display = need ? 'none' : ''; const sp = document.querySelector('.md[data-m="6"] span'); if (sp) sp.innerHTML = nrSub(); } else $('go').style.display = ''; };
[pkS, pkE].forEach((d) => d.querySelectorAll('button').forEach((b) => { b.onclick = () => { if (NR.b[b.dataset.k] >= NRCAP) return; NR.b[b.dataset.k]++; NR.pend = false; nrSave(); pkE.style.display = 'none'; $('again').style.display = ''; nrRefresh(); }; }));
const showMode = () => { if (mode === 5) { if (!window.__stageSet) { stage = nextStage(); window.__stageSet = true; } renderStages(); } $('stg').style.display = mode === 5 ? 'block' : 'none'; $('legend').style.display = mode === 5 ? 'none' : 'block'; document.querySelectorAll('.md').forEach((b) => b.classList.toggle('on', +b.dataset.m === mode)); $('dnote').style.display = mode === 3 ? 'block' : 'none'; mpick.style.display = (mode === 3 || mode === 5 || mode === 6) ? 'none' : 'flex'; $('stg').style.display = mode === 5 ? 'block' : 'none'; showMap(); nrRefresh(); { const pp = loadProf(), li = lvOf(pp.xp); $('plv').textContent = LV[li][1] + ' · 레벨 ' + (li + 1); } const ns = nextStage(); $('herosub').textContent = '이야기 ' + (ns + 1) + '장 · ' + STORY[ns].n + ' · 별 ' + storyLoad().stars.reduce((a, v) => a + v, 0) + '/' + STORY.length * 3; };
document.querySelectorAll('.md').forEach((b) => { b.onclick = () => { mode = +b.dataset.m; try { localStorage.setItem('swallow-mode', String(mode)); } catch {} showMode(); }; });
const cardDaily = () => { const d = daily(), mm = dmod(); MODES[3] = d; document.querySelector('.md[data-m="3"] span').textContent = d.time + '초 · 지름 ' + d.goal + 'm · ' + mm.n; };
cardDaily();
setInterval(cardDaily, 20000); document.addEventListener('visibilitychange', cardDaily);   // an open tab keeps the card in step with the date; the run itself uses its start snapshot
showMode();
const apply = () => { const day = today(); if (mode === 3) cardDaily(); const M = mode === 3 ? daily(day) : mode === 5 ? STORY[stage] : mode === 6 ? { n: '회차 도전', time: 90 + NR.b.t * 5, goal: nrGoal() } : MODES[mode]; cfg = { mode, day, rv: RV, time: M.time, goal: M.goal, mod: mode === 3 ? dmod(day) : mode === 4 ? M.mod : mode === 6 ? nrMod() : mode === 5 ? Object.assign({}, M.mod, { n: stage + 1 + '장 ' + M.n + (M.mod ? ' · ' + M.mod.n : '') }) : null, stage: mode === 5 ? stage : 0 }; g.setMap(mode === 5 ? MP[M.map] : (mode === 3 ? {} : mode === 6 ? { id: NR.map } : { id: freeMap })); if (mode === 6) g.shuffleObjs(NR.seed); g.setMod(cfg.mod || {}); g.relayout(mode === 3 ? (dseed(day) % 997) + 1 : mode === 5 ? M.seed : mode === 6 ? NR.seed : 0); cfg.obj = mode === 5 ? M.obj : 'size'; cfg.target = mode === 5 ? M.goal : M.goal; g.setMode(cfg.time, cfg.obj === 'size' ? cfg.goal : 60); g.objv = cfg.obj === 'size' ? null : { k: cfg.obj, t: cfg.target }; g.setTint(LV[lvOf(loadProf().xp)][2]); };
$('go').onclick = () => { if (!g) return; apply(); $('start').style.display = 'none'; $('hud').hidden = false; saved = false; maxCombo = 0; g.restart(); };
$('next').onclick = () => { stage = Math.min(STORY.length - 1, stage + 1); apply(); $('end').style.display = 'none'; saved = false; maxCombo = 0; g.restart(); };
$('again').onclick = () => { apply(); $('end').style.display = 'none'; saved = false; maxCombo = 0; g.restart(); };
$('dbtn').onclick = dash; $('dbtn2').onclick = dash; $('dclose').onclick = () => { $('dash').style.display = 'none'; };
$('dreset').onclick = () => { if (confirm('기록과 이야기 진행을 모두 지울까요?')) { setKey(STK, { v: 1, stars: STORY.map(() => 0), best: STORY.map(() => 0) }); store([]); prof = blank(); setKey(KEYP, prof); dash(); } };
addEventListener('keydown', (e) => { if (!g) return; g.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', (e) => { g && g.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
const cv = document.querySelector('canvas');
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); org = [e.clientX, e.clientY]; });
cv.addEventListener('pointermove', (e) => { if (!org || !g) return; const dx = e.clientX - org[0], dy = e.clientY - org[1], m = Math.hypot(dx, dy), k = Math.min(1, m / 50); g.inX = m ? dx / m * k : 0; g.inY = m ? dy / m * k : 0; });
const up = () => { org = null; if (g) { g.inX = 0; g.inY = 0; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
window.__g = g; window.__story = { set: (i) => { stage = i; }, n: STORY.length };
