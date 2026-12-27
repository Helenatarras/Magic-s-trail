const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  page.setDefaultTimeout(90000);
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.tap('#start');
  console.log(await page.evaluate(()=>({
   fence:fenceClearance(-99,-114),
   trees:obstacles.filter(o=>Math.hypot(o.x+99,o.z+114)<8),
   near:course.filter(o=>Math.hypot(o.x+99,o.z+114)<25).map(o=>[o.name,o.x,o.z]),
   wild:wildlife.filter(o=>Math.hypot(o.x+99,o.z+114)<35).map(o=>[o.type,o.x,o.z])
  })));
  // Temporarily block the second stream with a moving wildlife body.
  const crossing=await page.evaluate(()=>{
    setSound(false);ridePrefs.auto=true;
    const o=course.find(p=>p.name==='Bäck'&&p.x<0&&p.z<0);
    const original=encounterBodies;
    const check=(auto,stop,free=false)=>{
      if(typeof resetCourse==='function')resetCourse();else {reset();for(const o of course)o.done=false;score=0;state.paused=false;state.finished=false;}ridePrefs.auto=auto;selectGait(3);
      freeRide=free;guideOn=true;
      let extent=o.depth+HORSE_CLEARANCE+.08;
      state.x=o.x-o.nx*extent;state.z=o.z-o.nz*extent;
      state.heading=Math.atan2(o.nx,o.nz);
      state.speed=5;
      const start=[state.x,state.z];
      encounterBodies=()=>[{x:o.x,z:o.z,r:.6,label:'vilt'}];
      if(!auto||free){encounterCache=encounterBodies();jump()}
      for(let i=0;i<30;i++)update(1/30);
      const waited=!jumpPlan&&Math.hypot(state.x-start[0],state.z-start[1])<.1;
      if(stop)selectGait(0);
      encounterBodies=()=>[];
      for(let i=0;i<10&&!jumpPlan;i++)update(1/30);
      return {waited,jumped:!!jumpPlan,gait:state.gait};
    };
    // A previous adventure may have left auto enabled in shared preferences.
    // In free riding even a guided approach still requires a fresh jump input.
    const result=[check(true,false),check(true,true),check(false,false),check(true,false,true)];
    freeRide=false;encounterBodies=original;return result;
  });
  console.log('crossing',crossing);
  assert(crossing.every(r=>r.waited));
  assert.deepEqual(crossing.map(r=>r.jumped),[true,false,false,false]);
  const failures=[];
  for(const fps of [27,29,30,24,32,28,26,25,23,20,19,21,31,33]){
   const result=await page.evaluate(fps=>{
    setSound(false);if(typeof resetCourse==='function')resetCourse();else {reset();for(const o of course)o.done=false;score=0;state.paused=false;state.finished=false;}natureClock=0;ridePrefs.auto=true;selectGait(3);

    let dead=0;
    for(let i=0;i<fps*570&&!state.finished;i++){
     update(1/fps);
     if(state.speed<.05&&!jumpPlan)dead++;else dead=0;
     if(!state.gait||dead>fps*4)break;
    }
    const next=aheadObstacle(25,true);
    return {finished:state.finished,score,x:+state.x.toFixed(2),z:+state.z.toFixed(2),clock:+natureClock.toFixed(2),gait:state.gait,
      hint:$('#hint').textContent,next:next&&next.o.name,near:encounterCache.filter(o=>Math.hypot(o.x-state.x,o.z-state.z)<10).map(o=>[o.label,o.x,o.z])};
   },fps);
   console.log(fps,JSON.stringify(result));
   if(!result.finished||result.score!==1540)failures.push(fps);
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close()}
})();
