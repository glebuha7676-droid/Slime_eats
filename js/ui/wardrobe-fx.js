/* One time-based light pass and a compositor-driven toy chest. Light and
 * particles are computed spatially, not drawn from enlarged raster sprites. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{count:6,reveal:1120,reach:.67,cue:'homeRewardBurst',rgb:'97,245,191',ink:'231,255,245',arms:2},
    rare:{count:8,reveal:1280,reach:.87,cue:'machineReady',rgb:'67,189,255',ink:'220,250,255',arms:2},
    epic:{count:10,reveal:1450,reach:.98,cue:'epic',rgb:'176,97,253',ink:'251,221,255',arms:3},
    legendary:{count:13,reveal:1610,reach:1.12,cue:'evolutionReady',rgb:'255,185,54',ink:'255,253,198',arms:5}
  });
  const chargeMs=1850, scanMs=440, lockMs=1120, contactMs=1430, windupMs=620, splitMs=170, accentMs=315;
  const motes=Object.freeze({
    common:'assets/ui/wardrobe/fx/mote-common.webp',
    rare:'assets/ui/wardrobe/fx/mote-rare.webp',
    epic:'assets/ui/wardrobe/fx/mote-epic.webp',
    legendary:'assets/ui/wardrobe/fx/mote-legendary.webp'
  });
  const jewels=Object.freeze({
    common:'assets/ui/wardrobe/relief/star-mint.webp',
    rare:'assets/ui/wardrobe/relief/star-blue.webp',
    epic:'assets/ui/wardrobe/relief/star-violet.webp',
    legendary:'assets/ui/wardrobe/relief/star-gold.webp'
  });
  const sprites=new Map();
  function preload(){
    for(const [tier,src] of Object.entries(jewels)){
      if(sprites.has(tier))continue;
      const image=new Image();image.decoding='async';image.src=src;sprites.set(tier,image);
    }
  }
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const pulse=(t,start,peak,finish)=>smooth((t-start)/(peak-start))*(1-smooth((t-peak)/(finish-peak)));
  const ease='cubic-bezier(.16,.71,.26,1)',neutral='74,223,246',white='218,255,254';
  const pose=(y,rx=0,ry=0,rz=0,sx=1,sy=sx)=>`translate3d(0,${y}px,0) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sx},${sy})`;
  const hing=(g,y=0,z=0)=>`translate3d(0,${y}px,${z}px) rotateX(${g}deg)`;
  const poseFor=n=>n===2?pose(-3,0,-6,-2,1.022):n===1?pose(0,0,3,1,1.01):pose(0);
  const hingeFor=n=>hing(n===2?-12:n===1?-3:0,n===2?-5:0);
  const noise=(j,k)=>((Math.sin(j*19.973+k*58.87)*43758.5453)%1+1)%1;
  function mount(appliance){
    const $=sel=>appliance.querySelector(sel);
    const capsule=$('.wardrobe-capsule'),shell=$('.wardrobe-capsule-shell');
    const imprint=$('.wardrobe-case-imprint'),cap=$('.wardrobe-capsule-top'),base=$('.wardrobe-capsule-bottom');
    const platform=$('.wardrobe-platform'),shadow=$('.wardrobe-chest-shadow');
    const canvas=$('.wardrobe-energy'),c=canvas.getContext('2d',{alpha:true});
    const live=new Map();let frame=0,paint=null,dock=null;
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
    const resize=new ResizeObserver(()=>{dock=null;});
    resize.observe(canvas);resize.observe(platform);
    const compact=()=>appliance.clientHeight<315;
    const lift=()=>Math.min(appliance.clientHeight*.245,108);
    function play(node,frames,duration,easing=ease){
      live.get(node)?.cancel();
      if(node.animate)live.set(node,node.animate(frames,{duration,easing,fill:'both'}));
    }
    function from(node,to,duration,easing=ease){
      const style=getComputedStyle(node),before={};
      for(const key of Object.keys(to))before[key]=style[key];
      play(node,[before,to],duration,easing);
    }
    function lit(mode,tier='common',tap=0){
      if(!c)return;
      dock=null;paint={mode,tier,tap,since:performance.now()};
      if(!frame)frame=requestAnimationFrame(draw);
    }
    function halo(x,y,r,flatten,ink,a){
      if(r<=0||a<.01)return;
      c.save();c.translate(x,y);c.scale(1,flatten);
      const g=c.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,`rgba(${ink},${a})`);
      g.addColorStop(.27,`rgba(${ink},${a*.50})`);
      g.addColorStop(.65,`rgba(${ink},${a*.12})`);
      g.addColorStop(1,`rgba(${ink},0)`);
      c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();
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
      const img=sprites.get(tier);
      if(!img?.naturalWidth||alpha<.014)return;
      c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=Math.min(1,alpha);
      const hh=size*img.height/img.width;
      c.drawImage(img,-size*.5,-hh*.5,size,hh);
      c.restore();
    }
    function draw(now){
      frame=0;
      if(!paint||!appliance.isConnected||document.hidden){paint=null;c.clearRect(0,0,canvas.width,canvas.height);return;}
      const {mode,tier,tap,since}=paint,t=now-since;
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h){paint=null;return;}
      const d=Math.min(devicePixelRatio||1,1.55),px=Math.round(w*d),py=Math.round(h*d);
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;dock=null;}
      dock ||= fit();
      c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
      const [x,floor]=dock?.landing??[w*.5,h*.735];
      const sockets=dock?.sockets??[[x,floor],[x-w*.25,floor],[x+w*.25,floor]];
      const r=Math.min((dock?.dw??w*.79)*.50,h*.40), cradle=floor-Math.min(w*.16,h*.18);
      const seedY=cradle-lift()*.75, power=looks[tier], {rgb,ink}=power;
      let end=0;
      if(mode==='synth'){
        end=chargeMs+190;
        const hot=pulse(t,42,390,1290), depth=lift(),
          scan=smooth((t-460)/670), beam=pulse(t,298,575,1240),hit=t-contactMs;
        const yBuild=cradle-depth, showX=r*(.66+.11*scan), edgeY=yBuild+r*(.26-.81*scan);
        // Emitters lock on in hardware order. The scanner paints the same short
        // manufactured contour on both sides; no floating orbits or sparks.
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
        for(const [j,point] of (dock?.front??[]).entries()){
          const activate=pulse(t,72+j*195,214+j*260,1740);
          halo(...point,r*.075,.40,'201,247,255',activate*.76);
        }
        halo(x,floor,r*.69,.28,neutral,hot*.23);
        // A single short registration glow, not a fully white duplicate.
        halo(x,edgeY,r*.72,.16,neutral,beam*.31);
        if(hit>0){
          const q=smooth(hit/460),fade=pulse(hit,0,66,436);
          halo(x,floor,r*(.38+.48*q),.24,white,fade*.63);
          for(let j=0;j<sockets.length;j++){
            const [sx,sy]=sockets[j];
            halo(sx,sy,r*.166,.60,neutral,fade*.85);
            const px=mix(x,sx,q), py=mix(floor,sy,q);
            trace(mix(x,sx,q*.22),mix(floor,sy,q*.22),px,py,fade*.72);
          }
        }
      } else if(mode==='tap'){
        end=560;const q=smooth(t/520),a=pulse(t,0,91,525),dy=-r*(.17+.43*q);
        for(let i=0;i<4+tap*2;i++){
          const side=i%2?1:-1, dx=side*r*(.30+q*(.28+noise(i,6)*.30));
          spark(x+dx,cradle+dy+Math.sin(i*2.9)*r*.16,1.3+noise(i,1)*1.5,dx*.14,-6,neutral,a*.92,white);
        }
        // Clicks travel into the base rather than draw a circle around the case.
        for(const [sx,sy] of sockets)halo(sx,sy,r*.18,.60,neutral,a*.70);
      } else if(mode==='wind'){
        end=windupMs;
        const q=smooth((t-118)/(windupMs-118)), y=cradle-lift()*.52*q;
        const drift=Math.sin(t*.032)*r*.045*q;
        for(const [sx,sy] of sockets)halo(sx,sy,r*.22,.60,rgb,q*.34);
        // Amber/blue/etc. appears as two soft volumes in the cavity, never a hard line.
        halo(x+drift-r*.27,y-5,r*.36,.68,rgb,q*.49);
        halo(x+drift+r*.27,y-5,r*.36,.68,rgb,q*.49);
        for(let i=0;i<10;i++){
          const side=i%2?1:-1, qq=clamp(q-noise(i,7)*.30),off=noise(i,8);
          spark(x+drift+side*r*(.38+qq*.29)*off,y-r*qq*(.18+off*.48),1+qq*1.4,
            side*5,-5,rgb,qq*.72,ink);
        }
      } else if(mode==='lift'){
        end=620;const y=cradle-lift()*.42;
        const a=pulse(t,0,106,430);
        halo(x,y-5,r*.61,.70,'226,250,255',a*.50);
        halo(x,y+r*.13,r*.49,.27,neutral,a*.36);
        for(let i=0;i<7;i++){
          const q=smooth((t-i*9)/420),side=i%2?1:-1;
          spark(x+side*r*(.13+q*.59),y-r*q*(.27+noise(i,6)*.50),1.2,side*7,-7,white,a*.63,white);
        }
      } else {
        end=power.reveal+380;
        const drift=smooth(t/790), glow=pulse(t,0,186,end);
        const deckH=h*.47, cx=x, cy=deckH-(1-drift)*r*.17;
        halo(cx,cy,r*(.77+.47*drift)*power.reach,.89,rgb,glow*.52);
        for(let i=0;i<power.count;i++){
          const stagger=tier==='legendary'?(i>=8?250+(i-8)*58:i*24):i*(tier==='epic'?54:37);
          const q=(t-stagger)/(780+noise(i,4)*400);if(q<0||q>=1)continue;
          const z=1-Math.pow(1-q,2.25),side=i%2?1:-1,seed=i*2.399963;
          const az=seed+(tier==='epic'?z*1.19:tier==='rare'?side*z*.25:0);
          const reach=r*power.reach*(.52+noise(i,5)*.51);
          const sx=cx+Math.cos(az)*z*reach;
          const sy=cy+Math.sin(az)*z*reach*(tier==='rare'?.53:.75)-z*r*.27+(q*q)*r*.18;
          const alpha=Math.pow(1-q,.59)*smooth(q/.15);
          const size=(tier==='legendary'?29:tier==='epic'?26:tier==='rare'?22:18)*(1-i%4*.13)*(1-q*.25);
          if(i%3===0)halo(sx,sy,size*.70,.70,rgb,alpha*.29);
          star(tier,sx,sy,size,side*(q*.58+(i%3)*.17),alpha);
          if(tier==='legendary'||tier==='epic')
            spark(sx+side*size*.35,sy+size*.31,1.0,side*(4+z*3),-5,rgb,alpha*.7,ink);
        }
      }
      c.globalCompositeOperation='source-over';
      if(t<end)frame=requestAnimationFrame(draw);else {c.clearRect(0,0,w,h);paint=null;}
    }
    function stop(){
      for(const a of live.values())a.cancel();live.clear();
      if(frame)cancelAnimationFrame(frame);frame=0;paint=null;
      c?.clearRect(0,0,canvas.width,canvas.height);
      delete appliance.dataset.liveSynthesis;
    }
    function restore(taps,still){
      stop();appliance.dataset.liveSynthesis='';
      shell.style.opacity='1';imprint.style.opacity='0';
      capsule.style.transform=still?pose(0):poseFor(taps);
      cap.style.transform=still?hing(0):hingeFor(taps);
    }
    function synthesize(){
      preload();restore(0,false);lit('synth');
      const high=lift(), hang=pose(-high),step=ms=>ms/chargeMs;
      play(platform,[{filter:'brightness(1)'},{filter:'brightness(1.11)',offset:.21},
        {filter:'brightness(1.035)',offset:.69},{filter:'brightness(1.19)',offset:step(contactMs)},
        {filter:'brightness(1)'}],chargeMs,'ease-in-out');
      play(capsule,[
        {transform:hang,offset:0},
        {transform:hang,offset:step(lockMs),easing:'cubic-bezier(.69,.06,.93,.49)'},
        {transform:pose(4,4,0,0,1.055,.938),offset:step(contactMs),easing:ease},
        {transform:pose(-10,-2,2,0,1.005,1.029),offset:.865,easing:'ease-in-out'},
        {transform:pose(0)}
      ],chargeMs,'linear');
      // Both molded pieces are revealed from bottom upward. The lid then
      // physically drops those last few pixels onto the already assembled tray.
      play(base,[{opacity:0,clipPath:'inset(100% 0 0 0)',offset:0},
        {opacity:0,clipPath:'inset(100% 0 0 0)',offset:step(435)},
        {opacity:1,clipPath:'inset(75% 0 0 0)',offset:step(571)},
        {opacity:1,clipPath:'inset(42% 0 0 0)',offset:step(760)},
        {opacity:1,clipPath:'inset(0% 0 0 0)',offset:step(806)},{opacity:1,clipPath:'inset(0% 0 0 0)'}],chargeMs,'linear');
      play(cap,[{opacity:0,clipPath:'inset(100% 0 0 0)',transform:hing(-6,-19),offset:0},
        {opacity:0,clipPath:'inset(69% 0 0 0)',transform:hing(-6,-19),offset:step(695)},
        {opacity:1,clipPath:'inset(38% 0 0 0)',transform:hing(-6,-19),offset:step(841)},
        {opacity:1,clipPath:'inset(0% 0 0 0)',transform:hing(-6,-19),offset:step(973),easing:ease},
        {opacity:1,clipPath:'inset(0% 0 0 0)',transform:hing(0),offset:step(lockMs)},
        {opacity:1,clipPath:'inset(0% 0 0 0)',transform:hing(0)}],chargeMs,'linear');
      play(imprint,[{opacity:0,clipPath:'inset(88% 0 8% 0)',offset:0},
        {opacity:0,clipPath:'inset(88% 0 8% 0)',offset:step(425)},
        {opacity:.67,clipPath:'inset(80% 0 16% 0)',offset:step(505)},
        {opacity:.57,clipPath:'inset(21% 0 76% 0)',offset:step(972)},
        {opacity:0,clipPath:'inset(11% 0 84% 0)',offset:step(1100)},{opacity:0}],chargeMs,'linear');
      play(shadow,[{opacity:.08,scale:'.55',offset:0},{opacity:.19,scale:'.72',offset:step(lockMs)},
        {opacity:.84,scale:'1',offset:step(contactMs)},{opacity:.65,scale:'.92'}],chargeMs,'linear');
    }
    function tap(n,still,tier='common'){
      if(still){restore(Math.min(n,2),true);return;}
      const s=getComputedStyle(capsule).transform, dir=n===1?-1:1;
      if(n===3){
        const h=lift()*.44;
        play(capsule,[{transform:s,offset:0,easing:'ease-out'},
          {transform:pose(-h,3,-8,-2,1.075),offset:.27},{transform:pose(-h+2,1,8,2,1.10),offset:.44},
          {transform:pose(-h-1,4,-9,-3,1.11),offset:.57},{transform:pose(-h+1,0,7,3,1.125),offset:.69},
          {transform:pose(-h-3,3,-5,-2,1.13),offset:.81},{transform:pose(-h-4,0,0,0,1.14),offset:1}],windupMs,'linear');
        from(cap,{transform:hing(-20,-8)},windupMs);
        from(shadow,{opacity:'.36',scale:'.75'},windupMs);lit('wind',tier);return;
      }
      play(capsule,[{transform:s,offset:0,easing:'ease-in'},
        {transform:pose(2,7,dir*5,dir,1.07,.91),offset:.18,easing:ease},
        {transform:pose(n===2?-19:-12,-5,-dir*10,-dir*3,1.08,1.06),offset:.55,easing:'ease-in-out'},
        {transform:poseFor(n)}],470,'linear');
      from(cap,{transform:hingeFor(n)},365);
      play(shadow,[{opacity:.64,scale:'1'},{opacity:.39,scale:'.86',offset:.55},{opacity:.64,scale:'1'}],470);
      lit('tap','common',n);
    }
    function open(tier,still){
      if(still){stop();return;}
      const top=getComputedStyle(cap).transform,body=getComputedStyle(capsule).transform;
      const y=compact()?10:14;
      play(cap,[{transform:top,opacity:1,offset:0,easing:ease},
        {transform:hing(-55,-y-5,-16),opacity:1,offset:.42,easing:'ease-in-out'},
        {transform:hing(-42,-y,-12),opacity:1}],720,'linear');
      play(capsule,[{transform:body,offset:0,easing:ease},{transform:pose(-lift()*.44,5,0,0,1.17),offset:.15,easing:'ease-in-out'},
        {transform:pose(5,2,0,0,1.055,.946),offset:.68,easing:ease},{transform:pose(0)}],750,'linear');
      from(shadow,{opacity:'.66',scale:'1'},750,'ease-in-out');
      lit('lift',tier);
    }
    function celebrate(tier){preload();lit('prize',tier);}
    return {synthesize,restore,tap,open,celebrate,stop,destroy(){stop();resize.disconnect();}};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,chargeMs,scanMs,lockMs,contactMs,windupMs,splitMs,accentMs,motes});
})();
