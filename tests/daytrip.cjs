// Play with touch input and a real clock, including a stop and a page reload.
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.context().setOffline(true);
  const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,n+'.jpg'),quality:92})};
  const tap=s=>page.tap(s);
  const free=async()=>{await tap('[data-ride=free]');await tap('#start')};
  const gallop=()=>tap('[data-gait="3"]');
  const pond='Näckrosdammen';
  const ride=async name=>{
   await tap('#menu');
   await page.selectOption('#excursion',name);
   await tap('#trailTogglePause');
   await tap('#resume');
   await gallop();
  };
  const arrival=async name=>{
   const at=Date.now();
   await page.waitForFunction(()=>!excursionGoal&&state.speed<.05&&!state.gait,null,{timeout:150000});
   const r=await page.evaluate(name=>{
    const [x,z]=excursionPoint(name);
    return {d:Math.hypot(x-state.x,z-state.z),score,elapsed,freeRide,guideOn,horseKey,visited:ridePrefs.visited};
   },name);
   console.log(name,Date.now()-at,r);
   assert(r.d<(name==='Stallet'?3:12)&&r.freeRide&&!r.guideOn&&!r.score&&!r.elapsed&&r.visited.includes('Näckrosdammen'));
   await shot(name==='Stallet'?'home':'pond');
  };
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await free();
  await ride(pond);
  await page.waitForFunction(()=>state.distance>12);
  await page.keyboard.down('ArrowLeft');
  await page.waitForFunction(()=>!guideOn);
  await page.keyboard.up('ArrowLeft');
  assert.equal(await page.evaluate(()=>excursionGoal),pond);
  await tap('#trailToggle');
  await page.waitForFunction(()=>state.distance>32);
  await tap('#menu');
  const saved=await page.evaluate(()=>[state.x,state.z,excursionGoal,guideOn]);
  await page.reload();
  await free();
  assert.deepEqual(await page.evaluate(()=>[state.x,state.z,excursionGoal,guideOn]),saved);
  await gallop();
  await arrival(pond);
  await ride('Stallet');
  await arrival('Stallet');
  await tap('#stableDismount');
  await page.waitForFunction(()=>state.dismounted);
  await shot('stable');
  assert.deepEqual(errors,[]);
  console.log('PASS round trip, manual takeover, resume, arrival and dismount');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
