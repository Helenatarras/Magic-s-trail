const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(45000);
  const snap=async name=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+'.jpg'),quality:92})};
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.tap('[data-ride=free]');
  await snap('small-start');
  await page.tap('#start');await page.tap('#sound');
  for(const [width,height] of [[320,568],[568,320],[375,667],[430,932],[844,390],[768,1024],[1024,768]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(300);
    const bad=await page.evaluate(()=>['#joystick','#jump','#mapToggle','#menu','#camera','#cameraTeam','#cameraSide','#sound','#trailToggle','[data-gait="0"]','[data-gait="3"]'].filter(s=>{
     const el=$(s),r=el.getBoundingClientRect();
     return !r.width||r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }));
    console.log(width,height,'blocked',bad);
    if(width<=568||bad.length)await snap('free-'+width);
    assert.deepEqual(bad,[]);
  }
  await page.setViewportSize({width:390,height:844});
  await page.tap('#mapToggle');
  await snap('free-map');
  const pt=await page.evaluate(()=>{
    const [u,v]=mapxy(...places[0]),r=mc.canvas.getBoundingClientRect();
    return [r.left+u*r.width/240,r.top+v*r.height/240];
  });
  await page.touchscreen.tap(...pt);
  assert.equal(await page.evaluate(()=>excursionGoal),'Näckrosdammen');
  const session=await page.context().newCDPSession(page);
  const cent=async(s,id,offset=0)=>{
    const b=await page.locator(s).boundingBox();
    return {x:b.x+b.width*(.5+offset),y:b.y+b.height*.5,id};
  };
  const steer=await cent('#joystick',1,.32),jump=await cent('#jump',2);
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  await page.tap('[data-gait="2"]');
  await page.waitForFunction(()=>state.speed>.8);
  await touch('touchStart',steer);
  await touch('touchStart',steer,jump);
  const simultaneous=await page.evaluate(()=>({steering:Math.abs(joyX)>.1,jumping:jumpTime>=0||!!jumpPlan}));
  console.log(simultaneous);
  await touch('touchEnd');
  assert.deepEqual(simultaneous,{steering:true,jumping:true});
  assert(await page.evaluate(()=>joyPointer===null&&joyX===0));
  // The OS may cancel a gesture without sending a touchend. A fresh finger
  // must be able to take the reins straight away, even after rotation.
  await touch('touchStart',steer);
  assert(await page.evaluate(()=>Math.abs(joyX)>.1));
  await touch('touchCancel');
  const released=()=>page.evaluate(()=>joyPointer===null&&joyX===0&&!joystick.classList.contains('active'));
  assert(await released());
  await page.setViewportSize({width:844,height:390});
  await page.waitForTimeout(300);
  await touch('touchStart',await cent('#joystick',3,-.32));
  assert(await page.evaluate(()=>joyX<-.1));
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert(await released());
  await touch('touchEnd');
  await touch('touchStart',await cent('#joystick',4,.32));
  assert(await page.evaluate(()=>joyX>.1));
  await touch('touchEnd');
  assert(await released());
  await page.waitForFunction(()=>jumpTime<0&&!jumpPlan);
  await page.tap('[data-gait="2"]');
  const reins=await cent('#joystick',5,-.35);
  await touch('touchStart',reins);
  await touch('touchStart',reins,await cent('[data-gait="0"]',6));
  const braking=await page.evaluate(()=>({gait:state.gait,steering:joyX<-.1}));
  console.log('braking while turning',braking);
  await touch('touchEnd');
  assert.deepEqual(braking,{gait:0,steering:true});
  assert(await released());
  assert.deepEqual(errors,[]);
  console.log('PASS multitouch');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
