/** Build an offline edition with local blob URLs for the audio tracks. */
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../dist');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const data=file=>fs.readFileSync(path.join(root,file)).toString('base64');
const tracks={};
for(const name of fs.readdirSync(path.join(root,'audio'),{recursive:true})){
  const key='audio/'+name.replaceAll('\\','/');
  if(/\.(mp3|wav|txt)$/.test(key))tracks[key]=data(key);
}
let html=read('index.html').replace(/<link rel="?stylesheet"? href="?(\w+.css)\?v=\d+"?>/g,(_,name)=>'<style>'+read(name)+'</style>')
 .replace(/src="([\w-]+\.webp)"/g,(_,name)=>'src="data:image/webp;base64,'+data(name)+'"')
 .replace(/(src|href)="(audio\/[^"]+)"/g,'data-asset="$2"');
const assets=`
'use strict';
const offlineFiles={};
for(const [file,b64] of Object.entries(${JSON.stringify(tracks)})){
 const type=file.endsWith('.txt')?'text/plain;charset=utf-8':file.endsWith('.mp3')?'audio/mpeg':'audio/wav';
 const raw=atob(b64),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 offlineFiles[file]=URL.createObjectURL(new Blob([bytes],{type}));
}
for(const el of document.querySelectorAll('[data-asset]'))el[el.tagName==='A'?'href':'src']=offlineFiles[el.dataset.asset];
`;
// Keep script order identical to the web edition, including new sky modules.
let assetsAdded=false;
html=html.replace(/<script src="([\w-]+\.js)(?:\?v=\d+)?"><\/script>/g,(_,name)=>{
 const code=read(name).replace(/(['"])(audio\/[^'"]+\.(?:mp3|wav))\1/g,(_,quote,file)=>{
  if(!(file in tracks))throw Error('Missing audio '+file);
  return 'offlineFiles['+JSON.stringify(file)+']';
 });
 const prefix=assetsAdded?'':assets;
 assetsAdded=true;
 return '<script>'+prefix+code+'</script>';
});
if(!html.includes('function render(now)')||/<link rel="?stylesheet|<script src=/.test(html))throw Error('Missing embedded game resources');
fs.writeFileSync(process.argv[2]||'Magics-Trail.html',html);
