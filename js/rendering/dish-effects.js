/* Shared dish effects, painted on demand from the preloaded artwork. */
(() => {
  'use strict';
  const art=window.SlimeDishArt;
  const marker='[data-dish-vfx]',cssImage='img.food-model,img.food-drag-model,img.lab-tray-food-art,img.food-mini-model';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer:coarse)');
  const nodes=new Map(),sprites=new Map();
  let active=[],pending=0,dirty=true,last=0,origin=0,painted=0,lastCost=0,started=false,suspended=false;
  const canvas=()=>document.createElement('canvas');
  const limits=()=>document.documentElement.classList.contains("manual-performance")||coarse.matches||Math.min(innerWidth,innerHeight)<540||(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4;
  function dishSource(img,id){
    const src=img.currentSrc||img.src;
    if(sprites.has(src)){const s=sprites.get(src);sprites.delete(src);sprites.set(src,s);return s;}
    const iw=img.naturalWidth,ih=img.naturalHeight;
    if(!iw||!ih)return null;
    const rect=window.SlimeFoodGroundBounds?.[id];
    const u=rect?[rect[2]/rect[0],rect[3]/rect[1],(rect[4]-rect[2])/rect[0],(rect[5]-rect[3])/rect[1]]:[0,0,1,1];
    const clip=[u[0]*iw,u[1]*ih,u[2]*iw,u[3]*ih],scale=Math.min(228/clip[2],192/clip[3]);
    const w=clip[2]*scale,h=clip[3]*scale,food=canvas();
    food.width=Math.ceil(w);food.height=Math.ceil(h);
    food.getContext('2d').drawImage(img,...clip,0,0,food.width,food.height);
    const silhouettes=window.SlimeLabFoodShapes;
    const packed=silhouettes?.masks[(img.getAttribute('src')||'').split(/[?#]/)[0]];
    const s={u,w,h,food,uv:[0,0,food.width,food.height],
      shape:packed?atob(packed):null,shapeSize:silhouettes?.size||0};
    sprites.set(src,s);
    if(sprites.size>10)sprites.delete(sprites.keys().next().value);
    return s;
  }
  function layer(){
    const anchor=document.createElement('span'),cv=canvas();
    anchor.className='dish-vfx-anchor';anchor.setAttribute('aria-hidden','true');
    cv.className='dish-vfx-paint';anchor.append(cv);
    return {anchor,cv,c:cv.getContext('2d')};
  }
  const resize=new ResizeObserver(()=>wake());
  const intersect=new IntersectionObserver(entries=>{
    for(const entry of entries){
      for(const o of nodes.values())if(o.img===entry.target)o.inView=entry.isIntersecting;
    }
    wake();
  });
  function remove(o){
    resize.unobserve(o.img);intersect.unobserve(o.img);
    o.img.removeEventListener('load',wake);
    o.back.anchor.remove();o.front.anchor.remove();
    nodes.delete(o.m);
  }
  function create(m,img){
    const o={m,img,back:layer(),front:layer(),inView:true,lit:false};
    img.before(o.back.anchor);img.after(o.front.anchor);
    img.addEventListener('load',wake);resize.observe(img);intersect.observe(img);
    nodes.set(m,o);return o;
  }
  function place(o){
    const {img,m,back,front}=o;
    const iw=img.offsetWidth,ih=img.offsetHeight;
    if(!iw||!ih)return false;
    const B=dishSource(img,m.dataset.dishId);if(!B)return false;
    const cs=getComputedStyle(img);
    const ar=img.naturalWidth/img.naturalHeight;
    let sw=iw,sh=ih;
    if(cs.objectFit==='contain'||cs.objectFit==='scale-down'){
      sw=Math.min(iw,ih*ar);sh=sw/ar;
    }
    const [u,v,s,t]=B.u,cw=sw*s,ch=sh*t,mx=(iw-sw)/2+sw*u+cw/2,my=(ih-sh)/2+sh*v+ch/2;
    const k=Math.min(cw/B.w,ch/B.h);
    if(!Number.isFinite(k)||k<=0)return false;
    // The effect box is expressed in V7 dish units and then fitted to the
    // actual artwork, never to the card/button or its transparent margins.
    const short=limits()||cw<105, density=short?1:Math.min(1.45,devicePixelRatio||1);
    const padX=69,padY=62,w=B.w+padX*2,h=B.h+padY*2;
    const pw=Math.max(2,Math.min(435,Math.round(w*k*density)));
    const ph=Math.max(2,Math.min(400,Math.round(h*k*density)));
    for(const l of [back,front]){
      l.anchor.style.cssText=`left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${iw}px;height:${ih}px;transform:${cs.transform};transform-origin:${cs.transformOrigin};translate:${cs.translate||'none'};scale:${cs.scale||'none'};rotate:${cs.rotate||'none'};z-index:${cs.zIndex};`;
      Object.assign(l.cv.style,{left:`${mx-w*k*.5}px`,top:`${my-h*k*.5}px`,width:`${w*k}px`,height:`${h*k}px`});
      if(l.cv.width!==pw||l.cv.height!==ph){l.cv.width=pw;l.cv.height=ph;}
    }
    const signature=[B.food,pw,ph];
    if(!o.clip||signature.some((v,i)=>o.signature?.[i]!==v)){
      o.clip??=canvas();o.clip.width=pw;o.clip.height=ph;
      const k=o.clip.getContext('2d');o.signature=signature;
      k.setTransform(pw/w,0,0,ph/h,pw/2,ph/2);
      k.drawImage(B.food,-B.w/2,-B.h/2,B.w,B.h);
    }
    Object.assign(o,{B,w,h,pw,ph,short,fx:m.dataset.dishVfx,still:reduced.matches||m.classList.contains('food-slot-fx'),frozen:false});
    return true;
  }
  function paint(o,t,hot=0){
    const {B,w,h,pw,ph,short,fx,back,front,clip}=o,{recipes,armor}=art;
    for(const l of [back,front]){
      const {c}=l;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,pw,ph);
      c.setTransform(pw/w,0,0,ph/h,pw/2,ph/2);
      c.globalAlpha=1;c.globalCompositeOperation='lighter';
    }
    const low=short||o.still||lastCost>10;
    if(fx!=='ice'){
      recipes[fx](back.c,0,B,t,hot,low);
      // The tint must not repaint the unchanged dish. Build just its
      // light overlay, then clip to the preloaded artwork alpha.
      const c=front.c;
      c.globalCompositeOperation='source-over';
      recipes[fx](c,1,B,t,hot,low);
      c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-in';c.globalAlpha=1;c.drawImage(clip,0,0);c.restore();
    }
    const c=front.c;c.globalCompositeOperation='lighter';
    if(fx==='infinity'){c.globalCompositeOperation='source-over';armor(c,null,0,0,B,B.food,B.uv,t,hot,low);c.globalCompositeOperation='lighter';}
    recipes[fx](c,2,B,t,hot,low);
    o.lit=true;painted++;
  }
  function reconcile(){
    dirty=false;
    for(const o of nodes.values())if(!o.m.isConnected||!o.img.isConnected)remove(o);
    active=[];
    if(suspended||document.hidden||document.body.dataset.screen!=='home')return;
    const modal=document.querySelector('.overlay:not(.hidden)');
    const dragging=document.body.classList.contains('food-dragging');
    const seen=new Set();
    for(const m of document.querySelectorAll(marker)){
      const old=nodes.get(m);
      const img=m.parentElement?.querySelector(cssImage);
      const drag=m.closest('.food-drag-ghost');
      const morphHost=m.closest('.lab-tray.is-evolving .lab-food-hover');
      const visible=!!img&&(!modal||modal.contains(m))&&(!dragging||!!drag)&&
        (!m.closest('.lab-tray-incoming')||!!morphHost)&&(!morphHost||morphHost.hasAttribute('data-morph-vfx'))&&
        !m.closest('[hidden],.hidden,.drag-source,.food-picked,.awaiting-dispense,.lab-tray.is-locked,[data-synthesis-phase]:not([data-synthesis-phase="ready"])')&&(old?.inView!==false||!!drag)&&
        !!img.getClientRects().length;
      if(!visible){if(old){old.back.anchor.hidden=true;old.front.anchor.hidden=true;}continue;}
      if(old&&old.img!==img)remove(old);
      const o=nodes.get(m)||create(m,img);
      if(!place(o))continue;
      o.back.anchor.hidden=false;o.front.anchor.hidden=false;seen.add(o);
      // Only dish cells with a visible surface can animate. Thumbnails keep
      // a static pose and an evolution transition cannot spawn extra loops.
      if(o.still)paint(o,.94);
      else if(active.length<2)active.push(o);
      else paint(o,.94);
    }
    for(const o of nodes.values())if(!seen.has(o)){o.back.anchor.hidden=true;o.front.anchor.hidden=true;}
  }
  function frame(now){
    pending=0;
    if(suspended||document.hidden||document.body.dataset.screen!=='home'){active=[];origin=0;last=0;return;}
    if(dirty)reconcile();
    if(!active.length){origin=0;last=0;return;}
    if(!origin)origin=now;
    // Give the inexpensive scan motion a steadier cadence when it is the
    // only visible effect. Keep the existing pressure cap for heavier art.
    const singleScan=active.length===1&&active[0].fx==='nano';
    const limited=limits(),scanRate=limited?30:lastCost<3.5?60:30;
    const interval=lastCost>10?50:singleScan?1000/scanRate:limited?1000/24:1000/30;
    if(!last||now-last>=interval-1){
      last=last&&now-last<interval*4?now-((now-last+.65)%interval):now;const start=performance.now(),t=(now-origin)/1000+.94;
      for(const o of active){
        if(!o.m.isConnected||o.m.closest('.drag-source,.food-picked,.hidden,[hidden],[data-synthesis-phase]:not([data-synthesis-phase="ready"])')){dirty=true;continue;}
        if(!o.m.closest('.lab-tray.is-evolving .lab-food-hover:not([data-morph-vfx])'))paint(o,t);
      }
      lastCost=lastCost*.75+(performance.now()-start)*.25;
    }
    pending=requestAnimationFrame(frame);
  }
  function wake(){
    dirty=true;
    if(suspended||document.hidden||document.body.dataset.screen!=='home'){
      if(pending)cancelAnimationFrame(pending);
      pending=0;active=[];origin=0;last=0;
      for(const o of nodes.values())if(!o.m.isConnected||!o.img.isConnected)remove(o);
      return;
    }
    if(!pending)pending=requestAnimationFrame(frame);
  }
  function observe(){
    if(started)return;
    started=true;
    const relevant=n=>n.nodeType===1&&(n.matches(marker)||n.matches('.food-drag-ghost,.conveyor-food-pick,.lab-food-hover')||n.querySelector(marker));
    const tree=new MutationObserver(records=>{
      if(records.some(r=>r.type==='attributes'?!r.target.matches('.dish-vfx-anchor,.dish-vfx-paint'):
        [...r.addedNodes,...r.removedNodes].some(relevant)))wake();
    });
    tree.observe(document.body,{attributes:true,attributeFilter:['class','data-screen'],childList:true});
    for(const p of document.querySelectorAll('.overlay'))tree.observe(p,{attributes:true,attributeFilter:['class','hidden','data-synthesis-phase','data-morph-vfx'],childList:p.id==='panelOverlay',subtree:p.id==='panelOverlay'});
    for(const p of document.querySelectorAll('#foodChoices,#stomachQuickSlots'))tree.observe(p,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
    document.addEventListener('visibilitychange',wake);
    reduced.addEventListener('change',wake);
    addEventListener('resize',wake,{passive:true});
    wake();
  }
  function markup(family,id,extra){
    return art.recipes[family]&&/^[a-zA-Z0-9_-]+$/.test(id)
      ?`<span class="${extra}" data-dish-vfx="${family}" data-dish-id="${id}" aria-hidden="true"></span>`:'';
  }
  window.SlimeDishEffects=Object.freeze({markup,refresh:wake,suspend(value){if(suspended!==Boolean(value)){suspended=Boolean(value);wake();}},status:()=>({active:active.length,pending:!!pending,painted,cache:sprites.size,lastCost})});
  observe();
})();
