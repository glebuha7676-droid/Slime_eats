const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const out=process.env.REWARD_OUTPUT||'outputs/reward-terminal';fs.mkdirSync(out,{recursive:true});
const base=process.env.REWARD_PREVIEW||'http://127.0.0.1:8766/';
const hook=`window.__rewardQA={
 state(){return {balance:save.researchUnits,model:structuredClone(save.rewards),missions:SlimeDailyRewards.missionStatus(save.rewards),pending:save.pendingWheel?{...save.pendingWheel}:null,busy:rewardWheelBusy,healthBonus:save.pendingHealthBoost}},
 setup(extra={}){cancelAnimationFrame(run?.animationId);cancelAnimationFrame(rewardWheelFrame);clearTimeout(rewardWheelTimeout);rewardWheelFrame=0;rewardWheelBusy=false;run=null;session=null;tutorialMemoState=null;save=normalizeSave({schemaVersion:52,tutorialStep:'done',onboarding:{version:7,enabled:false},unlockedMutations:['fire','frost'],mutationLevels:{fire:2,frost:1},activeMutationPool:['fire'],sound:false,...extra});closePanel();newDraft();persist();renderTutorial();return this.state()},
 choose(index){chooseWheelReward=()=>index},
 expireAd(){save.rewards.adReadyAt=Date.now()-1;persist();updateRewardsClock()},
 nextDay(){save.rewards.dailyReadyAt=Date.now()-1;save.rewards.wheelReadyAt=Date.now()-1;save.rewards.adDay='';save.rewards.adResetAt=0;save.rewards.adReadyAt=0;persist();updateRewardsClock()},
 rotateMissions(){save.rewards.missions={day:'2025-01-19',progress:{depth:180,blocks:35,shards:18,runs:2},claimed:['shards']};persist();updateRewardsClock()},
 legacy(index){save.pendingWheel={rewardIndex:index,startedAt:Date.now()};persist();finishPendingWheel(false);return this.state()},
 runState(){return run&&{ended:run.ended,depth:run.maxDepth,blocks:run.blocksDestroyed,shards:run.researchData}},
};`;
(async()=>{
 const executablePath=process.env.CHROMIUM_BIN;
 const browser=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),p=await context.newPage(),errors=[],records=[];
  p.on('pageerror',e=>errors.push(e.stack));
  await p.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;window.__rewardAudio=[];
    HTMLMediaElement.prototype.play=function(){if(this.src.includes('/audio/reward-terminal/'))window.__rewardAudio.push(this.src.split('/').pop().split('?')[0]);return play.call(this)};
  });
  const source=fs.readFileSync('game.js','utf8');
  assert(source.includes('  init().catch(error => {'));
  await p.route('**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')}));
  const ready=()=>p.waitForFunction(()=>window.SlimeGameDebug,null,{timeout:60000});
  await p.goto(base,{waitUntil:'domcontentloaded'});await ready();
  const state=()=>p.evaluate(()=>__rewardQA.state()),open=()=>p.locator('.header-rewards-btn').click();
  const cssBox=selector=>p.locator(selector).evaluate(el=>({x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y,w:el.offsetWidth,h:el.offsetHeight,overflowX:el.scrollWidth-el.clientWidth}));
  const shot=async(name)=>{await p.waitForTimeout(300);await p.screenshot({path:path.join(out,name+'.png')})};
  await p.evaluate(()=>__rewardQA.setup());await open();
  await p.locator('#rewardDailyTab').focus();await p.keyboard.press('ArrowRight');assert(await p.locator('#rewardTasksPane').isVisible());await p.keyboard.press('End');assert(await p.locator('#rewardWheelPane').isVisible());await p.keyboard.press('Home');assert(await p.locator('#rewardDailyPane').isVisible());
  for(const viewport of [{width:320,height:568},{width:390,height:844},{width:1280,height:900}]){
   await p.setViewportSize(viewport);await p.locator('#rewardDailyTab').click();
   assert.equal(await p.locator('.reward-day').count(),7);
   assert.equal(await p.locator('.reward-day.is-today').count(),1);
   assert.equal(await p.locator('.reward-day.is-next').count(),1);
   assert.equal(await p.locator('.reward-day.is-locked').count(),5);
   await shot('gifts-'+viewport.width);
   const daily=await cssBox('#rewardDailyPane');assert(daily.overflowX<=1);
   const dailyAction=await cssBox('#dailyClaimBtn');assert(dailyAction.y+dailyAction.h<=daily.y+daily.h+1,'Gift action within viewport');
   await p.locator('#rewardTasksTab').click();assert.equal(await p.locator('.reward-task').count(),3);
   assert.equal(await p.locator('[data-mission-claim]:enabled').count(),0);
   await shot('tasks-'+viewport.width);
   assert((await cssBox('#rewardTasksPane')).overflowX<=1);
   await p.locator('#rewardWheelTab').click();await shot('wheel-'+viewport.width);
   const wheel=await cssBox('.gift-wheel-stage'),pane=await cssBox('#rewardWheelPane');assert(wheel.x>=pane.x-1&&wheel.x+wheel.w<=pane.x+pane.w+1);
   const action=await cssBox('#wheelSpinBtn');assert(action.y+action.h<=pane.y+pane.h+1,'Wheel action within viewport');
   assert(await p.locator('#wheelSpinBtn').isEnabled());records.push({viewport,daily,wheel,pane});
  }
  await p.setViewportSize({width:390,height:844});
  await p.locator('#rewardDailyTab').click();await p.locator('#dailyClaimBtn').click();assert.equal((await state()).balance,10);assert.equal((await state()).model.dailyClaimed,1);
  assert.equal(await p.locator('.reward-day.is-received').count(),1);assert.equal(await p.locator('.reward-day.is-next').count(),1);
  await shot('gifts-claimed');await p.evaluate(()=>{document.querySelector('#dailyClaimBtn').click();document.querySelector('#dailyClaimBtn').click()});assert.equal((await state()).balance,10);
  await p.locator('#rewardWheelTab').click();await p.evaluate(()=>__rewardQA.choose(6));
  const before=await cssBox('.gift-wheel-pointer');await p.locator('#wheelSpinBtn').click();await p.waitForFunction(()=>__rewardQA.state().pending);
  assert.equal((await state()).balance,10);
  const angle=()=>p.locator('#rewardWheelDisc').evaluate(e=>e.style.transform);
  await p.waitForTimeout(450);const angle1=await angle();await shot('wheel-spinning');await p.waitForTimeout(450);assert.notEqual(angle1,await angle());
  assert(await p.locator('#wheelSpinBtn').isDisabled());await p.waitForFunction(()=>!__rewardQA.state().pending,null,{timeout:8000});
  assert.equal((await state()).balance,60);assert.equal((await state()).model.lastPrize.amount,50);
  assert.equal(await p.evaluate(()=>SlimeDailyRewards.indexAtAngle(__rewardQA.state().model.wheelAngle)),6);
  const after=await cssBox('.gift-wheel-pointer');assert(Math.abs(before.x-after.x)<1&&Math.abs(before.y-after.y)<1);
  assert((await p.locator('#wheelPrize').innerText()).includes('+50'));await shot('wheel-prize');
  await p.locator('#wheelSpinBtn').click();await p.locator('#adCancelBtn').click();await p.waitForFunction(()=>!__rewardQA.state().busy);assert.equal((await state()).model.adSpins,0);assert.equal((await state()).balance,60);
  await p.locator('#wheelSpinBtn').click();await p.locator('#adRewardBtn').click();await p.waitForFunction(()=>__rewardQA.state().pending);await p.locator('#closePanelBtn').click();await p.waitForFunction(()=>!__rewardQA.state().pending,null,{timeout:8000});assert.equal((await state()).balance,110);assert.equal((await state()).model.adSpins,1);
  await open();await p.locator('#rewardWheelTab').click();assert(await p.locator('#wheelSpinBtn').isDisabled());assert((await p.locator('#wheelTimer').innerText()).includes('Видео через'));await shot('wheel-cooldown');
  await p.evaluate(()=>__rewardQA.expireAd());await p.locator('#wheelSpinBtn').click();await p.locator('#adRewardBtn').click();await p.waitForFunction(()=>__rewardQA.state().pending);const preReload=await state();
  await p.reload({waitUntil:'domcontentloaded'});await ready();assert.equal((await state()).balance,preReload.balance+50);assert.equal((await state()).pending,null);
  await p.reload({waitUntil:'domcontentloaded'});await ready();assert.equal((await state()).balance,preReload.balance+50);
  await open();await p.locator('#rewardWheelTab').click();assert(await p.locator('#wheelSpinBtn').isDisabled());assert((await p.locator('#wheelSpinBtn').innerText()).includes('На сегодня всё'));
  await p.evaluate(()=>__rewardQA.nextDay());assert(await p.locator('#wheelSpinBtn').isEnabled());await p.locator('#rewardDailyTab').click();assert((await p.locator('#dailyDayCaption').innerText()).includes('2'));await p.locator('#dailyClaimBtn').click();assert.equal((await state()).balance,preReload.balance+65);
  await p.evaluate(()=>__rewardQA.setup());assert.equal((await p.evaluate(()=>__rewardQA.legacy(4))).healthBonus,20);assert.equal((await p.evaluate(()=>__rewardQA.legacy(2))).balance,4);

  const missions=await p.evaluate(()=>{
    const day=SlimeDailyRewards.dayKey(),fresh=SlimeDailyRewards.normalize(null);
    const model={...fresh,missions:{day,progress:{depth:180,blocks:35,shards:18,runs:2},claimed:[]}};
    __rewardQA.setup({rewards:model});return __rewardQA.state().missions.tasks;
  });
  await open();await p.locator('#rewardTasksTab').click();await shot('tasks-ready');
  const mission=p.locator(`[data-mission-claim="${missions[0].id}"]`);
  await mission.click();assert.equal((await state()).balance,missions[0].amount);
  assert(await mission.isDisabled());assert.equal(await p.locator('.reward-task.is-received').count(),1);await shot('tasks-claimed');
  await p.reload({waitUntil:'domcontentloaded'});await ready();assert.equal((await state()).balance,missions[0].amount);
  await open();await p.locator('#rewardTasksTab').click();assert(await mission.isDisabled());
  await p.evaluate(()=>__rewardQA.rotateMissions());assert.equal(await p.locator('.reward-task.is-received').count(),0);assert.equal(await p.locator('[data-mission-claim]:enabled').count(),0);

  // An ordinary descent, with the actual Play, Pause, and Finish controls.
  await p.evaluate(()=>__rewardQA.setup());await p.locator('#worldStartBtn').click();
  await p.waitForFunction(()=>__rewardQA.runState()?.depth>42,null,{timeout:35000});
  await p.locator('#endRunBtn').click();await p.locator('#finishRunBtn').click();
  const played=await p.evaluate(()=>__rewardQA.runState());assert(played.depth>42&&played.ended);
  for(const task of (await state()).missions.tasks)assert.equal(task.progress,Math.min(task.value,({depth:Math.floor(played.depth),blocks:played.blocks,shards:played.shards,runs:1})[task.id]));

  await p.emulateMedia({reducedMotion:'reduce'});await p.reload({waitUntil:'domcontentloaded'});await ready();
  await p.evaluate(()=>{__rewardQA.setup();__rewardQA.choose(6)});await open();await p.locator('#rewardWheelTab').click();await p.locator('#wheelSpinBtn').click();await p.waitForFunction(()=>!__rewardQA.state().pending,null,{timeout:1000});assert.equal((await state()).balance,50);
  await p.evaluate(()=>{window.ysdk={adv:{showRewardedVideo({callbacks}){callbacks.onError()}}}});await p.locator('#wheelSpinBtn').click();await p.waitForFunction(()=>!__rewardQA.state().busy);assert.equal((await state()).balance,50);assert.equal((await state()).model.adSpins,0);
  await p.emulateMedia({reducedMotion:'no-preference'});await p.reload({waitUntil:'domcontentloaded'});await ready();
  await p.evaluate(()=>{__rewardQA.setup({sound:true});__rewardQA.choose(7)});await open();await p.locator('#rewardWheelTab').click();await p.locator('#wheelSpinBtn').click();
  await p.waitForFunction(()=>!__rewardQA.state().pending,null,{timeout:8000});const audio=await p.evaluate(()=>__rewardAudio);
  assert(audio.includes('start.mp3')&&audio.includes('index.mp3')&&audio.includes('detent.mp3')&&audio.includes('rare.mp3'),JSON.stringify(audio));
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({records,played,audio,errors},null,2));
  console.log('Mobile and desktop, daily gifts/states, missions in a real descent, keyboard navigation, wheel motion and audio, save/reload and opt-in rewarded path passed.');
 }catch(error){for(const p of browser.contexts().flatMap(c=>c.pages())){console.log(await p.evaluate(()=>window.__rewardQA?.state()).catch(()=>null));await p.screenshot({path:path.join(out,'failure.png')}).catch(()=>{})}throw error}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
