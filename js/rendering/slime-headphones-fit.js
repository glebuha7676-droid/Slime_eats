/* Purple headset: real raster pieces mounted to each native silhouette. */
(() => {
  'use strict';
  const files = Object.freeze(['headphones-band', 'headphones-ear', 'headphones-cup', 'headphones-mic', 'headphones-shoulder']);
  // Face basis is x=380, y=416, r=172. Earcups and mic belong on the body pass,
  // not in the animated pupil/mouth pass (that would jiggle the microphone along with a bite).
  const fits = Object.freeze({
    classic:       [[380,341,345],[278,274,96,-.040],[217,543,440,79],[491,468,113],false],
    fireUltra:     [[380,333,367],[272,266,95,-.065],[211,549,442,79],[499,470,113],true],
    frostUltra:    [[380,341,354],[273,274,91,-.037],[211,549,447,76],[498,473,110],true],
    electricUltra: [[380,349,340],[281,289,90,-.031],[220,540,448,75],[490,475,109],true]
  });
  const forBody = key => window.SlimeWearableFormFit?.get(key).headphones || fits[key] || fits.classic;
  function drawRear(ctx, o, {fitSprite}) {
    if (!fitSprite || !(o.radius > 0)) return;
    const r=o.radius, [band,[x,y,w,angle], , ,hasOverlap] = forBody(o.bodyVariant);
    fitSprite(ctx, 'headphones-ear', r, x, y, w, {angle});
    fitSprite(ctx, 'headphones-ear', r, 760-x, y, w, {angle:-angle,mirror:true});
    // Absolute flames and shards can break through the middle of the band.
    if (hasOverlap) fitSprite(ctx, 'headphones-band', r, ...band);
  }
  function drawFront(ctx, o, {fitSprite}) {
    if (!fitSprite || !(o.radius > 0)) return;
    const r=o.radius, [band, ,[left,right,y,w],mic,hasOverlap] = forBody(o.bodyVariant);
    if (!hasOverlap) fitSprite(ctx, 'headphones-band', r, ...band);
    else {
      // Same painted band, feathered only at its shoulder tips. Its depth seam disappears
      // beneath both the actual crest sprite and the physical cup instead of clipping.
      fitSprite(ctx, 'headphones-shoulder', r, ...band);
    }
    fitSprite(ctx, 'headphones-cup', r, left, y, w, {angle:.025});
    fitSprite(ctx, 'headphones-cup', r, right, y, w, {angle:-.025,mirror:true});
    fitSprite(ctx, 'headphones-mic', r, ...mic);
  }
  window.SlimeHeadphonesFit = Object.freeze({files,drawRear,drawFront});
})();
