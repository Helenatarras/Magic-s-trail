/** Build an offline edition with local blob URLs for the audio tracks. */
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../dist');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
// Git may check out text files with CRLF. Normalize only text, leaving
// recordings and portraits byte-for-byte unchanged on every platform.
const lf=text=>text.replace(/\r\n?/g,'\n');
const data=file=>(file.endsWith('.txt')?Buffer.from(lf(read(file))):fs.readFileSync(path.join(root,file))).toString('base64');
const tracks={};
// Only include files referenced by this edition. The sound archive also holds
// alternate takes, source files and older mixes that are not used in the game.
const trackPattern=/(['"])(audio\/[a-zA-Z0-9._/-]+\.(?:mp3|wav|txt))\1/g;
for(const name of ['index.html','game.js']){
  for(const [, ,file] of read(name).matchAll(trackPattern)){
    if(!Object.hasOwn(tracks,file))tracks[file]=data(file);
  }
}
let html=read('index.html').replace(/<link rel="?stylesheet"? href="?(\w+.css)\?v=\d+"?>/g,(_,name)=>'<style>'+read(name)+'</style>')
 .replace(/src="([\w-]+\.webp)"/g,(_,name)=>'src="data:image/webp;base64,'+data(name)+'"')
 .replace(/(src|href)="(audio\/[^"]+)"/g,'data-asset="$2"');
const assets=`
'use strict';
const offlineFiles={};
for(const [file,b64] of Object.entries(${JSON.stringify(tracks)})){
 const type=file.endsWith('.txt')?'text/plain;charset=utf-8':file.endsWith('.mp3')?'audio/mpeg':'audio/wav';
 let bytes;
 if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(b64);
 else{
  const raw=atob(b64);
  bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 }
 offlineFiles[file]=URL.createObjectURL(new Blob([bytes],{type}));
}
for(const el of document.querySelectorAll('[data-asset]'))el[el.tagName==='A'?'href':'src']=offlineFiles[el.dataset.asset];
`;
// Keep script order identical to the web edition, including the sky modules.
let injected=false;
html=html.replace(/<script src="([\w-]+\.js)(?:\?[^"]*)?"><\/script>/g,(_,name)=>{
 const prelude=injected?'':'<script>'+assets+'</script>';
 injected=true;
 const code=read(name).replace(trackPattern,(_,quote,file)=>{
  if(!Object.hasOwn(tracks,file))throw Error('Missing audio '+file);
  return 'offlineFiles['+JSON.stringify(file)+']';
 });
 return prelude+'<script>'+code+'</script>';
});
if(!html.includes('function render(now)')||/<link rel="?stylesheet|<script src=/.test(html))throw Error('Missing embedded game resources');
fs.writeFileSync(process.argv[2]||'Magics-Trail.html',lf(html));
