// Exercise the longest labels without depending on the horse's location or speed.
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 try{
  const page=await browser.newPage({hasTouch:true});
  // Keep this CSS fixture independent of the live intro's focus management.
  // Script URLs carry cache keys such as game.js?v=39.
  await page.route(/\.js(?:\?.*)?$/,route=>route.abort());
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href);
  assert.equal(await page.evaluate(()=>typeof sportHorse),'undefined');
  const failures=[];
  for(const [width,height] of [[568,320],[640,360],[667,375],[844,390],[896,414],[932,430],[1024,500],[320,568],[375,667],[390,844],[430,932],[768,1024],[1024,768]]){
   await page.setViewportSize({width,height});
   for(const free of [false,true]){
    const bad=await page.evaluate(free=>{
     const $=s=>document.querySelector(s);
     $('#welcome').classList.add('hidden');
     $('#game').classList.toggle('free-ride',free);
     $('#nextObstacle').textContent=free?'Qimra · Tillbaka till stallet · 1 056 m':'Fallen trädstam · 10 m · 100 p · tryck Hoppa';
     $('#points').textContent='2590';
     $('#rideTime').textContent='12:34';
     $('#courseCount').textContent='12/12 hinder';
     $('#natureCue').textContent='Rådjur framför dig';
     $('#natureCue').classList.remove('hidden');
     $('#findTrail').classList.toggle('hidden',!free);
     $('#stableDismount').classList.toggle('hidden',free);
     const issues=[];
     if(innerHeight<=520){
      const bounds=['#natureCue','#hint','.trail-actions','.tools','.view-controls'].map(s=>[s,$(s).getBoundingClientRect()]);
      for(const [a,r] of bounds)for(const [b,t] of bounds){
       if(a<b&&r.left<t.right&&t.left<r.right&&r.top<t.bottom&&t.top<r.bottom)issues.push([a,b]);
      }
     }
     return issues.concat(Array.from(document.querySelectorAll('header button,.controls button,#joystick,.course-hud button,#mapToggle')).flatMap(el=>{
      const {x,y,width:w,height:h}=el.getBoundingClientRect();
      if(!w||!h)return [];
      for(const u of [.25,.5,.75])for(const v of [.25,.5,.75]){
       const hit=document.elementFromPoint(x+w*u,y+h*v);
       if(!el.contains(hit))return [[el.id||el.textContent,hit?.id||hit?.className]];
      }
      return [];
     }));
    },free);
    if(bad.length)failures.push({width,height,free,bad});
    if(process.env.SHOTS&&(bad.length||width===568))await page.screenshot({path:path.join(process.env.SHOTS,'layout-'+width+'-'+Number(free)+'.jpg')});
   }
  }
  console.log(JSON.stringify(failures));
  assert.equal(failures.length,0);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
