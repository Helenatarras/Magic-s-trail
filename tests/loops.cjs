// Compare the audible samples across several loop boundaries, with the
// previous two-buffer crossfade as the reference. No device output.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(90000);
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||process.argv[2]||'Magics-Trail.html')).href);
  await page.tap('#start');
  await page.waitForFunction(()=>['forest','night','leaves','rain','heavy','thunder'].every(k=>layers[k]?.src));
  const result=await page.evaluate(async()=>{
    const report=[];
    for(const [name,{src}] of Object.entries(layers)){
      if(!src)continue;
      const clip=soundBuffers[name];
      report.push({name,original:clip.duration,loop:src.loopEnd,same:src.buffer===clip,playing:src.loop,
        mib:+(clip.length*clip.numberOfChannels*4/1048576).toFixed(2)});
    }
    let maxError=0,count=0;
    for(const sampleRate of [32000,44100,48000]){
      for(const size of [3501,12000]){
        const ctx=new OfflineAudioContext(2,size*4,sampleRate);
        const clip=ctx.createBuffer(2,size,sampleRate);
        const fade=.033,overlap=Math.min(Math.floor(sampleRate*fade),Math.floor(size/3));
        const period=size-overlap,reference=[];
        for(let c=0;c<2;c++){
          const a=clip.getChannelData(c);
          for(let i=0;i<size;i++)a[i]=.53*Math.sin(i*.05+c);
          const expected=a.slice(0,period);
          for(let i=0;i<overlap;i++){
            const t=i/(overlap-1);
            expected[i]=a[period+i]*(1-t)+a[i]*t;
          }
          reference.push(expected);
        }
        const src=ctx.createBufferSource();
        src.loopEnd=seamlessLoop(clip,fade);src.buffer=clip;
        src.loop=true;src.connect(ctx.destination);src.start();
        const rendered=await ctx.startRendering();
        for(let c=0;c<2;c++){
          const a=rendered.getChannelData(c);
          for(let i=0;i<a.length;i++){
            maxError=Math.max(maxError,Math.abs(a[i]-reference[c][i%period]));count++;
          }
        }
      }
    }
    return {report,count,maxError};
  });
  console.log(result);
  assert.equal(result.report.length,6);
  assert(result.report.every(r=>r.same&&r.playing&&r.loop>0&&r.loop<r.original));
  assert(result.maxError<.00001);
  assert.deepEqual(errors,[]);
  console.log('PASS stereo loops');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
