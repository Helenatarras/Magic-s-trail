const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(90000);
  await page.goto(pathToFileURL(path.resolve(process.argv[2]||'dist/index.html')).href);
  const report=await page.evaluate(()=>{
    let slope=0,origin;
    for(let x=-320;x<320;x+=8)for(let z=-320;z<320;z+=8){
      const gradient=incline(x,z,0,9);
      if(gradient>slope&&allowed(x,z)){slope=gradient;origin={x,z:z-7}}
    }
    const rows=[];
    for(const key of Object.keys(HORSES))for(const gait of [1,2,3]){
      setHorse(key);
      const metrics=[];
      for(const scenario of ['slope','bend']){
        equine.feet.clear();
        const yaw=scenario==='bend'?.45:0;
        Object.assign(state,origin,{heading:0,phase:0,gait,speed:gaitSpeed[gait],strideGait:gait,turnRate:yaw,bend:yaw,roll:yaw*.08,pivot:0});
        const prev=new Map(),drift=[],offset=[],swings=[];
        for(let i=0;i<120;i++){
          state.heading+=yaw/60;
          state.x+=sin(state.heading)*state.speed/60;
          state.z+=cos(state.heading)*state.speed/60;
          advanceStride(1/60);
          data=[];horse();
          for(const id of ['hindL','hindR','foreL','foreR']){
            const p=equine.feet.get(id);
            const [x,y,z]=equine.bones.get(id+'Hoof').position;
            const last=prev.get(id);
            if(last){
              const moved=Math.hypot(x-last.x,z-last.z,y-last.y)*1000;
              if(p&&last.p&&p.t>last.p.t)drift.push(moved);
              if(!p&&last.p)swings.push(moved);
            }
            if(p)offset.push(Math.abs(y-ridingSurface(x,z)-11*currentHorse().scale/200)*1000);
            prev.set(id,{x,y,z,p});
          }
        }
        const p95=a=>+a.sort((x,y)=>x-y)[Math.floor(a.length*.95)].toFixed(2);
        metrics.push({scenario,n:drift.length,move:p95(drift),gap:p95(offset),release:p95(swings)});
      }
      rows.push({key,gait,slope:metrics[0].move,bend:metrics[1].move,gap:Math.max(...metrics.map(m=>m.gap)),release:Math.max(...metrics.map(m=>m.release)),contacts:Math.min(...metrics.map(m=>m.n))});
    }
    return {origin,slope,rows};
  });
  console.log(report.origin,report.slope);
  console.table(report.rows);
  assert.deepEqual(errors,[]);
  if(!process.argv[2])for(const row of report.rows){
    assert(row.contacts>70&&row.bend<4&&row.slope<4&&row.gap<5,JSON.stringify(row));
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
