'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const qa=process.env.QA_URL||'http://127.0.0.1:8832/';
const output=process.env.QA_OUT||'outputs/live-polish';
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-dev-shm-usage','--no-sandbox']});
 try{
 for(const [w,h,reduced] of [[320,568,true],[390,844,false],[1280,920,false]].filter(([w])=>!process.env.QA_WIDTH||+process.env.QA_WIDTH===w)){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
  await c.addInitScript(()=>{ if(!localStorage.getItem('slime_feed_and_fall_save')) localStorage.setItem('slime_feed_and_fall_save',JSON.stringify({
    schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:1},activeMutationPool:['fire'],researchUnits:90000,sound:false
  }));});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(qa);
  await p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'));
  await p.locator('#homeMenuBtn').click();
  assert.equal(await p.locator('#homeMenuOverlay .home-menu-modal').evaluate(el=>getComputedStyle(el).backgroundClip),'border-box');
  assert.equal(await p.locator('#homeMenuOverlay .home-menu-modal').evaluate(el=>getComputedStyle(el).boxShadow),'none');
  await p.screenshot({path:output+'/home-frame-'+w+'.png'});
  await p.keyboard.press('Escape');
  await p.locator('.mutation-lab-button').click();
  await p.locator('#labSynthesisTab').click();
  const next=p.locator('[data-synthesis-step="1"]'),prev=p.locator('[data-synthesis-step="-1"]');
  await next.waitFor();
  await p.waitForTimeout(330);
  const probe=await p.evaluate(()=>{
    const pane=document.querySelector('#labSynthesisPane'),tray=pane.querySelector('.lab-tray'),frame=document.querySelector('#panelOverlay .panel-modal'),button=pane.querySelector('[data-synthesis-step="1"]');
    const base=tray.querySelector('.lab-tray-food').getBoundingClientRect();
    const flags={transformWrites:[],frames:0,maxDx:0,maxDy:0,base:[base.left+base.width/2,base.top+base.height/2]};
    window.__synthSwitch=()=>({same:document.querySelector('#labSynthesisPane')===pane&&pane.querySelector('.lab-tray')===tray&&pane.querySelector('[data-synthesis-step="1"]')===button,...flags});
    const capture=()=>{
      if (!pane.isConnected) return;
      const child=tray.querySelector('.lab-tray-food:not(.lab-synth-food-ghost)');
      if(child){
        const r=child.getBoundingClientRect();flags.frames++;
        flags.maxDx=Math.max(flags.maxDx,Math.abs((r.left+r.width/2)-flags.base[0]));
        flags.maxDy=Math.max(flags.maxDy,Math.abs((r.top+r.height/2)-flags.base[1]));
        if(child.getAnimations().some(a=>(a.effect?.getKeyframes()||[]).some(k=>'transform' in k)))flags.transformWrites.push(child.dataset.foodId);
      }
      requestAnimationFrame(capture);
    };
    requestAnimationFrame(capture);
    return {options:[...pane.querySelectorAll('[data-synthesis-candidate]')].map(e=>e.dataset.synthesisCandidate),clip:getComputedStyle(frame).backgroundClip};
  });
  assert.equal(probe.clip,'border-box');
  assert(probe.options.length>=4);
  const wait=id=>p.waitForFunction(id=>document.querySelector('#labUnlockMutation')?.dataset.unlockMutation===id&&!document.querySelector('#labUnlockMutation')?.disabled,id);
  await next.click();await wait(probe.options[1]);
  await prev.click();await wait(probe.options[0]);
  // Newest choice wins even if prior candidates have not finished decoding.
  await next.evaluate(e=>{e.click();e.click();e.click();});
  await wait(probe.options[3]);
  await next.click();await wait(probe.options[4]);
  await p.locator('.lab-synth-socket').click();
  await p.locator(`#labSynthesisPicker[open] [data-synthesis-candidate="${probe.options[1]}"]`).click();
  await wait(probe.options[1]);
  await p.waitForTimeout(260);
  const result=await p.evaluate(()=>__synthSwitch());
  assert(result.same,JSON.stringify(result));
  assert(result.frames>12&&result.maxDx<1.1&&result.maxDy<1.1,JSON.stringify(result));
  assert.equal(result.transformWrites.length,0);
  assert.equal(await p.locator('#labSynthesisPane .lab-tray-food').count(),1);
  await p.screenshot({path:output+'/synthesis-frame-'+w+'.png'});
  const before=await p.evaluate(()=>SlimeGameDebug.save().researchUnits);
  const price=Number((await p.locator('#labUnlockMutation .lab-price').textContent()).replace(/[^0-9]/g,''));
  assert(price>0);
  await p.locator('#labUnlockMutation').click();
  await p.locator('#labEquipSynthesized').waitFor();
  const after=await p.evaluate(()=>SlimeGameDebug.save());
  assert.equal(after.unlockedMutations.filter(x=>x===probe.options[1]).length,1);
  assert.equal(before-after.researchUnits,price);
  await next.click();await wait(probe.options[0]);
  assert.equal(await p.locator('#labSynthesisPane .lab-tray-food:not(.lab-synth-food-ghost)').count(),1);
  assert.deepEqual(errors,[]);
  console.log(w,'stable panel and center',result,'single purchase',before-after.researchUnits);
  await c.close();
 }
 }finally {await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
