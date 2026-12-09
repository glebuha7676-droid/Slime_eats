/* Launch from the actual home screen. Freeze only for repeatable encounter camera/clock. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync('game.js','utf8');
const prep=fs.readFileSync('tools/test_home_console_browser.cjs','utf8').match(/const hook=\x60([\s\S]*?)\x60;/)[1];
const hook=prep+`window.__floraQA={
 prep(hp){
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
   run.lastHeartLossAt=0;run.hurtFlashUntil=0;run.hurtSlowUntil=0;run.hazardImpact=null;run.particles.length=0;
   document.body.classList.remove('portal-arrival');
   const b=run.planetHazards.filter(b=>b.planetHazard.kind===kind)[index];
   const h=b.planetHazard,c=b.w,s=run.slime,state=run.planetHazardState;
   const o=PLANET_HAZARDS.plantMouth?.(b)||{x:b.x+c*.5,y:b.y+c*.5,dir:h.direction||1};
   run.cameraY=Math.max(0,b.y+c*.5-362);state.time=.7;state.effects=[];state.projectiles=[];
   const dir=h.direction||((b.col>2)?-1:1);
   if(kind==='perfume'&&h.zone){s.x=h.zone.x+h.zone.w*.54;s.y=h.zone.y+h.zone.h*.43;}
   else if(kind==='spitter'){s.x=Math.max(30,Math.min(VIEW_W-30,o.x+dir*c*1.24));s.y=o.y+c*.15;}
   else{s.x=b.x+c*.52;s.y=b.y-s.radius-1;}
   s.vx=s.vy=0;h.phase='idle';h.readyAt=0;h.charge=0;h.recoil=0;
   PLANET_HAZARDS.refreshFields(run);updateRunUI();
   this.block=b;
   return this.paint();
 },
 paint(){renderCanvas(performance.now());return this.state();},
 advance(n=1){
   for(let i=0;i<n;i++) PLANET_HAZARDS.update(run,1/60);
   return this.paint();
 },
 state(){
   const b=this.block,h=b.planetHazard,s=run.slime,z=run.planetHazardState;
   return {kind:h.kind,direction:h.direction,mount:!!h.wallPlant,phase:h.phase,energy:run.energy,damageBefore:b.hp,dead:b.dead,
    charge:h.charge,shot:z.projectiles.filter(p=>p.source===b).map(p=>[p.x,p.y]),recoil:h.recoil,
    confused:z.confused,steer:PLANET_HAZARDS.steer(run,{x:1,y:0}).x,zone:h.zone,sx:s.x,sy:s.y };
 },
 edge(){
   const z=this.block.planetHazard.zone,s=run.slime;
   s.x=z.x+z.w*.02;s.y=z.y+z.h*.02;
   PLANET_HAZARDS.refreshFields(run);return this.paint();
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
 const baseline=process.env.FLORA_BASELINE==='1';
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
   await p.route('**/game.js*',r=>r.fulfill({contentType:'application/javascript',body:source.replace('  init().catch(error => {',()=>hook+'  init().catch(error => {')})); 
   await p.goto(root);await p.waitForFunction(()=>window.__floraQA&&document.documentElement.classList.contains('app-ready'),null,{timeout:35000});
   await p.evaluate(()=>document.fonts.ready);
   const launch=async(hp=100)=>{await p.evaluate(h=>__floraQA.prep(h),hp);await p.locator('#worldStartBtn').tap();await p.waitForFunction(()=>__floraQA.stats()?.world===1,null,{timeout:20000});};
   const shot=n=>p.screenshot({path:`${dir}/${viewport.width}-${n}.png`});
   await launch();
   const acc=await p.evaluate(()=>__floraQA.stats());assert(acc.kinds.includes('spitter')&&acc.kinds.includes('perfume')&&acc.kinds.includes('vine'));
   for(const kind of ['vine','spitter','perfume']){
    let s=await p.evaluate(k=>__floraQA.focus(k),kind);
    await p.waitForTimeout(140);await p.evaluate(()=>__floraQA.paint());
    await shot(kind);
    if(baseline)continue;
    if(kind==='vine'){
     const before=s.damageBefore;
     s=await p.evaluate(()=>__floraQA.vineContact());
     assert.equal(s.energy,90);assert.equal(before-s.damageBefore,1);
    }
    if(kind==='spitter'){
     assert(s.mount);
     s=await p.evaluate(()=>__floraQA.advance(25));
     assert.equal(s.phase,'aim');assert(!s.shot.length&&s.charge>.5);
     await shot('spitter-charge');
     s=await p.evaluate(()=>__floraQA.advance(13));
     assert.equal(s.phase,'cooldown');assert(s.shot.length&&s.recoil>0);
     await shot('spitter-shot');
    }
    if(kind==='perfume'){
     assert(s.mount&&s.zone.ellipse&&s.confused);assert.equal(s.steer,-1);
     if(viewport.width===390){
       const left=await p.evaluate(()=>__floraQA.focus('perfume',1));
       await shot('perfume-opposite');assert.notEqual(left.direction,s.direction);
       await p.evaluate(()=>__floraQA.focus('perfume'));
     }
     s=await p.evaluate(()=>__floraQA.edge());
     assert.equal(s.steer,1);assert(!s.confused);
    }
    record.push({width:viewport.width,state:s});
   }
   if(!baseline&&viewport.width===390&&process.env.FLORA_CLIP==='1'){
     const frames=await p.evaluate(()=>{
       const src=document.getElementById('physicsCanvas'),stage=document.createElement('canvas');
       stage.width=420;stage.height=504;
       const ctx=stage.getContext('2d'),frames=[];
       for(const kind of ['spitter','perfume']){
         __floraQA.focus(kind);
         for(let i=0;i<69;i++){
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
   if(!baseline){await launch(0);assert.deepEqual((await p.evaluate(()=>__floraQA.stats())).kinds,[]);}
   await p.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
  fs.writeFileSync(dir+'/report.json',JSON.stringify({baseline,record,errors,failures},null,2));
  console.log(baseline?'Reference captures saved.':'Slime world: real start on two mobile sizes, exact vine damage, working shot, both plant orientations, immediate ellipse steering boundary, cleared run, zero game errors.');
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
