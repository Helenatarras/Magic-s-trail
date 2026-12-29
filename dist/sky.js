'use strict';
// One shared atmosphere drives the sky, landscape haze and water reflection.
// Time is simulation time: pausing the ride also pauses clouds and weather.
const atmosphere={fog:[.73,.78,.67],light:[1,1,1],top:[.3,.55,.72],horizon:[.84,.88,.79],sun:[0,1,0],night:0,cover:.38,wet:0};
const skyCanvas=document.querySelector('#sky'),skyCtx=skyCanvas.getContext('2d');
// Medvind apps/web/sky.ts, mapped to the existing 20-minute riding day.
// Zenith, middle, horizon, deep and shallow water, sunlight, cloud base, body, rim.
const skyGrades=[
 [0,0x343568,0xbd6b86,0xff9556,0x0b2548,0x64527a,0xff9254,0x563e6c,0xec6b70,0xffb360],
 [2.4,0x485698,0xf08b7b,0xffcc79,0x093858,0x397d91,0xffbf69,0x875583,0xff9776,0xffda92],
 [6,0x326ea5,0x89b6ce,0xffdaa4,0x0a4b64,0x479fac,0xffda92,0x7584ad,0xffd0ae,0xffe6ac],
 [14,0x356ca0,0x8db5cb,0xffebcc,0x0d435b,0x4d899b,0xffe3ab,0x718cb0,0xffe6ca,0xffedc2],
 [22,0x346799,0x9ca8c6,0xffcf9a,0x064c68,0x509eab,0xffcd85,0x7d729d,0xffbd9c,0xffd796],
 [29,0x5479a8,0xb19fb6,0xffc49c,0x233d60,0x536e8a,0xffc778,0x796685,0xffc6a9,0xffe6ac],
 [32,0x65508f,0xe0726f,0xff9a4a,0x262a50,0x4d4668,0xff8f3e,0x5e4168,0xf5756a,0xffc26e],
 [35,0x171e53,0x62559a,0xed8793,0x091e44,0x474884,0xffad86,0x372d67,0xb7618d,0xffa477],
 [37.6,0x091338,0x293979,0x8c6390,0x06132e,0x253867,0xd58788,0x1b2451,0x654982,0xf58277],
 [40,0x01030e,0x030916,0x0b1830,0x01050d,0x071325,0x7890b2,0x060c1c,0x10203c,0x263954],
 [47,0x03081e,0x102452,0x5c527c,0x03122a,0x1c3455,0xa295bb,0x111d42,0x423a68,0x75527c],
];
skyGrades.push([48,...skyGrades[0].slice(1)]);
const skyPalette=skyGrades.map(row=>row.slice(1).map(n=>[n>>16,(n>>8)&255,n&255].map(v=>v/255)));
const blend3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function smoothUnit(v){v=clamp(v,0,1);return v*v*(3-2*v)}
function gradeAt(t){
 const phases=[[0,14,.86],[180,22,.59],[300,29,.19],[350,32,.035],[410,35,-.12],[480,37.6,-.30],[620,40,-.55],[820,42,-.48],[970,47,-.19],[1080,48,.035],[1130,50.4,.36],[1170,54,.71],[1200,62,.86]];
 let i=0;while(i<phases.length-2&&t>phases[i+1][0])i++;
 const a=phases[i],b=phases[i+1],u=(t-a[0])/(b[0]-a[0]),hour=mix(a[1],b[1],u)%48;
 let j=0;while(hour>skyGrades[j+1][0])j++;
 const f=smoothUnit((hour-skyGrades[j][0])/(skyGrades[j+1][0]-skyGrades[j][0]));
 return [...skyPalette[j].map((c,k)=>blend3(c,skyPalette[j+1][k],f)),mix(a[2],b[2],u),hour];
}
function skyHash(i){let x=Math.sin(i*127.1+83.37)*43758.5453;return x-Math.floor(x)}
// Clouds have fixed positions, sizes and distinct families. The whole field
// drifts slowly through the world rather than rotating with the camera.
const cloudBanks=Array.from({length:60},(_,i)=>{
 const ring=Math.floor(i/15),angle=(i%15+.40*skyHash(i*9))*(Math.PI*2)/15;
 const distance=1300+ring*1250+skyHash(i*5+4)*750;
 const radius=(210+distance*.105)*(0.72+skyHash(i*7+1)*.55);
 return {x:Math.sin(angle)*distance,z:Math.cos(angle)*distance,y:360+ring*160+skyHash(i*11)*220,r:radius,seed:skyHash(i*3+5),shape:skyHash(i*13+2)};
});

// Map Medvind's east/up/south vectors to the riding map's west/up/north.
const rideAxes=([x,y,z])=>[-x,y,-z];
let starList,galaxyBytes,moonPixels,bandCanvas,discCanvas,discKey;
function readSkyArt(){
 if(starList)return;
 const data=atob(nightSky.stars),word=i=>data.charCodeAt(i)+256*data.charCodeAt(i+1);
 starList=[];
 for(let i=0;i<data.length;i+=6){
  const ra=word(i)*TAU/65535,dec=(word(i+2)/65535-.5)*PI;
  const mag=data.charCodeAt(i+4)/25-2,colour=data.charCodeAt(i+5)/80-.5;
  const tint=colour>.96?'#ffdab2':colour>.38?'#fff5dc':'#c6e2ff';
  starList.push([cos(dec)*cos(ra),cos(dec)*sin(ra),sin(dec),mag,tint]);
 }
 const bytes=raw=>Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
 galaxyBytes=bytes(nightSky.galaxy);moonPixels=bytes(nightSky.moonMap);
 bandCanvas=document.createElement('canvas');
 discCanvas=document.createElement('canvas');discCanvas.width=discCanvas.height=80;
}
function equatorial(dir,m){
 const [x,y,z]=rideAxes(dir);
 return [x*m[0]+y*m[3]+z*m[6],x*m[1]+y*m[4]+z*m[7],x*m[2]+y*m[5]+z*m[8]];
}
function galactic(dir){
 const [x,y,z]=dir;
 return [-.054876*x-.873437*y-.483835*z,.494109*x-.444830*y+.746982*z,-.867666*x-.198076*y+.455984*z];
}
function paintGalaxy(frame,night,rain,moonlight){
 const {W,H,F,horizon,forward,right,up,m}=frame;
 const visibility=smoothUnit((night-.46)/.54)*(1-rain)*(1-.53*moonlight);
 if(visibility<.01)return;
 const w=mobile?96:144,h=Math.ceil(clamp(horizon,0,H)*w/W);
 if(h<1)return;
 if(bandCanvas.width!==w||bandCanvas.height!==h){bandCanvas.width=w;bandCanvas.height=h}
 const g=bandCanvas.getContext('2d'),img=g.createImageData(w,h);
 const a=galactic(equatorial(forward,m)),b=galactic(equatorial(right,m)),c=galactic(equatorial(up,m));
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=((i+.5)*W/w-W*.5)/F,v=(H*.5-(j+.5)*W/w)/F;
  const z=(a[2]+b[2]*u+c[2]*v)/Math.sqrt(1+u*u+v*v);
  if(Math.abs(z)>.64)continue;
  const lon=Math.atan2(a[1]+b[1]*u+c[1]*v,a[0]+b[0]*u+c[0]*v)/TAU;
  const x=Math.floor(((lon+1)%1)*320),y=Math.floor((.5+Math.asin(z)*2.25/PI)*72);
  const k=2*(x+y*320),warm=galaxyBytes[k+1]/255;
  const level=(galaxyBytes[k]/255)**2*visibility*smoothUnit((h-j)*W/w/F*4);
  const n=4*(i+j*w);
  img.data[n]=level*(66+44*warm);img.data[n+1]=level*85;
  img.data[n+2]=level*(124-60*warm);img.data[n+3]=255;
 }
 g.putImageData(img,0,0);
 skyCtx.save();skyCtx.globalCompositeOperation='lighter';
 skyCtx.drawImage(bandCanvas,0,0,W,h*W/w);skyCtx.restore();
}
function moonDisc(s,right,up){
 const sun=rideAxes(s.toSun),moon=rideAxes(s.moon);
 const xAxis=norm(cross(moon,[0,1,0])),yAxis=cross(xAxis,moon);
 const sx=dot(sun,xAxis),sy=dot(sun,yAxis),sz=-dot(sun,moon);
 const key=[sx,sy,sz].map(v=>Math.round(v*100)).join('/');
 if(discKey!==key){
  const g=discCanvas.getContext('2d'),img=g.createImageData(80,80);
  for(let j=0;j<80;j++)for(let i=0;i<80;i++){
   const x=(i+.5)/40-1,y=1-(j+.5)/40,r=x*x+y*y;
   if(r>1)continue;
   const shade=x*sx+y*sy+Math.sqrt(1-r)*sz;
   const light=smoothUnit((shade+.015)*17);
   const albedo=moonPixels[i+(79-j)*80],value=light*(albedo*.87+61),n=(i+80*j)*4;
   img.data[n]=value+13;img.data[n+1]=value+23;img.data[n+2]=value*.92+47;img.data[n+3]=255;
  }
  g.putImageData(img,0,0);discKey=key;
 }
 return Math.atan2(-dot(xAxis,up),dot(xAxis,right));
}
function firmament(s,frame,night,rain,moonP){
 const {W,H,F,horizon,forward,right,up,m}=frame;
 readSkyArt();
 paintGalaxy(frame,night,rain,atmosphere.moonlight);
 const intensity=night*(1-.98*rain);
 const a=equatorial(forward,m),b=equatorial(right,m),c=equatorial(up,m);
 function star(d,x,y,mag,tint){
  if(d<.05)return;
  const u=W*.5+x*F/d,v=H*.5-y*F/d;
  if(u<0||u>W||v<0||v>horizon)return;
  const radius=mag<1.6?1.8:mag<3.4?1.25:.95;
  const strength=intensity*clamp(1.32-.192*mag,.17,1)*smoothUnit((horizon-v)/(.11*F));
  skyCtx.globalAlpha=strength;skyCtx.fillStyle=tint;
  skyCtx.fillRect(u-radius*.5,v-radius*.5,radius,radius);
  if(mag<1.25){
   skyCtx.globalAlpha=strength*.27;
   skyCtx.fillRect(u-2.7,v-.4,5.4,.8);skyCtx.fillRect(u-.4,v-2.7,.8,5.4);
  }
 }
 for(const [x,y,z,mag,tint] of starList){
  const d=x*a[0]+y*a[1]+z*a[2];
  if(d>.05)star(d,x*b[0]+y*b[1]+z*b[2],x*c[0]+y*c[1]+z*c[2],mag,tint);
 }
 for(const planet of s.planets){
  const v=rideAxes(planet.direction);
  star(dot(v,forward),dot(v,right),dot(v,up),planet.magnitude,planet.name==='Mars'?'#ffb48e':'#ffedcd');
 }
 skyCtx.globalAlpha=1;
 if(!moonP||atmosphere.moon[1]<-.04)return;
 const [x,y]=moonP;
 if(x<-.2*W||x>W*1.2||y<-.2*H||y>H)return;
 const radius=F*s.radius*5.25*(1+.45*(1-smoothUnit(atmosphere.moon[1]/.45)));
 const power=atmosphere.moonlight;
 skyGlow(x,y,radius*6,'rgba(169,203,255,ALPHA)',power*.23);
 skyGlow(x,y,radius*1.7,'rgba(211,228,255,ALPHA)',power*.34);
 const angle=moonDisc(s,right,up);
 skyCtx.save();skyCtx.translate(x,y);skyCtx.rotate(angle);
 skyCtx.globalAlpha=night*(1-rain*.94)*smoothUnit((atmosphere.moon[1]+.04)/.065);
 skyCtx.drawImage(discCanvas,-radius,-radius,2*radius,2*radius);
 skyCtx.restore();
}
const skyRgb=c=>'rgb('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+')';
function skyDirection(bearing,elevation){let c=cos(elevation);return [sin(bearing)*c,sin(elevation),cos(bearing)*c]}
function skyProject(v,forward,right,up,F,W,H){let d=dot(v,forward);return d>.03?[W*.5+dot(v,right)*F/d,H*.5-dot(v,up)*F/d,d]:null}
function skyGlow(x,y,r,colour,alpha){if(r<1)return;let g=skyCtx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,colour.replace('ALPHA',String(alpha)));g.addColorStop(1,colour.replace('ALPHA','0'));skyCtx.fillStyle=g;skyCtx.fillRect(x-r,y-r,r*2,r*2)}

// Bake a small atlas of lit cumulus banks. Integrate overlapping lobes before
// shading so the light wraps around a single uneven silhouette.
const vapourAtlas=new Map();
function cloudTile(seed,side,shade,body,edge){
 const w=192,h=88;
 let tile=vapourAtlas.get(seed);
 if(!tile){
  const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
  const ctx=sheet.getContext('2d'),img=ctx.createImageData(w,h);
  const relief=new Float32Array(w*h),random=i=>skyHash(seed*193+i);
  for(let k=0;k<34;k++){
   let x=25+random(k*7)*142,base=1-Math.abs(x-96)/96;
   let r=(k<10?18:6)+random(k*7+1)*15*base;
   let y=64-r*.36-random(k*7+2)*base*(k<10?23:34);
   if(k===0){x=96;y=51;r=34}
   for(let j=Math.max(0,Math.floor(y-r));j<Math.min(h,y+r);j++)
    for(let i=Math.max(0,Math.floor(x-r));i<Math.min(w,x+r);i++){
     let d=r*r-(i-x)**2-(j-y)**2;
     if(d>0)relief[i+j*w]=Math.max(relief[i+j*w],Math.sqrt(d));
    }
  }
  const tone=new Float32Array(w*h),slope=new Float32Array(w*h);
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
   let n=j*w+i,u=i+2*sin(j*.47+i*.26)+sin(j*1.1),v=j+1.6*sin(i*.36+j*.11)+sin(i*.79+j*.45);
   let m=clamp(Math.round(v),1,h-2)*w+clamp(Math.round(u),1,w-2),d=relief[m];
   if(!d)continue;
   let bottom=71+2*sin(i*.1)+1.2*sin(i*.37);
   img.data[n*4+3]=255*smoothUnit(d/6)*smoothUnit((bottom-v)/8)*smoothUnit(Math.min(i,w-i,j)/8);
   tone[n]=.35+.44*(57-v)/35+.17*(relief[m+w]-relief[m-w])+.07*sin(u*.4+v*.5)+.1*(1-d/30);
   slope[n]=clamp((relief[m+1]-relief[m-1])*.16,-.45,.45);
  }
  tile={sheet,ctx,img,tone,slope};vapourAtlas.set(seed,tile);
 }
 const {sheet,ctx,img,tone,slope}=tile;
 let key=[side,...shade,...body,...edge].map(x=>Math.round(x*32)).join('/');
 if(tile.key!==key){
  tile.key=key;
  for(let i=0;i<tone.length;i++){
   if(!img.data[i*4+3])continue;
   let t=tone[i]-side*slope[i],a=smoothUnit((t-.05)*1.85),b=smoothUnit((t-.59)*2.65);
   for(let j=0;j<3;j++)img.data[i*4+j]=255*mix(mix(shade[j],body[j],a),edge[j],b);
  }
  ctx.putImageData(img,0,0);
 }
 return sheet;
}

// Adapted from Medvind packages/weather.ts. A shared travelling field makes
// the far veil, cloud shade and local precipitation respond to the same cell.
function showerField(x,z,t){
 const u=(x-1.35*t)*.014+17,v=(z-.63*t)*.014-7.31;
 return .5+.21*sin(u+.46*cos(v*1.6))+.17*cos(v-.59*u)+.12*sin(1.63*v+1.89*u+t*.0021);
}
function windPulse(t){
 return .61+.24*sin(t*.71+.82*sin(t*.21))+.15*cos(t*1.67);
}
let veilCanvas;
function rainCurtain(eye,forward,right,F,horizon,W,H){
 const strength=atmosphere.front;
 if(strength<.02||horizon<1)return;
 const start=horizon-F*.37;
 // A single filtered alpha strip avoids seams between tilted rectangles.
 if(!veilCanvas){
  veilCanvas=document.createElement('canvas');
  veilCanvas.width=96;veilCanvas.height=48;
 }
 const brush=veilCanvas.getContext('2d'),n=veilCanvas.width;
 brush.clearRect(0,0,n,48);
 const tone=skyRgb(blend3([.21,.29,.39],[.04,.07,.14],atmosphere.night));
 const g=brush.createLinearGradient(0,0,0,48);
 g.addColorStop(0,'transparent');g.addColorStop(.52,tone);g.addColorStop(1,tone);
 brush.fillStyle=g;
 const width=W+F*.3,lean=atmosphere.crosswind*.09;
 for(let i=0;i<n;i++){
  const k=((i+.5)/n-.5)*width/F,scale=275/Math.hypot(k,1);
  const x=eye[0]+(forward[0]+right[0]*k)*scale,z=eye[2]+(forward[2]+right[2]*k)*scale;
  const density=showerField(x,z,natureClock);
  brush.globalAlpha=strength*smoothUnit((density-.29)*2.65)*(.58+.025*sin(x*.93+z*.51-natureClock));
  brush.fillRect(i,0,1,48);
 }
 skyCtx.save();skyCtx.transform(1,0,lean,1,-lean*horizon,0);
 skyCtx.drawImage(veilCanvas,-F*.15,start,width,horizon-start+F*.06);
 skyCtx.restore();
}
function stormLevel(){
 return weatherMode==='storm'?rainAmount:weatherMode==='auto'&&Math.floor(natureClock/540)%4===2?clamp((rainAmount-.65)/.35,0,1):0;
}
function paintSky(eye,target,portrait){
 // The sky can be rendered at a lower resolution than the world on retina
 // screens, avoiding extra fill cost on phones while remaining smooth.
 let ratio=Math.min(mobile?.75:1,950/Math.max(1,canvas.width)),W=Math.max(2,Math.round(canvas.width*ratio)),H=Math.max(2,Math.round(canvas.height*ratio));
 if(skyCanvas.width!==W||skyCanvas.height!==H){skyCanvas.width=W;skyCanvas.height=H}
 let day=natureClock%1200,[top,middle,horizon,deep,sea,light,base,body,edge,elevation,hour]=gradeAt(day),cloudiness=clamp(atmosphere.cover,0,1),rain=clamp(rainAmount,0,1);
 let night=smoothUnit((-elevation+.04)/.32),twilight=(1-night)*Math.exp(-Math.abs(elevation)*5.5),overcast=clamp((cloudiness-.52)*.65+rain*.34,0,.72);
 const storm=stormLevel(),charge=natureClock%38;
 const flash=storm*Math.exp(-((charge-19)**2)/.14);
 const dawn=smoothUnit((day-970)/95)*(1-smoothUnit((day-1085)/85));
 atmosphere.mist=dawn*(1-rain)*(.63+.37*atmosphere.wet);
 atmosphere.front=Math.max(rain,smoothUnit((cloudiness-.6)/.28)*.78);
 atmosphere.windPower=(.47+.79*rain+.75*storm)*(.7+.6*windPulse(natureClock));
 Object.assign(atmosphere,{deep,sea,sunlight:light,blueHour:smoothUnit(-elevation/.14)*(1-smoothUnit((-elevation-.14)/.23))});
 light=blend3(blend3(light,[1.09,1.08,1.04],.52),[.39,.53,.78],night);
 horizon=blend3(horizon,middle,.28*(1-twilight));
 middle=blend3(middle,[.17,.23,.33],overcast*.64);
 top=blend3(top,blend3([.34,.39,.45],[.065,.09,.16],night),overcast);
 horizon=blend3(horizon,blend3([.65,.66,.63],[.15,.18,.26],night),overcast);
 top=blend3(top,[.094,.14,.24],storm*.58);
 horizon=blend3(horizon,[.36,.45,.53],storm*.42);
 horizon=blend3(horizon,[.78,.84,1],flash*.32);
 middle=blend3(middle,blend3([.18,.24,.34],[.04,.055,.12],night),storm*.81);
 middle=blend3(middle,[.79,.86,1],flash*.57);
 top=blend3(top,[.63,.74,1],flash*.44);
 atmosphere.water=blend3(deep,sea,.56);
 atmosphere.middle=middle;atmosphere.top=top;atmosphere.horizon=horizon;atmosphere.night=night;
 atmosphere.light=blend3(light,blend3([.76,.79,.80],[.43,.49,.59],night),overcast*.83).map(v=>v*(1-.18*storm+.22*flash));
 atmosphere.fog=blend3(horizon,blend3([.65,.69,.66],[.12,.17,.27],night),.37);
 let sunAngle=2.15+(day-350)*TAU/1200,sun=skyDirection(sunAngle,elevation),moon;
 const heavens=nightSky.skyAt(nightSky.skyDays(15+Math.floor(natureClock/1200),hour));
 moon=rideAxes(heavens.moon);
 const lunar=night*smoothUnit((heavens.lit-.02)/.83)*smoothUnit((moon[1]+.015)/.14)*(1-.83*rain);
 atmosphere.moonlight=lunar;
 atmosphere.light=atmosphere.light.map((v,i)=>v+lunar*[.064,.092,.13][i]);
 atmosphere.fog=blend3(atmosphere.fog,[.16,.27,.46],.3*lunar);
 atmosphere.sun=sun;atmosphere.moon=moon;
 const forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward),F=H/(2*Math.tan((portrait?70:60)*PI/360));
 atmosphere.crosswind=dot(right,[.9,0,.42]);
 let horizonY=H*.5+F*forward[1]/Math.max(.15,Math.hypot(forward[0],forward[2]));
 const horizonLine=clamp(horizonY,-H,H*2);
 const layers=[],wrapSky=v=>v-12000*Math.floor((v+6000)/12000);
 for(const bank of cloudBanks){
  const dx=wrapSky(bank.x+natureClock*1.35-eye[0]),dz=wrapSky(bank.z+natureClock*.63-eye[2]);
  const distance=Math.hypot(dx,dz),alpha=smoothUnit((cloudiness+.12-bank.seed)*4)*smoothUnit((5950-distance)/900)*smoothUnit((distance-450)/650);
  if(alpha<.005)continue;
  const radius=bank.r*(1.15+cloudiness*.65);
  layers.push({bank,dx,dy:bank.y-eye[1],dz,radius,alpha,distance});
 }
 layers.sort((a,b)=>b.distance-a.distance);
 const frame={W,H,F,horizon:horizonY,forward,right,up,m:heavens.matrix};
 atmosphere.volume=rideSky.draw(frame,{high:top,middle,horizon,deep,sea,shadow:base,body,edge,sun,moonDir:moon,
  cameraPosition:eye,night,moonLight:heavens.lit,moonSize:.025,blueHour:atmosphere.blueHour,overcast,storm:Math.max(storm,rain*.68),
  airTime:natureClock,clock:natureClock,climate:[rain,0,0,cloudiness]},layers,
  night>.01?()=>firmament(heavens,frame,night,rain,skyProject(moon,forward,right,up,F,W,H)):null);
 if(atmosphere.volume){rainCurtain(eye,forward,right,F,horizonLine,W,H);return}
 let g=skyCtx.createLinearGradient(0,horizonLine-F*.64,0,horizonLine);
 g.addColorStop(0,skyRgb(top));g.addColorStop(.64,skyRgb(middle));g.addColorStop(1,skyRgb(horizon));
 skyCtx.fillStyle=g;skyCtx.fillRect(0,0,W,H);
 let sunP=skyProject(sun,forward,right,up,F,W,H),moonP=skyProject(moon,forward,right,up,F,W,H);
 if(sunP&&sunP[0]>-W&&sunP[0]<2*W){let x=sunP[0],y=sunP[1],visible=(1-smoothUnit((-elevation+.015)/.08))*(1-rain*.8);skyGlow(x,y,H*(.28+twilight*.15),'rgba(255,176,112,ALPHA)',visible*(.10+twilight*.23));skyGlow(x,y,H*.075,'rgba(255,233,174,ALPHA)',visible*.33);if(elevation>-.025){skyCtx.globalAlpha=visible*.94;skyCtx.fillStyle='#fff0c1';skyCtx.beginPath();skyCtx.arc(x,y,Math.max(3,H*.023),0,TAU);skyCtx.fill();skyCtx.globalAlpha=1}}
 if(night>.01)firmament(heavens,{W,H,F,horizon:horizonY,forward,right,up,m:heavens.matrix},night,rain,moonP);
 // Far layers first. Wrap the wind in world space with a soft boundary.
 const visible=[];
 for(const {bank,dx,dz,distance,alpha} of layers){
  let p=skyProject([dx,bank.y-eye[1],dz],forward,right,up,F,W,H);
  if(!p||p[2]<distance*.2)continue;
  let [x,y,depth]=p,r=bank.r*F/depth*(1.15+cloudiness*.65);
  if(x+r<0||x-r>W||y+r<0)continue;
  visible.push({x,y,r,distance,bank,alpha});
 }
 visible.sort((a,b)=>b.distance-a.distance);
 const side=dot(sun,right),grey=[.24,.32,.44].map(v=>v*(1-night*.72));
 let shade=blend3(base,grey,overcast),lit=blend3(blend3(body,[.94,.97,1],.78*(1-twilight)*(1-night)),grey,overcast*.88);
 let rim=blend3(blend3(edge,[1,1,.97],.64*(1-twilight)*(1-night)),[.65,.71,.79],overcast*(1-night));
 const lead=blend3([.18,.236,.34],[.036,.055,.096],night);
 shade=blend3(shade,lead,Math.max(rain*.61,storm));
 lit=blend3(lit,lead,rain*.28+storm*.41);
 rim=blend3(rim,blend3([.55,.61,.7],[.09,.12,.19],night),rain*.46+storm*.38);
 lit=blend3(lit,[.72,.8,.99],flash*.68);
 rim=blend3(rim,[.94,.97,1],flash*.74);
 rainCurtain(eye,forward,right,F,horizonLine,W,H);
 for(let {x,y,r,distance,bank,alpha} of visible){
  let h=r*(.55+bank.shape*.43)*(1+rain*.34);
  skyCtx.globalAlpha=alpha*(.98-.38*smoothUnit(distance/6000));
  skyCtx.drawImage(cloudTile(Math.floor(bank.shape*9),side,shade,lit,rim),x-r,y-h*.72,2*r,h);
 }
 skyCtx.globalAlpha=1;
 if(sunP&&twilight>.08&&elevation>-.09)skyGlow(sunP[0],sunP[1],H*.55,'rgba(255,156,62,ALPHA)',twilight*.54*(1-rain));
}
