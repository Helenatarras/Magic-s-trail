const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const phone=!!process.env.TOUCH;
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:980,height:556},hasTouch:phone});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(90000);
  if(process.env.SOFT)await page.addInitScript(()=>{
   const orig=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(mode,...args){return mode==='webgl'?null:orig.call(this,mode,...args)};
  });
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.click('#start');
  const scenes=await page.evaluate(()=>{
  let out=[];
  for(const [index,[u,v]] of places.entries()){
   const id=['lily','fox','ring','birch','mill','moor','pine','view'][index];
   for(const [suffix,day,r] of [['',46,16],['-near',261,6],['-dawn',1083,23]]){
    let found=false;
    for(let i=0;i<32;i++){
     const a=(index===4?Math.PI:0)+i*.79,x=u-r*sin(a),z=v-r*cos(a);
     if(!allowed(x,z)||nearWater(x,z,.1))continue;
     out.push([id+suffix,day,x,z,u,v]);found=true;break;
    }
    if(!found)throw Error('Missing approach '+id);
   }
  }
  return out;
 });
 assert.equal(scenes.length,24);
 for(const [id,t,x,z,u,v] of scenes){
   const report=await page.evaluate(async([id,t,x,z,u,v])=>{
    setSound(false);state.paused=true;state.first=true;state.x=x;state.z=z;
    natureClock=t;weatherMode='dry';rainAmount=0;atmosphere.cover=.27;atmosphere.wet=0;
    camHeading=state.heading=Math.atan2(u-x,v-z);camX=null;document.querySelector('#hint').style.opacity=0;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    return {trees:forests.length,night:atmosphere.night,valid:allowed(x,z),error:software?0:gl.getError()};
   },[id,t,x,z,u,v]);
   console.log(id,report);
   assert.equal(report.error,0);assert.ok(report.valid);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,id+'.jpg'),quality:93});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();