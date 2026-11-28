const fs=require('fs');
const src=fs.readFileSync(require('path').join(__dirname,'..','source','swallow','main.js'),'utf8').split('\n');
const s0=src.findIndex(l=>l.startsWith('const gain')); const s1=src.findIndex(l=>l.startsWith('const fmt'));
const body=src.slice(s0,s1).filter(l=>!l.startsWith('let mode = 0')&&!l.startsWith('try { mode')).join('\n');
const recLine=src.find(l=>l.includes('addRun(p, run); runs.push(run)'));
const pre=src.find(l=>l.startsWith('  prof = null; const p = loadProf(), xp0'));
if(!recLine||!pre) throw new Error('record lines missing');
const store={}; const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
function tab(){ const f=new Function('localStorage','MODES',"const KEY='swallow-runs-v1';"+body+"\nreturn {rec:(run)=>{"+pre.trim().replace(/xp0 = p.xp, runs = load\(\);/,'xp0 = p.xp, runs = load();')+" "+recLine.trim()+" return p;}, get:()=>{prof=null;return loadProf();}};"); return f(localStorage,[1,2,3,4,5]); }
const mk=(sc,win)=>({t:1,win,score:sc,diam:3,eaten:5,combo:2,used:10,uv:2,mode:0,day:0,rv:0,orbs:0});
let A=tab(),B=tab(); A.get(); B.get();   // both tabs cached an empty profile
A.rec(mk(100,true)); B.rec(mk(200,true));
let p=A.get(); const ok1=p.plays===2&&p.score===300&&p.xp===130; console.log('two tabs sequential: plays',p.plays,'score',p.score,'xp',p.xp,'(expected 2,300,130)', JSON.parse(store['swallow-runs-v1']).length,'runs');
// one tab clears storage, the other must not restore deleted totals
delete store['swallow-prof-v1']; delete store['swallow-runs-v1'];
B.rec(mk(50,false)); p=B.get(); const ok2=p.plays===1&&p.score===50&&p.xp===5; console.log('after clear in other tab, B records 50: plays',p.plays,'score',p.score,'xp',p.xp,'(expected 1,50,5)');
// exit non-zero when the totals are wrong
if(!(ok1&&ok2)){console.log('FAIL');process.exit(1);} console.log('PASS');
