const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:900,height:520}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await page.goto(pathToFileURL(require('path').resolve('dist/index.html')).href);
 await page.click('#start',{timeout:30000});
 for(const [name,time,yaw,rain] of [['day',0,null,0],['dusk',324,2,0],['storm',120,1,1],['moon',680,.72,0],['brook',60,.1,0]]){
   await page.evaluate(([t,h,r,name])=>{
     natureClock=t;rainAmount=r;atmosphere.cover=r?.98:.4;atmosphere.wet=r;
     weatherMode=r?'storm':'dry';
     if(h!==null){state.first=true;camHeading=state.heading=h;camX=null}
     if(name==='brook'){state.x=102;state.z=111}
   },[time,yaw,rain,name]);
   await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res()))));
   if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:92,timeout:60000});
   console.log(name,await page.evaluate(()=>[software,atmosphere.night,software?null:gl.getError()]));
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
