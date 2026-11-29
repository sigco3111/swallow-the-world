import * as THREE from 'three';
import { FIELD_NOTES } from './field-notes.js';
import { loadAnimalModels, makeAnimal } from './animal-models.js';
import { replaceAssetModels } from './asset-replacements.js';
import { replacePeople } from './people-models.js';
import { createElements } from '../elements.js';
import MODEL_BOUNDS from './model-bounds.json';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const rnd = (seed) => { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const COLS = [0xe85c52, 0x58a0e8, 0xf2c848, 0x78cc70, 0xc884de, 0xfa9650];
const LIM = 20;
// Asymmetric work districts: a near access, a bent service trail and three distinct destinations.
const OUTER_IDS=['forest','desert','farm','snow','space'];
const districtPlan=(id)=>{const i=OUTER_IDS.indexOf(id);if(i<0)return[];const b=24+i*3;return[
  {x:-b+6,z:-b+6,entry:[-13,-14],bend:[-b+8,-16],label:['벌목 작업장','화석 발굴장','온실 재배장','구조대 본부','착륙 화물장'][i],kinds:[5,0,0,3,2,1]},
  {x:b-6,z:-b+8,entry:[13,-9],bend:[b-9,-13],label:['양봉 쉼터','급수 관측소','우유 집하장','스키 쉼터','탐사 정비소'][i],kinds:[4,1,1,2,3,0]},
  {x:b-9,z:b-6,entry:[9,14],bend:[b-12,b-12],label:['목재 집하장','탐사 야영지','곡물 출하장','제설 차고','발사 준비장'][i],kinds:[5,4,3,2,0,2]}
];};

let g_spin = null;
export async function startGame(canvas, { onProgress, onStats, dtCap = 0.05, pixelRatio, ...opts } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
  const el = await createElements({ renderer, camera, sky: 'dusk' });
  const wrap = canvas.parentElement;
  const resize = () => { const w = wrap.clientWidth, h = wrap.clientHeight; pixelRatio ? el.setSize(w, h, pixelRatio) : el.setSize(w, h); };
  resize(); addEventListener('resize', resize); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(wrap);
  el.hideArena();
  // neighborhood floor: park (grass) -> sidewalk -> ring road -> sidewalk -> house lots, all by square rings
  const ZONE = { park: 9, walk1: 10.6, road: 14.8, walk2: 16.4 };
  const inClPark = (x, z) => (x > 4.2 && x < 10.2 && z < -4.2 && z > -10.2) || (x < -4.2 && x > -10.2 && z > 4.2 && z < 10.2) || [[-7.5, -7.5], [7.5, 7.5], [0, -8.6], [0, 8.6]].some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 2.6);   // two content clusters (parking lot, work yard): keep the pickups out of them
  let g_switchMap = null;
  let MAP = { inCl: inClPark, bad: (x, z, c) => (c >= ZONE.walk1 - 0.1 && c <= ZONE.road + 0.1), rb: 9.5 };
  const inCl = (x, z) => MAP.inCl(x, z);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7db35e, roughness: 1 }));
  base.position.y = -0.02; base.receiveShadow = true; el.arena.group.add(base);
  const FS = 80, PX = 2048, ppm = PX / FS;
  const cv = document.createElement('canvas'); cv.width = cv.height = PX; const c2 = cv.getContext('2d');
  const sq = (r, col) => { c2.fillStyle = col; c2.fillRect(PX / 2 - r * ppm, PX / 2 - r * ppm, 2 * r * ppm, 2 * r * ppm); };
  const paintPark = () => {
  sq(FS / 2, '#7db35e'); sq(ZONE.walk2 + 0.0, '#d9d3c5'); sq(ZONE.road, '#9a958a'); sq(ZONE.road - 0.25, '#4a4e57'); sq(ZONE.walk1, '#d9d3c5'); sq(ZONE.park, '#8ec46a');
  // lot grass beyond outer sidewalk is the base colour; park mowing stripes
  c2.save(); c2.beginPath(); c2.rect(PX / 2 - ZONE.park * ppm, PX / 2 - ZONE.park * ppm, 2 * ZONE.park * ppm, 2 * ZONE.park * ppm); c2.clip();
  for (let i = -ZONE.park; i < ZONE.park; i += 4.5) { if (((i + ZONE.park) / 4.5) % 2 < 1) { c2.fillStyle = 'rgba(0,0,0,0.045)'; c2.fillRect(PX / 2 + i * ppm, 0, 4.5 * ppm, PX); } } c2.restore();
  // sidewalk tile joints
  c2.strokeStyle = 'rgba(0,0,0,0.12)'; c2.lineWidth = 2;
  // road markings: dashed centre line, solid edge lines
  const mid = (ZONE.walk1 + ZONE.road) / 2;
  c2.strokeStyle = '#f2d04a'; c2.lineWidth = 0.14 * ppm; c2.setLineDash([1.2 * ppm, 0.9 * ppm]); c2.strokeRect(PX / 2 - mid * ppm, PX / 2 - mid * ppm, 2 * mid * ppm, 2 * mid * ppm); c2.setLineDash([]);
  c2.strokeStyle = 'rgba(255,255,255,0.85)'; c2.lineWidth = 0.1 * ppm;
  for (const r of [ZONE.walk1 + 0.35, ZONE.road - 0.55]) c2.strokeRect(PX / 2 - r * ppm, PX / 2 - r * ppm, 2 * r * ppm, 2 * r * ppm);
  };
  paintPark();
  const ftex = new THREE.CanvasTexture(cv); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FS, FS).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ftex, roughness: 0.95 }));
  floor.receiveShadow = true; el.arena.group.add(floor);
  const grid = new THREE.Object3D();

  // objects: KayKit City Builder Bits (CC0) models placed by zone; falls back to plain shapes if they cannot load
  const r = rnd(7), objs = [];
  const KK = './models/kaykit/';
  const NAMES = ['ck:tractorShovel','ck:truck','ck:garbageTruck','am:park-entrance','am:station','am:ride-entrance','am:ride-exit','am:stall-food','am:stall-drinks','am:stall-information','am:queue-straight','am:queue-corner','am:bench','am:trash','am:coaster-train','am:coaster-steel-straight','am:coaster-steel-corner-large','am:tree','am:tree-large','am:flowers','am:grass','fo:tree_pineDefaultA','fo:tree_fat','fo:tent_detailedOpen','fo:tent_detailedClosed','fo:tent_smallClosed','fo:campfire_stones','fo:log','fo:log_stack','fo:log_stackLarge','fo:stump_old','fo:stump_round','fo:mushroom_redGroup','fo:mushroom_tan','fo:plant_bush','fo:plant_bushLarge','fo:stone_tallB','fo:statue_columnDamaged','fo:fence_gate','fo:fence_simple','fo:flower_purpleA','fo:cactus_short','fo:cactus_tall','fo:tree_palmDetailedTall','fo:tree_palm','fo:rock_largeA','fo:rock_largeB','fo:rock_largeC','fo:rock_smallD','fo:rock_smallE','fa:Barn','fa:SmallBarn','fa:Silo','fa:Windmill','fa:Well','fa:ChickenCoop','fa:WaterTower','fo:crop_carrot','fo:crop_pumpkin','fo:crop_melon','fo:crops_cornStageD','fo:crops_wheatStageB','firehydrant', 'bench', 'bush', 'trash_A', 'trash_B', 'box_A', 'box_B', 'streetlight', 'trafficlight_A', 'trafficlight_B', 'trafficlight_C', 'dumpster', 'watertower', 'car_hatchback', 'car_police', 'car_sedan', 'car_stationwagon', 'car_taxi', 'building_A', 'building_B', 'building_C', 'building_D', 'building_E', 'building_F', 'building_G', 'building_H'];
  const lib = {};
  const modelFailures=[];
  const gl=new GLTFLoader();let ldDone=0;
  await Promise.all(NAMES.map(async raw=>{
    const pre=raw.includes(':')?raw.slice(0,2):'',n=pre?raw.slice(3):raw;
    const url=pre?'./models/'+({ck:'carkit',am:'coaster',fo:'nature',fa:'farm'}[pre])+'/'+n+'.glb':KK+n+'.gltf';
    let root=null;for(let attempt=0;attempt<2;attempt++){try{root=(await gl.loadAsync(url)).scene;break;}catch(e){if(attempt===1)modelFailures.push({name:n,url});}}
    if(!root){const [x,y,z]=MODEL_BOUNDS[n]||[1,1,1];root=new THREE.Group();const mesh=new THREE.Mesh(new THREE.BoxGeometry(x,y,z),new THREE.MeshStandardMaterial({color:0xb79070,roughness:1}));mesh.position.y=y/2;root.add(mesh);}
    const bb=new THREE.Box3().setFromObject(root),sz=bb.getSize(new THREE.Vector3()),ce=bb.getCenter(new THREE.Vector3()),wrap=new THREE.Group();root.position.set(-ce.x,-bb.min.y,-ce.z);wrap.add(root);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material)o.material.roughness=1;}});lib[n]={wrap,fx:Math.max(sz.x,sz.z),fy:sz.y};ldDone++;onProgress?.(.05+.75*ldDone/NAMES.length);
  }));
  const modelsOk=true; // per-asset fallback preserves every map pool instead of discarding the scene
  const F = 1.6;
  const pick = (arr) => arr[(r() * arr.length) | 0];
  const add = (name, x, z, rotY, tier, vmin, vmax) => {
    const L = lib[name], v = vmin + r() * (vmax - vmin), sc = F * v;
    const m = L.wrap.clone(true); m.scale.setScalar(sc); m.position.set(x, 0, z); m.rotation.y = rotY;
    const s = L.fx * sc / 2, h = L.fy * sc, vh = Math.min(Math.max(h, s * 0.8), s * 2.6);
    if (tier === 0) m.traverse((q) => { if (q.isMesh) q.castShadow = false; });
    el.arena.group.add(m); objs.push({ name, cat: /^car|^truck|^taxi|^police|^bus(?:_|$)|^van|^sedan|^suv|^tractor|^garbage/.test(name) ? 'car' : /^building|^house|^shop|^skyscraper|^apartment|^watertower|^dumpster/.test(name) ? 'bld' : 'prop', m, s, h, vh, sc, fixed: tier === 2 || /^(watertower|dumpster|streetlight|trafficlight)/.test(name), st: 0, t: 0, x, z, tier });
  };
  if (modelsOk) {
    const PARK = ['firehydrant', 'bench', 'bush', 'bush', 'trash_A', 'trash_B', 'box_A', 'box_B'];
    const POLES = ['streetlight', 'streetlight', 'trafficlight_A', 'trafficlight_B', 'trafficlight_C'];
    // tier 0 small props: bushes, benches, boxes in the park and on the sidewalks; none on the road
    for (let i = 0; i < 96; i++) {
      let x, z, c; do { x = (r() - 0.5) * 2 * 16.2; z = (r() - 0.5) * 2 * 16.2; c = Math.max(Math.abs(x), Math.abs(z)); } while ((c >= ZONE.walk1 - 0.1 && c <= ZONE.road + 0.1) || Math.hypot(x, z) < 2.6);
      add(pick(PARK), x, z, r() * 6.28, 0, 0.9, 1.35);
    }
    // street poles only along the sidewalk edges next to the road, spaced out, facing the road
    for (let side = 0; side < 4; side++) for (let k = 0; k < 6; k++) for (const inner of [true, false]) {
      const along = -14.5 + (k + 0.5) * (29 / 6) + (r() - 0.5) * 0.8, off = inner ? ZONE.walk1 - 0.55 : ZONE.road + 0.6;
      if (r() < 0.45) continue;
      const rot = [0, Math.PI, -Math.PI / 2, Math.PI / 2][side] + (inner ? Math.PI : 0);
      const x = side === 0 ? along : side === 1 ? along : side === 2 ? -off : off;
      const z = side === 0 ? -off : side === 1 ? off : along;
      add(pick(POLES), x, z, rot, 0, 0.9, 1.1);
    }
    // tier 1: cars on the ring road, two lanes, facing along the lane
    const lanes = [ZONE.walk1 + (ZONE.road - ZONE.walk1) * 0.27, ZONE.walk1 + (ZONE.road - ZONE.walk1) * 0.73];
    const CARS = ['car_hatchback', 'car_police', 'car_sedan', 'car_stationwagon', 'car_taxi'];
    let nc = 0; for (let side = 0; side < 4; side++) for (let li = 0; li < 2; li++) for (let k = 0; k < 4; k++) {
      const along = -ZONE.road + 1.6 + (k + 0.15 + r() * 0.7) * ((2 * ZONE.road - 3.2) / 4), perp = lanes[li], dirSign = li ? -1 : 1;
      let x, z, rot;
      if (side === 0) { x = along; z = -perp; rot = dirSign > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else if (side === 1) { x = along; z = perp; rot = dirSign > 0 ? -Math.PI / 2 : Math.PI / 2; }
      else if (side === 2) { x = -perp; z = along; rot = dirSign > 0 ? 0 : Math.PI; }
      else { x = perp; z = along; rot = dirSign > 0 ? Math.PI : 0; }
      if (r() < 0.12) continue;
      add(pick(CARS), x, z, rot, 1, 0.95, 1.1); nc++;
    }
    for (let i = 0; i < 6; i++) { const a = r() * 6.28; const c = lanes[0] + r() * 2; add(r() < 0.6 ? 'dumpster' : 'watertower', (r() < 0.5 ? -1 : 1) * (ZONE.park + 0.6 + r() * 1.0), (r() - 0.5) * 2 * 8, 0, 1, 1.0, 1.2); }
    // tier 2: buildings on the outer lots, facing the road
    const BLD = ['building_A', 'building_B', 'building_C', 'building_D', 'building_E', 'building_F', 'building_G', 'building_H'];
    const lot = ZONE.walk2 + 1.9;
    for (let side = 0; side < 4; side++) for (let k = 0; k < 9; k++) {
      const along = -17.2 + (k + 0.5) * (34.4 / 9) + (r() - 0.5) * 0.3;
      const rot = [0, Math.PI, Math.PI / 2, -Math.PI / 2][side];
      const x = side === 0 ? along : side === 1 ? along : side === 2 ? -lot : lot;
      const z = side === 0 ? -lot : side === 1 ? lot : along;
      add(pick(BLD), x, z, rot, 2, 0.74, 0.88);
    }
    // content clusters appended last so the earlier layout stays the same: a parking lot (6 cars) and a work yard (dumpsters and water towers) inside the park corners
    for (let cx = 0; cx < 2; cx++) for (let cz = 0; cz < 3; cz++) { add(pick(CARS), 5.8 + cx * 2.8, -5.8 - cz * 1.9, cx ? Math.PI / 2 : -Math.PI / 2, 1, 0.95, 1.1); objs[objs.length - 1].cl = 1; }
    for (let i = 0; i < 6; i++) { add(i % 2 ? 'watertower' : 'dumpster', -9.0 + (i % 3) * 1.9 + (i < 3 ? 0 : 0.9), 5.6 + Math.floor(i / 3) * 2.8, r() * 6.28, 1, 1.0, 1.2); objs[objs.length - 1].cl = 2; }
    // late-growth landmarks: four large buildings inside the park, only edible once the hole is big (appended last so earlier layout stays the same)
    [[-7.5, -7.5, 0.7], [7.5, 7.5, 0.7], [0, -8.6, 0.7], [0, 8.6, 0.7]].forEach(([x, z, rr], q) => { add(['building_H', 'building_G', 'building_F', 'building_E'][q], x, z, rr * q, 2, 1.15, 1.3); objs[objs.length - 1].lm = 1; });
    // construction-site vehicles (Kenney Car Kit, CC0): appended last; only the construction map places them
    for (let k = 0; k < 9; k++) { add(['tractorShovel', 'truck', 'garbageTruck'][k % 3], 0, 0, 0, 1, 0.95, 1.1); objs[objs.length - 1].cl = 3; }
    // construction-site rising frame (procedural steel skeleton, see-through so the spawn view stays open): cl=4, only the construction map places it
    { const steel = new THREE.MeshStandardMaterial({ color: 0xd9871f, roughness: 0.55 }); const conc = new THREE.MeshStandardMaterial({ color: 0xb0aa9c, roughness: 0.9 });
      const fr = new THREE.Group();
      const colG = new THREE.BoxGeometry(0.3, 5.6, 0.3), bxG = new THREE.BoxGeometry(3.3, 0.22, 0.22), bzG = new THREE.BoxGeometry(0.22, 0.22, 3.3), slG = new THREE.BoxGeometry(3.6, 0.24, 3.6);
      for (const [cx, cz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { const c = new THREE.Mesh(colG, steel); c.position.set(cx, 2.8, cz); fr.add(c); }
      for (const y of [1.9, 3.7]) { for (const z of [-1.5, 1.5]) { const b = new THREE.Mesh(bxG, steel); b.position.set(0, y, z); fr.add(b); } for (const x of [-1.5, 1.5]) { const b = new THREE.Mesh(bzG, steel); b.position.set(x, y, 0); fr.add(b); } }
      { const sl = new THREE.Mesh(slG, conc); sl.position.set(0, 4.0, 0); fr.add(sl); }
      fr.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
      el.arena.group.add(fr);
      objs.push({ name: 'frame', cat: 'bld', m: fr, s: 1.9, h: 6, vh: 5.2, sc: 1, fixed: true, st: 0, t: 0, x: 0, z: 0, tier: 2, cl: 4 }); }
    // amusement-park set (Kenney Coaster Kit, CC0): cl=5, only the amusement map places them
    { const TS = 0.344;   // exact track scale: ring math is done in kit units x 0.55 world scale (F*TS = 0.55)
      const amAdd = (name, x, z, rot, tier, s, vh) => { add(name.slice(3), x, z, rot, tier, tier === 2 ? TS : 0.95, tier === 2 ? TS : 1.1); const o = objs[objs.length - 1]; o.cl = 5; if (s) { o.s = s; o.vh = vh; } };
      // ground-level steel circuit, rounded rectangle 11 x 8.8 world: counterclockwise, 4 large corners + 10 straights.
      // NOTE: the loader re-centers every model on its bbox, so joints chain by entry/exit points, not raw origins:
      // straight spans +-1.1 from its center; corner entry offset (1.004,-1.196) dir +z, exit offset (-1.196,1.004) dir -x (scaled)
      amAdd('am:coaster-steel-straight', 2.2, 2.2, -Math.PI / 2, 2, 1.2, 1.2); amAdd('am:coaster-steel-straight', 0, 2.2, -Math.PI / 2, 2, 1.2, 1.2); amAdd('am:coaster-steel-straight', -2.2, 2.2, -Math.PI / 2, 2, 1.2, 1.2);
      amAdd('am:coaster-steel-corner-large', -4.496, 1.196, -Math.PI / 2, 2, 1.4, 1.2);
      amAdd('am:coaster-steel-straight', -5.5, -1.1, Math.PI, 2, 1.2, 1.2); amAdd('am:coaster-steel-straight', -5.5, -3.3, Math.PI, 2, 1.2, 1.2);
      amAdd('am:coaster-steel-corner-large', -4.496, -5.596, Math.PI, 2, 1.4, 1.2);
      amAdd('am:coaster-steel-straight', -2.2, -6.6, Math.PI / 2, 2, 1.2, 1.2); amAdd('am:coaster-steel-straight', 0, -6.6, Math.PI / 2, 2, 1.2, 1.2); amAdd('am:coaster-steel-straight', 2.2, -6.6, Math.PI / 2, 2, 1.2, 1.2);
      amAdd('am:coaster-steel-corner-large', 4.496, -5.596, Math.PI / 2, 2, 1.4, 1.2);
      amAdd('am:coaster-steel-straight', 5.5, -3.3, 0, 2, 1.2, 1.2); amAdd('am:coaster-steel-straight', 5.5, -1.1, 0, 2, 1.2, 1.2);
      amAdd('am:coaster-steel-corner-large', 4.496, 1.196, 0, 2, 1.4, 1.2);
      amAdd('am:coaster-train', 1.1, 2.2, -Math.PI / 2, 1, 0.8, 0.7);
      // station and ride gates on the south side of the circuit
      amAdd('am:station', 2.2, 3.9, Math.PI, 1); amAdd('am:ride-entrance', 0.7, 3.9, Math.PI, 1); amAdd('am:ride-exit', 3.7, 3.9, Math.PI, 1);
      // queue zigzag west of the entrance
      amAdd('am:queue-straight', -0.4, 3.9, Math.PI / 2, 0); amAdd('am:queue-straight', -1.4, 3.9, Math.PI / 2, 0); amAdd('am:queue-corner', -2.4, 3.9, Math.PI, 0); amAdd('am:queue-straight', -2.4, 4.9, 0, 0);
      // stalls row on the east walk
      amAdd('am:stall-food', 10, -4, -Math.PI / 2, 1); amAdd('am:stall-drinks', 10, -1, -Math.PI / 2, 1); amAdd('am:stall-information', 10, 2, -Math.PI / 2, 1);
      // entrance arch on the south gate
      amAdd('am:park-entrance', 0, 14.2, 0, 2, 1.7, 2.6);
      // benches and bins around the plaza
      amAdd('am:bench', -2.6, 7.2, 0.6, 0); amAdd('am:bench', 2.6, 7.2, -0.6, 0); amAdd('am:bench', -2.6, 10.2, 2.6, 0); amAdd('am:bench', 2.6, 10.2, -2.6, 0);
      amAdd('am:trash', -1.8, 8.6, 0, 0); amAdd('am:trash', 1.8, 8.6, 0, 0); amAdd('am:trash', 9, 5.2, 0, 0);
      // landscaping doubles as the mid-size growth ladder (bot found a wall at 2.5m diameter): small trees first, large trees later
      amAdd('am:tree', -9, -9, 0, 1); amAdd('am:tree', 0, -10.5, 0.8, 1); amAdd('am:tree', 9, -9, 1.6, 1); amAdd('am:tree', -10.5, -1, 2.4, 1); amAdd('am:tree', 12, -7, 0.4, 1); amAdd('am:tree', 12, 5, 1.2, 1); amAdd('am:tree', -9, 9, 2.0, 1); amAdd('am:tree', -8, 12, 0.6, 1); amAdd('am:tree', 8, 12, 1.4, 1); amAdd('am:tree', 9, 9, 2.8, 1);
      amAdd('am:tree-large', -13, -13, 0, 2, 0.9, 2.4); amAdd('am:tree-large', 13, -13, 1, 2, 0.9, 2.4); amAdd('am:tree-large', -13, 13, 2, 2, 0.9, 2.4); amAdd('am:tree-large', 13, 13, 3, 2, 0.9, 2.4);
      amAdd('am:flowers', -2.2, 7, 0, 0); amAdd('am:flowers', 2.2, 7.8, 0, 0); amAdd('am:flowers', -2.2, 10.6, 0, 0); amAdd('am:flowers', 2.2, 11.6, 0, 0); amAdd('am:flowers', -4.6, 8.4, 0, 0); amAdd('am:flowers', 4.6, 8.4, 0, 0); amAdd('am:flowers', 0, -2, 0, 0); amAdd('am:flowers', 2, -4, 0, 0); amAdd('am:flowers', -2, -4, 0, 0);
      amAdd('am:grass', 1, 0, 0, 0); amAdd('am:grass', -1, 0.6, 0, 0); amAdd('am:grass', 0.4, -5.4, 0, 0); amAdd('am:grass', -3.4, -1.8, 0, 0); amAdd('am:grass', 3.2, -1.6, 0, 0); amAdd('am:grass', -6.4, 7.6, 0, 0); amAdd('am:grass', 6.4, 7.6, 0, 0); amAdd('am:grass', -11, 4, 0, 0); amAdd('am:grass', 11, 8.6, 0, 0); amAdd('am:grass', -6.4, -10.8, 0, 0); }
    // forest-village set (Kenney Nature Kit 2.1, CC0): cl=6, only the forest map places them
    { const foAdd = (name, x, z, rot, tier, sv, vhv) => { add(name.slice(3), x, z, rot, tier, 0.95, 1.1); const o = objs[objs.length - 1]; o.cl = 6; if (sv) { o.s = sv; o.vh = vhv; } };
      // the great tree anchors the north clearing; spawn stays south of it
      foAdd('fo:tree_fat', 0, -7, 0, 2, 1.7, 3.2);
      foAdd('fo:tree_pineDefaultA', -6, -13, 0.5, 2, 1.4, 2.8); foAdd('fo:tree_pineDefaultA', 6, -13, 1.5, 2, 1.4, 2.8); foAdd('fo:tree_pineDefaultA', -14, 1.5, 2.5, 2, 1.4, 2.8); foAdd('fo:tree_pineDefaultA', 14, 1.5, 3.5, 2, 1.4, 2.8);
      foAdd('fo:tree_fat', -12.5, -12.5, 1, 2, 1.0, 2.6); foAdd('fo:tree_fat', 12.5, -12.5, 2, 2, 1.0, 2.6); foAdd('fo:tree_fat', -12.5, 12.5, 3, 2, 1.0, 2.6); foAdd('fo:tree_fat', 12.5, 12.5, 4, 2, 1.0, 2.6);
      // standing stones flank the west and east walks
      foAdd('fo:stone_tallB', -10, -1.5, 0.3, 2, 0.9, 1.6); foAdd('fo:stone_tallB', 10, -1.5, 1.9, 2, 0.9, 1.6);
      // permanent timber homes distinguish the village from a campsite
      for(const [x,z]of [[-7.4,-3.8],[7.6,-3.8],[-8.2,7.6]]){const home=new THREE.Group(),timber=new THREE.MeshStandardMaterial({color:0x9a633e,roughness:1}),roofmat=new THREE.MeshStandardMaterial({color:0x41654c,roughness:1}),windowmat=new THREE.MeshStandardMaterial({color:0xf3c976});const wall=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.7,2.1),timber);wall.position.y=0.85;home.add(wall);for(const sg of [-1,1]){const roof=new THREE.Mesh(new THREE.BoxGeometry(1.7,0.18,2.5),roofmat);roof.position.set(sg*0.62,1.99,0);roof.rotation.z=-sg*0.55;home.add(roof);}for(let j=0;j<5;j++){const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.12,2.55,8).rotateZ(Math.PI/2),timber);beam.position.set(0,0.2+j*0.34,1.08);home.add(beam);}const win=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.55,0.08),windowmat);win.position.set(0,1.1,1.18);home.add(win);home.position.set(x,0,z);home.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true}});el.arena.group.add(home);objs.push({name:'forestCabin',cat:'bld',m:home,s:1.3,h:2.4,vh:2.1,sc:1,st:0,t:0,x,z,tier:2,fixed:true,cl:6});}
      // village: campfire circle and tents on the south half
      foAdd('fo:campfire_stones', 0, 5, 0, 0);
      foAdd('fo:tent_detailedOpen', -2.6, 3.4, 0.9, 1); foAdd('fo:tent_detailedClosed', 2.6, 3.4, -0.9, 1); foAdd('fo:tent_detailedOpen', 4.6, 6.4, 2.4, 1); foAdd('fo:tent_smallClosed', -4.6, 6.2, -2.2, 0);
      foAdd('fo:log', -1.2, 6.6, 0.2, 0); foAdd('fo:log', 1.2, 6.6, -0.2, 0); foAdd('fo:log', 0, 3.4, 1.57, 0);
      foAdd('fo:log_stackLarge', 8, 6, 0.4, 1); foAdd('fo:log_stack', -8, 5, 1.2, 1);
      foAdd('fo:statue_columnDamaged', 0, 10.4, 0, 1);
      // gate and fences on the south approach
      foAdd('fo:fence_gate', 0, 14.6, 0, 1);
      foAdd('fo:fence_simple', -2.2, 14.6, 0, 0); foAdd('fo:fence_simple', 2.2, 14.6, 0, 0); foAdd('fo:fence_simple', -4.4, 14.6, 0, 0); foAdd('fo:fence_simple', 4.4, 14.6, 0, 0);
      // pine ring between the village and the edges (mid ladder)
      foAdd('fo:tree_pineDefaultA', -9, -9, 0, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 0, -11.5, 0.8, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 9, -9, 1.6, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', -11.5, -4, 2.4, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 11.5, -4, 0.4, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', -12, 6, 1.2, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 12, 8, 2.0, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', -7, 11, 0.6, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 8, 11.6, 1.4, 1, 0.85, 1.7);
      // ground cover: mushrooms, bushes, flowers, stumps (opening food)
      foAdd('fo:mushroom_redGroup', -1.6, 8.2, 0, 0, 0.3, 0.3); foAdd('fo:mushroom_tan', 1.8, 8.4, 0, 0, 0.28, 0.28); foAdd('fo:mushroom_redGroup', -3.2, -2.2, 0, 0, 0.3, 0.3); foAdd('fo:mushroom_tan', 3.4, -3.2, 0, 0, 0.28, 0.28); foAdd('fo:mushroom_redGroup', 6.4, -6.8, 0, 0, 0.3, 0.3); foAdd('fo:mushroom_tan', -6.8, -6.4, 0, 0, 0.28, 0.28);
      foAdd('fo:stump_old', -5.4, 1.2, 0, 0); foAdd('fo:stump_round', 5.6, 0.8, 0, 0);
      foAdd('fo:plant_bush', -2.2, 12.2, 0, 0); foAdd('fo:plant_bush', 2.4, 12.4, 0, 0); foAdd('fo:plant_bushLarge', -7.4, -1.8, 0, 0); foAdd('fo:plant_bushLarge', 7.6, -2.4, 0, 0);
      foAdd('fo:flower_purpleA', -1.4, 11.2, 0, 0, 0.35, 0.3); foAdd('fo:flower_purpleA', 1.6, 11.4, 0, 0, 0.35, 0.3); foAdd('fo:flower_purpleA', -9.4, 2.2, 0, 0, 0.35, 0.3); foAdd('fo:flower_purpleA', 9.2, 3.2, 0, 0, 0.35, 0.3);
      // second scatter ring: a live bot run stalled at 2.9m with the mid-ring cleared, so ground cover continues across the whole wood
      foAdd('fo:mushroom_redGroup', -4.5, -5.5, 0, 0, 0.3, 0.3); foAdd('fo:mushroom_tan', 5, -5.8, 0, 0, 0.28, 0.28); foAdd('fo:mushroom_redGroup', -7.5, 3.8, 0, 0, 0.3, 0.3); foAdd('fo:mushroom_tan', 7.8, 4.6, 0, 0, 0.28, 0.28); foAdd('fo:mushroom_redGroup', -3.2, 12.8, 0, 0, 0.3, 0.3); foAdd('fo:mushroom_tan', 4.4, 13, 0, 0, 0.28, 0.28); foAdd('fo:mushroom_redGroup', -13, -6, 0, 0, 0.3, 0.3); foAdd('fo:mushroom_tan', 13, -6.4, 0, 0, 0.28, 0.28); foAdd('fo:mushroom_redGroup', -6, -10.6, 0, 0, 0.3, 0.3); foAdd('fo:mushroom_tan', 6.6, -10.2, 0, 0, 0.28, 0.28);
      foAdd('fo:plant_bush', -5.8, 7.8, 0, 0); foAdd('fo:plant_bush', 5.8, 8.2, 0, 0); foAdd('fo:plant_bushLarge', -9.8, -7.8, 0, 0); foAdd('fo:plant_bushLarge', 10.2, -8, 0, 0); foAdd('fo:plant_bush', -11, 9.4, 0, 0); foAdd('fo:plant_bush', 11, 10, 0, 0); foAdd('fo:plant_bushLarge', -1.6, -11.8, 0, 0); foAdd('fo:plant_bush', 2.2, -12.4, 0, 0);
      foAdd('fo:stump_old', -8.4, -3.2, 0, 0); foAdd('fo:stump_round', 8.8, -3.6, 0, 0); foAdd('fo:stump_old', -3.8, -8.4, 0, 0); foAdd('fo:stump_round', 4.2, -8.8, 0, 0); foAdd('fo:stump_old', 9.8, 7.6, 0, 0); foAdd('fo:stump_round', -9.6, 7.2, 0, 0);
      foAdd('fo:log', -6.2, 9.8, 0.7, 0); foAdd('fo:log', 6.8, 10.2, 2.3, 0); foAdd('fo:log', -12.2, -9.6, 1.2, 0); foAdd('fo:log', 12.4, -10, 2.8, 0);
      foAdd('fo:flower_purpleA', -6.6, -6.2, 0, 0, 0.35, 0.3); foAdd('fo:flower_purpleA', 7, -6.6, 0, 0, 0.35, 0.3); foAdd('fo:flower_purpleA', -12.6, 4.2, 0, 0, 0.35, 0.3); foAdd('fo:flower_purpleA', 12.8, 5, 0, 0, 0.35, 0.3);
      foAdd('fo:tree_pineDefaultA', -5, -4.6, 2.1, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 5.4, -4.2, 0.9, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', -13.8, -10.8, 1.1, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 13.8, -11.2, 2.7, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 3.2, 9.2, 1.9, 1, 0.85, 1.7);
      // ladder bridge band: only 8 objects sat between the smalls and the pines, so a smalls-first run walled near 3m
      foAdd('fo:tent_smallClosed', -4.2, -3.4, 0.6, 0, 0.58, 0.62); foAdd('fo:tent_smallClosed', 4.6, -3, 2.2, 0, 0.58, 0.62); foAdd('fo:tent_smallClosed', -7.2, 1.8, 1.4, 0, 0.58, 0.62); foAdd('fo:tent_smallClosed', 7.4, 2.2, 2.8, 0, 0.58, 0.62); foAdd('fo:tent_smallClosed', -3.4, 10.8, 0.2, 0, 0.58, 0.62); foAdd('fo:tent_smallClosed', 5.2, 12.2, 1.8, 0, 0.58, 0.62);
      foAdd('fo:log_stack', -5.6, -7.2, 0.9, 0, 0.62, 0.5); foAdd('fo:log_stack', 6, -7.4, 1.7, 0, 0.62, 0.5); foAdd('fo:log_stack', -11.8, 0.8, 0.3, 0, 0.62, 0.5); foAdd('fo:log_stack', 12.2, 1.2, 2.5, 0, 0.62, 0.5);
      foAdd('fo:log_stackLarge', -8.8, -10.4, 1.1, 1, 0.72, 0.55); foAdd('fo:log_stackLarge', 9.2, -10.6, 2.1, 1, 0.72, 0.55); foAdd('fo:log_stackLarge', -13.2, 8.4, 0.7, 1, 0.72, 0.55); foAdd('fo:log_stackLarge', 13.4, 8.8, 1.5, 1, 0.72, 0.55);
      foAdd('fo:stump_old', -6.8, 5.8, 0, 0, 0.55, 0.5); foAdd('fo:stump_round', 7.2, 6.2, 0, 0, 0.55, 0.5);
      foAdd('fo:tree_pineDefaultA', -8.2, 11.8, 0.3, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 9.4, 12.2, 2.2, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', -14.2, -4.2, 1.3, 1, 0.85, 1.7); foAdd('fo:tree_pineDefaultA', 14.2, -4.6, 0.5, 1, 0.85, 1.7); }
    // desert gas-station set (Nature Kit cacti/rocks/palms CC0 + procedural canopy/pumps/kiosk/sign): cl=7
    { const deAdd = (name, x, z, rot, tier, sv, vhv) => { add(name.slice(3), x, z, rot, tier, 0.95, 1.1); const o = objs[objs.length - 1]; o.cl = 7; if (sv) { o.s = sv; o.vh = vhv; } };
      const steel2 = new THREE.MeshStandardMaterial({ color: 0xdad3c4, roughness: 0.7 }), red = new THREE.MeshStandardMaterial({ color: 0xc93b2e, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x4a4640, roughness: 0.8 });
      // canopy over the pump island (west lot), kept under the 8m goal reach
      { const cp = new THREE.Group();
        const roofG = new THREE.BoxGeometry(6.4, 0.28, 4.2), colG2 = new THREE.BoxGeometry(0.24, 2.6, 0.24);
        const roof = new THREE.Mesh(roofG, red); roof.position.y = 2.6; cp.add(roof);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 4.4), steel2); trim.position.y = 2.44; cp.add(trim);
        for (const [cx, cz] of [[-2.9, -1.8], [2.9, -1.8], [-2.9, 1.8], [2.9, 1.8]]) { const c = new THREE.Mesh(colG2, steel2); c.position.set(cx, 1.3, cz); cp.add(c); }
        cp.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
        cp.position.set(-7, 0, -3); el.arena.group.add(cp);
        objs.push({ name: 'canopy', cat: 'bld', m: cp, s: 1.5, h: 2.8, vh: 1.8, sc: 1, fixed: true, st: 0, t: 0, x: -7, z: -3, tier: 2, cl: 7 }); }
      // three pumps under the canopy
      for (let i = 0; i < 3; i++) { const pm = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.34), red); body.position.y = 0.45; pm.add(body);
        const face = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.36), steel2); face.position.y = 0.62; pm.add(face);
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.46), dark); base.position.y = 0.06; pm.add(base);
        pm.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
        const px = -8.6 + i * 1.6; pm.position.set(px, 0, -3); el.arena.group.add(pm);
        objs.push({ name: 'pump', cat: 'prop', m: pm, s: 0.58, h: 0.9, vh: 0.8, sc: 1, fixed: true, st: 0, t: 0, x: px, z: -3, tier: 0, cl: 7 }); }
      // kiosk behind the pumps
      { const kb = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 2.4), steel2); body.position.y = 1.0; kb.add(body);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.2, 2.7), red); roof.position.y = 2.1; kb.add(roof);
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 0.06), new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.3 })); win.position.set(0, 1.2, 1.21); kb.add(win);
        kb.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
        kb.position.set(-11, 0, -8.5); el.arena.group.add(kb);
        objs.push({ name: 'kiosk', cat: 'bld', m: kb, s: 1.3, h: 2.2, vh: 1.9, sc: 1, fixed: true, st: 0, t: 0, x: -11, z: -8.5, tier: 2, cl: 7 }); }
      // tall roadside price sign
      { const sg = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, 0.18), dark); pole.position.y = 1.7; sg.add(pole);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.14), red); panel.position.y = 3.6; sg.add(panel);
        const inset = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 0.16), steel2); inset.position.y = 3.75; sg.add(inset);
        sg.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
        sg.position.set(1.5, 0, 8.5); el.arena.group.add(sg);
        objs.push({ name: 'gassign', cat: 'prop', m: sg, s: 0.75, h: 4.2, vh: 1.6, sc: 1, fixed: true, st: 0, t: 0, x: 1.5, z: 8.5, tier: 1, cl: 7 }); }
      // nature: cacti, rocks, palms (ladder bands filled end to end)
      deAdd('fo:cactus_short', -1.5, -8.5, 0, 0); deAdd('fo:cactus_short', 3.5, -6.5, 1, 0); deAdd('fo:cactus_short', 8.5, -9.5, 2, 0); deAdd('fo:cactus_short', 12.5, -2.5, 0.5, 0); deAdd('fo:cactus_short', 6.5, 3.5, 1.5, 0); deAdd('fo:cactus_short', -2.5, 2.5, 2.5, 0);
      deAdd('fo:rock_smallD', -4.5, 6.5, 0, 0); deAdd('fo:rock_smallE', 5.5, 8.5, 1, 0); deAdd('fo:rock_smallD', 10.5, 6.5, 2, 0); deAdd('fo:rock_smallE', -13.5, 3.5, 0.7, 0); deAdd('fo:rock_smallD', 13.5, -12.5, 1.9, 0);
      deAdd('fo:cactus_tall', -3.5, -12.5, 0, 0, 0.55, 0.75); deAdd('fo:cactus_tall', 1.5, -13.5, 1, 0, 0.55, 0.75); deAdd('fo:cactus_tall', 7.5, -13, 2, 0, 0.55, 0.75); deAdd('fo:cactus_tall', 13.5, 1.5, 0.3, 0, 0.55, 0.75); deAdd('fo:cactus_tall', -13.5, 12.5, 1.2, 0, 0.55, 0.75); deAdd('fo:cactus_tall', 11.5, 12.5, 2.4, 0, 0.55, 0.75);
      deAdd('fo:rock_largeA', -6.5, 12.5, 0, 1, 0.65, 0.4); deAdd('fo:rock_largeB', 4.5, 13.5, 1, 1, 0.65, 0.4); deAdd('fo:rock_largeC', -12.5, -13.5, 2, 1, 0.65, 0.4); deAdd('fo:rock_largeA', 14, 8.5, 0.8, 1, 0.65, 0.4);
      deAdd('fo:tree_palm', -1.5, -5.5, 0, 1, 0.8, 1.5); deAdd('fo:tree_palm', 1.8, -4.2, 1.2, 1, 0.8, 1.5); deAdd('fo:tree_palm', -12.8, -3.5, 2.1, 1, 0.8, 1.5); deAdd('fo:tree_palm', -4.8, 9.8, 0.6, 1, 0.8, 1.5); deAdd('fo:tree_palm', 8.8, 10.8, 1.7, 1, 0.8, 1.5);
      deAdd('fo:tree_palmDetailedTall', -14.2, -6.5, 0, 2, 1.05, 1.6); deAdd('fo:tree_palmDetailedTall', 5.5, -11.8, 1, 2, 1.05, 1.6); deAdd('fo:tree_palmDetailedTall', 13.8, 13.8, 2, 2, 1.05, 1.6);
      deAdd('fo:rock_largeB', -9.5, 6.5, 0.4, 2, 1.15, 0.7); deAdd('fo:rock_largeC', 12.8, -7.8, 1.4, 2, 1.15, 0.7);
      // endgame bridge: a live run plateaued at 6.5m with only the canopy left, so rock mesas and tall palms fill 1.35-1.5
      deAdd('fo:rock_largeA', 8, -13.2, 0.2, 2, 1.35, 0.9); deAdd('fo:rock_largeB', -14, 10.2, 1.1, 2, 1.35, 0.9);
      deAdd('fo:tree_palmDetailedTall', -8.2, 13.8, 2.6, 2, 1.2, 1.7); deAdd('fo:tree_palmDetailedTall', 14.2, -13.6, 0.9, 2, 1.2, 1.7);
      // budget top-up: a full-clear run with bomb hits walled at 6.9m, so a tanker and giant cacti carry the last stretch
      { const tk = new THREE.Group();
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 3.4, 16).rotateZ(Math.PI / 2), steel2); tank.position.y = 1.05; tk.add(tank);
        const cab1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.2), dark); cab1.position.set(-1.1, 0.35, 0); tk.add(cab1);
        const cab2 = cab1.clone(); cab2.position.x = 1.1; tk.add(cab2);
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.87, 0.87, 0.5, 16).rotateZ(Math.PI / 2), red); stripe.position.y = 1.05; tk.add(stripe);
        tk.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
        tk.position.set(-13.2, 0, -10.6); tk.rotation.y = 0.5; el.arena.group.add(tk);
        objs.push({ name: 'tanker', cat: 'bld', m: tk, s: 1.55, h: 1.9, vh: 1.5, sc: 1, fixed: true, st: 0, t: 0, x: -13.2, z: -10.6, tier: 2, cl: 7 }); }
      deAdd('fo:cactus_tall', -9, 9.5, 0.4, 1, 0.95, 0.95); deAdd('fo:cactus_tall', 9, -5.5, 1.4, 1, 0.95, 0.95); deAdd('fo:cactus_tall', -5.5, -10.5, 2.4, 1, 0.95, 0.95); deAdd('fo:cactus_tall', 10.5, 10.8, 0.9, 1, 0.95, 0.95);
      // bomb-margin band: percent-shrink bombs cost several square-meters late, so mid tiers carry spare budget
      deAdd('fo:cactus_tall', -11.5, 5.5, 0.2, 1, 0.7, 0.85); deAdd('fo:cactus_tall', 11.8, -10.8, 1.1, 1, 0.7, 0.85); deAdd('fo:cactus_tall', 2.8, 11.8, 2.0, 1, 0.7, 0.85); deAdd('fo:cactus_tall', -2.8, -11.2, 2.9, 1, 0.7, 0.85);
      deAdd('fo:tree_palm', -6.8, -13.5, 0.7, 1, 1.0, 1.5); deAdd('fo:tree_palm', 6.2, 13.8, 1.9, 1, 1.0, 1.5); deAdd('fo:tree_palm', 14.5, 5.8, 2.6, 1, 1.0, 1.5);
      deAdd('fo:rock_largeC', -12.2, 13.2, 0.5, 1, 0.78, 0.5); deAdd('fo:rock_largeA', 12.6, 12.6, 1.6, 1, 0.78, 0.5); deAdd('fo:rock_largeB', -14.5, -3.2, 2.2, 1, 0.78, 0.5); }
    // farm: red barns, crop rows, orchard and straw bales; isolated cl8 pool
    { const fa=(name,x,z,ry,tier,v)=>{add(name,x,z,ry,tier,v,v);objs[objs.length-1].cl=8;};
      fa('Barn',-8,-8,0,2,0.26); fa('SmallBarn',8,-9,-0.4,2,0.29);
      fa('Silo',-13,-9,0,2,0.32);fa('WaterTower',13,-10,0,2,0.35);fa('Windmill',1,-13,0,2,0.27);
      fa('Well',-1.8,4,0,1,0.6);fa('ChickenCoop',-10,5,0.4,1,0.36);fa('ChickenCoop',-10,9,0.4,1,0.42);
      const crops=['crop_carrot','crop_pumpkin','crop_melon','crops_cornStageD','crops_wheatStageB'];
      for(let row=0;row<5;row++)for(let col=0;col<10;col++){fa(crops[row],3.5+col*1.05,-3.5+row*2.0,0,0,0.9);}
      for(let i=0;i<12;i++){const x=-13+(i%4)*2.5,z=-1+Math.floor(i/4)*3.5;fa('tree_fat',x,z,i*0.5,1,0.85+i%3*0.17);}
      for(let i=0;i<12;i++){const x=-13+(i%6)*2.1,z=12+Math.floor(i/6)*1.8;fa('fence_simple',x,z,0,0,0.7);}
      for(let i=0;i<6;i++){fa('tree_fat',-13+(i%3)*3.2,-14+Math.floor(i/3)*2.5,0,1,1.25);}
      for(let i=0;i<4;i++){fa('ChickenCoop',-12+i*3.2,14.8,0,1,0.62);}
      const hay=new THREE.MeshStandardMaterial({color:0xe6b84b,roughness:1});
      for(let i=0;i<21;i++){const size=[0.48,0.6,0.72,0.85,1.0,1.2,1.4][i%7];const m=new THREE.Mesh(new THREE.CylinderGeometry(size,size,size*1.8,12).rotateZ(Math.PI/2),hay);const x=-13+(i%7)*3,z=8+Math.floor(i/7)*3;m.position.set(x,size,z);m.castShadow=true;el.arena.group.add(m);objs.push({name:'haybale',cat:'prop',m,s:size,h:size*2,vh:size*1.6,sc:1,y:size,st:0,t:0,x,z,tier:1,fixed:true,cl:8});}
    }
    // snow village: peaked chalets, ski lift, snowmen, firs and logs; isolated cl9 pool
    { const snow=new THREE.MeshStandardMaterial({color:0xeaf5fa,roughness:1}),wood=new THREE.MeshStandardMaterial({color:0xa55a39,roughness:1}),roof=new THREE.MeshStandardMaterial({color:0x3b6d8e,roughness:1}),glass=new THREE.MeshStandardMaterial({color:0xffce68,roughness:0.5}),iron=new THREE.MeshStandardMaterial({color:0x4b5965,roughness:0.7});
      const box=(parent,w,h,d,x,y,z,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;};
      const put=(m,name,x,z,s,vh,tier=1,y=0)=>{m.position.set(x,y,z);m.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;}});el.arena.group.add(m);objs.push({name,cat:tier===2?'bld':'prop',m,s,h:vh,vh,sc:1,y,st:0,t:0,x,z,tier,fixed:true,cl:9});};
      for(const [i,x,z,sz] of [[0,-8,-7,1.4],[1,8,-9,1.7],[2,-10,6,1.2],[3,10,6,1.3]]){const c=new THREE.Group();box(c,sz*2,sz*1.5,sz*1.8,0,sz*0.75,0,wood);for(const sg of [-1,1]){const r=box(c,sz*1.5,0.16,sz*2.1,sg*sz*0.55,sz*1.85,0,roof);r.rotation.z=-sg*0.55;const cap=box(c,sz*1.5,0.12,sz*2.15,sg*sz*0.55,sz*1.95,0,snow);cap.rotation.z=-sg*0.55;}box(c,0.5,0.7,0.08,0,sz*0.8,sz*0.91,glass);box(c,0.3,sz*0.8,0.3,sz*0.65,sz*2,0,wood);put(c,'chalet',x,z,sz,sz*1.7,2);}
      // lift towers and chairs along the north edge
      for(let i=0;i<3;i++){const c=new THREE.Group();box(c,0.22,4.3,0.22,0,2.15,0,iron);box(c,3.1,0.18,0.2,0,4.2,0,iron);for(const sg of [-1,1]){box(c,0.06,1.5,0.06,sg,3.3,0,iron);box(c,0.75,0.12,0.6,sg,2.55,0,roof);box(c,0.75,0.5,0.12,sg,2.8,-0.25,roof);}put(c,'skiLift',-12+i*12,-13,1.2,2.3,2);}
      {const c=new THREE.Group();for(const sg of [-1,1]){const cable=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,24,6).rotateZ(Math.PI/2),iron);cable.position.set(0,4.22,sg);c.add(cable);}put(c,'liftCable',0,-13,1.7,1.2,2);}
      // snowmen: three stacked snowballs, dark eyes, orange nose
      const coal=new THREE.MeshStandardMaterial({color:0x292e36}),orange=new THREE.MeshStandardMaterial({color:0xf58a36});
      for(let i=0;i<12;i++){const c=new THREE.Group();const sz=0.34+(i%3)*0.08;for(const [rr,y]of [[sz,sz],[sz*0.72,sz*2.2],[sz*0.5,sz*3.15]]){const m=new THREE.Mesh(new THREE.SphereGeometry(rr,12,8),snow);m.position.y=y;c.add(m);}for(const sg of [-1,1])box(c,0.06,0.06,0.06,sg*sz*0.2,sz*3.3,sz*0.48,coal);const nose=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.3,8).rotateX(Math.PI/2),orange);nose.position.set(0,sz*3.1,sz*0.65);c.add(nose);put(c,'snowman',-7+(i%4)*4.5,-2+Math.floor(i/4)*4.5,sz,sz*3.65,0);}
      // snow-capped pine ring
      for(let i=0;i<20;i++){const x=-14+(i%5)*7,z=-10+Math.floor(i/5)*7;const c=new THREE.Group(),sz=0.62+(i%4)*0.18;box(c,0.2,sz*1.2,0.2,0,sz*0.6,0,wood);for(let j=0;j<3;j++){const m=new THREE.Mesh(new THREE.ConeGeometry(sz*(1-j*0.2),sz*1.6,7),j%2?snow:roof);m.position.y=sz*(1.2+j*0.7);c.add(m);}put(c,'snowFir',x,z,sz,sz*2.7,1);}
      // stove wood piles and sleds in the south square, growth ladder
      for(let i=0;i<18;i++){const c=new THREE.Group(),sz=[0.48,0.62,0.75,0.88,1.0,1.25][i%6];for(let j=0;j<3;j++){const m=new THREE.Mesh(new THREE.CylinderGeometry(sz*0.28,sz*0.28,sz*1.6,9).rotateZ(Math.PI/2),wood);m.position.set(0,sz*0.3+(j===2?sz*0.5:0),(j%2-0.5)*sz*0.6);c.add(m);}put(c,'firewood',-12+(i%6)*4.5,11+Math.floor(i/6)*2.2,sz,sz,1);}
      for(let i=0;i<12;i++){const c=new THREE.Group();box(c,0.65,0.12,0.95,0,0.25,0,roof);for(const sg of [-1,1])box(c,0.08,0.1,1.2,sg*0.26,0.1,0,wood);put(c,'sled',-5+(i%4)*3.2,-5+Math.floor(i/4)*2.2,0.35,0.35,0);}
    }
    // orbital outpost: habitat domes, rocket pad, solar garden, radio dishes and cargo grid
    { const white=new THREE.MeshStandardMaterial({color:0xd4e2eb,roughness:0.6}),blue=new THREE.MeshStandardMaterial({color:0x285b8c,roughness:0.5}),dark=new THREE.MeshStandardMaterial({color:0x38434e,roughness:0.9}),orange=new THREE.MeshStandardMaterial({color:0xf4a333,roughness:0.6}),glass=new THREE.MeshStandardMaterial({color:0x56b6d0,metalness:0.2,roughness:0.3});
      const box=(p,w,h,d,x,y,z,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);p.add(m);return m;};
      const put=(m,name,x,z,s,vh,tier=1)=>{m.position.set(x,0,z);m.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;}});el.arena.group.add(m);objs.push({name,cat:tier===2?'bld':'prop',m,s,h:vh,vh,sc:1,st:0,t:0,x,z,tier,fixed:true,cl:10});};
      for(const [x,z,r]of [[-9,-8,1.6],[8,-9,1.5],[-11,6,1.2],[10,8,1.4]]){const c=new THREE.Group();const dome=new THREE.Mesh(new THREE.SphereGeometry(r,16,10,0,Math.PI*2,0,Math.PI/2),glass);dome.position.y=0.3;c.add(dome);const rim=new THREE.Mesh(new THREE.CylinderGeometry(r*1.05,r*1.05,0.4,16),white);rim.position.y=0.2;c.add(rim);box(c,r*0.7,r*0.65,r*0.5,0,r*0.32,r,white);put(c,'habitat',x,z,r,r*1.4,2);}
      {const c=new THREE.Group();const body=new THREE.Mesh(new THREE.CylinderGeometry(0.7,0.7,3.8,14),white);body.position.y=2.2;c.add(body);const nose=new THREE.Mesh(new THREE.ConeGeometry(0.7,1.5,14),orange);nose.position.y=4.85;c.add(nose);for(const sg of [-1,1]){box(c,0.18,1.3,1.8,sg*0.65,0.85,0,blue);box(c,1.8,1.3,0.18,0,0.85,sg*0.65,blue);}put(c,'rocket',0,-11,1.6,4.0,2);}
      for(let i=0;i<12;i++){const c=new THREE.Group(),sz=0.55+i%3*0.15;box(c,0.12,1.0,0.12,0,0.5,0,white);const panel=box(c,sz*2,0.1,sz*1.3,0,1.05,0,blue);panel.rotation.z=0.25;for(let j=-1;j<=1;j++)box(c,0.03,0.03,sz*1.2,j*sz*0.6,1.12,0,white);put(c,'solarPanel',-13+(i%4)*2.5,-2+Math.floor(i/4)*2.7,sz,1.1,1);}
      for(let i=0;i<4;i++){const c=new THREE.Group(),sz=0.65+i*0.14;box(c,0.16,1.5,0.16,0,0.75,0,dark);const dish=new THREE.Mesh(new THREE.SphereGeometry(sz,14,8,0,Math.PI*2,0,Math.PI/2),white);dish.rotation.x=0.5;dish.position.y=1.6;c.add(dish);box(c,0.06,1.2,0.06,0,1.8,0,orange);put(c,'radioDish',6+i*2.7,-3,sz,1.8,1);}
      for(let i=0;i<40;i++){const c=new THREE.Group(),sz=[0.25,0.33,0.4,0.5,0.62,0.75,0.9,1.05][i%8];box(c,sz*1.8,sz*1.5,sz*1.5,0,sz*0.75,0,i%2?white:orange);box(c,sz*1.85,sz*0.16,sz*1.55,0,sz*0.8,0,dark);put(c,'spaceCargo',-6+(i%8)*2.5,4+Math.floor(i/8)*2.4,sz,sz*1.5,0);}
      for(let i=0;i<14;i++){const c=new THREE.Group(),sz=0.3+i%5*0.2;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(sz,0),dark);rock.position.y=sz*0.65;c.add(rock);put(c,'moonRock',-14+(i%7)*4.5,-14+Math.floor(i/7)*28,sz,sz,0);}
    }
    // Original voxel dioramas, one vertex-colored mesh per object. Outer districts grow in chapters 8-12.
    {const palettes={forest:[0x946341,0x56734a,0xe1bc74,0x355743],desert:[0xc68d57,0xc5b7a0,0x4b8393,0xe35f3d],farm:[0xbe633f,0xe4bb60,0x5e8e55,0xede0bd],snow:[0x60879e,0xe6f2f7,0xb96e49,0x304e6b],space:[0xd0dde3,0x477d98,0xe3a347,0x424c64]};
      const voxel=(parts,colors)=>{const pos=[],nor=[],col=[];for(const [x,y,z,w,h,d,ci]of parts){const b=new THREE.BoxGeometry(w,h,d).toNonIndexed(),p=b.getAttribute('position'),n=b.getAttribute('normal'),c=new THREE.Color(colors[ci%colors.length]);for(let j=0;j<p.count;j++){pos.push(p.getX(j)+x,p.getY(j)+y,p.getZ(j)+z);nor.push(n.getX(j),n.getY(j),n.getZ(j));col.push(c.r,c.g,c.b);}b.dispose();}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return geo;};
      const templates={
        forest:[['logCart',[[0,.5,0,1.8,.25,1.2,0],[-.7,.25,0,.25,.5,1.5,3],[.7,.25,0,.25,.5,1.5,3],[0,.9,0,1.9,.55,.7,0],[0,1.3,0,1.5,.35,.55,2]]],['beeHive',[[0,.3,0,1,.5,1,0],[0,.85,0,1.2,.6,1.2,2],[0,1.3,0,1.3,.2,1.3,0],[0,.65,.62,.3,.18,.05,3]]],['mushroomBasket',[[0,.35,0,1.1,.6,.85,0],[-.3,.8,0,.25,.5,.25,2],[.3,.85,0,.25,.6,.25,2],[-.3,1.1,0,.6,.15,.6,1],[.3,1.2,0,.65,.15,.6,1]]],['sawBench',[[0,.8,0,2,.25,1,0],[-.7,.35,0,.2,.7,.8,3],[.7,.35,0,.2,.7,.8,3],[0,1,0,1.5,.1,.3,2]]],['rangerSign',[[0,1,0,.2,2,.2,0],[0,1.7,0,1.7,.6,.16,1],[0,1.7,.1,.7,.1,.05,2]]],['lumberStack',[[0,.3,0,2.5,.5,1.5,0],[0,.8,0,2,.5,1.2,2],[0,1.3,0,1.5,.5,1,0]]]],
        desert:[['waterCistern',[[0,.2,0,1.8,.3,1.5,1],[0,1,0,1.5,1.4,1.2,2],[0,1.8,0,1.7,.2,1.4,1],[.8,.6,0,.3,.2,.25,3]]],['surveyRig',[[0,.2,0,1.5,.3,1.5,1],[0,1.3,0,.25,2.3,.25,2],[0,2,0,1.4,.3,.5,3],[.45,1.6,0,.2,.7,.2,1]]],['fossilCrate',[[0,.3,0,1.5,.6,1.1,0],[0,.7,0,1.1,.2,.3,1],[-.45,.8,0,.3,.4,.7,1],[.45,.8,0,.3,.4,.7,1]]],['fieldTent',[[0,.5,0,2,.9,1.8,0],[0,1.1,0,1.5,.35,1.8,3],[0,1.4,0,.9,.25,1.8,3],[0,.5,.91,.7,.8,.05,2]]],['fuelRack',[[0,.15,0,1.7,.25,1.1,1],[-.45,.7,0,.6,.9,.7,3],[.45,.7,0,.6,.9,.7,3],[0,1.3,0,1.8,.2,1,2]]],['solarPump',[[0,.4,0,1,.8,1,2],[0,1.3,0,.2,1,.2,1],[0,1.9,0,2,.15,1.5,2],[.8,.6,0,.8,.2,.2,3]]]],
        farm:[['produceCrate',[[0,.3,0,1.3,.6,1,1],[-.35,.8,0,.45,.4,.6,0],[.3,.8,0,.45,.4,.6,2]]],['scarecrow',[[0,1.1,0,.18,2.2,.18,1],[0,1.5,0,1.9,.25,.35,0],[0,1.4,0,.7,.8,.4,0],[0,2.1,0,.5,.5,.5,3],[0,2.4,0,.9,.15,.8,1]]],['milkChurn',[[0,.6,0,.8,1.2,.8,3],[0,1.3,0,.6,.2,.6,1],[-.5,.9,0,.2,.4,.3,1],[.5,.9,0,.2,.4,.3,1]]],['farmWagon',[[0,.7,0,2.4,.5,1.5,0],[-.8,.3,0,.35,.6,1.7,2],[.8,.3,0,.35,.6,1.7,2],[0,1.1,0,2.2,.3,1.4,1],[1.6,.6,0,1,.15,.2,0]]],['greenhouse',[[0,1,0,3,2,2.4,2],[0,2.2,0,2.2,.4,2.4,3],[0,2.55,0,1.3,.3,2.4,3],[-1,1,.02,.12,2.2,2.5,1],[1,1,.02,.12,2.2,2.5,1]]],['grainHopper',[[0,1.6,0,2,1.8,1.7,1],[-.7,.4,0,.2,.8,1.2,0],[.7,.4,0,.2,.8,1.2,0],[0,2.65,0,2.3,.25,2,0]]]],
        snow:[['skiRack',[[0,.2,0,2,.3,1,2],[-.6,1.2,0,.18,2,.2,0],[0,1.2,0,.18,2,.2,3],[.6,1.2,0,.18,2,.2,0],[0,.8,0,2,.2,.3,2]]],['cocoaStand',[[0,.6,0,1.8,1.2,1.2,2],[-.7,1.6,0,.15,2,.15,3],[.7,1.6,0,.15,2,.15,3],[0,2.5,0,2.2,.2,1.5,1],[0,1.3,0,1.9,.15,1.3,0]]],['rescueSled',[[0,.3,0,1.1,.3,2.2,0],[-.6,.1,0,.15,.2,2.4,3],[.6,.1,0,.15,.2,2.4,3],[0,.6,0,.8,.3,1.6,2]]],['iceChest',[[0,.5,0,1.5,1,1.2,0],[0,1.1,0,1.6,.2,1.3,1],[0,.7,.65,.4,.2,.15,3]]],['snowPlow',[[0,.8,0,2,1,1.4,2],[0,1.5,-.3,1.1,.8,1.1,0],[-.8,.3,0,.4,.6,1.9,3],[.8,.3,0,.4,.6,1.9,3],[0,.3,1.3,3,.7,.3,0]]],['rescueCabin',[[0,1.2,0,3,2.4,2.4,2],[0,2.6,0,3.5,.4,2.8,1],[0,2.95,0,2.4,.3,2.8,1],[0,1.3,1.21,.8,1.8,.1,3],[-.9,1.6,1.25,.5,.5,.1,0]]]],
        space:[['oxygenRack',[[0,.2,0,1.8,.3,1.1,3],[-.5,1,0,.5,1.4,.7,1],[.2,1,0,.5,1.4,.7,0],[.8,.8,0,.3,1,.6,2]]],['sampleTray',[[0,.3,0,1.6,.5,1,0],[-.4,.7,0,.5,.4,.5,2],[.3,.8,0,.5,.6,.5,1]]],['repairRover',[[0,.5,0,2,.5,1.5,0],[-.9,.3,0,.35,.6,1.7,3],[.9,.3,0,.35,.6,1.7,3],[0,1.1,0,1,.7,1,1],[0,1.9,0,.15,1,.15,2]]],['radarConsole',[[0,.6,0,1.3,1.2,1,3],[0,1.4,-.2,1.5,.8,.2,1],[0,1.4,-.05,1.1,.5,.05,2]]],['cargoLander',[[0,1.3,0,2.4,1.5,2,0],[-1.1,.3,0,.4,.6,2.5,3],[1.1,.3,0,.4,.6,2.5,3],[0,2.2,0,1.4,.3,1.4,2],[0,1.3,1.01,.8,.6,.1,1]]],['launchGantry',[[0,.2,0,4,.3,3,3],[-1.4,2.4,0,.4,4.4,.4,2],[1.4,2.4,0,.4,4.4,.4,2],[0,4.5,0,3.2,.4,.6,2],[0,3.2,0,3,.25,.6,0]]]]
      };
      // Stepped voxel silhouettes: open frames, separated wheels, tanks and a drill, not solid crates.
      const reshape=(name,parts)=>{
        const wheel=(x,z)=>[[x,.3,z,.18,.6,.42,3],[x,.3,z,.18,.42,.6,3],[x,.3,z,.2,.2,.2,1]];
        if(name==='repairRover'||name==='farmWagon'){
          const bed=name==='farmWagon';return [[0,.65,0,2,.25,1.3,0],...(bed?[[0,1,-.65,2,.6,.12,1],[0,1,.65,2,.6,.12,1],[-.95,1,0,.12,.6,1.3,1],[1.6,.6,0,1.1,.14,.14,0]]:[[0,1.1,0,.9,.65,.8,1],[0,1.85,0,.12,.9,.12,2],[0,2.3,0,.6,.1,.4,0],[.7,1.35,0,.9,.14,.14,2],[1.1,1.1,0,.14,.65,.14,2]]),...[-.65,.65].flatMap(x=>[-.78,.78].flatMap(z=>wheel(x,z)))];
        }
        if(name==='cargoLander')return [[0,1.45,0,1.8,1.3,1.6,0],[0,2.2,0,1.2,.25,1.1,1],[0,2.4,0,.7,.2,.7,2],[0,1.5,.82,.7,.5,.05,1],...[-1,1].flatMap(x=>[-1,1].flatMap(z=>[[x,.75,z,.22,1.2,.22,3],[x*1.25,.25,z*1.25,.8,.18,.7,2]]))];
        if(name==='solarPump')return [[0,.4,0,.9,.8,.9,1],[0,1.2,0,.16,1.3,.16,3],...[-1,0,1].map(x=>[x*.65,1.9+x*.16,0,.6,.12,1.6,2]),[.7,.55,0,1,.15,.15,1],[1.15,.35,0,.15,.5,.15,3]];
        if(name==='waterCistern'||name==='oxygenRack')return [[0,.15,0,1.9,.3,1.2,3],...[-.5,.5].flatMap(x=>[[x,.9,0,.65,1.25,.65,1],[x,.9,0,.85,.9,.65,1],[x,1.6,0,.25,.2,.25,2],[x,.65,0,.87,.12,.68,3],[x,1.25,0,.87,.12,.68,3]])];
        if(name==='surveyRig')return [[0,.15,0,1.8,.3,1.6,1],[-.7,1.4,0,.18,2.5,.18,2],[.7,1.4,0,.18,2.5,.18,2],[0,2.65,0,1.6,.2,.4,3],[0,1.5,0,.15,2.3,.15,3],...Array.from({length:6},(_,i)=>[(i%2?1:-1)*.15,.45+i*.23,0,.5,.12,.4,1])];
        if(name==='greenhouse')return [[0,.2,0,3,.4,2.4,0],...[-1.4,0,1.4].flatMap(x=>[[x,1.2,-1.1,.12,2,.12,1],[x,1.2,1.1,.12,2,.12,1],[x,2.15,0,.12,.15,2.4,1]]),...[-1,0,1].map(z=>[0,.6,z*.65,2.5,.35,.35,2]),...[-1,1].flatMap(x=>[[x*.9,2.35,0,.8,.15,2.4,3],[x*.4,2.6,0,.5,.15,2.4,3]])];
        if(name==='rescueCabin')return [[0,1.05,0,3,2.1,2.4,2],...Array.from({length:4},(_,i)=>[0,2.2+i*.2,0,3.6-i*.7,.22,2.9,1]),[0,1,1.21,.75,1.9,.08,3],[-.9,1.3,1.25,.55,.6,.08,0],[1.1,2.7,-.5,.35,1.3,.35,3]];
        return parts;
      };
      for(const [idx,id]of OUTER_IDS.entries()){
        const add=(name,parts,x,z,scale,extra={})=>{const shaped=reshape(name,parts),geo=voxel(shaped,palettes[id]),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});let mesh=new THREE.Mesh(geo,material);if(name==='solarPump'){mesh=new THREE.Group();const base=new THREE.Mesh(voxel(shaped.filter(p=>p[1]<1.7),palettes[id]),material),panel=new THREE.Mesh(voxel(shaped.filter(p=>p[1]>=1.7),palettes[id]),material);panel.name='solarPumpPanel';base.castShadow=base.receiveShadow=panel.castShadow=panel.receiveShadow=true;mesh.add(base,panel);}mesh.scale.setScalar(scale);geo.computeBoundingBox();const sz=geo.boundingBox.getSize(new THREE.Vector3());mesh.position.set(x,0,z);mesh.castShadow=true;mesh.receiveShadow=true;el.arena.group.add(mesh);objs.push({name,cat:scale>1?'bld':'prop',m:mesh,s:Math.max(sz.x,sz.z)*scale/2,h:sz.y*scale,vh:sz.y*scale,sc:scale,x,z,tier:scale>1?2:1,cl:13,ext:id,fixed:true,st:0,t:0,...extra});};
        for(const [j,d]of districtPlan(id).entries()){
          const count=10+idx*2,roles={forest:[[5,0,3],[1,2,4],[0,5,4]],desert:[[2,1,3],[0,5,1],[3,4,2]],farm:[[4,0,1],[2,3,0],[5,3,0]],snow:[[5,2,3],[1,0,3],[4,2,3]],space:[[4,0,1],[2,3,0],[5,1,3]]},types=roles[id][j];
          for(let n=0;n<count;n++){const k=types[n%3],[name,parts]=templates[id][k],a=n*2.399+j*.8,r=1.6+Math.sqrt(n)*1.05,scale=[.65,.9,.75,1.15,.55,1][(n+j)%6];add(name,parts,d.x+Math.cos(a)*r,d.z+Math.sin(a)*r*.7,scale);objs.at(-1).m.rotation.y=[0,Math.PI/2,Math.PI,-Math.PI/2][(n+j)%4];}
          // Small supply boxes form a growth trail from the unchanged center to each work site.
          const path=[d.entry,d.bend,[d.x,d.z]];
          for(let seg=0;seg<2;seg++){const A=path[seg],B=path[seg+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]),cnt=Math.max(3,Math.ceil(len/2.2));for(let n=0;n<cnt;n++){const t=(n+.5)/cnt,sg=n%2?1:-1,x=A[0]+(B[0]-A[0])*t+sg*.75,z=A[1]+(B[1]-A[1])*t-sg*.6;add('supplyBox',[[0,.3,0,1,.6,.8,(n+j)%4],[0,.65,0,.8,.1,.6,1]],x,z,.4+(n%3)*.12);}}
          // A worker walks a short loop inside the destination, not a drifting building.
          add('districtWorker',[[0,.7,0,.38,.55,.25,2],[0,1.13,0,.3,.3,.3,1],[-.13,.22,0,.14,.45,.18,3],[.13,.22,0,.14,.45,.18,3],[-.29,.7,0,.17,.45,.18,0],[.29,.7,0,.17,.45,.18,0]],d.x-2,d.z,.8,{fixed:false,route:[[d.x-2,d.z],[d.x+2,d.z],[d.x+2,d.z+2],[d.x-2,d.z+2]],routeT:j*2,walkSpeed:.6});
        }
      }
    }

    // parking-only food ladder: cones, tire stacks and ticket machines
    {const orange=new THREE.MeshStandardMaterial({color:0xf48b30,roughness:1}),black=new THREE.MeshStandardMaterial({color:0x333b44,roughness:1}),white=new THREE.MeshStandardMaterial({color:0xe7e8dc,roughness:1});
      for(let i=0;i<30;i++){const sz=[0.42,0.52,0.62,0.72,0.85][i%5],m=new THREE.Group();
        if(i<15){const c=new THREE.Mesh(new THREE.ConeGeometry(sz,sz*1.8,8),orange);c.position.y=sz*0.9;m.add(c);const b=new THREE.Mesh(new THREE.BoxGeometry(sz*2.1,0.12,sz*2.1),black);b.position.y=0.06;m.add(b);}
        else{for(let j=0;j<3;j++){const t=new THREE.Mesh(new THREE.TorusGeometry(sz*0.65,sz*0.26,7,12).rotateX(Math.PI/2),black);t.position.y=sz*(0.28+j*0.5);m.add(t);}const c=new THREE.Mesh(new THREE.BoxGeometry(sz*0.8,sz*1.5,sz*0.6),white);c.position.set(0,sz,0);m.add(c);}
        const x=-12+(i%6)*4.8,z=-10+Math.floor(i/6)*5;m.position.set(x,0,z);m.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true}});el.arena.group.add(m);objs.push({name:i<15?'parkingCone':'tireStack',cat:'prop',m,s:sz,h:sz*1.8,vh:sz*1.8,sc:1,st:0,t:0,x,z,tier:1,fixed:true,cl:11});}
    }
    // harbor-only cargo: barrels, cable reels and pallet loads bridge the vehicle growth band
    {const blue=new THREE.MeshStandardMaterial({color:0x4c859e,roughness:0.85}),wood=new THREE.MeshStandardMaterial({color:0xb7854e,roughness:1});for(let i=0;i<30;i++){const sz=[0.48,0.6,0.75,0.9,1.05,1.2][i%6],m=new THREE.Group();const b=new THREE.Mesh(new THREE.CylinderGeometry(sz,sz,sz*1.5,12),i%2?wood:blue);b.position.y=sz*0.75;m.add(b);for(const y of [sz*0.15,sz*1.3]){const ring=new THREE.Mesh(new THREE.TorusGeometry(sz*1.01,sz*0.07,6,12).rotateX(Math.PI/2),wood);ring.position.y=y;m.add(ring);}const x=-12+(i%10)*2.6,z=-6+Math.floor(i/10)*5.5;m.position.set(x,0,z);m.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true}});el.arena.group.add(m);objs.push({name:'harborDrum',cat:'prop',m,s:sz,h:sz*1.5,vh:sz*1.5,sc:1,st:0,t:0,x,z,tier:1,fixed:true,cl:12});}}
    const animalModels=await loadAnimalModels(gl);
    for(const kind of ['dog','sheep','chicken'])if(!animalModels[kind])modelFailures.push({name:kind,url:'./models/animals/'+kind+'.glb'});
    // Residents have their own pool and map-specific sidewalk/field routes.
    {const skin=new THREE.MeshStandardMaterial({color:0xe4b789,roughness:1}),pants=new THREE.MeshStandardMaterial({color:0x34546c,roughness:1}),wool=new THREE.MeshStandardMaterial({color:0xeee6cd,roughness:1}),brown=new THREE.MeshStandardMaterial({color:0x925c39,roughness:1}),red=new THREE.MeshStandardMaterial({color:0xd35036,roughness:1});
      const box=(p,w,h,d,x,y,z,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);p.add(m);return m;};
      for(let i=0;i<30;i++){const m=new THREE.Group(),animal=i>=18,kind=!animal?'person':i<23?'sheep':i<27?'dog':'chicken',legs=[];const asset=animal?makeAnimal(animalModels,kind):null;
        if(!animal){const shirt=new THREE.MeshStandardMaterial({color:[0xdb704f,0x6a9f7a,0xe9ba59,0x728bc0,0x9a73ac,0x59a3a9][i%6],roughness:1});box(m,0.3,0.4,0.2,0,0.6,0,shirt);const head=new THREE.Mesh(new THREE.SphereGeometry(0.14,9,6),skin);head.position.y=0.96;m.add(head);for(const sg of [-1,1]){const leg=box(m,0.1,0.32,0.11,sg*0.09,0.2,0,pants);legs.push(leg);const arm=box(m,0.08,0.34,0.09,sg*0.22,0.6,0,skin);arm.userData.rest=arm.position.clone();legs.push(arm);}box(m,0.27,0.08,0.25,0,1.08,0,pants);}
        else if(asset){m.add(asset.holder);m.scale.setScalar(kind==='chicken'?.6:1);}
        else{const mat=kind==='sheep'?wool:kind==='dog'?brown:wool,sz=kind==='chicken'?0.6:1;const body=new THREE.Mesh(new THREE.SphereGeometry(0.3,10,7),mat);body.scale.set(0.85,0.8,1.45);body.position.y=0.42;m.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(0.17,9,6),kind==='sheep'?brown:mat);head.position.set(0,0.62,0.37);m.add(head);for(const x of [-0.17,0.17])for(const z of [-0.24,0.24])legs.push(box(m,0.08,0.28,0.08,x,0.16,z,kind==='chicken'?red:brown));if(kind==='chicken'){box(m,0.06,0.12,0.1,0,0.82,0.39,red);box(m,0.1,0.06,0.16,0,0.65,0.54,red);}else{for(const sg of [-1,1])box(m,0.11,0.16,0.1,sg*0.13,0.78,0.36,brown);box(m,0.08,0.13,0.35,0,0.5,-0.5,brown);}m.scale.setScalar(sz);}
        m.traverse(q=>{if(q.isMesh)q.castShadow=true});el.arena.group.add(m);const sc=kind==='chicken'?0.6:1;objs.push({name:kind,cat:'prop',m,s:animal?0.33*sc:0.23,vh:animal?0.65*sc:1.1,h:animal?0.8:1.1,sc,st:0,t:0,x:0,z:0,tier:0,fixed:false,resident:true,kind,legs,assetSource:asset?.source,assetClip:asset?.clip,animalAnimation:asset?.animation,phase:i*0.7,route:null,walkSpeed:animal?0.4+i%3*0.07:0.65+i%4*0.08});}
    }
  } else {
    const geos = [new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0), new THREE.ConeGeometry(0.5, 1, 14).translate(0, 0.5, 0), new THREE.SphereGeometry(0.5, 14, 10).translate(0, 0.5, 0)];
    const mats = COLS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
    const N = opts.count || 200;
    for (let i = 0; i < N; i++) {
      const k = r(); const tier = k < 0.5 ? 0 : k < 0.8 ? 1 : 2;
      const s = tier === 0 ? 0.12 + r() * 0.2 : tier === 1 ? 0.35 + r() * 0.45 : 0.9 + r() * 1.0;
      let x = (r() - 0.5) * 2 * LIM, z = (r() - 0.5) * 2 * LIM; if (Math.hypot(x, z) < 3) x += 4;
      const gi = tier === 0 ? (r() < 0.5 ? 0 : 3) : tier === 1 ? (r() < 0.5 ? 1 : 0) : (r() < 0.5 ? 2 : 1);
      const m = new THREE.Mesh(geos[gi], mats[(r() * COLS.length) | 0]);
      const h = s * (gi === 3 ? 1.9 : 1 + r() * 1.6); m.scale.set(s * 2, h, s * 2); m.position.set(x, 0, z); m.rotation.y = r() * 6.28; m.castShadow = true; m.receiveShadow = true;
      el.arena.group.add(m); objs.push({ m, s, h, vh: h, shape: true, sx: s * 2, sy: h, st: 0, t: 0, x, z });
    }
  }
  // Only loose cargo may slide into the hole. Planted trees, street furniture,
  // structures, stalls, fences and parked vehicles stay anchored until swallowed.
  if(!await replacePeople(objs,gl,el.arena.group))modelFailures.push({name:'people',url:'./models/people/'});
  const replacementFailures=await replaceAssetModels(objs,gl,el.arena.group);
  for(const url of replacementFailures)modelFailures.push({name:'replacement',url});
  const LOOSE_OBJECT=/^(box_[AB]|trash_[AB]|spaceCargo|moonRock|harborDrum)$/;
  for(const o of objs){if(o.resident||o.route)continue;o.anchored=!LOOSE_OBJECT.test(o.name||'');if(o.anchored)o.fixed=true;}
  // Resolve small late-map props against loaded mesh footprints once before
  // map origins are saved, without removing growth food or moving landmarks.
  for(const [cl,names,spacing] of [[8,['haybale'],.65],[9,['sled','snowman','firewood'],.35],[10,['spaceCargo','moonRock'],.35]]){
    const smalls=objs.filter(o=>o.cl===cl&&names.includes(o.name)),fixtures=objs.filter(o=>o.cl===cl&&!smalls.includes(o));
    const bounds=o=>{const b=new THREE.Box3().setFromObject(o.m);b.small=names.includes(o.name);return b;},occupied=fixtures.map(bounds),pending=new Map(smalls.map(o=>[o,bounds(o)]));
    for(const o of smalls){
      const old=pending.get(o),dx0=old.min.x-o.x,dx1=old.max.x-o.x,dz0=old.min.z-o.z,dz1=old.max.z-o.z;
      pending.delete(o);
      const safe=(x,z)=>x+dx0>=-15.5&&x+dx1<=15.5&&z+dz0>=-15.5&&z+dz1<=15.5&&Math.hypot(x,z)>3&&[...occupied,...pending.values()].every(b=>{const gap=b.small?spacing:.18;return x+dx1+gap<=b.min.x||x+dx0-gap>=b.max.x||z+dz1+gap<=b.min.z||z+dz0-gap>=b.max.z;});
      let x=o.x,z=o.z,found=safe(x,z);
      for(let ring=1;!found&&ring<=100;ring++){const radius=ring*.25,n=Math.max(16,Math.ceil(radius*16));for(let k=0;k<n;k++){const a=k/n*Math.PI*2,cx=o.x+Math.cos(a)*radius,cz=o.z+Math.sin(a)*radius;if(safe(cx,cz)){x=cx;z=cz;found=true;break;}}}
      if(found){o.x=x;o.z=z;o.m.position.set(x,o.y||0,z);}occupied.push(bounds(o));
    }
  }
  el.updateShadow();
  // hole marker
  const hole = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0e14 })); disc.position.y = 0.02;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xaee0ff })); ring.position.y = 0.03;
  el.arena.group.add(hole);
  // time orbs: glowing spheres in the park and on the sidewalks; swallowing one adds 5 seconds (own PRNG so the object layout does not change)
  { const ro = rnd(777); const og = new THREE.SphereGeometry(1, 16, 12);
    for (let i = 0; i < 10; i++) {
      let x, z, c; do { x = (ro() - 0.5) * 2 * 14; z = (ro() - 0.5) * 2 * 14; c = Math.max(Math.abs(x), Math.abs(z)); } while ((c >= ZONE.walk1 - 0.1 && c <= ZONE.road + 0.1) || Math.hypot(x, z) < 3.2 || inCl(x, z));
      const m = new THREE.Mesh(og, new THREE.MeshBasicMaterial({ color: 0xffa800 })); const halo = new THREE.Mesh(og, new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.22, depthWrite: false })); halo.scale.setScalar(1.35); m.add(halo);
      const sc = 0.38; m.scale.setScalar(sc); m.position.set(x, 0.5, z); el.arena.group.add(m);
      objs.push({ name: 'orb', cat: 'orb', m, s: sc, h: sc * 2, vh: sc, sc, fixed: false, st: 0, t: 0, x, z, tier: 0, y: 0.5 });
    } }
  // ---- maps: the object pool is shared; a map repaints the floor and re-places the pool, hiding what it does not use
  const MAP_GROUPS = (() => {
    const G = { props: [], poles: [], cars: [], misc: [], blds: [], cl1: [], cl2: [], cl3: [], cl4: [], cl5: [], cl6: [], cl7: [], cl8: [], cl9: [], cl10: [], cl11: [], cl12: [], extensions: [], actors: [], lm: [] };
    for (const o of objs) {
      o.x0 = o.x; o.z0 = o.z; o.ry0 = o.m.rotation.y;
      if(o.ext)G.extensions.push(o);else if (o.resident) G.actors.push(o); else if (o.lm) G.lm.push(o); else if (o.cl === 1) G.cl1.push(o); else if (o.cl === 2) G.cl2.push(o); else if (o.cl === 3) G.cl3.push(o); else if (o.cl === 4) G.cl4.push(o); else if (o.cl === 5) G.cl5.push(o); else if (o.cl === 6) G.cl6.push(o); else if (o.cl === 7) G.cl7.push(o); else if (o.cl === 8) G.cl8.push(o); else if (o.cl === 9) G.cl9.push(o); else if (o.cl === 10) G.cl10.push(o); else if (o.cl === 11) G.cl11.push(o); else if (o.cl === 12) G.cl12.push(o);
      else if (/^streetlight|^trafficlight/.test(o.name)) G.poles.push(o);
      else if (o.cat === 'car') G.cars.push(o);
      else if (o.name === 'dumpster' || o.name === 'watertower') G.misc.push(o);
      else if (o.cat === 'bld') G.blds.push(o);
      else G.props.push(o);
    }
    return G;
  })();
  const putO = (o, x, z, ry) => { o.x = x; o.z = z; o.m.position.set(x, o.y || 0, z); if (ry != null) o.m.rotation.y = ry; o.mh = false; };
  const hideO = (o) => { o.mh = true; };
  // Preserve the pool and scale, but move only small scenery whose real footprint
  // intersects another fixture. The old scatter rules checked centre points only.
  const tidyProps = () => {
    if (!['park','plaza','lot','town','harbor','construction','amusement','forest','desert'].includes(MAP.id)) return;
    const props=MAP_GROUPS.props.concat(MAP.id==='amusement'?MAP_GROUPS.cl5:[]).filter(o=>!o.mh&&/^(bench|bush|box_[AB]|trash_[AB]|firehydrant)$/.test(o.name));
    const footprint=o=>{const scale=o.m.scale.clone(),position=o.m.position.clone();o.m.scale.setScalar(o.sc);o.m.position.set(o.x,o.y||0,o.z);const b=new THREE.Box3().setFromObject(o.m);o.m.scale.copy(scale);o.m.position.copy(position);return [b.min.x-o.x,b.min.z-o.z,b.max.x-o.x,b.max.z-o.z];};
    const occupied=objs.filter(o=>!o.mh&&!o.resident&&!o.ext&&!props.includes(o)&&!['orb','gem','bomb','mag'].includes(o.cat)).map(o=>{const b=footprint(o);return [o.x+b[0],o.z+b[1],o.x+b[2],o.z+b[3]];});
    for(const o of props){
      const b=footprint(o),safe=(x,z)=>Math.hypot(x,z)>=2.6&&Math.abs(x)<16.6&&Math.abs(z)<16.6&&!MAP.bad(x,z,Math.max(Math.abs(x),Math.abs(z)))&&occupied.every(q=>x+b[2]+.18<=q[0]||x+b[0]-.18>=q[2]||z+b[3]+.18<=q[1]||z+b[1]-.18>=q[3]);
      let x=o.x,z=o.z,found=safe(x,z);
      for(let ring=1;!found&&ring<=80;ring++){const radius=ring*.35,n=Math.max(12,Math.ceil(radius*12));for(let k=0;k<n;k++){const a=k/n*Math.PI*2,cx=o.x+Math.cos(a)*radius,cz=o.z+Math.sin(a)*radius;if(safe(cx,cz)){x=cx;z=cz;found=true;break;}}}
      // Never discard growth material if a dense custom layout has no valid slot.
      if(found)putO(o,x,z,o.m.rotation.y);
      occupied.push([o.x+b[0],o.z+b[1],o.x+b[2],o.z+b[3]]);
    }
  };
  const tidyDistricts=()=>{
    if(!OUTER_IDS.includes(MAP.id))return;
    const extensions=MAP_GROUPS.extensions.filter(o=>o.ext===MAP.id&&o.fixed);
    const footprint=o=>{o.m.position.set(o.x,o.y||0,o.z);o.m.scale.setScalar(o.sc);const b=new THREE.Box3().setFromObject(o.m);return [b.min.x-o.x,b.min.z-o.z,b.max.x-o.x,b.max.z-o.z];};
    const occupied=objs.filter(o=>!o.off&&!o.ext&&!o.route&&o.fixed).map(o=>{const b=footprint(o);return [o.x+b[0],o.z+b[1],o.x+b[2],o.z+b[3]];});
    // Keep large landmarks in their intended sites first; smaller items fit around them.
    const parts=extensions.map(o=>({o,b:footprint(o)})).sort((a,b)=>(b.b[2]-b.b[0])*(b.b[3]-b.b[1])-(a.b[2]-a.b[0])*(a.b[3]-a.b[1]));
    for(const {o,b}of parts){
      const safe=(x,z)=>x+b[0]>=-g.mapLimit+.25&&x+b[2]<=g.mapLimit-.25&&z+b[1]>=-g.mapLimit+.25&&z+b[3]<=g.mapLimit-.25&&occupied.every(q=>x+b[2]+.22<=q[0]||x+b[0]-.22>=q[2]||z+b[3]+.22<=q[1]||z+b[1]-.22>=q[3]);
      let x=o.x,z=o.z,found=safe(x,z);
      for(let ring=1;!found&&ring<=80;ring++){const radius=ring*.2,n=Math.max(16,Math.ceil(radius*16));for(let k=0;k<n;k++){const a=k/n*Math.PI*2,cx=o.x+Math.cos(a)*radius,cz=o.z+Math.sin(a)*radius;if(safe(cx,cz)){x=cx;z=cz;found=true;break;}}}
      if(found)putO(o,x,z,o.m.rotation.y);
      occupied.push([o.x+b[0],o.z+b[1],o.x+b[2],o.z+b[3]]);
    }
  };
  const parkMap = { id: 'park', rb: 9.5, bad: (x, z, c) => (c >= ZONE.walk1 - 0.1 && c <= ZONE.road + 0.1), inCl: inClPark, paint: paintPark, place: () => { for (const o of objs) if (o.x0 != null && !(o.cl >= 3)) putO(o, o.x0, o.z0, o.ry0); for (const o of MAP_GROUPS.cl3.concat(MAP_GROUPS.cl4, MAP_GROUPS.cl5, MAP_GROUPS.cl6, MAP_GROUPS.cl7, MAP_GROUPS.cl8, MAP_GROUPS.cl9, MAP_GROUPS.cl10, MAP_GROUPS.cl11, MAP_GROUPS.cl12)) hideO(o); } };
  const rectF = (x0, z0, x1, z1, col) => { c2.fillStyle = col; c2.fillRect(PX / 2 + x0 * ppm, PX / 2 + z0 * ppm, (x1 - x0) * ppm, (z1 - z0) * ppm); };
  const plazaBlds = [];
  const plazaMap = {
    id: 'plaza', rb: 12, bad: (x, z) => Math.min(Math.abs(x), Math.abs(z)) < 3.1 && Math.max(Math.abs(x), Math.abs(z)) > 7.7,
    inCl: (x, z) => plazaBlds.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2.7),
    paint: () => {
      const H = FS / 2;
      rectF(-H, -H, H, H, '#7db35e');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) rectF(sx > 0 ? 3.6 : -17.6, sz > 0 ? 3.6 : -17.6, sx > 0 ? 17.6 : -3.6, sz > 0 ? 17.6 : -3.6, '#8ec46a');
      rectF(-H, -3.6, H, 3.6, '#d9d3c5'); rectF(-3.6, -H, 3.6, H, '#d9d3c5');
      rectF(-H, -2.6, H, 2.6, '#4a4e57'); rectF(-2.6, -H, 2.6, H, '#4a4e57');
      c2.strokeStyle = '#f2d04a'; c2.lineWidth = 0.14 * ppm; c2.setLineDash([1.2 * ppm, 0.9 * ppm]);
      c2.beginPath(); c2.moveTo(0, PX / 2); c2.lineTo(PX, PX / 2); c2.moveTo(PX / 2, 0); c2.lineTo(PX / 2, PX); c2.stroke(); c2.setLineDash([]);
      rectF(-8, -8, 8, 8, '#d9d3c5'); rectF(-7.2, -7.2, 7.2, 7.2, '#cfc7b4');
      c2.fillStyle = '#e6dfce'; c2.beginPath(); c2.arc(PX / 2, PX / 2, 5.4 * ppm, 0, 6.2832); c2.fill();
      c2.strokeStyle = '#a9a18c'; c2.lineWidth = 0.12 * ppm; for (const rr of [5.4, 3.6, 1.8]) { c2.beginPath(); c2.arc(PX / 2, PX / 2, rr * ppm, 0, 6.2832); c2.stroke(); }
      rectF(-17.6, -17.6, 17.6, -17.2, '#d9d3c5'); rectF(-17.6, 17.2, 17.6, 17.6, '#d9d3c5');
    },
    place: () => {
      const G = MAP_GROUPS, R = rnd(99); plazaBlds.length = 0;
      // buildings: five per quadrant along the two outer edges, the four landmarks at the quadrant centres
      const slots = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { [[10.2, 16.2], [14.4, 16.2], [16.2, 10.2], [16.2, 14.4], [10.8, 10.8]].forEach(([a, b], i) => slots.push([sx * a, sz * b, i])); }
      let bi = 0; for (const [x, z, i] of slots) { const o = G.blds[bi++]; if (!o) break; const ry = Math.abs(z) > 15 ? (z < 0 ? 0 : Math.PI) : (x < 0 ? Math.PI / 2 : -Math.PI / 2); if (i === 4) { hideO(o); bi--; continue; } putO(o, x, z, ry); plazaBlds.push([x, z]); }
      for (; bi < G.blds.length; bi++) hideO(G.blds[bi]);
      G.lm.forEach((o, i) => { const x = [10.8, -10.8, 10.8, -10.8][i], z = [10.8, 10.8, -10.8, -10.8][i]; putO(o, x, z, i); plazaBlds.push([x, z]); });
      // traffic: two lanes on each road, skipping the plaza
      const spots = []; for (const lane of [-1.3, 1.3]) for (let k = 0; k < 6; k++) { const along = 8.6 + k * 1.45 * 1.0; for (const sg of [-1, 1]) { spots.push([sg * along, lane, lane > 0 ? -Math.PI / 2 : Math.PI / 2]); spots.push([lane, sg * along, lane > 0 ? Math.PI : 0]); } }
      G.cars.forEach((o, i) => { const s = spots[i]; if (s && R() < 0.8) putO(o, s[0], s[1], s[2]); else hideO(o); });
      G.cl1.forEach((o, i) => putO(o, 4.8 + Math.floor(i / 3) * 2.6, -(9.4 + (i % 3) * 2.0), Math.PI / 2));
      G.cl2.forEach((o, i) => putO(o, -(4.6 + (i % 3) * 1.4), 11.6 + Math.floor(i / 3) * 2.6, R() * 6.28));
      G.misc.forEach((o, i) => putO(o, (i % 2 ? 1 : -1) * (6 + R() * 6), (i < 3 ? 1 : -1) * (13 + R() * 2.5), R() * 6.28));
      // poles along the road kerbs
      let pi = 0; for (const sg of [-1, 1]) for (let k = 0; k < 4; k++) { const along = 9.6 + k * 2.1; for (const o of [[along * sg, 3.35], [3.35, along * sg], [along * sg, -3.35], [-3.35, along * sg]]) { const p = G.poles[pi++]; if (p) putO(p, o[0], o[1], 0); } }
      for (; pi < G.poles.length; pi++) hideO(G.poles[pi]);
      // props: lots, plaza edge and kerbs, clear of roads, buildings and the start spot
      G.props.forEach((o) => { for (let t = 0; t < 60; t++) { const x = (R() - 0.5) * 2 * 16.5, z = (R() - 0.5) * 2 * 16.5; const mn = Math.min(Math.abs(x), Math.abs(z)), mx = Math.max(Math.abs(x), Math.abs(z)); if (mn < 2.9 && mx > 7.7) continue; if (Math.hypot(x, z) < 2.6) continue; if (plazaBlds.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 3.0)) continue; putO(o, x, z, R() * 6.28); return; } hideO(o); });
    },
  };

  // ---- three more maps. Each repaints the floor and re-places the whole pool with its own geometry; the pools keep their total, so growth material stays the same
  const putAll = (arr, pts) => arr.forEach((o, i) => { const p = pts[i]; if (p) putO(o, p[0], p[1], p[2] || 0); else hideO(o); });
  const scatter = (arr, R, lim, ok) => arr.forEach((o) => { for (let t = 0; t < 80; t++) { const x = (R() - 0.5) * 2 * lim, z = (R() - 0.5) * 2 * lim; if (Math.hypot(x, z) < 2.6 || !ok(x, z)) continue; putO(o, x, z, R() * 6.28); return; } hideO(o); });
  // 1) parking-lot complex: asphalt with bay rows, a store block on the north edge
  const lotB = [], lotCar = [];
  const lotMap = {
    id: 'lot', cl:[1,2,11], rb: 12, bad: (x, z) => z < -14 || Math.abs(x) > 15.2 || z > 14.6,
    inCl: (x, z) => lotB.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2.6) || lotCar.some(([cx, cz]) => Math.abs(x - cx) < 0.9 && Math.abs(z - cz) < 1.5),
    paint: () => {
      const H = FS / 2; rectF(-H, -H, H, H, '#7db35e'); rectF(-17.6, -17.6, 17.6, 17.6, '#5a5e66'); rectF(-17.6, -17.6, 17.6, -14, '#d9d3c5');
      c2.strokeStyle = 'rgba(255,255,255,.8)'; c2.lineWidth = 0.1 * ppm;
      for (const zc of [-12.6, -5.4, 5.4, 12.6]) for (let x = -15.2; x <= 15.2; x += 2) { if (Math.abs(x) < 3.2) continue; c2.beginPath(); c2.moveTo(PX / 2 + x * ppm, PX / 2 + (zc - 1.5) * ppm); c2.lineTo(PX / 2 + x * ppm, PX / 2 + (zc + 1.5) * ppm); c2.stroke(); }
      c2.strokeStyle = '#f2d04a'; c2.lineWidth = 0.12 * ppm; c2.setLineDash([1 * ppm, 0.8 * ppm]); c2.beginPath(); c2.moveTo(0, PX / 2); c2.lineTo(PX, PX / 2); c2.moveTo(PX / 2, PX * 0.12); c2.lineTo(PX / 2, PX); c2.stroke(); c2.setLineDash([]);
      c2.fillStyle = '#e6dfce'; c2.beginPath(); c2.arc(PX / 2, PX / 2, 2.2 * ppm, 0, 6.2832); c2.fill(); c2.strokeStyle = '#a9a18c'; c2.lineWidth = 0.12 * ppm; c2.stroke();
    },
    place: () => {
      const G = MAP_GROUPS, R = rnd(211); lotB.length = 0; lotCar.length = 0; G.cl11.forEach(o=>putO(o,o.x0,o.z0,o.ry0));
      const lb = [...Array.from({ length: 7 }, (_, i) => [-12.6 + i * 4.2, -16.2, 0]), ...Array.from({ length: 7 }, (_, i) => [-12.6 + i * 4.2, 16.4, Math.PI]), ...[-1, 1].flatMap((sg) => [-4.6, 0, 4.6].map((z) => [sg * 16.8, z, sg * 1.57]))];
      putAll(G.blds, lb); G.blds.forEach((o) => { if (!o.mh) lotB.push([o.x, o.z]); });
      G.lm.forEach((o, i) => { putO(o, [-9, 9, -9, 9][i], [-9, -9, 9, 9][i], i); lotB.push([o.x, o.z]); });
      const pts = []; for (const zc of [-12.6, -5.4, 5.4, 12.6]) for (const sg of [-1, 1]) for (let k = 0; k < 6; k++) pts.push([sg * (4 + k * 2), zc, zc < 0 ? 0 : Math.PI]);
      G.cars.forEach((o, i) => { const p = pts[i]; if (p && R() < 0.95) { putO(o, p[0], p[1], p[2]); lotCar.push([p[0], p[1]]); } else hideO(o); });
      putAll(G.cl1, G.cl1.map((_, i) => [-14 + (i % 3) * 1.9, -1.2 + Math.floor(i / 3) * 2.4, 1.57])); putAll(G.cl2, G.cl2.map((_, i) => [14 - (i % 3) * 1.9, -1.2 + Math.floor(i / 3) * 2.4, 1.57]));
      for (const o of G.cl1.concat(G.cl2)) if (!o.mh) lotB.push([o.x, o.z]);
      putAll(G.poles, [-12, -4, 4, 12].flatMap((x) => [[x, -9, 0], [x, 9, 0]]));
      G.misc.forEach((o, i) => putO(o, -6 + i * 4, -14.6, 0));
      scatter(G.props, R, 15.5, (x, z) => z > -13.6 && !lotCar.some(([cx, cz]) => Math.abs(x - cx) < 1 && Math.abs(z - cz) < 1.7) && !lotB.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2));
    },
  };
  // 2) harbor warehouse: water along the south edge with a pier, warehouse rows, container stacks
  const harB = [];
  const harborMap = {
    id: 'harbor', cl:[1,2,12], rb: 11, bad: (x, z) => z > 8.4 || (z < -12.6 && Math.abs(x) > 3) || Math.abs(x) > 16.4,
    inCl: (x, z) => harB.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2.7),
    paint: () => {
      const H = FS / 2; rectF(-H, -H, H, H, '#3f7fb0'); rectF(-17.6, -17.6, 17.6, 9.2, '#b9b6ac');
      rectF(-17.6, 9.2, 17.6, 9.7, '#8c8a82'); rectF(-1.6, 9.2, 1.6, 17.6, '#9a7b52');
      c2.strokeStyle = 'rgba(255,255,255,.5)'; c2.lineWidth = 0.08 * ppm; for (let z = 10.2; z < 17.4; z += 1.2) { c2.beginPath(); c2.moveTo(PX / 2 - 1.6 * ppm, PX / 2 + z * ppm); c2.lineTo(PX / 2 + 1.6 * ppm, PX / 2 + z * ppm); c2.stroke(); }
      c2.strokeStyle = '#f2d04a'; c2.lineWidth = 0.14 * ppm; c2.setLineDash([1.2 * ppm, 0.9 * ppm]); c2.beginPath(); c2.moveTo(PX * 0.05, PX / 2 + 2.2 * ppm); c2.lineTo(PX * 0.95, PX / 2 + 2.2 * ppm); c2.stroke(); c2.setLineDash([]);
      rectF(-17.6, -14.6, 17.6, -11.6, '#9b9890'); c2.fillStyle = 'rgba(255,255,255,.35)'; for (let x = -16; x < 16; x += 3.2) c2.fillRect(PX / 2 + x * ppm, PX / 2 - 13.3 * ppm, 1.6 * ppm, 0.12 * ppm);
    },
    place: () => {
      const G = MAP_GROUPS, R = rnd(307); harB.length = 0; G.cl12.forEach(o=>putO(o,o.x0,o.z0,o.ry0));
      const wp = []; for (let i = 0; i < 6; i++) { wp.push([-13 + i * 5.2, -16.2, 0]); } for (let i = 0; i < 6; i++) wp.push([-14 + i * 5.6, -8.2, 0]); for (const sg of [-1, 1]) for (let k = 0; k < 4; k++) wp.push([sg * 16.8, -3 + k * 4, sg * 1.57]);
      putAll(G.blds, wp); G.blds.forEach((o) => { if (!o.mh) harB.push([o.x, o.z]); }); G.lm.forEach((o, i) => { if (i < 3) { putO(o, [-10, -6, 6][i], 1, i); harB.push([o.x, o.z]); } else hideO(o); });
      putAll(G.cl1, G.cl1.map((_, i) => [-15 + (i % 3) * 2.0, 0.5 + Math.floor(i / 3) * 2.2, 0])); putAll(G.cl2, G.cl2.map((_, i) => [8 + (i % 3) * 2.0, 3 + Math.floor(i / 3) * 2.2, 0]));
      for (const o of G.cl1.concat(G.cl2)) if (!o.mh) harB.push([o.x, o.z]);
      putAll(G.cars, G.cars.map((_, i) => i < 36 ? [-14.3 + (i % 12) * 2.6, [-3.6, 5.6, -12.9][Math.floor(i / 12)], Math.floor(i / 12) === 1 ? -1.57 : 1.57] : null));
      putAll(G.poles, [-12, -6, 0, 6, 12].flatMap((x) => [[x, 8.7, 0], [x, -11, 0]]));
      G.misc.forEach((o, i) => putO(o, -10 + i * 5, -10.4, 0));
      scatter(G.props, R, 15.8, (x, z) => z < 8 && z > -11 && !harB.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2.6));
    },
  };
  // 3) downtown: a 3x3 block grid, the middle cell is an open square, buildings fill the other cells, cars on the streets
  const townB = [];
  const blockOf = (v) => { const a = Math.abs(v); return a < 4.4 ? 0 : a > 6.8 && a < 11.4 ? 1 : a > 13.8 ? 2 : -1; };   // -1 street
  const townMap = {
    id: 'town', rb: 13, bad: (x, z) => { const bx = blockOf(x), bz = blockOf(z); return bx !== -1 && bz !== -1 && !(bx === 0 && bz === 0) || Math.abs(x) > 17 || Math.abs(z) > 17; },
    inCl: (x, z) => townB.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2.7),
    paint: () => {
      const H = FS / 2; rectF(-H, -H, H, H, '#6f757d');
      const cells = [[-17.6, -13.8], [-11.4, -6.8], [-4.4, 4.4], [6.8, 11.4], [13.8, 17.6]];
      for (const [x0, x1] of cells) for (const [z0, z1] of cells) rectF(x0, z0, x1, z1, (x0 === -4.4 && z0 === -4.4) ? '#c9c3b2' : '#a8a79f');
      rectF(-4.4, -4.4, 4.4, 4.4, '#c9c3b2'); c2.fillStyle = '#7fae60'; c2.beginPath(); c2.arc(PX / 2, PX / 2, 2.6 * ppm, 0, 6.2832); c2.fill();
      c2.strokeStyle = '#f2d04a'; c2.lineWidth = 0.12 * ppm; c2.setLineDash([1 * ppm, 0.8 * ppm]);
      for (const v of [-12.6, -5.6, 5.6, 12.6]) { c2.beginPath(); c2.moveTo(PX / 2 + v * ppm, 0); c2.lineTo(PX / 2 + v * ppm, PX); c2.moveTo(0, PX / 2 + v * ppm); c2.lineTo(PX, PX / 2 + v * ppm); c2.stroke(); }
      c2.setLineDash([]);
    },
    place: () => {
      const G = MAP_GROUPS, R = rnd(419); townB.length = 0;
      const cx = [-9.1, 9.1, -15.7, 15.7], pts = [];
      for (const x of [-9.1, 0, 9.1, -15.7, 15.7]) for (const z of [-9.1, 0, 9.1, -15.7, 15.7]) { if (x === 0 && z === 0) continue; if (Math.abs(x) === 9.1 && Math.abs(z) === 9.1) continue; if ((Math.abs(x) > 12 && Math.abs(z) > 12) || (Math.abs(x) < 1 || Math.abs(z) < 1) && (Math.abs(x) > 12 || Math.abs(z) > 12)) continue; pts.push([x, z]); }
      const bp = []; for (const [x, z] of pts) { bp.push([x - 1.6, z - 1.6, 0], [x + 1.6, z - 1.6, 0], [x - 1.6, z + 1.6, Math.PI], [x + 1.6, z + 1.6, Math.PI]); }
      putAll(G.blds, bp.filter((p) => !(Math.abs(p[0]) < 4.4 && Math.abs(p[1]) < 4.4))); G.blds.forEach((o) => { if (!o.mh) townB.push([o.x, o.z]); });
      G.lm.forEach((o, i) => { putO(o, [9.1, -9.1, 9.1, -9.1][i], [9.1, 9.1, -9.1, -9.1][i], i); townB.push([o.x, o.z]); });
      const cp = []; for (const v of [-12.6, -5.6, 5.6, 12.6]) for (let k = 0; k < 8; k++) { const a = -14 + k * 4; cp.push([a, v + 0.8, 1.57], [v + 0.8, a, 0]); }
      G.cars.forEach((o, i) => { const p = cp[i]; if (p && R() < 0.85) putO(o, p[0], p[1], p[2]); else hideO(o); });
      putAll(G.cl1, G.cl1.map((_, i) => [-3 + (i % 3) * 1.2, 5.6 + Math.floor(i / 3) * 0, 0].slice(0, 3))); putAll(G.cl2, G.cl2.map((_, i) => [3 - (i % 3) * 1.2, -5.6, 0]));
      for (const o of G.cl1.concat(G.cl2)) if (!o.mh) townB.push([o.x, o.z]);
      putAll(G.poles, [-4.8, 4.8].flatMap((a) => [-12, -6, 6, 12].flatMap((b) => [[a, b, 0], [b, a, 0]])));
      G.misc.forEach((o, i) => putO(o, -6.6, -10 + i * 4, 0));
      scatter(G.props, R, 16, (x, z) => (blockOf(x) === -1 || blockOf(z) === -1) && !townB.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2.2));
    },
  };
  // 6) construction site: dirt ground, gravel access ring, concrete pad with the rising frame, material yards, site vehicles
  const conB = [], conV = [];
  const constructionMap = {
    id: 'construction', rb: 12, cl: [1, 2, 3, 4], bad: (x, z) => Math.abs(x) > 15.6 || Math.abs(z) > 15.6,
    inCl: (x, z) => Math.hypot(x, z + 3.1) < 2.5 || conB.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2.6) || conV.some(([cx, cz]) => Math.abs(x - cx) < 1.1 && Math.abs(z - cz) < 1.7),
    paint: () => {
      const H = FS / 2; rectF(-H, -H, H, H, '#c9a06e');
      for (let i = 0; i < 40; i++) { const a = (i * 37 % 100) / 100 * 6.283, rr = 3 + (i * 53 % 100) / 100 * 13; c2.fillStyle = i % 2 ? 'rgba(140,105,66,.25)' : 'rgba(230,200,150,.22)'; c2.beginPath(); c2.arc(PX / 2 + Math.cos(a) * rr * ppm, PX / 2 + Math.sin(a) * rr * ppm, (0.7 + (i % 4) * 0.4) * ppm, 0, 6.2832); c2.fill(); }
      rectF(-H, -15.6, H, -12.4, '#8a8378'); rectF(-H, 12.4, H, 15.6, '#8a8378'); rectF(-15.6, -H, -12.4, H, '#8a8378'); rectF(12.4, -H, 15.6, H, '#8a8378');
      c2.strokeStyle = 'rgba(255,255,255,.55)'; c2.lineWidth = 0.1 * ppm; c2.setLineDash([1 * ppm, 0.9 * ppm]); c2.beginPath(); c2.moveTo(0, PX / 2); c2.lineTo(PX, PX / 2); c2.moveTo(PX / 2, 0); c2.lineTo(PX / 2, PX); c2.stroke(); c2.setLineDash([]);
      rectF(-5.4, -5.4, 5.4, 5.4, '#b9b4a8'); c2.strokeStyle = 'rgba(90,85,75,.6)'; c2.lineWidth = 0.08 * ppm; for (let g = -5.4; g <= 5.4; g += 1.8) { c2.beginPath(); c2.moveTo(PX / 2 + g * ppm, PX / 2 - 5.4 * ppm); c2.lineTo(PX / 2 + g * ppm, PX / 2 + 5.4 * ppm); c2.moveTo(PX / 2 - 5.4 * ppm, PX / 2 + g * ppm); c2.lineTo(PX / 2 + 5.4 * ppm, PX / 2 + g * ppm); c2.stroke(); }
      rectF(-5.4, -5.4, 5.4, -5.0, '#e8c832'); rectF(-5.4, 5.0, 5.4, 5.4, '#e8c832'); rectF(-5.4, -5.4, -5.0, 5.4, '#e8c832'); rectF(5.0, -5.4, 5.4, 5.4, '#e8c832');
    },
    place: () => {
      const G = MAP_GROUPS, R = rnd(311); conB.length = 0; conV.length = 0;
      const lb = [[-9.5, -16.4, 0], [-3.2, -16.4, 0], [3.2, -16.4, 0], [9.5, -16.4, 0]];   // finished blocks stay on the far north edge as backdrop
      putAll(G.blds, lb); G.blds.forEach((o) => { if (!o.mh) conB.push([o.x, o.z]); });
      G.lm.forEach((o, i) => { if (i < 2) { putO(o, [-13.4, 13.4][i], -16.2, 0); conB.push([o.x, o.z]); } else hideO(o); });
      putAll(G.cl4, [[0, -3.1, 0]]);   // the rising frame anchors the pad's north half; the spawn stays clear on the south half
      G.cl3.forEach((o, i) => { const p = [[-8.6, -7.6, 0.5], [-8.6, -3.4, 0.2], [-8.6, 1.0, -0.3], [8.6, -6.2, Math.PI - 0.4], [8.6, -1.6, Math.PI + 0.3], [8.6, 3.2, Math.PI], [-3.4, 8.8, -1.4], [1.4, 8.8, -1.8], [6.0, 8.6, -1.6]][i]; if (p) { putO(o, p[0], p[1], p[2]); conV.push([p[0], p[1]]); } else hideO(o); });
      const pts = []; for (const sg of [-1, 1]) for (let k = 0; k < 20; k++) pts.push([sg * (7.2 + k * 0.02), 0, 0]);
      G.cars.forEach((o, i) => { const row = Math.floor(i / 11), k = i % 11, p = [-13.8 + k * 2.6, row ? 14.0 : -14.0, row ? Math.PI : 0]; if (R() < 0.8) { putO(o, p[0], p[1], p[2]); conV.push([p[0], p[1]]); } else hideO(o); });
      putAll(G.cl1, G.cl1.map((_, i) => [-11.4 + (i % 3) * 1.9, 6.4 + Math.floor(i / 3) * 2.2, 1.57])); putAll(G.cl2, G.cl2.map((_, i) => [11.4 - (i % 3) * 1.9, -8.6 + Math.floor(i / 3) * 2.2, 1.57]));
      for (const o of G.cl1.concat(G.cl2)) if (!o.mh) conB.push([o.x, o.z]);
      putAll(G.poles, []);
      G.misc.forEach((o, i) => putO(o, -12.5 + i * 2.4, 10.6, 0));
      putAll(G.props.slice(0, 6), [[-4.3, -4.3, 0.4], [4.3, -4.3, 2.2], [-4.3, 4.3, 1.1], [4.3, 4.3, 2.9], [0, -4.6, 0.2], [0, 4.6, 1.9]]);   // material boxes on the pad so the opening has small food
      scatter(G.props.slice(6), R, 14.5, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 11.8 && Math.max(Math.abs(x), Math.abs(z)) > 5.9 && !conV.some(([cx, cz]) => Math.abs(x - cx) < 1.3 && Math.abs(z - cz) < 1.9) && !conB.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 2));
    },
  };
  // 7) amusement park: grass grounds, a walk loop around a ground-level coaster circuit, plaza, stall row, south entrance arch
  const amusementMap = {
    id: 'amusement', rb: 12, cl: [5], bad: (x, z) => Math.abs(x) > 15.6 || Math.abs(z) > 15.6,
    inCl: (x, z) => (x > -6.4 && x < 6.6 && z > -7.5 && z < 5.3) || (Math.abs(x - 10) < 1.4 && z > -5.2 && z < 3.2) || Math.hypot(x, z - 14.2) < 2.6,
    paint: () => {
      const H = FS / 2; rectF(-H, -H, H, H, '#8fc86a');
      for (let i = 0; i < 36; i++) { const a = (i * 41 % 100) / 100 * 6.283, rr = 4 + (i * 57 % 100) / 100 * 12; c2.fillStyle = i % 2 ? 'rgba(110,160,80,.28)' : 'rgba(190,230,140,.25)'; c2.beginPath(); c2.arc(PX / 2 + Math.cos(a) * rr * ppm, PX / 2 + Math.sin(a) * rr * ppm, (0.8 + (i % 3) * 0.5) * ppm, 0, 6.2832); c2.fill(); }
      c2.strokeStyle = '#e8d9b0'; c2.lineWidth = 1.3 * ppm; c2.strokeRect(PX / 2 - 7.1 * ppm, PX / 2 - 8.3 * ppm, 14.2 * ppm, 14.8 * ppm);
      rectF(-1.6, 6.6, 1.6, 15.6, '#e8d9b0'); rectF(-8.3, -1.4, -6.9, 3.4, '#e8d9b0'); rectF(6.9, -1.4, 8.3, 3.4, '#e8d9b0');
      c2.fillStyle = '#e8d9b0'; c2.beginPath(); c2.arc(PX / 2, PX / 2 + 8.4 * ppm, 3.4 * ppm, 0, 6.2832); c2.fill();
      rectF(8.8, -5.4, 11.2, 3.4, '#d9c9a8');
    },
    place: () => {
      const G = MAP_GROUPS, R = rnd(707);
      putAll(G.blds, []); putAll(G.cars, []); putAll(G.poles, []); putAll(G.misc, []); putAll(G.cl1, []); putAll(G.cl2, []); G.lm.forEach(hideO);
      G.cl5.forEach((o) => putO(o, o.x, o.z, o.m.rotation.y));   // cl5 keeps the positions assigned at build time
      putAll(G.props.slice(0, 8), [[-3.2, 6.4, 0.4], [3.2, 6.4, 2.2], [-3.2, 11.4, 1.1], [3.2, 11.4, 2.9], [0, 12.6, 0.2], [-5.4, 8.8, 1.7], [5.4, 8.8, 0.9], [0, 5.8, 2.5]]);   // opening food along the entrance walk
      scatter(G.props.slice(8), R, 14.5, (x, z) => !(x > -7.4 && x < 7.4 && z > -8.6 && z < 6.2) && !(Math.abs(x - 10) < 1.9 && z > -6 && z < 4) && Math.hypot(x, z - 8.4) > 4.2 && Math.hypot(x, z - 14.2) > 2.8 && Math.hypot(x, z) > 2.6);
    },
  };
  // 8) forest village: mossy woods, a great-tree clearing north, tent village and campfire south, stone sentinels east/west
  const forestMap = {
    id: 'forest', rb: 12, cl: [6], bad: (x, z) => Math.abs(x) > 15.6 || Math.abs(z) > 15.6,
    inCl: (x, z) => Math.hypot(x, z + 7) < 2.4 || Math.hypot(Math.abs(x) - 10, z + 1.5) < 1.4 || Math.hypot(Math.abs(x) - 12.5, Math.abs(z) - 12.5) < 1.8 || Math.hypot(x, z - 14.6) < 1.6,
    paint: () => {
      const H = FS / 2; rectF(-H, -H, H, H, '#4e7a41');
      for (let i = 0; i < 46; i++) { const a = (i * 43 % 100) / 100 * 6.283, rr = 3 + (i * 59 % 100) / 100 * 13; c2.fillStyle = i % 2 ? 'rgba(38,66,32,.3)' : 'rgba(120,160,88,.22)'; c2.beginPath(); c2.arc(PX / 2 + Math.cos(a) * rr * ppm, PX / 2 + Math.sin(a) * rr * ppm, (0.9 + (i % 3) * 0.5) * ppm, 0, 6.2832); c2.fill(); }
      c2.fillStyle = '#7a6a4e'; c2.beginPath(); c2.arc(PX / 2, PX / 2 + 5.4 * ppm, 4.2 * ppm, 0, 6.2832); c2.fill();
      c2.fillStyle = '#8a7a58'; c2.beginPath(); c2.arc(PX / 2, PX / 2 + 5.4 * ppm, 3.4 * ppm, 0, 6.2832); c2.fill();
      rectF(-1.4, 8.8, 1.4, 15.6, '#8a7a58');
      c2.strokeStyle = 'rgba(230,220,190,.5)'; c2.lineWidth = 0.12 * ppm; c2.beginPath(); c2.arc(PX / 2, PX / 2 + 5.4 * ppm, 4.2 * ppm, 0, 6.2832); c2.stroke();
      c2.fillStyle = '#3c5c33'; c2.beginPath(); c2.arc(PX / 2, PX / 2 - 7 * ppm, 3.0 * ppm, 0, 6.2832); c2.fill();
    },
    place: () => {
      const G = MAP_GROUPS, R = rnd(808);
      putAll(G.blds, []); putAll(G.cars, []); putAll(G.poles, []); putAll(G.misc, []); putAll(G.cl1, []); putAll(G.cl2, []); G.lm.forEach(hideO);
      G.cl6.forEach((o) => putO(o, o.x, o.z, o.m.rotation.y));   // cl6 keeps the positions assigned at build time
      putAll(G.props.slice(0, 6), [[-1.8, 5.2, 0.4], [1.8, 5.4, 2.2], [-3.4, 4.2, 1.1], [3.6, 4.4, 2.9], [0, 7.6, 0.2], [0.8, 12.8, 1.7]]);   // forage near the campfire clearing
      scatter(G.props.slice(6), R, 14.5, (x, z) => Math.hypot(x, z + 7) > 3.2 && Math.hypot(x, z - 5.4) > 4.8 && Math.hypot(Math.abs(x) - 10, z + 1.5) > 2 && Math.hypot(x, z) > 2.6 && Math.hypot(x, z - 14.6) > 2);
    },
  };
  // 9) desert gas station: sand and dunes, an asphalt pad with canopy/pumps/kiosk west, a cross road, cactus-and-rock open desert
  const desertMap = {
    id: 'desert', rb: 12, cl: [7], bad: (x, z) => Math.abs(x) > 15.6 || Math.abs(z) > 15.6,
    inCl: (x, z) => (x > -10.6 && x < -3.4 && z > -5.4 && z < -0.6) || Math.hypot(x + 11, z + 8.5) < 2.4 || Math.hypot(x - 1.5, z - 8.5) < 1.2 || Math.hypot(x + 9.5, z - 6.5) < 1.6 || Math.hypot(x - 12.8, z + 7.8) < 1.6,
    paint: () => {
      const H = FS / 2; rectF(-H, -H, H, H, '#dfb271');
      for (let i = 0; i < 40; i++) { const a = (i * 47 % 100) / 100 * 6.283, rr = 3 + (i * 61 % 100) / 100 * 13; c2.fillStyle = i % 2 ? 'rgba(196,152,92,.3)' : 'rgba(240,205,140,.28)'; c2.beginPath(); c2.arc(PX / 2 + Math.cos(a) * rr * ppm, PX / 2 + Math.sin(a) * rr * ppm, (1 + (i % 3) * 0.6) * ppm, 0, 6.2832); c2.fill(); }
      rectF(-H, -1.8, H, 1.8, '#6f6a63'); rectF(-1.8, -H, 1.8, -5.2, '#6f6a63'); rectF(-1.8, -0.6, 1.8, H, '#6f6a63');
      c2.strokeStyle = 'rgba(255,235,170,.7)'; c2.lineWidth = 0.12 * ppm; c2.setLineDash([0.9 * ppm, 0.8 * ppm]); c2.beginPath(); c2.moveTo(0, PX / 2); c2.lineTo(PX, PX / 2); c2.moveTo(PX / 2, 0); c2.lineTo(PX / 2, PX / 2 - 5.2 * ppm); c2.moveTo(PX / 2, PX / 2 - 0.6 * ppm); c2.lineTo(PX / 2, PX); c2.stroke(); c2.setLineDash([]);
      rectF(-13.4, -8.4, -0.6, 2.6, '#8d8880');
      c2.strokeStyle = 'rgba(255,255,255,.5)'; c2.lineWidth = 0.09 * ppm; c2.strokeRect(PX / 2 - 13.4 * ppm, PX / 2 - 8.4 * ppm, 12.8 * ppm, 11 * ppm);
    },
    place: () => {
      const G = MAP_GROUPS, R = rnd(909);
      putAll(G.blds, []); putAll(G.poles, []); putAll(G.misc, []); putAll(G.cl1, []); putAll(G.cl2, []); G.lm.forEach(hideO);
      G.cl7.forEach((o) => putO(o, o.x, o.z, o.m.rotation.y));
      G.cars.forEach((o, i) => { const lane = i % 4, p = lane < 2 ? [-13 + (i >> 1) * 2.5, lane ? 1.0 : -1.0, lane ? Math.PI : 0] : [lane === 2 ? -1.0 : 1.0, -13 + (i >> 1) * 2.5, lane === 2 ? Math.PI / 2 : -Math.PI / 2]; if (R() < 0.55 && Math.abs(p[0]) < 15 && Math.abs(p[1]) < 15) putO(o, p[0], p[1], p[2]); else hideO(o); });
      putAll(G.props.slice(0, 10), [[2.2, 0.5, 0.4], [-2.2, -0.5, 2.2], [0.6, 2.4, 1.1], [-0.6, -2.4, 2.9], [3.2, 2.8, 0.2], [-3.2, -2.8, 1.7], [-4.4, -6.4, 0.9], [-6.2, -6.8, 2.5], [1.8, -4.6, 1.3], [-1.8, 4.6, 0.5]]);   // opening food rings the road-crossing spawn
      scatter(G.props.slice(10), R, 14.5, (x, z) => !(x > -14 && x < 0 && z > -9 && z < 3) && Math.abs(z) > 2.6 && Math.abs(x) > 2.6 && Math.hypot(x, z) > 2.6);
    },
  };
  const farmMap={id:'farm',rb:12,cl:[8],bad:(x,z)=>Math.abs(x)>15.6||Math.abs(z)>15.6,
    inCl:(x,z)=>(z<-5&&Math.abs(x)>4)||Math.hypot(x,z+13)<2.5,
    paint:()=>{const H=FS/2;rectF(-H,-H,H,H,'#a5b96d');rectF(-15,-12,15,-5,'#ae9372');rectF(-2,-16,2,16,'#d7bd8e');
      for(let row=0;row<5;row++){rectF(2.7,-4.3+row*2,14.1,-2.8+row*2,'#775336');rectF(2.7,-3.75+row*2,14.1,-3.55+row*2,'#4c3926');}
      rectF(-6.8,6.3,6.8,15.5,'#ba9e61');
    },place:()=>{const G=MAP_GROUPS;for(const k of ['blds','poles','cars','misc','cl1','cl2','lm','props'])putAll(G[k],[]);G.cl8.forEach(o=>putO(o,o.x0,o.z0,o.ry0));}
  };
  const snowMap={id:'snow',rb:12,cl:[9],bad:(x,z)=>Math.abs(x)>15.6||Math.abs(z)>15.6,
    inCl:(x,z)=>[[-8,-7],[8,-9],[-10,6],[10,6]].some(([a,b])=>Math.hypot(x-a,z-b)<2.4),
    paint:()=>{const H=FS/2;rectF(-H,-H,H,H,'#dcebf2');rectF(-3,-16,3,16,'#b4cddd');rectF(-16,-3,16,3,'#c2d8e5');for(let i=0;i<32;i++){const x=-16+(i*7%32),z=-16+(i*13%32);c2.fillStyle='rgba(255,255,255,.4)';c2.beginPath();c2.arc(PX/2+x*ppm,PX/2+z*ppm,ppm*(0.5+i%3),0,6.283);c2.fill();}rectF(-14,10,14,15,'#c6d8e1');rectF(-15,-16,15,-11,'#a4c3d8');c2.strokeStyle='#4d7c9a';c2.lineWidth=0.1*ppm;for(let x=-14;x<15;x+=4){c2.beginPath();c2.moveTo(PX/2+x*ppm,PX/2-15.5*ppm);c2.lineTo(PX/2+(x+1)*ppm,PX/2-14.5*ppm);c2.stroke();}},
    place:()=>{const G=MAP_GROUPS;for(const k of ['blds','poles','cars','misc','cl1','cl2','lm','props'])putAll(G[k],[]);G.cl9.forEach(o=>putO(o,o.x0,o.z0,o.ry0));}
  };
  const spaceMap={id:'space',rb:12,cl:[10],bad:(x,z)=>Math.abs(x)>15.6||Math.abs(z)>15.6,
    inCl:(x,z)=>Math.hypot(x,z+11)<2.4||[[-9,-8],[8,-9],[-11,6],[10,8]].some(([a,b])=>Math.hypot(x-a,z-b)<2.2),
    paint:()=>{const H=FS/2;rectF(-H,-H,H,H,'#58636f');for(let i=0;i<35;i++){const x=-16+(i*11%32),z=-16+(i*7%32);c2.strokeStyle='rgba(25,32,44,.35)';c2.lineWidth=0.18*ppm;c2.beginPath();c2.arc(PX/2+x*ppm,PX/2+z*ppm,(0.3+i%4*0.3)*ppm,0,6.283);c2.stroke();}rectF(-3,-16,3,16,'#8994a0');rectF(-16,-3,16,3,'#8994a0');rectF(-6.8,3.2,14.5,14.5,'#687781');c2.strokeStyle='#e1ba5c';c2.lineWidth=0.14*ppm;c2.beginPath();c2.arc(PX/2,PX/2-11*ppm,3.2*ppm,0,6.283);c2.stroke();},
    place:()=>{const G=MAP_GROUPS;for(const k of ['blds','poles','cars','misc','cl1','cl2','lm','props'])putAll(G[k],[]);G.cl10.forEach(o=>putO(o,o.x0,o.z0,o.ry0));}
  };
  const MAPS = { park: parkMap, plaza: plazaMap, lot: lotMap, harbor: harborMap, town: townMap, construction: constructionMap, amusement: amusementMap, forest: forestMap, desert: desertMap, farm: farmMap, snow: snowMap, space: spaceMap };
  const switchMap = (id) => { const nm = MAPS[id] || parkMap; if (nm === MAP && MAP.__on) { MAP.place(); return; } MAP = nm; MAP.__on = true; for (const k in MAPS) if (MAPS[k] !== MAP) MAPS[k].__on = false; c2.setLineDash([]); for (const o of MAP_GROUPS.cl3.concat(MAP_GROUPS.cl4, MAP_GROUPS.cl5, MAP_GROUPS.cl6, MAP_GROUPS.cl7, MAP_GROUPS.cl8, MAP_GROUPS.cl9, MAP_GROUPS.cl10, MAP_GROUPS.cl11, MAP_GROUPS.cl12)) hideO(o); MAP.paint(); ftex.needsUpdate = true; MAP.place(); };
  const liveRoutes = {
    park:[[-8,-8],[8,-8],[8,8],[-8,8]], plaza:[[-7,-7],[7,-7],[7,7],[-7,7]],
    lot:[[-2.6,-13],[2.6,-13],[2.6,13],[-2.6,13]], town:[[-10,-10],[10,-10],[10,10],[-10,10]],
    harbor:[[-13,7],[13,7],[13,3],[-13,3]],construction:[[-11,11],[11,11],[11,7],[-11,7]],
    amusement:[[-7.7,-8],[7.7,-8],[7.7,7],[-7.7,7]],forest:[[-5,2],[5,2],[5,9],[-5,9]],
    desert:[[-12,3.2],[12,3.2],[12,5],[-12,5]],farm:[[-2,-10],[2,-10],[2,12],[-2,12]],
    snow:[[-4,-10],[4,-10],[4,9],[-4,9]],space:[[-3,-7],[3,-7],[3,7],[-3,7]]
  };
  // First-five-map residents share a small walk grid, while each actor retains its own activity clock.
  let lifeGrid=null;
  const buildLifeGrid=(fixtures,lo=-18,n=53)=>{
    const step=.7,boxes=fixtures.filter(o=>!o.route&&o.s>.4&&!['orb','gem','bomb','mag'].includes(o.cat)).map(o=>new THREE.Box3().setFromObject(o.m).expandByScalar(.32));
    const open=new Uint8Array(n*n);for(let z=0;z<n;z++)for(let x=0;x<n;x++){const p=new THREE.Vector3(lo+x*step,.5,lo+z*step);open[z*n+x]=boxes.every(b=>p.x<b.min.x||p.x>b.max.x||p.z<b.min.z||p.z>b.max.z)?1:0;}
    const cell=(x,z,avoid=[],minOrigin=0)=>{const cx=Math.max(0,Math.min(n-1,Math.round((x-lo)/step))),cz=Math.max(0,Math.min(n-1,Math.round((z-lo)/step)));let best=cz*n+cx,dist=Infinity;for(let r=0;r<8;r++){for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const a=cx+dx,b=cz+dz;if(a<0||b<0||a>=n||b>=n||!open[b*n+a]||Math.hypot(lo+a*step,lo+b*step)<minOrigin||avoid.some(p=>Math.hypot(lo+a*step-p[0],lo+b*step-p[1])<.85))continue;const d=dx*dx+dz*dz;if(d<dist){dist=d;best=b*n+a;}}if(dist<Infinity)return best;}return best;};
    const point=k=>[lo+(k%n)*step,lo+Math.floor(k/n)*step];
    const route=(from,to,avoid=[],yielding=false)=>{let start=cell(...from);if(yielding&&avoid.length){let best=Infinity;const cx=start%n,cz=Math.floor(start/n);for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){const x=cx+dx,z=cz+dz,k=z*n+x;if(x<0||z<0||x>=n||z>=n||!open[k])continue;const px=lo+x*step,pz=lo+z*step;if(boxes.some(b=>Math.max(from[0],px)>=b.min.x&&Math.min(from[0],px)<=b.max.x&&Math.max(from[1],pz)>=b.min.z&&Math.min(from[1],pz)<=b.max.z))continue;const vx=px-from[0],vz=pz-from[1],len=vx*vx+vz*vz;if(avoid.some(p=>{const t=len?Math.max(0,Math.min(1,((p[0]-from[0])*vx+(p[1]-from[1])*vz)/len)):0;return Math.hypot(from[0]+t*vx-p[0],from[1]+t*vz-p[1])<.65;}))continue;const score=Math.hypot(vx,vz)+Math.hypot(px-to[0],pz-to[1])*.1;if(score<best){best=score;start=k;}}if(best===Infinity)return null;}const end=cell(...to),cost=new Float32Array(n*n).fill(Infinity),prev=new Int32Array(n*n).fill(-1),closed=new Uint8Array(n*n),todo=[start];cost[start]=0;const ex=end%n,ez=Math.floor(end/n);let found=false;while(todo.length){let bi=0,bs=Infinity;for(let i=0;i<todo.length;i++){const k=todo[i],score=cost[k]+Math.abs(k%n-ex)+Math.abs(Math.floor(k/n)-ez);if(score<bs){bs=score;bi=i;}}const k=todo.splice(bi,1)[0];if(k===end){found=true;break;}if(closed[k])continue;closed[k]=1;const x=k%n,z=Math.floor(k/n);for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=z+dz,j=b*n+a;if(a<0||b<0||a>=n||b>=n||!open[j]||closed[j])continue;const [x0,z0]=point(k),[x1,z1]=point(j);const [ax,az]=point(j);if(j!==start&&avoid.some(p=>Math.hypot(ax-p[0],az-p[1])<.65))continue;if(boxes.some(r=>Math.max(x0,x1)>=r.min.x&&Math.min(x0,x1)<=r.max.x&&Math.max(z0,z1)>=r.min.z&&Math.min(z0,z1)<=r.max.z))continue;const v=cost[k]+1;if(v<cost[j]){cost[j]=v;prev[j]=k;todo.push(j);}}}
      if(!found)return null;const path=[];let k=end;while(k!==start&&k>=0){path.push(point(k));k=prev[k];}path.reverse();path.unshift(point(start));return path;
    };return {route,boxes,point,cell};
  };
  const ensureParcel=o=>{if(!o.parcel){const root=lib.box_A.wrap.clone(true),size=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()),scale=Math.min(.34/size.x,.28/size.y,.27/size.z);root.scale.setScalar(scale);root.position.y=-size.y*scale/2;o.parcel=new THREE.Group();o.parcel.add(root);o.parcel.userData.assetSource='KayKit City Builder Bits 1.0';o.parcel.userData.assetFile='box_A';o.parcel.position.set(0,.54,.30);o.m.add(o.parcel);}o.parcel.visible=false;};
  const configureActivities=(id)=>{
    const enabled=['park','plaza','lot','town','harbor'].includes(id);
    const fixtures=objs.filter(q=>!q.off&&!q.resident&&!q.ext);for(const q of fixtures){q.m.position.set(q.x,q.y||0,q.z);if(q.shape)q.m.scale.set(q.sx,q.sy,q.sx);else q.m.scale.setScalar(q.sc);}lifeGrid=buildLifeGrid(fixtures);
    const occupied=[],destinations=[];
    for(const [i,o]of MAP_GROUPS.actors.entries()){
      o.lifeDetour=null;o.lifeCooldown=0;o.lifeWait=0;o.activity=null;o.useLifeGrid=false;o.lifePath=null;o.activityPhase='walk';o.activityClock=0;o.activityIndex=0;o.localWander=!enabled;
      if(o.route&&o.kind!=='person'){o.useLifeGrid=true;o.lifeStartNode=i%o.route.length;const p=lifeGrid.point(lifeGrid.cell(...o.route[o.lifeStartNode],occupied,2.8));o.x=p[0];o.z=p[1];o.m.position.set(o.x,0,o.z);occupied.push([o.x,o.z]);o.lifeNode=o.lifeStartNode;}
      if(o.kind!=='person')continue;
      ensureParcel(o);
      if(!o.handTools){
        const mat=(c)=>new THREE.MeshStandardMaterial({color:c,roughness:1}),dark=mat(0x354557),paper=mat(0xffedbc),red=mat(0xe1684d),blue=mat(0x5b9daf);o.handTools={};
        const make=(name,parts)=>{const group=new THREE.Group();for(const [w,h,d,x,y,z,m]of parts){const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;group.add(q);}group.visible=false;o.m.add(group);o.handTools[name]=group;};
        make('check',[[.31,.39,.055,0,.77,.31,dark],[.25,.29,.015,0,.76,.345,paper],[.12,.05,.03,0,.96,.35,red],[.16,.02,.02,0,.79,.36,blue],[.16,.02,.02,0,.72,.36,blue]]);
        make('look',[[.13,.13,.25,-.09,.94,.24,dark],[.13,.13,.25,.09,.94,.24,dark],[.1,.07,.1,0,.94,.22,dark],[.1,.1,.025,-.09,.94,.38,blue],[.1,.1,.025,.09,.94,.38,blue]]);
        make('wave',[[.035,.4,.035,-.26,.95,.14,dark],[.32,.24,.05,-.26,1.25,.14,red],[.2,.035,.015,-.26,1.25,.175,paper]]);
      }if(o.peopleAnimation){o.handTools.check.scale.setScalar(.75);o.handTools.check.position.set(0,-.02,.12);}for(const t of Object.values(o.handTools))t.visible=false;
      o.useLifeGrid=true;o.lifeStartNode=i%o.route.length;const initial=lifeGrid.point(lifeGrid.cell(...o.route[o.lifeStartNode],occupied,2.8));o.x=initial[0];o.z=initial[1];o.m.position.set(o.x,0,o.z);occupied.push([o.x,o.z]);o.lifeNode=o.lifeStartNode;
      if(!enabled){
        const start=[o.x,o.z],local=[];
        for(let j=0;j<8;j++){const a=i*2.4+j*Math.PI/4,p=lifeGrid.point(lifeGrid.cell(start[0]+Math.cos(a)*3.5,start[1]+Math.sin(a)*3.5,occupied));const path=lifeGrid.route(start,p);if(path&&path.length>2)local.push(p);if(local.length===2)break;}
        if(local.length){o.route=[start,...local];o.lifeStartNode=1;o.lifeNode=1;}
        const jobs={construction:[/^(frame|tractorShovel|truck)$/, '현장 자재 확인','check'],amusement:[/^(stall|bench)/,'놀이공원 안내','wave'],forest:[/^campfire_stones$/,'모닥불 옆 숲 관찰','look'],desert:[/^(pump|tanker)$/,'급유 설비 점검','check'],farm:[/^(haybale|Well)$/,'수확물 확인','work'],snow:[/^(skiLift|chalet)$/,'스키 준비운동','stretch'],space:[/^solarPanel$/,'태양광 설비 점검','check']};
        const job=jobs[id];if(!job||i%3===2)continue;
        const targets=fixtures.filter(q=>job[0].test(q.name||'')).sort((a,b)=>Math.hypot(a.x-start[0],a.z-start[1])-Math.hypot(b.x-start[0],b.z-start[1]));
        let chosen=null;
        for(const q of targets){const box=new THREE.Box3().setFromObject(q.m),c=box.getCenter(new THREE.Vector3());for(const p of [[c.x,box.max.z+.7],[box.min.x-.7,c.z],[box.max.x+.7,c.z],[c.x,box.min.z-.7]]){const [x,z]=lifeGrid.point(lifeGrid.cell(...p));if(Math.abs(x)>17||Math.abs(z)>17||Math.hypot(x-start[0],z-start[1])>11||destinations.some(p=>Math.hypot(x-p[0],z-p[1])<1.4)||lifeGrid.boxes.some(b=>x>b.min.x&&x<b.max.x&&z>b.min.z&&z<b.max.z))continue;const path=lifeGrid.route(start,[x,z]);if(path&&path.length>2){chosen={q,x,z};break;}}if(chosen)break;}
        if(chosen){const {q,x,z}=chosen;destinations.push([x,z]);o.activity={x,z,face:Math.atan2(q.x-x,q.z-z),label:job[1],pose:job[2],dwell:4+i%4,fixture:q.name,anchor:q};o.route=[start,...local,[x,z]];o.activityNode=o.route.length-1;o.lifeStartNode=o.route.length>2?1:0;o.lifeNode=o.lifeStartNode;}
        continue;
      }
      let targets=[],label='',pose='look';
      if(id==='park'){targets=fixtures.filter(q=>q.name==='bench');label='벤치 옆 스트레칭';pose='stretch';}
      if(id==='plaza'){label='광장 구경';pose=i%2?'wave':'look';}
      if(id==='lot'){targets=fixtures.filter(q=>/^car_/.test(q.name||''));label='차량 확인';pose='check';}
      if(id==='town'){targets=fixtures.filter(q=>/^building_/.test(q.name||''));label='가게 앞 기다리기';pose='look';}
      if(id==='harbor'){targets=fixtures.filter(q=>q.name==='harborDrum');label='화물 확인';pose='work';}
      const q=targets[i%Math.max(1,targets.length)];if(!q&&id!=='plaza')continue;let x,z,face=0;
      if(q){
        const box=new THREE.Box3().setFromObject(q.m),center=box.getCenter(new THREE.Vector3());
        const candidates=[[center.x,box.max.z+.55,Math.PI],[box.min.x-.55,center.z,Math.PI/2],[box.max.x+.55,center.z,-Math.PI/2],[center.x,box.min.z-.55,0]];
        const clear=candidates.filter(([cx,cz])=>Math.abs(cx)<17&&Math.abs(cz)<17&&destinations.every(p=>Math.hypot(cx-p[0],cz-p[1])>1.1)&&fixtures.every(f=>f===q||!new THREE.Box3().setFromObject(f.m).expandByScalar(.27).containsPoint(new THREE.Vector3(cx,.4,cz))));
        if(!clear.length)continue;const c=clear[i%clear.length];[x,z,face]=c;
      }else{const angle=i*Math.PI/9;x=Math.sin(angle)*4.5;z=Math.cos(angle)*4.5;face=Math.atan2(-x,-z);}
      // Only a third of residents do a long activity, the rest pause briefly so paths stay populated.
      [x,z]=lifeGrid.point(lifeGrid.cell(x,z));if(q)face=Math.atan2(q.x-x,q.z-z);
      destinations.push([x,z]);o.activity={x,z,face,label,pose,dwell:i%3===0?5+i%4:1.8+i%3,fixture:q?.name||'plaza',anchor:q||null};
      o.activityIndex=i%2;o.activityClock=(i%6)*.8;
      // A local errand circuit avoids sending every resident through the same four map corners.
      const local=[];for(let j=0;j<2;j++){const angle=i*2.4+j*2.1,radius=3+j;local.push(lifeGrid.point(lifeGrid.cell(Math.max(-16,Math.min(16,x+Math.cos(angle)*radius)),Math.max(-16,Math.min(16,z+Math.sin(angle)*radius)),destinations.concat(local))));}
      o.route=[...local,[x,z]];o.activityNode=2;
      o.routeT=0;o.lifeStartNode=i%2;const start=lifeGrid.point(lifeGrid.cell(...o.route[o.lifeStartNode],occupied.filter(p=>p[0]!==o.x||p[1]!==o.z),2.8));o.route[o.lifeStartNode]=start;o.x=start[0];o.z=start[1];o.m.position.set(o.x,0,o.z);occupied[occupied.length-1]=[o.x,o.z];o.lifeNode=o.lifeStartNode;
    }
  };
  const configureLife=(id)=>{const route=liveRoutes[id]||liveRoutes.park;for(const [i,o] of MAP_GROUPS.actors.entries()){const human=o.kind==='person',allow=human||(id==='farm'&&o.kind!=='dog')||(['park','forest','snow'].includes(id)&&o.kind==='dog');o.mh=!allow;o.route=allow?(human?route:id==='farm'?[[3,6],[12,6],[12,13],[3,13]]:[[-9,-5],[-4,-5],[-4,7],[-9,7]]):null;o.routeT=i*2.1;if(human){const lane=i%3-1;o.route=route.map(([x,z])=>[x+lane*0.45,z+lane*0.3]);}const p=o.route?o.route[i%o.route.length]:route[0];o.x=p[0];o.z=p[1];o.m.position.set(o.x,0,o.z);}
    for(const [i,o]of MAP_GROUPS.cars.entries()){o.route=null;if(o.mh)continue;if(id==='park')o.route=[[-12,-12],[12,-12],[12,12],[-12,12]];else if(id==='town')o.route=[[-13,-13],[13,-13],[13,13],[-13,13]];else if(id==='desert')o.route=[[-14,0.8],[14,0.8],[14,-0.8],[-14,-0.8]];if(o.route){o.routeT=i*3.7;o.walkSpeed=1.4+(i%4)*0.25;}}
  };
  // Outer workers use their own map-sized grid. Their old four-point loops crossed
  // the voxel facilities that were scattered around the same destinations.
  const configureDistrictWorkers=()=>{
    for(const o of MAP_GROUPS.extensions)if(o.route){o.useLifeGrid=false;o.walkGrid=null;}
    if(!OUTER_IDS.includes(MAP.id))return;
    const fixtures=objs.filter(o=>!o.off&&!o.route&&o.fixed);
    for(const o of fixtures){o.m.position.set(o.x,o.y||0,o.z);if(o.shape)o.m.scale.set(o.sx,o.sy,o.sx);else o.m.scale.setScalar(o.sc);}
    const lim=g.mapLimit,grid=buildLifeGrid(fixtures,-lim,Math.floor(2*lim/.7)+1);
    for(const [i,o]of MAP_GROUPS.extensions.filter(o=>!o.off&&o.route).entries()){
      o.districtRoute||=o.route.map(p=>[...p]);const points=o.districtRoute.map(p=>grid.point(grid.cell(...p))),start=points[0];o.route=[start,...points.slice(1).filter(p=>{const path=grid.route(start,p);return path&&path.length>1;})];if(!o.route.some(p=>Math.hypot(p[0]-start[0],p[1]-start[1])>.7)){let found=false;for(let ring=1;!found&&ring<=12;ring++)for(let k=0;k<16;k++){const a=k/16*Math.PI*2,p=grid.point(grid.cell(start[0]+Math.cos(a)*ring*.7,start[1]+Math.sin(a)*ring*.7)),path=grid.route(start,p);if(path&&path.length>2&&Math.hypot(p[0]-start[0],p[1]-start[1])>.7){o.route=[start,p];found=true;break;}}}
      if(o.route.length===1){let found=false;for(let ring=1;!found&&ring<=10;ring++)for(let k=0;k<16;k++){const a=k/16*Math.PI*2,p=grid.point(grid.cell(start[0]+Math.cos(a)*ring*.7,start[1]+Math.sin(a)*ring*.7));for(const [dx,dz]of [[1.4,0],[-1.4,0],[0,1.4],[0,-1.4]]){const q=grid.point(grid.cell(p[0]+dx,p[1]+dz)),path=grid.route(p,q);if(path&&path.length>=3&&Math.hypot(q[0]-p[0],q[1]-p[1])>1){o.route=[p,q];found=true;break;}}if(found)break;}}
      o.useLifeGrid=true;o.walkGrid=grid;o.lifeStartNode=o.route.length>1?1:0;o.lifeNode=o.lifeStartNode;o.lifePath=null;o.lifeCooldown=0;o.lifeWait=0;o.lifeDetour=null;o.activity=null;o.activityPhase='walk';
      [o.x,o.z]=o.route[0];o.m.position.set(o.x,o.y||0,o.z);
      ensureParcel(o);const point=o.route.at(-1),site=districtPlan(MAP.id)[i];o.activityNode=o.route.length-1;o.activity={x:point[0],z:point[1],face:Math.atan2(site.x-point[0],site.z-point[1]),pose:'work',label:site.label,dwell:3+i,anchor:null};
    }
  };
  const animateActivity=(o,dt)=>{
    const a=o.activity;o.activityClock+=dt;const t=o.activityClock;
    o.m.rotation.y=a.face;
    if(o.handTools)for(const [pose,tool]of Object.entries(o.handTools))tool.visible=pose===a.pose;
    if(o.legs)for(const limb of o.legs){limb.rotation.x=0;limb.rotation.z=0;if(limb.userData.rest)limb.position.copy(limb.userData.rest);}
    if(o.legs?.length>=4){const [legL,armL,legR,armR]=o.legs;
      if(a.pose==='check'){armL.position.set(-.19,.72,.16);armR.position.set(.19,.72,.16);}
      if(a.pose==='wave'){armL.position.set(-.25,.92,.14);}
      if(a.pose==='look'){armL.position.set(-.16,.91,.14);armR.position.set(.16,.91,.14);}
      if(a.pose==='stretch'){armL.rotation.z=-.9-Math.sin(t*2)*.2;armR.rotation.z=.9+Math.sin(t*2)*.2;}
      else if(a.pose==='wave'){armR.rotation.x=-2.1+Math.sin(t*5)*.3;}
      else if(a.pose==='check'||a.pose==='work'){armL.rotation.x=-1+Math.sin(t*4)*.18;armR.rotation.x=-1-Math.sin(t*4)*.18;}
      else{armL.rotation.x=-1.65;armR.rotation.x=-1.65;}
    }
    if(o.parcel)o.parcel.visible=a.pose==='work'&&t<a.dwell*.7;
  };
  const advanceLife=(o,dt)=>{
    if(!o.route||o.st!==0||o.off)return;
    if(o.activityPhase!=='act'&&o.handTools)for(const t of Object.values(o.handTools))t.visible=false;
    const near=Math.hypot(o.m.position.x-g.px,o.m.position.z-g.pz)<g.R*2&&o.s<=g.R*0.45;if(near)return;
    if(o.useLifeGrid){
      const a=o.activity,P=o.route;if(o.lifeCooldown>0){o.lifeCooldown-=dt;return;}
      if(o.activityPhase==='act'){
        if(a.anchor&&(a.anchor.st!==0||a.anchor.off)){o.activityPhase='walk';o.activityClock=0;o.lifePath=null;o.lifeNode=(o.lifeNode+1)%P.length;if(o.parcel)o.parcel.visible=false;if(o.handTools)for(const t of Object.values(o.handTools))t.visible=false;return;}
        animateActivity(o,dt);
        if(o.activityClock>=a.dwell){o.activityPhase='walk';o.activityClock=0;o.lifePath=null;o.lifeNode=(o.lifeNode+1)%P.length;if(o.parcel)o.parcel.visible=false;if(o.handTools)for(const t of Object.values(o.handTools))t.visible=false;}
        return;
      }
      if(!o.lifePath)o.lifePath=(o.walkGrid||lifeGrid).route([o.m.position.x,o.m.position.z],P[o.lifeNode??0],o.lifeDetour||[],o.localWander);o.lifeDetour=null;if(!o.lifePath){o.lifeNode=(o.lifeNode+1)%P.length;o.lifeCooldown=1;return;}const target=o.lifePath[0],dx=target[0]-o.m.position.x,dz=target[1]-o.m.position.z,d=Math.hypot(dx,dz),step=o.walkSpeed*dt;
      if(d<=Math.max(.03,step)&&!MAP_GROUPS.actors.some(q=>q!==o&&!q.off&&q.st===0&&Math.hypot(target[0]-q.m.position.x,target[1]-q.m.position.z)<.65)){o.m.position.x=target[0];o.m.position.z=target[1];o.lifePath.shift();if(o.lifePath.length)return;o.lifePath=null;if(a&&(o.lifeNode??0)===o.activityNode&&(!a.anchor||a.anchor.st===0&&!a.anchor.off)){o.activityPhase='act';o.activityClock=0;animateActivity(o,0);}else o.lifeNode=((o.lifeNode??0)+1)%P.length;}
      else{const nx=o.m.position.x+dx/(d||1)*step,nz=o.m.position.z+dz/(d||1)*step;if(MAP_GROUPS.actors.some(q=>q!==o&&!q.off&&q.st===0&&Math.hypot(nx-q.m.position.x,nz-q.m.position.z)<.65)){o.lifeWait+=dt;if(o.lifeWait>.8){o.lifeDetour=MAP_GROUPS.actors.filter(q=>q!==o&&!q.off&&q.st===0&&Math.hypot(q.m.position.x-o.m.position.x,q.m.position.z-o.m.position.z)<4).map(q=>[q.m.position.x,q.m.position.z]);o.lifePath=null;o.lifeWait=0;if(o.localWander){o.lifeNode=((o.lifeNode??0)+1)%P.length;o.lifeCooldown=.2;}}return;}o.lifeWait=0;o.m.position.x+=dx/(d||1)*Math.min(step,d);o.m.position.z+=dz/(d||1)*Math.min(step,d);o.m.rotation.y=Math.atan2(dx,dz);o.routeT+=step;if(o.legs)for(const limb of o.legs){limb.rotation.z=0;if(limb.userData.rest)limb.position.copy(limb.userData.rest);}if(o.legs)for(let j=0;j<o.legs.length;j++)o.legs[j].rotation.x=Math.sin(o.routeT*6+o.phase+j%2*Math.PI)*.35;}
      return;
    }
    o.routeT+=dt*o.walkSpeed;const P=o.route;let total=0;for(let i=0;i<P.length;i++)total+=Math.hypot(P[(i+1)%P.length][0]-P[i][0],P[(i+1)%P.length][1]-P[i][1]);let d=o.routeT%total;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d>len){d-=len;continue;}o.m.position.x=a[0]+(b[0]-a[0])*d/len;o.m.position.z=a[1]+(b[1]-a[1])*d/len;o.m.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1]);break;}if(o.legs)for(let j=0;j<o.legs.length;j++)o.legs[j].rotation.x=Math.sin(o.routeT*6+o.phase+j%2*Math.PI)*.35;
  };
  MAP = parkMap; g_switchMap = switchMap;
  // spike bombs: dark red spiky balls with a red floor ring; swallowing one shrinks the hole by 12% (own PRNG, layout unchanged)
  { const rb = rnd(4242); const bg = new THREE.IcosahedronGeometry(1, 0); const rg = new THREE.RingGeometry(1.5, 2.0, 32).rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      let x, z, c, ok; do { x = (rb() - 0.5) * 2 * 14; z = (rb() - 0.5) * 2 * 14; c = Math.max(Math.abs(x), Math.abs(z)); ok = !(MAP.bad(x, z, c) || Math.hypot(x, z) < 4.5 || inCl(x, z)) && objs.every((q) => q.cat !== 'orb' || Math.hypot(q.x - x, q.z - z) > 2.2); } while (!ok);
      const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x7a0f14, wireframe: false })); const spk = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xff2a2a, wireframe: true })); spk.scale.setScalar(1.18); m.add(spk);
      const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.8, depthWrite: false })); ring.position.y = -0.42; m.add(ring);
      const sc = 0.4; m.scale.setScalar(sc); m.position.set(x, 0.42, z); el.arena.group.add(m);
      let pat = null; if (i < 2) { const r2 = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.65, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc400, transparent: true, opacity: 0.9, depthWrite: false })); r2.position.y = -0.42; m.add(r2); pat = { a: 3, w: 0.9, ph: i * 2.1, vx: i, vz: 1 - i }; }
      objs.push({ name: 'bomb', cat: 'bomb', m, s: sc, h: sc * 2, vh: sc, sc, fixed: false, st: 0, t: 0, x, z, tier: 0, y: 0.42, pat });
    } }
  // falling bombs (timed hazard): a small red ring grows for ~2 s at a spot near the hole, then a bomb stays for ~10 s and vanishes; own PRNG at run time
  { const bg = new THREE.IcosahedronGeometry(1, 0); const rg = new THREE.RingGeometry(1.5, 2.0, 32).rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x7a0f14 })); const spk = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xff2a2a, wireframe: true })); spk.scale.setScalar(1.18); m.add(spk);
      const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.8, depthWrite: false })); ring.position.y = -0.42; m.add(ring);
      const r3 = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.65, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })); r3.position.y = -0.42; m.add(r3);
      const sc = 0.4; m.scale.setScalar(sc); m.position.set(0, 0.42, 0); m.visible = false; el.arena.group.add(m);
      objs.push({ name: 'bomb', cat: 'bomb', m, s: sc, h: sc * 2, vh: sc, sc, fixed: false, st: 2, t: 0, x: 0, z: 0, tier: 0, y: 0.42, rain: true, life: 0 });
    } }
  // purple gems: smooth octahedron with a violet floor ring; swallowing one gives +250 score (own PRNG; positions are set by g.relayout)
  { const gg = new THREE.OctahedronGeometry(1, 0); const rg = new THREE.RingGeometry(1.4, 1.8, 6).rotateX(-Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: 0xb06bff })); m.scale.y = 1.5;
      const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xd9b3ff, transparent: true, opacity: 0.85, depthWrite: false })); ring.position.y = -0.5; ring.scale.y = 1 / 1.5; m.add(ring);
      const sc = 0.3; m.scale.set(sc, sc * 1.5, sc); m.position.set(0, 0.5, 0); el.arena.group.add(m);
      objs.push({ name: 'gem', cat: 'gem', m, s: sc, h: sc * 2, vh: sc, sc, fixed: false, st: 0, t: 0, x: 0, z: 0, tier: 0, y: 0.5, gem: true });
    } }
  // magnets: cyan floating ring with a cyan floor ring; swallowing one pulls small objects (not bombs) toward the hole for 6 s
  { const tg = new THREE.TorusGeometry(1, 0.32, 8, 20); const rg = new THREE.RingGeometry(1.4, 1.75, 24).rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0x34e1ff })); m.rotation.x = Math.PI / 2;
      const hold = new THREE.Group(); hold.add(m);
      const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0x9af0ff, transparent: true, opacity: 0.85, depthWrite: false })); ring.position.y = -0.5; hold.add(ring);
      const sc = 0.3; hold.scale.setScalar(sc); hold.position.set(0, 0.5, 0); el.arena.group.add(hold);
      objs.push({ name: 'mag', cat: 'mag', m: hold, s: sc, h: sc * 2, vh: sc, sc, fixed: false, st: 0, t: 0, x: 0, z: 0, tier: 0, y: 0.5 });
    } }
  // ---- magic circle (prototype): base is the dark hole; detail layers fade in as the hole grows ----
  const mkTex = (RL, draw) => { const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.translate(n / 2, n / 2); const u = n / 2 / RL; draw(x, u); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const layer = (RL, tex, y, add = true) => { const m = new THREE.Mesh(new THREE.CircleGeometry(RL, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.position.y = y; hole.add(m); return m; };
  const CY = '#8fe6ff', VI = '#b49cff';
  const circ = (x, u, r, w, col, dash) => { x.beginPath(); x.arc(0, 0, r * u, 0, 7); x.lineWidth = w * u; x.strokeStyle = col; x.setLineDash(dash ? dash.map((d) => d * u) : []); x.stroke(); x.setLineDash([]); };
  // base: dark pit with a faint lip; always on
  const pit = layer(1, mkTex(1, (x, u) => { const gr = x.createRadialGradient(0, 0, 0, 0, 0, u); gr.addColorStop(0, '#000'); gr.addColorStop(0.7, '#04060c'); gr.addColorStop(1, '#141b2c'); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, u, 0, 7); x.fill(); }), 0.02, false);
  // L1: thin ring + ticks (always)
  const L1 = layer(1.2, mkTex(1.2, (x, u) => { circ(x, u, 0.985, 0.035, CY); circ(x, u, 1.08, 0.012, CY); x.strokeStyle = CY; x.lineWidth = 0.018 * u; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r0 = 1.08, r1 = i % 3 === 0 ? 1.17 : 1.12; x.beginPath(); x.moveTo(Math.cos(a) * r0 * u, Math.sin(a) * r0 * u); x.lineTo(Math.cos(a) * r1 * u, Math.sin(a) * r1 * u); x.stroke(); } }), 0.03);
  // L2: rune ring (opens at medium size)
  const L2 = layer(1.8, mkTex(1.8, (x, u) => { circ(x, u, 1.32, 0.02, VI); circ(x, u, 1.62, 0.02, VI); x.strokeStyle = CY; x.fillStyle = CY; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; x.save(); x.rotate(a); x.translate(1.47 * u, 0); x.lineWidth = 0.025 * u; const k = i % 4; x.beginPath(); if (k === 0) { x.moveTo(-0.07 * u, -0.1 * u); x.lineTo(0.07 * u, 0); x.lineTo(-0.07 * u, 0.1 * u); x.closePath(); } else if (k === 1) { x.moveTo(0, -0.11 * u); x.lineTo(0, 0.11 * u); x.moveTo(-0.07 * u, 0); x.lineTo(0.07 * u, 0); } else if (k === 2) { x.arc(0, 0, 0.06 * u, 0, 7); } else { x.moveTo(-0.07 * u, -0.1 * u); x.lineTo(0.07 * u, 0.1 * u); x.moveTo(0.07 * u, -0.1 * u); x.lineTo(-0.07 * u, 0.1 * u); } x.stroke(); x.restore(); } }), 0.034);
  // L3: star + inner circles + spiral arms (large)
  const L3 = layer(1, mkTex(1, (x, u) => { x.strokeStyle = VI; x.lineWidth = 0.02 * u; for (const off of [-Math.PI / 2, Math.PI / 2]) { x.beginPath(); for (let i = 0; i < 3; i++) { const a = off + i * Math.PI * 2 / 3; const px = Math.cos(a) * 0.86 * u, py = Math.sin(a) * 0.86 * u; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.stroke(); } circ(x, u, 0.5, 0.015, VI); for (let a = 0; a < 4; a++) { x.beginPath(); for (let t = 0.1; t <= 1; t += 0.02) { const ang = a * Math.PI / 2 + t * 3.6, rr = t * 0.82 * u; const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr; t === 0.1 ? x.moveTo(px, py) : x.lineTo(px, py); } x.strokeStyle = 'rgba(160,225,255,0.55)'; x.lineWidth = 0.03 * u; x.lineCap = 'round'; x.stroke(); } }), 0.036);
  // L4: outer dashed ring + glow (largest)
  const L4 = layer(1.8, mkTex(1.8, (x, u) => { const gr = x.createRadialGradient(0, 0, 1.0 * u, 0, 0, 1.8 * u); gr.addColorStop(0, 'rgba(120,150,255,0)'); gr.addColorStop(0.3, 'rgba(120,150,255,0.26)'); gr.addColorStop(1, 'rgba(120,150,255,0)'); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 1.8 * u, 0, 7); x.fill(); circ(x, u, 1.74, 0.025, CY, [0.25, 0.12]); }), 0.032);
  const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // inward particles
  const NP = 90, pa = new Float32Array(NP), pr = new Float32Array(NP), ppos = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) { pa[i] = r() * 6.283; pr[i] = r(); }
  const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const pts = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: 0xbfeaff, size: 0.12, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; el.arena.group.add(pts);
  // repo ground sigil (elements-ko fx.sigils, arcane): reveals and grows with the hole
  const SG = el.fx.sigils.acquire({ style: 'arcane', radius: 1.2, intensity: 2.6, reveal: 0.3, color: new THREE.Color('#8fe6ff') });
  g_spin = (dt, R) => {
    if (SG) { SG.pos.set(g.px, 0.015, g.pz); SG.radius = R * 1.4; SG.reveal = 0.3 + 0.7 * sstep(0.9, 3.2, R); SG.intensity = 2.2 + 0.8 * sstep(1.5, 3.5, R); SG.rotation += dt * 0.25; }
    L1.rotation.y += dt * 0.5; L2.rotation.y -= dt * 0.35; L3.rotation.y -= dt * 0.9; L4.rotation.y += dt * 0.2;
    L2.material.opacity = 0.8 * sstep(1.0, 1.3, R) * (1 - sstep(1.4, 2.0, R)); L2.visible = L2.material.opacity > 0.01;
    L3.visible = false;
    L4.visible = false;
    const cnt = Math.round(10 + sstep(0.9, 4.2, R) * 80); pgeo.setDrawRange(0, cnt);
    const spd = 0.5 + 0.12 * R;
    for (let i = 0; i < NP; i++) { pr[i] -= dt * spd * (0.4 + 0.6 * pa[i] % 1); pa[i] += dt * (1.5 + 2 * (1 - pr[i])); if (pr[i] <= 0.05) { pr[i] = 1; pa[i] = r() * 6.283; } const rr = R * (0.2 + 1.5 * pr[i]); ppos[i * 3] = g.px + Math.cos(pa[i]) * rr; ppos[i * 3 + 1] = 0.08 + pr[i] * 0.25; ppos[i * 3 + 2] = g.pz + Math.sin(pa[i]) * rr; }
    pgeo.attributes.position.needsUpdate = true;
  };

  const wind = 'wind';
  const g = { px: 0, pz: 0, R: 0.9, eaten: 0, inX: 0, inY: 0, keys: new Set(), auto: false, cyc: null, yaw: Math.PI / 4, pitch: 0.95, dist: 26, mode: 'cyclone', state: 'play', time: opts.time || 90, goal: opts.goal || 4.0, k: opts.k || 0.16, score: 0, combo: 0, comboT: 0, vx: 0, vz: 0, pop: 0 };
  const sizeFor = (R) => 0.26 + 0.17 * R;   // funnel height 7 * size: low column, grows with the hole
  el.setParam(wind, 'size', sizeFor(g.R)); el.setParam(wind, 'duration', 8); el.setParam(wind, 'strength', 1.8); el.setParam(wind, 'dust', 2.2); el.setParam(wind, 'debris', 1.5); el.setParam(wind, 'air', '#ffffff');
  const follow = new THREE.Vector3(), cast0 = new THREE.Vector3();
  const spawn = () => {
    if (g.cyc && g.cyc.alive) el.casts.enter(g.cyc, 'done');
    follow.set(g.px, 0, g.pz); cast0.set(g.px, 1.4, g.pz + 0.01);
    const c = el.casts.cast(el.spellsEntry ?? el.entryOf('Cyclone').spell, follow, { form: 'Cyclone', from: cast0 });
    c.follow = follow; c.durations.linger = 1e9; g.cyc = c;
  };
  onProgress?.(0.9);
  await el.warmSpell(el.entryOf('Cyclone').spell);
  onProgress?.(1);
  if (!(opts.nocyc)) spawn();

  const dir = new THREE.Vector3();
  const place = () => {
    const cp = new THREE.Vector3(g.px + Math.sin(g.yaw) * Math.cos(g.pitch) * g.dist, Math.sin(g.pitch) * g.dist, g.pz + Math.cos(g.yaw) * Math.cos(g.pitch) * g.dist);
    camera.position.copy(cp); camera.lookAt(g.px, 0, g.pz);
    // Keep the player and nearby working residents visible without moving scenery.
    const eyeTarget=new THREE.Vector3(g.px,.12,g.pz),sightTargets=[eyeTarget];
    for(const o of objs)if(o.ext&&o.route&&!o.off&&o.st===0&&o.activityPhase==='act'&&Math.hypot(o.m.position.x-g.px,o.m.position.z-g.pz)<=7)sightTargets.push(new THREE.Vector3(o.m.position.x,.65,o.m.position.z));
    const sightRays=sightTargets.map(target=>({ray:new THREE.Ray(cp.clone(),target.clone().sub(cp).normalize()),distance:cp.distanceTo(target)})),hit=new THREE.Vector3();
    for(const o of objs){
      if(!o.ext||o.route)continue;
      let blocked=false,workerBlocked=false;
      if(!o.off&&o.st===0&&o.m.visible&&o.h>.7){const box=o.sightBox||(o.sightBox=new THREE.Box3().setFromObject(o.m).expandByScalar(.25));for(const [i,{ray,distance}]of sightRays.entries())if(ray.intersectBox(box,hit)&&cp.distanceTo(hit)<distance-.1){blocked=true;if(i>0)workerBlocked=true;}}
      if(blocked&&!o.occlusionMats){o.occlusionMats=[];o.m.traverse(q=>{if(!q.isMesh)return;const arr=Array.isArray(q.material)?q.material:[q.material];const copy=arr.map(m=>{const c=m.clone();o.occlusionMats.push({m:c,opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite});return c;});q.material=Array.isArray(q.material)?copy:copy[0];});}
      const fade=workerBlocked?.06:.2;if(o.occlusionMats&&(o.occluded!==blocked||o.occlusionFade!==fade)){for(const a of o.occlusionMats){a.m.opacity=blocked?fade:a.opacity;a.m.transparent=blocked||a.transparent;a.m.depthWrite=blocked?false:a.depthWrite;a.m.needsUpdate=true;}}
      o.occluded=blocked;o.occlusionFade=fade;
    }
  };
  place(); // Reading/start overlays pause physics before its first frame.

  // One clock for physics and timer: a visible frame counts its real elapsed time up to ACTIVE_CAP seconds; hidden/resumed frames and longer gaps (device suspend) count as paused.
  const ACTIVE_CAP = 10;
  let last = performance.now(), acc = 0, ft = [], hidden = false;
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); hidden = true; } });
  // Mesh flags, not gameplay tiers: imported people/props can cast at any tier.
  const castsShadow = (root) => { let casts = false; root.traverse(q => { if (q.isMesh && q.castShadow) casts = true; }); return casts; };
  const step = (dt, real = dt) => {
    if(g.paused)return;
    if (g.state === 'play') { g.time -= real; g.elapsed = (g.elapsed || 0) + real; g.comboT -= real; if (g.R >= g.goal || (g.objv && (g.objv.k === 'eat' ? g.eaten : g.objv.k === 'score' ? g.score : (g.gems || 0)) >= g.objv.t)) { g.state = 'win'; g.auto = false; } else if (g.time <= 0) { g.time = 0; g.state = 'lose'; g.auto = false; } }
    const frozen = g.state !== 'play';
    // input in screen space: up = away from the camera
    let sx = g.inX, sy = g.inY; const k = g.keys;
    if (k.has('ArrowLeft') || k.has('a')) sx -= 1; if (k.has('ArrowRight') || k.has('d')) sx += 1; if (k.has('ArrowUp') || k.has('w')) sy -= 1; if (k.has('ArrowDown') || k.has('s')) sy += 1;
    if (g.auto) { let best = null, bd = 1e9; for (const o of objs) if (o.st === 0 && o.s <= g.R * 0.45) { const d = Math.hypot(o.m.position.x - g.px, o.m.position.z - g.pz); if (d < bd) { bd = d; best = o; } } if (best) { const dx = best.m.position.x - g.px, dz = best.m.position.z - g.pz; const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw), rx = Math.cos(g.yaw), rz = -Math.sin(g.yaw); sx = dx * rx + dz * rz; sy = -(dx * fx + dz * fz); } }
    if (frozen) { sx = 0; sy = 0; }
    const m = Math.hypot(sx, sy); if (m > 1) { sx /= m; sy /= m; }
    let tvx = 0, tvz = 0;
    if (m > 0.02) { const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw), rx = Math.cos(g.yaw), rz = -Math.sin(g.yaw); const sp = (5 + g.R * 1.6) * (g.speedMul || 1); const wx = rx * sx + fx * -sy, wz = rz * sx + fz * -sy; const wl = Math.hypot(wx, wz) || 1; tvx = wx / wl * sp * Math.min(1, m); tvz = wz / wl * sp * Math.min(1, m); }
    const kv = Math.min(1, dt * 9); g.vx += (tvx - g.vx) * kv; g.vz += (tvz - g.vz) * kv; g.px += g.vx * dt; g.pz += g.vz * dt;
    g.px = Math.max(-(g.mapLimit||LIM), Math.min(g.mapLimit||LIM, g.px)); g.pz = Math.max(-(g.mapLimit||LIM), Math.min(g.mapLimit||LIM, g.pz));
    if(!frozen)for(const d of g.exploration||[])if(!d.found&&Math.hypot(g.px-d.x,g.pz-d.z)<5.5){d.found=true;(g.discoveries||=[]).push(d.label);}
    grid.position.set(Math.round(g.px / 2) * 2, 0.01, Math.round(g.pz / 2) * 2);
    follow.set(g.px, 0, g.pz);
    g_spin && g_spin(dt, g.R); hole.position.set(g.px, 0, g.pz); g.pop = Math.max(0, g.pop - dt * 4); g.orbFlash = Math.max(0, (g.orbFlash || 0) - dt); if (!frozen) g.magnet = Math.max(0, (g.magnet || 0) - real); if (!frozen && (g.elapsed || 0) > 8) { g.rainT = (g.rainT || 0) + real; if (g.rainT > 20) { const o = objs.find((q) => q.rain && q.st === 2 && !q.off); if (o) { let landing=null;for(let tries=0;tries<32;tries++){const a=Math.random()*Math.PI*2,dd=4+Math.random()*3,x=Math.max(-MAP.rb,Math.min(MAP.rb,g.px+Math.cos(a)*dd)),z=Math.max(-MAP.rb,Math.min(MAP.rb,g.pz+Math.sin(a)*dd));if(Math.hypot(x-g.px,z-g.pz)<3.5||MAP.bad(x,z,Math.max(Math.abs(x),Math.abs(z)))||(g.pickupBounds||[]).some(b=>x>b.min.x&&x<b.max.x&&z>b.min.z&&z<b.max.z)||objs.some(q=>q!==o&&!q.off&&[0,3].includes(q.st)&&['orb','gem','mag','bomb'].includes(q.cat)&&(q.pat?Math.hypot(Math.max(Math.min(q.m.position.x,q.x-q.pat.a*q.pat.vx)-x,0,x-Math.max(q.m.position.x,q.x+q.pat.a*q.pat.vx)),Math.max(Math.min(q.m.position.z,q.z-q.pat.a*q.pat.vz)-z,0,z-Math.max(q.m.position.z,q.z+q.pat.a*q.pat.vz)))<2.2:Math.hypot(q.m.position.x-x,q.m.position.z-z)<1.8)))continue;landing=[x,z];break;}if(landing){g.rainT=0;g.rainN=(g.rainN||0)+1;[o.x,o.z]=landing;o.m.position.set(o.x,o.y,o.z);o.m.scale.setScalar(o.sc*.55);o.m.visible=true;o.st=3;o.life=2;}else g.rainT=19.5; } } } hole.scale.setScalar(g.R * (1 + 0.14 * g.pop));
    // Coalesce swallowed/expired object shadow changes until the next render.
    let shadowChanged = false;
    // objects
    for (const o of objs) {
      if (frozen) continue;   // after win/lose the field is frozen: no more eating, so the recorded run matches the end moment
      if (o.st === 1) { o.t += dt / 0.45; const u = Math.min(1, o.t); const sc = 1 - u; o.m.position.x += (g.px - o.m.position.x) * 0.2; o.m.position.z += (g.pz - o.m.position.z) * 0.2; if (o.shape) o.m.scale.set(o.sx * sc, o.sy * sc, o.sx * sc); else o.m.scale.setScalar(o.sc * sc); if (u >= 1) { o.st = 2; o.m.visible = false; shadowChanged ||= castsShadow(o.m); const R0 = g.R; g.R = Math.sqrt(g.R * g.R + g.k * (g.growMul || 1) * o.s * o.vh * o.s * 4 / (1 + g.R * 0.15)); g.eaten++; if (o.cat === 'orb') { g.time += 5; g.orbs = (g.orbs || 0) + 1; g.orbFlash = 1.2; g.flashText = '+5초 시간 구슬!'; g.flashKind = 'orb'; } else if (o.cat === 'mag') { g.mags = (g.mags || 0) + 1; g.magnet = 6; g.orbFlash = 1.2; g.flashText = '자석! 6초 동안 끌어당겨요'; g.flashKind = 'mag'; } else if (o.cat === 'gem') { g.gems = (g.gems || 0) + 1; g.score += Math.round(250 * (g.scoreMul || 1)); g.orbFlash = 1.2; g.flashText = '보석! +' + Math.round(250 * (g.scoreMul || 1)) + '점'; g.flashKind = 'gem'; } else if (o.cat === 'bomb') { g.R = Math.min(R0, Math.max(Math.min(g.R, 0.9), g.R * 0.88)); g.bombs = (g.bombs || 0) + 1; g.combo = 0; g.comboT = 0; g.orbFlash = 1.4; g.flashText = '가시 폭탄! 구멍이 줄었어요'; g.flashKind = 'bomb'; el.setParam(wind, 'size', sizeFor(g.R)); } else g.byCat[o.cat] = (g.byCat[o.cat] || 0) + 1; g.pop = 1; g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 1.5; g.maxCombo = Math.max(g.maxCombo || 0, g.combo); g.score += Math.round(o.s * o.vh * 40 * Math.min(5, g.combo) * (g.scoreMul || 1)); el.setParam(wind, 'size', sizeFor(g.R)); } continue; }
      if (o.rain) {
        if (o.st === 3) { o.life -= real; const u = Math.max(0, 1 - o.life / 2); o.m.scale.setScalar(o.sc * (0.55 + 0.45 * u)); if (o.life <= 0) { o.st = 0; o.life = 10; o.m.scale.setScalar(o.sc); } continue; }
        if (o.st === 0) { o.life -= real; if (o.life <= 0) { o.st = 2; o.m.visible = false; shadowChanged ||= castsShadow(o.m); continue; } }
      }
      if (o.st === 2) continue;
      const ax=o.m.position.x,az=o.m.position.z;advanceLife(o,dt);if(o.animalAnimation)o.animalAnimation.update(dt,Math.hypot(o.m.position.x-ax,o.m.position.z-az)>.00001);if(o.peopleAnimation)o.peopleAnimation.update(dt,Math.hypot(o.m.position.x-ax,o.m.position.z-az)>.00001,o.activityPhase==='act'?o.activity?.pose:null);
      if (o.pat && o.st === 0) { const d = Math.sin(performance.now() / 1000 * o.pat.w + o.pat.ph) * o.pat.a; const nx=Math.max(-14,Math.min(14,o.x+d*o.pat.vx)),nz=Math.max(-14,Math.min(14,o.z+d*o.pat.vz));const steps=Math.max(1,Math.ceil(Math.hypot(nx-o.m.position.x,nz-o.m.position.z)/.2));let clear=true;for(let k=1;k<=steps;k++){const x=o.m.position.x+(nx-o.m.position.x)*k/steps,z=o.m.position.z+(nz-o.m.position.z)*k/steps;if(MAP.bad(x,z,Math.max(Math.abs(x),Math.abs(z)))||(g.pickupBounds||[]).some(b=>x>b.min.x&&x<b.max.x&&z>b.min.z&&z<b.max.z)){clear=false;break;}}if(clear){o.m.position.x=nx;o.m.position.z=nz;} }
      const dx = g.px - o.m.position.x, dz = g.pz - o.m.position.z, d = Math.hypot(dx, dz);
      if (o.fixed) { if (o.s <= g.R * 0.45 && d < g.R * 0.5) { o.st = 1; o.t = 0; } continue; }
      if (o.s <= g.R * 0.45) { const mg = g.magnet > 0 && o.cat !== 'bomb'; const reach = g.R * (mg ? 5 : 1.9); if (d < reach) { const p = 1 - d / reach, f = (mg ? 18 : 9) * p * p * dt; o.m.position.x += dx / (d || 1) * f - dz / (d || 1) * f * 0.5; o.m.position.z += dz / (d || 1) * f + dx / (d || 1) * f * 0.5; } if (d < g.R * 0.5) { o.st = 1; o.t = 0; } }
      // Oversized objects never slide away from the player. Only explicit life routes move them.
    }
    if (shadowChanged) el.updateShadow();
    g.dist = g.distTest || (26 + Math.min(14, (g.R - 0.9) * 5));
    place();
  };
  const loop = (now) => {
    const raw = now - last; last = now;
    ft.push(raw); if (ft.length > 90) ft.shift(); acc += raw;
    { const tot = hidden ? 0 : Math.min(raw / 1000, ACTIVE_CAP), n = Math.max(1, Math.ceil(tot / dtCap)); hidden = false; for (let i = 0; i < n; i++) step(tot / n || 0, tot / n || 0); }
    el.autoQuality(raw);
    el.render(Math.min(raw / 1000, dtCap));
    if (acc > 500) { acc = 0; const a = ft.reduce((p, c) => p + c, 0) / ft.length; onStats?.({ fps: Math.round(1000 / a), worst: Math.round(1000 / Math.max(...ft)), ms: Math.round(a * 10) / 10, diam: Math.round(g.R * 20) / 10, state: g.state, time: Math.ceil(g.time), goal: g.goal * 2, score: g.score, combo: g.comboT > 0 ? g.combo : 0, eaten: g.eaten, elapsed: g.elapsed || 0, orbs: g.orbs || 0, bombs: g.bombs || 0, mag: Math.ceil(g.magnet || 0), msg: (g.orbFlash || 0) > 0 ? g.flashText : '', msgKind: (g.orbFlash || 0) > 0 ? g.flashKind || '' : '', total: objs.length, left: objs.filter((o) => o.st === 0).length }); }
  };
  g.restart = () => { g.paused=false;for(const o of objs){o.animalAnimation?.reset();o.peopleAnimation?.reset();} for(const d of g.exploration||[])d.found=false; for(const o of objs)if(o.ext)o.sightBox=null; for(const [i,o]of objs.entries())if(o.route){o.routeT=i*2.1;o.activityPhase='walk';o.activityClock=0;o.lifePath=null;o.lifeWait=0;o.lifeCooldown=0;o.lifeDetour=null;o.lifeNode=o.lifeStartNode??0;if(o.parcel)o.parcel.visible=false;if(o.handTools)for(const t of Object.values(o.handTools))t.visible=false;if(o.legs)for(const limb of o.legs){limb.rotation.x=0;limb.rotation.z=0;if(limb.userData.rest)limb.position.copy(limb.userData.rest);}} for (const o of objs) { o.st = o.off ? 2 : 0; o.t = 0; o.m.visible = !o.off; o.m.position.set(o.x, o.y || 0, o.z); if (o.shape) o.m.scale.set(o.sx, o.sy, o.sx); else o.m.scale.setScalar(o.sc); } for (const o of objs) if (o.rain) { o.st = 2; o.m.visible = false; o.life = 0; } hidden = true; Object.assign(g, { discoveries: [], discoveryNotice:null, rainT: 0, rainN: 0, vx: 0, vz: 0, pop: 0, px: 0, pz: 0, R: g.startR || 0.9, eaten: 0, elapsed: 0, orbs: 0, bombs: 0, gems: 0, mags: 0, magnet: 0, orbFlash: 0, byCat: { prop: 0, car: 0, bld: 0 }, maxCombo: 0, state: 'play', time: g.cfgTime || opts.time || 90, score: 0, combo: 0, comboT: 0 }); el.setParam(wind, 'size', sizeFor(g.R)); el.updateShadow(); };
  // scenario maps: a re-skin and subset of the same city (floor tint, kept share of props/cars/buildings, which clusters and landmarks exist, pickup counts, falling-bomb pool); call before restart
  // random object layout (multi-round mode): props, poles, cars and misc swap places among themselves (same objects, so the growth material is unchanged); buildings and landmarks stay, since pickup placement depends on them. Call after setMap, before restart.
  g.shuffleObjs = (seed) => { const R = rnd(31337 + seed * 17); for (const k of ['props', 'poles', 'cars', 'misc']) { const L = (MAP_GROUPS[k] || []).filter((o) => !o.mh && !o.off); const P = L.map((o) => [o.x, o.z, o.m.rotation.y]); for (let i = P.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [P[i], P[j]] = [P[j], P[i]]; } L.forEach((o, i) => putO(o, P[i][0], P[i][1], P[i][2])); } tidyProps();configureLife(MAP.id);configureActivities(MAP.id);configureDistrictWorkers(); };
  g.setMap = (m = {}) => {
    g_switchMap(m.id || 'park'); tidyProps(); configureLife(m.id||'park'); g.exploration=districtPlan(m.id||'park').map((d,i)=>({...d,note:FIELD_NOTES[m.id]?.[i],found:false}));
    const ei=['forest','desert','farm','snow','space'].indexOf(MAP.id);g.mapLimit=ei<0?20:24+ei*3;
    for(const o of MAP_GROUPS.extensions){o.mh=o.ext!==MAP.id;if(!o.mh)putO(o,o.x0,o.z0,o.ry0);}
    if(ei>=0){const lim=g.mapLimit,roads=['#8b7c57','#bc9365','#c2a779','#b5d1df','#7b8c9a'],pads=['#6a8050','#c9a575','#91a95d','#c3dce9','#647887'];
      for(const [j,d]of districtPlan(MAP.id).entries()){
        c2.strokeStyle=roads[ei];c2.lineWidth=2.5*ppm;c2.lineJoin='round';c2.beginPath();for(const [k,[x,z]]of [d.entry,d.bend,[d.x,d.z]].entries()){k?c2.lineTo(PX/2+x*ppm,PX/2+z*ppm):c2.moveTo(PX/2+x*ppm,PX/2+z*ppm);}c2.stroke();
        c2.fillStyle=pads[ei];c2.beginPath();c2.ellipse(PX/2+d.x*ppm,PX/2+d.z*ppm,7*ppm,5.7*ppm,j*.2,0,Math.PI*2);c2.fill();
        if(MAP.id==='desert'){c2.strokeStyle='#94704e';c2.lineWidth=.14*ppm;for(let k=0;k<4;k++){c2.strokeRect(PX/2+(d.x-4+k*1.6)*ppm,PX/2+(d.z-3)*ppm,1.2*ppm,3.5*ppm);}}
        if(MAP.id==='space'){c2.strokeStyle='#d6b36a';c2.lineWidth=.16*ppm;c2.strokeRect(PX/2+(d.x-5.8)*ppm,PX/2+(d.z-4.8)*ppm,11.6*ppm,9.6*ppm);for(let k=0;k<5;k++)rectF(d.x-5+k*2.2,d.z+3.8,d.x-4+k*2.2,d.z+4,'#d6b36a');}
        c2.fillStyle=MAP.id==='snow'?'#365772':'#f2e4bd';c2.font='bold '+Math.round(.65*ppm)+'px "Noto Sans KR Swallow", sans-serif';c2.textAlign='center';c2.fillText(d.label,PX/2+d.x*ppm,PX/2+(d.z-4.5)*ppm);
      }
      c2.strokeStyle='#d8c69a';c2.lineWidth=.12*ppm;c2.strokeRect(PX/2-lim*ppm,PX/2-lim*ppm,2*lim*ppm,2*lim*ppm);ftex.needsUpdate=true;
    }
    el.updateShadow();

    floor.material.color.set(m.tint || 0xffffff);
    const kp = m.keep || {}, cnt = {}, lim = { orb: m.orbs, bomb: m.bombs, gem: m.gems, mag: m.mags }, cl = m.cl || MAP.cl || [1, 2];
    objs.forEach((o, i) => {
      let off = false;
      if (o.rain) { cnt.rain = (cnt.rain || 0) + 1; off = m.rain != null && cnt.rain > m.rain; }
      else if (lim[o.cat] != null) { cnt[o.cat] = (cnt[o.cat] || 0) + 1; off = cnt[o.cat] > lim[o.cat]; }
      else if(o.ext)off=o.ext!==MAP.id;else if (o.cl) off = !cl.includes(o.cl);
      else if (o.lm) off = m.lm === false;
      else if (kp[o.cat] != null) off = ((Math.imul(i + 1, 2654435761) >>> 0) % 1000) / 1000 >= kp[o.cat];
      o.off = off || !!o.mh;
    });
    tidyDistricts();configureActivities(m.id||'park');configureDistrictWorkers();
  };
  g.setTint = (hex) => { if (SG) SG.color.set(hex); };
  // daily layout: orbs and bombs move with a seed (0 = the fixed default layout); props, cars and buildings stay fixed
  g.relayout = (seed = 0) => { const ro = rnd(777 + seed * 131), rb = rnd(4242 + seed * 977); const orbs = objs.filter((q) => q.cat === 'orb'), bombs = objs.filter((q) => q.cat === 'bomb' && !q.rain);
    for (const o of orbs) { let x, z, c; do { x = (ro() - 0.5) * 2 * 14; z = (ro() - 0.5) * 2 * 14; c = Math.max(Math.abs(x), Math.abs(z)); } while (MAP.bad(x, z, c) || Math.hypot(x, z) < 3.2 || inCl(x, z)); o.x = x; o.z = z; o.m.position.set(x, o.y, z); }
    for (const o of bombs) { let x, z, c, ok; do { x = (rb() - 0.5) * 2 * 14; z = (rb() - 0.5) * 2 * 14; c = Math.max(Math.abs(x), Math.abs(z)); ok = !(MAP.bad(x, z, c) || Math.hypot(x, z) < 4.5 || inCl(x, z)) && orbs.every((q) => Math.hypot(q.x - x, q.z - z) > 2.2); } while (!ok); o.x = x; o.z = z; o.m.position.set(x, o.y, z); }
    const rg2 = rnd(9191 + seed * 53); const gl = objs.filter((q) => q.cat === 'gem'); gl.forEach((q) => { q.x = 99; q.z = 99; }); for (const o of gl) { let x, z, c, ok; do { x = (rg2() - 0.5) * 2 * 14; z = (rg2() - 0.5) * 2 * 14; c = Math.max(Math.abs(x), Math.abs(z)); ok = !(MAP.bad(x, z, c) || Math.hypot(x, z) < 4 || inCl(x, z)) && orbs.every((q) => Math.hypot(q.x - x, q.z - z) > 2) && bombs.every((q) => Math.hypot(q.x - x, q.z - z) > 2.5) && gl.every((q) => q === o || Math.hypot(q.x - x, q.z - z) > 5); } while (!ok); o.x = x; o.z = z; o.m.position.set(x, o.y, z); } };
  const _rl = g.relayout; g.relayout = (seed = 0) => { _rl(seed); const rm = rnd(3131 + seed * 71); const others = objs.filter((q) => q.cat === 'orb' || (q.cat === 'bomb' && !q.rain) || q.cat === 'gem'); const ml = objs.filter((q) => q.cat === 'mag'); ml.forEach((q) => { q.x = 99; q.z = 99; });
    for (const o of ml) { let x, z, c, ok; do { x = (rm() - 0.5) * 2 * 14; z = (rm() - 0.5) * 2 * 14; c = Math.max(Math.abs(x), Math.abs(z)); ok = !(MAP.bad(x, z, c) || Math.hypot(x, z) < 4 || inCl(x, z)) && others.every((q) => Math.hypot(q.x - x, q.z - z) > 2.5) && ml.every((q) => q === o || Math.hypot(q.x - x, q.z - z) > 6); } while (!ok); o.x = x; o.z = z; o.m.position.set(x, o.y, z); } };
  // Old pickup exclusions used landmark centres, not the loaded meshes. Keep
  // seeded positions when safe, otherwise find a nearby visible approach space.
  const _pickupLayout=g.relayout;
  g.relayout=(seed=0)=>{
    _pickupLayout(seed);
    const boxes=objs.filter(o=>!o.off&&!o.mh&&!o.resident&&!o.route&&o.fixed&&o.s>.5&&o.h>.65&&!['orb','gem','bomb','mag'].includes(o.cat)).map(o=>{const scale=o.m.scale.clone(),position=o.m.position.clone();o.m.scale.setScalar(o.sc);o.m.position.set(o.x,o.y||0,o.z);const b=new THREE.Box3().setFromObject(o.m).expandByScalar(.65);o.m.scale.copy(scale);o.m.position.copy(position);return b;});
    g.pickupBounds=boxes;
    const used=[];
    for(const cat of ['orb','bomb','gem','mag'])for(const o of objs.filter(o=>o.cat===cat&&!o.rain&&!o.off)){
      const gap=q=>cat==='mag'?2.5:cat==='gem'?(q.cat==='gem'?5:q.cat==='bomb'?2.5:2):cat==='bomb'?2.2:1.15;
      const safe=(x,z)=>Math.abs(x)<=14&&Math.abs(z)<=14&&Math.hypot(x,z)>=(cat==='orb'?3.2:cat==='bomb'?4.5:4)&&!MAP.bad(x,z,Math.max(Math.abs(x),Math.abs(z)))&&!boxes.some(b=>x>b.min.x&&x<b.max.x&&z>b.min.z&&z<b.max.z)&&used.every(q=>Math.hypot(q.x-x,q.z-z)>gap(q));
      let x=o.x,z=o.z,found=safe(x,z);
      for(let ring=1;!found&&ring<=112;ring++){const radius=ring*.25,n=Math.max(16,Math.ceil(radius*16));for(let k=0;k<n;k++){const a=k/n*Math.PI*2+seed*.07,cx=o.x+Math.cos(a)*radius,cz=o.z+Math.sin(a)*radius;if(safe(cx,cz)){x=cx;z=cz;found=true;break;}}}
      if(found){o.x=x;o.z=z;o.m.position.set(x,o.y||0,z);}used.push(o);
    }
  };
  g.relayout(0);
  g.setMod = (m) => { g.startR = m.startR || 0.9; g.growMul = m.grow || 1; g.speedMul = m.speed || 1; g.scoreMul = m.score || 1; };
  g.setMode = (time, goalDiam) => { g.cfgTime = time; g.timeLimit = time; g.goal = goalDiam / 2; };
  g.modelFailures=modelFailures;
  g.pause=(v=true)=>{g.paused=v;g.inX=0;g.inY=0;g.keys.clear();last=performance.now();hidden=true;};
  g.step = step;
  renderer.setAnimationLoop(loop);
  g.el = el; g.objs = objs; g.camera = camera; g.grid = grid; g.floor = floor;
  return g;
}
