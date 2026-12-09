/* Rooted cave flora. The renderer and simulation share the mouth/field geometry. */
(() => {
  'use strict';
  const paths={
    runners:'assets/worlds/slime/hazards/overgrowth-thorn-creepers.webp',
    thorn:'assets/worlds/slime/hazards/overgrowth-thorn-needle.webp',
    acid:'assets/worlds/slime/hazards/overgrowth-mire-maw.webp',
    vent:'assets/worlds/slime/hazards/overgrowth-fog-bladder.webp',
    vapor:'assets/worlds/slime/hazards/overgrowth-fog-puffs.webp',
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
  let haze,fogLayer,spitStamp,chargeGlow;
  const thornSites=[
    [-.178,-.140,-2.35,.429,.400],
    [ .150,-.160,-.88,.444,.417],
    [-.223, .170, 2.82,.364,.367],
    [ .177, .140,  .69,.395,.397]
  ];
  // Overlapping cloud banks cover the field in both directions from the sac.
  const fogBanks=[
    [.10,.062,2.92,2.95,.57],[.46,.074,3.23,2.92,.55],[.84,.085,3.19,2.90,.56],
    [.12,.225,3.00,3.03,.47],[.62,.231,3.36,3.19,.51],[.88,.311,2.51,3.01,.43],
    [.21,.412,3.48,3.15,.48],[.67,.430,3.57,3.43,.44],[.85,.539,2.84,3.29,.47],
    [.16,.635,3.30,3.44,.49],[.48,.674,3.61,3.35,.50],[.85,.753,2.87,3.10,.49],
    [.12,.920,3.20,2.75,.52],[.48,.933,3.45,3.10,.57],[.86,.923,3.29,3.03,.55],
    [.34,.174,2.98,3.03,.31],[.38,.345,3.35,3.18,.36],[.67,.589,3.43,2.99,.34],
    [.32,.815,3.03,2.92,.36],[.72,.853,2.63,2.89,.30],[.89,.161,2.34,2.60,.23],
    [.31,.542,2.49,2.62,.28],[.57,.805,2.96,2.83,.24],[.09,.473,2.29,2.57,.23]
  ];
  const sacInflation=(t,b,reduced)=>reduced?.5:.5+.5*Math.sin(t*2.28+(b.id||0)*.41);
  const sacHeight=pulse=>.644+.115*pulse;
  const pi=Math.PI;
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const fract=n=>n-Math.floor(n);
  const tOf=run=>run.planetHazardState?.time||0;
  function preload(grid=false){
    if(typeof Image==='undefined')return;
    const keys=grid?['runners','thorn','acid','vent','vapor','roots','curl']:Object.keys(paths);
    for(const key of keys){
      const path=paths[key];
      if(sprites[key])continue;
      const image=new Image();image.decoding='async';
      const url=window.SlimeGameAssets?.versionedAsset(path)||path;
      const model=key!=='seed'&&key!=='soft'&&key!=='curl';
      image.src=model?url+(url.includes('?')?'&':'?')+'floraModel=native1':url;
      sprites[key]=image;
    }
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
    const veil=document.createElement('canvas');
    canvas.width=mask.width=veil.width=168;
    canvas.height=mask.height=veil.height=420;
    const c=mask.getContext('2d');
    for(const axis of ['y','x']){
      const g=axis==='y'?c.createLinearGradient(0,0,0,mask.height):c.createLinearGradient(0,0,mask.width,0);
      for(const [stop,alpha] of [[0,0],[.012,.46],[.033,1],[.967,1],[.988,.46],[1,0]])
        g.addColorStop(stop,`rgba(255,255,255,${alpha})`);
      c.fillStyle=g;c.fillRect(0,0,mask.width,mask.height);
      c.globalCompositeOperation='destination-in';
    }
    // Keep distant parts of the volume connected as individual clouds drift.
    const layer=veil.getContext('2d'),image=layer.createImageData(veil.width,veil.height);
    for(let y=0;y<veil.height;y++)for(let x=0;x<veil.width;x++){
      const i=(y*veil.width+x)*4;
      const eddy=Math.sin(x*.064+y*.041)+Math.sin(y*.094-x*.039);
      image.data[i]=237;
      image.data[i+1]=114;
      image.data[i+2]=173;
      image.data[i+3]=34+9*eddy;
    }
    layer.putImageData(image,0,0);
    return {canvas,mask,veil,ctx:canvas.getContext('2d')};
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
    if(!vapor?.complete||!vapor.naturalHeight)return;
    const zone=b.planetHazard.zone,t=reduced?0:tOf(run);
    fogLayer??=makeFogLayer();
    const {canvas,mask,veil,ctx}=fogLayer,w=canvas.width,h=canvas.height,cell=w/6;
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(veil,0,0);
    for(let i=0;i<(reduced?18:fogBanks.length);i++){
      const [u,v,pw,ph,opacity]=fogBanks[i];
      const phase=t*(.49+.06*(i%4))+i*1.84+(b.id||0)*.61;
      const x=w*u+Math.sin(phase)*cell*.36;
      const y=h*v+Math.cos(phase*.83+i)*cell*.31;
      const size=1+.12*Math.sin(phase*.72);
      fogPuff(ctx,vapor,i,x,y,pw*cell*size,ph*cell*size*1.16,.25*Math.sin(phase*.55+i),opacity*(.93+.07*Math.cos(phase)));
    }
    ctx.save();ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(mask,0,0);
    ctx.restore();
    c.save();c.globalAlpha*=opacity;
    c.drawImage(canvas,zone.x,zone.y-run.cameraY,zone.w,zone.h);
    c.restore();
  }
  function ventPlume(c,run,b,reduced,ended,opacity){
    const vapor=sprites.vapor;
    if(!vapor?.complete||!vapor.naturalHeight)return;
    const time=tOf(run),t=reduced?0:time,emitterTime=ended??time;
    const pulse=sacInflation(emitterTime,b,reduced);
    const side=b.planetHazard.direction===-1?-1:1,cell=b.w;
    const middle=b.x+cell*.5,centerY=b.y+b.h*.532-run.cameraY;
    // Packets already emitted finish their arc, but a dead sac cannot
    // reseed a packet when the animation clock loops around.
    for(const direction of [-1,1]){
      const ox=middle+side*direction*cell*.12;
      const oy=centerY+direction*b.h*sacHeight(pulse)*.47;
      const count=reduced?2:5,rate=.53;
      for(let j=0;j<count;j++){
        const offset=j/count+direction*.13+(b.id||0)*.08;
        const f=reduced?(j+.69)/count:fract(emitterTime*rate+offset)+(time-emitterTime)*rate;
        if(f>=1)continue;
        const spread=f*f*cell;
        const x=ox+side*direction*spread*.63+Math.sin(t*.63+j*2)*spread*.77;
        const y=oy+direction*cell*f*(2.40+.24*(j%2));
        const size=cell*(.49+f*1.63);
        const alpha=opacity*(.52+.22*(1-pulse))*Math.sin(f*pi)**.55;
        fogPuff(c,vapor,j+(direction+1),x,y,size,size*(.94+.10*(j%3)),
          direction*.22+j*.61+f*.4,alpha);
        if(f<.58){
          const curlOpacity=alpha*(1-f/.58)*.98;
          stamp(c,'curl',x,y,size*.99,size*.72,direction<0?-.63:2.52,curlOpacity);
        }
      }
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
      if(h.variant===2)c.rotate(.092);
      stamp(c,'runners',0,0,w,height);
      for(let i=0;i<thornSites.length;i++){
        const [px,py,angle,length,depth]=thornSites[i];
        const wave=.5+.5*Math.sin(t*3.15+(b.id||0)*.62+i*1.32);
        const reach=reduced?.87:.60+.40*wave*wave*(3-2*wave);
        c.save();c.translate(px*w,py*height);c.rotate(angle);
        // The blade slides through the fixed socket with its profile intact.
        c.beginPath();c.rect(-w*.045,-depth*height/2,length*w+w*.045,depth*height);c.clip();
        stamp(c,'thorn',length*w*(.34-.49*(1-reach)),0,length*w,depth*height);
        c.restore();
      }
      c.restore();return;
    }
    const breath=reduced?0:Math.sin(t*2.7+(b.id||0)*.36);
    c.translate(x,y);
    if(h.kind==='perfume'){
      const pulse=sacInflation(t,b,reduced);
      stamp(c,'vent',0,height*.032,w*(.805+.093*pulse),height*sacHeight(pulse));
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
      const squeeze=phase==='aim'?clamp((q-.79)/.21)**2:0;
      const setback=reduced?0:w*(.098*r+.048*squeeze);
      c.save();c.translate(mx-Math.cos(angle)*setback,my-Math.sin(angle)*setback);c.rotate(angle);
      const bodyW=w*(.735+.086*expand+.055*r-.084*squeeze);
      const bodyH=w*(.582+.098*expand-.139*r-.142*squeeze+.013*breath);
      // The image's throat is low in the face and stays on the shot origin.
      stamp(c,'acid',-bodyW*.343,-bodyH*.122,bodyW,bodyH);
      if(phase==='aim'){
        // Track by silhouette, then lock and visibly inflate. All the
        // anticipation stays in the throat, not a generic targeting beam.
        glare(c,-w*.025,0,w*(.195+.27*expand),.26+.54*expand);
        if(expand>.21)gel(c,-w*.017,0,w*(.100+.12*expand),w*(.077+.11*expand),0,.87);
      }
      c.restore();
    }
    c.restore();
  }
  function spit(c,p,cy,reduced){
    const r=p.r,angle=Math.atan2(p.vy,p.vx),x=p.x,y=p.y-cy;
    const tail=Math.min(Math.hypot(p.vx,p.vy)*p.age,r*(reduced?3.9:6.2));
    if(tail>r*.25){
      c.save();c.translate(x,y);c.rotate(angle);
      const fade=c.createLinearGradient(-tail,0,0,0);
      fade.addColorStop(0,'#35552a00');
      fade.addColorStop(.58,'#304e20a6');
      fade.addColorStop(1,'#23352b');
      c.lineCap='round';c.lineWidth=r*.73;c.strokeStyle=fade;
      c.beginPath();c.moveTo(-tail,0);c.lineTo(0,0);c.stroke();
      const lime=c.createLinearGradient(-tail,0,0,0);
      lime.addColorStop(0,'#c0ef5500');
      lime.addColorStop(.58,'#ceff71a3');
      lime.addColorStop(1,'#faffbf');
      c.lineWidth=r*.35;c.strokeStyle=lime;c.stroke();c.restore();
    }
    if(!reduced){
      const slip=Math.min(tail*.40,r*2.2);
      gel(c,x-Math.cos(angle)*slip,y-Math.sin(angle)*slip,r*2.44,r*1.35,angle,.44);
    }
    gel(c,x,y,r*3.53,r*2.38,angle);
  }
  function spitMuzzle(c,e,cy,reduced){
    const q=clamp(e.age/e.duration),r=e.radius||16,a=e.angle||0;
    const x=e.x+Math.cos(a)*r*(.16+.48*q),y=e.y-cy+Math.sin(a)*r*(.16+.48*q);
    glare(c,x,y,r*(1.24+.66*q),(1-q)**1.2*.56);
    gel(c,x,y,r*(1.10+.66*q),r*(.47+.12*q),a,(1-q)**1.3*(reduced?.53:.80));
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
  window.SlimeFloraArt=Object.freeze({preload,vine,plant,field,projectile,impact,cellPlant,gas,ventPlume,spit,spitMuzzle,spitImpact});
})();
