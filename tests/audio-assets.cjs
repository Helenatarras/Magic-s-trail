const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'../dist'),game=fs.readFileSync(path.join(root,'game.js'),'utf8');
const files=[...game.slice(game.indexOf('const soundFiles='),game.indexOf('const gaitTracks=')).matchAll(/'(audio\/[^']+)'/g)].map(m=>m[1]);files.push('audio/tyst.wav');
for(const file of files){
 const result=spawnSync('ffmpeg',['-hide_banner','-i',path.join(root,file),'-af','volumedetect','-f','null','-'],{encoding:'utf8'});
 const mean=result.stderr?.match(/mean_volume: (-?[0-9.]+) dB/),peak=result.stderr?.match(/max_volume: (-?[0-9.]+) dB/);
 if(result.status!==0||!mean||!peak||(!file.endsWith('tyst.wav')&&Number(peak[1])<-45))throw Error(file+' could not be decoded or is silent');
 console.log(file+' mean '+mean[1]+' dB, peak '+peak[1]+' dB');
}
console.log('Passed '+files.length+' assets, including intentional silence');
