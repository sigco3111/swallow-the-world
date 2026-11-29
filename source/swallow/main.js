import { startGame } from './game.js';
import { CHAPTER_CHAT } from './chapter-chat.js';
const $ = (id) => document.getElementById(id);
let g = null, org = null, saved = false, maxCombo = 0;
const KEY = 'swallow-runs-v1';
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dseed = (day) => { let a = day * 2654435761 >>> 0; a = (a ^ (a >>> 15)) * 2246822519 >>> 0; a = (a ^ (a >>> 13)) * 3266489917 >>> 0; return (a ^ (a >>> 16)) >>> 0; };
const daily = (day = today()) => { const s = dseed(day); return { n: '오늘의 도전', time: [60, 75, 90, 105, 120][s % 5], goal: [6, 7, 8, 9, 10][(s >>> 4) % 5] }; };
const DMODS = [{ n: '작게 시작', startR: 0.7, grow: 1.4 }, { n: '질주', speed: 1.3 }, { n: '점수 2배', score: 2 }, { n: '무거운 성장', grow: 0.8, score: 1.5 }, { n: '느긋한 걸음', speed: 0.85, grow: 1.3 }, { n: '폭풍 질주', speed: 1.2, startR: 0.8, score: 1.5 }];
const RV = 9;   // daily rule version: bump when the daily rules change so same-day records are not compared across rule sets
const dmod = (day = today()) => DMODS[(dseed(day) >>> 8) % DMODS.length];
const MODES = [{ n: '기본', time: 90, goal: 8 }, { n: '속전속결', time: 60, goal: 6 }, { n: '마라톤', time: 150, goal: 12 }, daily(), { n: '세상 삼키기', time: 180, goal: 16, mod: { n: '성장 x1.3', grow: 1.3 } }, { n: '이야기 모드', time: 0, goal: 0 }, { n: '랜덤맵 도전', time: 90, goal: 8 }];
const LV = [[0, '동네 먼지', '#8fe6ff'], [120, '골목 회오리', '#8fe6ff'], [350, '거리 청소부', '#9dffb8'], [750, '도시 삼키미', '#ffe08a'], [1400, '폭풍의 눈', '#ffa5d8'], [2400, '세상 끝 회오리', '#d3b8ff']];

// Twelve chapters, twelve independent maps. Targets belong to this campaign revision.
const OBJ = { size: '지름', eat: '삼키기', score: '점수', gems: '보석' };
const MP = {
  park: {id:'park',orbs:8,bombs:0,gems:3,mags:1,rain:0,cl:[],lm:false},
  plaza: {id:'plaza',orbs:9,bombs:2,gems:5,mags:2,rain:0},
  lot: {id:'lot',orbs:10,bombs:4,gems:4,mags:2,rain:1},
  town: {id:'town',orbs:10,bombs:4,gems:5,mags:2,rain:1},
  harbor: {id:'harbor',orbs:10,bombs:5,gems:5,mags:3,rain:2},
  construction: {id:'construction',orbs:10,bombs:5,gems:5,mags:3,rain:2},
  amusement: {id:'amusement',orbs:9,bombs:3,gems:4,mags:2,rain:2},
  forest: {id:'forest',orbs:10,bombs:4,gems:5,mags:3,rain:2},
  desert: {id:'desert',orbs:10,bombs:4,gems:5,mags:3,rain:2},
  farm: {id:'farm',orbs:10,bombs:4,gems:5,mags:3,rain:2},
  snow: {id:'snow',orbs:10,bombs:4,gems:5,mags:3,rain:2},
  space: {id:'space',orbs:10,bombs:5,gems:5,mags:3,rain:3},
};
const G12 = {n:'성장 x1.2',grow:1.2}, G13 = {n:'성장 x1.3',grow:1.3};
const STORY = [
 {n:'동네 먼지의 아침',map:'park',obj:'size',goal:4,time:70,seed:11,intro:'왕실 비상사태다! 내가 재채기를 했더니 내일 뜰 별들이 지상으로 떨어졌구나. 너, 방금 태어난 회오리지? 우선 공원의 작은 물건부터 삼켜 지름 4m가 되어라. 별 수거는 그다음이다. 왕관은 먹지 말고!',outro:'지름 4m! 훌륭하다. 왕실 청소기보다 조용하고 더 잘 먹는구나. 광장의 두리 반장에게 가거라. 내가 보냈다고 하면… 허가증부터 물을 텐데.'},
 {n:'광장의 분실물',map:'plaza',obj:'eat',goal:60,time:70,seed:12,intro:'왕이 보냈다고요? 청소 허가증은요? 없다고요? 좋아요, 오늘은 몸으로 납부하세요. 광장 바닥의 물건 60개만 정리하면 통행증을 드릴게요. 벤치까지 없어지면… 서서 쉬는 광장이라고 우기죠.',outro:'60개 정리 완료! 허가증에 이름 대신 동그라미를 그렸어요. 잘 어울리네요. 다음은 주차장이에요. 거기서도 합법이라는 뜻은 아니고요.'},
 {n:'주차장 소동',map:'lot',obj:'size',goal:6,time:80,seed:23,intro:'통행증 발급 완료! 그런데 주차장 출구가 막혔네요. 작은 물건부터 삼켜 지름 6m까지 커져요. 자동차는 몸집을 키운 뒤에요. 주차비는 시간당인데, 차가 없어지면 어떻게 계산하죠?',outro:'출구가 뚫렸어요. 주차장도 같이 뚫렸지만요. 시가지에서 모모가 반짝이는 걸 찾았대요. 이번엔 자동차 열쇠가 아니길 바라죠.'},
 {n:'시가지 보석 수색',map:'town',obj:'gems',goal:3,time:80,seed:24,intro:'모모 탐사 보고. 보라 보석에서 별의 신호를 검출했습니다. 3개를 회수하세요. 빨간 가시는 보석이 아닙니다. 지난 로봇도 그걸 보석이라고 했습니다. 수리비는 아직 갚는 중입니다.',outro:'보석 3개 회수. 별 좌표 복원률이 올랐습니다. 왕실 서버가 축하 메시지 대신 점심 메뉴를 보냈군요. 다음 신호는 항구입니다.'},
 {n:'항구의 큰 짐',map:'harbor',obj:'size',goal:7,time:90,seed:37,intro:'항구에 도착했습니다. 별 조각은 큰 상자에, 큰 상자는 더 큰 상자에 포장돼 있습니다. 인간의 배송 체계는 신기하군요. 작은 화물부터 먹어 지름 7m가 되세요. 배송 완료 서명은 제가 합니다.',outro:'화물 처리 완료. 인수자 이름을 회오리라고 썼더니 배송 시스템이 날씨로 분류했습니다. 상자 안에서 별빛 반사판을 찾았습니다. 공사장에 가져가 연결하겠습니다. 반품은 불가합니다.'},
 {n:'공사장의 점심시간',map:'construction',obj:'score',goal:2500,time:90,seed:38,intro:'현장 안내입니다. 점심 전에 자재 2500점어치를 정리해 주세요. 연속으로 삼키면 빨리 끝나요. 안전모를 드리고 싶은데 머리가 어디죠? 일단 안전수칙은 읽은 것으로 처리할게요.',outro:'2500점 정리 끝! 반사판도 연결했어요. 빛이 놀이공원을 가리키네요. 도시락은 제가 챙길게요. 식당이 있던 자리에는 감사 편지를 두고요.'},
 {n:'놀이공원 개장',map:'amusement',obj:'eat',goal:50,time:100,seed:41,intro:'수고한 회오리에게는 놀이공원 자유이용권이다! 이용이 아니라 섭취라고? 왕실 회계는 구분하지 않는다. 50개를 삼켜라. 단, 롤러코스터를 먹고 어지럽다고 왕에게 토하지 말거라.',outro:'50개나 즐겼느냐! 반사판 너머 숲에서 별빛이 응답하는구나. 이제 숲의 별가루를 찾자. 나무는 줄을 서지 않아도 된단다.'},
 {n:'숲의 저녁 모닥불',map:'forest',obj:'size',goal:8,time:110,seed:42,mod:G12,intro:'어서 와! 숲이 별가루 때문에 밤에도 환해져서 강아지들이 밤새 산책 중이야. 버섯과 장작부터 먹고 지름 8m가 되어 줘. 오두막은 가능하면 남겨… 이미 식단표에 적었다고? 협상이 빠르네.',outro:'숲이 조용해졌어. 강아지들도 드디어 쉬겠네. 사막에 가면 모모에게 안부 전해 줘. 자꾸 선인장한테 길을 물어본다더라.'},
 {n:'사막의 마지막 주유소',map:'desert',obj:'size',goal:8,time:110,seed:51,mod:G12,intro:'사막 기지입니다. 신호를 따라왔는데 연료 탱크와 간식 통의 구분이 어렵습니다. 작은 물건부터 삼켜 지름 8m에 도달하세요. 모래는 무료입니다. 추천 메뉴라는 뜻은 아닙니다.',outro:'8m 도달. 선인장의 길 안내는 부정확했지만 경청해 주었습니다. 다음은 농장입니다. 경고: 먹을 수 있는 것과 농부의 재산이 많이 겹칩니다.'},
 {n:'농장의 수확 축제',map:'farm',obj:'score',goal:4000,time:120,seed:52,mod:G12,intro:'큰일이야! 별가루를 뿌렸더니 호박이 밤새 자랐어. 수확을 도와 4000점을 모아 줘. 건초는 소에게 남겨 주면 좋겠지만… 소도 입맛을 다시네. 너희 둘, 식비는 각자 내는 거다!',outro:'수확 끝! 창고 장부에는 풍년, 냉장고에는 공백이 남았네. 설산에는 도시락 챙겨 가. 뭐? 방금 도시락도 먹었다고?'},
 {n:'설산 마을의 겨울',map:'snow',obj:'size',goal:8,time:100,seed:53,mod:G13,intro:'우주로 갈 마지막 길은 설산이에요. 눈사람이 길을 막았지만 본인은 경비원이라네요. 작은 장작부터 삼켜 지름 8m가 되세요. 눈사람 코는 반납할까요? 아, 당근은 농장 소유였군요.',outro:'산길 통과! 당근은 농장에 반납했고 눈사람은 순무로 재취업했어요. 우주 기지에서 왕이 기다려요. 드디어 큰일을 끝내겠네요. 아마요.'},
 {n:'세상 끝 우주기지',map:'space',obj:'size',goal:9,time:150,seed:54,mod:G13,intro:'드디어 발사장이다! 모은 별 신호를 우주로 돌려보내려면 지름 9m의 회오리가 필요하단다. 로켓은 먹지 말고… 모모야, 왜 이미 영수증이 나왔지? 좋다. 오늘부터 네가 로켓이다!',outro:'별들이 제자리로 돌아갔다! 천문대도 정상이다. 그런데 내 왕관 보석이 하나 비었구나? 모모: 마지막 별은 왕관 장식이었습니다. 하늘에 반환했습니다. 몽글: 그럼 왕관은 밤에 올려다보면 되겠구나. 후속 탐사는 랜덤맵 도전에서! 새 배치와 이월 보너스로 이어 가세요.'},
];
const STK = 'swallow-story-v1';
const finiteNonnegative = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const storyLoad = () => { let s = null; try { s = JSON.parse(localStorage.getItem(STK)); } catch {} const values = (a, stars) => Array.from({length:STORY.length}, (_, i) => finiteNonnegative(a?.[i]) ? (stars ? Math.min(3, Math.floor(a[i])) : a[i]) : 0); return {v:1, stars:values(Array.isArray(s?.stars) ? s.stars : [], true), best:values(Array.isArray(s?.best) ? s.best : [], false)}; };
const RETRY=[
 '몽글: 별도 가끔 늦게 뜨는 법이지. 작은 물건부터 다시 모아 보자. 왕관은 이번에도 제외다!',
 '두리: 통행증은 보류지만 벌금은 없어요. 개수가 목표니까 작은 물건을 여러 개 정리해 봐요.',
 '두리: 출구는 아직 좁네요. 작은 물건으로 몸집을 키운 뒤 아까 못 먹던 차로 돌아와요.',
 '모모: 보석 수색을 잠시 중단합니다. 다음에는 보라색 신호부터. 빨간색은 수리비입니다.',
 '모모: 배송 지연 처리 완료. 작은 화물부터 정리하면 큰 상자도 열립니다. 반품은 여전히 불가합니다.',
 '두리: 점심 종이 먼저 울렸네요. 작은 자재를 연속으로 삼키면 점수가 더 올라요. 도시락은 지켰어요.',
 '몽글: 자유이용권은 재발급해 주마. 큰 기구 하나보다 작은 물건 여러 개를 즐겨 보거라!',
 '밀리: 모닥불은 내가 지킬게. 버섯과 장작부터 천천히 키워 봐. 강아지도 응원하고 있어!',
 '모모: 주유소 휴게 시간입니다. 작은 물건부터 먹고 큰 설비로 돌아오세요. 모래는 식사에 안 셉니다.',
 '밀리: 수확 축제는 내일도 열려. 작은 수확물을 연속으로 모아 점수를 올려 보자. 식비 장부는 내가 맡을게.',
 '두리: 눈길에서는 쉬었다 가도 돼요. 작은 장작부터 커지면 눈사람 경비원도 길을 비켜 줄 거예요.',
 '몽글: 발사는 연기할 수 있어도 저녁은 못 미루지. 작은 화물부터 다시 자라 보자. 별들은 기다려 준단다.'
];
const storyStars = (win, left, time) => (!win ? 0 : left >= time * 0.55 ? 3 : left >= time * 0.3 ? 2 : 1);
const objText = (S) => S.obj === 'size' ? '지름 ' + S.goal + 'm' : S.obj === 'eat' ? '삼키기 ' + S.goal + '개' : S.obj === 'score' ? S.goal + '점' : '보석 ' + S.goal + '개';
const nextStage = () => { const s = storyLoad(); let i = 0; while (i < STORY.length - 1 && s.stars[i] > 0) i++; return i; };
let stage = 0;
const gain = (x) => Math.floor(x.score / 10) + (x.win ? 50 : 0);
const lvOf = (xp) => { let i = 0; while (i + 1 < LV.length && xp >= LV[i + 1][0]) i++; return i; };
let mode = 0, cfg = null;   // cfg: snapshot taken when a run starts (mode, day, rule version, time, goal, modifier); everything about that run reads it, so a midnight crossing cannot mix days
try { const storedMode = +localStorage.getItem('swallow-mode'); mode = Number.isInteger(storedMode) && storedMode >= 0 && storedMode < MODES.length ? storedMode : 0; } catch {}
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
const load = () => { try { const rows = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(rows) ? rows.filter(x => x && typeof x === 'object' && ['score','diam','eaten','used'].every(k => finiteNonnegative(x[k])) && (x.mode == null || Number.isInteger(x.mode) && x.mode >= 0 && x.mode < MODES.length)).map(x => ({...x,win:x.win===true,combo:finiteNonnegative(x.combo)?x.combo:0,...Object.fromEntries(['prop','car','bld','orbs','bombs','gems','mags'].map(k=>[k,finiteNonnegative(x[k])?x[k]:0]))})) : []; } catch { return []; } };
let storeOk = true;
const setKey = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); const ok = localStorage.getItem(k) !== null; storeOk = storeOk && ok; return ok; } catch { storeOk = false; return false; } };
const store = (a) => setKey(KEY, a.slice(-200));
// lifetime profile: totals, bests and experience live here, separate from the recent-run list (which keeps the last 200 for the chart)
let prof = null;
function normalizeProf(p) {
  const fallback = load().reduce(addRun, blank()), out = {...p};
  out.dataPartial = p.dataPartial || !Object.entries(blank()).every(([k,v]) => ['v','modeBest','modeTime','dayBest','bestTime'].includes(k) || finiteNonnegative(p[k])) || !Array.isArray(p.modeBest) || !Array.isArray(p.modeTime) || !p.dayBest;
  for (const [k, value] of Object.entries(blank())) {
    if (['v','modeBest','modeTime','dayBest','bestTime'].includes(k)) continue;
    if (!finiteNonnegative(out[k])) out[k] = fallback[k] ?? value;
  }
  for (const k of ['orbs','bombs','gems','mags']) if (!finiteNonnegative(out[k])) out[k] = fallback[k] || 0;
  const time = (v, alt) => v === null || finiteNonnegative(v) ? v : alt;
  out.bestTime = time(out.bestTime, fallback.bestTime);
  out.modeBest = Array.from({length:MODES.length}, (_,i) => finiteNonnegative(p.modeBest?.[i]) ? p.modeBest[i] : fallback.modeBest[i]);
  out.modeTime = Array.from({length:MODES.length}, (_,i) => time(p.modeTime?.[i], fallback.modeTime[i]));
  const day = p.dayBest && typeof p.dayBest === 'object' ? p.dayBest : fallback.dayBest;
  out.dayBest = {day:finiteNonnegative(day.day)?day.day:0,rv:finiteNonnegative(day.rv)?day.rv:0,score:finiteNonnegative(day.score)?day.score:0,time:time(day.time,null)};
  return out;
}
function loadProf() { return loadProf0(); }
function loadProf0() {
  if (prof) return prof;
  try { const raw = localStorage.getItem(KEYP); if (raw) { prof = JSON.parse(raw); if (prof && (prof.v === 1 || prof.v === 2)) prof = normalizeProf(prof); if (prof && prof.v === 2) return prof; if (prof && prof.v === 1) { const rr = load(); if (prof.plays <= rr.length) { prof = rr.reduce(addRun, blank()); } else {   // more plays than stored runs: the old time totals cannot be checked, so drop them and rebuild the time stats from the stored runs that have a valid time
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
  addRun(p, run); runs.push(run); let ok = store(runs) & setKey(KEYP, p);
  let storyBit = '', starsHtml = '';
  if (mode === 5) { const sd = storyLoad(), k = cfg.stage, st = storyStars(run.win, s.time, cfg.time); const had = sd.stars[k]; sd.stars[k] = Math.max(sd.stars[k], st); sd.best[k] = Math.max(sd.best[k], run.score); ok &= setKey(STK, sd); storyBit = run.win ? (cfg.stage + 1) + '장 클리어' + (st > had && had > 0 ? ' · 별 갱신' : '') : ''; starsHtml = run.win ? '<div class="stars">' + '★'.repeat(st) + '<i>' + '★'.repeat(3 - st) + '</i></div>' : ''; $('story').textContent = run.win ? STORY[k].outro : RETRY[k]; $('next').style.display=run.win?'inline-block':'none';$('next').textContent=k<STORY.length-1?'다음 장으로':'랜덤맵 도전으로 계속'; } else { $('story').textContent = ''; $('next').style.display = 'none'; }
  let nrBit = ''; pkE.style.display = 'none'; $('again').style.display = ''; $('again').textContent = '다시 하기';
  if (mode === 6) { if (run.win) { NR.best = Math.max(NR.best, NR.round); NR.round++; NR.pend = true; NR.map = MAPLIST[(Math.random() * MAPLIST.length) | 0].id; NR.seed = 1 + ((Math.random() * 996) | 0); nrBit = (NR.round - 1) + '회차 클리어'; if (['s', 't', 'g'].every((k) => NR.b[k] >= NRCAP)) NR.pend = false; pkE.style.display = NR.pend ? 'block' : 'none'; $('again').style.display = ''; $('again').textContent = NR.pend?'보너스 선택 후 계속':'다음 랜덤맵으로'; } else { nrBit = NR.round + '회차에서 종료 · 최고 ' + NR.best + '회차'; const keep = NR.best, kb = NR.b; NR = nrNew(); NR.best = keep; NR.b = kb; $('again').textContent = '새 랜덤맵 도전'; } ok &= nrSave(); nrRefresh(); }
  $('end').classList.toggle('nr-result',mode===6);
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
const TABN = ['전체', '기본', '속전속결', '마라톤', '오늘의 도전', '세상 삼키기', '이야기', '랜덤맵 도전'];
const tabMode = (t) => t - 1;
const renderTabs = () => { const focused=dtabs.contains(document.activeElement)?document.activeElement.dataset.t:null;dtabs.innerHTML = TABN.map((n, i) => '<button type="button" class="tb' + (i - 1 === dashTab ? ' on' : '') + '" data-t="' + (i - 1) + '" aria-pressed="' + (i - 1 === dashTab) + '">' + n + '</button>').join(''); dtabs.querySelectorAll('button').forEach((b) => { b.onclick = () => { dashTab = +b.dataset.t; dash(); }; });if(focused!==null)dtabs.querySelector('[data-t="'+focused+'"]')?.focus({preventScroll:true}); };
function dashMode(r, p) {
  const md = dashTab, rs = r.filter((x) => (x.mode || 0) === md), n = rs.length, w = rs.filter((x) => x.win).length, sum = (f) => rs.reduce((a, x) => a + f(x), 0);
  const okT = (x) => x.win && (x.uv === 2 || !(x.orbs > 0));
  const bt = md === 3 ? (rs.filter(okT).length ? Math.min(...rs.filter(okT).map((x) => x.used)) : null) : p.modeTime[md];
  const bs = md === 3 ? (n ? Math.max(...rs.map((x) => x.score)) : 0) : p.modeBest[md];
  let cards;
  if (md === 5) { const sd = storyLoad(); cards = [['클리어한 장', sd.stars.filter((v) => v > 0).length + ' / ' + STORY.length], ['별 합계', sd.stars.reduce((a, v) => a + v, 0) + ' / ' + STORY.length * 3], ['최고 점수', (n || bs) ? bs : '-'], ['플레이 (최근)', n + '회'], ['달성률 (최근)', n ? Math.round(w / n * 100) + '%' : '-'], ['최대 지름 (최근)', n ? fmt(Math.max(...rs.map((x) => x.diam)), 1) + 'm' : '-']]; }
  else if (md === 6) { cards = [['최고 회차', NR.best + '회차'], ['현재 회차', NR.round + '회차'], ['보너스 합', (NR.b.s + NR.b.t + NR.b.g) + ' / ' + NRCAP * 3], ['최고 점수', (n || bs) ? bs : '-'], ['플레이 (최근)', n + '회'], ['클리어 (최근)', w + '회']]; }
  else { cards = [['플레이 (최근)', n + '회'], ['달성률 (최근)', n ? Math.round(w / n * 100) + '%' : '-'], [md===3?'최고 점수 (최근)':'최고 점수', (n || bs) ? bs : '-'], ['평균 점수 (최근)', n ? Math.round(sum((x) => x.score) / n) : '-'], ['최대 지름 (최근)', n ? fmt(Math.max(...rs.map((x) => x.diam)), 1) + 'm' : '-'], [md===3?'최단 달성 (최근)':'최단 달성', bt != null ? fmt(bt, 1) + '초' : '-'], ['최고 연속 (최근)', n ? 'x' + Math.max(...rs.map((x) => x.combo || 0)) : '-'], ['평균 삼킴 (최근)', n ? Math.round(sum((x) => x.eaten) / n) + '개' : '-'], ['최근 10판 달성률', n ? Math.round(rs.slice(-10).filter((x) => x.win).length / Math.min(10, n) * 100) + '%' : '-']]; }
  $('cards').innerHTML = '<div class="dgrid">' + cards.map(([a, b]) => '<div class="cd"><b>' + b + '</b><span>' + a + '</span></div>').join('') + '</div>';
  if(md===5){const sd=storyLoad(),rows=STORY.map((S,i)=>{const tries=rs.filter(x=>x.stage===i),wins=tries.filter(x=>x.win).length;return '<article class="chapterrec"><div><b>'+(i+1)+'장 · '+S.n+'</b><span class="recstars" aria-label="별 '+sd.stars[i]+'개">'+'★'.repeat(sd.stars[i])+'☆'.repeat(3-sd.stars[i])+'</span></div><p>최고 점수 '+(sd.best[i]>0?sd.best[i]+'점':'기록 없음')+'</p><small>최근 시도 '+tries.length+'회 · 달성 '+wins+'회</small></article>';});$('cards').insertAdjacentHTML('beforeend','<section id="chapterrecords"><h3>장별 기록</h3><p class="recnote">별과 최고 점수는 저장된 이야기 기록입니다. 시도·달성 횟수는 최근 200판 중 이야기 기록만 셉니다.</p>'+rows.join('')+'</section>');}
  const last = rs.slice(-14), mx = Math.max(1, ...last.map((x) => x.score));
  $('chart').innerHTML = last.length ? last.map((x) => '<i class="' + (x.win ? '' : 'l') + '" style="height:' + Math.max(4, x.score / mx * 100) + '%"></i>').join('') : '<span style="margin:auto;font-size:13px">이 모드의 기록이 아직 없습니다</span>';
  $('recent').innerHTML = (last.length ? TABN[md + 1] + ' 최근 점수 (파랑 달성, 빨강 시간 종료)<br>' + last.slice().reverse().slice(0, 6).map((x) => x.score + '점 · ' + fmt(x.diam, 1) + 'm · ' + (x.win ? '달성 ' + (okT(x) ? fmt(x.used, 1) + '초' : '시간 신뢰불가') : '시간 종료') + (x.mod ? ' · ' + x.mod : '')).join('<br>') : '') + (md===3?'<br>* 오늘의 도전 통계는 저장된 최근 200판 중 이 모드의 기록입니다. 날짜와 규칙이 다른 도전을 함께 집계합니다. 오늘 최고는 전체 요약에서 확인하세요.':'<br>* 점수와 시간 최고는 전체 기록, 나머지는 저장된 최근 기록 기준입니다.');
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
  renderTabs(); if (dashTab >= 0) dashMode(r, p);
  if (!storeOk) $('recent').innerHTML += '<br>이 브라우저에서는 기록이 저장되지 않습니다. 지난 기록은 남지 않습니다.';
  if (p.dataPartial) $('recent').innerHTML += '<br>* 저장된 통계 일부가 없어 확인 가능한 최근 기록으로 보완했습니다. 누적 점수와 경험치는 보존하며, 일부 수치는 전체 기록과 다를 수 있습니다.';
  $('dash').style.display = 'flex';
}
const renderExplore=()=>{
  const destinations=g.exploration||[],found=destinations.filter(d=>d.found).length;
  $('explore').hidden=!destinations.length;
  if(destinations.length){
    $('exploretoggle').textContent='선택 탐험 '+found+'/'+destinations.length+($('explorelist').hidden?' ▾':' ▴');
    const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
    $('explorelist').replaceChildren();const note=document.createElement('p');note.textContent=g.discoveryNotice&&g.elapsed<g.discoveryNotice.until?'방문 · '+g.discoveryNotice.label+' · 메뉴의 탐험 수첩에 메모가 남았어요.':'방문은 자유! 본편 목표·점수는 그대로예요. 메모는 메뉴의 탐험 수첩에서 읽어요.';$('explorelist').append(note);
    for(const d of destinations){const dx=d.x-g.px,dz=d.z-g.pz,screenX=dx*Math.cos(g.yaw)-dz*Math.sin(g.yaw),screenUp=-dx*Math.sin(g.yaw)-dz*Math.cos(g.yaw),angle=(Math.atan2(screenX,screenUp)+Math.PI*2)%(Math.PI*2),row=document.createElement('div');row.textContent=(d.found?'✓':arrows[Math.round(angle/(Math.PI/4))%8])+' '+d.label+(d.found?' · 방문':' · '+Math.round(Math.hypot(dx,dz))+'m');$('explorelist').append(row);}
  }
};
const stats = (s) => {
  const ob = cfg && cfg.mode === 5 && cfg.obj !== 'size' ? cfg.obj : '', pr = ob === 'eat' ? s.eaten : ob === 'score' ? s.score : ob === 'gems' ? (g.gems || 0) : 0;
  $('t').textContent = s.time + '초'; $('s').textContent = s.score + '점';
  $('fill').style.width = Math.max(0, Math.min(100, ob ? pr / cfg.target * 100 : (s.diam - 1.8) / (s.goal - 1.8) * 100)) + '%';
  $('sub').textContent = (ob ? OBJ[ob] + ' ' + pr + ' / 목표 ' + cfg.target + ' · ' + s.diam + 'm' : s.diam + 'm / 목표 ' + s.goal + 'm') + (cfg && cfg.mod ? ' · ' + cfg.mod.n : '') + (s.mag > 0 ? ' · 자석 ' + s.mag + '초' : '');
  if(g.discoveryNotice&&s.elapsed>=g.discoveryNotice.until)g.discoveryNotice=null;
  if(!g.paused&&s.state==='play'&&!s.msg&&!g.discoveryNotice&&g.discoveries?.length)g.discoveryNotice={label:g.discoveries.shift(),until:s.elapsed+4};
  renderExplore();
  const notice=g.discoveryNotice&&!g.paused&&s.state==='play'&&$('explorelist').hidden?'방문 · '+g.discoveryNotice.label+' · 탐험 수첩에 메모가 남았어요.':'';
  const message=s.msg||notice,kind=s.msg?s.msgKind:'discovery';
  const FICON = { orb: '●', mag: '◎', gem: '◆', bomb: '▲' };
  if (message) { const f = $('flash'); if (f.dataset.msg !== message) { f.dataset.msg = message; f.className = ''; f.innerHTML = '<i>' + (FICON[kind] || '✓') + '</i>' + message; f.className = 'show ' + kind; } } else { $('flash').className = ''; $('flash').dataset.msg = ''; }
  $('combo').textContent = s.combo > 1 ? 'x' + s.combo + ' 연속' : '';
  $('combo').className = s.combo > 1 ? 'on' : '';
  if (s.state === 'play' && s.combo > maxCombo) maxCombo = s.combo;
  if(cfg&&mode===5&&s.state==='play'&&!g.paused)storyTalk(s,pr);
  if (s.state !== 'play'&&$('start').style.display==='none') { const opening = !saved; if (!saved) { saved = true; record(s); } $('et').textContent = s.state === 'win' ? '목표 달성!' : '시간 종료'; $('es').innerHTML = '<div class="tiles"><div><b>' + s.score + '</b><span>점수</span></div><div><b>' + s.diam + 'm</b><span>지름</span></div><div><b>' + s.eaten + '</b><span>삼킴</span></div></div><div class="res ' + s.state + '">' + (s.state === 'win' ? '남은 ' + s.time + '초' : ob ? '목표까지 ' + OBJ[ob] + ' ' + Math.max(0, cfg.target - pr) + (ob === 'eat' || ob === 'gems' ? '개' : '점') + ' 부족' : '목표까지 ' + Math.max(0, s.goal - s.diam).toFixed(1) + 'm 부족') + '</div>'; $('end').style.display = 'flex'; if (opening) {renderFieldNotes('endnotes','endnotesbody');$('endnotes').querySelector('summary').textContent='이번 판 탐험 수첩 · '+(g.exploration||[]).filter(d=>d.found).length+'/'+(g.exploration||[]).length;$('end').querySelector('.card').scrollTop = 0;$('et').tabIndex=-1;$('et').focus({preventScroll:true});} $('talk').hidden=true; $('pausebtn').hidden=true; }
};
const ldSet = (f, msg) => { const b = $('ldfill'); if (b) b.style.width = Math.round(f * 100) + '%'; const m = $('ldmsg'); if (m && msg) m.textContent = msg; };
try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
  g = await startGame(document.querySelector('canvas'), { onStats: stats, onProgress: (f) => ldSet(f, f < 0.8 ? '모델 불러오는 중… ' + Math.round(f / 0.8 * 100) + '%' : '효과 준비 중…') });
  g.restart(); g.pause(true); $('go').disabled = false; $('go').textContent = '시작';
  document.body.classList.remove('busy'); const ld = $('ld'); if (ld) ld.style.display = 'none';
  if(g.modelFailures.length){const p=document.createElement('p');p.id='assetwarning';p.textContent='그림 모델 '+g.modelFailures.length+'개를 불러오지 못해 해당 물체만 임시 모양으로 표시합니다. 크기와 게임 진행은 유지됩니다. 연결을 확인한 뒤 새로고침하면 다시 불러옵니다.';$('go').parentNode.before(p);}
  window.__ready = true;
} catch (e) { $('go').textContent = '실행할 수 없습니다'; ldSet(1, '불러오기에 실패했어요. 새로고침 해 주세요.'); document.querySelector('#start p').textContent = String(e.message || e); window.__err = String(e && e.message || e); }
const SNM = {park:'동네 공원',plaza:'중앙 광장',lot:'주차장 단지',town:'시가지',harbor:'항구 창고',construction:'공사 현장',amusement:'놀이공원',forest:'숲 마을',desert:'사막 주유소',farm:'농장',snow:'설산 마을',space:'우주 기지'};
const PORTRAITS=Object.fromEntries(Object.entries(import.meta.glob('./portraits/*.webp',{eager:true,query:'?url',import:'default'})).map(([p,u])=>[p.split('/').pop().replace('.webp',''),u]));
const CAST={king:{n:'우주왕 몽글',img:'king'},mayor:{n:'동네 반장 두리',img:'mayor'},farmer:{n:'수확대장 밀리',img:'farmer'},robot:{n:'탐사로봇 모모',img:'robot'}};
const SPEAKERS=['king','mayor','mayor','robot','robot','mayor','king','farmer','robot','farmer','mayor','king'];
const BANTER=[['왕실 비품은 칼로리에서 제외해 다오!', '잘한다! 이 정도면 별도 소화하겠구나.'], ['허가증은 먹는 게 아니에요!', '광장이 넓어졌네요. 예산은 줄었고요.'], ['주차선까지 없어지면 무료주차인가요?','큰 차는 아직 무리면 남겨 둬요. 작은 물건부터!'], ['별 신호 양호. 점심 신호는 더 강합니다.', '보라색은 보석, 빨간색은 수리비입니다.'], ['상자 안에 상자. 포장 철학이 깊군요.', '배송 완료. 주소는 회오리 뱃속입니다.'], ['안전모 대신 안전거리 확보!', '일이 빠르네요. 식당은 남겨 주세요.'], ['자유이용권에 무한섭취는 없었는데!','롤러코스터보다 네 배가 잘 도는구나.'], ['장작은 겨울 저축이었는데!','강아지들 산책길은 남겨 줘!'], ['모래 0원. 치과 비용은 별도입니다.', '선인장에게 또 길을 묻지 않겠습니다.'], ['건초는 디저트가 아니라니까!', '호박은 풍년인데 냉장고는 흉년이야!'], ['눈사람 경비원, 근무지 이탈!', '당근의 소유권은 아직 농장에 있어요.'], ['로켓 맛은 왕실 기밀로 해 두자.', '모모: 추진체 대신 식욕을 사용합니다.']];
const showSpeaker=(i)=>{const C=CAST[SPEAKERS[i]];const img=document.querySelector('#dlg img');img.src=PORTRAITS[C.img];img.alt=C.n;document.querySelector('#dlg .dname').textContent=C.n;};
let talkSeen=new Set(),talkUntil=0,talkLog=[];
const MILESTONE=[
 '벌써 절반이다! 왕실 청소기는 이쯤에서 먼지통을 비우지. 넌 계속 먹는구나.',
 '서른 개 정리됐어요! 통행증 반쪽 발급. 나머지 반쪽도 먹으면 안 돼요.',
 '몸집이 커졌네요. 이제 주변을 다시 살펴봐요. 아까 못 먹던 물건도 메뉴가 됐을 거예요.',
 '보석 신호 둘 확인. 마지막도 보라색입니다. 색상 예산을 아꼈습니다.',
 '상자 속 별 신호가 선명해졌습니다. 포장재보다 내용물이 적다는 결론입니다.',
 '절반 정리했어요! 현장 반장이 박수를 치려는데 장갑도 삼켰네요.',
 '스물다섯 개! 자유이용권의 본전을 뽑는 방식이 과격하구나.',
 '벌써 이만큼 자랐네! 강아지가 널 새 산책로로 착각해. 잠깐만 비켜 줘.',
 '성장 절반 확인. 연료 없이 움직이는 운송수단이라 주유소가 긴장합니다.',
 '이천 점! 풍년은 맞는데 수확물이 전부 네 쪽으로 가는구나.',
 '절반 넘었어요. 눈사람이 사직서를 냈어요. 녹기 전에 처리해 달래요.',
 '별 신호 절반 복원! 모모가 네 식비를 발사 비용으로 처리했단다.'
];
const storyTalk=(s,progress)=>{
 const elapsed=s.elapsed||0,S=STORY[cfg.stage],ratio=cfg.obj==='size'?Math.max(0,(s.diam-1.8)/(cfg.target-1.8)):progress/cfg.target;
 const say=(key,text)=>{talkSeen.add(key);talkUntil=elapsed+5;talkLog.push({who:CAST[SPEAKERS[cfg.stage]].n,text,at:Math.floor(elapsed)});talk(cfg.stage,text);};
 if(!talkSeen.has('begin'))say('begin','작은 것부터 천천히. 오늘의 목표는 '+objText(S)+'!');
 else if(!talkSeen.has('bomb')&&(g.bombs||0)>0)say('bomb','빨간 가시는 별 조각이 아니에요! 몸집을 다시 키워요. 수리비 대신 작은 물건부터.');
 else if(!talkSeen.has('half')&&ratio>=.5&&elapsed>=talkUntil)say('half',MILESTONE[cfg.stage]);
 else if(!talkSeen.has('late')&&s.time<=20&&elapsed>=talkUntil)say('late',cfg.obj==='gems'?'보라 보석 신호를 따라가요. 빨간 가시는 두고요!':cfg.obj==='score'?'작은 물건을 연속으로 삼키면 점수가 더 올라요!':cfg.obj==='eat'?'개수가 목표예요. 큰 건물 하나보다 작은 물건 여러 개부터!':'아까 너무 컸던 물건을 다시 살펴봐요. 작은 것부터 먹고 돌아오면 돼요!');
 else if(!talkSeen.has('banter')&&elapsed>=8&&elapsed>=talkUntil)say('banter',BANTER[cfg.stage][0]);
 else if(!talkSeen.has('banter2')&&elapsed>=30&&s.time>25&&elapsed>=talkUntil)say('banter2',BANTER[cfg.stage][1]);
 else if(elapsed>=talkUntil)$('talk').hidden=true;
};
const talk=(i,text)=>{if(mode!==5)return;const C=CAST[SPEAKERS[i]],t=$('talk');t.querySelector('img').src=PORTRAITS[C.img];t.querySelector('b').textContent=C.n;t.querySelector('p').textContent=text;t.hidden=false;};
const SCENES=Object.fromEntries(Object.entries(import.meta.glob('./scenes/*.webp',{eager:true,query:'?url',import:'default'})).map(([p,u])=>[p.split('/').pop().replace('.webp',''),u]));
const THUMBS=Object.fromEntries(Object.entries(import.meta.glob('./thumbs/*.svg',{eager:true,query:'?url',import:'default'})).map(([p,u])=>[p.split('/').pop().replace('.svg',''),u]));
const renderStages = () => {
  const focused=document.activeElement?.matches('.sg')?document.activeElement.dataset.i:null;
  const sd = storyLoad(); let h = ''; if (stage > 0 && !(sd.stars[stage - 1] > 0)) stage = nextStage();   // never leave a locked chapter selected
  STORY.forEach((S, i) => { const open = i === 0 || sd.stars[i - 1] > 0, n = sd.stars[i] || 0; h += '<button type="button" class="sg' + (i === stage ? ' on' : '') + (open ? '' : ' lk') + '" data-i="' + i + '" aria-pressed="' + (i === stage) + '"' + (open ? '' : ' disabled') + '><img class="mapthumb" src="' + (SCENES[S.map]||THUMBS[S.map]) + '" alt="' + SNM[S.map] + ' 장소 일러스트"><b>' + (i + 1) + '</b><span class="nm">' + SNM[S.map] + '</span><span class="st">' + (open ? '<em>' + '★'.repeat(n) + '</em><i>' + '★'.repeat(3 - n) + '</i>' : '잠김') + '</span></button>'; });
  $('sgl').innerHTML = h; showSpeaker(stage); $('dlgtxt').textContent = STORY[stage].intro; $('sgt').innerHTML = '<b>' + (stage + 1) + '장 ' + STORY[stage].n + '</b><br><span>' + STORY[stage].time + '초 · 목표 ' + objText(STORY[stage]) + (STORY[stage].mod ? ' · ' + STORY[stage].mod.n : '') + '</span>';
  document.querySelectorAll('.sg').forEach((b) => { b.onclick = () => { stage = +b.dataset.i; renderStages(); }; });
  if(focused!==null)document.querySelector('.sg[data-i="'+focused+'"]')?.focus({preventScroll:true});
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

// 랜덤맵 도전 (multi-round): every round is a random map with a random layout; a cleared round lets you carry one bonus into the next, a failed round ends the run
const NRK = 'swallow-nr-v1'; const NRCAP = 5;   // bonuses persist across failed runs, at most 5 picks per kind
const nrNew = () => ({ v: 1, round: 1, b: { s: 0, t: 0, g: 0 }, best: 0, pend: false, map: MAPLIST[(Math.random() * MAPLIST.length) | 0].id, seed: 1 + ((Math.random() * 996) | 0) });
let NR; try { NR = JSON.parse(localStorage.getItem(NRK)); } catch {}
if (!NR || NR.v !== 1) NR = nrNew();
else {
  const fallback = nrNew(), count = (v, d) => Number.isSafeInteger(v) && v >= 0 ? v : d;
  NR = {v:1, round:Math.max(1,count(NR.round,1)), best:count(NR.best,0), pend:NR.pend===true, map:MAPLIST.some(q=>q.id===NR.map)?NR.map:fallback.map, seed:Number.isInteger(NR.seed)&&NR.seed>=1&&NR.seed<=996?NR.seed:fallback.seed, b:Object.fromEntries(['s','t','g'].map(k=>[k,Math.min(NRCAP,count(NR.b?.[k],0))]))};
  if (Object.values(NR.b).every(n=>n===NRCAP)) NR.pend = false;
}
let nrSaveFailed=false;
const nrSave = () => {const ok=setKey(NRK, NR);nrSaveFailed=!ok;for(const id of ['nrwarnS','nrwarnE'])if($(id))$(id).hidden=ok;return ok;};
const nrGoal = () => Math.min(12, 8 + Math.floor((NR.round - 1) / 2));
const nrMod = () => ({ n: NR.round + '회차 · ' + MAPLIST.find((q) => q.id === NR.map).n, startR: 0.9 + 0.12 * NR.b.s, grow: 1 + 0.06 * NR.b.g });
const nrSub = () => '회차 ' + NR.round + ' · 최고 ' + NR.best + '회차<br><u>크기 +' + (NR.b.s * 0.24).toFixed(2) + 'm</u><u>시간 +' + NR.b.t * 5 + '초</u><u>성장 +' + NR.b.g * 6 + '%</u>';
const pickBox = (id) => { const d = document.createElement('div'); d.className = 'nrp'; d.id = id; d.style.display = 'none'; d.innerHTML = '<div class="nrh">다음 회차로 가져갈 보너스를 고르세요 (종류마다 최대 5번)</div><div class="pkw">' + [['s', '시작 크기', '+0.24m'], ['t', '제한 시간', '+5초'], ['g', '성장 속도', '+6%']].map(([k, a, b]) => '<button type="button" class="pk" data-k="' + k + '">' + a + '<br><span>' + b + '</span></button>').join('') + '</div>'; return d; };
const pkS = pickBox('nrpS'), pkE = pickBox('nrpE');
$('go').parentNode.parentNode.insertBefore(pkS, $('go').parentNode); $('again').parentNode.parentNode.insertBefore(pkE, $('again').parentNode);
for(const [id,before]of [['nrwarnS',$('go').parentNode],['nrwarnE',$('again').parentNode]]){const p=document.createElement('p');p.id=id;p.className='nr-save-warning';p.hidden=true;p.setAttribute('role','status');p.textContent='회차 진행이 저장되지 않았어요. 이 창에서는 계속할 수 있지만 새로고침하면 진행이 사라질 수 있어요.';before.parentNode.insertBefore(p,before);}
const nrRefresh = () => { $('nrwarnS').hidden=mode!==6||!nrSaveFailed;const need = NR.pend; [pkS, pkE].forEach((d) => d.querySelectorAll('button').forEach((b) => { const c = NR.b[b.dataset.k] >= NRCAP; b.disabled=c;b.style.opacity = c ? 0.4 : 1; b.firstChild.nodeValue = ({ s: '시작 크기', t: '제한 시간', g: '성장 속도' })[b.dataset.k] + ' ' + NR.b[b.dataset.k] + '/' + NRCAP; })); pkS.style.display = need && mode === 6 ? 'block' : 'none'; if (need && mode === 6) setTimeout(() => pkS.scrollIntoView({ block: 'center' }), 0); if (mode === 6) { $('go').style.display = need ? 'none' : ''; const sp = document.querySelector('.md[data-m="6"] span'); if (sp) sp.innerHTML = nrSub(); } else $('go').style.display = ''; };
[pkS, pkE].forEach((d) => d.querySelectorAll('button').forEach((b) => { b.onclick = () => { if (NR.b[b.dataset.k] >= NRCAP) return; NR.b[b.dataset.k]++; NR.pend = false; nrSave(); pkE.style.display = 'none'; $('again').style.display = ''; if(mode===6)$('again').textContent='다음 랜덤맵으로'; nrRefresh(); }; }));
const showMode = () => { if (mode === 5) { if (!window.__stageSet) { stage = nextStage(); window.__stageSet = true; } renderStages(); } $('stg').style.display = mode === 5 ? 'block' : 'none'; $('legend').style.display = mode === 5 ? 'none' : 'block'; document.querySelectorAll('.md').forEach((b) => b.classList.toggle('on', +b.dataset.m === mode)); $('dnote').style.display = mode === 3 ? 'block' : 'none'; mpick.style.display = (mode === 3 || mode === 5 || mode === 6) ? 'none' : 'flex'; $('stg').style.display = mode === 5 ? 'block' : 'none'; showMap(); nrRefresh(); { const pp = loadProf(), li = lvOf(pp.xp); $('plv').textContent = LV[li][1] + ' · 레벨 ' + (li + 1); } const ns = nextStage(); $('herosub').textContent = '이야기 ' + (ns + 1) + '장 · ' + STORY[ns].n + ' · 별 ' + storyLoad().stars.reduce((a, v) => a + v, 0) + '/' + STORY.length * 3; };
document.querySelectorAll('.md').forEach((b) => { b.onclick = () => { mode = +b.dataset.m; try { localStorage.setItem('swallow-mode', String(mode)); } catch {} showMode(); }; });
const cardDaily = () => { const d = daily(), mm = dmod(); MODES[3] = d; document.querySelector('.md[data-m="3"] span').textContent = d.time + '초 · 지름 ' + d.goal + 'm · ' + mm.n; };
cardDaily();
setInterval(cardDaily, 20000); document.addEventListener('visibilitychange', cardDaily);   // an open tab keeps the card in step with the date; the run itself uses its start snapshot
showMode();
const apply = () => { const day = today(); if (mode === 3) cardDaily(); const M = mode === 3 ? daily(day) : mode === 5 ? STORY[stage] : mode === 6 ? { n: '랜덤맵 도전', time: 90 + NR.b.t * 5, goal: nrGoal() } : MODES[mode]; cfg = { mode, day, rv: RV, time: M.time, goal: M.goal, mod: mode === 3 ? dmod(day) : mode === 4 ? M.mod : mode === 6 ? nrMod() : mode === 5 ? Object.assign({}, M.mod, { n: stage + 1 + '장 ' + M.n + (M.mod ? ' · ' + M.mod.n : '') }) : null, stage: mode === 5 ? stage : 0 }; g.setMap(mode === 5 ? MP[M.map] : (mode === 3 ? {} : mode === 6 ? { id: NR.map } : { id: freeMap })); if (mode === 6) g.shuffleObjs(NR.seed); g.setMod(cfg.mod || {}); g.relayout(mode === 3 ? (dseed(day) % 997) + 1 : mode === 5 ? M.seed : mode === 6 ? NR.seed : 0); cfg.obj = mode === 5 ? M.obj : 'size'; cfg.target = mode === 5 ? M.goal : M.goal; g.setMode(cfg.time, cfg.obj === 'size' ? cfg.goal : 60); g.objv = cfg.obj === 'size' ? null : { k: cfg.obj, t: cfg.target }; g.setTint(LV[lvOf(loadProf().xp)][2]); talkSeen=new Set();talkUntil=0;talkLog=[]; $('talk').hidden=true; };
const storyGate=()=>{if(mode!==5)return;const C=CAST[SPEAKERS[stage]],S=STORY[stage];g.pause(true);$('talk').hidden=true;$('pausebtn').hidden=true;$('chapterart').src=PORTRAITS[C.img];$('chapterart').alt=C.n;$('chapterscene').src=SCENES[S.map];$('chapterscene').alt=SNM[S.map]+' 장소 일러스트';$('chapternum').textContent=(stage+1)+'장 · '+S.n;$('chapterwho').textContent=C.n;$('chapterline').textContent=S.intro;$('chapterchat').open=false;$('chapterchatbody').replaceChildren(...CHAPTER_CHAT[stage].map(([who,line])=>{const p=document.createElement('p'),b=document.createElement('b');b.textContent=who+' ';p.append(b,document.createTextNode(line));return p;}));document.querySelector('.chapterwords').scrollTop=0;document.querySelector('#chapterintro section').scrollTop=0;$('chaptergoal').textContent='목표 '+objText(S)+' · '+S.time+'초 · 탐사구역 '+(g.mapLimit*2)+'m × '+(g.mapLimit*2)+'m';$('chapterintro').hidden=false;$('chapternum').tabIndex=-1;$('chapternum').focus({preventScroll:true});};
$('chapterbegin').onclick=()=>{$('chapterintro').hidden=true;g.pause(false);$('pausebtn').hidden=false;};
$('chapterback').onclick=()=>{$('chapterintro').hidden=true;$('start').style.display='flex';$('hud').hidden=true;showMode();const selected=document.querySelector('.sg[data-i="'+stage+'"]');selected?.scrollIntoView({block:'center'});selected?.focus({preventScroll:true});};
$('go').onclick = () => { if (!g) return; apply(); $('start').style.display = 'none'; $('hud').hidden = false; $('pausebtn').hidden=false; saved = false; maxCombo = 0; g.restart();renderExplore();storyGate(); };
$('next').onclick = () => { if(stage===STORY.length-1){mode=6;try{localStorage.setItem('swallow-mode','6');}catch{}$('end').style.display='none';$('start').style.display='flex';$('hud').hidden=true;$('pausebtn').hidden=true;showMode();const selected=NR.pend?pkS:document.querySelector('.md[data-m="6"]');requestAnimationFrame(()=>{selected.scrollIntoView({block:'center'});(NR.pend?pkS.querySelector('button:not(:disabled)'):selected).focus({preventScroll:true});});return;} stage = Math.min(STORY.length - 1, stage + 1); apply(); $('end').style.display = 'none'; $('pausebtn').hidden=false; saved = false; maxCombo = 0; g.restart();renderExplore();storyGate(); };
$('again').onclick = () => { if(mode===6&&NR.pend){pkE.scrollIntoView({block:'center'});pkE.querySelector('button:not(:disabled)').focus({preventScroll:true});return;} apply(); $('end').style.display = 'none'; $('pausebtn').hidden=false; saved = false; maxCombo = 0; g.restart();renderExplore();storyGate(); };
$('endmain').onclick=()=>{g.pause(true);org=null;$('end').style.display='none';$('start').style.display='flex';$('hud').hidden=true;$('pausebtn').hidden=true;$('talk').hidden=true;showMode();const selected=document.querySelector('.md[data-m="'+mode+'"]');selected?.scrollIntoView({block:'center'});selected?.focus({preventScroll:true});};
let dashReturn=null;const openDash=e=>{dashReturn=e.currentTarget;dash();$('dclosetop').focus({preventScroll:true});};$('dbtn').onclick = openDash; $('dbtn2').onclick = openDash; const closeDash=()=>{$('dash').style.display='none';dashReturn?.focus({preventScroll:true});};$('dclose').onclick=closeDash;$('dclosetop').onclick=closeDash;
$('dash').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeDash();return;}if(e.key!=='Tab')return;const buttons=[...$('dash').querySelectorAll('button:not(:disabled),a[href],summary,[tabindex="0"]')].filter(b=>b.getClientRects().length);const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}});
$('dreset').onclick = () => { if (confirm('플레이 기록·통계·레벨과 이야기 진행을 지울까요? 회차 진행·이월 보너스·최고회차는 유지됩니다.')) { setKey(STK, { v: 1, stars: STORY.map(() => 0), best: STORY.map(() => 0) }); store([]); prof = blank(); setKey(KEYP, prof); showMode(); dash(); } };
addEventListener('keydown', (e) => { if (!g || g.paused || g.state!=='play' || !['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key.length===1?e.key.toLowerCase():e.key)) return; g.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', (e) => { g && g.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
const cv = document.querySelector('canvas');
cv.addEventListener('pointerdown', (e) => { if(!g||g.paused||g.state!=='play'||org)return;cv.setPointerCapture(e.pointerId); org = [e.clientX, e.clientY, e.pointerId]; });
cv.addEventListener('pointermove', (e) => { if (!org || !g || e.pointerId!==org[2] || g.paused || g.state!=='play') return; const dx = e.clientX - org[0], dy = e.clientY - org[1], m = Math.hypot(dx, dy), k = Math.min(1, m / 50); g.inX = m ? dx / m * k : 0; g.inY = m ? dy / m * k : 0; });
const renderFieldNotes=(id='fieldnotes',body='fieldnotesbody')=>{const ds=g.exploration||[];$(id).hidden=!ds.length;$(id).open=false;$(body).replaceChildren(...ds.map(d=>{const a=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=(d.found?'✓ ':'○ ')+d.label;p.textContent=d.found&&d.note?d.note[0]+': '+d.note[1]:'아직 방문하지 않았어요. 선택 탐험의 방향과 거리를 따라가 보세요.';a.append(h,p);return a;}));};
const renderTalkLog=()=>{$('talklog').hidden=mode!==5;$('talklog').open=false;const rows=talkLog.map(q=>{const p=document.createElement('p'),b=document.createElement('b');b.textContent=q.at+'초 · '+q.who;p.append(b,document.createTextNode(q.text));return p;});if(!rows.length){const p=document.createElement('p');p.textContent='아직 나온 대사가 없어요. 이야기 속으로 들어가면 동료가 말을 걸어요.';rows.push(p);}$('talklogbody').replaceChildren(...rows);};
const menu=(open)=>{if(!g||g.state!=='play')return;g.pause(open);if(open){org=null;renderFieldNotes();renderTalkLog();}$('pausemenu').hidden=!open;(open?$('resume'):$('pausebtn')).focus({preventScroll:true});};
$('exploretoggle').onclick=()=>{const open=$('explorelist').hidden;$('explorelist').hidden=!open;$('exploretoggle').setAttribute('aria-expanded',String(open));if(open&&$('flash').classList.contains('discovery')){$('flash').className='';$('flash').dataset.msg='';}renderExplore();};
$('pausebtn').onclick=()=>menu(true);$('resume').onclick=()=>menu(false);
$('pauserestart').onclick=()=>{if(!confirm('이번 판을 처음부터 다시 시작할까요? 저장된 기록은 유지돼요.'))return;apply();saved=false;maxCombo=0;g.restart();renderExplore();$('pausemenu').hidden=true;storyGate();if(mode!==5)$('pausebtn').focus({preventScroll:true});};
$('pausemaps').onclick=()=>{if(!confirm('진행 중인 이번 판은 종료하고 맵 선택으로 갈까요? 저장된 기록과 이야기 진행은 유지돼요.'))return;g.pause(true);$('pausemenu').hidden=true;$('start').style.display='flex';$('hud').hidden=true;$('pausebtn').hidden=true;$('talk').hidden=true;showMode();const selected=document.querySelector('.md[data-m="'+mode+'"]');selected?.scrollIntoView({block:'center'});selected?.focus({preventScroll:true});};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.repeat&&g&&g.state==='play'&&$('start').style.display==='none'&&$('chapterintro').hidden)menu(!g.paused);});
const up = () => { org = null; if (g) { g.inX = 0; g.inY = 0; } };
const pointerEnd=e=>{if(org&&e.pointerId===org[2])up();};
cv.addEventListener('pointerup', pointerEnd); cv.addEventListener('pointercancel', pointerEnd); cv.addEventListener('lostpointercapture',pointerEnd);
const pauseForFocusLoss=()=>{up();g?.keys.clear();if(g&&g.state==='play'&&!g.paused&&$('start').style.display==='none'&&$('chapterintro').hidden)menu(true);};
addEventListener('blur',pauseForFocusLoss);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseForFocusLoss();});
window.__g = g; window.__story = { set: (i) => { stage = i; }, n: STORY.length, data: STORY.map(s=>({...s})), maps: MP };
