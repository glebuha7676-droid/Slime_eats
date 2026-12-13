/* Screen-sized and offscreen terrain waves in the actual game runtime.
   The fixture calls the real destroy callback for each synthetic test tile
   to force unusually large simultaneous batches. Run normal-impact tests
   separately to cover player collisions. */
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync(process.env.QA_BUNDLE||'game.js','utf8');
const before=process.env.QA_BASE&&fs.readFileSync(process.env.QA_BASE,'utf8');
const setup=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
const fixture=setup+`window.__destructionQA={
  start(world) {
    __consoleQA.home('fire',1);
    const planet=PLANETS.forWorld(world);
    save.planetCampaign=PLANETS.normalize({unlocked:PLANETS.ids,selected:planet.id});
    save.world=world;carouselWorldId=world;
    session.foods=[foodForMutation('fire',1)];recalcStats();
    startDrop({fromPortal:true});cancelAnimationFrame(run.animationId);
    run.launchEntryUntil=0;run.launchEntryStartedAt=0;run.lastTime=0;
    run.passiveLevels={};run.categoryVisuals={};run.elementalAbilityType=null;run.tutorialPhase=0;
    run.cameraY=163;run.slime.y=run.cameraY+115;run.slime.x=VIEW_W*.5;
    run.slime.vx=run.slime.vy=0;
    this.headers=run.blocks.filter(b=>[0,5].includes(b.col)&&b.row<11&&!b.special&&!b.hazard);
    run.blocks=this.headers;indexRunBlocks();
    this.eligible=run.embeddedVeins;
    renderCanvas(performance.now());
  },
  sprites(){
    const assets=WORLD_SPRITES[run.worldId];
    return !!assets&&Object.values(assets).filter(s=>!s.complete).length===0;
  },
  wave(total,cause,serial){
    const tiles=[],w=run.cellSize,at=performance.now();
    const before=run.researchData;
    for(let i=0;i<total;i++){
      const n=(i+serial)%3, col=i%6,row=Math.floor(i/6),flaskTier=i%7===0?2:0;
      tiles.push({id:90000+serial*total+i,col,row,x:col*w,y:190+row*w,w,h:w,
       hp:n+1,maxHp:n+1,tier:['dense','hard','reinforced'][n],flaskTier,flaskValue:flaskTier?3:0});
    }
    run.blocks=[...this.headers,...tiles];indexRunBlocks();
    for(const block of tiles){block.hp=0;destroyBlock(block,cause,at,block.maxHp);}
    return {dead:tiles.every(x=>x.dead),reward:run.researchData-before,
      particles:run.particles.length, terrain:run.particles.filter(p=>p.kind==='terrainFracture').length,
      accents:run.specialEffects.filter(e=>['terrainFracture','blockBreak','blockAsh'].includes(e.type)).length,
      budget:run.destructionVfx?.live||0};
  },
  tick(dt){updateParticles(dt);updateSpecialEffects(dt);renderCanvas(performance.now());},
  live(){return run.particles.length}
};`;
const attach=body=>body.replace('  init().catch(error => {',()=>fixture+'  init().catch(error => {');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
 for(const [label,body] of [...(before?[['before',before]]:[]),['optimized',source]]){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,
     ...(process.env.RECORD&&label==='optimized'?{recordVideo:{dir:process.env.QA_OUT||'/tmp/slime-fast-qa',size:{width:390,height:844}}}:{})});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const session=await c.newCDPSession(p);
  await session.send('Emulation.setCPUThrottlingRate',{rate:+(process.env.THROTTLE||6)});
  await p.route(process.env.QA_BUNDLE?'**/game-runtime.js*':'**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:attach(body)}));
  await p.goto(process.env.QA_URL||'http://127.0.0.1:8796/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__destructionQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  const results=[];
  for(const [world,cause] of [[1,'impact'],[3,'impact'],[4,'fire'],[5,'planetMineBlast'],[6,'impact']]){
   await p.evaluate(id=>__destructionQA.start(id),world);
   await p.waitForFunction(()=>__destructionQA.sprites());
   const stats=await p.evaluate(async ({cause,record})=>{
    const rendered=[],spawn=[],samples=[],d=__destructionQA;
    await new Promise(resolve=>{
     let n=0,previous=0;
     const step=now=>{
      if(previous)rendered.push(now-previous);
      previous=now;
      if(n%7===0&&n<28){
       const a=performance.now();
       samples.push(d.wave(144,cause,n/7));
       spawn.push(performance.now()-a);
      }
      d.tick(1/60); n++;
      if(n<(record?64:50))requestAnimationFrame(step);
      else resolve();
     };
     requestAnimationFrame(step);
    });
    const percentile=(a,p)=>[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))];
    return {samples,p95FrameMs:percentile(rendered,.95),p50SpawnMs:percentile(spawn,.50),eligible:d.eligible};
   },{cause,record:!!process.env.RECORD});
   const max=key=>Math.max(...stats.samples.map(s=>s[key]));
   const returnValue={world,cause,particles:max('particles'),terrain:max('terrain'),accents:max('accents'),
      budget:max('budget'),p95FrameMs:stats.p95FrameMs,p50SpawnMs:stats.p50SpawnMs};
   results.push(returnValue);
   assert(stats.samples.every(s=>s.dead&&s.reward===(stats.eligible?63:0)),JSON.stringify(stats));
   if(label==='optimized'){
    assert(max('budget')<=38&&max('terrain')<=38&&max('particles')<=56,JSON.stringify(returnValue));
    assert(max('accents')<=3,JSON.stringify(returnValue));
    if(cause==='impact')assert(max('terrain')>0,'A heavy burst still shows some terrain shards');
   }
  }
  assert.deepEqual(errors,[]);
  console.log(label,JSON.stringify(results));
  await c.close();
  if(process.env.RECORD&&label==='optimized')console.log(await p.video().path());
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
