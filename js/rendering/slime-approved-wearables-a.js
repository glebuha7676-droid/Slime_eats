/* Approved layered prototype artwork. Reference center (380, 416), radius 172. */
(() => {
  'use strict';
  const files = Object.freeze({
    angelHalo: Object.freeze(['legacy-angel-halo','legacy-angel-wing','legacy-angel-glint']),
    devilHorns: Object.freeze(['legacy-devil-horn-left','legacy-devil-horn-right','legacy-devil-tail']),
    makeup: Object.freeze(['legacy-makeup-lash','legacy-makeup-lip']),
    mouseEars: Object.freeze(['legacy-mouse-ear'])
  });
  const classicalEar = [265,277,128];
  // Small shoulder clearance adjustments, measured from the unadorned game renders.
  // Art from the newer larger-ear pack. There's no ribbon or headband layer.
  const earFit = Object.freeze({
    fireUltra:[263,286,126,497,282], frostUltra:[263,285,125,497,283],
    electricUltra:[263,314,123], electricCharged:[265,291,125], frostFreezing:[265,294,125],
    psionicsBudding:[238,261,123], psionicsCrowned:[239,243,121], psionicsUltra:[222,223,120],
    sporesStage1:[250,253,125,505,260], sporesStage2:[243,251,125,511,260],
    sporesUltra:[250,275,125], technoUltra:[265,270,125], infinity:[235,259,126],
    anomalyBase:[265,289,125], anomalyEvolved:[265,288,125], anomalyAbsolute:[265,287,125],
    phantomShifting:[265,285,125], phantomUltra:[265,295,125], glitchUltra:[265,272,125]
  });
  const standardHorns = [300,273,66];
  const hornFit = Object.freeze({
    fireUltra:[292,280,68,468,270], frostUltra:[296,272,64], electricUltra:[294,303,64],
    electricCharged:[304,283,66], frostFreezing:[304,291,64],
    psionicsBudding:[280,231,63], psionicsCrowned:[280,224,62], psionicsUltra:[246,220,63],
    sporesStage1:[282,250,64,469,272], sporesStage2:[279,247,64,470,269],
    sporesUltra:[302,255,66], technoUltra:[302,261,65], infinity:[289,237,65,473,243],
    anomalyBase:[298,280,65], anomalyEvolved:[298,280,65], anomalyAbsolute:[298,279,65],
    phantomShifting:[299,284,64], phantomUltra:[299,287,64], glitchUltra:[294,263,63]
  });
  const haloFit = Object.freeze({
    fireUltra:[376,185,173], frostUltra:[380,199,177], electricUltra:[380,197,174],
    psionicsBudding:[380,213,181], psionicsCrowned:[380,211,183], psionicsUltra:[380,192,185],
    sporesUltra:[380,185,183], technoUltra:[380,199,180], infinity:[373,192,176],
    glitchUltra:[380,197,174], cosmosUltra:[380,206,176]
  });
  const wingFit = Object.freeze({
    fireUltra:[222,454,119], frostUltra:[224,459,119], electricUltra:[228,459,114],
    psionicsUltra:[222,462,115], sporesStage2:[212,453,122], phantomUltra:[211,459,121],
    anomalyAbsolute:[227,460,116], infinity:[225,445,116]
  });
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const sway = o => clamp((o.tipX || 0) * 172 / o.radius, -30, 30);
  function drawWings(ctx,o,h) {
    const [rootX, rootY, width] = wingFit[o.bodyVariant] || [225,454,118];
    const moving = !h.motion?.matches;
    const fall = moving ? clamp((Number(o.fallSpeed) || 0) / 650, -.25, 1) : 0;
    for (const side of [-1,1]) {
      const pinX = side < 0 ? rootX : 760-rootX;
      const t = (Number(o.timestamp) || 0) / 159 + side * .11;
      // Changing speed changes amplitude and rake, not oscillator phase, so
      // collisions or momentary stalls cannot abruptly snap the wings.
      const wave = moving ? Math.sin(t) : 0;
      const a = side * (-.08 + fall * .22 + wave * (.135 + .08 * Math.abs(fall)));
      const scaleY = 1 + .11 * wave;
      const dx = side * width * .40, dy = -width * .075 * scaleY;
      h.fitSprite(ctx,'legacy-angel-wing',o.radius,
        pinX + dx * Math.cos(a) - dy * Math.sin(a),
        rootY + dx * Math.sin(a) + dy * Math.cos(a),
        width,{mirror:side>0,angle:a,scaleY});
    }
  }
  function drawTail(ctx,o,h) {
    const t = Number(o.timestamp) || 0;
    const a = h.motion?.matches ? -.035 : Math.sin(t/360)*.083-.035;
    const pinX = 524, pinY = o.bodyVariant==='infinity'?498:523;
    const w=148, dx=w*.40, dy=-w*.30;
    h.fitSprite(ctx,'legacy-devil-tail',o.radius,pinX+dx*Math.cos(a)-dy*Math.sin(a),
      pinY+dx*Math.sin(a)+dy*Math.cos(a),w,{angle:a});
  }
  function drawBehind(ctx,id,o,h) {
    if (!h?.fitSprite || !(o.radius > 0)) return;
    if (id==='angelHalo') {
      drawWings(ctx,o,h);
      const [x,y,w] = haloFit[o.bodyVariant] || [380,209,176];
      const t = Number(o.timestamp) || 0, moving = !h.motion?.matches;
      const bob = moving ? Math.sin(t/415)*4.3 : 0;
      const tilt = moving ? Math.sin(t/620)*.035 : 0;
      const shift = sway(o)*.55;
      // Behind the silhouette: the tall flames/crest can stick through the ring.
      h.fitSprite(ctx,'legacy-angel-halo',o.radius,x+shift,y+bob,w,{angle:tilt});
      if (moving) {
        const phase = ((t % 3300) + 3300) % 3300 / 3300;
        const alpha = phase>.25&&phase<.54 ? Math.sin((phase-.25)/.29*Math.PI)**2*.70 : 0;
        if (alpha>.02) h.fitSprite(ctx,'legacy-angel-glint',o.radius,x+shift+w*.35,y+bob-7,17,
          {opacity:alpha,angle:phase*.9});
      }
    } else if (id==='devilHorns') drawTail(ctx,o,h);
    else if (id==='mouseEars') {
      const [x,y,w,x2=760-x,y2=y] = earFit[o.bodyVariant] || classicalEar;
      const shift = sway(o)*.33;
      h.fitSprite(ctx,'legacy-mouse-ear',o.radius,x+shift,y,w,{angle:-.13});
      h.fitSprite(ctx,'legacy-mouse-ear',o.radius,x2+shift,y2,w,{angle:.13,mirror:true});
    }
  }
  const restingSmile = new Set(['idle','focused','pleased','petting','savoring','joy']);
  function nativeMouth(id,o) {
    return id !== 'makeup' || !o?.cuteV2 || !!o.mouthStyle || !restingSmile.has(o.emotion);
  }
  function drawBodyFront(ctx,id,o,h) {
    if (!h?.fitSprite || !(o.radius > 0)) return;
    if (id==='devilHorns') {
      const [x,y,w,x2=760-x,y2=y] = hornFit[o.bodyVariant] || standardHorns;
      const shift = sway(o)*.4;
      h.fitSprite(ctx,'legacy-devil-horn-left',o.radius,x+shift,y,w,{angle:-.065});
      h.fitSprite(ctx,'legacy-devil-horn-right',o.radius,x2+shift,y2,w,{angle:.065});
    }
  }
  function drawFace(ctx,id,o,h) {
    if (id!=='makeup' || !h?.faceSprite || !(o.radius > 0)) return;
    const isNano = o.bodyVariant==='technoUpgraded'||o.bodyVariant==='technoUltra';
    const closed = o.blink || o.eyeClosure > .55 ||
      o.emotion==='anticipating'||o.emotion==='petting'||o.emotion==='pleased'||o.emotion==='savoring'||o.emotion==='chewing';
    if (o.emotion!=='hurt' && o.emotion!=='impact') {
      const y = o.cuteV2 ? (closed ? 394 : 373) : (closed ? 409 : 394);
      const width = closed ? 54 : o.cuteV2 ? 86 : 74;
      const x = o.cuteV2 ? 323 : 329;
      h.faceSprite(ctx,'legacy-makeup-lash',o,x,y,width,
        {angle:closed ? .055 : .035,opacity:closed ? .8 : 1,scaleY:closed ? .64 : 1});
      // Techno wears the familiar left lash but keeps the right cyber eye clear.
      if (!isNano) h.faceSprite(ctx,'legacy-makeup-lash',o,760-x,y,width,
        {angle:closed ? -.055 : -.035,mirror:true,opacity:closed ? .8 : 1,scaleY:closed ? .64 : 1});
    }
    if (!nativeMouth(id,o) && (!h.has || h.has('legacy-makeup-lip'))) {
      const lift=o.emotion==='joy'||o.emotion==='petting'||o.emotion==='pleased';
      h.faceSprite(ctx,'legacy-makeup-lip',o,380,lift?475:478,lift?72:62,
        {scaleY:o.emotion==='savoring' ? .61 : 1});
    }
  }
  window.SlimeApprovedWearablesA = Object.freeze({files,drawBehind,drawBodyFront,drawFace,nativeMouth});
})();
