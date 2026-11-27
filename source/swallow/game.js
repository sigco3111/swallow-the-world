import * as THREE from 'three';
import { createElements } from '../elements.js';

const rnd = (seed) => { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const COLS = [0xe85c52, 0x58a0e8, 0xf2c848, 0x78cc70, 0xc884de, 0xfa9650];
const LIM = 20;

export async function startGame(canvas, { onProgress, onStats, dtCap = 0.05, pixelRatio, ...opts } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
  const el = await createElements({ renderer, camera, sky: 'dusk' });
  const wrap = canvas.parentElement;
  const resize = () => { const w = wrap.clientWidth, h = wrap.clientHeight; pixelRatio ? el.setSize(w, h, pixelRatio) : el.setSize(w, h); };
  resize(); addEventListener('resize', resize); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(wrap);
  el.hideArena();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5b6577, roughness: 0.95 }));
  floor.receiveShadow = true; el.arena.group.add(floor);
  const grid = new THREE.GridHelper(120, 60, 0x8d99b0, 0x7a869c); grid.position.y = 0.01; grid.material.transparent = true; grid.material.opacity = 0.35; el.arena.group.add(grid);

  // objects
  const r = rnd(7), objs = [];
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
    el.arena.group.add(m); objs.push({ m, s, h, st: 0, t: 0, x, z });
  }
  el.updateShadow();
  // hole marker
  const hole = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0e14 })); disc.position.y = 0.02;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xaee0ff })); ring.position.y = 0.03;
  hole.add(disc, ring); el.arena.group.add(hole);

  const wind = 'wind';
  const g = { px: 0, pz: 0, R: 0.9, eaten: 0, inX: 0, inY: 0, keys: new Set(), auto: false, cyc: null, yaw: Math.PI / 4, pitch: 0.95, dist: 26, mode: 'cyclone', state: 'play', time: opts.time || 90, goal: opts.goal || 4.0, k: opts.k || 0.16, score: 0, combo: 0, comboT: 0, vx: 0, vz: 0, pop: 0 };
  const sizeFor = (R) => 0.26 + 0.17 * R;   // funnel height 7 * size: low column, grows with the hole
  el.setParam(wind, 'size', sizeFor(g.R)); el.setParam(wind, 'duration', 8);
  const follow = new THREE.Vector3(), cast0 = new THREE.Vector3();
  const spawn = () => {
    if (g.cyc && g.cyc.alive) el.casts.enter(g.cyc, 'done');
    follow.set(g.px, 0, g.pz); cast0.set(g.px, 1.4, g.pz + 0.01);
    const c = el.casts.cast(el.spellsEntry ?? el.entryOf('Cyclone').spell, follow, { form: 'Cyclone', from: cast0 });
    c.follow = follow; c.durations.linger = 1e9; g.cyc = c;
  };
  await el.warmSpell(el.entryOf('Cyclone').spell);
  onProgress?.(1);
  if (!(opts.nocyc)) spawn();

  const dir = new THREE.Vector3();
  const place = () => {
    const cp = new THREE.Vector3(g.px + Math.sin(g.yaw) * Math.cos(g.pitch) * g.dist, Math.sin(g.pitch) * g.dist, g.pz + Math.cos(g.yaw) * Math.cos(g.pitch) * g.dist);
    camera.position.copy(cp); camera.lookAt(g.px, 0, g.pz);
  };
  // One clock for physics and timer: a visible frame counts its real elapsed time up to ACTIVE_CAP seconds; hidden/resumed frames and longer gaps (device suspend) count as paused.
  const ACTIVE_CAP = 10;
  let last = performance.now(), acc = 0, ft = [], hidden = false;
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); hidden = true; } });
  const step = (dt, real = dt) => {
    if (g.state === 'play') { g.time -= real; g.comboT -= real; if (g.R >= g.goal) { g.state = 'win'; g.auto = false; } else if (g.time <= 0) { g.time = 0; g.state = 'lose'; g.auto = false; } }
    const frozen = g.state !== 'play';
    // input in screen space: up = away from the camera
    let sx = g.inX, sy = g.inY; const k = g.keys;
    if (k.has('ArrowLeft') || k.has('a')) sx -= 1; if (k.has('ArrowRight') || k.has('d')) sx += 1; if (k.has('ArrowUp') || k.has('w')) sy -= 1; if (k.has('ArrowDown') || k.has('s')) sy += 1;
    if (g.auto) { let best = null, bd = 1e9; for (const o of objs) if (o.st === 0 && o.s <= g.R * 0.45) { const d = Math.hypot(o.m.position.x - g.px, o.m.position.z - g.pz); if (d < bd) { bd = d; best = o; } } if (best) { const dx = best.m.position.x - g.px, dz = best.m.position.z - g.pz; const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw), rx = Math.cos(g.yaw), rz = -Math.sin(g.yaw); sx = dx * rx + dz * rz; sy = -(dx * fx + dz * fz); } }
    if (frozen) { sx = 0; sy = 0; }
    const m = Math.hypot(sx, sy); if (m > 1) { sx /= m; sy /= m; }
    let tvx = 0, tvz = 0;
    if (m > 0.02) { const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw), rx = Math.cos(g.yaw), rz = -Math.sin(g.yaw); const sp = (5 + g.R * 1.6); const wx = rx * sx + fx * -sy, wz = rz * sx + fz * -sy; const wl = Math.hypot(wx, wz) || 1; tvx = wx / wl * sp * Math.min(1, m); tvz = wz / wl * sp * Math.min(1, m); }
    const kv = Math.min(1, dt * 9); g.vx += (tvx - g.vx) * kv; g.vz += (tvz - g.vz) * kv; g.px += g.vx * dt; g.pz += g.vz * dt;
    g.px = Math.max(-LIM, Math.min(LIM, g.px)); g.pz = Math.max(-LIM, Math.min(LIM, g.pz));
    grid.position.set(Math.round(g.px / 2) * 2, 0.01, Math.round(g.pz / 2) * 2);
    follow.set(g.px, 0, g.pz);
    hole.position.set(g.px, 0, g.pz); g.pop = Math.max(0, g.pop - dt * 4); hole.scale.setScalar(g.R * (1 + 0.14 * g.pop));
    // objects
    for (const o of objs) {
      if (o.st === 1) { o.t += dt / 0.45; const u = Math.min(1, o.t); const sc = 1 - u; o.m.position.x += (g.px - o.m.position.x) * 0.2; o.m.position.z += (g.pz - o.m.position.z) * 0.2; o.m.scale.set(o.s * 2 * sc, o.h * sc, o.s * 2 * sc); if (u >= 1) { o.st = 2; o.m.visible = false; g.R = Math.sqrt(g.R * g.R + g.k * o.s * o.h * o.s * 4 / (1 + g.R * 0.15)); g.eaten++; g.pop = 1; g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 1.5; g.score += Math.round(o.s * o.h * 40 * Math.min(5, g.combo)); el.setParam(wind, 'size', sizeFor(g.R)); } continue; }
      if (o.st === 2) continue;
      const dx = g.px - o.m.position.x, dz = g.pz - o.m.position.z, d = Math.hypot(dx, dz);
      if (o.s <= g.R * 0.45) { const reach = g.R * 1.9; if (d < reach) { const p = 1 - d / reach, f = 9 * p * p * dt; o.m.position.x += dx / d * f - dz / d * f * 0.5; o.m.position.z += dz / d * f + dx / d * f * 0.5; } if (d < g.R * 0.5) { o.st = 1; o.t = 0; } }
      else if (d < g.R * 0.55 + o.s) { const pd = g.R * 0.55 + o.s - d; o.m.position.x -= dx / (d || 1) * pd * 0.3; o.m.position.z -= dz / (d || 1) * pd * 0.3; }
    }
    g.dist = 26 + Math.min(14, (g.R - 0.9) * 5);
    place();
  };
  const loop = (now) => {
    const raw = now - last; last = now;
    ft.push(raw); if (ft.length > 90) ft.shift(); acc += raw;
    { const tot = hidden ? 0 : Math.min(raw / 1000, ACTIVE_CAP), n = Math.max(1, Math.ceil(tot / dtCap)); hidden = false; for (let i = 0; i < n; i++) step(tot / n || 0, tot / n || 0); }
    el.autoQuality(raw);
    el.render(Math.min(raw / 1000, dtCap));
    if (acc > 500) { acc = 0; const a = ft.reduce((p, c) => p + c, 0) / ft.length; onStats?.({ fps: Math.round(1000 / a), worst: Math.round(1000 / Math.max(...ft)), ms: Math.round(a * 10) / 10, diam: Math.round(g.R * 20) / 10, state: g.state, time: Math.ceil(g.time), goal: g.goal * 2, score: g.score, combo: g.comboT > 0 ? g.combo : 0, eaten: g.eaten, total: objs.length, left: objs.filter((o) => o.st === 0).length }); }
  };
  g.restart = () => { for (const o of objs) { o.st = 0; o.t = 0; o.m.visible = true; o.m.position.set(o.x, 0, o.z); o.m.scale.set(o.s * 2, o.h, o.s * 2); } hidden = true; Object.assign(g, { vx: 0, vz: 0, pop: 0, px: 0, pz: 0, R: 0.9, eaten: 0, state: 'play', time: opts.time || 90, score: 0, combo: 0, comboT: 0 }); el.setParam(wind, 'size', sizeFor(g.R)); };
  g.step = step;
  renderer.setAnimationLoop(loop);
  g.el = el; g.objs = objs; g.camera = camera; g.grid = grid; g.floor = floor;
  return g;
}
