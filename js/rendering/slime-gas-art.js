/* Each visible puff matches an individual contact ellipse. No zone overlay. */
(() => {
  'use strict';
  function field(c,run,b,reduced,opacity,sprite){
    const clouds=b.planetHazard.zone?.clouds;
    if(!clouds||!sprite?.complete||!sprite.naturalWidth)return;
    const t=reduced?0:run.planetHazardState.time;
    for(let i=0;i<clouds.length;i++){
      const p=clouds[i],phase=t*2.1+i*1.9+(b.id||0)*.32;
      const breathe=reduced?0:Math.sin(phase);
      const width=p.rx*(2.14+.07*breathe),height=p.ry*(2.30-.09*breathe);
      c.save();c.translate(p.x,p.y-run.cameraY);
      if(p.flip)c.scale(-1,1);
      c.globalAlpha*=opacity*(.86+.10*breathe);
      c.drawImage(sprite,-width*.5,-height*.5,width,height);c.restore();
    }
  }
  window.SlimeGasArt=Object.freeze({field});
})();
