// Real-time ride. Never call update() or advance a simulated clock.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const desktop=process.argv.includes('--desktop');
  const page=await browser.newPage({viewport:desktop?{width:1280,height:720}:{width:390,height:844},hasTouch:!desktop});
  const press=selector=>desktop?page.click(selector):page.tap(selector);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(90000);
  const url=pathToFileURL(path.resolve('dist/index.html')).href;
  const snap=async name=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+'.jpg'),quality:91})};
  const benchmark=process.argv.includes('--benchmark');
  for(let trial=1;trial<=(benchmark?3:1);trial++){
   await page.goto(url);
   await press('#start');
   await page.evaluate(()=>{
    setSound(false);ridePrefs.auto=true;
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    window.measurement={renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',at:performance.now(),frames};
   });
   await press('[data-gait="3"]');
   let last=-1,stalled=0;
   for(;;){
    await page.waitForTimeout(10000);
    const r=await page.evaluate(()=>{
     const m=window.measurement,secs=(performance.now()-m.at)/1000;
     return {secs:Math.round(secs),fps:+((frames-m.frames)/secs).toFixed(2),sim:+elapsed.toFixed(1),done:course.filter(o=>o.done).length,finished:state.finished,score,gait:state.gait,hint:$('#hint').textContent};
    });
    console.log(JSON.stringify({trial,...r}));
    assert.deepEqual(errors,[]);
    stalled=r.sim===last?stalled+1:0;last=r.sim;
    assert(stalled<4,'Ride stopped at '+JSON.stringify(r));
    if(benchmark&&r.secs>=60){
      console.log('60s',trial,await page.evaluate(()=>window.measurement.renderer),r.fps);
      break;
    }
    if(r.finished){
     assert.equal(r.done,12);
     assert.equal(r.score,1540);
     await snap('homecoming');
     await press('#finishFree');
     // Navigation exposes the intro markup before the game restores its
     // mode from #utflykt. Assert the selection once the start button works.
     await page.waitForSelector('#welcome:not(.hidden) #start:enabled');
     assert.equal(await page.getAttribute('[data-ride=free]','aria-pressed'),'true');
     await press('#start');
     assert.equal(await page.evaluate(()=>freeRide&&score===0),true);
     console.log('PASS real-time ride and handoff to free ride');
     break;
    }
   }
   await page.evaluate(()=>{state.started=false;localStorage.clear()});
   await page.goto('about:blank');
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
