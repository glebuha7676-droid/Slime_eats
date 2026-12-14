/* Browser check of planet silhouettes and the return from a run. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const model=require('../js/config/planet-campaign.js');
assert.deepEqual([100,76,75,51,50,26,25,1,0].map(model.artStage),[100,100,100,100,50,50,50,50,0]);
assert.deepEqual([100,76,75,51,50,26,25,1,0].map(model.stage),[100,100,75,75,50,50,25,25,0]);
assert.deepEqual(model.milestones,[75,50,25,0]);
const source=fs.readFileSync('game.js','utf8');
const payoutHook=fs.readFileSync('tools/test_planet_payout_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
const hook=payoutHook+`
window.__planetStageQA={
  async open(id,hp){
    __payoutQA.home({id,hp});
    const planet=PLANETS.get(id), images=ensureWorldBackgroundLayers(planet.worldId);
    await Promise.all(images.map(({image})=>image.decode()));
    const main=document.querySelector('.planet-card.is-selected .planet-image');
    await main.decode();
    return {image:main.getAttribute('src'), bg:images.map(({image})=>image.src), hp: worldInfectionHp(planet.worldId),
       stage:worldInfectionStage(planet.worldId)};
  },
  async descend(){
    session.foods=[session.offer.find(Boolean)];recalcStats();startDrop({fromPortal:true});
    const expected=PLANETS.artStage(worldInfectionHp(run.worldId));
    if(run.backgroundStage!==expected)throw new Error('Unexpected stored art stage');
    await Promise.all(ensureWorldBackgroundLayers(run.worldId,run.backgroundStage).map(({image})=>image.decode()));
    await Promise.all(ensureWorldBackgroundLayers(run.worldId,0).map(({image})=>image.decode()));
    // Freeze only the simulation object for comparable background stills. The
    // renderer, its parallax data and the run's selection are all production.
    cancelAnimationFrame(run.animationId);
    run.portalEntry=null;run.launchEntryStartedAt=0;run.launchEntryUntil=0;
    run.cameraY=180;renderCanvas(performance.now());
    return run.backgroundStage;
  }
};`;
const dest=process.env.QA_OUTPUT||'/tmp/slime-stages-proof';
const url=process.env.PREVIEW_URL||'http://127.0.0.1:8779/';
fs.mkdirSync(dest,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',
  headless:true,args:['--disable-dev-shm-usage','--no-sandbox']});
 try{
 for(const [width,height,film] of [[320,568,false],[390,844,true]]){
   const viewport={width,height};
   const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,
     ...(film&&!process.env.NO_FILM?{recordVideo:{dir:dest,size:viewport}}:{})});
   const p=await context.newPage(),video=p.video(),errors=[];
   p.on('pageerror',err=>errors.push(err.message));
   await p.route('**/game.js*',route=>route.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.__planetStageQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:55000});
   if(!film) for(const [id,folder] of [['home','slime'],['candy','candy'],['magma','magma'],['desert','sky'],['source','asteroid']]){
     for(const [hp,expected] of [[100,100],[75,100],[51,100],[50,50],[25,50],[1,50],[0,0]]){
       const status=await p.evaluate(([id,hp])=>__planetStageQA.open(id,hp),[id,hp]);
       const tail=expected&&id!=='source'?`-influence-${expected}.webp`:'.webp';
       assert.equal(status.hp,hp);assert.equal(status.stage,expected);
       assert(new URL(status.image,p.url()).pathname.endsWith(`/assets/worlds/${folder}/planet${tail}`),status.image);
       assert(new URL(status.bg[0]).pathname.endsWith(`/assets/worlds/${folder}/background/far.webp`));
       assert(new URL(status.bg[1]).pathname.endsWith(`/assets/worlds/${folder}/background/near.webp`));
       assert.equal(await p.locator('.planet-hp-phases>i').count(),2);
       const images=p.locator('.planet-card.is-selected .planet-sphere img:not(.planet-lock)');
       assert.equal(await images.count(),1);
       if(expected===50&&hp===50&&id!=='source'){
         await p.waitForTimeout(360);
         await p.locator('#homePlanetsPanel').screenshot({path:path.join(dest,`planet-${folder}-50.png`)});
       }
       if(id==='magma' && [100,50,0].includes(hp)){
         assert.equal(await p.evaluate(()=>__planetStageQA.descend()),expected);
         await p.screenshot({path:path.join(dest,`mine-magma-${hp}.png`)});
       }
     }
   }
   if(film){
     await p.evaluate(()=>__planetStageQA.open('desert',75));
     await p.waitForTimeout(600);
     await p.evaluate(()=>__payoutQA.complete({won:true,damage:25}));
     const button=p.locator('#continueBtn');
     await p.waitForFunction(()=>!document.getElementById('continueBtn').disabled,null,{timeout:20000});
     await button.tap();
     await p.waitForFunction(()=>{
       const sprite=document.querySelector('.planet-card.is-selected .planet-image');
       return SlimePlanetCarousel.isBusy()&&sprite.complete&&sprite.naturalWidth&&sprite.currentSrc.includes('-50.webp');
     },null,{timeout:8000});
     assert.equal(await p.locator('.planet-core-value>b').textContent(),'50%');
     await p.waitForFunction(()=>!SlimePlanetCarousel.isBusy(),null,{timeout:8000});
     assert.equal(await p.locator('.planet-core-value>b').textContent(),'50%');
     assert.match(await p.locator('.planet-card.is-selected .planet-image').getAttribute('src'),/planet-influence-50\.webp/);
     await p.waitForTimeout(500);
     await p.evaluate(()=>__payoutQA.complete({won:true,damage:50}));
     await p.waitForFunction(()=>!document.getElementById('continueBtn').disabled,null,{timeout:20000});
     await button.tap();
     await p.waitForFunction(()=>{
       const sprite=document.querySelector('.planet-card.is-selected .planet-image');
       return SlimePlanetCarousel.isBusy()&&sprite.complete&&sprite.naturalWidth&&sprite.currentSrc.includes('/planet.webp');
     },null,{timeout:8000});
     await p.waitForFunction(()=>!SlimePlanetCarousel.isBusy(),null,{timeout:8000});
     await p.locator('.planet-cleared-status:not([hidden])').waitFor();
     assert.match(await p.locator('.planet-card.is-selected .planet-image').getAttribute('src'),/\/planet\.webp/);
     await p.waitForTimeout(500);
   }
   assert.deepEqual(errors,[]);
   console.log(`Planet silhouettes ${width}×${height}: PASS`);
   await context.close();
   if(video){const old=await video.path();fs.renameSync(old,path.join(dest,'stages.webm'));}
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
