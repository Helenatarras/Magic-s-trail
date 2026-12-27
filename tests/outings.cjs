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
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.tap('[data-ride=free]');
  await page.tap('#start');
  await page.evaluate(()=>setSound(false));
  await page.tap('#menu');
  await page.selectOption('#excursion','Näckrosdammen');
  await page.tap('#trailTogglePause');
  await page.tap('#resume');
  await page.tap('#mapToggle');
  if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'route.jpg'),quality:92});
  // The centre of the expanded map is the stable destination.
  await page.tap('.map-expand');
  const info=await page.evaluate(all=>{
   const results=[];
   if(!freeRide||!guideOn||excursionGoal!=='Näckrosdammen')throw Error('Missing destination');
   function ride(name){
    state.paused=false;
    excursionGoal=name;guideOn=true;outingRoute.reset();
    const time=performance.now();
    const d=outingRoute.distance();
    const ms=Math.round(performance.now()-time);
    selectGait(3);
    let turns=0,lastSpeed=0;
    for(;turns<9000&&guideOn&&state.gait&&excursionGoal;turns++){
     const x=state.x,z=state.z;
     lastSpeed=state.speed;update(1/30);
     if(fenceCrossing(x,z,state.x,state.z))throw Error('Crossed a fence at '+[x,z]);
     if(Math.hypot(x-state.x,z-state.z)>.31)throw Error('Teleport');
    }
    results.push({name,d,ms,turns,x:+state.x.toFixed(2),z:+state.z.toFixed(2),lastSpeed:+lastSpeed.toFixed(2),arrived:!excursionGoal&&!guideOn&&!state.gait,reason:excursionGoal?$('#hint').textContent:''});
   }
   for(const [,,name] of places){
    Object.assign(state,HOME,{speed:0,turnRate:0});
    ride(name);
    if(all){
     const point={x:state.x,z:state.z,heading:state.heading};
     for(const [,,other] of places){
      if(other===name)continue;
      Object.assign(state,point,{speed:0,turnRate:0});
      ride(other);
     }
     Object.assign(state,point,{speed:0,turnRate:0});
    }
    ride('Stallet');
   }
   state.paused=true;
   return {results,score,elapsed,visited:ridePrefs.visited};
  },process.argv.includes('--all'));
  console.table(info.results.length>16?info.results.filter(r=>!r.arrived||r.lastSpeed>1.3):info.results);
  console.log('Routes',info.results.length,'arrived',info.results.filter(r=>r.arrived).length);
  console.log(info.visited);
  assert(info.results.every(r=>r.arrived&&r.d!==null));
  assert.equal(info.visited.length,8);
  assert.equal(info.score,0);assert.equal(info.elapsed,0);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
