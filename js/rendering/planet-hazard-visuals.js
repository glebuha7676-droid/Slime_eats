/* Planet anomalies: transparent sprites and simulation-clock effects for the vertical descent. */
(() => {
  'use strict';
  const art = {};
  const paths = {
    vine:'assets/worlds/slime/hazards/vine-wrap.webp',
    spitter:'assets/worlds/slime/hazards/petal-spitter.webp',
    perfume:'assets/worlds/slime/hazards/perfume-orchid.webp',
    crust:'assets/worlds/magma/hazards/crystal-crust.webp',
    crystalHeart:'assets/worlds/magma/hazards/crystal-heart.webp',
    crystalWall:'assets/worlds/magma/hazards/crystal-wall.webp',
    spike:'assets/worlds/magma/hazards/crystal-eruption.webp',
    vortex:'assets/worlds/sky/hazards/gravity-vortex.webp',
    gravPulse:'assets/worlds/sky/hazards/gravity-anchor.webp',
    lowGravity:'assets/worlds/sky/hazards/gravity-stabilizer.webp?art=grape1',
    mine:'assets/worlds/candy/hazards/mine.webp',
    turret:'assets/worlds/candy/hazards/turret-base.webp',
    head:'assets/worlds/candy/hazards/turret-head.webp',
    weaken:'assets/worlds/candy/hazards/weakening-core.webp'
  };
  const perWorld = {
    1:[],3:['mine','turret','head','weaken'],
    4:['crust','crystalHeart','crystalWall','spike'],5:['vortex','gravPulse','lowGravity']
  };
  const palette = {
    bloom:{rgb:'255,99,159',edge:'#ff98c8',hot:'#ffe0cd',dark:'#742456'},
    red:{rgb:'255,52,84',edge:'#ff607c',hot:'#ffe3c3',dark:'#9c2450'},
    prism:{rgb:'255,92,155',edge:'#ff8ac2',hot:'#ffe1a4',dark:'#a12870'},
    sky:{rgb:'157,40,227',edge:'#cd55f9',hot:'#ffe5fe',dark:'#632493'},
    skyMint:{rgb:'122,239,254',edge:'#94eafa',hot:'#e3feff',dark:'#5b60bd'},
    leaf:{rgb:'161,242,104',edge:'#bbfa79',hot:'#fff7a4',dark:'#594644'}
  };
  const zones={perfume:palette.bloom,weaken:palette.red,lowGravity:palette.sky};
  const stamps = new Map(), zoneStamps = new Map();
  const tau=Math.PI*2;
  const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
  const rgba=(p,a)=>`rgba(${p.rgb},${clamp(a)})`;
  const live=b=>(!b.dead||b.planetHazard?.kind==='vortex'||b.planetHazard?.kind==='lowGravity')
    &&!b.planetHazard?.spent&&!b.frozen&&!b.elementalSnow&&!b.elementalSnowflake&&!b.glitchNeutralized;
  const seed=(i,k)=>{const a=Math.sin(i*37.97+k*11.41)*43758.5453;return a-Math.floor(a);};
  const ease=n=>1-(1-clamp(n))**3;
  const time=run=>run.planetHazardState?.time||0;
  const setFor=run=>run.planetHazardState?.visibleBlocks||run.planetHazards||[];
  const inView=(run,y,h=60)=>y+h>=run.cameraY-24&&y<=run.cameraY+930;
  function preload(run) {
    if(run?.worldId===3&&window.SlimeCandyTech)return window.SlimeCandyTech.preload();
    if(run?.worldId===5&&window.SlimeSkyCrystal)return window.SlimeSkyCrystal.preload();
    if(run?.worldId===1)return window.SlimeFloraArt?.preload(run.planetHazards?.some(b=>b.planetHazard?.cellPlant));
    const keys=perWorld[run?.worldId]||[];
    for(const key of keys) {
      if(art[key]||typeof Image==='undefined') continue;
      const image=new Image();image.decoding='async';image.src=window.SlimeGameAssets?.versionedAsset(paths[key])||paths[key];art[key]=image;
    }
    return keys.map(key=>art[key]);
  }
  function stamp(c,key,x,y,w,h=w) {
    const im=art[key];
    if(!im?.complete||!im.naturalWidth)return false;
    c.drawImage(im,x-w/2,y-h/2,w,h);return true;
  }
  function cached(p, elongated=false) {
    const hash=p.rgb+(elongated?':wide':'');
    if(stamps.has(hash))return stamps.get(hash);
    const el=document.createElement('canvas'),s=128;
    el.width=el.height=s;
    const c=el.getContext('2d');const half=s/2;
    const g=elongated?c.createLinearGradient(0,0,0,s):c.createRadialGradient(half,half,0,half,half,half);
    const stops=elongated?[[0,0],[.22,.04],[.38,.29],[.48,.8],[.5,1],[.52,.8],[.62,.29],[.78,.04],[1,0]]
                         :[[0,.96],[.13,.77],[.33,.39],[.57,.14],[.79,.035],[1,0]];
    stops.forEach(([a,b])=>g.addColorStop(a,rgba(p,b)));
    c.fillStyle=g;c.fillRect(0,0,s,s);stamps.set(hash,el);return el;
  }
  function glow(c,p,x,y,w,h,opacity) {
    const a=c.globalAlpha;c.globalAlpha=a*clamp(opacity);c.drawImage(cached(p),x-w/2,y-h/2,w,h);c.globalAlpha=a;
  }
  function statusBadge(c,text,x,y,p,viewport) {
    c.save();c.font='900 16px Nunito, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const width=c.measureText(text).width+27;
    if(viewport)x=clamp(x,width/2+6,viewport-width/2-6);
    c.fillStyle='rgba(28,16,42,.86)';c.beginPath();c.roundRect(x-width/2,y-13,width,26,13);c.fill();
    c.strokeStyle=rgba(p,.78);c.lineWidth=1.5;c.stroke();c.fillStyle=p.hot;c.fillText(text,x,y+.5);c.restore();
  }
  function jewel(c,x,y,rx,ry,p,angle=0) {
    c.save();c.translate(x,y);c.rotate(angle);
    c.beginPath();c.moveTo(0,-ry);c.lineTo(rx,0);c.lineTo(0,ry);c.lineTo(-rx,0);c.closePath();
    c.fillStyle=p.edge;c.fill();
    c.beginPath();c.moveTo(0,-ry);c.lineTo(rx,0);c.lineTo(-rx*.28,ry*.12);c.closePath();c.fillStyle=p.hot;c.fill();
    c.restore();
  }
  function pending(c,kind,x,y,w,h){
    const p=zones[kind]||(kind==='vortex'||kind==='gravPulse'?palette.sky:kind==='spitter'?palette.leaf:kind==='crystalWall'||kind==='crystalHeart'?palette.prism:palette.red);
    const side=Math.min(w,h)*.31;
    glow(c,p,x,y,w,h,.45);
    jewel(c,x,y,side,side,p);
  }
  function drawOverlay(c,run,b,sy,reduced) {
    const kind=b.planetHazard?.kind;
    if(b.planetHazard?.cellPlant&&live(b)){
      // The purple bulb is drawn above its vapor in the foreground pass.
      if(kind!=='perfume')window.SlimeFloraArt?.cellPlant(c,run,b,sy,reduced);
      return;
    }
    if((kind!=='vine'&&kind!=='crust')||!live(b))return;
    if(kind==='crust'&&run.worldId===5&&window.SlimeSkyCrystal){window.SlimeSkyCrystal.crust(c,run,b,sy,reduced);return;}
    if(kind==='vine'){window.SlimeFloraArt?.vine(c,run,b,sy,reduced);return;}
    c.save();
    const x=b.x+b.w/2,y=sy+b.h/2,t=time(run),w=b.w*1.12,h=b.h*1.11;
    if(!stamp(c,kind,x,y,w,h)){
      const p=kind==='vine'?palette.leaf:palette.prism;
      c.strokeStyle=p.dark;c.lineWidth=5;c.beginPath();c.roundRect(b.x+2,sy+2,b.w-4,b.h-4,9);c.stroke();
      for(let i=0;i<4;i++){const a=i*tau/4;jewel(c,x+Math.cos(a)*b.w*.44,y+Math.sin(a)*b.h*.44,4,8,p,a);}
    }
    const p=kind==='vine'?palette.leaf:palette.prism;
    glow(c,p,x+(b.id%3-1)*b.w*.26,y-b.h*.36,b.w*.30,b.h*.26,reduced?.28:.22+.12*Math.sin(t*2.7+b.id));
    c.restore();
  }
  function drawBlock(c,run,b,sy,reduced=false){
    const h=b.planetHazard,kind=h?.kind;
    if(!kind||kind==='vine'||kind==='crust'||h.wallPlant||h.cellPlant||!live(b))return false;
    if(run.worldId===3&&window.SlimeCandyTech?.block(c,run,b,sy,reduced))return true;
    if(run.worldId===5&&window.SlimeSkyCrystal?.block(c,run,b,sy,reduced))return true;
    const x=b.x+b.w/2,y=sy+b.h/2,w=b.w,t=time(run),charge=h.phase==='aim'?(h.charge||0):0;
    c.save();c.translate(x,y);
    if(kind==='turret'){
      if(!stamp(c,'turret',0,0,w*1.04))pending(c,kind,0,0,w,w);
      c.save();c.rotate((h.visualAngle??h.angle??0)+Math.PI/2);
      const lift=w*.13-(h.recoil||0)*w*.16;
      stamp(c,'head',0,-lift,w*.77);
      glow(c,palette.red,0,-lift-w*.25,w*.59,w*.52,.14+charge*.53);
      c.restore();
    }else if(kind==='mine'){
      if(!stamp(c,'mine',0,0,w*.96))pending(c,kind,0,0,w,w);
      // Tiny pilot reflection, never a proximity/arming animation.
      glow(c,palette.red,0,-w*.026,w*.44,w*.44,.19);
    }else if(kind==='crystalWall'){
      if(!stamp(c,'crystalWall',0,0,w*1.04,b.h*1.04))pending(c,kind,0,0,w,b.h);
      const damage=1-clamp((b.hp??5)/5);
      if(damage){
        c.lineCap='round';c.lineJoin='round';c.strokeStyle=`rgba(65,13,72,${.28+damage*.53})`;c.lineWidth=1.8;
        c.beginPath();c.moveTo(-w*.03,-w*.42);c.lineTo(-w*.09,-w*.17);c.lineTo(w*.055,-w*.05);c.lineTo(-w*.045,w*.12);c.lineTo(w*.15,w*.34);c.stroke();
        if(damage>.36) { c.beginPath();c.moveTo(w*.05,-w*.05);c.lineTo(w*.23,-w*.16);c.lineTo(w*.39,-w*.14);c.stroke(); }
      }
    }else if(kind==='vortex'){
      const size=w*1.15,p=palette.sky;
      glow(c,p,0,0,size*1.65,size*1.52,.62);
      c.save();if(!reduced)c.rotate(-t*1.04+b.id*.12);
      if(!stamp(c,'vortex',0,0,size))pending(c,kind,0,0,w,w);
      c.restore();
    }else if(kind==='gravPulse'||kind==='lowGravity'){
      const p=palette.sky,anchor=kind==='gravPulse';
      const bob=reduced?0:Math.sin(t*2.35+b.id*.47)*w*.024;
      glow(c,p,0,bob+w*.075,w*(1.37+charge*.35),w*(1.15+charge*.28),.53+.31*charge);
      if(!stamp(c,kind,0,bob,w*(1+charge*.08)))pending(c,kind,0,bob,w,w);
      const coreY=bob-w*(anchor?.19:.14);
      glow(c,p,0,coreY,w*(anchor?.41:.52),w*.35,anchor?.22+.62*charge:.60);
      if(!anchor){
        c.save();c.translate(0,coreY+w*.035);
        c.beginPath();c.ellipse(0,w*.031,w*.237,w*.119,0,.03,Math.PI-.03);
        skyStroke(c,1.9,.84,p.hot);
        skyStar(c,w*.14,-w*.098,w*.063,.20,.89,p);
        c.restore();
      }
      if(anchor&&charge>.08){
        const a=reduced?0:t*1.48;
        for(let i=0;i<3;i++){
          const q=a+tau*i/3;
          skyStar(c,Math.cos(q)*w*.35,coreY+Math.sin(q)*w*.155,w*(.022+charge*.024),q*.30,.48+charge*.47,p);
        }
      }
    }else{
      const k=kind==='eruption'?'spike':kind;
      const breathe=reduced?0:Math.sin(t*2.2+b.id*.47);
      const sx=(kind==='spitter'?1.11:kind==='crystalHeart'||kind==='eruption'?1.03:.94)*(1+charge*.1);
      const hshift=kind==='spitter'||kind==='perfume'?-w*.07:0;
      c.translate(0,hshift+breathe*w*.027+(h.recoil||0)*w*.12);
      if(kind==='spitter'){ if(Math.cos(h.visualAngle??h.angle??0)<0)c.scale(-1,1);c.rotate(-charge*.14); }
      if(!stamp(c,k,0,0,w*sx))pending(c,kind,0,0,w*sx,w*sx);
      const p=zones[kind]||(kind==='spitter'?palette.leaf:kind==='gravPulse'?palette.sky:palette.prism);
      glow(c,p,0,-w*.12,w*(.43+.75*charge),w*(.43+.65*charge),.16+charge*.64);
    }
    c.restore();return true;
  }

  function zoneStamp(kind){
    if(zoneStamps.has(kind))return zoneStamps.get(kind);
    const p=zones[kind],el=document.createElement('canvas');el.width=256;el.height=128;
    const c=el.getContext('2d'),g=c.createLinearGradient(0,0,0,128);
    if(kind==='perfume') {
      c.globalAlpha=.54;
      const mist=cached(p);
      for(const [x,y,w,h] of [[48,72,112,83],[104,71,172,111],[171,62,148,118],[212,69,100,95],[129,44,138,84]])c.drawImage(mist,x-w/2,y-h/2,w,h);
    }else{
      for(const [a,b]of [[0,0],[.05,.34],[.12,.13],[.38,.055],[.65,.085],[.89,.13],[.96,.29],[1,0]])g.addColorStop(a,rgba(p,b));
      c.fillStyle=g;c.fillRect(0,0,256,128);
      c.globalAlpha=.24;c.strokeStyle=p.edge;c.lineWidth=1;
      for(const y of [10,115]){
        c.beginPath();c.moveTo(8,y+7);c.lineTo(14,y);c.lineTo(242,y);c.lineTo(248,y+7);c.stroke();
      }
    }
    zoneStamps.set(kind,el);return el;
  }
  function drawFields(c,run,reduced=false){
    const s=run.planetHazardState;if(!s)return;
    const t=time(run);
    c.save();
    for(const b of setFor(run)){
      const h=b.planetHazard,kind=h?.kind;
      if(run.worldId===3&&kind==='weaken'&&window.SlimeCandyTech){
        if((b.dead||live(b))&&h.zone&&inView(run,h.zone.y,h.zone.h))window.SlimeCandyTech.field(c,run,b,reduced,false);
        continue;
      }
      if(!h||!live(b))continue;
      if(h.cellPlant&&kind==='perfume')continue;
      if(h.wallPlant&&kind==='perfume'){
        if(h.zone&&inView(run,h.zone.y,h.zone.h))window.SlimeFloraArt?.field(c,run,b,reduced,false);
        continue;
      }
      if(run.worldId===5&&kind==='lowGravity'){
        if(h.zone&&inView(run,h.zone.y,h.zone.h))skyField(c,run,b,reduced,false);
        continue;
      }
      if(h.zone&&zones[kind]&&inView(run,h.zone.y,h.zone.h)){
        const rect=h.zone,x=rect.x,y=rect.y-run.cameraY,w=rect.w,hh=rect.h,p=zones[kind];
        const gate=kind==='perfume'&&h.cloudStrength!=null?clamp(h.cloudStrength):1;
        if(gate<.01)continue;
        c.globalAlpha=gate;
        c.drawImage(zoneStamp(kind),x,y,w,hh);
        if(!reduced){
          const n=kind==='perfume'?7:5;
          for(let i=0;i<n;i++){
            const phase=(t*(kind==='perfume'?.22:.18)+i/n+b.id*.047)%1;
            const px=x+w*(.10+i/(n-1)*.8)+Math.sin(t*2+i*2.4)*w*.032;
            const py=y+hh*(.89-phase*.78);
            c.globalAlpha=gate*Math.sin(phase*Math.PI)*.65;
            if(kind==='perfume')glow(c,p,px,py,w*.19,hh*.55,.39);
            else {
              c.fillStyle=p.edge;c.beginPath();c.arc(px,py,1.3+(i%3)*.65,0,tau);c.fill();
              if(kind==='weaken'&&i%2===0){c.strokeStyle=p.edge;c.lineWidth=1.35;c.beginPath();c.moveTo(px-3,py);c.lineTo(px+3,py);c.stroke();}
            }
          }
        }
        c.globalAlpha=1;
      }
    }
    c.restore();
  }
  function beam(c,p,x,y,endX,endY,width,alpha,fired){
    const lineX=endX-x,lineY=endY-y,len=Math.hypot(lineX,lineY);
    if(len<.1)return;
    c.save();c.translate(x,y);c.rotate(Math.atan2(lineY,lineX));
    c.globalAlpha=alpha;
    if(fired){
      c.drawImage(cached(p,true),0,-width*2.35,len,width*4.7);
      c.strokeStyle=p.hot;c.lineWidth=Math.max(2.4,width*.34);c.lineCap='round';c.beginPath();c.moveTo(0,0);c.lineTo(len,0);c.stroke();
    }else{
      c.strokeStyle=p.edge;c.lineWidth=width;c.setLineDash([6,5]);c.beginPath();c.moveTo(0,0);c.lineTo(len,0);c.stroke();
    }
    c.restore();
  }
  function burst(c,p,x,y,r,t,mode,reduced) {
    const motion=ease(t),life=1-clamp(t);
    glow(c,p,x,y,r*(.75+motion*1.55),r*(.70+motion*1.45),life*.88);
    if(t<.35)glow(c,p,x,y,r*.54,r*.52,(.35-t)*2.1);
    const count=reduced?5:12;
    c.save();c.globalAlpha=life;
    for(let i=0;i<count;i++){
      const a=i*tau/count+seed(i,1)*.3;
      const d=r*(.22+motion*(.42+.26*seed(i,2)));
      const xx=x+Math.cos(a)*d, yy=y+Math.sin(a)*d*(mode==='mineBlast'?.88:1);
      const sz=(2.8+seed(i,3)*2)*life;
      if(mode==='vortexBurst'||mode==='gravPulse')jewel(c,xx,yy,sz,sz*1.57,p,a);
      else {
        c.strokeStyle=i%3===0?p.hot:p.edge;c.lineWidth=sz*.58;c.lineCap='round';c.beginPath();c.moveTo(xx,yy);c.lineTo(xx-Math.cos(a)*sz*2.4,yy-Math.sin(a)*sz*2.4);c.stroke();
      }
    }
    c.restore();
  }
  // The three Sky hazards share accent colours, but have distinct motion signatures:
  // inward curved streaks, a downward pressure packet, and gentle rising drift.
  function skyStar(c,x,y,size,angle,alpha,p=palette.sky){
    if(alpha<=0||size<=0)return;
    const a=c.globalAlpha;
    c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=a*clamp(alpha);
    c.beginPath();c.moveTo(0,-size);c.quadraticCurveTo(size*.20,-size*.24,size*.66,0);
    c.quadraticCurveTo(size*.20,size*.24,0,size);c.quadraticCurveTo(-size*.20,size*.24,-size*.66,0);
    c.quadraticCurveTo(-size*.20,-size*.24,0,-size);c.closePath();
    c.strokeStyle=p.dark;c.lineWidth=Math.max(.65,size*.19);c.stroke();
    c.fillStyle=p.hot;c.fill();c.restore();
  }
  function skyStroke(c,width,alpha,hot=palette.sky.edge){
    const p=palette.sky,base=c.globalAlpha;
    c.lineCap=c.lineJoin='round';
    c.globalAlpha=base*alpha*.83;c.strokeStyle=p.dark;c.lineWidth=width+2.35;c.stroke();
    c.globalAlpha=base*alpha;c.strokeStyle=hot;c.lineWidth=width;c.stroke();
    c.globalAlpha=base;
  }
  function skyField(c,run,b,reduced,front){
    const field=b.planetHazard.zone;
    const {x,y:wy,w,h}=field,y=wy-run.cameraY,t=time(run),p=palette.sky;
    c.save();
    if(!front){
      const g=c.createLinearGradient(x,0,x+w,0);
      [[0,.21],[.16,.11],[.45,.025],[.62,.02],[.84,.12],[1,.23]].forEach(([stop,a])=>g.addColorStop(stop,rgba(p,a)));
      c.fillStyle=g;c.fillRect(x,y,w,h);
      c.restore();return;
    }
    const corner=Math.min(13,w*.09,h*.08),lip=Math.min(34,w*.26);
    // Soft, narrow side columns leave the obstacle textures and center of the playfield clear.
    for(const dir of [-1,1]){
      const xx=x+w/2+dir*(w/2-2);
      const veil=c.createLinearGradient(xx,0,xx-dir*Math.min(15,w*.12),0);
      veil.addColorStop(0,rgba(p,.31));veil.addColorStop(1,rgba(p,0));
      c.fillStyle=veil;c.fillRect(dir===1?xx-Math.min(15,w*.12):xx,y+4,Math.min(15,w*.12),h-8);
    }
    for(const dir of [-1,1]){
      const xx=x+w/2+dir*(w/2-2);
      for(const ty of [-1,1]){
        const yy=y+h/2+ty*(h/2-2);
        c.beginPath();c.moveTo(xx,yy-ty*lip);
        c.lineTo(xx,yy-ty*corner);
        c.quadraticCurveTo(xx,yy,xx-dir*corner,yy);
        c.lineTo(xx-dir*lip,yy);skyStroke(c,2.4,.78,p.hot);
      }
    }
    const count=reduced?4:11;
    for(let i=0;i<count;i++){
      const q=reduced?(i+.5)/count:(t*.35+i/count+b.id*.079)%1;
      const xx=x+w*(.13+.74*seed(i,12))+Math.sin(q*tau+i)*w*.028;
      const yy=y+h*(.94-.88*q),a=Math.sin(q*Math.PI)*.91;
      if(i%3===0)skyStar(c,xx,yy,4.95,Math.PI*.09,a,palette.skyMint);
      else{
        const r=i%2?2.45:1.55;
        c.globalAlpha=a;c.beginPath();c.arc(xx,yy,r,0,tau);
        c.strokeStyle=p.dark;c.lineWidth=1.15;c.stroke();c.fillStyle=p.hot;c.fill();
      }
    }
    c.restore();
  }
  function skyInflow(c,x,y,r,t,id,reduced){
    const p=palette.sky;
    glow(c,p,x,y,r*1.92,r*1.92,.28);
    if(reduced)return;
    const count=8;
    c.save();
    for(let i=0;i<count;i++){
      const phase=(t*.64+i/count+id*.031)%1;
      const angle=id*.06+i*2.399-phase*2.9;
      const d=r*(.97-.73*phase),alpha=Math.sin(phase*Math.PI)*.92;
      const tx=x+Math.cos(angle)*d,ty=y+Math.sin(angle)*d;
      c.beginPath();
      c.moveTo(x+Math.cos(angle+.39)*(d+r*.16),y+Math.sin(angle+.39)*(d+r*.16));
      c.quadraticCurveTo(x+Math.cos(angle+.18)*(d+r*.11),y+Math.sin(angle+.18)*(d+r*.11),tx,ty);
      skyStroke(c,i%3===0?2.65:1.8,alpha,i%3===1?palette.skyMint.edge:p.edge);
      if(i%2===0)skyStar(c,tx,ty,4.45,angle,alpha,p);
    }
    c.restore();
  }
  function skyWarning(c,run,h,reduced){
    const p=palette.sky,q=clamp(h.charge||0),w=h.targetW||run.cellSize*1.32,hh=h.targetH||run.cellSize*3.3;
    const x=h.targetX,y=h.targetY-run.cameraY,a=.44+q*.54,side=w*.49;
    c.save();
    const g=c.createLinearGradient(x-side,0,x+side,0);
    [[0,.46],[.14,.20],[.50,.08],[.86,.20],[1,.46]].forEach(([stop,op])=>g.addColorStop(stop,rgba(p,a*op)));
    c.fillStyle=g;c.beginPath();c.roundRect(x-side,y-hh/2,side*2,hh,Math.min(11,w*.15));c.fill();
    c.beginPath();c.roundRect(x-side,y-hh/2,side*2,hh,Math.min(11,w*.15));
    c.setLineDash([6,7]);if(!reduced)c.lineDashOffset=-time(run)*18;skyStroke(c,1.9,a,p.hot);c.setLineDash([]);
    for(let i=0;i<2;i++){
      const yy=y-hh*.23+i*hh*.42+q*hh*.085,r=w*.16;
      c.beginPath();c.moveTo(x-r,yy-r*.27);c.quadraticCurveTo(x,yy+r*1.14,x+r,yy-r*.27);
      skyStroke(c,2.6,a,p.hot);
    }
    c.restore();
  }
  function skyPressure(c,x,y,width,height,t,reduced){
    const p=palette.sky,life=1-t,py=y-height*.5+ease(t)*height;
    glow(c,p,x,py,width*1.59,height*.48,life*.86);
    c.save();c.globalAlpha=life*.6;
    const wave=c.createLinearGradient(0,py-height*.07,0,py+height*.14);
    wave.addColorStop(0,rgba(p,0));wave.addColorStop(.63,rgba(p,.29));wave.addColorStop(1,rgba(p,.64));
    c.fillStyle=wave;c.beginPath();c.ellipse(x,py,width*.48,height*.135,0,0,tau);c.fill();c.restore();
    c.save();
    for(let i=0;i<3;i++){
      const w=width*(.49-.087*i),yy=py-i*height*.105;
      c.beginPath();c.moveTo(x-w,yy-height*.038);
      c.bezierCurveTo(x-w*.57,yy+height*.14,x+w*.57,yy+height*.14,x+w,yy-height*.038);
      skyStroke(c,4.4-i*.64,life*(.99-i*.18),i===0?p.hot:p.edge);
    }
    if(!reduced)for(let i=0;i<7;i++){
      const side=i%2===0?1:-1,d=.12+seed(i,10)*.51;
      skyStar(c,x+side*width*d,py-height*(.04+seed(i,2)*.27),4.6-.29*i,.2*i,life,p);
    }
    c.restore();
  }
  function skyVortexBurst(c,x,y,r,t,reduced){
    const p=palette.sky,life=1-t,cur=ease(t);
    glow(c,p,x,y,r*(.58+cur),r*(.58+cur),life*.88);
    c.save();
    for(let i=0;i<(reduced?3:7);i++){
      const a=i*2.399+t*.8,d=r*(.21+cur*(.63+seed(i,22)*.35));
      const xx=x+Math.cos(a)*d,yy=y+Math.sin(a)*d;
      c.beginPath();c.moveTo(xx,yy);c.lineTo(xx-Math.cos(a)*r*.15*life,yy-Math.sin(a)*r*.15*life);
      skyStroke(c,2.4,life,i%3===0?palette.skyMint.edge:p.edge);
      skyStar(c,xx,yy,4.2*life+.70,a,life,p);
    }
    c.restore();
  }
  function warning(c,run,h,kind){
    if(!Number.isFinite(h.targetX)||!Number.isFinite(h.targetY))return;
    const p=kind==='eruption'?palette.prism:palette.sky,q=clamp(h.charge||0);
    const w=h.targetW||run.cellSize*2.1, hh=h.targetH||run.cellSize*2.9;
    const x=h.targetX,y=h.targetY-run.cameraY;
    c.save();c.globalAlpha=.36+.61*q;
    glow(c,p,x,y,w*1.32,hh*1.26,.42);
    c.setLineDash([6,7]);
    c.beginPath();c.roundRect(x-w/2,y-hh/2,w,hh,Math.min(11,w*.2));
    c.strokeStyle=p.dark;c.lineWidth=3.25;c.stroke();c.strokeStyle=p.hot;c.lineWidth=1.45;c.stroke();
    c.setLineDash([]);
    const base=kind==='eruption'?y+hh*.44:y-hh*.39,dir=kind==='eruption'?-1:1;
    c.fillStyle=p.hot;c.strokeStyle=p.dark;c.lineWidth=2;c.lineJoin='round';
    for(let i=-1;i<=1;i++) {
      const px=x+i*w*.25,yy=base+dir*q*7;
      c.beginPath();c.moveTo(px,yy+dir*6);c.lineTo(px-4,yy);c.lineTo(px+4,yy);c.closePath();c.stroke();c.fill();
    }
    c.restore();
  }
  function spitWarning(c,run,line,charge,reduced){
    const dx=line.endX-line.x,dy=line.endY-line.y,len=Math.hypot(dx,dy),q=clamp(charge);
    if(len<5||!inView(run,Math.min(line.y,line.endY)-8,Math.abs(dy)+16))return;
    const rise=reduced?1:1-(1-clamp(q/.5))**2;
    const front=len*rise;
    if(front<3)return;
    c.save();c.translate(line.x,line.y-run.cameraY);c.rotate(line.angle);
    c.globalAlpha=reduced?.92:rise*(.47+.51*q);
    c.lineCap='round';c.lineJoin='round';
    c.setLineDash([5,7]);
    c.lineDashOffset=reduced?0:-q*12;
    c.beginPath();c.moveTo(2,0);c.lineTo(front,0);
    c.strokeStyle='#542939';c.lineWidth=4.0;c.stroke();
    c.strokeStyle='#ffd27e';c.lineWidth=1.82;c.stroke();
    c.setLineDash([]);
    for(let i=43;i<front-6;i+=52){
      c.beginPath();c.moveTo(i-5,-3.3);c.lineTo(i,0);c.lineTo(i-5,3.3);
      c.strokeStyle='#572138';c.lineWidth=3.6;c.stroke();
      c.strokeStyle='#ffe6a1';c.lineWidth=1.62;c.stroke();
    }
    c.restore();
  }
  function draw(c,run,reduced=false){
    const s=run.planetHazardState;if(!s)return;
    const cy=run.cameraY,w=run.cellSize;
    c.save();
    if(run.worldId===5)window.SlimeSkyCrystal?.telegraphs(c,run,reduced);
    for(const b of setFor(run)){
      const h=b.planetHazard;
      if(!h)continue;
      if(h.cellPlant){
        if(h.kind==='spitter'){
          const line=window.SlimePlanetHazards.spitLine(run,b);
          if(line)spitWarning(c,run,line,h.charge,reduced);
        }
        if(h.kind==='perfume'&&h.zone&&(b.dead||live(b))){
          const ended=b.dead?(h.fogDissolveAt??s.time):null;
          const age=ended==null?0:Math.max(0,s.time-ended);
          const fade=1-clamp(age/window.SlimePlanetHazards.CONFIG.gasDissolve);
          if(fade>0){
            const opacity=fade*fade*(3-2*fade);
            if(h.bubbleAt!=null&&inView(run,h.zone.y-w*.20,h.zone.h+w*.80))window.SlimeFloraArt?.gas(c,run,b,reduced,opacity);
            if(inView(run,b.y-w,w*3)){
              if(ended==null)window.SlimeFloraArt?.cellPlant(c,run,b,b.y-cy,reduced);
            }
          }
        }
        continue;
      }
      if(run.worldId===3&&h.kind==='mine'&&h.armedAt!=null&&live(b)&&inView(run,b.y-w*2,w*5))
        window.SlimeCandyTech?.mineWarning(c,run,b,reduced);
      if(run.worldId===3&&h.kind==='weaken'&&window.SlimeCandyTech){
        if((b.dead||live(b))&&h.zone&&inView(run,h.zone.y,h.zone.h))window.SlimeCandyTech.field(c,run,b,reduced,true);
        continue;
      }
      if(run.worldId===5&&h.kind==='eruption'&&window.SlimeSkyCrystal&&live(b)){
        const mark=h.phase==='aim'&&window.SlimePlanetHazards.eruptionMarker(run,h);
        if(mark&&inView(run,mark.y,mark.h))window.SlimeSkyCrystal.warning(c,run,h,reduced);
        continue;
      }
      if(!live(b)||!inView(run,b.y,w*5))continue;
      if(h.wallPlant) {
        if(h.kind==='perfume')window.SlimeFloraArt?.field(c,run,b,reduced,true);
        window.SlimeFloraArt?.plant(c,run,b,reduced);
        continue;
      }
      // The deep haze sits behind tiles; the same footprint needs a light
      // foreground read, including when a full wall covers the background.
      if(run.worldId===5&&h.kind==='lowGravity'&&h.zone&&inView(run,h.zone.y,h.zone.h))skyField(c,run,b,reduced,true);
      else if(h.zone&&zones[h.kind]){
        const {x,y:wy,w:zw,h:zh}=h.zone,y=wy-cy,p=zones[h.kind];
        const gate=h.kind==='perfume'&&h.cloudStrength!=null?clamp(h.cloudStrength):1;
        if(gate>.01){
          c.save();
          c.globalAlpha=gate*(h.kind==='perfume'?1:.87);
          c.drawImage(zoneStamp(h.kind),x,y,zw,zh);
          if(h.kind==='perfume'){
            const t=time(run),nx=reduced?4:7;
            for(let i=0;i<nx;i++){
              const phase=reduced?(i+.6)/nx:(t*.26+i/nx+b.id*.047)%1;
              const fx=x+zw*(.15+.70*seed(i,5))+Math.sin(phase*Math.PI)*zw*.09;
              const fy=y+zh*(.88-phase*.77);
              glow(c,p,fx,fy,zw*.33,zh*.27,Math.sin(phase*Math.PI)*.44);
            }
          }else{
            // Corner brackets tell a local field from an ambient color wash.
            const gap=9,leg=Math.min(19,zw*.10);
            c.lineCap='round';c.lineJoin='round';
            for(const xx of [x+gap,x+zw-gap])for(const yy of [y+gap,y+zh-gap]){
              const dx=xx<x+zw/2?1:-1,dy=yy<y+zh/2?1:-1;
              c.beginPath();c.moveTo(xx,yy+dy*leg);c.lineTo(xx,yy);c.lineTo(xx+dx*leg,yy);
              c.strokeStyle=p.dark;c.lineWidth=3.1;c.stroke();c.strokeStyle=p.edge;c.lineWidth=1.45;c.stroke();
            }
          }
          c.restore();
        }
      }
      const x=b.x+b.w/2,y=b.y+b.h/2-cy;
      if(b.dead&&(h.kind==='vortex'||h.kind==='lowGravity'))drawBlock(c,run,b,b.y-cy,reduced);
      if(h.kind==='vortex')skyInflow(c,x,y,h.radius||w*1.5,time(run),b.id,reduced);
      if(h.phase!=='aim')continue;
      if(h.kind==='turret'&&h.beam){
        const l=h.beam,q=clamp(h.charge||0);
        if(run.worldId===3&&window.SlimeCandyTech){window.SlimeCandyTech.ray(c,run,l,q,reduced,false);continue;}
        beam(c,palette.red,l.x,l.y-cy,l.endX,l.endY-cy,1.1+q*1.45,.32+.61*q,false);
        glow(c,palette.red,l.x,l.y-cy,w*.8,w*.8,.32+q*.5);
      }else if(h.kind==='gravPulse')skyWarning(c,run,h,reduced);
      else if(h.kind==='eruption')warning(c,run,h,h.kind);
      else if(h.kind==='spitter'){
        const a=h.angle||0;
        glow(c,palette.leaf,x+Math.cos(a)*w*.37,y+Math.sin(a)*w*.23,w*.51,w*.51,.17+.62*clamp(h.charge||0));
      }
    }
    for(const p of s.projectiles||[]){
      if(!inView(run,p.y-p.r*5,p.r*10))continue;
      if(p.kind==='skyShard'){window.SlimeSkyCrystal?.projectile(c,p,cy,reduced);continue;}
      if(p.kind==='saliva'){window.SlimeFloraArt?.spit(c,p,cy,reduced);continue;}
      if(p.kind!=='seed')continue;
      if(run.worldId===1&&window.SlimeFloraArt?.projectile(c,p,cy,reduced))continue;
      const q=palette.leaf,r=p.r||w*.11,x=p.x,y=p.y-cy;
      const a=Math.atan2(p.vy,p.vx);c.save();c.translate(x,y);c.rotate(a);
      glow(c,q,-r*.55,0,r*4.4,r*3.15,.62);
      c.fillStyle='#653a34';c.beginPath();c.ellipse(0,0,r*1.23,r,.0,0,tau);c.fill();
      c.fillStyle='#ff777e';c.beginPath();c.ellipse(r*.05,-r*.07,r*.99,r*.74,.0,0,tau);c.fill();
      c.fillStyle='#ffddb7';c.beginPath();c.ellipse(r*.35,-r*.26,r*.32,r*.21,.0,0,tau);c.fill();c.restore();
    }
    for(const e of s.effects||[]){
      const x=e.x,y=e.y-cy,t=clamp(e.age/e.duration);
      const r=e.kind==='gasPop'?(e.radius||w)*1.6:e.h||e.radius||w;
      const top=e.y-r;
      if(!Number.isFinite(t)||!inView(run,top,e.y+r-top))continue;
      if(run.worldId===5&&window.SlimeSkyCrystal?.effect(c,run,e,reduced))continue;
      if(['perfumeDeath','spitterDeath','vineDeath'].includes(e.kind)){window.SlimeFloraArt?.death(c,e,cy,reduced);continue;}
      if(e.kind==='machineDeath'){window.SlimeCandyTech?.wreck(c,run,e,reduced);continue;}
      if(e.kind==='gasPop'){window.SlimeFloraArt?.gasPop(c,e,cy,reduced);continue;}
      if(e.kind==='salivaMuzzle'){window.SlimeFloraArt?.spitMuzzle(c,e,cy,reduced);continue;}
      if(e.kind==='salivaImpact'){window.SlimeFloraArt?.spitImpact(c,e,cy,reduced);continue;}
      if(e.kind==='seedImpact'&&run.worldId===1&&window.SlimeFloraArt){
        window.SlimeFloraArt.impact(c,e,cy,reduced);continue;
      }
      if(run.worldId===3&&window.SlimeCandyTech){
        if(e.kind==='beam'){window.SlimeCandyTech.ray(c,run,e,t,reduced,true);continue;}
        if(e.kind==='mineBlast'){window.SlimeCandyTech.blast(c,run,e,reduced);continue;}
        if(e.kind==='weakenResist'){window.SlimeCandyTech.guard(c,run,e);continue;}
      }
      if(e.kind==='beam'){
        const p=palette.red;
        beam(c,p,x,y,e.endX,e.endY-cy,(e.width||w*.24)*(1-.55*t),1-t,true);
        burst(c,p,x,y,w*.82,t,e.kind,reduced);
        glow(c,p,e.endX,e.endY-cy,w*.83,w*.67,1-t);
      }else if(e.kind==='eruption'){
        const p=palette.prism,width=e.w||w*3,height=e.h||w*2.5;
        const grow=Math.min(1,e.age/.16),fade=1-clamp((t-.53)/.47);
        const base=y+height*.50,hh=height*Math.max(.015,grow);
        glow(c,p,x,base-hh*.37,width*1.26,hh*1.1,fade*.58);
        c.save();c.globalAlpha=fade;
        if(!stamp(c,'spike',x,base-hh/2,width,hh)){
          for(let i=-2;i<=2;i++){const xx=x+i*width*.17,k=hh*(1-.18*Math.abs(i));jewel(c,xx,base-k*.48,width*.1,k*.5,p);}
        }
        c.restore();
        burst(c,p,x,base-hh*.33,width*.48,t,e.kind,reduced);
      }else if(e.kind==='gravPulse'){
        skyPressure(c,x,y,e.w||w*1.32,e.h||w*3.3,t,reduced);
      }else if(e.kind==='vortexBurst'){
        skyVortexBurst(c,x,y,e.radius||w*1.48,t,reduced);
      }else{
        const p=e.kind==='mineBlast'?palette.red:e.kind==='seedImpact'?palette.leaf:palette.sky;
        burst(c,p,x,y,e.radius||w*1.5,t,e.kind,reduced);
      }
    }
    c.restore();
  }
  function applyCamera(c,run,width,height,reduced=false) {
    const s=run.planetHazardState;
    if(reduced||run.worldId===1||!s||s.disorientation<.015||run.evacuation||run.coreEncounter)return;
    const q=s.disorientation;
    const angle=Math.sin(s.time*3.1)*q*.011;
    c.translate(width/2+Math.sin(s.time*3.4)*q*1.6,height/2);
    c.rotate(angle);c.translate(-width/2,-height/2);
  }
  function dazeBadge(c,x,y,seconds,width){
    c.save();c.font='900 14px Nunito, sans-serif';c.textBaseline='middle';
    const label='Дурман '+seconds.toFixed(1).replace('.',',')+' с';
    const w=c.measureText(label).width+18;x=clamp(x,w/2+6,width-w/2-6);
    c.beginPath();c.roundRect(x-w/2,y-11,w,22,10);
    c.fillStyle='#15394aef';c.fill();c.strokeStyle='#b2decf';
    c.lineWidth=1.25;c.stroke();
    c.textAlign='center';c.fillStyle='#edfff1';c.fillText(label,x,y+.5);c.restore();
  }
  function drawStatus(c,run,width,height,reduced=false) {
    const s=run.planetHazardState;if(!s||run.evacuation||run.coreEncounter||!run.slime)return;
    const slimeGas=run.worldId===1;
    const {x,y,radius}=run.slime, sy=y-run.cameraY;
    if(sy<72||sy>height-34)return;
    if(run.worldId===3)window.SlimeCandyTech?.weakenedSlime(c,run,reduced);
    const seconds=Math.max(0,Math.ceil(((s.dazeUntil||0)-s.time)*10-1e-8)/10);
    if(slimeGas&&s.confused){
      window.SlimeFloraArt?.dazed(c,run,x,sy,radius||22,reduced);
      dazeBadge(c,x,clamp(sy-(radius||22)-29,87,height-73),seconds,width);
      return;
    }
    const label=s.confused?'Дурман ↔':s.weakened?'Ослабление':s.lowGravity?'Низкая гравитация':null;
    const p=s.confused?palette.bloom:s.weakened?palette.red:palette.sky;
    if(!label)return;
    const above=sy-(radius||22)-21;
    const cy=run.worldId===3&&s.weakened&&above<121
      ?clamp(sy+(radius||22)+20,110,height-95)
      :clamp(above,89,height-95);
    if(!reduced&&!(run.worldId===3&&s.weakened))glow(c,p,x,sy,(radius||22)*3.1,(radius||22)*3,.17);
    statusBadge(c,label,clamp(x,83,width-83),cy,p,run.worldId===5||slimeGas?width:0);
  }
  window.SlimePlanetHazardVisuals=Object.freeze({preload,drawBlock,drawOverlay,drawFields,draw,drawStatus,applyCamera});
})();
