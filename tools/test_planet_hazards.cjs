const assert=require('node:assert/strict');
const H=require('../js/gameplay/planet-hazards.js'),Terrain=require('../js/generation/world1-descent.js'),E=require('../js/gameplay/anomaly-energy.js');
const C=H.CONFIG,rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const kinds={1:['vine','spitter','perfume'],3:['mine','turret','weaken'],5:['crust','eruption','crystalHeart']};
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
      assert.equal(plan.cells[entry.row][entry.col].planetHazard.kind,'crystalHeart');
      assert(!plan.cells.flat().some(b=>b.planetHazard?.kind==='crystalWall'),'Heart schedules obstacles in play, never walls on spawn');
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
    const plan=Terrain.build({worldId:5,planetInfluence:100,random:rng(seed)});
    const blocks=plan.cells.flat();
    const charge=box.window.SlimeEnergyPickups.build({world:{targetDepth:500},blocks,rowCount:plan.rows,
      tutorialRoute:plan.guideCols,worldId:5});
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

// One localized break blast, with exactly three downward sharp fragments.
{
  const bomb=block('crust',140,210),r=fixture([bomb],5),hits=[];
  const hooks={hurt:(x,y,n,kind)=>hits.push([n,kind]),random:()=>0};
  r.slime.x=175;r.slime.y=220;
  H.contact(r,bomb,{},hooks);assert.deepEqual(hits,[],'Only shattering causes the blast');
  H.breakCrust(r,bomb,hooks);H.breakCrust(r,bomb,hooks);
  assert.deepEqual(hits,[[15,'crust']]);assert.equal(r.planetHazardState.projectiles.length,3);
  assert(r.planetHazardState.projectiles.every(p=>p.kind==='skyShard'&&p.vy>0));
  assert.equal(H.BLOCK_HP.crust,1);
  assert.equal(r.planetHazardState.effects.filter(e=>e.kind==='crustFracture').length,1);
  const p=r.planetHazardState.projectiles[1];r.slime.x=p.x;r.slime.y=p.y+p.vy*.14;
  step(r,.21,hooks);assert(hits.some(e=>e[0]===5&&e[1]==='skyShard'));
  assert.equal(hits.filter(e=>e[1]==='crust').length,1);
}
// A full shaft and both walls still get three distinct landing spots and a
// lasting spike inside the host, with different scatter patterns.
{
  const signatures=new Set();
  for(let col=0;col<6;col++)for(let seed=1;seed<=20;seed++){
    const bomb=block('crust',col*70,210),rocks=[];
    for(let row=4;row<=7;row++)for(let j=0;j<6;j++)rocks.push(block(null,j*70,row*70));
    const r=fixture([bomb,...rocks],5),hits=[];
    r.slime.x=0;r.slime.y=-400;
    let rng=seed*310221;
    const hooks={random:()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296),hurt:(x,y,n,kind)=>hits.push([n,kind])};
    H.breakCrust(r,bomb,hooks);
    const trio=r.planetHazardState.projectiles;
    assert.equal(new Set(trio.map(p=>Math.floor(p.tx/70))).size,3);
    assert(trio.every(p=>p.tx>0&&p.tx<420&&p.ty>bomb.y+bomb.h));
    if(col===2)signatures.add(trio.map(p=>[Math.floor(p.tx/70),Math.round(p.ty/70)]).join('|'));
    const hosts=trio.map(p=>p.host);
    step(r,.84,hooks);
    assert.equal(trio.length,0);assert(hosts.every(b=>b.skyShardEmbed));
    step(r,2,hooks);
    assert(hosts.every(b=>b.skyShardEmbed));
    const host=hosts[1];r.slime.x=host.x+35;r.slime.y=host.y-10;
    H.contact(r,host,{},hooks);assert.deepEqual(hits,[[5,'skyShard']]);
    assert(rocks.every(b=>!b.dead&&b.hp===3));
    host.dead=true;H.blockBroken(r,host,hooks);
    assert(!host.skyShardEmbed&&trio.length===0);
    H.contact(r,host,{},hooks);assert.equal(hits.length,1);
    assert(hosts.filter(b=>b.skyShardEmbed).length===2);
    assert(r.planetHazardState.effects.some(e=>e.kind==='crystalEmbedBreak'));

  }
  assert(signatures.size>=8);
}
for(const [kind,id,fx] of [['perfume',1,'perfumeDeath'],['spitter',1,'spitterDeath'],['vine',1,'vineDeath'],
 ['turret',3,'machineDeath'],['weaken',3,'machineDeath'],['eruption',5,'crystalVentBreak']]){
  const tile=block(kind,140,210),r=fixture([tile],id),cues=[];
  tile.dead=true;
  const hooks={cue:k=>cues.push(k),hurt:()=>assert.fail('Break effects must not deal damage')};
  assert(H.blockBroken(r,tile,hooks)); step(r,.15,hooks);
  assert.deepEqual(cues,[fx]);
  assert.equal(r.planetHazardState.effects.some(e=>e.kind===fx),true);
  assert.equal(r.planetHazardState.confused,false);
  assert.equal(r.planetHazardState.projectiles.length,0);
}
assert.equal(Terrain.build({worldId:4,planetInfluence:100}).hazards.length,0);

for(const [offset,expected] of [[0,20],[65,10],[110,0]]){
 b=block('mine',140,140);const near=block(null,210,140),far=block(null,350,140);
 run=fixture([b,near,far],3);run.slime.x=175+offset;run.slime.y=175;
 step(run,2,{hurt:()=>assert.fail('Unarmed mine only reacts to touch')});
 const damaged=[],broken=[],cues=[];
 const hooks={hurt:(x,y,a)=>damaged.push(a),cue:id=>cues.push(id),breakRock:rock=>broken.push(rock),consumeMine:tile=>tile.dead=true};
 assert(H.contact(run,b,{nx:0,ny:-1},hooks));const fuse=b.planetHazard.armedAt;
 step(run,.5,hooks);assert(H.contact(run,b,{},hooks));assert.equal(b.planetHazard.armedAt,fuse);
 step(run,.49,hooks);assert(!b.dead);assert.deepEqual(damaged,[]);assert.deepEqual(cues,['mineArm']);
 step(run,.01,hooks);assert(b.dead);assert.deepEqual(damaged,expected?[expected]:[]);
 assert.deepEqual(cues,['mineArm','mineBlast']);assert.deepEqual(broken,[near]);assert(!H.detonateMine(run,b,{}));
}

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
const optical=block('turret',70,210),stopTile=block(null,210,210);
const controlled=fixture([optical,stopTile],3);
controlled.slime.x=295;controlled.slime.y=245;
const firedHits=[];
const fired={hurt:(x,y,d)=>firedHits.push(d)};
step(controlled,.40,fired);
assert.equal(optical.planetHazard.phase,'aim');
assert.equal(optical.planetHazard.beam.endX,420);
step(controlled,.34,fired);
const afterglow=controlled.planetHazardState.effects.find(e=>e.kind==='beam');
assert(afterglow&&afterglow.duration===C.beamVisualTime&&afterglow.endX===420);
assert.deepEqual(firedHits,[15],'Candy laser passes through intact rock');
assert.equal(stopTile.hp,3);
step(controlled,.30,fired);
assert.deepEqual(firedHits,[15],'Afterglow cannot deal repeat damage');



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

for(const col of [0,2,5]){
  const emitter=block('weaken',col*70,1400),tile=block(null,140,1260);
  const candy=fixture([emitter,tile],3),z=emitter.planetHazard.zone;
  const x=col*70+35,y=1435;
  assert.deepEqual(z,{x:x-280,y:y-280,w:560,h:560,radius:280,ellipse:true});
  for(const [dx,dy] of [[0,0],[280,0],[0,-280],[0,280],[-280,0],[104,-140]])
    assert.equal(H.fieldAt(candy,'weaken',x+dx,y+dy),emitter);
  for(const [dx,dy] of [[200,200],[281,0],[0,281],[-281,0],[0,-281]])
    assert.equal(H.fieldAt(candy,'weaken',x+dx,y+dy),null);
  candy.slime.x=x;candy.slime.y=y;
  for(const hp of [1,3,5]){
    const rock={...tile,hp};
    assert.equal(H.resistContact(candy,rock),true);
    assert.equal(rock.hp,hp);
    assert.equal(H.resistContact(candy,rock),false);
  }
  assert.equal(H.resistContact(candy,{...tile,special:'geyser'}),false);
  candy.slime.y=y+281;
  assert.equal(H.resistContact(candy,tile),false);
  candy.slime.y=y;emitter.dead=true;
  assert.equal(H.isWeakened(candy),false);
  assert.equal(H.resistContact(candy,tile),false);
}

b=block('eruption',70,210);run=fixture([b]);run.slime.x=250;run.slime.y=245;
step(run,.68,{hurt:()=>assert.fail('No hits while telegraphed')});assert.equal(b.planetHazard.phase,'aim');
const t=b.planetHazard;run.slime.x=t.targetX;run.slime.y=t.targetY+24;hits=[];
step(run,.50,{hurt:(x,y,a,k)=>hits.push(k)});assert.deepEqual(hits,['eruption']);
assert(run.planetHazardState.effects.some(e=>e.kind==='eruption'&&e.w===140));

// Magma: no terrain HP change on thorn contact. Warning remains fixed after
// steering away; decorative afterglow has no hitbox. The heart only drops its own wall.
{
  const vent=block('eruption',140,350);
  const r=fixture([vent],5);
  r.slime.x=206;r.slime.y=300;
  step(r,.32);assert.equal(vent.planetHazard.phase,'aim');
  const h=vent.planetHazard,locked=[h.targetX,h.targetY];
  r.slime.x=419;r.slime.y=264;
  step(r,.64,{hurt:()=>assert.fail('Escaping the marked footprint received damage')});
  assert.deepEqual([h.targetX,h.targetY],locked);
  const shot=r.planetHazardState.effects.find(e=>e.kind==='eruption');
  assert(shot&&!shot.hit);
  step(r,.36);assert(shot.age>H.CRYSTAL_SAFE_FADE&&shot.age<shot.duration);
  r.slime.x=shot.x;r.slime.y=shot.y;
  step(r,.11,{hurt:()=>assert.fail('Fading decoration still hurt')});

  for(const [x,left] of [[3,0],[415,280]]){
    const vent=block('eruption',140,350), r3=fixture([vent],5);
    r3.slime.x=x;r3.slime.y=300;
    step(r3,.05);
    const h=vent.planetHazard, mark=H.eruptionMarker(r3,h);
    assert.equal(h.phase,'aim');
    assert.equal(mark.x,left);assert.equal(mark.w,140);assert.equal(mark.h,140);
    assert.equal(mark.y%70,0);
    assert.equal(h.targetX,mark.x+mark.w/2);
    assert.equal(h.targetY+h.targetH/2,mark.y+mark.h);
    assert(h.targetW<=mark.w&&h.targetH<=mark.h);
    r3.slime.x=420-x;step(r3,.55);
    assert.deepEqual(H.eruptionMarker(r3,h),mark);
    step(r3,.30);
    const launched=r3.planetHazardState.effects.find(e=>e.kind==='eruption');
    assert(launched);assert.equal(launched.x,h.targetX);assert.equal(launched.y+launched.h/2,mark.y+mark.h);
  }

  // The heart must periodically recalculate while the player descends,
  // but must not revive destroyed rock or issue a cast outside its sphere.
  const heart=block('crystalHeart',210,350,{row:5,col:3,planetHazard:{kind:'crystalHeart',link:5}});
  const blocks=Array.from({length:18},(_,row)=>Array.from({length:6},(_,col)=>
    row===5&&col===3?heart:block(null,col*70,row*70,{row,col}))).flat();
  const r2=fixture(blocks,5);
  r2.rowCount=18;
  r2.blocksByRow=new Map(Array.from({length:18},(_,row)=>[row,blocks.slice(row*6,row*6+6)]));
  const hooks={random:()=>0,crumbleCrystal:tile=>{tile.dead=true;}};
  r2.slime.x=heart.x+35;r2.slime.y=heart.y+35-8*70-.01;
  step(r2,.23,hooks);
  assert.equal(r2.planetHazardState.crystallizing.size,0,'Just beyond the eight-tile circle there is no cast');
  r2.slime.x=100;r2.slime.y=410;
  step(r2,.5,hooks);
  const first=[...r2.planetHazardState.crystallizing.keys()];
  assert(first.length>1&&first.every(tile=>tile.y+35>r2.slime.y&&!tile.planetHazard&&tile.hp===3));
  assert(first.every(tile=>Math.hypot(tile.x-heart.x,tile.y-heart.y)<=8*70));
  first[0].dead=true;step(r2,.85,hooks);
  assert(!first[0].planetHazard&&first[0].dead);
  const live=first.filter(b=>b.planetHazard?.kind==='crystalWall');
  assert(live.length>0&&live.every(t=>t.hp===6));
  r2.slime.x=175;r2.slime.y=485;step(r2,1.05,hooks);
  const second=[...r2.planetHazardState.crystallizing.keys()];
  assert(second.length>0&&second.every(b=>!first.includes(b)));
  assert.equal(r2.planetHazardState.skyHeartGroups.get(5).turn,2);
  heart.dead=true;H.crystalWallBroken(r2,heart);
  assert.equal(r2.planetHazardState.crystallizing.size,0);
  step(r2,1,hooks);
  assert(live.every(b=>b.dead)&&second.every(b=>!b.planetHazard));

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
console.log('1200 active layouts, 300 clear + 300 replay layouts; all four kits, exact damage, beam cadence, field edges, six-HP monoliths, timing and vortex escape passed.');
