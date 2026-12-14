/* Four planet anomaly kits. State is run-local and all timing uses the run clock. */
(() => {
  'use strict';
  const CONFIG = Object.freeze({
    vineDamage:10, seedDamage:12, mineDamage:10, mineCoreDamage:20, beamDamage:15, crustDamage:15, crystalSplinterDamage:5,
    eruptionDamage:14, vortexDamage:12, gravityPulseDamage:10,
    mineBlast:1.55, mineCore:.64, mineFuse:1, seedAim:.54, seedPeriod:2.55, seedSpeed:2.9,
    spitTrack:.44, spitInflate:.60, spitPeriod:2.26, spitSpeed:4.10, spitLife:1.75, gasDaze:3, gasDissolve:.34, gasInflate:.85, gasRefill:3.85,
    beamAim:.68, beamPeriod:2, beamRange:8.2, beamWidth:.175, beamVisualTime:.56,
    eruptionAim:.86, eruptionPeriod:3.25, heartReach:8, heartCadence:2.2, heartWarning:.96, gravityPulseAim:.72, gravityPulsePeriod:3,
    vortexRange:1.48, vortexMouth:.37, lowGravity:.27, lowSpeed:.48,
    weakenReach:4
  });
  const BLOCK_HP = Object.freeze({crust:1,mine:1,spitter:2,perfume:2,turret:2,weaken:2,eruption:3,crystalHeart:5,crystalWall:6,gravPulse:2});
  const TARGET_DEFS = Object.freeze({
    spitter:{aim:CONFIG.seedAim,period:CONFIG.seedPeriod,range:5.4},
    turret:{aim:CONFIG.beamAim,period:CONFIG.beamPeriod,range:CONFIG.beamRange},
    eruption:{aim:CONFIG.eruptionAim,period:CONFIG.eruptionPeriod,range:5.4},
    gravPulse:{aim:CONFIG.gravityPulseAim,period:CONFIG.gravityPulsePeriod,range:5.1}
  });
  // The same timing and outline drive the warning, quartz rise and contact.
  const CRYSTAL_SAFE_FADE=.43;
  function eruptionMarker(run,h){
    const c=run.cellSize, floor=h.targetFloor;
    if(!(c>0)||!Number.isInteger(h.targetCol)||!Number.isFinite(floor))return null;
    return {x:run.gridOffsetX+h.targetCol*c,y:floor-2*c,w:2*c,h:2*c,cell:c};
  }
  function crystalGrowth(age){
    const t=clamp(age/.18,0,1);
    return 1-(1-t)**3;
  }
  // Three narrow spire wedges, matching the large center spear and its
  // lower shoulders. The glowing square itself can never hurt the player.
  const spires=Object.freeze([[.06,.35,.08,.42],[.30,.025,.55,.64],[.58,.36,.95,.94]]);
  function crystalWedgeHit(s,e){
    const from=e.y+e.h*.5,scale=crystalGrowth(e.age);
    const nx=(s.x-(e.x-e.w*.5))/e.w;
    const ny=(s.y-(from-e.h*scale))/(e.h*scale||1);
    const radius=s.radius*.50;
    return spires.some(([left,tipY,tipX,right])=>{
      // Bright tips taper into the more solid base, unlike the rectangular warning.
      if(ny<-radius/e.h||ny>1+radius/e.h||ny<tipY-radius/e.h)return false;
      const a=clamp((ny-tipY+radius/e.h)/(1-tipY),0,1);
      const lo=tipX+(Math.min(left,right)-tipX)*a,hi=tipX+(Math.max(left,right)-tipX)*a;
      return nx>=lo-radius/e.w&&nx<=hi+radius/e.w;
    });
  }
  function crystalWallBroken(run,b) {
    const h=b.planetHazard,state=run.planetHazardState;
    if(run.worldId!==5||!state||!['crystalHeart','crystalWall'].includes(h?.kind))return;
    const heart=h.kind==='crystalHeart';
    if(!b.frozen&&!b.elementalSnow&&!b.elementalSnowflake&&!b.glitchNeutralized)
      emit(run,heart?'crystalHeartBreak':'crystalWallBreak',cx(b),cy(b),heart?.62:.33,{radius:b.w*(heart?.91:.50)});
    if(!heart||!Number.isFinite(h.link))return;
    for(const [tile,mark] of state.crystallizing){
      if(mark.heart!==b)continue;
      state.crystallizing.delete(tile);
      delete tile.skyCrystalWarning;
    }
    for(const tile of run.planetHazards){
      const linked=tile.planetHazard;
      if(linked?.kind==='crystalWall'&&linked.link===h.link&&!tile.dead){
        const distance=Math.abs(tile.col-b.col)+Math.abs(tile.row-b.row)*.72;
        linked.crystalCollapseAt=state.time+.10+distance*.115;
      }
    }
  }
  const FIELD_KINDS = Object.freeze(['perfume','weaken','lowGravity']);
  const VIRTUAL_KINDS = Object.freeze(['vortex','lowGravity']);
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const cx=b=>b.x+b.w/2,cy=b=>b.y+b.h/2;
  const off=run=>!!(run?.paused||run?.evacuation||run?.coreEncounter||run?.ended||run?.portalEntry);
  const virtual=kind=>VIRTUAL_KINDS.includes(kind);
  const awake=b=>!!b?.planetHazard && (!b.dead || virtual(b.planetHazard.kind))
    && !b.glitchNeutralized && !b.frozen && !b.elementalSnow && !b.elementalSnowflake && !b.planetHazard.spent;
  const inside=(x,y,r)=>!!r&&(r.ellipse
    ? ((x-r.x)/r.w*2-1)**2+((y-r.y)/r.h*2-1)**2<=1
    : x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h);
  function plantMouth(block, angle=block.planetHazard?.angle||0){
    const dir=block.planetHazard?.direction===-1?-1:1;
    if(block.planetHazard?.cellPlant){
      if(block.planetHazard.kind==='perfume')return {x:cx(block),y:block.y+block.h*.28,dir};
      const y=Math.sin(angle),x=Math.cos(angle);
      return {x:cx(block)+x*block.w*.33,y:cy(block)-block.h*.085+y*block.h*.24,dir};
    }
    return {x:cx(block)+dir*block.w*.69,y:cy(block)-block.h*.22,dir};
  }
  function fitZone(run,b,kind){
    const c=run.cellSize, left=run.gridOffsetX, right=left+run.columns*c;
    if(kind==='weaken'&&run.worldId===3){
      const radius=CONFIG.weakenReach*c;
      return {x:cx(b)-radius,y:cy(b)-radius,w:radius*2,h:radius*2,radius,ellipse:true};
    }
    if(kind==='perfume'&&b.planetHazard.cellPlant){
      // Choose the grid vertex immediately above and inward from the
      // emitter. The two-by-two footprint remains inside the shaft at edges.
      const w=c*1.94,h=w,dir=b.planetHazard.direction===-1?-1:1;
      const col=b.col??Math.round((b.x-left)/c);
      const origin=run.blockRowOrigin??(Number.isInteger(b.row)?b.y-b.row*c:0);
      const row=b.row??Math.round((b.y-origin)/c);
      const centerX=left+clamp(col+Number(dir===1),1,run.columns-1)*c;
      const centerY=row>0?b.y:origin+c;
      return {x:centerX-w*.5,y:centerY-h*.5,w,h,centerX,centerY,gas:true,ellipse:true};
    }
    if(kind==='perfume'&&b.planetHazard.wallPlant){
      const o=plantMouth(b),w=c*2.35,h=c*1.86;
      return {x:clamp(o.x+o.dir*c*.69-w/2,left,right-w),y:o.y-c*.31-h/2,w,h,ellipse:true};
    }
    const [wc,hc]=kind==='perfume'?[2.85,3.8]:kind==='weaken'?[3.5,4.2]:[2.8,4.4];
    const w=wc*c,h=hc*c;
    return {x:clamp(cx(b)-w/2,left,right-w),y:cy(b)-h/2,w,h};
  }
  function init(run,blocks=run.blocks){
    run.planetHazards=blocks.filter(b=>b.planetHazard);
    run.planetHazardFields={perfume:[],weaken:[],lowGravity:[]};
    run.planetHazardState={time:0,projectiles:[],effects:[],skyHeartGroups:new Map(),crystallizing:new Map(),confused:false,dazeUntil:0,disorientation:0,weakened:false,lowGravity:false,gravityStrength:0,vortexStrength:0,vortexGraceUntil:0,gravityField:null};
    const c=run.cellSize;
    if(run.worldId===5){
      const groups=run.planetHazardState.skyHeartGroups;
      for(const b of run.planetHazards)if(b.planetHazard.kind==='crystalHeart')
        groups.set(b.planetHazard.link,{heart:b,nextCastAt:0,turn:0});
    }
    for(const b of run.planetHazards){
      const h=b.planetHazard;
      Object.assign(h,{phase:'idle',charge:0,recoil:0,angle:h.direction===-1?Math.PI:0,visualAngle:h.direction===-1?Math.PI:0,readyAt:0,aimAt:0,spent:false});
      if(h.kind==='mine')h.armedAt=null;
      if(FIELD_KINDS.includes(h.kind)){
        h.zone=fitZone(run,b,h.kind);run.planetHazardFields[h.kind].push(b);
        if(h.zone.gas){h.bubbleAt=null;h.bubbleNext=0;delete h.fogDissolveAt;}
      }
      if(h.kind==='vortex')h.radius=CONFIG.vortexRange*c;
    }
  }
  function gasBubble(run,b,clock=run.planetHazardState?.time??0){
    const h=b.planetHazard,z=h.zone;
    if(!z?.gas||h.bubbleAt==null)return null;
    const age=Math.max(0,clock-h.bubbleAt),p=clamp(age/CONFIG.gasInflate,0,1);
    const k=1-(1-p)**2.1,source=plantMouth(b);
    const travel=1-(1-clamp(p/.42,0,1))**2.5;
    return {
      x:source.x+(z.centerX-source.x)*travel,
      y:source.y+(z.centerY-source.y)*travel,
      radius:z.w*(.066+.434*k),progress:p,age
    };
  }
  function fieldAt(run,kind,x,y){
    if(off(run))return null;
    return (run.planetHazardFields?.[kind]||[]).find(b=>{
      if(!awake(b))return false;
      const z=b.planetHazard.zone;
      if(!z?.gas)return inside(x,y,z);
      const q=gasBubble(run,b);
      if(!q||q.progress<.47)return false;
      const reach=q.radius*.94+(run.slime.radius||0)*.67;
      return (x-q.x)**2+(y-q.y)**2<=reach**2;
    })||null;
  }
  function perfumeConfused(run, x, y) {
    if(off(run))return false;
    const state=run.planetHazardState;
    const source=fieldAt(run,'perfume',x,y);
    if(!state)return !!source;
    if(source?.planetHazard.zone?.gas){
      const h=source.planetHazard,q=gasBubble(run,source);
      h.bubbleAt=null;h.bubbleNext=state.time+CONFIG.gasRefill;
      state.dazeUntil=state.time+CONFIG.gasDaze;
      state.gasPopAt=state.time;
      const s=run.slime,dx=x-q.x,dy=y-q.y;
      const dist=Math.hypot(dx,dy);
      const side=dist>run.cellSize*.08?dx/dist:(Math.sign(s.vx)||h.direction||1)*.52;
      // A tiny upward spring and steerable shove, with no energy loss.
      s.vx=clamp((s.vx||0)*.78+side*run.cellSize*1.02,-run.cellSize*2.7,run.cellSize*2.7);
      s.vy=Math.min(s.vy||0,-run.cellSize*.62);
      emit(run,'gasPop',q.x,q.y,.64,{radius:q.radius,angle:dist>1?Math.atan2(dy,dx):Math.atan2(-.8,side)});
    }
    return !!source||state.time<state.dazeUntil-1e-8;
  }
  function refreshFields(run){
    const state=run.planetHazardState;
    if(!state)return;
    const {x,y}=run.slime;
    state.confused=perfumeConfused(run,x,y);
    const weakened=!!fieldAt(run,'weaken',x,y);
    if(weakened!==state.weakened){
      if(weakened)state.weakenedSince=state.time;
      else state.weakenedLeftAt=state.time;
    }
    state.weakened=weakened;
    state.gravityField=fieldAt(run,'lowGravity',x,y);
    state.lowGravity=!!state.gravityField;
  }
  function steer(run,input){
    // A real steering sample can catch a brief crossing between updates.
    if(!perfumeConfused(run,run.slime.x,run.slime.y))return input;
    return {...input,x:-input.x,y:input.y?-input.y:0,up:input.down,down:input.up};
  }
  function resistContact(run,block){
    if(!block||block.dead||block.unbreakable||block.special||(block.hazard&&!block.breakableHazard)||block.planetWeaknessSpent
      ||!fieldAt(run,'weaken',run.slime.x,run.slime.y))return false;
    // Spend one guard on the player's first physical mining strike, without
    // modifying the block's HP or any directly activated ability.
    block.planetWeaknessSpent=true;
    return true;
  }
  const inLowGravity=(run,s=run.slime)=>!!fieldAt(run,'lowGravity',s.x,s.y);
  const isWeakened=(run,s=run.slime)=>!!fieldAt(run,'weaken',s.x,s.y);
  function emit(run,kind,x,y,duration,extra={}){
    const effects=run.planetHazardState.effects;
    effects.push({kind,x,y,age:0,duration,...extra});
    if(effects.length>22)effects.shift();
  }
  function contactGuardCue(run,x,y,radius){emit(run,'weakenResist',x,y,.27,{radius});}
  function canCrystalize(b){
    return !!(b&&!b.dead&&b.hp>0&&!b.unbreakable&&!b.hazard&&!b.planetHazard&&!b.special&&
      !b.flaskTier&&!b.energyPocket&&!b.skyShardEmbed&&!b.frozen&&!b.elementalSnow&&!b.elementalSnowflake&&!b.glitchNeutralized);
  }
  function heartPlanner(){
    return typeof module!=='undefined'&&module.exports
      ?require('../generation/magma-heart-labyrinth.js'):window.SlimeSkyHeartLabyrinth;
  }
  function approachForHeart(run){
    const s=run.slime,c=run.cellSize,origin=run.blockRowOrigin??0;
    const from=Math.max(0,Math.floor((s.y-origin)/c));
    const last=Math.min((run.rowCount??(from+25))-1,from+24);
    const anchor=(s.x-run.gridOffsetX)/c;
    return {from,last,anchor,aim:clamp(anchor+(s.vx||0)*.39/c-.5,0,run.columns-1),columns:run.columns};
  }
  function heartOccupancy(run,from,last){
    const rows=new Map(),index=run.blocksByRow,pending=run.planetHazardState.crystallizing;
    const occupy=(row,col)=>rows.set(row,(rows.get(row)||0)|(1<<col));
    for(let row=from;row<=last;row++)for(const b of index?.get(row)||[]){
      if(!b.dead&&(b.unbreakable||['crystalHeart','crystalWall'].includes(b.planetHazard?.kind)))occupy(row,b.col);
    }
    for(const [b] of pending)if(!b.dead&&b.row>=from&&b.row<=last)occupy(b.row,b.col);
    return (row,col)=>!!((rows.get(row)||0)&(1<<col));
  }
  function growMonoliths(run,hooks){
    const state=run.planetHazardState,c=run.cellSize,pending=state.crystallizing;
    if(!run.blocksByRow)return;
    const route=approachForHeart(run);
    const reach=CONFIG.heartReach*c,reachSq=reach*reach,s=run.slime;
    for(const group of state.skyHeartGroups.values()){
      const {heart}=group;
      if(state.time+1e-8<group.nextCastAt||!awake(heart)||(s.x-cx(heart))**2+(s.y-cy(heart))**2>reachSq)continue;
      const inFlight=[...pending.values()].some(mark=>mark.heart===heart);
      if(inFlight){group.nextCastAt=state.time+.65;continue;}
      const standing=run.planetHazards.filter(b=>!b.dead&&b.row>=route.from&&b.planetHazard.kind==='crystalWall'&&b.planetHazard.link===heart.planetHazard.link).length;
      const blocked=heartOccupancy(run,route.from,route.last);
      const tileAt=(row,col)=>run.blocksByRow.get(row)?.find(tile=>tile.col===col);
      const available=(row,col)=>{
        const b=tileAt(row,col);
        return canCrystalize(b)&&!pending.has(b)&&(cx(b)-cx(heart))**2+(cy(b)-cy(heart))**2<=reachSq;
      };
      const wave=heartPlanner().build({...route,blocked,available,limit:Math.min(6,14-standing),random:hooks.random??Math.random});
      group.nextCastAt=state.time+(wave.length?CONFIG.heartCadence:.7);
      if(!wave.length)continue;
      group.turn++;
      heart.planetHazard.castAt=state.time;
      const first=wave[0].row;
      for(const {row,col} of wave){
        const tile=tileAt(row,col);
        const delay=Math.abs(row-first)*.073;
        const mark={heart,at:state.time+delay,ready:state.time+delay+CONFIG.heartWarning};
        pending.set(tile,mark);tile.skyCrystalWarning=mark;
      }
    }
    for(const [b,mark] of pending){
      if(!canCrystalize(b)||!awake(mark.heart)){pending.delete(b);delete b.skyCrystalWarning;continue;}
      if(state.time+1e-8<mark.ready)continue;
      const blocked=heartOccupancy(run,route.from,route.last);
      pending.delete(b);delete b.skyCrystalWarning;
      // Re-test the reserved lane at the current position. Never form a
      // block around the player or recreate one broken during the warning.
      if(cy(b)<=s.y||inRect(s.x,s.y,b,(s.radius||0)*.72)||!heartPlanner().safe({...route,blocked}))continue;
      b.hp=b.maxHp=BLOCK_HP.crystalWall;b.tier='reinforced';
      b.planetHazard={kind:'crystalWall',link:mark.heart.planetHazard.link,grownAt:state.time,
        phase:'idle',recoil:0,angle:0,visualAngle:0};
      run.planetHazards.push(b);
      emit(run,'crystalForm',cx(b),cy(b),.32,{radius:b.w*.52});
    }
  }
  function breakEmbed(run,b){
    const spike=b?.skyShardEmbed;
    if(!spike)return;
    delete b.skyShardEmbed;
    if(run.planetHazardState)emit(run,'crystalEmbedBreak',b.x+b.w*spike.u,b.y+b.h*spike.v,.39,{radius:b.w*.65});
  }
  function blockBroken(run,b,hooks=run.planetHazardServices||{}){
    const h=b.planetHazard,state=run.planetHazardState;
    breakEmbed(run,b);
    if(!h||!state||b.frozen||b.elementalSnow||b.elementalSnowflake||b.glitchNeutralized)return false;
    const k=h.kind;
    const effect=run.worldId===1?{perfume:'perfumeDeath',spitter:'spitterDeath',vine:'vineDeath'}[k]:
      run.worldId===3&&['turret','weaken'].includes(k)?'machineDeath':
      run.worldId===5&&k==='eruption'?'crystalVentBreak':null;
    if(!effect)return false;
    if(k==='perfume')h.fogDissolveAt=state.time;
    const source=k==='spitter'&&h.cellPlant?plantMouth(b,h.visualAngle):{x:cx(b),y:cy(b)};
    emit(run,effect,source.x,source.y,k==='perfume'?.83:k==='vine'?.51:.59,
      {radius:b.w*.75,angle:h.visualAngle||0,variant:h.variant||0,machine:k});
    hooks.cue?.(effect,source.x,source.y);
    return true;
  }
  const shardHost=b=>!!b&&!b.dead&&b.hp>0&&!b.unbreakable&&!b.hazard&&!b.planetHazard&&!b.special&&!b.skyShardEmbed&&!b.frozen;
  function findShardHost(run,source,col,depth){
    const c=run.cellSize, left=run.gridOffsetX??0, candidates=nearby(run,source.y+c*2.7,c*2.65);
    const wanted=source.y+c*depth;
    let host=null,best=Infinity;
    for(const b of candidates){
      if(!shardHost(b)||b.y<source.y+c*.75||b.y>source.y+c*5.2||Math.floor((cx(b)-left)/c)!==col)continue;
      const score=Math.abs(b.y-wanted);
      if(score<best){best=score;host=b;}
    }
    return host;
  }
  function shatterCrust(run,b,hooks=run?.planetHazardServices||{}){
    const h=b?.planetHazard,s=run?.slime;
    if(run?.worldId!==5||!run.planetHazardState||off(run)||h?.kind!=='crust'||!awake(b))return;
    h.spent=true;
    const x=cx(b),y=cy(b),c=run.cellSize,state=run.planetHazardState;
    emit(run,'crustFracture',x,y,.57,{radius:b.w*1.10,large:true});
    const rand=hooks.random||Math.random,left=run.gridOffsetX??0,cols=run.columns??6;
    const column=clamp(Math.floor((x-left)/c),0,cols-1);
    const lanes=[];
    // Distinct nearby landing columns, sampled without replacement, even at a side wall.
    for(let d=-2;d<=2;d++)if(column+d>=0&&column+d<cols)lanes.push(column+d);
    const first=lanes.splice(Math.floor(rand()*lanes.length),1)[0];
    const chosen=[first];
    for(let i=0;i<2;i++)chosen.push(lanes.splice(Math.floor(rand()*lanes.length),1)[0]);
    const depths=[1,2,3],mapBottom=run.rowCount==null?Infinity:(run.blockRowOrigin??0)+run.rowCount*c;
    for(const [i,col] of chosen.sort((a,b)=>a-b).entries()){
      const depth=depths.splice(Math.floor(rand()*depths.length),1)[0];
      const host=findShardHost(run,b,col,depth),u=.37+rand()*.26,v=.26+rand()*.14;
      const tx=host?host.x+host.w*u:left+(col+u)*c;
      const ty=host?host.y+host.h*v:Math.max(y+c*.68,Math.min(mapBottom-c*.30,y+c*(depth*.71+.31+rand()*.23)));
      const travel=.36+depth*.097+rand()*.105;
      const ox=x+(i-1)*c*.12,oy=y+c*.13;
      const spin=(i===1?-1:1)*(2.9+rand()*2.9);
      state.projectiles.push({kind:'skyShard',source:b,host,u,v,x:ox,y:oy,ox,oy,tx,ty,travel,
        bend:.49+rand()*.48,spin,tilt:(rand()-.5)*.70,r:c*.17,
        vx:(tx-ox)/travel,vy:(ty-oy)*.45/travel,age:0,life:travel+.19,landed:false});
    }
    // Preserve each fresh trio while bounding older particles in a chain.
    if(state.projectiles.length>18)state.projectiles.splice(0,state.projectiles.length-18);
    hooks.cue?.('crustFracture',x,y);
    if(s&&Math.hypot(s.x-x,s.y-y)<=c*.84+(s.radius||0)*.70)
      hooks.hurt?.(x,y,CONFIG.crustDamage,'crust');
  }
  function inRect(x,y,b,r=0){
    const dx=Math.max(b.x-x,0,x-b.x-b.w),dy=Math.max(b.y-y,0,y-b.y-b.h);
    return dx*dx+dy*dy<=r*r;
  }
  function segmentEntry(x,y,dx,dy,b){
    let lo=0,hi=1;
    for(const [p,d,min,max]of [[x,dx,b.x,b.x+b.w],[y,dy,b.y,b.y+b.h]]){
      if(Math.abs(d)<1e-8){if(p<min||p>max)return Infinity;continue;}
      const t0=(min-p)/d,t1=(max-p)/d;
      lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
      if(lo>hi)return Infinity;
    }
    return lo;
  }
  function nearby(run,y,r){
    if(!run.blocksByRow)return run.blocks||[];
    const first=Math.floor((y-r-run.blockRowOrigin)/run.cellSize),last=Math.floor((y+r-run.blockRowOrigin)/run.cellSize);
    const blocks=[];
    for(let i=first;i<=last;i++)blocks.push(...(run.blocksByRow.get(i)||[]));
    return blocks;
  }
  function rayEnd(run,x,y,dx,dy,source,passesRock=false){
    const endY=y+dy,maxY=(Math.abs(dy)/2)+run.cellSize;
    let first=1;
    const left=run.gridOffsetX,right=left+run.columns*run.cellSize;
    if(dx>0)first=Math.min(first,(right-x)/dx);
    else if(dx<0)first=Math.min(first,(left-x)/dx);
    if(!passesRock)for(const b of nearby(run,(y+endY)/2,maxY)){
      if(b.dead||b===source)continue;
      const t=segmentEntry(x,y,dx,dy,b);
      if(t<first)first=t;
    }
    return {endX:x+dx*first,endY:y+dy*first,t:first};
  }
  function distanceToSegment(px,py,x,y,endX,endY){
    const dx=endX-x,dy=endY-y,t=clamp(((px-x)*dx+(py-y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(px-(x+t*dx),py-(y+t*dy));
  }
  function contact(run,block,collision,hooks={}){
    if(off(run)||block.dead)return false;
    if(run.worldId===5&&block.skyShardEmbed){
      const p=block.skyShardEmbed;
      hooks.hurt?.(block.x+block.w*p.u,block.y+block.h*p.v,CONFIG.crystalSplinterDamage,'skyShard',collision);
    }
    if(!awake(block))return false;
    const h=block.planetHazard;
    if(h.kind==='mine'){armMine(run,block,hooks);return true;}
    if(h.kind==='vine'){
      h.recoil=1;
      hooks.hurt?.(cx(block),cy(block),CONFIG.vineDamage,h.kind,collision);
      // Do not change the terrain HP. This hit still passes regular rock logic.
      return false;
    }
    return false;
  }
  function mineRing(run,block){
    const c=run.cellSize;
    return {x:cx(block),y:cy(block),radius:c*CONFIG.mineBlast,coreRadius:c*CONFIG.mineCore};
  }
  function armMine(run,block,hooks={}){
    const h=block?.planetHazard;
    if(off(run)||!run.planetHazardState||h?.kind!=='mine'||!awake(block)||h.armedAt!=null)return false;
    h.armedAt=run.planetHazardState.time;
    hooks.cue?.('mineArm',cx(block),cy(block));
    return true;
  }
  function detonateMine(run,block,hooks={}){
    if(off(run)||block?.planetHazard?.kind!=='mine'||block.planetHazard.spent||block.dead)return false;
    const h=block.planetHazard,{x,y,radius,coreRadius}=mineRing(run,block);
    h.spent=true;
    emit(run,'mineBlast',x,y,.61,{radius,coreRadius});
    hooks.cue?.('mineBlast',x,y);
    const s=run.slime,d=Math.hypot(s.x-x,s.y-y);
    if(d<=radius)hooks.hurt?.(x,y,d<=coreRadius?CONFIG.mineCoreDamage:CONFIG.mineDamage,'mine');
    for(const rock of nearby(run,y,radius)){
      if(rock!==block&&!rock.dead&&rock.planetHazard?.kind!=='mine'&&inRect(x,y,rock,radius))hooks.breakRock?.(rock);
    }
    hooks.consumeMine?.(block);
    return true;
  }
  function pressGravity(run,dt,hooks={}){
    if(off(run)||!(dt>0)||!run.planetHazardState)return;
    const s=run.slime,state=run.planetHazardState;
    state.vortexStrength=0;
    if(state.time<state.vortexGraceUntil)return;
    for(const b of run.planetHazards||[]){
      if(b.planetHazard.kind!=='vortex'||!awake(b))continue;
      const h=b.planetHazard,x=cx(b),y=cy(b),dx=x-s.x,dy=y-s.y,dist=Math.hypot(dx,dy),c=run.cellSize;
      if(dist>h.radius)continue;
      const q=1-dist/h.radius;
      if(dist<c*CONFIG.vortexMouth+s.radius*.26){
        state.vortexGraceUntil=state.time+1.35;
        h.recoil=1;
        emit(run,'vortexBurst',x,y,.65,{radius:h.radius});
        hooks.hurt?.(x,y,CONFIG.vortexDamage,'vortex');
        if(run.ended||run.evacuation)return;
        // Steerable ejection, no teleporting through nearby rock.
        s.vy=-Math.max(385,Math.abs(s.vy)*.95);
        s.vx=s.vx*.48+(s.x<x?-1:1)*86;
        hooks.eject?.();
        return;
      }
      const pull=420*q+90*q*q;
      state.vortexStrength=Math.max(state.vortexStrength,q);
      if(dist>0){s.vx+=dx/dist*pull*dt;s.vy+=dy/dist*pull*.77*dt;}
    }
  }
  function beginAim(run,b,h,def){
    const s=run.slime,state=run.planetHazardState,c=run.cellSize;
    const origin=h.kind==='spitter'&&h.wallPlant?plantMouth(b):{x:cx(b),y:cy(b)};
    const {x,y}=origin;
    const dx=s.x-x,dy=s.y-y,distance=Math.hypot(dx,dy);
    if(distance>def.range*c||distance<.42*c||y<run.cameraY-30||y>run.cameraY+850)return false;
    if(h.wallPlant&&h.kind==='spitter'&&dx*origin.dir < -c*.08)return false;
    h.angle=Math.atan2(dy,dx);
    if(h.kind==='spitter'||h.kind==='turret'){
      // Candy laser ignores rock. Like the preview, the shot clips only at
      // the shaft sides and at maximum range. Legacy seed spit stays blocked.
      const through=h.kind==='turret'&&run.worldId===3;
      const range=def.range*c;
      const bx=Math.cos(h.angle)*range,by=Math.sin(h.angle)*range;
      const end=rayEnd(run,x,y,bx,by,b,through);
      if(end.t*range+s.radius*.55<distance)return false;
      h.beam={x,y,endX:end.endX,endY:end.endY,width:c*CONFIG.beamWidth};
    }else{
      const left=run.gridOffsetX,right=left+run.columns*c;
      h.targetW=c*(h.kind==='eruption'?2:1.32);
      h.targetH=c*(h.kind==='eruption'?2:3.3);
      if(h.kind==='eruption'){
        // Lock below a quickly falling player instead of sending the attack
        // behind their camera. The marked footprint never tracks after lock.
        const look=s.x+clamp(s.vx*.26,-c*.75,c*.75);
        h.targetCol=clamp(Math.round((look-left)/c)-1,0,run.columns-2);
        h.targetX=left+(h.targetCol+1)*c;
        const origin=run.blockRowOrigin??(Number.isFinite(b.row)?b.y-b.row*c:0);
        const lead=clamp((s.vy||0)*.38,-c*.54,c*2.35);
        const row=Math.round((s.y+lead-origin)/c);
        const floorRow=clamp(row+1,2,run.rowCount??Math.max(4,row+2));
        h.targetFloor=origin+floorRow*c;
        h.targetY=h.targetFloor-c;
      }else{
        h.targetX=clamp(s.x+clamp(s.vx*.19,-c*.55,c*.55),left+h.targetW/2,right-h.targetW/2);
        h.targetY=s.y+clamp(s.vy*.24,-c*.8,c*1.35);
      }
    }
    h.phase='aim';h.charge=0;h.aimAt=h.readyAt>0&&state.time-h.readyAt<.04?h.readyAt:state.time;
    return true;
  }
  function launch(run,b,h,def,hooks){
    const state=run.planetHazardState,s=run.slime,c=run.cellSize;
    h.phase='cooldown';h.readyAt=h.aimAt+def.period;h.recoil=1;h.charge=0;
    const x=cx(b),y=cy(b),vx=Math.cos(h.angle),vy=Math.sin(h.angle);
    if(h.kind==='spitter'){
      const mouth=h.wallPlant?plantMouth(b):{x,y};
      const n=h.wallPlant?.095:.40;
      if(state.projectiles.length<6)state.projectiles.push({kind:'seed',source:b,x:mouth.x+vx*c*n,y:mouth.y+vy*c*n,vx:vx*c*CONFIG.seedSpeed,vy:vy*c*CONFIG.seedSpeed,r:c*.125,age:0,life:2.4});
      hooks.cue?.('seed',mouth.x,mouth.y);
    }else if(h.kind==='turret'){
      const through=run.worldId===3,beam=h.beam;
      const end=through?beam:rayEnd(run,x,y,beam.endX-x,beam.endY-y,b);
      const width=c*CONFIG.beamWidth;
      emit(run,'beam',x,y,CONFIG.beamVisualTime,{endX:end.endX,endY:end.endY,width});
      hooks.cue?.('beam',x,y);
      if(distanceToSegment(s.x,s.y,x,y,end.endX,end.endY)<=s.radius*.78+width/2
        &&(through||rayEnd(run,x,y,s.x-x,s.y-y,b).t>=.99))hooks.hurt?.(x,y,CONFIG.beamDamage,'beam');
    }else{
      const w=h.targetW,hh=h.targetH,tx=h.targetX,ty=h.targetY;
      if(h.kind==='eruption')emit(run,'eruptionDischarge',x,y,.36,{radius:c*.93});
      emit(run,h.kind,tx,ty,h.kind==='eruption'?.86:.52,{w,h:hh});
      hooks.cue?.(h.kind,tx,ty);
    }
  }
  function stepEffects(run,dt,hooks){
    const state=run.planetHazardState,s=run.slime;
    let n=0;
    for(const e of state.effects){
      const before=e.age;e.age+=dt;
      if(e.age>=e.duration)continue;
      if(e.kind==='gasPop'&&before===0)hooks.cue?.('gasPop',e.x,e.y);
      if(e.kind==='eruption'){
        if(!e.hit&&e.age>=.085&&e.age<CRYSTAL_SAFE_FADE&&crystalWedgeHit(s,e)){
          e.hit=true;hooks.hurt?.(e.x,e.y+e.h/2,CONFIG.eruptionDamage,'eruption');
        }
      }else if(e.kind==='gravPulse'&&before<.12&&e.age>=.12
        &&inRect(s.x,s.y,{x:e.x-e.w/2,y:e.y-e.h/2,w:e.w,h:e.h},s.radius*.55)){
        hooks.hurt?.(e.x,e.y-CONFIG.vortexMouth*run.cellSize,CONFIG.gravityPulseDamage,'gravPulse');
        if(!run.ended&&!run.evacuation)s.vy=Math.max(s.vy,run.cellSize*4.8);
      }
      state.effects[n++]=e;
    }
    state.effects.length=n;
  }
  function spitLine(run,b){
    const h=b.planetHazard;
    if(h?.kind!=='spitter'||!h.cellPlant||h.phase!=='aim'||!awake(b))return null;
    const {x,y}=plantMouth(b,h.angle),reach=run.cellSize*CONFIG.spitSpeed*CONFIG.spitLife;
    const end=rayEnd(run,x,y,Math.cos(h.angle)*reach,Math.sin(h.angle)*reach,b,run.worldId===1);
    return {x,y,angle:h.angle,...end};
  }
  function tickCellSpitter(run,b,h,dt,hooks){
    const s=run.slime,state=run.planetHazardState,t=state.time,c=run.cellSize;
    const dx=s.x-cx(b),dy=s.y-(cy(b)-c*.08);
    const near=dx*dx+dy*dy<=(c*5.4)**2&&cy(b)>=run.cameraY-85&&cy(b)<=run.cameraY+850;
    const point=Math.atan2(dy,dx);
    if(h.phase!=='aim'&&near)h.angle=point;
    const turn=Math.atan2(Math.sin(h.angle-h.visualAngle),Math.cos(h.angle-h.visualAngle));
    h.visualAngle+=turn*(1-Math.exp(-dt*20));
    if(h.phase==='aim'){
      h.charge=clamp((t-h.aimAt)/CONFIG.spitInflate,0,1);
      const fireAt=h.aimAt+CONFIG.spitInflate;
      if(t<fireAt-1e-8)return;
      const mouth=plantMouth(b,h.angle),vx=Math.cos(h.angle),vy=Math.sin(h.angle);
      const fired=state.projectiles.length<8;
      if(fired){
        h.recoilAngle=h.angle;
        state.projectiles.push({kind:'saliva',source:b,x:mouth.x,y:mouth.y,
          vx:vx*c*CONFIG.spitSpeed,vy:vy*c*CONFIG.spitSpeed,r:c*.122,age:0,life:CONFIG.spitLife});
        emit(run,'salivaMuzzle',mouth.x,mouth.y,.19,{radius:c*.26,angle:h.angle});
        hooks.cue?.('saliva',mouth.x,mouth.y);
      }
      h.phase='cooldown';h.recoil=fired?1:0;h.charge=0;
      h.readyAt=fireAt+CONFIG.spitPeriod-CONFIG.spitTrack-CONFIG.spitInflate;
      return;
    }
    if(h.phase==='track'){
      if(!near){h.phase='idle';return;}
      if(t>=h.watchAt+CONFIG.spitTrack-1e-8){
        // The last angle the plant was pointing at is committed here. Movement
        // during the visible swell cannot redirect an already lined-up shot.
        h.angle=h.visualAngle;h.phase='aim';h.aimAt=h.watchAt+CONFIG.spitTrack;h.charge=0;
      }
      return;
    }
    if(near&&t>=h.readyAt-1e-8){
      h.phase='track';h.watchAt=h.readyAt>0&&t-h.readyAt<.04?h.readyAt:t;
    }else if(!near&&t>h.readyAt){
      h.phase='idle';
    }
  }
  function stepProjectiles(run,dt,hooks){
    const state=run.planetHazardState,s=run.slime,c=run.cellSize;
    let n=0;
    for(const p of state.projectiles){
      const x=p.x,y=p.y,dx=p.vx*dt,dy=p.vy*dt;
      p.age+=dt;
      if(p.kind==='skyShard'){
        if(p.age>=p.life)continue;
        if(!p.landed){
          const q=Math.min(1,p.age/p.travel),horizontal=q*(p.bend+(1-p.bend)*q);
          p.x=p.ox+(p.tx-p.ox)*horizontal;
          p.y=p.oy+(p.ty-p.oy)*q*(.42+.58*q);
          p.vx=(p.x-x)/dt;p.vy=(p.y-y)/dt;
          if(q===1){
            p.x=p.tx;p.y=p.ty;
            p.landed=true;
            if(shardHost(p.host)&&Math.abs(p.host.x+p.host.w*p.u-p.tx)<c*.1&&Math.abs(p.host.y+p.host.h*p.v-p.ty)<c*.1){
              p.host.skyShardEmbed={u:p.u,v:p.v,tilt:p.tilt,at:state.time};
              emit(run,'crystalEmbedSet',p.x,p.y,.28,{radius:c*.57});
              continue;
            }
            emit(run,'crystalGraze',p.x,p.y,.27,{radius:c*.34});
          }
        }
        if(!p.landed&&!p.grazed&&distanceToSegment(s.x,s.y,x,y,p.x,p.y)<=s.radius*.78+p.r){
          if(hooks.hurt?.(p.x,p.y,CONFIG.crystalSplinterDamage,'skyShard')!==false)p.grazed=true;
        }
        state.projectiles[n++]=p;continue;
      }
      if(p.age>=p.life)continue;
      const saliva=p.kind==='saliva',impact=saliva?'salivaImpact':'seedImpact';
      const passesRock=saliva&&run.worldId===1&&p.source?.planetHazard?.cellPlant;
      const end=rayEnd(run,x,y,dx,dy,p.source,passesRock);
      if(distanceToSegment(s.x,s.y,x,y,end.endX,end.endY)<=s.radius*.83+p.r
        && (passesRock||rayEnd(run,x,y,s.x-x,s.y-y,p.source).t>=.99)){
        const angle=Math.atan2(p.vy,p.vx),edge=s.radius*.76;
        const hitX=passesRock?s.x-Math.cos(angle)*edge:end.endX;
        const hitY=passesRock?s.y-Math.sin(angle)*edge:end.endY;
        hooks.hurt?.(hitX,hitY,CONFIG.seedDamage,saliva?'saliva':'seed');
        emit(run,impact,hitX,hitY,.31,{radius:c*.26,surface:false,angle});continue;
      }
      if(end.t<1){
        if(!passesRock)emit(run,impact,end.endX,end.endY,saliva?.53:.31,{radius:c*(saliva?.30:.26),surface:true,angle:Math.atan2(p.vy,p.vx)});
        continue;
      }
      p.x+=dx;p.y+=dy;
      state.projectiles[n++]=p;
    }
    state.projectiles.length=n;
  }
  function update(run,dt,hooks={}){
    const state=run?.planetHazardState;
    if(!state||!(dt>0)||off(run)||!run.planetHazards?.length)return;
    state.time+=dt;
    for(const b of run.planetHazardFields?.perfume||[]){
      const h=b.planetHazard;
      if(h.zone?.gas&&awake(b)&&h.bubbleAt==null&&state.time>=h.bubbleNext&&
        b.y>=run.slime.y-run.cellSize*3&&b.y<=run.slime.y+run.cellSize*8){
        h.bubbleAt=state.time;
      }
    }
    refreshFields(run);
    state.disorientation+=(Number(state.confused)-state.disorientation)*(1-Math.exp(-dt*(state.confused?8:6)));
    state.gravityStrength+=(Number(state.lowGravity)-state.gravityStrength)*(1-Math.exp(-dt*7));
    if(run.worldId===5)growMonoliths(run,hooks);
    stepEffects(run,dt,hooks);
    if(off(run))return;
    stepProjectiles(run,dt,hooks);
    if(off(run))return;
    for(const b of run.planetHazards){
      const h=b.planetHazard;
      if(!b.dead&&h?.kind==='crystalWall'&&h.crystalCollapseAt!=null&&state.time>=h.crystalCollapseAt){
        h.crystalCollapseAt=null;
        if(hooks.crumbleCrystal){hooks.crumbleCrystal(b);continue;}
      }
      if(h.kind==='mine'&&!b.dead&&h.armedAt!=null&&!h.spent&&state.time-h.armedAt>=CONFIG.mineFuse-1e-8){
        detonateMine(run,b,hooks);if(off(run))break;continue;
      }
      if(!awake(b)){
        if(b.dead&&h?.cellPlant&&h.kind==='perfume')h.fogDissolveAt??=state.time;
        if(b.dead&&h?.kind==='weaken'&&run.worldId===3)h.weakenDissolveAt??=state.time;
        continue;
      }
      if(h.kind==='crust'&&!h.offshoot&&h.growAt==null&&
        b.y>=run.slime.y-run.cellSize*2&&b.y<=run.slime.y+run.cellSize*5.7){
        h.growAt=state.time;
      }
      const def=TARGET_DEFS[h.kind];
      h.recoil=Math.max(0,h.recoil-dt*4.8);
      if(h.cellPlant&&h.kind==='spitter'){tickCellSpitter(run,b,h,dt,hooks);continue;}
      const rotation=Math.atan2(Math.sin(h.angle-h.visualAngle),Math.cos(h.angle-h.visualAngle));
      h.visualAngle+=rotation*(1-Math.exp(-dt*12));
      if(!def)continue;
      if(h.phase==='aim'){
        h.charge=clamp((state.time-h.aimAt)/def.aim,0,1);
        if(h.charge>=1-1e-8)launch(run,b,h,def,hooks);
      }else if(state.time>=h.readyAt-1e-8){
        h.phase='idle';
        beginAim(run,b,h,def);
      }
      if(off(run))break;
    }
  }
  const api=Object.freeze({CONFIG,BLOCK_HP,awake,virtual,init,update,refreshFields,fieldAt,plantMouth,spitLine,gasBubble,steer,resistContact,isWeakened,inLowGravity,contact,contactGuardCue,armMine,detonateMine,mineRing,pressGravity,CRYSTAL_SAFE_FADE,crystalGrowth,crystalWallBroken,eruptionMarker,breakCrust:shatterCrust,blockBroken,breakEmbed,canCrystalize});
  if(typeof window!=='undefined')window.SlimePlanetHazards=api;
  if(typeof module!=='undefined')module.exports=api;
})();
