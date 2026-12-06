/* Local browser gameplay benchmark. Start an HTTP server at repository root.
 * BASELINE_DIR may point to a pristine before checkout/fixture for identical media.
 * Never used by production.
 */
const fs = require('node:fs');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

const origin = process.env.PERF_URL || 'http://127.0.0.1:8788/';
const mode = process.env.PERF_DEVICE || 'both';
const canvases = ['renderCanvas', 'drawBlock', 'drawBlockTransitions', 'drawBackground', 'drawSlime', 'updatePhysics', 'updateRunUI', 'drawMenuSlime'];
const instrumentation = `
  window.__bench = { frame: [], work: {}, rendered: 0 };
  const measure = fn => {
    const name=fn.name;
    return function(...args) {
      const start=performance.now();
      try { return fn.apply(this,args); }
      finally {
        const bucket=window.__bench.work[name] ||= { calls:0, total:0 };
        bucket.calls++;bucket.total+=performance.now()-start;
        if(name==='renderCanvas')window.__bench.rendered++;
      }
    };
  };
  ${canvases.map(n=>`${n}=measure(${n});`).join('\n')}
  window.__benchState=()=>run ? { depth: run.maxDepth, energy: run.energy, particles: run.particles.length, width:els.canvas.width, height:els.canvas.height, screen: document.body.dataset.screen } : null;
`;
const hook = source => {
  const marker = '  init().catch(error => {';
  if (!source.includes(marker)) throw new Error('Unsupported runtime source');
  return source.replace(marker, instrumentation+marker);
};
const pct=(times,p)=>[...times].sort((a,b)=>a-b)[Math.min(times.length-1,Math.floor(times.length*p))];
async function startRun(page) {
  await page.waitForFunction(()=>window.SlimeGameDebug && document.documentElement.classList.contains('app-ready'));
  await page.locator('#worldStartBtn').click({timeout:10000});
  try { await page.waitForFunction(()=>document.body.dataset.screen==='drop', null, {timeout:14000}); }
  catch(e) {console.error(await page.evaluate(()=>({screen:document.body.dataset.screen,body: document.body.innerText.slice(0,2000), button:document.getElementById('worldStartBtn').disabled})));throw e;}
}
async function bench(browser, title, root, tier) {
  const mobile = tier === 'slow-mobile';
  const context = await browser.newContext({ viewport:mobile?{width:390,height:844}:{width:1280,height:900},
    deviceScaleFactor:mobile?2:1, isMobile:mobile, hasTouch:mobile, reducedMotion:'no-preference' });
  try {
    await context.addInitScript(()=>{
      let seed=37419;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      if(!localStorage.getItem('slime_feed_and_fall_save')) localStorage.setItem('slime_feed_and_fall_save', JSON.stringify({
        schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},unlockedMutations:['fire'],mutationLevels:{fire:3},activeMutationPool:['fire'],selectedMutation:'fire',researchUnits:300,sound:false
      }));
    });
    const page = await context.newPage(), errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    const session=await context.newCDPSession(page);
    if (mobile) await session.send('Emulation.setCPUThrottlingRate',{rate:4});
    if(process.env.PERF_NETWORK==='1')await session.send('Network.emulateNetworkConditions',{
      offline:false,latency:80,downloadThroughput:12*1000*1000/8,uploadThroughput:3*1000*1000/8
    });
    const files=['game.js','js/core/boot-loader.js','js/ui/anomaly-energy-hud.js','js/ui/run-ability-hud.js'];
    const scripts=new Map(files.map(file=>[file,fs.readFileSync(path.join(root,file),'utf8')]));
    await page.route(url=>files.some(file=>url.pathname.endsWith('/'+file)),route=>{
      const file=files.find(file=>new URL(route.request().url()).pathname.endsWith('/'+file)),source=scripts.get(file);
      return route.fulfill({contentType:'application/javascript',body:file==='game.js'?hook(source):source});
    });
    await page.goto(origin);
    await page.waitForFunction(()=>window.SlimeGameDebug && document.documentElement.classList.contains('app-ready'),null,{timeout:90000});
    const boot=await page.evaluate(()=>{
      const external=performance.getEntriesByType('resource').filter(e=>e.name.includes('/assets/'));
      return {ms:Number(document.documentElement.dataset.bootMs), assets:external.length, bytes:external.reduce((n,e)=>n+e.transferSize,0)};
    });
    if(process.env.PERF_NETWORK==='1')await session.send('Network.emulateNetworkConditions',{
      offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1
    });
    await startRun(page);
    const results=await page.evaluate(async ()=>{
      await new Promise(resolve=>setTimeout(resolve,300));
      const first=window.__benchState();
      window.__bench={frame:[],work:{},rendered:0,mutations:0};
      const root=document.querySelector('#dropScreen');
      const watch=new MutationObserver(records=>window.__bench.mutations+=records.length);
      watch.observe(root,{subtree:true,attributes:true,characterData:true,childList:true});
      const start=performance.now();
      let previous=0;
      await new Promise(resolve=>{
        const sample=now=>{
          if(previous)window.__bench.frame.push(now-previous);
          previous=now;
          if(now-start>=3500)resolve();else requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      watch.disconnect();
      return {...window.__bench,first,last:window.__benchState(),elapsed:performance.now()-start};
    });
    assert.deepEqual(errors,[]);
    assert(results.rendered>5, 'Measured real game frames');
    assert.equal(results.last?.screen,'drop','Stayed in gameplay for timed recording');
    const { frame, ...rest }=results;
    return { title, tier, boot, ...rest, fps:+(1000*rest.rendered/rest.elapsed).toFixed(2), frameP50:pct(frame,.5), frameP95:pct(frame,.95) };
  } finally { await context.close(); }
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,
    args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const tests=process.env.BASELINE_DIR?[['baseline',process.env.BASELINE_DIR]]:[];
    tests.push(['current','.']);
    const results=[];
    for(const device of mode==='both'?['desktop','slow-mobile']:[mode])for(const [title,root] of tests){
      const result=await bench(browser,title,root,device);
      results.push(result);console.log(JSON.stringify(result));
    }
    if(process.env.PERF_OUT)fs.writeFileSync(process.env.PERF_OUT,JSON.stringify(results,null,2));
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
