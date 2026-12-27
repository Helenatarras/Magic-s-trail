const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
// Use the original local audio, independent of file: fetch permissions.
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://game.test/**',route=>{
   const file=path.basename(new URL(route.request().url()).pathname);
   const audio=/\.(mp3|wav)$/.test(file);
   const src=path.resolve('dist',audio?'audio':'',file);
   if(!fs.existsSync(src))return route.abort();
   return route.fulfill({path:src});
  });
  await page.goto('http://game.test/index.html');
  await page.click('#start');
  await page.evaluate(()=>{setSound(true);useLayeredMode()});
  await page.waitForFunction(()=>gaitTracks.slice(1).every(n=>layers[n]?.filter));
  const results=await page.evaluate(()=>{
   master.disconnect(); // The synthetic cycles run much faster than playback.
   const cycles=[];
   for(const g of [1,2,3]){
    const layer=layers[gaitTracks[g]];
    state.paused=false;
    Object.assign(state,{phase:0,pivot:0,gait:g,strideGait:g,speed:gaitSpeed[g],air:0});
    syncHoofMedia();
    const from=layer.index;
    for(let i=1;i<=240;i++){
     state.phase=i/60*TAU;
     syncHoofMedia();
    }
    const count=layer.index-from;
    for(const mode of ['paused','map','air','dismounted']){
     state.paused=mode==='paused';mapOpen=mode==='map';state.air=mode==='air'?1:0;state.dismounted=mode==='dismounted';
     for(let i=1;i<=20;i++){state.phase+=.1;syncHoofMedia()}
    }
    state.paused=mapOpen=state.dismounted=false;state.air=0;
    cycles.push({g,count,extra:layer.index-from-count});
   }
   const patches=new Set();
   for(let x=-100;x<=100;x+=2)for(let z=-100;z<=100;z+=2)patches.add(hoofSurface(x,z));
   return {cycles,patches:[...patches],state:audio.state};
  });
  console.log(results);
  assert.deepEqual(errors,[]);
  assert.deepEqual(results.cycles.map(r=>r.count),[16,8,16]);
  assert(results.cycles.every(r=>!r.extra));
  assert(results.patches.includes('yard')&&results.patches.includes('grass')&&results.patches.includes('trail'));
  assert.equal(results.state,'running');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
