/* The mine's ore credit is durable immediately; this queue controls only its presentation. */
(() => {
  'use strict';
  const GROUP_MS = 105, FLIGHT_MS = 535, STAGGER_MS = 23, MAX_SOURCES = 14;
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
  const unit = x => clamp(x,0,1);
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = t => t*t*(3-2*t);
  function bez(a,b,c,d,t) {
    const s=1-t;
    return s*s*s*a+3*s*s*t*b+3*s*t*t*c+t*t*t*d;
  }

  function queue(run, source, amount, at) {
    const state=run.oreTransfer ||= { unshown:0, group:null, flights:[], target:null, landedAt:-Infinity };
    const group=state.group ||= { at, total:0, sources:[] };
    group.total += amount;
    state.unshown += amount;
    const y=source.y+source.h/2;
    const p={ x:source.x+source.w/2, y, screenY:y-run.cameraY, amount };
    if (group.sources.length < MAX_SOURCES) group.sources.push(p);
    else {
      let weakest=0;
      for(let i=1;i<group.sources.length;i++) if(group.sources[i].amount<group.sources[weakest].amount) weakest=i;
      if(amount>group.sources[weakest].amount) group.sources[weakest]=p;
    }
  }

  function shift(run, delta) {
    const s=run.oreTransfer;
    if(!s)return;
    if(s.group)s.group.at+=delta;
    for(const f of s.flights){f.start+=delta;f.end+=delta;}
    s.landedAt+=delta;
    s.target=null;
  }

  function landingPoint(s, at, canvas, icon, width, height) {
    if(s.target && at-s.target.at>=0 && at-s.target.at<140 &&
      s.target.pixelWidth===canvas.width && s.target.pixelHeight===canvas.height) return s.target;
    const a=canvas.getBoundingClientRect(), b=icon?.getBoundingClientRect();
    s.target=a.width&&a.height&&b?.width&&b.height ? {
      at, pixelWidth:canvas.width, pixelHeight:canvas.height,
      x:(b.left+b.width/2-a.left)*width/a.width,
      y:(b.top+b.height/2-a.top)*height/a.height
    }:null;
    return s.target;
  }

  function draw(c, run, at, canvas, icon, width, height, matrix, low, onArrival, reduced) {
    const s=run.oreTransfer;
    if(!s || (!s.unshown && at-s.landedAt>=185))return;
    const target=landingPoint(s,at,canvas,icon,width,height);
    if(reduced || !target || !icon.complete || !icon.naturalWidth){
      const amount=s.unshown;
      s.unshown=0;s.group=null;s.flights.length=0;s.landedAt=-Infinity;
      if(amount)onArrival(amount);
      return;
    }
    const dx=width/canvas.width,dy=height/canvas.height;
    const worldX=(x,y)=>(matrix.a*x+matrix.c*(y-run.cameraY)+matrix.e)*dx;
    const worldY=(x,y)=>(matrix.b*x+matrix.d*(y-run.cameraY)+matrix.f)*dy;
    let arrived=0;
    for(let i=s.flights.length-1;i>=0;i--){
      const f=s.flights[i];
      if(at<f.end)continue;
      arrived+=f.amount;
      s.flights.splice(i,1);
    }
    const group=s.group, available=(low?2:4)-s.flights.length;
    if(group&&at-group.at>=GROUP_MS&&available>0){
      s.group=null;
      const sources=group.sources.sort((a,b)=>a.x-b.x);
      const n=Math.min(available,low?2:3,sources.length);
      if(!n)arrived+=group.total;
      for(let i=0;i<n;i++){
        const p=sources[Math.floor((i+.5)*sources.length/n)], start=at+i*STAGGER_MS;
        const x=worldX(p.x,p.y),y=worldY(p.x,p.y);
        const onScreen=x>=0&&x<=width&&y>=0&&y<=height;
        // A fast descent can scroll the broken vein away during the short batch.
        // Launch from its last known screen location rather than losing its flight.
        s.flights.push({x:p.x,y:p.y,sx:onScreen?x:p.x,sy:onScreen?y:p.screenY,track:onScreen,
          start,end:start+FLIGHT_MS,side:i-(n-1)/2,amount:i===n-1?group.total:0});
      }
    }
    if(arrived){
      s.unshown-=arrived;
      s.landedAt=at;
      onArrival(arrived);
    }
    const halos=window.SlimeMutationImpacts;
    for(const f of s.flights){
      const p=(at-f.start)/FLIGHT_MS;
      if(p<0||p>=1)continue;
      const wx=worldX(f.x,f.y),wy=worldY(f.x,f.y);
      // First float up from the vein, then sweep in screen space into the HUD.
      function point(u) {
        const takeoff=f.track?1-unit(u/.45):0;
        const x=mix(f.sx,clamp(wx,f.sx-24,f.sx+24),takeoff);
        const y=mix(f.sy,clamp(wy,f.sy-65,f.sy+65),takeoff)-19*ease(unit(u/.24));
        const a=unit((u-.24)/.76), t=a*a*(2-a);
        return [bez(x,x+f.side*34,Math.max(target.x+88,x*.54),target.x,t),
          bez(y,y-86,target.y+93,target.y,t)];
      }
      const [x,y]=point(p);
      const size=p<.24?mix(12,34,ease(p/.24)):mix(34,12,unit((p-.24)/.76));
      if(!low || p>.22)halos?.halo(c,'anomaly',x,y,size*1.9,low ? .29 : .45,.8);
      c.save();
      if(p>.22&&!low){
        c.lineCap='round';
        for(let i=2;i>=0;i--){
          const a=point(unit(p-(i+1)*.025)),b=point(unit(p-i*.025));
          c.strokeStyle=i===0?'#b8f5ffc0':'#b37df470';c.lineWidth=3-i*.66;
          c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
        }
      }
      c.translate(x,y);c.rotate(-.32+Math.sin(p*Math.PI)*.35);
      c.drawImage(icon,-size/2,-size/2,size,size);c.restore();
    }
    const pulse=unit(1-(at-s.landedAt)/185);
    if(pulse>0)halos?.halo(c,'anomaly',target.x,target.y,58,pulse**1.5*.46,.74);
  }

  window.SlimeOreTransfer={queue,shift,draw};
})();
