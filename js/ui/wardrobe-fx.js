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
  const chargeMs=1730, windupMs=620, splitMs=170, accentMs=315;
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
    const imprint=$('.wardrobe-case-imprint'),cap=$('.wardrobe-capsule-top');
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
      return {dw,dh,sockets:[at(.50,.062),at(.094,.465),at(.910,.465)],landing:at(.5,.485)};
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
        end=chargeMs+300;
        const hot=pulse(t,0,280,1130),condense=pulse(t,170,635,1080),hit=t-1295;
        // The three painted diodes light first, then feed the forming mass.
        sockets.forEach(([sx,sy],j)=>{
          const a=pulse(t,45+j*55,248+j*45,1085);
          halo(sx,sy,r*.235,.60,neutral,a*.76);
          halo(sx,sy-1,r*.103,.65,white,a*.83);
          for(let i=0;i<11;i++){
            const start=134+i*32+j*52,q=(t-start)/(620+noise(i+j*20,3)*210);
            if(q<=0||q>=1)continue;
            const u=smooth(q), spread=noise(i+j*21,6)-.5;
            const tx=x+spread*r*.98, ty=seedY+Math.sin(i*3.1)*r*.31;
            const xx=mix(sx,tx,u)+Math.sin(q*Math.PI)*spread*r*.46,
              yy=mix(sy,ty,q)+Math.sin(q*Math.PI)*r*.105;
            spark(xx,yy,1+noise(i,5)*1.6,(tx-sx)*.061,(ty-sy)*.055,neutral,Math.sin(q*Math.PI)*.91,white);
          }
        });
        halo(x,floor,r*.92,.29,neutral,hot*.36);
        halo(x,seedY,r*1.08,.72,neutral,condense*.51);
        if(hit>0){
          const q=smooth(hit/560), fade=(1-q)*smooth(hit/47);
          halo(x,floor,r*(.39+q*.58),.25,white,fade*.78);
          // The glancing bounce sheds light outward along the actual top of the pad.
          sockets.forEach(([sx,sy],j)=>{
            halo(sx,sy,r*.25,.57,neutral,fade*.48);
            for(let i=0;i<6;i++){
              const amount=.30+noise(i,j+1)*.70;
              const xx=mix(x,sx,q*amount)+q*(noise(i,j+8)-.5)*22;
              const yy=mix(floor,sy,q)-Math.sin(Math.PI*q)*r*.15;
              spark(xx,yy,1.45,(sx-x)*.12,-6,neutral,fade*.92,white);
            }
          });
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
      const high=lift();
      play(platform,[{filter:'brightness(1)'},{filter:'brightness(1.40)',offset:.24},
        {filter:'brightness(1.05)',offset:.68},{filter:'brightness(1.31)',offset:.78},{filter:'brightness(1)'}],chargeMs,'ease-in-out');
      play(capsule,[
        {transform:pose(-high,-2,-12,-4,.79),offset:0},
        {transform:pose(-high-4,2,-6,1,.95),offset:.47},
        {transform:pose(-high+1,1,-1,0,1.02),offset:.57,easing:'cubic-bezier(.63,.04,.90,.38)'},
        {transform:pose(4,4,0,0,1.075,.925),offset:.755,easing:ease},
        {transform:pose(-12,-2,3,0,1.005,1.04),offset:.856,easing:'ease-in-out'},
        {transform:pose(0)}
      ],chargeMs,'linear');
      play(imprint,[{opacity:0,clipPath:'inset(100% 0 0 0)',offset:0},
        {opacity:0,clipPath:'inset(100% 0 0 0)',offset:.14,easing:ease},
        {opacity:.94,clipPath:'inset(0% 0 0 0)',offset:.46},{opacity:0,clipPath:'inset(0% 0 0 0)',offset:.60},{opacity:0}],chargeMs,'linear');
      play(shell,[{opacity:0,offset:0},{opacity:0,offset:.32},{opacity:1,offset:.56},{opacity:1}],chargeMs,'linear');
      play(shadow,[{opacity:.04,scale:'.55',offset:0},{opacity:.2,scale:'.75',offset:.57},
        {opacity:.86,scale:'1',offset:.765},{opacity:.65,scale:'.92',offset:1}],chargeMs,'ease-in-out');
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
  window.SlimeWardrobeFX=Object.freeze({mount,looks,chargeMs,windupMs,splitMs,accentMs,motes});
})();
