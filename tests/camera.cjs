const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const phone=!!process.env.TOUCH;
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1024,height:620},hasTouch:phone});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  await page.click('#start');
  const reports=await page.evaluate(()=>{
   state.paused=true;setSound(false);janneLookUntil=0;
   const results=[];
   for(const b of buildings){
    const c=cos(b.angle),s=sin(b.angle);
    let rays=0,worst=0;
    for(let i=0;i<36;i++){
     const a=i*Math.PI/18;
     const u=cos(a),v=sin(a);
     const x=u*c-v*s,z=u*s+v*c;
     const edge=Math.min((b.w/2+.28)/Math.abs(u),(b.d/2+.28)/Math.abs(v));
     for(const back of [.08,.32,1,2.4,4.71,7.99,10]){
      const ox=b.x+(edge+back)*x,oz=b.z+(edge+back)*z;
      const t=clearCameraArm(ox,oz,-8*x,-8*z,[b]);
      worst=Math.max(worst,Math.abs(t-Math.min(1,back/8)));
      if(clearCameraArm(ox,oz,8*x,8*z,[b])!==1)throw Error('Blocked looking away');
      rays+=2;
     }
    }
    results.push({kind:b.kind,rays,worst});
   }
   return results;
  });
  console.table(reports);
  assert(reports.length>=8&&reports.every(r=>r.worst<1e-6));
  for(const [scene,x,z,h] of [['stable',1,5,Math.PI],['cottage',-17,-6,0],['trail',-76,40,1.2]]){
   for(const view of ['team','side','saddle']){
    const ok=await page.evaluate(async({x,z,h,view})=>{
     Object.assign(state,{x,z,heading:h});
     chooseCamera(view);cameraArm=1;
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     return [camX,camY,camZ,cameraArm].every(Number.isFinite)&&cameraArm>0&&cameraArm<=1&&gl.getError()===0;
    },{x,z,h,view});
    assert(ok,scene+' '+view);
    if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,scene+'-'+view+'.jpg'),quality:90});
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
