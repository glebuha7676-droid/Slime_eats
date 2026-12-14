/* Sprite-only wearables. Pose coordinates are measured on the native r=172 avatar. */
(() => {
  'use strict';
  const base='assets/ui/wardrobe/reactive/', refs=new Map(), readyById=new Map(), poses=new WeakMap();
  const approvedA=window.SlimeApprovedWearablesA, approvedB=window.SlimeApprovedWearablesB;
  const approvedFiles={...approvedA?.files,...approvedB?.files};
  const ids=new Set(['catFace','emojiFace','sigmaFace','robloxFace','animeFace','ledMask','buttonEyes','pixelHearts','catHeadphones','flowerCrown',...Object.keys(approvedFiles)]);
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const halfWidth=172, originX=380, originY=416;
  const rig=window.SlimeFaceRig;
  const files={
    ...approvedFiles,
    catFace:['cat-ear','cat-nose','cat-whiskers'],
    sigmaFace:['sigma-left','sigma-right','sigma-mouth','sigma-chin'],
    ledMask:['led-base','led-neutral','led-blink','led-happy','led-surprised','led-hurt','led-power'],
    catHeadphones:window.SlimeHeadphonesFit?.files??['headphones-band','headphones-ear','headphones-cup','headphones-mic'],
    flowerCrown:['flower-crown-front','flower-crown-back'],
    buttonEyes:['button-eye'],
    pixelHearts:['heart-full','heart-empty'],
    prismGlasses:['spectrum']
  };

  function load(name) {
    if(refs.has(name))return refs.get(name);
    const image=new Image(), ref={image,ready:false};image.decoding='async';refs.set(name,ref);
    ref.decode=new Promise(resolve=>{
      image.onload=()=>{ref.ready=true;resolve(true);};
      image.onerror=()=>resolve(false);
      image.src=window.SlimeGameAssets.versionedAsset(base+name+'.webp');
    });
    return ref;
  }
  function whenReady(id) {
    if(rig?.owned(id))return rig.preload(id);
    if(id==='pixel')return window.SlimeAuraWearable?.whenReady();
    if(!files[id])return;
    if(!readyById.has(id))readyById.set(id,Promise.all(files[id].map(name=>load(name).decode)));
    return readyById.get(id);
  }
  const has=name=>refs.get(name)?.ready===true;
  function sprite(ctx,name,x,y,width,opts={}) {
    const ref=refs.get(name);
    const opacity=opts.opacity??1;
    if(!ref?.ready||opacity<.004||width<=0)return;
    const h=(opts.height??width*ref.image.naturalHeight/ref.image.naturalWidth)*(opts.scaleY??1);
    ctx.save();ctx.globalAlpha*=opacity;ctx.translate(x,y);
    if(opts.angle)ctx.rotate(opts.angle);
    if(opts.mirror)ctx.scale(-1,1);
    if(opts.pixel)ctx.imageSmoothingEnabled=false;
    if(opts.hue)ctx.filter=`hue-rotate(${opts.hue}deg)`;
    ctx.drawImage(ref.image,-width/2,-h/2,width,h);ctx.restore();
  }
  const fitSprite=(ctx,name,r,x,y,w,opts)=>sprite(ctx,name,(x-originX)*r/halfWidth,(y-originY)*r/halfWidth,w*r/halfWidth,opts);
  function faceSprite(ctx,name,o,x,y,w,opts={}) {
    const f=o.cuteV2?1:.82;
    fitSprite(ctx,name,o.radius,originX+(x-originX)*f,originY+(y-originY)*f-(o.cuteV2?0:24),w*f,opts);
  }

  const catFit={
    classic:[[284,303,92,5],[476,302,92,-5]],
    fireUltra:[[281,299,92,2],[479,298,92,-2]],
    frostUltra:[[286,305,92,6],[474,304,92,-6]],
    electricUltra:[[296,317,91,5],[464,316,91,-5]]
  };
  function drawBehind(ctx,id,o) {
    const {radius,bodyVariant,tipX=0}=o;
    if(id==='pixel'&&o.accessoryAuraEvent){
      window.SlimeAuraWearable?.drawBehind(ctx,o);
      return;
    }
    if(approvedFiles[id]){
      whenReady(id);
      approvedA?.drawBehind?.(ctx,id,o,{fitSprite,faceSprite,has,motion});
      approvedB?.drawBehind?.(ctx,id,o,{fitSprite,faceSprite,has,motion});
      return;
    }
    if(id==='catHeadphones') {
      whenReady(id);
      window.SlimeHeadphonesFit?.drawRear(ctx,o,{fitSprite,has,motion});
      return;
    }
    if(id==='flowerCrown'){
      whenReady(id);
      window.SlimeFlowerCrownFit?.drawBehind(ctx,o,{fitSprite,has,motion});
      return;
    }
    if(id!=='catFace')return;
    whenReady(id);
    // Head renders over the base of each mirrored ear. A gentle inset keeps the lower edge buried.
    const pair=window.SlimeWearableFormFit?.get(bodyVariant)?.catEars||catFit[bodyVariant]||catFit.classic, sway=Math.max(-7,Math.min(7,tipX*172/radius*.23));
    pair.forEach(([x,y,w,angle],i)=>fitSprite(ctx,'cat-ear',radius,x+sway,y,w,{angle:angle*Math.PI/180,mirror:i===1}));
  }

  const quick=new Set(['hurt','impact']);
  const joy=new Set(['joy','petting','savoring','pleased']);
  function poseKey(id,o) {
    const e=o.emotion;
    if(id==='sigmaFace')return 'signature';
    if(id==='ledMask') {
      return quick.has(e)?'hurt':e==='power'?'power':
        e==='hungry'||e==='surprised'?'surprised':joy.has(e)||e==='chewing'?'happy':'neutral';
    }
    return '';
  }
  function available(id,key) {
    if(id==='sigmaFace')return ['sigma-left','sigma-right','sigma-mouth'].every(has);
    return id==='ledMask'?has('led-base')&&has('led-'+key):id==='buttonEyes'?has('button-eye'):approvedFiles[id]?approvedFiles[id].every(has):true;
  }

  function pose(ctx,id,o) {
    if(!ids.has(id))return null;
    whenReady(id);
    if(rig?.owned(id))return rig.pose(ctx,id,o);
    if(id==='sigmaFace')return {nativeEyes:0,nativeMouth:0};
    const next=poseKey(id,o);
    if(!available(id,next))return null;
    if(id!=='ledMask')return {
      nativeEyes:id==='buttonEyes'||approvedB?.coversEyes?.(id)?0:1,
      nativeMouth:has('legacy-makeup-lip')&&approvedA?.nativeMouth?.(id,o)===false?0:1
    };
    const t=o.timestamp;
    let timeline=poses.get(ctx);
    if(!timeline||timeline.id!==id||t<timeline.last||t-timeline.last>420) {
      timeline={id,current:next,previous:next,since:t,last:t};
      poses.set(ctx,timeline);
    } else if(timeline.current!==next) {
      timeline.previous=timeline.current;timeline.current=next;timeline.since=t;
    }
    timeline.last=t;
    const fast=quick.has(o.emotion);
    const duration=fast?64:112;
    const elapsed=Math.max(0,t-timeline.since);
    const phase=motion?.matches||timeline.previous===next?1:fast?mix(.8,1,ease(elapsed/duration)):ease(elapsed/duration);
    return {current:next,previous:timeline.previous,phase,elapsed,nativeEyes:0,nativeMouth:1};
  }

  function drawSigma(ctx,o) {
    const hue=o.bodyVariant==='fireUltra'?-115:o.bodyVariant==='frostUltra'?57:o.bodyVariant==='electricUltra'?-65:0;
    const e=rig?.semantic(o.emotion),blink=o.blink||o.eyeClosure>.72;
    const poke=e==='poke'||e==='annoyed'||e==='scold',chew=e==='chew'||e==='scold';
    const squeeze=blink?.14:poke?1.12:1;
    const y=poke?-4:0;
    faceSprite(ctx,'sigma-left',o,326,411+y,97,{hue,scaleY:squeeze});
    faceSprite(ctx,'sigma-right',o,434,399+y,98,{hue,scaleY:squeeze});
    const pulse=chew&&!motion?.matches?(1-Math.cos((o.emotionTime||o.timestamp)/43))*.5:0;
    faceSprite(ctx,'sigma-mouth',o,385,478,54,{scaleY:1+pulse*.78});
  }

  const lensPoints=[[63,102],[70,86],[86,66],[113,43],[132,40],[189,40],[208,47],[231,70],
    [245,89],[249,102],[246,116],[232,134],[210,157],[195,167],[130,167],[114,161],[94,145],[73,125],[64,113]];
  const lensPaths=[false,true].map(mirror=>{
    if(typeof Path2D==='undefined')return null;
    const p=new Path2D();
    lensPoints.forEach(([x,y],i)=>p[i?'lineTo':'moveTo'](mirror?576-x:x,y));p.closePath();return p;
  });
  function drawPrism(ctx,o,fit) {
    if(motion?.matches||!has('spectrum')||!fit||!lensPaths[0])return;
    const elapsed=((o.timestamp%5650)+5650)%5650;
    if(elapsed<740||elapsed>1905)return;
    const f=o.cuteV2?1:.82, s=o.radius*fit.width*f/576;
    const y=o.radius*(fit.targetY-(o.cuteV2?0:.15));
    ctx.save();ctx.translate(-fit.anchorX*s,y-fit.anchorY*s);ctx.scale(s,s);
    for(let i=0;i<2;i++){
      const local=(elapsed-740-i*180)/985;
      if(local<=0||local>=1)continue;
      const path=lensPaths[i], t=ease(local);
      ctx.save();ctx.clip(path);
      sprite(ctx,'spectrum',mix(38,270,t)+i*267,104,144,
        {opacity:Math.sin(Math.PI*local)**1.43*.76});
      ctx.restore();
    }
    ctx.restore();
  }

  const headHeight={fireUltra:1.39,frostUltra:1.10,electricUltra:1.10,infinity:1.10,
    technoUltra:1.18,psionicsUltra:1.18,sporesUltra:1.22,anomalyAbsolute:1.20};
  function drawBodyFront(ctx,id,o) {
    if(id==='catHeadphones'){
      window.SlimeHeadphonesFit?.drawFront(ctx,o,{fitSprite,has,motion});
      return;
    }
    if(id==='flowerCrown'){
      window.SlimeFlowerCrownFit?.drawFront(ctx,o,{fitSprite,has,motion});
      return;
    }
    if(id==='pixel'&&o.accessoryAuraEvent){
      window.SlimeAuraWearable?.drawBodyFront(ctx,o);
      return;
    }
    if(approvedFiles[id]){
      approvedA?.drawBodyFront?.(ctx,id,o,{fitSprite,faceSprite,has,motion});
      approvedB?.drawFront?.(ctx,id,o,{fitSprite,faceSprite,has,motion});
      return;
    }
    if(id==='sigmaFace') {
      whenReady(id);
      ctx.save();ctx.globalCompositeOperation='soft-light';
      fitSprite(ctx,'sigma-chin',o.radius,380,511,164,{opacity:.87});
      ctx.restore();
      return;
    }
    if(id!=='pixelHearts')return;
    whenReady(id);
    if(!has('heart-full')||!has('heart-empty'))return;
    const r=o.radius, vitals=o.accessoryVitals, max=vitals?.max>0?vitals.max:100;
    const fraction=Number.isFinite(vitals?.value)?clamp(vitals.value/max):1;
    const event=vitals?.event;
    const elapsed=o.timestamp-event?.at;
    const animated=!motion?.matches&&Number.isFinite(elapsed)&&elapsed>=0&&elapsed<525;
    const before=animated?clamp((vitals.value-event.delta)/max):fraction;
    const restore=animated&&event.kind==='recover'&&event.delta>0;
    const loss=animated&&event.delta<0;
    const reveal=animated?mix(before,fraction,ease(elapsed/(restore?255:125))):fraction;
    const width=r*.182, spacing=r*.235, top=headHeight[o.bodyVariant]??1.025;
    const y=-r*(top+.155);
    const tick=motion?.matches?0:Math.sin(o.timestamp/700)*r*.024;
    for(let i=0;i<3;i++) {
      const old=clamp(before*3-i), goal=clamp(fraction*3-i), fill=clamp(reveal*3-i);
      const pulse=animated&&Math.abs(goal-old)>.0001?Math.sin(Math.PI*clamp(elapsed/(restore?525:340))):0;
      const x=(i-1)*spacing+(loss&&pulse?Math.sin(elapsed*.057)*r*.02*pulse:0);
      const yy=y+tick+(restore?-r*.075*pulse:loss?r*.035*pulse:0);
      const w=width*(1+(restore?.28:loss?-.11:0)*pulse);
      sprite(ctx,'heart-empty',x,yy,w,{pixel:true});
      if(fill>.001){
        ctx.save();
        if(fill<.999){ctx.beginPath();ctx.rect(x-w/2,yy-w,w*fill,w*2);ctx.clip();}
        sprite(ctx,'heart-full',x,yy,w,{pixel:true});ctx.restore();
      }
    }
  }

  function drawFace(ctx,id,o,p,fit) {
    if(id==='prismGlasses'){whenReady(id);drawPrism(ctx,o,fit);return;}
    if(id==='pixel'&&o.accessoryAuraEvent){window.SlimeAuraWearable?.drawFace(ctx,o);return;}
    if(!ids.has(id))return;
    whenReady(id);
    if(approvedFiles[id]){
      approvedA?.drawFace?.(ctx,id,o,{fitSprite,faceSprite,has,motion});
      approvedB?.drawFace?.(ctx,id,o,{fitSprite,faceSprite,has,motion});
      return;
    }
    if(id==='catFace') {
      faceSprite(ctx,'cat-nose',o,380,461,26);
      faceSprite(ctx,'cat-whiskers',o,296,472,61);
      faceSprite(ctx,'cat-whiskers',o,464,472,61,{mirror:true});
    } else if(id==='buttonEyes'&&p) {
      for(const side of [-1,1])faceSprite(ctx,'button-eye',o,380+side*54,419,81,
        {angle:side*.08,scaleY:o.blink?.78:1});
    } else if(id==='ledMask'&&p) {
      if(window.SlimeLedPerformance)window.SlimeLedPerformance.draw(ctx,o,p,{faceSprite,has,motion});
      else {
        faceSprite(ctx,'led-base',o,380,417,265);
        faceSprite(ctx,'led-'+p.current,o,380,417,265);
      }
    } else if(rig?.owned(id)) {
      rig.draw(ctx,id,o,p);
    } else if(id==='sigmaFace') {
      drawSigma(ctx,o);
    }
  }
  window.SlimeReactiveAccessories=Object.freeze({whenReady,pose,drawBehind,drawBodyFront,drawFace,
    coversEyes:(id,o)=>Boolean(rig?.owned(id)||id==='sigmaFace'||((id==='ledMask'||id==='buttonEyes'||approvedB?.coversEyes?.(id))&&available(id,poseKey(id,o)))),has:id=>ids.has(id)});
})();
