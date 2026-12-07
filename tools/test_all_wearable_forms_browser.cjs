/* Native renderer sweep for the complete accessory collection. Run with local release and WARDROBE_FIT_URL. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const url=process.env.WARDROBE_FIT_URL||'http://127.0.0.1:8766/';
const out=process.env.WARDROBE_FIT_OUT||'outputs/wearable-fit';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const c=await b.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.on('response',resp=>{if(resp.status()>=400&&resp.url().includes('/assets/ui/wardrobe/'))errors.push(resp.url());});
  await c.addInitScript(()=>{
   if(!localStorage.getItem('slime_feed_and_fall_save'))localStorage.setItem('slime_feed_and_fall_save',JSON.stringify({schemaVersion:29,tutorialStep:'done',onboarding:{version:7,enabled:false},unlockedMutations:['fire'],sound:false}));
  });
  await p.goto(url);await p.waitForFunction(()=>window.SlimeAvatarRenderer&&window.SlimeWearableFormFit);
  const proof=await p.evaluate(async()=>{
    const A=SlimeAvatarRenderer, variants=SlimeWearableFormFit.variants, list=SlimeWardrobe.catalogs.accessories;
    const c=document.createElement('canvas');c.width=500;c.height=500;
    const t=c.getContext('2d',{willReadFrequently:true});
    const options={x:250,y:290,radius:103,appearance:'cute-v2',skin:'classic',timestamp:11500,emotion:'focused'};
    const refs={};
    const bytes=()=>t.getImageData(0,0,500,500).data;
    function frame(body,style,accessory){
     t.clearRect(0,0,500,500);
     A.drawSlimeAvatar(t,{...options,...body,...style,accessory});
     return bytes();
    }
    const forms=Array.isArray(variants)?variants:Object.keys(variants);
    for(const entry of list)await A.whenReady(entry.id);
    const results={},art={};
    for(const form of forms){
      const o=form==='classic'?{}:{bodyVariant:form,fireEyes:form.startsWith('fire'),electricEyes:form.startsWith('electric'),frostEyes:form.startsWith('frost'),psionicsEyes:form.startsWith('psionics'),sporesEyes:form.startsWith('spores')};
      await A.preloadAppearance({...options,...o});
      results[form]={};
      for(const [pose,style] of Object.entries({rest:{},squash:{scaleX:1.13,scaleY:.83,rotation:.045,tipSway:.08}})){
        const plain=frame(o,style,'none');
        for(const entry of list){
          const fit=frame(o,style,entry.id);
          let changed=0,edge=0;
          for(let i=0;i<fit.length;i+=4){
           if(fit[i]===plain[i]&&fit[i+1]===plain[i+1]&&fit[i+2]===plain[i+2]&&fit[i+3]===plain[i+3])continue;
           changed++;
           const pix=i>>2, x=pix%500,y=(pix-x)/500;
           if(fit[i+3]>35&&Math.min(x,499-x,y,499-y)<2)edge++;
          }
          (results[form][pose]??={})[entry.id]={changed,edge};
          if(pose==='rest'&&['classic','fireUltra','frostUltra','electricUltra','psionicsUltra'].includes(form)&&
              ['catHeadphones','flowerCrown','angelHalo','devilHorns','mouseEars','royalCirclet','sideBows','sixSeven','makeup','robloxFace','hypnoGlasses','prankGlasses','clownNose','ledMask','pixel'].includes(entry.id)){
             art[form+'-'+entry.id]=c.toDataURL();
          }
        }
      }
    }
    return {results,art};
  });
  const vari=Object.keys(proof.results);
  assert(vari.includes('psionicsUltra')&&vari.length>=25,'Native Psy and other renderer variants are represented');
  let checks=0;
  for(const [form,poses] of Object.entries(proof.results))for(const [pose,items] of Object.entries(poses))for(const [item,m] of Object.entries(items)){
    assert.equal(m.edge,0,`${form} ${pose} ${item}: visible outfit pixels must remain inside frame`);
    if(item!=='emojiFace')assert(m.changed>10,`${form} ${pose} ${item} must render visible pixels`);
    checks++;
  }
  assert.deepEqual(errors,[]);
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(out+'/checks.json',JSON.stringify(proof.results,null,2));
  for(const [name,img] of Object.entries(proof.art))fs.writeFileSync(out+'/'+name+'.png',Buffer.from(img.split(',')[1],'base64'));
  console.log(`Native wearable fit: ${checks} product/form/pose combinations, ${vari.length} form variants including Psi, zero art missing or canvas edge collisions.`);
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
