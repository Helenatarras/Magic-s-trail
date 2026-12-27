const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:980,height:600}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(90000);
  if(process.env.SOFT)await page.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(mode,...args){return mode==='webgl'?null:original.call(this,mode,...args)};
  });
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.click('#start');
  await page.evaluate(()=>{
    setSound(false);state.paused=true;state.first=true;state.profile=false;
    $('#game').classList.add('caring');
    natureClock=110;weatherMode='dry';rainAmount=0;
  });
  const walkers=await page.evaluate(()=>visitors.map((a,i)=>a.type==='walker'?i:-1).filter(i=>i>=0));
  assert.equal(walkers.length,3);
  for(const id of walkers){
   const info=await page.evaluate(async id=>{
    const p=visitorPoses(true)[id];
    Object.assign(state,{x:p.x+sin(p.h)*5.5+cos(p.h)*.4,z:p.z+cos(p.h)*5.5-sin(p.h)*.4,heading:p.h+Math.PI+.41});
    camHeading=state.heading;camX=null;
    const pre=encounterBodies().filter(o=>['hund','fotgängare'].includes(o.label));
    const widths=[];
    for(let i=0;i<32;i++){
     data=[];
     visitorMesh({...p,moving:i*TAU/32,weight:1});
     if(!data.length||!data.every(Number.isFinite)||transform)throw Error('Invalid pose');
     widths.push(data.length/6);
    }
    data=[];
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return {bodies:pre.length,vertices:Math.max(...widths),error:software?0:gl.getError()};
   },id);
   assert(info.bodies>=3);
   assert.equal(info.error,0);
   console.log(id,info);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'walker-'+id+'.jpg'),quality:93});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
