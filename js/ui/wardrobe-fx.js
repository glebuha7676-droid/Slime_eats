/* The chamber is a raster stage. Only its opacity and transforms animate. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{count:6,reveal:810,reach:.64,twist:.30,cue:'machineReady'},
    rare:{count:8,reveal:890,reach:.80,twist:.78,cue:'machineReady'},
    epic:{count:11,reveal:980,reach:.94,twist:1.55,cue:'epic'},
    legendary:{count:14,reveal:1080,reach:1.08,twist:2.08,cue:'evolutionReady'}
  });
  // The model reserves one result before play; the entire charge is identical for all prizes.
  const scanAt=690,settleAt=2380,splitAt=2770,chargeMs=3300;
  const peaks=Object.freeze({
    common:[.69,.88,1],rare:[.78,.99,1.08],epic:[.88,1.09,1.17],legendary:[.98,1.20,1.29]
  });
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
      // One angular curve, zero velocity at both ends. The lift and soft seating are
      // independent from rotation so the capsule doesn't change speed at pose boundaries.
      spinMotion=play(capsule,[
        {rotate:'0deg'}, {rotate:'720deg'}
      ],{duration:settleAt,easing:'cubic-bezier(.61,0,.32,1)',fill:'forwards'});
      play(capsule,[
        {transform:'translateY(12px) scale(.97)',offset:0,easing:'cubic-bezier(.37,0,.3,1)'},
        {transform:'translateY(-13px) scale(1.035)',offset:.34,easing:'ease-in-out'},
        {transform:'translateY(-16px) scale(1.065)',offset:.68,easing:'cubic-bezier(.4,0,.21,1)'},
        {transform:'translateY(-5px) scale(1)',offset:1}
      ],{duration:settleAt,fill:'forwards'});
      play(charge,[
        {opacity:0,transform:pose([0,13],.38)},
        {opacity:.33,transform:pose([0,0],.67),offset:.40},
        {opacity:.88,transform:pose([0,-11],1),offset:.80},
        {opacity:.74,transform:pose([0,-5],.90)}
      ],{duration:settleAt,easing:'ease-in-out',fill:'forwards'});
      play(ring,[
        {opacity:0,transform:pose([0,21],.48)},
        {opacity:.40,transform:pose([0,14],.82),offset:.48},
        {opacity:.89,transform:pose([0,10],1),offset:.82},
        {opacity:.72,transform:pose([0,10],.94)}
      ],{duration:settleAt,easing:'ease-in-out',fill:'forwards'});
    }
    function seal(tier){
      // A late frame or a slow device must still reach a dead stop before the seam lights.
      if(spinMotion?.playState==='running')spinMotion.finish();
      prepare(tier);
      const lock=splitAt-settleAt;
      play(charge,[{opacity:.74},{opacity:.04}],{duration:lock,easing:'ease-out',fill:'forwards'});
      play(ring,[
        {opacity:.72,transform:pose([0,10],.94)},
        {opacity:.48,transform:pose([0,10],1.09),offset:.34},
        {opacity:0,transform:pose([0,10],1.28)}
      ],{duration:lock,easing:'ease-out',fill:'forwards'});
      play(seam,[
        {opacity:0,transform:'scaleX(.18)'},
        {opacity:.82,transform:'scaleX(.87)',offset:.72},
        {opacity:1,transform:'scaleX(1)'}
      ],{duration:lock,easing:'ease-in-out',fill:'forwards'});
      play(glow,[
        {opacity:0,transform:pose([0,-5],.52)},
        {opacity:.43,transform:pose([0,-5],.73)}
      ],{duration:lock,easing:'ease-out',fill:'forwards'});
    }
    function open(tier){
      const dur=chargeMs-splitAt,[peak,spread]=peaks[tier];
      play(cap,[
        {transform:'translateY(0)',opacity:1},
        {transform:'translate(-4px,-12px) rotate(-5deg)',opacity:1,offset:.29},
        {transform:'translate(-9px,-32px) rotate(-13deg) scale(.95)',opacity:.80,offset:.70},
        {transform:'translate(-14px,-42px) rotate(-17deg) scale(.88)',opacity:0}
      ],{duration:dur,fill:'forwards',easing:'cubic-bezier(.31,.09,.26,1)'});
      play(base,[
        {transform:'translateY(0)',opacity:1},
        {transform:'translate(2px,6px) rotate(3deg)',opacity:1,offset:.29},
        {transform:'translate(7px,19px) rotate(8deg) scale(.95)',opacity:.80,offset:.70},
        {transform:'translate(11px,28px) rotate(12deg) scale(.89)',opacity:0}
      ],{duration:dur,fill:'forwards',easing:'cubic-bezier(.31,.09,.26,1)'});
      play(seam,[
        {opacity:1,transform:'scale(1)'},
        {opacity:.88,transform:'scale(1.3,1.8)',offset:.34},
        {opacity:0,transform:'scale(1.7,.54)'}
      ],{duration:dur,easing:'ease-out',fill:'forwards'});
      play(glow,[
        {opacity:.43,transform:pose([0,-5],.73)},
        {opacity:peak,transform:pose([0,0],spread),offset:.47},
        {opacity:.68,transform:pose([0,0],.92)}
      ],{duration:dur,easing:'ease-out',fill:'forwards'});
    }
    function reveal(tier){
      stop();prepare(tier);
      const {count,reveal,reach,twist}=looks[tier],r=chamber.clientWidth*.47;
      const [peak,,scale]=peaks[tier];
      play(glow,[
        {opacity:.68,transform:pose([0,0],.92)},
        {opacity:peak,transform:pose([0,0],scale),offset:.29},
        {opacity:.73,transform:pose([0,0],1)}
      ],{duration:reveal,easing:'cubic-bezier(.13,.70,.31,1)'});
      for(let i=0;i<count;i++){
        const angle=tier==='rare' ? i*Math.PI/4 : tier==='epic' ? i*.82-.8 : i*2.39996-.8;
        const late=tier==='legendary'&&i>=9;
        const end=polar(angle,r*reach*(.62+(i%5)*.11),.89);
        const over=tier==='epic'?polar(angle+.28,r*reach*(.75+(i%5)*.11),.89):end.map(v=>v*1.14);
        play(bits[i],[
          {opacity:0,transform:pose([0,0],.21)},
          {opacity:1,transform:pose(end,.53+(i%4)*.17,i*10*twist),offset:.37},
          {opacity:0,transform:pose(over,.23,i*16*twist)}
        ],{duration:reveal+(late?215:0),delay:late?178+i*8:i*13,easing:'cubic-bezier(.12,.58,.30,1)'});
      }
    }
    function preload(tier) {
      // Decode off-stage; the aura is not shown until the capsule has stopped.
      for(const src of [auras[tier],motes[tier]]){const img=new Image();img.decoding='async';img.src=src;img.decode?.().catch(()=>{});}
    }
    return {prepare,preload,spin,seal,open,reveal,stop};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,scanAt,settleAt,splitAt,chargeMs,motes});
})();
