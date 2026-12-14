/* Painted Sky Planet sprites, with warnings owned by the collision simulation. */
(() => {
  'use strict';
  const base='assets/worlds/sky/hazards/canopy-crystal-';
  const paths={bomb:base+'druse.webp',vent:base+'vent.webp',spires:base+'spires.webp',
    heart:base+'heart.webp',tile:base+'candy.webp',shard:base+'shard.webp'};
  const sprites={},TAU=Math.PI*2;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>1-(1-clamp(x))**3;
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const W=()=>window.SlimePlanetHazards;
  let cold,heat;
  function preload(){
    for(const [key,path] of Object.entries(paths)){
      if(sprites[key])continue;
      const i=new Image();i.decoding='async';i.src=window.SlimeGameAssets?.versionedAsset(path)||path;sprites[key]=i;
    }
    return Object.values(sprites);
  }
  function art(c,key,x,y,w,h=w,fit=false){
    const i=sprites[key];if(!i?.complete||!i.naturalWidth)return false;
    if(fit){const k=Math.min(w/i.naturalWidth,h/i.naturalHeight);w=i.naturalWidth*k;h=i.naturalHeight*k;}
    c.drawImage(i,x-w/2,y-h/2,w,h);return true;
  }
  function radial(warm){
    const cached=warm?heat:cold;if(cached)return cached;
    const im=document.createElement('canvas');im.width=im.height=96;
    const d=im.getContext('2d'),g=d.createRadialGradient(48,48,0,48,48,48);
    const colors=warm?['#fff2c7','#ffab58aa','#ff626859','#eb397900']:['#eafffb','#b0ffb3c8','#33db916b','#126b5c00'];
    for(const [i,t] of [0,.23,.55,1].entries())g.addColorStop(t,colors[i]);
    d.fillStyle=g;d.fillRect(0,0,96,96);
    if(warm)heat=im;else cold=im;return im;
  }
  function glow(c,x,y,w,h,alpha,warm=false){
    if(alpha<.005)return;
    const was=c.globalAlpha;c.globalAlpha=was*clamp(alpha);
    c.drawImage(radial(warm),x-w/2,y-h/2,w,h);c.globalAlpha=was;
  }
  function fallback(c,x,y,w,h){
    c.fillStyle='#187caa';c.strokeStyle='#7ce3f7';c.lineWidth=2;
    c.beginPath();c.roundRect(x-w*.40,y-h*.39,w*.80,h*.78,w*.14);c.fill();c.stroke();
  }
  function crust(c,run,b,sy,reduced){
    const h=b.planetHazard,w=b.w,t=run.planetHazardState.time,beat=reduced?.28:.28+.25*Math.sin(t*3.1+b.id*.3);
    const x=b.x+w*.5,y=sy+b.h*.5;
    c.save();c.translate(x,y);
    glow(c,0,b.h*.24,w*.92,b.h*.43,beat*.42);
    if(h.variant===1)c.scale(-1,1);
    // Keep the approved painted cracks and cloud base, but compose it
    // as a squat one-tile block with breathing room on all four sides.
    if(!art(c,'bomb',0,b.h*.027,w*.94,b.h*.92))fallback(c,0,0,w,b.h);
    glow(c,w*.07,-b.h*.12,w*.39,b.h*.40,.12+beat*.31);
    c.restore();
  }
  function cracks(c,w,hp,max){
    if(hp>=max)return;
    c.lineJoin=c.lineCap='round';c.beginPath();
    c.moveTo(-w*.26,-w*.40);c.lineTo(-w*.14,-w*.19);c.lineTo(w*.025,-w*.075);
    c.lineTo(-w*.065,w*.11);c.lineTo(w*.15,w*.39);
    if(hp<=max-2){c.moveTo(w*.025,-w*.075);c.lineTo(w*.24,-w*.23);c.lineTo(w*.38,-w*.17);}
    if(hp<=max-4){c.moveTo(-w*.065,w*.11);c.lineTo(-w*.27,w*.175);c.lineTo(-w*.39,w*.30);}
    c.strokeStyle='#084c49b9';c.lineWidth=w*.055;c.stroke();
    c.strokeStyle='#dcffffff';c.lineWidth=w*.026;c.stroke();
  }
  function block(c,run,b,sy,reduced){
    const h=b.planetHazard,k=h.kind;
    if(!['eruption','crystalHeart','crystalWall'].includes(k))return false;
    const w=b.w,height=b.h,x=b.x+w*.5,y=sy+height*.5,t=run.planetHazardState.time;
    const charge=h.phase==='aim'?clamp(h.charge||0):0;
    c.save();c.translate(x,y);
    if(k==='eruption'){
      const wind=smooth(charge),kick=h.recoil||0;
      glow(c,0,w*.13,w*.91,h.kind==='eruption'?w*.78:w*.68,.18+wind*.43+kick*.32,true);
      if(!art(c,'vent',0,w*(.07-.035*wind+.03*kick),w*(.97+.04*wind),height*.96,true))fallback(c,0,0,w,height);
      glow(c,0,-w*.015,w*(.37+.29*wind),w*.49,.14+wind*.53);
    }else if(k==='crystalHeart'){
      const q=reduced?0:((t-(h.castAt??0))/1.26)%1;
      const beat=(1-clamp(Math.abs(q-.15)*7))**2+(1-clamp(Math.abs(q-.33)*11))**2*.46;
      glow(c,0,0,w*1.17,height*1.13,.14+beat*.24);
      if(!art(c,'heart',0,-w*.012,w*(.98+beat*.034),height*(.98+beat*.04),true))fallback(c,0,0,w,height);
      glow(c,0,-w*.05,w*.44,w*.43,beat*.26,true);
      cracks(c,w,b.hp??5,b.maxHp??5);
    }else{
      const age=t-(h.grownAt??-5),stamp=ease(age/.23);
      if(!art(c,'tile',0,0,w*.99,height*.99))fallback(c,0,0,w,height);
      cracks(c,w,b.hp??6,b.maxHp??6);
      if(stamp<1){
        c.save();c.beginPath();c.roundRect(-w*.48,-height*.48,w*.96,height*.96,w*.10);c.clip();
        c.translate(w*(stamp-.5)*1.6,0);c.rotate(-.43);
        glow(c,0,0,w*.42,height*1.5,(1-stamp)*.77);
        c.restore();
      }
      if(h.crystalCollapseAt!=null)glow(c,0,0,w*1.28,height*1.18,ease(1-(h.crystalCollapseAt-t)/.55)*.76);
    }
    c.restore();return true;
  }
  function warning(c,run,h,reduced){
    const f=W().eruptionMarker(run,h);if(!f)return;
    const q=clamp(h.charge||0),p=f.cell,y=f.y-run.cameraY;
    c.save();
    // Four tiles, not a vague decal. Warm warning in the cool family of crystals.
    for(let i=0;i<4;i++){
      const left=f.x+i%2*p,top=y+Math.floor(i/2)*p,x=left+p*.5,cy=top+p*.5;
      const glowUp=reduced?.48:smooth(q*.82+.15+.09*Math.sin(q*15+i*.9));
      c.fillStyle='rgba(54,211,162,'+(.15+glowUp*.28)+')';
      c.beginPath();c.roundRect(left+1,top+1,p-2,p-2,p*.09);c.fill();
      glow(c,x,cy,p*.96,p*.85,.18+glowUp*.32,true);
      c.lineWidth=2.2;c.strokeStyle='#9ff8c9';c.stroke();
      c.save();c.globalAlpha=.25+.51*glowUp;
      art(c,'shard',x,cy+p*.018,p*.28,p*.39,true);c.restore();
    }
    c.strokeStyle='#faeab1';c.lineWidth=2.8;
    c.beginPath();c.roundRect(f.x+.8,y+.8,f.w-1.6,f.h-1.6,p*.10);c.stroke();
    c.restore();
  }
  function telegraphs(c,run,reduced){
    const time=run.planetHazardState.time;
    for(const [b,mark] of run.planetHazardState.crystallizing||[]){
      if(time<mark.at||!W().canCrystalize(b)||!W().awake(mark.heart))continue;
      const y=b.y-run.cameraY,x=b.x,w=b.w,h=b.h;if(y+h<0||y>880)continue;
      const q=clamp((time-mark.at)/(mark.ready-mark.at)),bright=reduced?.6:.36+.54*smooth(q)+.09*Math.sin(time*12+b.col);
      c.save();
      c.globalAlpha=.13+.33*smooth(q);
      art(c,'tile',x+w*.5,y+h*.5,w*.94,h*.94);
      c.globalAlpha=bright;
      c.beginPath();c.roundRect(x+2,y+2,w-4,h-4,w*.11);
      c.lineWidth=4;c.strokeStyle='#16424e';c.stroke();
      c.lineWidth=1.8;c.strokeStyle='#b7ffce';c.stroke();
      // Bead of light traces the tile's top edge as the glass fills.
      c.beginPath();c.moveTo(x+w*.16,y+2);c.lineTo(x+w*(.16+.68*q),y+2);
      c.lineWidth=3.1;c.lineCap='round';c.strokeStyle='#f7ffdf';c.stroke();
      c.restore();
    }
  }
  function sparks(c,x,y,r,t,count,upwards){
    c.save();c.globalAlpha*=(1-t)**1.37;
    for(let i=0;i<count;i++){
      const a=i*2.399+.3,speed=.47+(i%4)*.20;
      const dx=Math.cos(a)*speed*r*t,dy=(upwards?-Math.abs(Math.sin(a))-.27:Math.sin(a))*speed*r*t+t*t*r*.42;
      const z=4+(i%3)*r*.07;
      c.save();c.translate(x+dx,y+dy);c.rotate(a+t*(i%2?3:-2));
      art(c,'shard',0,0,z,z*1.8,true);c.restore();
    }
    c.restore();
  }
  function embedded(c,run,b,sy,reduced){
    const p=b.skyShardEmbed,w=b.w,h=b.h,age=run.planetHazardState.time-p.at;
    const x=b.x+w*p.u,y=sy+h*p.v;
    const flash=1-smooth(age/.31),size=1+(reduced?0:Math.sin(clamp(age/.19)*Math.PI)*.11);
    c.save();c.translate(x,y);
    // Dark socket and short stress lines make it read as stuck into the tile,
    // not another reward floating in front of it.
    c.rotate(p.tilt);
    c.fillStyle='#153943bb';c.beginPath();c.ellipse(-w*.064,h*.143,w*.171,h*.068,-.31,0,TAU);c.fill();
    c.beginPath();c.moveTo(-w*.04,h*.143);c.lineTo(-w*.19,h*.13);c.lineTo(-w*.27,h*.17);
    c.moveTo(-w*.09,h*.143);c.lineTo(-w*.18,h*.27);
    c.moveTo(-w*.01,h*.14);c.lineTo(w*.13,h*.20);c.lineTo(w*.21,h*.17);
    c.lineWidth=Math.max(1,w*.019);c.lineCap='round';c.strokeStyle='#294355';c.stroke();
    if(!art(c,'shard',w*.018,-h*.043,w*.56*size,h*.65*size))fallback(c,0,0,w*.5,h*.55);
    glow(c,w*.08,-h*.08,w*.59,h*.62,flash*.53);
    c.restore();
  }
  function projectile(c,p,cy,reduced){
    const x=p.x,y=p.y-cy,s=p.r;
    const fade=1-smooth((p.age-p.life+.27)/.27);
    const q=clamp(p.age/p.travel),settle=ease((p.age-p.travel)/.14);
    const angle=Math.atan2(p.vy,p.vx);
    if(p.landed){
      glow(c,x,y+s*.50,s*3.35,s*1.48,fade*.58);
      c.save();c.translate(x,y);c.globalAlpha*=fade;
      c.rotate(p.tilt+(reduced?0:(1-settle)*p.spin*.12));
      art(c,'shard',0,-s*.06,s*1.94,s*2.85,true);c.restore();
      return;
    }
    const trail=reduced?0:.32;
    glow(c,x-Math.cos(angle)*s*.87,y-Math.sin(angle)*s*.87,s*3.5,s*3.16,trail);
    c.save();c.translate(x,y);c.globalAlpha*=fade;
    c.rotate(p.tilt+(reduced?0:p.spin*q));
    art(c,'shard',0,0,s*2.84,s*3.80,true);c.restore();
  }
  function effect(c,run,e,reduced){
    const x=e.x,y=e.y-run.cameraY,t=clamp(e.age/e.duration);
    if(e.kind==='eruption'){
      const w=e.w,h=e.h,bottom=y+h*.5,active=W().CRYSTAL_SAFE_FADE;
      const hold=1-smooth((e.age-active)/(e.duration-active)),g=W().crystalGrowth(e.age);
      const flash=Math.max(0,1-e.age/.27);
      glow(c,x,bottom-5,w*1.27,h*.59,flash*.79,true);
      // A full-size illustration emerges behind the ground line, not a vertically
      // scaled graphic. Its visual ends stay in the four warned cells.
      c.save();c.beginPath();c.rect(x-w*.5,bottom-h*g,w,h*g);c.clip();
      c.globalAlpha*=hold;
      art(c,'spires',x,bottom-h*.50+(1-g)*h+(1-hold)*h*.43,w*.97,h*.97);
      c.restore();
      if(!reduced)sparks(c,x,bottom-6,w*.77,t,8,true);
      return true;
    }
    if(!['crustFracture','crystalGraze','crystalHeartBreak','crystalWallBreak','crystalVentBreak','crystalEmbedBreak','crystalEmbedSet','eruptionDischarge','crystalForm'].includes(e.kind))return false;
    const r=e.radius||run.cellSize*.52,large=['crustFracture','crystalHeartBreak','crystalVentBreak'].includes(e.kind);
    const flash=(1-t)**2.4;
    glow(c,x,y,r*(.86+t*1.83),r*(.78+t*1.65),flash*(large?.95:.61),e.kind==='crustFracture');
    if(large&&t<.58){
      c.save();c.globalAlpha*=flash;c.lineWidth=2.3;c.strokeStyle='#fff3c9';
      c.beginPath();c.arc(x,y,r*(.26+ease(t*1.7)),0,TAU);c.stroke();c.restore();
    }
    if(['crystalEmbedBreak','crystalVentBreak','crystalWallBreak'].includes(e.kind)){
      const n=reduced?3:e.kind==='crystalVentBreak'?8:5;
      for(let i=0;i<n;i++){
        const a=i*2.4+.22,d=r*ease(t)*(i%3*.22+.54),h=r*(.19+(i%3)*.10);
        c.save();c.translate(x+Math.cos(a)*d,y+Math.sin(a)*d+r*t*t*.39);
        c.rotate(a+(i%2?1:-1)*t*2.3);c.globalAlpha*=(1-t)**1.14;
        art(c,'shard',0,0,h*.72,h,true);c.restore();
      }
    }else sparks(c,x,y,r*(large?1.05:1.35),t,reduced?3:large?10:5,e.kind==='eruptionDischarge'||e.kind==='crystalForm');
    return true;
  }
  window.SlimeSkyCrystal=Object.freeze({preload,crust,block,warning,telegraphs,projectile,embedded,effect});
})();
