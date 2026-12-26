const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
 const touch=!!process.env.TOUCH;
 const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:900,height:520},hasTouch:touch});
 if(process.env.SOFT)await page.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(mode,...args){return mode==='webgl'?null:get.call(this,mode,...args)};
 });
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await page.goto(pathToFileURL(require('path').resolve('dist/index.html')).href);
 await page.click('#start',{timeout:30000});
 for(const [name,time,yaw,rain] of [['day',0,null,0],['dusk',324,2,0],['storm',120,1,1],['moon',680,.72,0],['brook',60,.1,0],['wood',44,0,0],['grove',277,0,0]]){
   await page.evaluate(([t,h,r,name])=>{
     natureClock=t;rainAmount=r;atmosphere.cover=r?.98:.4;atmosphere.wet=r;
     weatherMode=r?'storm':'dry';
     if(h!==null){state.first=true;camHeading=state.heading=h;camX=null}
     if(name==='brook'){state.x=102;state.z=111}
     if(name==='wood'||name==='grove'){
       const [x,z]=forests.find(([u,v,height,type])=>type===Number(name==='grove')&&height>13&&u<-46&&v>45&&v<195&&allowed(u,v-6)&&!nearWater(u,v-6,3));
       state.x=x;state.z=z-6;state.heading=camHeading=.18;
     }
   },[time,yaw,rain,name]);
   await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res()))));
   if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:92,timeout:60000});
   const report=await page.evaluate(()=>({software,night:atmosphere.night,error:software?0:gl.getError(),trees:forests.length}));
   console.log(name,report);
   assert.equal(report.software,!!process.env.SOFT);
   assert.equal(report.error,0);
   assert.equal(report.night,name==='moon'?1:0);
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
