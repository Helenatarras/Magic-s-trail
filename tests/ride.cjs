const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']});
 try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 page.setDefaultTimeout(6500);
 page.setDefaultNavigationTimeout(90000);
 const start=async()=>{
  const t=Date.now();
  await page.tap('#start',{timeout:30000});
  await page.waitForFunction(()=>state.started&&frames>0,null,{timeout:15000});
  console.log('Start button to first rendered frame or later (ms)',Date.now()-t);
 };
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const snap=async name=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+'.jpg'),quality:91})};
 const go=async()=>{
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  console.log('Start (ms)',await page.evaluate(()=>{
    const n=performance.getEntriesByType('navigation')[0];
    return {interactive:Math.round(n.domInteractive),load:Math.round(n.loadEventEnd),ready:Math.round(performance.now())};
  }));
 };
 await go();
 await snap('intro');
 await start();
 await page.tap('#sound');
 assert(await page.evaluate(()=>guideOn));
 await page.tap('[data-gait="3"]');
 await page.tap('#mapToggle');
 const frozen=await page.evaluate(()=>state.x);
 await snap('map');
 assert.equal(await page.evaluate(()=>state.x),frozen);
 await page.tap('#mapToggle');
 await page.keyboard.press('c');
 await page.waitForFunction(()=>aheadObstacle(15,true),null,{timeout:16000});
 await snap('sign');
 await page.tap('#jump');
 await page.waitForFunction(()=>score>=150,null,{timeout:16000});
 await page.tap('#menu');
 const before=await page.evaluate(()=>[score,bonus,accurate,horseKey,state.x]);
 await page.check('#steady');
 await page.check('#auto');
 await page.reload();
 await start();
 assert.deepEqual(await page.evaluate(()=>[score,bonus,accurate,horseKey,state.x]),before);
 assert(await page.evaluate(()=>!soundOn&&ridePrefs.auto&&ridePrefs.steady));
 await page.tap('#menu');
 await snap('pause');
 await page.tap('#resume');
 await page.keyboard.press('c');
 await page.setViewportSize({width:1280,height:720});
 await page.waitForTimeout(500);await snap('desktop');
 for(const [width,height] of [[320,568],[375,667],[430,932],[568,320],[844,390],[768,1024],[1024,768]]){
   await page.setViewportSize({width,height});
   await page.waitForTimeout(130);
   const bad=await page.evaluate(()=>['#joystick','#jump','#mapToggle','#menu','#camera','#cameraTeam','#cameraSide','#sound','#trailToggle','[data-gait="0"]','[data-gait="3"]'].filter(s=>{
    const el=$(s),r=el.getBoundingClientRect();if(s==='#trailToggle'&&!r.width)return false;
    return r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   }));
   console.log(width,height,'blocked',bad);
   if(bad.length||width===568||width===320)await snap('view'+width);
   if(bad.length)console.log(await page.evaluate(selectors=>selectors.map(s=>{
     const r=$(s).getBoundingClientRect();
     return [s,r.toJSON(),document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,120)];
   }),bad));
   assert.deepEqual(bad,[]);
 }
 for(const [horse,auto,gait] of [['maggie',false,3],['mirre',true,3],['qimra',true,2]]){
  // Let the outgoing page finish its pagehide save before clearing this ride.
  await page.goto('about:blank');
  await go();
  await page.evaluate(()=>localStorage.removeItem(RIDE_KEY));
  await page.reload();
  await page.locator('[name=horse-start][value='+horse+']').check({force:true});
  await start();
  const result=await page.evaluate(({auto,gait})=>{
   if(score!==0||course.some(o=>o.done))throw Error('Expected a fresh ride');
   if(!guideOn)$('#trailToggle').click();
   ridePrefs.auto=auto;selectGait(gait);
   for(let i=0;i<60000&&!state.finished;i++){
    if(!auto&&aheadObstacle(11,true)&&!jumpPlan&&!pendingJump)jump();
    update(1/30);
    if(!state.gait&&!state.finished)break;
   }
   return {horseKey,finished:state.finished,score,accurate,elapsed,bonus,x:state.x,z:state.z,hint:$('#hint').textContent};
  },{auto,gait});
  console.log(result);
  assert.equal(result.horseKey,horse);
  assert(result.finished);
  assert.equal(result.score,1540+result.bonus);
  assert(auto?result.accurate===0:result.accurate===12);
  await page.tap('#finishDismount');
  await page.selectOption('#stableHorse','maggie');
  await page.tap('#dismountNew');
  assert(await page.evaluate(()=>!state.paused&&!state.dismounted&&!state.finished&&score===0&&elapsed===0));
 }
 assert.deepEqual(errors,[]);
 console.log('PASS');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
