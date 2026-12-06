/* The chamber is a raster stage. Only its opacity and transforms animate. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{count:5,reveal:960,reach:.65,twist:.24,cue:'homeRewardBurst',glow:.66,spread:.88},
    rare:{count:7,reveal:1080,reach:.86,twist:.75,cue:'machineReady',glow:.76,spread:1.04},
    epic:{count:9,reveal:1200,reach:.97,twist:1.38,cue:'epic',glow:.85,spread:1.13},
    legendary:{count:11,reveal:1360,reach:1.06,twist:1.64,cue:'evolutionReady',glow:.98,spread:1.25}
  });
  // Every case is formed the same way. The reserved result first colours the seam.
  const scanAt=420,holdAt=1760,settleAt=2380,splitAt=3020,chargeMs=3480;
  const casePose=(y,sx=1,sy=sx)=>`translate3d(0,${y}px,0) scale(${sx},${sy})`;
  const auras=Object.freeze({
    common:'assets/ui/wardrobe/fx/aura-common.webp',
    rare:'assets/ui/wardrobe/fx/aura-rare.webp',
    epic:'assets/ui/wardrobe/fx/aura-epic.webp',
    legendary:'assets/ui/wardrobe/fx/aura-legendary.webp'
  });
  const motes=Object.freeze({
    common:'assets/ui/wardrobe/fx/mote-common.webp',
    rare:'assets/ui/wardrobe/fx/mote-rare.webp',
    epic:'assets/ui/wardrobe/fx/mote-epic.webp',
    legendary:'assets/ui/wardrobe/fx/mote-legendary.webp'
  });
  const polar=(angle,r,aspect=1)=>[Math.cos(angle)*r,Math.sin(angle)*r*aspect];
  const pose=([x,y],s=1,d=0)=>`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${d}deg) scale(${s})`;
  function mount(appliance){
    const glow=appliance.querySelector('.wardrobe-chamber-burst');
    const capsule=appliance.querySelector('.wardrobe-capsule');
    const imprint=appliance.querySelector('.wardrobe-case-imprint');
    const shell=appliance.querySelector('.wardrobe-capsule-shell');
    const lamps=appliance.querySelector('.wardrobe-machine-lamps');
    const lens=appliance.querySelector('.wardrobe-emitter-glow');
    const charge=appliance.querySelector('.wardrobe-charge-light');
    const ring=appliance.querySelector('.wardrobe-charge-ring');
    const beam=appliance.querySelector('.wardrobe-charge-beam');
    const waves=[...appliance.querySelectorAll('.wardrobe-reveal-wave')];
    const seam=appliance.querySelector('.wardrobe-capsule-seam');
    const cap=appliance.querySelector('.wardrobe-capsule-top');
    const base=appliance.querySelector('.wardrobe-capsule-bottom');
    const chamber=appliance.querySelector('.wardrobe-chamber');
    const bits=[...appliance.querySelectorAll('.wardrobe-mote')];
    const ornaments=[...appliance.querySelectorAll('.wardrobe-keepsake')];
    const live=new Set();
    function play(node,frames,options){
      const a=node.animate(frames,options);live.add(a);
      a.finished.then(()=>{if(!['forwards','both'].includes(options.fill))live.delete(a)},()=>live.delete(a));
      return a;
    }
    function stop(){
      for(const a of live)a.cancel();
      live.clear();
      delete appliance.dataset.liveSynthesis;
    }
    function prepare(tier){
      // Setting these while hidden is only a preload: no item image is in this layer.
      if(glow.getAttribute('src')!==auras[tier])glow.src=auras[tier];
      for(const bit of [...bits,...ornaments])if(bit.getAttribute('src')!==motes[tier])bit.src=motes[tier];
    }
    function synthesize(){
      stop();
      appliance.dataset.liveSynthesis='';
      play(appliance,[
        {transform:'scale(1)',offset:0},
        {transform:'scale(1.035)',offset:.28,easing:'ease-in-out'},
        {transform:'scale(1.075)',offset:.77},
        {transform:'scale(1.075)',offset:1}
      ],{duration:holdAt,fill:'forwards',easing:'ease-in-out'});
      play(lamps,[
        {opacity:0,offset:0},{opacity:.83,offset:.12},
        {opacity:.38,offset:.34},{opacity:.92,offset:.55},
        {opacity:.53,offset:.72},{opacity:.15,offset:.90},{opacity:0,offset:1}
      ],{duration:holdAt,easing:'ease-in-out'});
      play(lens,[
        {opacity:0,transform:'scale(.64)',offset:0},
        {opacity:.91,transform:'scale(1.06)',offset:.22},
        {opacity:.69,transform:'scale(.96)',offset:.65},
        {opacity:0,transform:'scale(.80)',offset:1}
      ],{duration:holdAt+160,easing:'ease-out'});
      play(beam,[
        {opacity:0,transform:'scale(.42,.06)',offset:0},
        {opacity:.76,transform:'scale(.72,.60)',offset:.17},
        {opacity:.93,transform:'scale(1,1)',offset:.31},
        {opacity:.74,transform:'scale(.93,.99)',offset:.57},
        {opacity:.51,transform:'scale(.67,.92)',offset:.78},
        {opacity:0,transform:'scale(.20,.71)',offset:1}
      ],{duration:holdAt+180,fill:'forwards',easing:'ease-in-out'});
      play(charge,[
        {opacity:0,transform:pose([0,5],.37),offset:0},
        {opacity:.71,transform:pose([0,0],.85),offset:.36},
        {opacity:.64,transform:pose([0,0],.91),offset:.66},
        {opacity:.18,transform:pose([0,0],.55)}
      ],{duration:holdAt+240,fill:'forwards',easing:'ease-in-out'});
      play(capsule,[
        {transform:casePose(4,.92),offset:0},
        {transform:casePose(0,1.035),offset:.68},
        {transform:casePose(12,1),offset:1}
      ],{duration:holdAt,fill:'forwards',easing:'ease-in-out'});
      play(imprint,[
        {opacity:0,clipPath:'inset(0 0 100% 0)',offset:0},
        {opacity:.87,clipPath:'inset(0 0 53% 0)',offset:.26},
        {opacity:.96,clipPath:'inset(0 0 0% 0)',offset:.57},
        {opacity:.84,clipPath:'inset(0 0 0% 0)',offset:.69},
        {opacity:0,clipPath:'inset(0 0 0% 0)',offset:1}
      ],{delay:scanAt,duration:1040,fill:'forwards',easing:'ease-in-out'});
      play(shell,[
        {opacity:0,offset:0},{opacity:.55,offset:.34},{opacity:1,offset:1}
      ],{delay:scanAt+475,duration:470,fill:'forwards',easing:'ease-in-out'});
      play(ring,[
        {opacity:0,transform:pose([0,33],.48),offset:0},
        {opacity:.45,transform:pose([0,33],.82),offset:.49},
        {opacity:.57,transform:pose([0,34],1),offset:.73},
        {opacity:.19,transform:pose([0,34],.81),offset:1}
      ],{duration:holdAt+210,fill:'forwards',easing:'ease-in-out'});
    }
    function hop(){
      const time=splitAt-holdAt;
      play(capsule,[
        {transform:casePose(12),offset:0,easing:'ease-in-out'},
        {transform:casePose(20,1.10,.88),offset:.16,easing:'cubic-bezier(.15,.55,.3,1)'},
        {transform:casePose(-27,1.03,1.12),offset:.43,easing:'ease-in-out'},
        {transform:casePose(-33,1.09,1.11),offset:.58,easing:'ease-in-out'},
        {transform:casePose(-17,1.12,1.07),offset:.84,easing:'ease-out'},
        {transform:casePose(-18,1.12),offset:1}
      ],{duration:time,fill:'forwards'});
    }
    function seal(tier){
      prepare(tier);
      const lock=splitAt-settleAt;
      play(charge,[{opacity:.18},{opacity:0}],{duration:lock,easing:'ease-out',fill:'forwards'});
      play(ring,[{opacity:.19},{opacity:0}],{duration:lock,easing:'ease-out',fill:'forwards'});
      play(seam,[
        {opacity:0,transform:'scaleX(.18)'},
        {opacity:.78,transform:'scaleX(.82)',offset:.66},
        {opacity:1,transform:'scaleX(1)'}
      ],{duration:lock,easing:'ease-in-out',fill:'forwards'});
      play(glow,[
        {opacity:0,transform:pose([0,-5],.42)},
        {opacity:.31,transform:pose([0,-17],.65)}
      ],{duration:lock,easing:'ease-in-out',fill:'forwards'});
    }
    function open(){
      // Let the launched item overlap the shell for part of its exit so it comes from inside.
      const dur=chargeMs-splitAt+200;
      play(cap,[
        {transform:'translateY(0)',opacity:1,offset:0},
        {transform:'translateY(-9px)',opacity:1,offset:.23,easing:'cubic-bezier(.16,.53,.27,1)'},
        {transform:'translate(-11px,-38px) rotate(-13deg)',opacity:.92,offset:.60},
        {transform:'translate(-20px,-52px) rotate(-19deg) scale(.93)',opacity:0}
      ],{duration:dur,fill:'forwards'});
      play(base,[
        {transform:'translateY(0)',opacity:1,offset:0},
        {transform:'translateY(5px)',opacity:1,offset:.23,easing:'cubic-bezier(.18,.56,.27,1)'},
        {transform:'translate(6px,23px) rotate(6deg)',opacity:.94,offset:.67},
        {transform:'translate(14px,32px) rotate(9deg) scale(.92)',opacity:0}
      ],{duration:dur,fill:'forwards'});
      play(seam,[
        {opacity:1,transform:'scale(1)'},
        {opacity:.86,transform:'scale(1.20,2.1)',offset:.41},
        {opacity:0,transform:'scale(1.37,.52)'}
      ],{duration:dur,easing:'ease-out',fill:'forwards'});
      play(glow,[
        {opacity:.31,transform:pose([0,-17],.65)},
        {opacity:.56,transform:pose([0,-7],.89)}
      ],{duration:chargeMs-splitAt,easing:'ease-in-out',fill:'forwards'});
    }
    function reveal(tier){
      prepare(tier);
      const {count,reveal,reach,twist,glow:peak,spread}=looks[tier],r=chamber.clientWidth*.44;
      play(glow,[
        {opacity:.56,transform:pose([0,-7],.89)},
        {opacity:peak,transform:pose([0,-3],spread),offset:.27},
        {opacity:.67,transform:pose([0,0],1)}
      ],{duration:reveal,easing:'cubic-bezier(.22,.62,.34,1)',fill:'forwards'});
      if(tier!=='common'){
        const rings=tier==='legendary'?[0,165]:[0];
        rings.forEach((delay,i)=>play(waves[i],[
          {opacity:0,transform:pose([0,0],.46)},
          {opacity:tier==='legendary'?.67:.47,transform:pose([0,0],.86),offset:.28},
          {opacity:0,transform:pose([0,0],tier==='legendary'?1.46:1.26)}
        ],{duration:tier==='legendary'?810:690,delay,easing:'cubic-bezier(.19,.62,.36,1)'}));
      }
      for(let i=0;i<count;i++){
        const side=i%2?1:-1;
        const angle=tier==='rare' ? side*(.31+(i>>1)*.49) + (side<0?Math.PI:0)
          : tier==='epic' ? i*.82-.8 : i*2.39996-.8;
        const late=tier==='legendary'&&i>=7;
        const distance=r*reach*(.54+(i%5)*.11);
        const end=tier==='common'?[side*distance,-15-i*7]:polar(angle,distance,.85);
        const over=tier==='epic'?polar(angle+.38,distance*1.14,.85)
          : tier==='common'?[end[0]*1.12,end[1]-13]:end.map(v=>v*1.14);
        play(bits[i],[
          {opacity:0,transform:pose([0,0],.23)},
          {opacity:late?.88:1,transform:pose(end,.53+(i%4)*.16,i*10*twist),offset:.31},
          {opacity:.56,transform:pose(end.map((v,k)=>(v+over[k])*.5),.44+(i%4)*.14,i*14*twist),offset:.67},
          {opacity:0,transform:pose(over,.18,i*17*twist)}
        ],{duration:reveal*.85,delay:late?230+(i-7)*43:72+i*22,easing:'cubic-bezier(.15,.55,.31,1)'});
      }
    }
    function preload(tier) {
      // Decode off-stage; rarity is not shown while the case is being formed.
      for(const src of [auras[tier],motes[tier]]){const img=new Image();img.decoding='async';img.src=src;img.decode?.().catch(()=>{});}
    }
    return {prepare,preload,synthesize,hop,seal,open,reveal,stop};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,scanAt,holdAt,settleAt,splitAt,chargeMs,motes});
})();
