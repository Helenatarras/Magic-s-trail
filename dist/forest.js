'use strict';
// World-space variation stays fixed as the camera moves. Keep the rider out of the terrain pass.
const forestVertex = `
attribute vec3 p,c;
uniform mat4 vp;
uniform mediump vec3 eye;
uniform float wind;
uniform vec2 riderXZ;
varying float blade;
varying vec3 col, pos;
varying float fog;
void main(){

  vec3 q=p;
  blade=-1.;
  if(c.b<-.5){
    blade=-1.-c.b;
    vec2 delta=p.xz-riderXZ;
    float bend=1.-smoothstep(.24,1.18,length(delta));
    float sweep=sin(dot(p.xz,vec2(.45,.24))-wind*1.6)+.45*sin(wind*2.1+p.z);
    q.xz+=blade*(vec2(.075,.035)*sweep+delta*.22*bend);
    q.y-=blade*(.16*bend+.36*smoothstep(18.,26.,distance(eye,p)));
  }
  gl_Position=vp*vec4(q,1.);
  col=c;
  pos=p;
  fog=1.-exp(-length(p-eye)*.0046);
}`;
const forestFragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 col,pos;
varying float fog;
uniform float wet, clockTime, terrain;
uniform mediump vec3 eye;
uniform vec3 fogColor,lightColor,skyTop,skyHorizon,sunDir,moonDir;
uniform float waterMode,waterTime,nightAmount,rainStrength,groundWet;
uniform vec2 mount, direction;
uniform vec3 hoofCenters[4];
uniform float liftOff;
uniform sampler2D paint,turf;
varying float blade;
// Keep meadow paint continuous between the blades and the grass below.
vec3 meadowPaint(vec2 p,float field,float patchTone,float damp,float time){
 float wave=sin(dot(p,vec2(.45,.24))+patchTone*3.-time*1.6);
 float glow=smoothstep(.23,.76,.47*field+.53*patchTone-.15*damp+.038*wave);
 glow=floor(glow*4.+.5)/4.;
 return mix(vec3(.235,.437,.196),vec3(.585,.738,.253),glow);
}
uniform bool lettering;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
void main(){
  vec3 src=col;
  float luma=1.;
  if(blade>-.5){
    vec4 tuft=texture2D(turf,col.xy);
    if(tuft.r<.51)discard;
    luma=(.77+.28*tuft.a)*(.72+.38*step(.33,blade)+.12*step(.7,blade));
  }
  if(lettering)src=texture2D(paint,col.xy).rgb;
  vec3 light=lightColor;
  vec3 mist=fogColor;
  if(terrain>1.5)src=vec3(.40,.54,.24)*col.r;
  if(terrain>.5 && fog<.48){
    vec2 p=pos.xz+pos.y*vec2(.46,.29);
    float broad=noise(p*.24);
    float patches=noise(p*1.52+clockTime*.035);
    float sun=smoothstep(.34,.72,broad*.65+patches*.35);
    if(blade>-.5||terrain>1.5){
      src=meadowPaint(pos.xz,noise(pos.xz*.052),noise(pos.xz*.29),wet,clockTime)*luma*(terrain>1.5?col.r:1.);
      sun=.5*step(.26,sun)+.5*step(.66,sun);
    }
    src*=mix(vec3(.67,.8,.91),vec3(1.19,1.14,1.03),mix(sun,.45,wet));
    if(fog<.22){
      float detail=noise(p*8.);
      src*=1.+(.5-detail)*.23*(1.-smoothstep(.06,.22,fog));
      if(col.b>col.r*1.35 && col.b>col.g*.85){
        float wave=noise(p*vec2(1.5,6.)+vec2(clockTime*.28,clockTime*.76));
        float swell=noise(p*.63-vec2(clockTime*.19,.0));
        src=mix(vec3(.065,.344,.385),vec3(.20,.64,.65),smoothstep(.33,.64,swell*.73+wave*.27));
        src+=vec3(.47,.46,.31)*smoothstep(.84,.9,wave);
        float ring=abs(fract(length(pos.xz-mount)*1.26-clockTime*1.9)-.5);
        src+=vec3(.36)*step(ring,.065)*(1.-smoothstep(.7,2.4,length(pos.xz-mount)));
      }
      vec2 d=pos.xz-mount;
      vec2 local=vec2(dot(d,direction),dot(d,vec2(direction.y,-direction.x)));
      float body=1.-smoothstep(.10,1.,length((local-vec2(.12,.22))*vec2(.48,1.25)));
      src*=1.-body*mix(.45,.16,liftOff);
      if(dot(d,d)<5. && liftOff<.95){
        float shade=0.;
        for(int i=0;i<4;i++){
          vec3 hoof=hoofCenters[i];
          vec2 offset=pos.xz-hoof.xz;
          float gap=max(0.,hoof.y-pos.y-.05);
          float radius=.17+.23*gap;
          float contact=(1.-smoothstep(.0,.42,gap))*(1.-smoothstep(.0,radius*radius,dot(offset,offset)));
          shade=max(shade,contact);
        }
        src*=1.-.48*shade;
      }
    }
  }
  if(terrain>.5)src*=1.-groundWet*.10;
  if(waterMode>.5 && col.g>col.r*1.12){
   vec2 p=pos.xz;float t=waterTime;
   float a=dot(p,vec2(.72,.31))+t*.72;
   float b=dot(p,vec2(-.28,.97))-t*.52;
   float c=dot(p,vec2(1.9,-1.15))+t*1.13;
   vec2 slope=vec2(.72,.31)*cos(a)*.080+vec2(-.28,.97)*cos(b)*.045+vec2(1.9,-1.15)*cos(c)*.012;
   slope*=1.+rainStrength*.55;
   // Short trains of ripples, fading toward the bank.
   if(abs(p.x-91.)<10. && abs(p.y-123.)<7.){
     vec2 offset=p-vec2(95.,123.5);
     float r=length(offset);
     float age=mod(t,5.6);
     float wave=r-age*1.12;
     float envelope=(1.-smoothstep(.0,.68,abs(wave)))*(1.-smoothstep(1.,4.7,r));
     slope+=offset/max(.05,r)*sin(wave*18.)*envelope*.13;
   }
   vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
   vec3 viewDir=normalize(eye-pos);
   float fresnel=pow(1.-clamp(dot(normal,viewDir),0.,1.),3.);
   vec3 reflected=reflect(-viewDir,normal);
   vec3 sky=mix(skyHorizon,skyTop,smoothstep(-.05,.70,reflected.y));
   float ripples=sin(a)*.5+sin(b)*.3+sin(c)*.2;
   src*=.85+.11*ripples;
   src=mix(src,sky,.18+.40*fresnel);
   float sunVisible=smoothstep(-.06,.08,sunDir.y)*(1.-nightAmount)*(1.-rainStrength*.78);
   float shine=pow(max(0.,dot(reflected,normalize(sunDir))),105.);
   float sheen=pow(max(0.,dot(reflected,normalize(sunDir))),12.);
   float grain=noise(p*2.0+vec2(t*.22,-t*.12));
   float glitter=smoothstep(.30,.75,grain*.72+.14+.14*sin(a*2.3));
   float moonshine=pow(max(0.,dot(reflected,normalize(moonDir))),90.)*nightAmount;
   src+=sunVisible*(vec3(1.,.79,.52)*shine*(.20+.50*glitter)+skyHorizon*sheen*.09);
   src+=vec3(.39,.55,.72)*moonshine*.58;
  }
  gl_FragColor=vec4(mix(src*light,mist,min(.96,fog*(.96+.38*wet))),1.);
}`;

const paints=new Map();
function boardTexture(s){
  const key=s.arrow+s.title;
  if(paints.has(key))return paints.get(key);
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const g=c.getContext('2d');
  g.fillStyle='#153f35';g.fillRect(0,0,512,128);
  for(let j=0;j<125;j++){
    g.strokeStyle=j%3?'#01090035':'#fff3be20';
    g.beginPath();g.moveTo(0,j);
    g.bezierCurveTo(165,j+sin(j)*9,290,j-cos(j*.2)*10,512,j+sin(j*3)*4);g.stroke();
  }
  g.lineWidth=4;g.strokeStyle='#ebd599';g.strokeRect(8,8,496,112);
  g.fillStyle='#ffdc78';g.save();g.translate(78,64);
  g.rotate(s.arrow==='↑'?0:s.arrow==='←'?-PI/2:PI/2);
  g.fill(new Path2D('M0 -46 L43 -3 L30 10 L10 -10 V42 H-10 V-10 L-30 10 L-43 -3Z'));g.restore();
  g.fillStyle='#fff7d9';g.font='bold 73px Arial';g.textBaseline='middle';
  g.fillText(s.title,140,68,322);
  for(let x of [25,487])for(let y of [24,104]){
    g.fillStyle='#121e19';g.beginPath();g.arc(x,y,7,0,TAU);g.fill();
    g.fillStyle='#c8bfaa';g.beginPath();g.arc(x-1,y-2,5,0,TAU);g.fill();
  }
  if(software){paints.set(key,c);return c}
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  paints.set(key,tex);return tex;
}

function drawWaymarks(){
  if(!state.started||state.dismounted)return;
  refreshRouteVisual();
  const boards=[];
  data=[];
  for(const s of routeSigns){
    if(boards.some(b=>Math.hypot(s.x-b.s.x,s.z-b.s.z)<6))continue;
    const y=height(s.x,s.z),a=cos(s.h),b=sin(s.h);
    const point=(u,v,d)=>[s.x-a*u+b*d,y+v,s.z+b*u+a*d];
    transform=p=>point(...p);
    box(0,-.25,.1,.152,2.38,.16,rgba(132,86,47));
    box(0,2.11,.1,.19,.065,.19,rgba(73,51,37));
    for(let i=0;i<6;i++)box(.065-i*.026,0,.017,.007,1.38,.01,rgba(89+i*6,59,32));
    box(0,1.39,-.06,2.18,.61,.135,rgba(154,103,54));
    box(0,1.99,-.06,2.24,.055,.18,rgba(207,155,91));
    box(0,.92,.1,.16,.12,.17,rgba(240,183,58));
    transform=null;
    boards.push({s,point});
  }
  if(!boards.length)return;
  const wood=data.length/6;
  for(let {point} of boards){
    const face=(u,v)=>vertex(point((u-.5)*2.1,1.96-v*.525,-.131),[u,v,0]);
    face(0,0);face(1,0);face(1,1);face(0,0);face(1,1);face(0,1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
  draw(dynamicBuffer,wood);
  gl.uniform1i(loc.lettering,1);
  boards.forEach(({s},i)=>{
    gl.bindTexture(gl.TEXTURE_2D,boardTexture(s));
    draw(dynamicBuffer,6,wood+i*6);
  });
  gl.uniform1i(loc.lettering,0);
}

// Small clumps along the verges. An independent seed preserves the original obstacle map.
function plantVerge(){
  if(software)return;
  let n=247;
  const random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  for(const path of paths){
    for(let i=1;i<path.pts.length;i++){
      const [x,z]=path.pts[i-1],[u,v]=path.pts[i],d=Math.hypot(u-x,v-z);
      for(let j=0;j<d;j+=.85){
        const off=(random()<.5?1:-1)*(path.w*.5+.14+random()*1.7);
        const X=x+((u-x)*j+(v-z)*off)/d,Z=z+((v-z)*j-(u-x)*off)/d,Y=height(X,Z);
        const green=col(rgba(138,162,69),.65+random()*.6);
        for(let k=0;k<6;k++){
          const a=k*2.4,r=.08+random()*.19;
          const tip=[X+cos(a)*r,Y+.11+random()*.3,Z+sin(a)*r];
          tri([X-.055,Y-.09,Z],[X+.055,Y-.09,Z+.06],tip,green,false);
          if(k===1&&random()<.23)ell(...tip,.056,.049,.05,random()<.5?rgba(255,199,62):rgba(255,245,209),0,4,2);
        }
      }
    }
  }
}
