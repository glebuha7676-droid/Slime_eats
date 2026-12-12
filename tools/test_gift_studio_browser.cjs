const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const key='slime_feed_and_fall_save',base=process.env.QA_URL||'http://127.0.0.1:8786/';
const output=process.env.QA_OUT||'outputs/gift-studio';
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
 const cases=process.env.CANCEL_FUSION||process.env.REPEAT_FUSION?[[390,844,6,false]]:process.env.PRISM_ONLY?[[390,844,6,false],[320,568,6,true],[844,390,6,false],[1280,900,6,false]]:process.env.IDLE_SAMPLE?[[390,844,2,false]]:process.env.DAILY_ALL?Array.from({length:7},(_,i)=>[390,844,i,false]):[[390,844,3,false],[390,844,6,false],[320,568,0,true],[1280,900,7,true],[844,390,1,true]];
 for(const [w,h,claimed,reduced] of cases){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:true,reducedMotion:reduced?'reduce':'no-preference',...(process.env.RECORD&&w===390?{recordVideo:{dir:output,size:{width:w,height:h}}}:{})});
  const p=await c.newPage(); p.setDefaultTimeout(7500); let errors=[];p.on('pageerror',e=>errors.push(e.message));
  await c.addInitScript(({key,claimed,repeat,audible})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:1},activeMutationPool:['fire'],researchUnits:900,sound:audible,rewards:{version:2,dailyClaimed:claimed,dailyReadyAt:0,infinityUnlocked:claimed===7||Boolean(repeat)}}));
    window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
  },{key,claimed,repeat:process.env.REPEAT_FUSION,audible:claimed===6&&!reduced&&!process.env.RECORD});
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  const get=(s)=>p.locator(s);
  const read=()=>p.evaluate(key=>{const x=JSON.parse(localStorage.getItem(key));const s=x.data||x;return {r:s.researchUnits,claimed:s.rewards.dailyClaimed,infinity:!!s.rewards.infinityUnlocked,wheel:s.rewards.lastPrize,pending:s.pendingWheel};},key);
  const shot=async n=>p.screenshot({path:output+'/'+n+'-'+w+'-'+claimed+'.png'});
   const box=await get('#slime').boundingBox();
  await p.mouse.move(box.x+box.width*.5,box.y+box.height*.52);await p.mouse.down();
  await p.waitForTimeout(140);assert.equal(await get('#slime').evaluate(e=>getComputedStyle(e).opacity),'1');await p.mouse.up();
  await p.waitForTimeout(350);
  await get('.header-rewards-btn').tap();await get('#dailyClaimBtn').waitFor({state:'visible'});
  assert.equal(await get('#dailyClaimBtn').textContent(),'Получить');
  assert.equal(await get('#dailyClaimBtn').evaluate(e=>e.closest('.reward-day.is-today')!==null),true);
  assert.equal(await get('#dailyReadyNote').isVisible(),true);
  await get('.reward-infinity-pet.is-painted canvas').waitFor({state:'visible'});
  if(claimed===6&&h<568)await get('#dailyClaimBtn').scrollIntoViewIfNeeded();
  const beforeScroll=await get('#rewardDailyPane').evaluate(e=>e.scrollTop);
  assert.equal(await get('.reward-spectrum-neon').count(),1);
  assert.equal(await get('.reward-spectrum-neon').evaluate(el=>getComputedStyle(el,'::before').animationName),
    reduced?'none':'reward-prism-chase');
  const pair=await get('.reward-infinity-pair').evaluate(el=>{
    const a=el.querySelector('canvas').getBoundingClientRect(),b=el.querySelector('.reward-day-infinity').getBoundingClientRect();
    const l=el.querySelector('.orb-blue').getBoundingClientRect(),r=el.querySelector('.orb-red').getBoundingClientRect();
    const s=el.parentElement.getBoundingClientRect(),c=a.x+a.width/2;
    return {gap:Math.abs(b.x+b.width/2-c),cropped:b.y<s.y-2,oversize:b.height>s.height,
      onSides:l.x+l.width/2<c&&c<r.x+r.width/2,
      muted:getComputedStyle(el.querySelector('.reward-day-infinity')).filter.includes('saturate(0.55)')};
  });
  assert(pair.gap<2&&pair.cropped&&pair.oversize&&pair.onSides&&pair.muted,JSON.stringify(pair));
  await p.waitForTimeout(520);
  assert.equal(await get('.reward-day.is-received').count(),claimed===7?0:claimed);
  assert.equal(await get('.reward-day.is-today').count(),1);
  assert.equal(await get('#rewardInfinityBtn').count(),0);
  assert.equal(await get('.reward-route,#rewardInfinityAvatar,.reward-odds').count(),0);
  if(claimed===6) assert.match(await get('.reward-day.is-final .reward-day-infinity').getAttribute('src'),/infinity.*emblem/);
  assert.doesNotMatch(await get('#rewardDailyPane').textContent(),/Без рекламы/);
  const geometry=await get('#dailyClaimBtn').evaluate(e=>{const p=e.closest('.rewards-pane').getBoundingClientRect();return e.getBoundingClientRect().bottom<=p.bottom+1});
  if(h>=568)assert(geometry,'Claim CTA must be in view without scrolling');
  assert.equal(await get('.reward-cell-stage').count(),7);
  assert(await get('.reward-cell-medallion img').evaluateAll(nodes=>nodes.length===7&&nodes.every(el=>el.getAttribute('src').includes('mote-'+el.closest('.reward-day').dataset.rewardTier+'.webp')&&el.complete&&el.naturalWidth>0)));

  assert.deepEqual(await get('.reward-day').evaluateAll(nodes=>nodes.map(el=>el.dataset.rewardTier)),
    ['common','common','rare','epic','common','legendary','prismatic']);
  assert(await get('.reward-cell-medallion .reward-rarity-gem').evaluateAll(nodes=>nodes.every(gem=>{
    const seat=gem.parentElement.getBoundingClientRect(),label=gem.closest('.reward-cell-label').getBoundingClientRect();
    const g=gem.getBoundingClientRect(),left=gem.closest('.reward-cell-label').querySelector('small').getBoundingClientRect();
    return g.left>=left.right+8&&g.right<=label.right-1&&
      Math.abs((g.left+g.width/2)-(seat.left+seat.width/2))<.75&&
      Math.abs((g.top+g.height/2)-(left.top+left.height/2))<1.5;
  })),'All wardrobe gems sit centered in their corner rail');
  assert(await get('.reward-day.is-final').evaluate(e=>{
    const stage=e.querySelector('.reward-cell-stage'),neon=e.querySelector('.reward-spectrum-neon');
    return [getComputedStyle(e),getComputedStyle(stage),getComputedStyle(neon,'::before')]
      .every(style=>style.clipPath==='none'&&parseFloat(style.borderTopLeftRadius)>=8)&&
      getComputedStyle(e).backgroundImage.match(/linear-gradient/g)?.length===2&&
      getComputedStyle(neon,'::before').maskComposite.includes('exclude');
  }),'Prism palette keeps rounded geometry and an inset light runner');
  assert(await get('canvas[data-reward-orb]').evaluateAll(orbs=>orbs.every(e=>{
    const pixel=e.getContext('2d').getImageData(e.width/2,e.height/2,1,1).data;
    return pixel[3]>245&&(e.dataset.rewardOrb==='blue'?pixel[2]>pixel[0]+45:pixel[0]>pixel[2]+38);
  })),'The preview shows the two actual charged colors');
  assert.equal(await get('.reward-cell-stage svg,.reward-cell-shutter').count(),0,'The prize sits in the CSS recess, not on a graphic');
  const boxSize=await get('.reward-day.is-final').evaluate(e=>{
    const a=e.getBoundingClientRect(),b=e.previousElementSibling.getBoundingClientRect();
    return {width:a.width/b.width,height:a.height/b.height};
  });
  assert(boxSize.width>1.9&&boxSize.height>=1,'The final bay stays wide and tall');
  const expectedLocked=claimed===7?6:6-claimed;
  assert.equal(await get('.reward-day.is-future button,.reward-day.is-received button,.reward-day.is-received .reward-idle-fx').count(),0);
  assert(await get('.reward-day.is-received .reward-day-loot img').evaluateAll(nodes=>nodes.every(el=>getComputedStyle(el).filter.includes('grayscale(1)'))));
  assert.equal(await get('.reward-idle-fx--legendary').count(),claimed<6||claimed===7?1:0);
  assert.equal(await get('.reward-idle-fx--epic').count(),claimed<4||claimed===7?1:0);
  assert(await get('.reward-idle-fx--legendary').evaluateAll(nodes=>nodes.every(el=>
    !el.children.length&&getComputedStyle(el,'::before').animationName===(matchMedia('(prefers-reduced-motion: reduce)').matches?'none':'reward-legend-reflect'))));
  assert(await get('.reward-idle-fx--legendary').evaluateAll(nodes=>nodes.every(el=>
    getComputedStyle(el,'::before').backgroundImage.includes('255, 212, 92'))),'Legendary idle sheen has a gold core');
  assert(await get('.reward-idle-fx--epic').evaluateAll(nodes=>nodes.every(el=>
    el.children.length===4&&getComputedStyle(el,'::before').animationName==='none')));
  assert.equal(await get('[data-reward-tier="rare"] .reward-idle-fx').count(),0);
  assert.equal(await get('[data-reward-tier="rare"] .reward-day-loot img').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.equal(await get('.reward-cell-metal').count(),0);
  assert(await get('.reward-cell-medallion img').evaluateAll(nodes=>nodes.every(el=>el.clientWidth>=15)));
  assert.equal(await get('.reward-day.is-future').count(),expectedLocked);
  assert(await get('.rewards-modal').evaluate(el=>{
    const box=sel=>el.querySelector(sel).getBoundingClientRect();
    return box('.rewards-balance').right<=box('#closePanelBtn').left&&
      box('.reward-day.is-final .reward-cell-prize strong').right<=box('.reward-day.is-final .reward-cell-stage').right;
  }),'Balance and final title must not be clipped');
  const dailyHeight=await get('.rewards-modal').evaluate(e=>e.clientHeight);
  const lamp=await get('.rewards-tabs button[aria-selected=true] .rewards-notification').evaluate(e=>{const s=getComputedStyle(e);return [s.borderTopWidth,s.boxShadow]});
  assert.equal(lamp[0],'0px');assert.match(lamp[1],/255, 91, 86/);
  await shot('ready');
  if(process.env.IDLE_SAMPLE)await p.waitForTimeout(5550);
  if(process.env.DAILY_ALL&&process.env.RECORD)await p.waitForTimeout(740);
  const before=await read(), day=claimed===7?1:claimed+1;
  if(day===7&&!reduced)await p.evaluate(()=>{
    window.lastCastBeats=[];
    new MutationObserver(records=>{
      for(const {target} of records){
        if(!target.classList?.contains('reward-fusion-layer'))continue;
        window.lastCastBeats.push({phase:target.dataset.phase,time:performance.now()});
      }
    }).observe(document.querySelector('#panelOverlay'),{subtree:true,attributes:true,attributeFilter:['data-phase']});
  });
  if(reduced&&w===320)await get('#dailyClaimBtn').press('Enter');
  else if(day===7){
    await get('#dailyClaimBtn').scrollIntoViewIfNeeded();
    const prize=await get('.reward-day.is-today .reward-infinity-pet').boundingBox();
    await p.touchscreen.tap(prize.x+prize.width/2,prize.y+prize.height/2);
  } else await get('#dailyClaimBtn').tap();
  await get('#dailyClaimBtn').waitFor({state:'detached'});
  if(beforeScroll>0)assert(Math.abs(await get('#rewardDailyPane').evaluate(e=>e.scrollTop)-beforeScroll)<2,'Day seven remains onscreen after the claim repaints');
  const after=await read();assert.equal(after.claimed,day);assert.equal(after.r-before.r,[10,15,20,25,30,40,60][day-1]);assert.equal(after.infinity,day===7||claimed===7);
  assert.equal(await get('.reward-day.is-received').count(),day);
  if(process.env.CANCEL_FUSION||process.env.REPEAT_FUSION){
    if(process.env.CANCEL_FUSION){
      await get('.reward-fusion-layer[data-phase="charge"]').waitFor({state:'attached'});
      await get('#rewardWheelTab').tap();
      assert.equal(await get('.reward-fusion-layer,.is-revealing').count(),0);
      await get('#rewardDailyTab').tap();
      assert.equal(await get('.reward-fusion-layer').count(),0);
    } else assert.equal(await get('.reward-fusion-layer').count(),0,'Repeat cycle never claims the same power again');
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'));
    const restored=await read();
    assert.equal(restored.r,960);
    assert.equal(restored.claimed,7);
    assert.equal(restored.infinity,true);
    assert.deepEqual(errors,[]);
    console.log(process.env.CANCEL_FUSION?'Interrupted fusion':'Repeat day 7','PASS');
    await c.close();
    continue;
  }
  if(!reduced){
   const fx=get('.is-revealing .reward-cell-fx');
   await fx.waitFor({state:'attached'});
   assert.equal(await fx.getAttribute('data-scene'),['plain','plain','plain','foil','plain','crown','fusion'][day-1]);
   assert.equal(await fx.locator('.reward-well-fx').count(),[0,0,0,3,0,1,0][day-1]);
   if(day===6)assert(await get('.fx-legend-sweep').evaluate(el=>
     getComputedStyle(el).backgroundImage.includes('255, 212, 92')),'Legendary claim uses the same gold core');
   assert.equal(await get('.reward-day:not(.is-revealing) .reward-well-fx').count(),0);
   assert.equal(await get('.reward-flights .reward-spark').count(),0);
   assert.equal(await get('.reward-day.is-revealing').getAttribute('data-reward-day'),String(day));
   assert.equal(await get('.reward-day.is-revealing').getAttribute('data-reward-tier'),day===7?'prismatic':day===6?'legendary':day===4?'epic':day===3?'rare':'common');
   assert.equal(await get('.reward-fly:not(.reward-fly--currency)').count(),0);
   assert(await get('.reward-day-infinity').isVisible());
   assert(await get('.reward-infinity-pet canvas').isVisible());
   if(day===7){
     assert.equal(await get('.reward-fusion-art').count(),1);
     assert.equal(await get('.reward-fusion-receipt strong').textContent(),'Бесконечность');
   }
   assert.equal(await get('.rewards-balance b').textContent(),String(before.r),'Counter waits for the visual arrival');
   if(day===7){
     const beat=async phase=>p.waitForFunction(value=>window.lastCastBeats?.some(x=>x.phase===value),phase);
     await beat('charge');
     await p.waitForTimeout(740);
     const canvas=get('.reward-fusion-art');
     const sample=()=>canvas.evaluate(e=>{
       const pixels=e.getContext('2d').getImageData(0,0,e.width,e.height).data;
       let active=0,hash=0;
       for(let i=0;i<pixels.length;i+=92)if(pixels[i+3]>35){active++;hash=(hash+pixels[i]+pixels[i+2]*3+i)%1073741824;}
       return {active,hash};
     });
     const charge=await sample();assert(charge.active>500,'Visible energy and avatar on the stage');
     await shot('charge');
     await beat('fusion');
     await p.waitForTimeout(350);await shot('merged');
     const fused=await sample();assert(fused.active>500&&fused.hash!==charge.hash,'Fused energy must be rendered on a different frame');
     await beat('launch');await p.waitForTimeout(240);await shot('launch');
     await beat('receipt');
     await p.waitForTimeout(290);await shot('new-power');
     assert((await get('.reward-fusion-receipt').evaluate(e=>e.getBoundingClientRect().width))>130);
     assert.match(await get('.reward-unlock-status').textContent(),/Бесконечность/);
     const phases=await p.evaluate(()=>window.lastCastBeats);
     assert.deepEqual(phases.map(x=>x.phase),['focus','charge','fusion','launch','impact','receipt']);
     assert(phases[3].time-phases[0].time>2670,'The cast holds before it launches');
   } else {await p.waitForTimeout(390);await shot('burst');}
   await p.waitForFunction(amount=>document.querySelector('.rewards-balance b').textContent===String(amount),after.r);
   await p.waitForTimeout(440);
  } else {
    assert.equal(await get('.reward-burst,.reward-well-fx,.reward-fusion-layer').count(),0);
    if(day===7)assert.match(await get('.reward-unlock-status').textContent(),/Бесконечность/);
  }
  assert.equal(await get('.daily-feature').count(),0);
  assert.match(await get('#dailyTimer time').textContent(),/^\d{2}:\d{2}:\d{2}$/);
  assert(await get('#dailyTimer').isVisible());
  if(day===7)assert.equal(await get('.reward-spectrum-neon').count(),0);
  await shot('claimed');
  if(process.env.DAILY_ALL||process.env.IDLE_SAMPLE||process.env.PRISM_ONLY){
    assert.equal(await get('.reward-fusion-layer').count(),0);
    console.log(w,h,claimed,'PASS day',day);
    assert.equal(await get('.reward-well-fx').count(),0);
    assert.deepEqual(errors,[]);
    const video=p.video();await c.close();if(video)console.log('DAILY VIDEO', day, await video.path());
    continue;
  }
  await get('#rewardWheelTab').tap();await p.waitForTimeout(550);
  await shot('wheel-ready');
  if(h>=700)assert((await get('.rewards-modal').evaluate(e=>e.clientHeight))<dailyHeight-120,'Tall screens should get a much shorter wheel window');
  if(h>=568)assert(await get('#wheelSpinBtn').evaluate(e=>e.getBoundingClientRect().bottom<=e.closest('.rewards-pane').getBoundingClientRect().bottom),'Spin must be in view without scrolling');
  if(!reduced){
    const button=get('#wheelSpinBtn'),box=await button.boundingBox();
    await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.waitForTimeout(145);
    assert(await button.evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).f>=2),'Spin button has tactile depth');
    await p.mouse.up();
  } else await get('#wheelSpinBtn').tap();
  await p.waitForFunction(()=>document.querySelector('#wheelPrize.has-prize')?.querySelector('#wheelPrizeTitle')?.textContent.startsWith('+'),null,{timeout:9500});
  const spin=await read();
  assert.equal(await get('#rewardWheelDisc').getAttribute('data-highlight'),String([10,15,20,25,30,40,50,75,100].indexOf(spin.wheel.amount)));
  assert.equal(await get('.wheel-token').count(),9);
  assert.equal(await get('.wheel-token.is-winner').count(),1);
  const alignment=await get('.wheel-token.is-winner').evaluate(el=>{
    const rotor=el.closest('.gift-wheel-rotor'), stage=el.closest('.gift-wheel-stage');
    const m=new DOMMatrix(getComputedStyle(rotor).transform).multiply(new DOMMatrix(getComputedStyle(el).transform));
    const b=el.getBoundingClientRect(),r=stage.getBoundingClientRect();
    return {upright:Math.abs(m.b)<.00001&&m.a>.999, offset:Math.abs(b.x+b.width/2-r.x-r.width/2), width:r.width, above:b.y+b.height/2<r.y+r.height*.30};
  });
  assert(alignment.upright&&alignment.above&&alignment.offset<alignment.width*.065,JSON.stringify(alignment));
  assert.equal(spin.wheel.kind,'wheel');assert.equal(spin.wheel.amount,spin.r-after.r);assert.equal(spin.pending,null);
  await p.waitForTimeout(390);await shot('wheel-won');
  await p.waitForTimeout(950);
  await get('#closePanelBtn').tap();
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'));
  const final=await read();assert.equal(final.r,spin.r);assert.equal(final.infinity,after.infinity);
  assert.deepEqual(errors,[]);
  console.log(w,h,claimed,'PASS day',day,'wheel',spin.wheel.amount);
  const video=p.video();await c.close();if(video)console.log('VIDEO',claimed,await video.path());
 }
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
