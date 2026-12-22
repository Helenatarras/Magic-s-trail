const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']});
 try{
 for(const soft of [false,true]){
 const page=await browser.newPage({viewport:{width:1080,height:660}});
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack.slice(0,200))});
 await page.context().setOffline(true);
 if(soft)await page.addInitScript(()=>{
   const orig=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl'?null:orig.call(this,t,...a)};
 });
 await page.goto(pathToFileURL(path.resolve(process.argv[2]||'dist/index.html')).href);
 await page.evaluate(()=>document.querySelector('#start').click());
 const data=await page.evaluate(()=>{
   let low=Infinity,high=-Infinity,step=0;
   for(let z=-420;z<=420;z++)for(let x=-420;x<=420;x++){
     const y=height(x,z);
     low=Math.min(low,y);high=Math.max(high,y);
     step=Math.max(step,Math.abs(y-height(x+1,z)),Math.abs(y-height(x,z+1)));
   }
   Object.assign(state,{x:300,z:265,heading:.45,gait:3,speed:8});
   const start=height(state.x,state.z);
   for(let i=0;i<300;i++)update(1/30);
   return {low,high,step,centre:topo(0,0),farm:height(0,0),software,dist:Math.hypot(state.x-300,state.z-265),change:height(state.x,state.z)-start};
 });
 console.log(data);
 assert.equal(soft,data.software);
 assert(data.high-data.low>30&&data.step<.391&&data.farm===0);
 assert(data.dist>5);
 for(const [name,x,z,heading] of [['Toarp',300,345,-2.36],['Asen',183,135,.4],['Dalen',-290,-285,.61]]){
   await page.evaluate(({x,z,heading})=>{
     Object.assign(state,{x,z,heading,speed:0,gait:0,first:false,profile:false});
     camX=null;camHeading=heading;
   },{x,z,heading});
   await page.waitForTimeout(500);
   if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,name+(soft?'-cpu':'')+'.jpg'),quality:94});
   assert.equal(await page.evaluate(()=>gl.getError()),0);
 }
 assert.deepEqual(errors,[]);
 await page.close();
 }
 }finally{await browser.close()}
})();
