const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const small=!!process.env.TOUCH;
  const page=await browser.newPage({viewport:small?{width:390,height:844}:{width:960,height:540},hasTouch:small});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(90000);
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.click('#start');
  if(process.env.GAME){
   const clips=await page.evaluate(async()=>{
    const audio=new OfflineAudioContext(1,1,44100);
    const files=[...Object.values(soundFiles),offlineFiles['audio/tyst.wav']];
    for(const url of files){
     if(!url.startsWith('blob:'))throw Error('External asset '+url);
     const data=await fetch(url);
     if(!data.ok)throw Error('Unreadable track');
     const clip=await audio.decodeAudioData(await data.arrayBuffer());
     if(!clip.duration)throw Error('Empty track');
    }
    return files.length;
   });
   console.log('Offline clips decoded',clips);
   assert(clips>=14);
  }
  const results={};
  for(const [id,t] of [['moonrise',481],['full',640],['quarter',1200*7+770],['dark',1200*14+640],['trail',640],['hurdle',640]]){
   const report=await page.evaluate(async([id,t])=>{
    setSound(false);state.paused=true;state.first=true;state.x=91;state.z=133;
    natureClock=t;weatherMode='dry';rainAmount=0;atmosphere.cover=.14;atmosphere.wet=0;
    const hour=gradeAt(t%1200).at(-1);
    const sky=nightSky.skyAt(nightSky.skyDays(15+Math.floor(t/1200),hour));
    const moon=rideAxes(sky.moon);
    let h=id==='dark'?Math.PI:Math.atan2(moon[0],moon[2]);
    if(id==='trail'||id==='hurdle'){
     const o=course[id==='trail'?0:1];
     state.x=o.x-o.nx*10;state.z=o.z-o.nz*10;h=Math.atan2(o.nx,o.nz);
    }
    camHeading=state.heading=h;camX=null;document.querySelector('#hint').style.opacity=0;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    return {phase:sky.lit,altitude:moon[1],power:atmosphere.moonlight,stars:starList.length,
     positionError:Math.hypot(...sub(moon,atmosphere.moon)),error:software?0:gl.getError()};
   },[id,t]);
   console.log(id,report);
   results[id]=report;
   assert(report.positionError<1e-5&&report.error===0&&report.stars>2000);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,id+'.jpg'),quality:94});
  }
  assert(results.full.power>.8&&results.dark.power<.1);
  assert(results.quarter.phase>.24&&results.quarter.phase<.65);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();