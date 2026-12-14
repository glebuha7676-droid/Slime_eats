const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const Descent=require('../js/generation/world1-descent.js');
const Tutorial=require('../js/generation/tutorial-descent.js');
const box={window:{},Image:class{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../js/config/game-config.js'),'utf8'),box);
vm.runInNewContext(fs.readFileSync(require.resolve('../js/gameplay/energy-pickups.js'),'utf8'),box);
const worlds=box.window.SlimeGameConfig.WORLDS.filter(w=>w.active!==false);
const expected=[[1,500,105],[3,550,116],[4,600,126],[5,650,137],[6,700,147]];
const seedRandom=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
assert.deepEqual(Array.from(worlds,w=>[w.id,w.targetDepth,Descent.rowsForDepth(w.targetDepth)]),expected);
for(const [id,targetDepth,rows] of expected){
 assert(box.window.SlimeGameConfig.WORLD_LEVELS[id].every(x=>x.depth===targetDepth));
 for(let seed=1;seed<=30;seed++){
  const p=Descent.build({worldId:id,rows,planetInfluence:100,random:seedRandom(seed)});
  assert.equal(p.cells.length,rows);
  assert.equal(p.guideCols.length,rows);
  assert.equal(p.sections.at(-1).to,rows);
  assert.equal(p.hazards.length,id===4||id===6?0:10);
  assert.equal(new Set(p.hazards.map(a=>a.row)).size,p.hazards.length);
  assert(p.encounters.every(x=>x.firstRow>=0&&x.lastRow<rows&&x.zone>=0&&x.zone<3));
  assert(p.rewardBudgets.every((n,i)=>n>=50+i*20));
  const blocks=p.cells.flat();
  const pickups=box.window.SlimeEnergyPickups.build({world:{targetDepth},rowCount:rows,blocks,tutorialRoute:p.guideCols});
  assert.equal(pickups.length,Math.round(targetDepth/(500/3)));
  assert(pickups.every(a=>a.row>1&&a.row<rows-2));
  assert(blocks.filter(b=>['crust','crystalHeart','crystalWall'].includes(b.planetHazard?.kind)).every(b=>!b.dead&&!b.energyPocket));
 }
}
for(const phase of [1,2]){
 const layout=Tutorial.build({phase,normal:Descent.build({random:seedRandom(33)}),columns:6});
 assert.equal(layout.rows,Tutorial.ROWS[phase]);
}
console.log('500/550/600/650/700 m, actual row counts, 150 generated mines, pickups, four hazard kits, unchanged tutorial.');
