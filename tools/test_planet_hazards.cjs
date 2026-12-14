const assert=require('node:assert/strict');
const H=require('../js/gameplay/planet-hazards.js'),Terrain=require('../js/generation/world1-descent.js'),E=require('../js/gameplay/anomaly-energy.js');
const C=H.CONFIG,rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const kinds={1:['vine','spitter','perfume'],3:['mine','turret','weaken'],4:['crust','eruption','crystalHeart'],5:['vortex','gravPulse','lowGravity']};
for(const [id,expected] of Object.entries(kinds))for(let seed=1;seed<=75;seed++){
  const baseline=Terrain.build({worldId:+id,planetInfluence:0,random:rng(seed)});
  assert.equal(baseline.hazards.length,0);
  const replay=Terrain.build({worldId:+id,planetInfluence:0,replayHazards:true,random:rng(seed)});
  assert.equal(replay.hazards.length,4);
  assert.deepEqual([...new Set(replay.hazards.map(h=>h.kind))].sort(),expected.slice().sort());
  assert.equal(Terrain.build({worldId:6,planetInfluence:0,replayHazards:true,random:rng(seed)}).hazards.length,0);
  for(const [influence,count] of [[100,10],[75,8],[50,6],[25,4]]){
    const plan=Terrain.build({worldId:+id,planetInfluence:influence,random:rng(seed)});
    assert.equal(plan.hazards.length,count);
    assert.deepEqual([...new Set(plan.hazards.map(h=>h.kind))].sort(),expected.slice().sort());
    assert.deepEqual(plan.cells.flat().map(b=>b.tier),baseline.cells.flat().map(b=>b.tier),'Every kit leaves underlying tiers unchanged');
    assert(plan.rewardBudgets.every((n,i)=>n>=50+i*20),'Vein generation remains active');
    if(+id===1){
      assert.deepEqual(plan.cells.flat().map(b=>b.dead),baseline.cells.flat().map(b=>b.dead),'No air is carved for flora');
      assert.equal(plan.cells.flat().filter(b=>b.planetHazard?.cellPlant).length,count,'Exactly one tile per hazard');
      assert(plan.hazards.every(e=>{const b=plan.cells[e.row][e.col];return b.planetHazard.cellPlant&&b.hazard&&!b.dead;}));
    }
    for(const entry of plan.hazards)if(entry.kind==='crystalHeart'){
      const wall=plan.cells.slice(entry.row-1,entry.row+2).flat().filter(x=>x.planetHazard?.link===entry.row);
      assert.equal(wall.length,18);
      assert.equal(wall.filter(b=>b.planetHazard.aboveHeart).length,1);
      assert.equal(plan.cells[entry.row][entry.col].planetHazard.kind,'crystalHeart');
      assert(wall.every(b=>!b.hazard),'Monoliths use full terrain collision');assert.equal(wall.filter(b=>b.planetHazard.kind==='crystalHeart').length,1);
      assert(wall.every(b=>H.BLOCK_HP[b.planetHazard.kind]===5&&!b.flaskTier&&!b.dead));
    }
  }
}
// Pickup pockets are carved after terrain planning: never let one hollow out
// ordinary-collision crystal masonry or replace the buried heart.
{
  const fs=require('node:fs'),vm=require('node:vm');
  const box={window:{},Image:class {}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/gameplay/energy-pickups.js'),'utf8'),box);
  for(let seed=1;seed<=75;seed++){
    const plan=Terrain.build({worldId:4,planetInfluence:100,random:rng(seed)});
    const blocks=plan.cells.flat();
    const charge=box.window.SlimeEnergyPickups.build({world:{targetDepth:500},blocks,rowCount:plan.rows,
      tutorialRoute:plan.guideCols,worldId:4});
    assert.equal(charge.length,3);
    assert(blocks.filter(b=>['crust','crystalHeart','crystalWall'].includes(b.planetHazard?.kind)).every(b=>!b.dead&&!b.energyPocket));
  }
}
const block=(kind,x,y,extra={})=>({x,y,w:70,h:70,hp:3,maxHp:3,dead:false,planetHazard:kind?{kind}:undefined,...extra});
function fixture(blocks,worldId=1){
  const run={worldId,blocks,columns:6,gridOffsetX:0,blockRowOrigin:0,cameraY:0,cellSize:70,slime:{x:150,y:250,radius:20,vx:0,vy:0}};
  H.init(run);E.init(run);return run;
}
function step(run,duration,hooks={},step=.01){
  const frames=Math.round(duration/step);
  for(let i=0;i<frames;i++)H.update(run,step,hooks);
}
let b=block('vine',70,210),run=fixture([b]),hits=[];
H.contact(run,b,{nx:0,ny:-1},{hurt:(x,y,amount)=>hits.push(amount)});
assert.deepEqual(hits,[10]);assert.equal(b.hp,3);
b.dead=true;H.contact(run,b,{}, {hurt:()=>assert.fail('Destroyed vine remains active')});
assert.equal(E.hazard(run,1000,10),10);
assert.equal(E.hazard(run,1100,20),0);
assert.equal(E.hazard(run,1800,20),20);
assert.equal(run.energy,70);assert.equal(run.energyStats.hazardSpent,30);

// A large crystal only scatters when broken; count and occupied/ore
// filtering are independent of whether the slime got hurt at the source.
for(const [pick,expected] of [[.23,4],[.88,3]]){
  const rock=(row,col,kind)=>block(kind,col*70,row*70,{row,col});
  const parent=rock(3,2,'crust'),left=rock(6,0),center=rock(7,2),right=rock(8,4),
    close=rock(5,2),ore=rock(7,1),wall=rock(7,3,'crystalWall'),air=rock(6,1),tooFar=rock(9,2);
  air.dead=true;ore.flaskTier=2;
  const r=fixture([parent,left,center,right,close,ore,wall,air,tooFar],4);
  r.blocksByRow=new Map([[5,[close]],[6,[left,air]],[7,[ore,center,wall]],[8,[right]],[9,[tooFar]]]);
  const receipts=[];
  const hurt=(_x,_y,n)=>{r.energy-=n;receipts.push(n);};
  H.contact(r,parent,{}, {hurt,random:()=>pick});
  assert.deepEqual(receipts,[15]);assert(H.awake(parent)&&!r.planetHazardState.crustGrowth.size);
  H.breakCrust(r,parent,{random:()=>pick});
  H.breakCrust(r,parent,{random:()=>pick});
  const effects=r.planetHazardState.effects.filter(e=>e.kind==='crustGrowth');
  assert.equal(effects.length,expected);
  assert.deepEqual(new Set(r.planetHazardState.crustGrowth.keys()),new Set([left,center,right]));
  assert(!H.awake(parent)&&!parent.dead&&parent.hp===3);
  step(r,.48);assert(!H.awake(left)&&!H.awake(center)&&!H.awake(right));
  step(r,.51);
  assert([left,center,right].every(t=>H.awake(t)&&t.planetHazard.offshoot&&t.hp===3));
  assert(!air.planetHazard&&!ore.planetHazard&&!tooFar.planetHazard&&!close.planetHazard);
  tooFar.dead=true;
  H.contact(r,left,{}, {hurt,random:()=>0});
  assert.deepEqual(receipts,[15,8]);
  assert(!r.planetHazardState.crustGrowth.size&&H.awake(left),'No destination means no jump');
  H.breakCrust(r,left);
  assert(!H.awake(left)&&!r.planetHazardState.crustGrowth.size,'Small shards do not multiply when broken');
}
{
  const a=block('crust',140,210,{row:3,col:2}),b=block(null,140,490,{row:7,col:2}),c=block(null,210,770,{row:11,col:3});
  const r=fixture([a,b,c],4);r.blocksByRow=new Map([[7,[b]],[11,[c]]]);
  const hooks={hurt:(_x,_y,n)=>{r.energy-=n;},random:()=>0};
  H.breakCrust(r,a,hooks);step(r,1);assert(H.awake(b));
  H.contact(r,b,{}, {hurt:()=>true});assert(H.awake(b)&&!r.planetHazardState.crustGrowth.size);
  H.contact(r,b,{},hooks);assert(!H.awake(b)&&r.planetHazardState.crustGrowth.has(c));
  c.dead=true;step(r,.9);assert(!H.awake(c)&&!r.planetHazardState.crustGrowth.size);
}

b=block('mine',140,140);const near=block(null,210,140),far=block(null,350,140);
run=fixture([b,near,far]);run.slime.x=175;run.slime.y=90;
step(run,4,{hurt:()=>assert.fail('proximity damage')});assert(!b.dead);assert.equal(run.planetHazardState.effects.length,0);
hits=[];const broken=[];
assert(H.detonateMine(run,b,{hurt:(x,y,a)=>hits.push(a),breakRock:rock=>broken.push(rock)}));
assert.deepEqual(hits,[20]);assert.deepEqual(broken,[near]);assert(!H.detonateMine(run,b,{}));
assert.equal(run.planetHazardState.effects[0].kind,'mineBlast');

b=block('turret',70,210);run=fixture([b]);const fireTimes=[];
run.slime.x=295;run.slime.y=245;
step(run,.5,{hurt:()=>assert.fail('Damage before beam')});
assert.equal(b.planetHazard.phase,'aim');assert(b.planetHazard.beam.endX>290);
step(run,4.3,{hurt:(x,y,a,k)=>{assert.equal(a,15);assert.equal(k,'beam');fireTimes.push(run.planetHazardState.time);}});
assert.equal(fireTimes.length,3);assert(fireTimes.slice(1).every((t,i)=>Math.abs(t-fireTimes[i]-2)<.011));
run.paused=true;const stopped=run.planetHazardState.time;step(run,.3);assert.equal(run.planetHazardState.time,stopped);
// Visual front traverses the locked ray once, and the light retreats
// without extending or dealing additional damage during the afterglow.
const vm=require('node:vm'),fs=require('node:fs');
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../js/rendering/candy-tech.js'),'utf8'),sandbox);
const span=sandbox.window.SlimeCandyTech.beamSpan;
for(const length of [14,100,440]){
  const port=Math.min(length*.6,26);
  assert(span(length,port,0,false).front<length);
  assert.equal(span(length,port,.17,false).front,length);
  assert.equal(span(length,port,.50,false).start,port);
  assert(span(length,port,.82,false).start>port);
  assert.equal(span(length,port,1,false).alpha,0);
  assert.equal(span(length,port,.02,true).front,length);
}
const optical=block('turret',70,210),stopTile=block(null,350,210);
const controlled=fixture([optical,stopTile],3);
controlled.slime.x=295;controlled.slime.y=245;
const firedHits=[];
const fired={hurt:(x,y,d)=>firedHits.push(d)};
step(controlled,.40,fired);
assert.equal(optical.planetHazard.phase,'aim');
assert.equal(optical.planetHazard.beam.endX,stopTile.x);
controlled.slime.y=190;
step(controlled,.34,fired);
const afterglow=controlled.planetHazardState.effects.find(e=>e.kind==='beam');
assert(afterglow&&afterglow.duration===C.beamVisualTime&&afterglow.endX===stopTile.x);
controlled.slime.y=245;
step(controlled,.30,fired);
assert.deepEqual(firedHits,[],'Walking into the fading light does not hurt');


b=block('spitter',70,210);run=fixture([b]);run.slime.x=275;run.slime.y=245;hits=[];
step(run,.6);assert.equal(run.planetHazardState.projectiles.length,1);
step(run,.9,{hurt:(x,y,a,k)=>hits.push(k)});assert.deepEqual(hits,['seed']);

b=block('perfume',70,210);run=fixture([b]);run.slime.x=105;run.slime.y=245;step(run,.2);
assert(run.planetHazardState.confused&&run.planetHazardState.disorientation>.65);
assert.equal(H.steer(run,{x:1,y:0}).x,-1);
run.slime.x=412;assert.equal(H.steer(run,{x:1,y:0}).x,1);
b.dead=true;run.slime.x=105;step(run,.3);assert(!run.planetHazardState.confused);

// One chance per bubble. Contact consumes it and starts an exact 3 s
// timer. Empty space and the old rectangular footprint cannot apply gas.
const arm=(run,b)=>{b.planetHazard.bubbleAt=run.planetHazardState.time-1;return H.gasBubble(run,b);};
for(const [col,direction] of [[0,1],[2,-1],[5,-1]]){
  b=block('perfume',col*70,490,{planetHazard:{kind:'perfume',direction,cellPlant:true}});
  const neighbors=[0,2,5].filter(i=>i!==col).map(i=>block(null,i*70,b.y));
  run=fixture([b,...neighbors]);
  const z=b.planetHazard.zone;
  assert(z.gas&&z.ellipse&&z.x>=0&&z.x+z.w<=420&&z.w<140&&z.h<140);
  assert.equal(H.fieldAt(run,'perfume',z.x+z.w*.5,z.y+z.h*.5),null,'No hidden trap before emission');
  const q=arm(run,b),later=H.gasBubble(run,b,run.planetHazardState.time+.76);
  assert.equal(q.x,70*Math.min(5,Math.max(1,col+Number(direction===1))));
  assert.equal(q.y,b.y);assert.equal(q.x,later.x);assert.equal(q.y,later.y);
  assert.equal(H.fieldAt(run,'perfume',q.x,q.y),b);
  assert.equal(H.fieldAt(run,'perfume',q.x-q.radius-30,q.y),null);
  run.slime.x=q.x;run.slime.y=q.y;
  assert.equal(H.steer(run,{x:1,y:0}).x,-1);
  assert.equal(H.gasBubble(run,b),null,'The hit consumes the same bubble that was visible');
  assert.equal(run.planetHazardState.effects.filter(e=>e.kind==='gasPop').length,1);
  assert(neighbors.every(t=>!t.dead&&t.hp===3));
  assert.equal(run.energy,100);assert(run.slime.vy<0&&run.slime.vy> -50);
  const popVy=run.slime.vy,gasCues=[];
  step(run,.01,{cue:(id)=>gasCues.push(id)});
  assert.deepEqual(gasCues,['gasPop']);assert.equal(run.slime.vy,popVy);
  step(run,.01,{cue:(id)=>gasCues.push(id)});
  assert.deepEqual(gasCues,['gasPop']);
  assert.equal(H.steer(run,{x:1,y:0}).x,-1);
  assert.equal(run.planetHazardState.effects.filter(e=>e.kind==='gasPop').length,1,'No repeated pop');
  step(run,2.97);assert(run.planetHazardState.confused);
  assert.equal(H.steer(run,{x:1,y:0}).x,-1);
  run.paused=true;step(run,.5);assert.equal(H.steer(run,{x:1,y:0}).x,1);run.paused=false;
  step(run,.01);assert(!run.planetHazardState.confused);
  assert.equal(H.steer(run,{x:1,y:0}).x,1);
  step(run,.92);assert(H.gasBubble(run,b)?.progress<.47,'Refill starts small at the plant');
}
const offsetVent=block('perfume',140,285+490,{row:7,col:2,planetHazard:{kind:'perfume',direction:1,cellPlant:true}});
const offsetRun=fixture([offsetVent]);delete offsetRun.blockRowOrigin;H.init(offsetRun);
const offsetCloud=arm(offsetRun,offsetVent);
assert.equal(offsetCloud.x,210);assert.equal(offsetCloud.y,775,'Initialization before row indexing uses the actual grid origin');
const firstVent=block('perfume',0,490,{planetHazard:{kind:'perfume',cellPlant:true}});
const secondVent=block('perfume',350,700,{planetHazard:{kind:'perfume',cellPlant:true}});
run=fixture([firstVent,secondVent]);
const firstCloud=arm(run,firstVent),secondCloud=arm(run,secondVent);
assert.equal(H.fieldAt(run,'perfume',firstCloud.x,firstCloud.y),firstVent);
firstVent.dead=true;
assert.equal(H.fieldAt(run,'perfume',firstCloud.x,firstCloud.y),null);
assert.equal(H.fieldAt(run,'perfume',secondCloud.x,secondCloud.y),secondVent);
step(run,.04);
const firstDissolve=firstVent.planetHazard.fogDissolveAt;
assert(firstDissolve>0);
assert.equal(secondVent.planetHazard.fogDissolveAt,undefined);
secondVent.dead=true;
step(run,.10);
assert.equal(firstVent.planetHazard.fogDissolveAt,firstDissolve);
assert(secondVent.planetHazard.fogDissolveAt>firstDissolve);
assert.equal(run.planetHazardState.confused,false);
b=block('spitter',140,210,{planetHazard:{kind:'spitter',direction:1,cellPlant:true}});
run=fixture([b]);const cellSpit=b.planetHazard,shots=[],aimEvents=[];
const cues={cue(kind){
  if(kind==='saliva'){
    const p=run.planetHazardState.projectiles.at(-1),o=H.plantMouth(b,cellSpit.angle);
    assert.equal(p.x,o.x);assert.equal(p.y,o.y);assert.equal(p.kind,'saliva');
    assert(Math.abs(Math.hypot(p.vx,p.vy)-70*C.spitSpeed)<1e-8);
    assert(C.spitSpeed<4.65&&C.spitPeriod>2);
    const line=H.spitLine(run,b);assert(line&&line.x===p.x&&line.y===p.y);
    assert(Math.abs((line.endX-p.x)*p.vy-(line.endY-p.y)*p.vx)<1e-7);
    assert(p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h);
    assert(Math.abs(Math.atan2(p.vy,p.vx)-cellSpit.angle)<1e-8);
    assert.equal(cellSpit.recoilAngle,cellSpit.angle,'The rendered recoil keeps the actual shot direction');
    shots.push({t:run.planetHazardState.time,angle:cellSpit.angle});
  }
}};
run.slime.x=300;run.slime.y=234;
step(run,.12,cues);assert.equal(cellSpit.phase,'track');const aimingFrom=cellSpit.visualAngle;
run.slime.y=191;step(run,.30,cues);assert(cellSpit.visualAngle<aimingFrom-.14);
step(run,.06,cues);assert.equal(cellSpit.phase,'aim');const locked=cellSpit.angle;
run.slime.y=310;step(run,.42,cues);assert.equal(cellSpit.angle,locked);assert.equal(shots.length,0);
step(run,4.75,cues);assert.equal(shots.length,3);assert.equal(shots[0].angle,locked);
assert(shots.slice(1).every((p,i)=>Math.abs(p.t-shots[i].t-C.spitPeriod)<.011));
assert(shots[1].angle>locked+.3);
const obstruction=block(null,210,210),secondRock=block(null,280,210);
run=fixture([b,obstruction,secondRock]);run.slime.x=390;run.slime.y=239;
const throughHits=[],throughHooks={hurt:(x,y,amount,kind)=>throughHits.push([amount,kind])};
step(run,1.22,throughHooks);
const throughShot=run.planetHazardState.projectiles.find(p=>p.kind==='saliva');
assert(throughShot&&throughShot.x>obstruction.x&&throughShot.x<secondRock.x,'Still flying inside solid rock');
assert.deepEqual(throughHits,[]);
step(run,.70,throughHooks);
assert.deepEqual(throughHits,[[12,'saliva']]);
assert.deepEqual([obstruction,secondRock].map(tile=>[tile.hp,tile.dead]),[[3,false],[3,false]]);
assert.equal(run.planetHazardState.projectiles.length,0);
run=fixture([b,obstruction],3);run.slime.x=294;run.slime.y=239;
step(run,1.34,{hurt:()=>assert.fail('Saliva crossed rock outside Slime World')});
assert(run.planetHazardState.effects.some(e=>e.kind==='salivaImpact'&&e.surface));
const legacySpitter=block('spitter',140,210);
run=fixture([legacySpitter,obstruction]);run.slime.x=294;run.slime.y=239;
step(run,1.40,{hurt:()=>assert.fail('Legacy seed crossed rock')});
assert.equal(run.planetHazardState.projectiles.length,0);

// Open flight must do real damage exactly once, with a muzzle cue separate
// from wall splats and the visual at the slime contact.
run=fixture([b]);run.slime.x=300;run.slime.y=239;const direct=[];
step(run,1.08,{hurt:(x,y,d,kind)=>direct.push([d,kind])});
assert(run.planetHazardState.effects.some(e=>e.kind==='salivaMuzzle'));
step(run,.31,{hurt:(x,y,d,kind)=>direct.push([d,kind])});
assert.deepEqual(direct,[[12,'saliva']]);
assert(run.planetHazardState.effects.some(e=>e.kind==='salivaImpact'&&!e.surface));
step(run,.55,{hurt:()=>assert.fail('Impact overlay caused repeat damage')});
assert(!run.planetHazardState.effects.some(e=>e.kind==='salivaImpact'));

b=block('weaken',70,210);run=fixture([b]);run.slime.x=105;run.slime.y=245;
const ordinary=block(null,140,210);
assert.equal(H.weakenedDamage(run,ordinary,1),0);
assert.equal(H.weakenedDamage(run,ordinary,1),1);
assert.equal(H.weakenedDamage(run,ordinary,3),2);
const second=block(null,210,210);
assert.equal(H.weakenedDamage(run,second,3),2);
assert.equal(H.weakenedDamage(run,second,1),1);
assert.equal(H.weakenedDamage(run,b,2),1);
run.slime.x=405;assert.equal(H.weakenedDamage(run,ordinary,3),3);
// Candy's projector uses a shaft-wide 13-row footprint and only changes
// mining while the player is inside the same rectangle the renderer draws.
for(const col of [0,2,5]){
  const emitter=block('weaken',col*70,1400),tile=block(null,140,1260);
  const candy=fixture([emitter,tile],3),z=emitter.planetHazard.zone;
  assert.deepEqual(z,{x:0,y:980,w:420,h:910});
  for(let col=0;col<6;col++)for(let row=0;row<13;row++)
    assert.equal(H.fieldAt(candy,'weaken',(col+.5)*70,z.y+(row+.5)*70),emitter);
  for(const [x,y] of [[15,z.y-.01],[25,z.y+z.h+.01],[-.01,1400],[420.01,1400]])
    assert.equal(H.fieldAt(candy,'weaken',x,y),null);
  candy.slime.x=370;candy.slime.y=z.y+1;
  assert.equal(H.weakenedDamage(candy,tile,1),0);
  assert.equal(H.weakenedDamage(candy,tile,1),1);
  candy.slime.y=z.y+z.h+1;
  assert.equal(H.weakenedDamage(candy,tile,1),1);
  candy.slime.y=z.y+1;emitter.dead=true;
  assert.equal(H.isWeakened(candy),false);
}
const wideEmitter=block('weaken',560,1400);
const wide=fixture([wideEmitter],3);wide.columns=18;H.init(wide);
assert.equal(wideEmitter.planetHazard.zone.x,140);
assert.equal(wideEmitter.planetHazard.zone.w,13*70);


b=block('eruption',70,210);run=fixture([b]);run.slime.x=250;run.slime.y=245;
step(run,.68,{hurt:()=>assert.fail('No hits while telegraphed')});assert.equal(b.planetHazard.phase,'aim');
const t=b.planetHazard;run.slime.x=t.targetX;run.slime.y=t.targetY+24;hits=[];
step(run,.50,{hurt:(x,y,a,k)=>hits.push(k)});assert.deepEqual(hits,['eruption']);
assert(run.planetHazardState.effects.some(e=>e.kind==='eruption'&&e.w>140));

// Magma: no terrain HP change on thorn contact. Warning remains fixed after
// steering away; decorative afterglow has no hitbox. The heart only drops its own wall.
{
  const covered=block('crust',70,210), vent=block('eruption',140,350);
  const r=fixture([covered,vent],4), hits=[];
  H.contact(r,covered,{nx:0,ny:-1},{hurt:(x,y,amount)=>{hits.push(amount);E.hazard(r,1000,amount);}});
  assert.deepEqual(hits,[15]);assert.equal(covered.hp,3);
  assert(r.planetHazardState.effects.some(e=>e.kind==='crystalGraze'));
  r.slime.x=206;r.slime.y=300;
  step(r,.32);assert.equal(vent.planetHazard.phase,'aim');
  const h=vent.planetHazard,locked=[h.targetX,h.targetY];
  r.slime.x=419;r.slime.y=264;
  step(r,.56,{hurt:()=>assert.fail('Escaping the marked footprint received damage')});
  assert.deepEqual([h.targetX,h.targetY],locked);
  const shot=r.planetHazardState.effects.find(e=>e.kind==='eruption');
  assert(shot&&!shot.hit);
  step(r,.36);assert(shot.age>H.CRYSTAL_SAFE_FADE&&shot.age<shot.duration);
  r.slime.x=shot.x;r.slime.y=shot.y;
  step(r,.11,{hurt:()=>assert.fail('Fading decoration still hurt')});

  for(const [x,left] of [[3,0],[415,210]]){
    const vent=block('eruption',140,350), r3=fixture([vent],4);
    r3.slime.x=x;r3.slime.y=300;
    step(r3,.05);
    const h=vent.planetHazard, mark=H.eruptionMarker(r3,h);
    assert.equal(h.phase,'aim');
    assert.equal(mark.x,left);assert.equal(mark.w,210);assert.equal(mark.h,140);
    assert.equal(mark.y%70,0);
    assert.equal(h.targetX,mark.x+mark.w/2);
    assert.equal(h.targetY+h.targetH/2,mark.y+mark.h);
    assert(h.targetW<=mark.w&&h.targetH<=mark.h);
    r3.slime.x=420-x;step(r3,.55);
    assert.deepEqual(H.eruptionMarker(r3,h),mark);
    step(r3,.18);
    const launched=r3.planetHazardState.effects.find(e=>e.kind==='eruption');
    assert(launched);assert.equal(launched.x,h.targetX);assert.equal(launched.y+launched.h/2,mark.y+mark.h);
  }

  const row=2, tiles=Array.from({length:18},(_,i)=>{
    const col=i%6,layer=Math.floor(i/6)-1;
    const kind=layer===0&&col===3?'crystalHeart':'crystalWall';
    return block(kind,70*col,210+70*layer,{row:row+layer,col,hp:5,maxHp:5,planetHazard:{kind,link:row,layer}});
  });
  const heart=tiles[9],other=block('crystalWall',70,490,{row:6,col:1,planetHazard:{kind:'crystalWall',link:6}});
  const r2=fixture([...tiles,other],4);
  r2.blocksByRow=new Map([[row,tiles.slice(6,12)],[6,[other]]]);
  heart.dead=true;H.crystalWallBroken(r2,heart);const fallen=[];
  const hooks={crumbleCrystal:tile=>{tile.dead=true;fallen.push([tile.row,tile.col]);}};
  assert(tiles.filter(t=>!t.dead).every(t=>t.hp===5));
  step(r2,.17,hooks);assert.deepEqual(fallen,[]);
  step(r2,.03,hooks);assert.deepEqual(fallen,[[1,3],[3,3]]);
  step(r2,.03,hooks);assert.deepEqual(fallen.slice(-2),[[2,2],[2,4]]);
  step(r2,.44,hooks);assert.equal(fallen.length,17);assert(tiles.every(t=>t.dead));assert.equal(other.dead,false);

}

b=block('vortex',140,210,{dead:true});run=fixture([b]);run.slime.x=90;run.slime.y=235;hits=[];
H.pressGravity(run,.10,{hurt:(x,y,a)=>hits.push(a)});
assert(run.slime.vx>0);assert.deepEqual(hits,[]);
run.slime.x=175;run.slime.y=241;
H.pressGravity(run,.03,{hurt:(x,y,a)=>hits.push(a)});
assert(run.slime.vy<=-385);assert.deepEqual(hits,[12]);
H.pressGravity(run,.03,{hurt:(x,y,a)=>hits.push(a)});assert.deepEqual(hits,[12]);

b=block('lowGravity',140,210,{dead:true});run=fixture([b]);assert(H.inLowGravity(run));assert(C.lowGravity<.35&&C.lowSpeed<.55);
run.slime.x=415;assert(!H.inLowGravity(run));
b=block('gravPulse',70,210);run=fixture([b]);run.slime.x=250;run.slime.y=245;hits=[];
step(run,.65);assert.equal(b.planetHazard.phase,'aim');run.slime.x=b.planetHazard.targetX;run.slime.y=b.planetHazard.targetY;
step(run,.40,{hurt:(x,y,a,k)=>hits.push(k)});assert.deepEqual(hits,['gravPulse']);assert(run.slime.vy>300);
console.log('1200 active layouts, 300 clear + 300 replay layouts; all four kits, exact damage, beam cadence, field edges, five-HP walls, timing and vortex escape passed.');
