const assert=require('node:assert/strict');
const H=require('../js/gameplay/planet-hazards.js'),Terrain=require('../js/generation/world1-descent.js'),E=require('../js/gameplay/anomaly-energy.js');
const C=H.CONFIG,rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const kinds={1:['vine','spitter','perfume'],3:['mine','turret','weaken'],4:['crust','eruption','crystalHeart'],5:['vortex','gravPulse','lowGravity']};
for(const [id,expected] of Object.entries(kinds))for(let seed=1;seed<=75;seed++){
  const baseline=Terrain.build({worldId:+id,planetInfluence:0,random:rng(seed)});
  assert.equal(baseline.hazards.length,0);
  for(const [influence,count] of [[100,10],[75,8],[50,6],[25,4]]){
    const plan=Terrain.build({worldId:+id,planetInfluence:influence,random:rng(seed)});
    assert.equal(plan.hazards.length,count);
    assert.deepEqual([...new Set(plan.hazards.map(h=>h.kind))].sort(),expected.slice().sort());
    assert.deepEqual(plan.cells.flat().map(b=>b.tier),baseline.cells.flat().map(b=>b.tier),'Every kit leaves underlying tiers unchanged');
    assert(plan.rewardBudgets.every((n,i)=>n>=50+i*20),'Vein generation remains active');
    if(+id===1)for(const e of plan.hazards.filter(h=>['spitter','perfume'].includes(h.kind))){
      const root=plan.cells[e.row][e.col];
      assert(root.planetHazard.wallPlant&&!root.dead,'Flora rooted in a solid tile');
      assert(plan.cells[e.row][e.col+root.planetHazard.direction].dead,'Flora faces an actual open cavity');
      assert(!plan.cells[e.row+1][e.col].dead,'Wall foliage leaves the supporting ledge intact');
    }
    for(const entry of plan.hazards)if(entry.kind==='crystalHeart'){
      const wall=plan.cells[entry.row].filter(x=>x.planetHazard?.link===entry.row);
      assert.equal(wall.length,6);assert.equal(wall.filter(b=>b.planetHazard.kind==='crystalHeart').length,1);
      assert(wall.every(b=>H.BLOCK_HP[b.planetHazard.kind]===5&&!b.flaskTier&&!b.dead));
    }
  }
}
const block=(kind,x,y,extra={})=>({x,y,w:70,h:70,hp:3,maxHp:3,dead:false,planetHazard:kind?{kind}:undefined,...extra});
function fixture(blocks){
  const run={blocks,columns:6,gridOffsetX:0,blockRowOrigin:0,cameraY:0,cellSize:70,slime:{x:150,y:250,radius:20,vx:0,vy:0}};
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

b=block('spitter',70,210);run=fixture([b]);run.slime.x=275;run.slime.y=245;hits=[];
step(run,.6);assert.equal(run.planetHazardState.projectiles.length,1);
step(run,.9,{hurt:(x,y,a,k)=>hits.push(k)});assert.deepEqual(hits,['seed']);

b=block('perfume',70,210);run=fixture([b]);run.slime.x=105;run.slime.y=245;step(run,.2);
assert(run.planetHazardState.confused&&run.planetHazardState.disorientation>.65);
assert.equal(H.steer(run,{x:1,y:0}).x,-1);
run.slime.x=412;assert.equal(H.steer(run,{x:1,y:0}).x,1);
b.dead=true;run.slime.x=105;step(run,.3);assert(!run.planetHazardState.confused);

// Mounted flora paints and simulates from the same mouth and ellipse.
for(const direction of [1,-1]){
  b=block('perfume',140,210,{planetHazard:{kind:'perfume',direction,wallPlant:true}});
  run=fixture([b]);const zone=b.planetHazard.zone,o=H.plantMouth(b);
  assert(zone.ellipse&&direction*(o.x-175)>0&&o.y<245);
  assert(!H.fieldAt(run,'perfume',zone.x+1,zone.y+1));
  assert.equal(H.fieldAt(run,'perfume',zone.x+zone.w*.5,zone.y+zone.h*.5),b);
  run.slime.x=zone.x+zone.w*.5;run.slime.y=zone.y+zone.h*.5;
  assert.equal(H.steer(run,{x:1,y:0}).x,-1);
  b.dead=true;assert.equal(H.steer(run,{x:1,y:0}).x,1);
  b=block('spitter',140,210,{planetHazard:{kind:'spitter',direction,wallPlant:true}});
  run=fixture([b]);const mouth=H.plantMouth(b);
  run.slime.x=mouth.x+direction*103;run.slime.y=mouth.y;step(run,.56);
  assert.equal(run.planetHazardState.projectiles.length,1);
  assert(direction*(run.planetHazardState.projectiles[0].x-mouth.x)>0);
  assert.equal(run.planetHazardState.projectiles[0].y,mouth.y);
  step(run,.75,{hurt:(x,y,d,kind)=>{assert.equal(d,12);assert.equal(kind,'seed');}});
  assert(!run.planetHazardState.projectiles.length);
}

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

b=block('eruption',70,210);run=fixture([b]);run.slime.x=250;run.slime.y=245;
step(run,.68,{hurt:()=>assert.fail('No hits while telegraphed')});assert.equal(b.planetHazard.phase,'aim');
const t=b.planetHazard;run.slime.x=t.targetX;run.slime.y=t.targetY+24;hits=[];
step(run,.50,{hurt:(x,y,a,k)=>hits.push(k)});assert.deepEqual(hits,['eruption']);
assert(run.planetHazardState.effects.some(e=>e.kind==='eruption'&&e.w>140));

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
console.log('1200 active layouts, 300 clear layouts; all four kits, exact damage, beam cadence, field edges, five-HP walls, timing and vortex escape passed.');
