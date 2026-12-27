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
 const bytes=Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0));
 offlineFiles[file]=URL.createObjectURL(new Blob([bytes],{type}));
}
for(const el of document.querySelectorAll('[data-asset]'))el[el.tagName==='A'?'href':'src']=offlineFiles[el.dataset.asset];
`;
const game=read('game.js').replace("nativePlayer.src='audio/mixed/'+key+'.mp3'","nativePlayer.src=offlineFiles['audio/mixed/'+key+'.mp3']").replace('fetch(url)','fetch(offlineFiles[url])');
html=html.replace(/<script src="meadow.js.*?<\/script><script src="game.js.*?<\/script>/,()=>'<script>'+assets+'</script><script>'+read('meadow.js')+'\n'+read('terrain.js')+'\n'+read('rig.js')+'\n'+read('forest.js')+'\n'+read('night.js')+'\n'+read('sky.js')+'</script><script>'+game+'</script>');
if(!html.includes('function render(now)')||/<link rel="?stylesheet|<script src=/.test(html))throw Error('Missing embedded game resources');
fs.writeFileSync(process.argv[2]||'Magics-Trail.html',html);
