/* Rooted cave flora. The renderer and simulation share the mouth/field geometry. */
(() => {
  'use strict';
  const paths={
    bramble:'assets/worlds/slime/hazards/overgrowth-broad-thorn.webp',
    acid:'assets/worlds/slime/hazards/overgrowth-teal-trumpet.webp',
    vent:'assets/worlds/slime/hazards/overgrowth-puffberry.webp',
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
  let haze,fogLayer,spitStamp,chargeGlow,thornRig;
  // The field's perimeter reads before the player enters it. Its middle is
  // a clear rose veil, not an opaque cloud over the route and enemies.
  const fogBanks=[
    [.13,.034,1.96,1.25,.62],[.41,.039,2.25,1.43,.57],[.71,.034,2.21,1.33,.60],[.93,.041,1.64,1.21,.48],
    [.09,.185,1.80,1.43,.36],[.36,.270,2.19,1.13,.23],[.88,.222,1.92,1.40,.38],
    [.17,.405,2.09,1.41,.28],[.63,.405,2.27,1.21,.25],[.87,.519,1.89,1.43,.35],
    [.10,.622,1.84,1.54,.37],[.41,.645,2.20,1.26,.24],[.85,.735,1.93,1.36,.36],
    [.21,.811,2.05,1.24,.26],[.60,.839,2.00,1.21,.23],
    [.10,.962,1.68,1.38,.49],[.36,.968,2.35,1.31,.61],[.67,.961,2.22,1.26,.58],[.90,.965,1.90,1.23,.56]
  ];
  // Sprite landmarks are in the same model space for the sac and the puffs.
  const vents=[
    {u:.196,v:.307,a:-2.55,offset:.06,period:1.75,reach:.93},
    {u:.802,v:.310,a:-.56,offset:.51,period:2.22,reach:1.13},
    {u:.576,v:.744,a:1.04,offset:.88,period:2.63,reach:1.06}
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
    const keys=grid?['bramble','acid','vent','vapor','billow','roots','curl']:Object.keys(paths);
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
  // Cut the outer tips at their stem junctions once, on transparent
  // layers. The network stays perfectly still; no scanline warp.
  const thornTips=[
    // left, top, right, bottom, hinge x, hinge y
    [.001,.006,.267,.229,.207,.158],
    [.294,.042,.535,.244,.359,.206],
    [.799,.001,.999,.303,.826,.178],
    [.802,.430,.998,.744,.836,.612],
    [.737,.788,.999,.995,.811,.873],
    [.006,.794,.256,.997,.200,.833],
    [.002,.451,.235,.660,.166,.571]
  ];
  function buildThornRig(){
    const im=sprites.bramble;
    if(!im?.complete||!im.naturalWidth)return null;
    const iw=im.naturalWidth,ih=im.naturalHeight,body=document.createElement('canvas');
    body.width=iw;body.height=ih;
    const base=body.getContext('2d');base.drawImage(im,0,0);
    const tips=thornTips.map(([left,top,right,bottom,px,py])=>{
      const sx=Math.floor(left*iw),sy=Math.floor(top*ih);
      const sw=Math.ceil(right*iw)-sx,sh=Math.ceil(bottom*ih)-sy;
      const tip=document.createElement('canvas');tip.width=sw;tip.height=sh;
      const ctx=tip.getContext('2d');ctx.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
      // A three-pixel overlap at the join covers sampling and rotation.
      base.clearRect(sx+3,sy+3,sw-6,sh-6);
      return {tip,u:sx/iw,v:sy/ih,w:sw/iw,h:sh/ih,px,py};
    });
    return {body,tips};
  }
  function rootedThorns(c,run,b,reduced,w,h){
    const t=tOf(run),r=b.planetHazard.recoil||0;
    shade(c,'bramble',0,h*.020,w*1.025,h*1.018,0,.49);
    if(reduced){stamp(c,'bramble',0,0,w,h);return;}
    thornRig??=buildThornRig();
    if(!thornRig){stamp(c,'bramble',0,0,w,h);return;}
    c.drawImage(thornRig.body,-w*.5,-h*.5,w,h);
    thornRig.tips.forEach(({tip,u,v,w:tw,h:th,px,py},i)=>{
      const f=fract(t*.319-(b.id||0)*.067-i*.247);
      const twitch=f<.34?Math.sin(f/.34*pi)**2:0;
      // A passing touch pushes each outer thorn aside and it settles once.
      const spring=Math.sin((1-r)*pi*1.4)*r, sign=i%2?1:-1;
      c.save();c.translate((px-.5)*w,(py-.5)*h);
      c.rotate(sign*(.082*twitch+.215*spring));
      c.drawImage(tip,(u-px)*w,(v-py)*h,tw*w,th*h);
      c.restore();
    });
  }
  function pollenShade() {
    if(haze)return haze;
    haze=document.createElement('canvas');haze.width=haze.height=144;
    const c=haze.getContext('2d'),g=c.createRadialGradient(72,72,0,72,72,72);
    for(const [at,color]of [[0,'#ffb0caac'],[.37,'#ff91bc8c'],[.63,'#f878a466'],[.84,'#de508830'],[1,'#da408a00']])g.addColorStop(at,color);
    c.fillStyle=g;c.fillRect(0,0,144,144);return haze;
  }
  function makeFogLayer() {
    const canvas=document.createElement('canvas');
    const mask=document.createElement('canvas');
    const veil=document.createElement('canvas'),readability=document.createElement('canvas');
    canvas.width=mask.width=veil.width=150;
    canvas.height=mask.height=veil.height=375;
    readability.width=readability.height=48;
    const c=mask.getContext('2d');
    for(const axis of ['y','x']){
      const g=axis==='y'?c.createLinearGradient(0,0,0,mask.height):c.createLinearGradient(0,0,mask.width,0);
      for(const [stop,alpha] of [[0,0],[.008,.55],[.028,1],[.972,1],[.992,.55],[1,0]])
        g.addColorStop(stop,`rgba(255,255,255,${alpha})`);
      c.fillStyle=g;c.fillRect(0,0,mask.width,mask.height);
      c.globalCompositeOperation='destination-in';
    }
    const layer=veil.getContext('2d'),image=layer.createImageData(veil.width,veil.height);
    for(let y=0;y<veil.height;y++)for(let x=0;x<veil.width;x++){
      const i=(y*veil.width+x)*4;
      const eddy=Math.sin(x*.063+y*.040)+Math.sin(y*.092-x*.037);
      const side=Math.min(x,veil.width-1-x),end=Math.min(y,veil.height-1-y);
      const bank=Math.max(0,1-side/16)*18+Math.max(0,1-end/23)*31;
      image.data[i]=250;image.data[i+1]=133;image.data[i+2]=185;
      image.data[i+3]=32+7*eddy+bank;
    }
    layer.putImageData(image,0,0);
    const r=readability.getContext('2d'),hole=r.createRadialGradient(24,24,7,24,24,24);
    hole.addColorStop(0,'#000b');hole.addColorStop(.59,'#0007');hole.addColorStop(1,'#0000');
    r.fillStyle=hole;r.fillRect(0,0,48,48);
    return {canvas,mask,veil,readability,ctx:canvas.getContext('2d')};
  }
  function fogPuff(c,image,index,x,y,w,h,angle,alpha){
    const side=image.naturalHeight;
    c.save();c.translate(x,y);
    if(angle)c.rotate(angle);
    c.globalAlpha=alpha;
    c.drawImage(image,(index%3)*side,0,side,side,-w/2,-h/2,w,h);
    c.restore();
  }
  function gas(c,run,b,reduced,opacity=1){
    const vapor=sprites.vapor;
    const zone=b.planetHazard.zone,t=reduced?0:tOf(run);
    fogLayer??=makeFogLayer();
    const {canvas,mask,veil,readability,ctx}=fogLayer,w=canvas.width,h=canvas.height,cell=w/6;
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(veil,0,0);
    for(let i=0;i<fogBanks.length;i++){
      const [u,v,pw,ph,density]=fogBanks[i],edge=i<4||i>=15;
      if(reduced&&!edge&&i%2===0)continue;
      const phase=t*(.61+.065*(i%4))+i*1.84+(b.id||0)*.61;
      const x=w*u+Math.sin(phase)*cell*(edge?.21:.51);
      const y=h*v+Math.cos(phase*.83+i)*cell*(edge?.13:.34);
      const size=1+.09*Math.sin(phase*.72),alpha=density*(i<4?1.33:edge?1.14:1.04)*(.93+.07*Math.cos(phase));
      const angle=.26*Math.sin(phase*.55+i)+(i%3-1)*.52;
      const width=pw*cell*size,height=ph*cell*size;
      const soft=vapor?.complete&&vapor.naturalHeight;
      if(soft&&(edge||i%3===1))fogPuff(ctx,vapor,i,x+cell*.09,y+cell*.04,width*1.12,height*1.05,angle*.64,alpha*.67);
      if(edge||i%3!==1||!soft)stamp(ctx,'billow',x,y,width,height,angle,alpha*(edge?.80:.78));
    }
    ctx.save();ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(mask,0,0);
    ctx.globalCompositeOperation='destination-out';
    // Soften the veil locally over threats instead of cutting rectangular
    // holes around tiles or drawing sprites detached from their host.
    for(const other of run.planetHazardState?.visibleBlocks||run.planetHazards||[]){
      const model=other.planetHazard;
      if(!model?.cellPlant||!window.SlimePlanetHazards.awake(other))continue;
      const u=(other.x+other.w*.5-zone.x)/zone.w,v=(other.y+other.h*.5-zone.y)/zone.h;
      if(u<-.10||u>1.10||v<-.05||v>1.05)continue;
      const cx=u*w,cy=v*h;
      ctx.drawImage(readability,cx-cell*.64,cy-cell*.61,cell*1.28,cell*1.22);
    }
    ctx.restore();
    c.save();c.globalAlpha*=opacity;
    c.drawImage(canvas,zone.x,zone.y-run.cameraY,zone.w,zone.h);
    c.restore();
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
      if(!reduced&&i!==1)stamp(c,'billow',fx-dx*w*.13+dy*w*.055,fy-dy*w*.13-dx*w*.055,
        size*.62,size*.55,vent.a*side-f*.61,alpha*.44);
      if(vapor?.complete&&vapor.naturalHeight)
        fogPuff(c,vapor,i,fx+dx*w*f*.11,fy+dy*w*f*.11,size*1.14,size*1.11,vent.a*side+f*.79,alpha*.71);
      stamp(c,'billow',fx,fy,size,size*.98,vent.a*side+f*.98,alpha*.87);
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
    stamp(c,'billow',x,y-h*.10*spread,w*(.96+.83*spread),h*(.88+.53*spread),.10,.96*alpha);
    if(reduced)return;
    const lobes=[[-.78,-.31,-.42],[.83,-.44,.52],[.24,.49,-.71]];
    for(const [dx,dy,a] of lobes){
      const size=w*(.46+.47*spread);
      stamp(c,'billow',x+w*dx*(.19+.83*spread),y+h*dy*(.29+.79*spread),size,size*.88,
        a+.24*spread,.69*alpha);
    }
  }
  function glare(c,x,y,diameter,alpha){
    if(alpha<=0)return;
    if(!chargeGlow){
      chargeGlow=document.createElement('canvas');chargeGlow.width=chargeGlow.height=72;
      const ctx=chargeGlow.getContext('2d'),g=ctx.createRadialGradient(36,36,0,36,36,36);
      for(const [a,col] of [[0,'#f9ffc5ff'],[.24,'#c7fc72da'],[.50,'#83de4480'],[.78,'#64ba172b'],[1,'#5ea80000']])g.addColorStop(a,col);
      ctx.fillStyle=g;ctx.fillRect(0,0,72,72);
    }
    c.save();c.globalAlpha*=alpha;c.drawImage(chargeGlow,x-diameter/2,y-diameter/2,diameter,diameter);c.restore();
  }
  function salivaTexture(){
    if(spitStamp)return spitStamp;
    spitStamp=document.createElement('canvas');spitStamp.width=96;spitStamp.height=64;
    const c=spitStamp.getContext('2d'),g=c.createRadialGradient(57,24,1,55,34,41);
    g.addColorStop(0,'#f1ffad');g.addColorStop(.21,'#c9ff6e');g.addColorStop(.50,'#81cf35');
    g.addColorStop(.78,'#359f48');g.addColorStop(1,'#285345');
    c.beginPath();c.moveTo(6,42);c.bezierCurveTo(8,38,28,21,39,13);
    c.bezierCurveTo(62,-2,89,13,91,31);c.bezierCurveTo(94,57,65,58,50,53);
    c.bezierCurveTo(31,47,19,51,6,42);c.closePath();
    c.fillStyle=g;c.fill();c.strokeStyle='#313653';c.lineWidth=4;c.stroke();
    c.fillStyle='#feffd8d8';c.beginPath();c.ellipse(62,21,12,4,.27,0,pi*2);c.fill();
    c.fillStyle='#b8f885a0';c.beginPath();c.ellipse(79,35,3.8,2.4,-.54,0,pi*2);c.fill();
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
      if(h.variant%2)c.scale(-1,1);
      rootedThorns(c,run,b,reduced,w*.96,height*.96);
      c.restore();return;
    }
    const breath=reduced?0:Math.sin(t*2.7+(b.id||0)*.36);
    c.translate(x,y);
    if(h.kind==='perfume'){
      const rig=sacRig(t,b,reduced);
      c.scale(h.direction===-1?-1:1,1);
      const cy=height*(rig.y-.5);
      shade(c,'vent',0,cy+height*.025,w*(rig.w+.040),height*(rig.h+.042),0,.53);
      stamp(c,'vent',0,cy,w*rig.w,height*rig.h);
    }else{
      // The same surface roots stay under the moving head at every angle.
      stamp(c,'roots',0,-height*.036,w*.94,height*.94);
      let angle=h.visualAngle??h.angle??0;
      if(phase==='aim')angle=h.angle;
      else if(r>0&&h.recoilAngle!=null){
        const turn=angle-h.recoilAngle;
        angle=h.recoilAngle+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-r)**2;
      }
      const mouth=window.SlimePlanetHazards.plantMouth(b,angle);
      const mx=mouth.x-x,my=mouth.y-(b.y+height/2);
      const expand=phase==='aim'?q*q*(3-2*q):0;
      const purse=phase==='aim'?clamp((q-.82)/.18)**1.8:0;
      const anticipate=phase==='track'?Math.sin(clamp((t-(h.watchAt??t))/.44)*pi):0;
      const spring=reduced?0:Math.sin((1-r)*pi*2)*r;
      const setback=reduced?0:w*(.074*r+.037*purse+.019*anticipate-.038*spring);
      c.save();c.translate(mx-Math.cos(angle)*setback,my-Math.sin(angle)*setback);c.rotate(angle);
      const bodyW=w*(.82+.082*expand-.088*purse+.064*r),bodyH=w*(.645+.202*expand-.12*purse-.142*r-.042*anticipate+.025*spring+.012*breath);
      // Track, plant the aim, fill the cheeks, purse, then snap back on
      // release. The art lip and projectile share the simulation anchor.
      shade(c,'acid',-bodyW*.31,bodyH*.016,bodyW*1.042,bodyH*1.050,0,.58);
      stamp(c,'acid',-bodyW*.31,-bodyH*.020,bodyW,bodyH);
      if(phase==='aim'){
        glare(c,-w*.028,0,w*(.154+.23*expand),.12+.59*expand);
        const bead=clamp((q-.14)/.72);
        if(bead>0)gel(c,-w*(.053-.033*bead),0,w*(.075+.115*bead),w*(.061+.087*bead)*(1-.32*purse),0,Math.min(1,bead*3));
      }
      c.restore();
    }
    c.restore();
  }
  function spitWarning(c,run,b,reduced){
    const h=b.planetHazard,q=clamp(h.charge||0);
    if(h.phase!=='aim'||q<=0)return;
    const a=h.angle,o=window.SlimePlanetHazards.plantMouth(b,a),w=b.w;
    const dx=Math.cos(a),dy=Math.sin(a),s=tOf(run);
    // These are tapered pollen glints, not a second projectile and not
    // a laser. Their ray is the exact current shot, including through rock.
    const spacing=reduced?1.04:.75;
    for(let i=0;i<(reduced?3:5);i++){
      const d=(.54+i*spacing)*w;
      const xx=o.x+dx*d,yy=o.y+dy*d;
      if(xx<run.gridOffsetX||xx>run.gridOffsetX+run.columns*w)break;
      const fade=clamp((q-.065-i*.041)/.19);
      const pulse=reduced?1:.94+.06*Math.sin(s*9-i*.7);
      const size=w*(.178-i*.011),life=fade*pulse*(.93-i*.049);
      c.save();c.translate(xx,yy-run.cameraY);c.rotate(a);
      c.globalAlpha*=life*.74;
      c.fillStyle='#2c3241'; c.beginPath();c.ellipse(0,0,size*.51,size*.30,0,0,pi*2);c.fill();
      c.restore();
      gel(c,xx,yy-run.cameraY,size*1.14,size*.80,a,life);
    }

  }
  function spit(c,p,cy,reduced){
    const r=p.r,angle=Math.atan2(p.vy,p.vx),x=p.x,y=p.y-cy;
    const tail=Math.min(Math.hypot(p.vx,p.vy)*p.age,r*(reduced?3.9:6.2));
    if(tail>r*.25){
      c.save();c.translate(x,y);c.rotate(angle);
      const fade=c.createLinearGradient(-tail,0,0,0);
      fade.addColorStop(0,'#478a3100');
      fade.addColorStop(.51,'#a4ed527b');
      fade.addColorStop(1,'#e1ff81eb');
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
