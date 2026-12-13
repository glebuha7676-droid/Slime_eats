'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{}};
vm.runInNewContext(fs.readFileSync('js/rendering/destruction-budget.js','utf8'),context);
const fx=context.window.SlimeDestructionBudget;
for(const vein of [false,true])for(let mode=0;mode<3;mode++){
 const state=fx.create(vein),limits=(vein?fx.veinLimits:fx.limits)[mode];
 assert.equal(fx.grant(state,24,mode,true).count,limits.lead);
 for(let i=0;i<2000;i++)fx.grant(state,24,mode,true);
 assert.equal(state.used,limits.window,'A single frame cannot scale with the number of blocks');
 assert(state.accents<=limits.full);
 assert.equal(fx.grant(state,24,mode,true).count,0,'No refill without simulation progress');
 for(let i=0;i<4000;i++){
   fx.advance(state,.0167);
   for(let b=0;b<80;b++)fx.grant(state,30,mode,true);
   assert(state.live<=limits.live);
   assert(state.accents<=limits.accentLive);
 }
 fx.advance(state,1.3);
 assert.equal(state.live,0);assert.equal(state.accents,0);
 assert(fx.grant(state,12,mode,true).accent,'A new single hit recovers full visual feedback after cooldown');
}
const fakeCtx=new Proxy({},{
 get(target,key){if(key==='createRadialGradient'||key==='createLinearGradient')return ()=>({addColorStop(){}});return ()=>{};}
});
let canvases=0;
context.OffscreenCanvas=class {constructor(){canvases++;}getContext(){return fakeCtx;}};
vm.runInNewContext(fs.readFileSync('js/rendering/terrain-fracture.js','utf8'),context);
const terrain=context.window.SlimeTerrainFracture;
const sprites=new Map(),tiers=['dense','hard','reinforced'];
for(const id of [1,3,4,5,6]){
 for(const i of [0,1,2]){
  const block={x:22,y:130,w:440/6,h:440/6,id:i+1,tier:tiers[i]},row=terrain.material(id,block);
  const sprite={complete:true,naturalWidth:128};sprites.set(row.kind,sprite);
  const before=canvases;
  const empty=terrain.emit(block,row,{sprite,budget:0,accent:false});
  assert.equal(empty.particles.length,0);assert.equal(empty.impact,null);assert.equal(before,canvases);
  const tiny=terrain.emit(block,row,{sprite,budget:2,accent:false,low:true});
  assert(tiny.particles.length>0&&tiny.particles.length<=2);
  assert.equal(tiny.impact,null);
  assert(tiny.particles.every(p=>Number.isFinite(p.size+p.life+p.x+p.vx+p.delay)));
  const main=terrain.emit(block,row,{sprite,budget:16,accent:true});
  assert(main.particles.length>0&&main.particles.length<=16);
  assert.equal(main.impact.material,row.kind);
  for(const p of main.particles.filter(p=>p.fx==='tile'))assert(Math.abs(p.size-1.6*block.w*.84)<1e-8);
  const warm=canvases;
  terrain.emit(block,row,{sprite,budget:16,accent:true});
  assert.equal(warm,canvases,'Warm fracture does not allocate textures');
 }
}
console.log('Destruction limits: 2,000 simultaneous requests, stalled simulation, expiry, all 15 materials and cached smaller shards passed.');
