/* Native page and production Canvas; dev-only fixture jumps to real generated encounters. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync('game.js','utf8');
const hook=`window.__planetArtQA={
 prepare(world,hp,seed=null){
  if(seed!==null){
   this.normalBuild??=window.SlimeWorld1Descent.build;
   const build=this.normalBuild;
   window.SlimeWorld1Descent={...window.SlimeWorld1Descent,build(options){
    let n=seed;return build({...options,random:()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)});
   }};
  }
  if(run){cancelAnimationFrame(run.animationId);run=null;}
  closePanel();clearMenuMutationPresentation();tutorialMemoState=null;
  const id=PLANETS.forWorld(world).id;
  save=normalizeSave({schemaVersion:29,world,unlockedWorlds:[1,3,4,5,6],planetCampaign:{cores:{[id]:hp},selected:id,unlocked:PLANETS.ids},
   selectedMutation:'fire',unlockedMutations:['fire'],activeMutationPool:['fire'],mutationLevels:{fire:1},tutorialStep:'done',onboarding:{enabled:false},sound:false});
  carouselWorldId=world;session=null;newDraft();showScreen('home');renderDraft();syncInteractionLayers();
 },
 info(){return run&&{world:run.worldId,coreHp:save.planetCampaign.cores[PLANETS.forWorld(run.worldId)?.id],kinds:run.planetHazards?.map(b=>b.planetHazard.kind),cameraY:run.cameraY,time:run.planetHazardState?.time};},
 focus(kind, phase='idle'){
  cancelAnimationFrame(run.animationId);
  run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.portalEntry=null;
  document.body.classList.remove('portal-arrival');
  const block=run.planetHazards.find(b=>b.planetHazard.kind===kind);
  const c=run.cellSize,s=run.slime,z=block.planetHazard;
  const cx=block.x+c/2,cy=block.y+c/2;
  run.cameraY=Math.max(0,cy-350);run.energy=100;
  const near=block.col>2?-1:1;
  s.x=Math.max(28,Math.min(VIEW_W-28,cx+near*c*1.37));s.y=cy-c*.89;
  s.vx=s.vy=0;z.angle=Math.atan2(s.y-cy,s.x-cx);z.visualAngle=z.angle;
  run.planetHazardState.time+=.23;
  run.planetHazardState.effects=[];run.planetHazardState.projectiles=[];
  if(z.zone){s.x=z.zone.x+z.zone.w*.67;s.y=z.zone.y+z.zone.h*.30;PLANET_HAZARDS.refreshFields(run);}
  if(kind==='turret'){
    z.phase='aim';z.charge=.83;
    z.beam={x:cx,y:cy,endX:s.x+near*c*.69,endY:s.y-c*.38,width:c*.13};
    if(phase==='fire'){z.phase='cooldown';z.recoil=.74;run.planetHazardState.effects.push({kind:'beam',...z.beam,age:.05,duration:.24});}
  }
  if(kind==='eruption'||kind==='gravPulse'){
    z.phase='aim';z.charge=.82;z.targetX=s.x;z.targetY=s.y+c*.67;z.targetW=c*(kind==='eruption'?2.50:1.32);z.targetH=c*(kind==='eruption'?1.68:3.3);
    if(phase==='fire'){z.phase='cooldown';run.planetHazardState.effects.push({kind,x:z.targetX,y:z.targetY,w:z.targetW,h:z.targetH,age:.15,duration:.65});}
  }
  if(kind==='spitter'){z.phase='aim';z.charge=.66;run.planetHazardState.projectiles.push({kind:'seed',x:(s.x+cx)*.5,y:(s.y+cy)*.5,vx:near*c,vy:-c*.36,r:c*.125,life:1,age:.8});}
  if(kind==='mine'&&phase==='fire')run.planetHazardState.effects.push({kind:'mineBlast',x:cx,y:cy,radius:c*1.55,age:.16,duration:.61});
  renderCanvas(performance.now());
  return {x:cx,y:cy-run.cameraY,c,zone:z.zone,block:z.kind};
 },
 render(){renderCanvas(performance.now());}
};`;
(async()=>{
 const options={headless:true,args:['--disable-dev-shm-usage']};
 if(process.env.CHROME_BIN)options.executablePath=process.env.CHROME_BIN;
 const b=await chromium.launch(options);
 const out=process.env.SLIME_VISUAL_OUTPUT||'outputs/planet-hazards';
 const url=process.env.SLIME_URL||'http://127.0.0.1:8760/';
 fs.mkdirSync(out,{recursive:true});
 const errors=[],failed=[];
 try{
  for(const viewport of [{width:390,height:844},{width:320,height:568}]){
   const p=await b.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
   p.on('pageerror',err=>{errors.push(err.stack);console.error(err.stack)});
   p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url))failed.push(r.url()+' '+r.status());});
   await p.route('**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
   await p.goto(url);await p.waitForFunction(()=>window.__planetArtQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:35000});
   await p.evaluate(()=>document.fonts.ready);
   for(const [world,kinds] of [[1,['vine','spitter','perfume']],[3,['mine','turret','weaken']],[4,['crust','crystalHeart','eruption']],[5,['vortex','gravPulse','lowGravity']]]){
    await p.evaluate(([id,seed])=>__planetArtQA.prepare(id,100,seed),[world,process.env.PLANET_VISUAL_SEED==null?null:Number(process.env.PLANET_VISUAL_SEED)]);
    await p.locator('#worldStartBtn').tap();
    await p.waitForFunction(world=>__planetArtQA.info()?.world===world&&Array.isArray(__planetArtQA.info()?.kinds),world,{timeout:20000});
    const init=await p.evaluate(()=>__planetArtQA.info());
    for(const kind of kinds)assert(init.kinds.includes(kind),kind+' missing in real run');
    for(const kind of kinds){
     await p.evaluate(kind=>__planetArtQA.focus(kind),kind);
     await p.waitForTimeout(100);
     await p.evaluate(()=>__planetArtQA.render());
     await p.screenshot({path:`${out}/${viewport.width}-${kind}.png`});
     if(viewport.width===390&&['mine','turret','eruption','gravPulse'].includes(kind)){
      await p.evaluate(kind=>__planetArtQA.focus(kind,'fire'),kind);
      await p.screenshot({path:`${out}/390-${kind}-fire.png`});
     }
    }
   }
   for(const [world,kinds] of [[1,['vine','spitter','perfume']],[3,['mine','turret','weaken']],[4,['crust','crystalHeart','eruption']],[5,['vortex','gravPulse','lowGravity']],[6,[]]]){
    await p.evaluate(id=>__planetArtQA.prepare(id,0,512),world);
    await p.locator('#worldStartBtn').tap();
    await p.waitForFunction(id=>__planetArtQA.info()?.world===id&&Array.isArray(__planetArtQA.info()?.kinds),world);
    const replay=await p.evaluate(()=>__planetArtQA.info());
    assert.equal(replay.coreHp,0,'Replay must not restore lost core health');
    assert.deepEqual([...new Set(replay.kinds.filter(x=>x!=='crystalWall'))].sort(),[...kinds].sort(),'Correct replay encounters on world '+world);
   }
   await p.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
  console.log('Planet anomaly visuals: real launch button, 4 worlds × 2 portrait sizes, all 12 hazards, 4 impact frames, all cleared-world replays, unchanged core health, no app errors.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
