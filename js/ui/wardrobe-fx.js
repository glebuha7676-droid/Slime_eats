/* One time-based light pass and a compositor-driven toy chest. Light and
 * particles are computed spatially, not drawn from enlarged raster sprites. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{wind:520,split:298,arrival:750,hold:630,settle:1360,tilt:48,glow:.33,cue:'homeRewardBurst',rgb:'97,245,191',ink:'231,255,245'},
    rare:{wind:630,split:337,arrival:830,hold:690,settle:1460,tilt:58,glow:.47,cue:'machineReady',rgb:'76,196,255',ink:'225,252,255'},
    epic:{wind:780,split:389,arrival:910,hold:765,settle:1550,tilt:64,glow:.60,cue:'epic',rgb:'183,105,255',ink:'255,227,255'},
    legendary:{wind:970,split:441,arrival:1020,hold:880,settle:1700,tilt:68,glow:.74,cue:'evolutionReady',rgb:'255,190,57',ink:'255,253,198'}
  });
  const chargeMs=1850, scanMs=440, lockMs=1120, contactMs=1430;
  const motes=Object.freeze({
    common:'assets/ui/wardrobe/fx/mote-common.webp',
    rare:'assets/ui/wardrobe/fx/mote-rare.webp',
    epic:'assets/ui/wardrobe/fx/mote-epic.webp',
    legendary:'assets/ui/wardrobe/fx/mote-legendary.webp'
  });
  // Fixed examples, never derived from the pending reward, the owned items,
  // the available pool or the prize roll. They illustrate the synthesis only.
  const blueprints=['round','moustache','aviator','visor','pirate']
    .map(id=>[id,`assets/ui/wardrobe/accessories/${id}.webp`]);
  const formations={
    common:[[-.74,.19,'common'],[.76,.08,'common'],[-.65,-.50,'rare'],[.57,-.60,'common']],
    rare:[[-1.02,.16,'rare'],[-.83,-.35,'rare'],[.84,-.38,'rare'],[1.02,.19,'rare'],[.63,.66,'common']],
    epic:[[-.96,.11,'epic'],[-.66,-.63,'epic'],[-.64,.63,'common'],[.97,-.14,'epic'],[.83,.56,'epic'],[.44,-.69,'epic']],
    legendary:[[-1.03,.22,'legendary'],[-.82,-.26,'legendary'],[-.56,-.68,'legendary'],[0,-.89,'legendary'],[.56,-.68,'legendary'],[.83,-.26,'legendary'],[1.03,.22,'legendary'],[.71,.66,'common']]
  };
  const sprites=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function preload(){
    for(const [key,src] of [...Object.entries(motes),...blueprints]){
      if(sprites.has(key))continue;
      const image=new Image();image.decoding='async';image.src=src;sprites.set(key,image);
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
    const live=new Map();let frame=0,restTimer=0,paint=null,dock=null;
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
      clearLight();dock=null;paint={mode,tier,tap,since:performance.now(),flashAt:null};
      frame=requestAnimationFrame(draw);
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
      if(!prizeTile.offsetWidth)return [w*.5,h*.46];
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
    function gather(t,{x,y,r,sockets,duration,count=13,start=0,stagger=32}){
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
        const miniature=i%3!==2,shape=miniature?blueprints[(i-(i/3|0))%blueprints.length][0]:i%2?'rare':'common';
        const scale=miniature?Math.max(22,Math.min(39,r*.27+jitter*6)):12+jitter*7;
        const size=scale*(.46+.54*smooth(q/.31))*(1-.82*smooth((q-.71)/.29));
        const glimmer=pulse(q,.34,.58,.88);
        halo(px,py,size*.75,1,neutral,a*(.55+glimmer*.24));
        star(shape,px,py,size,side*(q*(miniature?.30:.61)+band*.12),a);
      }
    }
    function beamLeaf(x,y,r,angle,width,color,a){
      if(a<.018)return;
      c.save();c.translate(x,y);c.rotate(angle);
      const fade=c.createLinearGradient(0,0,r,0);
      fade.addColorStop(0,`rgba(${color},0)`);
      fade.addColorStop(.24,`rgba(${color},${a})`);
      fade.addColorStop(.72,`rgba(${color},${a*.21})`);
      fade.addColorStop(1,`rgba(${color},0)`);
      c.fillStyle=fade;c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(r*.52,-width,r,0);c.quadraticCurveTo(r*.48,width,0,0);c.fill();c.restore();
    }
    function displayReward(t,age,tier,w,h,r,emitterY){
      const p=looks[tier],[x,y]=awardPoint(w,h),s=Math.min(w*.35,h*.31,r*1.04);
      // The first sprite comes through only after the lid has visibly separated.
      // The strong, single flash is synchronized to the actual DOM reveal.
      const flash=age===null?0:pulse(Math.max(age,0)+34,0,90,550);
      const steady=age===null?0:smooth(age/230);
      const drift=age===null?0:Math.min(age,1e9);
      const openGlow=pulse(t,85,220,p.split+110)*.26;
      glassLight(x,emitterY,s*.66,.57,p.rgb,openGlow,p.ink);
      glassLight(x,y+s*.12,s*1.62,.86,p.rgb,steady*(.24+p.glow*.19)+flash*(.62+p.glow*.27),p.ink);
      if(steady||flash){
        const arms={common:3,rare:4,epic:5,legendary:7}[tier];
        const pan=drift*.00018;
        for(let i=0;i<arms;i++){
          const angle=-2.87+5.62*i/arms+Math.sin(pan+i*.65)*.11;
          beamLeaf(x,y,s*(.89+i%3*.17),angle,s*(.072+i%2*.026),p.ink,(steady*.13+flash*.53)*(.78+(i%3)*.10));
        }
      }
      const art=formations[tier];
      for(let i=0;i<art.length;i++){
        const [u,v,shape]=art[i],start=91+i*10;
        if(t<start)continue;
        const q=clamp((t-start)/(p.split-start+155+i*14)),easeOut=1-(1-q)**2.4;
        const hang=smooth((q-.75)/.25),world=drift/(tier==='legendary'?514:tier==='epic'?590:675);
        const dir=u<0?-1:1, k=noise(i,9);
        const bx=mix(x+u*s*.17,x+u*s,easeOut)+dir*Math.sin(q*Math.PI)*s*.23+Math.sin(world*.82+i*1.4)*s*.040*hang;
        const by=mix(emitterY,y+v*s,easeOut)-Math.sin(q*Math.PI)*s*(.22+i%3*.05)+Math.sin(world+i*.74)*s*.058*hang;
        const px=Math.max(15,Math.min(w-15,bx)),py=Math.max(Math.min(h*.35,36),Math.min(h*.78,by));
        const sparkle=(.5+.5*Math.sin(world*.86+i*1.73))**7;
        const a=smooth(q/.23)*(.70+sparkle*.30);
        const size=(shape==='common'?18:tier==='legendary'?29:tier==='epic'?24:19)*(1-k*.22)*(.36+.64*easeOut);
        halo(px,py,size*.80,.93,p.rgb,a*(.44+sparkle*.32+flash*.19));
        star(shape,px,py,size,dir*(.11+.22*q)+Math.sin(world+i)*.12*hang,a);
      }
    }
    function draw(now){
      frame=0;
      if(!paint||!appliance.isConnected||document.hidden||reduce.matches){paint=null;c.clearRect(0,0,canvas.width,canvas.height);return;}
      const {mode,tier,tap,since,flashAt,restored}=paint,t=now-since;
      if(mode==='opening'&&appliance.dataset.phase==='collect'){clearLight();return;}
      if(mode==='opening'&&restored&&appliance.dataset.phase!=='reveal'){clearLight();return;}
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h){paint=null;return;}
      const d=Math.min(devicePixelRatio||1,1.55),px=Math.round(w*d),py=Math.round(h*d);
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;dock=null;}
      dock ||= fit();
      c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
      const [x,floor]=dock?.landing??[w*.5,h*.735];
      const sockets=dock?.sockets??[[x,floor],[x-w*.25,floor],[x+w*.25,floor]];
      const r=Math.min((dock?.dw??w*.79)*.50,h*.40), cradle=floor-Math.min(w*.16,h*.18);
      const power=looks[tier];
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
      } else if(mode==='opening'){
        const sourceY=capsule.offsetTop+capsule.offsetHeight*.63-lift()*.47;
        const age=flashAt===null?null:Math.max(0,now-flashAt);
        displayReward(t,age,tier,w,h,r,sourceY);
        c.globalCompositeOperation='source-over';
        if(age===null||age<power.settle)frame=requestAnimationFrame(draw);
        else restTimer=setTimeout(()=>{restTimer=0;frame=requestAnimationFrame(draw);},40);
        return;
      }
      c.globalCompositeOperation='source-over';
      if(t<end)frame=requestAnimationFrame(draw);else {c.clearRect(0,0,w,h);paint=null;}
    }
    function clearLight(){
      if(frame)cancelAnimationFrame(frame);
      if(restTimer)clearTimeout(restTimer);
      frame=restTimer=0;paint=null;
      c?.clearRect(0,0,canvas.width,canvas.height);
    }
    function stop(){
      for(const a of live.values())a.cancel();live.clear();
      clearLight();
      delete appliance.dataset.liveSynthesis;delete appliance.dataset.liveReward;delete appliance.dataset.idleReward;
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
        from(shadow,{opacity:'.36',scale:'.75'},power.wind);clearLight();return;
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
      const power=looks[tier],y=compact()?10:14,duration=power.split+430;
      play(cap,[{transform:top,opacity:1,offset:0,easing:ease},
        {transform:hing(-power.tilt,-y-5,-16),opacity:1,offset:Math.min(155,power.split*.46)/duration,easing:'ease-in-out'},
        {transform:hing(-41,-y,-12),opacity:1}],duration,'linear');
      play(capsule,[{transform:body,offset:0,easing:ease},
        {transform:pose(-lift()*.48,5,0,0,1.173),offset:.16,easing:'ease-in'},
        {transform:pose(6,2,0,0,1.066,.936),offset:.65,easing:ease},
        {transform:pose(-3,-1,0,0,1.007,1.015),offset:.82,easing:'ease-in-out'},
        {transform:pose(0)}],duration,'linear');
      from(shadow,{opacity:'.66',scale:'1'},duration,'ease-in-out');
      lit('opening',tier);
    }
    function present(tier){
      appliance.style.setProperty('--relic-arrival',`${looks[tier].arrival}ms`);
      appliance.dataset.liveReward='';appliance.dataset.idleReward='';
      award=null;
      if(paint?.mode==='opening')paint.flashAt=performance.now();
      else idleReward(tier);
    }
    function idleReward(tier){
      if(reduce.matches||document.hidden||!looks[tier]||!appliance.clientWidth)return;
      preload();lit('opening',tier);
      if(!paint)return;
      const age=looks[tier].settle+200;
      paint.restored=true;paint.since-=age;paint.flashAt=performance.now()-age;
      appliance.dataset.idleReward='';
    }
    function resumeReward(){
      if(document.hidden||reduce.matches){clearLight();return;}
      if(appliance.dataset.phase==='reveal'&&paint?.flashAt==null)idleReward(appliance.dataset.rarity);
    }
    document.addEventListener('visibilitychange',resumeReward);
    reduce.addEventListener('change',resumeReward);
    return {preload,synthesize,restore,tap,open,present,idleReward,stop,destroy(){
      stop();resize.disconnect();
      document.removeEventListener('visibilitychange',resumeReward);
      reduce.removeEventListener('change',resumeReward);
    }};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,chargeMs,scanMs,lockMs,contactMs,motes});
})();
