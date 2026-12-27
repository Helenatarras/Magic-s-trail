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
  for(const [id,t,x,z,u,v] of [['noon',70,-10,2,2,9],['eve',405,-10,2,2,9],['night',645,-10,2,2,9],['stable',680,-3,8,2,9],['red',620,-5,-5,-3,12],['home',690,-40,-10,-24,-7],['return',760,-14,-8,2,10]]){
   const report=await page.evaluate(async([id,t,x,z,u,v])=>{
    setSound(false);state.paused=true;state.first=true;state.x=x;state.z=z;
    natureClock=t;weatherMode='dry';rainAmount=0;atmosphere.cover=.27;atmosphere.wet=0;
    camHeading=state.heading=Math.atan2(u-x,v-z);camX=null;document.querySelector('#hint').style.opacity=0;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    return {lights:yardLights.length,level:yardPower(),night:atmosphere.night,valid:allowed(x,z),error:software?0:gl.getError()};
   },[id,t,x,z,u,v]);
   console.log(id,report);
   assert.equal(report.error,0);assert.equal(report.lights,5);assert.ok(report.valid);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,id+'.jpg'),quality:93});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();