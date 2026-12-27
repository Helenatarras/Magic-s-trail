// Collect cold page timings separately from navigation and first ride.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const rows=[];
  for(const mobile of [true,false]){
   for(const root of process.argv.length>2?process.argv.slice(2):['.']){
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:720},hasTouch:mobile});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(90000);
    await page.addInitScript(()=>{
     window.longTasks=[];
     if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
      new PerformanceObserver(list=>{for(const t of list.getEntries())window.longTasks.push(t.duration)}).observe({type:'longtask',buffered:true});
     }
    });
    const start=Date.now();
    await page.goto(pathToFileURL(path.resolve(root,'dist/index.html')).href);
    assert.deepEqual(errors,[]);
    const ready=Date.now()-start;
    await page.click('#start');
    await page.waitForFunction(()=>frames>1);
    const metrics=await page.evaluate(()=>{
     const n=performance.getEntriesByType('navigation')[0];
     return {titleMs:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0),interactiveMs:Math.round(n.domInteractive),loadMs:Math.round(n.loadEventEnd),maxTaskMs:Math.max(0,...longTasks),webgl:!software};
    });
    const row={root,mobile,...metrics,ready,rideMs:Date.now()-start-ready};
    console.log(JSON.stringify(row));rows.push(row);
    assert.deepEqual(errors,[]);
    await page.close();
   }
  }
  console.table(rows);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
