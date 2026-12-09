/* Rooted cave flora. The renderer and simulation share the mouth/field geometry. */
(() => {
  'use strict';
  const paths={
    thorns:'assets/worlds/slime/hazards/flora-thorn-block.webp',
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
  let haze,gasShade,spitStamp;
  const pi=Math.PI;
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const fract=n=>n-Math.floor(n);
  const tOf=run=>run.planetHazardState?.time||0;
  function preload(){
    if(typeof Image==='undefined')return;
    for(const [key,path] of Object.entries(paths)){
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
  function gasTexture(){
    if(gasShade)return gasShade;
    gasShade=document.createElement('canvas');gasShade.width=180;gasShade.height=210;
    const c=gasShade.getContext('2d'),v=c.createLinearGradient(0,0,0,210);
    for(const [a,alpha]of [[0,0],[.05,.15],[.16,.27],[.4,.23],[.7,.24],[.89,.29],[.96,.14],[1,0]])
      v.addColorStop(a,`rgba(232,123,170,${alpha})`);
    c.fillStyle=v;c.fillRect(0,0,180,210);
    const h=c.createLinearGradient(0,0,180,0);
    for(const [a,alpha]of [[0,.22],[.055,.9],[.16,1],[.84,1],[.945,.9],[1,.22]])
      h.addColorStop(a,`rgba(0,0,0,${alpha})`);
    c.globalCompositeOperation='destination-in';c.fillStyle=h;c.fillRect(0,0,180,210);
    return gasShade;
  }
  function gas(c,run,b,reduced,front){
    const z=b.planetHazard.zone,{x,w,h}=z,y=z.y-run.cameraY,t=tOf(run);
    const o=window.SlimePlanetHazards.plantMouth(b),oy=o.y-run.cameraY,cell=b.w;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    c.globalAlpha=front?.79:.54;
    c.drawImage(gasTexture(),x,y,w,h);
    if(front){
      c.globalAlpha=1;
      const n=reduced?5:12;
      for(let i=0;i<n;i++){
        const f=reduced?(i+.45)/n:fract(t*(.12+(i%3)*.035)+i*.618);
        const band=(i%7+.54)*h/7;
        const xx=x+w*(.02+.96*f), yy=y+band+Math.sin(i*2.7+t*.9)*cell*.14;
        const wave=.45+.55*Math.sin(f*pi);
        stamp(c,i%2?'soft':'curl',xx,yy,cell*(1.56+(i%4)*.43),cell*(.72+(i%3)*.16),
          -.13+Math.sin(i*1.63)*.16,wave*(i%2?.25:.30));
      }
      // A pair of wide, soft puffs connects the emitter to the rectangular
      // volume without painting a constant solid color over the rock.
      const flow=reduced?.42:.42+Math.sin(t*1.35+(b.id||0)*.20)*.17;
      stamp(c,'soft',o.x+o.dir*cell*(.54+flow),oy-cell*.38,cell*2.7,cell*.91,-o.dir*.23,.26);
      stamp(c,'curl',o.x-o.dir*cell*(.18+flow),oy+cell*.32,cell*2.45,cell*.9,o.dir*.26,.20);
      // A soft collar is attached to the source rather than floating halfway
      // across the field; the source still reads through this light pass.
      stamp(c,'curl',o.x+o.dir*cell*.32,oy-cell*.11,cell*.91,cell*.56,-o.dir*.24,.50);
    }
    c.restore();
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
    const h=b.planetHazard, w=b.w,height=b.h,x=b.x+w/2,y=sy+height/2;
    const mode=h.kind,t=tOf(run);
    c.save();c.beginPath();c.rect(b.x+.2,sy+.2,w-.4,height-.4);c.clip();
    if(mode==='vine'){
      const loaded=stamp(c,'thorns',x,y,w,height);
      if(!loaded){
        c.fillStyle='#291e44';c.beginPath();c.roundRect(b.x+1,sy+1,w-2,height-2,w*.11);c.fill();
        vine(c,run,b,sy,true);
      }
    }else{
      const perfume=mode==='perfume', r=h.recoil||0,q=clamp(h.charge||0);
      const angle=perfume?(h.direction===-1?pi:0):h.visualAngle??h.angle??0;
      const side=Math.cos(angle)<0?-1:1, wave=reduced?0:Math.sin(t*2.65+b.id*.34);
      // Paint compact roots inside the square. No branch or lip crosses
      // into the next tile, even at peak inflation or recoil.
      c.translate(x,y);
      const mouth=window.SlimePlanetHazards.plantMouth(b,angle);
      const mx=mouth.x-x,my=mouth.y-(b.y+height/2);
      c.fillStyle='#25304955';c.beginPath();
      c.ellipse(0,w*.35,w*.35,w*.105,0,0,pi*2);c.fill();
      c.save();c.scale(side,1);
      stamp(c,perfume?'stem':'root',-w*.135,w*.17,w*.60,w*.49,perfume?.32:.17);
      const pitch=perfume?-.16:Math.asin(clamp(Math.sin(angle),-.97,.97))*.78;
      const amp=perfume?0:q, s=w*(.59+.12*amp+.018*wave), g=w*(.55+.10*amp-.095*r);
      const hx=mx*side-s*.14-r*w*.046,hy=my+g*.14+wave*w*.013;
      stamp(c,perfume?'bell':'snap',hx,hy,s,g,pitch);
      if(!perfume&&q>.31){
        const a=(q-.31)/.69;
        gel(c,mx*side-w*.032,my,w*(.104+.119*a),w*(.08+.085*a),pitch,a*.99);
      }
      c.restore();
    }
    c.restore();
  }
  function spit(c,p,cy,reduced){
    const r=p.r,angle=Math.atan2(p.vy,p.vx),x=p.x,y=p.y-cy;
    const dx=Math.cos(angle)*r,dy=Math.sin(angle)*r;
    if(!reduced){
      gel(c,x-dx*2.1,y-dy*2.1,r*2.10,r*1.25,angle,.25);
      gel(c,x-dx*1.2,y-dy*1.2,r*2.49,r*1.55,angle,.43);
    }
    gel(c,x,y,r*3.13,r*2.12,angle);
  }
  function spitImpact(c,e,cy,reduced){
    const q=clamp(e.age/e.duration),f=1-(1-q)**2,r=e.radius||16;
    const n=reduced?3:6,a=e.angle||0;
    for(let i=0;i<n;i++){
      const tilt=e.surface?a+pi+(i/(n-1)-.5)*2.65:a+i*pi*2/n;
      const d=r*(.19+f*(.67+(i%3)*.21));
      gel(c,e.x+Math.cos(tilt)*d,e.y-cy+Math.sin(tilt)*d,r*(.39-.17*q),r*(.27-.13*q),tilt,(1-q)*.83);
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
  window.SlimeFloraArt=Object.freeze({preload,vine,plant,field,projectile,impact,cellPlant,gas,spit,spitImpact});
})();
