const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../game.js'),'utf8');
const moduleContext={window:{SlimeGameAssets:{projectSprite:()=>({})}}};
vm.runInNewContext(fs.readFileSync(require.resolve('../js/config/ultimate-stages.js'),'utf8'),moduleContext);
vm.runInNewContext(fs.readFileSync(require.resolve('../js/abilities/elemental-ultimates.js'),'utf8'),moduleContext);
vm.runInNewContext(fs.readFileSync(require.resolve('../js/abilities/techno-ultimates.js'),'utf8'),moduleContext);
vm.runInNewContext(fs.readFileSync(require.resolve('../js/abilities/spore-colossus.js'),'utf8'),moduleContext);
const U=moduleContext.window.SlimeUltimateStages;
function take(name){const a=source.indexOf(`  function ${name}(`);let b=source.indexOf('\n  function ',a+20);const async=source.indexOf('\n  async function ',a+20);if(async>=0&&async<b)b=async;assert.ok(a>=0&&b>a,name);return source.slice(a,b);}
const c={ULTIMATE_STAGES:U,window:{SlimePsionicFeedback:{preload:()=>Promise.resolve()}},Math,Set,
 warmRunEffectArt(){},
 playUltimateCue(name){c.lastUltimateCue=name},
 performance:{now:()=>1000},adminInfiniteUltimate:false,ULTIMATE_COOLDOWN:require('../js/gameplay/ultimate-cooldown.js'),
 fallControlsAvailable:()=>true,borrowedAttackInProgress:()=>false,
 INFINITY:{start(run,kind){run.infinity.cast={kind};}},infinityAttackServices:{},
 startBorrowedSphere(){},rollAnomalyCast:()=> 'frost',
 ELEMENTAL_ULTIMATES:moduleContext.window.SlimeElementalUltimates,
 TECHNO_ULTIMATES:moduleContext.window.SlimeTechnoUltimates,
 SPORE_COLOSSUS:moduleContext.window.SlimeSporeColossus,
 technoUltimateServices:{blocksNearY:()=>[],elementalDamageable:()=>false},
 stagedUltimateServices:{blocksNearY:()=>[],frostFreezable:()=>false,elementalDamageable:()=>false},
 ELEMENTAL_ABILITY_DURATION_MS:{fire:2000,frost:6000,electric:4600,cosmos:5500,nano:6000,telekinesis:2500,cloning:5800,infinity:1200,phantom:2800,glitch:1800},
 PHOENIX_FIRE_ROWS:14,COSMOS_ULTIMATE_CHARGE_MS:920,COSMOS_ULTIMATE_ROWS:20,COSMOS_ULTIMATE_FADE_START_MS:4000,
 MECH_LAND_MS:600,MECH_ACTIVE_MS:5000,CLONE_ULTIMATE_BURST_MS:540,GLITCH_TITLE_MS:800,
 PHANTOM_MARK_INTERVAL_MS:5000,PHANTOM_PORTAL_INTERVAL_MS:10000,
 TELEKINESIS_PRESS_DISTANCE_CELLS:11.2,TELEKINESIS_PRESS_COLLIDE_MS:1280,
 clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),sound(){},feedback(){},updateRunUI(){},impact(){},startFrostStorm(){},startGlitchChoice(){},findGlitchDisarmTarget:()=>({}),startGlitchDisarm(){c.run.glitchDisarm={}},startTelekinesisPress(){},startPsionicBarrier(t){c.run.psionicBarrier={startedAt:t,until:t+c.run.ultimateProfile.durationMs}},elementalLevel:()=>2,startTelekinesisCycle(){c.run.telekinesisCycle={mode:'ultimate',projectiles:Array(c.run.ultimateProfile.blockCount).fill(null)}},startPhantomSalvo(){c.run.phantomSalvoFlights=Array(8).fill({})},startPhantomExpress(){},startPhantomPhase(){c.run.phantomPhase={kind:c.run.ultimateProfile.kind}},ensurePhantomExpressSprites(){},ensureSporeSprites(){},materializePhantom(){},
 playAbilityActivation(stage){c.tapStage=stage},startUltimateIntro(type){c.run.ultimateIntro={type};c.intros++},
};vm.createContext(c);
vm.runInContext(['cosmosHeavyActive','canActivateElementalAbility','activateElementalAbility','playAnomalyCastEffect','commitElementalAbility','startRunUltimateCue'].map(take).join('\n'),c);
const fresh=(id,stage)=>({ultimateStage:stage,ultimateProfile:U.get(id,stage),elementalAbilityType:id,energy:1,maxDepth:0,ultimateReadyAt:0,elementalAuraId:0,
 slime:{x:180,y:700,radius:20,vx:30,vy:100},cellSize:60,columns:6,gridOffsetX:0,blockRowOrigin:190,rowCount:100,world:{targetDepth:500},portalY:7000,damageInvulnerableUntil:0,shake:0,blocksByRow:new Map()});
for(const id of Object.keys(U.profiles)) for(const stage of [1,2,3]){
 c.run=fresh(id,stage);c.intros=0;c.tapStage=0;
 if(id==='fire'){
   if(stage<3){assert.equal(c.activateElementalAbility(1000),false);continue;}
   assert(c.activateElementalAbility(1000));
   assert.equal(c.lastUltimateCue,'phoenixSummon');
   assert.equal(c.intros,0,'Phoenix opens with its moving shadow');
   assert.equal(c.run.energy,1);
   assert.equal(c.run.ultimateReadyAt,16000);
   assert.equal(c.run.phoenixUltimate.rows,8);
   assert.equal(c.activateElementalAbility(1001),false);
   continue;
 }
 if(id==='cloning'||(['nano','telekinesis','cosmos'].includes(id)&&stage<3)){assert.equal(c.activateElementalAbility(1000),false);continue;}
 if(id==='frost'||id==='electric'){
   if(stage<3){assert.equal(c.activateElementalAbility(1000),false);continue;}
   assert(c.activateElementalAbility(1000));
   assert.equal(c.intros,0,'The ultimate charges in the mine');
   assert.equal(c.run.energy,1);
   assert.equal(c.run.ultimateReadyAt,16000);
   assert.equal(c.run.elementalAbilityActive,id);
   if(id==='frost')assert.equal(c.run.ultimateProfile.rows,8);
   else assert.equal(c.run.electricStorm.strikeLimit,6);
   assert.equal(c.activateElementalAbility(1001),false);
   continue;
 }
 assert.equal(c.activateElementalAbility(1000),true);
 assert.equal(c.run.energy,1);assert.equal(c.run.ultimateReadyAt,16000);
 if(stage<3){assert.equal(c.intros,0,'Lower grades never run the flying button intro');assert.equal(c.tapStage,stage);assert.equal(c.run.elementalAbilityActive,id,'First and second grades commit immediately');}
 else{assert.equal(c.intros,1,'III keeps the full intro');assert.equal(c.run.elementalAbilityActive,undefined);c.run.ultimateIntro=null;c.commitElementalAbility(id,1000,180,700);}
 const p=U.get(id,stage);
 if(id==='cosmos'&&stage===3)assert.equal(c.run.cosmosUltimate.endY,700+p.meters/500*100*60);
 if(id==='nano'&&stage===3)assert.equal(c.run.mechSuit.expireAt-c.run.mechSuit.landAt,p.mechMs);
 if(id==='phantom'&&stage===1)assert.equal(c.run.phantomSalvoFlights.length,8);
 if(id==='glitch'&&stage===1)assert(c.run.glitchDisarm);
 assert.equal(c.activateElementalAbility(1001),false,'A second tap never spends or activates again');
}
for(const id of ['fire','frost','electric','telekinesis','nano','cosmos','infinity','anomaly']){
 c.run=fresh(id,3);c.intros=0;
 if(id==='infinity')c.run.infinity={stage:3,shieldStopUntil:0};
 if(id==='anomaly'){c.run.anomaly={ultimate:'infinity',pool:['infinity','frost']};c.run.masteryGain=0;}
 assert.equal(c.activateElementalAbility(1000),true,id);
 assert.equal(c.run.energy,1,id+' spends no HP');
 assert.equal(c.run.ultimateReadyAt,16000,id+' gets 15s');
 if(id==='anomaly')assert.equal(c.run.anomaly.ultimate,'frost','New borrowed form inherits the same cooldown');
 c.run.ultimateIntro=null;c.run.elementalAbilityActive='';
 c.run.frostStorm=null;c.run.electricStorm=null;c.run.mechSuit=null;
 if(c.run.infinity)c.run.infinity.cast=null;
 assert.equal(c.canActivateElementalAbility(15999),false,id+' blocks until exact deadline');
 assert.equal(c.canActivateElementalAbility(16000),true,id+' becomes ready at deadline');
}
c.run=fresh('glitch',1);c.findGlitchDisarmTarget=()=>null;
assert.equal(c.activateElementalAbility(1000),false);
assert.equal(c.run.ultimateReadyAt,0,'A cast with no target does not start the cooldown');
c.findGlitchDisarmTarget=()=>({});
// Real phantom and press geometry, not just configuration values.
vm.runInContext(['startPhantomExpress','startTelekinesisPress'].map(take).join('\n'),c);
for(const stage of [1,2,3]){
 if(stage!==3)continue;
 c.run=fresh('phantom',stage);c.startPhantomExpress(1000);const e=c.run.phantomExpress,p=U.get('phantom',stage);
 assert.equal(e.width,p.trainWidth);assert.equal(e.endRow-e.startRow+1,p.trainRows);
 assert.equal(e.centerX,(e.startCol+p.trainWidth/2)*60);
 if(stage===3){c.run=fresh('telekinesis',stage);c.startTelekinesisPress(1000,700);assert.equal(c.run.telekinesisPress.bottomY-c.run.telekinesisPress.topY,U.get('telekinesis',stage).pressRows*60);}
}
assert.equal(U.get('fire',3).rows,8);assert.equal(U.get('frost',3).rows,8);assert.equal(U.get('electric',3).strikes,6);assert.equal(U.get('cosmos',3).meters,60);assert.equal(U.get('nano',3).mechMs,6000);assert.equal(U.get('phantom',3).trainWidth,4);assert.equal(U.get('phantom',3).trainRows,12);assert.equal(U.get('cloning',3).jumpCount,5);assert.equal(U.get('glitch',3).rewriteRows,10);
Object.assign(c,{glitchSlimeCell:()=>({row:8,col:3}),glitchDeletableBlock:b=>!b.dead,glitchEligibleBlock:b=>!b.dead&&!b.hazard});
vm.runInContext(take('executeGlitchBug'),c);
for(const stage of [2,3])for(const kind of ['delete','hack','infect','change']){
 c.run=fresh('glitch',stage);const p=c.run.ultimateProfile;
 c.run.blocks=Array.from({length:25*6},(_,id)=>({id,row:Math.floor(id/6),col:id%6,hazard:kind==='hack',dead:false}));
 Object.assign(c.run,{glitchDeleteQueue:[],glitchHackQueue:[],glitchSpreadQueue:[]});
 c.executeGlitchBug(kind,1000);
 if(kind==='delete'){assert.ok(c.run.glitchDeleteQueue.length<=p.deleteCap);assert.ok(c.run.glitchDeleteQueue.every(({block:b})=>b.row<=8+p.glitchRows));}
 if(kind==='hack')assert.ok(c.run.glitchHackQueue.every(({block:b})=>b.row<=8+p.glitchRows));
 if(kind==='infect')assert.ok(c.run.glitchSpreadQueue.flatMap(item=>item.blocks).every(b=>Math.max(Math.abs(b.row-8),Math.abs(b.col-3))<=p.infectRadius));
 if(kind==='change'){assert.equal(c.run.glitchChange.rows,p.rewriteRows);assert.equal(c.run.blocks.filter(b=>b.glitchRewriteUntil).length,p.rewriteRows*6);}
}
console.log('Ultimate stages: unlock stages, free casting at 1 HP and shared 15s timing, intros and range/duration limits passed');
