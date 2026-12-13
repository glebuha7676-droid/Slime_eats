/* Red Techno anomaly. The simulation owns the aim, blast radius and field bounds. */
(() => {
  'use strict';
  const paths={
    pad:'assets/worlds/candy/hazards/mine.webp',
    mount:'assets/worlds/candy/hazards/turret-base.webp',
    lens:'assets/worlds/candy/hazards/candy-porcelain-lens.webp',
    field:'assets/worlds/candy/hazards/candy-ruby-projector.webp',
    nova:'assets/worlds/candy/hazards/candy-plasma-nova.webp'
  };
  const sprites={},assets=()=>window.SlimeGameAssets;
  const TAU=Math.PI*2;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const ease=v=>1-(1-clamp(v))**2.5;
  let ember,veil,ripple;
  const broadcast=(time,id=0)=>(time*.71+(id||0)*.087)%1;
  function preload(){
    for(const [k,path] of Object.entries(paths)){
      if(sprites[k])continue;
      const image=new Image();image.decoding='async';image.src=assets()?.versionedAsset(path)||path;sprites[k]=image;
    }
    return Object.values(sprites);
  }
  const ready=k=>sprites[k]?.complete&&sprites[k].naturalWidth>0;
  function stamp(c,key,x,y,w,h=w){
    const im=sprites[key];c.drawImage(im,x-w/2,y-h/2,w,h);
  }
  function cacheGlow(){
    if(ember)return ember;
    ember=document.createElement('canvas');ember.width=ember.height=96;
    const c=ember.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
    for(const [at,col] of [[0,'#fff7caff'],[.19,'#ffb25ddf'],[.42,'#fc523597'],[.68,'#ed27613c'],[1,'#da264400']])g.addColorStop(at,col);
    c.fillStyle=g;c.fillRect(0,0,96,96);return ember;
  }
  function glow(c,x,y,w,h,alpha){
    if(alpha<=0)return;
    const keep=c.globalAlpha;c.globalAlpha=keep*clamp(alpha);
    c.drawImage(cacheGlow(),x-w/2,y-h/2,w,h);c.globalAlpha=keep;
  }
  function dot(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  }
  function block(c,run,b,sy,reduced){
    const h=b.planetHazard,kind=h.kind,w=b.w,t=run.planetHazardState.time;
    const key=kind==='mine'?'pad':kind==='turret'?'mount':kind==='weaken'?'field':null;
    if(!key||!ready(key)||kind==='turret'&&!ready('lens'))return false;
    c.save();c.translate(b.x+w*.5,sy+b.h*.5);
    // Shared inky contact seat separates graphite edges from all three candies.
    c.fillStyle='#26192977';c.beginPath();c.ellipse(0,w*.073,w*.420,w*.349,0,0,TAU);c.fill();
    if(kind==='mine'){
      const active=reduced?.83:.79+.15*Math.sin(t*3.1+(b.id||0)*.63);
      // The light means live, not proximity. It has no player-dependent state.
      glow(c,0,0,w*1.16,w*1.16,.19+.22*active);
      stamp(c,'pad',0,0,w*.96,w*.96);
      glow(c,0,-w*.027,w*.62,w*.61,.32+.43*active);
      for(const [x,y] of [[-.35,0],[.35,0],[0,-.35],[0,.35]])
        glow(c,x*w,y*w,w*.295,w*.295,.23+.23*active);
    }else if(kind==='turret'){
      stamp(c,'mount',0,0,w*.97,w*.97);
      const q=h.phase==='aim'?clamp(h.charge||0):0,r=h.recoil||0;
      const a=h.phase==='aim'&&q<.12?(h.visualAngle??h.angle??0):(h.angle??0);
      c.save();c.rotate(a+Math.PI/2);
      const kick=reduced?0:w*(.158*r*r-.022*Math.sin((1-r)*TAU)*r);
      const drawback=reduced?0:w*.040*ease(q);
      const y=-w*.035+kick+drawback;
      stamp(c,'lens',0,y,w*(.72+.025*ease(q)),w*(.76-.068*r+.032*q));
      const mouth=y-w*.335, charge=ease(q),locked=clamp((q-.70)/.30);
      const flash=.20+charge*.66+locked*.12;
      glow(c,0,mouth,w*(.26+.73*charge),w*(.27+.49*charge),flash);
      if(q>0){
        dot(c,0,mouth,w*(.021+.060*charge),'#ffe3b6');
        dot(c,0,mouth-w*.016,w*(.013+.032*charge),'#fff8df');
        // Loose sparks draw inward to the lens; the last squeeze is held
        // bright until the shot, without moving or recentering the warning.
        if(!reduced){
          c.save();
          for(let i=0;i<6;i++){
            const angle=i*TAU/6+q*.4;
            const fall=clamp((q-i*.047)/.77),d=w*(.40-.328*ease(fall));
            const x=Math.cos(angle)*d,y=mouth+Math.sin(angle)*d*.67;
            c.globalAlpha=clamp(q*7)*(.68+.28*locked)*(1-.28*fall);
            glow(c,x,y,w*.155,w*.155,.63);
            dot(c,x,y,w*(.025-.009*fall),'#ffdca4');
          }
          c.restore();
        }
      }

      c.restore();
    }else{
      const p=reduced?.28:broadcast(t,b.id);
      const lensPulse=Math.sin(Math.PI*clamp(p/.33))**2;
      const frameW=w*(.945+.022*lensPulse),frameH=w*(.755-.018*lensPulse);
      stamp(c,'field',0,0,frameW,frameH);
      glow(c,0,0,w*.55,w*.43,.24+.53*lensPulse);
      if(!reduced){
        for(const side of [-1,1]){
          const tx=side*w*(.29+.17*ease(p));
          glow(c,tx,w*.025,w*(.22+.24*p),w*(.17+.13*p),(1-p)**2*.81);
        }
      }

    }
    c.restore();return true;
  }
  function zoneVeil(){
    if(veil)return veil;
    veil=document.createElement('canvas');veil.width=veil.height=160;
    const c=veil.getContext('2d');
    for(const [x0,y0,x1,y1] of [[0,0,0,160],[0,0,160,0]]){
      const g=c.createLinearGradient(x0,y0,x1,y1);
      for(const [at,col] of [[0,'#e7485700'],[.034,'#ed5c594f'],[.148,'#e74b5623'],[.5,'#ce335619'],[.852,'#e74b5623'],[.966,'#ed5c594f'],[1,'#e7485700']])g.addColorStop(at,col);
      c.fillStyle=g;c.fillRect(0,0,160,160);
    }
    return veil;
  }
  function rippleStamp(){
    if(ripple)return ripple;
    ripple=document.createElement('canvas');ripple.width=ripple.height=144;
    const c=ripple.getContext('2d'),g=c.createRadialGradient(72,72,0,72,72,72);
    for(const [at,col] of [[0,'#ff738c00'],[.47,'#ff738c00'],[.63,'#ef4e6932'],[.75,'#f9587198'],
      [.84,'#ffbdc1ee'],[.90,'#ffa0aa80'],[1,'#ff738c00']])g.addColorStop(at,col);
    c.fillStyle=g;c.fillRect(0,0,144,144);return ripple;
  }
  function broadcastWaves(c,b,zone,t,reduced,front,ended){
    const w=b.w,px=b.x+w*.5-zone.x,py=b.y+b.h*.51-zone.y;
    const age=ended==null?0:Math.max(0,t-ended);
    if(reduced){if(front)glow(c,px,py,w*1.6,w*.87,.17*(1-clamp(age/.72)));return;}
    const phase=broadcast(ended??t,b.id);
    const reach=Math.hypot(Math.max(px,zone.w-px),Math.max(py,zone.h-py));
    const art=rippleStamp();
    for(let i=0;i<2;i++){
      const q=(phase+i*.5)%1+age*.71;
      if(q>=1)continue; // a broken projector cannot start another wave
      const spread=1-(1-q)**1.17;
      const r=w*.25+reach*.86*spread;
      const life=Math.min(1,q*9)*(1-q)**1.05;
      c.save();c.globalAlpha*=life*(front?.59:.31);
      c.drawImage(art,px-r,py-r,r*2,r*2);c.restore();
    }
  }
  function field(c,run,b,reduced,front){
    const q=b.planetHazard.zone;if(!q)return;
    const {x,w,h}=q,y=q.y-run.cameraY,t=run.planetHazardState.time;
    const ended=b.dead?(b.planetHazard.weakenDissolveAt??t):null;
    const age=ended==null?0:Math.max(0,t-ended);
    if(age>=1/.71)return;
    const fade=(1-clamp(age/.77))**1.25;
    c.save();c.translate(x,y);
    c.beginPath();c.rect(0,0,w,h);c.clip();
    const layer=front?.72:.86;
    c.save();c.globalAlpha*=layer*fade;c.drawImage(zoneVeil(),0,0,w,h);c.restore();
    broadcastWaves(c,b,q,t,reduced,front,ended);
    if(!front||fade<=0){c.restore();return;}
    c.globalAlpha*=layer*fade;
    const gap=3.0,leg=Math.min(w,h)*.093;
    c.lineCap='round';c.lineJoin='round';
    for(const [xx,yy,sx,sy] of [[gap,gap,1,1],[w-gap,gap,-1,1],[gap,h-gap,1,-1],[w-gap,h-gap,-1,-1]]){
      c.beginPath();
      c.moveTo(xx,yy+sy*leg);c.lineTo(xx,yy+sy*6);c.lineTo(xx+sx*6,yy);c.lineTo(xx+sx*leg,yy);
      c.strokeStyle='#6b3153';c.lineWidth=4.2;c.stroke();
      c.strokeStyle='#ff9ea9';c.lineWidth=2.0;c.stroke();
      dot(c,xx+sx*leg,yy,1.8,'#ffe0c5');
    }
    // On a shaft-wide field the wall corners may be near the phone's
    // bezel. Mark the exact top and bottom at a few places across the lane.
    for(const dir of [1,-1]){
      const yy=dir===1?gap:h-gap,depth=Math.min(12,b.w*.14);
      for(const u of [.25,.50,.75]){
        const xx=w*u,half=Math.min(13,w*.036);
        c.beginPath();c.moveTo(xx-half,yy);c.lineTo(xx-half*.42,yy+dir*depth*.38);
        c.lineTo(xx+half*.42,yy+dir*depth*.38);c.lineTo(xx+half,yy);
        c.strokeStyle='#66213d';c.lineWidth=3.65;c.stroke();
        c.strokeStyle='#ffa682';c.lineWidth=1.65;c.stroke();
      }
    }
    // Two short flares leave the real ports with the same phase as the
    // body lens. The broad ripples above are decoration inside the field.
    if(!reduced&&ended==null){
      const py=b.y+b.h*.51-q.y,px=b.x+b.w*.5-x,wave=broadcast(t,b.id);
      for(const side of [-1,1]){
        const d=b.w*(.33+.36*ease(wave));
        glow(c,px+side*d,py,b.w*(.66+.48*wave),b.h*(.28+.28*wave),(1-wave)**2*.47);
      }
    }

    c.restore();
  }
  function weakenedSlime(c,run,reduced){
    const state=run.planetHazardState,t=state.time;
    const fade=state.weakened?1:(1-clamp((t-(state.weakenedLeftAt??-10))/.32))**1.45;
    if(fade<=0)return;
    const entry=state.weakened&&!reduced?1-clamp((t-(state.weakenedSince??t))/.43):0;
    const {x,y,radius:r}=run.slime,sy=y-run.cameraY;
    c.save();c.globalAlpha*=fade;
    const wrap=r*(1.60+.56*entry),art=rippleStamp();
    c.globalAlpha*=.57+.35*entry;
    c.drawImage(art,x-wrap,sy-wrap,wrap*2,wrap*2);
    if(entry>0){
      const size=r*(1.10+entry*.76);
      c.strokeStyle='#ffcbcb';c.lineWidth=1.5+entry;
      c.beginPath();c.arc(x,sy,size,.25,1.52);c.stroke();
      c.beginPath();c.arc(x,sy,size,3.35,4.59);c.stroke();
    }
    c.restore();
  }
  // The actual shot endpoint is supplied by rayEnd. The VFX never carries
  // a laser segment beyond it, even during the retreat of the afterglow.
  function beamSpan(len,port,age,reduced){
    const t=clamp(age),travel=len-port;
    if(reduced)return {start:port,front:len,alpha:(1-t)**1.11};
    const front=port+travel*(.27+.73*ease(t/.145));
    const retreat=ease((t-.53)/.47);
    return {start:port+travel*retreat,front,alpha:1-clamp((t-.36)/.64)**.83};
  }
  function ray(c,run,line,t,reduced,fired){
    const dx=line.endX-line.x,dy=line.endY-line.y,len=Math.hypot(dx,dy);if(len<.2)return;
    const a=Math.atan2(dy,dx),w=run.cellSize,age=clamp(t);
    const from=Math.min(len*.62,w*(fired?.37-.15*Math.max(0,1-age*1.96)**2:.37-.037*ease(age)));
    c.save();c.translate(line.x,line.y-run.cameraY);c.rotate(a);c.lineCap='round';
    if(fired){
      const {start,front,alpha}=beamSpan(len,from,age,reduced);
      const base=Math.max(2,line.width||w*.13);
      const hold=1-clamp((age-.22)/.78);
      const sw=base*(.68+hold*.65),halo=sw*1.6;
      if(front>start&&alpha>0){
        c.save();c.globalAlpha*=alpha;c.lineCap='butt';
        const heat=c.createLinearGradient(0,-halo,0,halo);
        for(const [at,col] of [[0,'#ff227500'],[.19,'#eb265446'],[.40,'#ff365dc2'],
          [.5,'#ff9166ee'],[.60,'#ff365dc2'],[.81,'#eb265446'],[1,'#ff227500']])heat.addColorStop(at,col);
        c.fillStyle=heat;c.fillRect(start,-halo,front-start,halo*2);
        c.beginPath();c.moveTo(start,0);c.lineTo(front,0);
        c.lineWidth=sw;c.strokeStyle='#ff594e';c.stroke();
        c.lineWidth=sw*.64;c.strokeStyle='#ffd2aa';c.stroke();
        c.lineWidth=Math.max(.85,sw*.29);c.strokeStyle='#fff9e8';c.stroke();
        c.restore();
      }
      const kick=1-clamp(age/.56);
      glow(c,from,0,w*(.64+.57*age),w*(.55+.47*age),kick*.99);
      const arrived=reduced?1:clamp((age-.10)/.055);
      glow(c,front,0,w*(.35+.24*age),w*(.35+.24*age),alpha*.76);
      if(arrived>0){
        glow(c,len,0,w*(.67+.40*age),w*(.53+.31*age),arrived*(1-age)**1.25*.92);
        if(!reduced)for(let i=0;i<6;i++){
          const s=(i-2.5)*.39,d=w*(.12+.40*ease(age))*(.78+(i%3)*.10);
          c.globalAlpha=arrived*(1-age)**1.37;
          c.strokeStyle=i%2?'#ff8b89':'#ffdba2';c.lineWidth=2.2;
          c.beginPath();c.moveTo(len-Math.cos(s)*d,Math.sin(s)*d);
          c.lineTo(len-Math.cos(s)*d*.64,Math.sin(s)*d*.64);c.stroke();
        }
      }
    }else{
      const q=age,life=.52+.43*ease(q);
      const dash=Math.min(13,w*.17),gap=Math.max(5,w*.085);
      c.globalAlpha*=life;
      c.beginPath();c.moveTo(from,0);c.lineTo(len,0);
      c.lineWidth=4.8;c.strokeStyle='#512439d9';c.stroke();
      // Continuous low light makes the whole path readable before the
      // vivid short dashes race along it and build toward firing.
      c.lineWidth=1.28;c.strokeStyle='#ef796daa';c.stroke();
      c.lineWidth=1.7+q*.85;c.strokeStyle='#ffc49c';c.setLineDash([dash,gap]);
      if(!reduced)c.lineDashOffset=-q*54;
      c.stroke();c.setLineDash([]);
      dot(c,len,0,2.4+q,'#ffe0ab');
      if(!reduced){
        const lane=len-from;
        for(let i=0;i<3;i++){
          const f=(q*1.8+i/3)%1;
          glow(c,from+lane*f,0,w*.32,w*.22,Math.sin(f*Math.PI)*q*.50);
        }
      }
    }
    c.restore();
  }
  function blast(c,run,e,reduced){
    const q=clamp(e.age/e.duration),r=e.radius||run.cellSize;
    const x=e.x,y=e.y-run.cameraY,progress=ease(q),life=(1-q)**1.22;
    c.save();c.translate(x,y);
    const radius=r*(.26+.74*ease(q*1.24));
    glow(c,0,0,r*(.77+1.23*progress),r*(.78+1.22*progress),life*.68);
    const flare=1-clamp(q/.56);
    if(ready('nova')){
      c.save();c.globalAlpha*=flare**1.14*.94;
      c.rotate(reduced?0:q*.23);
      const size=r*(.57+1.29*ease(q*1.8));
      stamp(c,'nova',0,0,size,size*.99);c.restore();
    }
    glow(c,0,0,r*(.57+.40*progress),r*(.56+.42*progress),flare*.84);
    c.globalAlpha*=life;
    const start=TAU*.09;
    for(let i=0;i<(reduced?2:5);i++){
      const n=reduced?2:5;
      const a=i*TAU/n+start+.09*q,b=a+TAU*(reduced?.38:.145);
      c.beginPath();c.arc(0,0,radius*(.985+i*.003),a,b);
      c.lineCap='round';c.strokeStyle='#f74d83b8';
      c.lineWidth=Math.max(1,r*(.115-.087*q));c.stroke();
      c.strokeStyle='#ffc29d';c.lineWidth=Math.max(.6,r*(.034-.024*q));c.stroke();
    }
    const count=reduced?4:11;
    for(let i=0;i<count;i++){
      const a=i*TAU/count+(i%3-.9)*.13,d=r*(.13+progress*(.52+(i%4)*.087)),sz=r*(.025+(i%3)*.010)*(1-q*.65);
      const vx=Math.cos(a)*d,vy=Math.sin(a)*d;
      c.save();c.translate(vx,vy);c.rotate(a+.14);
      c.fillStyle=i%3===0?'#ffe9b7':i%3===1?'#ff9ea1':'#ff507b';
      c.beginPath();c.ellipse(0,0,sz*(1.72-.62*q),sz*.69,0,0,TAU);c.fill();c.restore();
    }
    c.restore();
  }
  window.SlimeCandyTech=Object.freeze({preload,block,field,ray,blast,beamSpan,weakenedSlime});
})();
