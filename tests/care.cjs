const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
  page.setDefaultTimeout(90000);
  if(process.env.SOFT)await page.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(mode,...args){return mode==='webgl'?null:original.call(this,mode,...args)};
  });
  const snap=async label=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,label+'.jpg'),quality:94})};
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.tap('#start');await page.tap('#menu');await page.tap('#switchHorse');
  for(const [key,width,height] of [['maggie',390,844],['mirre',1280,720],['qimra',568,320],['mirre',320,568]]){
   await page.setViewportSize({width,height});
   await page.selectOption('#stableHorse',key);
   const before=await page.evaluate(()=>currentRide());
   await snap('stable-'+width);
   await page.tap('#careOpen');
   await page.waitForFunction(()=>careView?.eye&&equine.bones.get('poll'));
   await page.waitForTimeout(300);
   await snap(key+'-'+width);
   await page.touchscreen.tap(9,height*.28);
   assert.equal(await page.evaluate(()=>careView.touched),false);
   await page.touchscreen.tap(width/2,height/2);
   await page.waitForFunction(()=>careView.relax>.55,null,{timeout:10000});
   await snap('stroke-'+width);
   assert.match(await page.textContent('#careMessage'),/sänker|sluter|vänder/);
   if(width===1280){
    await page.keyboard.press('Escape');
    await page.tap('#careOpen');
    await page.keyboard.press('Space');
    assert.equal(await page.evaluate(()=>careView.touched),true);
   }
   await page.tap('#careClose');
   assert.deepEqual(await page.evaluate(()=>currentRide()),before);
   assert(await page.isVisible('#mountAgain'));
   console.log(key,width,'PASS');
  }
  await page.tap('#mountAgain');
  await page.tap('[data-gait="1"]');
  await page.waitForFunction(()=>state.speed>.15);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
