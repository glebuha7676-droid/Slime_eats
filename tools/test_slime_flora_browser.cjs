/* Launch from the actual home screen. Freeze only for repeatable encounter camera/clock. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync(process.env.FLORA_BUNDLED==='1'?'dist/yandex/game-runtime.js':'game.js','utf8');
const prep=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=\x60([\s\S]*?)\x60;/)[1];
const hook=prep+`window.__floraQA={
 prep(hp,seed){
   if(seed!=null){
     this.normalBuild??=window.SlimeWorld1Descent.build;
     const build=this.normalBuild;
     window.SlimeWorld1Descent={...window.SlimeWorld1Descent,build(options){
       let n=seed;
       return build({...options,random:()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)});
     }};
   }
   __consoleQA.home('fire',1);carouselWorldId=1;
   save.planetCampaign=PLANETS.normalize({selected:'home',unlocked:['home'],cores:{home:hp}});
   updatePersistentUI();renderDraft();
 },
 stats(){return run&&{world:run.worldId,kinds:run.planetHazards.map(b=>b.planetHazard.kind),depth:run.depth};},
 focus(kind,index=0){
   cancelAnimationFrame(run.animationId);
   run.launchEntryStartedAt=0;run.launchEntryUntil=0;run.portalEntry=null;
   run.damageInvulnerableUntil=0;run.barrier=0;run.energy=100;
   run.shake=0;run.emotion='neutral';run.emotionUntil=0;run.healthFlash=0;run.healthFlashTime=0;
   run.lastHeartLossAt=0;run.hurtFlashUntil=0;run.hurtSlowUntil=0;run.hazardImpact=null;run.particles.length=0;run.specialEffects.length=0;
   document.body.classList.remove('portal-arrival');
   const b=run.planetHazards.filter(b=>b.planetHazard.kind===kind)[index];
   const h=b.planetHazard,c=b.w,s=run.slime,state=run.planetHazardState;
   run.cameraY=Math.max(0,b.y+c*.5-362);state.time=.7;state.dazeUntil=0;state.disorientation=0;state.effects=[];state.projectiles=[];
   this.hits=[];this.shield=null;
   if(kind==='perfume'&&h.zone){s.x=h.zone.x+h.zone.w*.54;s.y=h.zone.y+h.zone.h*.43;}
   else if(kind==='spitter'){
     const d=b.col<=2?1:-1;
     s.x=b.x+c*.5+d*c*1.82;s.y=b.y+c*.42;
     this.shield=run.blocksByRow.get(b.row).find(tile=>tile.col===b.col+d);
     h.angle=h.visualAngle=d<0?Math.PI:0;
   }
   else{s.x=b.x+c*.52;s.y=b.y-s.radius-1;}
   s.vx=s.vy=0;h.phase='idle';h.readyAt=0;h.charge=0;h.recoil=0;
   PLANET_HAZARDS.refreshFields(run);updateRunUI();
   this.block=b;
   return this.paint();
 },
 paint(){window.__gasDraws.length=0;window.__aimDraws.length=0;renderCanvas(performance.now());return this.state();},
 advance(n=1){
   for(let i=0;i<n;i++) PLANET_HAZARDS.update(run,1/60,{hurt:(x,y,amount,kind)=>{
     if(kind==='saliva')this.hits.push(amount);
   }});
   return this.paint();
 },
 state(){
   const b=this.block,h=b.planetHazard,s=run.slime,z=run.planetHazardState;
   return {kind:h.kind,direction:h.direction,mount:!!h.wallPlant,phase:h.phase,energy:run.energy,damageBefore:b.hp,dead:b.dead,
    single:!!h.cellPlant,cell:b.w,col:b.col,blockY:b.y,angle:h.angle,clock:z.time,effects:z.effects.map(e=>({kind:e.kind,surface:e.surface===true})),
    charge:h.charge,shot:z.projectiles.filter(p=>p.source===b).map(p=>[p.x,p.y,p.kind,Math.atan2(p.vy,p.vx)]),recoil:h.recoil,
    hits:this.hits.slice(),shield:this.shield&&{hp:this.shield.hp,dead:this.shield.dead},
    solidNear:run.blocksByRow.get(b.row).filter(k=>k!==b&&!k.dead).length,
    confused:z.confused,disorientation:z.disorientation,steer:PLANET_HAZARDS.steer(run,{x:1,y:0}).x,zone:h.zone,sx:s.x,sy:s.y,
    fragments:run.particles.filter(p=>p.kind==='debris').length, hasRockPose:!!b.rockBreakPose,
    aimDraws:window.__aimDraws.filter(draw=>draw.id===b.id), gasDraws:window.__gasDraws.filter(draw=>draw.id===b.id) };
 },
 edge(){
   const z=this.block.planetHazard.zone,s=run.slime;
   s.x=z.x+z.w*.39;s.y=z.y+z.h+.02;
   run.cameraY=Math.max(0,s.y-350);
   PLANET_HAZARDS.refreshFields(run);return this.paint();
 },
 move(dy){run.slime.y+=dy;return this.paint();},
 clearGas(impact=false){
   const b=this.block, t=performance.now();
   if(impact){
     b.hp=1;run.slime.x=b.x+b.w*.5;run.slime.y=b.y-run.slime.radius+1;
     run.slime.vx=0;run.slime.vy=160;
     resolveBlockHit(b,{nx:0,ny:-1,penetration:1},t);
   }else destroyBlock(b,'fire',t);
   PLANET_HAZARDS.refreshFields(run);return this.paint();
 },
 thornMotion(){
   const c=document.createElement('canvas');c.width=c.height=124;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   const b={...this.block,x:0,y:0,w:124,h:124};
   const w=run.planetHazardState,t=w.time;
   const paint=(time,reduced)=>{
     ctx.clearRect(0,0,124,124);w.time=time;
     SlimeFloraArt.cellPlant(ctx,run,b,0,reduced);
     return ctx.getImageData(0,0,124,124).data;
   };
   b.planetHazard={...b.planetHazard,thornsFrom:.6};
   const bud=paint(.6,false),mature=paint(1.18,false);
   b.planetHazard.thornsFrom=-1;
   const a=paint(.6,false),d=paint(1.7,false),low=paint(.6,true),lowNext=paint(1.7,true);
   const covered=pixels=>pixels.reduce((n,value,i)=>n+(i%4===3&&value>35),0);
   const area=(x0,y0,x1,y1)=>{let changed=0;
     for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
       const i=(y*124+x)*4;
       if(a[i]!==d[i]||a[i+1]!==d[i+1]||a[i+2]!==d[i+2]||a[i+3]!==d[i+3])changed++;
     }return changed;
   };
   w.time=t;
   return {core:area(40,40,83,83),whole:area(0,0,124,124),reduced:low.every((v,i)=>v===lowNext[i]),bud:covered(bud),grown:covered(mature)};
 },
 vineContact(){
   const b=this.block,s=run.slime,t=performance.now()+1200;
   s.y=b.y-s.radius+1;s.vx=0;s.vy=120;
   run.damageInvulnerableUntil=0;
   run.planetHazardServices=planetaryHazardServices(t);
   resolveBlockHit(b,{nx:0,ny:-1,penetration:1},t);return this.paint();
 }
};`;
(async()=>{
 const root=process.env.SLIME_URL||'http://127.0.0.1:8760/';
 const dir=process.env.FLORA_PROOF||'outputs/slime-flora';
 fs.mkdirSync(dir,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage']});
 let p,errors=[],failures=[],record=[];
 try {
  for(const viewport of [{width:390,height:844},{width:320,height:568}]){
   p=await b.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(root))failures.push(r.url()+' '+r.status());});
   await p.addInitScript(()=>{
     let art;
     window.__gasDraws=[];window.__aimDraws=[];
     Object.defineProperty(window,'SlimeFloraArt',{
       get(){return art;},
       set(value){
         art={...value,
           spitWarning(c,run,block,reduced){
             window.__aimDraws.push({id:block.id,angle:block.planetHazard.angle});
             return value.spitWarning(c,run,block,reduced);
           },
           gas(c,run,block,reduced,opacity){
             window.__gasDraws.push({id:block.id,layer:'field',opacity});
             return value.gas(c,run,block,reduced,opacity);
           },
           ventPlume(c,run,block,reduced,ended,opacity){
             window.__gasDraws.push({id:block.id,layer:'plume',ended,opacity});
             return value.ventPlume(c,run,block,reduced,ended,opacity);
           },
           ventDissolve(c,run,block,reduced,age){
             window.__gasDraws.push({id:block.id,layer:'dissolve',age});
             return value.ventDissolve(c,run,block,reduced,age);
           }
         };
       }
     });
   });
   await p.route(/\/(?:game|game-runtime)\.js(?:\?|$)/,r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')})); 
   await p.goto(root);await p.waitForFunction(()=>window.__floraQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:35000});
   await p.evaluate(()=>document.fonts.ready);
   const launch=async(hp=100)=>{await p.evaluate(([h,seed])=>__floraQA.prep(h,seed),[hp,process.env.FLORA_SEED==null?null:Number(process.env.FLORA_SEED)]);await p.locator('#worldStartBtn').tap();await p.waitForFunction(()=>__floraQA.stats()?.world===1,null,{timeout:20000});};
   const shot=n=>p.screenshot({path:`${dir}/${viewport.width}-${n}.png`});
   await launch();
   const acc=await p.evaluate(()=>__floraQA.stats());assert(acc.kinds.includes('spitter')&&acc.kinds.includes('perfume')&&acc.kinds.includes('vine'));
   for(const kind of ['vine','spitter','perfume']){
    if(kind!=='vine')await launch();
    let s=await p.evaluate(k=>__floraQA.focus(k),kind);
    await p.waitForTimeout(140);
    if(kind==='vine')await p.evaluate(()=>__floraQA.advance(39));
    await p.evaluate(()=>__floraQA.paint());
    await shot(kind);
    assert(s.single,'Each visible flora casts one single-cell model');
    if(kind==='vine'){
     const art=await p.evaluate(()=>__floraQA.thornMotion());
     assert.equal(art.core,0,'The central root never drifts or pulses');
     assert(art.whole>0,'Individual tips move');
     assert(art.reduced,'Reduced motion keeps the full silhouette static');
     assert(art.bud>100&&art.grown>art.bud*2,'A center bud spreads into the whole silhouette');
     const before=s.damageBefore;
     s=await p.evaluate(()=>__floraQA.vineContact());
     assert.equal(s.energy,90);assert.equal(before-s.damageBefore,1);
    }
    if(kind==='spitter'){
     const shield=s.shield;assert(shield&&!shield.dead);
     s=await p.evaluate(()=>__floraQA.advance(10));assert.equal(s.phase,'track');const earlier=s.angle;
     await p.evaluate(()=>__floraQA.move(-22));s=await p.evaluate(()=>__floraQA.advance(19));
     assert.equal(s.phase,'aim');assert.notEqual(s.angle,earlier);const locked=s.angle;
     await p.evaluate(()=>__floraQA.move(22));
     s=await p.evaluate(()=>__floraQA.advance(18));assert.equal(s.phase,'aim');
     assert.equal(s.angle,locked);assert(!s.shot.length&&s.charge>.5);
     assert.equal(s.aimDraws.length,1);assert.equal(s.aimDraws[0].angle,locked);
     await shot('spitter-charge');
     s=await p.evaluate(()=>__floraQA.advance(16));
     assert.equal(s.phase,'cooldown');assert(s.shot.some(row=>row[2]==='saliva')&&s.recoil>0);
     assert(s.effects.some(e=>e.kind==='salivaMuzzle'));
     assert.deepEqual(s.aimDraws,[],'Warning is removed with first frame of the shot');
     const pShot=s.shot.find(row=>row[2]==='saliva');
     assert(Math.abs(Math.atan2(Math.sin(pShot[3]-locked),Math.cos(pShot[3]-locked)))<1e-8);await shot('spitter-shot');
     s=await p.evaluate(()=>__floraQA.advance(49));
     assert.deepEqual(s.hits,[12]);assert.deepEqual(s.shield,shield);
     assert(!s.shot.length);
    }
    if(kind==='perfume'){
     assert(s.zone.gas&&s.confused&&s.solidNear>=4);
     assert(Math.abs(s.zone.w/s.cell-4)<1e-8&&Math.abs(s.zone.h/s.cell-4)<1e-8);
     assert.equal(s.steer,-1);
     s=await p.evaluate(()=>__floraQA.advance(22));
     assert(s.disorientation>.85,'Gas builds an in-zone screen effect after entry');
     await shot('perfume-in-field');

     if(viewport.width===390){
       const left=await p.evaluate(()=>__floraQA.focus('perfume',1));
       await shot('perfume-opposite');assert.notEqual(left.direction,s.direction);
       await p.evaluate(()=>__floraQA.focus('perfume'));
     }
     s=await p.evaluate(()=>__floraQA.edge());
     assert.equal(s.steer,-1);assert(s.confused);
     await shot('perfume-boundary');
     s=await p.evaluate(()=>__floraQA.advance(179));
     assert(s.confused&&s.steer===-1,'Daze still holds just before three seconds');
     assert(s.gasDraws.some(draw=>draw.layer==='field'&&draw.opacity===1));
     s=await p.evaluate(()=>__floraQA.advance(1));
     assert(!s.confused&&s.steer===1,'Controls recover exactly at three seconds from last contact');
     s=await p.evaluate(()=>__floraQA.advance(30));
     assert(s.disorientation<.06,'Screen cue fades after the effect clears');

     s=await p.evaluate(()=>__floraQA.focus('perfume'));
     const gone=await p.evaluate(impact=>__floraQA.clearGas(impact),viewport.width===390);
     assert(gone.dead&&gone.confused&&gone.steer===-1);
     assert.equal(gone.fragments,0,'No rock fragments on impact or fire');
     assert.equal(gone.hasRockPose,false);
     assert(gone.gasDraws.some(draw=>draw.layer==='dissolve'&&draw.age===0));
     await shot('perfume-dissolve-first');
     await p.evaluate(()=>__floraQA.advance(10));
     await shot('perfume-dissolve-mid');
     assert(gone.gasDraws.some(draw=>draw.layer==='field'&&draw.opacity===1));
     assert(gone.gasDraws.some(draw=>draw.layer==='plume'&&draw.ended!=null));
     const fading=await p.evaluate(()=>__floraQA.advance(20));
     assert(fading.gasDraws.some(draw=>draw.layer==='field'&&draw.opacity>0&&draw.opacity<1));
     const expired=await p.evaluate(()=>__floraQA.advance(34));
     assert.deepEqual(expired.gasDraws,[]);assert(expired.confused,'Destroying the plant does not cure the existing effect');
    }
    record.push({width:viewport.width,state:s});
   }
   if(viewport.width===390&&process.env.FLORA_CLIP==='1'){
     await launch(); // Fresh plants: the mechanics test has already destroyed its source.
     const frames=await p.evaluate(()=>{
       const src=document.getElementById('physicsCanvas'),stage=document.createElement('canvas');
       stage.width=420;stage.height=504;
       const ctx=stage.getContext('2d'),frames=[];
       for(const kind of ['vine','spitter','perfume']){
         __floraQA.focus(kind);
         for(let i=0;i<(kind==='perfume'?140:kind==='vine'?66:83);i++){
           if(kind==='vine'&&i===42)__floraQA.block.planetHazard.recoil=1; // Show the bend without covering it with the hit flash.
           if(kind==='spitter'&&i<7)__floraQA.move(.9);
           if(kind==='spitter'&&i===16)__floraQA.move(-12);
           if(kind==='perfume'&&i===36)__floraQA.edge();
           __floraQA.advance(2);
           ctx.drawImage(src,0,src.height*.18,src.width,src.height*.60,0,0,stage.width,stage.height);
           frames.push(stage.toDataURL('image/jpeg',.91).split(',')[1]);
         }
       }
       return frames;
     });
     fs.mkdirSync(dir+'/frames',{recursive:true});
     frames.forEach((f,i)=>fs.writeFileSync(dir+'/frames/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(f,'base64')));
   }
   await launch(0);assert.equal((await p.evaluate(()=>__floraQA.stats())).kinds.length,4,'Cleared planets keep their four established replay hazards');
   await p.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
  fs.writeFileSync(dir+'/report.json',JSON.stringify({record,errors,failures},null,2));
  console.log('Slime world: two mobile starts, exact vine damage, one hit through intact rock, exact 4×4 gas, three-second control recovery and green death mist without rock fragments, separate field dissolve, zero game errors.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
