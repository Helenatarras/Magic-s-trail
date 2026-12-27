'use strict';
// The title menu handles imports. A failed in-game save can also export the
// current ride directly from memory, without reading or overwriting a slot.
let offerRideFile;
(()=>{
 const panel=$('#backupPanel'),file=$('#backupFile'),review=$('#backupReview');
 const status=$('#backupStatus'),apply=$('#backupApply');
 const prefsKey='mt-prefs-v1',format='magics-trail-1';
 const slots=[['free',FREE_KEY,'Fri ridning'],['adventure',ADVENTURE_KEY,'Äventyr']];
 let incoming=null,previous=null;
 function requireValid(ok){if(!ok)throw Error('Invalid ride file')}
 function count(n,max=1e7){
   requireValid(Number.isSafeInteger(n)&&n>=0&&n<=max);
   return n;
 }
 function journal(source){
   const visited=[...new Set(source.visited.filter(name=>places.some(p=>p[2]===name)))];
   const firstVisit={};
   for(const name of visited){
     const key=source.firstVisit?.[name];
     if(typeof key==='string'&&Object.hasOwn(HORSES,key))firstVisit[name]=key;
   }
   return {visited,firstVisit,rounds:count(source.rounds??0),best:count(source.best??0),
     first:source.first===true,triple:source.triple===true,all:source.all===true};
 }
 function ride(r,free){
   if(r===null)return null;
   requireValid(typeof r.horse==='string'&&Object.hasOwn(HORSES,r.horse));
   requireValid([r.x,r.z,r.heading].every(Number.isFinite)&&Math.max(Math.abs(r.x),Math.abs(r.z))<=LIMIT&&Math.abs(r.heading)<1e8);
   requireValid(Array.isArray(r.done)&&r.done.length<=course.length&&new Set(r.done).size===r.done.length&&r.done.every(id=>course.some(o=>o.id===id)));
   const done=free?[]:r.done;
   requireValid(Number.isFinite(r.elapsed??0)&&(r.elapsed??0)>=0&&(r.elapsed??0)<1e8);
   return {x:r.x,z:r.z,heading:r.heading,horse:r.horse,first:r.first!==false,profile:r.profile===true,
     guideOn:r.guideOn===true,dismounted:r.dismounted===true,finished:!free&&r.finished===true&&done.length===course.length,
     excursionGoal:free&&typeof r.excursionGoal==='string'&&excursionPoint(r.excursionGoal)?r.excursionGoal:'',
     done,elapsed:free?0:r.elapsed??0,bonus:free?0:count(r.bonus??0,5000),
     chain:free?0:count(r.chain??0,done.length),accurate:free?0:count(r.accurate??0,done.length)};
 }
 function local(){
   return {format,free:ride(readRide(FREE_KEY),true),adventure:ride(readRide(ADVENTURE_KEY),false),journal:journal(ridePrefs)};
 }
 function describe(data){
   return slots.map(([key,,label])=>label+' · '+(data[key]?rideSummary(data[key],key==='free'):'Ingen sparad tur'))
     .concat('Utflyktsboken · '+data.journal.visited.length+' av 8 platser').join('\n');
 }
 function clear(){
   incoming=null;previous=null;file.value='';review.hidden=true;status.textContent='';
 }
 $('#openBackup').onclick=()=>{
   if(state.started)return;
   clear();
   try{
     const data=local();
     $('#backupCurrent').textContent=describe(data);
     $('#backupExport').disabled=!data.free&&!data.adventure&&!data.journal.visited.length&&!data.journal.rounds;
   }catch{
     $('#backupExport').disabled=true;
     $('#backupCurrent').textContent='Det gick inte att läsa alla sparade uppgifter.';
   }
   panel.showModal();
 };
 $('#backupClose').onclick=()=>panel.close();
 panel.onclose=clear;
 function download(data){
   const link=document.createElement('a');
   const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
   link.href=url;link.download='Magics-Trail-'+new Date().toISOString().slice(0,10)+'.json';
   link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 offerRideFile=where=>{
   const get=document.createElement('button'),exit=document.createElement('button');
   const note=document.createElement('span');
   get.type=exit.type='button';
   get.className=exit.className='pause-action';
   get.textContent='Hämta den här turen som fil';
   exit.textContent='Till start utan att spara';
   note.textContent=(saveIssue||'Utflyktsboken kunde inte sparas.')+' Du kan fortsätta rida eller hämta en kopia.';
   where.replaceChildren(note,get,exit);
   get.onclick=()=>{
     if(!state.started||jumpPlan||jumpTime>=0||state.air>.05)return;
     try{
       const data={format,free:null,adventure:null,journal:journal(ridePrefs)};
       data[freeRide?'free':'adventure']=ride(currentRide(),freeRide);
       download(data);
       note.textContent='Kontrollera att filen har hämtats. Läs in den under Sparade turer på startskärmen.';
     }catch{note.textContent='Kunde inte skapa en fil. Fortsätt rida och försök spara igen.'}
   };
   exit.onclick=()=>{
     if(!confirm('Lämna turen utan att spara på enheten? Ändringar som saknar en filkopia kan gå förlorade.'))return;
     state.started=false;location.reload();
   };
   get.focus();
   where.scrollIntoView({block:'nearest'});
 };
 $('#backupExport').onclick=()=>{
   try{
     download(local());
     status.textContent='Kopian är klar för hämtning.';
   }catch{status.textContent='Det gick inte att skapa kopian.'}
 };
 $('#backupChoose').onclick=()=>{clear();file.click()};
 function snapshot(){
   return [FREE_KEY,ADVENTURE_KEY,prefsKey].map(key=>localStorage.getItem(key));
 }
 file.onchange=async()=>{
   const source=file.files[0];
   if(!source)return;
   review.hidden=true;incoming=null;
   try{
     requireValid(source.size>0&&source.size<65536);
     const raw=JSON.parse(await source.text());
     if(!panel.open||file.files[0]!==source)return;
     requireValid(raw.format===format&&Array.isArray(raw.journal.visited)&&raw.journal.visited.length<=places.length);
     const data={free:ride(raw.free,true),adventure:ride(raw.adventure,false),journal:journal(raw.journal)};
     requireValid(data.journal.visited.length===raw.journal.visited.length);
     requireValid(data.free||data.adventure||data.journal.rounds||data.journal.visited.length);
     previous=snapshot();
     const changes=slots.filter(([key])=>data[key]).map(([key,id,label])=>{
       const existing=readRide(id);
       return label+' · '+rideSummary(data[key],key==='free')+(existing?'\nErsätter '+rideSummary(existing,key==='free'):'');
     });
     changes.push('Märken och upptäckter slås ihop. Andra turer behålls.');
     $('#backupPlan').textContent=changes.join('\n\n');
     apply.textContent=slots.some(([k,id])=>data[k]&&readRide(id))?'Ersätt visade turer':'Läs in kopian';
     incoming=data;review.hidden=false;status.textContent='';apply.focus();
   }catch{
     status.textContent='Kunde inte läsa sparfilen. Kontrollera att det är en kopia från Magic’s Trail och att lagring är tillåten.';
   }
 };
 apply.onclick=()=>{
   if(!incoming||state.started)return;
   const writes=[];
   try{
     if(snapshot().some((s,i)=>s!==previous[i])){
       clear();status.textContent='En tur har ändrats. Öppna spelet igen innan du läser in en kopia.';return;
     }
     const j=incoming.journal,here=journal(ridePrefs);
     const prefs={...ridePrefs,visited:[...new Set([...here.visited,...j.visited])],
       firstVisit:{...j.firstVisit,...here.firstVisit},rounds:Math.max(here.rounds,j.rounds),best:Math.max(here.best,j.best),
       first:here.first||j.first,triple:here.triple||j.triple,all:here.all||j.all};
     const save=(key,value,i)=>{
       localStorage.setItem(key,JSON.stringify(value));writes.push([key,previous[i]]);
     };
     slots.forEach(([key,id],i)=>{if(incoming[key])save(id,incoming[key],i)});
     save(prefsKey,prefs,2);
   }catch{
     let restored=true;
     for(const [key,value] of writes.reverse()){
       try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}catch{restored=false}
     }
     status.textContent=restored?'Kunde inte spara. Dina tidigare turer finns kvar.':'Lagringen avbröts. Kontrollera turerna innan du rider.';
     return;
   }
   location.reload();
 };
})();
