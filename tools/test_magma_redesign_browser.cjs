/* Production draw and collision code, clocked at the real generated fixtures. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const source=fs.readFileSync('dist/yandex/game-runtime.js','utf8');
const prep=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=\x60([\s\S]*?)\x60;/)[1];
const hook=prep+`window.__calderaQA={
 home(){
  this.build??=window.SlimeWorld1Descent.build;const original=this.build;
  window.SlimeWorld1Descent={...window.SlimeWorld1Descent,build(options){let s=3;return original({...options,random:()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)});}};
  __consoleQA.home('fire',1);save.world=4;carouselWorldId=4;
  save.planetCampaign=PLANETS.normalize({selected:'magma',unlocked:[...PLANETS.ids]});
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
    const group=z.magmaGroups.get(b.planetHazard.link);
    this.tiles=group.tiles;
    this.triplet=group.tiles.map(tile=>[tile,...[1,2].map(d=>group.tiles.find(k=>k.row===tile.row&&k.col===tile.col+d))]).find(t=>t.every(Boolean));
    const middle=this.triplet[1];
    run.cameraY=Math.max(0,(middle.y+b.y)*.5-414);
    s.y=b.y-c*5.7;s.x=b.x+b.w*.5;
  }
  return this.draw();
 },
 draw(){renderCanvas(performance.now());return this.state();},
 state(){
  const p=this.block.planetHazard,z=run.planetHazardState;
  return {energy:run.energy,clock:z.time,dead:this.block.dead,phase:p.phase,marker:PLANET_HAZARDS.eruptionMarker(run,p),
   effects:z.effects.map(e=>({kind:e.kind,age:e.age,w:e.w,h:e.h})),shards:z.projectiles.filter(e=>e.kind==='magmaShard').length,
   pending:z.crystallizing.size,wall:run.planetHazards.filter(b=>b.planetHazard.kind==='crystalWall'&&!b.dead).length,
   triplet:this.triplet?.map(b=>({hp:b.hp,dead:b.dead,kind:b.planetHazard?.kind??null,warned:!!b.magmaWarning}))};
 },
 tick(frames){
  const at=performance.now()+1200;
  for(let i=0;i<frames;i++)PLANET_HAZARDS.update(run,1/60,planetaryHazardServices(at+i*1000/60));
  return this.draw();
 },
 bumpBomb(){
  const b=this.block,s=run.slime;s.x=b.x+b.w*.5;s.y=b.y-s.radius+1;s.vy=120;
  resolveBlockHit(b,{nx:0,ny:-1,penetration:1},performance.now());
  return this.draw();
 },
 breakBomb(){
  const b=this.block,s=run.slime;s.x=b.x+b.w*.5;s.y=b.y-s.radius+1;
  damageBlockByElement(b,b.hp,'electric',performance.now());
  return this.draw();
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
 const dir=process.env.MAGMA_PROOF;if(dir)fs.mkdirSync(dir,{recursive:true});
 try {
  for(const width of [390,320]){
   const page=await b.newPage({viewport:{width,height:width===390?844:568},isMobile:true,hasTouch:true}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/game-runtime.js*',r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
   await page.goto(url);await page.waitForFunction(()=>window.__calderaQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
   const shot=async label=>{if(dir){await page.waitForTimeout(330);await page.screenshot({path:dir+'/'+width+'-'+label+'.png'});}};
   const launch=async kind=>{
    await page.evaluate(()=>__calderaQA.home());await page.locator('#worldStartBtn').tap();
    await page.waitForFunction(()=>document.body.dataset.screen==='drop');
    await page.evaluate(kind=>__calderaQA.freeze(kind),kind);
   };
   await launch('crust');await shot('bomb-before');
   let state=await page.evaluate(()=>__calderaQA.bumpBomb());
   assert.equal(state.energy,100);assert(!state.dead&&state.shards===0);
   state=await page.evaluate(()=>__calderaQA.breakBomb());
   assert(state.dead&&[3,4].includes(state.shards));assert.equal(state.energy,85);
   await page.evaluate(()=>__calderaQA.tick(9));await shot('bomb-release');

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
   assert(state.pending>4&&state.wall===0);
   assert(state.triplet.every(x=>x.kind===null&&!x.dead&&x.warned));
   await shot('heart-warning');
   await page.evaluate(()=>__calderaQA.cancelMiddle());
   state=await page.evaluate(()=>__calderaQA.tick(60));
   assert(state.wall>3&&state.pending===0);
   assert.deepEqual(state.triplet.map(x=>[x.kind,x.dead]),[['crystalWall',false],[null,true],['crystalWall',false]]);
   assert(state.triplet[0].hp===6&&state.triplet[2].hp===6);
   await shot('heart-labyrinth');
   await page.evaluate(()=>__calderaQA.breakHeart());
   await page.evaluate(()=>__calderaQA.tick(15));await shot('heart-collapse');
   state=await page.evaluate(()=>__calderaQA.tick(65));
   assert(state.dead&&state.wall===0&&state.pending===0);
   assert.deepEqual(errors,[]);
   console.log(width+': intact bomb contact, blast at break, flying shards, locked 2x2 eruption, exact line cancellation, six-HP glass and heart collapse.');
   await page.close();
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
