/* Normal release browser test; a clean local save and Yandex SDK shim only. */
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const key='slime_feed_and_fall_save',base=process.env.QA_URL||'http://127.0.0.1:8787/';
const chrome=process.env.CHROMIUM_PATH||'/tmp/chromium';
const fixture={schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:2},activeMutationPool:['fire'],researchUnits:300,sound:true};
(async()=>{const b=await chromium.launch({executablePath:chrome,args:['--autoplay-policy=no-user-gesture-required']});const report={};
try{
async function open(mode='',opts={}){
 const c=await b.newContext({viewport:{width:opts.w||390,height:opts.h||844},isMobile:true,hasTouch:true, reducedMotion:opts.reduced?'reduce':'no-preference'});
 await c.addInitScript(({key,seed})=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed));
  window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
  const calls=window.__audioQA=[];
  const old=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
   const row={url:this.src,t:performance.now(),vol:this.volume,el:this,actual:false};
   calls.push(row);
   const p=old.call(this);p?.then(()=>{row.actual=true},e=>{row.error=e.name});return p;
  };
 },{key,seed:{...fixture,sound:opts.sound??true,wardrobe:{accessories:[],pendingAccessory:'mouseEars',pendingAccessoryTaps:0}}});
 const p=await c.newPage(),error=[];p.setDefaultTimeout(10000);
 p.on('pageerror',e=>error.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base)&&!r.url().includes('sdk.js'))error.push(r.url()+': '+r.status());});
 await p.goto(base+mode,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:65000});
 const plays=()=>p.evaluate(()=>__audioQA.map(({url,t,vol,actual,el,error})=>({url,t,vol,actual,paused:el.paused,error})));
 const wait=(pattern)=>p.waitForFunction(pattern=>__audioQA.some(r=>r.actual&&r.url.includes(pattern)),pattern,{timeout:8000});
 return {p,error,c,plays,wait};
}
const ui='/ui-soft-r1/';
const a=await open();
await a.p.locator('.mutation-lab-button').tap();
await a.wait(ui+'open.wav');
await a.p.locator('#labMutationsTab').tap();await a.wait(ui+'tab.wav');
await a.p.waitForTimeout(140);await a.p.locator('#labSynthesisTab').tap();
await a.p.locator('#labUnlockMutation').tap();await a.p.locator('#labEquipSynthesized').waitFor();
await a.wait(ui+'lab-start.wav');
await a.wait(ui+'lab-bed.wav');
await a.wait(ui+'lab-ready.wav');
await a.p.waitForFunction((prefix)=>__audioQA.find(r=>r.url.includes(prefix+'lab-bed.wav')).el.paused,ui);
await a.p.locator('#closePanelBtn').tap();await a.wait(ui+'close.wav');
await a.p.locator('#wardrobeBtn').tap();
for(let i=0;i<3;i++){await a.p.locator('#wardrobeTapCase').tap();await a.p.waitForTimeout(510);}
await a.p.locator('#wardrobeClaim').waitFor();
await a.p.waitForTimeout(700);
let found=(await a.plays()).filter(x=>x.url.includes('/wardrobe/')&&x.actual);
assert(found.length,'approved wardrobe audio must play');
await a.p.locator('#closePanelBtn').tap();
const cd=await a.c.newCDPSession(a.p);
const loc=async sel=>{const r=await a.p.locator(sel).first().boundingBox();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};};
const from=await loc('.conveyor-food-pick'),to=await loc('#slime');
await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
for(let i=1;i<=9;i++)await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(from.x+(to.x-from.x)*i/9),y:Math.round(from.y+(to.y-from.y)*i/9)}]});
await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
await a.p.waitForFunction(()=>!document.getElementById('worldStartBtn').disabled);await a.p.waitForTimeout(900);
await a.wait('eat-swallow.ogg');
await a.p.locator('#worldStartBtn').tap();
await a.wait(ui+'start.wav');
await a.p.waitForFunction(()=>document.body.dataset.screen==='drop');
await a.p.waitForTimeout(2600);
await a.p.locator('#endRunBtn').tap();await a.p.locator('#resumeRunBtn').waitFor();
const all=await a.plays();
assert(all.some(x=>x.url.includes('lab-controls/portal-')),'portal stays original');
assert(all.some(x=>x.url.includes('/worlds/slime/audio/')||x.url.includes('/audio/materials/')),'mine stays original');
assert(!all.some(x=>x.url.includes('lab-sound-trial/')),'no previous full SFX pack should leak into default');
assert.deepEqual(a.error,[]); report.normal=all;
await a.c.close();

for(const [mode,opts,wanted] of [['?audio=original',{w:320,h:568},'/lab-controls/panel-lift.wav'],['?audio=previous',{w:320,h:568},'/lab-sound-trial/open.wav'],['',{w:320,h:568,sound:false},null]]){
 const q=await open(mode,opts);
 await q.p.locator('.mutation-lab-button').tap(); await q.p.locator('#labSynthesisTab').waitFor();
 if(wanted)await q.wait(wanted);else await q.p.waitForTimeout(420);
 const p=await q.plays();assert(!p.some(x=>x.url.includes(ui)));if(!wanted)assert.equal(p.length,0);
 assert.deepEqual(q.error,[]);report[mode||'mute']=p;
 await q.c.close();
}
const r=await open('',{w:320,h:568,reduced:true});
await r.p.locator('.mutation-lab-button').tap();await r.p.locator('#labUnlockMutation').tap();await r.p.locator('#labEquipSynthesized').waitFor();await r.wait(ui+'lab-ready.wav');
const reduced=await r.plays();assert(!reduced.some(x=>/lab-(start|bed)\.wav/.test(x.url)));assert.deepEqual(r.error,[]);report.reduced=reduced;
await r.c.close();
if(process.env.QA_AUDIO_JSON)fs.writeFileSync(process.env.QA_AUDIO_JSON,JSON.stringify(report,null,2));
console.log('Real media playback; laboratory phase and cleanup, chest, old feeding/mine/portal, mute, reduced-motion and original/previous audio passed.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
