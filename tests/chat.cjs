const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--mute-audio']});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 p.setDefaultTimeout(12000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.addInitScript(()=>window.SpeechRecognition=class {
  start(){this.onresult({results:[[{transcript:'Finns det fika kvar?'}]]})}
  abort(){}
 });
 await p.goto(pathToFileURL(process.env.GAME||'dist/index.html').href);
 await p.tap('[data-ride=free]');
 await p.tap('#start');
 await p.waitForTimeout(800);
 console.log(await p.evaluate(()=>[state.x,state.z,document.querySelector('#talkHere').getBoundingClientRect().toJSON()]));
 await p.tap('#talkHere');
 await p.locator('#chatChoices button').nth(1).tap();
 const check=async word=>assert.ok((await p.locator('#chatLog p').last().innerText()).includes(word),word);
 await check('grinden');
 await p.locator('#chatChoices button').first().tap();
 await check('skorna');
 await p.fill('#chatText','Hur m');
 await p.keyboard.type('any');
 await p.fill('#chatText','Hur m\u00e5nga hinder finns det?');
 await p.keyboard.press('Enter');
 await check('Tolv');
 await p.tap('#chatMic');
 await check('bulle');
 await p.waitForFunction(()=>nativeJanne.currentTime>.05&&!nativeJanne.paused);
 assert.equal(await p.evaluate(()=>state.gait),0);
 await p.tap('#chatClose');
 await p.evaluate(()=>setDismounted(true));
 await p.tap('#stableJanne');
 await p.locator('#chatChoices button').first().tap();
 assert.equal(await p.evaluate(()=>janneLine.group===horseKey),true);
 await p.keyboard.press('Escape');
 await p.waitForSelector('#chat',{state:'hidden'});
 await p.tap('#mountAgain');
 assert.deepEqual(errors,[]);
 console.log('PASS chat');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
