/* Synthesis is unchanged; exercise real Development actions on a disposable save. */
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=process.env.QA_URL||'http://127.0.0.1:8778/',out=process.env.QA_OUT||'outputs/lab-float';
const key='slime_feed_and_fall_save';
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const [w,h,reduced] of [[390,844,false],[320,568,true],[1100,880,false]]){
  const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
  await c.addInitScript(({key})=>{
   const ids=['fire','frost','electric','nano','telekinesis','cloning','anomaly'];
   localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:ids,mutationLevels:{fire:1,frost:3,electric:3,nano:1,telekinesis:3,cloning:3,anomaly:3,infinity:3},mutationMastery:{fire:9999,nano:9999},activeMutationPool:['frost'],researchUnits:90000,sound:false,rewards:{version:2,dailyClaimed:7,infinityUnlocked:true}}));
   window.YaGames={init:async()=>({environment:{i18n:{lang:'ru'}},getStorage:async()=>localStorage,getPlayer:async()=>null, features:{LoadingAPI:{ready(){}},GameplayAPI:{start(){},stop(){}}}})};
  },{key});
  const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().includes('/assets/'))errs.push(r.url());});
  await p.goto(url);await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:85000});
  await p.locator('.mutation-lab-button').click();await p.locator('#labMutationsTab').click();
  const select=async id=>{await p.locator('[data-lab-chooser]').first().click();await p.locator('#labMutationPicker[open] [data-lab-mutation="'+id+'"]').click();await p.waitForFunction(id=>document.querySelector('#labMutationsPane').dataset.mutationId===id,id);};
  await select('infinity');
  await p.waitForFunction(()=>[...document.querySelectorAll('#labMutationsPane img')].every(x=>x.complete&&x.naturalWidth));
  const infinity=await p.locator('#labMutationsPane').evaluate(e=>({art:getComputedStyle(e,'::before').backgroundImage,overflow:e.scrollWidth-e.clientWidth}));
  assert.match(infinity.art,/infinity/);assert.equal(await p.locator('#labMutationsPane').getAttribute('data-mutation-level'),'3');assert(infinity.overflow<=1);
  if(w<=390)await p.locator('.panel-modal').screenshot({path:out+'/infinity-'+w+'.png'});
  await select('cloning');
  if(w===390)await p.locator('#labMutationsPane .lab-tray').screenshot({path:out+'/spores.png'});
  await select(w===1100?'fire':'nano');
  const getOffset=()=>p.locator('#labMutationsPane .lab-food-hover').first().evaluate(h=>Number.parseFloat(getComputedStyle(h).translate.split(' ')[1])||0);
  const a=await getOffset();await p.waitForTimeout(540);const z=await getOffset();
  if(reduced){assert.equal(a,0);assert.equal(z,0);}
  else{assert(a>=-8.1&&a<=-3.9&&z>=-8.1&&z<=-3.9,JSON.stringify({a,z}));assert(Math.abs(a-z)>.15);}
  const id=w===1100?'fire':'nano';
  if(!reduced)await p.evaluate(()=>{
   window.__labFrames=[];
   function tick(){
    const t=document.querySelector('#labMutationsPane .lab-tray');
    if(!t)return;
    const hosts=t.querySelectorAll('.lab-food-hover');
    const off=h=>parseFloat(getComputedStyle(h).translate.split(' ')[1])||0;
    window.__labFrames.push({stage:t.dataset.foodStage,active:t.classList.contains('is-evolving'),offset:off(hosts[0]),in:hosts[1]&&off(hosts[1]),mix:[...hosts].map(h=>h.getAttribute('data-morph-vfx')===null?0:Number(h.style.getPropertyValue('--lab-morph-vfx'))),now:performance.now()});
    if(t.dataset.foodStage==='1')requestAnimationFrame(tick);
   }
   requestAnimationFrame(tick);
  });
  const canvas=p.locator('#labMutationsPane .lab-evolution-visual');
  const rec=[];
  let cdp;
  if(w===390&&process.env.QA_CAPTURE==='1'){
   cdp=await c.newCDPSession(p);cdp.on('Page.screencastFrame',f=>{rec.push({data:f.data,t:f.metadata.timestamp});void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:94,maxWidth:390,maxHeight:844,everyNthFrame:1});
  }
  await p.locator('#mutationUpgradeBtn').click();await p.locator('#mutationEvolutionConfirmBtn').click();
  if(!reduced){
   await p.locator('.lab-tray.is-evolving').waitFor();
   await p.waitForTimeout(1080);
   assert(await canvas.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((x,i)=>i%4===3&&x>110)));
  }
  await p.waitForFunction(()=>document.querySelector('#labMutationsPane .lab-tray')?.dataset.foodStage==='2');
  if(cdp){await p.waitForTimeout(800);await cdp.send('Page.stopScreencast');const dest=out+'/screencast';fs.mkdirSync(dest,{recursive:true});rec.forEach(({data},i)=>fs.writeFileSync(dest+'/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(data,'base64')));fs.writeFileSync(dest+'/times.json',JSON.stringify(rec.map(f=>f.t)));}
  if(!reduced){
   await p.waitForFunction(()=>window.__labFrames.at(-1)?.stage==='2');
   const frames=await p.evaluate(()=>__labFrames), active=frames.filter(x=>x.active);
   const idle=frames.slice(0,frames.findIndex(x=>x.active)).at(-1),first=active[0],last=active.at(-1),end=frames.at(-1);
   assert(active.length>25&&idle&&end.stage==='2');assert(Math.abs(idle.offset-first.offset)<.9&&Math.abs(last.in-end.offset)<.9,JSON.stringify({idle,first,last,end}));
   assert(active.some(f=>f.mix[0]>.50)&&active.some(f=>f.mix[1]>.50)&&active.every(f=>f.mix[0]===0||!(f.mix[1]>0)));
   console.log(w,id,active.length,'frames, handoff jumps',Math.abs(idle.offset-first.offset).toFixed(2),Math.abs(last.in-end.offset).toFixed(2));
  }
  const state=await p.evaluate(({key,id})=>{const s=JSON.parse(localStorage.getItem(key));const v=s.data||s;return {level:v.mutationLevels[id],bank:v.researchUnits};},{key,id});
  assert.equal(state.level,2);assert.equal(state.bank,89950);assert.deepEqual(errs,[]);await c.close();
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
