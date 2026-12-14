/* The production build with a dev-only clock and camera jump to generated encounters. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const source=fs.readFileSync('dist/yandex/game-runtime.js','utf8');
const prep=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=\x60([\s\S]*?)\x60;/)[1];
const hook=prep+`window.__candyQA={
 home(id=3){
  __consoleQA.home('fire',1);
  save.world=id;carouselWorldId=id;save.planetCampaign=PLANETS.normalize({selected:PLANETS.forWorld(id).id,unlocked:[...PLANETS.ids]});
  updatePersistentUI();renderDraft();
 },
 freeze(kind){
  cancelAnimationFrame(run.animationId);
  run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.portalEntry=null;
  run.damageInvulnerableUntil=0;run.barrier=0;run.energy=100;
  const b=run.planetHazards.find(b=>b.planetHazard.kind===kind);
  this.block=b;
  document.body.classList.remove('portal-arrival');
  run.cameraY=Math.max(0,b.y+b.h*.5-364);
  run.slime.x=b.x+b.w*.5;run.slime.y=b.y-b.h*.9;
  return this.draw();
 },
 draw(){renderCanvas(performance.now());return this.state();},
 state(){
  const p=this.block.planetHazard,z=run.planetHazardState;
  return {energy:run.energy,clock:z.time,armed:p.armedAt,dead:this.block.dead,phase:p.phase,beam:p.beam,
   zone:p.zone,effects:z.effects.map(e=>({kind:e.kind,radius:e.radius,age:e.age,duration:e.duration,endX:e.endX,endY:e.endY}))};
 },
 arm(){
  const b=this.block,s=run.slime;s.x=b.x+b.w*.5;s.y=b.y-s.radius+1;s.vy=160;s.vx=0;
  resolveBlockHit(b,{nx:0,ny:-1,penetration:1},performance.now());
  return this.draw();
 },
 move(x,y){const b=this.block;run.slime.x=b.x+b.w*.5+x;run.slime.y=b.y+b.h*.5+y;return this.draw();},
 tick(frames){
  const at=performance.now()+1200;
  for(let i=0;i<frames;i++)PLANET_HAZARDS.update(run,1/60,planetaryHazardServices(at+i*1000/60));
  return this.draw();
 },
 setTurret(){
  const b=this.block,s=run.slime,c=run.cellSize,dir=b.col<3?1:-1;
  s.x=b.x+c*(.5+dir*1.83);s.y=b.y+c*.5;s.vx=s.vy=0;
  this.occludingRock=run.blocksByRow.get(b.row).find(k=>k.col===b.col+dir);
  Object.assign(this.occludingRock,{dead:false,hp:3,maxHp:3,hazard:false,planetHazard:null,special:null,energyPocket:false});
  return this.tick(25);
 },
 wall(){return {hp:this.occludingRock.hp,dead:this.occludingRock.dead,x:this.occludingRock.x};},
 field(){
  const emitter=this.block,c=run.cellSize,t=performance.now()+800;
  const contact={nx:0,ny:-1,penetration:1};
  const get=idx=>run.blocksByRow.get(emitter.row+2)[idx];
  function rock(b,tier,hp){Object.assign(b,{tier,hp,maxHp:hp,dead:false,hazard:false,unbreakable:false,planetHazard:null,special:null,energyPocket:false});return b;}
  const s=run.slime;
  const near=()=>{s.x=emitter.x+c*.5;s.y=emitter.y+c*.5;s.vy=120;s.vx=0;};
  const results=[];
  for(const [idx,hp] of [[0,1],[1,3],[2,5]]){
    const b=rock(get(idx),hp===1?'dense':'hard',hp);let hits=0;
    run.passiveLevels={};run.categoryVisuals={};
    for(;!b.dead&&hits<9;hits++){near();resolveBlockHit(b,contact,t+hits*300);}
    results.push(hits);
  }
  const fire=rock(get(3),'hard',3);run.passiveLevels={fire:1};near();
  resolveBlockHit(fire,contact,t+260);const blockedFire=!fire.fireDamageAt&&fire.hp===3;
  const frost=rock(get(4),'hard',5);run.passiveLevels={frost:3};near();
  resolveBlockHit(frost,contact,t+560);const blockedFrost=!frost.elementalSnow&&frost.hp===5;
  near();resolveBlockHit(frost,contact,t+860);const afterFrost=frost.elementalSnow;
  const direct=rock(get(5),'hard',5);near();damageBlockByElement(direct,2,'telekinesisPress',t+1160);
  return {results,blockedFire,blockedFrost,afterFrost,abilityHp:direct.hp,abilitySpentGuard:!!direct.planetWeaknessSpent};
 },
 fire(){
   const e=this.block,t=performance.now();
   const row=run.blocksByRow.get(e.row-2);
   const build=b=>Object.assign(b,{tier:'dense',hp:1,maxHp:1,dead:false,hazard:false,unbreakable:false,planetHazard:null,special:null});
   const contact=build(row[0]),spell=build(row[1]);
   run.passiveLevels={fire:1};run.slime.vy=140;run.slime.x=contact.x+contact.w*.5;run.slime.y=contact.y-16;
   resolveBlockHit(contact,{nx:0,ny:-1,penetration:1},t);
   const burned=igniteBlock(spell,t+100,false);updateBurningBlocks(t+2000);
   return {contactDead:contact.dead,contactIgnited:!!contact.fireIgnitedAt,burned,spellDead:spell.dead};
 }
};`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const url=process.env.SLIME_URL||'http://127.0.0.1:8760/';
 const dir=process.env.CANDY_PROOF;
 if(dir)fs.mkdirSync(dir,{recursive:true});
 try {
  for(const width of [390,320]){
   const page=await b.newPage({viewport:{width,height:width===390?844:568},isMobile:true,hasTouch:true}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/game-runtime.js*',r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
   await page.goto(url);await page.waitForFunction(()=>window.__candyQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
   const shot=async label=>{if(dir){await page.waitForTimeout(320);await page.screenshot({path:dir+'/'+width+'-'+label+'.png'});}};
   const launch=async(kind,id=3)=>{
    await page.evaluate(id=>__candyQA.home(id),id);await page.locator('#worldStartBtn').tap();
    await page.waitForFunction(()=>document.body.dataset.screen==='drop');
    await page.evaluate(kind=>__candyQA.freeze(kind),kind);
   };
   await launch('mine');
   const armed=await page.evaluate(()=>__candyQA.arm());
   assert.equal(armed.energy,100);assert(!armed.dead&&armed.armed===armed.clock);
   await page.evaluate(()=>__candyQA.move(64,0));
   let state=await page.evaluate(()=>__candyQA.tick(59));
   assert.equal(state.energy,100);assert(!state.dead);await shot('mine-fuse');
   state=await page.evaluate(()=>__candyQA.tick(1));
   assert(state.dead);assert.equal(state.energy,90);assert(state.effects.some(e=>e.kind==='mineBlast'));
   await page.evaluate(()=>__candyQA.tick(6));await shot('mine-explosion');

   await launch('turret');
   const locked=await page.evaluate(()=>__candyQA.setTurret());assert.equal(locked.phase,'aim');
   const wall=await page.evaluate(()=>__candyQA.wall());
   await shot('laser-warning');
   state=await page.evaluate(()=>__candyQA.tick(24));
   assert(state.effects.some(e=>e.kind==='beam'));assert.equal(state.energy,85);
   assert.deepEqual(await page.evaluate(()=>__candyQA.wall()),wall);
   await page.evaluate(()=>__candyQA.tick(7));await shot('laser-shot');

   await launch('weaken');
   const circle=await page.evaluate(()=>__candyQA.move(15,100));assert(circle.zone.ellipse&&circle.zone.radius>270&&circle.zone.w===circle.zone.h);
   await page.evaluate(()=>__candyQA.tick(20));await shot('weakening');
   assert.deepEqual(await page.evaluate(()=>__candyQA.field()),{results:[2,4,6],blockedFire:true,blockedFrost:true,afterFrost:true,abilityHp:3,abilitySpentGuard:false});

   await launch('vine',1);
   assert.deepEqual(await page.evaluate(()=>__candyQA.fire()),{contactDead:true,contactIgnited:false,burned:true,spellDead:true});
   assert.deepEqual(errors,[]);
   console.log(width+': mine delay and outer damage, intact laser wall, exact +1 contact, Frost/Fire passives and active ignition');
   await page.close();
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
