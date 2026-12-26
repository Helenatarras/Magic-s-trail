const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const phone=!!process.env.TOUCH;
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:920,height:528},hasTouch:phone});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  if(process.env.SOFT)await page.addInitScript(()=>{
   const orig=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(mode,...args){return mode==='webgl'?null:orig.call(this,mode,...args)};
  });
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href,{timeout:90000});
  await page.click('#start',{timeout:60000});
  await page.evaluate(()=>{
   setSound(false);state.paused=true;state.first=true;state.x=91;state.z=113;
   state.heading=camHeading=0;camX=null;
  });
  const levels={};
  for(const [id,t,mode] of [['clear',90,'dry'],['light',90,'light'],['wet',90,'heavy'],['storm',90,'storm'],['flash',95,'storm'],['blue',440,'dry'],['dawn',1095,'dry'],['night',680,'dry']]){
   const result=await page.evaluate(async([id,t,mode])=>{
    weatherMode=mode;natureClock=t;weather(300);atmosphere.wet=rainAmount;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    const digest=()=>{
     const bytes=skyCtx.getImageData(0,0,skyCanvas.width,skyCanvas.height).data;
     let sum=0;for(let i=0;i<bytes.length;i+=16)sum+=bytes[i]+bytes[i+1]+bytes[i+2];
     return Math.round(sum*16/bytes.length/3);
    };
    const luma=digest(),clock=natureClock;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    return {luma,stable:luma===digest()&&clock===natureClock,gl:software?0:gl.getError(),rain:rainAmount};
   },[id,t,mode]);
   levels[id]=result.luma;console.log(id,result);
   assert(result.stable&&result.gl===0);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,id+'.jpg'),quality:92,timeout:60000});
  }
  assert(levels.clear>levels.light&&levels.light>levels.wet&&levels.wet>levels.storm);
  assert(levels.flash>levels.storm&&levels.night<levels.blue);
  const field=await page.evaluate(()=>{
   const values=Array.from({length:300},(_,i)=>showerField(-300+i*2,0,250));
   return {span:Math.max(...values)-Math.min(...values),wind:windPulse(9)};
  });
  assert(field.span>.25&&field.wind>0);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();