const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:720,height:405}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(90000);
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  await page.click('#start');
  // Exercise the real frame loop and weather transitions without a wall-time jump.
  // Choose representative auto targets so coverage isn't lost to a dry random day.
  await page.evaluate(()=>{
    setSound(false);selectGait(0);state.first=true;
    state.x=91;state.z=113;camHeading=state.heading=0;camX=null;
    weatherMode='auto';weatherTimeline.splice(0,weatherTimeline.length,
     {at:0,cover:.28,rain:0},{at:225,cover:.98,rain:1},
     {at:420,cover:.47,rain:0},{at:680,cover:.68,rain:0},
     {at:950,cover:.88,rain:.72},{at:1180,cover:.28,rain:0});
  });
  // A camera survey, independent of guide and jumping. Move along each
  // spline at trotting pace, exercising streamed tiles and reflections.
  if(process.env.TOUR)await page.evaluate(()=>{
    const route=paths.filter(p=>p.len>50);
    const total=route.reduce((n,p)=>n+p.len,0);
    let last=null;
    function trace(){
      let s=natureClock*5.25%total;
      for(const path of route){
        if(s>path.len){s-=path.len;continue}
        const q=pathPoint(path,s,1);
        state.x=q.x;state.z=q.z;
        camHeading=state.heading=Math.atan2(q.tx,q.tz);
        if(last!==path){last=path;camX=null}
        break;
      }
      requestAnimationFrame(trace);
    }
    trace();
  });
  const start=Date.now(),samples=[];
  let previous=-1,framesAtStart=null,lastShot=-1,stalled=0;
  while(Date.now()-start<45*60*1000){
   const record=await page.evaluate(()=>({
    x:Math.round(state.x),z:Math.round(state.z),sec:+natureClock.toFixed(2),frames,night:+atmosphere.night.toFixed(3),
    mist:+atmosphere.mist.toFixed(3),rain:+rainAmount.toFixed(3),
    wet:+atmosphere.wet.toFixed(3),tiles:meadowTiles.size,
    atlas:vapourAtlas.size,gl:software?-1:gl.getError(),paused:state.paused
   }));
   if(framesAtStart===null)framesAtStart=record.frames;
   record.elapsed=Math.round((Date.now()-start)/1000);
   record.fps=+((record.frames-framesAtStart)/Math.max(1,record.elapsed)).toFixed(1);
   samples.push(record);
   if(process.env.SHOTS)fs.appendFileSync(path.join(process.env.SHOTS,'cycle.jsonl'),JSON.stringify(record)+'\n');
   assert.equal(record.gl,0);
   assert.equal(record.paused,false);
   assert(record.atlas<=9&&record.tiles<160);
   stalled=record.sec<=previous?stalled+1:0;
   assert(stalled<3,'Simulation stopped');
   previous=record.sec;
   if(Math.floor(record.sec/60)>lastShot){
    lastShot=Math.floor(record.sec/60);console.log(JSON.stringify(record));
    if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'minute-'+lastShot+'.jpg'),quality:90});
   }
   if(record.sec>=1200)break;
   await page.waitForTimeout(10000);
  }
  assert(samples.at(-1).sec>=1200,'Day did not finish in time');
  assert(samples.some(s=>s.night>.97)&&samples.some(s=>s.mist>.5));
  assert(samples.some(s=>s.rain>.35)&&samples.some(s=>s.wet>s.rain+.12));
  assert.deepEqual(errors,[]);
  console.log('Full cycle complete');
 }finally{await browser.close()}
})();