const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  for(const fixed of [false,true]){
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
   const errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   page.setDefaultTimeout(90000);
   if(fixed)await page.addInitScript(()=>{
    Object.defineProperty(HTMLMediaElement.prototype,'volume',{get:()=>1,set:()=>{}});
   });
   await page.goto(pathToFileURL(path.resolve(process.env.GAME||process.argv[2]||'Magics-Trail.html')).href);
   await page.tap('#start');
   // Edge may report "running" several seconds before the device clock starts.
   const waiting=Date.now();
   await page.waitForFunction(()=>audio?.state==='running'&&audio.currentTime>.05&&soundBuffers.rain&&soundBuffers.land&&soundBuffers.horse3,null,{timeout:30000});
   console.log('Audio clock and clips ready after start (ms)',Date.now()-waiting);
   const result=await page.evaluate(async fixed=>{
    setSound(true);useLayeredMode();
    weatherMode='dry';rainAmount=0;natureClock=60;
    state.x=102;state.z=126;syncHoofMedia();
    const bank=natureLevels();
    const meter=audio.createAnalyser();
    meter.fftSize=2048;shoreBus.connect(meter);
    const samples=new Float32Array(meter.fftSize);
    const measure=async milliseconds=>{
     let max=0,limit=audio.currentTime+milliseconds/1000,deadline=performance.now()+milliseconds+10000;
     do{
      meter.getFloatTimeDomainData(samples);
      let sum=0;
      for(const x of samples)sum+=x*x;
      max=Math.max(max,Math.sqrt(sum/samples.length));
      await new Promise(resolve=>setTimeout(resolve,50));
      if(performance.now()>deadline)throw Error('The playback clock stalled');
     }while(audio.currentTime<limit);
     return max;
    };
    const lap=await measure(4300);
    state.x=332;state.z=-120;syncHoofMedia();
    const pines=natureLevels();
    await new Promise(resolve=>setTimeout(resolve,2900));
    const silent=await measure(640);
    shoreBus.disconnect(meter);
    useNativeMode(true);
    landingSound();nextHorseSound=-1;occasionalHorseSound();
    const controls=!$('#hoofVolume').disabled&&!$('#natureVolume').disabled;
    const volume=()=>{
     return [nativePlayer,nativeHorse,nativeLanding].map(p=>p.volume);
    };
    const adjust=(id,n)=>{const el=$(id);el.value=n;el.dispatchEvent(new Event('input'))};
    const full=volume();
    if(!fixed)adjust('#hoofVolume',0);
    const quiet=volume(),forest=!nativeNature.forest.muted;
    if(!fixed)adjust('#natureVolume',0);
    const muted=Object.values(nativeNature).every(p=>p.muted);
    if(!fixed){adjust('#hoofVolume',40);adjust('#natureVolume',60)}
    const half=volume();
    const clearSky=nativeNature.thunder.muted;
    if(fixed){weatherMode='storm';rainAmount=1;atmosphere.storm=1;syncNativeNature()}
    const thunder=!nativeNature.thunder.muted;
    setSound(false);
    const off=[nativeHorse,nativeLanding,nativePlayer,...Object.values(nativeNature)].every(p=>p.paused);
    return {fixed,controls,bank,pines,lap,silent,full,half,quiet,forest,muted,clearSky,thunder,off};
   },fixed);
   console.log(JSON.stringify(result));
   assert(result.bank.shore>.6&&result.pines.shore===0);
   assert(result.bank.leaves<result.pines.leaves);
   assert(result.lap>1e-5&&result.lap<.15&&result.silent<1e-5);
   assert.equal(result.controls,!fixed);
   assert(result.off&&result.forest);
   if(fixed)assert(result.clearSky&&result.thunder);
   else{
    assert(result.quiet.every(x=>x===0)&&result.muted);
    assert(result.half.every((x,i)=>x>0&&Math.abs(2*x-result.full[i])<.001));
   }
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
