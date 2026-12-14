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
   if(kind==='perfume'&&h.zone){
     h.bubbleAt=state.time-1;h.bubbleNext=0;
     s.x=h.zone.x>run.gridOffsetX+c*1.6?h.zone.x-c*.45:h.zone.x+h.zone.w+c*.45;
     s.y=h.zone.y+h.zone.h*.5;
   }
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
 paint(){window.__gasDraws.length=0;renderCanvas(performance.now());return this.state();},
 advance(n=1){
   for(let i=0;i<n;i++) PLANET_HAZARDS.update(run,1/60,{hurt:(x,y,amount,kind)=>{
     if(kind==='saliva')this.hits.push(amount);
   }});
   return this.paint();
 },
 state(){
   const b=this.block,h=b.planetHazard,s=run.slime,z=run.planetHazardState;
   return {kind:h.kind,direction:h.direction,mount:!!h.wallPlant,phase:h.phase,energy:run.energy,damageBefore:b.hp,dead:b.dead,
    single:!!h.cellPlant,cell:b.w,col:b.col,blockY:b.y,angle:h.angle,aimLine:PLANET_HAZARDS.spitLine(run,b),xSpeed:s.vx,ySpeed:s.vy,clock:z.time,effects:z.effects.map(e=>({kind:e.kind,surface:e.surface===true})),
    charge:h.charge,shot:z.projectiles.filter(p=>p.source===b).map(p=>[p.x,p.y,p.kind,Math.atan2(p.vy,p.vx)]),recoil:h.recoil,
    hits:this.hits.slice(),shield:this.shield&&{hp:this.shield.hp,dead:this.shield.dead},
    solidNear:run.blocksByRow.get(b.row).filter(k=>k!==b&&!k.dead).length,
    confused:z.confused,disorientation:z.disorientation,steer:PLANET_HAZARDS.steer(run,{x:1,y:0}).x,zone:h.zone,sx:s.x,sy:s.y,
    fragments:run.particles.filter(p=>p.kind==='debris').length, hasRockPose:!!b.rockBreakPose,
    gasDraws:window.__gasDraws.filter(draw=>draw.id===b.id) };
 },
 enterBubble(){
   const q=PLANET_HAZARDS.gasBubble(run,this.block),s=run.slime;
   s.x=q.x;s.y=q.y;PLANET_HAZARDS.refreshFields(run);return this.paint();
 },
 edge(){
   const z=this.block.planetHazard.zone,s=run.slime;
   s.x=z.x+z.w*.39;s.y=z.y+z.h+this.block.h*.65;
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
   const a=paint(.6,false),d=paint(1.7,false),low=paint(.6,true);
   const covered=pixels=>pixels.reduce((n,value,i)=>n+(i%4===3&&value>35),0);
   w.time=t;
   return {static:a.every((v,i)=>v===d[i]&&v===low[i]),covered:covered(a)};

 },
  across(){
    const b=this.block,slime=run.slime,state=run.planetHazardState;
    const dx=Math.cos(b.planetHazard.visualAngle)<0?1:-1;
    slime.x=b.x+b.w*(.5+dx*.84);
    slime.y=b.y+b.h*.39;
    // Observe the natural tracking step during cooldown without another shot.
    b.planetHazard.readyAt=state.time+2;
    this.advance(18);
    return Math.sign(Math.cos(b.planetHazard.visualAngle));
 },
 thornStrip(){
   const row=run.blocksByRow.get(this.block.row);
   const fields=['tier','visualId','hazard','dead','flaskTier','special','planetHazard','hp','maxHp'];
   const snapshots=[];
   ['soft','hard','reinforced'].forEach((tier,i)=>{
     const tile=row[i+1];
     snapshots.push([tile,Object.fromEntries(fields.map(k=>[k,tile[k]]))]);
     Object.assign(tile,{tier,visualId:tier,hazard:true,dead:false,flaskTier:0,special:null,hp:3,maxHp:3,
       planetHazard:{kind:'vine',cellPlant:true,variant:i}});
   });
   this.restoreStrip=()=>{for(const [tile,props] of snapshots)Object.assign(tile,props);};
   this.paint();
   return row.slice(1,4).map(tile=>worldBlockArtwork(tile,performance.now()).sprite?.src);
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
     window.__gasDraws=[];
     Object.defineProperty(window,'SlimeFloraArt',{
       get(){return art;},
       set(value){
         art={...value,
           gas(c,run,block,reduced,opacity){
             window.__gasDraws.push({id:block.id,layer:'field',opacity});
             return value.gas(c,run,block,reduced,opacity);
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
    await p.evaluate(()=>__floraQA.paint());
    await shot(kind);
    assert(s.single,'Each visible flora casts one single-cell model');
    if(kind==='vine'){
     const art=await p.evaluate(()=>__floraQA.thornMotion());
     assert(art.static&&art.covered>3600&&art.covered<12500,'Painted thorns are static and leave native terrain visible');
     const faces=await p.evaluate(()=>__floraQA.thornStrip());
     assert.deepEqual(faces.map(url=>url?.match(/(fragile|normal|strong)\.webp/)?.[1]),['fragile','normal','strong']);
     await shot('thorn-three-faces');
     await p.evaluate(()=>{__floraQA.restoreStrip();__floraQA.paint();});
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
     assert.equal(s.angle,locked);assert(!s.shot.length&&s.charge>.5);assert(s.aimLine&&s.aimLine.angle===locked);
     await shot('spitter-charge');
     s=await p.evaluate(()=>__floraQA.advance(19));
     assert.equal(s.phase,'cooldown');assert(s.shot.some(row=>row[2]==='saliva')&&s.recoil>0);
     assert(s.effects.some(e=>e.kind==='salivaMuzzle'));assert.equal(s.aimLine,null);
     const pShot=s.shot.find(row=>row[2]==='saliva');
     assert(Math.abs(Math.atan2(Math.sin(pShot[3]-locked),Math.cos(pShot[3]-locked)))<1e-8);await shot('spitter-shot');
     s=await p.evaluate(()=>__floraQA.advance(49));
     assert.deepEqual(s.hits,[12]);assert.deepEqual(s.shield,shield);
     assert(!s.shot.length);
     const side=Math.sign(Math.cos(s.angle));
     assert.equal(await p.evaluate(()=>__floraQA.across()),-side,'Head follows across the plant during cooldown');
     await shot('spitter-other-side');
    }
    if(kind==='perfume'){
     assert(s.zone.gas&&!s.confused&&s.solidNear>=4);
     assert(s.zone.ellipse&&s.zone.w<s.cell*2&&s.zone.h===s.zone.w);
     assert(Math.abs(s.zone.centerX/s.cell-Math.round(s.zone.centerX/s.cell))<1e-8);
     assert.equal(s.zone.centerY,s.blockY);
     assert.equal(s.gasDraws.length,1,'One full trap emitted');
     assert.equal(s.steer,1,'The clear flank is safe');
     if(viewport.width===390){
       const left=await p.evaluate(()=>__floraQA.focus('perfume',1));
       await shot('perfume-opposite');assert.notEqual(left.direction,s.direction);
       await p.evaluate(()=>__floraQA.focus('perfume'));
     }
     s=await p.evaluate(()=>__floraQA.enterBubble());
     assert.equal(s.steer,-1);assert(s.confused&&s.ySpeed<0&&s.energy===100);
     assert.equal(s.gasDraws.length,0,'Bubble is removed on touch');
     assert.equal(s.effects.filter(e=>e.kind==='gasPop').length,1);
     s=await p.evaluate(()=>__floraQA.advance(6));await shot('perfume-pop');
     s=await p.evaluate(()=>__floraQA.advance(173));
     assert(s.confused&&s.steer===-1,'Daze still holds just before three seconds without repeat exposure');
     s=await p.evaluate(()=>__floraQA.advance(1));
     assert(!s.confused&&s.steer===1,'Controls recover exactly at three seconds from the pop');
     s=await p.evaluate(()=>__floraQA.focus('perfume'));
     const gone=await p.evaluate(impact=>__floraQA.clearGas(impact),viewport.width===390);
     assert(gone.dead&&!gone.confused&&gone.steer===1);
     assert.equal(gone.fragments,0,'No rock fragments on impact or fire');
     assert.equal(gone.hasRockPose,false);
     await shot('perfume-dissolve-first');
     await p.evaluate(()=>__floraQA.advance(10));
     await shot('perfume-dissolve-mid');
     assert(gone.gasDraws.some(draw=>draw.layer==='field'&&draw.opacity===1));
     const fading=await p.evaluate(()=>__floraQA.advance(5));
     assert(fading.gasDraws.some(draw=>draw.layer==='field'&&draw.opacity>0&&draw.opacity<1));
     const expired=await p.evaluate(()=>__floraQA.advance(34));
     assert.deepEqual(expired.gasDraws,[]);assert(!expired.confused,'Destroying an unpopped plant does not cause confusion');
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
         if(kind==='vine')__floraQA.thornStrip();
         if(kind==='perfume')__floraQA.block.planetHazard.bubbleAt=__floraQA.state().clock;
         for(let i=0;i<(kind==='perfume'?140:kind==='vine'?66:83);i++){
           if(kind==='spitter'&&i<7)__floraQA.move(.9);
           if(kind==='spitter'&&i===16)__floraQA.move(-12);
           if(kind==='perfume'&&i===53)__floraQA.enterBubble();
           if(kind==='perfume'&&i===68)__floraQA.edge();
           __floraQA.advance(2);
           ctx.drawImage(src,0,src.height*.18,src.width,src.height*.60,0,0,stage.width,stage.height);
           frames.push(stage.toDataURL('image/jpeg',.91).split(',')[1]);
         }
         if(kind==='vine')__floraQA.restoreStrip();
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
  console.log('Slime world: two mobile starts, exact vine damage, one hit through intact rock, one emitted and popped bubble, three-second control recovery and a soft dissolve without rock fragments, zero game errors.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
