'use strict';
// World-space variation stays fixed as the camera moves. Keep the rider out of the terrain pass.
const forestVertex = `
attribute vec3 p,c;
uniform mat4 vp;
uniform mediump vec3 eye;
uniform float wind,windPower;
uniform vec2 riderXZ;
varying float blade,leaf;
varying vec3 col, pos;
varying float fog;
void main(){

  vec3 q=p;
  blade=-1.;leaf=-1.;
  if(c.b<-.5){
    blade=-1.-c.b;
    vec2 delta=p.xz-riderXZ;
    float bend=1.-smoothstep(.24,1.18,length(delta));
    float sweep=sin(dot(p.xz,vec2(.45,.24))-wind*1.6)+.45*sin(wind*2.1+p.z);
    q.xz+=blade*(vec2(.075,.035)*sweep*windPower+delta*.22*bend);
    q.y-=blade*(.16*bend+.36*smoothstep(18.,26.,distance(eye,p)));
  }
  col=c;
  if(c.g>1.5&&c.r>=0.&&c.r<=1.&&c.b<=1.){
    col.g-=2.;
    q.xz+=vec2(.065,.027)*sin(dot(p.xz,vec2(.45,.24))-wind*1.6)*windPower;
  }
  if(c.r>1.5&&c.r<3.5){
    col.r-=2.;
    leaf=floor(c.b)+1.;
    col.b=fract(c.b);
    float pulse=sin(dot(p.xz,vec2(.16,.075))-wind*1.6)+.33*sin(wind*2.7+p.y*.41);
    q.xz+=windPower*vec2(.055,.026)*pulse;
  }
  gl_Position=vp*vec4(q,1.);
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
uniform vec2 stableHost;
uniform sampler2D paint,turf,canopy;
uniform sampler2D treeReflection;
uniform float poolCount,lampPower;
uniform vec3 yardLamp[5];
uniform vec3 lakeColor;
uniform float overcast,dawnMist,rainFront,lunarPower;
uniform vec3 hoofCenters[4];
uniform float liftOff;
varying float blade,leaf;
// Keep meadow paint continuous between the blades and the grass below.
vec3 meadowPaint(vec2 p,float field,float patchTone,float damp,float time){
 float wave=sin(dot(p,vec2(.45,.24))+patchTone*3.-time*1.6);
 float glow=smoothstep(.23,.76,.47*field+.53*patchTone-.15*damp+.038*wave);
 glow=floor(glow*4.+.5)/4.;
 vec3 meadow=mix(vec3(.206,.405,.222),vec3(.655,.748,.305),glow);
 vec2 moor=p-vec2(-307.,-243.);
 if(dot(moor,moor)<900.){
   float band=sin(p.x*.52)+cos(p.y*.63+sin(p.x*.42));
   float patch=smoothstep(-1.25,1.22,band+.6*(patchTone-.5));
   float mask=1.-smoothstep(13.,29.,length(moor)+2.*band);
   vec3 peat=mix(vec3(.27,.34,.15),vec3(.63,.36,.53),patch);
   meadow=mix(meadow,peat*(.69+.55*glow),mask*(.58+.39*patch));
 }
 return meadow;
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
  // Depth-tested translucent light in front of opaque landscape.
  if(col.r>8.5){
    vec2 uv=col.gb;
    if(col.r<10.5){
      float split=.36+.64*smoothstep(.15,.24,abs(uv.x-.37));
      float side=smoothstep(0.,.39,uv.x)*(1.-smoothstep(.61,1.,uv.x));
      float fade=smoothstep(0.,.27,uv.y)*(1.-smoothstep(.55,1.,uv.y));
      float a=.16*(col.r-9.)*side*fade*split;
      gl_FragColor=vec4(vec3(1.,.884,.57)*a,a);
    }else{
      vec2 p=uv*2.-1.;
      float wing=1.-smoothstep(.13,.41,length((abs(p)-vec2(.4,.22))*vec2(.85,1.35)));
      float body=1.-smoothstep(.1,.34,length(p*vec2(1.6,.72)));
      float halo=pow(max(0.,1.-dot(p,p)),2.);
      float a=(col.r-11.)*min(1.,.52*halo+.7*wing+.58*body);
      gl_FragColor=vec4(mix(vec3(1.,.94,.69),vec3(.39,.24,.084),body)*a,a);
    }
    return;
  }
  vec3 src=col;
  if(col.g<0.&&col.r>=0.&&col.b<=1.){
    src.g=-src.g;
    vec2 bark=pos.xz*vec2(23.,17.)+pos.y*vec2(.55,.38);
    float grain=noise(bark+noise(bark*.28)*1.8);
    float notch=noise(pos.xz*4.+vec2(pos.y*22.,pos.y*7.));
    float birch=step(.49,src.r);
    src*=.76+.41*grain+.13*notch;
    src*=1.-birch*.74*smoothstep(.71,.84,notch);
  }
  float luma=1.;
  if(blade>-.5){
    vec4 tuft=texture2D(turf,col.xy);
    if(tuft.r<.51)discard;
    luma=(.77+.28*tuft.a)*(.83+.27*smoothstep(.03,.85,blade));
  }
  if(lettering)src=texture2D(paint,col.xy).rgb;
  vec3 light=lightColor;
  vec3 mist=fogColor;
  float gravelMargin=0.;
  float road=1.-step(-1.5,col.r);
  vec3 trackColor=mix(vec3(1.,.785,.55),vec3(1.,.95,.84),road);
  if(col.r<-.5&&col.b<=1.)src=trackColor*col.b;
  if(terrain>1.5)src=vec3(.40,.54,.24)*col.r;
  if(leaf>.5){
    // Coarse painted clusters and sunlit flecks are anchored to the
    // branch, not the camera. Reduce perforation at distance.
    float pine=step(1.5,leaf);
    float edge=max(0.,leaf-2.);
    float detail=1.-smoothstep(.15,.43,fog);
    vec2 uv=pos.xy+pos.z*vec2(.54,-.27);
    float group=noise(uv*vec2(1.32,1.77));
    float speck=noise(pos.yz*vec2(5.4,6.1)+pos.x*vec2(1.6,2.));
    float tuft=mix(group,speck,.45);
    if(detail>.01){
      float cuts=noise(pos.xz*vec2(11.,10.)+pos.y*vec2(3.,-6.));
      tuft=mix(tuft,cuts,.33*detail);
      if(tuft<(mix(.28,.225,pine)+edge*.37)*detail)discard;
    }
    float exposed=smoothstep(.19,.62,src.g);
    float lightPatch=smoothstep(.42,.64,tuft)*(.42+.52*exposed);
    float sun=(1.-nightAmount)*(1.-wet*.85)*smoothstep(-.05,.35,sunDir.y);
    float warmth=mix(.47,.22,pine)*sun*exposed;
    vec3 deep=src*vec3(.66,.79,.85);
    vec3 gold=src*vec3(1.18,1.13,.97)+vec3(.19,.13,.025)*warmth;
    src=mix(deep,gold,lightPatch);
    src+=vec3(.16,.135,.04)*exposed*sun*detail*smoothstep(.64,.74,tuft);
    src*=.89+.19*group;
  }else if(col.r>5.5){
    src.r-=6.;
    src*=.95+.075*noise(pos.xz*1.6+pos.y*vec2(.55,1.3));
  }else if(terrain>.5 && fog<.48&&col.r<3.5){
    vec2 p=pos.xz+pos.y*vec2(.46,.29);
    float broad=noise(p*.24);
    float patches=noise(p*1.52+clockTime*.035);
    float sun=smoothstep(.34,.72,broad*.65+patches*.35);
    if(col.r<-.5&&col.b<=1.){
      float grit=noise(p*13.);
      // Keep soil and stones fixed. Wind and cloud light change independently.
      float verge=noise(pos.xz*2.35);
      float offset=abs(col.g+.085*(verge-.5));
      float side=offset+.20*(grit-.5)+.14*(verge-.5);
      float shoulder=smoothstep(.66+.055*road,.99,side);
      gravelMargin=max(shoulder,smoothstep(.88,.99,abs(col.g)));
      if(gravelMargin>.985)discard;
      float worn=1.-smoothstep(.06,.32,abs(offset-.46));
      float gravel=smoothstep(.74,.87,grit)*.095*(1.-smoothstep(.04,.16,fog));
      vec3 soil=trackColor*col.b*(.89+.14*worn+.1*broad+.11*(grit-.5))+gravel;
      float puddle=smoothstep(.62,.85,broad*.63+patches*.37)*groundWet*worn;
      soil=mix(soil*.99,skyHorizon*.74,puddle*.63);
      src=mix(soil,meadowPaint(pos.xz,noise(pos.xz*.052),noise(pos.xz*.29),wet,clockTime),gravelMargin);
    }
    if(blade>-.5||terrain>1.5){
      src=meadowPaint(pos.xz,noise(pos.xz*.052),noise(pos.xz*.29),wet,clockTime)*luma*(terrain>1.5?col.r:1.);
      sun=.5*step(.26,sun)+.5*step(.66,sun);
    }
    src*=mix(vec3(.82,.89,.98),vec3(1.13,1.09,1.01),mix(sun,.45,wet));
    // Clouds cross pastures in the same direction as the moving banks.
    float field=noise((pos.xz-vec2(1.35,.63)*clockTime)*.016);
    float cover=smoothstep(.51,.68,field+.48*(overcast-.52));
    vec3 source=mix(sunDir,moonDir,nightAmount);
    vec2 shift=source.xz*11./max(.39,source.y);
    vec2 uv=pos.xz/960.+.5;
    float shade=texture2D(canopy,uv+shift/960.,.65).r;
    vec3 canopySample=texture2D(canopy,uv,1.3).rgb;
    float contact=canopySample.g;
    if(terrain>1.5||blade>-.5||gravelMargin>.001){
      float wood=smoothstep(.12,.86,canopySample.b+.29*(broad-.5)+.19*(patches-.5));
      vec3 moss=mix(vec3(.15,.239,.132),vec3(.39,.45,.184),broad);
      vec3 litter=mix(moss,vec3(.35,.294,.15),smoothstep(.41,.78,patches*.68+broad*.32));
      src=mix(src,litter*luma,wood*.91*(col.r<-.5?gravelMargin:1.));
      if(blade>-.5&&blade*wood>.28+.36*patches)discard;
    }
    float direct=(1.-nightAmount)*(1.-wet*.88);
    float shadow=max(shade*.95,cover*.54)*(direct+.57*lunarPower);
    src*=mix(vec3(1.),vec3(.49,.65,.82),max(shadow,contact*.68));
    src*=mix(vec3(1.),vec3(1.15,.88,.69),direct*(1.-smoothstep(.0,.32,sunDir.y))*(1.-shadow));
    src=mix(src,src.brg*vec3(.5,.8,1.1),nightAmount*.32);
    if(fog<.22){
      float detail=noise(p*8.);
      src*=1.+(.5-detail)*.23*(1.-smoothstep(.06,.22,fog));

      vec2 shoes=pos.xz-stableHost;
      if(dot(shoes,shoes)<3.){
        float contact=1.-smoothstep(.06,.57,length(shoes));
        vec2 castOffset=shoes+source.xz*.52;
        src*=1.-.39*contact-.22*direct*(1.-smoothstep(.06,.74,length(castOffset)));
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
  if(waterMode>.5 && col.b>1.25){
   vec2 p=pos.xz;float t=waterTime;
   float a=dot(p,vec2(.72,.31))+t*.72;
   float b=dot(p,vec2(-.28,.97))-t*.52;
   float c=dot(p,vec2(1.9,-1.15))+t*1.13;
   vec2 slope=vec2(.72,.31)*cos(a)*.080+vec2(-.28,.97)*cos(b)*.045+vec2(1.9,-1.15)*cos(c)*.012;
   bool pool=col.b>1.75;
   float shore=pool?length(col.rg):col.r;
   float shoal=smoothstep(.56,1.,shore);
   float gust=noise((p-vec2(1.35,.63)*t)*.22);
   slope*=(.26+.45*gust+.64*rainStrength)*(1.-.52*shoal);
   if(!pool){
    float flow=col.g*4.2-t*3.1;
    slope+=vec2(.042*sin(flow+col.r),.018*cos(flow*1.3));
   }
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
   float tree=0.;
   if(pool){
    vec2 rayXZ=reflected.xz+col.rg*vec2(.30,.22);
    float u=.5+atan(rayXZ.x,rayXZ.y)/6.2831853;
    float lean=noise(vec2(dot(p,vec2(.74,-.67))*2.4,length(p-eye.xz)*8.)-t*.53);
    u=fract(u+(lean-.5)*(.008+.012*rainStrength));
    float v=.12+.78*asin(clamp(reflected.y,-1.,1.));
    vec4 bank=texture2D(treeReflection,vec2(u,(col.b-2.+clamp(v,.01,.99))/poolCount));
    tree=bank.a*(1.-smoothstep(.76,1.,v));
    sky=mix(sky,bank.rgb,tree);
   }
   float bed=noise(p*1.3);
   vec3 mud=mix(vec3(.23,.32,.20),vec3(.54,.51,.31),bed);
   vec3 deep=pool?vec3(.065,.30,.29):vec3(.09,.31,.32);
   deep=mix(deep,lakeColor,.26);
   src=mix(deep,mud,shoal*.85)*(.94+.085*ripples);
   float crest=noise(p*vec2(3.2,8.)+vec2(-t*.46,t*.92))*.72+.28*noise(p*6.-t*.32);
   src+=vec3(.25,.36,.33)*smoothstep(.74,.92,crest)*(.52+.48*gust)*(1.-shoal);
   float hoofDist=length(p-mount);
   float wake=abs(fract(hoofDist*1.26-clockTime*1.9)-.5);
   src+=vec3(.24)*(1.-smoothstep(.02,.085,wake))*(1.-smoothstep(.7,2.4,hoofDist));
   vec2 cell=p*2.7;
   float phase=fract(t*1.92+hash(floor(cell)));
   vec2 jitter=vec2(hash(floor(cell)+3.),hash(floor(cell)-5.))-.5;
   float ring=abs(length(fract(cell)-.5-jitter*.38)-phase*.306);
   src+=vec3(.24,.31,.32)*rainStrength*(1.-phase)*(1.-smoothstep(.01,.055,ring))*(1.-smoothstep(.03,.12,fog));
   src=mix(src,sky,(.21+.53*fresnel+.13*tree)*(1.-.48*shoal));
   float sunVisible=(1.-tree)*smoothstep(-.06,.08,sunDir.y)*(1.-nightAmount)*(1.-rainStrength*.78);
   float shine=pow(max(0.,dot(reflected,normalize(sunDir))),105.);
   float sheen=pow(max(0.,dot(reflected,normalize(sunDir))),12.);
   float grain=noise(p*2.0+vec2(t*.22,-t*.12));
   float glitter=smoothstep(.30,.75,grain*.72+.14+.14*sin(a*2.3));
   float moonshine=pow(max(0.,dot(reflected,normalize(moonDir))),130.)*lunarPower*(1.-tree);
   src+=sunVisible*(vec3(1.,.79,.52)*shine*(.20+.50*glitter)+skyHorizon*sheen*.09);
   src+=vec3(.39,.55,.72)*moonshine*.58;
  }
  if(waterMode>.5&&col.b<=1.){
    float grass=noise(pos.xz*1.52)*.64+noise(pos.xz*7.2)*.36;
    src=mix(src,vec3(.34,.47,.21),smoothstep(.26,.65,grass)*.85);
  }
  vec3 ray=normalize(pos-eye);
  float veil=pow(max(0.,dot(ray,sunDir)),6.)*(1.-nightAmount)*(1.-wet);
  float lowSun=1.-smoothstep(.02,.39,sunDir.y);
  mist=mix(mist,vec3(1.,.69,.34),veil*lowSun*.58);
  float distanceFog=smoothstep(.025,.88,fog);
  float mistAmount=mix(fog*.78,distanceFog,.58)+wet*.42*fog;
  if(dawnMist>.001||rainFront>.01){
    // Medvind travelling field, in local metres. Sample rain in the
    // direction of sight, with the strongest veil across distant hills.
    vec2 samplePoint=eye.xz+ray.xz*min(275.,length(pos-eye));
    vec2 uv=(samplePoint-vec2(1.35,.63)*clockTime)*.014+vec2(17.,-7.31);
    float field=.5+.21*sin(uv.x+.46*cos(uv.y*1.6))+.17*cos(uv.y-.59*uv.x)+.12*sin(1.63*uv.x+1.89*uv.y+clockTime*.0021);
    float haze=dawnMist*(1.-smoothstep(-2.,8.,pos.y-eye.y))*(.55+.45*field);
    float shower=rainFront*smoothstep(.22,.85,field);
    float thick=smoothstep(.055,.4,fog)*(.74*haze+.49*shower);
    mistAmount=mix(mistAmount,1.,thick);
    mist=mix(mist,skyHorizon,.5*dawnMist);
  }
  vec3 lit=src*light;
  if(col.r>3.5&&col.r<5.5){
    float lamp=step(4.5,col.r);
    float sheen=smoothstep(-.16,.17,ray.y+.026*sin(pos.x*3.+pos.z*2.));
    vec3 pane=vec3(.11,.14,.14)*light+mix(skyHorizon,skyTop,sheen)*(.09+.19*sheen);
    vec3 warm=mix(vec3(1.,.61,.23),vec3(1.,.84,.49),1.-sheen);
    lit=mix(mix(pane,vec3(.85,.76,.53)*light,lamp),mix(warm,vec3(1.,.95,.62),lamp),col.g*lampPower);
  }else if(lampPower>.001&&abs(pos.x+14.)<30.&&abs(pos.z)<30.){
    vec3 delta=(pos-yardLamp[0])*vec3(1.,.61,1.);
    float d2=dot(delta,delta);
    float pool=.76*exp(-d2*.125)+.51*exp(-d2*1.85);
    for(int i=1;i<5;i++){
      delta=pos-yardLamp[i];
      pool+=.31*exp(-dot(delta,delta)*.32);
    }
    float gain=pool*lampPower;
    lit=mix(lit,src*vec3(.96,.50,.16),min(1.,gain)) + gain*vec3(.38,.19,.05);
  }
  vec3 result=mix(lit,mist,min(.98,mistAmount));
  result+=vec3(1.,.59,.23)*veil*lowSun*smoothstep(.01,.39,fog)*.26;
  if(nightAmount>.001){
    float moonHaze=pow(max(0.,dot(ray,moonDir)),9.)*lunarPower;
    result+=vec3(.047,.075,.126)*moonHaze*smoothstep(.04,.44,fog);
    result+=vec3(.014,.023,.042)*nightAmount*(1.-mistAmount);
    if(col.r<-.5&&col.b<=1.)result+=vec3(.035,.044,.055)*nightAmount*(1.-mistAmount)*(1.-gravelMargin);
  }
  gl_FragColor=vec4(result,1.);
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

// Bake canopy and contact shade once. Project the crown layer along the
// current sun direction, keeping the root layer anchored at each trunk.
function bindCanopy(){
 const size=mobile?1024:2048;
 const map=document.createElement('canvas');map.width=map.height=size;
 const brush=map.getContext('2d');
 brush.fillStyle='#000';brush.fillRect(0,0,size,size);
 brush.scale(size/960,size/960);brush.translate(480,480);
 brush.globalCompositeOperation='lighter';
 for(const [x,z,h,type] of forests){
  const r=h*(type?.264:.17),phase=skyHash(x+4*z)*TAU;
  // Blue stores woodland cover. Overlapping crowns accumulate a deeper floor.
  const skirt=h*(type?.48:.40);
  const cover=brush.createRadialGradient(x,z,0,x,z,skirt);
  cover.addColorStop(0,'rgba(0,0,255,1)');
  cover.addColorStop(.52,'rgba(0,0,255,.72)');
  cover.addColorStop(1,'rgba(0,0,255,0)');
  brush.fillStyle=cover;brush.fillRect(x-skirt,z-skirt,skirt*2,skirt*2);
  brush.fillStyle='rgba(0,200,0,.8)';
  brush.beginPath();brush.arc(x,z,r*.58,0,TAU);brush.fill();
  brush.fillStyle='rgba(255,24,0,.83)';
  brush.beginPath();
  for(let i=0;i<16;i++){
   const a=phase+i*TAU/16,d=r*(.71+.44*skyHash(i+x-z));
   brush.lineTo(x+d*cos(a),z+d*sin(a));
  }
  brush.fill();
 }
 // Bake contact under the same rails and posts used by collision checks.
 // Gaps remain unpainted at gates. Reuse green, leaving crowns and soil alone.
 brush.save();
 brush.lineCap='round';
 for(const [x,z,u,v] of fences){
  const count=Math.ceil(Math.hypot(u-x,v-z)/4);
  brush.strokeStyle='rgba(0,116,0,.62)';
  brush.lineWidth=.64;
  brush.beginPath();brush.moveTo(x,z);brush.lineTo(u,v);brush.stroke();
  brush.fillStyle='rgba(0,210,0,.88)';
  for(let i=0;i<=count;i++){
   brush.beginPath();
   brush.arc(mix(x,u,i/count),mix(z,v,i/count),.52,0,TAU);
   brush.fill();
  }
 }
 for(const b of buildings){
  brush.save();
  brush.translate(b.x,b.z);brush.rotate(b.angle);
  brush.strokeStyle='rgba(0,225,0,.83)';
  brush.lineWidth=1.28;
  brush.strokeRect(-b.w*.5,-b.d*.5,b.w,b.d);
  brush.restore();
 }
 brush.restore();
 for(const [x,z,r] of stoneFeet){
  const shade=brush.createRadialGradient(x,z,0,x,z,r);
  shade.addColorStop(0,'rgba(0,255,0,1)');shade.addColorStop(.58,'rgba(0,245,0,.92)');shade.addColorStop(1,'rgba(0,200,0,0)');
  brush.fillStyle=shade;brush.fillRect(x-r,z-r,r*2,r*2);
 }
 gl.activeTexture(gl.TEXTURE2);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.uniform1i(gl.getUniformLocation(prog,'canopy'),2);
 gl.activeTexture(gl.TEXTURE0);
}

// Bake a horizon for each pool from the same trees that the rider sees.
// One wraparound strip per pond. Alpha is coverage, kept transparent above
// the crowns so that the time-of-day sky can show through.
function bindTreeReflections(){
 const sheet=document.createElement('canvas'),w=512,h=128;
 sheet.width=w;sheet.height=h*ponds.length;
 const g=sheet.getContext('2d');
 for(let i=0;i<ponds.length;i++){
  const p=ponds[i];
  g.save();g.translate(0,i*h);g.beginPath();g.rect(0,0,w,h);g.clip();
  const trees=[];
  for(const [x,z,heightM,type] of forests){
   const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
   if(d<3||d>135)continue;
   trees.push({x,z,d,heightM,type,bearing:Math.atan2(dx,dz)});
  }
  trees.sort((a,b)=>b.d-a.d);
  for(const {x,z,d,heightM,type,bearing} of trees){
   const foot=height(x,z)-p.level,px=w*(.5+bearing/TAU),y0=h*(.12+Math.atan2(foot,d)*.78);
   const y1=h*(.12+Math.atan2(foot+heightM,d)*.78),span=y1-y0;
   const r=w/TAU*Math.atan2(heightM*(type?.34:.21),d);
   g.globalAlpha=.88-.55*d/135;
   for(const u of [px,px-w,px+w]){
    if(u+r<0||u-r>w)continue;
    g.fillStyle='#35362d';g.fillRect(u-r*.045,y0,Math.max(.7,r*.09),span*.81);
    g.fillStyle=type?'#425d37':'#1c4139';
    if(type){
     g.beginPath();g.ellipse(u,y1-.25*span,r,span*.26,0,0,TAU);g.fill();
    }else{
     for(let k=0;k<3;k++){
      const y=y1-span*(.36+.17*k),b=r*(.55+.22*k);
      g.beginPath();g.moveTo(u-b,y);g.lineTo(u+b,y);g.lineTo(u,y+.36*span);g.fill();
     }
    }
   }
  }
  g.restore();
 }
 gl.activeTexture(gl.TEXTURE3);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.uniform1i(gl.getUniformLocation(prog,'treeReflection'),3);
 gl.uniform1f(gl.getUniformLocation(prog,'poolCount'),ponds.length);
 gl.activeTexture(gl.TEXTURE0);
}

// Adapted from Medvind apps/web/canopy-life.ts. Build only nearby
// shafts and airborne insects, sharing the opaque pass's depth buffer.
let forestGlints=null;
function drawForestLight(eye,target){
 const [sx,sy,sz]=atmosphere.sun;
 const daylight=smoothUnit((sy-.005)/.13)*(1-atmosphere.night)*(1-rainAmount)*(1-.72*atmosphere.cover);
 if(daylight<.01)return 0;
 if(!forestGlints){
   const glades=[];
   for(const tree of forests){
     const [x,z,h,kind]=tree,seed=skyHash(x+z*13.7);
     if(seed>(kind?.82:.31))continue;
     const a=seed*142,r=Math.min(4,h*.23)*.81,u=x+r*cos(a),v=z+r*sin(a);
     if(!farmyard(u,v)&&!nearWater(u,v,.6))glades.push({tree,x:u,z:v,y:height(u,v),h:Math.min(9,h*.78),seed});
   }
   forestGlints={glades,buffer:gl.createBuffer(),vertices:new Float32Array(32*8*36)};
 }
 const {glades,buffer,vertices}=forestGlints;
 const forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
 const axis=[sx*1.52,1,sz*1.52],across=norm(cross(forward,axis));
 let n=0,count=0;
 function veil(x,y,z,dx,dy,dz,w,side,tag){
   for(const corner of [0,1,2,2,1,3]){
     const v=corner>>1,u=corner&1,r=(u-.5)*w;
     vertices[n++]=x+dx*v+side[0]*r;
     vertices[n++]=y+dy*v+side[1]*r;
     vertices[n++]=z+dz*v+side[2]*r;
     vertices[n++]=tag;vertices[n++]=u;vertices[n++]=v;
   }
 }
 for(const {tree,x,z,y,h,seed} of glades){
   const dx=x-eye[0],dz=z-eye[2],d2=dx*dx+dz*dz;
   if(d2>=34*34||dx*forward[0]+dz*forward[2]<-5)continue;
   const d=Math.sqrt(d2);
   if(treeVisibility(tree,eye)<2)continue;
   const strength=daylight*smoothUnit((d-4)/4)*(1-smoothUnit((d-18)/16));
   if(strength<.01)continue;
   veil(x,y+.04,z,axis[0]*h,h,axis[2]*h,1.65+seed*1.52,across,9+strength*(.8+.2*sin(natureClock*1.7+seed*89)));
   for(let j=0;j<(mobile?4:7);j++){
     const s=(seed*97+j*.618)%1,t=natureClock*(1.1+s)+s*67;
     const k=.78+s*1.72+.17*sin(t*1.76)+.09*sin(3.2*t);
     const w=clamp(d*.007,.037,.106);
     const u=x+axis[0]*k+.58*cos(t)+.15*sin(3.7*t)+.035*atmosphere.windPower*sin(.73*t),v=z+axis[2]*k+.42*sin(t*1.24);
     veil(u-up[0]*w*.5,y+k-up[1]*w*.5,v-up[2]*w*.5,up[0]*w,up[1]*w,up[2]*w,w,right,11+strength*(.64+.36*sin(t*9)));
   }
   if(++count>=(mobile?14:32))break;
 }
 if(n){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,n),gl.DYNAMIC_DRAW);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   gl.depthMask(false);draw(buffer,n/6);gl.depthMask(true);gl.disable(gl.BLEND);
 }
 return count;
}
