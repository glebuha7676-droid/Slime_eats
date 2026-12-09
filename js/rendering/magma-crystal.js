/* Magma crystallization: raster art driven by the same clock and footprint as simulation. */
(() => {
  'use strict';
  const base='assets/worlds/magma/hazards/';
  const paths={
    crust:base+'geode-thorns.webp', eruption:base+'geode-vent.webp',
    crystalHeart:base+'geode-heart.webp', crystalWall:base+'geode-wall.webp',
    pillar0:base+'geode-spire-tall.webp',pillar1:base+'geode-spire-wide.webp',
    pillar2:base+'geode-spire-hook.webp',chip:base+'geode-chip.webp'
  };
  const sprites={},magenta='#f754c4',peach='#ffd18b',deep='#53234e';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
  const seed=(a,b)=>{const n=Math.sin(a*26.61+b*17.53)*41199.42;return n-Math.floor(n);};
  const api=()=>window.SlimePlanetHazards;
  let bloom;
  function preload(){
    for(const [key,path] of Object.entries(paths)){
      if(sprites[key])continue;
      const i=new Image();i.decoding='async';i.src=window.SlimeGameAssets?.versionedAsset(path)||path;sprites[key]=i;
    }
  }
  function sprite(c,key,x,y,w,h=w){
    const i=sprites[key];if(!i?.complete||!i.naturalWidth)return false;
    c.drawImage(i,x-w/2,y-h/2,w,h);return true;
  }
  function light(c,x,y,w,h,alpha){
    if(alpha<=.005)return;
    if(!bloom){
      bloom=document.createElement('canvas');bloom.width=bloom.height=96;
      const d=bloom.getContext('2d'),g=d.createRadialGradient(48,48,0,48,48,48);
      for(const [n,col] of [[0,'#ffecb4'],[.21,'#ffb784cc'],[.43,'#ff60c478'],[.68,'#ed4ba534'],[1,'#ed4ba500']])g.addColorStop(n,col);
      d.fillStyle=g;d.fillRect(0,0,96,96);
    }
    const a=c.globalAlpha;c.globalAlpha=a*clamp(alpha);
    c.drawImage(bloom,x-w/2,y-h/2,w,h);c.globalAlpha=a;
  }
  function shard(c,key,x,bottom,w,h,ratio=1){
    const i=sprites[key];ratio=clamp(ratio);
    if(ratio<.01)return;
    if(i?.complete&&i.naturalWidth){
      const src=i.naturalHeight*ratio;
      // Slide the tip up from the base. Never stretch a flattened sprite.
      c.drawImage(i,0,0,i.naturalWidth,src,x-w/2,bottom-h*ratio,w,h*ratio);
      return;
    }
    c.fillStyle=magenta;c.beginPath();c.moveTo(x,bottom-h*ratio);
    c.lineTo(x+w*.45,bottom);c.lineTo(x-w*.45,bottom);c.fill();
  }
  function fallback(c,kind,x,y,w,h){
    c.fillStyle=kind==='eruption'?'#643147':'#752461';c.strokeStyle='#ff947e';c.lineWidth=2;
    c.beginPath();c.roundRect(x-w*.40,y-h*.39,w*.80,h*.78,w*.14);c.fill();c.stroke();
  }
  function crust(c,run,b,sy,reduced){
    const x=b.x+b.w/2,y=sy+b.h/2,t=run.planetHazardState.time,h=b.planetHazard,w=b.w;
    c.save();c.beginPath();c.rect(b.x,sy,w,b.h);c.clip();c.translate(x,y);
    const twitch=reduced?0:(h.recoil||0);
    c.scale(h.variant===1?-1:1,1);
    c.rotate(twitch*.075);
    if(!sprite(c,'crust',0,0,w*.95,b.h*.96))fallback(c,'crust',0,0,w,b.h);
    const live=reduced?.10:.08+.13*Math.max(0,Math.sin(t*2.7+b.col+b.row*.12))**3;
    light(c,w*.14,-b.h*.19,w*.55,b.h*.43,live+twitch*.52);
    c.restore();
  }
  function seams(c,w,active){
    c.lineCap='butt';
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(sign*w*.496,0);c.lineTo(sign*w*.368,0);c.lineTo(sign*w*.286,-w*.052);
      c.strokeStyle=deep;c.lineWidth=w*.10;c.stroke();
      c.strokeStyle=active?magenta:'#6f395c';c.lineWidth=w*.044;c.stroke();
      if(active){c.strokeStyle='#ffc09e';c.lineWidth=w*.016;c.stroke();}
    }
  }
  function cracks(c,w,hp){
    if(hp>=5)return;
    c.lineCap='round';c.lineJoin='round';
    c.beginPath();c.moveTo(-w*.26,-w*.39);c.lineTo(-w*.17,-w*.2);c.lineTo(w*.035,-w*.06);
    c.lineTo(-w*.04,w*.10);c.lineTo(w*.13,w*.35);
    if(hp<=3){c.moveTo(w*.035,-w*.06);c.lineTo(w*.20,-w*.18);c.lineTo(w*.32,-w*.16);}
    if(hp<=2){c.moveTo(-w*.04,w*.10);c.lineTo(-w*.24,w*.17);c.lineTo(-w*.32,w*.31);}
    c.strokeStyle='#ffd2aa';c.lineWidth=w*.053;c.stroke();c.strokeStyle='#5e2455';c.lineWidth=w*.026;c.stroke();
  }
  function block(c,run,b,sy,reduced){
    const h=b.planetHazard,k=h.kind;
    if(k!=='eruption'&&k!=='crystalHeart'&&k!=='crystalWall')return false;
    const w=b.w,height=b.h,x=b.x+w/2,y=sy+height/2,t=run.planetHazardState.time;
    const charge=h.phase==='aim'?clamp(h.charge||0):0;
    c.save();c.translate(x,y);
    if(k==='eruption'){
      const nod=reduced?0:Math.sin(t*3)*.035+charge*.17-(h.recoil||0)*.17;
      c.translate(0,w*nod*.26);c.scale(1+nod,1+nod*.77);
      if(!sprite(c,k,0,w*.04,w*.92,height*.86))fallback(c,k,0,0,w,height);
      light(c,0,-w*.07,w*(.45+charge*.60),w*(.44+charge*.59),.11+charge*.67+(h.recoil||0)*.16);
    }else{
      const heart=k==='crystalHeart',active=h.crystalCollapseAt==null,
        fuse=active?0:smooth(1-(h.crystalCollapseAt-t)/.47);
      if(!sprite(c,k,0,0,w*.998,height*.998))fallback(c,k,0,0,w,height);
      seams(c,w,active);
      if(heart){
        const beat=reduced?.30:.20+.17*Math.pow(.5+.5*Math.sin(t*4.4+b.row),4);
        light(c,0,-w*.065,w*.71,height*.66,beat);
      }
      if(!active)light(c,0,.03*w,w*.98,w*.96,fuse*.84);
      cracks(c,w,b.hp??5);
    }
    c.restore();return true;
  }
  function warning(c,run,h,reduced){
    if(!Number.isFinite(h.targetY))return;
    const q=smooth(h.charge||0),w=h.targetW,height=h.targetH,bottom=h.targetY-run.cameraY+height/2;
    c.save();
    // Luminous seams are painted on the floor, not a floating UI rectangle.
    light(c,h.targetX,bottom-1,w*1.10,height*.52,.24+q*.55);
    for(const p of api().CRYSTAL_PILLARS){
      const x=h.targetX+w*p.offset,th=w*p.width;
      const ghost=.16+q*.38;
      c.globalAlpha=ghost;
      shard(c,'pillar'+p.art,x,bottom,th,height*p.height,q*.13+.11);
      c.globalAlpha=.77+q*.20;
      c.lineCap='round';c.beginPath();c.moveTo(x-th*.43,bottom);c.lineTo(x+th*.43,bottom);
      c.strokeStyle=deep;c.lineWidth=4.4;c.stroke();
      c.strokeStyle=peach;c.lineWidth=1.8+q;c.stroke();
      if(!reduced){
        const t=run.planetHazardState.time*2.2+p.art*.31,phase=t-Math.floor(t);
        const y=bottom-7-phase*height*.25;
        c.globalAlpha=Math.sin(phase*Math.PI)*(.25+.55*q);
        sprite(c,'chip',x,y,4+q*4,7+q*6);
      }
    }
    c.restore();
  }
  function sparks(c,x,y,r,t,count,upwards){
    c.save();c.globalAlpha=(1-t)**1.35;
    for(let i=0;i<count;i++){
      const a=i*2.4+seed(i,3)*.7,speed=.38+seed(i,2)*.74;
      const dx=Math.cos(a)*speed*r*t,dy=(upwards?-Math.abs(Math.sin(a))-.27:Math.sin(a))*speed*r*t+t*t*r*.42;
      const z=4+seed(i,4)*r*.16;
      c.save();c.translate(x+dx,y+dy);c.rotate(a+t*(i%2?3:-2));
      sprite(c,'chip',0,0,z,z*1.2);c.restore();
    }
    c.restore();
  }
  function effect(c,run,e,reduced){
    const x=e.x,y=e.y-run.cameraY,t=clamp(e.age/e.duration);
    if(e.kind==='eruption'){
      const w=e.w,h=e.h,bottom=y+h*.5;
      const fade=1-smooth((e.age-api().CRYSTAL_SAFE_FADE)/(e.duration-api().CRYSTAL_SAFE_FADE));
      const hit=smooth(e.age/.032)*(1-smooth((e.age-.075)/.36));
      c.save();
      light(c,x,bottom-3,w*1.32,h*.60,hit*.82);
      // Back-to-front layers keep the three different silhouettes readable.
      const pillars=api().CRYSTAL_PILLARS;
      for(const p of [pillars[1],pillars[2],pillars[0]]){
        const growth=api().crystalGrowth(e.age,p),width=w*p.width,height=h*p.height;
        c.globalAlpha=fade;
        shard(c,'pillar'+p.art,x+w*p.offset,bottom,width,height,growth);
        if(!reduced&&growth>.45)light(c,x+w*p.offset,bottom-height*growth*.72,width*.80,height*.63,hit*.19);
      }
      c.globalAlpha=1;
      sparks(c,x,bottom-5,w*.81,clamp((e.age-.035)/.52),reduced?4:11,true);
      c.restore();return true;
    }
    if(!['crystalGraze','crystalHeartBreak','crystalWallBreak'].includes(e.kind))return false;
    const big=e.kind==='crystalHeartBreak',r=e.radius;
    light(c,x,y,r*(.77+t*1.65),r*(.70+t*1.50),(1-t)**2*(big?.83:.51));
    sparks(c,x,y,r*(big?1.12:1.55),t,reduced?4:big?14:7,e.kind==='crystalGraze');
    return true;
  }
  window.SlimeMagmaCrystal=Object.freeze({preload,crust,block,warning,effect});
})();
