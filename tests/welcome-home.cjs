const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({hasTouch:true});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  await page.tap('[data-ride=free]');
  await page.tap('#start');
  await page.evaluate(()=>{
    setSound(false);leftFarm=true;welcomed=false;
    Object.assign(state,{x:-3,z:8,speed:0,gait:0});
    greetAtFarm();janneLookUntil=performance.now()+180000;
  });
  const failures=[];
  for(const [width,height] of [[320,568],[390,844],[568,320],[667,375],[844,390],[768,1024],[900,540],[1280,720]]){
    await page.setViewportSize({width,height});
    const report=await page.evaluate(async()=>{
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const panel=$('#janneGreeting').getBoundingClientRect();
     const blocked=['#mapToggle','#joystick','#menu','#jump','#stableDismount','#janneGreeting button:first-child','#janneGreeting button:last-child'].filter(s=>{
       const el=$(s),r=el.getBoundingClientRect();
       return !r.width||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
     });
     const face=document.elementFromPoint(innerWidth/2,innerHeight*(innerHeight<410?.48:.39));
     return {blocked,top:panel.top,bottom:panel.bottom,visible:panel.width>0&&janneFocus,obscured:$('#janneGreeting').contains(face)||$('#courseNotice').contains(face)};
    });
    console.log(width,report);
    if(report.blocked.length||!report.visible||report.obscured)failures.push(width);
    if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'janne-'+width+'.jpg'),quality:92});
  }
  await page.tap('#janneLook');
  await page.waitForFunction(()=>!janneFocus);
  await page.tap('#janneLook');
  await page.waitForFunction(()=>janneFocus);
  assert.deepEqual(errors,[]);
  assert.deepEqual(failures,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
