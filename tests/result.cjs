const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(90000);
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.tap('#start');
  await page.evaluate(()=>{
    setSound(false);elapsed=482;
    for(const o of course){timingId=o.id;award(o)}
    Object.assign(state,{x:FINISH.x,z:FINISH.z,speed:0,gait:0});
    finishRide();
  });
  assert.equal(await page.textContent('#finishedScore'),'2590');
  const failed=[];
  for(const [width,height] of [[320,568],[375,667],[390,844],[568,320],[667,375],[844,390],[768,1024],[1280,720]]){
   await page.setViewportSize({width,height});
   await page.waitForTimeout(200);
   const report=await page.evaluate(()=>{
    const card=$('.finishcard'),r=card.getBoundingClientRect();
    const cut=[...card.querySelectorAll('button')].filter(el=>{
     const b=el.getBoundingClientRect();
     return b.top<r.top||b.bottom>r.bottom||b.height<39||!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    }).map(b=>b.id);
    return {cut,overflow:card.scrollHeight-card.clientHeight};
   });
   console.log(width,height,report);
   if(report.cut.length||report.overflow>2)failed.push(width);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'result-'+width+'.jpg'),quality:91});
  }
  await page.tap('#finishNew');
  assert.deepEqual(await page.evaluate(()=>[state.finished,state.paused,score,ridePrefs.best,ridePrefs.rounds]),[false,false,0,2590,1]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(failed,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
