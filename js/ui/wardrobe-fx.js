/* The chamber is a raster stage. Only its opacity and transforms animate. */
(() => {
  'use strict';
  const looks=Object.freeze({
    common:{count:6,reveal:810,reach:.64,twist:.30,cue:'machineReady'},
    rare:{count:8,reveal:890,reach:.80,twist:.78,cue:'machineReady'},
    epic:{count:11,reveal:980,reach:.94,twist:1.55,cue:'epic'},
    legendary:{count:14,reveal:1080,reach:1.08,twist:2.08,cue:'evolutionReady'}
  });
  const chargeMs=2980; // Every result has the same pre-reveal rhythm and color.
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
    const core=appliance.querySelector('.wardrobe-chamber-core');
    const chamber=appliance.querySelector('.wardrobe-chamber');
    const bits=[...appliance.querySelectorAll('.wardrobe-mote')];
    const ornaments=[...appliance.querySelectorAll('.wardrobe-keepsake')];
    const live=new Set();
    function play(node,frames,options){
      const a=node.animate(frames,options);live.add(a);
      a.finished.then(()=>live.delete(a),()=>live.delete(a));
      return a;
    }
    function stop(){
      for(const a of live)a.cancel();
      live.clear();
    }
    function prepare(tier){
      // Setting these while hidden is only a preload: no item image is in this layer.
      if(glow.getAttribute('src')!==auras[tier])glow.src=auras[tier];
      if(core.getAttribute('src')!==motes[tier])core.src=motes[tier];
      for(const bit of [...bits,...ornaments])if(bit.getAttribute('src')!==motes[tier])bit.src=motes[tier];
    }
    function charge(){
      stop();prepare('common');
      const count=7,charge=chargeMs,twist=.75,r=chamber.clientWidth*.36;
      play(glow,[
        {opacity:0,transform:pose([0,24],.28)},
        {opacity:.27,transform:pose([0,17],.56),offset:.36},
        {opacity:.60,transform:pose([0,0],.71),offset:.76},
        {opacity:.47,transform:pose([0,0],.46),offset:.91},
        {opacity:.54,transform:pose([0,0],.52)}
      ],{duration:charge,easing:'ease-in-out'});
      play(core,[
        {opacity:0,transform:pose([0,46],.13,-14)},
        {opacity:.86,transform:pose([0,26],.52,0),offset:.34},
        {opacity:1,transform:pose([0,-3],.93,15),offset:.72},
        {opacity:.8,transform:pose([0,0],.54,10),offset:.94},
        {opacity:0,transform:pose([0,0],.22,0)}
      ],{duration:charge,easing:'ease-in-out'});
      for(let i=0;i<count;i++){
        const side=i%2?1:-1, angle=i*2.39996, wave=i/count, delay=130+i*46;
        const origin=[side*r*(.30+wave*.56),r*(.58+wave*.30)];
        const p1=polar(angle+side*twist*.42,r*(.57+wave*.33),.74);
        const p2=polar(angle+side*twist,r*(.37+wave*.17),.79);
        const size=.40+(i%4)*.17;
        play(bits[i],[
          {opacity:0,transform:pose(origin,size*.42)},
          {opacity:.90,transform:pose(p1,size,side*33),offset:.30},
          {opacity:.76,transform:pose(p2,size*.78,side*82),offset:.67},
          {opacity:0,transform:pose([0,0],.18,side*115)}
        ],{duration:charge-delay-60-(i%3)*78,delay,easing:'cubic-bezier(.27,.40,.34,1)'});
      }
    }
    function reveal(tier){
      stop();prepare(tier);
      const {count,reveal,reach}=looks[tier],r=chamber.clientWidth*.49;
      play(glow,[
        {opacity:.38,transform:pose([0,4],.54)},
        {opacity:.87,transform:pose([0,0],1.04),offset:.39},
        {opacity:.73,transform:pose([0,0],1)}
      ],{duration:reveal,easing:'cubic-bezier(.13,.70,.31,1)'});
      for(let i=0;i<count;i++){
        const angle=i*2.39996-.8,late=tier==='legendary'&&i>=9;
        const end=polar(angle,r*reach*(.62+(i%5)*.11),.89);
        const over=end.map(v=>v*1.14);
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
    return {prepare,preload,charge,reveal,stop};
  }
  window.SlimeWardrobeFX=Object.freeze({mount,looks,chargeMs,motes});
})();
