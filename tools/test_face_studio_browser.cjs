const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const address=process.env.FACE_URL||'http://127.0.0.1:8760/';
const folder=process.env.FACE_PROOF;
const key='slime_feed_and_fall_save';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  for(const viewport of [{width:1280,height:840},{width:390,height:844},{width:320,height:568}]){
   const context=await browser.newContext({viewport,hasTouch:viewport.width!==1280,isMobile:viewport.width!==1280,deviceScaleFactor:1});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(address))errors.push(r.status()+' '+r.url());});
   await context.addInitScript(key=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},world:1,unlockedMutations:['fire'],mutationLevels:{fire:3},activeMutationPool:['fire'],researchUnits:900,sound:false,wardrobe:{accessory:'makeup',accessories:['makeup','animeFace','emojiFace','robloxFace','sigmaFace','catHeadphones']}}));
   },key);
   await page.goto(address+'preview/face-studio/');
   await page.waitForFunction(()=>document.documentElement.dataset.ready==='true',null,{timeout:13000});
   const before=await page.evaluate(key=>localStorage.getItem(key),key);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
   assert.equal(await page.locator('#form option').count(),12);
   await page.locator('#form').selectOption('fireUltra');
   await page.locator('#wear').selectOption('catHeadphones');await page.waitForTimeout(300);
   if(folder){fs.mkdirSync(folder,{recursive:true});await page.screenshot({path:folder+'/'+viewport.width+'-face-studio.png',fullPage:true});}
   await page.locator('[data-do=chewing]').click();await page.waitForFunction(()=>document.getElementById('reaction').textContent==='Жуёт');
   await page.locator('[data-do=power]').click();await page.waitForFunction(()=>document.getElementById('reaction').textContent==='Применяет силу');
   if(viewport.width===1280){
    await page.evaluate(async()=>{for(let i=0;i<8;i++){document.querySelector('[data-do=poke]').click();await new Promise(r=>setTimeout(r,99));}});
   }else await page.locator('[data-do=scolding]').click();
   await page.waitForFunction(()=>document.getElementById('reaction').textContent==='Слайм ворчит');
   for(const form of ['frostUltra','psionicsUltra','infinity','sporesUltra','anomalyAbsolute','glitchUltra']){
    await page.locator('#form').selectOption(form);
    await page.locator('#face').selectOption(form==='infinity'?'emojiFace':'robloxFace');
    await page.waitForTimeout(65);
   }
   await page.locator('#wear').selectOption('prismGlasses');await page.waitForTimeout(140);
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before,'Studio never edits progress');
   await page.goto(address);
   await page.waitForFunction(()=>document.documentElement.classList.contains('app-ready'),null,{timeout:80000});
   await page.waitForFunction(()=>document.querySelector('#slime').dataset.restForm==='classic');
   assert.equal(await page.locator('#slime').evaluate(el=>getComputedStyle(el).animationName),'none');
   await page.locator('#wardrobeBtn').click();
   await page.locator('#wardrobeAccessoriesTab').click();
   assert.equal(await page.locator('#wardrobePet canvas').evaluate(el=>getComputedStyle(el).animationName),'none');
   assert.equal(await page.locator('[data-item=makeup]').count(),0);
   const patched=await page.evaluate(()=>{
    const w=SlimeWardrobe;
    const migrated=w.normalize({accessory:'makeup',accessories:['makeup','sigmaFace'],pendingAccessory:'makeup'});
    const effect=MutationEffectDraft;
    const c=document.createElement('canvas').getContext('2d');
    const before=c.getImageData(0,0,90,90).data;
    effect.drawFront(c,{x:40,y:40,radius:28,timestamp:2500,levels:{frost:1}});
    const during=c.getImageData(0,0,90,90).data;
    return {migrated,inPool:w.remaining(migrated,'accessories').some(entry=>entry.id==='makeup'),
      noBreath:before.every((v,i)=>v===during[i]),rendererOwns:SlimeReactiveAccessories.has('makeup')};
   });
   assert.equal(patched.migrated.accessory,'none');
   assert.deepEqual(patched.migrated.accessories,['sigmaFace']);
   assert(!patched.migrated.pendingAccessory&&!patched.inPool&&patched.noBreath&&!patched.rendererOwns);
   for(const [id,rarity] of [['animeFace','legendary'],['emojiFace','legendary'],['robloxFace','epic'],['sigmaFace','epic']]){
    await page.locator('[data-item='+id+']').click();
    await page.locator('#wardrobeEquip').click();
    assert.equal(await page.evaluate(key=>{const s=JSON.parse(localStorage.getItem(key));return (s.data||s).wardrobe.accessory;},key),id);
    assert.equal(await page.evaluate(id=>SlimeWardrobe.catalogs.accessories.find(x=>x.id===id).rarity,id),rarity);
   }
   const result=await page.evaluate(async()=>{
    const canvas=document.createElement('canvas');canvas.width=360;canvas.height=300;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    const states=['focused','anticipating','chewing','savoring','petting','pleased','surprised','annoyed','scolding','impact','power','hurt','joy'];
    const avatars=['','fireUltra','frostUltra','electricUltra','infinity','sporesUltra','psionicsUltra','anomalyAbsolute'];
    const ids=['animeFace','emojiFace','robloxFace','sigmaFace'], counts={};
    const atlas=async(path)=>{
     const image=new Image();
     image.src=SlimeGameAssets.versionedAsset('assets/ui/wardrobe/faces/'+path);
     await image.decode();
     const page=document.createElement('canvas');page.width=224;page.height=192;
     const pixels=page.getContext('2d',{willReadFrequently:true});
     return (i,cols)=>{pixels.clearRect(0,0,224,192);pixels.drawImage(image,i%cols*224,Math.floor(i/cols)*192,224,192,0,0,224,192);return pixels.getImageData(0,0,224,192).data;};
    };
    const em=await atlas('emoji-reactions-crosses.webp'),glam=await atlas('glam-brows-clean.webp');
    const sigmaTone=await atlas('sigma-portraits-readable.webp');
    const inkMass=p=>{
     let light=0,shadow=0;
     for(let k=0;k<p.length;k+=4){if(p[k+3]){if(p[k]>120)light+=p[k+3];else shadow+=p[k+3];}}
     return [light/(224*192*255),shadow/(224*192*255)];
    };
    const basetone=inkMass(sigmaTone(0,3));
    for(let i=1;i<10;i++){
     if(inkMass(sigmaTone(i,3)).some((a,j)=>Math.abs(a-basetone[j])>.0015))throw Error('Sigma portrait tone drifted at '+i);
    }
    const strip=(p,a,b)=>p.slice(a*224*4,b*224*4);
    const equal=(a,b)=>a.every((v,i)=>v===b[i]);
    for(let i=0;i<10;i++){
     if(!equal(strip(sigmaTone(i,3),0,47),strip(sigmaTone(i+10,3),0,47))||
        !equal(strip(sigmaTone(i,3),77,192),strip(sigmaTone(i+10,3),77,192)))
      throw Error('Sigma blink changed pixels outside the eyelids at '+i);
    }
    if(!equal(strip(em(5,3),0,108),strip(em(9,3),0,108))||
       equal(strip(em(5,3),37,108),strip(em(0,3),37,108)))
      throw Error('Emoji scold must keep its own eyes throughout speech');
    const visible=(pixels,test)=>{
     for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>35&&test(pixels[i],pixels[i+1],pixels[i+2]))return true;
     return false;
    };
    if(!visible(strip(em(2,3),38,108),(r,g,b)=>r>230&&g>150&&b<170)||
       em(15,3).some((n,i)=>i%4===3&&n>0)||!visible(em(16,3),(r,g,b)=>r>180&&g<120))
      throw Error('Emoji stars and mark must be visible without a red flush overlay');
    if(strip(em(6,3),94,108).some(v=>v!==0))throw Error('Emoji hurt contains leftover paint between eyes and mouth');
    const hurtPixels=em(6,3);
    for(const x of [67,157])for(const [dx,dy] of [[-13,-8],[13,-8],[0,0],[-13,8],[13,8]])
     if(hurtPixels[((68+dy)*224+x+dx)*4+3]<200)throw Error('Emoji pain requires two complete X marks');
    // Keep the eye and liner pixels intact below the two newly painted eyebrows.
    if(!equal(strip(glam(0,2),36,108),strip(glam(4,2),36,108))||!equal(strip(glam(4,2),0,108),strip(glam(5,2),0,108)))
      throw Error('Glam eyes changed or the frown brows jump while speaking');

    const hash=(x,y,w,h)=>c.getImageData(x,y,w,h).data.reduce((a,n)=>Math.imul(a^n,16777619),2166136261)>>>0;
    for(const id of ids){
     const decoded=await SlimeReactiveAccessories.whenReady(id);
     if(!decoded?.every(Boolean))throw Error('Missing art for '+id);
     counts[id]=[];
     for(const bodyVariant of avatars){
      await SlimeAvatarRenderer.preloadAppearance({bodyVariant});
      const paint=(emotion,blink,timestamp,emotionTime)=>{
       c.clearRect(0,0,360,300);SlimeAvatarRenderer.drawSlimeAvatar(c,{x:180,y:150,radius:100,appearance:'cute-v2',accessory:id,bodyVariant,emotion,blink,timestamp,emotionTime});
       return [hash(112,111,136,68),hash(126,180,108,46)];
      };
      counts[id].push(new Set(states.map((e,i)=>paint(e,false,500+i*550,150).join(':'))).size);
      const faceOnly=(emotion,blink,timestamp,emotionTime)=>{
       c.clearRect(0,0,360,300);c.save();c.translate(180,140);
       const calls=[],draw=c.drawImage;
       c.drawImage=function(image,...args){
        const m=this.getTransform();
        calls.push([image.src,...args,m.a,m.d,m.e,m.f]);
        return draw.call(this,image,...args);
       };
       const o={radius:100,cuteV2:true,emotion,blink,timestamp,emotionTime,bodyVariant};
       const p=SlimeReactiveAccessories.pose(c,id,o);SlimeReactiveAccessories.drawFace(c,id,o,p);
       c.drawImage=draw;c.restore();
       if(id==='sigmaFace'){
        if(calls.length!==1||calls[0][3]!==224||calls[0][4]!==192)throw Error('Sigma must paint one complete portrait');
        return JSON.stringify(calls[0]);
       }
       const angry=id==='emojiFace'&&['annoyed','scolding'].includes(emotion);
       if(calls.length!==(id==='emojiFace'?(angry?4:3):2))throw Error('Missing or duplicate face channel for '+id);
       const core=angry?calls.slice(0,-1):calls;
       return [JSON.stringify(core.at(-2)),JSON.stringify(core.at(-1)),core.length===3?JSON.stringify(core[0]):null,angry?calls.at(-1):null];
      };
      const awake=faceOnly('focused',false,12000,0),blink=faceOnly('focused',true,12200,0);
      const contact=faceOnly('impact',false,12700,0);
      if(JSON.stringify(contact)!==JSON.stringify(awake))throw Error('Block contact must not display a pain face: '+id+' '+bodyVariant);
      const bite=faceOnly('chewing',false,13200,0), relax=faceOnly('chewing',false,13340,140);
      const annoyed=faceOnly('annoyed',false,14500,0),scold=faceOnly('scolding',false,15000,0);
      if(id==='sigmaFace'){
       const poke=faceOnly('surprised',false,15700,0);
       const hurt=faceOnly('hurt',false,16200,0);
       const pleased=faceOnly('pleased',false,16900,0);
       const starts=faceOnly('scolding',false,17800,0),speaks=faceOnly('scolding',false,17922,122);
       const scoldBlink=faceOnly('scolding',true,17923,123);
       const getTile=str=>{const [,x,y]=JSON.parse(str);return y/192*3+x/224;};
       if(getTile(scoldBlink)!==getTile(speaks)+10||getTile(blink)!==getTile(awake)+10)
        throw Error('Sigma blink must keep the active expression');
       const poses=[awake,blink,bite,relax,annoyed,poke,hurt,pleased,speaks];
       if(new Set(poses).size!==poses.length||starts===speaks)throw Error('Sigma reaction should use distinct full art: '+bodyVariant);
      }else{
       if(awake[0]===blink[0]||awake[1]!==blink[1]||awake[2]!==blink[2])throw Error('Blink must only change eyes: '+id+' '+bodyVariant);
       if(bite[0]!==awake[0]||bite[0]!==relax[0]||bite[1]===relax[1]||bite[2]!==relax[2])throw Error('Chew must only move mouth: '+id+' '+bodyVariant);
       if(annoyed[0]===awake[0]||scold[0]===awake[0]||scold[2]!==awake[2])throw Error('Scolding must frown without drifting stamped detail: '+id);
       if(id==='emojiFace'){
        const beginning=faceOnly('scolding',false,15400,0);
        const sprung=faceOnly('scolding',false,15510,0);
        if(!beginning[3]||!sprung[3]||sprung[3][7]<=beginning[3][7]+4)
         throw Error('Emoji anger badge must pop visibly without adding a face overlay');
        const y=faceOnly('joy',false,15800,0), h=faceOnly('hurt',false,16500,0);
        if(annoyed[0]===scold[0]||y[0]===h[0]||y[1]===h[1]||y[2]!==h[2])throw Error('Emoji reactions must stay distinct with fixed cheeks');
       }
      }
      for(const emotion of states){
       const props={emotion,radius:100,timestamp:14000,cuteV2:true};
       const p=SlimeReactiveAccessories.pose(c,id,props);
       if(p.nativeCheeks===['sigmaFace','emojiFace'].includes(id))throw Error('Incorrect native blush ownership: '+id);
       if(p.nativeEyes!==0||p.nativeMouth!==0)throw Error('Native face leakage: '+id+' '+emotion);
      }
     }
    }
    return counts;
   });
   assert(result.animeFace.every(n=>n>=8));assert(result.emojiFace.every(n=>n>=8));
   assert(result.robloxFace.every(n=>n>=3));assert(result.sigmaFace.every(n=>n>=3));
   assert.deepEqual(errors,[]);
   console.log(viewport.width+': owned cosmetics, 8 forms, calibrated blink and chewing, no native leakage, isolated preview');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
