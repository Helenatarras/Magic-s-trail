const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  await page.click('#start');
  const rows=await page.evaluate(()=>{
   setSound(false);
   const results=[];
   for(const key of Object.keys(HORSES))for(const gait of [1,2,3]){
    setHorse(key);
    Object.assign(state,{x:1,z:0,heading:0,phase:0,gait,speed:gaitSpeed[gait],strideGait:gait,turnRate:0});
    const prev=new Map(),drifts=[];
    for(let i=0;i<60;i++){
     state.z+=state.speed/60;
     if(typeof advanceStride==='function')advanceStride(1/60);
     else state.phase+=TAU*gaitFrequency[gait]/60;
     data=[];horse();
     for(const [id,p] of equine.feet){
      const position=equine.bones.get(id+'Hoof').position;
      const last=prev.get(id);
      if(last&&last.i===i-1&&p.t>last.t)drifts.push(Math.abs(position[2]-last.z)*1000);
      prev.set(id,{i,t:p.t,z:position[2]});
     }
    }
    drifts.sort((a,b)=>a-b);
    results.push({key,gait,samples:drifts.length,p95mm:+drifts[Math.floor(drifts.length*.95)].toFixed(2),worstMm:+drifts.at(-1).toFixed(2)});
   }
   reset();state.paused=true;chooseCamera('side');
   return results;
  });
  console.table(rows);
  if(process.env.SHOTS){
   for(const key of ['maggie','mirre','qimra']){
    await page.evaluate(key=>{
     setHorse(key);state.x=102;state.z=126;state.heading=0;camHeading=0;camX=null;
     state.phase=Math.PI*.64;state.gait=2;state.strideGait=2;state.speed=4.4;
     janneLookUntil=0;
    },key);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    await page.screenshot({path:path.join(process.env.SHOTS,key+'-trot.jpg'),quality:93});
   }
  }
  assert.deepEqual(errors,[]);
  if(!process.env.BASELINE)for(const r of rows){
   assert(r.samples>35);
   assert(r.p95mm<12,JSON.stringify(r));
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
