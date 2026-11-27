const dseed = (day) => { let a = day * 2654435761 >>> 0; a = (a ^ (a >>> 15)) * 2246822519 >>> 0; a = (a ^ (a >>> 13)) * 3266489917 >>> 0; return (a ^ (a >>> 16)) >>> 0; };
const daily = (day) => { const s = dseed(day); return { time: [60, 75, 90, 105, 120][s % 5], goal: [6, 7, 8, 9, 10][(s >>> 4) % 5] }; };
let bad = 0, n = 0; const hist = {};
for (let y = 2024; y <= 2032; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= 31; d++) {
  const dt = new Date(y, m - 1, d); if (dt.getMonth() !== m - 1) continue; // skip invalid dates
  const day = y * 10000 + m * 100 + d, a = daily(day), b = daily(day); n++;
  if (!a.time || !a.goal || a.time !== b.time || a.goal !== b.goal) bad++;
  const k = a.time + '/' + a.goal; hist[k] = (hist[k] || 0) + 1;
}
console.log('days', n, 'bad', bad, 'combos', Object.keys(hist).length, 'leap 20280229', JSON.stringify(daily(20280229)), 'ny', JSON.stringify(daily(20261231)), JSON.stringify(daily(20270101)));
console.log('consecutive identical', (() => { let c = 0, p = null; for (let y=2026;y<=2027;y++) for (let m=1;m<=12;m++) for (let d=1;d<=31;d++){ const dt=new Date(y,m-1,d); if(dt.getMonth()!==m-1) continue; const k=JSON.stringify(daily(y*10000+m*100+d)); if(k===p) c++; p=k;} return c; })());
