const assert=require('node:assert/strict');const fs=require('node:fs');const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});try{
 const p=await b.newPage();await p.goto(process.env.FIRE_FIT_URL||'http://127.0.0.1:8766/');
 await p.waitForFunction(()=>window.SlimeAvatarRenderer&&window.SlimeApprovedWearablesA);
 const r=await p.evaluate(async()=>{
  const A=SlimeAvatarRenderer,S=SlimeReactiveAccessories;
  const c=document.createElement('canvas');c.width=c.height=760;
  const t=c.getContext('2d',{willReadFrequently:true});
  const base={x:380,y:435,radius:172,appearance:'cute-v2',skin:'classic',bodyVariant:'fireUltra',fireEyes:true,irisTint:'#ff9a22',emotion:'focused',timestamp:14000};
  await A.preloadAppearance(base);
  const frames={}, checks={}, approvedRound={};
  for(const bodyVariant of ['', 'fireUltra','frostUltra','electricUltra']){
   const hats=[];
   SlimeApprovedWearablesA.drawBehind(t,'mouseEars',{radius:172,bodyVariant,tipX:0},
    {fitSprite(_ctx,name,_r,x,y,w,o){
      if(name==='legacy-mouse-ear')hats.push([x,+(y-w*(463/480)*.5).toFixed(3),w,o.mirror,o.angle||0]);
    }});
   approvedRound[bodyVariant||'classic']=hats;
  }
  for(const id of ['devilHorns','mouseEars']){
   await A.whenReady(id);
   for(const [pose,mul] of Object.entries({rest:{scaleX:1,scaleY:1,rotation:0,tipSway:0},squash:{scaleX:1.13,scaleY:.83,rotation:.045,tipSway:.08}})){
    t.clearRect(0,0,760,760);A.drawSlimeAvatar(t,{...base,...mul});const body=t.getImageData(0,0,760,760).data;
    t.clearRect(0,0,760,760);A.drawSlimeAvatar(t,{...base,...mul,accessory:id});frames[id+'-'+pose]=c.toDataURL();
    t.clearRect(0,0,760,760);
    t.save();t.translate(base.x,base.y);t.rotate(mul.rotation);t.scale(mul.scaleX,mul.scaleY);
    const o={...base,...mul,tipX:mul.tipSway*base.radius,cuteV2:true};
    if(id==='mouseEars')S.drawBehind(t,id,o);else S.drawBodyFront(t,id,o);t.restore();
    const sprites=t.getImageData(0,0,760,760).data;
    for(const side of ['left','right']){
     const xlo=side==='left'?154:380,xhi=side==='left'?380:606, ys=[];
     for(let y=150;y<405;y++)for(let x=xlo;x<xhi;x++)if(sprites[(y*760+x)*4+3]>175)ys.push(y);
     const low=Math.max(...ys), high=Math.min(...ys), boundary=low-(low-high)*.28;
     let root=0, overlap=0, opaque=0, opaqueOverlap=0;
     for(let y=150;y<405;y++)for(let x=xlo;x<xhi;x++){
       const i=(y*760+x)*4+3;if(sprites[i]<=175)continue;
       opaque++;if(body[i]>180)opaqueOverlap++;
       if(y<boundary)continue;
       root++;if(body[i]>180)overlap++;
     }
     checks[id+'-'+pose+'-'+side]={root,overlap,rootFraction:Math.round(overlap/root*100),footprintFraction:Math.round(opaqueOverlap/opaque*100)};
    }
   }
  }
  return {frames,checks,approvedRound};
 });
 assert.deepEqual(r.approvedRound,{
  classic:[[265,242,128,false,0],[495,242,128,true,0]],
  fireUltra:[[263,227,126,false,0],[497,224,126,true,0]],
  frostUltra:[[261,257,125,false,0],[499,255,125,true,0]],
  electricUltra:[[262,275,123,false,0],[498,275,123,true,0]]
 },'Round ears preserve the approved transparent sprite silhouette and top-Y registration');
 for(const [name,m] of Object.entries(r.checks)){
  assert(m.root>480&&m.rootFraction>=48,`${name}: each lower root must sit inside the head outline (${m.rootFraction}%)`);
  assert(m.footprintFraction>=22,`${name}: must visibly attach beyond a tip-touch`);
 }
 const out=process.env.FIRE_FIT_OUT;
 if(out){
  fs.mkdirSync(out,{recursive:true});
  for(const [n,img] of Object.entries(r.frames))fs.writeFileSync(out+'/'+n+'.png',Buffer.from(img.split(',')[1],'base64'));
  fs.writeFileSync(out+'/fire-fit-metrics.json',JSON.stringify(r.checks,null,2));
 }
 console.log('Fire wearable seams: both roots overlap the actual head in normal and squash poses.',JSON.stringify(r.checks));
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1);})
