/* Run against a localhost source or release with Playwright, e.g. REACTIVE_URL=http://127.0.0.1:8766/. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const expected=['catFace','emojiFace','sigmaFace','robloxFace','animeFace','buldakCup','ledMask','buttonEyes','pixelHearts'];
const key='slime_feed_and_fall_save',url=process.env.REACTIVE_URL||'http://127.0.0.1:8766/';
const directory=process.env.REACTIVE_OUT||'outputs/reactive-accessories';
fs.mkdirSync(directory,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 const errors=[], failures=[];
 try {
 const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 p.on('pageerror',err=>errors.push(err.message));
 p.on('response',resp=>{if(resp.status()>=400&&resp.url().includes('/assets/ui/wardrobe/reactive/'))failures.push(resp.url());});
 await p.addInitScript(({key,expected})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},unlockedMutations:['fire'],mutationLevels:{fire:3},activeMutationPool:['fire'],researchUnits:300,sound:false,wardrobe:{accessories:expected}}));
 },{key,expected});
 await p.goto(url);
 await p.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:90000});
 const count=await p.evaluate(()=>SlimeWardrobe.catalogs.accessories.length);
 await p.locator('#wardrobeBtn').click();
 await p.waitForFunction(n=>{
   const imgs=[...document.querySelectorAll('.wardrobe-card .wardrobe-item-art')];
   return imgs.length===n&&imgs.every(f=>f.complete&&f.naturalWidth>0);
 },count);
 for(const id of expected){
  await p.locator(`[data-item=${id}]`).click();
  const equip=p.locator('#wardrobeEquip');
  await equip.click();
  const equipped=await p.evaluate(key=>{const s=JSON.parse(localStorage.getItem(key));return (s.data||s).wardrobe.accessory;},key);
  assert.equal(equipped,id,'Equipped and persisted '+id);
 }
 await p.screenshot({path:directory+'/hearts-wardrobe-390.png'});
 await p.reload();
 await p.locator('#wardrobeBtn').click();
 await p.locator('.wardrobe-preview-status').filter({hasText:'На слайме'}).waitFor();
 const checks=await p.evaluate(async ids=>{
  const A=SlimeAvatarRenderer;
  const forms={classic:{},fire:{bodyVariant:'fireUltra',fireEyes:true,irisTint:'#ff9a22'},frost:{bodyVariant:'frostUltra',frostEyes:true,irisTint:'#3a9fff',cheekFilter:'hue-rotate(195deg) saturate(.85) brightness(1.08) contrast(1.06)'},storm:{bodyVariant:'electricUltra',electricEyes:true,irisTint:'#ffd84e'}};
  const base={x:380,y:416,radius:172,appearance:'cute-v2',skin:'classic',emotion:'focused',timestamp:12000};
  for(const opt of Object.values(forms))await A.preloadAppearance({...base,...opt});
  for(const id of ids)await A.whenReady(id);
  const c=document.createElement('canvas');c.width=c.height=760;
  const t=c.getContext('2d',{willReadFrequently:true});
  function frame(accessory,form,e='focused',ts=12000,vitals){
   t.clearRect(0,0,760,760);
   A.drawSlimeAvatar(t,{...base,...forms[form],emotion:e,timestamp:ts,accessory,accessoryVitals:vitals});
   return t.getImageData(0,0,760,760).data;
  }
  function delta(a,b,box=[0,0,760,760]){
   let n=0;for(let y=box[1];y<box[3];y++)for(let x=box[0];x<box[2];x++){
    const i=4*(y*760+x); if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])n++;
   }return n;
  }
  const combined={};
  for(const form of Object.keys(forms)){
   const baseline=frame('none',form);
   combined[form]={};
   for(const id of ids) {
    frame(id,form,'focused',12000,{value:100,max:100});
    const p=frame(id,form,'focused',12400,{value:100,max:100});
    combined[form][id]=delta(p,baseline);
    if(id==='ledMask'||id==='buttonEyes')combined[form][id+'Mouth']=delta(p,baseline,[330,470,430,503]);
   }
   for(const id of ['sigmaFace','emojiFace','animeFace','ledMask']){
    let a=frame(id,form,'joy',13000);
    a=frame(id,form,'joy',13400);
    let b=frame(id,form,'hurt',13700);
    b=frame(id,form,'hurt',14100);
    combined[form][id+'Reaction']=delta(a,b,[260,356,500,504]);
   }
  }
  const health=(value,ts,event)=>frame('pixelHearts','classic','focused',ts,{value,max:100,event});
  const full=health(100,16000);health(33,16100,{delta:-67,kind:'hazard',at:16100});const hurt=health(33,16440);
  health(67,16600,{delta:34,kind:'heal',at:16600});const recovered=health(67,17000);
  combined.hearts={damage:delta(full,hurt,[240,120,520,243]),recovery:delta(hurt,recovered,[240,120,520,243])};
  return combined;
 },expected);
 // Emoji intentionally uses the original face during a neutral/focused beat.
 for(const form of ['classic','fire','frost','storm']){
  for(const id of expected.filter(x=>x!=='emojiFace'))assert(checks[form][id]>120,`${form} ${id} paints visible pixels`);
  for(const id of ['sigmaFace','emojiFace','animeFace','ledMask'])assert(checks[form][id+'Reaction']>120,`${form} ${id} reacts`);
  assert.equal(checks[form].ledMaskMouth,0,`${form} LED leaves native mouth untouched`);
  assert.equal(checks[form].buttonEyesMouth,0,`${form} buttons leave native mouth untouched`);
 }
 assert(checks.hearts.damage>100&&checks.hearts.recovery>100,'Hearts respond to real-energy inputs in both directions');
 assert.deepEqual(errors,[]);
 assert.deepEqual(failures,[]);
 fs.writeFileSync(directory+'/checks.json',JSON.stringify({count,checks},null,2));
 console.log('Reactive outfit checks passed:',JSON.stringify({count,checks}));
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
