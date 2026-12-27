const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const errors=[];
  const url=pathToFileURL(path.resolve(process.env.GAME||'dist/index.html')).href;
  const fresh=async()=>{
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
   page.setDefaultTimeout(90000);
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   await page.context().setOffline(true);await page.goto(url);return page;
  };
  const first=await fresh();
  await first.evaluate(()=>{
    const r={x:20,z:34,heading:1.35,horse:'maggie',done:[1,2,3,4,5],first:false,profile:true,guideOn:true,elapsed:90,bonus:150,chain:2,accurate:2};
    localStorage.setItem(ADVENTURE_KEY,JSON.stringify(r));
    localStorage.setItem(FREE_KEY,JSON.stringify({...r,x:102,z:126,horse:'mirre',done:[],excursionGoal:'Stallet'}));
    localStorage.setItem('mt-prefs-v1',JSON.stringify({visited:['Näckrosdammen'],firstVisit:{Näckrosdammen:'mirre'},first:true,rounds:3,best:1790,privateNote:'EXCLUDED'}));
    localStorage.setItem('test-recording','EXCLUDED');
  });
  await first.reload();await first.tap('#openBackup');
  const download=first.waitForEvent('download');await first.tap('#backupExport');
  const raw=fs.readFileSync(await (await download).path(),'utf8');
  assert(!raw.includes('EXCLUDED'));
  const backup=JSON.parse(raw);
  assert.equal(backup.adventure.done.length,5);
  assert.equal(backup.free.horse,'mirre');
  await first.close();
  const page=await fresh();
  await page.evaluate(()=>{
    localStorage.setItem(FREE_KEY,JSON.stringify({x:1,z:2,heading:1,horse:'qimra',done:[]}));
    localStorage.setItem('mt-prefs-v1',JSON.stringify({visited:['Utsikten'],mute:true,best:2500,rounds:6}));
  });
  await page.reload();
  const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,n+'.jpg'),quality:92})};
  await shot('intro');
  const snapshot=()=>page.evaluate(()=>[FREE_KEY,ADVENTURE_KEY,'mt-prefs-v1'].map(k=>localStorage.getItem(k)));
  const before=await snapshot();
  const choose=data=>page.setInputFiles('#backupFile',{name:'trail.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await page.tap('#openBackup');
  await choose({...backup,free:{...backup.free,x:1000}});
  await page.waitForFunction(()=>$('#backupStatus').textContent.includes('Kunde inte'));
  assert.deepEqual(await snapshot(),before);
  await choose(backup);await page.waitForSelector('#backupApply');
  await shot('preview');
  await page.tap('#backupClose');assert.deepEqual(await snapshot(),before);
  await page.tap('#openBackup');await choose(backup);await page.waitForSelector('#backupApply');
  await page.evaluate(()=>{
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(key===ADVENTURE_KEY){Storage.prototype.setItem=set;throw Error('test quota')}
    return set.call(this,key,value);
   };
  });
  await page.tap('#backupApply');
  await page.waitForFunction(()=>$('#backupStatus').textContent.includes('tidigare turer'));
  assert.deepEqual(await snapshot(),before);
  await Promise.all([page.waitForEvent('load'),page.tap('#backupApply')]);
  const [free,race,prefs]=(await snapshot()).map(s=>JSON.parse(s));
  assert.equal(free.horse,'mirre');assert.equal(free.excursionGoal,'Stallet');
  assert.equal(race.done.length,5);assert.equal(race.chain,2);
  assert(prefs.mute&&prefs.first&&prefs.best===2500&&prefs.rounds===6);
  assert.deepEqual(prefs.visited,['Utsikten','Näckrosdammen']);
  await page.tap('[data-ride=adventure]');await page.tap('#start');
  assert.deepEqual(await page.evaluate(()=>[horseKey,course.filter(o=>o.done).length,state.profile,accurate]),['maggie',5,true,2]);
  assert.deepEqual(errors,[]);
  console.log('PASS offline export, separate browser import, invalid input, cancel, storage rollback, retry, merge and resume');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
