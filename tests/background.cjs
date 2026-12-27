// Check restoration after real page navigation and a controlled visibility
// change. Playwright forces visibility even in a minimized headless window.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(90000);
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.tap('#start');
  await page.evaluate(()=>{
   window.events=[];
   for(const event of ['visibilitychange','freeze','resume'])document.addEventListener(event,()=>{
    events.push({event,hidden:document.hidden,paused:state.paused,x:state.x,z:state.z,elapsed});
   });
  });
  await page.tap('[data-gait="2"]');
  await page.waitForFunction(()=>state.speed>2);
  await page.keyboard.down('ArrowLeft');
  const visibility=hidden=>page.evaluate(hidden=>{
    if(hidden)Object.defineProperty(document,'hidden',{value:true,configurable:true});
    else delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
  await visibility(true);
  await page.waitForTimeout(1250);
  await visibility(false);
  await page.setViewportSize({width:844,height:390});
  const result=await page.evaluate(()=>({
   events,hidden:document.hidden,paused:state.paused,x:state.x,z:state.z,elapsed,
   stuck:!!held.ArrowLeft||joyPointer!==null||joyX!==0,
   saved:JSON.parse(localStorage.getItem(RIDE_KEY))
  }));
  console.log(result);
  const stop=result.events.find(e=>e.hidden);
  assert(stop&&stop.paused);
  assert(!result.hidden&&result.paused&&!result.stuck);
  for(const key of ['x','z','elapsed']){
    assert.equal(result[key],stop[key]);
    assert.equal(result.saved[key],stop[key]);
  }
  await page.keyboard.up('ArrowLeft');
  await page.tap('#resume');
  await page.waitForFunction(t=>elapsed>t+.45,result.elapsed);
  await page.tap('[data-gait="0"]');
  await page.waitForFunction(()=>state.speed<.1);
  await page.evaluate(()=>{
    window.addEventListener('pagehide',e=>{
     sessionStorage.setItem('testDeparture',JSON.stringify({x:state.x,z:state.z,elapsed,persisted:e.persisted}));
    });
  });
  await page.goto('about:blank');
  await page.goBack();
  const departure=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('testDeparture')));
  assert(departure.elapsed>result.elapsed);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(ADVENTURE_KEY)));
  for(const key of ['x','z','elapsed'])assert.equal(saved[key],departure[key]);
  if(!departure.persisted)await page.tap('#start');
  const restored=await page.evaluate(()=>({x:state.x,z:state.z,elapsed,gait:state.gait}));
  console.log({departure,restored});
  assert.equal(restored.gait,0);
  assert(Math.hypot(restored.x-departure.x,restored.z-departure.z)<.1);
  assert.deepEqual(errors,[]);
  console.log('PASS simulated visibility, rotation, resume, halt and real pagehide/back');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
