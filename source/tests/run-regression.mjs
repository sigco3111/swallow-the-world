// Local isolated browser regression tests. Requires Node >=22 and Chrome/Chromium.
// These are simulation and UI-handler checks, not real-device play tests.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const testsDir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(testsDir,'../dist-swallow');
const names=process.argv.slice(2).length?process.argv.slice(2):['map-finite','outer-district-boundaries','outer-visibility','outer-exploration-state','menu-story-restart','menu-free-restart','input-focus-pause'];
const known=new Set((await fs.readdir(testsDir)).filter(n=>n.endsWith('.js')).map(n=>n.slice(0,-3)));
for(const n of names)if(!known.has(n))throw Error('Unknown test: '+n);
await fs.access(path.join(root,'index.html'));
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'swallow-regression-'));
const mime={'.svg':'image/svg+xml','.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),p=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!p.startsWith(root+path.sep))throw Error('path');const body=await fs.readFile(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body);}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port,base='http://127.0.0.1:'+port;
const chrome=spawn(process.env.CHROME||'google-chrome',['--headless=new','--no-sandbox','--disable-gpu-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=390,750','about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';chrome.stderr.on('data',b=>stderr=(stderr+b).slice(-8000));
let ws,id=0;const pending=new Map(),errors=[];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id,t=setTimeout(()=>{pending.delete(n);reject(Error('CDP timeout: '+method));},45000);pending.set(n,{resolve,reject,t});ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)throw Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value;};
const check=(name,r)=>{
 if(name==='camera-initial')return r.initial&&r.reading&&r.paused&&r.noProgress&&r.valid;
 if(name==='language-switch')return r.english&&r.korean&&r.persisted&&r.shared&&r.links;
 if(name==='english-coverage')return r.lang==='en'&&r.failures===0&&r.out.length===12&&r.out.every(x=>x.english&&x.title&&x.goal)&&r.story&&r.dashboard&&r.result&&r.labels;
 if(name==='animal-load-failure')return r.reported&&r.warned&&r.fallback&&r.others&&r.began&&r.reset;
 if(name==='pause-return-focus')return r.records&&r.out.length===3&&r.out.every(x=>x.restart&&x.returned&&x.visible&&x.paused&&x.start);
 if(name==='dashboard-keyboard')return [r.start,r.result].every(x=>x.wraps&&x.back&&x.interior&&x.closed&&x.returned)&&r.start.paused&&r.unchanged&&r.records&&r.semantics;
 if(name==='shadow-removal')return r.length===3&&r.every(x=>x.removed&&x.coalesced&&x.idle&&x.pause&&x.reset&&x.expired&&x.noncasting);
 if(name==='work-grip')return r.out.length===6&&r.out.every(x=>x.found&&x.maxError<.001&&x.travel>.025&&x.pause&&x.reset&&x.finite);
 if(name==='pause-escape-repeat')return ['opened','focus','held','closed','returned','clicked','resumed'].every(k=>r[k]);
 if(name==='worker-visibility')return r.out.length===5&&r.out.every(x=>x.cases===15&&x.bad===0&&x.far&&x.restored&&x.fixed)&&r.out.reduce((n,x)=>n+x.extra,0)>0&&r.park;
 if(name==='district-work')return r.out.length===5&&r.out.every(x=>x.workers===3&&x.active===3&&x.pause&&x.reset&&x.walk&&x.assets);
 if(name==='exploration-input-route')return r.out.length===15&&r.out.every(x=>x.found&&x.queued&&x.state==='play'&&x.start.x===0&&x.start.z===0&&x.start.time===90&&x.start.diam===1.8&&x.time>60);
 if(name==='result-field-notes')return r.out.length===5&&r.out.every(x=>x.loss&&x.notes&&x.missing&&x.stable&&x.frozen&&x.reset)&&r.park;
 if(name==='discovery-notice')return ['found','notice','same','expanded','once','priority','deferred','reset'].every(k=>r[k]);
 if(name==='dashboard-focus')return ['opened','focus','scroll','pressed','returned','reopened','records'].every(k=>r[k]);
 if(name==='chapter-focus')return r.selected&&r.focus&&r.scroll&&r.single&&r.pressed&&r.locked&&r.menu;
 if(name==='story-banter-second')return r.out.length===12&&r.out.every(x=>x.first&&x.second&&x.once&&x.logged&&x.bombPriority&&x.latePriority&&x.restart)&&r.unique===12;
 if(name==='talk-explore-layout')return r.out.length===72&&r.out.every(x=>x.visible&&x.separate&&x.within&&x.listWithin);
 if(name==='story-random-pending')return ['win','selected','visible','focus','menu','kept','started','choiceAccess','picked'].every(k=>r[k]);
 if(name==='story-random-handoff')return ['win','selected','visible','focus','menu','kept','started'].every(k=>r[k]);
 if(name==='round-exit')return r.pending&&r.blocked&&r.main&&r.kept&&r.noReopen&&r.resumed&&r.picked&&r.started&&r.visible&&r.capped&&r.loss;
 if(name==='chapter-records')return r.chart&&r.rows===12&&r.values&&r.recent&&r.finite&&r.wide&&r.hidden&&r.same;
 if(name==='parcel-assets')return r.out.length===12&&r.out.every(x=>x.all&&x.hidden&&x.finite)&&r.work&&r.reset&&r.count;
 if(name==='people-assets')return r.out.length===3&&r.out.every(x=>x.count>=18&&x.running&&x.paused&&x.reset&&x.budget&&x.finite&&x.variants.length===4);
 if(name==='asset-replacements')return r.out.length===12&&r.out.every(x=>x.fixed&&x.reset&&x.budget&&x.fit)&&r.out.find(x=>x.id==='space').types.includes('rocket')&&r.out.find(x=>x.id==='forest').forestCabins===3&&r.out.find(x=>x.id==='snow').rescueCabins===6;
 if(name==='animal-assets')return r.out.length===5&&r.out.every(x=>x.running&&x.pause&&x.reset&&x.budget)&&r.out.find(x=>x.id==='park').count===4&&r.out.find(x=>x.id==='farm').count===8&&r.out.find(x=>x.id==='space').count===0;
 if(name==='talk-log')return ['has','rows','hiddenTalk','frozen','wide','reachable','closed','reset','free'].every(k=>r[k]);
 if(name==='scene-thumbs')return r.out.length===12&&r.out.every(x=>x.loaded&&x.format&&x.selected&&x.title);
 if(name==='activity-tools')return r.switchClear&&r.out.length===4&&r.out.every(x=>x.found&&x.grip&&x.visible&&x.pause&&x.abort&&x.reset&&x.count);
 if(name==='field-notes')return r.park&&r.out.length===5&&r.out.every(x=>x.initial&&x.found&&x.notes&&x.frozen&&x.wide&&x.reachable&&x.reset);
 if(name==='story-chat')return r.out.length===12&&r.out.every(x=>x.closed&&x.opened&&x.lines&&x.paused&&x.wide&&x.reachable&&x.began&&x.reset);
 if(name==='story-retry')return r.out.length===12&&r.out.every(x=>x.lose&&x.next&&x.kept&&x.hint&&x.replay);
 if(name==='hud-long-goal')return r.separate&&r.within&&r.menuHeight>=44;
 if(name==='story-reactive')return r.out.length===12&&r.out.every(x=>x.begin&&x.correct&&x.repeat&&x.bomb&&x.late&&x.hides);
 if(name==='late-activities')return r.out.length===7&&r.out.every(x=>x.targets&&x.activities>0&&x.acted>0&&x.resumed>0&&x.collisions===0&&x.minGap>=.649&&x.pause&&x.reset&&x.anchor&&x.count);
 if(name==='resident-activities')return r.space&&r.back>0&&r.out.every(x=>x.targets&&x.startGap>=2.8&&x.collisions===0&&x.minGap>=.649&&x.acted>0&&x.resumed>0&&x.pause&&x.reset&&x.anchor&&x.count);
 if(name==='item-effects')return r.orb.correct&&r.magnet.correct&&r.bombs.length===4&&r.bombs.every(x=>x.correct);
 if(name==='gem-bonus')return r.out.length===3&&r.out.every(x=>x.correct);
 if(name==='overlay-input')return ['initial','reading','back','dashboard','result','resultDash'].every(k=>r[k].same)&&r.oneRecord;
 if(name==='pointer-owner')return ['initial','secondIgnored','firstAlive','otherCancelIgnored','primaryClear','noOrphan','nextAccepted'].every(k=>r[k]);
 if(name==='pointer-menu')return r.drag&&r.cancels.every(x=>x.clear)&&r.pause&&r.stale&&r.fresh&&r.buttons.every(x=>x.visible&&x.height>=44);
 if(name==='visibility-pause')return r.hidden.paused&&r.hidden.keys===0&&r.hidden.menu&&r.hidden.time===0&&r.hidden.move===0&&r.hidden.input===0&&r.waits&&r.resumes&&r.reading;
 if(name==='daily-midnight')return r.snapshot&&r.oldRecord&&r.nextRun&&r.newRecord&&r.layoutChanged&&r.repeat;
 if(name==='records-reset')return r.ok;
 if(name.startsWith('startup-'))return r.ok;
 if(name==='storage-shapes')return r.length===4&&r.every(x=>x.ok);
 if(name==='storage-refresh')return r.merge&&r.best&&r.clear;
 if(name==='result-focus')return r.out.length===3&&r.out.every(x=>x.entered&&x.stable&&x.returned&&x.visible);
 if(name==='story-return-focus')return r.out.length===12&&r.out.every(x=>x.entered&&x.top&&x.returned&&x.visible&&x.paused);
 if(name==='bonus-capped-focus')return JSON.stringify(r.disabled)==='[true,false,true]'&&r.blocked&&r.focus&&r.picked;
 if(name==='bonus-save-denied')return r.out.length===2&&r.out.every(x=>x.warning&&x.same&&x.proceed)&&r.applied&&r.recovered&&r.otherHidden&&r.back;
 if(name==='progress-save-denied')return r.out.length===2&&r.out.every((x,i)=>x.warning&&x.record===i+1&&x.failedSave===null&&x.result);
 if(name==='storage-denied')return r.first&&r.warning&&r.dashboard&&r.note&&r.filtered.length===8&&r.filtered.every(x=>x.note)&&r.replay&&r.noRecord;
 if(name==='record-lifetime')return r.totals.plays===205&&r.totals.wins===205&&r.totals.score===41410&&r.totals.eaten===1025&&r.totals.recent===200&&r.totals.first===105&&r.totals.last===304&&r.totals.best===304&&r.totals.bestTime===12.3&&Math.abs(r.totals.used-2521.5)<.001&&r.totals.orbs===205&&r.totals.finite&&r.migration.version===2&&r.migration.plays===205&&r.migration.score===41410&&r.migration.xp===r.totals.xp&&r.migration.used===12.3&&r.migration.bestTime===12.3&&r.migration.partial&&r.migration.note;
 if(name==='round-pending')return r.visible&&r.gated&&r.exact&&r.ready&&r.started&&r.before.pend&&!r.after.pend&&r.after.b.t===1&&r.after.b.s===1&&r.after.round===2;
 if(name==='hud-touch')return r.menuHeight>=44&&r.toggleHeight>=44&&r.separate&&r.reachable&&r.collapsed&&r.paused&&r.resumed&&r.records;
 if(name==='late-residents')return r.length===7&&r.every(x=>x.collisions===0&&x.moved===x.workers&&x.minGap>=.649&&x.pause&&x.reset&&x.maxStep<.04&&x.minTravel>1);
 if(name==='district-spacing')return r.length===5&&r.every(x=>x.overlaps===0&&x.preserved&&x.bounds&&x.repeat);
 if(name==='district-workers')return r.length===5&&r.every(x=>x.workers===3&&x.collisions===0&&x.moved===3&&x.minGap>=.65&&x.maxStep<.021&&x.pause&&x.reset&&x.preserved);
 if(name==='round-flow')return r.handoff&&r.auto&&r.kept&&r.restarted&&r.story&&r.out.length===15&&r.out.every(x=>x.advanced&&x.wait&&x.picked&&x.cap)&&Object.values(r.capped.b).every(n=>n===5);
 if(name==='result-repeat')return r.first&&r.bottom>0&&r.stable&&r.reading&&r.reset&&r.title&&r.next&&r.count===2&&r.buttons.every(x=>x.visible&&x.height>=44);
 if(name==='dashboard-close')return r.closed&&r.bottomClosed&&r.records&&r.positions.every(x=>x.visible&&x.height>=44);
 if(name==='story-layout')return r.length===12&&r.every(x=>x.paused&&x.wide&&x.reachable&&x.art);
 if(name==='rain-clearance')return r.blocked&&r.recovered&&r.out.length===12&&r.out.every(x=>x.bad===0&&x.spawned>0&&x.pool===3&&x.count);
 if(name==='pickup-clearance')return r.length===36&&r.every(x=>x.bad===0&&x.deterministic&&x.finite&&x.preserved&&x.n===(['farm','snow','space'].includes(x.id)?14:24));
 if(name==='prop-clearance')return r.back===96&&r.out.every(x=>x.props===96&&x.overlaps===0&&x.preserved&&x.visible&&x.finite);
 if(name==='midmap-prop-clearance')return r.out.length===8&&r.back===96&&r.out.every(x=>x.props===(x.id==='amusement'?100:96)&&x.overlaps===0&&x.preserved&&x.visible&&x.finite);
 if(name==='forest-desert-clearance')return r.out.length===8&&r.back===96&&r.out.every(x=>x.props===96&&x.overlaps===0&&x.preserved&&x.visible&&x.finite);
 if(name==='bush-classification')return r.every(x=>x.bad===0);
 if(name==='late-prop-clearance')return r.out.length===2&&r.out.every(x=>x.count===(x.id==='snow'?42:54)&&x.overlaps.length===0&&x.minGap>=.349&&x.intact&&x.hidden&&x.stable);
 if(name==='daily-record-scope')return r.daily&&r.scope&&r.basic&&r.unchanged;
 if(name==='hay-clearance')return r.count===21&&r.overlaps.length===0&&r.minBaleGap>=.649&&r.stable;
 if(name==='hay-boundaries')return r.out.length===3&&r.out.every(x=>x.count===21&&x.grounded&&x.fixed&&x.boundary&&x.swallowed===21&&x.hidden&&x.restored);
 if(name==='map-finite')return r.every(x=>!x.bad.length);
 if(name==='outer-district-boundaries')return r.parkLeak===0&&r.failures.length===0&&r.out.every(x=>x.bad===0&&x.drift===0&&x.finite&&x.wrong===0&&x.outOfBounds===0&&x.ingested===x.fix&&x.moved===x.workers);
 if(name==='outer-visibility')return r.hidden===0&&r.out.every(x=>x.bad===0&&x.remaining===0);
 if(name==='outer-exploration-state')return r.out.every(x=>x.found)&&JSON.stringify(r.before)===JSON.stringify(r.after)&&r.reset&&r.park===0&&r.hidden&&r.count.includes('3/3');
 if(name==='menu-story-restart')return r.restart.reading&&r.restart.paused&&r.restart.timeDelta===0&&r.restart.elapsed===0&&r.restart.found===0&&r.begun&&r.elapsed>0;
 if(name==='menu-free-restart')return !r.reading&&!r.paused&&r.elapsed===0&&r.found===0&&r.label.includes('0/3');
 if(name==='input-focus-pause')return r.stopped.paused&&r.stopped.keys.length===0&&r.stopped.menu&&r.stopped.time===0&&r.stopped.move===0&&r.after===0&&r.moved;
 throw Error('No pass/fail validator for '+name+'; run this diagnostic manually.');
};
let failed=false;
try{
 let debugPort;for(let n=0;n<100;n++){try{debugPort=+(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{}if(chrome.exitCode!==null)throw Error('Chrome stopped: '+stderr);await delay(100);}
 if(!debugPort)throw Error('Chrome did not start: '+stderr);
 const tabs=await(await fetch('http://127.0.0.1:'+debugPort+'/json')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(!p)return;clearTimeout(p.t);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
 await send('Runtime.enable');await send('Page.enable');const clearStorageId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.clear();'})).result.identifier;await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Emulation.setDeviceMetricsOverride',{width:+(process.env.WIDTH||390),height:+(process.env.HEIGHT||750),deviceScaleFactor:1,mobile:true});
 let fixtureId;
 for(const name of names){
  if(fixtureId){await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:fixtureId});fixtureId=null;}
  // Reload without preserving test-generated saves. Nothing reads or changes a person's browser profile.
  if(['english-coverage','dashboard-keyboard','result-focus','bonus-save-denied','progress-save-denied','result-field-notes','discovery-notice','story-banter-second','talk-explore-layout','story-random-handoff','round-exit','talk-log','story-retry','hud-long-goal','story-reactive','overlay-input','result-repeat','round-flow','record-lifetime','storage-denied','storage-refresh'].includes(name))fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:'const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>{window.__testFrame=fn;return raf(fn)};'})).result.identifier;
  if(name==='bonus-capped-focus')fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('swallow-nr-v1',JSON.stringify({v:1,round:12,best:11,map:'park',seed:37,pend:false,b:{s:5,t:0,g:5}}));const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>{window.__testFrame=fn;return raf(fn)};`})).result.identifier;
  if(name==='daily-midnight')fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:`const RealDate=Date;window.__virtualDate=new RealDate(2026,10,29,23,59,50).getTime();window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[window.__virtualDate]));}static now(){return window.__virtualDate;}};const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>{window.__testFrame=fn;return raf(fn)};localStorage.setItem('swallow-mode','3');`})).result.identifier;
  if(name==='story-random-pending')fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('swallow-nr-v1',JSON.stringify({v:1,round:4,best:3,map:'snow',seed:93,pend:true,b:{s:1,t:2,g:0}}));const raf=requestAnimationFrame;window.requestAnimationFrame=fn=>{window.__testFrame=fn;return raf(fn)};`})).result.identifier;
  if(name==='round-pending')fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('swallow-mode','6');localStorage.setItem('swallow-nr-v1',JSON.stringify({v:1,round:2,b:{s:1,t:0,g:0},best:1,pend:true,map:'town',seed:37}));`})).result.identifier;
  if(name==='records-reset')fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('swallow-nr-v1',JSON.stringify({v:1,map:'town',round:3,best:2,seed:37,pend:false,b:{s:2,t:1,g:0}}));`})).result.identifier;
  if(name==='startup-round-empty')fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('swallow-mode','6');localStorage.setItem('swallow-nr-v1',JSON.stringify({v:1,map:'town',round:3,best:2,seed:37,pend:false}));`})).result.identifier;
  if(name==='startup-round-invalid')fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('swallow-mode','6');localStorage.setItem('swallow-nr-v1',JSON.stringify({v:1,map:'town',round:-2,best:7,seed:'bad',pend:true,b:{s:2,t:99,g:-1}}));`})).result.identifier;
  if(name==='startup-mode')fixtureId=(await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('swallow-mode','2.5');`})).result.identifier;
  if(name==='language-switch')await send('Page.addScriptToEvaluateOnNewDocument',{source:'const stop=setInterval(()=>{if(window.__ready){window.__g.el.renderer.setAnimationLoop(null);clearInterval(stop)}},20)'});
  await send('Network.setBlockedURLs',{urls:name==='animal-load-failure'?['*/models/animals/dog.glb']:[]});
  await send('Page.navigate',{url:base+(process.env.ENTRY||'/')});let ready=false;for(let n=0;n<100;n++){await delay(500);if(await evaluate('window.__ready===true')){ready=true;break;}}if(!ready)throw Error('Game readiness timeout');
  errors.length=0;
  if(name==='language-switch'){
   if(fixtureId){await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:fixtureId});fixtureId=null;}
   // Remove the startup clearing hook, so real navigations can retain isolated fixture saves.
   await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:clearStorageId});
   const saved=await evaluate(await fs.readFile(path.join(testsDir,name+'.js'),'utf8'));
   const waitReady=async()=>{for(let n=0;n<100;n++){await delay(500);try{if(await evaluate('window.__ready===true'))return;}catch{}}throw Error('language readiness timeout');};
   const snap=()=>evaluate('(window.__g.el.renderer.setAnimationLoop(null),{lang:document.documentElement.lang,language:localStorage.getItem("swallow-language"),story:localStorage.getItem("swallow-story-v1"),round:localStorage.getItem("swallow-nr-v1"),profile:localStorage.getItem("swallow-prof-v1")})');
   await send('Page.navigate',{url:await evaluate('(window.__g.el.renderer.setAnimationLoop(null),document.querySelector("#languages a[lang=en]").href)')});await delay(700);await waitReady();const en=await snap();
   const links=await evaluate('document.querySelector("#languages a[lang=ko]").href.endsWith("/index.html?lang=ko")');
   await send('Page.navigate',{url:await evaluate('(window.__g.el.renderer.setAnimationLoop(null),document.querySelector("#languages a[lang=ko]").href)')});await delay(700);await waitReady();const ko=await snap();
   await evaluate('localStorage.setItem("swallow-language","en")');await send('Page.navigate',{url:base+'/'});for(let n=0;n<80;n++){await delay(100);try{if(await evaluate('document.documentElement.lang==="en"'))break;}catch{}}const again=await evaluate('({lang:document.documentElement.lang,story:localStorage.getItem("swallow-story-v1"),round:localStorage.getItem("swallow-nr-v1"),profile:localStorage.getItem("swallow-prof-v1")})');
   const result={english:en.lang==='en'&&en.language==='en',korean:ko.lang==='ko'&&ko.language==='ko',persisted:again.lang==='en',shared:[en,ko,again].every(x=>['story','round','profile'].every(k=>x[k]===saved[k])),links,fixture:'isolated synthetic records; language-link destination navigations and preference redirect'};
   const pass=check(name,result)&&errors.length===0;console.log(JSON.stringify({test:name,pass,result,errors}));if(!pass)failed=true;break;
  }
  const started=Date.now(),script=await fs.readFile(path.join(testsDir,name+'.js'),'utf8'),raw=await evaluate(script),result=typeof raw==='string'?JSON.parse(raw):raw,pass=check(name,result)&&errors.length===0;
  console.log(JSON.stringify({test:name,pass,seconds:+((Date.now()-started)/1000).toFixed(2),result,errors}));
  if(!pass){failed=true;console.error('Failed test, inspect the result above and rerun with a visual browser.');break;}
 }
}catch(e){failed=true;console.error(e.stack||e);}finally{try{if(ws?.readyState===1)ws.send(JSON.stringify({id:++id,method:'Browser.close'}));}catch{}ws?.close();if(chrome.exitCode===null){chrome.kill('SIGKILL');await new Promise(r=>{chrome.once('exit',r);setTimeout(r,3000);});}for(const p of pending.values())clearTimeout(p.t);server.closeAllConnections();await new Promise(r=>server.close(r));await fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});}
process.exitCode=failed?1:0;
