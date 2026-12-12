const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const out=process.env.QA_OUT||'outputs/power-drawer';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/tmp/chromium',args:['--no-sandbox']});
 try{
 for(const [w,h,reduced] of [[390,844,false],[320,568,true],[1280,900,false]]){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:true,reducedMotion:reduced?'reduce':'no-preference',...(process.env.RECORD&&w===390?{recordVideo:{dir:out,size:{width:w,height:h}}}:{})});
  const p=await c.newPage();p.setDefaultTimeout(7500);let errors=[];p.on('pageerror',e=>errors.push(e.message));
  await c.addInitScript(()=>{
    const key='slime_feed_and_fall_save';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire','frost','electric'],mutationLevels:{fire:1,frost:1,electric:1},activeMutationPool:['electric'],researchUnits:900,sound:false}));
    window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
  });
  await p.goto(process.env.QA_URL||'http://127.0.0.1:8785/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  if(process.env.RECORD&&w===390)await p.waitForTimeout(380);
  const get=(s)=>p.locator(s), picker=get('#homeMonitorPicker'),selector=get('#homeMutationSelector'),overlay=get('#panelOverlay');
  const tile=id=>picker.locator('[data-home-mutation="'+id+'"]');
  const open=async()=>{await selector.tap();await picker.waitFor();};
  const closed=async()=>{
    assert(await picker.evaluate(e=>e.hidden&&e.inert&&e.getAttribute('aria-hidden')==='true'));
    assert.equal(await selector.getAttribute('aria-expanded'),'false');
  };
  await open();await p.waitForTimeout(520);
  const close=picker.getByRole('button',{name:'Закрыть выбор силы'});
  assert(await close.isVisible());
  await close.tap();await closed();
  assert(await selector.evaluate(el=>document.activeElement===el));
  await open();await close.focus();await p.keyboard.press('Enter');await closed();
  assert(await selector.evaluate(el=>document.activeElement===el));
  await open();await p.waitForTimeout(330);
  assert.equal(await picker.locator('[data-home-mutation]').count(),8);
  assert.equal(await picker.locator('.is-locked').count(),5);
  assert(await picker.locator('.is-locked img').evaluateAll(imgs=>imgs.every(x=>x.naturalWidth&&!getComputedStyle(x).filter.includes('brightness(0)'))));
  assert(await picker.locator('.console-mutation-grid').evaluate(e=>e.scrollHeight<=e.clientHeight+1));
  if(w===390)await p.screenshot({path:out+'/силуэты.png'});
  await tile('cloning').tap();await overlay.waitFor();await closed();
  assert.equal(await get('#labSynthesisTab').getAttribute('aria-selected'),'true');
  assert.equal(await get('#labUnlockMutation').getAttribute('data-unlock-mutation'),'cloning');
  await p.waitForTimeout(450);await get('#closePanelBtn').tap();await overlay.waitFor({state:'hidden'});await closed();
  assert(await selector.evaluate(el=>document.activeElement===el),'Return focus to the launcher, never to a stale tile');
  await open();await tile('electric').tap();await closed();
  assert(await overlay.isHidden(),'An owned current power does not open the lab');
  await open();await tile('frost').tap();await closed();
  await p.waitForFunction(()=>document.querySelector('.console-mutation-name').textContent==='Мороз');
  assert(await overlay.isHidden(),'Owned powers are available after returning from the lab');
  await open();const slime=await get('#slime').boundingBox();await p.touchscreen.tap(slime.x+slime.width*.5,slime.y+slime.height*.53);await closed();
  await open();await p.keyboard.press('Escape');await closed();
  await open();await get('.header-rewards-btn').tap();await overlay.waitFor();await closed();
  await get('#closePanelBtn').tap();await overlay.waitFor({state:'hidden'});
  await open();await tile('infinity').tap();await overlay.waitFor();await closed();
  assert(await get('#rewardDailyPane').isVisible(),'Unowned Infinity is a gift, not synthesizable');
  await get('#closePanelBtn').tap();await closed();
  assert.deepEqual(errors,[]);
  console.log(w,h,'PASS');
  const video=p.video();await c.close();if(video)console.log('VIDEO',await video.path());
 }
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
