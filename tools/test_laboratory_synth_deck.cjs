const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
const key='slime_feed_and_fall_save',base=process.env.QA_URL||'http://127.0.0.1:8787/';
const chrome=process.env.CHROMIUM_PATH||'/tmp/chromium';
const fixture={schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:2},activeMutationPool:['fire'],researchUnits:300,sound:true};
(async()=>{const b=await chromium.launch({executablePath:chrome,args:['--autoplay-policy=no-user-gesture-required']});const report={};
const output=(process.env.QA_OUT||'outputs/lab-synth-deck').replace(/\/$/,'');
fs.mkdirSync(output,{recursive:true});
try{for(const cfg of [{w:390,h:844},{w:320,h:568,reduced:true},{w:844,h:390,landscape:true},{w:390,h:844,low:true}]){
 const c=await b.newContext({viewport:{width:cfg.w,height:cfg.h},isMobile:!cfg.landscape,hasTouch:true,deviceScaleFactor:1.75,reducedMotion:cfg.reduced?'reduce':'no-preference'});
 const p=await c.newPage();p.setDefaultTimeout(10500);
 const errors=[],sounds=[],bad=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base)&&!r.url().includes('sdk.js'))bad.push(r.url()+': '+r.status());});
 await c.addInitScript(({key,seed})=>{
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed));
  window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
  const original=HTMLMediaElement.prototype.play;window.qaSounds=[];
  HTMLMediaElement.prototype.play=function(){const r={url:this.src,t:performance.now()};qaSounds.push(r);const p=original.call(this);p?.then(()=>{r.actual=true;},()=>{});return p;};
 },{key,seed:{...fixture,researchUnits:cfg.low?0:300}});
 await p.goto(base,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
 const state=()=>p.evaluate(key=>{const x=JSON.parse(localStorage.getItem(key));const s=x.data||x;return {r:s.researchUnits,mutations:s.unlockedMutations,pool:s.activeMutationPool};},key);
 await p.locator('.mutation-lab-button').tap();
 const pane=p.locator('#labSynthesisPane');await pane.waitFor();
 const section=await pane.boundingBox();const before=await state();
 if(cfg.low){
  assert(await p.locator('#labUnlockMutation').isDisabled());assert.match(await p.locator('.lab-synth-hint').textContent(),/Не хватает/);
  const x=await state();assert.equal(before.r,x.r);await c.close();report.low=true;continue;
 }
 const flap=p.locator('.lab-synth-change');await flap.tap();
 await p.locator('#labSynthesisPicker[open]').waitFor();
 const chosen=p.locator('#labSynthesisPicker [data-synthesis-candidate="electric"]');
 if(await chosen.isVisible())await chosen.tap();
 else await p.locator('#labSynthesisPicker [data-synthesis-candidate]').first().tap();
 await p.locator('#labSynthesisPicker[open]').waitFor({state:'hidden'});
 if(!cfg.landscape){
  const next=p.locator('.lab-synth-arrow:not(.is-prev)');const previous=p.locator('.lab-synth-arrow.is-prev');
  const label=await p.locator('.lab-synth-summary h3').textContent();
  if(await next.isEnabled()){await next.focus();await p.keyboard.press('Enter');assert.notEqual(await p.locator('.lab-synth-summary h3').textContent(),label);await previous.tap();assert.equal(await p.locator('.lab-synth-summary h3').textContent(),label);}
 }
 await p.waitForTimeout(330);
 const label=cfg.w+'x'+cfg.h;
 const props=await p.evaluate(()=>{
 const e=document.querySelector('#labSynthesisPane'),o=document.querySelector('#panelOverlay'),m=document.querySelector('.lab-synthesis-machine'),p=document.querySelector('#labUnlockMutation');
 const r=x=>{const y=x.getBoundingClientRect();return [y.x,y.y,y.width,y.height];};const btn=document.querySelector('.lab-synth-change');
 return {overlay:getComputedStyle(o).backgroundColor,frameWidth:getComputedStyle(o.querySelector('.panel-modal')).borderTopWidth,machine:r(m),pane:r(e),action:r(p),swap:r(btn),art:getComputedStyle(m.querySelector('.lab-synthesis-housing')).backgroundImage,startLamp:getComputedStyle(m.querySelector('.lab-dock-lamp'),'::after').opacity};
 });
 assert.match(props.art,/synth-deck\/reactor/);assert.match(props.overlay,/0.18/);assert.equal(props.startLamp,'0');
 assert(props.machine[2]>=150&&Math.abs(props.machine[2]-props.machine[3])<=1,JSON.stringify(props));
 assert(props.swap[2]>=40);assert(props.action[2]>150);
 const fitted=await p.evaluate(async()=>{
  const machine=document.querySelector('.lab-synthesis-machine');
  const emblem=machine.querySelector('.lab-dock-emblem');
  const socket=machine.querySelector('.lab-synth-socket');
  const swap=machine.querySelector('.lab-synth-change');
  await emblem.decode();
  const frame=machine.getBoundingClientRect(), art=emblem.getBoundingClientRect();
  const hit=socket.getBoundingClientRect(), change=swap.getBoundingClientRect();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(emblem,0,0,128,128);
  const pixels=ctx.getImageData(0,0,128,128).data;
  const cx=frame.left+frame.width*.5555,cy=frame.top+frame.height*.1819;
  let radius=0;
  for(let y=0;y<128;y++) for(let x=0;x<128;x++){
   if(pixels[(y*128+x)*4+3]<49)continue;
   radius=Math.max(radius,Math.hypot(art.left+(x+.5)*art.width/128-cx,art.top+(y+.5)*art.height/128-cy));
  }
  const targetX=frame.left+Math.max(frame.width*.674,frame.width*.5555+27);
  const targetY=frame.top+frame.height*.249;
  const swapX=change.x+change.width/2,swapY=change.y+change.height/2;
  const hitTarget=(x,y)=>document.elementFromPoint(x,y)?.closest('button');
  return {radius:radius/frame.width, hit:hit.width, swapWidth:change.width,
   placementError:Math.hypot(swapX-targetX,swapY-targetY),
   socketCentre:hitTarget(cx,cy)===socket, swapCentre:hitTarget(swapX,swapY)===swap,
   image:getComputedStyle(swap).backgroundImage,glyph:getComputedStyle(swap,'::after').content,
   lock:getComputedStyle(machine.querySelector('.lab-synth-lock')).opacity,
   sideNodes:machine.querySelectorAll('.lab-chamber-node').length,
   nozzles:machine.querySelectorAll('.lab-synthesis-nozzle').length};
 });
 assert(fitted.radius>.103&&fitted.radius<.118&&fitted.hit>=44&&fitted.swapWidth>=44,JSON.stringify(fitted));
 assert(fitted.placementError<.7&&fitted.socketCentre&&fitted.swapCentre,JSON.stringify(fitted));
 assert.match(fitted.image,/lab\/swap\.webp/);assert.doesNotMatch(fitted.image,/data:image\/svg/);assert.equal(fitted.glyph,'none');
 assert.equal(fitted.lock,'1');assert.equal(fitted.sideNodes,0);assert.equal(fitted.nozzles,1);
 if(!cfg.landscape)await p.screenshot({path:output+'/idle-'+label+'.png'});
 const mutation=await p.locator('#labUnlockMutation').getAttribute('data-unlock-mutation');
 const cost=Number(await p.locator('#labUnlockMutation .lab-price').textContent());
 if(cfg.landscape){await p.locator('#labUnlockMutation').scrollIntoViewIfNeeded();await p.screenshot({path:output+'/idle-'+label+'.png'});}
 const purchase=p.locator('#labUnlockMutation');
 const target=await purchase.boundingBox();
 await purchase.tap();
 if(!cfg.reduced){
   await p.touchscreen.tap(target.x+target.width/2,target.y+target.height/2);
   await p.waitForFunction(()=>document.querySelector('#labSynthesisPane')?.dataset.synthesisFlow==='transfer');
   const phase=await p.locator('#labSynthesisPane').getAttribute('aria-busy');assert.equal(phase,'true');
   assert(await p.locator('#labUnlockMutation').isDisabled());
   await p.locator('#labUnlockMutation').dispatchEvent('click');
   await p.waitForTimeout(295);
   const sampled=await p.evaluate(()=>{
    const c=document.querySelector('.lab-synthesis-visual'),x=c.getContext('2d'),a=(u,y)=>x.getImageData(Math.round(c.width*u),Math.round(c.height*y),1,1).data[3];
    return {center:Math.max(a(.549,.445),a(.556,.445),a(.563,.445)),left:a(.33,.445),right:a(.81,.445)};
   });
   assert(sampled.center>30&&sampled.left<10&&sampled.right<10,JSON.stringify(sampled));
   if(!cfg.landscape)await p.screenshot({path:output+'/flow-'+label+'.png'});
 } else {
   assert.equal(await pane.getAttribute('data-synthesis-flow'),null);
 }
 await p.locator('#labEquipSynthesized').waitFor();
 const after=await state();assert(after.mutations.includes(mutation));assert.equal(after.mutations.length,before.mutations.length+1);assert.equal(after.r,before.r-cost);
 await p.waitForFunction(()=>getComputedStyle(document.querySelector('.lab-synth-lock')).visibility==='hidden');
 assert.equal(await p.locator('.lab-dock-emblem').evaluate(e=>getComputedStyle(e).filter),'none');
 const platter=await pane.locator('.lab-tray-food').evaluate(host=>{
   const im=host.querySelector('.lab-tray-food-art');
   const [w,h,l,t,r,b]=SlimeFoodGroundBounds[host.dataset.foodId];
   const measure=()=>{
     const rect=im.getBoundingClientRect();
     return {height:rect.height*(b-t)/h,bottom:rect.top+rect.height*b/h,center:rect.left+rect.width*(l+r)/2/w};
   };
   const after=measure();
   host.style.width='43%'; host.style.height='26.5%';
   const before=measure();
   host.style.removeProperty('width'); host.style.removeProperty('height');
   return {before,after,foot:host.getBoundingClientRect().bottom,left:host.getBoundingClientRect().left+host.getBoundingClientRect().width/2};
 });
 assert(platter.after.height/platter.before.height>1.08&&platter.after.height/platter.before.height<1.11,JSON.stringify(platter));
 assert(Math.abs(platter.after.bottom-platter.before.bottom)<.5&&Math.abs(platter.after.bottom-platter.foot)<1&&Math.abs(platter.after.center-platter.left)<1,JSON.stringify(platter));
 await p.waitForFunction(()=>document.querySelector('#labSynthesisPane .dish-vfx-anchor:not([hidden])'));

 if(!cfg.landscape)await p.screenshot({path:output+'/ready-'+label+'.png'});
 const readyPicker=p.locator('#labSynthesisPicker');
 await flap.tap();
 await readyPicker.waitFor();
 assert.equal(await readyPicker.locator('button:disabled').count(),0,'The reveal must not disable candidates or the close button');
 assert.equal(await readyPicker.locator(`[data-synthesis-candidate="${mutation}"]`).count(),0,'The purchased power is removed from remaining choices');
 await readyPicker.locator('[data-synthesis-picker-close]').tap();
 await readyPicker.waitFor({state:'hidden'});
 if(!cfg.landscape) assert(await flap.evaluate(el=>document.activeElement===el),'Close returns focus to the actual launcher');
 await flap.tap();
 await readyPicker.waitFor();
 await p.keyboard.press('Escape');
 await readyPicker.waitFor({state:'hidden'});
 if(cfg.reduced){
  await flap.tap();
  const choice=readyPicker.locator('[data-synthesis-candidate]').first();
  const next=await choice.getAttribute('data-synthesis-candidate');
  await choice.tap();
  await readyPicker.waitFor({state:'hidden'});
  assert.equal(await p.locator('#labUnlockMutation').getAttribute('data-unlock-mutation'),next);
  assert.deepEqual(await state(),after,'Browsing another candidate does not re-charge or auto-equip');
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  report[label]={props,fitted,mutation,before,after,postRevealSwitch:true,errors,bad};
  await c.close();
  continue;
 }

 const liveSounds=await p.evaluate(()=>qaSounds.filter(x=>x.actual).map(x=>x.url));
 assert(liveSounds.some(x=>x.includes('lab-ready.wav')));
 if(!cfg.reduced){assert(liveSounds.some(x=>x.includes('lab-start.wav')));assert(liveSounds.some(x=>x.includes('lab-bed.wav')));}
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 await p.locator('#labEquipSynthesized').tap();
 await p.waitForFunction(({key,mutation})=>{const x=JSON.parse(localStorage.getItem(key));return (x.data||x).activeMutationPool.includes(mutation);},{key,mutation});
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'));
 const final=await state();assert.deepEqual(after.mutations,final.mutations);assert.equal(after.r,final.r);
 report[label]={props,fitted,mutation,before,after,final,errors,bad};
 fs.writeFileSync(output+'/report.json',JSON.stringify(report,null,2));await c.close();
}
fs.writeFileSync(output+'/report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
