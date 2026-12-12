const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const source=fs.readFileSync(process.env.QA_BUNDLE||'game.js','utf8');
const readHook=(file,regex)=>fs.readFileSync(file,'utf8').match(regex)[1];
const base=readHook('tools/test_home_console_browser.cjs',/const hook=`([\s\S]*?)`;/);
const hook=base+`window.__controlsQA={
  start(id='fire',world=1,stage=3,preview=true) {
    // The fixture only selects a world/form and skips launch travel.
    const wanted=save.runControlLayout;
    __consoleQA.home(id,stage);
    save.runControlLayout=wanted;
    const planet=PLANETS.forWorld(world);
    save.planetCampaign=PLANETS.normalize({unlocked:PLANETS.ids,selected:planet.id});
    save.world=world;carouselWorldId=world;
    if(id==='infinity'){save.rewards.infinityUnlocked=true;save.rewards.infinityEquipped=true;save.mutationLevels.infinity=stage;}
    save.mutationUltimateStages[id]=stage;
    session.foods=[foodForMutation(id,stage)];recalcStats();
    startDrop({fromPortal:true});cancelAnimationFrame(run.animationId);
    run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.lastTime=performance.now();run.nextFrameAt=0;
    this.ready();
    // Move the view onto live grid art without changing control mechanics.
    if(preview){run.cameraY=480;run.slime.y=run.cameraY+235;run.slime.x=VIEW_W*.55;}
    renderCanvas(performance.now());
  },
  ready(){run.maxDepth=Math.max(run.maxDepth||0,run.world.targetDepth/3+2);updateRunUI();},
  stop(){cancelAnimationFrame(run.animationId);},
  repaint(){renderCanvas(performance.now());},
  play(){run.lastTime=0;run.animationId=requestAnimationFrame(gameFrame);},
  state(){return {layout:save.runControlLayout,steer:fallSteeringVector().x,buttons:run.steer.pointers.size,
    energy:run.energy,active:!!(run.phoenixUltimate||run.ultimateIntro||run.elementalAbilityActive),
    charge:run.phoenixChargedFromDepth||0,attack:!!(run.fireFlash||run.electricDash),paused:run.paused,type:run.elementalAbilityType};},
  clearAttack(){run.fireFlash=null;run.fireFlashReadyAt=0;updateRunUI();}
};`;
const body=source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {');
const url=process.env.QA_URL||'http://127.0.0.1:8795/';
const out=process.env.QA_OUT||'outputs/run-control-layout';
const cases=[{w:390,h:844,touch:true},{w:320,h:568,touch:true},{w:844,h:390,touch:true},{w:1280,h:900,touch:false},{w:1440,h:720,touch:false}];
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
 for(const {w,h,touch} of cases.filter(c=>!process.env.WIDTH||+process.env.WIDTH===c.w)){
  const context=await browser.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,deviceScaleFactor:1,
    ...(process.env.RECORD&&w===390?{recordVideo:{dir:out,size:{width:w,height:h}}}:{})});
  const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.route(process.env.QA_BUNDLE?'**/game-runtime.js*':'**/game.js*',route=>route.fulfill({contentType:'application/javascript',body}));
  if(process.env.BASELINE)await page.route('**/css/run-control-layout.css*',route=>route.fulfill({contentType:'text/css',body:'.ultimate-control-label{display:none}'}));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__controlsQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  const q=(s)=>page.locator(s),state=()=>page.evaluate(()=>__controlsQA.state());
  await page.evaluate(()=>__controlsQA.start('fire',5));
  await q('#fallControls').waitFor();
  await page.waitForTimeout(470);
  await page.evaluate(()=>__controlsQA.repaint());
  assert.equal((await state()).type,'fire');assert.equal((await state()).layout,'classic');
  const box=sel=>q(sel).boundingBox(),geo=async()=>Object.fromEntries(await Promise.all(
    ['#fallLeftBtn','#fallRightBtn','#fallAttackBtn','#abilityBtn','#physicsCanvas','#phoneViewport'].map(async s=>[s.slice(1),await box(s)])));
  const classic=await geo();
  console.log(w,h,JSON.stringify(classic));
  await page.screenshot({path:path.join(out,'classic-'+w+'.png')});
  if(process.env.BASELINE){await context.close();continue;}
  assert(classic.fallLeftBtn.width>=Math.min(44,classic.physicsCanvas.width*.21),'Larger movement key');
  const classicOrder=[classic.fallLeftBtn,classic.fallAttackBtn,classic.abilityBtn,classic.fallRightBtn];
  assert(classicOrder.every((b,i)=>!i||b.x>=classicOrder[i-1].x+classicOrder[i-1].width-1),'Classic: left, attack, ultimate, right');
  assert(classicOrder.every(b=>Math.abs(b.y-classic.fallLeftBtn.y)<2),'Classic keys share a baseline');
  const assertFit=async()=>{
    const bounds=await page.evaluate(()=>{
      const vp=document.querySelector('#phoneViewport'),can=document.querySelector('#physicsCanvas').getBoundingClientRect(),frame=vp.getBoundingClientRect();
      return {margin:can.x-frame.x-vp.clientLeft,w:can.width,inner:vp.clientWidth,ratio:can.width/can.height,scroll:document.documentElement.scrollWidth>innerWidth};
    });
    assert(Math.abs(bounds.ratio-440/840)<.005&&!bounds.scroll,JSON.stringify(bounds));
    if(!touch)assert(Math.abs(bounds.margin)<.75&&Math.abs(bounds.w-bounds.inner)<1.1,'Desktop canvas touches both inner bezel edges');
  };
  await assertFit();
  const tap=el=>touch?el.tap():el.click();
  await tap(q('#endRunBtn'));
  assert((await state()).paused);
  assert.equal(await q('[data-run-layout=classic] b').textContent(),'Две руки');
  assert.equal(await q('[data-run-layout=split] b').textContent(),'Стрелки справа');
  for(const name of ['classic','split']){
    const map=await box('[data-run-layout='+name+'] .run-control-map');
    const glyph=await box('[data-run-layout='+name+'] .map-attack');
    assert(map.width>=64&&glyph.width>=12,'Readable scheme at '+w);
  }
  await tap(q('[data-run-layout=split]'));
  assert.equal(await q('[data-run-layout=split]').getAttribute('aria-pressed'),'true');
  const menu=await box('#runMenuOverlay .run-menu-modal');
  for(const sel of ['[data-run-layout=classic]','[data-run-layout=split]','#resumeRunBtn','#restartRunBtn','#finishRunBtn']){
    const b=await box(sel);
    assert(b.x>=menu.x+2&&b.x+b.width<=menu.x+menu.width-2,'Menu button fits: '+sel+' at '+w);
  }
  assert(await q('#runMenuOverlay .run-menu-modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'No horizontal scrolling in settings');
  await page.screenshot({path:path.join(out,'settings-'+w+'.png')});
  await tap(q('#resumeRunBtn'));
  await page.evaluate(()=>__controlsQA.stop());
  await page.waitForTimeout(320);
  const split=await geo(), {fallLeftBtn:left,fallRightBtn:right,fallAttackBtn:attack,abilityBtn:ult,physicsCanvas:field}=split;
  assert([left,right,attack,ult].every(b=>b&&b.width>=38&&b.x>=field.x-1&&b.x+b.width<=field.x+field.width+1));
  const order=[attack,ult,left,right];
  assert(order.every((b,i)=>!i||b.x>=order[i-1].x+order[i-1].width-1),'Buttons land in order without overlap');
  assert(order.every(b=>Math.abs(b.y+b.height-left.y-left.height)<2),'Both docks sit on the same baseline');
  assert(ult.x+ult.width<field.x+field.width/2&&left.x>field.x+field.width/2,'Movement and combat have distinct sides');
  assert.equal(await q('#fallRightBtn').evaluate(e=>e.previousElementSibling.id),'fallLeftBtn');
  assert((await q('#abilityBtn > img').getAttribute('src')).endsWith('/ultimate.webp'));
  assert(await q('#abilityBtn > img').evaluate(img=>img.complete&&img.naturalWidth>0),'Ultimate star loads');
  assert(await q('#fallAttackBtn .fall-attack-sword').evaluate(img=>img.complete&&img.naturalWidth>0),'Attack sword loads');
  const reactor=await q('#abilityBtn').evaluate(el=>{
    const shell=el.querySelector('.ultimate-housing'),meter=el.querySelector('.ultimate-meter'),cap=el.getBoundingClientRect();
    const box=shell.getBoundingClientRect(),attack=document.querySelector('#fallAttackBtn .fall-button-face'),neighbor=attack.getBoundingClientRect();
    return {shape:getComputedStyle(shell).borderTopLeftRadius,background:getComputedStyle(shell).backgroundImage,
      fill:getComputedStyle(meter,'::before').width,meter:getComputedStyle(meter).width,
      fit:Math.abs(box.width-cap.width)<1&&Math.abs(box.height-cap.height)<1&&Math.abs(box.width-neighbor.width)<1&&Math.abs(box.height-neighbor.height)<1,
      matchingCorners:getComputedStyle(shell).borderTopLeftRadius===getComputedStyle(attack).borderTopLeftRadius};
  });
  assert(reactor.fit&&reactor.matchingCorners&&reactor.shape!=='0px'&&reactor.background.includes('gradient'),JSON.stringify(reactor));
  assert(Math.abs(parseFloat(reactor.fill)-parseFloat(reactor.meter))<1,'Ready reactor has full visible charge');
  await page.screenshot({path:path.join(out,'split-'+w+'.png')});
  if(touch){
    const cdp=await context.newCDPSession(page);
    const point=(b,id)=>({x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2),id});
    const dispatch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const l=point(left,1);
    await dispatch('touchStart',[l]);
    assert.equal((await state()).steer,-1);
    await dispatch('touchStart',[l,point(attack,2)]);
    assert((await state()).attack,'Attack fires with the movement thumb still held');
    assert.equal((await state()).steer,-1);
    await dispatch('touchEnd',[l]);await dispatch('touchEnd',[]);
    assert.equal((await state()).buttons,0,'No held pointer survives release');
    await page.evaluate(()=>__controlsQA.clearAttack());
    await q('#abilityBtn').evaluate(el=>el.scrollIntoView());
    await dispatch('touchStart',[l]);
    await dispatch('touchStart',[l,point(ult,3)]);
    assert((await state()).active,'Ultimate fires with the movement thumb still held');
    await dispatch('touchCancel',[]);
    assert.equal((await state()).steer,0,'Pointer cancellation clears movement');
    assert.equal((await state()).buttons,0);
  }else{
    await page.keyboard.down('ArrowLeft');assert.equal((await state()).steer,-1);
    await page.keyboard.up('ArrowLeft');assert.equal((await state()).steer,0);
    await page.keyboard.press('f');assert((await state()).attack);
    await page.evaluate(()=>__controlsQA.clearAttack());
    await page.keyboard.press('e');assert((await state()).active);
  }
  assert.equal(await q('#abilityBtn').isDisabled(),true);
  if(w===390){
    await page.evaluate(()=>__controlsQA.start('infinity',5,2));
    await q('#infinitySwapBtn').waitFor();
    assert(await q('#abilityBtn').isHidden());
    assert(Math.abs((await box('#fallAttackBtn')).x-attack.x)<1.1,'Attack stays at the outer slot before the ultimate unlocks');
    assert((await box('#infinitySwapBtn')).x>(await box('#fallAttackBtn')).x);
    assert(await q('#fallControls').getAttribute('data-infinity')==='blue');
    assert(await q('#fallAttackBtn .fall-attack-sword').isVisible());
    assert(await q('#fallAttackBtn .infinity-control-orb').isVisible());
    await tap(q('#infinitySwapBtn'));
    assert.equal(await q('#fallControls').getAttribute('data-infinity'),'red');
    await page.evaluate(()=>__controlsQA.start('infinity',5,3));
    await q('#infinitySwapBtn').waitFor();
    assert((await box('#infinitySwapBtn')).y+(await box('#infinitySwapBtn')).height<(await box('#fallAttackBtn')).y-2,'Sphere switch stays clear of both combat buttons');
    assert(await q('#abilityBtn > img').isVisible(),'Ultimate star remains visible with Infinity');
    assert(await q('#abilityBtn .infinity-ultimate-orb').isVisible(),'Infinity retains its mode marker');
  }
  if(w===390){
    // Fresh layout preference survives a real local-save reload.
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__controlsQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
    await page.evaluate(()=>__controlsQA.start('fire',1));
    assert.equal(await q('#shaft').getAttribute('data-control-layout'),'split');
    await page.waitForTimeout(350);
    await tap(q('#endRunBtn'));await tap(q('[data-run-layout=classic]'));await tap(q('#resumeRunBtn'));
    await page.evaluate(()=>__controlsQA.stop());
    assert.equal(await q('#shaft').getAttribute('data-control-layout'),'classic');
    assert.equal(await q('#fallControls button').last().getAttribute('id'),'fallRightBtn');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',w,h,touch?'multi-touch + cancel':'keyboard + fitted frame');
  const video=page.video();await context.close();if(video)console.log('VIDEO',w,await video.path());
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
