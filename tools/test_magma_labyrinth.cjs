const assert=require('node:assert/strict');
const Maze=require('../js/generation/magma-heart-labyrinth.js');
const Terrain=require('../js/generation/world1-descent.js');
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function check(route,cells,columns){
 const blocked=(r,c)=>cells.some(x=>x.row===r&&x.col===c);
 const safe=(r,c)=>!blocked(r,c)&&!blocked(r,c+1);
 let states=new Set(Array.from({length:columns-1},(_,x)=>x).filter(c=>safe(route[0].row,c)));
 for(let i=1;i<route.length;i++){
  const y=route[i].row,next=new Set();
  for(const old of states)
   for(let c=Math.max(0,old-1);c<=Math.min(columns-2,old+1);c++){
    if(safe(y,c)&&safe(y,old)&&safe(y-1,c))next.add(c);
   }
  assert(next.size>0,'A two-column steering path must cross every turn');
  states=next;
 }
}
let generated=0,triples=0;
for(const columns of [6,7,8,11])for(let col=0;col<columns;col++)for(const row of [0,2,11,123,136])for(let s=1;s<=200;s++){
 const m=Maze.build({row,col,columns,rowCount:137,random:rng(s)});
 assert.equal(m.cells.filter(b=>b.kind==='crystalHeart').length,1);
 assert(m.cells.some(b=>b.kind==='crystalHeart'&&b.row===row&&b.col===col));
 assert.equal(m.rows.length,7);
 assert(m.route.some(e=>e.start!==m.route[0].start));
 assert(m.rows.every(e=>e.groups.every(g=>g.to-g.from<=2)));
 triples+=m.rows.flatMap(x=>x.groups).filter(g=>g.to-g.from===2).length;
 check(m.route,m.cells,columns);generated++;
}
assert(triples>0);
for(let s=1;s<=150;s++){
 const p=Terrain.build({worldId:4,rows:126,planetInfluence:100,random:rng(s)});
 for(const heart of p.hazards.filter(h=>h.kind==='crystalHeart')){
  const targets=p.cells.flat().filter(c=>c.magmaPlan?.link===heart.row);
  assert(targets.length>4&&targets.every(c=>!c.dead&&!c.planetHazard&&!c.flaskTier&&c.tier));
  check(Array.from({length:7},(_,i)=>({row:heart.row-3+i})),[heart,...targets],6);
 }
}
console.log(generated+' labyrinths plus 150 real mines: open two-cell path, preserving native tiles, mixed connected groups.');
