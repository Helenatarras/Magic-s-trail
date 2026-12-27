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
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  await page.click('#start');
  const scenes=await page.evaluate(()=>{
  let out=[];
  for(const [name,x,z] of [['sun',95,43],['eve',83,-213],['rain',188,-71],['dark',-105,-103],['road',-78,5]]){
    const candidate=paths.filter(p=>!p.yard&&!!p.road===(name==='road'))
     .map(path=>closestOnPath(path,x,z)).filter(Boolean).sort((a,b)=>a.d-b.d)[0];
    if(!candidate)throw Error('Missing trail '+name);
    const q=pathPoint(candidate.seg.path,projectS(candidate),1);
    for(const dir of [-1,1]){
     out.push([name+(dir<0?'a':'b'),({sun:5,eve:1532,rain:188,dark:1810,road:304})[name],q.x,q.z,q.x+q.tx*dir,q.z+q.tz*dir]);
    }
  }
  return out;
 });
 for(const [id,t,x,z,u,v] of scenes){
   const report=await page.evaluate(async([id,t,x,z,u,v])=>{
    setSound(false);state.paused=true;state.first=false;state.x=x;state.z=z;
    natureClock=t;const wet=id.startsWith('rain');weatherMode=wet?'heavy':'dry';rainAmount=wet?1:0;atmosphere.cover=wet?.91:.37;atmosphere.wet=wet?1:0;
    camHeading=state.heading=Math.atan2(u-x,v-z);camX=null;document.querySelector('#hint').style.opacity=0;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    return {night:atmosphere.night,valid:allowed(x,z),error:software?0:gl.getError()};
   },[id,t,x,z,u,v]);
   console.log(id,report);
   assert.equal(report.error,0);assert.ok(report.valid);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,id+'.jpg'),quality:93});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();