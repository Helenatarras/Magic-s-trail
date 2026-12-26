const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:720,height:405}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.goto(pathToFileURL(path.resolve('dist/index.html')).href,{timeout:90000});
  const rows=await page.evaluate(()=>{
   const results=[];
   if(batches[0].start!==groundStart||batches.at(-1).end!==staticCount||batches.some((b,i)=>i&&b.start!==batches[i-1].end))throw Error('Discontinuous map');
   setSound(false);state.started=true;state.paused=true;
   const optimized=drawBatches;
   const original=eye=>{
     let begin=groundStart;
     for(const t of treeRanges){
       const v=treeVisibility(t.tree,eye);
       if(v===2)continue;
       draw(staticBuffer,(v===1?t.trunkEnd:t.start)-begin,begin);begin=t.end;
     }
     draw(staticBuffer,staticCount-begin,begin);
   };
   const raf=window.requestAnimationFrame;
   window.requestAnimationFrame=()=>0;
   for(const [x,z,heading,first,profile] of [[0,0,0,false,false],[102,126,0,false,true],[183,135,.4,true,false],[-290,-285,.61,false,false],[0,0,Math.PI,false,false]]){
     Object.assign(state,{x,z,heading,first,profile,speed:0,gait:0});
     camX=null;camHeading=heading;janneLookUntil=0;
     const now=performance.now()+5000;
     function capture(full){
       let vertices=0;
       drawBatches=eye=>{
         if(full){original(eye);return}
         for(const b of batches)if(inFrame(b))vertices+=b.end-b.start;
         optimized(eye);
       };
       camX=null;last=now-40;render(now);
       const pixels=new Uint8Array(canvas.width*canvas.height*4);
       gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
       if(gl.getError()!==0)throw Error('WebGL error');
       return {pixels,vertices};
     }
     capture(true);
     const a=capture(true),b=capture(false);
     let different=0;
     for(let i=0;i<a.pixels.length;i++)if(a.pixels[i]!==b.pixels[i])different++;
     results.push({x,z,heading,first,profile,multiDraw:!!multiDraw,total:staticCount-groundStart,submitted:b.vertices,different});
   }
   drawBatches=optimized;window.requestAnimationFrame=raf;
   return results;
  });
  console.table(rows);
  assert.deepEqual(errors,[]);
  for(const row of rows){assert.equal(row.different,0);assert(row.submitted<row.total)}
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
