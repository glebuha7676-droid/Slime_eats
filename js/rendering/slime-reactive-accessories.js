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
  const fullFace=new Set(['emojiFace','sigmaFace','robloxFace','animeFace']);
  const emojiStates={
    anticipating:['chew','surprise'],hungry:['hunger','hunger'],chewing:['chew','chew'],
    savoring:['chew','bliss'],petting:['bliss','bliss'],pleased:['bliss','bliss'],
    surprised:['surprise','surprise'],joy:['joy','joy'],impact:['impact','impact'],power:['power','power'],hurt:['hurt','hurt']
  };
  const animeStates=Object.freeze({
    idle:'idle', focused:'focused', anticipating:'anticipating', hungry:'hungry',
    chewing:'chew', savoring:'savoring', petting:'petting', pleased:'pleased',
    surprised:'surprise', joy:'joy', impact:'impact', power:'power', hurt:'hurt'
  });
  const emojiFiles=[...new Set(Object.values(emojiStates).flatMap(([eyes,mouth])=>[
    `e-${eyes}L`,`e-${eyes}R`,`e-${mouth}M`]).concat('bite'))];
  const files={
    ...approvedFiles,
    catFace:['cat-ear','cat-nose','cat-whiskers'],
    emojiFace:emojiFiles,
    sigmaFace:['sigma-left','sigma-right','sigma-mouth','sigma-chin'],
    robloxFace:['roblox-idle'],
    animeFace:[...Object.values(animeStates).map(key=>'anime-'+key),'anime-chew-bite','anime-chew-crunch','anime-chew-settle'],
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

  const quick=new Set(['hurt','impact']), lifted=new Set(['joy','surprised','power']);
  const joy=new Set(['joy','petting','savoring','pleased']);
  function poseKey(id,o) {
    const e=o.emotion;
    if(id==='emojiFace')return emojiStates[e]?e:'native';
    if(id==='sigmaFace')return 'signature';
    if(id==='robloxFace')return 'idle';
    if(id==='animeFace')return Object.hasOwn(animeStates,e)?animeStates[e]:'idle';
    if(id==='ledMask') {
      return quick.has(e)?'hurt':e==='power'?'power':
        e==='hungry'||e==='surprised'?'surprised':joy.has(e)||e==='chewing'?'happy':'neutral';
    }
    return '';
  }
  function available(id,key) {
    if(fullFace.has(id)) {
      if(id==='emojiFace') {
        if(key==='native')return true;
        const [eyes,mouth]=emojiStates[key]||[];
        return !!eyes&&[ `e-${eyes}L`,`e-${eyes}R`,`e-${mouth}M` ].every(has);
      }
      if(id==='sigmaFace')return ['sigma-left','sigma-right','sigma-mouth'].every(has);
      return has((id==='robloxFace'?'roblox-':'anime-')+key);
    }
    return id==='ledMask'?has('led-base')&&has('led-'+key):id==='buttonEyes'?has('button-eye'):approvedFiles[id]?approvedFiles[id].every(has):true;
  }

  function pose(ctx,id,o) {
    if(!ids.has(id))return null;
    whenReady(id);
    let next=poseKey(id,o);
    if(!available(id,next)) {
      if((id==='robloxFace'||id==='animeFace')&&available(id,'idle'))next='idle';
      else return null;
    }
    if(!fullFace.has(id)&&id!=='ledMask')return {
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
    const fast=quick.has(o.emotion), pop=lifted.has(o.emotion);
    const duration=id==='ledMask'?(fast?64:112):id==='animeFace'?(fast?72:pop?132:158):fast?76:pop?148:184;
    const elapsed=Math.max(0,t-timeline.since);
    const phase=motion?.matches||timeline.previous===next?1:fast?mix(.8,1,ease(elapsed/duration)):ease(elapsed/duration);
    const native=key=>key==='native'?1:0;
    const nativeEyes=id==='ledMask'?0:mix(native(timeline.previous),native(next),phase);
    return {current:next,previous:timeline.previous,phase,elapsed,nativeEyes,nativeMouth:id==='ledMask'?1:nativeEyes};
  }

  const trim={chew:[87,70,62],bliss:[90,72,65],surprise:[91,78,67],hunger:[91,78,67],joy:[92,78,67],
    impact:[91,78,66],power:[89,77,64],hurt:[90,78,65]};
  function chewBlend(o) {
    const timed=o.emotionTime>0?o.emotionTime:o.timestamp;
    const t=((timed%420)+420)%420;
    return motion?.matches?0:t<45?1-ease(t/45):t<205?0:t<260?ease((t-205)/55):1;
  }
  function drawEmoji(ctx,key,o,a,settle) {
    if(key==='native'||!emojiStates[key])return;
    const [eye,mouth]=emojiStates[key], [eyeW,eyeY]=trim[eye]||[89,76];
    const y=eyeY-76;
    for(const [side,x] of [['L',326],['R',434]]) {
      faceSprite(ctx,`e-${eye}${side}`,o,x,418+y+settle,eyeW,{opacity:a,scaleY:o.blink?.48:1});
    }
    const w=trim[mouth]?.[2]||65;
    const chew=key==='chewing'?chewBlend(o):0;
    faceSprite(ctx,`e-${mouth}M`,o,380,483+settle,w,{opacity:a*(1-chew)});
    if(chew)faceSprite(ctx,'bite',o,380,484+settle,58,{opacity:a*chew});
  }
  function drawSigma(ctx,o) {
    // Sigma is one graphic pose: no face swaps on chewing, happiness, hits, or even the native blink.
    const hue=o.bodyVariant==='fireUltra'?-115:o.bodyVariant==='frostUltra'?57:o.bodyVariant==='electricUltra'?-65:0;
    faceSprite(ctx,'sigma-left',o,326,411,97,{hue});
    faceSprite(ctx,'sigma-right',o,434,399,98,{hue});
    faceSprite(ctx,'sigma-mouth',o,385,478,54);
  }
  function drawCompiledFace(ctx,id,key,o,a,settle,swap=0) {
    const anime=id==='animeFace', name=(anime?'anime-':'roblox-')+key;
    const reduce=motion?.matches;
    const blink=o.blink&&!reduce, chew=anime&&key==='chew'&&has('anime-chew-bite')&&has('anime-chew-crunch')&&has('anime-chew-settle');
    if(!blink&&!chew&&!swap) {faceSprite(ctx,name,o,380,432+settle,252,{opacity:a});return;}
    // Work on separate bands so blinking does not squash the mouth and chewing does not move the eyes.
    const s=o.radius/172, f=o.cuteV2?1:.82;
    const seam=(42*f-(o.cuteV2?0:24))*s, eyeLine=(2*f-(o.cuteV2?0:24))*s;
    const mouthLine=(66*f-(o.cuteV2?0:24))*s;
    ctx.save();ctx.beginPath();ctx.rect(-s*135,-s*100,s*270,seam+s*100);ctx.clip();
    if(blink||swap){
      ctx.translate(0,eyeLine);ctx.scale(1,blink?.32:1-swap*.29);ctx.translate(0,-eyeLine);
      ctx.beginPath();ctx.rect(-s*135,-s*100,s*270,seam+s*100);ctx.clip();
    }
    faceSprite(ctx,name,o,380,432+settle,252,{opacity:a});ctx.restore();
    ctx.save();ctx.beginPath();ctx.rect(-s*135,seam,s*270,s*125);ctx.clip();
    if(swap){ctx.translate(0,mouthLine);ctx.scale(1,1-swap*.19);ctx.translate(0,-mouthLine);}
    if(chew) {
      // Open bite, teeth meet, soft release. One mouth at a time: no heart/pucker crossfade.
      const clock=o.emotionTime>0?o.emotionTime:o.timestamp;
      const t=((clock%460)+460)%460;
      const mouth=reduce?'crunch':t<92?'bite':t<243?'crunch':'settle';
      const press=reduce?0:t<92?0:t<243?Math.sin(Math.PI*clamp((t-92)/151))*.17:0;
      if(press){
        ctx.translate(0,mouthLine);ctx.scale(1+press*.42,1-press);ctx.translate(0,-mouthLine);
      }
      faceSprite(ctx,'anime-chew-'+mouth,o,380,432+settle,252,{opacity:a});
    } else faceSprite(ctx,name,o,380,432+settle,252,{opacity:a});
    ctx.restore();
  }
  function drawLayer(ctx,id,key,o,a,settle) {
    if(a<.006)return;
    if(id==='emojiFace')drawEmoji(ctx,key,o,a,settle);
    else if(id==='robloxFace')drawCompiledFace(ctx,id,key,o,a,settle);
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
    } else if(id==='animeFace'&&p) {
      // Swap through a short eyelid compression, never blend two visible pairs of pupils.
      const moving=!motion?.matches&&p.phase<.999;
      const swap=moving?Math.sin(Math.PI*p.phase):0;
      const next=p.phase<.5?p.previous:p.current;
      drawCompiledFace(ctx,id,next,o,1,-1.7*swap,swap);
    } else if(p&&fullFace.has(id)) {
      const settle=motion?.matches||p.phase>=.999?0:Math.sin(Math.PI*p.phase)*-2.6;
      if(id==='sigmaFace'){drawSigma(ctx,o);return;}
      if(p.phase<.999)drawLayer(ctx,id,p.previous,o,1-p.phase,-settle*.33);
      drawLayer(ctx,id,p.current,o,p.phase,settle);
    }
  }
  window.SlimeReactiveAccessories=Object.freeze({whenReady,pose,drawBehind,drawBodyFront,drawFace,
    coversEyes:(id,o)=>(fullFace.has(id)||id==='ledMask'||id==='buttonEyes'||approvedB?.coversEyes?.(id))
      &&(id!=='emojiFace'||poseKey(id,o)!=='native')&&available(id,poseKey(id,o)),has:id=>ids.has(id)});
})();
