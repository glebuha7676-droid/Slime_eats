/* Magma crystallization: mint-and-lilac cartoon crystals, tied to the simulation footprint and clock. */
(() => {
  'use strict';
  const base='assets/worlds/magma/hazards/';
  const paths={
    crust:base+'mint-outgrowth.webp', splinter:base+'mint-needle.webp', eruption:base+'mint-caldera-ring.webp', lens:base+'mint-caldera-lens.webp',
    crystalHeart:base+'mint-heart.webp', crystalWall:base+'mint-monolith.webp',
    marker:base+'mint-vein.webp',
    wedge:base+'mint-eruption.webp',chip:base+'mint-chip.webp'
  };
  const sprites={},mintLight='#a6ebd5';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
  const seed=(a,b)=>{const n=Math.sin(a*26.61+b*17.53)*41199.42;return n-Math.floor(n);};
  const api=()=>window.SlimePlanetHazards;
  let bloom,heartWell,markFace,chargeGem,veinLight;
  function preload(){
    for(const [key,path] of Object.entries(paths)){
      if(sprites[key])continue;
      const i=new Image();i.decoding='async';i.src=window.SlimeGameAssets?.versionedAsset(path)||path;sprites[key]=i;
    }
    return Object.values(sprites);
  }
  function sprite(c,key,x,y,w,h=w){
    const i=sprites[key];if(!i?.complete||!i.naturalWidth)return false;
    c.drawImage(i,x-w/2,y-h/2,w,h);return true;
  }
  function fitSprite(c,key,x,y,maxW,maxH,widthScale=1){
    const i=sprites[key];if(!i?.complete||!i.naturalWidth)return false;
    const sourceW=i.naturalWidth*widthScale;
    const k=Math.min(maxW/sourceW,maxH/i.naturalHeight);
    const w=sourceW*k,h=i.naturalHeight*k;
    c.drawImage(i,x-w/2,y-h/2,w,h);return true;
  }
  function light(c,x,y,w,h,alpha){
    if(alpha<=.005)return;
    if(!bloom){
      bloom=document.createElement('canvas');bloom.width=bloom.height=96;
      const d=bloom.getContext('2d'),g=d.createRadialGradient(48,48,0,48,48,48);
      for(const [n,col] of [[0,'#ebffde'],[.21,'#bdf9e2c7'],[.43,'#84d9c774'],[.68,'#8c8fbb38'],[1,'#8c8fbb00']])g.addColorStop(n,col);
      d.fillStyle=g;d.fillRect(0,0,96,96);
    }
    const a=c.globalAlpha;c.globalAlpha=a*clamp(alpha);
    c.drawImage(bloom,x-w/2,y-h/2,w,h);c.globalAlpha=a;
  }
  function heartShadow(c,w,h){
    if(!heartWell){
      heartWell=document.createElement('canvas');heartWell.width=heartWell.height=64;
      const d=heartWell.getContext('2d'),g=d.createRadialGradient(32,32,1,32,32,32);
      for(const [p,col] of [[0,'#6666acc9'],[.59,'#6e75aab8'],[1,'#6e75aa00']])g.addColorStop(p,col);
      d.fillStyle=g;d.fillRect(0,0,64,64);
    }
    c.drawImage(heartWell,-w*.49,-h*.46,w*.98,h*.92);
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
    c.fillStyle=mintLight;c.beginPath();c.moveTo(x,bottom-h*ratio);
    c.lineTo(x+w*.45,bottom);c.lineTo(x-w*.45,bottom);c.fill();
  }
  function fallback(c,kind,x,y,w,h){
    c.fillStyle=kind==='eruption'?'#6fb6c0':'#739ab8';c.strokeStyle='#c1f9df';c.lineWidth=2;
    c.beginPath();c.roundRect(x-w*.40,y-h*.39,w*.80,h*.78,w*.14);c.fill();c.stroke();
  }
  // Spore charge motion: cubic arrival, one short overshoot, and a
  // compact cool highlight separated from the diffuse backlight.
  function risePose(q){
    const t=clamp(q);
    return 1-(1-t)**3+Math.sin(Math.PI*t)*.115;
  }
  function crustArt(c,x,y,w,height,progress,t,variant,reduced,recoil=0,small=false){
    const q=clamp(progress);
    if(q<=0)return;
    const appear=reduced?smooth(q):risePose(q);
    const glint=reduced?.30:.20+.17*Math.max(0,Math.sin(t*3.1+variant*1.35))**3;
    c.save();c.beginPath();c.rect(x-w/2,y-height/2,w,height);c.clip();
    light(c,x,y+height*.16,w*(small?.68:.88),height*(small?.53:.70),(.50-.30*q)*q+recoil*.35);
    c.globalAlpha=smooth(q*2.85);
    c.translate(x,y+height*(.26-.26*appear+(small?.077:0)));
    c.scale(variant===1?-1:1,1);
    if(!reduced){
      // Give the larger silhouette less angular motion so its long tips
      // stay inside the tile even on the mirrored seed and on impact.
      c.rotate(small?(variant===2?-.08:.025)+recoil*.068:(variant===2?-.026:.012)+recoil*.021);
      c.scale(appear,appear);
    }
    const width=w*(small?.62:.965), depth=height*(small?.61:.985),kind=small?'splinter':'crust';
    if(!fitSprite(c,kind,0,0,width,depth,small?1:1.17))fallback(c,kind,0,0,width,depth);
    light(c,-w*(small?.08:.16),-height*(small?.13:.23),w*(small?.31:.46),height*(small?.33:.39),glint*(small?.66:.87)+recoil*.42);
    c.restore();
  }
  function crust(c,run,b,sy,reduced){
    const h=b.planetHazard,t=run.planetHazardState.time,w=b.w,height=b.h;
    const x=b.x+w/2,y=sy+height/2;
    if(h.offshoot){crustArt(c,x,y,w,height,1,t,h.variant,reduced,reduced?0:h.recoil||0,true);return;}
    const age=h.growAt==null?0:Math.max(0,t-h.growAt),push=clamp((age-.05)/.33);
    const press=reduced?smooth(push):risePose(push),flash=smooth(age/.12)*(1-smooth((age-.16)/.27));
    const turn=(h.variant-1)*.12+(h.recoil||0)*.021;
    c.save();c.beginPath();c.rect(b.x+.6,sy+.6,w-1.2,height-1.2);c.clip();c.translate(x,y);
    // Fissures belong to the stone, not to the sprite. They remain in
    // place as the sharp faces grow outward from the embedded center.
    c.rotate(turn);c.scale(h.variant===1?-1:1,1);
    // The raster's tips are off center. Pin the embedded junction during
    // expansion, so one tip never pulls the whole sprite over the stone.
    const anchorX=w*.045,anchorY=height*.128;
    c.translate(anchorX,anchorY);
    const hot=getVeinLight(),rw=w*.84,rh=height*.64;
    for(const angle of [0,1.92]){
      c.save();c.rotate(angle);
      c.globalAlpha=.66+flash*.24;
      sprite(c,'marker',0,0,rw,rh);
      if(hot){c.globalAlpha=.37+flash*.61;c.drawImage(hot,-rw/2,-rh/2,rw,rh);}
      c.restore();
    }
    light(c,0,0,w*.72,height*.62,.18+flash*.51);
    c.save();
    const scale=.22+press*.78;
    c.globalAlpha=.77+smooth(push)*.23;
    c.scale(scale,scale);
    fitSprite(c,'crust',-anchorX,-anchorY,w*.925,height*.925);
    c.restore();
    light(c,-w*.06,-height*.045,w*.43,height*.39,flash*.33+(h.recoil||0)*.34);
    c.restore();
  }
  function cracks(c,w,hp){
    if(hp>=5)return;
    c.lineCap='round';c.lineJoin='round';
    c.beginPath();c.moveTo(-w*.26,-w*.39);c.lineTo(-w*.17,-w*.2);c.lineTo(w*.035,-w*.06);
    c.lineTo(-w*.04,w*.10);c.lineTo(w*.13,w*.35);
    if(hp<=3){c.moveTo(w*.035,-w*.06);c.lineTo(w*.20,-w*.18);c.lineTo(w*.32,-w*.16);}
    if(hp<=2){c.moveTo(-w*.04,w*.10);c.lineTo(-w*.24,w*.17);c.lineTo(-w*.32,w*.31);}
    c.strokeStyle='#e0ffdf';c.lineWidth=w*.053;c.stroke();c.strokeStyle='#668caf';c.lineWidth=w*.026;c.stroke();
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
      sprite(c,'lens',0,0,w*(.45+wind*.19),w*(.43+wind*.16));
      light(c,0,0,w*(.46+wind*.62),w*(.47+wind*.48),.11+pulse+wind*.53+recoil*.31);
      c.restore();
    }else{
      const heart=k==='crystalHeart',active=h.crystalCollapseAt==null,
        fuse=active?0:smooth(1-(h.crystalCollapseAt-t)/.52);
      if(!sprite(c,'crystalWall',0,0,w*.999,height*.999))fallback(c,k,0,0,w,height);
      if(heart||h.aboveHeart){
        const beat=heartbeat(t+(h.link||0)*.021,reduced);
        if(heart){
          // The inclusion breathes inside the same quartz tile; its border
          // and collision silhouette never move.
          c.save();c.beginPath();c.rect(-w*.48,-height*.48,w*.96,height*.96);c.clip();
          heartShadow(c,w,height);
          light(c,0,0,w*.80,height*.84,.19+beat*.36);
          c.save();
          // A nest of deep periwinkle keeps the heart legible against mint
          // wall tiles without making the whole wall dark.
          c.beginPath();c.roundRect(-w*.331,-height*.342,w*.662,height*.684,w*.18);
          c.fillStyle='#625f91a8';c.fill();
          c.strokeStyle='#c2d4ecaa';c.lineWidth=w*.022;c.stroke();
          c.rotate(-.11);
          sprite(c,'crystalHeart',0,0,w*(.78+.065*beat),height*(.80+.05*beat));
          c.restore();
          light(c,-w*.105,-height*.12,w*.42,height*.45,.15+beat*.29);
          c.restore();
        }else{
          light(c,0,height*.265,w*.46,height*.31,.11+beat*.23);
          c.save();c.globalAlpha=.55+beat*.34;sprite(c,'chip',0,height*.265,w*.135,w*.15);c.restore();
        }
      }
      if(!active)light(c,0,.03*w,w*.98,w*.96,fuse*.84);
      cracks(c,w,b.hp??5);
    }
    c.restore();return true;
  }
  const bell=(v,center,width)=>{const a=1-clamp(Math.abs(v-center)/width);return smooth(a);};
  function heartbeat(t,reduced){
    if(reduced)return .36;
    const phase=t/1.49-Math.floor(t/1.49);
    return .13+bell(phase,.16,.13)*.87+bell(phase,.35,.095)*.50;
  }
  function warningImages(){
    if(markFace)return;
    markFace=document.createElement('canvas');markFace.width=markFace.height=112;
    const d=markFace.getContext('2d');
    d.beginPath();d.roundRect(2,2,108,108,13);d.clip();
    const g=d.createLinearGradient(0,0,0,112);
    for(const [at,color]of [[0,'#9ae5d7e0'],[.12,'#66c4bab9'],[.22,'#60a8a955'],[.62,'#6885a237'],[.84,'#796cafa5'],[1,'#a5e5dbeb']])
      g.addColorStop(at,color);
    d.fillStyle=g;d.fillRect(0,0,112,112);
    // Twin bevels give the target a readable perimeter on pale sandstone.
    // They sit strictly inside the same collision-cell footprint.
    d.beginPath();d.roundRect(4.5,4.5,103,103,10);
    d.strokeStyle='#4d759eab';d.lineWidth=5;d.stroke();
    d.beginPath();d.roundRect(9,9,94,94,8);
    d.strokeStyle='#b9eedbb3';d.lineWidth=2;d.stroke();
    // Beveled crystal corners, not a flat screen-space rectangle.
    d.fillStyle='#dfffe1a4';d.beginPath();d.moveTo(3,28);d.lineTo(3,10);d.lineTo(13,3);d.lineTo(32,3);d.lineTo(13,9);d.closePath();d.fill();
    d.fillStyle='#858abdc4';d.beginPath();d.moveTo(110,77);d.lineTo(110,105);d.lineTo(102,110);d.lineTo(76,110);d.lineTo(101,102);d.closePath();d.fill();
    chargeGem=document.createElement('canvas');chargeGem.width=chargeGem.height=48;
    const e=chargeGem.getContext('2d'),s=e.createLinearGradient(10,4,36,47);
    for(const [at,col] of [[0,'#efffdf'],[.46,'#c1f7d8'],[.74,'#8adacf'],[1,'#7199ba']])s.addColorStop(at,col);
    e.beginPath();e.moveTo(24,4);e.quadraticCurveTo(35,7,43,22);e.quadraticCurveTo(45,28,29,42);
    e.quadraticCurveTo(24,46,19,41);e.quadraticCurveTo(2,30,6,23);e.quadraticCurveTo(12,10,24,4);
    e.fillStyle=s;e.fill();e.lineWidth=2.5;e.strokeStyle='#7896ba';e.stroke();
    e.fillStyle='#f1ffdf';e.beginPath();e.ellipse(17,16,6.2,3.8,-.52,0,Math.PI*2);e.fill();
  }
  function getVeinLight(){
    if(veinLight)return veinLight;
    const asset=sprites.marker;
    if(!asset?.complete||!asset.naturalWidth)return null;
    const img=document.createElement('canvas');img.width=img.height=96;
    const d=img.getContext('2d',{willReadFrequently:true});d.drawImage(asset,0,0,96,96);
    const mask=d.getImageData(0,0,96,96),p=mask.data;
    for(let i=0;i<p.length;i+=4){
      // Isolate only the bright inner edges of the artwork. Opaque purple
      // outlines and transparent gaps keep their original material response.
      const luminous=smooth((p[i+1]-86)/136)*smooth((p[i+2]-100)/120);
      p[i]=203;p[i+1]=253;p[i+2]=222;p[i+3]*=luminous;
    }
    d.putImageData(mask,0,0);veinLight=img;return img;
  }
  function warning(c,run,h,reduced){
    const f=api().eruptionMarker(run,h);if(!f)return;
    warningImages();
    const raw=clamp(h.charge||0),t=run.planetHazardState.time,p=f.cell;
    const top=f.y-run.cameraY, bottom=top+f.h,hotVein=getVeinLight();
    c.save();
    for(let row=0;row<2;row++)for(let col=0;col<3;col++){
      const left=f.x+col*p,y=top+row*p,x=left+p/2,middle=col===1;
      const arrive=middle?0:col===0?.12:.235;
      const fill=smooth((raw-arrive)/.38);
      const bump=reduced?0:Math.sin(Math.PI*clamp((raw-arrive)/.36))*(raw>=arrive?1:0);
      // All three by two faces are readable on the first frame; the front
      // row lights with a softer version of the Spore charge's staggered rise.
      c.globalAlpha=(row===1?.85:.72)+fill*(row===1?.15:.21);
      c.drawImage(markFace,left+.6,y+.6,p-1.2,p-1.2);
      c.save();c.translate(x,y+p*.57);c.scale(col===0?-1:1,1);
      c.globalAlpha=(row===1?.73:.51)+fill*(row===1?.27:.49);
      const veinW=p*.91,veinH=p*(row===1?.76:.68);
      sprite(c,'marker',0,p*.045,veinW,veinH);
      if(hotVein){
        c.globalAlpha=(row===1?.45:.31)+fill*(row===1?.54:.58);
        c.drawImage(hotVein,-veinW/2,p*.045-veinH/2,veinW,veinH);
      }
      c.restore();
      if(row!==1)continue;
      c.globalAlpha=.71+fill*.29;
      const lift=reduced?0:Math.sin(t*7.7+col*1.52)*p*.016;
      const gy=bottom-p*.146-lift-bump*p*.065;
      const size=p*(.145+.063*fill+.032*bump);
      light(c,x,gy,p*.49,p*.38,.24+fill*.46+bump*.11);
      c.drawImage(chargeGem,x-size*.5,gy-size*.5,size,size);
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
    if(e.kind==='crustGrowth'){
      const w=e.radius,startY=e.fromY-run.cameraY,dx=x-e.fromX,dy=y-startY;
      const elapsed=e.age-e.delay;
      if(elapsed<0)return true;
      if(elapsed<e.flight){
        const raw=elapsed/e.flight;
        // A seed flicks free, then accelerates down a curved trajectory.
        // The small tail uses the same path, never a stretched beam sprite.
        const side=dx===0?(e.variant===1?1:-1):-Math.sign(dx);
        const kick=e.kick||side*.42;
        const point=u=>{
          const p=clamp(u),fall=p*p*(2-p);
          return [e.fromX+dx*fall+Math.sin(Math.PI*p)*w*kick,
            startY+dy*fall-Math.sin(Math.PI*p)*w*(.57+Math.abs(kick)*.19)];
        };
        if(reduced){
          light(c,e.fromX,startY,w*.75,w*.64,(1-smooth(raw))* .54);
          light(c,x,y,w*.77,w*.68,smooth(raw)*.64);
          return true;
        }
        for(let i=5;i>=1;i--){
          const delay=i*.052,available=smooth((raw-delay)*10);
          const [sx,sy]=point(raw-delay);
          light(c,sx,sy,w*(.47-i*.029),w*(.52-i*.046),available*(.67-i*.077));
          if(i<=3&&available>.01){
            c.save();c.globalAlpha=available*(.59-i*.12);
            sprite(c,'chip',sx,sy,w*(.13-i*.021),w*(.15-i*.029));c.restore();
          }
        }
        const [px,py]=point(raw),[nx,ny]=point(raw+.022);
        const size=w*(.265+.085*Math.sin(raw*Math.PI));
        light(c,px,py,w*.62,w*.59,.87);
        c.save();c.translate(px,py);c.rotate(Math.atan2(ny-py,nx-px)+Math.PI*.50);
        fitSprite(c,'splinter',0,0,size*1.03,size);
        c.restore();
        light(c,px-w*.025,py-w*.025,w*.25,w*.22,.70);
        return true;
      }
      const age=elapsed-e.flight,q=clamp(age/e.span);
      if(!api().crustHost(e.target)){
        light(c,x,y,w*.64,w*.54,(1-smooth(q))*.54);
        if(!reduced)sparks(c,x,y,w*.49,q,3,false);
        return true;
      }
      const spark=(1-smooth(age/.22))*.82;
      // The seam lights exactly inside the receiving tile. The points are
      // still harmless while they unfold and settle.
      c.save();c.beginPath();c.rect(x-w/2,y-e.target.h/2,w,e.target.h);c.clip();
      const ww=w*.84,hh=e.target.h*.64,hot=getVeinLight();
      light(c,x,y,w*.93,w*.84,spark);
      c.globalAlpha=spark;
      sprite(c,'marker',x,y+e.target.h*.18,ww,hh);
      if(hot)c.drawImage(hot,x-ww/2,y+e.target.h*.18-hh/2,ww,hh);
      c.restore();
      crustArt(c,x,y,w,e.target.h,clamp((q-.06)/.94),run.planetHazardState.time,
        e.variant,reduced,0,true);
      return true;
    }
    if(e.kind==='crustFracture'){
      const r=e.radius,flash=smooth(e.age/.018)*(1-smooth((e.age-.035)/.22));
      light(c,x,y,r*(.86+t*1.38),r*(.73+t*1.30),flash*(e.large?.94:.75));
      sparks(c,x,y,r*1.13,clamp((e.age+.012)/e.duration),reduced?3:e.large?10:5,false);
      return true;
    }
    if(e.kind==='eruption'){
      const w=e.w,h=e.h,bottom=y+h*.5;
      const fade=1-smooth((e.age-api().CRYSTAL_SAFE_FADE)/(e.duration-api().CRYSTAL_SAFE_FADE));
      const hit=smooth(e.age/.026)*(1-smooth((e.age-.060)/.31));
      const outward=1-(1-clamp(e.age/.32))**3;
      c.save();
      light(c,x,bottom-4,w*1.28,h*.61,hit*.65);
      c.globalAlpha=(1-outward)*.86;
      c.strokeStyle='#dffff0';c.lineWidth=3.0;c.lineCap='round';c.lineJoin='round';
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
      const ridge=smooth(e.age/.073)*(1-smooth((e.age-.10)/.22));
      if(!reduced&&e.age<api().CRYSTAL_SAFE_FADE){
        light(c,x+w*.07,bottom-h*growth*.46,w*.77,h*.95,hit*.49);
        light(c,x+w*(.23+growth*.12),bottom-h*growth*.84,w*.26,h*.39,ridge*.68);
      }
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
