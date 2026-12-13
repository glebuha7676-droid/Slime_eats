(() => {
'use strict';
const TAU=Math.PI*2,SIZE=440/6;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rows=Object.fromEntries(Object.entries({
  1:[['gel','#d8ffa8','#75d84e','#2c7d43'],['stone','#ede6ff','#bfaee4','#454262'],['quartz','#ffe7fb','#eb9ef3','#603989']],
  3:[['wafer','#fff1ac','#f3ac48','#895120'],['chocolate','#f8ca98','#bb7449','#643420'],['candy','#fff2bc','#ff618a','#a82552']],
  4:[['ash','#f7dcce','#cfa69e','#6b4847'],['magma','#ffe298','#ff852f','#7c2824'],['basalt','#d5d3ff','#877fa6','#302b46']],
  5:[['cloud','#fffdeb','#bfe6ff','#8d99d0'],['sky','#f7edff','#bca0fb','#655192'],['gold','#fff6bd','#ffc33d','#a75617']],
  6:[['porous','#f2dfff','#bd9cf6','#5b4281'],['veined','#e6ceff','#b589f1','#482d76'],['core','#e9d8ff','#b782f5','#432267']]
}).map(([id,tiers])=>[id,tiers.map(([kind,rim,fill,deep])=>Object.freeze({kind,rim,fill,deep}))]));
function material(world,block){
   if(block.hazard||block.planetHazard||block.special||block.frozen||block.frozenOre
      ||block.elementalSnow||block.elementalSnowflake||block.elementalFrozen||block.elementalGolden
      ||block.glitchInfected||block.visualId)return null;
   const tier=block.tier;
   return rows[world]?.[tier==='hard'?1:tier==='reinforced'?2:tier==='dense'||tier==='soft'?0:-1]||null;
}
function rng(seed){return ()=>{seed|=0;seed=seed+0x6d2b79f5|0;let x=Math.imul(seed^seed>>>15,1|seed);x=x+Math.imul(x^x>>>7,61|x)^x;return ((x^x>>>14)>>>0)/4294967296}}
const chocolateCuts=[
  [[0,0],[.55,0],[.50,.49],[.01,.44],[0,.44]],
  [[.55,0],[1,0],[1,.54],[.50,.49]],
  [[0,.44],[.01,.44],[.50,.49],[.47,1],[0,1]],
  [[.50,.49],[1,.54],[1,1],[.47,1]]
];
const layers=[
  [[0,0],[1,0],[1,.29],[.57,.34],[.24,.25],[0,.34]],
  [[0,.34],[.24,.25],[.57,.34],[1,.29],[1,.65],[.74,.61],[.43,.68],[0,.58]],
  [[0,.58],[.43,.68],[.74,.61],[1,.65],[1,1],[0,1]]
];
const fault=[
  [[0,0],[1,0],[1,.42],[.79,.52],[.51,.49],[.27,.64],[0,.58]],
  [[1,.42],[1,1],[0,1],[0,.58],[.27,.64],[.51,.49],[.79,.52]]
];
function materialBreak(row,add,random,x,y,budget){
  const k=row.kind, facet=['candy','gold','core'].includes(k);
  const fragments=k==='wafer'||k==='basalt'||k==='sky'?layers:k==='chocolate'?chocolateCuts:k==='veined'?fault:facet?radialCuts:slabs;
  const heavy=k==='basalt', floating=k==='sky'||k==='core', windy=k==='cloud', ashy=k==='ash', porous=k==='porous';
  const n=windy||ashy||porous?0:Math.min(budget,fragments.length);
  if(n){
    for(let slot=0;slot<n;slot++){
      const i=Math.floor(slot*fragments.length/n),pts=fragments[i],{px,py}=fragmentCenters.get(pts);
      const a=Math.atan2(py-.5,px-.5),speed=heavy?random(46,81):k==='veined'?random(77,102):random(77,153);
      const swirl=k==='candy'?45:k==='core'?66:0;
      add('tile',x+(px-.5)*SIZE,y+(py-.5)*SIZE,Math.cos(a)*speed-Math.sin(a)*swirl,Math.sin(a)*speed*.54+Math.cos(a)*swirl-(heavy?20:47),heavy?680:floating?210:390,
        heavy?.49:floating?.68:random(.40,.56),SIZE,{pts,px,py,angle:0,spin:random(-5,5)+(k==='candy'?5:k==='core'?-5:0),bounce:heavy?.13:.16,delay:(i%4)*.014,facet,drag:heavy?.96:0});
    }
  }
  const count=({wafer:19,chocolate:9,candy:15,ash:13,magma:16,basalt:13,cloud:11,sky:9,gold:14,porous:13,veined:11,core:15})[k];
  const extras=Math.min(budget-n,count);
  for(let slot=0;slot<extras;slot++){
    const i=Math.floor(slot*count/extras),a=TAU*(i/count)+random(-.28,.28), sp=random(46,141),dx=Math.cos(a),dy=Math.sin(a);
    let kind='crumb',gx=dx*sp,gy=dy*sp*.62-32,gravity=390,life=random(.28,.50),size=random(2.2,5.5),drag=.96,bounce=.08;
    if(windy){kind=i<7?'wisp':'glint';gy=dy*sp*.26-18; gravity=-12;size=i<7?random(10,18):random(1.7,2.4);life=random(.50,.75);drag=.95;bounce=0}
    if(ashy){kind=i<7?'ash':'crumb';gy=i<7?random(-29,-8):gy;gravity=i<7?15:380;size=i<7?random(8,16):size;life=random(.38,.66);bounce=0}
    if(k==='magma'){kind=i<10?'ember':'crumb';gy-=48;gravity=245;life=random(.45,.65)}
    if(k==='basalt'){kind=i<5?'ash':'crumb';gy=i<5?-12:dy*32;gravity=i<5?22:580;size=i<5?random(6,12):size;drag=.92}
    if(k==='candy'){kind=i%3?'needle':'glint';gx-=dy*41;gy+=dx*49;gravity=280}
    if(k==='gold'){kind=i%3?'foil':'glint';gy=-random(30,140);gravity=285}
    if(k==='wafer'){kind=i%5?'crumb':'dust';size=random(1.3,4.4);gravity=530}
    if(k==='chocolate'){kind='crumb';size=random(2.2,4.2);gravity=530;gx*=.62}
    if(k==='sky'){kind=i%3?'foil':'glint';gravity=155;life=random(.40,.62)}
    if(porous){kind=i<7?'pebble':'dust';size=i<7?random(6,11):random(4,8);gravity=180;life=random(.45,.63)}
    if(k==='veined'){kind=i%3?'needle':'glint';gravity=160;gx*=1.24;gy*=.45;size*=.76}
    if(k==='core'){kind=i%4?'needle':'glint';gx-=dy*80;gy+=dx*71;gravity=104;life=random(.45,.66)}
    add(kind,x+dx*random(9,24),y+dy*random(8,24),gx,gy,gravity,life,size,{angle:a,bounce,drag,delay:random(0,.075),u:random(.18,.79),v:random(.18,.79)});
  }
}
function accentImpact(ctx,row,k,t){
  ctx.strokeStyle=row.rim;ctx.fillStyle=row.rim;ctx.lineCap='round';
  if(k==='cloud'||k==='ash'||k==='porous')return;
  if(k==='magma'||k==='veined'){
    ctx.globalAlpha=(1-t)**3*.95;
    ctx.lineWidth=1+2*(1-t);
    ctx.beginPath();ctx.moveTo(-26-25*t,8);ctx.lineTo(-14,-4);ctx.lineTo(3,2);ctx.lineTo(12,-5);ctx.lineTo(27,-5);ctx.lineTo(44+18*t,-16);ctx.stroke();return;
  }
  if(k==='candy'||k==='core'){
    ctx.globalAlpha=(1-t)**2*.81;ctx.rotate(t*(k==='candy'?3.2:-3.6));ctx.lineWidth=3.1-2*t;
    for(let j=0;j<2;j++){ctx.rotate(Math.PI);ctx.beginPath();ctx.ellipse(0,0,24+47*t,15+33*t,0,.24,1.72);ctx.stroke()}
    return;
  }
  if(k==='gold'){
    ctx.globalAlpha=(1-t)**2*.9;ctx.lineWidth=1.6;
    for(let j=0;j<5;j++){
      const a=-2.82+j*.63,len=35+(j%2?34:24)*t;
      ctx.beginPath();ctx.moveTo(Math.cos(a)*(14+22*t),Math.sin(a)*(14+22*t));ctx.lineTo(Math.cos(a)*len,Math.sin(a)*len);ctx.stroke();
    }
    if(t<.46){ctx.globalAlpha=(1-t/.46)*.84;star(ctx,14+25*t,row.rim)}return;
  }
  ctx.globalAlpha=(1-t)**2*.51;ctx.lineWidth=k==='basalt'?2.8:1.55;
  ctx.beginPath();ctx.ellipse(0,k==='basalt'?23:6,21+48*t,6+10*t,0,.19,Math.PI-.19);ctx.stroke();
}
const center=[.47,.53],rimPoints=[[0,0],[.44,0],[1,0],[1,.49],[1,1],[.55,1],[0,1],[0,.46]];
const radialCuts=rimPoints.map((pt,i)=>[center,pt,rimPoints[(i+1)%8]]);
const slabs=[
  [[0,0],[.47,0],[.42,.19],[.48,.43],[.29,.50],[0,.43]],
  [[.47,0],[1,0],[1,.44],[.77,.33],[.63,.43],[.48,.43],[.42,.19]],
  [[0,.43],[.29,.50],[.48,.43],[.61,.64],[.47,1],[0,1]],
  [[.48,.43],[.63,.43],[.77,.33],[1,.44],[1,.75],[.79,.65],[.61,.64]],
  [[.61,.64],[.79,.65],[1,.75],[1,1],[.47,1]]
];
const fadeTimes=Object.freeze({gel:.44,stone:.37,quartz:.37,wafer:.30,chocolate:.30,candy:.45,
   ash:.52,magma:.52,basalt:.41,cloud:.59,sky:.44,gold:.47,porous:.44,veined:.38,core:.49});
const fragmentCenters=new Map([...layers,...slabs,...radialCuts,...fault,...chocolateCuts].map(pts=>[pts,{
  px:pts.reduce((a,p)=>a+p[0],0)/pts.length,py:pts.reduce((a,p)=>a+p[1],0)/pts.length
}]));
function sculptBreak(row,particles,seed,budget){
  const r=rng(seed),random=(a,b)=>a+(b-a)*r();
  const add=(kind,x,y,vx,vy,gravity,life,size,extra={})=>particles.push({
    kind,x,y,vx,vy,gravity,life,maxLife:life,size,angle:random(-.8,.8),spin:random(-8,8),...extra
  });
  const x=0,y=0;
  if(row.kind!=='gel'&&row.kind!=='stone'&&row.kind!=='quartz')return materialBreak(row,add,random,x,y,budget);
  if(row.kind==='gel'){
    const n=Math.min(13,budget);
    for(let slot=0;slot<n;slot++){
      const i=Math.floor(slot*13/n),a=i/13*TAU+random(-.19,.19),speed=random(52,151);
      add(i<7?'gel':'microGel',x+Math.cos(a)*15,y+Math.sin(a)*8,Math.cos(a)*speed,Math.sin(a)*speed*.72-45,
        330,random(.40,.69),i<7?random(5.4,11):random(1.6,4.2),{drag:.96,bounce:i<7?.34:0});
    }
    return;
  }
  const quartz=row.kind==='quartz';
  const fragments=quartz?radialCuts:slabs;
  const n=Math.min(budget,fragments.length);
  for(let slot=0;slot<n;slot++){
    const i=Math.floor(slot*fragments.length/n),pts=fragments[i],{px,py}=fragmentCenters.get(pts);
    const originX=(px-.5)*SIZE,originY=(py-.5)*SIZE;
    const angle=Math.atan2(originY,originX),speed=random(quartz?119:72,quartz?178:118),later=quartz?(i%3)*.016:(i%4)*.014;
    add('tile',x+originX,y+originY,Math.cos(angle)*speed,Math.sin(angle)*speed*.73-46,
      quartz?385:530,random(.44,.62),SIZE,{pts,px,py,angle:0,spin:random(quartz?-5:-8,quartz?5:8),bounce:quartz?.12:.17,delay:later,facet:quartz});
  }
  const num=quartz?13:10;
  const extras=Math.min(budget-n,num);
  for(let slot=0;slot<extras;slot++){
    const i=Math.floor(slot*num/extras),a=TAU*i/num+random(-.27,.27),speed=random(65,quartz?175:132);
    add(quartz?(i%3===0?'glint':'needle'):(i%4===0?'dust':'crumb'),x+Math.cos(a)*14,y+Math.sin(a)*14,
      Math.cos(a)*speed,Math.sin(a)*speed*.65-38,quartz?236:372,random(.25,.55),
      quartz?random(1.8,4.5):random(2.4,6.8),{angle:a,drag:.94,delay:random(0,.035)});
  }
}
function polygon(ctx,pts){ctx.beginPath();for(let i=0;i<pts.length;i++)i?ctx.lineTo(...pts[i]):ctx.moveTo(...pts[i]);ctx.closePath()}
function star(ctx,r,color){
 polygon(ctx,[[0,-r],[r*.24,-r*.22],[r,0],[r*.23,r*.22],[0,r],[-r*.23,r*.22],[-r,0],[-r*.24,-r*.22]]);
 ctx.fillStyle=color;ctx.fill();
}

const fragmentCache=new WeakMap(), brushes=new Map();
const TILE_EDGE=48,BRUSH_EDGE=48;
function canvas(n){
  const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(n,n):document.createElement('canvas');
  c.width=c.height=n;return c;
}
function fragment(row,p,img){
  if(!img?.complete||!img.naturalWidth)return null;
  let cache=fragmentCache.get(img);
  if(!cache){cache=new Map();fragmentCache.set(img,cache)}
  if(cache.has(p.pts))return cache.get(p.pts);
  const c=canvas(TILE_EDGE),g=c.getContext('2d'),n=TILE_EDGE/1.6;
  g.translate(TILE_EDGE/2,TILE_EDGE/2);
  const knots=p.pts.map(([x,y])=>[(x-p.px)*n,(y-p.py)*n]);
  polygon(g,knots);g.lineJoin='round';g.lineWidth=p.facet?1.12:1.55;g.strokeStyle=row.deep;g.stroke();
  g.save();g.clip();g.drawImage(img,-p.px*n,-p.py*n,n,n);
  const face=g.createLinearGradient(-7,-8,8,11);
  face.addColorStop(0,row.rim+(p.facet?'7f':'37'));face.addColorStop(1,row.deep+'65');
  g.fillStyle=face;g.fillRect(-n,-n,n*2,n*2);
  if(p.facet){g.strokeStyle=row.rim+'85';g.lineWidth=.72;g.beginPath();g.moveTo(-14,-3);g.lineTo(13,-9);g.stroke()}
  g.restore();g.beginPath();g.moveTo(...knots[0]);g.lineTo(...knots[1]);
  g.strokeStyle=row.rim;g.lineWidth=.58;g.stroke();
  cache.set(p.pts,c);return c;
}
function brush(row,kind){
  const key=row.kind+':'+kind;
  if(brushes.has(key))return brushes.get(key);
  const art=canvas(BRUSH_EDGE),c=art.getContext('2d'),z=BRUSH_EDGE/6.4;
  c.translate(BRUSH_EDGE/2,BRUSH_EDGE/2);
  if(kind==='gel'||kind==='microGel'){
    const g=c.createRadialGradient(-z*.27,-z*.41,0,0,0,z*1.25);
    for(const [x,k] of [[0,'#f8ffd2'],[.24,row.rim],[.66,row.fill],[1,row.deep]])g.addColorStop(x,k);
    c.beginPath();
    if(kind==='gel'){
      c.moveTo(-z,.12*z);c.bezierCurveTo(-z*.9,-z*.62,-z*.29,-z*1.18,z*.21,-z*.69);
      c.bezierCurveTo(z*.82,-z*.60,z*1.18,-z*.20,z*.93,z*.34);
      c.bezierCurveTo(z*.67,z*.90,z*.16,z*.94,-z*.37,z*.71);
      c.bezierCurveTo(-z*.87,z*.56,-z*1.06,z*.36,-z,.12*z);c.closePath();
    }else c.ellipse(0,0,z*1.04,z*.82,0,0,TAU);
    c.fillStyle=g;c.fill();c.strokeStyle=row.deep;c.lineWidth=.8;c.stroke();
    if(kind==='gel'){c.fillStyle='#fffdd1b5';c.beginPath();c.ellipse(-z*.28,-z*.35,z*.30,z*.12,-.2,0,TAU);c.fill()}
  }else if(kind==='glint')star(c,z*1.55,row.rim);
  else if(kind==='ash'||kind==='wisp'||kind==='dust'){
    const w=kind==='wisp',d=kind==='dust',g=c.createRadialGradient(-z*.16,-z*.19,0,0,0,z*1.14);
    g.addColorStop(0,w?'#fffdf7f0':row.fill+(d?'70':'b8'));g.addColorStop(.52,w?'#e5f5ffb2':row.fill+'7c');g.addColorStop(1,row.fill+'00');
    c.scale(1.34,d?.58:.76);c.fillStyle=g;c.fillRect(-z*1.5,-z*1.5,z*3,z*3);
    if(w){c.strokeStyle='#fbffffbc';c.lineWidth=.8;c.beginPath();c.moveTo(-z*.83,z*.12);c.bezierCurveTo(-z*.7,-z*.56,z*.58,-z*.69,z*.53,-z*.07);c.bezierCurveTo(z*.49,z*.28,z*.07,z*.38,-z*.14,z*.13);c.stroke()}
  }else if(kind==='ember'){
    const g=c.createLinearGradient(-z*3,0,z,0);g.addColorStop(0,'#f9582100');g.addColorStop(.64,'#ff6c26c9');g.addColorStop(1,'#fff5b0');
    polygon(c,[[-z*3,0],[-z*.19,-z*.57],[z*.8,-z*.16],[z*.4,z*.48]]);c.fillStyle=g;c.fill();
  }else if(kind==='foil') {
    polygon(c,[[0,-z*1.4],[z*.82,-z*.1],[z*.23,z*1.2],[-z*.68,z*.4]]);
    c.fillStyle=row.rim;c.fill();c.strokeStyle=row.deep;c.lineWidth=.8;c.stroke();
  }else if(kind==='needle'){
    polygon(c,[[-z*2.2,0],[z*.35,-z*.56],[z*1.8,0],[z*.35,z*.50]]);
    c.fillStyle=row.fill;c.fill();c.strokeStyle=row.rim;c.lineWidth=.8;c.stroke();
  }else if(kind==='pebble'){
    const g=c.createRadialGradient(-z*.20,-z*.32,0,0,0,z);
    g.addColorStop(0,row.rim);g.addColorStop(.45,row.fill);g.addColorStop(1,row.deep);
    c.beginPath();c.ellipse(0,0,z,z*.8,0,0,TAU);c.fillStyle=g;c.fill();c.strokeStyle=row.deep;c.lineWidth=.8;c.stroke();
    c.fillStyle=row.deep+'9d';c.beginPath();c.ellipse(z*.12,-z*.07,z*.35,z*.23,.21,0,TAU);c.fill();
  }else{
    polygon(c,[[-z*.9,-z*.32],[z*.2,-z*.76],[z*.86,z*.25],[-z*.25,z*.65]]);
    c.fillStyle=row.fill;c.fill();c.strokeStyle=row.deep;c.lineWidth=.8;c.stroke();
  }
  brushes.set(key,art);return art;
}
const warmedWorlds=new Set();
function prewarm(world){
  if(warmedWorlds.has(world))return;
  const kinds=rows[world];
  if(!kinds)return;
  window.SlimeCrackOverlays?.prewarm(kinds.map(row=>row.kind));
  // Bake exactly the authored paint strokes for this biome before the player
  // hits a wall; do not generate or spawn any gameplay particles here.
  const probes=[];
  for(const row of kinds){
    probes.length=0;
    sculptBreak(row,probes,1873,28);
    for(const particle of probes)if(particle.kind!=='tile')brush(row,particle.kind);
  }
  warmedWorlds.add(world);
}
const empty=Object.freeze({particles:Object.freeze([]),impact:null});
function emit(block,row,{sprite,budget,delay=0,low=false,accent=true,normalX=0,normalY=-1}){
  if(!budget)return empty;
  const particles=[],x=block.x+block.w/2,y=block.y+block.h/2,scale=block.w/SIZE;
  const seed=Math.imul(block.id|0,1873)+Math.imul(Math.round(block.y)|0,1741)+103;
  // The chosen sample count bounds allocation, baking and trig, not just draw calls.
  sculptBreak(row,particles,seed,budget);
  for(const p of particles){
    const type=p.kind,tile=type==='tile';
    const art=tile?fragment(row,p,sprite):brush(row,type);
    p.art=art||brush(row,'crumb'); p.fx=art?type:'crumb'; p.kind='terrainFracture';
    p.x=x+p.x*scale;p.y=y+p.y*scale;p.floor=y+94*scale;
    p.vx=(p.vx-normalX*23)*scale;p.vy=(p.vy+(normalY===-1?0:-normalY*16))*scale;
    p.gravity*=scale;
    const mist=type==='ash'||type==='dust'||type==='wisp';
    p.size=(tile?(art?1.6*SIZE:4.7*6.4):p.size*6.4)*scale*(mist?.95:tile?.84:.88);
    p.delay=(p.delay||0)+delay;p.color=row.fill;
    p.low=low;
    p.pts=null;
  }
  const life=fadeTimes[row.kind];
  const impact=accent?{type:'terrainFracture',material:row.kind,x,y,scale,row,delay,low,life,maxLife:life}:null;
  return {particles,impact};
}
function tick(p,dt){
  p.vy+=p.gravity*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
  if(p.drag)p.vx*=p.drag**(dt*60);
  if(p.bounce&&p.y>p.floor&&p.vy>0){p.y=p.floor;p.vy*=-p.bounce;p.vx*=.69;if(Math.abs(p.vy)<10)p.bounce=0}
  if(!p.low)p.angle+=(p.spin||0)*dt;
}
function drawParticle(c,p,y){
  const l=clamp(p.life/p.maxLife,0,1),t=1-l,kind=p.fx;
  let sx=1,sy=1,angle=p.angle;
  if(kind==='gel'||kind==='microGel')sy=kind==='gel'?1+.27*Math.sin(t*7):1;
  else if(kind==='ash'||kind==='dust')sx=sy=.72+1.66*t;
  else if(kind==='wisp'){angle=0;sx=1.25+t*.88;sy=.85+t*.31}
  else if(kind==='ember')angle=Math.atan2(p.vy,p.vx);
  else if(kind==='foil')sx=Math.max(.12,Math.abs(Math.cos(t*10+(p.u||0)*4)));
  else if(kind==='glint')sx=.68+.32*Math.sin((1-l)*14);
  const w=p.size*sx,h=p.size*sy;
  if(p.low||angle===0){
    c.globalAlpha=Math.min(1,l*2.35);
    c.drawImage(p.art,p.x-w/2,y-h/2,w,h);
    return;
  }
  c.save();c.globalAlpha=Math.min(1,l*2.35);c.translate(p.x,y);c.rotate(angle);
  c.drawImage(p.art,-w/2,-h/2,w,h);c.restore();
}
function drawImpact(ctx,p,cam){
  const t=1-clamp(p.life/p.maxLife,0,1),row=p.row;
  ctx.translate(p.x,p.y-cam);ctx.scale(p.scale,p.scale);
  if(p.low)ctx.globalAlpha*=.75;
  if(p.material==='gel'){
    ctx.globalAlpha=(1-t)**1.8*.66;ctx.strokeStyle=row.rim;ctx.lineWidth=2.2*(1-t)+.3;
    ctx.beginPath();ctx.ellipse(0,5,21+47*t,10+19*t,0,0,TAU);ctx.stroke();
    ctx.globalAlpha=(1-t)**3*.33;ctx.fillStyle=row.fill;
    ctx.beginPath();ctx.ellipse(0,5,21+29*t,10+13*t,0,0,TAU);ctx.fill();
  }else if(p.material==='quartz'){
    ctx.globalAlpha=(1-t)**2;ctx.strokeStyle='#fbe0ff';ctx.lineWidth=2.2*(1-t)+.4;ctx.lineCap='round';
    for(const a of [-.26,2.88,-1.62]){
      ctx.beginPath();ctx.moveTo(Math.cos(a)*(12+27*t),Math.sin(a)*(12+27*t));ctx.lineTo(Math.cos(a)*(50+46*t),Math.sin(a)*(50+46*t));ctx.stroke();
    }
    if(t<.44){ctx.globalAlpha=(1-t/.44)*.9;star(ctx,21+t*28,'#fff6ff')}
  }else if(p.material==='stone'){
    ctx.globalAlpha=(1-t)**2*.38;ctx.strokeStyle=row.rim;ctx.lineWidth=1.8;
    ctx.beginPath();ctx.ellipse(0,9,24+55*t,7+11*t,0,.1*Math.PI,.9*Math.PI);ctx.stroke();
  }else accentImpact(ctx,row,p.material,t);
}
window.SlimeTerrainFracture=Object.freeze({material,prewarm,emit,tick,drawParticle,drawImpact});
})();
