/*
 * The two halves share one authored picture frame and fit in body space.
 * Coordinates are measured on the game avatar at r=172, origin (380,416).
 * Relative to the plain slime, the absolute forms use a shallower ellipse
 * at their crest base: tips remain visible and the two eyes stay clear.
 */
(() => {
  'use strict';
  const fit=(x,y,w,angle,scaleY)=>Object.freeze([x,y,w,angle,Object.freeze({angle,scaleY})]);
  const poses=Object.freeze({
    classic:fit(380,301,245,-.03,1),
    fire:fit(380,301,245,-.03,1),
    fireWarm:fit(380,306,241,-.025,.93),
    fireVolcano:fit(380,309,238,-.025,.89),
    fireUltra:fit(380,315,234,-.025,.84),
    frost:fit(380,306,241,-.03,.96),
    frostChilled:fit(380,308,237,-.025,.94),
    frostFreezing:fit(380,318,235,-.025,.83),
    frostUltra:fit(380,325,228,-.025,.76),
    electric:fit(380,306,241,-.03,.96),
    electricSparks:fit(380,312,236,-.02,.87),
    electricCharged:fit(380,319,239,-.005,.83),
    electricUltra:fit(380,333,239,.01,.74),
    technoUltra:fit(380,317,242,-.025,.85),
    psionicsUltra:fit(380,320,235,-.013,.84),
    sporesUltra:fit(380,315,240,-.025,.86),
    anomalyAbsolute:fit(380,324,235,-.025,.83),
    infinity:fit(380,315,241,-.025,.86)
  });
  const draw=(name)=>(ctx,{radius,bodyVariant},{fitSprite})=>{
    const [x,y,w,,options]=window.SlimeWearableFormFit?.get(bodyVariant).wreath||poses[bodyVariant]||poses.classic;
    fitSprite(ctx,name,radius,x,y,w,options);
  };
  window.SlimeFlowerCrownFit=Object.freeze({
    poses,drawBehind:draw('flower-crown-back'),drawFront:draw('flower-crown-front')
  });
})();
