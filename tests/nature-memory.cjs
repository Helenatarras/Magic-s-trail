// Compare live V8 and backing-store allocation in Chrome. Not GPU or OS memory.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio','--enable-precise-memory-info']});
 try{
  for(const file of ['dist/index.html',...(process.argv.slice(2))]){
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(90000);
   const monitor=await page.context().newCDPSession(page);
   await page.context().setOffline(true);
   const record=async(stage,gc=true)=>{
     if(gc)await monitor.send('HeapProfiler.collectGarbage');
     const usage=await monitor.send('Runtime.getHeapUsage');
     const data=await page.evaluate(()=>({memory:Math.round(performance.memory.usedJSHeapSize/1048576),
       gl:gl.getError(),tiles:meadowTiles.size,verts:staticCount,frames,clouds:vapourAtlas.size}));
     for(const k of Object.keys(usage))usage[k]=+(usage[k]/1048576).toFixed(2);
     console.log(JSON.stringify({file,stage,...usage,...data}));
     assert.equal(data.gl,0);
   };
   await page.goto(pathToFileURL(path.resolve(file)).href);
   await record('menu',false);
   await record('retained');
   await page.tap('#start');
   await page.evaluate(()=>{setSound(false);ridePrefs.auto=true;selectGait(3)});
   await page.waitForTimeout(14000);
   await record('gallop',false);
   await record('after ride');
   await page.evaluate(()=>{natureClock=640;weatherMode='storm';rainAmount=1;atmosphere.storm=1;atmosphere.cover=1});
   await page.waitForTimeout(14000);
   await record('storm',false);
   await record('night');
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser.close()}
})();
