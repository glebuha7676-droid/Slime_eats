/*
 * Approved novelty wearables. Art remains sprite-only; all coordinates use
 * the original game's r=172 reference avatar at (380,416). Face items follow
 * the native eyes/mouth deformation; hats and gloves follow the body.
 */
(() => {
  'use strict';
  const baseBows = Object.freeze([[287,306],[473,306]]);
  const freeze = x=>Object.freeze(x);
  const files=freeze({
    royalCirclet:freeze(['legacy-circlet']),
    sideBows:freeze(['legacy-bow']),
    clownNose:freeze(['legacy-clown-nose']),
    hypnoGlasses:freeze(['legacy-hypno-icon']),
    prankGlasses:freeze(['legacy-prank']),
    sixSeven:freeze(['legacy-six-hand','legacy-seven-hand','legacy-six-digit','legacy-seven-digit'])
  });
  const circumference=freeze({
    fireUltra:[322,211,.88],frostUltra:[331,213,.83],electricUltra:[334,220,.83],
    psionicsBudding:[337,205,.69],psionicsCrowned:[342,202,.65],psionicsUltra:[349,207,.56]
  });
  const forms=o=>window.SlimeWearableFormFit?.get(o.bodyVariant);
  const clock=o=>Number.isFinite(o.timestamp)?o.timestamp:0;
  const drawBehind=()=>{};
  function drawFront(ctx,id,o,h) {
    const {fitSprite}=h,r=o.radius,body=o.bodyVariant;
    if(id==='royalCirclet') {
      const map=forms(o),wreath=map?.wreath;
      const [y,w,scaleY]=circumference[body]||[wreath ? Math.min(347,wreath[1]+15) : 317,
        wreath ? Math.min(221,wreath[2]*.89) : 218,
        wreath ? Math.max(.60,wreath[4].scaleY) : 1];
      fitSprite(ctx,'legacy-circlet',r,380,y,w,{scaleY});
      return;
    }
    if(id==='sideBows') {
      const map=forms(o),row=map?.catEars||baseBows;
      const narrow=map?.group==='antenna'||map?.group==='spores';
      row.forEach(([x,y],i)=>fitSprite(ctx,'legacy-bow',r,380+(x-380)*.94,y+6,narrow?71:78,
        {angle:i===0?-.19:.20,mirror:i===1}));
      return;
    }
    if(id!=='sixSeven')return;
    if(!files.sixSeven.every(h.has))return;
    const phase=h.motion?.matches?0:Math.sin(clock(o)*Math.PI*2/1450);
    const cups=forms(o)?.headphones?.[2];
    for(const [side,key] of [[-1,'six'],[1,'seven']]){
      const balance=side*phase; // Both sides remain readable; one hand rises while the other lowers.
      const edge=cups ? cups[side>0?1:0]+side*7 : 380+side*171;
      const x=edge+side*Math.max(0,balance)*2.5;
      const handY=476+balance*12;
      fitSprite(ctx,'legacy-'+key+'-hand',r,x,handY,101,{angle:side*.07+balance*.16});
      fitSprite(ctx,'legacy-'+key+'-digit',r,x+side*2,handY-42+balance*3,50,{angle:-side*.03+balance*.10});
    }
  }

  function drawFace(ctx,id,o,{faceSprite}) {
    switch(id){
      case 'clownNose':
        faceSprite(ctx,'legacy-clown-nose',o,380,453,41);
        break;
      case 'hypnoGlasses':
        faceSprite(ctx,'legacy-hypno-icon',o,380,417,234);
        break;
      case 'prankGlasses':
        faceSprite(ctx,'legacy-prank',o,380,427,234);
        break;
    }
  }

  window.SlimeApprovedWearablesB=freeze({
    files,drawBehind,drawFront,drawFace,coversEyes:id=>id==='hypnoGlasses'
  });
})();
