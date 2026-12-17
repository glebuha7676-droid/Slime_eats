'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync(process.env.QA_BUNDLE||'game.js','utf8');
const read=(path,rx)=>fs.readFileSync(path,'utf8').match(rx)[1];
const fixtures=read('tools/test_home_console_browser.cjs',/const hook=`([\s\S]*?)`;/)+
  read('tools/test_core_encounter.cjs',/const hook=base\+`([\s\S]*?)`;/)+`
window.__phaseProof={
 start(hp){__consoleQA.home('fire',1);__coreQA.start({hp,energy:100});run.masteryGain=11;},
 sample(){
  this.frames=[];
  const now=performance.now();
  const collect=()=>{
   const p=document.querySelector('#homePlanetsPanel');
   const a=p?.querySelector('.planet-card.is-selected'), m=a?.querySelector('.planet-image');
   if (!a||!m) return;
   const val=k=>parseFloat(a.style.getPropertyValue(k))||0;
   this.frames.push({ms:performance.now()-now,src:m.getAttribute('src'),busy:SlimePlanetCarousel.isBusy(),
      shown:a.classList.contains('is-revealing'),scale:val('--planet-reveal-scale-x'),y:val('--planet-reveal-y'),light:val('--planet-reveal-light'),
      hp:Number(p.querySelector('.planet-hp-track').getAttribute('aria-valuenow')),notice:p.classList.contains('is-struck'),
      rewards:document.querySelectorAll('#homeRewardFlightLayer .home-reward-particle').length});
   if(!this.frames.some(f=>f.busy)||this.frames.at(-1).busy)requestAnimationFrame(collect);
  };
  requestAnimationFrame(collect);
 }
};`;
const body=source.replace('  init().catch(error => {',()=>fixtures+'  init().catch(error => {');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-dev-shm-usage','--no-sandbox']});
 const dir=process.env.QA_OUT||'outputs/live-polish/core';fs.mkdirSync(dir,{recursive:true});
 try {
 for(const [w,h,hp,reduced] of [[390,844,58,false],[320,568,58,false],[390,844,100,false],[320,568,58,true]]){
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:true,deviceScaleFactor:1,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.route(process.env.QA_BUNDLE?'**/game-runtime.js*':'**/game.js*',r=>r.fulfill({contentType:'application/javascript',body}));
  await p.goto(process.env.QA_URL||'http://127.0.0.1:8832/');
  await p.waitForFunction(()=>window.__phaseProof&&document.documentElement.classList.contains('app-ready'));
  await p.evaluate(n=>__phaseProof.start(n),hp);
  await p.waitForFunction(()=>__coreQA.state().hit,null,{timeout:16000});
  assert.equal(await p.evaluate(()=>__coreQA.state().damage),20);
  await p.waitForFunction(()=>__coreQA.state().ended,null,{timeout:20000});
  await p.locator('#continueBtn').click();
  await p.evaluate(()=>__phaseProof.sample());
  if(hp===58&&!reduced){
    await p.waitForFunction(()=>__phaseProof.frames.some(f=>f.light>.72));
    await p.screenshot({path:dir+'/peak-'+w+'.png'});
  }
  await p.waitForFunction(()=>__phaseProof.frames.some(f=>f.notice)&&!SlimePlanetCarousel.isBusy());
  const frames=await p.evaluate(()=>__phaseProof.frames);
  const a=frames.find(f=>f.notice), palette=frames.find(f=>f.src!==frames[0].src);
  const initialRewards=frames.find(f=>f.rewards>0);
  assert(a);
  if(hp===58&&!reduced){
   const lift=frames.find(f=>f.y<-8), rise=frames.find(f=>f.shown), landed=frames.find(f=>f.shown&&f.y>=1);
   const rebound=frames.find(f=>landed&&f.ms>landed.ms&&f.y<-3);
   assert(initialRewards&&rise&&initialRewards.ms<rise.ms,'Actual rewards must burst before the reveal');
   assert(lift&&palette&&landed&&rebound&&lift.ms<palette.ms&&palette.ms<landed.ms,'Rise first, swap under light, land and rebound');
   assert(frames.some(f=>f.scale>1.13&&f.light>.6),'Visible enlargement and glow');
   assert(palette.light>.8,'Art swap should happen at the bright peak');
  }else assert(!frames.some(f=>f.shown||f.light>0),'No lift on ordinary strikes or reduced motion');
  assert.equal(await p.evaluate(()=>__coreQA.state().campaign.cores.home),hp-20);
  assert.equal(await p.evaluate(()=>__coreQA.state().campaign.pending.length),0);
  assert(await p.locator('#homeRewardFlightLayer .home-reward-particle').count()===0);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(dir+'/trace-'+w+'-'+hp+'-'+reduced+'.json',JSON.stringify(frames));
  console.log(w,hp+'→'+(hp-20),reduced?'reduced':'animated','real hit, pending cleared; '+frames.length+' frames');
  await c.close();
 }
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
