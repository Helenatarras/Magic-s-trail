const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const phone=!!process.env.TOUCH;
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:720},hasTouch:phone});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
  await page.waitForFunction(()=>mapCache!==null);
  assert.equal(await page.evaluate(()=>frames),0);
  await page.click('#start');
  assert.match(await page.textContent('#hint'),/Skritt/);
  await page.click('[data-gait="1"]');
  assert.match(await page.textContent('#hint'),/Halt/);
  await page.waitForFunction(()=>state.speed>1);
  const read=()=>page.evaluate(()=>({frames,now:performance.now(),pose:[natureClock,state.x,state.z,score,elapsed]}));
  for(const [open,close] of [['#menu','#resume'],['#mapToggle','#mapToggle']]){
    await page.click(open);
    const start=await read();
    await page.waitForTimeout(3000);
    const end=await read();
    assert.deepEqual(end.pose,start.pose);
    const fps=(end.frames-start.frames)*1000/(end.now-start.now);
    console.log({phone,open,fps});
    assert(fps<=4.5);
    await page.click(close);
    await page.waitForFunction(t=>natureClock>t,start.pose[0]);
  }
  await page.keyboard.press('0');
  await page.reload();await page.click('#start');
  assert.doesNotMatch(await page.textContent('#hint'),/Skritt/);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
