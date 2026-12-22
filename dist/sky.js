'use strict';
// One shared atmosphere drives the sky, landscape haze and water reflection.
// Time is simulation time: pausing the ride also pauses clouds and weather.
const atmosphere={fog:[.73,.78,.67],light:[1,1,1],top:[.3,.55,.72],horizon:[.84,.88,.79],sun:[0,1,0],night:0,cover:.38,wet:0};
const skyCanvas=document.querySelector('#sky'),skyCtx=skyCanvas.getContext('2d');
// The phase lengths and colour family follow Medvind's day, dusk and blue night.
const skyGrades=[
 [0,[.28,.52,.70],[.77,.84,.79],[1,1,1],.86],
 [180,[.29,.50,.70],[.87,.81,.68],[1,.97,.90],.59],
 [350,[.34,.32,.54],[.98,.62,.40],[1,.79,.66],.035],
 [480,[.14,.18,.38],[.65,.39,.50],[.69,.67,.76],-.30],
 [600,[.027,.049,.12],[.10,.15,.28],[.52,.59,.72],-.55],
 [820,[.035,.06,.15],[.14,.19,.32],[.52,.59,.72],-.48],
 [970,[.20,.23,.43],[.69,.43,.48],[.69,.68,.78],-.19],
 [1080,[.37,.43,.62],[.99,.70,.49],[1,.85,.75],.035],
 [1200,[.28,.52,.70],[.77,.84,.79],[1,1,1],.86]
];
const blend3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function smoothUnit(v){v=clamp(v,0,1);return v*v*(3-2*v)}
function gradeAt(t){let i=0;while(i<skyGrades.length-2&&t>skyGrades[i+1][0])i++;let a=skyGrades[i],b=skyGrades[i+1],u=smoothUnit((t-a[0])/(b[0]-a[0]));return [blend3(a[1],b[1],u),blend3(a[2],b[2],u),blend3(a[3],b[3],u),mix(a[4],b[4],u)]}
function skyHash(i){let x=Math.sin(i*127.1+83.37)*43758.5453;return x-Math.floor(x)}
// Clouds have fixed positions, sizes and distinct families. The whole field
// drifts slowly through the world rather than rotating with the camera.
const cloudBanks=Array.from({length:60},(_,i)=>{
 const ring=Math.floor(i/15),angle=(i%15+.40*skyHash(i*9))*(Math.PI*2)/15;
 const distance=1300+ring*1250+skyHash(i*5+4)*750;
 const radius=(210+distance*.105)*(0.72+skyHash(i*7+1)*.55);
 const lobes=[[-.62,.02,.36,.78],[-.34,-.16,.41,1.08],[.02,-.26,.45,1.28],[.38,-.16,.38,1.02],[.64,.01,.32,.73]].map((v,j)=>[
  v[0]+(skyHash(i*31+j*7)-.5)*.10,v[1]+(skyHash(i*19+j*11)-.5)*.12,
  v[2]*(.83+skyHash(i*23+j*13)*.34),v[3]*(.82+skyHash(i*37+j*3)*.36)
 ]);
 return {x:Math.sin(angle)*distance,z:Math.cos(angle)*distance,y:360+ring*160+skyHash(i*11)*220,r:radius,seed:skyHash(i*3+5),shape:skyHash(i*13+2),lobes};
});
const stars=Array.from({length:125},(_,i)=>({a:skyHash(i*3+77)*(Math.PI*2),e:.12+skyHash(i*7+64)*1.25,b:.35+skyHash(i*11+23)*.65}));
const skyRgb=c=>'rgb('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+')';
function skyDirection(bearing,elevation){let c=cos(elevation);return [sin(bearing)*c,sin(elevation),cos(bearing)*c]}
function skyProject(v,forward,right,up,F,W,H){let d=dot(v,forward);return d>.03?[W*.5+dot(v,right)*F/d,H*.5-dot(v,up)*F/d,d]:null}
function skyGlow(x,y,r,colour,alpha){if(r<1)return;let g=skyCtx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,colour.replace('ALPHA',String(alpha)));g.addColorStop(1,colour.replace('ALPHA','0'));skyCtx.fillStyle=g;skyCtx.fillRect(x-r,y-r,r*2,r*2)}
function paintSky(eye,target,portrait){
 // The sky can be rendered at a lower resolution than the world on retina
 // screens, avoiding extra fill cost on phones while remaining smooth.
 let ratio=Math.min(mobile?.75:1,950/Math.max(1,canvas.width)),W=Math.max(2,Math.round(canvas.width*ratio)),H=Math.max(2,Math.round(canvas.height*ratio));
 if(skyCanvas.width!==W||skyCanvas.height!==H){skyCanvas.width=W;skyCanvas.height=H}
 let day=natureClock%1200,[top,horizon,light,elevation]=gradeAt(day),cloudiness=clamp(atmosphere.cover,0,1),rain=clamp(rainAmount,0,1);
 let night=smoothUnit((-elevation+.04)/.32),twilight=(1-night)*Math.exp(-Math.abs(elevation)*5.5),overcast=clamp((cloudiness-.52)*.65+rain*.34,0,.72);
 top=blend3(top,blend3([.34,.39,.45],[.065,.09,.16],night),overcast);
 horizon=blend3(horizon,blend3([.65,.66,.63],[.15,.18,.26],night),overcast);
 atmosphere.top=top;atmosphere.horizon=horizon;atmosphere.night=night;
 atmosphere.light=blend3(light,blend3([.76,.79,.80],[.43,.49,.59],night),overcast*.60);
 atmosphere.fog=blend3(horizon,blend3([.65,.69,.66],[.12,.17,.27],night),.37);
 let sunAngle=2.15+(day-350)*TAU/1200,sun=skyDirection(sunAngle,elevation),moon=skyDirection(sunAngle+PI,-elevation*.8+.09);
 atmosphere.sun=sun;atmosphere.moon=moon;
 const forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward),F=H/(2*Math.tan(ridingFov(portrait)*PI/360));
 let horizonY=H*.5+F*forward[1]/Math.max(.15,Math.hypot(forward[0],forward[2]));
 let g=skyCtx.createLinearGradient(0,0,0,H);g.addColorStop(0,skyRgb(top));g.addColorStop(clamp(horizonY/H,.25,.83),skyRgb(horizon));g.addColorStop(1,skyRgb(atmosphere.fog));skyCtx.fillStyle=g;skyCtx.fillRect(0,0,W,H);
 let sunP=skyProject(sun,forward,right,up,F,W,H),moonP=skyProject(moon,forward,right,up,F,W,H);
 if(sunP&&sunP[0]>-W&&sunP[0]<2*W){let x=sunP[0],y=sunP[1],visible=(1-smoothUnit((-elevation+.015)/.08))*(1-rain*.8);skyGlow(x,y,H*(.28+twilight*.15),'rgba(255,176,112,ALPHA)',visible*(.10+twilight*.23));skyGlow(x,y,H*.075,'rgba(255,233,174,ALPHA)',visible*.33);if(elevation>-.025){skyCtx.globalAlpha=visible*.94;skyCtx.fillStyle='#fff0c1';skyCtx.beginPath();skyCtx.arc(x,y,Math.max(3,H*.018),0,TAU);skyCtx.fill();skyCtx.globalAlpha=1}}
 if(night>.01){skyCtx.fillStyle='#e6edff';for(const star of stars){let p=skyProject(skyDirection(star.a,star.e),forward,right,up,F,W,H);if(!p||p[0]<0||p[0]>W||p[1]<0||p[1]>horizonY)continue;skyCtx.globalAlpha=night*(1-rain*.85)*star.b*.82;let size=star.b>.86?1.7:1;skyCtx.fillRect(p[0],p[1],size,size)}skyCtx.globalAlpha=1;
  if(moonP&&moon[1]>0){let x=moonP[0],y=moonP[1],alpha=night*(1-rain*.8);skyGlow(x,y,H*.09,'rgba(182,207,255,ALPHA)',alpha*.24);skyCtx.globalAlpha=alpha*.94;skyCtx.fillStyle='#e8eeed';skyCtx.beginPath();skyCtx.arc(x,y,Math.max(3,H*.013),0,TAU);skyCtx.fill();skyCtx.globalAlpha=1}
 }
 // Billowing banks: a shared silhouette and softly shaded lobes provide
 // volume without hard circles or a cloud wall following the rider.
 let visible=[];const windX=natureClock*.32,windZ=-natureClock*.11;
 for(const c of cloudBanks){let wrap=v=>((v+7200)%14400+14400)%14400-7200;let v=[wrap(c.x+windX-eye[0]),c.y-eye[1],wrap(c.z+windZ-eye[2])],p=skyProject(v,forward,right,up,F,W,H);if(!p)continue;let r=F*c.r/p[2],alpha=smoothUnit((cloudiness+.10-c.seed*.90)/.24);if(alpha<.015||r<1||p[0]+r*1.8<0||p[0]-r*1.8>W||p[1]+r<0||p[1]-r>horizonY+H*.08)continue;visible.push({c,p,r,alpha,dist:p[2]})}
 visible.sort((a,b)=>b.dist-a.dist);
 for(const item of visible){let {c,p,r,alpha}=item,x=p[0],y=p[1],h=r*(.22+c.shape*.13),facing=clamp(.5+.5*dot(norm([c.x,0,c.z]),[sun[0],0,sun[2]]),0,1);
  let body=blend3([.86,.89,.87],[.19,.25,.37],night);body=blend3(body,[1,.72,.57],twilight*(.28+.27*facing));body=blend3(body,blend3([.51,.56,.58],[.18,.22,.29],night),overcast*.72);
  let shade=blend3(body,blend3([.43,.49,.55],[.08,.12,.22],night),.46+.12*rain);
  let highlight=blend3(body,blend3([1,.98,.92],[.39,.47,.60],night),.38);
  const lobes=c.lobes;
  skyCtx.save();skyCtx.globalAlpha=alpha*(.76+.18*cloudiness);skyCtx.beginPath();
  for(let j=0;j<lobes.length;j++){let [dx,dy,rx,ry]=lobes[j],cx=x+dx*r,cy=y+dy*h,wr=rx*r,hr=ry*h;skyCtx.moveTo(cx+wr,cy);skyCtx.ellipse(cx,cy,wr,hr,0,0,TAU)}
  let cloudGrad=skyCtx.createLinearGradient(0,y-h*1.7,0,y+h*.95);cloudGrad.addColorStop(0,skyRgb(highlight));cloudGrad.addColorStop(.52,skyRgb(body));cloudGrad.addColorStop(1,skyRgb(shade));skyCtx.fillStyle=cloudGrad;skyCtx.fill();skyCtx.clip();
  for(let j=0;j<lobes.length;j++){let [dx,dy,rx,ry]=lobes[j],cx=x+dx*r,cy=y+dy*h,wr=rx*r,hr=ry*h;let glow=skyCtx.createRadialGradient(cx-wr*.22,cy-hr*.42,0,cx,cy,Math.max(wr,hr)*1.15);glow.addColorStop(0,'rgba(255,244,227,'+(.12+.08*facing)+')');glow.addColorStop(.65,'rgba(255,244,227,0)');glow.addColorStop(1,'rgba(42,54,76,.12)');skyCtx.fillStyle=glow;skyCtx.beginPath();skyCtx.ellipse(cx,cy,wr,hr,0,0,TAU);skyCtx.fill()}
  skyCtx.restore();
 }
}
