/* A/B using bounded animated Canvas scenes from the normal game route, not a physical phone. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const output=process.env.SLIME_PROFILE_OUTPUT;
const definitions=[
 ['baseline',process.env.SLIME_BASE_URL||'http://127.0.0.1:18801/',process.env.SLIME_BASE],
 ['candidate',process.env.SLIME_CANDIDATE_URL||'http://127.0.0.1:18802/',process.env.SLIME_CANDIDATE]
];
if(!output||definitions.some(row=>!row[2]))throw new Error('Set SLIME_BASE, SLIME_CANDIDATE and SLIME_PROFILE_OUTPUT.');
const allScenes=[[5,'vortex','idle'],[5,'gravPulse','fire'],[5,'lowGravity','idle'],[4,'eruption','fire']];
const selected=process.env.SLIME_PROFILE_SCENE;
const chosen=selected?allScenes.filter(row=>row[1]===selected):allScenes;
if(!chosen.length)throw new Error('Unknown SLIME_PROFILE_SCENE');
const repeats=Number(process.env.SLIME_PROFILE_REPEATS||1);
if(!Number.isInteger(repeats)||repeats<1||repeats>8)throw new Error('SLIME_PROFILE_REPEATS must be 1–8.');
const scenes=Array.from({length:repeats},()=>chosen).flat();
const rateList=(process.env.SLIME_PROFILE_RATES||'1,4').split(',').map(Number);
const lowSpec=process.env.SLIME_PROFILE_LOW_SPEC==='1';
const browserOptions={headless:true,executablePath:process.env.CHROME_BIN,args:['--disable-dev-shm-usage']};
const median=(xs,q=.5)=>[...xs].sort((a,b)=>a-b)[Math.floor((xs.length-1)*q)];
const round=x=>Math.round(x*100)/100;
function summarize(a){
 const interval=a.map(z=>z[0]),render=a.map(z=>z[1]);
 return {frames:interval.length,frameP50:round(median(interval)),frameP95:round(median(interval,.95)),
  renderP50:round(median(render)),renderP95:round(median(render,.95)),framesOver50ms:interval.filter(x=>x>50).length};
}
(async()=>{
 const browser=await chromium.launch(browserOptions),all=[];
 try{
 for(const rate of rateList) {
  const candidateFirst=process.env.SLIME_PROFILE_CANDIDATE_FIRST==null
    ? rate>1 : process.env.SLIME_PROFILE_CANDIDATE_FIRST==='1';
  const combos=candidateFirst?[...definitions].reverse():definitions;
  for(const [build,url,repo] of combos){
   const code=fs.readFileSync(repo+'/game.js','utf8');
   const harness=fs.readFileSync(repo+'/tools/test_planet_hazard_visuals_browser.cjs','utf8').match(/const hook=`([\s\S]*?)`;/)[1];
   const addition=`window.__planetArtQA.measure=function(ms){
     let start=null,last=null,rows=[];
     return new Promise(resolve=>requestAnimationFrame(function tick(t){
       if(start===null)start=t;
       const s=performance.now();
       run.planetHazardState.time+=last===null?0:Math.min((t-last)/1000,.065);
       for(const effect of run.planetHazardState.effects||[])effect.age=(.15+(t-start)/1000)%effect.duration;
       renderCanvas(t);
       if(last!==null&&t-start>300)rows.push([t-last,performance.now()-s]);
       last=t;
       if(t-start<ms+300)requestAnimationFrame(tick);else resolve(rows);
     }));
   };`;
   const body=code.replace('  init().catch(error => {',()=>harness+addition+'  init().catch(error => {');
   assert.notEqual(body,code);
   const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,deviceScaleFactor:1.75});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',x=>{if(x.url().startsWith(url)&&x.status()>=400)errors.push(x.url()+': '+x.status());});
   await p.route('**/game.js*',r=>r.fulfill({contentType:'application/javascript',body}));
   if(lowSpec)await p.addInitScript(()=>{
    Object.defineProperty(navigator,'deviceMemory',{value:2});
    Object.defineProperty(navigator,'hardwareConcurrency',{value:4});
   });
   const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate});
   await p.goto(url);await p.waitForFunction(()=>window.__planetArtQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:50000});
   for(const [world,kind,phase] of scenes){
    await p.evaluate(id=>__planetArtQA.prepare(id,100,7241),world);
    await p.locator('#worldStartBtn').tap();
    await p.waitForFunction(w=>__planetArtQA.info()?.world===w,world,{timeout:25000});
    const ready=await p.evaluate(([kind,phase])=>__planetArtQA.focus(kind,phase),[kind,phase]);
    assert.ok(ready.c>0);
    const device=await p.evaluate(()=>({memory:navigator.deviceMemory,threads:navigator.hardwareConcurrency,
      canvasWidth:document.getElementById('physicsCanvas')?.width}));
    if(lowSpec)assert.equal(device.threads,4);
    await p.waitForTimeout(300);
    const data=await p.evaluate(()=>__planetArtQA.measure(1700));
    assert.ok(data.length>=8);
    all.push({build,rate,world,kind,phase,lowSpec,device,...summarize(data)});
    fs.writeFileSync(output,JSON.stringify(all,null,2));
   }
   assert.deepEqual(errors,[]);
   await p.close();
  }
 }
 console.log(JSON.stringify(all));
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
