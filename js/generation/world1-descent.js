/* Shared natural terrain. Encounters are budgeted and overlaid after rock generation. */
(() => {
  'use strict';
  const ROWS=105,ZONE_ROWS=35;
  const SECTION_ENDS=Object.freeze([.20,.70,1]);
  const ROCK_WEIGHTS=Object.freeze([
    {dense:55,hard:45,reinforced:0},
    {dense:30,hard:52,reinforced:18},
    {dense:30,hard:28,reinforced:42}
  ]);
  const values={dense:1,hard:3,reinforced:5};
  const shuffle=(list,random)=>{
    for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
    return list;
  };
  function hazardTypes(stage,random,worldId=1){
    const counts=stage<=1?[10,0,0]:stage===2?[4,6,0]:stage===3?[3,3,4]:[4,3,3];
    const ordinary=shuffle([...Array(counts[0]).fill('static'),...Array(counts[1]).fill('patrol')],random);
    const home=kind=>worldId===1?{static:'static',patrol:'chaser',chaser:'patrol'}[kind]:kind;
    if(!counts[2])return ordinary.map(home);
    const arrangements=[];
    for(let mask=0;mask<1024;mask++)if(!(mask&(mask<<1))&&mask.toString(2).replace(/0/g,'').length===counts[2])arrangements.push(mask);
    const mask=arrangements[Math.floor(random()*arrangements.length)];
    let at=0;
    return Array.from({length:10},(_,i)=>home(mask&(1<<i)?'chaser':ordinary[at++]));
  }
  function overlayHazards(cells,guideCols,stage,columns,random,worldId){
    const types=worldId===6?[]:hazardTypes(stage,random,worldId),hazards=[],encounters=[];
    let laserIndex=0;
    for(let i=0;i<types.length;i++){
      const kind=worldId===3?{static:'mine',patrol:'turret',chaser:'slowCore'}[types[i]]:worldId===4?{static:'frostSpike',patrol:'iceMortar',chaser:'iceBlock'}[types[i]]:worldId===5?{static:'spore',patrol:'fungusTurret',chaser:'toadstool'}[types[i]]:types[i],row=8+i*9+Math.floor(random()*2),side=i%2?columns-1:0;
      let col=i%3===2?Math.max(1,Math.min(columns-2,guideCols[row]+(side===0?1:-1))):side;
      if(kind==='laser')col=laserIndex++%2?Math.floor(columns/2):side;
      if(kind==='slowCore')col=Math.floor((columns-1)/2);
      if(kind==='turret')col=Math.floor(random()*columns);
      if(kind==='toadstool')col=Math.floor(columns/2)-1;
      const double=kind==='laser'&&col>0&&col<columns-1;
      const cell=cells[row][col],id=i;
      const tech=['turret','mine','laser','slowCore'].includes(kind);
      const ice=['frostSpike','iceMortar','iceBlock'].includes(kind);
      const fungi=['spore','fungusTurret','toadstool'].includes(kind);
      // The centred source occupies two half-cells; retain the surrounding rock.
      if(kind==='toadstool')Object.assign(cells[row][col+1],{dead:true,flaskTier:0});
      if(kind==='slowCore'&&columns%2===0)Object.assign(cells[row][col+1],{dead:true,flaskTier:0});
      if(kind==='laser')for(const b of cells[row])b.dead=true;
      if(kind==='vortex'||kind==='tentacle')for(let y=row-1;y<=row+1;y++)for(let x=Math.max(0,col-1);x<=Math.min(columns-1,col+1);x++)cells[y][x].dead=true;
      const motion=kind==='patrol'?{axis:'x',from:Math.max(0,col-1),to:Math.min(columns-1,col+1),period:5600+random()*1400,phase:random()*Math.PI*2}:null;
      if(motion)for(let x=motion.from;x<=motion.to;x++)Object.assign(cells[row][x],{dead:true,flaskTier:0});
      Object.assign(cell,{hazard:kind!=='iceBlock',hazardKind:kind,ice:ice?{kind}:null,fungi:fungi?{kind}:null,tech:tech?{kind,double,direction:col===columns-1?-1:1}:null,dead:false,motion,chase:kind==='chaser',flaskTier:0,encounterId:id});
      hazards.push({row,col,kind,encounterId:id});
      encounters.push({id,row,firstRow:row,lastRow:row,zone:Math.min(2,Math.floor(row/ZONE_ROWS)),kind});
    }
    return {hazards,encounters};
  }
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
      const row=8+slot*9-pairShift+Math.floor(random()*2);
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
        // One living seed, not a row already covered in thorns. Prefer an
        // intact column for the two readable growth beats after the hit.
        const preferred=Math.max(0,Math.min(columns-1,guide+(slot%2?-1:1)));
        const host=b=>b&&!b.dead&&!b.special&&!b.flaskTier&&!b.hazard&&!b.planetHazard;
        const hosts=cells[row].map((_,x)=>x).filter(x=>host(cells[row][x]));
        const room=x=>Number(host(cells[row+1]?.[x]))+Number(host(cells[row+2]?.[x]));
        hosts.sort((a,b)=>room(b)-room(a)||Math.abs(a-preferred)-Math.abs(b-preferred));
        col=hosts[0]??preferred;
        if(hosts.length){
          apply(row,col,kind);
          for(let d=1;d<=2;d++){
            const lower=cells[row+d]?.[col];
            if(host(lower))lower.crustGrowthHost=true;
          }
        }
      } else if(kind==='crystalHeart'){
        const count=Math.min(columns,6),first=Math.max(0,Math.min(columns-count,guide-Math.floor(count/2)));
        col=first+Math.floor(count/2);
        firstRow=row-1;lastRow=row+1;
        for(let y=firstRow;y<=lastRow;y++)for(let x=first;x<first+count;x++){
          const layer=y-row;
          apply(y,x,y===row&&x===col?kind:'crystalWall',{link:row,layer,aboveHeart:layer===-1&&x===col});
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
        // A bounded field shares the guide side with its pair but cannot
        // fill the horizontal shaft: there is always open air to either flank.
        const inward=Math.floor(slot/3)%2?-1:1;
        col=Math.max(1,Math.min(columns-2,guide+inward));
        apply(row,col,kind);
      } else {
        col=Math.max(0,Math.min(columns-1,guide+(slot%2?1:-1)));
        apply(row,col,kind,{direction:guide>=col?1:-1});
      }
      hazards.push({row,col,kind,encounterId:row});
      encounters.push({id:row,row,firstRow,lastRow,kind,zone:Math.min(2,Math.floor(row/ZONE_ROWS))});
    }
    return {hazards,encounters};
  }
  function placeVeins(cells,guideCols,random){
    const budgets=[];
    for(let zone=0;zone<3;zone++){
      const target=[57,80,103][zone]+Math.floor(random()*11),first=zone*ZONE_ROWS,end=first+ZONE_ROWS;
      let total=0;
      const candidates=[];
      for(let row=first+2;row<end-1;row++)for(let col=0;col<cells[row].length;col++){
        const b=cells[row][col];
        if(!b.dead&&!b.hazard&&!b.ice&&!b.fungi&&!['crystalWall','crystalHeart'].includes(b.planetHazard?.kind))candidates.push({row,col,rank:random()+Math.abs(col-guideCols[row])*.08});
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
  function build({columns=6,random=Math.random,stage=1,worldId=1,planetInfluence=null}={}){
    if(!Number.isInteger(columns)||columns<6)throw new Error('Descent needs at least six columns');
    const cells=Array.from({length:ROWS},(_,row)=>Array.from({length:columns},(_,col)=>({
      row,col,tier:null,dead:false,path:false,guide:false,branch:false,hazard:false,special:null,flaskTier:0,motion:null,depositId:-1
    })));
    const terrain=typeof module!=='undefined'&&module.exports?require('./biome-terrain.js'):window.SlimeBiomeTerrain;
    const plan=terrain.apply(cells.flat(),{columns,rows:ROWS,random});
    const {hazards,encounters}=planetInfluence===null ? overlayHazards(cells,plan.guideCols,stage,columns,random,worldId)
      : overlayPlanetAnomalies(cells,plan.guideCols,columns,random,worldId,planetInfluence);
    const rewardBudgets=placeVeins(cells,plan.guideCols,random);
    return {rows:ROWS,zoneRows:ZONE_ROWS,cells,...plan,hazards,encounters,deposits:[],rewardBudgets,stage};
  }
  const api=Object.freeze({ROWS,ZONE_ROWS,SECTION_ENDS,ROCK_WEIGHTS,hazardTypes,build});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.SlimeWorld1Descent=api;
})();
