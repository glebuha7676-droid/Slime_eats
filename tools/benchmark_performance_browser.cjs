const {chromium}=require('playwright');
const fs=require('node:fs');const assert=require('node:assert/strict');
// Usage: CHROME_PATH=/path/to/chromium node tools/benchmark_performance_browser.cjs <release URL> <output basename> [network|profile]
const url=process.argv[2],output=process.argv[3],mode=process.argv[4]||'profile',sampling=mode==='profile';
if(!url||!output)throw new Error('Provide a built release URL and an output basename');
const testSave={schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},unlockedMutations:['fire'],mutationLevels:{fire:2},activeMutationPool:['fire'],researchUnits:300,sound:false};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:process.env.BENCH_GITHUB_HOST?['--host-resolver-rules=MAP perf-preview.github.io 127.0.0.1']:[]});try{
 const envs=sampling?[1,4,4,4]:[4,4,4],out=[];
 for(const [idx,rate] of envs.entries()){
 const c=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1.75,hasTouch:true,isMobile:true});
 const p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().includes('/assets/'))errors.push(r.status()+' '+r.url());});
 await c.addInitScript(testSave=>{
   localStorage.setItem('slime_feed_and_fall_save',JSON.stringify(testSave));
   let seed=0x9e3779b9;
   Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
   performance.setResourceTimingBufferSize(4000);
   window.__check={};
   window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,
     getPlayer:async()=>null, features:{LoadingAPI:{ready(){window.__check.sdkReady=performance.now()}},GameplayAPI:{start(){},stop(){}}}})};
   window.__meas={run:[],menu:[],overlayClips:0};
   const obs=new PerformanceObserver(entries=>{for(const e of entries.getEntries()){window.__check.long??=[];window.__check.long.push([e.startTime,e.duration]);}});
   obs.observe({type:'longtask',buffered:true});
 },testSave);
 const cdp=await c.newCDPSession(p);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate});
 if(!sampling){
   await cdp.send('Network.enable');
   await cdp.send('Network.setCacheDisabled',{cacheDisabled:false});
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:1500000,uploadThroughput:550000,connectionType:'cellular4g'});
 } else{
   await p.route('**/game-runtime.js?*',async(route)=>{
    const response=await route.fetch(),source=await response.text();
    const body=source.replace(/function (renderCanvas|drawMenuSlime)\(timestamp\) \{/g,(m,n)=>`function ${n}(timestamp){ const t=performance.now();try{return __${n}(timestamp);}finally{window.__meas.${n==='renderCanvas'?'run':'menu'}.push([timestamp,performance.now()-t]);}} function __${n}(timestamp) {`);
    const tracked=body.replace(/(function drawBlockElementalOverlay\(block, sy, timestamp\) \{[\s\S]*?)(ctx\.clip\(\);)/,
      '$1window.__meas.overlayClips++;$2');
    await route.fulfill({response,body:tracked});
   });
 }
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
 const boot=await p.evaluate(()=>{
   const ms=window.__check.sdkReady;
   const resources=performance.getEntriesByType('resource').filter(e=>e.responseEnd<=ms);
   const asset=resources.filter(e=>e.name.includes('/assets/'));
   const total=xs=>Math.round(xs.reduce((x,e)=>x+e.transferSize,0));
   return {ms,requests:resources.length,asset:asset.length,assetBytes:total(asset),bytes:total(resources),
     long:(window.__check.long??[]).filter(([a])=>a<ms),
     assets:asset.map(e=>[new URL(e.name).pathname,e.transferSize,e.responseEnd]).sort((a,b)=>b[1]-a[1]).slice(0,20)};
 });
 let phases={};
 const enterRun=async()=>{
   const a=await p.locator('.conveyor-food-pick').boundingBox(),b=await p.locator('#slime').boundingBox();
   await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();
   await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await p.mouse.up();
   await p.waitForFunction(()=>!document.getElementById('worldStartBtn').disabled);
   const started=Date.now();await p.locator('#worldStartBtn').click();
   await p.waitForFunction(()=>document.body.dataset.screen==='drop');
   phases.firstRun=Date.now()-started;
   phases.readyToDrop=await p.evaluate(()=>performance.now());
 };
 if(!sampling)await enterRun();
 if(sampling){
   await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});await cdp.send('Profiler.start');
   const homeStart=await p.evaluate(()=>performance.now());await p.waitForTimeout(1250);
   const homeEnd=await p.evaluate(()=>performance.now());const home=await cdp.send('Profiler.stop');
   fs.writeFileSync(output+'-home-'+idx+'-'+rate+'.json',JSON.stringify(home.profile));
   await enterRun();
   await p.waitForTimeout(380);
   await cdp.send('Profiler.start');
   await p.keyboard.down('ArrowLeft');await p.waitForTimeout(700);await p.keyboard.up('ArrowLeft');
   await p.keyboard.down('ArrowRight');await p.waitForTimeout(700);await p.keyboard.up('ArrowRight');
   await p.waitForTimeout(2000);
   const run=await cdp.send('Profiler.stop');fs.writeFileSync(output+'-run-'+idx+'-'+rate+'.json',JSON.stringify(run.profile));
   const shot=output+'-run-'+idx+'-'+rate+'.jpg';await p.screenshot({path:shot,quality:90});
   const data=await p.evaluate(()=>window.__meas);
   const q=(a,r)=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)*r)]||0;
   const stats=rows=>({count:rows.length,p50:q(rows.map(r=>r[1]),.5),p95:q(rows.map(r=>r[1]),.95),
     frame95:q(rows.slice(1).map((r,i)=>r[0]-rows[i][0]),.95)});
   phases.menu=stats(data.menu.filter(([ts])=>ts>=homeStart&&ts<homeEnd));
   phases.run=stats(data.run);
   phases.overlayClipsPerFrame=data.overlayClips/Math.max(1,data.run.length);
 }
 assert.deepEqual(errors,[]);
 console.log({boot:{ms:Math.round(boot.ms),requests:boot.requests,assetBytes:boot.assetBytes,bytes:boot.bytes},phases,rate});
 out.push({boot,phases,rate});fs.writeFileSync(output+'.json',JSON.stringify(out,null,2));await c.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
