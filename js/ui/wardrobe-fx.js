/* The chamber is a raster stage. Only its opacity and transforms animate. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{count:5,reveal:960,reach:.65,twist:.24,cue:'homeRewardBurst',glow:.66,spread:.88},
    rare:{count:7,reveal:1080,reach:.86,twist:.75,cue:'machineReady',glow:.76,spread:1.04},
    epic:{count:9,reveal:1200,reach:.97,twist:1.38,cue:'epic',glow:.85,spread:1.13},
    legendary:{count:11,reveal:1360,reach:1.06,twist:1.64,cue:'evolutionReady',glow:.98,spread:1.25}
  });
  // The result is reserved once. Lift, one turn and the quiet beat never hint at rarity.
  const scanAt=590,holdAt=2950,settleAt=3790,splitAt=4180,chargeMs=4810;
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
    let spinMotion;
    function play(node,frames,options){
      const a=node.animate(frames,options);live.add(a);
      a.finished.then(()=>{if(!['forwards','both'].includes(options.fill))live.delete(a)},()=>live.delete(a));
      return a;
    }
    function stop(){
      for(const a of live)a.cancel();
      live.clear();
    }
    function prepare(tier){
      // Setting these while hidden is only a preload: no item image is in this layer.
      if(glow.getAttribute('src')!==auras[tier])glow.src=auras[tier];
      for(const bit of [...bits,...ornaments])if(bit.getAttribute('src')!==motes[tier])bit.src=motes[tier];
    }
    function spin(){
      stop();
      // One full turn, fixed pivot. The sprite never wobbles or reverses during the lift.
      spinMotion=play(capsule,[
        {rotate:'0deg'}, {rotate:'360deg'}
      ],{delay:scanAt,duration:holdAt-scanAt,easing:'cubic-bezier(.44,.02,.57,1)',fill:'forwards'});
      play(capsule,[
        {transform:'translateY(12px)',offset:0,easing:'cubic-bezier(.2,.65,.36,1)'},
        {transform:'translateY(-13px)',offset:.28,easing:'ease-in-out'},
        {transform:'translateY(-17px)',offset:.68,easing:'ease-in-out'},
        {transform:'translateY(-9px)',offset:1}
      ],{duration:holdAt,fill:'forwards'});
      play(beam,[
        {opacity:0,transform:'scaleX(.5)'},
        {opacity:.68,transform:'scaleX(.96)',offset:.48},
        {opacity:.52,transform:'scaleX(.78)',offset:.69},
        {opacity:.08,transform:'scaleX(.26)',offset:.9},
        {opacity:0,transform:'scaleX(.23)'}
      ],{duration:settleAt,easing:'ease-in-out',fill:'forwards'});
      play(charge,[
        {opacity:0,transform:pose([0,13],.42),offset:0},
        {opacity:.38,transform:pose([0,-3],.65),offset:.29},
        {opacity:.88,transform:pose([0,-11],1),offset:.66},
        {opacity:.57,transform:pose([0,-8],.70),offset:.83},
        {opacity:.26,transform:pose([0,-8],.45)}
      ],{duration:settleAt,easing:'ease-in-out',fill:'forwards'});
      play(ring,[
        {opacity:0,transform:pose([0,22],.55)},
        {opacity:.45,transform:pose([0,20],.83),offset:.51},
        {opacity:.76,transform:pose([0,23],1),offset:.73},
        {opacity:.42,transform:pose([0,22],.90),offset:.9},
        {opacity:.27,transform:pose([0,22],.81)}
      ],{duration:settleAt,easing:'ease-in-out',fill:'forwards'});
    }
    function hold(){
      // Finish the turn first, even if a frame was dropped. Leave a quiet, neutral hold.
      if(spinMotion?.playState==='running')spinMotion.finish();
    }
    function seal(tier){
      hold();
      prepare(tier);
      const lock=splitAt-settleAt;
      play(charge,[{opacity:.26},{opacity:0}],{duration:lock,easing:'ease-out',fill:'forwards'});
      play(ring,[{opacity:.27},{opacity:0}],{duration:lock,easing:'ease-out',fill:'forwards'});
      play(seam,[
        {opacity:0,transform:'scaleX(.18)'},
        {opacity:.78,transform:'scaleX(.82)',offset:.66},
        {opacity:1,transform:'scaleX(1)'}
      ],{duration:lock,easing:'ease-in-out',fill:'forwards'});
      play(glow,[
        {opacity:0,transform:pose([0,-5],.42)},
        {opacity:.29,transform:pose([0,-5],.65)}
      ],{duration:lock,easing:'ease-in-out',fill:'forwards'});
    }
    function open(){
      const dur=chargeMs-splitAt;
      play(cap,[
        {transform:'translateY(0)',opacity:1,offset:0},
        {transform:'translateY(-6px)',opacity:1,offset:.21,easing:'cubic-bezier(.18,.56,.27,1)'},
        {transform:'translate(-6px,-28px) rotate(-8deg)',opacity:1,offset:.66},
        {transform:'translate(-12px,-43px) rotate(-13deg) scale(.93)',opacity:0}
      ],{duration:dur,fill:'forwards'});
      play(base,[
        {transform:'translateY(0)',opacity:1,offset:0},
        {transform:'translateY(4px)',opacity:1,offset:.21,easing:'cubic-bezier(.18,.56,.27,1)'},
        {transform:'translate(4px,20px) rotate(5deg)',opacity:.95,offset:.66},
        {transform:'translate(9px,29px) rotate(9deg) scale(.92)',opacity:0}
      ],{duration:dur,fill:'forwards'});
      play(seam,[
        {opacity:1,transform:'scale(1)'},
        {opacity:.84,transform:'scale(1.16,1.8)',offset:.44},
        {opacity:0,transform:'scale(1.35,.55)'}
      ],{duration:dur,easing:'ease-out',fill:'forwards'});
      play(glow,[
        {opacity:.29,transform:pose([0,-5],.65)},
        {opacity:.52,transform:pose([0,0],.85),offset:.68},
        {opacity:.56,transform:pose([0,0],.89)}
      ],{duration:dur,easing:'ease-in-out',fill:'forwards'});
    }
    function reveal(tier){
      stop();prepare(tier);
      const {count,reveal,reach,twist,glow:peak,spread}=looks[tier],r=chamber.clientWidth*.44;
      play(glow,[
        {opacity:.56,transform:pose([0,0],.89)},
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
      // Decode off-stage; the aura is not shown until the capsule has stopped.
      for(const src of [auras[tier],motes[tier]]){const img=new Image();img.decoding='async';img.src=src;img.decode?.().catch(()=>{});}
    }
    return {prepare,preload,spin,hold,seal,open,reveal,stop};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,scanAt,holdAt,settleAt,splitAt,chargeMs,motes});
})();
