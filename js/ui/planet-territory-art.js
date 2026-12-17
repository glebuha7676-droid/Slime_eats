/* Approved four-region world art. Static phases are baked; only an active
   reveal prepares the exact same live painter. No work is done in a mine. */
(() => {
 'use strict';
 const cell=384,N=512;
 const atlasPaths=Object.freeze({
  home:'assets/worlds/slime/planet-clearing-atlas.webp',
  candy:'assets/worlds/candy/planet-clearing-atlas.webp',
  desert:'assets/worlds/sky/planet-clearing-atlas.webp',
  magma:'assets/worlds/magma/planet-clearing-atlas.webp'
 });
 const influencedPaths=Object.freeze({
  home:'assets/worlds/slime/planet-influence-100.webp',candy:'assets/worlds/candy/planet-territory.webp',
  desert:'assets/worlds/sky/planet-territory.webp',magma:'assets/worlds/magma/planet-territory.webp'
 });
 const lookup={candy:'candy',desert:'sky',magma:'magma'};
 const loads=new Map(),painted=new WeakMap(),requests=new WeakMap();
 let motion=null,waiting=null,scratch=null;
 const idOf=p=>typeof p==='string'?p:p?.id;
 const enabled=p=>Object.hasOwn(atlasPaths,idOf(p));
 const count=hp=>hp<=0?4:hp<=25?3:hp<=50?2:hp<=75?1:0;
 const name=(p,i)=>{const id=idOf(p);return (id==='home'?window.FloraVariantA?.zones:window.PlanetZoneDefs?.[lookup[id]]?.zones)?.[i]?.name||'';};
 function load(path){
  if(loads.has(path))return loads.get(path);
  const rec={image:null,p:null};
  const im=new Image();im.decoding='async';im.src=window.SlimeGameAssets?.versionedAsset(path)||path;
  rec.p=im.decode().then(()=>{rec.image=im;return im;},()=>null);
  loads.set(path,rec);return rec;
 }
 function prepare(p,animate=false){
  const id=idOf(p);if(!enabled(id))return Promise.resolve(false);
  const atlas=load(atlasPaths[id]).p;
  if(!animate||motion?.id===id)return atlas.then(Boolean);
  if(waiting?.id===id)return waiting.promise;
  const entry={id,promise:null};waiting=entry;
  entry.promise=Promise.all([atlas,load(influencedPaths[id]).p]).then(([preview,hot])=>{
   if(waiting!==entry||!hot||!preview)return Boolean(preview);
   try {
    // The last atlas tile is the approved terrain already registered to the
    // old silhouette. Never warp a globe on a phone's main thread.
    const clean=document.createElement('canvas');clean.width=clean.height=N;
    clean.getContext('2d').drawImage(preview,cell,cell,cell,cell,0,0,N,N);
    const model=id==='home'?null:window.PlanetClearRender.prepare(window.PlanetZoneDefs[lookup[id]],clean,hot,true);
    motion={id,clean,hot,model};
   }catch(error){console.warn('Territory motion unavailable',error);}
   return true;
  }).finally(()=>{if(waiting===entry)waiting=null;});
  return entry.promise;
 }
 function tile(ctx,im,n){
  ctx.drawImage(im,(n%3)*cell,Math.floor(n/3)*cell,cell,cell,0,0,cell,cell);
 }
 function show(card,p,cleared,{progress=null,effects=true}={}){
  const id=idOf(p);
  if(!card||!enabled(id))return false;
  const n=Math.max(0,Math.min(4,cleared|0));
  const q=progress===null?null:Math.round(Math.max(0,Math.min(1,progress))*54)/54;
  const next={id,n,progress:q,effects};requests.set(card,next);
  const record=load(atlasPaths[id]);
  if(!record.image){
   record.p.then(im=>{if(im&&card.isConnected&&requests.get(card)===next)show(card,id,n,next);});
   return false;
  }
  let layer=card.querySelector('.planet-territory-image');
  if(!layer){
   layer=document.createElement('canvas');layer.width=layer.height=cell;
   layer.className='planet-image planet-territory-image';layer.setAttribute('aria-hidden','true');
   const sphere=card.querySelector('.planet-sphere');
   sphere.insertBefore(layer,sphere.querySelector('.planet-unknown'));
  }
  const key=id+':'+n+':'+q+':'+effects+':'+(motion?.id===id);
  if(painted.get(layer)===key)return true;
  painted.set(layer,key);
  const g=layer.getContext('2d');g.clearRect(0,0,cell,cell);
  if(q!==null&&q>0&&q<1&&n<4&&motion?.id===id){
   if(!scratch){scratch=document.createElement('canvas');scratch.width=scratch.height=N;}
   const ctx=scratch.getContext('2d');ctx.clearRect(0,0,N,N);
   if(id==='home')window.FloraVariantA.draw(ctx,motion.clean,motion.hot,{cleared:n,progress:q,size:N,effects,alreadyRegistered:true});
   else window.PlanetClearRender.render(ctx,motion.model,n,q,false,effects);
   g.imageSmoothingQuality='high';g.drawImage(scratch,0,0,cell,cell);
  } else if(q!==null&&q>0&&q<1&&n<4){
   g.save();g.globalAlpha=1-q;tile(g,record.image,n);
   g.globalCompositeOperation='lighter';g.globalAlpha=q;tile(g,record.image,n+1);g.restore();
  } else tile(g,record.image,Math.min(4,n+(q===1?1:0)));
  card.classList.add('has-territory-art');
  card.dataset.territoryCleared=String(Math.min(4,n+(q===1?1:0)));
  if(q===null)delete card.dataset.territoryProgress;
  else card.dataset.territoryProgress=String(q);
  return true;
 }
 window.SlimeTerritoryArt=Object.freeze({enabled,count,prepare,show,name});
})();
