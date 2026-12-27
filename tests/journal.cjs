// A continuous trip with Qimra using the real game clock and the visible
// journal, followed by a reload at home. No teleportation or simulated ticks.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
  await page.context().setOffline(true);
  const tap=s=>page.tap(s);
  const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,n+'.jpg'),quality:90})};
  const trip=['Näckrosdammen','Stenringen','Utsikten','Björkbacken','Ljungheden','Väderkvarnen','Tallhöjden','Rävudden','Stallet'];
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await tap('[data-ride=free]');
  await page.check('[name=horse-start][value=qimra]',{force:true});
  await tap('#start');
  const start=Date.now();
  for(const [i,name] of trip.entries()){
    if(i===2||i===6)await page.setViewportSize({width:844,height:390});
    if(i===4||i===7)await page.setViewportSize({width:390,height:844});
    await tap('#menu');
    const home=name==='Stallet';
    if(home)await page.selectOption('#excursion',name);
    else{
      if(!await page.locator('#journal').evaluate(el=>el.open))await tap('#journalTitle');
      await page.getByRole('button',{name:'Visa vägen till '+name,exact:true}).tap();
    }
    await tap('#trailTogglePause');
    await tap('#resume');
    await tap(['#cameraTeam','#cameraSide','#camera'][i%3]);
    const gait=i===0||home?1:i===3||i===7?3:2;
    await tap('[data-gait="'+gait+'"]');
    assert.deepEqual(await page.evaluate(()=>[freeRide,guideOn,excursionGoal,horseKey]),[true,true,name,'qimra']);
    let position=-1000,stalls=0;
    for(let n=0;n<45;n++){
      await page.waitForTimeout(10000);
      const data=await page.evaluate(name=>{
        const [x,z]=excursionPoint(name);
        return {distance:state.distance,goal:excursionGoal,remaining:Math.round(Math.hypot(x-state.x,z-state.z)*100)/100,
          gait:state.gait,speed:state.speed,guide:guideOn,saved:ridePrefs.visited.slice(),score,elapsed,
          hint:$('#hint').textContent,night:natureClock,tiles:meadowTiles.size,error:gl.getError()};
      },name);
      assert.equal(data.error,0);assert(data.tiles<160);assert.deepEqual(errors,[]);
      assert.equal(data.score,0);assert.equal(data.elapsed,0);
      if(!data.goal){
        assert(!data.gait&&!data.guide&&data.speed<.05);
        assert(data.remaining<=(home?3:12));
        assert(home||data.saved.includes(name));
        console.log('Arrived',i+1,name,Math.round((Date.now()-start)/1000)+'s',JSON.stringify(data));
        await shot('stop-'+(i+1));break;
      }
      if(n%4===0)console.log('On the way',name,Math.round(data.distance),data.remaining);
      stalls=data.distance-position<.2?stalls+1:0;position=data.distance;
      assert(n<44&&stalls<3,'Stalled on the way to '+name+' '+JSON.stringify(data));
    }
  }
  await tap('#menu');
  await Promise.all([page.waitForEvent('load'),tap('#saveExit')]);
  await page.reload();
  await tap('[data-ride=free]');await tap('#start');await tap('#menu');
  await tap('#journalTitle');
  assert.match(await page.textContent('#journalTitle'),/8\/8/);
  const text=await page.locator('#journalEntries li p').allTextContents();
  assert.equal(text.length,8);assert(text.every(line=>line.includes('Qimra')));
  await shot('journal');
  await tap('#resume');await tap('#stableDismount');
  await page.waitForFunction(()=>state.dismounted);
  assert.deepEqual(await page.evaluate(()=>[horseKey,ridePrefs.visited.length,score,elapsed,freeRide]),['qimra',8,0,0,true]);
  assert.deepEqual(errors,[]);
  console.log('PASS real-time journal, eight places, three cameras, restarts and stable');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
