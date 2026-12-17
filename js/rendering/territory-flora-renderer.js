/* Four painted flora districts. Canvas renderer for the isolated Slime Eats mockup. */
(() => {
  'use strict';
  const N=512, count=N*N, TAU=2*Math.PI;
  const zoneData=[
    {id:'pond',name:'Зубастая заводь',x:.323,y:.598,color:'#ffc769',rgb:[255,216,111],rx:120,ry:125},
    {id:'terraces',name:'Колючие террасы',x:.690,y:.706,color:'#ff8cac',rgb:[255,142,173],rx:137,ry:126},
    {id:'grove',name:'Споровая роща',x:.336,y:.370,color:'#f7a3ec',rgb:[246,167,241],rx:133,ry:153},
    {id:'cliffs',name:'Хищные утёсы',x:.582,y:.350,color:'#ffae78',rgb:[255,201,133],rx:147,ry:126}
  ];
  const zones=Object.freeze(zoneData.map(({id,name,x,y,color})=>Object.freeze({id,name,x,y,color})));
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  function smooth(a,b,v){
    const t=clamp((v-a)/(b-a));
    return t*t*(3-2*t);
  }
  function layer(){
    const c=document.createElement('canvas');
    c.width=c.height=N;
    return {c,ctx:c.getContext('2d',{alpha:true})};
  }

  // Paint ownership around clusters, not through the geometric quadrants.
  // Paths read as the negative spaces between the actual plants: the bend in
  // the stream, bare banks beside the jaw, and meadow above the bottom vine.
  // The thick vine looping across the entire foot is one terrace growth.
  const footprints=[
    [[0,235],[72,237],[95,240],[112,242],[125,247],[135,253],[145,251],[153,244],
      [165,234],[180,237],[193,244],[201,255],[197,265],[191,274],[191,287],
      [198,299],[214,313],[224,327],[219,345],[205,358],[188,366],[174,366],
      [153,362],[139,350],[131,336],[114,335],[99,335],[86,334],[69,331],[0,331]],
    [[0,235],[72,237],[95,240],[112,242],[125,247],[135,253],[145,251],[153,244],
      [165,234],[181,238],[192,245],[199,258],[195,271],[195,284],[201,297],[214,303],
      [226,307],[245,306],[264,299],[276,287],[295,286],[315,287],[335,276],
      [349,261],[363,253],[386,248],[417,248],[435,247],[512,247],[512,512],[0,512]],
    [[254,0],[254,112],[254,128],[262,142],[255,157],[252,168],[260,177],[261,187],
      [254,196],[241,205],[230,215],[233,221],[246,226],[261,231],[268,244],
      [269,260],[265,274],[268,286],[281,298],[294,305],[323,302],[357,287],
      [382,278],[425,269],[512,268],[512,0]]
  ];
  function districtMask(points,complement=false){
    const raster=layer(),g=raster.ctx;
    // Curves use the local vertex midpoint as the tangent. Soft overlap only
    // occurs in negative space; the held portions of the vines stay opaque.
    if(complement)g.fillRect(0,0,N,N);
    g.globalCompositeOperation=complement?'destination-out':'source-over';
    g.filter='blur(2.2px)';
    const half=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    g.beginPath();
    g.moveTo(...half(points[points.length-1],points[0]));
    points.forEach((v,i)=>{g.quadraticCurveTo(...v,...half(v,points[(i+1)%points.length]));});
    g.closePath();g.fill();g.filter='none';
    return g.getImageData(0,0,N,N).data;
  }

  let maps=null,cache=new WeakMap();
  function prepare(){
    if(maps)return maps;
    const mask=layer(), wash=layer(), blend=layer(), staging=layer();
    const weight=zoneData.map(()=>new Float32Array(count));
    const sum=Array.from({length:5},()=>new Float32Array(count));
    const phase=zoneData.map(()=>new Float32Array(count));
    const dest=mask.ctx.createImageData(N,N), light=wash.ctx.createImageData(N,N);
    const shapes=footprints.map((p,i)=>districtMask(p,i===2));
    for(let y=0;y<N;y++){
      for(let x=0;x<N;x++){
        const i=y*N+x, j=i*4+3;
        const pond=shapes[0][j]/255;
        const lower=Math.max(pond,shapes[1][j]/255);
        const nonSummit=Math.max(lower,shapes[2][j]/255);
        weight[0][i]=pond;
        weight[1][i]=lower-pond;
        weight[2][i]=nonSummit-lower;
        weight[3][i]=1-nonSummit;
        for(let z=0;z<4;z++){
          sum[z+1][i]=sum[z][i]+weight[z][i];
          const origin=zoneData[z], dx=(x-origin.x*N)/origin.rx,dy=(y-origin.y*N)/origin.ry;
          const grain=(Math.sin(x*.078+y*.112)*Math.cos(y*.137-x*.052)+Math.sin(y*.102-x*.15)*.59)*.045;
          // Uneven release from the main flower. Inspired by shrinking living tissue,
          // not a uniform radial mask or a strip wiping over the whole sphere.
          phase[z][i]=clamp(Math.hypot(dx+dy*.12,dy-dx*.09)*.89+grain,0,1.1);
        }
      }
    }
    const staticMasks=[null];
    for(let z=1;z<4;z++){
      const fixed=layer(), image=fixed.ctx.createImageData(N,N);
      for(let i=0;i<count;i++)image.data[i*4+3]=255*sum[z][i];
      fixed.ctx.putImageData(image,0,0);staticMasks[z]=fixed.c;
    }
    maps={mask,wash,blend,staging,weight,sum,phase,dest,light,staticMasks};
    return maps;
  }

  // Paint the clean geography against the infected art's registered river and
  // stones. The inputs have very slightly different painted cameras. Mesh
  // registration preserves the exact infected sprite and a fixed clean terrain.
  const ties=[
    [83,254,1,-7],[91,283,-4,-7],[95,322,-6,-6],[101,340,-5,-5],[114,365,-4,-5],[132,205,5,-11],[192,111,8,-11],[161,335,11,-7],
    [164,374,11,-7],[250,147,10,-10],[231,181,13,-15],[231,213,10,-13],
    [145,278,15,-18],[197,304,16,-14],[218,356,12,-7],[232,385,6,-1],
    [276,274,9,-14],[332,123,-4,-11],[350,182,-3,-12],[388,245,-3,-11],
    [392,275,2,-14],[357,308,2,-14],[315,353,3,-14],[293,392,-2,-10],
    [271,428,4,0],[243,457,1,-6],[418,354,0,-12]
  ];
  let guide=null;
  function paintRegistered(g,art,factor=1){
    const cols=12, size=N/cols;
    if(!guide){
      guide=[];
      for(let row=0;row<=cols;row++){
        for(let col=0;col<=cols;col++){
          const x=col*size,y=row*size;
          let dx=0,dy=0,w=0;
          for(const [sx,sy,ux,uy] of ties){
            const k=1/(210+(x-sx)**2+(y-sy)**2)**1.54;
            dx+=ux*k;dy+=uy*k;w+=k;
          }
          guide.push([x,y,dx/w,dy/w]);
        }
      }
    }
    const mesh=guide.map(([x,y,dx,dy])=>[x,y,x+factor*dx,y+factor*dy]);
    function half(a,b,c,upper){
      // Each triangle has two axis-aligned original edges, so the affine
      // transform can be built without matrix inversion. The feathered
      // overlap is inside the shared painted sheet, leaving no grid seams.
      const abx=b[2]-a[2],aby=b[3]-a[3],acx=c[2]-a[2],acy=c[3]-a[3];
      const mxx=(upper?abx:acx-abx)/size,mxy=(upper?aby:acy-aby)/size;
      const myx=(upper?acx-abx:abx)/size,myy=(upper?acy-aby:aby)/size;
      const cx=(a[2]+b[2]+c[2])/3, cy=(a[3]+b[3]+c[3])/3;
      g.save();g.beginPath();
      for(const q of [a,b,c])g.lineTo(cx+(q[2]-cx)*1.13,cy+(q[3]-cy)*1.13);
      g.closePath();g.clip();
      g.transform(mxx,mxy,myx,myy,a[2]-mxx*a[0]-myx*a[1],a[3]-mxy*a[0]-myy*a[1]);
      // Local source rect (with overlap) avoids repeatedly copying the full
      // 512px image while the clear world's final alignment settles.
      const u=Math.max(0,a[0]-6),v=Math.max(0,a[1]-6);
      const w=Math.min(N-u,size+12),h=Math.min(N-v,size+12);
      const imageWidth=art.naturalWidth||art.width,imageHeight=art.naturalHeight||art.height;
      g.drawImage(art,u*imageWidth/N,v*imageHeight/N,w*imageWidth/N,h*imageHeight/N,u,v,w,h);
      g.restore();
    }
    for(let y=0;y<cols;y++)for(let x=0;x<cols;x++){
      const a=mesh[y*(cols+1)+x], b=mesh[y*(cols+1)+x+1], c=mesh[(y+1)*(cols+1)+x+1],d=mesh[(y+1)*(cols+1)+x];
      half(a,b,c,true);half(a,d,c,false);
    }
  }
  function registered(art){
    if(cache.has(art))return cache.get(art);
    const app=layer();
    paintRegistered(app.ctx,art);
    cache.set(art,app.c);
    return app.c;
  }
  const seed=(i,j)=>{
    let h=Math.imul(i+1,0x45d9f3b)^Math.imul(j+21,0x343fd);
    h=Math.imul(h^(h>>>16),0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);
    return ((h^(h>>>16))>>>0)/4294967296;
  };
  function orbs(){
    const p=[],m=prepare();
    for(let z=0;z<4;z++){
      const zone=zoneData[z], list=[];
      for(let k=0;k<200&&list.length<32;k++){
        const angle=seed(k,z+4)*TAU, len=32+seed(k,z+11)*104;
        const x=Math.round(zone.x*N+Math.cos(angle)*len),y=Math.round(zone.y*N+Math.sin(angle)*len*.88);
        const i=y*N+x;
        if(x<85||x>=423||y<115||y>=435||Math.hypot((x-255)/175,(y-278)/165)>=.98||
           m.weight[z][i]<.82)continue;
        list.push({x,y,birth:.19+.55*m.phase[z][i],r:1.7+seed(k,z+22)*4.8,
          vx:(seed(k,z+28)-.5)*34,vy:20+seed(k,z+38)*43,turn:seed(k,z+47)*TAU,
          tint:seed(k,z+51)});
      }
      p.push(list);
    }
    return p;
  }
  let particles=null;
  function glow(ctx,x,y,rgb,r,a){
    if(r<=0||a<=.001)return;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    const rgbKey=rgb.join(',');
    g.addColorStop(0,'rgba('+rgbKey+','+a+')');
    g.addColorStop(.21,'rgba('+rgbKey+','+a*.59+')');
    g.addColorStop(.57,'rgba('+rgbKey+','+a*.22+')');
    g.addColorStop(1,'rgba('+rgbKey+',0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  function buildMask(z,t,fx){
    const m=prepare(), h=m.dest.data, l=m.light.data, w=m.weight[z], previous=m.sum[z], d=m.phase[z];
    const front=mix(-.11,1.19,smooth(.105,.85,t));
    const energy=smooth(.105,.27,t)*(1-smooth(.66,.88,t));
    const rgb=zoneData[z].rgb;
    for(let i=0,j=0;i<count;i++,j+=4){
      if(w[i]<=.00001){h[j+3]=255*previous[i];l[j+3]=0;continue;}
      const q=d[i]-front;
      h[j+3]=255*(previous[i]+w[i]*(1-smooth(-.045,.044,q)));
      if(!fx){l[j+3]=0;continue;}
      const softness=Math.max(0,1-Math.abs(q+.013)*12.5);
      if(softness<=0){l[j+3]=0;continue;}
      const brightest=Math.max(0,1-Math.abs(q+.014)*31)**2*.36;
      const strength=softness*softness*(.35+.30*Math.sin(i*.012+d[i]*38)**2);
      l[j]=mix(rgb[0],232,brightest);l[j+1]=mix(rgb[1],255,brightest);l[j+2]=mix(rgb[2],190,brightest);
      l[j+3]=(strength+brightest)*Math.pow(w[i],1.3)*energy*137;
    }
    m.mask.ctx.putImageData(m.dest,0,0);
    if(fx)m.wash.ctx.putImageData(m.light,0,0);
    return m.mask.c;
  }

  function plantLight(g,z,t){
    const zone=zoneData[z],pop=smooth(.055,.185,t)*(1-smooth(.185,.39,t));
    const end=smooth(.49,.69,t)*(1-smooth(.76,1,t));
    g.save();g.globalCompositeOperation='lighter';
    glow(g,N*zone.x,N*zone.y,zone.rgb,31+pop*20,pop*.54);
    glow(g,N*zone.x-2,N*zone.y-5,[254,255,209],9+pop*11,pop*.39);
    glow(g,N*zone.x+7,N*zone.y+5,z===0?[79,236,255]:[186,255,125],54,end*.15);
    particles ||= orbs();
    for(const p of particles[z]){
      const age=t-p.birth;
      if(age<=0||age>.41)continue;
      const q=age/.41,b=smooth(0,.14,q)*(1-smooth(.30,1,q));
      const x=p.x+p.vx*q+Math.sin(p.turn+q*4)*q*4,y=p.y-p.vy*q+p.vy*.14*q*q;
      const radius=p.r*mix(.56,1.04,smooth(0,.32,q))*(1-.46*q);
      const rgb=p.tint<.48?zone.rgb:p.tint<.85?[187,255,125]:[244,255,210];
      glow(g,x,y,rgb,radius*2.8,b*.62);
      g.save();g.translate(x,y);g.rotate(p.turn+q*.5);
      g.globalCompositeOperation='source-over';g.globalAlpha=b*.94;
      const fill=g.createLinearGradient(-radius,-radius,radius,radius);
      fill.addColorStop(0,'#ffffdf');fill.addColorStop(.39,'rgb('+rgb.join(',')+')');fill.addColorStop(1,'#70bc51');
      g.fillStyle=fill;g.beginPath();g.ellipse(0,0,radius*.86,radius*.54,0,0,TAU);g.fill();g.restore();
    }
    g.restore();
  }

  let ownershipArt;
  function showOwnership(g,infected){
    if(!ownershipArt){
      const target=layer(), m=prepare(), d=target.ctx.createImageData(N,N);
      const owners=new Uint8Array(count);
      const palette=[[250,218,122],[247,144,177],[194,158,253],[135,225,222]];
      for(let i=0;i<count;i++){
        let group=0;
        for(let z=1;z<4;z++)if(m.weight[z][i]>m.weight[group][i])group=z;
        owners[i]=group;
      }
      for(let y=2;y<N-2;y++)for(let x=2;x<N-2;x++){
        const i=y*N+x, id=owners[i], k=i*4;
        const boundary=id!==owners[i-1]||id!==owners[i+1]||id!==owners[i-N]||id!==owners[i+N];
        const halo=id!==owners[i-2]||id!==owners[i+2]||id!==owners[i-2*N]||id!==owners[i+2*N];
        const rgb=boundary?[255,249,223]:palette[id];
        d.data[k]=rgb[0];d.data[k+1]=rgb[1];d.data[k+2]=rgb[2];
        d.data[k+3]=boundary?190:halo?100:23;
      }
      target.ctx.putImageData(d,0,0);
      target.ctx.globalCompositeOperation='destination-in';target.ctx.drawImage(infected,0,0,N,N);
      ownershipArt=target.c;
    }
    g.drawImage(ownershipArt,0,0);
  }

  function mapLabels(g,cleared){
    g.save();g.textAlign='center';g.textBaseline='middle';g.font='800 16px system-ui, sans-serif';
    for(let i=0;i<zones.length;i++){
      const z=zones[i],x=N*z.x,y=N*z.y;
      g.fillStyle='#15364a';g.strokeStyle=i<cleared?'#9dfbcb':z.color;g.lineWidth=2.2;
      g.beginPath();g.arc(x,y,12,0,TAU);g.fill();g.stroke();
      g.fillStyle='#fff9db';g.fillText(String(i+1),x,y+.4);
    }
    g.restore();
  }

  function draw(ctx,clean,infected,{cleared=0,progress,now=0,x=0,y=0,size=Math.min(ctx.canvas.width,ctx.canvas.height),effects=true,map=false,alreadyRegistered=false}={}){
    let z=clamp(Math.floor(cleared),0,4);
    const active=z<4&&typeof progress==='number'&&progress>0&&progress<1;
    if(z<4&&typeof progress==='number'&&progress>=1)z++;
    ctx.save();ctx.translate(x,y);ctx.scale(size/N,size/N);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    if(!active&&(z===0||z===4)){
      // The same registered clean surface is used across all states, so
      // the last zone cannot shift the other three already-cleared biomes.
      ctx.drawImage(z===0?infected:(alreadyRegistered?clean:registered(clean)),0,0,N,N);
      if(map){showOwnership(ctx,infected);mapLabels(ctx,z);}
      ctx.restore();
      return;
    }
    const m=prepare(),old=m.blend.ctx,next=m.staging.ctx;
    const t=active?clamp(progress):0;
    const mask=active?buildMask(z,t,effects):m.staticMasks[z];
    const cleanSource=alreadyRegistered?clean:registered(clean);
    old.globalCompositeOperation='copy';old.drawImage(infected,0,0,N,N);
    old.globalCompositeOperation='destination-out';old.drawImage(mask,0,0);
    next.globalCompositeOperation='copy';next.drawImage(cleanSource,0,0,N,N);
    next.globalCompositeOperation='destination-in';next.drawImage(mask,0,0);
    old.globalCompositeOperation='lighter';old.drawImage(m.staging.c,0,0);
    if(active&&effects){
      // The soft material light follows only this district and is clipped to
      // the original painted silhouette, never across the whole backdrop.
      next.globalCompositeOperation='copy';next.drawImage(m.wash.c,0,0);
      next.globalCompositeOperation='destination-in';next.drawImage(infected,0,0,N,N);
      old.drawImage(m.staging.c,0,0);
      plantLight(old,z,t);
    }
    ctx.drawImage(m.blend.c,0,0);
    if(map){showOwnership(ctx,infected);mapLabels(ctx,z);}
    ctx.restore();
  }
  window.FloraVariantA=Object.freeze({draw,zones});
})();
