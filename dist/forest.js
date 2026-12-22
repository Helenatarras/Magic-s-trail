'use strict';
// World-space variation stays fixed as the camera moves. Keep the rider out of the terrain pass.
const forestVertex = `
attribute vec3 p,c;
uniform mat4 vp;
uniform vec3 eye;
varying vec3 col, pos;
varying float fog;
void main(){
  gl_Position=vp*vec4(p,1.);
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
uniform vec2 mount, direction;
uniform sampler2D paint;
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
  if(lettering)src=texture2D(paint,col.xy).rgb;
  vec3 light=mix(vec3(1.13,1.055,.94),vec3(.74,.85,.96),wet);
  vec3 mist=mix(vec3(.99,.88,.68),vec3(.69,.78,.81),wet);
  if(terrain>.5 && fog<.48){
    vec2 p=pos.xz+pos.y*vec2(.46,.29);
    float broad=noise(p*.24);
    float patches=noise(p*1.52+clockTime*.035);
    float sun=smoothstep(.34,.72,broad*.65+patches*.35);
    src*=mix(vec3(.67,.8,.91),vec3(1.19,1.14,1.03),mix(sun,.45,wet));
    if(fog<.22){
      float detail=noise(p*8.);
      src*=1.+(.5-detail)*.23*(1.-smoothstep(.06,.22,fog));
      if(col.b>col.r*1.35 && col.b>col.g*.85)
        src+=vec3(.36,.44,.44)*smoothstep(.81,1.,noise(p*vec2(3.,16.)+clockTime*.62));
      vec2 d=pos.xz-mount;
      vec2 local=vec2(dot(d,direction),dot(d,vec2(direction.y,-direction.x)));
      src*=.55+.45*smoothstep(.1,1.,length((local-vec2(.12,.22))*vec2(.48,1.25)));
    }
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
  if(!state.started||state.dismounted||!guideOn)return;
  refreshRouteVisual();
  const boards=[];
  data=[];
  for(const s of routeSigns){
    if(boards.some(b=>Math.hypot(s.x-b.s.x,s.z-b.s.z)<8))continue;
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
