'use strict';
// Respect native controls inside the topmost dialog, including radio groups.
(()=>{
 if(!window.MutationObserver)return;
 const game=$('#game'),welcome=$('#welcome'),pause=$('#paused'),finish=$('#finished');
 const panels=[$('#error'),$('#carePanel'),$('#photoTools'),finish,pause,welcome];
 let active=null;
 function sync(){
   const next=panels.find(p=>!p.hidden&&!p.classList.contains('hidden'))||null;
   if(active===next)return;
   const previous=active;active=next;
   for(const node of game.children){
     if(node.tagName==='CANVAS'||node.tagName==='AUDIO')continue;
     node.inert=!!active&&node!==active;
   }
   if(active===welcome)return;
   if(active&&active.contains(document.activeElement))return;
   if(active===pause)(previous===$('#photoTools')?$('#openPhoto'):$('#resume')).focus({preventScroll:true});
   else if(active===finish)$('#finishDismount').focus({preventScroll:true});
   else if(active===$('#error'))$('#reload').focus();
   else if(active===$('#carePanel'))$('#careStroke').focus({preventScroll:true});
   else if(active===$('#photoTools'))$('#shutter').focus({preventScroll:true});
   else if(previous===$('#carePanel'))$('#careOpen').focus({preventScroll:true});
   else if(state.dismounted)$('#stableHorse').focus({preventScroll:true});
   else if(state.started)$('#joystick').focus({preventScroll:true});
 }
 const changes=new MutationObserver(sync);
 for(const panel of panels)changes.observe(panel,{attributes:true,attributeFilter:['class','hidden']});
 sync();
 window.addEventListener('keydown',e=>{
   if(!active||e.key!=='Tab'||$('#backupPanel').open)return;
   const items=[...active.querySelectorAll('button,input,select,summary,a[href]')].filter(el=>
     !el.disabled&&el.tabIndex>=0&&el.getClientRects().length&&
     !el.matches('details:not([open]) > :not(summary),details:not([open]) > :not(summary) *')&&
     (el.type!=='radio'||el.checked)&&getComputedStyle(el).visibility==='visible');
   if(!items.length)return;
   const index=items.indexOf(document.activeElement);
   if(index===-1||index===(e.shiftKey?0:items.length-1)){
     e.preventDefault();
     const order=e.shiftKey?items.reverse():items;
     for(const target of order){
       target.focus();
       if(document.activeElement===target)break;
     }
   }
 },true);
})();
