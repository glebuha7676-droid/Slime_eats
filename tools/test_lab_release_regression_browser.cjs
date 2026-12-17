'use strict';
// Test the packaged app, not individual rendering modules. This also works against Pages.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const url=process.env.QA_URL||'http://127.0.0.1:8832/';
const output=process.env.QA_OUT||'outputs/lab-release-regression';
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-dev-shm-usage','--no-sandbox',...(process.env.QA_PROXY?[('--proxy-server='+process.env.QA_PROXY)]:[])]});
 try {
 for(const [w,h,reduced] of [[320,568,true],[390,844,false],[1280,920,false]].filter(([w])=>!process.env.QA_WIDTH||+process.env.QA_WIDTH===w)){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600,reducedMotion:reduced?'reduce':'no-preference',ignoreHTTPSErrors:!!process.env.QA_PROXY});
  await c.addInitScript(()=>{ if(!localStorage.getItem('slime_feed_and_fall_save')) localStorage.setItem('slime_feed_and_fall_save',JSON.stringify({
    schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire','cloning'],
    mutationLevels:{fire:1,cloning:1,infinity:3},activeMutationPool:['fire'],researchUnits:90000,
    mutationMastery:{fire:400},rewards:{version:2,infinityUnlocked:true},sound:false
  }));});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  const ready=()=>p.waitForFunction(()=>window.SlimeGameDebug&&document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await ready();
  if(!reduced){
    const count=()=>p.evaluate(()=>SlimeDishEffects.status().painted);
    const before=await count();
    await p.waitForFunction(n=>SlimeDishEffects.status().painted>n+3,before);
    // Browser may hand the game a blur during initial load (e.g. address bar).
    // Stay visible and do not send a focus event or a gesture to wake the effects.
    await p.evaluate(()=>dispatchEvent(new Event('blur')));
    const blurred=await count();
    await p.waitForFunction(n=>!document.hidden&&SlimeDishEffects.status().painted>n+3,blurred,{timeout:4500});
    await p.evaluate(()=>dispatchEvent(new Event('focus')));
  }
  await p.locator('#homeMenuBtn').click();
  assert(await p.locator('#homeMenuOverlay').isVisible());
  assert(await p.locator('#homeSoundBtn').isVisible());
  assert(await p.locator('[data-home-graphics="performance"]').isVisible());
  await p.locator('#homeLanguageOpenBtn').click();
  assert.equal(await p.locator('[data-home-language]').count(),12);
  await p.locator('#homeLanguageList img').evaluateAll(nodes=>Promise.all(nodes.map(img=>img.decode())));
  await p.waitForTimeout(300);
  await p.screenshot({path:output+'/menu-'+w+'.png'});
  await p.locator('#homeLanguageBackBtn').click();
  await p.locator('#homeMenuCloseBtn').click();
  await p.locator('.header-rewards-btn').click();
  const orbs=p.locator('canvas[data-reward-orb]');
  await orbs.first().waitFor();
  const orbState=await orbs.evaluateAll(nodes=>nodes.map(node=>({
    kind:node.dataset.rewardOrb,painted:node.hasAttribute('data-painted'),
    alpha:node.getContext('2d').getImageData(58,58,1,1).data[3], motion:getComputedStyle(node).animationName
  })));
  assert.deepEqual(orbState.map(x=>x.kind),['blue','red']);
  assert(orbState.every(x=>x.painted&&x.alpha>150&&(!reduced?x.motion==='reward-pole-drift':true)),JSON.stringify(orbState));
  await p.waitForTimeout(450);
  await p.screenshot({path:output+'/daily-'+w+'.png'});
  await p.locator('#closePanelBtn').click();
  await p.locator('.mutation-lab-button').click();
  await p.locator('#labSynthesisTab').click();
  await p.locator('#labSynthesisPane .lab-tray').evaluate(tray=>{
    window.__lockedFrames=[];
    const capture=()=>{
      if(!tray.isConnected)return;
      if(tray.closest('#labSynthesisPane').dataset.synthesisPhase==='idle'){
        __lockedFrames.push([...tray.querySelectorAll('.lab-tray-food')].map(e=>{
          const cs=getComputedStyle(e);return cs.visibility==='hidden'||+cs.opacity===0;
        }).every(Boolean));
      }
      requestAnimationFrame(capture);
    };requestAnimationFrame(capture);
  });
  const next=p.locator('[data-synthesis-step="1"]');
  for(let i=0;i<4;i++){ await next.click();await p.waitForTimeout(80); }
  const lock=await p.evaluate(()=>__lockedFrames);
  assert(lock.length>10&&lock.every(Boolean),'Locked food appeared during browse');
  await p.screenshot({path:output+'/locked-'+w+'.png'});
  if(!reduced){
    await p.locator('#labUnlockMutation').click();
    await p.locator('#labSynthesisPane[data-synthesis-phase=working]').waitFor();
    await p.waitForTimeout(1150);
    const accent=await p.locator('#labSynthesisPane .lab-tray').evaluate(x=>({
      light:x.querySelector('.lab-synthesis-nozzle').style.getPropertyValue('--lab-fx-key'),
      pixels:x.querySelector('canvas').getContext('2d').getImageData(0,0,x.querySelector('canvas').width,x.querySelector('canvas').height).data.some((v,i)=>i%4===3&&v>0)
    }));
    assert(accent.light&&accent.pixels,JSON.stringify(accent));
    await p.screenshot({path:output+'/synthesis-fx-'+w+'.png'});
    await p.locator('#labEquipSynthesized').waitFor();
  }
  await p.locator('#labMutationsTab').click();
  await p.waitForTimeout(280);
  await p.locator('#labMutationsPane').evaluate(pane=>{
    const nodes=[pane,...['.lab-tray','.lab-tray-machine','.lab-evolution-lights','.lab-evolution-visual','.lab-float-light'].map(s=>pane.querySelector(s))];
    const rect=()=>{const r=nodes[2].getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
    const origin=rect(),trace=[];
    window.__develop=()=>({same:nodes.every(e=>e.isConnected&&pane.contains(e)),origin,after:rect(),trace});
    const capture=()=>{
      if(!pane.isConnected)return;
      trace.push(rect());
      requestAnimationFrame(capture);
    };requestAnimationFrame(capture);
  });
  const select=async id=>{
    await p.locator('#labMutationsPane [data-lab-chooser]').click();
    await p.locator('#labMutationPicker[open] [data-lab-mutation="'+id+'"]').click();
    await p.waitForFunction(id=>document.querySelector('#labMutationsPane').dataset.mutationId===id,id);
    await p.waitForTimeout(250);
    assert.equal(await p.locator('#labMutationsPane .lab-tray-food').count(),1);
    const gap=await p.locator('#labMutationsPane').evaluate(n=>n.querySelector('.lab-development-list').getBoundingClientRect().top -
      n.querySelector('#mutationChooseBtn, #labGoSynthesis, #labGoRewards').getBoundingClientRect().bottom);
    assert(gap>-1.1,'Development button overlaps its stage rows: '+gap);
  };
  if(await p.locator('#labMutationsPane').getAttribute('data-mutation-id')==='fire'){
    const upgrade=p.locator('#mutationUpgradeBtn');
    await upgrade.click();
    await p.locator('#mutationEvolutionConfirmBtn').click();
    if(!reduced){
      await p.locator('#labMutationsPane .lab-tray.is-evolving').waitFor();
      await p.waitForTimeout(1430);
      assert((await p.locator('#labMutationsPane .lab-tray').evaluate(x=>x.style.getPropertyValue('--lab-fx-key'))).includes('#'));
      await p.screenshot({path:output+'/development-fx-'+w+'.png'});
    }
    await p.waitForFunction(()=>document.querySelector('#labMutationsPane .lab-tray').dataset.foodStage==='2');
  }
  await select('cloning');
  await p.screenshot({path:output+'/spores-'+w+'.png'});
  await select('infinity');
  const scene=await p.locator('#labMutationsPane').evaluate(async n=>{
    const background=getComputedStyle(n,'::before').backgroundImage;
    const path=background.match(/url\("(.*?)"\)/)?.[1];
    const img=new Image();img.src=path;await img.decode();
    return [background,img.naturalWidth,img.naturalHeight];
  });
  assert(scene[0].includes('lab-violet-field.webp')&&scene[1]===720&&scene[2]===1080,scene.toString());
  await p.screenshot({path:output+'/infinity-'+w+'.png'});
  await select('fire');
  const dev=await p.evaluate(()=>__develop());
  assert(dev.same&&dev.trace.length>10,JSON.stringify(dev.origin));
  for(const frame of dev.trace) assert(frame.every((p,i)=>Math.abs(p-dev.origin[i])<1.1),JSON.stringify({origin:dev.origin,frame}));
  assert.deepEqual(errors,[]);
  console.log(w,'boot and blur FX, 12 flags, two animated spheres, locked frames:',lock.length,'stable pedestal frames:',dev.trace.length);
  await c.close();
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
