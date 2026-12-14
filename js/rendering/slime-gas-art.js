/* A bounded, translucent 4×4 cloud. Fog sprites keep the sculpted forms of
 * the spell art; cached passes keep the steady cave read cheap. */
(() => {
  'use strict';
  const dim=208, cell=dim/4, twoPi=Math.PI*2;
  const edgePuffs=[
    [.16,.086,1.4,.70,-.34],[.43,.067,1.7,.67,.15],[.76,.083,1.50,.65,-.17],[.95,.16,.90,1.15,.42],
    [.92,.43,.85,1.55,-.26],[.95,.71,.75,1.43,.57],[.84,.93,1.34,.73,-.42],[.55,.93,1.55,.74,.15],
    [.22,.94,1.47,.69,-.22],[.06,.78,.81,1.43,.36],[.10,.52,.76,1.52,-.54],[.06,.25,.69,1.35,.17]
  ];
  const dust=[[.18,.24],[.75,.28],[.35,.36],[.86,.13],[.20,.69],[.64,.74],[.52,.62],[.80,.84]];
  let mist, soft, cloud;
  function make(w,h=w){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  function tint(image,body){
    if(!image?.complete||!image.naturalWidth)return null;
    const c=make(image.naturalWidth,image.naturalHeight),g=c.getContext('2d');
    g.filter=body?'hue-rotate(121deg) saturate(.88) brightness(1.13)':'hue-rotate(109deg) saturate(.67) brightness(1.15)';
    g.drawImage(image,0,0);g.filter='none';
    g.globalCompositeOperation='source-atop';g.globalAlpha=body?.17:.19;
    g.fillStyle=body?'#ddffb0':'#baf5d9';g.fillRect(0,0,c.width,c.height);
    return c;
  }
  function use(c,s,index,x,y,w,h,ang,a){
    if(!s)return;
    const n=s.height;
    c.save();c.translate(x,y);if(ang)c.rotate(ang);
    c.globalAlpha*=a;c.drawImage(s,(index%(s.width/n))*n,0,n,n,-w/2,-h/2,w,h);c.restore();
  }
  function build(){
    const bank=make(dim),mask=make(dim),frame=make(dim),hole=make(32),b=bank.getContext('2d'),m=mask.getContext('2d');
    const water=b.createLinearGradient(0,0,dim,dim);
    for(const [x,ink] of [[0,'#d7f8874f'],[.46,'#a4f6b732'],[.76,'#c9ffea37'],[1,'#a6ef984b']])water.addColorStop(x,ink);
    b.fillStyle=water;b.fillRect(0,0,dim,dim);
    for(const [i,[u,v,w,h,angle]] of edgePuffs.entries()){
      use(b,soft,i,u*dim,v*dim,w*cell*1.11,h*cell*1.17,angle*.78,.49);
      use(b,mist,0,u*dim,v*dim,w*cell,h*cell,angle,i%2?.57:.65);
    }
    const edge=b.createLinearGradient(0,0,dim,dim);
    edge.addColorStop(0,'#ebffafa6');edge.addColorStop(.5,'#c9ffe3a3');edge.addColorStop(1,'#d9ffadab');
    b.strokeStyle='#31494b4a';b.lineWidth=4;b.beginPath();b.roundRect(2.5,2.5,dim-5,dim-5,10);b.stroke();
    b.strokeStyle=edge;b.lineWidth=1.6;b.stroke();
    for(const [sx,sy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){
      const x=sx===1?6:dim-6,y=sy===1?6:dim-6;
      b.lineCap='round';b.strokeStyle='#f6ffd1d6';b.lineWidth=2.3;
      b.beginPath();b.moveTo(x,y+15*sy);b.lineTo(x,y+4*sy);b.quadraticCurveTo(x,y,x+4*sx,y);b.lineTo(x+15*sx,y);b.stroke();
    }
    for(const axis of ['x','y']){
      const g=axis==='x'?m.createLinearGradient(0,0,dim,0):m.createLinearGradient(0,0,0,dim);
      for(const [p,a] of [[0,0],[.009,.72],[.026,1],[.974,1],[.991,.72],[1,0]])g.addColorStop(p,`rgba(0,0,0,${a})`);
      m.fillStyle=g;m.fillRect(0,0,dim,dim);m.globalCompositeOperation='destination-in';
    }
    const h=hole.getContext('2d'),clear=h.createRadialGradient(16,16,4,16,16,16);
    clear.addColorStop(0,'#0008');clear.addColorStop(.53,'#0005');clear.addColorStop(1,'#0000');
    h.fillStyle=clear;h.fillRect(0,0,32,32);
    return {bank,mask,frame,hole,ctx:frame.getContext('2d')};
  }
  function spray(c,billow,vapor,frame,x,y,w,h,angle,alpha){
    mist??=tint(billow,true);soft??=tint(vapor,false);
    use(c,soft,frame,x,y,w*1.12,h*1.04,angle,alpha*.67);
    use(c,mist,0,x,y,w,h,angle,alpha);
  }
  function field(c,run,b,reduced,opacity,billow,vapor){
    const zone=b.planetHazard.zone;
    if(!zone)return;
    const hadArt=!!mist;
    mist??=tint(billow,true);soft??=tint(vapor,false);
    if(!cloud||(!hadArt&&mist))cloud=build();
    const {bank,mask,frame,hole,ctx}=cloud,clock=reduced?0:run.planetHazardState?.time||0;
    ctx.clearRect(0,0,dim,dim);ctx.drawImage(bank,0,0);
    const bias=(b.id||0)*.081;
    for(let i=0;i<(reduced?3:6);i++){
      const drift=clock*(.68+i*.035)+i*2.15+bias,alpha=.21+.13*(.5+.5*Math.sin(drift));
      const u=.18+(i%3)*.31+Math.sin(drift)*.067,v=.25+Math.floor(i/3)*.43+Math.cos(drift*.81)*.12;
      use(ctx,i%2?mist:soft,i,u*dim,v*dim,cell*(1.60+.21*Math.cos(drift)),cell*.82,-.24+.24*Math.sin(drift),alpha);
    }
    for(const [i,[u,v]] of dust.entries()){
      if(reduced&&i%2)continue;
      const t=clock*1.3+i*.72+bias, twinkle=.5+.5*Math.sin(t*1.7),x=(u+(.025*Math.cos(t)))*dim,y=(v-.03*Math.sin(t))*dim;
      ctx.fillStyle=`rgba(248,255,199,${.23+twinkle*.42})`;
      ctx.beginPath();ctx.arc(x,y,1.1+twinkle*1.14,0,twoPi);ctx.fill();
      if(i%3===0&&twinkle>.58){
        ctx.strokeStyle=`rgba(235,255,224,${twinkle*.53})`;ctx.lineWidth=1.1;
        ctx.beginPath();ctx.moveTo(x-3.1,y);ctx.lineTo(x+3.1,y);ctx.moveTo(x,y-3.1);ctx.lineTo(x,y+3.1);ctx.stroke();
      }
    }
    ctx.save();ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);
    ctx.globalCompositeOperation='destination-out';
    // Terrain stays visible under the thin vapour; plants receive a soft
    // opening, not a sharp tile-shaped hole at the risk boundary.
    for(const other of run.planetHazardState?.visibleBlocks||run.planetHazards||[]){
      if(!other.planetHazard?.cellPlant||!window.SlimePlanetHazards.awake(other))continue;
      const u=(other.x+other.w*.5-zone.x)/zone.w,v=(other.y+other.h*.5-zone.y)/zone.h;
      if(u<-.11||u>1.11||v<-.11||v>1.11)continue;
      ctx.drawImage(hole,u*dim-cell*.67,v*dim-cell*.61,cell*1.34,cell*1.22);
    }
    ctx.restore();
    c.save();c.globalAlpha*=opacity;c.drawImage(frame,zone.x,zone.y-run.cameraY,zone.w,zone.h);c.restore();
  }
  window.SlimeGasArt=Object.freeze({field,spray});
})();
