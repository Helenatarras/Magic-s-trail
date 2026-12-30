const path=require('node:path');
const http=require('node:http');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve('dist');
 const server=http.createServer(async(req,res)=>{
   try{
    const url=new URL(req.url,'http://127.0.0.1');
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(root+path.sep))throw Error();
    const data=await fs.readFile(file);
    const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.mp3':'audio/mpeg','.wav':'audio/wav','.webp':'image/webp'}[path.extname(file)];
    res.setHeader('content-type',type||'application/octet-stream');
    res.end(data);
   }catch{res.writeHead(404);res.end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({channel:process.env.CHANNEL||undefined,args:['--enable-unsafe-swiftshader','--mute-audio','--autoplay-policy=no-user-gesture-required']});
 try{
  for(const file of [null,...process.argv.slice(2)]){
   const page=await browser.newPage({viewport:{width:720,height:405}});
   page.setDefaultTimeout(90000);
   const errors=[];
   const requests={};
   page.on('request',req=>{
     if(!req.url().startsWith('http:')||!req.url().endsWith('.mp3'))return;
     const name=req.url().split('/').pop();
     requests[name]=(requests[name]||0)+1;
   });
   page.on('pageerror',e=>errors.push(e.message));
   if(file)await page.context().setOffline(true);
   await page.goto(file?pathToFileURL(path.resolve(file)).href:'http://127.0.0.1:'+server.address().port+'/index.html');
   await page.click('#start');
   const start=Date.now();
   await page.waitForFunction(()=>audio?.state==='running'&&nativeNatureNames.every(n=>layers[n])&&gaitTracks.slice(1).every(n=>layers[n]));
   const layeredMs=Date.now()-start;
   const values=await page.evaluate(()=>{
    // Hoof layers trigger separate contacts and have no continuous source.
    const recordings=nativeNatureNames.map(name=>layers[name].src.buffer);
    const levels=[];
    for(const [t,r,m] of [[0,0,'dry'],[720,0,'dry'],[30,.38,'light'],[30,1,'heavy'],[30,1,'storm']]){
     natureClock=t;rainAmount=r;weatherMode=m;atmosphere.storm=m==='storm'?r:0;levels.push(natureLevels());
    }
    const linked=nativeNatureNames.every(name=>soundBuffers[name]===layers[name].src.buffer);
    useNativeMode(true);syncHoofMedia(true);
    return {linked,levels,loops:recordings.length};
   });
   assert(values.linked);
   assert.equal(values.loops,6);
   if(!file)for(const track of ['dag','natt','leaves','latt-regn','kraftigt-regn','aska']){
    assert.equal(requests[track+'.mp3'],1,track+' should load exactly once');
   }
   const [day,night,light,heavy,storm]=values.levels;
   assert(day.forest>night.forest&&night.night>day.night&&light.rain>0&&heavy.heavy>light.heavy&&storm.thunder>0);
   await page.waitForFunction(()=>Object.values(nativeNature).every(p=>!p.paused&&p.readyState>=2&&p.currentTime>.04));
   const nativeMs=Date.now()-start-layeredMs;
   const times=()=>page.evaluate(()=>Object.fromEntries(Object.entries(nativeNature).map(([k,p])=>[k,p.currentTime])));
   const previous=await times();
   await page.waitForTimeout(700);
   const after=await times();
   console.log(JSON.stringify({file,layeredMs,nativeMs,loops:values.loops,previous,after,requests}));
   for(const name of Object.keys(after))assert.notEqual(previous[name],after[name]);
   await page.evaluate(()=>{useLayeredMode();setSound(false)});
   assert.deepEqual(errors,[]);
   await page.close();
  }
  // An early tap can select media playback before the decoded buffers arrive.
  // Hold Web Audio requests briefly while leaving media requests untouched.
  for(const initial of ['early switch','native']){
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
   const errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   page.setDefaultTimeout(90000);
   if(initial==='early switch')await page.route('**/*.mp3',async route=>{
     if(route.request().resourceType()==='fetch')await new Promise(r=>setTimeout(r,3000));
     await route.continue();
   });
   await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
   await page.evaluate(initial=>{
     if(initial==='native')useNativeMode(false);
     else $('#start').addEventListener('click',()=>useNativeMode(true),{once:true});
   },initial);
   const start=Date.now();
   await page.tap('#start');
   await page.waitForFunction(()=>audioMode==='native'&&Object.values(nativeNature).every(p=>!p.paused&&p.readyState>=2&&p.currentTime>.04),null,{timeout:45000});
   const delay=Date.now()-start;
   const t=()=>page.evaluate(()=>Object.values(nativeNature).map(p=>p.currentTime));
   const before=await t();
   await page.waitForTimeout(800);
   const after=await t();
   console.log(JSON.stringify({initial,delay,before,after}));
   assert(after.every((x,i)=>x!==before[i]));
   await page.evaluate(()=>useLayeredMode());
   await page.waitForFunction(()=>audioMode==='layered'&&audio.currentTime>.04&&nativeNatureNames.every(n=>layers[n]));
   assert(await page.evaluate(()=>Object.values(nativeNature).every(p=>p.paused)));
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser.close();server.close()}
})();
