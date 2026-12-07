/* Cosmetic feedback for actual outgoing damage while the existing pixel glasses are worn. */
(() => {
  'use strict';
  const files={
    lustre:'assets/ui/wardrobe/fx/aura-legendary.webp',
    star:'assets/ui/wardrobe/relief/star-gold.webp',
    mote:'assets/ui/wardrobe/fx/mote-legendary.webp'
  };
  const images={};
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const burstEnd=1100;
  let readiness;
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  const out=t=>1-(1-clamp(t))**3;
  const interval=(t,start,end)=>clamp((t-start)/(end-start));
  const activity=(t,start,peak,finish)=>ease(interval(t,start,peak))*(1-ease(interval(t,peak,finish)));
  const lerp=(a,b,t)=>a+(b-a)*t;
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
  function ageOf(o) {
    const at=o.accessoryAuraEvent?.at;
    if(!Number.isFinite(at)||!Number.isFinite(o.timestamp))return Infinity;
    const age=o.timestamp-at;
    return age>=0&&age<burstEnd?age:Infinity;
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
    const age=ageOf(o), r=o.radius;
    if(age>=burstEnd||media?.matches)return;
    load();
    // One warm opening, then a soft tail. No on/off flashing, no opaque screen overlay.
    const impact=o.accessoryAuraEvent?.kind==='core'?.48:.40;
    const bloom=impact*activity(age,16,188,800);
    sprite(ctx,'lustre',r*.16,-r*.22,r*3.49,bloom,.15+age*.00018);
    const small=activity(age,105,294,790);
    sprite(ctx,'lustre',-r*.64,-r*.47,r*1.29,small*.18,-.13);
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
    if(age<10||age>1050)return;
    const alpha=ease(interval(age,10,140))*(1-ease(interval(age,724,1050)));
    if(alpha<.005)return;
    const punch=calm?1:1+.10*activity(age,75,205,410);
    const font=Math.max(14,Math.min(47,r*.285));
    // Center-left leaves the fitting-room plaque at the far left unobstructed.
    const left=calm?-.035:lerp(.075,-.075,out(interval(age,45,590)));
    const lift=calm?0:out(interval(age,45,670))*.21;
    const crest=o.bodyVariant==='fireUltra'||o.bodyVariant==='infinity';
    const x0=left*r, y0=((crest?-1.35:-1.19)-lift)*r, label='+1000 ауры';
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
    const age=ageOf(o), r=o.radius;
    if(age>=burstEnd)return;
    if(!media?.matches) {
      load();
      // Individual gold chips spill up and out from the pixel frames, then
      // disappear. Rapid subsequent hits do not restart this same flourish.
      const tr=ctx.getTransform(), tAge=age*1.22;
      for(const fleck of goldFlight){
        if(tAge<fleck.start||tAge>fleck.end)continue;
        const t=interval(tAge,fleck.start,fleck.end), p=out(t);
        const pop=ease(t/.18)*(1-ease((t-.21)/.79));
        const startX=Math.sign(fleck.x0)*Math.min(.52,Math.abs(fleck.x0));
        const x=lerp(startX,fleck.x1,p)*r,y=(lerp(-.10,fleck.y1,p)-Math.sin(t*Math.PI)*.07)*r;
        const w=r*fleck.w*(.63+.44*pop);
        sprite(ctx,fleck.image,x,y,w,pop*.88*edgeFade(ctx,tr,x,y,w),fleck.rotation*(.3+t));
      }
    }
    drawnText(ctx,o,age);
  }
  function drawFace(ctx,o) {
    if(media?.matches)return;
    const age=ageOf(o), r=o.radius;
    if(age>=burstEnd)return;
    load();
    const f=o.cuteV2===false?.82:1;
    const hit=activity(age,52,216,520),tail=activity(age,110,305,570);
    sprite(ctx,'star',-r*.42,r*.002,r*(.068+.091*hit)*f,hit*.87,-.15);
    sprite(ctx,'star',r*.53,-r*.025,r*(.056+.056*tail)*f,tail*.61,.14);
  }
  window.SlimeAuraWearable=Object.freeze({whenReady:load,drawBehind,drawBodyFront,drawFace});
})();
