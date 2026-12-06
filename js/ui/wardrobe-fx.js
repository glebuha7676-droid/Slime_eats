/* One time-based light pass and a compositor-driven toy chest. Light and
 * particles are computed spatially, not drawn from enlarged raster sprites. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{wind:520,split:150,arrival:810,accent:270,hold:740,settle:1450,tilt:48,glow:.33,cue:'homeRewardBurst',rgb:'97,245,191',ink:'231,255,245'},
    rare:{wind:630,split:180,arrival:930,accent:310,hold:900,settle:1690,tilt:58,glow:.47,cue:'machineReady',rgb:'76,196,255',ink:'225,252,255'},
    epic:{wind:780,split:212,arrival:1070,accent:348,hold:1070,settle:1870,tilt:64,glow:.60,cue:'epic',rgb:'183,105,255',ink:'255,227,255'},
    legendary:{wind:970,split:250,arrival:1210,accent:405,hold:1280,settle:2090,tilt:68,glow:.74,cue:'evolutionReady',rgb:'255,190,57',ink:'255,253,198'}
  });
  const chargeMs=1850, scanMs=440, lockMs=1120, contactMs=1430;
  const motes=Object.freeze({
    common:'assets/ui/wardrobe/fx/mote-common.webp',
    rare:'assets/ui/wardrobe/fx/mote-rare.webp',
    epic:'assets/ui/wardrobe/fx/mote-epic.webp',
    legendary:'assets/ui/wardrobe/fx/mote-legendary.webp'
  });
  // The original charge sprites: a glass bubble and toy stars. Load only
  // on the capsule screen and draw at native aspect, without stretching.
  const sprites=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function preload(){
    for(const [tier,src] of Object.entries(motes)){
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
  const hing=(g,y=0,z=0)=>`translate3d(0,calc(7.25% + ${y}px),${z}px) rotateX(${g}deg)`;
  const poseFor=n=>n===2?pose(-3,0,-6,-2,1.022):n===1?pose(0,0,3,1,1.01):pose(0);
  const noise=(j,k)=>((Math.sin(j*19.973+k*58.87)*43758.5453)%1+1)%1;
  function mount(appliance){
    const $=sel=>appliance.querySelector(sel);
    const capsule=$('.wardrobe-capsule'),shell=$('.wardrobe-capsule-shell');
    const imprint=$('.wardrobe-case-imprint'),cap=$('.wardrobe-capsule-top'),base=$('.wardrobe-capsule-bottom');
    const prizeTile=$('.wardrobe-prize-tile');let award=null;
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
    const resize=new ResizeObserver(()=>{dock=null;award=null;});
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
    function awardPoint(w,h){
      // Read the resting grid position, not its animated/perspective transform.
      if(award)return award;
      let x=prizeTile.offsetWidth*.5,y=prizeTile.offsetHeight*.49,node=prizeTile;
      while(node&&node!==canvas.offsetParent){x+=node.offsetLeft;y+=node.offsetTop;node=node.offsetParent;}
      return award=node===canvas.offsetParent&&prizeTile.offsetWidth
        ?[x-canvas.offsetLeft,y-canvas.offsetTop]:[w*.5,h*.46];
    }
    function glassLight(x,y,r,flatten,color,amount,hot=white){
      if(amount<.015)return;
      halo(x,y,r,flatten,color,amount*.83);
      halo(x,y,r*.54,flatten,hot,amount*.71);
      halo(x,y,r*.22,flatten,hot,amount*.51);
    }
    function gather(t,{x,y,r,sockets,tier='common',duration,count=13,start=0,stagger=32}){
      for(let i=0;i<count;i++){
        const side=i%2===0?-1:1,band=i>>1;
        const q=(t-start-i*stagger)/(duration-((i%3)*49));if(q<=0||q>=1)continue;
        const jitter=noise(i,5),sideSocket=sockets[side<0?1:2];
        const fromX=mix(sideSocket[0],x,.08)+side*jitter*r*.075;
        const fromY=sideSocket[1]-r*(.09+jitter*.17);
        // Wide airy lift, then gather tip-first at the assembly point.
        const z=1-(1-q)**1.92,endPull=smooth((q-.38)/.62),arch=Math.sin(Math.PI*z);
        const px=mix(fromX,x,endPull)+side*arch*r*(.12+jitter*.16),
          py=mix(fromY,y,z)-arch*r*(.48+jitter*.32);
        const a=smooth(q/.19)*(1-smooth((q-.75)/.25));
        const shape=(i%3===0)?'common':tier==='common'?'rare':tier;
        const size=(12+jitter*10+(i%3===0?2:0))*(.32+.68*smooth(q/.34))*(1-.80*smooth((q-.68)/.32));
        const glimmer=pulse(q,.34,.58,.88);
        halo(px,py,size*.75,1,looks[tier].rgb,a*(.55+glimmer*.24));
        star(shape,px,py,size,side*(q*.61+band*.21),a*.98);
      }
    }
    function celebrateFrame(t,tier,w,h,r){
      const p=looks[tier],[x,y]=awardPoint(w,h);
      const envelope=pulse(t,0,178,p.settle),s=Math.min(r,w*.265,h*.31);
      glassLight(x,y+s*.12,s*1.63,.90,p.rgb,envelope*(tier==='legendary'?.66:tier==='epic'?.52:.43),p.ink);
      const counts={common:4,rare:6,epic:7,legendary:9};
      for(let i=0;i<counts[tier];i++){
        const side=i%2?-1:1,k=i>>1;
        const delay=k*(tier==='legendary'?112:85)+(i%2)*35;
        const span=(tier==='legendary'?1240:980)+k*47,q=(t-delay)/span;
        if(q<=0||q>=1)continue;
        const a=smooth(q/.22)*(1-smooth((q-.48)/.52));
        const sweep=smooth(q/.78),base=(k===3?.67:k===4?.36:.81+k*.17);
        const arc=(tier==='epic'?.39:tier==='rare'?.23:.17);
        const px=x+side*s*(base-arc*Math.sin(sweep*2.7)+.09*q);
        // The accents rise beside the item and stop. No spray into the edges.
        const place=tier==='legendary'&&k>=3?-.79-(k-3)*.33:(k%3)*.30-.26;
        const py=y+s*(.57+place-.76*sweep+q*q*.17);
        const gem=i%4===0&&k<3?'common':tier==='common'?'rare':tier;
        const size=(tier==='legendary'?25:tier==='epic'?23:20)-k*1.4;
        const gleam=.76+.24*Math.sin(q*7+k*.9);
        halo(px,py,size*.96,.94,p.rgb,a*.74);
        star(gem,px,py,size*(.58+.42*smooth(q/.32)),side*(.14+.24*sweep),a*gleam);
      }
    }
    function draw(now){
      frame=0;
      if(!paint||!appliance.isConnected||document.hidden||reduce.matches){paint=null;c.clearRect(0,0,canvas.width,canvas.height);return;}
      const {mode,tier,tap,since}=paint,t=now-since;
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h){paint=null;return;}
      const d=Math.min(devicePixelRatio||1,1.55),px=Math.round(w*d),py=Math.round(h*d);
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;dock=null;}
      dock ||= fit();
      c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
      const [x,floor]=dock?.landing??[w*.5,h*.735];
      const sockets=dock?.sockets??[[x,floor],[x-w*.25,floor],[x+w*.25,floor]];
      const r=Math.min((dock?.dw??w*.79)*.50,h*.40), cradle=floor-Math.min(w*.16,h*.18);
      const power=looks[tier], {rgb,ink}=power;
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
        gather(t,{x,y:yBuild+r*.04,r,sockets,duration:740,count:15,start:196,stagger:30});
        glassLight(x,yBuild+r*.08,r*.78,.69,neutral,pulse(t,420,751,1210)*.62);
        glassLight(x,floor,r*.78,.25,neutral,hot*.43);
        // A single short registration glow, not a fully white duplicate.
        halo(x,edgeY,r*.72,.16,neutral,beam*.31);
        if(hit>0){
          const q=smooth(hit/460),fade=pulse(hit,0,66,436);
          glassLight(x,floor,r*(.41+.54*q),.24,neutral,fade*.96);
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
        halo(x,floor,r*(.48+.38*q),.22,neutral,a*(tap===1?.37:.56));
      } else if(mode==='wind'){
        end=power.wind;
        const p=clamp(t/end),q=smooth((p-.22)/.64),y=cradle-lift()*.52*q;
        const hot=smooth((p-.22)/.64);
        for(const [j,[sx,sy]] of sockets.entries()){
          const current=smooth((p-.07-j*.12)/.28);
          glassLight(sx,sy,r*.21,.54,rgb,current*.53,ink);
        }
        gather(t,{x,y:y-r*.08,r,sockets,tier,duration:power.wind*.78,count:tier==='legendary'?12:9,
          start:power.wind*.015,stagger:power.wind*.019});
        // Light is concentrated at the latch; the lid stays mechanically shut.
        glassLight(x,y+r*.12,r*.57,.61,rgb,hot*(.46+power.glow*.50),ink);
        halo(x,floor,r*.82,.21,rgb,hot*.62);
      } else if(mode==='lift'){
        end=power.split+power.accent+90;
        const y=cradle-lift()*.40,a=pulse(t,0,power.split*.68,end);
        glassLight(x,y-5,r*.83,.77,rgb,a*(.58+power.glow*.33),ink);
        halo(x,y+r*.08,r*.52,.42,ink,a*.63);
        halo(x,floor,r*.86,.24,rgb,a*.45);
        for(let i=0;i<9;i++){
          const age=t-i*13;if(age<0||age>364)continue;
          const q=1-(1-age/364)**2.1,side=i%2?1:-1;
          spark(x+side*r*(.17+q*(.21+noise(i,5)*.51)),y-r*q*(.21+noise(i,6)*.65),1.25,
            side*7,-8,rgb,(1-q)*.86,ink);
        }
      } else {
        end=power.settle;
        celebrateFrame(t,tier,w,h,r);
      }
      c.globalCompositeOperation='source-over';
      if(t<end)frame=requestAnimationFrame(draw);else {c.clearRect(0,0,w,h);paint=null;}
    }
    function stop(){
      for(const a of live.values())a.cancel();live.clear();
      if(frame)cancelAnimationFrame(frame);frame=0;paint=null;
      c?.clearRect(0,0,canvas.width,canvas.height);
      delete appliance.dataset.liveSynthesis;delete appliance.dataset.liveReward;
    }
    function restore(taps,still){
      stop();appliance.dataset.liveSynthesis='';
      shell.style.opacity='1';imprint.style.opacity='0';
      capsule.style.transform=still?pose(0):poseFor(taps);
      cap.style.transform=hing(0);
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
        {transform:pose(-15,-3,2,0,.987,1.055),offset:.865,easing:'ease-in'},
        {transform:pose(2,1,-1,0,1.017,.979),offset:.951,easing:ease},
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
        const power=looks[tier],h=lift()*(tier==='legendary'?.66:tier==='epic'?.57:.48);
        const swing=tier==='common'?3:tier==='rare'?5:tier==='epic'?8:10;
        play(capsule,[{transform:s,offset:0,easing:'ease-out'},
          {transform:pose(4,4,0,0,1.071,.91),offset:.15,easing:ease},
          {transform:pose(-h*.91,1,-swing,-swing*.31,1.09),offset:.44,easing:'ease-in-out'},
          {transform:pose(-h,2,swing,swing*.33,1.113),offset:.61,easing:'ease-in-out'},
          {transform:pose(-h-3,0,-swing*.55,-swing*.16,1.13),offset:.77,easing:'ease-in-out'},
          {transform:pose(-h-6,0,0,0,1.149),offset:1}],power.wind,'linear');
        from(cap,{transform:hing(0)},power.wind);
        from(shadow,{opacity:'.36',scale:'.75'},power.wind);lit('wind',tier);return;
      }
      play(capsule,[{transform:s,offset:0,easing:'ease-in'},
        {transform:pose(2,7,dir*5,dir,1.07,.91),offset:.18,easing:ease},
        {transform:pose(n===2?-19:-12,-5,-dir*10,-dir*3,1.08,1.06),offset:.55,easing:'ease-in-out'},
        {transform:poseFor(n)}],470,'linear');
      from(cap,{transform:hing(0)},365);
      play(shadow,[{opacity:.64,scale:'1'},{opacity:.39,scale:'.86',offset:.55},{opacity:.64,scale:'1'}],470);
      lit('tap','common',n);
    }
    function open(tier,still){
      if(still){stop();return;}
      const top=getComputedStyle(cap).transform,body=getComputedStyle(capsule).transform;
      const power=looks[tier],y=compact()?10:14,duration=power.split*2+430;
      play(cap,[{transform:top,opacity:1,offset:0,easing:ease},
        {transform:hing(-power.tilt,-y-5,-16),opacity:1,offset:power.split/duration,easing:'ease-in-out'},
        {transform:hing(-41,-y,-12),opacity:1}],duration,'linear');
      play(capsule,[{transform:body,offset:0,easing:ease},
        {transform:pose(-lift()*.48,5,0,0,1.173),offset:.16,easing:'ease-in'},
        {transform:pose(6,2,0,0,1.066,.936),offset:.65,easing:ease},
        {transform:pose(-3,-1,0,0,1.007,1.015),offset:.82,easing:'ease-in-out'},
        {transform:pose(0)}],duration,'linear');
      from(shadow,{opacity:'.66',scale:'1'},duration,'ease-in-out');
      lit('lift',tier);
    }
    function present(tier){
      appliance.style.setProperty('--relic-arrival',`${looks[tier].arrival}ms`);
      appliance.dataset.liveReward='';
      award=null;
    }
    function celebrate(tier){preload();lit('prize',tier);}
    return {preload,synthesize,restore,tap,open,present,celebrate,stop,destroy(){stop();resize.disconnect();}};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,chargeMs,scanMs,lockMs,contactMs,motes});
})();
