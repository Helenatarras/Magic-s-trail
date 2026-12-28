const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.tap('[data-ride=free]');
  await page.tap('#start');
  await page.waitForFunction(()=>state.started);
  const samples=await page.evaluate(()=>{
   const samples=[];
   for(const fps of [30,60,120])for(const speed of gaitSpeed){
    state.heading=state.turnRate=0;state.speed=speed;
    function hold(input,seconds){
     for(let i=0;i<fps*seconds;i++)steerHorse(input,1/fps);
     return state.heading*180/Math.PI;
    }
    const tap=hold(1,.1),settled=hold(0,1);
    const sustained=hold(1,2),extra=hold(0,1)-sustained;
    hold(1,1);
    const reverse=hold(-1,1);
    samples.push({fps,speed,tap,settled,sustained,extra,reverse});
   }
   return samples;
  });
  console.table(samples.slice(0,4));
  for(const s of samples){
   assert(s.tap>0&&s.settled<2&&s.extra<3.3);
   assert(s.sustained>50&&s.sustained<100);
   const base=samples.find(b=>b.speed===s.speed);
   for(const key of ['settled','sustained','extra','reverse'])assert(Math.abs(s[key]-base[key])<.001);
  }
  const swipe=await page.evaluate(()=>{
   const rect=joystick.getBoundingClientRect(),r=(rect.width-joyKnob.offsetWidth)/2-5;
   joyPointer=99;
   const values=[.55,.65,.72,.62,.92,.82,.75,-.7].map(y=>{
    moveJoystick({pointerId:99,clientX:rect.left+rect.width/2+.3*r,clientY:rect.top+rect.height/2-y*r});
    return [state.gait,Math.abs(joyX)];
   });
   resetJoystick();
   return values;
  });
  assert.deepEqual(swipe.map(v=>v[0]),[1,1,2,2,3,3,2,0]);
  assert(swipe.every(v=>v[1]===0));
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
