/* One compact cloud, shared footprint with the simulation. No frame or mask. */
(() => {
  'use strict';
  function field(c,run,b,reduced,opacity,sprite){
    const cloud=b.planetHazard.zone;
    if(!cloud?.gas||!sprite?.complete||!sprite.naturalWidth)return;
    const t=reduced?0:run.planetHazardState.time;
    const breath=reduced?0:Math.sin(t*2.35+(b.id||0)*.47);
    const w=cloud.w*(1.015+.025*breath),h=cloud.h*(1.015-.027*breath);
    c.save();
    c.globalAlpha*=opacity*(.88+.055*breath);
    c.translate(cloud.x+cloud.w*.5,cloud.y+cloud.h*.5-run.cameraY);
    if(b.planetHazard.direction===-1)c.scale(-1,1);
    c.drawImage(sprite,-w*.5,-h*.5,w,h);
    c.restore();
  }
  window.SlimeGasArt=Object.freeze({field});
})();
