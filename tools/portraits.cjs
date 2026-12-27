// Render the three actual bridled horses into square menu portraits.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const dist=path.resolve(__dirname,'../dist');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  page.on('pageerror',console.error);
  await page.goto(pathToFileURL(path.join(dist,'index.html')).href,{timeout:120000});
  const images=await page.evaluate(()=>{
    const portraits={};
    canvas.width=canvas.height=600;
    gl.viewport(0,0,600,600);
    const icon=document.createElement('canvas');
    icon.width=icon.height=192;
    const brush=icon.getContext('2d');
    brush.imageSmoothingQuality='high';
    Object.assign(state,{x:0,z:0,heading:0,dismounted:true});
    natureClock=4;
    gl.uniform3f(loc.lightColor,1.24,1.22,1.18);
    gl.uniform3f(loc.fogColor,.9,.82,.68);
    gl.uniform1f(loc.terrain,0);
    for(const key of Object.keys(HORSES)){
      setHorse(key);
      data=[];horse();
      const s=currentHorse().scale;
      const [x,y,z]=equine.bones.get('poll').position;
      const center=[x,y-.35*s,z-.13*s];
      const eye=add(center,mul([-3.5,.4,2.4],s));
      const backdrop=key==='mirre'?[.36,.51,.47]:key==='maggie'?[.87,.76,.53]:[.73,.79,.70];
      gl.clearColor(...backdrop,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(loc.eye,eye);
      gl.uniformMatrix4fv(loc.vp,false,matMul(perspective(.30,1,.05,30),look(eye,center)));
      gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
      draw(dynamicBuffer,data.length/6);
      if(gl.getError()!==0)throw Error('Portrait rendering failed');
      brush.drawImage(canvas,0,0,192,192);
      portraits[key]=icon.toDataURL('image/webp',.94).split(',')[1];
    }
    return portraits;
  });
  for(const [key,src] of Object.entries(images)){
    const bytes=Buffer.from(src,'base64');
    if(bytes.length<1200)throw Error('Empty image for '+key);
    fs.writeFileSync(path.join(dist,'portrait-'+key+'.webp'),bytes);
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
