/* Magma crystallization: raster art driven by the same clock and footprint as simulation. */
(() => {
  'use strict';
  const base='assets/worlds/magma/hazards/';
  const paths={
    crust:base+'geode-thorns.webp', eruption:base+'caldera-ring.webp', lens:base+'caldera-lens.webp',
    crystalHeart:base+'geode-heart.webp', crystalWall:base+'monolith-tile.webp',
    wedge:base+'monolith-eruption.webp',chip:base+'geode-chip.webp'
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
      const recoil=h.recoil||0, wind=smooth(charge);
      const pulse=reduced?0:.05*Math.sin(t*5);
      const turn=reduced?0:wind*.62-recoil*.15;
      if(!sprite(c,k,0,0,w*.99,height*.97))fallback(c,k,0,0,w,height);
      c.save();c.translate(0,-w*(.025+wind*.105-recoil*.08));c.rotate(turn);
      sprite(c,'lens',0,0,w*(.41+wind*.20),w*(.39+wind*.15));
      light(c,0,0,w*(.46+wind*.62),w*(.47+wind*.48),.17+pulse+wind*.80+recoil*.35);
      c.restore();
    }else{
      const heart=k==='crystalHeart',active=h.crystalCollapseAt==null,
        fuse=active?0:smooth(1-(h.crystalCollapseAt-t)/.52);
      if(!sprite(c,k,0,0,w*.999,height*.999))fallback(c,k,0,0,w,height);
      if(heart||h.aboveHeart){
        const beat=reduced?.30:.20+.17*Math.pow(.5+.5*Math.sin(t*4.4+b.planetHazard.link),4);
        light(c,0,heart?-w*.065:height*.26,w*(heart?.74:.53),height*(heart?.68:.34),beat*(heart?1:.74));
        if(!heart){
          // A warm crystal inclusion points down toward the buried heart.
          c.save();c.globalAlpha=.67+beat*.55;sprite(c,'chip',0,height*.265,w*.17,w*.19);c.restore();
        }
      }
      if(!active)light(c,0,.03*w,w*.98,w*.96,fuse*.84);
      cracks(c,w,b.hp??5);
    }
    c.restore();return true;
  }
  function footprint(c,x,bottom,w,h){
    const l=x-w/2,r=x+w/2,top=bottom-h,bevel=Math.min(w*.13,h*.23);
    c.beginPath();c.moveTo(l,bottom-5);c.lineTo(l,top+bevel);
    c.lineTo(l+bevel,top);c.lineTo(r-bevel,top);
    c.lineTo(r,top+bevel);c.lineTo(r,bottom-5);c.closePath();
  }
  function warning(c,run,h,reduced,b){
    if(!Number.isFinite(h.targetY))return;
    const t=run.planetHazardState.time,q=smooth(h.charge||0),w=h.targetW,height=h.targetH;
    const x=h.targetX,y=h.targetY-run.cameraY,bottom=y+height/2;
    const a=clamp(.24+q*.72);
    c.save();
    // Little conductive pulse points from the source towards the marked spot.
    // It stops at the border, leaving the inside readable over terrain and ore.
    if(!reduced&&b){
      const sx=b.x+b.w/2,sy=b.y+b.h*.43-run.cameraY,dy=bottom-sy,dx=x-sx;
      const len=Math.hypot(dx,dy),finish=Math.min(1,len/(w*.22+len));
      if(len>b.w*.72){
        const ix=sx+dx*finish,iy=sy+dy*finish;
        c.globalAlpha=.36*a;c.strokeStyle='#ffae73';c.setLineDash([3,8]);c.lineWidth=1.6;
        c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo(sx+dx*.74,sy+dy*.16,ix,iy);c.stroke();c.setLineDash([]);
        for(let i=0;i<3;i++){
          const p=((t*(1.9+q*.8)+i/3)%1)*finish,j=1-p;
          c.globalAlpha=Math.sin(p/finish*Math.PI)*a;
          sprite(c,'chip',j*j*sx+2*j*p*(sx+dx*.74)+p*p*x,j*j*sy+2*j*p*(sy+dy*.16)+p*p*bottom,5+q*3);
        }
      }
    }
    c.globalAlpha=1;
    footprint(c,x,bottom,w,height);
    c.fillStyle=`rgba(156,30,102,${.16+q*.24})`;c.fill();
    c.strokeStyle='rgba(77,25,60,.75)';c.lineJoin='round';c.lineWidth=4.4;c.stroke();
    c.globalAlpha=.50+q*.50;c.strokeStyle=peach;c.lineWidth=1.8+q*.95;c.stroke();
    light(c,x,bottom-7,w*1.08,height*.70,.31+q*.46);
    c.globalAlpha=a;c.lineCap='round';c.strokeStyle='#ffe2a1';c.lineWidth=2+q*1.65;
    c.beginPath();c.moveTo(x-w*.46,bottom-5);c.lineTo(x-w*.22,bottom-10);c.lineTo(x-w*.10,bottom-24*q-7);
    c.lineTo(x+w*.07,bottom-16);c.lineTo(x+w*.28,bottom-12);c.lineTo(x+w*.46,bottom-5);c.stroke();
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
      const hit=smooth(e.age/.026)*(1-smooth((e.age-.060)/.31));
      const outward=1-(1-clamp(e.age/.32))**3;
      c.save();
      light(c,x,bottom-4,w*1.42,h*.68,hit*.87);
      c.globalAlpha=(1-outward)*.86;
      c.strokeStyle='#ffda91';c.lineWidth=3.0;c.lineCap='round';c.lineJoin='round';
      c.beginPath();c.moveTo(x-w*.47*outward,bottom-4);c.lineTo(x-w*.19*outward,bottom-h*.16*outward);
      c.lineTo(x+w*.04*outward,bottom-h*.07*outward);c.lineTo(x+w*.43*outward,bottom-h*.21*outward);c.stroke();
      c.globalAlpha=fade;
      const growth=api().crystalGrowth(e.age);
      if(e.age<api().CRYSTAL_SAFE_FADE||reduced){
        shard(c,'wedge',x,bottom,w*.98,h,growth);
      }else{
        const sink=smooth((e.age-api().CRYSTAL_SAFE_FADE)/.38);
        shard(c,'wedge',x,bottom,w*.98,h,1-sink*.96);
      }
      if(!reduced)light(c,x+w*.07,bottom-h*growth*.46,w*.77,h*.95,hit*.58);
      c.globalAlpha=1;
      sparks(c,x,bottom-6,w*.70,clamp((e.age-.026)/.56),reduced?4:10,true);
      if(e.age>api().CRYSTAL_SAFE_FADE)
        sparks(c,x,bottom-h*.32,w*.47,clamp((e.age-api().CRYSTAL_SAFE_FADE)/.34),reduced?3:6,false);
      c.restore();return true;
    }
    if(!['crystalGraze','crystalHeartBreak','crystalWallBreak','eruptionDischarge'].includes(e.kind))return false;
    const big=e.kind==='crystalHeartBreak'||e.kind==='eruptionDischarge',r=e.radius;
    light(c,x,y,r*(.77+t*1.65),r*(.70+t*1.50),(1-t)**2*(big?.83:.51));
    sparks(c,x,y,r*(big?1.12:1.55),t,reduced?4:big?14:7,e.kind==='crystalGraze'||e.kind==='eruptionDischarge');
    return true;
  }
  window.SlimeMagmaCrystal=Object.freeze({preload,crust,block,warning,effect});
})();
