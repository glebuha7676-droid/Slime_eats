/* One time-based light pass and a compositor-driven toy chest. Light and
 * particles are computed spatially, not drawn from enlarged raster sprites. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{wind:520,split:319,arrival:810,hold:740,settle:1360,tilt:48,glow:.34,unseal:62,kick:137,land:220,cue:'wardrobeMint',rgb:'56,255,162',ink:'226,255,240'},
    rare:{wind:630,split:361,arrival:900,hold:820,settle:1460,tilt:58,glow:.50,unseal:62,kick:137,land:220,cue:'wardrobePrism',rgb:'46,213,255',ink:'226,250,255'},
    epic:{wind:780,split:413,arrival:1000,hold:900,settle:1590,tilt:64,glow:.65,unseal:68,kick:153,land:246,cue:'wardrobeViolet',rgb:'194,91,255',ink:'247,222,255'},
    legendary:{wind:970,split:467,arrival:1080,hold:1010,settle:1700,tilt:68,glow:.79,unseal:62,kick:137,land:220,cue:'wardrobeGold',rgb:'255,189,37',ink:'255,247,187'},
    prismatic:{wind:965,split:746,arrival:1320,hold:1280,settle:2170,tilt:77,glow:.84,unseal:90,kick:278,land:366,cue:'wardrobeSpectrum',rgb:'100,228,255',ink:'241,251,255'}
  });
  const chargeMs=1880, scanMs=410, lockMs=1120, contactMs=1452;
  const motes=Object.freeze({
    common:'assets/ui/wardrobe/fx/mote-common.webp',
    rare:'assets/ui/wardrobe/fx/mote-rare.webp',
    epic:'assets/ui/wardrobe/fx/mote-epic.webp',
    legendary:'assets/ui/wardrobe/fx/mote-legendary.webp',
    prismatic:'assets/ui/wardrobe/fx/mote-prismatic.webp'
  });
  // Alternate lanes and show the five silhouettes before the last tight turn.
  const scanFlights=[
    {side:-1,start:176,span:648,level:.25},{side:1,start:245,span:635,level:.10},
    {side:-1,start:363,span:630,level:-.12},{side:1,start:439,span:579,level:-.21},
    {side:-1,start:556,span:530,level:-.44}
  ];
  const formations={
    common:[[-.72,.24],[.72,.16],[-.60,-.41],[.57,-.48]],
    rare:[[-.87,-.25],[.88,-.28],[-.93,.36],[.92,.36],[.54,.62]],
    epic:[[-.94,.17],[.91,-.28],[-.60,-.61],[.64,.52],[-.72,.54],[.55,-.66]],
    legendary:[[0,-.87],[-.53,-.63],[.53,-.63],[-.86,-.24],[.86,-.24],[-1.02,.29],[1.02,.29],[.66,.58]],
    prismatic:[[0,-.96],[-.91,-.61],[.91,-.61],[-1.02,.04],[1.02,.04],[-.72,.54],[.72,.54]]
  };
  const trajectories={
    common:{curl:.09,lift:.39,drift:.10,linger:720},
    rare:{curl:.10,lift:.18,drift:.04,linger:610},
    epic:{curl:.11,lift:.37,drift:.075,linger:545},
    legendary:{curl:.16,lift:.32,drift:.053,linger:540},
    prismatic:{curl:.115,lift:.23,drift:.042,linger:590}
  };
  // Each rarity uses its own light shape, not just another tint.
  const beams={
    common:[[-1.58,1.1,.19],[-2.58,.81,.10],[-.65,.86,.10]],
    rare:[[-2.78,1.08,.104],[-1.98,1.30,.060],[-.99,1.02,.070],[-.30,1.19,.093]],
    epic:[[-2.89,1.01,.102],[-2.17,1.23,.126],[-1.34,1.29,.069],[-.68,1.07,.113],[-.12,.84,.105]],
    legendary:[[-2.79,1.08,.109],[-2.38,1.2,.085],[-1.96,1.41,.091],[-1.56,1.58,.065],[-1.17,1.38,.092],[-.71,1.18,.081],[-.31,1.07,.112]]
  };
  const spectrum=['90,242,230','125,221,255','181,143,255','252,150,223','255,206,133'];
  // The two flanks open toward the centre optic. Cue times are relative to
  // the same opening clock as the lid; the Opal Charge has these three notes.
  const opalOptics=[
    {index:1,socket:1,at:318,x:-.61,lift:.30,hue:'136,223,255'},
    {index:2,socket:2,at:412,x:.61,lift:.30,hue:'254,139,227'},
    {index:0,socket:0,at:514,x:0,lift:.64,hue:'174,251,242'}
  ];
  const opalFan=[
    [-1,.10,.26,1.38,'12,246,255',85],[-1,.32,.41,1.51,'53,145,255',123],
    [-1,.53,.50,1.26,'160,77,255',176],
    [1,.06,.24,1.35,'255,65,215',98],[1,.30,.40,1.49,'255,119,154',148],
    [1,.51,.49,1.24,'255,203,76',206]
  ];
  const rankLight={
    common:{pair:['44,255,177','147,255,200'],beat:[32,205,590],
      folds:[[-2.08,.88,.19,-.52,'55,255,171'],[-1.04,.78,.18,.52,'154,255,210']]},
    rare:{pair:['25,204,255','115,224,255'],beat:[38,223,670],
      folds:[[-2.48,1.22,.13,-.75,'29,195,255'],[-.65,1.22,.13,.75,'104,225,255']]},
    epic:{pair:['187,63,255','241,116,253'],beat:[49,277,815],
      folds:[[-2.82,1.05,.17,.73,'123,93,255'],[-1.64,1.29,.155,-.61,'199,101,255'],[-.41,1.13,.16,-.78,'245,105,227']]},
    legendary:{pair:['255,156,20','255,227,113'],beat:[50,269,925],
      folds:[[-2.42,1.13,.19,-.58,'255,162,20'],[-1.57,1.65,.18,0,'255,229,115'],[-.70,1.13,.19,.58,'255,179,35']]},
    prismatic:{pair:['65,222,255','245,107,225']}
  };
  const sprites=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function preload(){
    for(const [key,src] of Object.entries(motes)){
      if(sprites.has(key))continue;
      const image=new Image();image.decoding='async';image.src=src;sprites.set(key,image);
    }
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const pulse=(t,start,peak,finish)=>smooth((t-start)/(peak-start))*(1-smooth((t-peak)/(finish-peak)));
  const ease='cubic-bezier(.16,.71,.26,1)',neutral='74,223,246',white='218,255,254';
  // The compositor and the glow use the same zero-slope start and end.
  // Look up the inverse timing curve once rather than sampling DOM geometry.
  const rewardCurve=[.21,0,.24,1],curveCSS=`cubic-bezier(${rewardCurve.join(',')})`;
  const bez=(t,a,b)=>3*(1-t)*t*((1-t)*a+t*b)+t*t*t;
  const travelTable=Float32Array.from({length:129},(_,i)=>{
    if(i===0||i===128)return i/128;
    let lo=0,hi=1;
    for(let j=0;j<14;j++){
      const m=(lo+hi)*.5;
      if(bez(m,rewardCurve[0],rewardCurve[2])<i/128)lo=m;else hi=m;
    }
    return bez((lo+hi)*.5,rewardCurve[1],rewardCurve[3]);
  });
  const travel=x=>{
    const f=clamp(x)*128,i=Math.min(127,Math.floor(f));
    return mix(travelTable[i],travelTable[i+1],f-i);
  };
  const quality=['common','rare','epic','legendary','prismatic'];
  // The fabrication carousel is a visual sample of the whole catalog, not
  // a reroll or a hint. It never receives odds, ownership or the reserved prize.
  const scanInk=Object.freeze({
    common:['56,244,160','202,255,225'],rare:['48,200,255','217,248,255'],
    epic:['192,89,255','243,214,255'],legendary:['255,185,42','255,245,179'],
    prismatic:['245,110,218','182,247,255']
  });
  const scanRoll=new Uint32Array(1);
  function visualIndex(length){
    if(globalThis.crypto?.getRandomValues)return crypto.getRandomValues(scanRoll)[0]%length;
    return Math.floor(performance.now()*1000)%length;
  }
  function shuffled(list){
    const deck=list.slice();
    for(let i=deck.length-1;i>0;i--){
      const j=visualIndex(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  let previousSamples=new Map();
  function sampleCatalog(){
    const catalog=window.SlimeWardrobe?.catalogs.accessories??[];
    const next=new Map();
    const entries=shuffled(quality).flatMap(tier=>{
      const all=catalog.filter(e=>e.rarity===tier&&!e.comingSoon&&e.image);
      const fresh=all.filter(e=>e.id!==previousSamples.get(tier));
      const pool=fresh.length?fresh:all,entry=pool.length?pool[visualIndex(pool.length)]:null;
      if(!entry)return [];
      next.set(tier,entry.id);
      const image=new Image();image.decoding='async';
      image.src=window.SlimeGameAssets?.versionedAsset(entry.image)??entry.image;
      return [{tier,image}];
    });
    previousSamples=next;
    return entries;
  }
  const flare={common:'18,255,140',rare:'0,183,255',epic:'194,62,255',legendary:'255,166,19',prismatic:'100,168,255'};
  // These textures are only memoized analytic gradients, not artwork. The
  // color, aspect, falloff, placement and timing stay independent.
  const haloBank=new Map();
  function lightSample(ink,feather){
    const key=`${ink}:${feather}`;
    if(haloBank.has(key))return haloBank.get(key);
    const tile=document.createElement('canvas'),radius=64;
    tile.width=tile.height=radius*2;
    const ctx=tile.getContext('2d',{alpha:true});
    const g=ctx.createRadialGradient(radius,radius,0,radius,radius,radius);
    const stops=feather?[[0,1],[.20,.85],[.44,.55],[.66,.25],[.84,.065],[1,0]]:
      [[0,1],[.27,.50],[.65,.12],[1,0]];
    for(const [at,a] of stops)g.addColorStop(at,`rgba(${ink},${a})`);
    ctx.fillStyle=g;ctx.fillRect(0,0,tile.width,tile.height);
    if(haloBank.size>=64)haloBank.delete(haloBank.keys().next().value);
    haloBank.set(key,tile);return tile;
  }
  const pose=(y,rx=0,ry=0,rz=0,sx=1,sy=sx)=>`translate3d(0,${y}px,0) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sx},${sy})`;
  // Project the whole painted lid in its own plane. Moving real triangles
  // through the tray depth-sorts the lip away before it has actually lifted.
  const hing=(g,y=0)=>{
    const turn=Math.sin(Math.abs(g)*Math.PI/180);
    const seat=+(7.25-9.6*turn).toFixed(3),depth=+(1-.325*turn).toFixed(4);
    return `translate3d(0,calc(${seat}% + ${y}px),0px) scaleY(${depth})`;
  };
  const time=()=>document.timeline?.currentTime??performance.now();
  const poseFor=n=>n===2?pose(0,0,-2.4,-.8,1.012):n===1?pose(0,0,1.7,.6,1.008):pose(0);
  const noise=(j,k)=>((Math.sin(j*19.973+k*58.87)*43758.5453)%1+1)%1;
  function mount(appliance){
    const $=sel=>appliance.querySelector(sel);
    const capsule=$('.wardrobe-capsule'),shell=$('.wardrobe-capsule-shell');
    const imprint=$('.wardrobe-case-imprint'),cap=$('.wardrobe-capsule-top'),base=$('.wardrobe-capsule-bottom');
    const prizeTile=$('.wardrobe-prize-tile'),banner=$('.wardrobe-prize-banner'),mouth=$('.wardrobe-cavity-point');
    let award=null,emitter=null,ornamentGuard=null,nextSamples=null;
    const platform=$('.wardrobe-platform'),shadow=$('.wardrobe-chest-shadow');
    const canvas=$('.wardrobe-energy');let c=canvas.getContext('2d',{alpha:true});
    const live=new Map();let frame=0,paint=null,dock=null;
    appliance.style.setProperty('--relic-curve',curveCSS);
    // Convert authored sockets in the platform image to canvas coordinates,
    // accounting for object-fit letterboxing on short viewports.
    function fit(){
      const a=canvas.getBoundingClientRect(),b=platform.getBoundingClientRect();
      if(!a.width||!a.height||!platform.naturalWidth)return null;
      const scale=Math.min(b.width/platform.naturalWidth,b.height/platform.naturalHeight);
      const dw=platform.naturalWidth*scale, dh=platform.naturalHeight*scale;
      const left=b.left-a.left+(b.width-dw)*.5,top=b.top-a.top+(b.height-dh)*.5;
      const at=(u,v)=>[left+dw*u,top+dh*v];
      return {dw,dh,sockets:[at(.50,.111),at(.145,.228),at(.854,.228)],front:[at(.380,.818),at(.50,.818),at(.619,.818)],landing:at(.5,.408)};
    }
    const resize=new ResizeObserver(()=>{
      dock=null;award=null;emitter=null;ornamentGuard=null;
      if(paint)paint.idleScene=null;
    });
    resize.observe(canvas);resize.observe(platform);
    const compact=()=>appliance.clientHeight<315;
    const lift=()=>Math.min(appliance.clientHeight*.214,104);
    const flightHeight=tier=>{
      // In a low window the original hop put the mouth above the prize.
      // Keep the hinge beat and a small hop without reversing the prize.
      const limit=Math.max(0,(canvas.clientHeight-230)*.23);
      return Math.min(limit,lift()*({common:.43,rare:.47,epic:.52,legendary:.56,prismatic:.60}[tier]));
    };
    function cavity(){
      const point=mouth.getBoundingClientRect(),stage=canvas.getBoundingClientRect(),body=capsule.getBoundingClientRect();
      return [point.left+point.width*.5-stage.left,point.top+point.height*.5-stage.top,body.width,body.height];
    }
    function play(node,frames,duration,easing=ease,at){
      live.get(node)?.cancel();
      if(node.animate){
        const animation=node.animate(frames,{duration,easing,fill:'both'});
        if(Number.isFinite(at))animation.startTime=at;
        live.set(node,animation);
      }
    }
    function from(node,to,duration,easing=ease){
      const style=getComputedStyle(node),before={};
      for(const key of Object.keys(to))before[key]=style[key];
      play(node,[before,to],duration,easing);
    }
    function lit(mode,tier='common',tap=0,at=time()){
      if(!c)return;
      clearLight();dock=null;paint={mode,tier,tap,since:at,flashAt:null};
      frame=requestAnimationFrame(draw);
    }
    function halo(x,y,r,flatten,ink,a,feather=false){
      if(r<=0||a<.01)return;
      const before=c.globalAlpha,ry=r*flatten;
      c.globalAlpha=before*Math.min(1,a);
      c.drawImage(lightSample(ink,feather),x-r,y-ry,r*2,ry*2);
      c.globalAlpha=before;
    }
    function trace(x,y,tx,ty,alpha){
      if(alpha<.012)return;
      const g=c.createLinearGradient(x,y,tx,ty);
      g.addColorStop(0,`rgba(169,245,255,${alpha})`);
      g.addColorStop(.59,`rgba(84,222,247,${alpha*.43})`);
      g.addColorStop(1,`rgba(90,222,255,${alpha*.09})`);
      c.strokeStyle=g;c.lineWidth=1.35;
      c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.stroke();
    }
    function bracket(x,y,dx,dy,size,alpha){
      if(alpha<.012)return;
      c.strokeStyle=`rgba(184,246,255,${alpha})`;c.lineWidth=1.4;
      c.beginPath();c.moveTo(x+size*dx,y);c.lineTo(x,y);c.lineTo(x,y+size*dy);c.stroke();
    }
    function spark(x,y,r,dx,dy,color,a,core){
      if(a<=.01||r<.28)return;
      const len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
      c.fillStyle=`rgba(${color},${a*.28})`;c.beginPath();
      c.moveTo(x-ux*len,y-uy*len);c.quadraticCurveTo(x-ux*r-uy*r*.8,y-uy*r+ux*r*.8,x,y);
      c.quadraticCurveTo(x-ux*r+uy*r*.8,y-uy*r-ux*r*.8,x-ux*len,y-uy*len);c.fill();
      c.fillStyle=`rgba(${core},${a})`;c.beginPath();
      c.ellipse(x,y,r,r*.49,Math.atan2(dy,dx),0,Math.PI*2);c.fill();
    }
    function star(tier,x,y,size,angle,alpha){
      flightSprite(sprites.get(tier),x,y,size,angle,alpha);
    }
    function flightSprite(img,x,y,size,angle,alpha){
      if(!img?.naturalWidth||alpha<.014)return;
      c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=Math.min(1,alpha);
      const hh=size*img.height/img.width;
      c.drawImage(img,-size*.5,-hh*.5,size,hh);
      c.restore();
    }
    function layoutRect(node){
      if(!node.offsetWidth||!node.offsetHeight)return null;
      let left=0,top=0,el=node;
      while(el&&el!==canvas.offsetParent){left+=el.offsetLeft;top+=el.offsetTop;el=el.offsetParent;}
      if(el!==canvas.offsetParent)return null;
      left-=canvas.offsetLeft;top-=canvas.offsetTop;
      return {left,top,right:left+node.offsetWidth,bottom:top+node.offsetHeight};
    }
    function awardPoint(w,h){
      if(award)return award;
      const rect=layoutRect(prizeTile);
      return rect?(award=[(rect.left+rect.right)*.5,(rect.top+rect.bottom)*.5]):[w*.5,h*.46];
    }
    function ornamentLimit(px,radius,h){
      if(ornamentGuard===null&&appliance.dataset.phase==='reveal')ornamentGuard=layoutRect(banner)??false;
      const base=Math.min(h*.34,35),label=ornamentGuard;
      if(!label)return base;
      const outside=Math.max(label.left-px,px-label.right,0);
      const near=1-smooth((outside-radius)/(radius*.70+5));
      return mix(base,Math.max(base,label.bottom+radius+2),near);
    }
    function glassLight(x,y,r,flatten,color,amount,hot=white){
      if(amount<.015)return;
      halo(x,y,r,flatten,color,amount*.83);
      halo(x,y,r*.54,flatten,hot,amount*.71);
      halo(x,y,r*.22,flatten,hot,amount*.51);
    }
    function padImpulse(dt,x,y,r,sockets,amount=1){
      if(dt<0||dt>358)return;
      const press=pulse(dt,0,45,284),u=1-(1-clamp(dt/308))**2.3;
      // Light travels through the painted pad and lamps, not a circle above it.
      glassLight(x,y,r*(.38+.53*u),.17,neutral,press*amount*.91);
      const points=dock?.front??[];
      for(let j=0;j<points.length;j++){
        const [px,py]=points[j],lag=j===1?0:38;
        glassLight(px,py,r*(.051+.024*u),.42,neutral,pulse(dt,lag,65+lag,235+lag)*amount*.76);
      }
      for(const side of [-1,1]){
        const [sx,sy]=sockets[side<0?1:2];
        const seep=pulse(dt,19,91,302)*amount;
        halo(mix(x,sx,.36+.57*u),mix(y,sy,.34+.53*u),r*.22,.44,neutral,seep*.78);
      }
    }
    function edgeSpark(x,y,size,angle,color,opacity){
      if(opacity<.028||size<1)return;
      c.save();c.translate(x,y);c.rotate(angle);
      const grad=c.createLinearGradient(-size,0,size,0);
      grad.addColorStop(0,`rgba(${color},0)`);
      grad.addColorStop(.24,`rgba(${color},${opacity*.48})`);
      grad.addColorStop(.5,`rgba(${color},${opacity})`);
      grad.addColorStop(1,`rgba(${color},0)`);
      c.fillStyle=grad;c.beginPath();c.moveTo(-size,0);
      c.lineTo(0,-Math.max(.7,size*.105));c.lineTo(size,0);
      c.lineTo(0,Math.max(.7,size*.105));c.closePath();c.fill();c.restore();
    }
    function flySamples(t,x,y,r,sockets,w,samples){
      for(const [i,spec] of scanFlights.entries()){
        const {side,start,span,level}=spec,q=(t-start)/span,sample=samples[i];
        if(q<=0||q>1.16||!sample)continue;
        const [hue,ink]=scanInk[sample.tier];
        const [sx,sy]=sockets[side<0?1:2];
        const rise=1-(1-clamp(q/.53))**2.12,pass=smooth((q-.46)/.51),pull=clamp((q-.56)/.44)**1.64;
        const size=Math.max(30,Math.min(w*.17,57,r*.40));
        // Open into a readable profile, then tip and tuck into the cavity.
        const shoulder=x+side*Math.min(w*.36,r*(.79+Math.abs(level)*.18));
        const hover=y-r*level;
        const flightX=mix(mix(sx,shoulder,rise),x+side*r*.105,pull);
        const py=mix(mix(sy-r*.07,hover,rise),y,pull)-Math.sin(pass*Math.PI)*r*.115;
        if(q<1){
          const a=smooth(q/.18)*(1-smooth((q-.84)/.16));
          const width=size*(.35+.65*smooth(q/.34))*(1-.82*pull);
          const px=Math.max(width*.60+5,Math.min(w-width*.60-5,flightX));
          const roll=side*(mix(-.30,-.045,rise)+pull*.48);
          const trails=.74*Math.sin(Math.PI*clamp(q));
          for(let j=1;j<=2;j++){
            const offset=j*5;
            spark(px+side*offset,py+offset*.67,1.05-j*.13,side*4,2,hue,a*trails/j,ink);
          }
          halo(px,py,width*.75,.67,hue,a*.51);
          if(sample.tier==='prismatic')halo(px+width*.24,py-width*.04,width*.58,.69,ink,a*.37);
          // Keep the actual colours and dark silhouette instead of additive
          // blending the accessory into the light.
          c.globalCompositeOperation='source-over';
          flightSprite(sample.image,px,py,width,roll,a);
          c.globalCompositeOperation='lighter';
          const shine=pulse(q,.28,.48,.68);
          edgeSpark(px-side*width*.33,py-width*.15,width*.22,roll-.50,ink,a*shine*.77);
          const far=(1-smooth(q/.22))*smooth(q/.045);
          edgeSpark(sx,sy,width*.35,-1.3,ink,a*far*.72);
        }
        const caught=pulse(q,.86,1.01,1.16);
        const cx=x+side*r*.105,cy=y;
        glassLight(cx,cy,r*.23,.49,hue,caught*.49);
        edgeSpark(cx,cy,r*.23,side*.09,ink,caught*.87);
        for(let j=0;j<3;j++){
          const u=clamp((q-.92)/.23),sx=cx+side*(4+j*4+u*r*.21),sy=cy-(j*5+u*r*.19);
          spark(sx,sy,1+j*.35,side*3,-5,hue,caught*(1-u)*.74,ink);
        }
      }
      // Real rarity gems accompany the staged samples, never the prize roll.
      for(let i=0;i<6;i++){
        const side=i%2===0?-1:1,[sx,sy]=sockets[side<0?1:2];
        const q=(t-236-i*86)/(655-i*17);
        if(q<=0||q>=1)continue;
        const u=smooth(q),a=pulse(q,0,.33,1);
        const px=mix(sx,x,u)+side*Math.sin(q*Math.PI)*r*.05;
        const py=mix(sy-r*.12,y,u)-Math.sin(q*Math.PI)*r*(.25+(i%3)*.10);
        const tier=samples[i%samples.length]?.tier;
        if(!tier)continue;
        halo(px,py,8,.78,scanInk[tier][0],a*.30);
        c.globalCompositeOperation='source-over';
        star(tier,px,py,(9+i%3*3)*(1-.45*u),q*.37*side,a*.95);
        c.globalCompositeOperation='lighter';
      }
    }
    function beamLeaf(x,y,r,angle,width,color,a){
      if(a<.018)return;
      c.save();c.translate(x,y);c.rotate(angle);
      const fade=c.createLinearGradient(0,0,r,0);
      fade.addColorStop(0,`rgba(${color},0)`);
      fade.addColorStop(.19,`rgba(${color},${a*.30})`);
      fade.addColorStop(.37,`rgba(${color},${a})`);
      fade.addColorStop(.78,`rgba(${color},${a*.15})`);
      fade.addColorStop(1,`rgba(${color},0)`);
      c.fillStyle=fade;c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(r*.52,-width,r,0);c.quadraticCurveTo(r*.48,width,0,0);c.fill();
      if(a>.10){
        const core=width*.21;
        c.fillStyle=fade;c.beginPath();c.moveTo(r*.095,0);c.lineTo(r*.44,-core);
        c.lineTo(r*.96,0);c.lineTo(r*.40,core);c.closePath();c.fill();
      }
      c.restore();
    }
    function edgeContrast(x,y,w,h,amount){
      if(amount<.015)return;
      const r=Math.max(w*.65,h*.52),g=c.createRadialGradient(x,y,r*.16,x,y,r);
      g.addColorStop(0,'rgba(6,21,39,0)');
      g.addColorStop(.52,`rgba(6,21,39,${amount*.30})`);
      g.addColorStop(1,`rgba(6,21,39,${amount})`);
      c.globalCompositeOperation='source-over';c.fillStyle=g;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='lighter';
    }
    function cavityLight(source,p,tier,amount,t){
      if(!source||amount<.012)return;
      const [x,y,w,h]=source,lip=w*.355,depth=h*.091;
      const breathe=.96+.04*Math.sin(t*.013);
      // Feather the light itself, never a hard path around a bright fill.
      // No white rim along the painted lip, even while the lid is bouncing.
      c.globalCompositeOperation='source-over';
      halo(x,y-depth*.29,lip*.98,depth*1.07/(lip*.98),flare[tier],amount*.90,true);
      halo(x,y-depth*.36,lip*.87,depth*.72/(lip*.87),p.rgb,amount*.78,true);
      halo(x,y-depth*.40,lip*.63,depth*.45/(lip*.63),p.ink,amount*.48*breathe,true);
      c.globalCompositeOperation='lighter';
      halo(x,y-depth*.36,lip*1.10,depth*1.34/(lip*1.10),p.rgb,amount*.16,true);
      for(const [i,hue] of rankLight[tier].pair.entries()){
        const side=i===0?-1:1;
        halo(x+side*lip*.44,y-depth*.34,lip*.44,depth*.69/(lip*.44),hue,
          amount*(tier==='prismatic'?.34:.24),true);
      }
    }
    function rayRoom(x,y,angle,w,h){
      const dx=Math.cos(angle),dy=Math.sin(angle);
      const inset=10,top=Math.min(34,h*.25),bottom=h-10;
      const ex=dx>0?(w-inset-x)/dx:dx<0?(inset-x)/dx:Infinity;
      const ey=dy>0?(bottom-y)/dy:dy<0?(top-y)/dy:Infinity;
      return Math.max(0,Math.min(ex,ey));
    }
    function spectralFold(x,y,angle,length,width,bow,hue,light){
      if(length<7||light<.028)return;
      c.save();c.translate(x,y);c.rotate(angle);
      const g=c.createLinearGradient(0,0,length,0);
      g.addColorStop(0,`rgba(${hue},0)`);
      g.addColorStop(.21,`rgba(${hue},${light*.39})`);
      g.addColorStop(.56,`rgba(${hue},${light*.84})`);
      g.addColorStop(.82,`rgba(${hue},${light*.44})`);
      g.addColorStop(1,`rgba(${hue},0)`);
      c.fillStyle=g;c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(length*.27,bow-width,length*.61,bow-width*1.35,length,0);
      c.bezierCurveTo(length*.66,bow+width*.73,length*.31,bow+width*.48,0,0);c.fill();
      c.beginPath();c.moveTo(length*.10,0);
      c.quadraticCurveTo(length*.50,bow-width*.32,length*.93,0);
      c.quadraticCurveTo(length*.55,bow-width*.02,length*.10,0);c.fill();
      c.restore();
    }
    function rankBloom(tier,age,w,h,s,x,y){
      if(age===null||age<17)return;
      const style=rankLight[tier], [start,peak,end]=style.beat;
      const flare=pulse(age,start,peak,end);
      const visible=smooth((age-start)/330);
      c.globalCompositeOperation='screen';
      const epic=tier==='epic';
      const separation=epic?smooth((age-95)/395):1;
      halo(x-s*.32*separation,y-s*.08,s*.83,.74,style.pair[0],flare*.48+visible*.22,true);
      halo(x+s*.29*separation,y-s*.22,s*.71,.71,style.pair[1],flare*.40+visible*.15,true);
      for(const [i,[heading,gain,depth,bow,hue]] of style.folds.entries()){
        const delay=i*(tier==='legendary'?48:tier==='epic'?72:38);
        const beat=pulse(age,start+delay,peak+delay,end+delay);
        const spread=smooth((age-start-delay)/360);
        const angled=heading+(bow||.05)*((1-spread)*.28);
        const room=rayRoom(x,y,angled,w,h)-7;
        spectralFold(x,y,angled,Math.min(room,s*gain*(.53+.47*spread)),s*depth,s*depth*bow,hue,
          (beat*(tier==='common'?.51:tier==='rare'?.61:.70)+spread*.19)*(epic?.22+.78*separation:1));
      }
      c.globalCompositeOperation='lighter';
    }
    function opalBloom(age,w,h,s,x,y){
      if(age===null||age<17)return;
      const charge=pulse(age,18,256,806), sweep=pulse(age,232,654,1504);
      const full=smooth((age-46)/366);
      // The broad opal wings carry the colour; the small central glint
      // just marks the beat. Rings and full-screen whiteout aren't needed.
      c.globalCompositeOperation='screen';
      halo(x-s*.44,y-s*.05,s*.75,.72,'23,210,255',charge*.64+sweep*.40,true);
      halo(x+s*.43,y-s*.19,s*.79,.79,'236,72,206',charge*.62+sweep*.40,true);
      halo(x+s*.28,y-s*.54,s*.61,.71,'255,161,109',sweep*.42,true);
      for(const [side,spread,bend,length,hue,start] of opalFan){
        const peel=smooth((age-start)/459);
        const first=pulse(age,start-45,start+160,start+650);
        const echo=pulse(age,start+290,start+585,start+1190);
        const intensity=first*.88+echo*.59+full*.24;
        const angle=-Math.PI*.50+side*(spread+bend*peel);
        const size=Math.min(s*length*(.38+.62*peel),rayRoom(x,y,angle,w,h)-7);
        if(size<7||intensity<.027)continue;
        const width=s*(.10+spread*.12);
        spectralFold(x,y,angle,size,width,side*width*.66,hue,intensity);
        const glint=pulse(age,start+178,start+318,start+566);
        if(glint>.02&&spread>.23){
          const q=.43+.42*smooth((age-start-178)/388);
          const gx=x+Math.cos(angle)*size*q,gy=y+Math.sin(angle)*size*q;
          halo(gx,gy,width*.85,.77,hue,glint*.48,true);
          edgeSpark(gx,gy,width*1.08,angle+.35,hue,glint*.86);
        }
      }
      edgeSpark(x,y,s*.49,-.22,'245,255,255',charge*.36);
      c.globalCompositeOperation='lighter';
    }
    function revealLight(t,age,tier,w,h,s,source,spot,x,y){
      const p=looks[tier],prism=tier==='prismatic',crown=tier==='legendary',epic=tier==='epic',rare=tier==='rare';
      const [sx,sy]=spot??source??[x,y+s*.29];
      const pre=age===null?smooth((t-p.unseal-28)/(prism?205:116))*(1-.19*smooth((t-p.kick-97)/202)):1-smooth(age/246);
      const flash=age===null?0:pulse(age,0,prism?114:71,prism?677:crown?518:epic?445:374);
      const carry=age===null?0:pulse(age,44,prism?268:crown?194:144,prism?830:crown?618:490);
      const steady=age===null?0:smooth(age/440),drift=age??0;
      const breath=.92+.08*Math.sin(drift*.00145+(crown?.16:.68));
      const surround=age===null?smooth((t-130)/154):1-smooth(age/550);
      edgeContrast(x,y+s*.04,w,h,surround*(prism?.275:crown?.25:epic?.22:.18));
      const originY=y+(paint.riseFrom??(sy-y));
      const rise=age===null?0:travel(age/p.arrival);
      const fx=age===null?sx:x,fy=age===null?sy:mix(originY,y,rise);
      const aperture=source&&spot&&age!==null?source.map((v,i)=>mix(v,spot[i],smooth(age/135))):spot??source;
      cavityLight(aperture,p,tier,pre*(.59+p.glow*.22)+flash*.17,t);
      if(age!==null)neonWake(age,tier,w,h,s,fx,fy,originY,y);
      halo(fx,fy,s*(.64+rise*(crown?.86:.71)),.74,flare[tier],flash*(.60+p.glow*.20),true);
      halo(fx,fy,s*.35,.74,p.ink,flash*.24);
      if(!prism)rankBloom(tier,age,w,h,s,fx,fy);
      if(prism){
        opalBloom(age,w,h,s,fx,fy);
      }else if(rare){
        for(const side of [-1,1])halo(fx+side*s*.53,fy-s*.18,s*.49,.67,p.rgb,carry*.33);
      }else if(epic){
        // Keep the first flash behind the relic, then open the two
        // coloured edges as the sprite visibly clears the mouth.
        const peel=smooth((age-105)/349);
        halo(fx+s*.43*peel,fy-s*.38*peel,s*.68,.66,'222,136,255',carry*.48);
        halo(fx-s*.40*peel,fy+s*.14*peel,s*.58,.64,'124,108,255',carry*.42);
      }else if(crown){
        halo(fx,fy-s*.48,s*.89,.84,'255,226,108',carry*.51);
        halo(fx,fy+s*.15,s*.41,.68,'255,253,232',flash*.79);
      }else {
        halo(fx,fy-s*.22,s*.65,.75,p.rgb,carry*.28);
      }
      if(!prism&&(steady||flash||carry)){
        const pan=drift*.00035;
        for(const [i,[angle,length,width]] of beams[tier].entries()){
          const sway=Math.sin(pan+i*.71)*.12;
          const weight=(i%2?.87:1),reach=.42+.58*smooth((drift+35)/190);
          const color=i%3===0?p.ink:p.rgb;
          const glow=weight*(steady*.11*breath+flash*.32+carry*(crown?.23:.19));
          const tx=mix(fx,x,steady),ty=mix(fy,y,steady),heading=angle+sway;
          const safe=Math.min(s*length*reach,rayRoom(tx,ty,heading,w,h));
          if(safe>6)beamLeaf(tx,ty,safe,heading,s*width,color,glow);
        }
      }
      c.globalCompositeOperation='lighter';
      return flash;
    }
    function neonWake(age,tier,w,h,s,x,y,from,to){
      const p=looks[tier],rank=quality.indexOf(tier),prism=rank===4;
      const room=(xx,yy)=>Math.max(0,Math.min(xx-4,w-xx-4,(yy-7)/.81,(h-yy-4)/.81));
      const gate=paint.restored?1:smooth(age/105);
      const surge=pulse(age,16,128+rank*26,420+rank*115);
      const hot=Math.min(room(x,y),s*(1.14+rank*.105));
      // A continuous vertical wake evaluated analytically even if a frame was
      // skipped. How it looks is independent of the recorder's sampling rate.
      if(age<p.arrival&&!paint.restored){
        for(let i=3;i>0;i--){
          const behind=mix(from,to,travel((age-i*(32+rank*5))/p.arrival));
          const stretch=clamp((behind-y)/24);
          halo(x,behind,Math.min(room(x,behind),s*(.37+(3-i)*.10)),.85,
            prism?spectrum[4-i]:flare[tier],gate*stretch*(.51-i*.095),true);
        }
      }
      c.globalCompositeOperation='source-over';
      halo(x,y,hot,.81,flare[tier],gate*.80+surge*.17,true);
      halo(x,y,hot*.73,.81,p.rgb,gate*(prism?.54:.67)+surge*.18,true);
      if(prism){
        for(const [i,hue] of spectrum.entries()){
          const angle=-Math.PI*.11+i*Math.PI*.42,dx=x+Math.cos(angle)*hot*.46,dy=y+Math.sin(angle)*hot*.32;
          halo(dx,dy,Math.min(room(dx,dy),hot*.66),.81,hue,gate*.35+surge*.20,true);
        }
      }
      c.globalCompositeOperation='lighter';
      halo(x,y,hot*.42,.77,p.ink,gate*(prism?.15:.21)+surge*.15);
    }
    function rewardLighting(t,age,tier,w,h,s,source,spot,x,y){
      const p=looks[tier];
      if(age===null||age<p.settle)return revealLight(t,age,tier,w,h,s,source,spot,x,y);
      // Keep the expensive ray/gradient layer still once it settles. Only
      // its gentle breath and the handful of gemstones move in the idle loop.
      const rw=canvas.width,rh=canvas.height;
      if(!paint.idleScene||paint.idleScene.width!==rw||paint.idleScene.height!==rh){
        const layer=document.createElement('canvas');layer.width=rw;layer.height=rh;
        const liveContext=c,light=layer.getContext('2d',{alpha:true});
        c=light;
        try{
          c.setTransform(rw/w,0,0,rh/h,0,0);c.globalCompositeOperation='lighter';
          revealLight(p.split+p.settle,p.settle,tier,w,h,s,source,spot,x,y);
        }finally{c=liveContext;}
        paint.idleScene=layer;
      }
      c.globalAlpha=.94+.06*Math.cos((age-p.settle)*.00235);
      c.drawImage(paint.idleScene,0,0,w,h);
      c.globalAlpha=1;
      return 0;
    }
    function opalLight(ax,ay,bx,by,hue,a,width){
      if(a<.018)return;
      const len=Math.hypot(bx-ax,by-ay);
      if(len<5)return;
      c.save();c.translate(ax,ay);c.rotate(Math.atan2(by-ay,bx-ax));
      const g=c.createLinearGradient(0,0,len,0);
      g.addColorStop(0,`rgba(${hue},0)`);
      g.addColorStop(.22,`rgba(${hue},${a*.43})`);
      g.addColorStop(.76,`rgba(${hue},${a})`);
      g.addColorStop(1,`rgba(${hue},${a*.24})`);
      c.fillStyle=g;c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(len*.42,-width,len,0);
      c.quadraticCurveTo(len*.36,width,0,0);c.fill();
      c.restore();
    }
    function opalArray(t,age,s,world,x,y,ex,ey,art,sockets){
      const o=looks.prismatic,positions=[];
      // A three-note lock: each real emitter catches its own cut crystal.
      // At the cut, the same pieces ease away into the reward arrangement.
      for(const optic of opalOptics){
        const {index,socket,at,lift,hue}=optic,[u,v]=art[index];
        const stay=smooth((t-at)/165);
        if(t<at)continue;
        const split=age??0,release=smooth((split-28)/(index===0?620:555));
        const lx=ex+optic.x*s,ly=Math.max(16,ey-s*lift);
        const bx=mix(mix(ex,lx,stay),x+u*s,release);
        const by=mix(mix(ey,ly,stay),y+v*s,release)+Math.sin(world+index*.8)*s*.035*release;
        const alpha=smooth((t-at)/85);
        const lock=smooth((t-at-27)/130)*(1-smooth((t-o.split+68)/148));
        const reflection=age===null?0:pulse(split,16,112+(index===0?58:0),330);
        if(sockets&&lock>.018){
          const [sx,sy]=sockets[socket],wide=s*(index===0?.12:.087);
          c.globalCompositeOperation='screen';
          halo(sx,sy,s*.26,.56,hue,lock*.76,true);
          opalLight(sx,sy,bx,by,hue,lock*.89,wide);
          opalLight(bx,by,ex,ey,hue,lock*.59,wide*.74);
          const packet=smooth((t-at-15)/152),hit=pulse(t,at+15,at+84,at+201);
          if(hit>.02){
            const px=mix(sx,bx,packet),py=mix(sy,by,packet);
            halo(px,py,s*.14,.90,hue,hit*.82,true);
            edgeSpark(px,py,s*.12,Math.atan2(by-sy,bx-sx),hue,hit*.60);
          }
          c.globalCompositeOperation='lighter';
        }
        // One optical recoil, not a second full-screen flash.
        halo(bx,by,s*.40,.65,hue,(lock*.58+reflection*.39)*alpha,true);
        positions[index]={bx,by,alpha,stay,release,hue,reflection};
      }
      const lockFocus=pulse(t,o.split-160,o.split-51,o.split+148);
      halo(ex,ey,s*.30,.57,'238,220,255',lockFocus*.67,true);
      return positions;
    }
    function displayReward(t,age,tier,w,h,r,source,spot,sockets){
      const p=looks[tier],[x,y]=awardPoint(w,h),s=Math.min(w*.329,h*.305,r*1.04);
      const [ex,ey]=source??[x,y+s*.29];
      const drift=age===null?0:Math.min(age,1e9);
      const flash=rewardLighting(t,age,tier,w,h,s,source,spot,x,y);
      const art=formations[tier],profile=trajectories[tier],prism=tier==='prismatic';
      const optical=prism?opalArray(t,age,s,drift/profile.linger,x,y,ex,ey,art,sockets):null;
      for(let i=0;i<art.length;i++){
        const [u,v]=art[i],optic=optical?.[i];
        const start=prism?(i<3?opalOptics.find(o=>o.index===i).at:p.split-34+(i-3)*34):p.kick-24+(tier==='epic'?Math.floor(i/2)*24:i*(tier==='legendary'?15:13));
        const shape=tier;
        if(t<start)continue;
        const q=clamp((t-start)/(p.split-start+161+(tier==='epic'?Math.floor(i/2)*31:i*18))), launched=1-(1-q)**(tier==='rare'?2.74:2.16);
        const hang=smooth((q-.73)/.27),world=drift/profile.linger;
        const dir=u<0?-1:1,k=noise(i,9);
        const step=Math.sin(q*Math.PI),nudge=Math.sin(world*.84+i*1.35)*hang;
        const sweep=dir*step*s*profile.curl;
        const bx=optic?.bx??(mix(ex+u*s*.12,x+u*s,launched)+sweep+nudge*s*.034);
        const by=optic?.by??(mix(ey,y+v*s,launched)-step*s*(profile.lift+i%3*.037)+Math.sin(world+i*.74)*s*profile.drift*hang);
        const glint=(.5+.5*Math.sin(world*.86+i*1.73))**7;
        const alpha=(optic?.alpha??smooth(q/.23))*(.83+glint*.17);
        const size=({common:19,rare:23,epic:27,legendary:28,prismatic:30}[tier])
          *(1-k*.23)*(optic?(.43+.48*optic.stay+.09*optic.release):(.35+.65*launched))*(1+.06*nudge);
        const tilt=tier==='rare'?dir*(.53-.61*launched)+nudge*.11:
          tier==='epic'?dir*(.64*(1-launched)+.11)+nudge*.20:dir*(.16+.15*q)+nudge*.09;
        const img=sprites.get(shape),hh=size*(img?.naturalWidth?img.naturalHeight/img.naturalWidth:1);
        const cos=Math.abs(Math.cos(tilt)),sin=Math.abs(Math.sin(tilt));
        const sx=(size*cos+hh*sin)*.5+4,sy=(size*sin+hh*cos)*.5+4;
        const px=Math.max(sx,Math.min(w-sx,bx));
        const py=Math.max(ornamentLimit(px,Math.max(sx,sy),h),Math.min(h-sy,h*.78,by));
        const hue=optic?.hue??(prism?spectrum[i%5]:p.rgb);
        halo(px,py,size*.73,.89,hue,alpha*(.37+glint*.30+flash*.17));
        if(tier==='rare'){
          edgeSpark(px-dir*size*.43,py+size*.28,size*.56,-dir*.80,p.ink,alpha*(1-hang)*.80);
        }else if(prism){
          const latch=age===null?0:pulse(age,148+i*48,300+i*54,660+i*67);
          edgeSpark(px,py,size*(.50+latch*.38),i%2?-.72:.24,hue,Math.max(glint*.85,latch)*alpha);
          if(latch>.14)halo(px,py,size*1.02,.87,hue,latch*.46,true);
        }else if(tier==='legendary'){
          edgeSpark(px,py,size*.50,-.45,p.ink,glint*alpha*.85);
        }
        // Painted core retains its outline; only the halo behind it is additive.
        c.globalCompositeOperation='source-over';star(shape,px,py,size,tilt,alpha);
        c.globalCompositeOperation='lighter';
      }
    }
    function draw(now){
      frame=0;
      if(!paint||!appliance.isConnected||document.hidden||reduce.matches){paint=null;c.clearRect(0,0,canvas.width,canvas.height);return;}
      const {mode,tier,tap,since,flashAt,restored}=paint,t=now-since;
      if(mode==='opening'&&appliance.dataset.phase==='collect')return; // CSS fades the last light frame.
      if(mode==='opening'&&restored&&appliance.dataset.phase!=='reveal'){clearLight();return;}
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h){paint=null;return;}
      const d=Math.min(devicePixelRatio||1,1.55),px=Math.round(w*d),py=Math.round(h*d);
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;dock=null;}
      dock ||= fit();
      c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
      const [x,floor]=dock?.landing??[w*.5,h*.735];
      const sockets=dock?.sockets??[[x,floor],[x-w*.25,floor],[x+w*.25,floor]];
      const r=Math.min((dock?.dw??w*.79)*.50,h*.40), cradle=floor-Math.min(w*.16,h*.18);
      const power=looks[tier];
      let end=0;
      if(mode==='synth'){
        end=chargeMs+190;
        const hot=pulse(t,42,390,1290), depth=lift(),
          scan=smooth((t-460)/670), beam=pulse(t,298,575,1240),hit=t-contactMs;
        const yBuild=cradle-depth, showX=r*(.66+.11*scan), edgeY=yBuild+r*(.26-.81*scan);
        // Keep the scanner's manufactured contour; its little sockets answer
        // the coloured material moving along each lane.
        for(let j=0;j<sockets.length;j++){
          const [sx,sy]=sockets[j], side=j===0?0:j===1?-1:1;
          const ready=pulse(t,50+j*110,240+j*115,1230);
          halo(sx,sy,r*.162,.52,neutral,ready*.59);
          halo(sx,sy-1,r*.057,.64,white,ready*.98);
          const power=beam*(j===0?.34:.88);
          trace(sx,sy-1,x+side*showX,edgeY,power);
          if(side){
            bracket(x+side*showX,edgeY,-side,1,7,beam*.88);
            halo(x+side*showX,edgeY,8,.64,neutral,beam*.56);
            for(let i=0;i<3;i++){
              const q=((t-i*131-j*70)%490)/490;
              if(q<0)continue;
              const a=power*Math.sin(q*Math.PI)*.74;
              c.fillStyle=`rgba(198,248,255,${a})`;
              c.fillRect(mix(sx,x+side*showX,q)-1,mix(sy,edgeY,q),2,3);
            }
          }
        }
        for(const [i,sample] of paint.samples.entries()){
          const {side,start,span}=scanFlights[i],point=(dock?.front??[])[i%3];
          const response=pulse(t,start+span*.43,start+span*.75,start+span+210);
          const [hue,ink]=scanInk[sample.tier];
          const [sx,sy]=sockets[side<0?1:2];
          halo(sx,sy,r*.16,.60,hue,response*.73);
          if(point){
            halo(...point,r*.13,.67,hue,response*.79);
            halo(...point,r*.051,.58,ink,response*.78);
          }
        }
        // Painted lips of the animated lid and base, in canvas CSS coordinates.
        const view=canvas.getBoundingClientRect(),lid=cap.getBoundingClientRect(),bin=base.getBoundingClientRect();
        if(view.height && view.width){
          const gapX=(bin.left+bin.width*.5-view.left)*w/view.width;
          const gapY=((lid.top+lid.height*.633+bin.top+bin.height*.68)*.5-view.top)*h/view.height;
          flySamples(t,gapX,gapY,r,sockets,w,paint.samples);
          glassLight(gapX,gapY,r*.78,.69,neutral,pulse(t,420,751,1210)*.62);
        }
        glassLight(x,floor,r*.78,.25,neutral,hot*.43);
        // A single short registration glow, not a fully white duplicate.
        halo(x,edgeY,r*.72,.16,neutral,beam*.31);
        if(hit>0){
          const q=smooth(hit/460),fade=pulse(hit,0,66,436);
          padImpulse(hit,x,floor,r,sockets,1);
          for(const side of [-1,1])halo(x+side*r*(.31+.25*q),floor+q*7,r*.31,.31,neutral,fade*.34);
          for(let i=0;i<8;i++){
            const age=hit-i*11;if(age<0||age>390)continue;
            const u=1-(1-age/390)**2,side=i%2?1:-1,k=noise(i,14);
            const sx=x+side*r*(.28+u*(.42+.47*k));
            spark(sx,floor-r*(.028+Math.sin(u*2.7)*(.055+k*.16)),
              1+k*1.65,side*(3+k*8),-2,neutral,(1-u)*.91,white);
          }
          for(let j=0;j<sockets.length;j++){
            const [sx,sy]=sockets[j];
            halo(sx,sy,r*.166,.60,neutral,fade*.85);
            const px=mix(x,sx,q), py=mix(floor,sy,q);
            trace(mix(x,sx,q*.22),mix(floor,sy,q*.22),px,py,fade*.72);
          }
        }
      } else if(mode==='tap'){
        end=500;
        const q=1-(1-clamp(t/500))**2.5,a=pulse(t,0,tap===1?66:92,482),dy=-r*(.15+.43*q);
        for(let i=0;i<4+tap*3;i++){
          const side=i%2?1:-1,dx=side*r*(.29+q*(.24+noise(i,6)*.41));
          spark(x+dx,cradle+dy+Math.sin(i*2.9)*r*.16,1.25+noise(i,1)*1.58,dx*.14,-6,neutral,a*.94,white);
        }
        for(const [j,[sx,sy]] of sockets.entries()){
          const wave=pulse(t,j*24,75+j*40,401+j*25);
          halo(sx,sy,r*(tap===1?.15:.21),.55,neutral,wave*.81);
        }
        padImpulse(t-(tap===1?69:77),x,floor,r,sockets,tap===1?.47:.74);
      } else if(mode==='opening'){
        const firstAnchor=!emitter&&!restored&&t>=power.kick-24;
        if(firstAnchor)emitter=cavity();
        const age=flashAt===null?null:Math.max(0,now-flashAt);
        // Only the opal emitters follow the lowering tray during the lock.
        // At release, freeze exactly where the launch met the physical mouth.
        const anchor=tier==='prismatic'&&emitter&&!restored?(age===null?(firstAnchor?emitter:cavity()):paint.spot??emitter):emitter;
        displayReward(t,age,tier,w,h,r,anchor,paint.spot,sockets);
        if(age!==null)padImpulse(age-power.land,x,floor,r,sockets,tier==='prismatic'?.87:.67);
        if(tier==='prismatic'){
          for(const [i,[sx,sy]] of (dock?.front??[]).entries()){
            const at=power.split+136+i*76;
            halo(sx,sy,r*.08,.42,spectrum[i*2],pulse(t,at-36,at+29,at+361)*.83);
          }
        }
        c.globalCompositeOperation='source-over';
        frame=requestAnimationFrame(draw);
        return;
      }
      c.globalCompositeOperation='source-over';
      if(t<end)frame=requestAnimationFrame(draw);else {c.clearRect(0,0,w,h);paint=null;}
    }
    function clearLight(){
      if(frame)cancelAnimationFrame(frame);
      frame=0;paint=null;emitter=null;
      c?.clearRect(0,0,canvas.width,canvas.height);
    }
    function stop(){
      for(const a of live.values())a.cancel();live.clear();
      clearLight();
      delete appliance.dataset.liveSynthesis;delete appliance.dataset.liveReward;delete appliance.dataset.idleReward;
    }
    function restore(taps,still){
      stop();appliance.dataset.liveSynthesis='';
      shell.style.opacity='1';imprint.style.opacity='0';
      capsule.style.transform=still?pose(0):poseFor(taps);
      cap.style.transform=hing(0);
    }
    function prepare(){
      preload();
      if(!reduce.matches&&!nextSamples)nextSamples=sampleCatalog();
    }
    function synthesize(){
      prepare();restore(0,false);const at=time();lit('synth','common',0,at);
      if(paint)paint.samples=nextSamples??[];
      nextSamples=null;
      const run=(node,frames,duration,easing)=>play(node,frames,duration,easing,at);
      const high=lift(), hang=pose(-high),step=ms=>ms/chargeMs;
      run(platform,[{filter:'brightness(1)',transform:'none'},{filter:'brightness(1.11)',transform:'none',offset:.21},
        {filter:'brightness(1.035)',transform:'none',offset:step(contactMs-40),easing:'ease-in'},
        {filter:'brightness(1.19)',transform:'translateY(3px) scale(1.018,.958)',offset:step(contactMs),easing:ease},
        {filter:'brightness(1.085)',transform:'translateY(-1px) scale(.997,1.011)',offset:step(contactMs+88),easing:'ease-in-out'},
        {filter:'brightness(1.025)',transform:'translateY(1px) scale(1.004,.984)',offset:step(contactMs+228)},
        {filter:'brightness(1)',transform:'none'}],chargeMs,'linear');
      run(capsule,[
        {transform:hang,offset:0},
        {transform:hang,offset:step(lockMs),easing:'cubic-bezier(.28,.65,.36,1)'},
        {transform:pose(-high-6,-1,0,0,1.013),offset:step(1230),easing:'cubic-bezier(.64,.06,.94,.75)'},
        {transform:pose(4,3,0,0,1.082,.906),offset:step(contactMs),easing:ease},
        {transform:pose(-10,-2,1,-1,.992,1.046),offset:step(1554),easing:'cubic-bezier(.57,.05,.80,.62)'},
        {transform:pose(2,1,0,0,1.033,.965),offset:step(1689),easing:ease},
        {transform:pose(-2,0,0,0,1.006,1.009),offset:step(1762),easing:'ease-in-out'},
        {transform:pose(0)}
      ],chargeMs,'linear');
      // Both molded pieces are revealed from bottom upward. The lid then
      // physically drops those last few pixels onto the already assembled tray.
      run(base,[{opacity:0,clipPath:'inset(100% 0 0 0)',offset:0},
        {opacity:0,clipPath:'inset(100% 0 0 0)',offset:step(435)},
        {opacity:1,clipPath:'inset(75% 0 0 0)',offset:step(571)},
        {opacity:1,clipPath:'inset(42% 0 0 0)',offset:step(760)},
        {opacity:1,clipPath:'inset(0% 0 0 0)',offset:step(806)},{opacity:1,clipPath:'inset(0% 0 0 0)'}],chargeMs,'linear');
      run(cap,[{opacity:0,clipPath:'inset(100% 0 0 0)',transform:hing(-6,-19),offset:0},
        {opacity:0,clipPath:'inset(69% 0 0 0)',transform:hing(-6,-19),offset:step(695)},
        {opacity:1,clipPath:'inset(38% 0 0 0)',transform:hing(-6,-19),offset:step(841)},
        {opacity:1,clipPath:'inset(0% 0 0 0)',transform:hing(-6,-19),offset:step(973),easing:ease},
        {opacity:1,clipPath:'inset(0% 0 0 0)',transform:hing(0),offset:step(lockMs)},
        {opacity:1,clipPath:'inset(0% 0 0 0)',transform:hing(0)}],chargeMs,'linear');
      run(imprint,[{opacity:0,clipPath:'inset(88% 0 8% 0)',offset:0},
        {opacity:0,clipPath:'inset(88% 0 8% 0)',offset:step(425)},
        {opacity:.67,clipPath:'inset(80% 0 16% 0)',offset:step(505)},
        {opacity:.57,clipPath:'inset(21% 0 76% 0)',offset:step(972)},
        {opacity:0,clipPath:'inset(11% 0 84% 0)',offset:step(1100)},{opacity:0}],chargeMs,'linear');
      run(shadow,[{opacity:.08,scale:'.55',offset:0},{opacity:.19,scale:'.72',offset:step(lockMs)},
        {opacity:.94,scale:'1.045',offset:step(contactMs)},{opacity:.50,scale:'.84',offset:step(1554)},
        {opacity:.78,scale:'.99',offset:step(1689)},{opacity:.65,scale:'.92'}],chargeMs,'linear');
      return at;
    }
    function tap(n,still,tier='common'){
      if(still){restore(Math.min(n,2),true);return;}
      const s=getComputedStyle(capsule).transform, dir=n===1?-1:1;
      if(n===3){
        const at=time();
        from(shell,{transform:'none'},145,ease);
        const power=looks[tier],h=flightHeight(tier);
        const swing={common:3,rare:4,epic:6,legendary:7,prismatic:8}[tier];
        play(capsule,[{transform:s,offset:0,easing:'ease-in'},
          {transform:pose(4,4,0,0,1.073,.904),offset:.17,easing:'cubic-bezier(.16,.76,.31,1)'},
          {transform:pose(-Math.max(11,h*1.04),-3,-swing,-swing*.22,1.084,1.111),offset:.57,easing:'ease-in-out'},
          {transform:pose(-h*.91,1,swing*.39,swing*.13,1.118),offset:.81,easing:ease},
          {transform:pose(-h,0,0,0,1.126),offset:1}],power.wind,'linear',at);
        from(cap,{transform:hing(0)},power.wind);
        play(shadow,[{opacity:.67,scale:'.94'},{opacity:.93,scale:'1.05',offset:.17},
          {opacity:.28,scale:'.70',offset:.57},{opacity:.37,scale:'.75'}],power.wind,'linear',at);
        clearLight();return at;
      }
      const heavy=n===2,tempo=heavy?454:405;
      play(capsule,[{transform:s,offset:0,easing:'ease-in'},
        {transform:pose(2,3,dir*3,dir,heavy?1.077:1.058,heavy?.907:.932),offset:.17,easing:ease},
        {transform:pose(heavy?-15:-8,-2,-dir*(heavy?7:4),-dir*2,1.027,heavy?1.079:1.052),offset:.47,easing:'cubic-bezier(.62,.10,.95,.62)'},
        {transform:pose(1,1,dir*2,0,1.028,.973),offset:.76,easing:ease},
        {transform:poseFor(n)}],tempo,'linear');
      from(cap,{transform:hing(0)},365);
      play(platform,[{transform:'none',offset:0,easing:'ease-in'},
        {transform:`translateY(${heavy?2.3:1.2}px) scale(${heavy?1.011:1.005},${heavy?.971:.983})`,offset:.17,easing:ease},
        {transform:'translateY(-.6px) scale(1,1.006)',offset:.48,easing:'ease-in-out'},
        {transform:'none'}],tempo,'linear');
      play(shadow,[{opacity:.64,scale:'.92'},{opacity:.83,scale:'1.01',offset:.17},
        {opacity:heavy?.38:.54,scale:heavy?'.83':'.88',offset:.47},{opacity:.75,scale:'.98',offset:.76},{opacity:.65,scale:'.92'}],tempo,'linear');
      lit('tap','common',n);
    }
    function open(tier,still){
      if(still){stop();return time();}
      const at=time(),run=(node,frames,duration,easing)=>play(node,frames,duration,easing,at);
      const top=getComputedStyle(cap).transform,body=getComputedStyle(capsule).transform;
      const power=looks[tier],prism=tier==='prismatic',y=compact()?9:13,duration=power.split+(prism?600:430),h=flightHeight(tier);
      const unseal=power.unseal/duration,kick=power.kick/duration,openAt=(power.kick+(prism?81:37))/duration,showAt=power.split/duration,settleAt=(power.split+power.land)/duration;
      const prismHold=prism?[{transform:hing(-20,-y*.36),opacity:1,offset:176/duration,easing:'cubic-bezier(.58,.05,.32,1)'}]:[];
      const cradleTurn=prism?[{transform:pose(-h-1,2,-6,-2,1.135,1.086),offset:174/duration,easing:ease}]:[];
      const separation=prism?(compact()?8:13):0;
      const suspended=prism?[{transform:hing(-80,-y-5-separation),opacity:1,offset:522/duration,easing:'ease-in-out'}]:[];
      const yielding=prism?[{transform:pose(-h+separation,1,0,0,1.134,1.10),offset:522/duration,easing:'ease-in-out'}]:[];
      // The opal lid pauses at a visible crack, then opens fully while
      // the body counter-turns and hangs before yielding to the platform.
      run(cap,[{transform:top,opacity:1,offset:0},
        {transform:top,opacity:1,offset:24/duration,easing:'ease-out'},
        {transform:hing(-6,-1),opacity:1,offset:unseal,easing:'cubic-bezier(.14,.70,.2,1)'},
        ...prismHold,
        {transform:hing(-power.tilt,-y-(prism?10:5)),opacity:1,offset:kick,easing:'cubic-bezier(.15,.55,.24,1)'},
        {transform:hing(-power.tilt+9,-y-3,-14),opacity:1,offset:openAt,easing:'ease-in-out'},
        ...suspended,
        {transform:hing(-power.tilt+4,-y-4-separation,-15),opacity:1,offset:(power.split-68)/duration,easing:'ease-out'},
        {transform:hing(-power.tilt+6,-y-3-separation,-14),opacity:1,offset:showAt,easing:'ease-out'},
        {transform:hing(-43,-y,-12),opacity:1}],duration,'linear');
      run(capsule,[{transform:body,offset:0,easing:ease},
        ...cradleTurn,
        {transform:pose(-h+5,prism?2:6,prism?6:0,prism?2:0,1.149,1.003),offset:kick,easing:ease},
        {transform:pose(-h-6,-1,0,0,1.146,1.127),offset:openAt,easing:'ease-in-out'},
        ...yielding,
        {transform:pose(-h+2+separation,1,0,0,1.134,1.10),offset:showAt,easing:'cubic-bezier(.58,.04,.94,.68)'},
        {transform:pose(4,2,0,0,1.067,.928),offset:settleAt,easing:ease},
        {transform:pose(-3,-1,0,0,1.012,1.026),offset:.88,easing:'ease-in-out'},
        {transform:pose(0)}],duration,'linear');
      run(shadow,[{opacity:.37,scale:'.75'},{opacity:.28,scale:'.70',offset:openAt},
        {opacity:.36,scale:'.74',offset:showAt},{opacity:.88,scale:'1.035',offset:settleAt},
        {opacity:.66,scale:'.93'}],duration,'linear');
      run(platform,[{transform:'none',filter:'brightness(1)',offset:0},
        {transform:'none',filter:'brightness(1)',offset:settleAt-.035,easing:'ease-in'},
        {transform:'translateY(2.4px) scale(1.013,.968)',filter:'brightness(1.115)',offset:settleAt,easing:ease},
        {transform:'translateY(-.6px) scale(1,1.009)',filter:'brightness(1.02)',offset:.9,easing:'ease-in-out'},
        {transform:'none',filter:'brightness(1)'}],duration,'linear');
      lit('opening',tier,0,at);
      return at;
    }
    function present(tier){
      appliance.style.setProperty('--relic-arrival',`${looks[tier].arrival}ms`);
      award=null;ornamentGuard=null;
      const [,y]=awardPoint(canvas.clientWidth,canvas.clientHeight),spot=cavity(),riseFrom=Math.round(spot[1]-y);
      appliance.style.setProperty('--relic-source-y',`${riseFrom}px`);
      appliance.dataset.liveReward='';appliance.dataset.idleReward='';
      if(paint?.mode==='opening'){
        const at=time();
        for(const a of prizeTile.getAnimations())if(a.animationName==='wardrobeAxialLift'||a.animationName==='wardrobeRelicFloat')a.startTime=at;
        paint.spot=spot;paint.riseFrom=riseFrom;paint.flashAt=at;
      }else idleReward(tier);
    }
    function idleReward(tier){
      if(reduce.matches||document.hidden||!looks[tier]||!appliance.clientWidth)return;
      preload();lit('opening',tier);
      if(!paint)return;
      const age=looks[tier].settle+200;
      paint.restored=true;paint.since-=age;paint.flashAt=time()-age;
      appliance.dataset.idleReward='';
    }
    function resumeReward(){
      if(document.hidden||reduce.matches){clearLight();return;}
      if(appliance.dataset.phase==='reveal'&&paint?.flashAt==null)idleReward(appliance.dataset.rarity);
    }
    document.addEventListener('visibilitychange',resumeReward);
    reduce.addEventListener('change',resumeReward);
    return {preload:prepare,synthesize,restore,tap,open,present,idleReward,stop,destroy(){
      stop();resize.disconnect();
      document.removeEventListener('visibilitychange',resumeReward);
      reduce.removeEventListener('change',resumeReward);
    }};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,chargeMs,scanMs,lockMs,contactMs,motes});
})();
