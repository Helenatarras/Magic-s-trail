'use strict';
// Use the last rendered frame before the WebGL drawing buffer is released.
// The riding camera, storage and simulation remain untouched throughout.
(()=>{
 const game=$('#game'),panel=$('#photoTools'),open=$('#openPhoto');
 const preview=$('#photoPreview'),image=new Image(),save=$('#photoSave');
 image.id='photoImage';
 const help=$('#photoHelp'),instructions='Dra för att vrida kameran';
 let drag=null,url='';
 function discard(){
   if(url)URL.revokeObjectURL(url);
   url='';image.remove();image.removeAttribute('src');save.removeAttribute('href');
   preview.hidden=true;
 }
 function close(){
   discard();drag=null;photoMode=null;
   panel.hidden=true;game.classList.remove('photographing');
   open.focus({preventScroll:true});
 }
 open.onclick=()=>{
   if(!state.paused||photoMode)return;
   stopSoundPreview();
   photoMode={heading:state.heading+(state.profile?PI/2-.13:.56),tilt:.19,zoom:1,capture:null};
   panel.hidden=false;game.classList.add('photographing');
   help.textContent=instructions;
   $('#shutter').focus({preventScroll:true});
 };
 $('#photoBack').onclick=close;
 $('#photoAgain').onclick=()=>{discard();$('#shutter').focus()};
 function zoom(factor){photoMode.zoom=clamp(photoMode.zoom*factor,.38,1.95)}
 $('#photoNear').onclick=()=>zoom(.88);
 $('#photoFar').onclick=()=>zoom(1/.88);
 const pad=$('#photoDrag');
 pad.onpointerdown=e=>{
   if(drag||!photoMode)return;
   pad.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,h:photoMode.heading,t:photoMode.tilt};
 };
 pad.onpointermove=e=>{
   if(!photoMode||drag?.id!==e.pointerId)return;
   photoMode.heading=drag.h+(e.clientX-drag.x)*TAU/pad.clientWidth;
   photoMode.tilt=clamp(drag.t+(e.clientY-drag.y)*1.5/pad.clientHeight,.035,1.24);
 };
 pad.onlostpointercapture=()=>{drag=null};
 window.addEventListener('keydown',e=>{
   if(!photoMode||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.key==='Escape'){
     e.preventDefault();e.stopImmediatePropagation();
     if(!preview.hidden)$('#photoAgain').click();else close();
     return;
   }
   if(!preview.hidden)return;
   if(e.key==='ArrowLeft')photoMode.heading-=.09;
   else if(e.key==='ArrowRight')photoMode.heading+=.09;
   else if(e.key==='ArrowUp')photoMode.tilt=Math.min(1.24,photoMode.tilt+.05);
   else if(e.key==='ArrowDown')photoMode.tilt=Math.max(.035,photoMode.tilt-.05);
   else if(e.key==='+')zoom(.88);
   else if(e.key==='-')zoom(1/.88);
   else return;
   e.preventDefault();e.stopImmediatePropagation();
 },true);
 $('#shutter').onclick=()=>{
   const session=photoMode;
   if(!session||session.capture||session.busy)return;
   session.capture=()=>{
     session.capture=null;session.busy=true;
     const out=document.createElement('canvas');
     out.width=canvas.width;out.height=canvas.height;
     const ctx=out.getContext('2d');
     function failed(){
       session.busy=false;
       help.textContent='Bilden kunde inte sparas. Försök igen.';
     }
     try{
       ctx.drawImage($('#sky'),0,0,out.width,out.height);
       ctx.drawImage(canvas,0,0);
       if(rainAmount>.001){
         ctx.globalAlpha=rainAmount;
         ctx.drawImage($('#rainEffect'),0,0,out.width,out.height);
       }
       out.toBlob(blob=>{
         if(session!==photoMode)return;
         if(!blob){failed();return}
         session.busy=false;
         discard();url=URL.createObjectURL(blob);
         image.src=save.href=url;
         preview.prepend(image);
         save.download='Toarp-'+horseName()+'-'+Date.now()+'.jpg';
         image.alt=horseName()+' i Toarp';
         preview.hidden=false;save.focus();
       },'image/jpeg',.95);
     }catch(_){failed()}
   };
 };
})();
