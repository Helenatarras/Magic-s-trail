const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||'msedge',args:['--mute-audio']});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(process.env.GAME||'dist/index.html').href);
 await p.tap('[data-ride=free]');
 await p.tap('#start');
 await p.waitForFunction(()=>nativeJanne.currentTime>0.04);
 assert.equal(await p.evaluate(()=>janneLine?.group),'free');
 const report=await p.evaluate(async()=>{
  const context=new AudioContext(),durations=[];
  for(const l of janneLines){
   const buffer=await context.decodeAudioData(await (await fetch(l.src)).arrayBuffer());
   if(!buffer.getChannelData(0).some(x=>Math.abs(x)>.05))throw Error(l.text);
   durations.push(buffer.duration);
  }
  await context.close();
  for(const group of new Set(janneLines.map(l=>l.group))){
   const n=janneLines.filter(l=>l.group===group).length;
   if(new Set(Array.from({length:n},()=>nextJanne(group).text)).size!==n)throw Error(group);
  }
  return [durations.length,Math.min(...durations),Math.max(...durations),durations.reduce((a,b)=>a+b)];
 });
 console.log(report);assert.equal(report[0],51);
 await p.evaluate(()=>{leftFarm=true;welcomed=false;Object.assign(state,{x:-3,z:8});greetAtFarm()});
 await p.waitForFunction(()=>janneLine.group==='home'&&nativeJanne.currentTime>.05);
 const home=await p.evaluate(()=>nativeJanne.src);
 await p.evaluate(()=>document.querySelector('#janneReplay').click());
 assert.equal(await p.evaluate(()=>nativeJanne.src),home);
 await p.evaluate(()=>{freeRide=false;course.forEach(o=>o.done=true);welcomed=false;greetAtFarm()});
 await p.waitForFunction(()=>janneLine.group==='win'&&nativeJanne.currentTime>.05);
 await p.evaluate(()=>{setDismounted(true);document.querySelector('#stableJanne').click()});
 await p.waitForFunction(()=>document.querySelector('#stableActionStatus').textContent.includes(janneLine.text)&&nativeJanne.currentTime>.05);
 assert.equal(await p.evaluate(()=>{setSound(false);speakJanne(false,'home');return nativeJanne.paused&&!soundOn}),true);
 assert.equal(await p.evaluate(()=>{janneVoiceData=janneLines[2].src;speakJanne(true,'home');return nativeJanne.src===janneVoiceData}),true);
 assert.deepEqual(errors,[]);
 console.log('PASS Janne');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
