/* Exercise the shipped mine layout and collision/reward code, with a controlled ore vein. */
'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync(process.env.QA_BUNDLE||'game.js','utf8');
const setup=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
const fixture=setup+`window.__oreQA={
  start(){
    __consoleQA.home('fire',1); save.world=1;carouselWorldId=1;
    session.foods=[foodForMutation('fire',1)];recalcStats();
    startDrop({fromPortal:true});cancelAnimationFrame(run.animationId);
    run.launchEntryUntil=0;run.launchEntryStartedAt=0;run.lastTime=0;
    run.passiveLevels={};run.categoryVisuals={};run.elementalAbilityType=null;run.tutorialPhase=0;
    run.cameraY=163;run.shake=0;run.slime.x=VIEW_W*.56;run.slime.y=run.cameraY+115;
    run.slime.vx=run.slime.vy=0;
    this.headers=run.blocks.filter(b=>[0,5].includes(b.col)&&b.row<11&&!b.special&&!b.hazard);
    run.blocks=this.headers;indexRunBlocks();
    this.base=save.researchUnits;this.moment=performance.now();
  },
  ready(){return runOreIcon?.complete&&runOreIcon.naturalWidth&&runOreIcon.getBoundingClientRect().width;},
  place({outside=false,many=1,preview=false}={}){
    const w=run.cellSize,at=performance.now(),x=run.slime.x,y=run.cameraY+(outside?VIEW_H+240:204);
    const blocks=Array.from({length:many},(_,i)=>({id:90000+i,col:i%6,row:4+Math.floor(i/6),
      x:i===0?x-w/2:(i%6)*w,y:y+Math.floor(i/6)*3,w,h:w,hp:1,maxHp:1,tier:'fragile',flaskTier:2,flaskValue:7}));
    run.blocks=[...this.headers,...blocks];indexRunBlocks();this.block=blocks[0];
    const b=this.block;
    if(preview){renderCanvas(at);return this.state();}
    if(!outside&&many===1){
      run.slime.y=b.y-run.slime.radius+.35;run.slime.vy=300;
      updatePhysics(.01,at);
      this.hit=b.dead===true;
    }else{
      for(const tile of blocks) destroyBlock(tile,'impact',at,1);
      this.hit=blocks.every(tile=>tile.dead);
    }
    // Trying the same destroyed block a second time never credits it again.
    destroyBlock(b,'impact',at,1);flushRunResearchAwards(run);updateRunUI();
    this.moment=run.oreTransfer?.group?.at??performance.now();
    return this.state();
  },
  paint(ms){
    renderCanvas(this.moment+ms);updateRunUI();return this.state();
  },
  resize(){prepareCanvas();},
  pauseShift(delta){shiftRunClock(delta);},
  state(){
    const ore=run.oreTransfer;
    return {hit:this.hit,logical:run.researchData,available:save.researchUnits-this.base,
      duplicatePopup:run.specialEffects.some(e=>e.type==='essenceCollect'),
      saved:(JSON.parse(localStorage.getItem(SAVE_KEY))?.data?.researchUnits??this.base)-this.base,
      display:Number(els.runResearchScore.textContent.replace(/\\s/g,'')),gain:els.runResearchGain.textContent,
      waiting:ore?.unshown||0,lanes:ore?.flights.length||0,points:ore?.group?.sources.length||0,
      target:ore?.target?.x??null,low:isLowPowerDevice(),reduced:menuReducedMotion};
  }
};`;
const attach=body=>body.replace('  init().catch(error => {',()=>fixture+'  init().catch(error => {');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
  for(const [w,h,low,reduced] of [[1280,900,false,false],[390,844,true,false],[320,650,false,true]]){
   const page=await browser.newPage({viewport:{width:w,height:h},isMobile:w<500,hasTouch:w<500,deviceScaleFactor:w<500?2:1,reducedMotion:reduced?'reduce':'no-preference'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(low=>{Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>low?2:8});Object.defineProperty(navigator,'deviceMemory',{get:()=>low?4:8});},low);
   await page.route(process.env.QA_BUNDLE?'**/game-runtime.js*':'**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:attach(source)}));
   await page.goto(process.env.QA_URL||'http://127.0.0.1:8796/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__oreQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
   await page.evaluate(()=>__oreQA.start());
   await page.waitForFunction(()=>__oreQA.ready());
   const before=await page.evaluate(()=>__oreQA.paint(0));
   assert.equal(before.display,0);
   if(process.env.QA_OUT&&w===390){
    await page.evaluate(()=>__oreQA.place({preview:true}));
    await page.screenshot({path:process.env.QA_OUT+'/01-vein.png'});
   }
   const hit=await page.evaluate(()=>__oreQA.place());
   assert.equal(hit.hit,true,'real falling collision should break the vein');
   assert.equal(hit.logical,7);assert.equal(hit.available,7);assert.equal(hit.saved,7);
   assert.equal(hit.display,reduced?7:0,'reduced motion is instant; otherwise wait for arrival');
   if(!reduced){
    assert.equal(hit.duplicatePopup,false,'no +N popup beside the block before arrival');
    const start=await page.evaluate(()=>__oreQA.paint(106));assert.equal(start.lanes,1);
    const flight=await page.evaluate(()=>__oreQA.paint(395));assert.equal(flight.display,0);
    assert(Number.isFinite(flight.target));
    if(process.env.QA_OUT&&w===390){
     await page.evaluate(()=>__oreQA.paint(558));
     await page.screenshot({path:process.env.QA_OUT+'/02-flight.png'});
    }
    const arrive=await page.evaluate(()=>__oreQA.paint(650));
    assert.deepEqual([arrive.display,arrive.waiting,arrive.lanes,arrive.gain],[7,0,0,'+7']);
    if(process.env.QA_OUT&&w===390)await page.screenshot({path:process.env.QA_OUT+'/03-arrival.png'});
    await page.evaluate(()=>__oreQA.start());
    const batch=await page.evaluate(()=>__oreQA.place({many:40}));
    assert.equal(batch.points,14);assert.equal(batch.waiting,280);
    const group=await page.evaluate(()=>__oreQA.paint(106));
    assert.equal(group.lanes,low?2:3);assert.equal(group.display,0);
    await page.evaluate(()=>__oreQA.pauseShift(600));
    assert.equal((await page.evaluate(()=>__oreQA.paint(700))).display,0);
    const settled=await page.evaluate(()=>__oreQA.paint(1500));
    assert.deepEqual([settled.display,settled.logical,settled.saved,settled.waiting],[280,280,280,0]);
   }
   await page.evaluate(()=>__oreQA.start());
   const off=await page.evaluate(()=>__oreQA.place({outside:true}));
   assert.deepEqual([off.display,off.saved,off.points],[7,7,0]);
   assert.deepEqual(errors,[]);
   console.log(`Ore at ${w}px: collision, save, HUD timing, batching, and off-screen handling passed`,{low,reduced});
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
