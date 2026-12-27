// Real-time ride through changing light and weather. Do not fast-forward
// the game, supply positions, or call update() from the test harness.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const desktop=!!process.env.DESKTOP,rounds=+(process.env.ROUNDS||6);
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio','--enable-precise-memory-info']});
 try{
  const page=await browser.newPage({viewport:desktop?{width:1280,height:720}:{width:390,height:844},hasTouch:!desktop});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(90000);
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  const press=s=>desktop?page.click(s):page.tap(s);
  await press('#start');
  const output=process.env.SHOTS;
  if(output)fs.mkdirSync(output,{recursive:true});
  const weather=['auto','storm','light','dry','heavy','auto'];
  const start=Date.now();
  let night=false,bright=false,showers=false,lastClock=-1;
  for(let i=0;i<rounds;i++){
    if(i>0)await press('#finishNew');
    const horse=['maggie','mirre','qimra'][i%3];
    await page.evaluate(([key,mode])=>{
      setSound(false);ridePrefs.auto=true;setHorse(key);weatherMode=mode;
      if(state.paused||state.finished||score||course.some(o=>o.done))throw Error('Course failed to reset');
      window.beginRide={time:performance.now(),frames};
    },[horse,weather[i%weather.length]]);
    await press('[data-gait="3"]');
    let last=-1,stalled=0,snapshot=-1;
    for(;;){
      await page.waitForTimeout(10000);
      const r=await page.evaluate(()=>{
        const s=(performance.now()-window.beginRide.time)/1000;
        return {horse:horseKey,mode:weatherMode,seconds:Math.round(s),fps:+((frames-window.beginRide.frames)/s).toFixed(2),
         day:+natureClock.toFixed(1),rain:+rainAmount.toFixed(2),night:+atmosphere.night.toFixed(2),
         memory:Math.round(performance.memory.usedJSHeapSize/1048576),tiles:meadowTiles.size,clouds:vapourAtlas.size,
         gl:gl.getError(),lost:gl.isContextLost(),done:course.filter(o=>o.done).length,score,finished:state.finished,
         x:Math.round(state.x),z:Math.round(state.z),sim:+elapsed.toFixed(1)};
      });
      if(output)fs.appendFileSync(path.join(output,'records.jsonl'),JSON.stringify({round:i+1,...r})+'\n');
      assert.deepEqual(errors,[]);
      assert.equal(r.horse,horse);assert.equal(r.gl,0);assert(!r.lost);
      assert(r.tiles<160&&r.clouds<=9);
      assert(r.day>=lastClock);lastClock=r.day;
      night ||= r.night>.97;bright ||= r.night===0;showers ||= r.rain>.7;
      stalled=r.sim===last?stalled+1:0;last=r.sim;
      assert(stalled<5&&r.seconds<1400,JSON.stringify(r));
      if(Math.floor(r.sim/90)>snapshot||r.finished){
        snapshot=Math.floor(r.sim/90);
        console.log('Round',i+1,JSON.stringify(r));
        if(output)await page.screenshot({path:path.join(output,'round-'+(i+1)+'-'+(r.finished?'home':snapshot)+'.jpg'),quality:90});
      }
      if(r.finished){
        assert.equal(r.done,12);assert.equal(r.score,1540);break;
      }
    }
  }
  if(rounds>=3)assert(night&&bright&&showers);
  if(await page.locator('#finishFree').count()){
    await press('#finishFree');
    await page.waitForSelector('#welcome:not(.hidden) #start:enabled');
    assert.equal(await page.getAttribute('[data-ride=free]','aria-pressed'),'true');
    await press('#start');
    assert(await page.evaluate(()=>freeRide&&score===0));
  }
  console.log('PASS',rounds,'rounds in',Math.round((Date.now()-start)/1000),'seconds');
 }finally{await browser.close()}
})();
