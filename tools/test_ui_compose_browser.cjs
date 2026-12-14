const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const address=process.env.QA_URL||'http://127.0.0.1:8787/';
const output=process.env.QA_OUT;
const curve='slime-button-spring';
const focusRing=el=>el.evaluate(n=>getComputedStyle(n).outlineStyle);
const underlines=el=>el.evaluate(n=>['::before','::after'].map(p=>{
  const s=getComputedStyle(n,p);return s.content!=='none'&&s.display!=='none'&&parseFloat(s.height)>0&&parseFloat(s.height)<=3;
}));
(async()=>{
 if(output)fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const opts of [{width:1280,height:900},{width:390,height:844,touch:true},{width:320,height:568,touch:true,reduce:true}]){
  const c=await browser.newContext({viewport:{width:opts.width,height:opts.height},isMobile:!!opts.touch,hasTouch:!!opts.touch,reducedMotion:opts.reduce?'reduce':'no-preference'});
  await c.addInitScript(()=>{
   if(!localStorage.getItem('slime_feed_and_fall_save'))localStorage.setItem('slime_feed_and_fall_save',JSON.stringify({
    schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire','frost','cloning','telekinesis'],
    mutationLevels:{fire:3,frost:1,cloning:1,telekinesis:3},mutationUltimateStages:{telekinesis:1},selectedMutation:'fire',activeMutationPool:['fire'],researchUnits:1100,sound:false
   }));
   window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
  });
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const shot=async n=>{if(output&&opts.width===390){await p.waitForTimeout(210);await p.screenshot({path:output+'/'+n+'.png'});}};
  const hasSpring=el=>el.evaluate((n,key)=>n.getAnimations().some(a=>a.id===key),curve);
  await p.goto(address);
  await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  const wardrobe=p.locator('#wardrobeBtn');
  await p.waitForFunction(()=>{const n=document.querySelector('#wardrobeBtn');return n&&!n.disabled&&n.getClientRects().length;});
  if(!opts.reduce){
    await p.keyboard.press('Tab');await wardrobe.focus();
    assert.notEqual(await focusRing(wardrobe),'none');
  }
  await wardrobe.click();await p.locator('.wardrobe').waitFor();
  const wardrobeTab=p.locator('#wardrobeSynthesisTab');
  await wardrobeTab.click();
  assert.equal(await wardrobeTab.getAttribute('aria-selected'),'true');
  assert.equal(await hasSpring(wardrobeTab),!opts.reduce);
  assert.deepEqual(await underlines(wardrobeTab),[false,false]);
  await p.locator('#closePanelBtn').click();
  assert.equal(await focusRing(wardrobe),'none');
  if(!opts.reduce){
    await wardrobe.click();await p.keyboard.press('Escape');
    await p.waitForFunction(()=>document.querySelector('#panelOverlay').classList.contains('hidden'));
    assert(await wardrobe.evaluate(n=>n===document.activeElement));
    assert.notEqual(await focusRing(wardrobe),'none','keyboard close restores visible focus');
  }

  await p.locator('.mutation-lab-button').click();
  const development=p.locator('#labMutationsTab');
  await development.click();
  assert.equal(await hasSpring(development),!opts.reduce);
  assert.deepEqual(await underlines(development),[false,false]);
  const pane=p.locator('#labMutationsPane');
  const current=pane.locator('.lab-row-current');
  assert.match(await current.textContent(),/Текущая/);
  assert.match(await pane.locator('#mutationChooseBtn').textContent(),/Выбрано/);
  await shot('development');
  const chooser=pane.locator('[data-lab-chooser]');
  const dialog=p.locator('#labMutationPicker');
  await chooser.click();await dialog.waitFor();
  assert.equal(await dialog.evaluate(el=>el.getAnimations().some(a=>a.id==='lab-development-picker-enter')),!opts.reduce);
  const close=dialog.locator('[data-lab-picker-close]');
  const paint=await close.evaluate(n=>{const s=getComputedStyle(n);return [s.backgroundImage,s.boxShadow,s.borderLeftWidth];});
  assert.match(paint[0],/close-red-enamel/);assert.equal(paint[1],'none');assert.equal(paint[2],'0px');
  await shot('development-picker');
  await close.click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await chooser.evaluate(n=>n===document.activeElement),true);
  assert.equal(await focusRing(chooser),'none');
  await chooser.click();
  await p.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await chooser.evaluate(n=>n===document.activeElement),true);
  await chooser.click();await dialog.locator('[data-lab-mutation="frost"]').click();
  await p.waitForFunction(()=>document.querySelector('#labMutationsPane')?.dataset.mutationId==='frost'&&!document.querySelector('#labMutationsPane').hidden);
  assert.equal(await pane.locator('.lab-skill-name').evaluate(n=>n.getAnimations().some(a=>a.id==='lab-development-swap')),!opts.reduce);
  assert.equal(await p.locator('#labSynthesisPane').isHidden(),true);
  await chooser.click();await dialog.waitFor();
  assert.equal(await dialog.locator('[data-lab-mutation="frost"]').getAttribute('aria-pressed'),'true');
  await close.click();await dialog.waitFor({state:'hidden'});
  await chooser.click();await dialog.waitFor();
  await dialog.locator('[data-lab-mutation="telekinesis"]').click();
  await p.waitForFunction(()=>document.querySelector('#labMutationsPane')?.dataset.mutationId==='telekinesis');
  const complete=pane.locator('.lab-row-complete');
  assert.equal(await complete.count(),2,'Both earlier stages are passive status labels');
  const currentStage=()=>pane.locator('[aria-current="step"]').getAttribute('data-development-stage');
  assert.equal(await currentStage(),'3','A legacy lower selection does not lock the player on it');
  for(const label of await complete.all()){
    assert.equal(await label.evaluate(n=>n.tagName),'SPAN');
    assert.equal(await label.textContent(),'Развито');
    assert.equal(await label.evaluate(n=>n.children.length),0,'No decorative checkmark');
    assert.equal(await label.evaluate(n=>!n.closest('button,[role="button"]')&&!n.hasAttribute('tabindex')),true);
    if(opts.touch)await label.tap();else await label.click();
    assert.equal(await hasSpring(label),false);
    assert.equal(await currentStage(),'3','Clicking the label cannot select a stage');
  }
  await shot('development-static-status');
  await p.locator('#closePanelBtn').click();
  const rewards=p.locator('.header-rewards-btn');
  await rewards.click();await p.locator('.rewards-tabs').waitFor();
  const daily=p.locator('#rewardDailyTab');
  assert.deepEqual(await underlines(daily),[false,false]);
  const wheel=p.locator('#rewardWheelTab');await wheel.click();
  assert.equal(await wheel.getAttribute('aria-selected'),'true');
  assert.equal(await hasSpring(wheel),!opts.reduce);
  assert.deepEqual(await underlines(wheel),[false,false]);
  await p.locator('#closePanelBtn').click();
  assert.deepEqual(errors,[]);
  console.log(opts.width+'×'+opts.height+': pointer and keyboard focus, matching tabs, shared rebound, animated picker and correct Development tab.');
  await c.close();
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
