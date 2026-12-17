'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync(process.env.QA_BUNDLE||'game.js','utf8');
const delegates=fs.readFileSync('tools/test_planet_payout_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
const hook=delegates+`
window.__territoryQA={
 start(id,hp){
   __payoutQA.home({id,hp});session.foods=[session.offer.find(Boolean)];recalcStats();startDrop({fromPortal:true});
   if(!run?.coreArena) throw Error('Fixture did not enter the real story mine');
   cancelAnimationFrame(run.animationId);run.masteryGain=11;run.blocksDestroyed=999;run.energy=100;
   run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.slime.y=run.coreArena.triggerY-45;run.slime.x=200;
   run.slime.vy=260;run.slime.vx=0;run.cameraY=run.slime.y-158;run.lastTime=0;run.animationId=requestAnimationFrame(gameFrame);
 },
 state(){return {campaign:structuredClone(save.planetCampaign),wallet:save.researchUnits,xp:save.mutationMastery.fire,
   ended:!!run?.ended,hit:!!run?.coreEncounter?.hit,damage:run?.coreEncounter?.actualDamage,flight:!!homeRewardFlight};},
 sample(){
   const root=document.querySelector('#homePlanetsPanel'),card=root?.querySelector('.planet-card.is-selected');
   if(!card)return null;
   const meter=root.querySelector('.planet-hp-track'),art=card.querySelector('.planet-image'),canvas=card.querySelector('.planet-territory-image');
   const val=k=>parseFloat(card.style.getPropertyValue(k))||0;
   return {id:card.dataset.planet,hp:Number(meter.getAttribute('aria-valuenow')),phase:Number(meter.dataset.phase),
     art:art.getAttribute('src'),canvas:!!canvas,stage:card.dataset.territoryCleared==null?null:Number(card.dataset.territoryCleared),
     p:card.dataset.territoryProgress==null?null:Number(card.dataset.territoryProgress),
     pulse:meter.dataset.territoryPulse?Number(meter.dataset.territoryPulse):null,
     busy:SlimePlanetCarousel.isBusy(),notice:root.classList.contains('is-struck'),reveal:card.classList.contains('is-territory-revealing'),
     y:val('--planet-reveal-y'),light:val('--planet-reveal-light'),
     title:root.querySelector('.planet-subtitle').textContent,
     particles:document.querySelectorAll('#homeRewardFlightLayer .home-reward-particle').length,
     cleared:!root.querySelector('.planet-cleared-status').hidden};
 },
 digest(){
  const c=document.querySelector('.planet-card.is-selected .planet-territory-image');
  if(!c||!c.width)return null;
  const cv=document.createElement('canvas');cv.width=cv.height=128;
  const g=cv.getContext('2d');g.drawImage(c,0,0,128,128);
  return Array.from(g.getImageData(0,0,128,128).data);
 },
 watch(){
  const start=performance.now();this.frames=[];let wasBusy=false;
  const take=()=>{
   if(document.body.dataset.screen==='home'){
    const s=this.sample();if(s){s.ms=performance.now()-start;this.frames.push(s);wasBusy||=s.busy;}
   }
   if(performance.now()-start<18000&&(!wasBusy||this.frames.at(-1)?.busy))requestAnimationFrame(take);
  };take();
 }
};`;
const body=source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {');
assert.notEqual(body,source);
const url=process.env.QA_URL||'http://127.0.0.1:8832/';
const pattern=process.env.QA_BUNDLE?'**/game-runtime.js*':'**/game.js*';
const cases=[
 {id:'home',from:95,to:75,w:390,stages:[0,1]},
 {id:'candy',from:70,to:50,w:320,stages:[1,2]},
 {id:'magma',from:45,to:25,w:390,stages:[2,3]},
 {id:'desert',from:20,to:0,w:390,stages:[3,4]},
 {id:'home',from:100,to:80,w:320,stages:[0]},
 {id:'source',from:60,to:40,w:390,stages:[],asteroid:true},
 {id:'candy',from:95,to:75,w:320,stages:[0,1],reduce:true},
 {id:'magma',from:91,to:13,w:1280,stages:[0,1,2,3],multi:true}
];
const compact=xs=>xs.filter((n,i)=>i===0||xs[i-1]!==n);
const state=p=>p.evaluate(()=>__territoryQA.state()),sample=p=>p.evaluate(()=>__territoryQA.sample());
const idle=p=>p.waitForFunction(()=>document.body.dataset.screen==='home'&&!SlimePlanetCarousel.isBusy()&&
 !__territoryQA.state().flight&&__territoryQA.state().campaign.pending.length===0,null,{timeout:16000});
const dir=process.env.QA_OUTPUT||'/tmp/slime-territory-qa';fs.mkdirSync(dir,{recursive:true});
async function open(b,t,bootstrap){
 const c=await b.newContext({viewport:{width:t.w,height:t.w===320?568:844},isMobile:t.w<600,hasTouch:t.w<600,deviceScaleFactor:1,
  reducedMotion:t.reduce?'reduce':'no-preference',serviceWorkers:'block',ignoreHTTPSErrors:!!process.env.QA_PROXY});
 if(bootstrap)await c.addInitScript(bootstrap);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&/\/assets\/worlds\/.*planet/i.test(r.url()))errors.push(r.status()+' '+r.url());});
 await c.route(pattern,r=>r.fulfill({contentType:'application/javascript',body}));
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__territoryQA&&window.SlimeTerritoryArt&&document.documentElement.classList.contains('app-ready'),null,{timeout:70000});
 return {c,p,errors};
}
async function check(browser,t){
 const {c,p,errors}=await open(browser,t);
 const title=t.id+'-'+t.from+'-'+t.to+(t.reduce?'-reduced':'');
 try{
  await p.evaluate(({id,from})=>__payoutQA.home({id,hp:from}),t);
  if(!t.asteroid)await p.waitForFunction(()=>__territoryQA.sample()?.canvas);
  const before=await sample(p),pixelsBefore=await p.evaluate(()=>__territoryQA.digest());
  if(t.multi)await p.evaluate(({from,to})=>__payoutQA.complete({damage:from-to}),t);
  else{
   await p.evaluate(({id,from})=>__territoryQA.start(id,from),t);
   await p.waitForFunction(()=>__territoryQA.state().hit,null,{timeout:25000});
   assert.equal((await state(p)).damage,t.from-t.to,title+' real core impact');
   await p.waitForFunction(()=>__territoryQA.state().ended,null,{timeout:25000});
  }
  const result=await state(p);assert.equal(result.campaign.cores[t.id],t.to);assert.equal(result.campaign.pending.length,1);
  assert(result.wallet>=316&&result.xp>55,title+' actual run progression');
  await p.evaluate(()=>__territoryQA.watch());await p.locator('#continueBtn').click({timeout:20000});
  if(!t.asteroid&&!t.reduce&&t.stages.length>1){
   await p.waitForFunction(()=>__territoryQA.sample()?.reveal&&__territoryQA.sample()?.p>.27&&__territoryQA.sample()?.p<.72);
   await p.screenshot({path:dir+'/peak-'+title+'.png'});
  }
  await idle(p);
  const frames=await p.evaluate(()=>__territoryQA.frames),final=await sample(p);
  assert(frames.every(f=>f.id===t.id),title+' retained target');
  assert.equal(final.hp,t.to);assert.equal(final.cleared,t.to===0);
  const notice=frames.find(f=>f.notice),rewards=frames.find(f=>f.particles>0),lift=frames.find(f=>f.reveal&&f.y<-5);
  if(t.reduce)assert(!frames.some(f=>f.reveal||f.particles),title+' settles without motion');
  else assert(notice&&rewards,title+' production strike and reward flight');
  if(t.asteroid){
   assert.equal(final.stage,null);assert(!final.canvas);assert.equal(final.art,before.art);assert(!frames.some(f=>f.reveal||f.pulse!==null));
  }else{
   assert.equal(final.stage,t.stages.at(-1));assert.equal(final.phase,100-25*final.stage);
   assert.deepEqual(compact([before,...frames,final].map(f=>f.stage).filter(n=>n!==null)),t.stages,title+' exact cleared-zone order');
   if(t.stages.length===1||t.reduce)assert(!frames.some(f=>f.reveal),title+' does not animate a zone');
   else{
    assert(rewards&&lift&&notice.ms<=rewards.ms&&rewards.ms<lift.ms,title+' reward flight precedes lift');
    assert(frames.some(f=>f.reveal&&f.y>=.4),title+' globe lands');
    assert(frames.some(f=>f.reveal&&f.p>.3&&f.p<.7&&f.title.includes('/4')),title+' active local wipe and active label');
    assert.deepEqual(compact(frames.map(f=>f.pulse).filter(n=>n!==null)),t.stages.slice(1).map(n=>100-25*n).filter(Boolean));
   }
   const pixels=await p.evaluate(()=>__territoryQA.digest());
   let changed=0;for(let i=0;i<pixels.length;i+=4){if(pixelsBefore.slice(i,i+4).some((n,j)=>Math.abs(n-pixels[i+j])>22))changed++;}
   assert(t.stages.length===1?changed===0:changed>64,title+' stable ordinary hit or visible new shape');
  }
  const done=await state(p);assert.equal(done.wallet,result.wallet);assert.equal(done.xp,result.xp);
  assert.equal(done.campaign.pending.length,0);assert.equal(done.flight,false);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(dir+'/'+title+'.json',JSON.stringify({result,done,frames}));
  await p.screenshot({path:dir+'/done-'+title+'.png'});
  console.log(title+': passed · '+frames.length+' frames');
 }finally{await c.close();}
}
async function reload(browser){
 const {c,p,errors}=await open(browser,{w:320,reduce:true},()=>{
  const key='slime_feed_and_fall_save';
  if(localStorage.getItem('territoryQaSeeded'))return;
  localStorage.setItem('territoryQaSeeded','true');
  localStorage.setItem(key,JSON.stringify({schemaVersion:28,world:3,unlockedWorlds:[1,3],tutorialStep:'done',onboarding:{enabled:false},sound:false,
   unlockedMutations:['fire'],selectedMutation:'fire',activeMutationPool:['fire'],mutationLevels:{fire:1},mutationMastery:{fire:91},researchUnits:527,
   planetCampaign:{version:1,cores:{home:0,candy:62},selected:'candy',unlocked:['home','candy']}}));
 });
 try{
  await idle(p);await p.waitForFunction(()=>__territoryQA.sample()?.canvas);let s=await state(p);
  assert.equal(s.campaign.cores.candy,62);assert.equal(s.campaign.cores.home,0);assert.deepEqual(s.campaign.unlocked,['home','candy']);
  assert.equal(s.wallet,527);assert.equal(s.xp,91);assert.equal((await sample(p)).stage,1);
  await p.evaluate(()=>__territoryQA.start('magma',31));await p.waitForFunction(()=>__territoryQA.state().ended,null,{timeout:35000});
  const result=await state(p);assert.equal(result.campaign.cores.magma,11);assert.equal(result.campaign.pending.length,1);
  for(let i=0;i<2;i++){
   await p.reload({waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.__territoryQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:60000});
   await idle(p);await p.waitForFunction(()=>__territoryQA.sample()?.canvas);
   s=await state(p);assert.equal(s.campaign.cores.magma,11);assert.equal((await sample(p)).stage,3);
   assert.equal(s.wallet,result.wallet);assert.equal(s.xp,result.xp);
  }
  assert.deepEqual(errors,[]);console.log('schema-28 and interrupted return: passed');
 }finally{await c.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--disable-dev-shm-usage','--no-sandbox',...(process.env.QA_PROXY?['--proxy-server='+process.env.QA_PROXY]:[])]});
 try {
  const running=cases.filter(x=>!process.env.QA_CASE||x.id===process.env.QA_CASE).map(t=>()=>check(browser,t));
  if(!process.env.QA_CASE||process.env.QA_CASE==='reload')running.push(()=>reload(browser));
  const failures=[];const lane=async()=>{while(running.length){try{await running.shift()();}catch(e){failures.push(e);console.error(e);}}};
  await Promise.all(Array.from({length:Math.max(1,+(process.env.QA_LANES||2))},lane));
  if(failures.length)throw Error(failures.length+' territory scene checks failed');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
