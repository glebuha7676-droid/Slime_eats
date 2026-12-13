/* One transient indicator per run. Counts actual terrain breaks without modifying awards. */
((root,init)=>{
 const api=init();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SlimeRunCombo=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const GAP=1050,FADE=220;
 const levels=Object.freeze([3,7,13,22,36]);
 const tierFor=n=>n>=36?4:n>=22?3:n>=13?2:n>=7?1:n>=3?0:-1;
 const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
 function hit(run,at,block){
   if(!run||run.ended||run.evacuation||run.coreEncounter||!Number.isFinite(at)||block?.special||block?.hazard||block?.planetHazard)return null;
   let s=run.breakCombo;
   if(!s)s=run.breakCombo={n:0,tier:-1,best:0,last:-Infinity,began:at,jump:-Infinity,beat:-Infinity};
   at=Math.max(s.last,at);
   const reset=at-s.last>=GAP;
   if(reset){s.n=0;s.tier=-1;s.began=at;}
   s.n++;s.last=at;s.best=Math.max(s.n,s.best);
   const next=tierFor(s.n);
   if(next>s.tier){s.jump=at;s.beat=at;if(s.tier<0)s.began=at;}
   else if(at-s.beat>=115)s.beat=at;
   s.tier=next;
   return s;
 }
 function shift(run,dt){
  const s=run?.breakCombo;
  if(!s||!(dt>0)||!Number.isFinite(dt))return;
  for(const key of ['last','began','jump','beat'])if(Number.isFinite(s[key]))s[key]+=dt;
 }
 function reset(run){
  const s=run?.breakCombo;if(s){s.n=0;s.tier=-1;s.last=-Infinity;s.began=s.jump=s.beat=-Infinity;}
 }
 function current(run,at){
  const s=run?.breakCombo;if(!s||s.tier<0||run.ended||run.evacuation||run.coreEncounter||run.portalEntry)return null;
  let gap=Math.max(0,at-s.last);
  if(gap>=GAP+FADE)return null;
  return {n:s.n,tier:s.tier,remaining:clamp(1-gap/GAP),alpha:clamp(1-(gap-GAP)/FADE),rise:clamp((at-s.began)/125),
   jump:Math.max(0,at-s.jump),beat:Math.max(0,at-s.beat)};
 }
 // The five real wardrobe motes, in the same order used by Gifts and the Wheel.
 const order=['common','rare','epic','legendary','prismatic'];
 const palette=[
  {top:'#31847e',mid:'#185457',bottom:'#102e45',edge:'#8ef7de',low:'#347d72',ink:'#e3fff5',rgb:'103,255,194'},
  {top:'#407fad',mid:'#254e80',bottom:'#142d57',edge:'#9fe9ff',low:'#448cc3',ink:'#e6faff',rgb:'106,222,255'},
  {top:'#8656b2',mid:'#4d347e',bottom:'#28234f',edge:'#e0b5ff',low:'#815dc5',ink:'#f8eaff',rgb:'207,147,255'},
  {top:'#ac7934',mid:'#764a2c',bottom:'#3c2a43',edge:'#ffe3a2',low:'#c88d47',ink:'#fff5cc',rgb:'255,209,111'},
  {top:'#647ca3',mid:'#4f508c',bottom:'#282852',edge:'#e5dcff',low:'#9a8bdb',ink:'#fff7fd',rgb:'199,188,255'},
 ];
 const frames=[],gems=[];
 function gem(i){
  if(gems[i])return gems[i];
  const k=order[i],src=globalThis.SlimeWardrobeFX?.motes?.[k]||'assets/ui/wardrobe/fx/mote-'+k+'.webp';
  const get=globalThis.SlimeGameAssets?.projectSprite;
  if(get)return gems[i]=get(src);
  if(typeof Image!=='undefined'){const im=new Image();im.src=src;return gems[i]=im;}
 }
 function warm(){for(let i=0;i<5;i++){gem(i);frame(i);}return gems;}
 function rounded(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
 function frame(i){
  if(frames[i])return frames[i];
  const art=document.createElement('canvas');art.width=244;art.height=112;
  const c=art.getContext('2d');c.scale(2,2);
  const p=palette[i],g=c.createLinearGradient(0,4,0,50);
  g.addColorStop(0,p.top);g.addColorStop(.51,p.mid);g.addColorStop(1,p.bottom);
  c.beginPath();c.roundRect(2,5,118,48,13);c.fillStyle='#061728a0';c.fill();
  c.beginPath();c.roundRect(2,2,118,48,13);c.fillStyle=g;c.fill();
  const rim=c.createLinearGradient(7,7,115,48);
  if(i===4){rim.addColorStop(0,'#a4faff');rim.addColorStop(.34,'#c7a6ff');rim.addColorStop(.64,'#ffd3ed');rim.addColorStop(1,'#fbebae');}
  else {rim.addColorStop(0,p.edge);rim.addColorStop(.68,p.edge);rim.addColorStop(1,p.low);}
  c.strokeStyle=rim;c.lineWidth=i===4?1.8:1.35;c.stroke();
  const inside=c.createLinearGradient(0,4,0,46);
  inside.addColorStop(0,'#ffffff2e');inside.addColorStop(.39,'#ffffff03');inside.addColorStop(1,'#100d2b70');
  c.beginPath();c.roundRect(5,5,112,42,10);c.fillStyle=inside;c.fill();
  c.strokeStyle=p.edge+'6b';c.lineWidth=1.35;c.lineCap='round';
  c.beginPath();c.moveTo(12,9);c.quadraticCurveTo(16,6.1,23,6.1);c.lineTo(47,6.1);c.stroke();
  c.beginPath();c.roundRect(9,43,103,3,1.5);c.fillStyle='#071a35bc';c.fill();
  frames[i]=art;return art;
 }
 function spark(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.moveTo(x,y-r);c.quadraticCurveTo(x+r*.16,y-r*.16,x+r*.85,y);
  c.quadraticCurveTo(x+r*.17,y+r*.18,x,y+r);c.quadraticCurveTo(x-r*.16,y+r*.18,x-r*.85,y);
  c.quadraticCurveTo(x-r*.17,y-r*.18,x,y-r);c.fill();
 }
 function artwork(c,art,size){
  const w=size,h=size*art.naturalHeight/art.naturalWidth;
  const k=Math.min(1,size/h);c.drawImage(art,-w*k/2,-h*k/2,w*k,h*k);
 }
 // Each threshold has one bounded, gem-centred burst. Ordinary hits only tick the number.
 const tiers=[
  {ms:250,k:2,arc:.72,reach:5},
  {ms:350,k:3,arc:1.55,reach:9},
  {ms:440,k:4,arc:2.55,reach:12},
  {ms:500,k:5,arc:3.60,reach:15},
  {ms:600,k:6,arc:4.20,reach:17}
 ];
 const rays=[-1.11,1.05,2.77,-2.36,.3,1.88];
 const prism=['#eaffff','#ffd9fe','#a8f4ff','#ffdc95','#e1b5ff','#bfffe1'];
 const cx=39,cy=-4;
 function rimPulse(c,i,q,p,alpha){
  // The travelling light hugs the enamel, never the number or the excavation.
  if(i<2||q<.11||q>.83)return;
  const u=(q-.11)/.72,m=Math.sin(Math.PI*u);
  c.save();
  rounded(c,-59,-26,118,48,13);c.clip();
  const dx=68-135*(1-(1-u)**1.4);
  const gleam=c.createLinearGradient(dx-25,10,dx+18,-8);
  gleam.addColorStop(0,'#ffffff00');
  gleam.addColorStop(.53,i===3?'#ffe9a8':p.edge);
  gleam.addColorStop(1,'#ffffff00');
  c.globalAlpha=alpha*m*(i===4?.96:.82);
  c.strokeStyle=gleam;c.lineWidth=i===4?4.7:3.7;
  rounded(c,-58,-25,116,46,12);c.stroke();
  c.restore();
 }
 function wake(c,i,q,p,alpha){
  const cfg=tiers[i],speed=1-(1-q)**2.4,fade=(1-q)**1.35;
  c.save();c.lineCap='round';
  c.globalAlpha=alpha*.85*fade*Math.min(1,q*13);
  c.strokeStyle=p.edge;c.lineWidth=1+2*fade;
  c.beginPath();c.ellipse(cx,cy,12+speed*cfg.reach,11+speed*cfg.reach*.62,-.23,-1.85+1.6*speed,-1.85+1.6*speed+cfg.arc);c.stroke();
  if(i>=2){
   c.globalAlpha=alpha*.66*fade*Math.min(1,q*8);
   c.strokeStyle=i===4?'#ffc9f7':i===3?'#fff5b9':'#f6ddff';c.lineWidth=1.2+fade;
   c.beginPath();c.ellipse(cx,cy,14+speed*cfg.reach,11+speed*cfg.reach*.75,-.3,1.35+speed*1.6,2.6+speed*1.5+(i===4?.6:0));c.stroke();
  }
  c.restore();
 }
 function flare(c,i,q,p,alpha){
  const cfg=tiers[i];
  c.save();
  for(let n=0;n<cfg.k;n++){
   const k=clamp((q-.10-n*.021)/.83);
   if(k<=0||k>=1)continue;
   const move=1-(1-k)**2.3,d=12+move*(cfg.reach+3+(n%2)*4),a=rays[n];
   const xx=cx+Math.cos(a)*d,yy=cy+Math.sin(a)*d*.81;
   const bell=Math.sin(Math.PI*k)**.72;
   c.globalAlpha=alpha*bell*(1-.28*k);
   spark(c,xx,yy,(n===0?4.6:2.9)+(i*.51)*(1-k),i===4?prism[n]:n===0?'#ffffed':p.edge);
  }
  c.restore();
 }
 function draw(c,run,at,viewW=440,top=111,reduced=false){
  const s=current(run,at);if(!s)return null;
  const i=s.tier,p=palette[i],x=Math.min(69,viewW*.18),y=top+27;
  const rise=reduced?1:1-(1-s.rise)**3,alpha=s.alpha*(.55+.45*rise);
  const q=clamp(s.jump/tiers[i].ms);
  const t=clamp(s.jump/320);
  const give=reduced?0:Math.sin(t*2.7*Math.PI)*(1-t)**2.1;
  const beat=reduced?0:Math.sin(Math.PI*clamp(s.beat/165))*.068;
  c.save();c.translate(x,y+(1-rise)*5);c.globalAlpha=alpha;
  c.drawImage(frame(i),-61,-28,122,56);
  if(s.remaining>0){c.fillStyle=p.edge;rounded(c,-51,15,Math.max(1.3,103*s.remaining),3,1.5);c.fill();}
  if(!reduced&&q<1){rimPulse(c,i,q,p,alpha);wake(c,i,q,p,alpha);}
  const im=gem(i);
  if(im?.complete&&im.naturalWidth){
   c.save();c.translate(cx,cy-give*(3+i));
   c.rotate(give*(i%2?.28:-.24));
   artwork(c,im,29*(1+give*(.26+i*.10)));c.restore();
  }
  if(!reduced&&q<1)flare(c,i,q,p,alpha);
  c.textBaseline='middle';c.textAlign='center';c.font='1000 10px "Slime Nunito", Nunito, system-ui';
  c.fillStyle=p.ink;c.fillText('КОМБО',-17,-14);
  const str=s.n>999?'×999+':'×'+s.n,font=s.n>999?21:s.n>=100?23:27;
  c.save();c.translate(-15,4);c.scale(1+beat,1+beat+give*.11);
  c.font='1000 '+font+'px "Slime Nunito", Nunito, system-ui';c.lineJoin='round';c.lineWidth=3.3;
  c.strokeStyle='#09203aba';c.strokeText(str,0,0);c.fillStyle=p.ink;c.fillText(str,0,0);
  c.restore();c.restore();return s;
 }
 return Object.freeze({GAP,FADE,levels,tierFor,hit,shift,reset,current,draw,warm});
});
