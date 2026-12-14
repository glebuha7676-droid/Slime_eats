/* One gameplay bubble per plant; the tiny bubbles at the mouth are only art. */
(() => {
  'use strict';
  function draw(c,sprite,x,y,w,h,a){
    c.globalAlpha=a;c.drawImage(sprite,x-w*.5,y-h*.5,w,h);
  }
  function field(c,run,b,reduced,opacity,sprite){
    const h=b.planetHazard,cy=run.cameraY;
    if(!sprite?.complete||!sprite.naturalWidth)return;
    const q=window.SlimePlanetHazards.gasBubble(run,b,b.dead?(h.fogDissolveAt??run.planetHazardState.time):undefined);
    if(!q)return;
    const mouth=window.SlimePlanetHazards.plantMouth(b),w=b.w;
    c.save();
    const base=c.globalAlpha*opacity;
    const stretch=reduced?0:Math.sin(q.age*4.8)*.026+Math.sin(q.progress*Math.PI)*.17;
    draw(c,sprite,q.x,q.y-cy,q.radius*2.013*(1-stretch),q.radius*2.013*(1+stretch),base*(.71+.28*q.progress));
    if(!reduced&&!b.dead&&q.age<=.93){
      for(let i=0;i<3;i++){
        const f=(q.age-i*.105)/.59;
        if(f<=0||f>=1)continue;
        const sign=i===1?1:-1, t=Math.sin(Math.PI*f);
        draw(c,sprite,mouth.x+w*sign*(.09+f*.25+i*.042),mouth.y-cy-w*(.02+f*.75),
          w*(.105+f*.11),w*(.113+f*.12),base*t*.68);
      }
    }
    c.restore();
  }
  window.SlimeGasArt=Object.freeze({field});
})();
