/* Normal entry point with clean local progression; SDK stub only, not a game hook. */
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const key='slime_feed_and_fall_save',base=process.env.QA_URL||'http://127.0.0.1:8787/';
const chrome=process.env.CHROMIUM_PATH||'/tmp/chromium';
(async()=>{const browser=await chromium.launch({executablePath:chrome,args:['--autoplay-policy=no-user-gesture-required']});const report={};
try{
async function open({form='fire',stage=2,profile='',reduced=false,sound=true}={}){
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'});
 const seed={schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire','frost'],mutationLevels:{fire:stage,frost:stage},mutationMastery:{fire:99999,frost:99999},activeMutationPool:[form],researchUnits:19250,sound,wardrobe:{accessories:[],pendingAccessory:'mouseEars',pendingAccessoryTaps:0}};
 await c.addInitScript(({key,seed})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed));
   window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
   const set=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src').set,play=HTMLMediaElement.prototype.play, pause=HTMLMediaElement.prototype.pause;
   const sources=new WeakMap();window.__effects=[];
   Object.defineProperty(HTMLMediaElement.prototype,'src',{...Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src'),set(value){if(!String(value).startsWith('blob:'))sources.set(this,value);set.call(this,value);}});
   HTMLMediaElement.prototype.play=function(){const r={url:sources.get(this)||this.src,t:performance.now(),vol:this.volume,pos:this.currentTime};__effects.push(r);const p=play.call(this);p?.then(()=>{r.actual=true;},e=>{r.error=e.name});return p;};
   HTMLMediaElement.prototype.pause=function(){if(!this.paused)__effects.push({paused:true,url:sources.get(this)||this.src,t:performance.now(),pos:this.currentTime});return pause.call(this);};
 },{key,seed});
 const page=await c.newPage(),errors=[];page.setDefaultTimeout(10500);
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base)&&!r.url().includes('sdk.js'))errors.push(r.url()+': '+r.status());});
 await page.goto(base+profile,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
 const plays=()=>page.evaluate(()=>__effects);
 const listen=x=>page.waitForFunction(x=>__effects.some(z=>z.actual&&z.url.includes(x)),x,{timeout:18000});
 return {c,page,errors,plays,listen};
}
const d='/vfx-layered-1/';
const a=await open();
await a.page.locator('.mutation-lab-button').tap();
await a.listen('/ui-soft-r1/open.wav');
await a.page.locator('#labMutationsTab').tap();
await a.page.locator('#mutationUpgradeBtn').tap();
await a.page.locator('#mutationEvolutionConfirmBtn').tap();
await a.listen(d+'evo-rise-fire.mp3');await a.listen(d+'evo-ready-fire.mp3');
await a.page.waitForTimeout(1040);await a.page.locator('#closePanelBtn').tap();
await a.page.locator('#wardrobeBtn').tap();
for(let i=0;i<3;i++){await a.page.locator('#wardrobeTapCase').tap();await a.page.waitForTimeout(460);}
await a.page.locator('#wardrobeClaim').waitFor();
await a.listen('/wardrobe/mint.mp3');
await a.page.locator('#closePanelBtn').tap();
assert.deepEqual(a.errors,[]); report.fireAndCapsule=await a.plays();await a.c.close();

const frost=await open({form:'frost',stage:3});
const pages=await frost.c.newCDPSession(frost.page);
const xy=async s=>{const r=await frost.page.locator(s).first().boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2};};
const from=await xy('.conveyor-food-pick'),to=await xy('#slime');
await pages.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
for(let i=1;i<=9;i++)await pages.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*i/9,y:from.y+(to.y-from.y)*i/9}]});
await pages.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
await frost.page.waitForFunction(()=>!document.getElementById('worldStartBtn').disabled);await frost.page.waitForTimeout(900);
await frost.page.locator('#worldStartBtn').tap();await frost.listen(d+'portal-open.mp3');await frost.listen(d+'portal-pass.mp3');
await frost.page.locator('#fallAttackBtn').waitFor();await frost.page.locator('#fallAttackBtn').tap();
await frost.listen(d+'snow-throw.mp3');
await frost.page.locator('#abilityBtn').tap();await frost.listen(d+'blizzard-rise.mp3');
await frost.listen(d+'blizzard-surge.mp3');
await frost.page.locator('#endRunBtn').tap();await frost.page.locator('#resumeRunBtn').waitFor();
await frost.page.locator('#resumeRunBtn').tap();
assert.deepEqual(frost.errors,[]);report.runFrost=await frost.plays();await frost.c.close();

const before=await open({profile:'?audio=before-vfx',reduced:true});
await before.page.locator('.mutation-lab-button').tap();await before.page.locator('#labMutationsTab').tap();
await before.page.locator('#mutationUpgradeBtn').tap();await before.page.locator('#mutationEvolutionConfirmBtn').tap();
await before.listen('/ui-soft-r1/upgrade-done.wav');
assert(!(await before.plays()).some(x=>x.url.includes(d)));assert.deepEqual(before.errors,[]);report.before=await before.plays();await before.c.close();

const synth=await open({reduced:false});
await synth.page.locator('.mutation-lab-button').tap();await synth.page.locator('#labUnlockMutation').tap();
for(const name of ['lab-start','lab-bed','lab-ready'])await synth.listen('/ui-soft-r1/'+name+'.wav');
assert(!(await synth.plays()).some(x=>x.url.includes(d)));assert.deepEqual(synth.errors,[]);report.synthesis=await synth.plays();await synth.c.close();

if(process.env.QA_REPORT)fs.writeFileSync(process.env.QA_REPORT,JSON.stringify(report,null,2));
console.log('Native: Fire evolution, unchanged capsule and synthesis, Frost portal and attacks, pause/resume, previous mix.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
