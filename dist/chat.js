(()=>{
 const box=$('#chat'),log=$('#chatLog'),choices=$('#chatChoices'),input=$('#chatText');
 const mic=$('#chatMic'),info=$('#chatInfo');
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 let recognition,last;
 const lines=group=>janneLines.filter(l=>l.group===group);
 const topics={
  hello:['Hej Janne!','talk',11,['day','horse','ride']],
  day:['Vad har du gjort idag?','talk',0,['more','coffee','ride']],
  more:['Och sen då?','talk',2,['quiet','coffee','horse']],
  quiet:['Är det tyst här när vi är ute?','talk',8,['farm','ride','horse']],
  farm:['Vad gillar du bäst med gården?','talk',7,['quiet','coffee','day']],
  coffee:['Finns det fika kvar?','talk',5,['apple','ride','day']],
  apple:['Har du några äpplen?','talk',1,['carrot','horse','coffee']],
  carrot:['Hur blir man vän med en häst?','talk',4,['apple','listen','horse']],
  listen:['Tror du hästen förstår mig?','talk',3,['carrot','ride','horse']],
  ride:['Följer du med på en tur?','talk',9,['where','jump','quiet']],
  where:['Vart ska vi rida?','free',1,['ride','time','jump']],
  time:['Hinner vi ta en långtur?','free',4,['coffee','where','ride']],
  jump:['Har du ett hopptips?','adventure',5,['tip','count','cheer']],
  tip:['Något mer tips?','adventure',3,['jump','ride','cheer']],
  count:['Hur många hinder finns det?','adventure',1,['jump','cheer','ride']],
  cheer:['Hejar du på oss?','adventure',4,['jump','where','coffee']],
  weather:['Vad tycker du om vädret?','talk',6,['ride','quiet','coffee']],
  glasses:['Hittat glasögonen?','talk',10,['day','coffee','quiet']],
  bye:['Vi ses!','free',0,['where','ride','coffee']]
 };
 function show(who,text){
  const p=document.createElement('p');
  p.textContent=who+' · '+text;
  log.append(p);
  log.scrollTop=log.scrollHeight;
 }
 function label(id){
  return id==='horse'?'Vad tycker du om '+horseName()+'?':topics[id][0];
 }
 function suggest(ids){
  const refocus=choices.contains(document.activeElement);
  choices.replaceChildren();
  for(const id of ids){
   const b=document.createElement('button');
   b.textContent=label(id);
   b.onclick=()=>ask(id,b.textContent);
   choices.append(b);
  }
  if(refocus)choices.firstElementChild.focus({preventScroll:true});
 }
 function ask(id,text){
  stop();
  if(text)show('Du',text);
  if(!id){
   info.textContent='Jag har inget svar på det. Fråga mig om gården, hästarna eller ridturen.';
   suggest(['day','horse','where']);
   return;
  }
  const horse=id==='horse'?horseKey:id;
  let next;
  if(['maggie','mirre','qimra'].includes(horse)){
   last=nextJanne(horse);
   next=['listen','carrot','ride'];
  }else{
   const [,group,index,follow]=topics[id];
   last=lines(group)[index];
   if(id==='weather'&&rainAmount>.35)last=nextJanne('rain');
   else if(id==='weather'&&atmosphere.night>.55)last=nextJanne('night');
   next=follow;
  }
  show('Janne',last.text);
  speakJanne(false,'',last);
  suggest(next);
 }
 function match(text){
  const q=text.toLowerCase().replace(/[^a-zåäö0-9 ]/g,' ').trim();
  if(/^(och sen då|och sen|sen då|berätta mer|något mer|ett till|mer)$/.test(q)){
   return last===lines('adventure')[5]?'tip':last===lines('talk')[0]?'more':
    last===lines('talk')[9]?'where':last===lines('talk')[5]?'apple':null;
  }
  const rules=[
   [/hur många|antal.*hinder/,'count'],[/hejar|heja /,'cheer'],
   [/hopp|hinder|tips|banan/,'jump'],[/vart|var ska|ridväg|dammen/,'where'],
   [/långtur|bråttom|hinner|hur långt/,'time'],[/följ|hänga med|rida med|ridtur/,'ride'],
   [/förstår|lyssnar/,'listen'],[/morot|moröt|vän med/,'carrot'],[/äppl/,'apple'],
   [/kaffe|fika|bull/,'coffee'],[/glasög/,'glasses'],[/väder|regn|mörk|kväll/,'weather'],
   [/maggie|maggi/,'maggie'],[/mirre/,'mirre'],[/qimra|kimra/,'qimra'],[/häst/,'horse'],
   [/tyst|ensam/,'quiet'],[/gården|toarp|stallet/,'farm'],[/gjort|gör du|dag|grind/,'day'],
   [/hur mår|hur är läget|hur har du det/,'weather'],[/hej då|hejdå|vi ses|tack/,'bye'],
   [/hej|hallå|tjena|god morgon/,'hello']
  ];
  return rules.find(([pattern])=>pattern.test(q))?.[1];
 }
 function stop(){
  const active=recognition;
  recognition=null;
  if(active)active.abort();
  mic.textContent='Prata';
  info.textContent='';
 }
 mic.hidden=!Recognition;
 mic.onclick=()=>{
  if(recognition){stop();return}
  nativeJanne.pause();
  const r=recognition=new Recognition();
  r.lang='sv-SE';
  mic.textContent='Avbryt';
  info.textContent='Lyssnar …';
  r.onresult=e=>{
   if(r!==recognition)return;
   const text=e.results[0][0].transcript;
   ask(match(text),text);
  };
  r.onerror=r.onend=()=>{
   if(r!==recognition)return;
   recognition=null;
   stop();
   info.textContent='Kunde inte höra dig. Försök igen eller skriv din fråga.';
  };
  try{r.start()}catch{r.onerror()}
 };
 $('#chatForm').onsubmit=e=>{
  e.preventDefault();
  const text=input.value.trim();
  if(text){input.value='';ask(match(text),text)}
 };
 $('#chatReplay').onclick=()=>{stop();speakJanne(true,'',last)};
 $('#chatClose').onclick=()=>box.close();
 box.onclose=()=>{
  stop();
  nativeJanne.pause();
  janneLookUntil=0;
  camX=null;
  document.body.classList.remove('talking');
  log.replaceChildren();
  input.value='';
 };
 window.addEventListener('keydown',e=>{
  if(!box.open)return;
  if(e.key==='Escape'){
   e.preventDefault();
   e.stopImmediatePropagation();
   box.close();
  }else if(!box.contains(e.target))e.stopImmediatePropagation();
 },true);
 for(const event of ['keydown','keyup'])box.addEventListener(event,e=>e.stopPropagation());
 $('#stableJanne').onclick=$('#talkHere').onclick=()=>{
  lookAtJanne();
  janneLookUntil=Infinity;
  document.body.classList.add('talking');
  box.showModal();
  ask('hello');
  suggest(['horse','day','ride','weather','coffee']);
  if(Recognition)info.textContent='Taligenkänning kan skicka ljud till webbläsarens taltjänst.';
 };
})();
