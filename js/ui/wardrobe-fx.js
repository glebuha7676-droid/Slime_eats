/* The chamber is a raster stage. Only its opacity and transforms animate. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{count:6,reveal:810,reach:.64,twist:.30,cue:'machineReady'},
    rare:{count:8,reveal:890,reach:.80,twist:.78,cue:'machineReady'},
    epic:{count:11,reveal:980,reach:.94,twist:1.55,cue:'epic'},
    legendary:{count:14,reveal:1080,reach:1.08,twist:2.08,cue:'evolutionReady'}
  });
  // A single result is reserved server-side before this animation. Color cycling changes no odds.
  const scanAt=720,settleAt=2150,splitAt=2690,chargeMs=3220;
  const tints=Object.freeze({common:-13,rare:37,epic:105,legendary:-125});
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
    const shell=appliance.querySelector('.wardrobe-capsule-shell');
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
    }
    function prepare(tier){
      // Setting these while hidden is only a preload: no item image is in this layer.
      if(glow.getAttribute('src')!==auras[tier])glow.src=auras[tier];
      for(const bit of [...bits,...ornaments])if(bit.getAttribute('src')!==motes[tier])bit.src=motes[tier];
    }
    function spin(tier){
      stop();prepare('common');
      const tilt=(n,y,angle)=>`translate3d(0,${y}px,0) rotate(${angle}deg) scale(${n})`;
      play(capsule,[
        {transform:tilt(.97,12,0),offset:0},
        {transform:tilt(1.09,-3,-14),offset:.17,easing:'cubic-bezier(.27,.53,.60,1)'},
        {transform:tilt(1.03,-12,292),offset:.59},
        {transform:tilt(1.06,-6,602),offset:.80,easing:'cubic-bezier(.10,.62,.30,1)'},
        {transform:tilt(1,-5,720),offset:1}
      ],{duration:settleAt,fill:'forwards'});
      const filter=(h,n=1)=>`hue-rotate(${h}deg) saturate(${n})`;
      play(shell,[
        {filter:filter(0,.82),offset:0},
        {filter:filter(0,.95),offset:.28},
        {filter:filter(35,1.18),offset:.40},
        {filter:filter(105,1.22),offset:.53},
        {filter:filter(-125,1.14),offset:.66},
        {filter:filter(-13,1.05),offset:.78},
        {filter:filter(tints[tier],1.22),offset:1}
      ],{duration:settleAt,fill:'forwards'});
      play(glow,[
        {opacity:.05,transform:pose([0,24],.30)},
        {opacity:.24,transform:pose([0,14],.51),offset:.34},
        {opacity:.53,transform:pose([0,0],.78),offset:.71},
        {opacity:.38,transform:pose([0,0],.66)}
      ],{duration:settleAt,easing:'ease-in-out',fill:'forwards'});
      const radius=chamber.clientWidth*.29;
      for(let i=0;i<7;i++){
        const side=i%2?1:-1, angle=i*2.39996, delay=130+i*76;
        play(bits[i],[
          {opacity:0,transform:pose([side*radius*.9,22],.22)},
          {opacity:.76,transform:pose(polar(angle,radius,.82),.62,side*46),offset:.39},
          {opacity:.68,transform:pose(polar(angle+.9,radius*.81,.82),.47,side*75),offset:.73},
          {opacity:0,transform:pose([0,-3],.19,side*110)}
        ],{duration:settleAt-delay-105,delay,easing:'ease-in-out'});
      }
    }
    function seal(tier){
      prepare(tier);
      play(capsule,[
        {transform:'translateY(-5px) scale(1)'},
        {transform:'translateY(-4px) scale(1.09,.92)',offset:.42},
        {transform:'translateY(-5px) scale(1)'}
      ],{duration:480,easing:'ease-in-out',fill:'forwards'});
    }
    function open(tier){
      const dur=chargeMs-splitAt;
      play(cap,[
        {transform:'translateY(0)',opacity:1},
        {transform:'translate(-6px,-17px) rotate(-8deg) scale(1.03)',opacity:1,offset:.49},
        {transform:'translate(-16px,-39px) rotate(-17deg) scale(.81)',opacity:0}
      ],{duration:dur,fill:'forwards',easing:'cubic-bezier(.16,.72,.28,1)'});
      play(base,[
        {transform:'translateY(0)',opacity:1},
        {transform:'translate(5px,12px) rotate(7deg)',opacity:1,offset:.48},
        {transform:'translate(12px,29px) rotate(12deg) scale(.88)',opacity:0}
      ],{duration:dur,fill:'forwards',easing:'cubic-bezier(.16,.72,.28,1)'});
      play(glow,[
        {opacity:.38,transform:pose([0,2],.54)},
        {opacity:.86,transform:pose([0,0],.88),offset:.56},
        {opacity:.63,transform:pose([0,0],.87)}
      ],{duration:dur,easing:'ease-out',fill:'forwards'});
      if(tier==='legendary')play(ornaments[0],[
        {opacity:0,transform:'scale(.6)'},
        {opacity:1,transform:'scale(1.25)',offset:.44},
        {opacity:0,transform:'scale(1)'}
      ],{duration:dur});
    }
    function reveal(tier){
      stop();prepare(tier);
      const {count,reveal,reach}=looks[tier],r=chamber.clientWidth*.47;
      play(glow,[
        {opacity:.38,transform:pose([0,4],.54)},
        {opacity:.87,transform:pose([0,0],1.04),offset:.39},
        {opacity:.73,transform:pose([0,0],1)}
      ],{duration:reveal,easing:'cubic-bezier(.13,.70,.31,1)'});
      for(let i=0;i<count;i++){
        const angle=i*2.39996-.8,late=tier==='legendary'&&i>=9;
        const end=polar(angle,r*reach*(.62+(i%5)*.11),.89);
        const over=tier==='epic'?polar(angle+.28,r*reach*(.75+(i%5)*.11),.89):end.map(v=>v*1.14);
        play(bits[i],[
          {opacity:0,transform:pose([0,0],.21)},
          {opacity:1,transform:pose(end,.53+(i%4)*.17,i*14),offset:.37},
          {opacity:0,transform:pose(over,.23,i*19)}
        ],{duration:reveal+(late?215:0),delay:late?178+i*8:i*13,easing:'cubic-bezier(.12,.58,.30,1)'});
      }
    }
    function preload(tier) {
      // Decode off-stage so the shift in color only happens on the reveal frame.
      for(const src of [auras[tier],motes[tier]]){const img=new Image();img.decoding='async';img.src=src;img.decode?.().catch(()=>{});}
    }
    return {prepare,preload,spin,seal,open,reveal,stop};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,scanAt,settleAt,splitAt,chargeMs,motes});
})();
