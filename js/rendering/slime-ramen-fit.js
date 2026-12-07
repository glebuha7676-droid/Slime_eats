/* Reference-avatar anchors: [center X, center Y, width, tilt radians], on r=172 at (380,416).
   Always draw these behind the body: the head hides the bottom of the cup. */
(() => {
  'use strict';
  const fit=(x,y,w,angle)=>Object.freeze([x,y,w,angle]);
  window.SlimeRamenFit=Object.freeze({
    classic:fit(464,286,128,.22),
    fireUltra:fit(471,288,134,.23),
    frostUltra:fit(472,300,129,.32),
    electricUltra:fit(479,322,130,.31),
    fireVolcano:fit(466,291,130,.24),
    frostFreezing:fit(472,300,129,.32),
    electricCharged:fit(457,298,127,.23),
    technoUltra:fit(474,292,132,.26),
    psionicsUltra:fit(477,328,128,.34),
    sporesUltra:fit(473,290,137,.27),
    anomalyAbsolute:fit(472,300,129,.32),
    infinity:fit(481,292,136,.37)
  });
})();
