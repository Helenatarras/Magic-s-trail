'use strict';
const stable={leading:false,inside:false,forward:0,brush:false,progress:0,polish:{}};
const defaultKit={saddle:0,bridle:0,pad:0,wraps:0};
const seatColors=[[.19,.14,.12],[.08,.07,.07],[.61,.3,.13]];
const strapColors=[[.1,.09,.11],[.53,.25,.1],[.08,.41,.38]];
const padColors=[[.94,.93,.89],[.49,.1,.18],[.08,.33,.29],[.16,.29,.55],[.75,.48,.21]];
const tackChoices={
 saddle:['Sadel','Allround','Dressyr','Western','Barbacka'],
 bridle:['Träns','Svart','Konjak','Bettlöst'],
 pad:['Schabrak','Pärlvit','Vinröd','Skogsgrön','Havsblå','Ockra'],
 wraps:['Benlindor','Utan','Matcha schabrak']
};
const outfits=new Map();
function kit(){
 if(!outfits.has(horseKey)){
   const outfit={...defaultKit};
   try{
     const saved=JSON.parse(localStorage.getItem('toarp-tack-'+horseKey));
     for(const k in outfit)if(Number.isInteger(saved?.[k])&&saved[k]>=0&&saved[k]<tackChoices[k].length-1)outfit[k]=saved[k];
   }catch{}
   outfits.set(horseKey,outfit);
 }
 return outfits.get(horseKey);
}
function nearStable(){return Math.hypot(state.x-FINISH.x,state.z-FINISH.z)<7}
function endStableMode(){
 stable.leading=stable.inside=stable.brush=false;
 $('#walkTools').hidden=true;
 $('#game').classList.remove('walking','inBox','brushing','atHorse');
 $('#locker').hidden=true;
 $('#brushPad').hidden=true;
}
function stablePanel(){
 const home=nearStable(),inside=stable.inside;
 $('#game').classList.add('atHorse');
 $('#game').classList.toggle('inBox',inside);
 $('#stableTitle').textContent=inside?horseName()+'s box':home?'Stallplanen':'Till fots';
 $('#dismountText').textContent=horseName()+' · '+tackChoices.saddle[kit().saddle+1]+' · '+['Svart träns','Konjaksbrunt träns','Bettlöst träns'][kit().bridle];
 $('#place').textContent=horseName()+(inside?' · I stallet':' · Avsuttet');
 $('#enterBox').textContent=inside?'Led ut på gården':home?'Ta in i stallet':'Till stallplanen';
 $('#supplies').hidden=!inside;
 for(const id of ['#stableHorse','.stable-horse-label','#stableJanne','#dismountNew'])$(id).hidden=!home||inside;
 $('#lead').hidden=$('#mountAgain').hidden=inside;
 $('#tack').textContent=$('#locker').hidden?'Utrustning':'Klar';
 for(const key in tackChoices)$('#kit-'+key).value=kit()[key];
 $('#stableActionStatus').textContent='';
}
function stopLeading(){
 stable.leading=false;
 $('#game').classList.remove('walking');
 $('#walkTools').hidden=true;
 state.paused=true;state.speed=state.bend=state.turnRate=0;
 held={};resetJoystick();
 $('.controls').classList.add('hidden');
 $('#dismountedPanel').classList.remove('hidden');
 stablePanel();saveRide();
}
function leadStep(dt){
 natureClock+=dt;weather(dt);updateEncounters(dt);
 const turn=clamp(Number(!!(held.KeyA||held.ArrowLeft))-Number(!!(held.KeyD||held.ArrowRight))-joyX,-1,1);
 state.heading+=turn*dt*1.6;
 const speed=1.38*((held.KeyW||held.ArrowUp)?1:stable.forward);
 const x=state.x+sin(state.heading)*dt*speed,z=state.z+cos(state.heading)*dt*speed;
 state.speed=0;
 if(speed&&allowedMove(state.x,state.z,x,z)&&!encounterBlocked(x,z)&&!fenceCrossing(state.x,state.z,x,z)){
   state.x=x;state.z=z;state.speed=speed;state.distance+=speed*dt;advanceStride(dt);
 }
 $('#walkIn').hidden=!nearStable();
}
function stableCamera(y,portrait){
 const h=state.heading,walking=stable.leading;
 const a=walking?camHeading+orbit+.47:h+PI/2-.095;
 const ratio=canvas.clientHeight/canvas.clientWidth;
 const distance=walking?(portrait?5:3.85):Math.max(3,ratio*2.52);
 const u=-sin(a)*distance,v=-cos(a)*distance;
 const room=stable.inside?1:clearCameraArm(state.x,state.z,u,v);
 const target=[state.x,y+(walking?1.12:portrait?.34:1.04),state.z];
 if(!walking&&!portrait){target[0]-=cos(a)*distance*.24;target[2]+=sin(a)*distance*.24}
 const eye=[target[0]+u*room,y+1.69+(walking?.77:0)+distance*Math.sqrt(1-room*room),target[2]+v*room];
 stable.eye=eye;stable.target=target;
 return {eye,target};
}

function stableSetup(){
 const panel=$('#dismountedPanel'),locker=$('#locker'),status=$('#stableActionStatus');
 panel.insertAdjacentHTML('beforebegin','<div id="brushPad" hidden><button id="finishBrush">Klar</button><span id="brushHint" role="status"></span><i></i></div>');
 for(const [key,[title,...choices]] of Object.entries(tackChoices)){
   const label=document.createElement('label'),select=document.createElement('select');
   label.textContent=title;select.id='kit-'+key;
   choices.forEach((v,i)=>select.add(new Option(v,i)));
   label.append(select);locker.append(label);
   select.onchange=()=>{
     kit()[key]=+select.value;stablePanel();
     try{localStorage.setItem('toarp-tack-'+horseKey,JSON.stringify(kit()))}
     catch{status.textContent='Valet gäller bara den här gången.'}
   };
 }
 $('#tack').onclick=()=>{janneLookUntil=0;locker.hidden=!locker.hidden;stablePanel();panel.scrollTop=0};
 $('#lead').onclick=()=>{
   stable.leading=true;state.paused=false;janneLookUntil=0;camHeading=state.heading;
   held={};resetJoystick();
   $('#game').classList.add('walking');$('#walkTools').hidden=false;
   $('#walkIn').hidden=!nearStable();
   panel.classList.add('hidden');$('.controls').classList.remove('hidden');
   $('#place').textContent='Leder '+horseName();
   showHint('Håll uppåt för att gå · styr åt sidorna',3500);
 };
 $('#stopLead').onclick=stopLeading;
 $('#walkIn').onclick=()=>{stopLeading();$('#enterBox').click()};
 $('#enterBox').onclick=()=>{
   if(!nearStable()){switchHorseAtStable();return}
   janneLookUntil=0;locker.hidden=true;
   stable.inside=!stable.inside;
   if(stable.inside){
     stable.heading=state.heading;state.heading=0;
     stable.hay=stable.water=stable.bed=false;
   }else state.heading=stable.heading;
   equine.feet.clear();stablePanel();panel.scrollTop=0;
 };
 for(const [key,text] of [['hay','Höet ligger i krubban.'],['water','Hinken är fylld med vatten.'],['bed','Nu finns det ny halm i boxen.']]){
   $('#'+key).onclick=()=>{stable[key]=true;status.textContent=text};
 }
 const pad=$('#brushPad'),hint=$('#brushHint'),tool=$('#brushPad i');
 let last=null;
 $('#groom').onclick=()=>{
   stable.brush=true;stable.progress=0;janneLookUntil=0;last=null;
   $('#game').classList.add('brushing');pad.hidden=false;
   hint.textContent='Dra borsten över hästens kropp';tool.hidden=true;
 };
 $('#finishBrush').onclick=()=>{
   stable.brush=false;pad.hidden=true;$('#game').classList.remove('brushing');
   status.textContent=stable.progress>=1?horseName()+' är nyryktad.':'';
 };
 pad.onpointerdown=e=>{
   if(e.target!==pad)return;
   pad.setPointerCapture(e.pointerId);last=null;brush(e);
 };
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))brush(e)};
 function brush(e){
   const {eye,target}=stable,forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
   const f=canvas.clientHeight/(2*Math.tan((canvas.clientWidth<canvas.clientHeight?70:60)*PI/360));
   const x=e.clientX,y=e.clientY;
   tool.hidden=false;tool.style.left=x+'px';tool.style.top=y+'px';
   const h=state.heading,scale=currentHorse().scale;
   const hit=[[-.65,1.31],[0,1.25],[.52,1.32],[.85,1.66]].some(([u,v])=>{
     const p=sub([state.x+sin(h)*u*scale,ridingSurface(state.x,state.z)+v*scale,state.z+cos(h)*u*scale],eye);
     const k=f/dot(p,forward);
     return Math.hypot(x-canvas.clientWidth/2-dot(p,right)*k,y-canvas.clientHeight/2+dot(p,up)*k)<.36*scale*k;
   });
   if(!hit){last=null;return}
   if(last)stable.progress=Math.min(1,stable.progress+Math.min(55,Math.hypot(x-last.x,y-last.y))/(f*.95));
   last={x,y};
   stable.polish[horseKey]=Math.max(stable.polish[horseKey]||0,stable.progress);
   hint.textContent=stable.progress>=1?horseName()+' glänser i pälsen!':'Rykta · '+Math.floor(stable.progress*100)+' %';
 }
}

function stallMesh(){
 const base=ridingSurface(state.x,state.z);
 transform=p=>[state.x+p[0],base+p[1],state.z+p[2]];
 const oak=rgba(139,84,48),beam=rgba(75,46,33),iron=rgba(49,62,58),straw=rgba(215,170,82);
 box(0,-.17,0,20,.16,22,stable.bed?straw:rgba(153,115,75));
 for(let i=0;i<5;i++){
   ell(.04,.001+i*.002,0,.68-i*.07,.003,1.56-i*.09,col(stable.bed?straw:rgba(153,115,75),.91-i*.065),0,20,4);
 }
 box(0,4,0,20,.2,22,beam);
 for(let i=-22;i<=22;i++){
   const z=i*.25;
   box(2.35,0,z,.16,4,.248,col(oak,1+.12*sin(34*i)));
   box(2.24,1.52,z,.05,2.4,.248,rgba(219,192,151));
 }
 for(const s of [-1,1]){
   box(-2,0,s*5.5,12,4,.18,oak);
   for(let j=0;j<7;j++)box(.3,j*.18,s*2.35,3.8,.174,.1,col(oak,.95+.09*cos(j)));
   for(let i=0;i<20;i++)box(-1.6+i*.2,1.25,s*2.35,.034,1.21,.034,iron);
   for(const y of [1.22,2.45])box(.3,y,s*2.35,4,.08,.14,iron);
 }
 for(const z of [-4,-2.35,-1,1,2.35,4]){
   box(2.12,0,z,.22,4,.18,beam);
   box(-2,3.58,z,9,.24,.18,beam);
 }
 for(const y of [.12,1.45,3.35])box(2.16,y,0,.16,.14,11,beam);
 for(const z of [-3.2,0,3.2]){
   box(2.09,1.81,z,.11,1.31,1.44,iron);
   for(const s of [-1,1])for(const y of [1.89,2.48])
     box(2.02,y,z+s*.333,.06,.55,.62,rgba(255,230,167));
 }
 for(let i=0;i<(stable.bed?360:75);i++){
   const x=1.8*sin(i*38),z=2.28*sin(i*27);
   tube([x,.015,z],[x+.12*cos(i),.027,z+.14*sin(i)],.012,.006,col(straw,.85+.3*cos(i)),4);
 }
 box(.44,.12,1.94,.97,.56,.52,iron);
 for(let i=0;i<5;i++)box(.44,.15+i*.104,1.66,1,.088,.05,oak);
 if(stable.hay)for(let i=0;i<14;i++)ell(.43+.33*sin(i),.72,1.94+.14*cos(i*4),.16,.14+.05*cos(i),.12,col(straw,.9+.14*sin(i)),0,6,4);
 tube([-.55,0,1.85],[-.55,.46,1.85],.19,.25,rgba(47,99,94),16);
 ell(-.55,.465,1.85,.233,.014,.233,stable.water?rgba(139,199,210):iron,0,16,4);
 transform=null;
}
function decorateYard(){
 const wood=rgba(114,76,45),metal=rgba(52,68,64),hay=rgba(205,161,80);
 // Pale brick surrounds and roses trained on two trellises by the arched door.
 const base=height(7,6);
 for(const side of [-1,1]){
   for(let j=0;j<12;j++){
     const z=9+side*1.03;
     sceneryBox(2.36,base+j*.176,z,.11,.165,j%2?.28:.34,col(rgba(185,162,136),.98+.06*cos(j*4)));
   }
   const z=9+side*1.56;
   for(const offset of [-.24,0,.24])sceneryBox(2.25,base,z+offset,.045,2.64,.04,wood);
   for(let j=0;j<7;j++)sceneryBox(2.24,base+.24+j*.37,z,.06,.035,.68,wood);
   for(let i=0;i<60;i++){
     const h=i*.046,d=z+.26*sin(i*.27)+.14*cos(3*i)-side*Math.max(0,h-2)*.91;
     const x=2.19+.07*sin(i*7);
     const leaf=col(rgba(67,117,54),1+.23*cos(i*2));
     sceneryFace([[x,base+h,d-.14],[x-.08,base+h-.08,d],[x-.03,base+h+.06,d+.15],[x,base+h+.12,d]],leaf);
     if(i%4===0){
       const rose=i%3?rgba(202,67,86):rgba(255,200,179);
       for(let j=0;j<5;j++){
         const a=j*TAU/5;
         sceneryBox(x-.11,base+h+.05*sin(a),d+.05*cos(a),.045,.066,.066,col(rose,.9+j*.05));
       }
       sceneryBox(x-.14,base+h,d,.04,.05,.05,hay);
     }
   }
 }
 // Folded saddle blankets on the rail, contrast binding and stitched hems.
 for(const [z,color] of [[1.14,rgba(43,92,91)],[2.5,rgba(128,49,60)]]){
   const y=height(1.25,2.2);
   sceneryBox(1.25,y+1.18,z,.29,.04,.95,color);
   for(const x of [1.12,1.38]){
     sceneryBox(x,y+.47,z,.048,.73,.95,color);
     for(const h of [.49,.54])sceneryBox(x,y+h,z,.055,.019,.96,hay);
     for(const edge of [-.46,.46])sceneryBox(x,y+.47,z+edge,.055,.75,.027,hay);
   }
 }
 // Stacked, bound bales under the lean-to, with slatted pallets.
 for(const x of [-5.8,-4.42,-.8,.6]){
   const y=height(x,-8);
   for(let j=0;j<4;j++)sceneryBox(x,y,-8.5+j*.32,1.38,.13,.26,wood);
   for(let i=0;i<(x<0?3:2);i++){
     const a=y+.14+i*.55;
     sceneryBox(x,a,-8,1.31,.53,1.1,col(hay,.94+.06*i));
     for(const d of [-.42,.42])sceneryBox(x+d,a,-8,.034,.55,1.13,metal);
     for(let j=0;j<6;j++)sceneryBox(x+.12*sin(j),a+.06+j*.075,-7.44,.95,.021,.02,col(hay,1.15));
   }
   obstacles.push({x,z:-8,rx:.69,rz:.62});
 }
 // Coach lamps, iron brackets and stone edging along the stable wing.
 for(const z of [-5.3,-1,6.9,11.1,14.6,18.5]){
   const y=height(7,6);
   sceneryBox(2.26,y+2.76,z,.55,.065,.08,metal);
   sceneryBox(2.04,y+2.23,z,.24,.47,.24,rgba(255,206,117));
   for(const h of [2.19,2.68])sceneryBox(2.04,y+h,z,.34,.075,.34,metal);
   for(const s of [-1,1])sceneryBox(1.91,y+2.23,z+s*.12,.028,.48,.03,metal);
 }
 for(let i=0;i<39;i++){
   const z=-7.6+i*.7;
   if(Math.abs(z-9)>1.55)sceneryBox(2.41,height(2.4,z)-.06,z,.24,.28,.69,col(rgba(139,136,125),.95+.13*sin(i)));
 }
 // Lavender, hollyhocks and daisies around the bench and hitching posts.
 for(const [x,z] of [[-9.9,9],[-4.5,9.3],[1.68,5.4],[1.65,12.4],[-13.6,2.3],[-6.8,-5.5]]){
   const y=height(x,z);
   for(let j=0;j<4;j++)sceneryBox(x,y+j*.105,z,.71,.096,.68,wood);
   for(const s of [-1,1])sceneryBox(x+s*.29,y,z-.35,.066,.45,.05,metal);
   for(let i=0;i<22;i++){
     const a=x+.29*sin(i*3),b=z+.27*cos(i*5),h=.23+.17*sin(i*13);
     sceneryBox(a,y+.41,b,.045,h+.15,.05,rgba(82,121,59));
     sceneryBox(a,y+.51+h,b,.089,i%2?.15:.083,.09,[rgba(176,143,199),rgba(215,79,85),rgba(255,237,189)][i%3]);
   }
 }
}
