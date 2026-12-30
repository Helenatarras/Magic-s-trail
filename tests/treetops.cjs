const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const phone=!!process.env.TOUCH;
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:980,height:556},hasTouch:phone});
  if(process.env.STRAIGHT)await page.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(mode,options){
    return original.call(this,mode,mode==='webgl'?{...options,premultipliedAlpha:false}:options);
   };
  });
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(90000);
  if(process.env.SOFT)await page.addInitScript(()=>{
   const orig=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(mode,...args){return mode==='webgl'?null:orig.call(this,mode,...args)};
  });
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  await page.click('#start');
  await page.evaluate(()=>{
   window.testCounts=[];
   const actual=drawForestLight;
   drawForestLight=(eye,target)=>{
     const n=actual(eye,target);
     window.testCounts.push(n);
     return n;
   };
 });
 const scenes=await page.evaluate(()=>{
  let out=[];
  for(const kind of [0,1]){
   const [u,v,h]=forests.find(([u,v,h,k])=>k===kind&&h>12&&h<16&&v>-200&&v<190&&u< -40
    &&allowed(u,v-27)&&!nearWater(u,v-27,2)&&!forests.some(([x,z])=>Math.abs(u-x)<4&&z>v-29&&z<v-4));
   const id=kind?'leaf':'fir';
   for(const [suffix,day] of [['-day',15],['-gold',275],['-blue',418],['-night',628],['-storm',123],['-mist',1086]])out.push([id+suffix,day,u,v-27,u,v]);
   out.push([id+'-side',110,u,v-27,u-9,v]);
  }
  return out;
 });
 for(const [id,t,x,z,u,v] of scenes){
   const report=await page.evaluate(async([id,t,x,z,u,v])=>{
    setSound(false);state.paused=true;state.first=true;state.x=x;state.z=z;
    natureClock=t;const wet=id.endsWith('-storm');
    weatherMode=wet?'storm':'dry';rainAmount=wet?1:0;atmosphere.storm=wet?1:0;atmosphere.cover=wet?1:.27;atmosphere.wet=wet?1:0;
    camHeading=state.heading=Math.atan2(u-x,v-z);camX=null;document.querySelector('#hint').style.opacity=0;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    return {visible:window.testCounts.at(-1),depth:software||gl.getParameter(gl.DEPTH_WRITEMASK),blend:!software&&gl.isEnabled(gl.BLEND),trees:forests.length,aa:!software&&gl.getContextAttributes().antialias,alpha:!software&&gl.getContextAttributes().premultipliedAlpha,night:atmosphere.night,valid:allowed(x,z),error:software?0:gl.getError()};
   },[id,t,x,z,u,v]);
   console.log(id,report);
   assert.equal(report.error,0);assert.ok(report.valid);if(!process.env.SOFT)assert.equal(report.alpha,!process.env.STRAIGHT);
   assert.ok(report.depth&&!report.blend);
   if(!process.env.SOFT){
    if(/-(night|storm)$/.test(id))assert.equal(report.visible,0);
    if(id.endsWith('-day'))assert.ok(report.visible>0&&report.visible<=(phone?14:32));
   }
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,id+'.jpg'),quality:93});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();