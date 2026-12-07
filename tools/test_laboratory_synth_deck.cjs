const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
const key='slime_feed_and_fall_save',base=process.env.QA_URL||'http://127.0.0.1:8787/';
const chrome=process.env.CHROMIUM_PATH||'/tmp/chromium';
const fixture={schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:2},activeMutationPool:['fire'],researchUnits:300,sound:true};
(async()=>{const b=await chromium.launch({executablePath:chrome,args:['--autoplay-policy=no-user-gesture-required']});const report={};
const output=(process.env.QA_OUT||'outputs/lab-synth-deck').replace(/\/$/,'');
fs.mkdirSync(output,{recursive:true});
try{for(const cfg of [{w:390,h:844},{w:320,h:568,reduced:true},{w:844,h:390,landscape:true},{w:390,h:844,low:true}]){
 const c=await b.newContext({viewport:{width:cfg.w,height:cfg.h},isMobile:!cfg.landscape,hasTouch:true,deviceScaleFactor:1.75,reducedMotion:cfg.reduced?'reduce':'no-preference'});
 const p=await c.newPage();p.setDefaultTimeout(10500);
 const errors=[],sounds=[],bad=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base)&&!r.url().includes('sdk.js'))bad.push(r.url()+': '+r.status());});
 await c.addInitScript(({key,seed})=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed));
  window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
  const original=HTMLMediaElement.prototype.play;window.qaSounds=[];
  HTMLMediaElement.prototype.play=function(){const r={url:this.src,t:performance.now()};qaSounds.push(r);const p=original.call(this);p?.then(()=>{r.actual=true;},()=>{});return p;};
 },{key,seed:{...fixture,researchUnits:cfg.low?0:300}});
 await p.goto(base,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
 const state=()=>p.evaluate(key=>{const x=JSON.parse(localStorage.getItem(key));const s=x.data||x;return {r:s.researchUnits,mutations:s.unlockedMutations,pool:s.activeMutationPool};},key);
 await p.locator('.mutation-lab-button').tap();
 const pane=p.locator('#labSynthesisPane');await pane.waitFor();
 const section=await pane.boundingBox();const before=await state();
 if(cfg.low){
  assert(await p.locator('#labUnlockMutation').isDisabled());assert.match(await p.locator('.lab-synth-hint').textContent(),/Не хватает/);
  const x=await state();assert.equal(before.r,x.r);await c.close();report.low=true;continue;
 }
 const flap=p.locator('.lab-synth-change');await flap.tap();
 await p.locator('#labSynthesisPicker[open]').waitFor();
 const chosen=p.locator('#labSynthesisPicker [data-synthesis-candidate="electric"]');
 if(await chosen.isVisible())await chosen.tap();
 else await p.locator('#labSynthesisPicker [data-synthesis-candidate]').first().tap();
 await p.locator('#labSynthesisPicker[open]').waitFor({state:'hidden'});
 if(!cfg.landscape){
  const next=p.locator('.lab-synth-arrow:not(.is-prev)');const previous=p.locator('.lab-synth-arrow.is-prev');
  const label=await p.locator('.lab-synth-summary h3').textContent();
  if(await next.isEnabled()){await next.focus();await p.keyboard.press('Enter');assert.notEqual(await p.locator('.lab-synth-summary h3').textContent(),label);await previous.tap();assert.equal(await p.locator('.lab-synth-summary h3').textContent(),label);}
 }
 await p.waitForTimeout(330);
 const label=cfg.w+'x'+cfg.h;
 const props=await p.evaluate(()=>{
 const e=document.querySelector('#labSynthesisPane'),o=document.querySelector('#panelOverlay'),m=document.querySelector('.lab-synthesis-machine'),p=document.querySelector('#labUnlockMutation');
 const r=x=>{const y=x.getBoundingClientRect();return [y.x,y.y,y.width,y.height];};const btn=document.querySelector('.lab-synth-change');
 return {overlay:getComputedStyle(o).backgroundColor,frameWidth:getComputedStyle(o.querySelector('.panel-modal')).borderTopWidth,machine:r(m),pane:r(e),action:r(p),swap:r(btn),art:getComputedStyle(m.querySelector('.lab-synthesis-housing')).backgroundImage,startLamp:getComputedStyle(m.querySelector('.lab-dock-lamp'),'::after').opacity};
 });
 assert.match(props.art,/synth-deck\/reactor/);assert.match(props.overlay,/0.18/);assert.equal(props.startLamp,'0');
 assert(props.machine[2]>=150&&Math.abs(props.machine[2]-props.machine[3])<=1,JSON.stringify(props));
 assert(props.swap[2]>=40);assert(props.action[2]>150);
 if(!cfg.landscape)await p.screenshot({path:output+'/idle-'+label+'.png'});
 const mutation=await p.locator('#labUnlockMutation').getAttribute('data-unlock-mutation');
 if(cfg.landscape){await p.locator('#labUnlockMutation').scrollIntoViewIfNeeded();await p.screenshot({path:output+'/idle-'+label+'.png'});}
 await p.locator('#labUnlockMutation').tap();
 if(!cfg.reduced){
   await p.waitForFunction(()=>document.querySelector('#labSynthesisPane')?.dataset.synthesisFlow==='transfer');
   const phase=await p.locator('#labSynthesisPane').getAttribute('aria-busy');assert.equal(phase,'true');
   assert(await p.locator('#labUnlockMutation').isDisabled());
   await p.locator('#labUnlockMutation').dispatchEvent('click');
   if(!cfg.landscape)await p.screenshot({path:output+'/flow-'+label+'.png'});
 }
 await p.locator('#labEquipSynthesized').waitFor();
 const after=await state();assert(after.mutations.includes(mutation));assert.equal(after.mutations.length,before.mutations.length+1);assert(after.r<before.r);
 if(!cfg.landscape)await p.screenshot({path:output+'/ready-'+label+'.png'});
 const liveSounds=await p.evaluate(()=>qaSounds.filter(x=>x.actual).map(x=>x.url));
 assert(liveSounds.some(x=>x.includes('lab-ready.wav')));
 if(!cfg.reduced){assert(liveSounds.some(x=>x.includes('lab-start.wav')));assert(liveSounds.some(x=>x.includes('lab-bed.wav')));}
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 await p.locator('#labEquipSynthesized').tap();
 await p.waitForFunction(({key,mutation})=>{const x=JSON.parse(localStorage.getItem(key));return (x.data||x).activeMutationPool.includes(mutation);},{key,mutation});
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'));
 const final=await state();assert.deepEqual(after.mutations,final.mutations);assert.equal(after.r,final.r);
 report[label]={props,mutation,before,after,final,errors,bad};
 fs.writeFileSync(output+'/report.json',JSON.stringify(report,null,2));await c.close();
}
fs.writeFileSync(output+'/report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
