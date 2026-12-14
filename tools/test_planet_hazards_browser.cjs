const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const source=fs.readFileSync('game.js','utf8');
const prep=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=\x60([\s\S]*?)\x60;/)[1];
const hook=prep+`window.__hazardQA={
 home(id='home') {
   this.frameTime=null;
   __consoleQA.home(id==='candy'?'electric':'fire',2);
   const p=PLANETS.get(id);
   save.world=p.worldId;carouselWorldId=p.worldId;
   save.planetCampaign=PLANETS.normalize({selected:id,unlocked:PLANETS.ids,cores:{[id]:100}});
   updatePersistentUI();renderDraft();
 },
 freeze() {
   cancelAnimationFrame(run.animationId);
   run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.damageInvulnerableUntil=0;
   run.barrier=0;run.energy=100;
   document.body.classList.remove('portal-arrival');
   return this.state();
 },
 state(){return {world:run?.worldId,depth:run?.depth||0,energy:run?.energy,blocks:run?.blocksDestroyed,phase:document.body.dataset.screen,paused:!!run?.paused,ended:!!run?.ended,release:!!run?.launchEntryUntil,
   enemies:run?.planetHazards.map(b=>b.planetHazard.kind),cameraY:run?.cameraY,x:run?.slime.x,y:run?.slime.y,vy:run?.slime.vy,
   effects:run?.planetHazardState.effects.map(e=>e.kind),weakened:run?.planetHazardState.weakened,lowGravity:run?.planetHazardState.lowGravity,confused:run?.planetHazardState.confused,
   aim:run?.planetHazards.find(b=>b.planetHazard.phase==='aim')?.planetHazard.kind};},
 candyChipPalette(){
   const block={tier:'dense',material:'candy',hazard:false};
   return {
     cookie:terrainDebrisColor(block,run.world),
     chocolate:terrainDebrisColor({...block,tier:'hard'},run.world),
     peppermint:terrainDebrisColor({...block,tier:'reinforced'},run.world),
     snow:terrainDebrisColor({...block,elementalSnow:true},run.world)
   };
 },
 near(kind,{dx=0,dy=-75}={}) {
   const b=run.planetHazards.find(b=>b.planetHazard.kind===kind);
   run.cameraY=Math.max(0,b.y-345);run.slime.x=Math.min(420,Math.max(20,b.x+b.w/2+dx));run.slime.y=b.y+b.h/2+dy;
   if(kind==='perfume'){
     const z=b.planetHazard.zone;
     if(z?.gas){
       b.planetHazard.bubbleAt=run.planetHazardState.time-1;
       const q=PLANET_HAZARDS.gasBubble(run,b);run.slime.x=q.x;run.slime.y=q.y;
     }else if(z?.ellipse){run.slime.x=z.x+z.w*.5;run.slime.y=z.y+z.h*.39;}
   }
   run.slime.vx=run.slime.vy=0;this.target=b;
   return this.draw();
 },
 draw(){renderCanvas(this.frameTime??performance.now());return this.state();},
 advance(seconds=1,physics=false) {
   const initial=this.frameTime??performance.now(),frames=Math.round(seconds*60);
   for(let i=0;i<frames;i++) {
      const t=initial+i*1000/60;
      const services=planetaryHazardServices(t);
      run.planetHazardServices=services;
      PLANET_HAZARDS.update(run,1/60,services);
      if(physics)updatePhysics(1/60,t);
   }
   if(this.frameTime!=null)this.frameTime+=frames*1000/60;
   return this.draw();
 },
 contact(){
   const b=this.target;
   run.slime.x=b.x+b.w/2;run.slime.y=b.y-run.slime.radius+1;
   run.slime.vx=0;run.slime.vy=122;
   const before=b.hp, at=this.frameTime??(performance.now()+1200);
   run.damageInvulnerableUntil=0;run.planetHazardServices=planetaryHazardServices(at);
   resolveBlockHit(b,{nx:0,ny:-1,penetration:1},at);
   return {...this.draw(),before,after:b.hp,dead:b.dead};
 },
 electricMine(){
   const b=this.target;
   run.slime.x=b.x+b.w/2;run.slime.y=b.y-run.slime.radius+1;run.damageInvulnerableUntil=0;
   const at=this.frameTime??(performance.now()+1200);
   damageBlockByElement(b,1,'electric',at);
   return {...this.draw(),dead:b.dead};
 },
 weakening(){
   const b=this.target,p=b.planetHazard.zone;
   run.slime.x=p.x+p.w/2;run.slime.y=p.y+p.h/2;
   const nearby=blocksNearY(run.slime.y,run.cellSize*2).find(rock=>!rock.dead&&!rock.hazard&&rock.maxHp===1);
   const c={nx:0,ny:-1,penetration:1},t=this.frameTime??performance.now();
   const before=nearby.hp;
   resolveBlockHit(nearby,c,t);const holds=!nearby.dead&&nearby.hp===before;
   resolveBlockHit(nearby,c,t+280);const breaks=nearby.dead;
   return {holds,breaks,state:this.draw()};
 },
 fieldScene(action){
   const b=this.target,z=b.planetHazard.zone,s=run.slime,state=run.planetHazardState;
   if(action==='ready'){
     run.cameraY=Math.max(0,z.y-b.w*1.72);
     s.x=z.x+z.w*.53;s.y=z.y-5;s.vx=s.vy=0;
   }
   if(action==='enter')s.y=z.y+15;
   if(action==='break'){
     destroyBlock(b,'nanoDisintegrate',this.frameTime??performance.now());
   }
   PLANET_HAZARDS.refreshFields(run);
   return {...this.draw(),dead:b.dead,ended:b.planetHazard.weakenDissolveAt,
     left:state.weakenedLeftAt,since:state.weakenedSince,time:state.time};
 },
 openTurretLane(far=false){
   const b=this.target,c=run.cellSize,x=b.x+b.w/2,y=b.y+b.h/2;
   const d=far?(b.col<=2?1:-1):b.planetHazard.direction;
   run.slime.x=x+d*c*1.6;run.slime.y=y;
   for(const k of run.blocksByRow.get(b.row))if(k!==b&&(far?d*(k.col-b.col)>0&&k.col!==(d<0?0:run.columns-1):Math.abs(k.x+b.w/2-x)<c*2.7))k.dead=true;
   return this.draw();
 },
 prepCrust(){
   run.cameraY=Math.max(0,this.target.y-run.cellSize*3.90);
   this.frameTime=performance.now()+800;
   this.crustTargets=[];
   run.elementalAbilityType=null;run.passiveLevels={};
   return this.crustState();
 },
 crustContact(blocked=false){
   const b=this.target;
   run.slime.x=b.x+b.w/2;run.slime.y=b.y-run.slime.radius+1;
   run.slime.vx=0;run.slime.vy=122;
   if(blocked)b.hp=Math.max(3,b.hp);
   run.barrier=blocked?1:0;run.damageInvulnerableUntil=0;
   run.planetHazardServices=planetaryHazardServices(this.frameTime);
   run.planetHazardServices.random=()=>.10;
   resolveBlockHit(b,{nx:0,ny:-1,penetration:1},this.frameTime);
   return this.crustState();
 },
 crustBreak(){
   if(!this.target.dead)damageBlockByElement(this.target,this.target.hp,'electric',this.frameTime);
   this.crustTargets=[...run.planetHazardState.crustGrowth.keys()];
   this.draw();
   return this.crustState();
 },
 crustState(){
   const b=this.target;
   return {energy:run.energy,rockHP:b.hp,rockDead:b.dead,crustGone:!!b.planetHazard.spent,
     landings:(this.crustTargets||[]).map(t=>({row:t.row,col:t.col,rows:t.row-b.row,cols:t.col-b.col,
       hp:t.hp,ore:t.flaskTier,landed:!!t.planetHazard?.offshoot,alive:!t.dead})),
     launched:run.planetHazardState.effects.filter(e=>e.kind==='crustGrowth').length,
     pending:run.planetHazardState.crustGrowth.size};
 },
 setupWall(){
   const heart=this.target,c=run.cellSize,s=run.slime;
   this.wallTiles=run.planetHazards.filter(b=>b.planetHazard.link===heart.row);
   this.wallCap=this.wallTiles.find(b=>b.col===heart.col&&b.row===heart.row-1);
   this.frameTime=performance.now()+800;
   run.elementalAbilityType=null;run.passiveLevels={};run.bounceGraceUntil=0;run.geyserLaunchGraceUntil=0;
   run.slime.x=heart.x+c/2;run.slime.y=this.wallCap.y-s.radius-c*.64;
   run.slime.vx=0;run.slime.vy=160;
   // Clear only the approach of this focused fixture, never a wall cell.
   for(const row of [heart.row-2,heart.row-3]){
     const b=run.blocksByRow.get(row).find(b=>b.col===heart.col);
     if(!b.planetHazard)b.dead=true;
   }
   this.draw();return this.wallState();
 },
 wallState(){
   return {cap:this.wallCap.hp,heart:this.target.hp,capBroken:this.wallCap.dead,heartBroken:this.target.dead,
     live:this.wallTiles.filter(b=>!b.dead).length,energy:run.energy,y:run.slime.y,
     flags:this.wallTiles.map(b=>[b.hazard,b.unbreakable])};
 },
 vortex(){
   const b=this.target;
   run.slime.x=b.x+b.w/2;run.slime.y=b.y+b.h/2-9;
   run.planetHazardServices=planetaryHazardServices(performance.now()+1200);
   updatePhysics(.017,performance.now()+1200);
   return this.draw();
 },
 live(){run.lastTime=0;run.animationId=requestAnimationFrame(gameFrame);}
};`;
const root=process.env.SLIME_PREVIEW_URL||'http://127.0.0.1:8766/';
const executable=process.env.CHROME_BIN||'/usr/bin/chromium';
const dir=process.env.SLIME_PROOF_DIR||'outputs/planet-hazards';
(async()=>{
 const browser=await chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
 fs.mkdirSync(dir,{recursive:true});
 const errors=[],missing=[],report={};
 const lowSpec=process.env.SLIME_PHYSICS_LOW_SPEC==='1';
 const page=await browser.newPage({viewport:lowSpec?{width:320,height:568}:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:lowSpec?1.75:1});
 if(lowSpec){
  await page.addInitScript(()=>{Object.defineProperty(navigator,'deviceMemory',{value:2});Object.defineProperty(navigator,'hardwareConcurrency',{value:4});});
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 }
 try{
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(root))missing.push(r.url());});
  await page.addInitScript(()=>{
    window.__chipReceipts=[];
    let api;
    Object.defineProperty(window,'SlimeBlockBreakFeedback',{
      get(){return api;},
      set(value){api={...value,emit(block,options){
        const result=value.emit(block,options);
        window.__chipReceipts.push({tier:block.tier,ordinary:!block.hazard&&!block.special,
          frozen:!!(block.elementalSnow||block.elementalSnowflake),color:options.color,
          amount:result.particles.length,heavy:!!result.impact});
        return result;
      }};}
    });
  });
  await page.route('**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
  await page.goto(root);await page.waitForFunction(()=>window.__hazardQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:35000});
  const go=async(name,freeze=true)=>{
    await page.evaluate(id=>__hazardQA.home(id),name);
    await page.locator('#foodChoices .conveyor-food-pick').focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>!document.getElementById('worldStartBtn').disabled,null,{timeout:12000});
    await page.locator('#worldStartBtn').click();
    await page.waitForFunction(()=>document.body.dataset.screen==='drop');
    await page.waitForTimeout(100);
    return page.evaluate(freeze=>freeze?__hazardQA.freeze():__hazardQA.state(),freeze);
  };
  const near=async(kind,opts={})=>{await page.evaluate(([k,o])=>__hazardQA.near(k,o),[kind,opts]);await page.waitForTimeout(200);return page.evaluate(()=>__hazardQA.draw());};
  const snap=async name=>{ if(!lowSpec||name.startsWith('sky')||name.startsWith('magma'))await page.screenshot({path:dir+'/'+name+'.png'}); };
  let s;
  if(!process.env.MAGMA_CRUST_ONLY){
  s=await go('home');assert.equal(s.world,1);report.home=s.enemies;
  await near('vine');await snap('slime-vine');
  s=await page.evaluate(()=>__hazardQA.contact());assert.equal(s.energy,90);assert.equal(s.before-s.after,1);
  await near('perfume',{dx:30,dy:-82});s=await page.evaluate(()=>__hazardQA.advance(.45));assert(s.confused);await snap('slime-perfume');
  await near('spitter');await snap('slime-spitter');

  s=await go('candy');assert.equal(s.world,3);report.candy=s.enemies;
  await near('mine',{dx:100,dy:-80});s=await page.evaluate(()=>__hazardQA.advance(2));assert.equal(s.energy,100);assert(!s.effects.includes('mineBlast'));
  const palette=await page.evaluate(()=>__hazardQA.candyChipPalette());
  assert.deepEqual(palette,{cookie:'#e2a04b',chocolate:'#925233',peppermint:'#d34f6b',snow:'#bdefff'});
  await page.evaluate(()=>{window.__chipReceipts.length=0;});
  s=await page.evaluate(()=>__hazardQA.electricMine());assert.equal(s.energy,100);assert(!s.dead&&!s.effects.includes('mineBlast'));
  s=await page.evaluate(()=>__hazardQA.advance(1));assert(s.blocks>1&&s.effects.includes('mineBlast'));
  const receipts=await page.evaluate(()=>window.__chipReceipts.filter(row=>row.ordinary&&!row.frozen));
  assert(receipts.some(row=>row.amount>0),'Standard terrain fragments are still emitted');
  for(const row of receipts){
    assert.equal(row.heavy,false,'No separate full-size fracture effects in the blast radius');
    const color=row.tier==='hard'?palette.chocolate:row.tier==='reinforced'?palette.peppermint:palette.cookie;
    if(row.tier!=='ore')assert.equal(row.color,color);
  }
  report.candyChips=receipts;
  await page.evaluate(()=>__hazardQA.advance(.13));await snap('candy-mine');
  await near('turret');await page.evaluate(()=>__hazardQA.openTurretLane());
  s=await page.evaluate(()=>__hazardQA.advance(.46));assert.equal(s.aim,'turret');await snap('candy-turret-aim');
  s=await page.evaluate(()=>__hazardQA.advance(.28));assert(s.effects.includes('beam'));await snap('candy-turret-beam');
  await near('weaken',{dx:36,dy:-82});await page.evaluate(()=>__hazardQA.advance(.4));await snap('candy-weaken');
  const weak=await page.evaluate(()=>__hazardQA.weakening());assert(weak.holds&&weak.breaks);

  if(process.env.CANDY_CLIP==='1'){
    const source=await go('candy');assert.equal(source.world,3);
    const frames=await page.evaluate(()=>{
      const view=document.getElementById('physicsCanvas'),stage=document.createElement('canvas');
      stage.width=420;stage.height=504;
      const ctx=stage.getContext('2d'),frames=[],qa=__hazardQA;
      qa.frameTime=performance.now();
      const capture=()=>{
        ctx.drawImage(view,0,view.height*.18,view.width,view.height*.60,0,0,stage.width,stage.height);
        frames.push(stage.toDataURL('image/jpeg',.91).split(',')[1]);
      };
      qa.near('mine',{dx:104,dy:-74});
      for(let i=0;i<53;i++){if(i===18){const hit=qa.contact();if(!hit.dead||hit.energy!==80)throw Error('Contact did not trigger a twenty-point blast');}qa.advance(1/30);capture();}
      qa.near('turret');qa.openTurretLane();
      for(let i=0;i<73;i++){qa.advance(1/30);capture();}
      qa.near('weaken',{dx:26,dy:-35});
      for(let i=0;i<55;i++){if(i===26)qa.weakening();qa.advance(1/30);capture();}
      return frames;
    });
    fs.mkdirSync(dir+'/candy-frames',{recursive:true});
    frames.forEach((f,i)=>fs.writeFileSync(dir+'/candy-frames/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(f,'base64')));
  }

  // Optional proof: original 390×844 page, HUD visible, not the canvas crop.
  // Just the camera and starting poses are staged; contact and aim fire via simulation.
  if(process.env.CANDY_FULL==='1'){
    const frames=dir+'/candy-full';fs.mkdirSync(frames,{recursive:true});
    await go('candy');await near('mine',{dx:92,dy:-73});
    await page.evaluate(()=>{__hazardQA.frameTime=performance.now();});
    let i=0;
    for(let n=0;n<47;n++){
      if(n===14){const hit=await page.evaluate(()=>__hazardQA.contact());assert(hit.dead&&hit.energy===80);}
      await page.evaluate(()=>__hazardQA.advance(1/30));
      await page.screenshot({path:frames+'/'+String(i++).padStart(3,'0')+'.jpg',type:'jpeg',quality:94});
    }
    await go('candy');await near('turret');await page.evaluate(()=>{
      __hazardQA.openTurretLane(true);__hazardQA.frameTime=performance.now();
    });
    let sawCharge=false,sawShot=false;
    for(let n=0;n<61;n++){
      const s=await page.evaluate(()=>__hazardQA.advance(1/30));
      sawCharge||=s.aim==='turret';sawShot||=s.effects.includes('beam');
      await page.screenshot({path:frames+'/'+String(i++).padStart(3,'0')+'.jpg',type:'jpeg',quality:94});
    }
    assert(sawCharge&&sawShot);
  }

  await go('candy');await near('weaken');
  const outside=await page.evaluate(()=>__hazardQA.fieldScene('ready'));assert(!outside.weakened);
  const entered=await page.evaluate(()=>__hazardQA.fieldScene('enter'));assert(entered.weakened&&entered.since===entered.time);
  if(process.env.CANDY_FULL==='1'){
    const frames=dir+'/candy-field';fs.mkdirSync(frames,{recursive:true});
    await page.evaluate(()=>{__hazardQA.frameTime=performance.now();__hazardQA.fieldScene('ready');});
    for(let i=0;i<82;i++){
      if(i===12)await page.evaluate(()=>__hazardQA.fieldScene('enter'));
      if(i===33){
        const off=await page.evaluate(()=>__hazardQA.fieldScene('break'));
        assert(off.dead&&!off.weakened&&off.ended===off.time&&off.left===off.time);
      }
      await page.evaluate(()=>__hazardQA.advance(1/30));
      await page.screenshot({path:frames+'/'+String(i).padStart(3,'0')+'.jpg',type:'jpeg',quality:94});
    }
  }else{
    const off=await page.evaluate(()=>__hazardQA.fieldScene('break'));
    assert(off.dead&&!off.weakened&&off.ended===off.time&&off.left===off.time);
  }

  s=await go('magma');assert.equal(s.world,4);report.magma=s.enemies;
  await near('crystalHeart');
  const wallStart=await page.evaluate(()=>__hazardQA.setupWall());
  assert.equal(wallStart.live,18);assert.equal(wallStart.cap,5);assert.equal(wallStart.heart,5);
  assert(wallStart.flags.every(([hazard,unbreakable])=>!hazard&&!unbreakable));
  await snap('magma-wall');
  const wallProof=[];
  let wallState;
  for(let i=0;i<40;i++){
    wallState=await page.evaluate(()=>{__hazardQA.advance(.25,true);return __hazardQA.wallState();});
    wallProof.push([wallState.cap,wallState.heart,wallState.live]);
    if(wallState.cap<5&&!wallState.capBroken&&i<5)await snap('magma-wall-cracked');
    if(wallState.heartBroken&&wallState.live>0)await snap('magma-wall-collapse');
    if(wallState.live===0)break;
  }
  assert(wallProof.some(([cap,h])=>cap>0&&cap<5&&h===5),JSON.stringify(wallProof));
  assert(wallProof.some(([cap,h])=>cap===0&&h>0&&h<5),JSON.stringify(wallProof));
  assert(wallState.capBroken&&wallState.heartBroken&&wallState.live===0,JSON.stringify(wallProof));
  await snap('magma-wall-clear');
  report.magmaWallPhysics=wallProof;
  }
  await go('magma');
  await near('crust');
  await page.evaluate(()=>__hazardQA.prepCrust());
  const shield=await page.evaluate(()=>__hazardQA.crustContact(true));
  assert.equal(shield.energy,100);assert.equal(shield.pending,0);
  await go('magma');
  await near('crust');await snap('magma-crust-dormant');
  await page.evaluate(()=>__hazardQA.prepCrust());
  const frames=process.env.MAGMA_CRUST_FRAMES;
  if(frames)fs.mkdirSync(frames,{recursive:true});
  const crustFrame=async i=>{if(frames)await page.screenshot({path:frames+'/'+String(i).padStart(3,'0')+'.jpg',type:'jpeg',quality:94});};
  let receipt;
  for(let i=0;i<90;i++){
    if(i===30){
      const hit=await page.evaluate(()=>__hazardQA.crustContact());
      assert.equal(hit.energy,85);
      if(!hit.rockDead)assert.equal(hit.launched,0);
      receipt=await page.evaluate(()=>__hazardQA.crustBreak());
      assert(receipt.crustGone&&receipt.rockDead);
      assert.equal(receipt.launched,4,JSON.stringify(receipt));
      assert(receipt.pending>=1&&receipt.pending<=4,JSON.stringify(receipt));
      assert(receipt.landings.every(t=>t.rows>=3&&t.rows<=5&&!t.ore&&!t.landed&&Math.hypot(t.rows,t.cols)<=6));
      assert.equal(new Set(receipt.landings.map(t=>t.row+':'+t.col)).size,receipt.pending);
    }
    await page.evaluate(()=>__hazardQA.advance(1/30));
    if(i===4||i===12||i===41||i===54)await snap('magma-crust-grow-'+i);
    if(i===23)await snap('magma-crust');
    await crustFrame(i);
  }
  report.magmaCrust=await page.evaluate(()=>__hazardQA.crustState());
  assert.equal(report.magmaCrust.pending,0);
  assert(report.magmaCrust.landings.every((t,i)=>t.landed&&t.alive&&t.hp===receipt.landings[i].hp));
  await snap('magma-crust-spread');
  if(process.env.MAGMA_CRUST_ONLY){
    assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
    console.log(JSON.stringify(report.magmaCrust));return;
  }
  await near('eruption',{dx:56,dy:-88});s=await page.evaluate(()=>__hazardQA.advance(.60));assert.equal(s.aim,'eruption');await snap('magma-eruption-aim');
  s=await page.evaluate(()=>__hazardQA.advance(.29));assert(s.effects.includes('eruption')&&s.effects.includes('eruptionDischarge'));await snap('magma-eruption');

  s=await go('desert');assert.equal(s.world,5);report.sky=s.enemies;
  await near('vortex',{dx:45,dy:-84});await snap('sky-vortex');
  s=await page.evaluate(()=>__hazardQA.vortex());assert.equal(s.energy,88);assert(s.vy<-300);
  await near('gravPulse',{dx:56,dy:-88});s=await page.evaluate(()=>__hazardQA.advance(.58));assert.equal(s.aim,'gravPulse');await snap('sky-pulse-aim');
  s=await page.evaluate(()=>__hazardQA.advance(.37));assert(s.effects.includes('gravPulse'));await snap('sky-pulse');
  await near('lowGravity',{dx:33,dy:-82});s=await page.evaluate(()=>__hazardQA.advance(.3));assert(s.lowGravity);await snap('sky-low-g');

  const launch=await go('home',false);
  await page.waitForTimeout(3000);await page.keyboard.down('ArrowLeft');await page.waitForTimeout(900);await page.keyboard.up('ArrowLeft');
  await page.waitForTimeout(1300);await page.keyboard.down('ArrowRight');await page.waitForTimeout(900);await page.keyboard.up('ArrowRight');
  s=await page.evaluate(()=>__hazardQA.state());assert(s.y>launch.y+55,JSON.stringify({launch,final:s}));report.normalFall=s.depth;
  const candyStart=await go('candy',false);
  await page.waitForTimeout(3350);
  for(const key of ['ArrowLeft','ArrowRight','ArrowRight','ArrowLeft']){
    await page.keyboard.down(key);await page.waitForTimeout(540);await page.keyboard.up(key);
    await page.waitForTimeout(2100);
  }
  s=await page.evaluate(()=>__hazardQA.state());
  assert(s.y>candyStart.y+100,'Normal Candy descent advances using ordinary controls');
  report.candyNormalFall=s.depth;await snap('candy-normal-fall');

  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
  fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2));
  console.log('Normal browser entry, feeding, launch, four planet kits, real physics, and focused layout captures passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
