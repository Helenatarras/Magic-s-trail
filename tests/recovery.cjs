const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:840,height:500}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(90000);
  const open=async()=>page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  await open();
  // v11 comes from the previous release, without a mode, goal or timestamp.
  const legacy=await page.evaluate(()=>{
    const r={guideOn:false,horse:'qimra',x:HOME.x,z:HOME.z,heading:HOME.heading,elapsed:18,
     first:false,profile:true,bonus:25,accurate:1,chain:1,finished:false,dismounted:false,done:[course[0].id]};
    localStorage.setItem('magic-trail-ride-v11',JSON.stringify(r));
    localStorage.setItem('mt-prefs-v1',JSON.stringify({mute:true,visited:['Rävudden'],steady:true,auto:false}));
    return r;
  });
  await page.reload();
  await page.click('[data-ride=free]');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('magic-trail-ride-v11'))),legacy);
  await page.click('[data-ride=adventure]');
  await page.click('#start');
  assert.deepEqual(await page.evaluate(()=>[freeRide,guideOn,horseKey,state.profile,score-course[0].points,accurate,chain,elapsed,soundOn,ridePrefs.visited]),[false,false,'qimra',true,25,1,1,18,false,['Rävudden']]);
  const checkpoint=await page.evaluate(()=>{
    const o=course[1],distance=o.depth+HORSE_CLEARANCE+.2;
    Object.assign(state,{x:o.x-o.nx*distance,z:o.z-o.nz*distance,heading:Math.atan2(o.nx,o.nz),gait:2,speed:3});
    beginTargetJump(o);
    for(let i=0;i<120&&state.air<.5;i++)update(1/60);
    if(!jumpPlan||state.air<.5)throw Error('Jump was not airborne');
    pause();
    if(saveRide())throw Error('Bad airborne save');
    return readRide(ADVENTURE_KEY);
  });
  assert.deepEqual(checkpoint.done,legacy.done);
  await page.reload();
  await page.click('#start');
  assert.deepEqual(await page.evaluate(()=>[state.x,state.z,state.air,horseKey,course.filter(o=>o.done).length]),[checkpoint.x,checkpoint.z,0,'qimra',1]);
  const result=await page.evaluate(()=>{
    function jumpOnce(){
     const o=course[1],distance=o.depth+HORSE_CLEARANCE+.15;
     Object.assign(state,{x:o.x-o.nx*distance,z:o.z-o.nz*distance,heading:Math.atan2(o.nx,o.nz),gait:2,speed:3});
     beginTargetJump(o);
     for(let i=0;i<200&&jumpPlan;i++)update(1/60);
    }
    jumpOnce();const earned=score;
    jumpOnce();const again=score;
    const done=readRide(ADVENTURE_KEY).done;
    const expected=25+course[0].points+course[1].points;
    let fence;
    outer:for(const [a,b,c,d] of fences){
      for(let f=.1;f<1;f+=.2)for(const sign of [-1,1]){
        const len=Math.hypot(c-a,d-b);
        const x=mix(a,c,f)+sign*(d-b)*1.6/len,z=mix(b,d,f)-sign*(c-a)*1.6/len;
        if(!allowed(x,z))continue;
        const p=nearestTrail(x,z,true,state.heading);
        if(p&&p.d>4&&fenceCrossing(x,z,p.x,p.z)){
          guideOn=false;Object.assign(state,{x,z,gait:0,speed:0});$('#trailToggle').click();
          fence={stayed:x===state.x&&z===state.z,hint:$('#hint').textContent};
          break outer;
        }
      }
    }
    return {earned,again,done,expected,fence};
  });
  assert.equal(result.earned,result.expected);assert.equal(result.again,result.earned);
  assert.equal(result.done.length,2);
  assert(result.fence?.stayed);assert.match(result.fence.hint,/öppning/);
  assert.deepEqual(errors,[]);
  console.log('PASS v11, paused jump, recovery, repeat obstacle, fenced path',result);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
