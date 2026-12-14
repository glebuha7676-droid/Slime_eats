/* Rooted cave flora. The renderer and simulation share the mouth/field geometry. */
(() => {
  'use strict';
  const folder='assets/worlds/slime/hazards/redesign/';
  const native=['thorn-0','thorn-1','thorn-2','thorn-3','puff-plant','puff-cloud','gas-bubble',
    'spitter-watch','spitter-puff','spitter-release','spitter-pedestal','amber-spit'];
  const paths={
    ...Object.fromEntries(native.map(key=>[key,folder+key+'.webp'])),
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
  let haze;
  const pi=Math.PI;
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const fract=n=>n-Math.floor(n);
  const tOf=run=>run.planetHazardState?.time||0;
  function preload(grid=false){
    if(typeof Image==='undefined')return;
    const keys=grid?native:Object.keys(paths);
    for(const key of keys){
      const path=paths[key];
      if(sprites[key])continue;
      const image=new Image();image.decoding='async';
      const url=window.SlimeGameAssets?.versionedAsset(path)||path;
      image.src=url;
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
  function pollenShade() {
    if(haze)return haze;
    haze=document.createElement('canvas');haze.width=haze.height=144;
    const c=haze.getContext('2d'),g=c.createRadialGradient(72,72,0,72,72,72);
    for(const [at,color]of [[0,'#ffb0caac'],[.37,'#ff91bc8c'],[.63,'#f878a466'],[.84,'#de508830'],[1,'#da408a00']])g.addColorStop(at,color);
    c.fillStyle=g;c.fillRect(0,0,144,144);return haze;
  }
  function gas(c,run,b,reduced,opacity=1){
    window.SlimeGasArt?.field(c,run,b,reduced,opacity,sprites['gas-bubble']);
  }
  function cellPlant(c,run,b,sy,reduced) {
    const h=b.planetHazard,w=b.w,height=b.h,x=b.x+w*.5,y=sy+height*.5,t=tOf(run);
    if(h.kind==='vine'){
      const variant=((b.id||0)+(h.variant||0))&3;
      // A painted transparent vine, not a replacement rock. The native
      // fragile/normal/strong tile is already underneath it.
      return stamp(c,'thorn-'+variant,x,y,w*.984,height*.984);
    }
    if(h.kind==='perfume'){
      const age=t-(h.bubbleAt??-100);
      const inflate=age>=0&&age<.48?Math.sin(age/.48*pi):0;
      const breath=reduced?0:Math.sin(t*4+(b.id||0)*.62)*.024+inflate*.075;

      return stamp(c,'puff-plant',x,y+height*(.027-breath*.38),w*(.96-breath*.49),height*(.844+breath));
    }
    return cellSpitter(c,b,x,y,t,reduced);
  }
  function cellSpitter(c,b,x,y,t,reduced){
    const h=b.planetHazard,w=b.w,z=b.h;
    const r=clamp(h.recoil||0),q=clamp(h.charge||0),a=h.visualAngle??h.angle??0;
    const k=clamp(r/.80),lock=k*k*(3-2*k);
    const turn=(h.recoilAngle??a)-a;
    const angle=h.phase==='aim'?h.angle:a+Math.atan2(Math.sin(turn),Math.cos(turn))*lock;
    const dx=Math.cos(angle),dy=Math.sin(angle),side=dx<0?-1:1;
    const pitch=dy*side*.31;
    const aim=h.phase==='aim',smooth=u=>(u=clamp(u),u*u*(3-2*u));
    const close=aim?smooth((q-.04)/.28):0;
    const swell=aim?smooth((q-.32)/.62):0;
    const snap=smooth((r-.41)/.49);
    const breath=reduced?0:Math.sin(t*3.1+(b.id||0)*.43)*.014;
    const kick=reduced?0:r*(1-r)*.18;
    const width=w*(.57+.16*Math.abs(dx))*(1+.075*swell+.07*snap);
    const height=z*(.68+breath+.038*swell-.056*snap);
    // From this overhead view the low root rosette is embedded in the
    // terrain, not a stand under a vertically posed character.
    const root=stamp(c,'spitter-pedestal',x,y+z*.149,w*.947,z*.605);
    c.save();c.translate(x-dx*w*kick,y+z*.238-dy*z*kick-z*breath);c.scale(side,1);c.rotate(pitch);
    // All three painted poses are attached to one neck point.
    if(snap<.995&&close<.995)stamp(c,'spitter-watch',width*.045,-height*.405,width,height,0,1-snap);
    if(close>.005)stamp(c,'spitter-puff',width*.045,-height*.405,width,height,0,close);
    if(snap>.005)stamp(c,'spitter-release',width*.061,-height*.405,width,height,0,snap);
    c.restore();return root;
  }
  function gel(c,x,y,w,h,angle,alpha=1,shift=0){
    c.save();c.translate(x,y);c.rotate(angle);
    const visible=stamp(c,'amber-spit',shift,0,w,h,0,alpha);
    c.restore();return visible;
  }
  function spit(c,p,cy,reduced){
    const r=p.r,angle=Math.atan2(p.vy,p.vx),x=p.x,y=p.y-cy;
    const stretch=reduced?0:.18*Math.max(0,1-p.age/.15);
    const tail=Math.min(Math.hypot(p.vx,p.vy)*p.age,r*3.4);
    if(tail>r*.4&&!reduced)
      gel(c,x-Math.cos(angle)*tail,y-Math.sin(angle)*tail,r*2.7,r*1.1,angle,.24,-r*.55);
    // The bright bulb (not the tapered tail) stays centered over the hit.
    gel(c,x,y,r*(5.05+stretch),r*(2.62-stretch*.4),angle,1,-r*.87);
  }
  function spitMuzzle(c,e,cy,reduced){
    const q=clamp(e.age/e.duration),r=e.radius||16,a=e.angle||0;
    const n=reduced?2:4;
    for(let i=0;i<n;i++){
      const tilt=a+(i/(n-1)-.5)*1.9,reach=r*(.20+1.01*(1-(1-q)**2))*(1-i*.11);
      gel(c,e.x+Math.cos(tilt)*reach,e.y-cy+Math.sin(tilt)*reach,
        r*(.55-.15*q),r*(.32-.09*q),tilt,(1-q)**1.45*.84);
    }
  }
  function spitImpact(c,e,cy,reduced){
    const q=clamp(e.age/e.duration),f=1-(1-q)**2,r=e.radius||16;
    const x=e.x,y=e.y-cy,a=e.angle||0,n=reduced?3:6;
    if(e.surface)gel(c,x,y,r*(1.3+.23*f),r*(.39+.22*f),a+pi*.5,(1-q)**1.26*.92);
    for(let i=0;i<n;i++){
      const tilt=a+pi+(i/(n-1)-.5)*(e.surface?2.54:4.7);
      const d=r*(.16+f*(.57+(i%3)*.22));
      gel(c,x+Math.cos(tilt)*d,y+Math.sin(tilt)*d+r*q*q*.32,
        r*(.51-.17*q),r*(.30-.09*q),tilt,(1-q)**1.25*.87);
    }
  }
  function gasPop(c,e,cy,reduced){
    const q=clamp(e.age/e.duration),f=1-(1-q)**2,r=e.radius,x=e.x,y=e.y-cy,a=e.angle??-pi/2;
    // The thin film breaks into curved, luminous pink strips before the
    // painted mist takes over; the intact bubble never lingers after contact.
    const film=clamp(1-q/.31);
    if(film>0){
      const size=r*(.88+.48*(1-film));
      c.save();c.lineCap='round';
      for(let i=0;i<4;i++){
        const theta=a+i*pi*.5-.25,arc=.30+.30*film;
        c.globalAlpha=film*.89;c.beginPath();c.arc(x,y,size,theta-arc,theta+arc);
        c.strokeStyle='#ff83b7';c.lineWidth=2.7;c.stroke();
        c.strokeStyle='#fff0db';c.lineWidth=1.05;c.stroke();
      }
      c.restore();
    }
    const burst=clamp(1-q)*clamp(q*7+.43);
    stamp(c,'puff-cloud',x,y-r*.23*f,r*(1.07+f*1.31),r*(.78+f*.79),0,burst*.95);
    for(let i=0;i<(reduced?2:5);i++){
      const tilt=a+i*pi*2/(reduced?2:5)-.28;
      const d=r*(.25+f*(.65+(i%3)*.10));
      stamp(c,'puff-cloud',x+Math.cos(tilt)*d,y+Math.sin(tilt)*d-r*.19*f,
        r*(.24+.47*f),r*(.23+.40*f),tilt*.20,burst*(.63-i*.041));
    }
  }
  function dazed(c,run,x,y,r,reduced){
    if(reduced)return;
    const s=run.planetHazardState,t=s.time;
    const life=clamp((s.dazeUntil-t)*4)*clamp(s.disorientation*1.7);
    for(let i=0;i<3;i++){
      const k=t*2.65+i*pi*2/3;
      stamp(c,'puff-cloud',x+Math.cos(k)*r*.90,y-r*.87+Math.sin(k)*r*.28,
        r*(.70+.14*Math.sin(k)),r*.39,k*.115,life*(.60+.22*Math.sin(k)));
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
  function chip(c,key,x,y,size,angle,i,alpha){
    const im=sprites[key];if(!im?.complete||!im.naturalWidth)return;
    const w=im.naturalWidth,h=im.naturalHeight,sw=w*.40,sh=h*.40;
    const sx=w*[.08,.44,.53,.27][i%4],sy=h*[.39,.17,.45,.51][i%4];
    c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=alpha;
    c.beginPath();c.moveTo(-size*.56,-size*.15);c.lineTo(-size*.16,-size*.49);
    c.lineTo(size*.59,-size*.27);c.lineTo(size*.34,size*.44);c.closePath();c.clip();
    c.drawImage(im,sx,sy,sw,sh,-size*.59,-size*.50,size*1.18,size);
    c.restore();
  }
  function death(c,e,cy,reduced){
    const q=clamp(e.age/e.duration),f=1-(1-q)**2.4,r=e.radius,x=e.x,y=e.y-cy;
    if(e.kind==='perfumeDeath'){
      const opacity=clamp(q*9+.38)*(1-q)**.78;
      const n=reduced?3:6;
      // No film and no collision from the death cloud. Paint folds overlap
      // at first, then peel upward and fade away from the broken stalk.
      stamp(c,'puff-cloud',x,y-r*(.14+.52*f),r*(.86+1.72*f),r*(.78+1.03*f),.03,opacity);
      for(let i=0;i<n;i++){
        const t=i/(n-1)-.5,k=(i%3)*.12;
        stamp(c,'puff-cloud',x+r*t*(.83+f*1.77),y-r*(.11+f*(.36+k))+Math.abs(t)*r*.29,
          r*(.64+f*.50),r*(.55+f*.48),t*.46,opacity*(.92-k));
      }
      return;
    }
    const vine=e.kind==='vineDeath',n=reduced?4:8,life=(1-q)**1.14;
    if(!vine){
      const a=e.angle;
      gel(c,x+Math.cos(a)*r*.24*f,y+Math.sin(a)*r*.24*f,r*(.77+.65*f),r*(.60+.28*f),a,life*.91);
      for(let i=0;i<n;i++){
        const t=a+(i/(n-1)-.5)*3.54,reach=r*(.07+f*(.55+(i%3)*.39));
        gel(c,x+Math.cos(t)*reach,y+Math.sin(t)*reach+r*q*q*.43,
          r*(.32+(i%3)*.092)*(1-q*.40),r*(.22+(i%2)*.07),t,life*.96);
      }
    }
    for(let i=0;i<n;i++){
      const side=i%2?1:-1,d=.17+f*(.54+(i%4)*.21),ripple=Math.sin(i*3.73);
      const px=x+r*side*d,py=y+r*(ripple*d*.56 +q*q*.54-(vine?.12:.35));
      chip(c,vine?'thorn-'+(e.variant%4):(i%3===0?'spitter-pedestal':'spitter-release'),px,py,
        r*((vine?.37:.28)+(i%3)*.12),side*(ripple+q*3.9),i,life);
    }
    if(vine&&q<.46){
      c.save();c.globalAlpha*=1-q/.46;c.lineCap='round';
      c.beginPath();c.moveTo(x-r*(.37+f*.31),y+r*.22);c.lineTo(x-r*.11,y+r*.03);
      c.moveTo(x+r*.16,y-r*.07);c.lineTo(x+r*(.37+f*.29),y-r*.27);
      c.strokeStyle='#274226';c.lineWidth=r*.095;c.stroke();
      c.strokeStyle='#d5fe76';c.lineWidth=r*.033;c.stroke();c.restore();
    }
  }
  window.SlimeFloraArt=Object.freeze({preload,vine,plant,field,projectile,impact,cellPlant,gas,spit,spitMuzzle,spitImpact,gasPop,dazed,death});
})();
