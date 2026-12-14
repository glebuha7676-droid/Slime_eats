/* Rooted cave flora. The renderer and simulation share the mouth/field geometry. */
(() => {
  'use strict';
  const paths={
    bramble:'assets/worlds/slime/hazards/overgrowth-broad-thorn.webp',
    spitterRig:'assets/worlds/slime/hazards/petal-spitter-rig.webp',
    vent:'assets/worlds/slime/hazards/daze-lime-bulbs.webp',
    vapor:'assets/worlds/slime/hazards/overgrowth-fog-puffs.webp',
    billow:'assets/worlds/slime/hazards/overgrowth-fog-billow.webp',
    roots:'assets/worlds/slime/hazards/overgrowth-root-rosette.webp',
    lime:'assets/worlds/slime/hazards/flora-tendril-lime.webp',
    teal:'assets/worlds/slime/hazards/flora-tendril-teal.webp',
    root:'assets/worlds/slime/hazards/flora-snap-root.webp',
    snap:'assets/worlds/slime/hazards/flora-snap-head.webp',
    bell:'assets/worlds/slime/hazards/flora-bell-head.webp',
    stem:'assets/worlds/slime/hazards/flora-bell-stem.webp',
    seed:'assets/worlds/slime/hazards/flora-snap-seed.webp',
    soft:'assets/worlds/slime/hazards/flora-pollen-soft.webp',
    curl:'assets/worlds/slime/hazards/flora-pollen-curl.webp'
  };
  const sprites={},silhouettes={};
  let haze,spitStamp,chargeGlow;
  const thornRigs=[];
  // Sprite landmarks are in the same model space for the sac and the puffs.
  const vents=[
    {u:.29,v:.15,a:-2.13,offset:.06,period:1.75,reach:.93},
    {u:.84,v:.28,a:-.65,offset:.51,period:2.22,reach:1.13},
    {u:.59,v:.74,a:.62,offset:.88,period:2.63,reach:1.06}
  ];
  function sacRig(t,b,reduced){
    const bias=(b.id||0)*.087;
    let exhale=0,local=0;
    for(const v of vents){
      const f=fract((t+bias+v.offset)/v.period);
      if(f<.18)exhale=Math.max(exhale,Math.sin(f/.18*pi)**1.35);
      // The inhale peaks across the phase wrap, so the body never snaps
      // between the last held pose and the first frame of the puff.
      const progress=f>.86?f-1:f;
      if(progress>=-.14&&progress<=.045)
        local=Math.max(local,Math.sin((progress+.14)/.185*pi)**2);
    }
    const breath=reduced?0:Math.sin(t*2.7+bias);
    const h=.77+(reduced?0:.012*breath+.071*local-.064*exhale);
    return {
      w:.89+(reduced?0:.010*breath+.029*local+.034*exhale),
      h,
      y:.89-h*.5
    };
  }
  const pi=Math.PI;
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const fract=n=>n-Math.floor(n);
  const tOf=run=>run.planetHazardState?.time||0;
  function preload(grid=false){
    if(typeof Image==='undefined')return;
    const keys=grid?['bramble','spitterRig','vent','vapor','billow','roots','curl']:Object.keys(paths);
    for(const key of keys){
      const path=paths[key];
      if(sprites[key])continue;
      const image=new Image();image.decoding='async';
      const url=window.SlimeGameAssets?.versionedAsset(path)||path;
      const model=key!=='seed'&&key!=='soft'&&key!=='curl';
      image.src=model?url+(url.includes('?')?'&':'?')+'floraModel=native1':url;
      sprites[key]=image;
    }
    return keys.map(key=>sprites[key]);
  }
  function stamp(c,key,x,y,w,h,angle=0,alpha=1) {
    const im=sprites[key];if(!im?.complete||!im.naturalWidth)return false;
    c.save();c.translate(x,y);
    if(angle)c.rotate(angle);
    c.globalAlpha*=alpha;c.drawImage(im,-w/2,-h/2,w,h);c.restore();
    return true;
  }
  function shade(c,key,x,y,w,h,angle,alpha) {
    const im=sprites[key];if(!im?.complete||!im.naturalWidth)return;
    let mask=silhouettes[key];
    if(!mask){
      mask=document.createElement('canvas');
      mask.width=im.naturalWidth;mask.height=im.naturalHeight;
      const ctx=mask.getContext('2d');ctx.drawImage(im,0,0);
      ctx.globalCompositeOperation='source-in';ctx.fillStyle='#252646';ctx.fillRect(0,0,mask.width,mask.height);
      silhouettes[key]=mask;
    }
    c.save();c.translate(x,y);c.rotate(angle);
    c.globalAlpha=alpha;
    c.drawImage(mask,-w/2,-h/2,w,h);c.restore();
  }
  // Four asymmetrical growth routes in one quadrant. Each starts at the same
  // buried crown, bends along the tile face and puts its barbs outside the path.
  const thornRoutes=[
    [[50,50,5.8],[43,45,5.2],[32,30,4.2],[18,26,3.8],[23,14,2.7],[10,5,.9],[3,8,.1]],
    [[50,50,5.7],[42,44,5.0],[27,32,4.5],[21,19,3.5],[9,17,2.6],[5,7,.2]],
    [[50,50,6.0],[48,41,5.4],[36,25,4.4],[39,13,3.6],[22,9,2.7],[15,3,.2]],
    [[50,50,5.8],[39,49,5.0],[25,37,4.1],[12,39,3.2],[17,22,2.5],[9,16,.2]]
  ];
  const thornLayouts=[[0,1,2,3],[2,0,3,1],[1,3,0,2],[3,2,1,0]];
  const thornInk=[
    ['#8d2047','#f54b72','#ff7996','#ffcad0'],
    ['#7d215a','#ee3d6c','#ff779c','#ffd1cd'],
    ['#903248','#f54d65','#ff9591','#ffd7b6'],
    ['#852251','#ee477e','#ff8eb6','#ffcfdf']
  ];
  function thornCanvas(){
    const layer=document.createElement('canvas');
    layer.width=layer.height=144;
    const c=layer.getContext('2d',{alpha:true});c.scale(1.44,1.44);
    return {layer,c};
  }
  function thornShape(c,vertices,fill,edge,width=1.95){
    c.beginPath();c.moveTo(...vertices[0]);
    for(let i=1;i<vertices.length;i++)c.lineTo(...vertices[i]);
    c.closePath();c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.lineJoin='round';c.stroke();}
  }
  function stem(c,points,ink){
    const faces=points.map(([x,y,r],i)=>{
      const p=points[Math.max(0,i-1)],q=points[Math.min(i+1,points.length-1)];
      const ox=q[0]-p[0],oy=q[1]-p[1],l=Math.hypot(ox,oy)||1;
      return [x,y,r,-oy/l,ox/l];
    });
    const flank=(factor,offset=0)=>faces.map(([x,y,r,dx,dy])=>[x+dx*r*factor,y+dy*r*factor+offset]);
    const [x,y]=points[0],[ex,ey]=points.at(-1),coat=c.createLinearGradient(x,y,ex,ey);
    coat.addColorStop(0,ink[0]);coat.addColorStop(.51,ink[1]);coat.addColorStop(1,ink[2]);
    thornShape(c,[...flank(1,2.2),...flank(-1,2.2).reverse()],'#291235a9',null);
    thornShape(c,[...flank(1),...flank(-1).reverse()],coat,'#56183f',2.2);
    thornShape(c,[...flank(1),...flank(.48).reverse()],'#86204376',null);
    thornShape(c,[...flank(-.57),...flank(-.18).reverse()],ink[2],null);
    c.beginPath();c.moveTo(...flank(-.30)[0]);
    for(const point of flank(-.34).slice(1,-1))c.lineTo(...point);
    c.strokeStyle=ink[3]+'b5';c.lineWidth=.85;c.lineCap='round';c.stroke();
  }
  function thornSpur(c,path,index,side,reach,ink){
    const p=path[index],q=path[index+1],dx=q[0]-p[0],dy=q[1]-p[1],length=Math.hypot(dx,dy)||1;
    const ax=dx/length,ay=dy/length,nx=-ay*side,ny=ax*side;
    const at=.54,x=p[0]+dx*at,y=p[1]+dy*at,r=p[2]+(q[2]-p[2])*at;
    const pos=(u,v)=>[clamp(x+ax*u+nx*v,3,97),clamp(y+ay*u+ny*v,3,97)];
    const tip=pos(reach*.70,reach+r),left=pos(-3.9,r*.45),right=pos(3.2,r*.46),corner=pos(-2.2,reach*.64+r);
    const coat=c.createLinearGradient(x,y,tip[0],tip[1]);coat.addColorStop(0,ink[0]);
    coat.addColorStop(.56,ink[1]);coat.addColorStop(1,ink[3]);
    thornShape(c,[left,corner,tip,right],coat,'#56183f',1.9);
    thornShape(c,[left,corner,tip,pos(.1,r*.71)],ink[2]+'bb',null);
  }
  function buildThornRig(variant){
    const body=thornCanvas(),tips=[],layout=thornLayouts[variant],ink=thornInk[variant];
    for(let i=0;i<4;i++){
      const route=thornRoutes[layout[i]],angle=i*pi/2,outer=thornCanvas();
      const orient=c=>{c.translate(50,50);c.rotate(angle);c.translate(-50,-50);};
      const c=body.c;c.save();orient(c);stem(c,route.slice(0,3),ink);c.restore();
      const s=outer.c;s.save();orient(s);
      // The layer begins just past the live root, with overlap at its hinge.
      const [x,y,r]=route[2];
      const neck=[x+(route[1][0]-x)*.21,y+(route[1][1]-y)*.21,r*1.07],path=[neck,...route.slice(2)];
      thornSpur(s,path,1,i%2?1:-1,11.4,ink);
      thornSpur(s,path,2,i%2?-1:1,12.6,ink);
      thornSpur(s,path,path.length-2,i%2?1:-1,7.8,ink);
      // A paired offshoot takes a different route along the tile rim instead
      // of reading as four isolated diagonals or an emblem.
      {
        const [fx,fy,fr]=route[3],far=(i+variant)%2===0;
        const branch=far
          ? [[fx,fy,fr*.80],[fx+9,fy-8,3.0],[fx+20,fy-6,2.2],[Math.min(79,fx+31),Math.max(3,fy-16),.25]]
          : [[fx,fy,fr*.74],[Math.max(4,fx-8),fy+7,2.9],[Math.max(4,fx-4),fy+16,2.15],[Math.max(3,fx-14),fy+23,.3]];
        thornSpur(s,branch,1,far?1:-1,far?8.6:7.6,ink);
        stem(s,branch,ink);
      }
      stem(s,path,ink);s.restore();
      const dx=x-50,dy=y-50;
      tips.push({layer:outer.layer,x:50+dx*Math.cos(angle)-dy*Math.sin(angle),y:50+dx*Math.sin(angle)+dy*Math.cos(angle)});
    }
    // Freeze the entire junction, including the first few pixels of each
    // arm. Cache that small overlap with the body instead of repainting it.
    body.c.save();body.c.beginPath();body.c.rect(31,31,38,38);body.c.clip();
    for(const {layer} of tips)body.c.drawImage(layer,0,0,100,100);
    body.c.restore();
    const crown=thornCanvas(),c=crown.c;
    const coat=c.createLinearGradient(43,41,57,59);
    coat.addColorStop(0,ink[2]);coat.addColorStop(.5,ink[1]);coat.addColorStop(1,ink[0]);
    thornShape(c,[[41,48],[46,42],[54,41],[60,47],[58,55],[52,60],[44,56]],'#2b1639a8');
    thornShape(c,[[41,47],[46,41],[54,40],[61,46],[58,54],[52,59],[43,55]],coat,'#541735',2.3);
    thornShape(c,[[45,44],[51,42],[55,45],[49,47],[45,51],[43,48]],ink[3]+'cf');
    thornShape(c,[[48,53],[51,48],[55,46],[54,50],[57,53],[51,52],[50,56]],'#81214f');
    return {body:body.layer,tips,crown:crown.layer};
  }
  function rootedThorns(c,run,b,reduced,w,h){
    const id=Number(b.id)||0,variant=((b.planetHazard.variant||0)*3+Math.imul(id,7))&3;
    const rig=thornRigs[variant]??=buildThornRig(variant);
    const t=tOf(run),r=b.planetHazard.recoil||0;
    const age=b.planetHazard.thornsFrom==null?0:Math.max(0,t-b.planetHazard.thornsFrom);
    const grow=reduced?1:1-(1-clamp(age/.57))**2.05;
    c.save();
    if(grow<1){
      // A rooted bud is visible at distance; the barbed arms then travel
      // outward in-place. The collision tile itself never scales or shifts.
      c.beginPath();c.ellipse(0,0,w*(.158+grow*.58),h*(.158+grow*.58),0,0,pi*2);c.clip();
    }
    c.drawImage(rig.body,-w*.5,-h*.5,w,h);
    c.save();c.beginPath();c.rect(-w*.5,-h*.5,w,h);c.rect(-w*.19,-h*.19,w*.38,h*.38);c.clip('evenodd');
    rig.tips.forEach(({layer,x,y},i)=>{
      const f=fract(t*.43-id*.103-i*.237),wave=f<.43?Math.sin(f/.43*pi)**2:0;
      const snap=Math.sin((1-r)*pi*1.23)*r, sign=i%2?1:-1;
      const px=(x*.01-.5)*w,py=(y*.01-.5)*h;
      const breath=reduced?1:.96+.039*wave+.038*snap;
      c.save();c.translate(px,py);
      if(!reduced){c.rotate(sign*(.065*wave+.17*snap));c.scale(breath,breath);}
      c.drawImage(layer,-w*.5-px,-h*.5-py,w,h);c.restore();
    });
    c.restore();c.restore();c.drawImage(rig.crown,-w*.5,-h*.5,w,h);
  }
  function pollenShade() {
    if(haze)return haze;
    haze=document.createElement('canvas');haze.width=haze.height=144;
    const c=haze.getContext('2d'),g=c.createRadialGradient(72,72,0,72,72,72);
    for(const [at,color]of [[0,'#ffb0caac'],[.37,'#ff91bc8c'],[.63,'#f878a466'],[.84,'#de508830'],[1,'#da408a00']])g.addColorStop(at,color);
    c.fillStyle=g;c.fillRect(0,0,144,144);return haze;
  }
  function gas(c,run,b,reduced,opacity=1){
    window.SlimeGasArt?.field(c,run,b,reduced,opacity,sprites.billow,sprites.vapor);
  }
  function ventPlume(c,run,b,reduced,ended,opacity){
    const time=tOf(run),emitterTime=ended??time,bias=(b.id||0)*.087;
    const cell=b.w,side=b.planetHazard.direction===-1?-1:1;
    const w=cell,h=b.h,vapor=sprites.vapor;
    for(let i=0;i<vents.length;i++){
      const vent=vents[i],ttl=.77+.075*i;
      // Anchor every packet to the actual animated port at emission time.
      // A dead emitter can only finish the puffs it already released.
      const last=emitterTime-fract((emitterTime+bias+vent.offset)/vent.period)*vent.period;
      const age=time-last;
      if(age>=ttl)continue;
      const f=age/ttl,rig=sacRig(last,b,reduced);
      const x0=b.x+w*(.5+(vent.u-.5)*side*rig.w);
      const y0=b.y+h*(rig.y+(vent.v-.5)*rig.h)-run.cameraY;
      const dx=Math.cos(vent.a)*side,dy=Math.sin(vent.a);
      const ease=1-(1-f)**2.1,d=w*vent.reach*ease;
      const curl=(reduced?0:Math.sin(f*Math.PI)*w*.19)*(i===1?-1:1);
      const fx=x0+dx*d-dy*curl,fy=y0+dy*d+dx*curl;
      const size=w*(.21+.57*f);
      const start=clamp(f*9),alpha=opacity*start*start*(3-2*start)*(1-f)**1.12*(reduced?.70:1);
      window.SlimeGasArt?.spray(c,sprites.billow,vapor,i,fx,fy,size,size*.94,vent.a*side+f*.79,alpha*.92);
    }
  }
  function ventDissolve(c,run,b,reduced,age){
    const t=age/.61;
    if(t>=1)return;
    const spread=1-(1-t)**2.4,w=b.w,h=b.h;
    const x=b.x+w*.5,y=b.y+h*.51-run.cameraY;
    const alpha=(1-t)**1.35;
    // The silhouette gives way to a soft cloud on the first frame; the
    // three little rolls then uncurl from the plant, never like debris.
    window.SlimeGasArt?.spray(c,sprites.billow,sprites.vapor,0,x,y-h*.10*spread,w*(.96+.83*spread),h*(.88+.53*spread),.10,.96*alpha);
    if(reduced)return;
    const lobes=[[-.78,-.31,-.42],[.83,-.44,.52],[.24,.49,-.71]];
    for(const [dx,dy,a] of lobes){
      const size=w*(.46+.47*spread);
      window.SlimeGasArt?.spray(c,sprites.billow,sprites.vapor,0,x+w*dx*(.19+.83*spread),y+h*dy*(.29+.79*spread),size,size*.88,
        a+.24*spread,.69*alpha);
    }
  }
  function glare(c,x,y,diameter,alpha){
    if(alpha<=0)return;
    if(!chargeGlow){
      chargeGlow=document.createElement('canvas');chargeGlow.width=chargeGlow.height=72;
      const ctx=chargeGlow.getContext('2d'),g=ctx.createRadialGradient(36,36,0,36,36,36);
      for(const [a,col] of [[0,'#fff6b8ff'],[.24,'#ffb941da'],[.50,'#ff8b2880'],[.78,'#ed4d152b'],[1,'#d94e0c00']])g.addColorStop(a,col);
      ctx.fillStyle=g;ctx.fillRect(0,0,72,72);
    }
    c.save();c.globalAlpha*=alpha;c.drawImage(chargeGlow,x-diameter/2,y-diameter/2,diameter,diameter);c.restore();
  }
  function salivaTexture(){
    if(spitStamp)return spitStamp;
    spitStamp=document.createElement('canvas');spitStamp.width=96;spitStamp.height=64;
    const c=spitStamp.getContext('2d'),g=c.createRadialGradient(57,24,1,55,34,41);
    g.addColorStop(0,'#fff0a0');g.addColorStop(.21,'#ffd34d');g.addColorStop(.50,'#ff9b27');
    g.addColorStop(.78,'#ed6527');g.addColorStop(1,'#9b3b37');
    c.beginPath();c.moveTo(6,42);c.bezierCurveTo(8,38,28,21,39,13);
    c.bezierCurveTo(62,-2,89,13,91,31);c.bezierCurveTo(94,57,65,58,50,53);
    c.bezierCurveTo(31,47,19,51,6,42);c.closePath();
    c.fillStyle=g;c.fill();c.strokeStyle='#673342';c.lineWidth=4;c.stroke();
    c.fillStyle='#fff7c8e8';c.beginPath();c.ellipse(62,21,12,4,.27,0,pi*2);c.fill();
    c.fillStyle='#ffd770be';c.beginPath();c.ellipse(79,35,3.8,2.4,-.54,0,pi*2);c.fill();
    return spitStamp;
  }
  function gel(c,x,y,w,h,angle,alpha=1){
    c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=alpha;
    c.drawImage(salivaTexture(),-w/2,-h/2,w,h);c.restore();
  }
  function cellPlant(c,run,b,sy,reduced) {
    const h=b.planetHazard,w=b.w,height=b.h,x=b.x+w/2,y=sy+height/2,t=tOf(run);
    const r=h.recoil||0,q=clamp(h.charge||0),phase=h.phase;
    c.save();c.beginPath();c.rect(b.x+.2,sy+.2,w-.4,height-.4);c.clip();
    if(h.kind==='vine'){
      c.translate(x,y);
      rootedThorns(c,run,b,reduced,w*.96,height*.96);
      c.restore();return;
    }
    c.translate(x,y);
    if(h.kind==='perfume'){
      const rig=sacRig(t,b,reduced);
      c.scale(h.direction===-1?-1:1,1);
      const cy=height*(rig.y-.5);
      shade(c,'vent',0,cy+height*.025,w*(rig.w+.040),height*(rig.h+.042),0,.53);
      stamp(c,'vent',0,cy,w*rig.w,height*rig.h);
    }else{
      cellSpitter(c,b,w,height,t,r,q,phase,reduced);
    }
    c.restore();
  }
  function cellSpitter(c,b,w,height,t,r,q,phase,reduced){
    const h=b.planetHazard,im=sprites.spitterRig;
    if(!im?.complete||!im.naturalWidth)return;
    const ease=k=>k*k*(3-2*k);
    let angle=h.visualAngle??h.angle??0;
    if(phase==='aim')angle=h.angle;
    else if(r>0&&h.recoilAngle!=null){
      const turn=angle-h.recoilAngle;
      angle=h.recoilAngle+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-r)**2;
    }
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const side=dx<0?-1:1;
    const pitch=Math.atan2(dy,Math.abs(dx));
    const mouth=window.SlimePlanetHazards.plantMouth(b,angle);
    const mx=mouth.x-(b.x+w/2),my=mouth.y-(b.y+height/2);
    const shut=phase==='aim'?ease(clamp((q-.06)/.34)):0;
    const fill=phase==='aim'?ease(clamp((q-.34)/.66)):0;
    const breath=reduced?0:Math.sin(t*2.7+(b.id||0)*.36);
    const wind=phase==='track'?Math.sin(clamp((t-(h.watchAt??t))/.44)*pi):0;
    const spring=reduced?0:Math.sin((1-r)*pi*1.65)*r;
    const kick=reduced?0:(.065*r+.027*fill+.026*spring)*w;
    const u=w/160, v=height/160;

    // Root is bolted to the tile; only the head turns. The painted frames
    // share one mouth anchor, including when the attack points steeply up.
    c.save();c.scale(side,1);
    c.drawImage(im,0,0,160,160,-80*u,-80*v,160*u,160*v);
    c.restore();
    c.save();c.translate(mx-dx*kick,my-dy*kick);
    c.rotate(pitch*side);c.scale(side,1);
    const sx=(.915-.044*shut+.086*fill+.115*r)*u;
    const sy=(.948-.19*shut+.22*fill-.105*r-.04*wind+.018*breath)*v;
    // Close first, then inflate the closed cheeks. Recoil restores the open
    // face immediately; the movement trails the shot rather than leading it.
    if(shut<.999)c.drawImage(im,160,0,160,160,-131*sx,-73*sy,160*sx,160*sy);
    if(shut>.001){
      c.save();c.globalAlpha*=shut;
      c.drawImage(im,320,0,160,160,-131*sx,-73*sy,160*sx,160*sy);c.restore();
    }
    if(fill>.20){
      glare(c,-w*.06,-height*.018,w*(.14+.15*fill),fill*.50);
    }
    c.restore();
  }
  function spitWarning(c,run,b,reduced){
    const h=b.planetHazard,q=clamp(h.charge||0);
    if(h.phase!=='aim'||q<=0)return;
    const a=h.angle,o=window.SlimePlanetHazards.plantMouth(b,a),w=b.w;
    const dx=Math.cos(a),dy=Math.sin(a),s=tOf(run);
    // Small tapered glints announce the locked direction without creating
    // extra orange globs that could be mistaken for live projectiles.
    for(let i=0;i<(reduced?2:4);i++){
      const d=(.57+i*(reduced?.96:.65))*w;
      const xx=o.x+dx*d,yy=o.y+dy*d;
      if(xx<run.gridOffsetX||xx>run.gridOffsetX+run.columns*w)break;
      const fade=clamp((q-.10-i*.055)/.23);
      const pulse=reduced?1:.86+.14*Math.sin(s*9-i*.8);
      const size=w*(.16-i*.012),life=fade*pulse*(.84-i*.12);
      c.save();c.translate(xx,yy-run.cameraY);c.rotate(a);
      c.globalAlpha*=life;
      c.beginPath();c.moveTo(size*.5,0);c.lineTo(-size*.13,size*.19);
      c.lineTo(-size*.44,0);c.lineTo(-size*.13,-size*.19);c.closePath();
      c.fillStyle='#ffdc78';c.strokeStyle='#9d462d';c.lineWidth=w*.015;
      c.stroke();c.fill();c.restore();
    }

  }
  function spit(c,p,cy,reduced){
    const r=p.r,angle=Math.atan2(p.vy,p.vx),x=p.x,y=p.y-cy;
    const tail=Math.min(Math.hypot(p.vx,p.vy)*p.age,r*(reduced?3.9:6.2));
    if(tail>r*.25){
      c.save();c.translate(x,y);c.rotate(angle);
      const fade=c.createLinearGradient(-tail,0,0,0);
      fade.addColorStop(0,'#a93f1600');
      fade.addColorStop(.51,'#ff8b397b');
      fade.addColorStop(1,'#ffd666eb');
      c.beginPath();c.moveTo(-tail,0);
      c.bezierCurveTo(-tail*.55,-r*.10,-tail*.28,-r*.55,0,-r*.51);
      c.lineTo(0,r*.44);
      c.bezierCurveTo(-tail*.36,r*.49,-tail*.43,r*.12,-tail,0);
      c.fillStyle=fade;c.fill();c.restore();

    }
    if(!reduced){
      const slip=Math.min(tail*.40,r*2.2);
      gel(c,x-Math.cos(angle)*slip,y-Math.sin(angle)*slip,r*1.67,r*.90,angle,.32);
    }
    const stretch=reduced?0:.18*Math.max(0,1-p.age/.12);
    gel(c,x,y,r*3.62*(1+stretch),r*2.41*(1-stretch*.66),angle);
  }
  function spitMuzzle(c,e,cy,reduced){
    const q=clamp(e.age/e.duration),r=e.radius||16,a=e.angle||0;
    const x=e.x+Math.cos(a)*r*(.14+.66*q),y=e.y-cy+Math.sin(a)*r*(.14+.66*q);
    glare(c,x,y,r*(1.12+.69*q),(1-q)**1.2*.54);
    const n=reduced?2:5;
    for(let i=0;i<n;i++){
      const angle=a+(i/(n-1)-.5)*1.82,dist=r*(.13+1.21*(1-(1-q)**2))*(1-i*.077);
      gel(c,e.x+Math.cos(angle)*dist,e.y-cy+Math.sin(angle)*dist,
        r*(.39-.11*q),r*(.24-.08*q),angle,(1-q)**1.28*.78);
    }
  }
  function spitImpact(c,e,cy,reduced){
    const q=clamp(e.age/e.duration),f=1-(1-q)**2,r=e.radius||16;
    const x=e.x,y=e.y-cy,a=e.angle||0;
    if(e.surface){
      // A face splash persists long enough to read when the projectile
      // only travelled to a neighbouring solid tile. It deals no damage.
      const swell=Math.min(1,q*5);
      glare(c,x,y,r*2.65,(1-q)*.34);
      gel(c,x,y,r*(1.28+.28*swell),r*(.40+.25*swell),a+pi*.5,(1-q)**1.1*.89);
    }
    const n=e.surface?(reduced?3:6):3;
    for(let i=0;i<n;i++){
      const tilt=e.surface?a+pi+(i/(n-1)-.5)*2.65:a+(i-1)*1.28;
      const d=e.surface?r*(.16+f*(.81+(i%3)*.20)):r*(.10+f*.59);
      gel(c,x+Math.cos(tilt)*d,y+Math.sin(tilt)*d+r*q*q*.27,
        r*(.43-.13*q),r*(.25-.09*q),tilt,(1-q)*(e.surface?.86:.67));
    }
  }
  function vine(c,run,b,sy,reduced) {
    if(run.worldId===1){cellPlant(c,run,b,sy,reduced);return true;}
    const h=b.planetHazard,w=b.w,x=b.x+w*.5,y=sy+b.h*.5, recoil=h.recoil||0;
    const variant=h.variant||0;
    const sway=reduced?0:Math.sin(tOf(run)*2.1+(b.id||0)*.62)*.035+recoil*.09;
    c.save();c.translate(x,y);if(variant%2)c.scale(-1,1);
    // Two open vines cross different faces, like tendrils crawling over
    // a real rock. The underlying block and crack remain readable.
    const a=variant===2?'lime':'teal',d=variant===2?'teal':'lime';
    shade(c,a,w*.23,w*.23,w*.59,w*.49,-.19+sway,.52);
    shade(c,d,-w*.033,w*.024,w*1.10,w*1.02,.08+sway,.62);
    const short=stamp(c,a,w*.22,w*.18,w*.56,w*.46,-.19+sway,.94);
    const long=stamp(c,d,-w*.032,-w*.017,w*1.07,w*.99,.08+sway);
    c.restore();return short||long;
  }
  function plant(c,run,b,reduced) {
    const h=b.planetHazard,perfume=h.kind==='perfume',mouth=window.SlimePlanetHazards.plantMouth(b);
    const time=tOf(run),w=b.w,side=mouth.dir,cy=run.cameraY;
    const age=h.recoil||0,q=clamp(h.charge||0),swell=(Math.sin(time*2.35+(b.id||0)*.48)+1)/2;
    const pitch=perfume?-.20:clamp(Math.sin(h.visualAngle??h.angle??0)*.58,-.54,.54);
    const bob=reduced?0:(swell-.5)*w*.05;
    const kick=reduced?0:-w*.11*age;
    const x=mouth.x,y=mouth.y-cy;
    c.save();c.translate(x,y);c.scale(side,1);
    // Stem starts inside the supporting rock. Rock remains visibly solid;
    // mouth hangs out over the vacant tile. Scale/rotate rig, never flip frames.
    if(perfume){
      stamp(c,'stem',-w*.48,w*.35,w*.71,w*.75,.63,.94);
      // The stocky cup hangs from the side wall. Its oval opening
      // sits at the unchanged origin of the pollen effect.
      stamp(c,'bell',-w*.132,w*.151+bob,w*(.73+swell*.026),w*(.64+swell*.031),pitch+bob*.011);
    }else{
      stamp(c,'root',-w*.52,w*.32,w*.76,w*.45,1.05,.95);
      c.save();c.translate(kick,bob);
      const tilt=pitch*(.80+.20*q);
      c.rotate(tilt);
      const width=w*(.78+.12*q+.076*age),height=w*(.63+.123*q-.13*age);
      // Keep the new cup's throat on the existing projectile origin.
      stamp(c,'snap',-width*.154,height*.16,width,height,-Math.sin(time*2)*.018*(reduced?0:1));
      if(q>.25){
        // A seed gathers just inside the throat before launch.
        const s=(q-.25)/.75;
        stamp(c,'seed',-w*.105,0,w*(.124+s*.14),w*(.089+s*.09),0,s*.94);
      }
      c.restore();
    }
    c.restore();
  }
  function field(c,run,b,reduced,front) {
    const zone=b.planetHazard.zone;
    if(!zone?.ellipse)return;
    const {x,y:wy,w,h}=zone, y=wy-run.cameraY;
    const mouth=window.SlimePlanetHazards.plantMouth(b),t=tOf(run),side=mouth.dir;
    const size=b.w;
    c.save();
    // Alpha fades into the actual ellipse, with no rectangular hitbox or
    // universal screen tint. A faint back layer is occluded by terrain.
    c.globalAlpha=front?.49:.72;
    c.drawImage(pollenShade(),x,y,w,h);
    if(front){
      c.globalAlpha=1;
      const breath=reduced?.57:.47+.21*Math.sin(t*2.85+(b.id||0)*.39);
      c.save();c.translate(mouth.x,mouth.y-run.cameraY);c.scale(side,1);
      stamp(c,'curl',size*.20,-size*.052,size*.55,size*.35,-.24,breath);
      c.restore();
      const count=reduced?3:6;
      for(let i=0;i<count;i++){
        const phase=reduced?(i+.8)/count:fract(t*.57+i/count+(b.id||0)*.071);
        const life=Math.sin(phase*pi);
        const flow=clamp((mouth.x-x)/w+side*(.13+phase*.55),.27,.73);
        const rise=.62-phase*.27+Math.sin(i*3.4+phase*2.1)*.19;
        const sz=.59+.53*phase;
        stamp(c,i%2?'soft':'curl',x+w*flow,y+h*rise,size*(.71+.86*sz),size*(.39+.32*sz),
          side*(-.13+.18*Math.sin(i+phase*pi)),life*(i%2?.46:.37));
      }
    }
    c.restore();
  }
  function projectile(c,p,cy,reduced){
    const r=p.r,angle=Math.atan2(p.vy,p.vx),x=p.x,y=p.y-cy;
    if(!sprites.seed?.complete||!sprites.seed.naturalWidth)return false;
    // Two small translucent seeds trail in the direction of the single
    // projectile, without a projectile strip or a hard rectangular edge.
    const dx=Math.cos(angle)*r,dy=Math.sin(angle)*r;
    if(!reduced){
      stamp(c,'seed',x-dx*1.95,y-dy*1.95,r*1.64,r*1.17,angle,.17);
      stamp(c,'seed',x-dx*1.1,y-dy*1.1,r*2.03,r*1.48,angle,.29);
    }
    return stamp(c,'seed',x,y,r*2.77,r*2.01,angle);
  }
  function impact(c,e,cy,reduced) {
    const q=clamp(e.age/e.duration),motion=1-(1-q)**2,r=e.radius||16;
    c.save();c.globalAlpha=(1-q)*.67;
    for(let i=0;i<(reduced?3:5);i++){
      const a=i*pi*2/5+.42;
      stamp(c,'seed',e.x+Math.cos(a)*r*(.15+.89*motion),e.y-cy+Math.sin(a)*r*(.15+.89*motion),
        r*(.24+.17*(1-q)),r*.3,a+i*.5);
    }
    c.restore();
  }
  window.SlimeFloraArt=Object.freeze({preload,vine,plant,field,projectile,impact,cellPlant,gas,ventPlume,ventDissolve,spitWarning,spit,spitMuzzle,spitImpact});
})();
