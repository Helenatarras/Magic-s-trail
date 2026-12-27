const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.tap('#start');
  const rows=await page.evaluate(()=>{
   setSound(false);ridePrefs.auto=false;
   const results=[];
   for(const horse of Object.keys(HORSES))for(const fps of [30,60,120]){
    setHorse(horse);
    for(const late of [false,true]){
     resetCourse();guideOn=false;state.paused=false;
     const o=course[1],x=o.x-12*o.nx,z=o.z-12*o.nz;
     Object.assign(state,{x,z,heading:Math.atan2(o.nx,o.nz),gait:3,strideGait:3,speed:8.5});
     let min=10,peak=0,vMax=0,stopped=false,flight=false,pressed=false;
     for(let i=0;i<6*fps&&!o.done;i++){
      if(!late&&i===Math.floor(fps/3)){jump();pressed=true}
      const {x,z,air}=state;
      update(1/fps);
      if(!state.gait&&!pressed&&late){
       if(o.done||score||state.air||Math.abs(longitudinal(o,state.x,state.z))<o.depth+2.5)throw Error('Unsafe stop');
       stopped=true;pressed=true;jump();
      }
      if(!late)min=Math.min(min,fps*Math.hypot(x-state.x,z-state.z));
      peak=Math.max(peak,state.air);
      vMax=Math.max(vMax,Math.abs(air-state.air)*fps);
      if(state.air>0){
       flight=true;
       if(o.done||score)throw Error('Points before landing');
      }
     }
     if(!flight||!o.done||score!==o.points+(late?0:25)||stopped!==late)throw Error('Failed jump '+JSON.stringify({horse,fps,late,score,stopped,flight}));
     results.push({horse,fps,late,peak:+peak.toFixed(2),min:+min.toFixed(2),vMax:+vMax.toFixed(2)});
    }
   }
   state.paused=true;return results;
  });
  console.table(rows);
  assert.deepEqual(errors,[]);
  for(const row of rows){
   assert(row.peak>1.1);
   assert(row.late||row.min>=4.5,'Break in the approach '+JSON.stringify(row));
   assert(row.vMax<7.5,'Unnatural vertical speed '+JSON.stringify(row));
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
