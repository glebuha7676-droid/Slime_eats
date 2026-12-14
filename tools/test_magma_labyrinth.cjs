const assert=require('node:assert/strict');
const Maze=require('../js/generation/magma-heart-labyrinth.js');
const Terrain=require('../js/generation/world1-descent.js');
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
// Independently search adjacent two-column corridors in each generated wave.
function check(columns,from,last,anchor,blocked){
 const clear=(y,c)=>!blocked(y,c)&&!blocked(y,c+1);
 let states=[Math.floor(anchor)-1,Math.floor(anchor)].filter(c=>c>=0&&c+1<columns&&clear(from,c));
 for(let row=from+1;row<=last;row++){
  states=[...new Set(states.flatMap(c=>[c-1,c,c+1].filter(next=>next>=0&&next+1<columns&&clear(row,c)&&clear(row,next)&&clear(row-1,next))))];
  assert(states.length>0);
 }
}
let generated=0,maxGroup=0;
for(const columns of [6,7,8,11])for(let col=0;col<columns;col++)for(let seed=1;seed<=410;seed++){
  const random=rng(seed),from=0,last=19,anchor=col+.5,solids=new Set();
  const key=(y,c)=>y*columns+c;
  const occupied=(y,c)=>solids.has(key(y,c));
  for(let pulse=0;pulse<4;pulse++){
    const wave=Maze.build({columns,from,last,anchor,aim:col,blocked:occupied,available:()=>true,random});
    assert(wave.length<=6);
    for(const row of new Set(wave.map(x=>x.row))){
      const cells=wave.filter(x=>x.row===row).map(x=>x.col).sort((a,b)=>a-b);
      maxGroup=Math.max(maxGroup,cells.length);
      assert(cells.length<=3&&cells.every((v,i)=>!i||v===cells[i-1]+1));
    }
    wave.forEach(b=>solids.add(key(b.row,b.col)));
    check(columns,from,last,anchor,occupied);generated++;
  }
}
assert.equal(maxGroup,3);
for(let s=1;s<=100;s++){
 const p=Terrain.build({worldId:5,rows:137,planetInfluence:100,random:rng(s)});
 assert.deepEqual([...new Set(p.hazards.map(h=>h.kind))].sort(),['crust','crystalHeart','eruption']);
 assert(!p.cells.flat().some(b=>b.planetHazard?.kind==='crystalWall'));
}
console.log(generated+' repeated crystal waves: contiguous groups of 1–3, viable two-cell steering lane, no pre-made walls.');
