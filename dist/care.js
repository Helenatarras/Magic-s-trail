'use strict';
// An optional quiet moment at the stable. No score, timers or save fields.
(()=>{
 const game=$('#game'),panel=$('#carePanel'),pad=$('#careStroke');
 const open=$('#careOpen'),close=$('#careClose'),message=$('#careMessage');
 let pointer=null,lastTouch=0,lastBreath=-Infinity;
 function breathe(){
   if(!soundOn||performance.now()-lastBreath<7000||document.hidden)return;
   if(audioMode!=='layered'||audio?.state!=='running'||!soundBuffers.horse2)return;
   lastBreath=performance.now();
   const source=audio.createBufferSource(),gain=soundGain(.29*hoofVolume);
   source.buffer=soundBuffers.horse2;source.connect(gain);source.start();
   source.onended=()=>{source.disconnect();gain.disconnect()};
 }
 function stroke(event){
   if(!careView||document.hidden)return;
   if(event){
     const {eye,target}=careView;
     if(!eye)return;
     const rectangle=canvas.getBoundingClientRect();
     const forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
     const {width:w,height:h}=rectangle;
     const focal=h/(2*Math.tan((w<h?70:60)*PI/360));
     let touching=false;
     // Hit-test in screen space against the horse's actual posed joints.
     for(const [joint,radius] of [['poll',.22],['neck',.31],['nose',.22],['withers',.35]]){
       const bone=equine.bones.get(joint);
       if(!bone)continue;
       const v=sub(bone.position,eye),depth=dot(v,forward);
       if(depth<.05)continue;
       const x=rectangle.left+w/2+dot(v,right)*focal/depth;
       const y=rectangle.top+h/2-dot(v,up)*focal/depth;
       if(Math.hypot(event.clientX-x,event.clientY-y)<radius*focal/depth+12){touching=true;break}
     }
     if(!touching)return;
   }
   const now=performance.now();
   if(now-lastTouch>2400||!careView.touched){
     message.textContent=horseName()+({maggie:' sänker huvudet hos dig.',mirre:' sluter ögonen en stund.',qimra:' vänder öronen mot dig.'})[horseKey];
     breathe();
   }
   lastTouch=now;careView.touched=true;
 }
 function camera(now,dt){
   const scale=currentHorse().scale,h=state.heading;
   const dx=sin(h),dz=cos(h);
   const reach=1.07*currentHorse().length*scale;
   const target=[state.x+dx*reach,ridingSurface(state.x,state.z)+1.78*scale,state.z+dz*reach];
   const vertical=canvas.clientWidth<canvas.clientHeight;
   const distance=scale*(vertical?Math.max(1.46,canvas.clientHeight/canvas.clientWidth*.71):1.47);
   const choices=[1,-1].map(side=>{
     const u=(dx*.67+side*dz*.742)*distance,v=(dz*.67-side*dx*.742)*distance;
     return {u,v,room:clearCameraArm(target[0],target[2],u,v)};
   });
   let best=choices[0].room>=choices[1].room?choices[0]:choices[1];
   // Near a wall, move around the shoulder before lifting above the poll.
   if(best.room<.96){
     for(const side of [-1,1]){
       const u=(dx*.25+side*dz*.968)*distance,v=(dz*.25-side*dx*.968)*distance;
       const room=clearCameraArm(target[0],target[2],u,v);
       if(room>best.room)best={u,v,room};
     }
   }
   const eye=[target[0]+best.u*best.room,target[1]+.09+distance*Math.sqrt(1-best.room*best.room),target[2]+best.v*best.room];
   careView.eye=eye;careView.target=target;
   const wanted=careView.touched&&now-lastTouch<1400?1:0;
   careView.relax=mix(careView.relax,wanted,1-Math.exp(-dt*(wanted?4:1.55)));
   if(!wanted&&careView.touched&&now-lastTouch>3500){
     careView.touched=false;message.textContent='En stund med '+horseName();
   }
   return {eye,target};
 }
 open.onclick=()=>{
   if(!state.dismounted||!state.paused||careView)return;
   janneLookUntil=0;
   careView={camera,relax:0,touched:false};
   game.classList.add('caring');panel.hidden=false;
   message.textContent='Stryk '+horseName()+' över halsen';
   pad.setAttribute('aria-label','Klappa '+horseName());
   pad.focus({preventScroll:true});
 };
 close.onclick=()=>{
   pointer=null;careView=null;panel.hidden=true;camX=null;
   game.classList.remove('caring');open.focus({preventScroll:true});
 };
 pad.onpointerdown=e=>{
   if(pointer!==null)return;
   pointer=e.pointerId;pad.setPointerCapture(pointer);stroke(e);
 };
 pad.onpointermove=e=>{if(pointer===e.pointerId)stroke(e)};
 pad.onlostpointercapture=()=>{pointer=null};
 pad.onclick=e=>{if(!e.detail)stroke()};
 window.addEventListener('keydown',e=>{
   if(!careView)return;
   e.stopImmediatePropagation();
   if(e.key==='Escape'){e.preventDefault();close.click()}
   if(e.key==='Tab'){e.preventDefault();(document.activeElement===close?pad:close).focus()}
 },true);
})();
