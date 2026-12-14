const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const source=fs.readFileSync('dist/yandex/game-runtime.js','utf8');
const address=process.env.FACE_URL||'http://127.0.0.1:8760/';
const hook=`window.__depthQA={
 setWorld(id,hp=100){if(run)cancelAnimationFrame(run.animationId);run=null;closePanel();els.resultOverlay.classList.add('hidden');
  save=normalizeSave({schemaVersion:29,tutorialStep:'done',onboarding:{enabled:false},world:id,
   unlockedWorlds:[1,3,4,5,6],unlockedMutations:['fire'],mutationLevels:{fire:1},selectedMutation:'fire',activeMutationPool:['fire'],sound:false,
   planetCampaign:{selected:PLANETS.forWorld(id).id,unlocked:[...PLANETS.ids],cores:{source:hp}}});
  carouselWorldId=id;session=null;newDraft();showScreen('home');renderDraft();
 },
 start(){session.foods=[session.offer.find(Boolean)];recalcStats();startDrop({fromPortal:true});cancelAnimationFrame(run.animationId);
  run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.damageInvulnerableUntil=0;return this.state();
 },
 state(){return {world:run.worldId,meters:run.world.targetDepth,rows:run.rowCount,last:Math.max(...run.blocks.map(b=>b.row)),
  cells:run.blocks.length,columns:run.columns,finishY:run.finishY,cellSize:run.cellSize,coreY:run.coreArena?.triggerY};},
 reactions(){
  run.passiveLevels={};run.categoryVisuals={};run.elementalAbilityType='';run.mutationId='fire';
  const t=performance.now()+1000,contact={nx:0,ny:-1,penetration:.5};
  const b=run.blocks.find(x=>x.row>4&&!x.dead&&!x.hazard&&!x.energyPocket&&!x.planetHazard&&!x.special);
  b.hp=b.maxHp=1;run.slime.x=b.x+b.w*.5;run.slime.y=b.y-15;run.slime.vy=220;
  const before=run.energy;resolveBlockHit(b,contact,t);
  const contactResult=[b.dead,run.energy-before,run.emotion];
  const strike=resolveHazardHit({id:-27,x:b.x,y:b.y,w:8,h:8,planetDamage:10,planetKind:'vine',techAttack:true,softContact:true},contact,t+50);
  const next=run.blocks.find(x=>x.row>6&&!x.dead&&!x.hazard&&!x.planetHazard&&!x.special);
  next.hp=1;resolveBlockHit(next,contact,t+80);
  return {contactResult,strike,damage:[run.energy-before,run.emotion]};
 },
 hitCore(damage){const event=applyPlanetCoreStrike(damage);return {event,completed:save.gameCompleted,
   finale:!!run.isFinalCompletion,hp:save.planetCampaign.cores.source,queued:save.planetCampaign.pending.length};},
 finishedAfterReload(){return [save.gameCompleted,save.planetCampaign.cores.source,save.planetCampaign.pending.length];},
 normalize() {
  const tests=[
   {worldBest:{1:499,6:500}},
   {worldBest:{1:500,6:700},unlockedWorlds:[1,3,4,5,6],planetCampaign:{unlocked:['home','candy','magma','desert','source'],cores:{source:80}}},
   {planetCampaign:{unlocked:['home','source'],cores:{source:0}}},
   {gameCompleted:true,planetCampaign:{cores:{source:100}}}
  ];
  return tests.map(t=>{const s=normalizeSave({...t,schemaVersion:29});return [s.gameCompleted,s.worldBest[1],s.unlockedWorlds.includes(3)];});
 }
};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:440,height:840}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/game-runtime.js*',r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
  const ready=()=>page.waitForFunction(()=>window.__depthQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  await page.goto(address);await ready();
  const expected=[[1,500,105],[3,550,116],[4,600,126],[5,650,137],[6,700,147]];
  for(const [world,meters,rows] of expected){
   await page.evaluate(id=>__depthQA.setWorld(id),world);
   assert.equal((await page.locator('#worldHint').textContent()).trim(),meters+' М');
   const r=await page.evaluate(()=>__depthQA.start());
   assert.deepEqual([r.world,r.meters,r.rows,r.last],[world,meters,rows,rows-1]);
   assert.equal(r.cells,rows*r.columns);
   assert(Math.abs(r.finishY-(285+(rows+1.5)*r.cellSize))<.001);
  }
  await page.evaluate(()=>{__depthQA.setWorld(1);__depthQA.start();});
  const held=await page.evaluate(()=>__depthQA.reactions());
  assert.deepEqual(held,{contactResult:[true,0,'focused'],strike:true,damage:[-10,'hurt']});
  assert.deepEqual(await page.evaluate(()=>__depthQA.normalize()),[[true,499,false],[false,500,true],[true,0,false],[true,0,false]]);
  await page.evaluate(()=>{__depthQA.setWorld(6,100);__depthQA.start()});
  let end=await page.evaluate(()=>__depthQA.hitCore(20));
  assert.deepEqual([end.hp,end.completed,end.finale,end.queued],[80,false,false,1]);
  await page.reload();await ready();
  assert.deepEqual(await page.evaluate(()=>__depthQA.finishedAfterReload()),[false,80,1]);
  await page.evaluate(()=>{__depthQA.setWorld(6,5);__depthQA.start()});
  end=await page.evaluate(()=>__depthQA.hitCore(20));
  assert.deepEqual([end.hp,end.completed,end.finale,end.queued],[0,true,true,1]);
  end=await page.evaluate(()=>__depthQA.hitCore(20));
  assert.deepEqual([end.hp,end.queued],[0,1]);
  await page.reload();await ready();
  assert.deepEqual(await page.evaluate(()=>__depthQA.finishedAfterReload()),[true,0,1]);
  assert.deepEqual(errors,[]);
  console.log('All 5 packed browser launches, unchanged safe rock hit, real damage, historical records and final strike persistence passed.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
