const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  for(const mobile of [true,false]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:980,height:556},hasTouch:mobile});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(90000);
   // Instrument the local script in memory. Do not write to shipping assets.
   let code=fs.readFileSync('dist/game.js','utf8');
   const parts=['const originalGL=', 'buildRelief();','buildGround();','const groundStart=','// Wild grasses','const waterStart=','plantVerge();','outerForest();','bindTurf();','bindCanopy();','bindTreeReflections()','const staticBuffer=','const HORSES=','updateCourseHUD();refreshTrailUI();requestAnimationFrame(render)'];
   for(const [index,part] of parts.entries()){
    if(!code.includes(part))continue;
    code=code.replace(part,"performance.mark('stage"+index+"');"+part);
   }
   await page.route(/game[.]js([?].*)?$/,route=>route.fulfill({contentType:'text/javascript',body:code}));
   for(let i=0;i<3;i++){
    await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
    assert.deepEqual(errors,[]);
    const stats=await page.evaluate(async()=>{
     const times=performance.getEntriesByType('mark').filter(e=>e.name.startsWith('stage')).map(e=>[+e.name.slice(5),Math.round(e.startTime)]);
     const load=Math.round(performance.now());
     await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
     return {load,frame:Math.round(performance.now()),times,gl:gl.getError(),treeCount:forests.length};
    });
    if(i===0&&process.env.VERIFY_RELIEF){
     const original=require('node:child_process').execFileSync('git',['show',process.env.VERIFY_RELIEF+':dist/terrain.js'],{encoding:'utf8'});
     const changes=await page.evaluate(script=>{
       const previous=elevations.slice();
       const levels=ponds.map(p=>p.level);
       elevations.fill(0);
       eval(script.slice(script.indexOf('function ramp('),script.indexOf('function terrainY('))+'\nbuildRelief();');
       let mismatch=0;
       for(let i=0;i<previous.length;i++)if(previous[i]!==elevations[i])mismatch++;
       return {count:previous.length,mismatch,pools:ponds.some((p,i)=>p.level!==levels[i])};
     },original);
     console.log(changes);assert.deepEqual(changes,{count:923521,mismatch:0,pools:false});
    }
    const steps=Object.fromEntries(stats.times.slice(0,-1).map(([id,t],j)=>[parts[id].split('(')[0],stats.times[j+1][1]-t]));
    console.log(JSON.stringify({mobile,i,load:stats.load,frame:stats.frame,steps}));
    assert.equal(stats.gl,0);assert(stats.treeCount>1000);
   }
   await page.close();
  }
 }finally{await browser.close()}
})();
