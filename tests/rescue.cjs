const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const context=await browser.newContext({hasTouch:true,viewport:{width:390,height:844}});
  const errors=[];
  const open=async()=>{
   const page=await context.newPage();page.setDefaultTimeout(90000);
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto(pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href);
   return page;
  };
  const first=await open();
  await first.tap('#start');
  await first.evaluate(()=>{setSound(false);state.x=22;course[0].done=true;score=course[0].points;saveRide()});
  await first.tap('#menu');
  const second=await open();
  await second.tap('#start');
  const saved=await second.evaluate(()=>{
    state.x=26;course[1].done=true;score+=course[1].points;
    ridePrefs.visited=['Rävudden'];ridePrefs.firstVisit={'Rävudden':'qimra'};
    storePrefs();saveRide();
    return localStorage.getItem(ADVENTURE_KEY);
  });
  await second.tap('#menu');
  await first.bringToFront();
  await first.tap('#saveExit');
  assert.match(await first.textContent('#pauseActionStatus'),/annan flik/);
  assert.equal(await first.evaluate(()=>localStorage.getItem(ADVENTURE_KEY)),saved);
  const copy=async(page,shot)=>{
   const button=page.locator('#pauseActionStatus button').first();
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,shot+'.jpg'),quality:90});
   const [file]=await Promise.all([page.waitForEvent('download'),button.tap()]);
   const raw=fs.readFileSync(await file.path());
   const data=JSON.parse(raw);
   assert.equal(data.free,null);
   return {data,raw};
  };
  const file=await copy(first,'conflict');
  assert.equal(file.data.adventure.done.length,1);
  await first.close();
  await second.bringToFront();
  assert.equal(await second.evaluate(()=>localStorage.getItem(ADVENTURE_KEY)),saved);
  await second.evaluate(()=>{
    state.x=29;course[2].done=true;score+=course[2].points;
    Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')};
  });
  await second.tap('#saveExit');
  assert.match(await second.textContent('#pauseActionStatus'),/kunde inte sparas/);
  const next=await copy(second,'full');
  assert.equal(next.data.adventure.done.length,3);
  assert.equal(next.data.adventure.x,29);
  assert.deepEqual(next.data.journal.visited,['Rävudden']);
  second.once('dialog',d=>d.dismiss());
  await second.locator('#pauseActionStatus button').last().tap();
  assert(await second.isVisible('#paused'));
  await second.close();
  const third=await open();
  assert.equal(await third.evaluate(()=>localStorage.getItem(ADVENTURE_KEY)),saved);
  await third.tap('#openBackup');
  await third.setInputFiles('#backupFile',{name:'tur.json',mimeType:'application/json',buffer:next.raw});
  await Promise.all([third.waitForEvent('load'),third.tap('#backupApply')]);
  await third.tap('#start');
  assert.deepEqual(await third.evaluate(()=>[state.x,course.filter(o=>o.done).length]),[29,3]);
  await third.tap('#menu');
  await third.tap('#switchHorse');
  third.once('dialog',d=>d.dismiss());
  await third.tap('#dismountNew');
  assert.deepEqual(await third.evaluate(()=>[state.dismounted,course.filter(o=>o.done).length]),[true,3]);
  assert.deepEqual(errors,[]);
  console.log('PASS stale tab, export, quota failure, cancel, import, stable restart guard');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
