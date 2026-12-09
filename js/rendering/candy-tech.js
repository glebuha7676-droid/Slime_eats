/* Red Techno anomaly. The simulation owns the aim, blast radius and field bounds. */
(() => {
  'use strict';
  const paths={
    pad:'assets/worlds/candy/hazards/mine.webp',
    mount:'assets/worlds/candy/hazards/turret-base.webp',
    lens:'assets/worlds/candy/hazards/candy-porcelain-lens.webp',
    field:'assets/worlds/candy/hazards/candy-ruby-projector.webp'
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
      stamp(c,'pad',0,0,w*.96,w*.96);
      // A steady pilot light. No motion that could imply proximity arming.
      glow(c,0,-w*.027,w*.31,w*.31,.12);
    }else if(kind==='turret'){
      stamp(c,'mount',0,0,w*.97,w*.97);
      const q=h.phase==='aim'?clamp(h.charge||0):0,r=h.recoil||0;
      const a=h.phase==='aim'&&q<.12?(h.visualAngle??h.angle??0):(h.angle??0);
      c.save();c.rotate(a+Math.PI/2);
      const kick=reduced?0:w*(.158*r*r-.022*Math.sin((1-r)*TAU)*r);
      const drawback=reduced?0:w*.040*ease(q);
      const y=-w*.035+kick+drawback;
      stamp(c,'lens',0,y,w*(.72+.025*ease(q)),w*(.76-.068*r+.032*q));
      const mouth=y-w*.335;
      glow(c,0,mouth,w*(.27+.38*q),w*(.26+.36*q),.19+.65*ease(q));
      if(q>0){
        dot(c,0,mouth,w*(.021+.025*q),'#fff1c8');
        if(!reduced){
          c.save();c.globalAlpha*=Math.sin(q*Math.PI)*.82;
          for(let i=0;i<4;i++){
            const p=(q*2.35+i*.25)%1,spread=w*(1-p);
            dot(c,(i%2?1:-1)*spread*.31,mouth+spread*.27,w*(.027-.010*p),'#ffc36d');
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
  function broadcastWaves(c,b,zone,t,reduced,front){
    const w=b.w,px=b.x+w*.5-zone.x,py=b.y+b.h*.51-zone.y;
    if(reduced){if(front)glow(c,px,py,w*1.6,w*.87,.17);return;}
    const phase=broadcast(t,b.id),span=Math.max(px,zone.w-px);
    const art=rippleStamp();
    for(let i=0;i<2;i++){
      const q=(phase+i*.5)%1,spread=1-(1-q)**1.17;
      const rx=w*.25+span*.99*spread,ry=b.h*.18+zone.h*.52*spread;
      const life=Math.min(1,q*9)*(1-q)**.81;
      c.save();c.globalAlpha*=life*(front?.52:.32);
      c.drawImage(art,px-rx,py-ry,rx*2,ry*2);c.restore();
    }
  }
  function field(c,run,b,reduced,front){
    const q=b.planetHazard.zone;if(!q)return;
    const {x,w,h}=q,y=q.y-run.cameraY,t=run.planetHazardState.time;
    c.save();c.translate(x,y);
    c.beginPath();c.rect(0,0,w,h);c.clip();
    if(!front){
      c.globalAlpha*=.86;
      c.drawImage(zoneVeil(),0,0,w,h);
      broadcastWaves(c,b,q,t,reduced,false);
      c.restore();return;
    }
    c.globalAlpha*=.72;c.drawImage(zoneVeil(),0,0,w,h);
    broadcastWaves(c,b,q,t,reduced,true);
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
    if(!reduced){
      const py=b.y+b.h*.51-q.y,px=b.x+b.w*.5-x,wave=broadcast(t,b.id);
      for(const side of [-1,1]){
        const d=b.w*(.33+.36*ease(wave));
        glow(c,px+side*d,py,b.w*(.66+.48*wave),b.h*(.28+.28*wave),(1-wave)**2*.47);
      }
    }

    c.restore();
  }
  function ray(c,run,line,t,reduced,fired){
    const dx=line.endX-line.x,dy=line.endY-line.y,len=Math.hypot(dx,dy);if(len<.2)return;
    const a=Math.atan2(dy,dx),w=run.cellSize,age=clamp(t),from=Math.min(len*.62,w*(fired?.37-.15*Math.max(0,1-age*1.14)**2:.37-.037*ease(age)));
    c.save();c.translate(line.x,line.y-run.cameraY);c.rotate(a);c.lineCap='round';
    if(fired){
      const life=(1-age)**1.43,sw=Math.max(2,line.width||w*.13);
      const heat=c.createLinearGradient(0,-sw*1.6,0,sw*1.6);
      heat.addColorStop(0,'#ff307500');heat.addColorStop(.28,'#ed254b32');
      heat.addColorStop(.50,'#ff6039d8');heat.addColorStop(.72,'#ed254b32');heat.addColorStop(1,'#ff307500');
      c.globalAlpha*=life;c.lineCap='butt';c.fillStyle=heat;c.fillRect(from,-sw*1.6,len-from,sw*3.2);
      c.beginPath();c.moveTo(from,0);c.lineTo(len,0);
      c.strokeStyle='#ff5039';c.lineWidth=sw*(.86-.43*age);c.stroke();
      c.strokeStyle='#fff0bb';c.lineWidth=sw*(.45-.29*age);c.stroke();
      glow(c,from,0,w*(.56+.61*age),w*(.48+.49*age),.96*(1-age));
      if(!reduced){
        c.save();c.translate(from,0);c.globalAlpha*=.77*(1-age);
        c.strokeStyle='#ffc2a3';c.lineWidth=1.8;
        c.beginPath();c.ellipse(0,0,w*(.035+.13*age),w*(.14+.24*age),0,1.72,4.55);c.stroke();
        c.restore();
      }
      glow(c,len,0,w*(.35+.40*age),w*(.30+.32*age),.81*(1-age));
      if(!reduced)for(let i=0;i<5;i++){
        const s=(i-2)*.41,d=w*(.12+.34*ease(age))*(.81+(i%3)*.10);
        c.strokeStyle=i%2?'#ff8b67':'#ffce94';c.lineWidth=2;
        c.beginPath();c.moveTo(len-Math.cos(s)*d,Math.sin(s)*d);
        c.lineTo(len-Math.cos(s)*d*.62,Math.sin(s)*d*.66);c.stroke();
      }
    }else{
      const q=age,life=.35+.61*ease(q);
      const dash=Math.min(10,w*.12);
      c.globalAlpha*=life;c.lineWidth=3.4;c.strokeStyle='#4d1f38';
      c.beginPath();c.moveTo(from,0);c.lineTo(len,0);c.stroke();
      c.lineWidth=1.35+q*.5;c.strokeStyle='#ffa48b';c.setLineDash([dash,Math.max(5,w*.10)]);
      if(!reduced)c.lineDashOffset=-q*44;
      c.beginPath();c.moveTo(from,0);c.lineTo(len,0);c.stroke();c.setLineDash([]);
      dot(c,len,0,2.4+q,'#ffd3a0');
    }
    c.restore();
  }
  function blast(c,run,e,reduced){
    const q=clamp(e.age/e.duration),r=e.radius||run.cellSize;
    const x=e.x,y=e.y-run.cameraY,p=ease(q),life=(1-q)**1.15;
    c.save();c.translate(x,y);
    const radius=r*(.23+.77*p);
    glow(c,0,0,r*(.75+1.23*p),r*(.78+1.22*p),life*.68);
    glow(c,0,0,r*(.65+.26*p),r*(.65+.26*p),Math.max(0,1-q*2.7)*.91);
    c.globalAlpha*=life;
    c.beginPath();c.arc(0,0,radius,0,TAU);c.strokeStyle='#fe563a';
    c.lineWidth=Math.max(.65,r*(.068-.051*q));c.stroke();
    c.strokeStyle='#ffcc77';c.lineWidth=Math.max(.6,r*(.025-.016*q));c.stroke();
    const count=reduced?4:9;
    for(let i=0;i<count;i++){
      const a=i*TAU/count+(i%3-.9)*.13,d=r*(.18+p*(.53+(i%4)*.06)),sz=r*(.026+(i%3)*.007)*(1-q*.65);
      c.save();c.translate(Math.cos(a)*d,Math.sin(a)*d);c.rotate(a);
      c.fillStyle=i%3===0?'#ffe9a7':i%3===1?'#ff9470':'#ff503d';
      c.beginPath();c.roundRect(-sz*1.76,-sz*.46,sz*2.15,sz*.92,sz*.43);c.fill();c.restore();
    }
    c.restore();
  }
  window.SlimeCandyTech=Object.freeze({preload,block,field,ray,blast});
})();
