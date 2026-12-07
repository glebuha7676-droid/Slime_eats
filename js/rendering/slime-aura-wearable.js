/* +100 aura is an accessory flourish only; it has no connection to run statistics. */
(() => {
  'use strict';
  const files={
    crown:'assets/ui/wardrobe/reactive/aura-wearable-crown.webp',
    glasses:'assets/ui/wardrobe/accessories/pixel.webp',
    lustre:'assets/ui/wardrobe/fx/aura-legendary.webp',
    star:'assets/ui/wardrobe/relief/star-gold.webp',
    mote:'assets/ui/wardrobe/fx/mote-legendary.webp'
  };
  const rests=new WeakMap();
  const images={};
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const period=8300, burstEnd=1400;
  let readiness;
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  const out=t=>1-(1-clamp(t))**3;
  const interval=(t,start,end)=>clamp((t-start)/(end-start));
  const activity=(t,start,peak,finish)=>ease(interval(t,start,peak))*(1-ease(interval(t,peak,finish)));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const crownFit=Object.freeze({
    classic:[443,280,125],
    fireUltra:[460,270,120],
    frostUltra:[463,283,117],
    electricUltra:[469,303,116],
    fireVolcano:[449,283,121],
    frostFreezing:[455,286,118],
    electricCharged:[449,288,120],
    technoUltra:[454,280,122],
    anomalyAbsolute:[447,281,123],
    infinity:[471,277,113]
  });
  const goldFlight=Object.freeze([
    // Launch points trace the side of the slime, not the eyes. Near/far motes have separate stagger.
    {start:122,end:925,x0:.57,y0:-.88,x1:1.04,y1:-1.19,w:.212,rotation:-.31,image:'star'},
    {start:164,end:1030,x0:.69,y0:-.68,x1:1.30,y1:-.77,w:.114,rotation:.53,image:'star'},
    {start:211,end:1080,x0:.65,y0:-.43,x1:1.24,y1:-1.03,w:.087,rotation:.41,image:'mote'},
    {start:236,end:1120,x0:.42,y0:-.90,x1:.90,y1:-1.52,w:.108,rotation:.35,image:'mote'},
    {start:302,end:1190,x0:.87,y0:-.20,x1:1.32,y1:-.49,w:.124,rotation:-.49,image:'star'},
    {start:184,end:1010,x0:-.61,y0:-.14,x1:-1.18,y1:-.59,w:.177,rotation:.12,image:'star'},
    {start:273,end:1160,x0:-.61,y0:-.53,x1:-1.12,y1:-.97,w:.093,rotation:-.34,image:'mote'},
    {start:342,end:1210,x0:-.82,y0:-.34,x1:-1.38,y1:-.69,w:.108,rotation:.52,image:'star'}
  ]);
  function load() {
    if(readiness)return readiness;
    readiness=Promise.all(Object.entries(files).map(([key,path])=>new Promise(resolve=>{
      const image=new Image();image.decoding='async';
      image.onload=()=>{images[key]=image;resolve(true);};
      image.onerror=()=>resolve(false);
      image.src=window.SlimeGameAssets?.versionedAsset(path)||path;
    })));
    return readiness;
  }
  function isReady(){return Boolean(images.crown&&images.glasses);}
  function reset(ctx){rests.delete(ctx);}
  function phase(ctx,{timestamp,accessoryStart}) {
    const t=Number.isFinite(timestamp)?timestamp:performance.now();
    let state=rests.get(ctx);
    if(!state||t<state.last||(t-state.last>1800&&!Number.isFinite(accessoryStart))) {
      state={start:t,last:t};
      rests.set(ctx,state);
    }
    state.last=t;
    const age=Math.max(0,t-(Number.isFinite(accessoryStart)?accessoryStart:state.start));
    if(media?.matches||age<burstEnd)return age;
    return age%period;
  }
  function sprite(ctx,name,x,y,width,opacity=1,rotation=0) {
    const img=images[name];
    if(!img||opacity<.004||width<=0)return;
    const h=width*img.naturalHeight/img.naturalWidth;
    ctx.save();ctx.translate(x,y);
    if(rotation)ctx.rotate(rotation);
    ctx.globalAlpha*=opacity;
    ctx.drawImage(img,-width*.5,-h*.5,width,h);ctx.restore();
  }
  function drawBehind(ctx,o) {
    load();
    if(!isReady()||media?.matches)return;
    const age=phase(ctx,o), r=o.radius;
    if(age>=burstEnd)return;
    // One warm opening, then a soft tail. No on/off flashing, no opaque screen overlay.
    const bloom=.49*activity(age,40,255,985);
    sprite(ctx,'lustre',r*.16,-r*.22,r*3.62,bloom,.15+age*.00018);
    const small=activity(age,138,395,940);
    sprite(ctx,'lustre',-r*.64,-r*.77,r*1.46,small*.22,-.13);
  }
  function safeTextPoint(ctx,x,y,r,width,size){
    const tr=ctx.getTransform();
    // Convert physical canvas bounds into coordinates near this local anchor. This
    // keeps the text legible when the miner hugs a wall and in squat fitting rooms.
    const canvas=ctx.canvas;
    const sx=tr.a*x+tr.c*y+tr.e,sy=tr.b*x+tr.d*y+tr.f;
    const determinant=tr.a*tr.d-tr.b*tr.c;
    if(Math.abs(determinant)>.004) {
      // The label also turns by four degrees inside the current actor pose.
      const hx=width*.5+r*.04,hy=size*.64+r*.06+hx*.071;
      const halfW=Math.abs(tr.a)*hx+Math.abs(tr.c)*hy,halfH=Math.abs(tr.b)*hx+Math.abs(tr.d)*hy;
      const dx=Math.max(halfW+3,Math.min(canvas.width-halfW-3,sx))-sx;
      const dy=Math.max(halfH+3,Math.min(canvas.height-halfH-3,sy))-sy;
      x+=(tr.d*dx-tr.c*dy)/determinant;y+=(-tr.b*dx+tr.a*dy)/determinant;
    }
    return [x,y];
  }
  function edgeFade(ctx,tr,x,y,width) {
    const sx=tr.a*x+tr.c*y+tr.e,sy=tr.b*x+tr.d*y+tr.f;
    const spread=width*.81*Math.max(Math.hypot(tr.a,tr.b),Math.hypot(tr.c,tr.d));
    const gap=Math.min(sx,sy,ctx.canvas.width-sx,ctx.canvas.height-sy)-spread;
    return ease((gap+1)/7);
  }
  function drawnText(ctx,o,age) {
    const r=o.radius, calm=!!media?.matches;
    if(age<70||age>1210)return;
    const alpha=ease(interval(age,70,260))*(1-ease(interval(age,850,1210)));
    if(alpha<.005)return;
    const punch=calm?1:1+.105*activity(age,145,320,580);
    const font=Math.max(10.5,Math.min(47,r*.236));
    // Center-left leaves the fitting-room plaque at the far left unobstructed.
    const left=calm?-.035:lerp(.075,-.075,out(interval(age,75,650)));
    const lift=calm?0:out(interval(age,75,740))*.18;
    const crest=o.bodyVariant==='fireUltra'||o.bodyVariant==='infinity';
    const x0=left*r, y0=((crest?-1.35:-1.19)-lift)*r, label='+100 ауры';
    ctx.save();
    ctx.font=`900 ${font}px "Slime Nunito", "Trebuchet MS", sans-serif`;
    const w=ctx.measureText(label).width;
    const [x,y]=safeTextPoint(ctx,x0,y0,r,w*punch,font*punch);
    ctx.translate(x,y);
    if(!calm)ctx.rotate(-.07+out(interval(age,140,670))*.045);
    ctx.scale(punch,punch);ctx.globalAlpha*=alpha;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.strokeStyle='#4c2b1d';ctx.lineWidth=Math.max(1.05,font*.082);
    ctx.strokeText(label,0,0);
    ctx.shadowColor='#ffad29';ctx.shadowBlur=Math.max(2,r*.051);
    ctx.fillStyle='#fff5cb';ctx.fillText(label,0,0);
    ctx.restore();
  }
  function drawBodyFront(ctx,o) {
    load();
    if(!isReady())return;
    const age=phase(ctx,o), r=o.radius;
    const [cx,cy,w]=crownFit[o.bodyVariant]||crownFit.classic, s=r/172;
    const calm=!!media?.matches;
    const swing=calm?0:activity(age,30,225,520);
    const settle=calm?0:activity(age,288,540,680);
    sprite(ctx,'crown',(cx-380)*s,(cy-416)*s-6*s*swing+1.5*s*settle,
      w*s*(1+.075*swing),1,.033*swing-.019*settle);
    if(!calm&&age<burstEnd) {
      // A tiny fit-upwards ripple and then separate flecks escaping mostly along the
      // tilted crown's right edge. Each uses the literal polished in-game star/gem art.
      const tr=ctx.getTransform(), glint=activity(age,96,274,640);
      const gx=(cx-361)*s,gy=(cy-433)*s-6*s*swing,gWidth=r*(.098+.076*glint);
      sprite(ctx,'star',gx,gy,gWidth,glint*.96*edgeFade(ctx,tr,gx,gy,gWidth),.18+glint*.25);
      for(const fleck of goldFlight){
        if(age<fleck.start||age>fleck.end)continue;
        const t=interval(age,fleck.start,fleck.end), p=out(t);
        const pop=ease(t/.18)*(1-ease((t-.21)/.79));
        const x=lerp(fleck.x0,fleck.x1,p)*r,y=(lerp(fleck.y0,fleck.y1,p)-Math.sin(t*Math.PI)*.07)*r;
        const w=r*fleck.w*(.63+.44*pop);
        sprite(ctx,fleck.image,x,y,w,pop*.88*edgeFade(ctx,tr,x,y,w),fleck.rotation*(.3+t));
      }
    }
    drawnText(ctx,o,age);
  }
  function drawFace(ctx,o) {
    load();if(!isReady())return;
    const fit=window.SlimeAccessoryFit?.pixel;
    const r=o.radius,f=o.cuteV2===false?.82:1;
    const y=fit?.targetY??.035;
    // The existing pixel glasses fit sits over the eyes, and stays clear of the real mouth.
    sprite(ctx,'glasses',0,r*(y-(f<1?.15:0)),r*(fit?.width??1.3)*f);
    if(media?.matches)return;
    const age=phase(ctx,o), hit=activity(age,165,326,720);
    sprite(ctx,'star',-r*.42,r*.002,r*(.074+.092*hit)*f,hit*.82,-.15);
  }
  window.SlimeAuraWearable=Object.freeze({whenReady:load,isReady,reset,drawBehind,drawBodyFront,drawFace});
})();
