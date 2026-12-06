/* A raster stage: compositor-driven shell with a hinge, and a bounded additive
 * light pass using painted textures. No sprite-frame playback or idle RAF. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{count:5,reveal:760,reach:.64,cue:'homeRewardBurst',glow:.55},
    rare:{count:7,reveal:900,reach:.80,cue:'machineReady',glow:.66},
    epic:{count:9,reveal:1060,reach:.92,cue:'epic',glow:.78},
    legendary:{count:12,reveal:1240,reach:1.04,cue:'evolutionReady',glow:.90}
  });
  const chargeMs=1490, windupMs=385, splitMs=255;
  const tiers=Object.keys(looks);
  const motes=Object.freeze({
    common:'assets/ui/wardrobe/fx/mote-common.webp',
    rare:'assets/ui/wardrobe/fx/mote-rare.webp',
    epic:'assets/ui/wardrobe/fx/mote-epic.webp',
    legendary:'assets/ui/wardrobe/fx/mote-legendary.webp',
  });
  const auras=Object.freeze({
    common:'assets/ui/wardrobe/fx/aura-common.webp',
    rare:'assets/ui/wardrobe/fx/aura-rare.webp',
    epic:'assets/ui/wardrobe/fx/aura-epic.webp',
    legendary:'assets/ui/wardrobe/fx/aura-legendary.webp',
  });
  const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
  const wave=(t,i,j,k)=>smooth((t-i)/(j-i))*(1-smooth((t-j)/(k-j)));
  const image=src=>{const img=new Image();img.decoding='async';img.src=src;return img;};
  let atlas,halfGlows,glints,neutralSpark;
  function resources(){
    atlas ||= image('assets/ui/wardrobe/fx/painted-energy.webp');
    neutralSpark ||= image('assets/ui/wardrobe/fx/spark-mint.webp');
    halfGlows ||= Object.fromEntries(tiers.map(t=>[t,image(auras[t])]));
    glints ||= Object.fromEntries(tiers.map(t=>[t,image(motes[t])]));
  }
  function mount(appliance){
    const $=sel=>appliance.querySelector(sel);
    const capsule=$('.wardrobe-capsule'), imprint=$('.wardrobe-case-imprint');
    const shell=$('.wardrobe-capsule-shell'), cap=$('.wardrobe-capsule-top');
    const seam=$('.wardrobe-capsule-seam');
    const canvas=$('.wardrobe-energy');
    const ctx=canvas.getContext('2d',{alpha:true});
    const live=new Map();let frame=0,paint=null;
    const bez='cubic-bezier(.15,.64,.27,1)';
    function play(node,frames,duration,easing=bez){
      live.get(node)?.cancel();
      if(!node.animate)return;
      live.set(node,node.animate(frames,{duration,easing,fill:'both'}));
    }
    function from(node,to,duration,easing=bez){
      const style=getComputedStyle(node),before={};
      for(const key of Object.keys(to))before[key]=style[key];
      play(node,[before,to],duration,easing);
    }
    const pose=(y,rx=0,ry=0,rz=0,sx=1,sy=sx)=>`translate3d(0,${y}px,0) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sx},${sy})`;
    const hinge=(angle,y=0)=>`translate3d(0,${y}px,0) rotateX(${angle}deg)`;
    const poseFor=n=>n===2?pose(-5,3,-8,-2,1.06):n===1?pose(-2,-2,3,.8,1.025):pose(0);
    const hingeFor=n=>hinge(n===2?-23:n===1?-6:0,n===2?-7:n===1?-1:0);
    const tapsound=[0,37,93]; // flash origins travel up from the latch, not from the screen.
    function lit(mode,tier='common',tap=0){
      if(!ctx)return;
      resources();paint={mode,tier,tap,since:performance.now()};
      if(!frame)frame=requestAnimationFrame(draw);
    }
    function picture(img,x,y,w,h,alpha,angle=0,tile=-1,flip=false){
      if(!img?.naturalWidth||alpha<=.005||w<=0||h<=0)return;
      ctx.save();ctx.translate(x,y);if(angle)ctx.rotate(angle);if(flip)ctx.scale(-1,1);
      ctx.globalAlpha=Math.min(alpha,1);
      if(tile<0)ctx.drawImage(img,-w/2,-h/2,w,h);
      else {
        const sw=img.naturalWidth/5;
        ctx.drawImage(img,sw*tile,0,sw,img.naturalHeight,-w/2,-h/2,w,h);
      }
      ctx.restore();
    }
    function draw(now){
      frame=0;if(!paint||!appliance.isConnected||document.hidden){paint=null;return;}
      const {mode,tier,tap,since}=paint,t=now-since;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h){paint=null;return;}
      const dpr=Math.min(devicePixelRatio||1,1.65);
      const px=Math.round(w*dpr),py=Math.round(h*dpr);
      if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      ctx.globalCompositeOperation='lighter';
      const x=w*.5, y=h*.677, color=tiers.indexOf(tier)+1, unit=Math.min(w,h)*.69;
      let end=0;
      if(mode==='synth'){
        end=chargeMs+45;
        const beam=wave(t,75,405,1190),weld=wave(t,395,870,1370);
        // Long, diffused shafts use the same painted flame texture, elongated and reflected.
        picture(atlas,x,h*(.05+.28*smooth(t/500)),unit*(.29+.12*beam),h*.76,beam*.65,0,0);
        picture(atlas,x,h*(.015+.25*smooth(t/515)),unit*.14,h*.65,beam*.67,0,0,true);
        picture(atlas,x,y+unit*.25,unit*(.8+.30*weld),unit*.26,weld*.63,0,0);
        picture(halfGlows.common,x,h*.045,unit*.90,unit*.26,beam*.94);
        for(let i=0;i<5;i++){
          const q=smooth((t-250-i*58)/595);
          picture(neutralSpark,x+Math.sin(i*2.9+q*3)*w*.19*q,h*.07+(y-h*.07)*q,11+3*(i%2),17,wave(t,190+i*58,510+i*67,940+i*68)*.78);
        }
      } else if(mode==='tap'||mode==='wind'){
        end=mode==='tap'?600:windupMs;
        const b=mode==='tap'?wave(t,0,104,550):smooth(t/270);
        const boost=.42+tap*.17, spread=mode==='tap'?smooth(t/540):0;
        picture(halfGlows.common,x,y-4,unit*(.73+.24*spread),unit*.28,b*boost);
        picture(atlas,x,y+unit*.16,unit*(.62+spread*.55),unit*.20,b*boost,.03,0);
        for(let i=0;i<tap+2;i++){
          const q=smooth((t-tapsound[i%3])/490),side=i%2?1:-1;
          picture(neutralSpark,x+side*unit*(.18+.41*q),y-unit*(.4+.22*(i%2))*q,
            11+(i%3)*3,13,b*(1-q*.56)*1.13,q*side);
        }
      } else {
        const profile=looks[tier], p=smooth(t/profile.reveal);
        end=profile.reveal+175;
        const flare=wave(t,0,120,680),soft=wave(t,25,245,end);
        const spread=profile.reach;
        picture(halfGlows[tier],x,y-unit*(.01+.41*p),unit*(.70+1.43*p)*spread,
          unit*(.35+1.11*p)*spread,soft*profile.glow);
        // Mint stays low and soft, blue opens like wings, violet curls, gold blooms upward.
        for(let i=0;i<(tier==='legendary'?4:tier==='common'?1:2);i++){
          const delayed=t-i*82,side=i%2?-1:1, q=smooth(delayed/(460+i*90));
          const f=wave(delayed,0,125+i*12,650+i*83);
          const angle=tier==='common'?.04:tier==='rare'?side*(.83+q*.17):tier==='epic'?side*(.44+q*.86):side*(.16+q*.45);
          picture(atlas,x+(tier==='common'?0:side*q*unit*(.30+i*.085)),y-unit*(.10+q*(i>=2?.89:.48)),
            unit*(.44+q*.66)*spread,unit*(.20+q*(tier==='legendary'?1.06:.71)),f*profile.glow*.72,angle,color,i%2===1);
        }
        // Exactly one localized soft flash, behind the object. No repeated white strobe.
        picture(halfGlows[tier],x,y-9,unit*(.59+.42*p),unit*.37,flare*.76);
        for(let i=0;i<profile.count;i++){
          const seed=i*2.399963,dt=t-i*(tier==='legendary'?26:19),q=smooth(dt/(660+(i%3)*72));
          const radius=unit*spread*(.54+i%3*.15), angle=seed+(tier==='epic'?q*.68:0);
          const gx=x+Math.sin(angle)*q*radius,gy=y+Math.cos(angle)*q*radius*.73-q*unit*.33;
          const size=(tier==='legendary'?22:tier==='common'?13:17)*(1-i%4*.11)*(1-q*.38);
          picture(tier==='common'?neutralSpark:glints[tier],gx,gy,size,size,wave(dt,14,174,790)*(.65+i%3*.15),q*seed*.15);
        }
      }
      ctx.globalCompositeOperation='source-over';
      if(t<end)frame=requestAnimationFrame(draw);else {ctx.clearRect(0,0,w,h);paint=null;}
    }
    function stop(){
      for(const a of live.values())a.cancel();live.clear();
      if(frame)cancelAnimationFrame(frame);frame=0;paint=null;
      ctx?.clearRect(0,0,canvas.width,canvas.height);
      delete appliance.dataset.liveSynthesis;
    }
    function restore(taps,still){
      stop();appliance.dataset.liveSynthesis='';
      shell.style.opacity='1';imprint.style.opacity='0';
      capsule.style.transform=still?pose(0):poseFor(taps);
      cap.style.transform=still?hinge(0):hingeFor(taps);
      seam.style.opacity=String(taps*.29);
    }
    function synthesize(){
      restore(0,false);lit('synth');
      play(appliance,[{transform:'scale(1)'},{transform:'scale(1.047)',offset:.75},{transform:'scale(1.033)'}],chargeMs,bez);
      play(capsule,[
        {transform:pose(-23,-2,-9,-2,.85),offset:0},
        {transform:pose(-17,5,4,2,.97),offset:.60},
        {transform:pose(2,5,0,0,1.045,.94),offset:.86,easing:'ease-out'},
        {transform:pose(0)}
      ],chargeMs,'ease-in-out');
      play(imprint,[{opacity:0,offset:0},{opacity:0,offset:.21},
        {opacity:.84,offset:.42},{opacity:.83,offset:.54},{opacity:0,offset:.86},{opacity:0}],chargeMs,'ease-in-out');
      play(shell,[{opacity:0,offset:0},{opacity:0,offset:.45},{opacity:1,offset:.75},{opacity:1}],chargeMs,'ease-in-out');
    }
    function tap(n,still){
      if(still){restore(Math.min(n,2),true);return;}
      const s=getComputedStyle(capsule).transform, dir=n===1?-1:1;
      play(capsule,[
        {transform:s,offset:0},
        {transform:pose(2,7,dir*5,dir*1.6,1.06,.94),offset:.22,easing:bez},
        {transform:pose(n===3?-11:-8,-6,-dir*9,-dir*2.6,1.085,1.075),offset:.56,easing:'ease-in-out'},
        {transform:n===3?pose(-9,-5,0,0,1.086):poseFor(n)}
      ],n===3?windupMs:440,'ease-in-out');
      from(cap,{transform:n===3?hinge(-29,-9):hingeFor(n)},n===3?windupMs:370);
      from(seam,{opacity:n===3?'.90':String(n*.29)},280);
      lit(n===3?'wind':'tap','common',n);
    }
    function open(tier,still){
      if(still){stop();return;}
      const s=getComputedStyle(cap).transform;
      play(cap,[
        {transform:s,opacity:1,offset:0,easing:bez},
        {transform:hinge(-68,-37),opacity:1,offset:.62,easing:'ease-in-out'},
        {transform:hinge(-60,-32),opacity:.60}
      ],570,'ease-in-out');
      from(seam,{opacity:'0'},splitMs);
      lit('reveal',tier);
    }
    return {preload:resources,synthesize,restore,tap,open,stop};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,chargeMs,windupMs,splitMs,motes});
})();
