const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const env={window:{}};vm.runInNewContext(fs.readFileSync('js/rendering/ore-transfer.js','utf8'),env);
const fx=env.window.SlimeOreTransfer,run={cameraY:150},shown=[];
const crop={width:880,height:1680,getBoundingClientRect:()=>({width:220,height:420,left:30,top:50})};
const gem={complete:true,naturalWidth:128,getBoundingClientRect:()=>({width:20,height:20,left:44,top:60})};
const art={save(){},restore(){},rotate(){},drawImage(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
  translate(x,y){assert(Number.isFinite(x+y));this.last=[x,y];}};
const matrix={a:2,b:0,c:0,d:2,e:0,f:0};
const draw=(at,low=false,reduce=false)=>fx.draw(art,run,at,crop,gem,440,840,matrix,low,n=>shown.push(n),reduce);
const vein={x:170,y:380,w:60,h:60};
fx.queue(run,vein,7,1000);
draw(1104);assert.equal(run.oreTransfer.flights.length,0);
run.cameraY=680; // Very fast descent leaves the broken tile above the viewport.
draw(1105);assert.equal(run.oreTransfer.flights.length,1);
assert.deepEqual(art.last,[200,260],'still bursts from the initially visible ore');
fx.shift(run,1000);draw(2250);assert.equal(shown.length,0);
draw(2639);assert(Math.hypot(art.last[0]-48,art.last[1]-40)<1);
draw(2640);assert.deepEqual(shown,[7]);assert.equal(run.oreTransfer.unshown,0);
for(let i=0;i<1000;i++)fx.queue(run,vein,7,3000);
assert.equal(run.oreTransfer.group.sources.length,14);
draw(3105,true);assert.equal(run.oreTransfer.flights.length,2);
for(let i=0;i<10;i++)fx.queue(run,vein,5,3200);
draw(3350,true);assert.equal(run.oreTransfer.flights.length,2);
draw(3700,true);assert.deepEqual(shown,[7,7000]);assert.equal(run.oreTransfer.unshown,50);
draw(3750,true,true);assert.deepEqual(shown,[7,7000,50]);assert.equal(run.oreTransfer.unshown,0);
draw(4000,true,true);assert.equal(shown.length,3,'no duplicate arrival');
console.log('Ore transfer: real HUD coordinates, fast camera, pause, limited flight count and exact batch receipt passed.');
