/* One time-based light pass and a compositor-driven toy chest. Light and
 * particles are computed spatially, not drawn from enlarged raster sprites. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{count:17,reveal:780,reach:.67,cue:'homeRewardBurst',rgb:'97,245,191',ink:'231,255,245',arms:2},
    rare:{count:23,reveal:920,reach:.87,cue:'machineReady',rgb:'67,189,255',ink:'220,250,255',arms:2},
    epic:{count:29,reveal:1060,reach:.98,cue:'epic',rgb:'176,97,253',ink:'251,221,255',arms:3},
    legendary:{count:37,reveal:1260,reach:1.12,cue:'evolutionReady',rgb:'255,185,54',ink:'255,253,198',arms:5}
  });
  const chargeMs=1730, windupMs=600, splitMs=108;
  const motes=Object.freeze({
    common:'assets/ui/wardrobe/fx/mote-common.webp',
    rare:'assets/ui/wardrobe/fx/mote-rare.webp',
    epic:'assets/ui/wardrobe/fx/mote-epic.webp',
    legendary:'assets/ui/wardrobe/fx/mote-legendary.webp'
  });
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
    const live=new Map();let frame=0,paint=null;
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
      paint={mode,tier,tap,since:performance.now()};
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
    function ring(x,y,r,flatten,ink,a,thickness=1){
      if(r<1||a<.01)return;
      c.strokeStyle=`rgba(${ink},${a})`;c.lineWidth=thickness;
      c.beginPath();c.ellipse(x,y,r,r*flatten,0,0,Math.PI*2);c.stroke();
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
    function ribbon(x,y,tx,ty,bend,width,color,core,a){
      if(a<=.01||Math.abs(tx-x)+Math.abs(ty-y)<2)return;
      const dx=tx-x,dy=ty-y;
      const g=c.createLinearGradient(x,y,tx,ty);
      g.addColorStop(0,`rgba(${core},0)`);
      g.addColorStop(.24,`rgba(${core},${a})`);
      g.addColorStop(.62,`rgba(${color},${a*.78})`);
      g.addColorStop(1,`rgba(${color},0)`);
      c.fillStyle=g;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+dx*.42+bend,y+dy*.39,tx,ty);
      c.quadraticCurveTo(x+dx*.42+bend-width,y+dy*.39+width*.30,x,y);c.fill();
    }
    function draw(now){
      frame=0;
      if(!paint||!appliance.isConnected||document.hidden){paint=null;c.clearRect(0,0,canvas.width,canvas.height);return;}
      const {mode,tier,tap,since}=paint,t=now-since;
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h){paint=null;return;}
      const d=Math.min(devicePixelRatio||1,1.55),px=Math.round(w*d),py=Math.round(h*d);
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;}
      c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
      const x=w*.5, floor=h*.735, r=Math.min(w*.395,h*.41), cradle=floor-Math.min(w*.16,h*.18);
      const seedY=cradle-lift()*.75, power=looks[tier], {rgb,ink}=power;
      let end=0;
      if(mode==='synth'){
        end=chargeMs+260;
        const powerUp=pulse(t,0,250,1240),condense=pulse(t,160,675,1140),land=t-1280;
        halo(x,floor,r*1.35,.49,neutral,powerUp*.56);
        ring(x,floor,r*.84,.26,white,powerUp*.7,1.6);
        ring(x,floor,r*(.5+.43*smooth(t/450)),.26,neutral,powerUp*.46,3.8);
        halo(x,seedY,r*1.06,.83,neutral,condense*.51);
        const horizontal=r*(.33+.39*smooth((t-280)/440));
        const scan=pulse(t,300,610,920), scanY=seedY+r*(.29-.67*smooth((t-340)/540));
        halo(x,scanY,horizontal,.103,white,scan*.71);
        for(let i=0;i<33;i++){
          const start=i*13+34, ds=(t-start)/(735+noise(i,5)*265);
          if(ds<=0||ds>=1)continue;
          const q=smooth(ds),a0=i*2.399963,angle=a0+2.55*q;
          const dist=r*(.26+noise(i,2)*.69)*mix(1,.26,q);
          const sx=x+Math.cos(angle)*dist,sy=mix(floor,seedY+Math.sin(a0*2)*r*.23,q)+Math.sin(angle)*dist*.17;
          spark(sx,sy,1+noise(i,4)*2.1,Math.sin(angle)*3,-5-8*q,neutral,Math.sin(Math.PI*ds)*.91,white);
        }
        if(land>0){
          const q=smooth(land/535), fade=(1-q)*smooth(land/42);
          halo(x,floor,r*(.59+.83*q),.21,white,fade*.56);
          ring(x,floor,r*(.35+.90*q),.27,white,fade*.82,1.7);
          ring(x,floor,r*(.24+.80*q),.25,neutral,fade*.55,3.2);
          for(let i=0;i<18;i++){
            const a=i*2.399963,dist=r*q*(.72+noise(i,7)*.44),height=Math.sin(Math.PI*q)*r*.18;
            spark(x+Math.cos(a)*dist,floor+Math.sin(a)*dist*.22-height,1.65,
              Math.cos(a)*7,Math.sin(a)*4-2,neutral,fade,white);
          }
        }
      } else if(mode==='tap'){
        end=610;
        const q=smooth(t/590),a=pulse(t,0,88,550);
        halo(x,cradle,r*.71,.23,white,a*(.35+tap*.12));
        ring(x,floor,r*(.48+.38*q),.25,neutral,a*.52);
        for(let i=0;i<5+tap*3;i++){
          const angle=i*2.399963,dx=Math.sin(angle)*r*(.36+q*.49),dy=Math.cos(angle)*r*.28*q;
          spark(x+dx,cradle+dy-r*q*.43,1.3+noise(i,1)*1.5,dx*.14,-6,neutral,a*.86,white);
        }
      } else if(mode==='wind'){
        end=windupMs;
        const q=smooth((t-100)/(windupMs-100)), y=mix(cradle,cradle-lift()*.49,q);
        halo(x,floor,r*.93,.36,rgb,q*.66);
        ring(x,floor,r*(.78+.12*q),.255,ink,q*.74,1.4);
        halo(x,y,r*(.64+.57*q),.37,rgb,q*.73);
        halo(x,y,r*.70,.102,ink,q*.98);
        halo(x,y-2,r*.46,.058,ink,q*.82);
        for(let i=0;i<18;i++){
          const angle=i*2.399963+q*2.1,dist=r*mix(.91,.42,q)*(1-noise(i,8)*.22);
          spark(x+Math.cos(angle)*dist,y+Math.sin(angle)*dist*.44,1.2+q*1.5,
            -Math.sin(angle)*9,Math.cos(angle)*5,rgb,q*(.35+noise(i,9)*.58),ink);
        }
      } else {
        end=power.reveal+380;
        const y=cradle-lift()*.39, rise=smooth(t/power.reveal), spread=power.reach;
        const flash=pulse(t,0,73,340), lingering=pulse(t,18,256,end), ripple=smooth(t/520);
        halo(x,y,r*(.73+ripple*.44),.76,ink,flash*.86);
        halo(x,y-r*.22*rise,r*(.57+rise*.91)*spread,.91,rgb,lingering*.75);
        halo(x,y,r*(.70+ripple*.63),.14,ink,flash*.58);
        ring(x,floor,r*(.43+.75*ripple),.25,rgb,pulse(t,26,129,565)*.75,2);
        if(tier==='legendary')ring(x,floor,r*(.20+1.02*smooth((t-139)/625)),.26,ink,pulse(t,139,289,780)*.52,1.4);
        // A brief, directionally composed fan: mint ripples outward, sapphire
        // sends two jets, violet curls, and gold opens upward like a crown.
        for(let i=0;i<power.arms;i++){
          const dly=i*(tier==='legendary'?25:35),q=smooth((t-dly)/465), side=i%2?1:-1;
          const f=pulse(t,dly,105+dly,534+dly);
          const height=tier==='legendary'?(i===4?1.38:.79+i*.11):tier==='epic'?.52+i*.15:tier==='rare'?.71:.23;
          const span=tier==='legendary'?(i===4?.16:.53+i*.085):tier==='rare'?.93:.67+(i%3)*.10;
          const dx=side*r*q*span*spread,dy=-r*q*height*spread;
          ribbon(x+side*7,y+6,x+dx,y+dy,side*r*q*(tier==='epic'?.36:.18),
            side*r*(tier==='legendary'?.075:.058),rgb,ink,f*(tier==='legendary'?.81:.59));
        }
        for(let i=0;i<power.count;i++){
          const dly=(i%power.arms)*34+noise(i,3)*68;
          const k=(t-dly)/(555+noise(i,4)*465);if(k<=0||k>=1)continue;
          const z=1-Math.pow(1-k,2.4),seed=i*2.399963;
          const angle=seed+(tier==='epic'?z*1.43:tier==='legendary'?.34*z:0);
          const len=r*spread*(.43+noise(i,5)*.81), side=i%2?1:-1;
          const sx=x+Math.cos(angle)*z*len,sy=y+Math.sin(angle)*z*len*.62-z*r*.53+k*k*r*.27;
          const alpha=Math.pow(1-k,1.15)*smooth(k/.11);
          const dx=Math.cos(angle)*16*(1-k)+side*ripple,dy=(Math.sin(angle)*9-6)*(1-k);
          const rad=(tier==='legendary'?3.7:2.65)*mix(.38,1,noise(i,7))*(1-k*.42);
          spark(sx,sy,rad,dx,dy,rgb,alpha,ink);
        }
        for(let i=0;i<power.arms;i++){
          const q=smooth((t-i*38)/750),a=pulse(t,i*38,132+i*38,668+i*44)*.5;
          const angle=(i+1)*Math.PI*1.52/power.arms+Math.PI*.75;
          const tx=x+Math.cos(angle)*r*q*spread,ty=y+Math.sin(angle)*r*q-r*q*.25;
          halo(tx,ty,r*(.18+q*.23),.63,rgb,a);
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
      restore(0,false);lit('synth');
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
      const y=compact()?31:45;
      play(cap,[{transform:top,opacity:1,offset:0,easing:ease},
        {transform:hing(-61,-y,-16),opacity:1,offset:.43,easing:'ease-in-out'},
        {transform:hing(-53,-y*.9,-18),opacity:.86}],720,'linear');
      play(capsule,[{transform:body,offset:0,easing:ease},{transform:pose(-lift()*.44,5,0,0,1.17),offset:.15,easing:'ease-in-out'},
        {transform:pose(5,2,0,0,1.055,.946),offset:.68,easing:ease},{transform:pose(0)}],750,'linear');
      from(shadow,{opacity:'.66',scale:'1'},750,'ease-in-out');
      lit('reveal',tier);
    }
    return {synthesize,restore,tap,open,stop};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,chargeMs,windupMs,splitMs,motes});
})();
