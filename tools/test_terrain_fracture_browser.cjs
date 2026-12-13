/* Real physics and rendering in the production bundle. The fixture selects each
   planet, stages generated tiles in view, and places the avatar above each tile.
   It never calls destroyBlock/resolveBlockHit to manufacture a collision. */
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const source=fs.readFileSync(process.env.QA_BUNDLE||'game.js','utf8');
const setup=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
const fixture=setup+`window.__terrainQA={
  start(world) {
    __consoleQA.home('fire',1);
    const planet=PLANETS.forWorld(world);
    save.planetCampaign=PLANETS.normalize({unlocked:PLANETS.ids,selected:planet.id});
    save.world=world;carouselWorldId=world;
    session.foods=[foodForMutation('fire',1)];recalcStats();
    startDrop({fromPortal:true});cancelAnimationFrame(run.animationId);
    run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.lastTime=0;run.nextFrameAt=0;
    run.passiveLevels={};run.categoryVisuals={};run.elementalAbilityType=null;run.tutorialPhase=0;
    // Keep an actual generated block of each class and its native sprite; the
    // side banks frame the fixture but don't interfere with the test drop.
    const all=run.blocks;
    const fixture=['dense','hard','reinforced'].map((tier,i)=>{
      const b=all.find(b=>b.tier===tier&&!b.hazard&&!b.planetHazard&&!b.special&&b.maxHp===i+1);
      if(!b)throw Error('Missing fixture terrain '+world+' '+tier);
      Object.assign(b,{row:4,col:1+i,x:run.cellSize*(1+i),y:190+run.cellSize*4,
        flaskTier:i===1?2:0,flaskValue:i===1?3:0,flaskGranted:false});
      return b;
    });
    const terrain=all.filter(b=>!fixture.includes(b)&&[0,5].includes(b.col)&&b.row<9&&!b.hazard&&!b.special&&!b.planetHazard);
    run.blocks=[...terrain,...fixture];indexRunBlocks();
    run.cameraY=168;run.slime.y=run.cameraY+115;run.slime.x=VIEW_W*.5;
    run.slime.vx=run.slime.vy=0;
    run.particles.length=0;run.specialEffects.length=0;
    this.blocks=fixture;
    renderCanvas(performance.now());
  },
  sprites(){
    return this.blocks.every(b=>{const s=worldBlockArtwork(b,performance.now())?.sprite;return s?.complete&&s.naturalWidth;});
  },
  landing(i) {
    const b=this.blocks[i],s=run.slime;
    s.x=b.x+b.w/2;s.y=b.y-s.radius-8;
    s.vx=0;s.vy=215;
    resetFallMomentum(run);run.flightDistance=0;run.lastTime=0;run.nextFrameAt=0;
    cancelAnimationFrame(run.animationId);run.animationId=requestAnimationFrame(gameFrame);
  },
  state(i) {
    const b=this.blocks[i];
    return {xy:[run.slime.x, run.slime.y,run.slime.vy,b.x,b.y,run.cameraY],ended:run.ended, hp:b.hp,dead:b.dead===true,crack:b.visualCrackStage||0,pose:b.rockBreakPose?.duration||0,
      particles:run.particles.filter(p=>p.kind==='terrainFracture').length,
      materials:run.specialEffects.filter(p=>p.type==='terrainFracture').map(p=>p.material),
      essence:run.specialEffects.filter(p=>p.type==='essenceCollect').length,
      amount:run.researchData,broken:run.blocksDestroyed,loaded:TERRAIN_CRACKS?.stats(),
      terrain:run.particles.filter(p=>p.kind==='terrainFracture').map(p=>p.fx)};
  },
  protect(){
    const b=this.blocks[0], row=TERRAIN_FX.material(run.worldId,b);
    return Boolean(row)&&['hazard','planetHazard','special','frozen','elementalSnow','elementalGolden'].every(k=>!TERRAIN_FX.material(run.worldId,{...b,[k]:true}));
  },
  stop(){cancelAnimationFrame(run.animationId)}
};`;
const body=source.replace('  init().catch(error => {',()=>fixture+'  init().catch(error => {');
assert.notEqual(body,source);
const expected={1:['gel','stone','quartz'],3:['wafer','chocolate','candy'],4:['ash','magma','basalt'],5:['cloud','sky','gold'],6:['porous','veined','core']};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
 for(const [w,h] of (process.env.WIDTH?[[+process.env.WIDTH,+process.env.WIDTH<400?844:900]]:[[390,844],[1280,900]])){
  const mobile=w<600,out=process.env.QA_OUT||'/tmp/slime-terrain-qa';
  fs.mkdirSync(out,{recursive:true});
  const context=await browser.newContext({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,
    ...(process.env.RECORD?{recordVideo:{dir:out,size:{width:w,height:h}}}:{})});
  const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
  if(process.env.THROTTLE){const c=await context.newCDPSession(page);await c.send('Emulation.setCPUThrottlingRate',{rate:4});}
  await page.route(process.env.QA_BUNDLE?'**/game-runtime.js*':'**/game.js*',r=>r.fulfill({contentType:'application/javascript',body}));
  await page.goto(process.env.QA_URL||'http://127.0.0.1:8795/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__terrainQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  for(const world of (process.env.WORLD?[+process.env.WORLD]:[1,3,4,5,6])){
   await page.evaluate(world=>__terrainQA.start(world),world);
   await page.waitForFunction(()=>__terrainQA.sprites());
   assert(await page.evaluate(()=>__terrainQA.protect()),'Elemental and hazard exclusions');
   await page.waitForTimeout(process.env.RECORD?320:100);
   for(let i=0;i<3;i++){
    for(let n=i+1;n>0;n--){
     await page.evaluate(i=>__terrainQA.landing(i),i);
     await page.waitForFunction(([i,hp])=>__terrainQA.state(i).hp===hp,[i,n-1],{timeout:2600}).catch(async e=>{console.error(world,i,n,errors,await page.evaluate(i=>__terrainQA.state(i),i));throw e;});
     if(n>1){
      await page.waitForFunction(([i,crack])=>__terrainQA.state(i).crack===crack,[i,i+2-n]);
      await page.waitForTimeout(process.env.RECORD?260:75);
     }
    }
    const s=await page.evaluate(i=>__terrainQA.state(i),i);
    assert.equal(s.dead,true);assert.equal(s.broken,i+1);
    assert.equal(s.pose,i===0?60:83);
    assert(s.particles>0&&s.particles<=(mobile?45:72),JSON.stringify(s));
    assert(s.materials.includes(expected[world][i]),'Expected material '+expected[world][i]+': '+JSON.stringify(s));
    if(i===1){assert.equal(s.amount,3);assert(s.essence<=1,'No duplicated vein effect');}
    await page.waitForTimeout(process.env.RECORD?500:100);
    // Stop only after the actual contact renderer had time to paint the effect.
    await page.evaluate(()=>__terrainQA.stop());
   }
   console.log(w,h,world,expected[world].join('/'),'normal collisions, crack stages, native vein payout and VFX limits passed');
  }
  assert.deepEqual(errors,[]);
  await context.close();
  if(process.env.RECORD)console.log(await page.video().path());
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
