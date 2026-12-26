const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const issues=[];
  page.on('pageerror',e=>{issues.push(e.message);console.error(e.message)});
  page.on('request',req=>{
   const url=req.url();
   if(/^https?:/.test(url)||url.startsWith('file:')&&!req.isNavigationRequest())issues.push(url.slice(0,200));
  });
  page.setDefaultTimeout(90000);
  const ctx=page.context();
  await ctx.setOffline(true);
  await page.goto(pathToFileURL(path.resolve(process.argv[2]||'Magics-Trail.html')).href);
  const snap=async name=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+'.jpg'),quality:94})};
  await snap('offline-intro');
  assert.equal(await page.evaluate(()=>[...document.images].every(i=>i.naturalWidth>0)),true);
  await page.tap('[data-ride=free]');
  await page.check('[name=horse-start][value=qimra]',{force:true});
  await page.tap('#start');
  await page.tap('[data-gait="1"]');
  await page.waitForFunction(()=>state.distance>1&&Object.keys(layers).length===9);
  const audio=await page.evaluate(()=>({
    mode:audioMode,state:audio.state,files:Object.keys(soundBuffers).length,
    loaded:Object.values(soundFiles).every(src=>src.startsWith('blob:'))
  }));
  console.log(audio);
  assert(audio.loaded&&audio.state==='running');
  await page.tap('#menu');
  await page.tap('.audio-settings > summary');
  await page.selectOption('#audioMode','native');
  await page.tap('.audio-settings > summary');
  await page.tap('#resume');
  await page.waitForFunction(()=>nativePlayer.readyState>=2&&!nativePlayer.paused&&nativePlayer.currentTime>0);
  await snap('offline-ride');
  await page.tap('#menu');
  const before=await page.evaluate(()=>[horseKey,state.x,state.z]);
  await page.reload();
  await page.tap('[data-ride=free]');
  await page.tap('#start');
  assert.deepEqual(await page.evaluate(()=>[horseKey,state.x,state.z]),before);
  assert.equal(await page.evaluate(()=>audioMode),'native');
  assert.deepEqual(issues,[]);
  console.log('PASS offline boot, images, both audio modes, movement and reload');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
