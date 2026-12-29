const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 page.setDefaultTimeout(25000);
 const snap=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg'})};
 await page.goto(pathToFileURL(process.env.GAME||'dist/index.html').href);
 await page.tap('#start');await snap('start');
 await page.tap('#stableDismount');await page.tap('#lead');
 const initial=await page.evaluate(()=>state.distance);
 await page.keyboard.down('w');
 await page.waitForFunction(d=>state.distance>d+.55,initial);
 await snap('walk');await page.keyboard.up('w');
 await page.tap('#stopLead');await page.tap('#mountAgain');
 await page.tap('#stableDismount');await page.tap('#enterBox');
 await page.waitForFunction(()=>nearStable()&&!stable.inside);
 await snap('yard');
 await page.tap('#enterBox');await page.tap('#hay');await page.tap('#water');await page.tap('#bed');
 await page.tap('#tack');
 for(const [k,v] of Object.entries({saddle:2,bridle:2,pad:1,wraps:1}))await page.selectOption('#kit-'+k,String(v));
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 await snap('box');
 await page.setViewportSize({width:1250,height:740});
 await page.waitForTimeout(500);await snap('large');
 await page.tap('#tack');await page.tap('#groom');
 for(let i=0;i<4;i++){
   await page.mouse.move(370,320);await page.mouse.down();await page.mouse.move(640,320,{steps:14});await page.mouse.up();
 }
 await snap('brush');
 assert.equal(await page.evaluate(()=>stable.progress),1);
 await page.tap('#finishBrush');await page.tap('#enterBox');
 await page.selectOption('#stableHorse','mirre');
 assert.equal(await page.evaluate(()=>kit().saddle),0);
 await page.selectOption('#stableHorse','maggie');
 assert.equal(await page.evaluate(()=>kit().saddle),2);
 await page.tap('#mountAgain');await page.tap('[data-gait="1"]');
 await page.waitForFunction(()=>state.speed>.2);
 assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
