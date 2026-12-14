/* Shared natural terrain. Encounters are budgeted and overlaid after rock generation. */
(() => {
  'use strict';
  const ROWS=105,ZONE_ROWS=35;
  const REFERENCE_DEPTH=500;
  const rowsForDepth=depth=>Math.round(ROWS*depth/REFERENCE_DEPTH);
  const SECTION_ENDS=Object.freeze([.20,.70,1]);
  const ROCK_WEIGHTS=Object.freeze([
    {dense:55,hard:45,reinforced:0},
    {dense:30,hard:52,reinforced:18},
    {dense:30,hard:28,reinforced:42}
  ]);
  const values={dense:1,hard:3,reinforced:5};
  const clampCenter=(col,columns)=>Math.max(Math.floor((columns-1)/2),Math.min(col,Math.ceil((columns-1)/2)));
  const planetKits=Object.freeze({
    1:['vine','spitter','perfume'],3:['mine','turret','weaken'],
    4:['crust','eruption','crystalHeart'],5:['vortex','gravPulse','lowGravity']
  });
  function overlayPlanetAnomalies(cells,guideCols,columns,random,worldId,influence){
    const hazards=[],encounters=[],kit=planetKits[worldId];
    if(!kit||influence<=0)return {hazards,encounters};
    // Keep an introduction to all three mechanics even on a nearly cleared
    // planet. As the core loses influence, skip whole encounters, not safe lanes.
    const encountersAtInfluence=influence>75?10:influence>50?8:influence>25?6:4;
    const mix=[0,1,2,0,1,2,0,1,2,0];
    const slots=influence>75?[0,1,2,3,4,5,6,7,8,9]:influence>50?[0,1,2,3,4,5,7,9]:influence>25?[0,1,2,5,7,9]:[0,1,2,9];
    const isVirtual=kind=>kind==='vortex'||kind==='lowGravity';
    const apply=(row,col,kind,extra={})=>{
      const cell=cells[row][col],structure=kind==='crystalHeart'||kind==='crystalWall',plating=(kind==='vine'&&!extra.cellPlant)||kind==='crust';
      Object.assign(cell,{dead:isVirtual(kind),hazard:!plating&&!structure&&!isVirtual(kind),hazardKind:kind,
        planetHazard:{kind,variant:(row+col)%3,...extra},encounterId:extra.link??null});
      if(!plating)Object.assign(cell,{flaskTier:0,special:null,motion:null,chase:false});
    };
    const clear=(y,x)=>{const b=cells[y]?.[x];if(b)Object.assign(b,{dead:true,flaskTier:0,special:null});};
    for(let i=0;i<encountersAtInfluence;i++){
      const slot=slots[i],kind=kit[mix[slot]];
      // Support belongs to the previous encounter. Put it three rows below
      // the active obstacle (five for crystal walls, for room to change lanes).
      const pairShift=mix[slot]===2?(worldId===4?4:6):0;
      const row=Math.max(2,Math.min(cells.length-3,Math.round((8+slot*9)*cells.length/ROWS)-pairShift+Math.floor(random()*2)));
      const side=slot%2?columns-1:0,guide=guideCols[row];
      let col=side;
      let firstRow=row,lastRow=row;
      if(worldId===1){
        // Each hazard replaces a single solid tile. Preserve every surrounding
        // tile: no artificial air pockets for roots, projectiles, or the haze.
        const inward=Math.floor(slot/3)%2?-1:1;
        const preferred=Math.max(0,Math.min(columns-1,guide-inward));
        const suitable=index=>{const b=cells[row][index];return !b.dead&&!b.special&&!b.flaskTier&&!b.planetHazard;};
        if(suitable(preferred))col=preferred;
        else {
          const candidates=cells[row].map((_,index)=>index).filter(suitable);
          col=candidates.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred))[0]??preferred;
        }
        apply(row,col,kind,{direction:inward,cellPlant:true});
      } else if(kind==='crust'){
        // A single large crystal occupies one native rock tile.
        const preferred=Math.max(0,Math.min(columns-1,guide+(slot%2?-1:1)));
        const host=b=>b&&!b.dead&&!b.special&&!b.flaskTier&&!b.hazard&&!b.planetHazard;
        const hosts=cells[row].map((_,x)=>x).filter(x=>host(cells[row][x]));
        const room=x=>Number(host(cells[row+1]?.[x]))+Number(host(cells[row+2]?.[x]));
        hosts.sort((a,b)=>room(b)-room(a)||Math.abs(a-preferred)-Math.abs(b-preferred));
        col=hosts[0]??preferred;
        if(hosts.length)apply(row,col,kind);
      } else if(kind==='crystalHeart'){
        const planner=typeof module!=='undefined'&&module.exports
          ?require('./magma-heart-labyrinth.js'):window.SlimeMagmaHeartLabyrinth;
        col=Math.max(1,Math.min(columns-2,guide+(slot%2?1:-1)));
        const maze=planner.build({row,col,columns,rowCount:cells.length,random});
        firstRow=maze.firstRow;lastRow=maze.lastRow;
        apply(row,col,kind,{link:row});
        // Reserve targets, not replacement tiles. The original breakable
        // material and HP survive until the full warning has played.
        for(const target of maze.cells){
          if(target.kind==='crystalHeart')continue;
          const tile=cells[target.row][target.col];
          if(!tile.dead&&!tile.planetHazard&&!tile.special&&!tile.magmaPlan)
            tile.magmaPlan={link:row,order:target.row-firstRow};
        }
      } else if(kind==='vortex'){
        col=Math.max(1,Math.min(columns-2,guide+(slot%2?-1:1)));
        // A three-cell pocket makes room to ride out the push or steer into the other lane.
        for(let y=row-1;y<=row+1;y++)for(let x=col-1;x<=col+1;x++)clear(y,x);
        apply(row,col,kind);firstRow=row-1;lastRow=row+1;
      } else if(kind==='spitter'||kind==='turret'){
        col=Math.max(1,Math.min(columns-2,guide+(slot%2?1:-1)*2));
        // A small alcove provides a real line of sight without opening the whole mine.
        const inward=guide>=col?1:-1;
        for(let y=row-1;y<=row+1;y++)for(let d=0;d<=2;d++)if(y!==row||d!==0)clear(y,col+d*inward);
        apply(row,col,kind,{direction:inward});firstRow=row-1;lastRow=row+1;
      } else if(kind==='weaken'||kind==='perfume'||kind==='lowGravity'){
        // Gravity keeps its flank; the Candy projector sits near the center.
        const inward=Math.floor(slot/3)%2?-1:1;
        col=Math.max(1,Math.min(columns-2,guide+inward));
        if(kind==='weaken'&&worldId===3)col=clampCenter(guide,columns);
        apply(row,col,kind);
      } else {
        col=Math.max(0,Math.min(columns-1,guide+(slot%2?1:-1)));
        apply(row,col,kind,{direction:guide>=col?1:-1});
      }
      hazards.push({row,col,kind,encounterId:row});
      encounters.push({id:row,row,firstRow,lastRow,kind,zone:Math.min(2,Math.floor(row*3/cells.length))});
    }
    return {hazards,encounters};
  }
  function placeVeins(cells,guideCols,random){
    const budgets=[];
    for(let zone=0;zone<3;zone++){
      const target=[57,80,103][zone]+Math.floor(random()*11),first=Math.floor(zone*cells.length/3),end=Math.floor((zone+1)*cells.length/3);
      let total=0;
      const candidates=[];
      for(let row=first+2;row<end-1;row++)for(let col=0;col<cells[row].length;col++){
        const b=cells[row][col];
        if(!b.dead&&!b.hazard&&!b.magmaPlan&&!['crystalWall','crystalHeart'].includes(b.planetHazard?.kind))candidates.push({row,col,rank:random()+Math.abs(col-guideCols[row])*.08});
      }
      candidates.sort((a,b)=>a.rank-b.rank);
      while(total<target){
        const fits=spot=>!cells[spot.row][spot.col].flaskTier&&values[cells[spot.row][spot.col].tier]<=target-total;
        let at=candidates.findIndex(spot=>fits(spot)&&[[spot.row-1,spot.col],[spot.row+1,spot.col],[spot.row,spot.col-1],[spot.row,spot.col+1]].some(([y,x])=>cells[y]?.[x]?.flaskTier));
        if(at<0)at=candidates.findIndex(fits);
        if(at<0)break;
        const {row,col}=candidates.splice(at,1)[0],b=cells[row][col];
        b.flaskTier=b.tier==='reinforced'?3:b.tier==='hard'?2:1;
        total+=values[b.tier];
      }
      budgets.push(total);
    }
    return budgets;
  }
  function build({columns=6,random=Math.random,stage=1,worldId=1,rows=ROWS,planetInfluence=0,replayHazards=false}={}){
    if(!Number.isInteger(columns)||columns<6)throw new Error('Descent needs at least six columns');
    if(!Number.isInteger(rows)||rows<24)throw new Error('Descent needs at least 24 rows');
    const cells=Array.from({length:rows},(_,row)=>Array.from({length:columns},(_,col)=>({
      row,col,tier:null,dead:false,path:false,guide:false,branch:false,hazard:false,special:null,flaskTier:0,motion:null,depositId:-1
    })));
    const terrain=typeof module!=='undefined'&&module.exports?require('./biome-terrain.js'):window.SlimeBiomeTerrain;
    const plan=terrain.apply(cells.flat(),{columns,rows,random});
    // A replay of a purified world still offers its small challenge set.
    // The generator does not change saved influence, art, or campaign progress.
    const encounterInfluence=replayHazards && planetInfluence===0 ? 25 : planetInfluence;
    const {hazards,encounters}=overlayPlanetAnomalies(cells,plan.guideCols,columns,random,worldId,encounterInfluence);
    const rewardBudgets=placeVeins(cells,plan.guideCols,random);
    return {rows,zoneRows:rows/3,cells,...plan,hazards,encounters,deposits:[],rewardBudgets,stage};
  }
  const api=Object.freeze({ROWS,ZONE_ROWS,rowsForDepth,SECTION_ENDS,ROCK_WEIGHTS,build});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.SlimeWorld1Descent=api;
})();
