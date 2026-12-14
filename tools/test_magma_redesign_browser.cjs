/* Production draw and collision code, clocked at the real generated fixtures. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const source=fs.readFileSync('dist/yandex/game-runtime.js','utf8');
const prep=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=\x60([\s\S]*?)\x60;/)[1];
const hook=prep+`window.__calderaQA={
 home(world=5){
  this.build??=window.SlimeWorld1Descent.build;const original=this.build;
  window.SlimeWorld1Descent={...window.SlimeWorld1Descent,build(options){let s=3;return original({...options,random:()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)});}};
  __consoleQA.home('fire',1);save.world=world;carouselWorldId=world;
  save.planetCampaign=PLANETS.normalize({selected:world===1?'home':world===3?'candy':'desert',unlocked:[...PLANETS.ids]});
  updatePersistentUI();renderDraft();
 },
 freeze(kind){
  cancelAnimationFrame(run.animationId);
  run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.portalEntry=null;
  run.damageInvulnerableUntil=0;run.barrier=0;run.energy=100;
  run.categoryVisuals={};run.passiveLevels={};run.elementalAbilityType='';
  const b=run.planetHazards.find(b=>b.planetHazard.kind===kind);
  this.block=b;
  document.body.classList.remove('portal-arrival');
  const c=run.cellSize,s=run.slime,z=run.planetHazardState;
  run.cameraY=Math.max(0,b.y+b.h*.5-415);
  s.x=b.x+b.w*.5;s.y=b.y-b.h*.63;s.vx=s.vy=0;
  if(kind==='eruption'){s.x=Math.max(c,Math.min(VIEW_W-c,s.x+c*.75));s.y=b.y-c*.72;}
  if(kind==='crystalHeart'){
    let found=false;
    for(let i=1;i<=220&&!found;i++){
      PLANET_HAZARDS.init(run);
      let seed=i*13739;
      this.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      s.x=c*(1.55+(i%5)*.51);s.y=b.y-c*(4.75-(i%3)*.65);
      PLANET_HAZARDS.update(run,1/60,{random:this.random});
      const targets=[...run.planetHazardState.crystallizing.keys()];
      this.triplet=targets.map(tile=>[tile,...[1,2].map(d=>targets.find(k=>k.row===tile.row&&k.col===tile.col+d))]).find(t=>t.every(Boolean));
      found=!!this.triplet;
    }
    if(!found)throw Error('No generated wave of three targets');
    run.cameraY=Math.max(0,(this.triplet[1].y+b.y)*.5-431);
  }
  return this.draw();
 },
 draw(){
   const base=window.SlimeSkyCrystal,drawn=new Set();
   window.SlimeSkyCrystal={...base,embedded(...args){drawn.add(args[2]);return base.embedded(...args);}};
   try{renderCanvas(performance.now());}finally{window.SlimeSkyCrystal=base;}
   this.embeddedDrawn=drawn.size;
   return this.state();
 },
 state(){
  const p=this.block.planetHazard,z=run.planetHazardState;
  return {energy:run.energy,clock:z.time,dead:this.block.dead,phase:p.phase,marker:PLANET_HAZARDS.eruptionMarker(run,p),
   effects:z.effects.map(e=>({kind:e.kind,age:e.age,w:e.w,h:e.h})),shards:z.projectiles.filter(e=>e.kind==='skyShard').length,
   spread:z.projectiles.filter(e=>e.kind==='skyShard').map(e=>({x:e.x,y:e.y,targetX:e.tx,targetY:e.ty,landed:e.landed})),cell:run.cellSize,bombBottom:this.block.y+this.block.h,
   embeddedDrawn:this.embeddedDrawn,embedded:run.blocks.filter(b=>b.skyShardEmbed&&!b.dead).map(b=>({hp:b.hp,x:b.x,y:b.y})),
   pending:z.crystallizing.size,turn:z.skyHeartGroups.get(p.link)?.turn,wall:run.planetHazards.filter(b=>b.planetHazard.kind==='crystalWall'&&!b.dead).length,
   triplet:this.triplet?.map(b=>({hp:b.hp,dead:b.dead,kind:b.planetHazard?.kind??null,warned:!!b.skyCrystalWarning}))};
 },
 tick(frames){
  const at=performance.now()+1200;
  for(let i=0;i<frames;i++)PLANET_HAZARDS.update(run,1/60,{...planetaryHazardServices(at+i*1000/60),random:this.random});
  return this.draw();
 },
 bumpBomb(){
  const b=this.block,s=run.slime;s.x=b.x+b.w*.5;s.y=b.y-s.radius+1;s.vy=120;
  resolveBlockHit(b,{nx:0,ny:-1,penetration:1},performance.now());
  return this.draw();
 },
 watchShards(){run.slime.y=this.block.y-run.cellSize*2;return this.tick(36);},
 hitEmbed(){
   const b=run.blocks.find(b=>b.skyShardEmbed&&!b.dead);
   const s=run.slime,z=run.planetHazardState,now=performance.now()+3000;
   run.planetHazardServices=planetaryHazardServices(now);run.damageInvulnerableUntil=0;
   s.x=b.x+b.w*.5;s.y=b.y-s.radius+1;s.vy=80;
   this.hitHost=b;
   resolveBlockHit(b,{nx:0,ny:-1,penetration:1},now);
   return this.draw();
 },
 breakEmbed(){
   if(!this.hitHost.dead)destroyBlock(this.hitHost,'telekinesisPress',performance.now());
   return this.draw();
 },
 breakHazard(){
   const now=performance.now();
   run.planetHazardServices=planetaryHazardServices(now);
   const b=this.block;
   if(b.planetHazard.kind==='mine'){PLANET_HAZARDS.armMine(run,b,run.planetHazardServices);return this.tick(62);}
   destroyBlock(b,'impact',now);
   return this.tick(9);
 },
 liveness(){
   const b=this.block,s=run.slime;
   s.x=b.x+b.w*.5;s.y=b.y+run.cellSize*1.1;s.vx=s.vy=0;
   return this.tick(70);
 },
 dodge(){
  const m=PLANET_HAZARDS.eruptionMarker(run,this.block.planetHazard);
  run.slime.x=m.x>run.cellSize*.5?9:VIEW_W-9;run.slime.y=m.y+10;
  return this.draw();
 },
 cancelMiddle(){damageBlockByElement(this.triplet[1],20,'telekinesisPress',performance.now());return this.draw();},
 breakHeart(){damageBlockByElement(this.block,20,'telekinesisPress',performance.now());return this.draw();}
};`;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const url=process.env.SLIME_URL||'http://127.0.0.1:8760/';
 const dir=process.env.SKY_PROOF;if(dir)fs.mkdirSync(dir,{recursive:true});
 try {
  for(const width of [390,320]){
   const page=await b.newPage({viewport:{width,height:width===390?844:568},isMobile:true,hasTouch:true}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/game-runtime.js*',r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
   await page.goto(url);await page.waitForFunction(()=>window.__calderaQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
   const shot=async label=>{if(dir){await page.waitForTimeout(330);await page.screenshot({path:dir+'/'+width+'-'+label+'.png'});}};
   const launch=async (kind,world=5)=>{
    await page.evaluate(world=>__calderaQA.home(world),world);await page.locator('#worldStartBtn').tap();
    await page.waitForFunction(()=>document.body.dataset.screen==='drop');
    await page.evaluate(kind=>__calderaQA.freeze(kind),kind);
   };
   await launch('crust');await shot('bomb-before');
   let state=await page.evaluate(()=>__calderaQA.bumpBomb());
   assert(state.dead&&state.shards===3);assert.equal(state.energy,85);
   assert.equal(new Set(state.spread.map(p=>Math.floor(p.targetX/state.cell))).size,3);
   assert(state.spread.every(p=>p.targetY>state.bombBottom));
   await page.evaluate(()=>__calderaQA.tick(13));await shot('bomb-release');
   state=await page.evaluate(()=>__calderaQA.watchShards());
   assert.equal(state.embedded.length,3);assert.equal(state.embeddedDrawn,3);
   assert.equal(state.spread.filter(p=>!p.landed).length,0);
   await shot('bomb-landed');
   const priorEnergy=state.energy;
   state=await page.evaluate(()=>__calderaQA.hitEmbed());
   assert.equal(state.energy,priorEnergy-5);
   state=await page.evaluate(()=>__calderaQA.breakEmbed());
   assert.equal(state.embedded.length,2);
   assert.equal(state.spread.length,0);
   assert(state.effects.some(e=>e.kind==='crystalEmbedBreak'));

   await launch('eruption');
   state=await page.evaluate(()=>__calderaQA.tick(43));
   assert(state.marker&&state.marker.w===state.marker.h&&Math.abs(state.marker.w/state.marker.cell-2)<1e-8);
   await shot('eruption-warning');const rect=state.marker;
   await page.evaluate(()=>__calderaQA.dodge());
   state=await page.evaluate(()=>__calderaQA.tick(20));
   assert.deepEqual(state.marker,rect);assert.equal(state.energy,100);assert(state.effects.some(e=>e.kind==='eruption'));
   await shot('eruption-fire');

   await launch('crystalHeart');
   state=await page.evaluate(()=>__calderaQA.tick(36));
   assert(state.pending>=3&&state.wall===0);
   assert(state.triplet.every(x=>x.kind===null&&!x.dead&&x.warned));
   await shot('heart-warning');
   await page.evaluate(()=>__calderaQA.cancelMiddle());
   state=await page.evaluate(()=>__calderaQA.tick(60));
   assert(state.wall>=2&&state.pending===0);
   assert.deepEqual(state.triplet.map(x=>[x.kind,x.dead]),[['crystalWall',false],[null,true],['crystalWall',false]]);
   assert(state.triplet[0].hp===6&&state.triplet[2].hp===6);
   await shot('heart-labyrinth');
   state=await page.evaluate(()=>__calderaQA.liveness());assert(state.turn>=2&&state.pending>0);
   await page.evaluate(()=>__calderaQA.breakHeart());
   await page.evaluate(()=>__calderaQA.tick(15));await shot('heart-collapse');
   state=await page.evaluate(()=>__calderaQA.tick(65));
   assert(state.dead&&state.wall===0&&state.pending===0);
   for(const [kind,world,fx] of [['perfume',1,'perfumeDeath'],['spitter',1,'spitterDeath'],['vine',1,'vineDeath'],
    ['turret',3,'machineDeath'],['weaken',3,'machineDeath'],['mine',3,'mineBlast'],['eruption',5,'crystalVentBreak']]){
     await launch(kind,world);
     state=await page.evaluate(()=>__calderaQA.breakHazard());
     assert(state.dead&&state.effects.some(e=>e.kind===fx),kind+' death VFX');
     await shot('death-'+kind);
   }
   assert.deepEqual(errors,[]);
   console.log(width+': touch shatters bomb, 3 distinct shard landings, locked 2x2 eruption, repeated targeted waves, exact line cancellation, six-HP glass and heart collapse.');
   await page.close();
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
