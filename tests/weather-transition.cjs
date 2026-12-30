const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const touch=!!process.env.TOUCH;
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:920,height:528},hasTouch:touch});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if(process.env.SOFT)await page.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(mode,...args){return mode==='webgl'?null:original.call(this,mode,...args)};
  });
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href,{timeout:90000});
  await page.click('#start',{timeout:90000});
  const result=await page.evaluate(()=>{
   setSound(false);state.paused=true;natureClock=90;
   weatherMode='dry';weather(600);atmosphere.wet=.25;
   const select=mode=>{const el=document.querySelector('#weather');el.value=mode;el.dispatchEvent(new Event('change',{bubbles:true}))};
   const sample=()=>({rain:rainAmount,cover:atmosphere.cover,wet:atmosphere.wet,storm:stormLevel(),thunder:natureLevels().thunder});
   const step=(seconds,hz=30)=>{for(let i=0;i<seconds*hz;i++)weather(1/hz)};
   const clear=sample();select('heavy');const selectedHeavy=sample();
   step(1);const afterOneSecond=sample();step(29);const heavy=sample();
   select('storm');const selectedStorm=sample();step(10);const storm=sample();
   select('heavy');const selectedAfterStorm=sample();step(10);const fadingStorm=sample();
   step(120,1);const soaked=sample();select('dry');const selectedDry=sample();step(120,1);const drying=sample();
   const atRate=hz=>{rainAmount=0;atmosphere.cover=.3;atmosphere.wet=0;atmosphere.storm=0;weatherMode='storm';step(30,hz);return sample()};
   const rates=[atRate(15),atRate(30),atRate(60)];
   weatherMode='auto';weatherTimeline.splice(0,weatherTimeline.length,{at:0,cover:1,rain:1},{at:4000,cover:1,rain:1});
   natureClock=1079.99;rainAmount=1;atmosphere.storm=1;
   const boundaryBefore=stormLevel();natureClock=1080.01;const boundaryAfter=stormLevel();weather(1/30);
   return {clear,selectedHeavy,afterOneSecond,heavy,selectedStorm,storm,selectedAfterStorm,fadingStorm,soaked,selectedDry,drying,rates,boundaryBefore,boundaryAfter,boundaryStep:stormLevel(),paused:state.paused};
  });
  assert.deepEqual(result.selectedHeavy,result.clear,'Choosing weather while paused must not advance the simulation');
  assert(result.afterOneSecond.rain>0&&result.afterOneSecond.rain<.1);
  assert(result.heavy.rain>.8&&result.heavy.storm===0);
  assert.deepEqual(result.selectedStorm,result.heavy,'Thunder must not appear instantly when rain becomes a storm');
  assert(result.storm.storm>0&&result.storm.storm<result.storm.rain&&result.storm.thunder>0);
  assert.deepEqual(result.selectedAfterStorm,result.storm);
  assert(result.fadingStorm.storm>0&&result.fadingStorm.storm<result.storm.storm&&result.fadingStorm.thunder<result.storm.thunder);
  assert.deepEqual(result.selectedDry,result.soaked);
  assert(result.drying.rain<.01&&result.drying.wet>result.drying.rain+.2,'Ground remains damp after rain');
  for(const sample of result.rates.slice(1)){
   assert(Math.abs(sample.rain-result.rates[0].rain)<1e-9);
   assert(Math.abs(sample.storm-result.rates[0].storm)<1e-9);
   assert(Math.abs(sample.wet-result.rates[0].wet)<.01);
  }
  assert.equal(result.boundaryBefore,result.boundaryAfter,'Automatic storms must not snap at phase boundaries');
  assert(Math.abs(result.boundaryAfter-result.boundaryStep)<.01);
  assert(result.paused);
  assert.deepEqual(errors,[]);
  console.log('Weather changes and storm sound fade smoothly; frame-rate checks passed.');
  await page.close();
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
