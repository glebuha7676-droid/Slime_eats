/* Run on a local Slime Eats release with ANIME_URL and CHROMIUM_PATH set. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const emotions=['idle','focused','anticipating','hungry','chewing','savoring','petting','pleased','surprised','joy','impact','power','hurt'];
const url=process.env.ANIME_URL||'http://127.0.0.1:8766/';
const out=process.env.ANIME_OUT;
const key='slime_feed_and_fall_save';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await c.newPage();const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.on('response',resp=>{if(resp.status()>=400&&resp.url().includes('/assets/ui/wardrobe/reactive/'))errors.push(resp.url());});
  await c.addInitScript(key=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},unlockedMutations:['fire'],mutationLevels:{fire:3},activeMutationPool:['fire'],sound:false,wardrobe:{accessories:['animeFace']}}));
  },key);
  await p.goto(url);await p.locator('#wardrobeBtn').click();
  await p.locator('[data-item=animeFace]').click();
  await p.locator('#wardrobeEquip').click();
  assert.equal(await p.evaluate(key=>{const s=JSON.parse(localStorage.getItem(key));return (s.data||s).wardrobe.accessory;},key),'animeFace');
  const results=await p.evaluate(async ({emotions,exportPng})=>{
   const variants={original:{},fire:{bodyVariant:'fireUltra',fireEyes:true,irisTint:'#ff9a22'},frost:{bodyVariant:'frostUltra',frostEyes:true,irisTint:'#3a9fff'},storm:{bodyVariant:'electricUltra',electricEyes:true,irisTint:'#ffd84e'}};
   const A=SlimeAvatarRenderer;
   const looks={x:380,y:416,radius:172,appearance:'cute-v2',skin:'classic',accessory:'animeFace',blink:false};
   for(const v of Object.values(variants))await A.preloadAppearance({...looks,...v});
   const decoded=await SlimeReactiveAccessories.whenReady('animeFace');
   await A.whenReady('animeFace');
   const c=document.createElement('canvas');c.width=c.height=760;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   const paint=(v,e,t,emotionTime=70)=>{ctx.clearRect(0,0,760,760);A.drawSlimeAvatar(ctx,{...looks,...v,emotion:e,emotionTime,timestamp:t});};
   function hash(box){
    const d=ctx.getImageData(...box).data;let h=2166136261;
    for(const n of d)h=Math.imul(h^n,16777619);
    return h>>>0;
   }
   const out={},arts={};
   for(const [k,v] of Object.entries(variants)){
    const poses=[];
    emotions.forEach((e,i)=>{
     paint(v,e,10000+i*500);
     poses.push(hash([282,363,197,135]));
     if(exportPng)arts[k+'-'+e]=c.toDataURL();
    });
    paint(v,'chewing',20000,120);
    const eyeA=hash([270,365,220,91]),mouthA=hash([340,458,80,40]);
    paint(v,'chewing',20013,37);const mouthOpen=hash([340,458,80,40]);
    paint(v,'chewing',20026,350);
    const eyeB=hash([270,365,220,91]),mouthB=hash([340,458,80,40]);
    if(exportPng)arts[k+'-bite']=c.toDataURL();
    const sprites=[];
    // Mid-transition: the renderer must not draw two different plates with two sets of pupils.
    const save=ctx.drawImage.bind(ctx);
    ctx.drawImage=(img,...args)=>{if(img.src?.includes('/anime-'))sprites.push(img.src.split('/').at(-1).split('?')[0]);return save(img,...args);};
    paint(v,'idle',23000);sprites.length=0;paint(v,'surprised',23016);paint(v,'surprised',23090);
    const changed=[...new Set(sprites)];
    sprites.length=0;paint(v,'hurt',23105);
    const hit=[...new Set(sprites)];
    ctx.drawImage=save;
    out[k]={poses,eyeA,eyeB,mouthA,mouthB,mouthOpen,changed,hit};
   }
   return {decoded,out,arts};
  },{emotions,exportPng:!!out});
  assert.equal(results.decoded.length,16);
  assert(results.decoded.every(Boolean),'All 14 plates decode from the actual release');
  for(const [k,r] of Object.entries(results.out)){
   assert.equal(new Set(r.poses).size,13,`${k}: every emotion differs visually`);
   assert.equal(r.eyeA,r.eyeB,`${k}: chewing keeps eyes fixed`);
   assert.equal(new Set([r.mouthA,r.mouthB,r.mouthOpen]).size,3,`${k}: three different chewing mouths`);
   assert.deepEqual(r.hit,['anime-hurt.webp'],`${k}: hurt reacts immediately instead of double-pupils`);
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  const calm=await p.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=360;const ctx=c.getContext('2d');
    const props={x:180,y:170,radius:125,appearance:'cute-v2',skin:'classic',emotion:'chewing',accessory:'animeFace',timestamp:12000};
    const draw=t=>{ctx.clearRect(0,0,360,360);SlimeAvatarRenderer.drawSlimeAvatar(ctx,{...props,emotionTime:t});return c.toDataURL();};
    return draw(120)===draw(350);
  });
  assert(calm,'Reduced motion uses a single still chewing pose');
  assert.deepEqual(errors,[]);
  if(out){
   fs.mkdirSync(out,{recursive:true});
   for(const [name,img] of Object.entries(results.arts))fs.writeFileSync(out+'/'+name+'.png',Buffer.from(img.split(',')[1],'base64'));
   await p.screenshot({path:out+'/wardrobe-390.png'});
  }
  console.log('Anime: 13 distinct poses on all four forms, bite, crunch and release mouths, immediate hurt, reduced motion and mobile equip verified.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
