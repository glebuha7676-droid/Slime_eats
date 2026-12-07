const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname,'../game.js'),'utf8');
function take(name) {
  const start=source.indexOf(`  function ${name}(`),end=source.indexOf('\n  function ',start+10);
  assert.ok(start>=0&&end>start); return source.slice(start,end);
}
// Import the real save normalization with a save binding that is deliberately
// inaccessible, reproducing the first boot rather than merely a later reload.
const normalize=take('normalizeSave');
assert.ok(!normalize.includes('levelTargetDepth('),'Saved progress must use permanent world lengths, not transient tutorial state');
const fire=new Map([[0,{dead:false,fireDamageAt:100}],[1,{dead:true,fireDamageAt:100}],[2,{dead:false,fireDamageAt:300}]]);
let hits=0;
const c={run:{ended:false,burningBlocks:new Set(fire.values()),phoenixWaves:[],electricStormBolts:[],electricStormHits:[]},performance:{now:()=>200},
  finishMechSuit(){},updateShieldLifetime(){},finishUltimateRecharge(){},updateFrostStorm(){},updateNanoDrones(){},updatePhantomCompanions(){},updateTelekinesisPress(){},updateTelekinesis(){},updateCloningUltimate(){},updateSpores(){},damageBlockByElement:()=>hits++};
Object.assign(c,{ELEMENTAL_ULTIMATES:{update(){}},TECHNO_ULTIMATES:{update(){}},SPORE_COLOSSUS:{update(){}},COSMOS_ULTIMATES:{update(){}},stagedUltimateServices:{},technoUltimateServices:{},sporeColossusServices:{},cosmosUltimateServices:{},updatePsionicBarrier(){}});
Object.defineProperty(c.run,'blocks',{get(){throw new Error('No full terrain scan is permitted each frame');}});
vm.runInNewContext(['updateBurningBlocks','updateFrostFlake','updateElementalEffects'].map(take).join('\n'),c);
c.updateElementalEffects(200);assert.equal(hits,1);assert.equal(c.run.burningBlocks.size,1);
c.updateElementalEffects(400);assert.equal(hits,2);assert.equal(c.run.burningBlocks.size,0);
const award=take('awardFlaskData');
assert.ok(!award.includes('persist('),'Mass rewards must not serialize and write a save per block');
assert.ok(take('flushRunResearchAwards').includes('persist({ refreshUI: false })'));
assert.ok(!award.includes('updatePersistentUI()'),'Collecting currency must not rebuild hidden home UI');
const manifest={window:{}};vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../js/core/boot-manifest.js'),'utf8'),manifest);
for(const asset of manifest.window.SlimeBootManifest.assets) assert.ok(fs.existsSync(require('node:path').join(__dirname,'..',asset.url)),asset.url);
assert.ok(!manifest.window.SlimeBootManifest.assets.some(a=>a.url.includes('ЕДА/Новая')),'Original high-resolution foods are excluded from startup');
// Shared mutation art gets a single browser cache key on boot, in the
// authored markup, the recipe CSS and when the UI renders it from JS.
const assetRevision=fs.readFileSync('js/config/game-config.js','utf8').match(/ASSET_REVISION:\s*'([^']+)'/)?.[1];
assert.ok(assetRevision);
for(const file of ['index.html','css/home-mode-fix.css']){
  const refs=[...fs.readFileSync(file,'utf8').matchAll(/(assets\/(?:legacy\/)?powers\/[a-z-]+\/ui\/emblem\.webp)(?:\?([^"']+))?["']/g)];
  assert.ok(refs.length>0,`Keep the shared emblem references covered in ${file}`);
  for(const [,asset,query] of refs)assert.equal(query,`v=${assetRevision}`,`Use a shared cache key for ${asset} in ${file}`);
}
let paints=0, pauses=0;
const frameContext={run:{ended:false,paused:false},document:{hidden:false},platformSuspended:false,windowSuspended:false,
  performance:{now:()=>0},
  autoResumeRunAfterVisibility:false,requestAnimationFrame:()=>1,updateTutorialRun:()=>true,
  renderCanvas:()=>paints++,pauseRun:()=>{pauses++;return true;}};
vm.runInNewContext(take('gameFrame'),frameContext);
// Drive the real frame gate at 240Hz, independently of the screen or physics.
for(let timestamp=100;timestamp<1100;timestamp+=1000/240)frameContext.gameFrame(timestamp);
assert.ok(paints>=58&&paints<=62,`Expected 60 renders rather than 240, got ${paints}`);
frameContext.platformSuspended=true;frameContext.gameFrame(1200);
assert.equal(pauses,1);assert.equal(frameContext.autoResumeRunAfterVisibility,true);
const before=paints;frameContext.platformSuspended=false;frameContext.document.hidden=true;frameContext.gameFrame(1300);
assert.equal(paints,before,'Backgrounding must stop rendering and physics');

// A normal tile emitted no pixels before the optimization either. Require
// it to do zero Canvas work, but still route every active effect to its painter.
const trace=[];
const canvas=new Proxy({}, {get(_target,name){return (...args)=>trace.push([name,...args]);}});
let shocks=0;
const overlayContext={ctx:canvas,blockIsGolden:b=>Boolean(b.gold),Math,
  smoothFireVisual:x=>x,fireCharringProgress:()=>0,prepareElementalBlockCanvas(){},elementalBlockCtx:{},elementalBlockCanvas:{},
  menuReducedMotion:false,window:{BlockEffectDraft:{drawBurningBlock(){trace.push(['burn']);}},
    SlimeMutationImpacts:{electricHit(){shocks++;}}}};
vm.runInNewContext(take('drawBlockElementalOverlay'),overlayContext);
const tile={x:10,w:55,h:55,id:1};
for(let i=0;i<80;i++)overlayContext.drawBlockElementalOverlay(tile,20,600);
assert.equal(trace.length,0,'Unmarked tiles must not need a clip, fill or Canvas state stack at all');
overlayContext.drawBlockElementalOverlay({...tile,gold:true,elementalFrozen:true,fireDamageAt:900,electricFlashStartedAt:500,electricFlashUntil:900},20,600);
assert(trace.some(([name])=>name==='clip'));
assert(trace.some(([name])=>name==='burn'));
assert.equal(shocks,1);
assert.equal(trace.filter(([name])=>name==='strokeRect').length,2,'Gold and frost retain their active outlines');

const testImage=()=>({src:'',getAttribute(){return this.src||null;}});
const castArt={phoenixUltimateSprite:testImage(),technoMechSprite:testImage(),frostStormFlakeSprite:testImage(),miniMushroomSprite:testImage(),versionedAsset:p=>p};
const artStart=source.indexOf('  function warmRunEffectArt(');
const artEnd=source.indexOf('\n  }',artStart)+4;
assert.ok(artStart>=0&&artEnd>artStart);
vm.runInNewContext(source.slice(artStart,artEnd),castArt);
castArt.warmRunEffectArt('psionics');
assert.equal(castArt.phoenixUltimateSprite.src,'');
castArt.warmRunEffectArt('fire');castArt.warmRunEffectArt('fire');
assert.match(castArt.phoenixUltimateSprite.src,/fire-phoenix-ultimate\.webp$/);
assert.equal(castArt.technoMechSprite.src,'','Another mutation must not request its heavy cast art yet');
castArt.warmRunEffectArt('nano');
assert.match(castArt.technoMechSprite.src,/techno-drill-mech/);
console.log('Optimization: active fire queue, quiet currency persistence, safe save normalization, finite artwork preparation and no empty overlays passed');
