/* Live browser scene. Fixture supplies a completed run; no timeline stepping. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const source=fs.readFileSync('game.js','utf8');
const hook=`
  window.__payoutQA={
    home({id='home',hp=28}={}){
      if(run){cancelAnimationFrame(run.animationId);run=null;}
      settleHomeRewardFlight();closePanel();tutorialMemoState=null;clearMenuMutationPresentation();
      els.resultOverlay.classList.add('hidden');
      const world=PLANETS.get(id).worldId;
      save=normalizeSave({schemaVersion:29,world,unlockedWorlds:[1,3,4,5,6],
        planetCampaign:{cores:{[id]:hp},selected:id,unlocked:PLANETS.ids},
        unlockedMutations:['fire'],mutationLevels:{fire:1},mutationMastery:{fire:55},
        selectedMutation:'fire',activeMutationPool:['fire'],researchUnits:316,
        tutorialStep:'done',onboarding:{enabled:false},sound:false});
      carouselWorldId=world;session=null;newDraft();showScreen('home');renderDraft();syncInteractionLayers();
    },
    complete({won=true,damage=11}={}){
      session.foods=[session.offer.find(Boolean)];recalcStats();startDrop({fromPortal:true});
      if(!run)throw Error('fixture did not start a drop');
      cancelAnimationFrame(run.animationId);
      run.maxDepth=won?run.world.targetDepth:163;
      run.blocksDestroyed=won?112:38;run.masteryGain=won?29:9;
      run.researchData=won?39:16;save.researchUnits+=run.researchData;
      if(won){applyPlanetCoreStrike(damage);finalizeWorldCompletion();}
      else endRun(false,'Результат забега',{skipEvacuation:true});
      return {wallet:save.researchUnits,xp:save.mutationMastery.fire,hp:save.planetCampaign.cores[save.planetCampaign.selected]};
    },
    check(){return {wallet:save.researchUnits,xp:save.mutationMastery.fire,hp:save.planetCampaign.cores[save.planetCampaign.selected],
      pending:save.planetCampaign.pending.length, active:!!homeRewardFlight, damage:SlimePlanetCarousel.isBusy(),
      shown:homeRewardFlight&&[homeRewardFlight.flaskShown,homeRewardFlight.experienceShown]};},
    record(){
      const canvas=document.getElementById('homeRewardFlightLayer');this.events=[];let captureStart;
      this.watch=()=>{const now=performance.now(),s=this.check();
        if(s.active&&!captureStart)captureStart=now;
        if(captureStart)this.events.push({time:now-captureStart,shown:s.shown,shownHP:document.querySelector('.planet-core-value>b').textContent,
          cell:canvas.querySelectorAll('.home-reward-particle').length,strike:document.querySelector('#homePlanetsPanel').classList.contains('is-struck')});
        if(!captureStart||s.active) requestAnimationFrame(this.watch);
      };requestAnimationFrame(this.watch);
    }
  };
`;
const dest=process.env.QA_OUTPUT||'/tmp/slime-payout-media';
fs.mkdirSync(dest,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',
  headless:true,args:['--disable-dev-shm-usage','--no-sandbox']});
 try{
  const variants=[
    {name:'impact390',id:'magma',hp:28,width:390,height:844,won:true,damage:28,film:true},
    {name:'failure320',id:'home',hp:90,width:320,height:568,won:false,damage:0,film:true},
    {name:'reduced320',id:'candy',hp:70,width:320,height:568,won:true,damage:10,reduce:true},
    {name:'partial390',id:'desert',hp:100,width:390,height:844,won:true,damage:50,film:true},
    {name:'desktop-partial',id:'candy',hp:100,width:1280,height:950,won:true,damage:25},
    {name:'already-cleared',id:'home',hp:0,width:390,height:844,won:true,damage:11}
  ];
  for(const test of (process.env.QA_CASE?variants.filter(t=>t.name===process.env.QA_CASE):variants)){
    const viewport={width:test.width,height:test.height};
    const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,
      reducedMotion:test.reduce?'reduce':'no-preference',...(test.film&&!process.env.NO_FILM?{recordVideo:{dir:dest,size:viewport}}:{})});
    const p=await context.newPage(),video=p.video(),errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    await p.route('**/game.js*',route=>route.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
    await p.goto('http://127.0.0.1:8766/?qa=payout');
    await p.waitForFunction(()=>window.__payoutQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:55000});
    await p.evaluate(args=>__payoutQA.home(args),test);
    await p.evaluate(()=>document.fonts.ready);
    await p.waitForTimeout(460);
    await p.screenshot({path:path.join(dest,`home-${test.name}.png`)});
    const expected=await p.evaluate(args=>__payoutQA.complete(args),test);
    const button=p.locator('#continueBtn');
    await p.waitForFunction(()=>!document.getElementById('continueBtn').disabled,null,{timeout:20000});
    await p.evaluate(()=>__payoutQA.record());
    await button.tap();
    await p.waitForFunction(()=>__payoutQA.events.length>0 || (!__payoutQA.check().active&&!__payoutQA.check().damage),null,{timeout:5000});
    await p.waitForFunction(()=>!__payoutQA.check().active&&!__payoutQA.check().damage&&__payoutQA.check().pending===0,null,{timeout:9500});
    await p.waitForTimeout(320);
    const end=await p.evaluate(()=>__payoutQA.check());
    const samples=await p.evaluate(()=>__payoutQA.events);
    assert.deepEqual({wallet:end.wallet,xp:end.xp,hp:end.hp},expected,'presentation does not credit resources twice');
    assert.equal(end.hp,Math.max(0,test.hp-(test.won?test.damage:0)));
    if(!test.reduce){
      assert(samples.some(s=>s.cell>2&&s.shown?.[0]===0&&s.shown?.[1]===0),'reward sprites fly before totals change');
      const stages=samples.reduce((set,s)=>{if(s.shown?.[0])set.add(s.shown[0]);return set;},new Set());
      assert(stages.size>=2,'balance grows over more than one landing');
    }else assert(!samples.some(s=>s.cell),'no flights in reduced motion');
    assert.equal(samples.some(s=>s.strike),test.won&&test.hp>0);
    assert.equal(await p.locator('.home-reward-particle').count(),0);
    const capsule=await p.locator('.planet-card.is-selected .planet-image').getAttribute('src');
    assert.match(capsule,end.hp>50?/planet-influence-100\.webp/:end.hp>0?/planet-influence-50\.webp/:/planet\.webp/);
    assert.equal(await p.locator('.planet-hp-phases>i').count(),2);
    if(end.hp===0) assert(await p.locator('.planet-cleared-status').isVisible());
    assert.deepEqual(errors,[]);
    const steady=samples.slice(1).map((s,i)=>s.time-samples[i].time).sort((a,b)=>a-b);
    console.log(JSON.stringify({name:test.name,end,frames:samples.length,msP95:steady[Math.floor(steady.length*.95)],length:samples.at(-1)?.time}));
    fs.writeFileSync(path.join(dest,`ticks-${test.name}.json`),JSON.stringify(samples));
    await p.screenshot({path:path.join(dest,`after-${test.name}.png`)});
    await context.close();
    if(video){const old=await video.path();fs.renameSync(old,path.join(dest,`${test.name}.webm`));}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
