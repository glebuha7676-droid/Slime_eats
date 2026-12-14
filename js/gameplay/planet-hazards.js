/* Four planet anomaly kits. State is run-local and all timing uses the run clock. */
(() => {
  'use strict';
  const CONFIG = Object.freeze({
    vineDamage:10, seedDamage:12, mineDamage:10, mineCoreDamage:20, beamDamage:15, crustDamage:15, crystalSplinterDamage:8,
    eruptionDamage:14, vortexDamage:12, gravityPulseDamage:10,
    mineBlast:1.55, mineCore:.64, mineFuse:1, seedAim:.54, seedPeriod:2.55, seedSpeed:2.9,
    spitTrack:.44, spitInflate:.60, spitPeriod:2.26, spitSpeed:4.10, spitLife:1.75, gasDaze:3, gasDissolve:.34, gasInflate:.85, gasRefill:3.85,
    beamAim:.68, beamPeriod:2, beamRange:8.2, beamWidth:.175, beamVisualTime:.56,
    eruptionAim:.75, eruptionPeriod:3.1, gravityPulseAim:.72, gravityPulsePeriod:3,
    vortexRange:1.48, vortexMouth:.37, lowGravity:.27, lowSpeed:.48,
    weakenReach:4
  });
  const BLOCK_HP = Object.freeze({mine:1,spitter:2,perfume:2,turret:2,weaken:2,eruption:3,crystalHeart:5,crystalWall:5,gravPulse:2});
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
    return {x:run.gridOffsetX+(h.targetCol-1)*c,y:floor-2*c,w:3*c,h:2*c,cell:c};
  }
  function crystalGrowth(age){
    const t=clamp(age/.18,0,1);
    return 1-(1-t)**3;
  }
  // Horizontal slices of the asymmetric, right-leaning quartz raster.
  const CRYSTAL_SECTION=Object.freeze([[0,.44,.49],[.22,.04,.42],[.43,-.23,.35],[.72,-.43,.44],[1,-.48,.46]]);
  function crystalWedgeHit(s,e){
    const ratio=crystalGrowth(e.age),top=e.y+e.h*.5-e.h*ratio,r=s.radius*.52;
    const sy=s.y-top,low=Math.max(0,sy-r),high=Math.min(e.h*ratio,sy+r);
    if(low>high)return false;
    // Test the center's nearest height and the silhouette's slope breaks.
    const probes=[low,clamp(sy,low,high),high];
    for(const [at] of CRYSTAL_SECTION)if(at*e.h>low&&at*e.h<high)probes.push(at*e.h);
    for(const y of probes){
      const shape=y/e.h;
      let right=1;
      while(right<CRYSTAL_SECTION.length-1&&CRYSTAL_SECTION[right][0]<shape)right++;
      const [a,l1,r1]=CRYSTAL_SECTION[right-1],[b,l2,r2]=CRYSTAL_SECTION[right];
      const q=clamp((shape-a)/(b-a),0,1);
      const left=e.x+e.w*(l1+(l2-l1)*q),edge=e.x+e.w*(r1+(r2-r1)*q);
      const dx=Math.max(left-s.x,0,s.x-edge);
      if(dx*dx+(sy-y)**2<=r*r)return true;
    }
    return false;
  }
  function crystalWallBroken(run,b) {
    const h=b.planetHazard,state=run.planetHazardState;
    if(run.worldId!==4||!state||!['crystalHeart','crystalWall'].includes(h?.kind))return;
    const heart=h.kind==='crystalHeart';
    if(!b.frozen&&!b.elementalSnow&&!b.elementalSnowflake&&!b.glitchNeutralized)
      emit(run,heart?'crystalHeartBreak':'crystalWallBreak',cx(b),cy(b),heart?.62:.33,{radius:b.w*(heart?.91:.50)});
    if(!heart||!Number.isFinite(h.link))return;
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
    run.planetHazardState={time:0,projectiles:[],effects:[],crustGrowth:new Map(),confused:false,dazeUntil:0,disorientation:0,weakened:false,lowGravity:false,gravityStrength:0,vortexStrength:0,vortexGraceUntil:0,gravityField:null};
    const c=run.cellSize;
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
    if(effects.length>20){
      const oldest=effects.findIndex(effect=>effect.kind!=='crustGrowth');
      if(oldest>=0)effects.splice(oldest,1);
    }
  }
  function contactGuardCue(run,x,y,radius){emit(run,'weakenResist',x,y,.27,{radius});}
  function crustHost(b){
    return !!(b&&!b.dead&&b.hp>0&&!b.unbreakable&&!b.hazard&&!b.planetHazard&&!b.special&&
      !b.flaskTier&&b.tier!=='ore'&&!b.frozenOre&&!b.sporePod&&!b.energyPocket&&
      !b.frozen&&!b.elementalSnow&&!b.elementalSnowflake&&!b.glitchNeutralized);
  }
  function crustCandidates(run,b){
    const hosts=[],state=run.planetHazardState;
    for(let depth=3;depth<=5;depth++){
      for(const tile of run.blocksByRow?.get(b.row+depth)||[]){
        const dx=tile.col-b.col;
        if(Math.abs(dx)>3||dx*dx+depth*depth>36||!crustHost(tile)||state.crustGrowth.has(tile))continue;
        hosts.push(tile);
      }
    }
    return hosts;
  }
  function queueCrust(run,b,target,{delay=0,kick=0,flight,offsetX=0,offsetY=0}={}){
    const state=run.planetHazardState;
    const span=target?.h ? .245 : .20;
    const duration=delay+flight+span;
    if(target)state.crustGrowth.set(target,{ready:state.time+duration});
    emit(run,'crustGrowth',target?cx(target):cx(b)+offsetX,target?cy(target):cy(b)+offsetY,duration,
      {fromX:cx(b),fromY:cy(b),delay,kick,flight,span,radius:b.w,variant:target?(target.row+target.col)%3:0,target});
  }
  function shatterCrust(run,b,hooks=run?.planetHazardServices||{}){
    const h=b?.planetHazard;
    if(run?.worldId!==4||!run.planetHazardState||off(run)||h?.kind!=='crust'||!awake(b))return;
    h.spent=true;
    emit(run,'crustFracture',cx(b),cy(b),.52,{radius:b.w*(h.offshoot?.57:1.04),large:!h.offshoot});
    if(h.offshoot)return;
    const rng=hooks.random??Math.random,count=3+Number(rng()<.5),c=run.cellSize;
    const hosts=crustCandidates(run,b).map(tile=>({tile,jitter:rng()*.95}));
    const targets=[];
    // Prefer a broad fan with real gaps, without pushing a shard onto ore
    // or stacking two on the same host just to reach the visual count.
    while(hosts.length&&targets.length<count){
      const score=({tile,jitter})=>jitter+(targets.length
        ? Math.min(...targets.map(p=>Math.hypot(tile.col-p.col,(tile.row-p.row)*.72)))*.90
        : Math.abs(tile.col-b.col)*.23);
      hosts.sort((a,b)=>score(b)-score(a));
      targets.push(hosts.shift().tile);
    }
    targets.sort((a,b)=>a.col-b.col||a.row-b.row);
    for(let i=0;i<count;i++){
      const target=targets[i],fan=(i/(count-1)-.5)*2;
      const delay=.013+Math.abs(fan)*.055+i*.012;
      const flight=target?.h
        ? .35+Math.hypot(target.col-b.col,target.row-b.row)*.037+(i%2)*.027
        : .43+i*.048;
      const bound=clamp(cx(b)+fan*c*(2.25+i*.12),run.gridOffsetX+c*.22,run.gridOffsetX+(run.columns-.22)*c);
      queueCrust(run,b,target,{delay,kick:fan*.76,flight,offsetX:bound-cx(b),
        offsetY:c*(3.25+(i%2)*.65)});
    }
    hooks.cue?.('crustFracture',cx(b),cy(b));
  }
  function jumpCrust(run,b,hooks){
    if(off(run)||!awake(b))return false;
    const hosts=crustCandidates(run,b);
    if(!hosts.length)return false;
    const target=hosts[Math.floor((hooks.random??Math.random)()*hosts.length)];
    const flight=.31+Math.hypot(target.col-b.col,target.row-b.row)*.035;
    shatterCrust(run,b,hooks);
    queueCrust(run,b,target,{flight});
    hooks.cue?.('crustFracture',cx(b),cy(b));
    return true;
  }
  function growCrust(run){
    const state=run.planetHazardState;
    for(const [b,{ready}] of state.crustGrowth){
      if(!crustHost(b)){state.crustGrowth.delete(b);continue;}
      if(state.time+1e-8<ready)continue;
      state.crustGrowth.delete(b);
      b.planetHazard={kind:'crust',offshoot:true,
        variant:(b.row+b.col)%3,phase:'idle',recoil:0,angle:0,visualAngle:0};
      run.planetHazards.push(b);
    }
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
    if(off(run)||!awake(block))return false;
    const h=block.planetHazard;
    if(h.kind==='mine'){armMine(run,block,hooks);return true;}
    if(h.kind==='vine'||h.kind==='crust'){
      h.recoil=1;
      const amount=h.kind==='vine'?CONFIG.vineDamage:h.offshoot?CONFIG.crystalSplinterDamage:CONFIG.crustDamage;
      const before=run.energy;
      hooks.hurt?.(cx(block),cy(block),amount,h.kind,collision);
      // A bounce or a burst shield can also report a handled collision.
      // Only a real loss of the slime's energy makes the hazard relocate.
      if(h.kind==='crust'&&run.worldId===4&&run.energy<before){
        if(h.offshoot&&jumpCrust(run,block,hooks))return false;
        emit(run,'crystalGraze',cx(block)+(collision?.nx||0)*block.w*.34,
          cy(block)+(collision?.ny??-1)*block.h*.41,.36,{radius:block.w*.48});
      }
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
      h.targetW=c*(h.kind==='eruption'?2.50:1.32);
      h.targetH=c*(h.kind==='eruption'?1.68:3.3);
      if(h.kind==='eruption'){
        // Lock below a quickly falling player instead of sending the attack
        // behind their camera. The marked footprint never tracks after lock.
        const look=s.x+clamp(s.vx*.26,-c*.75,c*.75);
        h.targetCol=clamp(Math.floor((look-left)/c),1,run.columns-2);
        h.targetX=left+(h.targetCol+.5)*c;
        const lead=clamp(s.vy*.47,-c*.25,c*2.7);
        const center=s.y+lead;
        // Don't hammer a player pinned on the solid barrier: the vent can
        // split ordinary rock, but cannot open an eruption through its wall.
        const pinned=nearby(run,s.y+c*.75,c*1.25).some(tile=>!tile.dead&&
          ['crystalWall','crystalHeart'].includes(tile.planetHazard?.kind)&&
          s.x>=tile.x&&s.x<tile.x+tile.w&&tile.y>=s.y-c*.10&&tile.y<s.y+c*1.35);
        if(pinned)return false;
        const estimatedFloor=center+h.targetH*.5;
        const rock=nearby(run,estimatedFloor,c*1.10)
          .filter(tile=>!tile.dead&&tile!==b&&h.targetX>=tile.x&&h.targetX<tile.x+tile.w&&tile.y>center+c*.36)
          .sort((a,b)=>Math.abs(a.y-estimatedFloor)-Math.abs(b.y-estimatedFloor))[0];
        const fallback=run.blockRowOrigin+Math.ceil((estimatedFloor-run.blockRowOrigin)/c)*c;
        h.targetFloor=Number.isFinite(rock?.y??fallback)?(rock?.y??fallback):estimatedFloor;
        h.targetY=h.targetFloor-h.targetH/2;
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
      emit(run,h.kind,tx,ty,h.kind==='eruption'?.77:.52,{w,h:hh});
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
    growCrust(run);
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
  const api=Object.freeze({CONFIG,BLOCK_HP,awake,virtual,init,update,refreshFields,fieldAt,plantMouth,spitLine,gasBubble,steer,resistContact,isWeakened,inLowGravity,contact,contactGuardCue,armMine,detonateMine,mineRing,pressGravity,CRYSTAL_SAFE_FADE,crystalGrowth,crystalWallBroken,eruptionMarker,breakCrust:shatterCrust,crustHost});
  if(typeof window!=='undefined')window.SlimePlanetHazards=api;
  if(typeof module!=='undefined')module.exports=api;
})();
