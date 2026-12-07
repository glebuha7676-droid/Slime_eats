/* Run against a localhost source checkout; requires Playwright and optionally CHROMIUM_PATH. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync('game.js','utf8');
const home=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
const hook=home+`window.__pixelAuraQA={
 snapshot(){return {event:run.accessoryAuraEvent?{...run.accessoryAuraEvent}:null, energy:run.energy,
  coins:run.coins,research:save.researchUnits,avatarReady:!!window.SlimeAuraWearable};},
 start(id='pixel'){
  __consoleQA.home('fire',1);
  save.planetCampaign=PLANETS.normalize({unlocked:['home'],selected:'home',cores:{home:100}});
  save.wardrobe=SlimeWardrobe.normalize({accessory:id,accessories:[id]});
  session.foods=[session.offer.find(Boolean)];recalcStats();startDrop({fromPortal:true});
  if(!run)throw Error('Start failed');
  cancelAnimationFrame(run.animationId);
  run.lastTime=performance.now();run.launchEntryStartedAt=0;run.launchEntryUntil=0;
  document.body.classList.remove('portal-arrival');
  return this.snapshot();
 },
 block({blocked=false,enemy=false}={}){
  const b=run.blocks.find(b=>!b.dead&&!b.hazard&&!b.special&&b.row>2&&b.col===2);
  Object.assign(b,{hp:3,maxHp:3,tier:'hard',unbreakable:blocked,...(enemy?{special:'boss'}:{})});
  Object.assign(run.slime,{x:b.x+b.w*.5,y:b.y-run.slime.radius,vx:0,vy:175});run.cameraY=run.slime.y-160;
  return b;
 },
 hit(at,config={}){
  const b=this.block(config), before=b.hp;
  resolveBlockHit(b,{nx:0,ny:-1,penetration:2},at);
  const a={before,after:b.hp,dead:b.dead,...this.snapshot()};
  run.shake=0;renderCanvas(at+205);return a;
 },
 elemental(at,amount){const b=this.block(),before=b.hp;damageBlockByElement(b,amount,'electric',at);return {before,after:b.hp,...this.snapshot()};},
 incoming(at){
  const b=run.blocks.find(b=>b.hazard&&!b.motion&&!b.dead);
  run.damageInvulnerableUntil=0;run.slime.x=b.x+b.w/2;run.slime.y=b.y-run.slime.radius;
  resolveHazardHit(b,{nx:0,ny:-1,penetration:3},at);return this.snapshot();
 },
 heal(at){restoreAnomalyEnergy(25,at);return this.snapshot();},
 hostileMine(at){
  const b=this.block();const oldNow=performance.now.bind(performance);Object.defineProperty(performance,'now',{configurable:true,value:()=>at});
  try {const result=explodeBomb(b,0,false,false);return {destroyed:result.destroyed,...this.snapshot()};}
  finally{Object.defineProperty(performance,'now',{configurable:true,value:oldNow});}
 },
 core(at){
  run.slime.y=run.coreArena.triggerY;run.cameraY=run.slime.y-155;beginCoreEncounter(at);
  run.lastTime=at;
  let t=at;
  for(let i=0;i<400&&!run.coreStrikeEvent;i++){
    t+=1000/60;gameFrame(t);cancelAnimationFrame(run.animationId);
  }
  return {strike:run.coreStrikeEvent, coreHp:save.planetCampaign.cores.home,...this.snapshot()};
 },
 render(at){run.shake=0;renderCanvas(at);}
};`;
const testSource=source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {');
const url=process.env.AURA_URL||'http://127.0.0.1:8766/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try {
  await page.route('**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:testSource}));
  await page.goto(url);
  await page.waitForFunction(()=>window.__pixelAuraQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:90000});
  const result=await page.evaluate(async()=>{
   await SlimeAvatarRenderer.whenReady('pixel');await SlimeAuraWearable.whenReady();
   const c=document.querySelector('#physicsCanvas'),ctx=c.getContext('2d'),labels=[];
   const paint=ctx.strokeText.bind(ctx);
   ctx.strokeText=(s,...args)=>{if(String(s).includes('ауры'))labels.push(s);paint(s,...args);};
   const idle=__pixelAuraQA.start(),t=performance.now()+1500;
   __pixelAuraQA.render(t);
   const idleLabels=labels.splice(0);
   const blocked=__pixelAuraQA.hit(t,{blocked:true});
   const blockedLabels=labels.splice(0);
   const zero=__pixelAuraQA.elemental(t+100,0);
   const first=__pixelAuraQA.hit(t+200),firstLabels=labels.splice(0);
   const burstSecond=__pixelAuraQA.hit(t+280),afterBurstLabels=labels.splice(0);
   const next=__pixelAuraQA.elemental(t+1700,1);
   const foe=__pixelAuraQA.hit(t+3300,{enemy:true});
   __pixelAuraQA.start();
   const incoming=__pixelAuraQA.incoming(t+4600),healed=__pixelAuraQA.heal(t+4700);
   __pixelAuraQA.start();
   const hostile=__pixelAuraQA.hostileMine(t+4800);
   __pixelAuraQA.start('none');
   const notWorn=__pixelAuraQA.hit(t+6400);
   __pixelAuraQA.start();
   const core=__pixelAuraQA.core(t+6500);
   const reset=__pixelAuraQA.start();
   const proofHit=__pixelAuraQA.hit(t+20000);
   return {t,idle,idleLabels,blocked,blockedLabels,zero,first,firstLabels,burstSecond,afterBurstLabels,next,foe,incoming,healed,hostile,notWorn,core,reset,proofHit};
  });
  assert.equal(result.idle.event,null);assert.deepEqual(result.idleLabels,[]);
  assert.equal(result.blocked.before,result.blocked.after);assert.equal(result.blocked.event,null);assert.deepEqual(result.blockedLabels,[]);
  assert.equal(result.zero.before,result.zero.after);assert.equal(result.zero.event,null);
  assert(result.first.after<result.first.before);assert.equal(result.first.event.kind,'terrain');
  assert.deepEqual(result.firstLabels,['+1000 ауры']);
  assert(result.burstSecond.after<result.burstSecond.before);
  assert.deepEqual(result.burstSecond.event,result.first.event,'Damage burst shares one effect clock');
  assert(result.next.after<result.next.before);assert(result.next.event.at>result.first.event.at);
  assert(result.foe.after<result.foe.before);assert.equal(result.foe.event.kind,'enemy');
  assert(result.incoming.energy<100);assert.equal(result.incoming.event,null);assert.equal(result.healed.event,null);
  assert(result.hostile.destroyed>0);assert.equal(result.hostile.event,null,'Hostile explosion never credits the wearer');
  assert(result.notWorn.after<result.notWorn.before);assert.equal(result.notWorn.event,null);
  assert(result.core.strike.damage>0);assert.equal(result.core.coreHp,100-result.core.strike.damage);assert.equal(result.core.event.kind,'core');
  assert.equal(result.reset.event,null);
  assert(result.proofHit.after<result.proofHit.before);
  assert.deepEqual(errors,[]);
  if(process.env.AURA_SCREENSHOT)await page.screenshot({path:process.env.AURA_SCREENSHOT});
  console.log(JSON.stringify(result));
  console.log('Pixel Aura: real terrain, enemy and planetary damage trigger +1000; graze, idle, healing and hostile damage do not.');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
