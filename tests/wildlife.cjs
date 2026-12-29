const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(process.env.GAME||'dist/index.html').href);
   const result=await page.evaluate(()=>{
     const counts={};
     for(const type of ['moose','deer','fox','hare','boar']){
       const a={type,phase:0,antlers:true};
       counts[type]=[5,30,55].map(distance=>{
         movingMesh.length=0;data=movingMesh;
         animalMesh({a,x:state.x,z:state.z+distance,h:.5,y:0,moving:1,weight:.6});
         if(!data.values.subarray(0,data.length).every(Number.isFinite))throw Error(type);
         return data.length/18;
       });
     }
     const levels=[];
     function sample(n,dt,rest=false){
       for(let i=0;i<n;i++)adaptResolution(dt,rest);
       levels.push(renderLevel);
     }
     sample(100,.1,true);
     sample(10,.05);
     sample(90,.05);
     sample(850,1/30);
     return {counts,levels};
   });
   for(const [near,mid,far] of Object.values(result.counts)){
     assert(near>mid*2&&mid>far&&far>0);
   }
   assert.deepEqual(result.levels,[0,0,2,0]);
   assert.deepEqual(errors,[]);
   console.log(result);
 }finally{await browser.close()}
})();
