// Render a complete game day in a browser, sampling the actual sky path.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:640,height:360}});
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  const metrics=await page.evaluate(()=>{
   canvas.width=320;canvas.height=180;
   let last=null,peak=0,peakSecond=0,previous=null,pixelJump=0,jumpAt=0,first;
   weatherMode='dry';rainAmount=0;atmosphere.cover=.45;
   const eye=[0,5,0],target=[Math.sin(2.15),5,Math.cos(2.15)];
   for(let t=0;t<=1200;t++){
    natureClock=t;
    paintSky(eye,target,false);
    const all=[...atmosphere.fog,...atmosphere.top,...atmosphere.horizon,...atmosphere.light,...atmosphere.water,...atmosphere.sun,atmosphere.moonlight,...atmosphere.moon];
    if(!all.every(Number.isFinite))throw Error('Non-finite light at '+t);
    if(!first)first=all;
    if(last){
     const delta=Math.max(...all.map((v,i)=>Math.abs(v-last[i])));
     if(delta>peak){peak=delta;peakSecond=t}
    }
    const pixels=skyCtx.getImageData(0,0,skyCanvas.width,skyCanvas.height/2).data;
    if(previous){
     let sum=0;
     for(let i=0;i<pixels.length;i+=4)sum+=Math.abs(previous[i]-pixels[i]);
     const diff=4*sum/pixels.length;
     if(diff>pixelJump){pixelJump=diff;jumpAt=t}
    }
    previous=pixels;last=all;
   }
   return {peak,peakSecond,pixelJump,jumpAt,loop:Math.max(...first.slice(0,-3).map((v,i)=>Math.abs(v-last[i]))),moonTravel:Math.hypot(...first.slice(-3).map((v,i)=>v-last.at(i-3))),tiles:vapourAtlas.size};
  });
  console.log(metrics);
  assert(metrics.loop<1e-6);
  // The moon continues into the next sky date even at noon.
  assert(metrics.moonTravel>.05&&metrics.moonTravel<.4);
  assert(metrics.peak<.04);
  assert(metrics.pixelJump<8);
 }finally{await browser.close()}
})();