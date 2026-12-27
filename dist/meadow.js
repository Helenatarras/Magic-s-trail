'use strict';
const LIMIT=420,softLandmarks=[];
const places=[
  [102,126,'Näckrosdammen'],[-95,85,'Rävudden'],[328,244,'Stenringen'],
  [-340,239,'Björkbacken'],[12,-348,'Väderkvarnen'],[-307,-243,'Ljungheden'],
  [332,-120,'Tallhöjden'],[62,351,'Utsikten']
];
// Medvind club-nature.ts: crooked trunks, branch collars, horizontal
// pine shelves and draping birch sprays. Independent seeds keep all the
// existing riding positions and fence clearances intact.
function landmarkTree(x,z,h,pine){
 if(pine)for(let k=0;k<46;k++)rand(); // same stream as the previous fir
 const tree=[x,z,h,pine?0:1,pine?'pine':'birch'];
 forests.push(tree);obstacles.push({x,z,r:pine?.55:.38});
 if(software)return;
 const seed=x*17+z*31,roll=k=>skyHash(seed+k),y=height(x,z),angle=roll(2)*TAU;
 const trunk=f=>{
  const lean=(pine?1.32:.78)*f*f;
  return [x+cos(angle)*lean+.12*sin(7*f),y+h*f,z+sin(angle)*lean+.17*sin(5*f)];
 };
 const base=pine?rgba(91,58,43):rgba(198,191,169);
 const tip=pine?rgba(172,100,62):rgba(241,234,208);
 const width=f=>(pine?.34:.24)*(1-.9*f);
 flareRoots(x,z,h);
 const start=meshCount();
 for(let i=0;i<7;i++){
  const f=i/7,b=blend3(base,tip,smoothUnit((f-.13)/.52));
  tube(trunk(f),trunk(f+1/7),width(f),width(f+1/7),[b[0],-b[1],b[2]],8);
 }
 // Short, broken patches of dark outer bark follow the taper.
 for(let i=0;i<42;i++){
  const f=.01+roll(10+i)*.44,a=i*2.4,r=width(f)+.006;
  const [u,b,v]=trunk(f),L=pine?.15+roll(i)*.56:.025+roll(i)*.08;
  const mark=(d,j)=>[u+r*cos(a+d),b+L*j,v+r*sin(a+d)];
  quad(mark(-.37,.32),mark(.18,0),mark(.5,.75),mark(-.21,1),pine?rgba(63,41,33):rgba(63,58,52),false);
 }
 const trunkEnd=meshCount();
 const low=pine?rgba(39,84,66):rgba(77,119,52),high=pine?rgba(101,149,72):rgba(167,186,66);
 for(let i=0;i<12;i++){
  const f=i/11,a=i*2.4+angle+roll(81+i)*.46,dx=cos(a),dz=sin(a);
  const mid=(pine?.47:.36)+f*(pine?.47:.59)+roll(27+i)*.035;
  const r=(1-.81*f)*(pine?2.45:1.75)*(.94+roll(i)*.32);
  const [cx,cy,cz]=trunk(mid),start=trunk(mid-(pine?.075:.16));
  const joint=[cx+dx*r*.57,cy-.84,cz+dz*r*.57],end=[cx+dx*r,cy,cz+dz*r];
  tube(start,joint,.092-.04*f,.056,base,5);tube(joint,end,.058,.021,tip,4);
  for(let j=0;j<(mobile?2:3);j++){
   const k=i*7+j,t=a+j*2.4,d=j===0?0:.96;
   const u=end[0]+d*cos(t),v=end[2]+d*sin(t),b=cy+.46*(roll(50+k)-.5);
   const w=(j===0?1.69:1.14)*(1-.29*f),rise=w*(pine?.52:1.03);
   const tone=blend3(low,high,.16+.52*f+.26*roll(135+k));
   leafCrown(u,b,v,w,rise,tone,seed+k);
   for(let q=0;q<5;q++){
    const yaw=t+q*2.4,xx=cos(yaw),zz=sin(yaw),len=w*(1.04+roll(q+k)*.42);
    const fall=pine?.08+roll(q+k+2)*.3:.55+roll(q+k+2)*1.12;
    const P=(d,s,h)=>[u+xx*d-zz*s,b+h,v+zz*d+xx*s];
    const root=P(w*.4,0,.13),tip=P(len,0,-fall),fold=P(len*.89,.015,.04-fall*.23);
    quad(root,P(w*.86,-.24,-fall*.37),tip,fold,crownTone(tone,.92),false);
    quad(root,fold,tip,P(w*.82,.24,-fall*.4),crownTone(tone,1.14),false);
   }
  }
 }
 treeRanges.push({tree,start,trunkEnd,end:meshCount()});
}
// Meadow tufts from Medvind club-nature.ts. Nearby blossoms share
// wind with the grass. Keep flowers off the rideable trail surface.
const meadowBlooms=[];
function moorPaint(x,z,c){
 const d=Math.hypot(x-places[5][0],z-places[5][1]);
 if(d>33)return c;
 const wave=sin(x*.52)+cos(z*.63+sin(x*.42));
 const patch=smoothUnit((wave+1.25)/2.47);
 const mask=1-smoothUnit((d+2*wave-13)/16);
 return blend3(c,blend3([.27,.34,.15],[.48,.35,.406],patch),mask*(.58+.39*patch));
}
function bloomPatch(x,z,seed,heath=false,shade=false){
 const roll=k=>skyHash(seed+k);
 const N=heath?9:3;
 for(let j=0;j<N;j++){
  const a=j*2.4+seed,d=roll(j+25)*(heath?.88:.51);
  const u=x+d*cos(a),v=z+d*sin(a);
  if(nearWater(u,v,.26)||nearPath(u,v,.03)||paved(u,v)||farmyard(u,v))continue;
  const b=height(u,v),h=heath?.32+.36*roll(j):.42+.32*roll(j);
  const lean=.08+.12*roll(j+7),X=u+lean*cos(a),Z=v+lean*sin(a);
  const P=(r,t,y)=>[X+r*cos(t),b+y,Z+r*sin(t)];
  const green=heath?rgba(71,86,42):rgba(94,121,56);
  const petal=heath?blend3(rgba(132,66,119),rgba(240,160,197),roll(j+11)):
    shade?blend3(rgba(127,121,204),rgba(237,229,255),roll(95)):
    [rgba(255,239,210),rgba(255,194,44),rgba(247,237,192),rgba(231,126,112)][Math.floor(roll(2)*4)];
  if(software){meadowBlooms.push([X,b,Z,h,petal,heath]);continue}
  const move=c=>[c[0],2+c[1],c[2]],base=(w)=>[u-w*sin(a),b-.04,v+w*cos(a)];
  const head=(w)=>[X-w*sin(a),b+h,Z+w*cos(a)];
  for(const w of [-1,1]){
    vertex(base(-w*.023),green);vertex(base(w*.023),green);vertex(head(w*.014),move(green));
    vertex(base(-w*.023),green);vertex(head(w*.014),move(green));vertex(head(-w*.014),move(green));
    if(!heath)break;
    tri(base(0),P(.18,a+w,.26),P(.05,a+w,h*.7),col(green,1.29),false);
  }
  if(heath){
    for(let i=0;i<3;i++){
     const y=h-.16+i*.081,r=.076-i*.012;
     const c=move(col(petal,.76+.14*i));
     const t=a+2.4*i;
     tri(P(r,t,y),P(r,t+Math.PI,y+.024),P(.01,t,y+.14),c,false);
     tri(P(r,t+1.57,y+.018),P(r,t-1.57,y+.02),P(.01,t,y+.14),c,false);
    }
  }else{
    const r=.075+.036*roll(j+30);
    for(let i=0;i<5;i++){
     const t=i*TAU/5+a;
     quad(P(0,0,h),P(r*.72,t-.62,h+.014),P(r,t,h+.044+.021*sin(t)),P(r*.72,t+.62,h+.018),move(col(petal,1-.08*cos(t))),false);
    }
    const gold=move(rgba(255,175,38));
    tri(P(.039,0,h+.016),P(.039,2.1,h+.016),P(.039,4.2,h+.016),gold,false);
  }
 }
}
// Continue the Toarp heightfield beyond the rideable map. The inner
// square follows the last DEM row, the four outer corners meet exactly.
// The compressing scale lets the entire valley fit within the far clip.
function beyondFarm(x,z){
 const span=Math.max(Math.abs(x),Math.abs(z));
 if(span<=480)return height(x,z);
 const k=span-480,edge=height(x*480/span,z*480/span);
 const roll=5*sin(.038*x+.025*z)+3*cos(.059*z-.022*x)+4*sin(.017*z-.021*x);
 return edge+(roll+15*smoothUnit((k-24)/86)+6*sin(.071*k))*smoothUnit(k/41);
}
function countryside(){
 const meadow=rgba(119,148,71),oats=rgba(205,167,84),beech=rgba(54,99,68);
 const distances=[0,5,14,24,37,54,75,97,126,164,218,285];
 for(let side=0;side<4;side++){
  function point(u,r){
   const X=u*(480+r)/480,Z=(side%2?1:-1)*(480+r);
   const x=side<2?X:Z,z=side<2?Z:X;
   return [x,beyondFarm(x,z),z];
  }
  for(let u=-480;u<480;u+=6){
   let a=point(u,0),b=point(u+6,0);
   // Seal the sub-metre differences between the two grid resolutions.
   quad(a,b,[b[0],b[1]-3,b[2]],[a[0],a[1]-3,a[2]],meadow,false);
   for(let j=1;j<distances.length;j++){
    const r=distances[j],c=point(u+6,r),d=point(u,r),seed=u+side*811+113*j;
    const field=skyHash(side*13+Math.floor((u+34)/66)*5+Math.floor(j/3));
    const base=field>.56&&j>2?oats:meadow;
    const shade=.96+.14*sin(.041*u+.73*j)+.12*field;
    quad(a,b,c,d,col(base,shade),false);
    if((j===3||j===6||j===8||j===10)&&sin(u*.064+j+side)+cos(u*.029+side)>(j===10?-3:-.46)){
     const leafy=skyHash(seed+4)>.18,steps=leafy?6:3;
     const h=(j===3?4.7:8.4)*(1+.37*sin(u*.18)+.21*skyHash(seed));
     const tone=col(beech,.65+.34*skyHash(seed+8));
     let last;
     for(let q=0;q<=steps;q++){
      const t=q/steps,low=point(u-1+8*t,r),n=skyHash(seed+q);
      const form=leafy?.36+.57*Math.sin(t*PI)+.17*n:.26+.8*(1-Math.abs(t*2-1));
      const top=[low[0],low[1]+h*form,low[2]];
      low[1]-=1.5;
      if(last){
       const color=col(tone,.92+.16*n);
       vertex(last[0],tone);vertex(low,tone);vertex(top,color);
       vertex(last[0],tone);vertex(top,color);vertex(last[1],last[2]);
      }
      last=[low,top,col(tone,.92+.16*n)];
     }
    }
    a=d;b=c;
   }
  }
 }
}
const stoneFeet=[];
// Glacial blocks with a broken crown, weathered facets and mossy footing.
function standingStone(x,y,z,h,index){
 const k=317*index+39,n=9,heading=2.4*index;
 const tilt=(skyHash(k)-.5)*.49;
 const stone=blend3(rgba(115,119,114),rgba(172,153,132),skyHash(k+14));
 const at=(i,t,r)=>{
  const a=i*TAU/n+heading;
  const scale=r*(.83+.24*skyHash(k+i)+.09*sin(8*t+i));
  return [x+scale*cos(a)+tilt*t,y+h*t,z+scale*sin(a)*.89+.16*t];
 };
 const rings=[[-.19,1.22],[.12,1.07],[.56,.96],[.88,.75],[.98,.49]].map(([f,r],j)=>
  Array.from({length:n},(_,i)=>at(i,f+(skyHash(k+19*j+i)-.5)*(j===4?.09:.18),r)));
 const tone=c=>software?c:[6+c[0],c[1],c[2]];
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  for(let layer=0;layer<4;layer++){
   const a=rings[layer][i],b=rings[layer][j],c=rings[layer+1][j],d=rings[layer+1][i];
   const shade=.79+.26*skyHash(k+i+layer*11)+.13*cos(i*TAU/n+heading);
   const face=col(layer===0?rgba(76,88,52):stone,shade*(.77+.09*layer));
   tri(a,b,c,tone(face),false);tri(c,d,a,tone(col(face,1.07)),false);
   if(layer<1||skyHash(i*17+k+layer)<.4)continue;
   const o=add(add(mul(a,.31),mul(b,.36)),mul(c,.33));
   const u=norm(sub(b,a)),v=norm(sub(c,b)),normal=norm(cross(v,u));
   const point=(p,q)=>add(add(o,mul(normal,.009)),add(mul(u,p),mul(v,q)));
   const lichen=tone(col(layer===1?rgba(109,119,57):rgba(198,190,135),shade));
   for(let q=0;q<5;q++){
    const a=2.39*q,r=.04+.06*skyHash(q+11*i+k),s=.16*cos(a),t=.14*sin(a);
    quad(point(s-r,t),point(s,t+r*.51),point(s+r,t),point(s,t-r*.6),lichen,false);
   }
  }
  tri(rings[4][i],rings[4][j],[x+tilt,y+h*1.03,z+.16],tone(col(stone,1.18)),false);
 }
 stoneFeet.push([x,z,1.7]);
}
function lookout(x,y,z){
 const wood=rgba(126,91,58),rail=rgba(187,151,98),end=rgba(76,50,37);
 const P=(u,h,v)=>[x+u,y+h,z+v];
 const brace=(a,b,r)=>tube(P(...a),P(...b),r,r,wood,5);
 for(const side of [-1,1]){
  for(const other of [-1,1]){
   const u=side*1.6,v=other*1.6;
   box(x+u,y-.9,z+v,.24,6.45,.24,bark);
   box(x+u,y-.4,z+v,.41,.81,.41,rgba(97,95,84));
   brace([u,2.7,v],[u,3.83,v*.31],.105);
   brace([u,2.7,v],[u*.31,3.83,v],.105);
   box(x+u,y+4.09,z+v,.3,.18,.3,end);
  }
  for(const h of [4.42,4.92,5.39]){
   box(x+side*1.6,y+h,z,.11,.11,3.32,rail);
   box(x,y+h,z+side*1.6,3.32,.11,.11,rail);
  }
  for(let k=-1;k<=1;k++){
   box(x+side*1.6,y+4,z+k*.75,.09,.92,.09,wood);
   box(x+k*.75,y+4,z+side*1.6,.09,.92,.09,wood);
  }
  box(x+side*.66,y-.19,z-1.77,.12,4.37,.15,wood);
 }
 for(let i=0;i<11;i++)box(x,y+.24+i*.34,z-1.79,1.36,.1,.15,rail);
 for(let i=0;i<14;i++)box(x-1.82+i*.28,y+3.89,z,.269,.18,4,col(wood,1+.12*sin(i)));
 const top=P(0,7,0);
 for(let i=0;i<4;i++){
  const corner=j=>P(3.21*cos(PI/4+j*PI/2),5.48,3.21*sin(PI/4+j*PI/2));
  const a=corner(i),b=corner(i+1);
  tri(a,b,top,rgba(151,65,41));tube(a,b,.11,.11,end,5);
  tube(a,top,.09,.061,rgba(106,53,37),5);
 }
 stoneFeet.push([x,z,3.5]);
}
function millHouse(x,y,z){
 const trim=rgba(228,211,174),oak=rgba(95,65,41),iron=rgba(61,62,54),red=rgba(135,54,39);
 const post=(u,v,r1,r2,c)=>tube([x,y+u,z],[x,y+v,z],r1,r2,c,16);
 post(-.85,.61,3.28,3.04,rgba(117,111,97));
 post(.58,7.85,3.01,1.97,rgba(206,180,133));
 post(.55,.74,3.1,3.07,oak);
 post(7.7,8.05,2.38,2.49,oak);
 post(8.04,9.18,2.58,2.01,red);
 post(9.18,10.56,2.01,.31,rgba(158,65,38));
 post(10.49,10.76,.39,.17,iron);
 for(let k=0;k<16;k++){
  const t=k*TAU/16,c=cos(t),s=sin(t);
  tube([x+3.01*c,y+.69,z+3.01*s],[x+2*c,y+7.82,z+2*s],.043,.038,rgba(145,102,68),4);
  tube([x+2.6*c,y+8.08,z+2.6*s],[x+2.04*c,y+9.2,z+2.04*s],.037,.033,rgba(170,72,48),4);
 }
 for(let i=0;i<8;i++){
  const a=i*TAU/8,t=cos(a),s=sin(a);
  const P=(u,h,r)=>[x+t*r-s*u,y+h,z+s*r+t*u];
  const panel=(w,h,lo,depth,c)=>quad(P(-w,lo,depth),P(w,lo,depth),P(w,lo+h,depth-h*.143),P(-w,lo+h,depth-h*.143),c,false);
  panel(.46,1.15,4,2.6,trim);
  panel(.36,.95,4.1,2.61,rgba(48,68,72));
  panel(.031,.95,4.1,2.631,trim);
  panel(.36,.053,4.6,2.55,trim);
 }
 box(x,y-.07,z+2.92,1.82,2.74,.19,trim);
 for(let i=0;i<9;i++)box(x+(i-4)*.174,y,z+3.028,.168,2.48,.085,col(oak,.83+.14*sin(i*7)));
 for(let h of [.31,2.12])box(x,y+h,z+3.09,1.57,.14,.08,oak);
 tube([x-.67,y+.39,z+3.1],[x+.67,y+2.1,z+3.1],.074,.074,oak,4);
 box(x-.54,y+1.23,z+3.17,.09,.22,.07,iron);
 tube([x,y+6.7,z+1.75],[x,y+6.7,z+3.8],.34,.26,oak,10);
 stoneFeet.push([x,z,4.5]);
}
function outerForest(){
 let n=128;
 const roll=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<920;i++){
   const x=roll()*870-435,z=roll()*870-435;
   if(Math.max(Math.abs(x),Math.abs(z))<282||places.some(([u,v])=>Math.hypot(u-x,v-z)<13))continue;
   if(sin(x*.07)+cos(z*.066)<-.75)continue;
   if(i%6===0)leafTree(x,z,9+roll()*7);else fir(x,z,10+roll()*13);
 }
 if(!software)countryside();
 for(let i=0;i<4*46*2;i++)roll(); // keep subsequent landmark seeds unchanged
 for(let [x,z,name] of places){
   const y=height(x,z);
   if(software){data=[];transform=p=>p}
   if(name==='Väderkvarnen'){
     millHouse(x,y,z);
     obstacles.push({x,z,r:3.3});
   }else if(name==='Stenringen'){
     for(let i=0;i<9;i++){
       let u=x+8*cos(i*TAU/9),v=z+8*sin(i*TAU/9),b=height(u,v);
       standingStone(u,b,v,2+roll()*2,i);
       obstacles.push({x:u,z:v,r:1});
     }
   }else if(name==='Utsikten'){
     lookout(x,y,z);
     obstacles.push({x,z,r:2.2});
   }else if(name==='Björkbacken'||name==='Tallhöjden'){
     for(let i=0;i<12;i++){
       const u=x+sin(i*2.39)*(7+i),v=z+cos(i*2.39)*(7+i),b=height(u,v);
       const pine=name==='Tallhöjden';
       landmarkTree(u,v,pine?17+roll()*7:11+skyHash(u+v)*3,pine);
     }
   }
   if(software){softLandmarks.push({x,z,mesh:data});data=[];transform=null}
   const heath=name==='Ljungheden',shade=name==='Tallhöjden'||name==='Björkbacken';
   // Use a dedicated stream so flower quality cannot shift trees or wildlife.
   for(let j=0;j<(heath?275:72);j++){
     const k=x*31+z*13+j*111,angle=skyHash(k)*TAU,r=Math.sqrt(skyHash(k+1))*(heath?19:13);
     const u=x+cos(angle)*r,v=z+sin(angle)*r;
     if(heath&&sin(u*.52)+cos(v*.63+sin(u*.42))<-.72)continue;
     bloomPatch(u,v,k,heath,shade);
   }
   if(!software)for(let j=0;j<400;j++)roll();
 }
}
function drawMill(){
 const [x,z]=places[4],y=height(x,z)+6.7;
 if(Math.hypot(x-state.x,z-state.z)>235)return;
 for(let j=0;j<4;j++){
   const a=natureClock*.42+j*PI/2;
   const P=(u,v)=>[x+cos(a)*u-sin(a)*v,y+sin(a)*u+cos(a)*v,z+3.5];
   tube(P(0,0),P(6,0),.14,.08,bark,5);
   const rail=(u,v)=>{const p=P(u,v);p[2]+=.044;return p};
   for(let i=0;i<7;i++){
    const u=1+i*5/7,v=u+5/7,w=t=>.28+.132*t;
    quad(P(u,0),P(v,0),P(v,w(v)),P(u,w(u)),col(rgba(252,231,184),i%2?.94:1),false);
    quad(rail(v-.043,0),rail(v,0),rail(v,w(v)+.15),rail(v-.043,w(v)+.15),bark,false);
   }
   tube(rail(1,.41),rail(6,1.07),.038,.029,bark,4);
 }
}
const fieldNotes=[
 'Vid strandkanten flyter näckrosorna i små grupper.',
 'Håll utkik efter en räv mellan vattnet och träden.',
 'Nio stenar står i en cirkel. Prova att rida in i mitten.',
 'Titta upp mellan de ljusa björkstammarna.',
 'Stanna en stund och följ kvarnvingarna med blicken.',
 'När vädret är milt fladdrar fjärilar över ljungen.',
 'Här hörs vinden i tallarna.',
 'Titta efter den blågula vimpeln högst upp på tornet.'
];
function outingDetails(index){
 const [x,z]=places[index];
 if(index===7){
   const y=height(x,z)+6.9;
   tube([x,y,z],[x,y+2.35,z],.05,.035,bark,5);
   const point=(u,v)=>[x+u*2.35,y+2.18-.26*u+v*(1-u),z+.29*u*sin(9*u-natureClock*4)];
   for(let j=0;j<10;j++){
     const a=j/10,b=(j+1)/10;
     quad(point(a,0),point(a,-.88),point(b,-.88),point(b,0),j<3?rgba(249,202,73):rgba(41,104,161),false);
   }
 }
 if(index===5&&rainAmount<.35&&atmosphere.night<.4){
   for(let j=0;j<12;j++){
     const t=natureClock*(.82+.13*sin(j))+j*3.1;
     const u=x+6*sin(8*j)+1.4*cos(t),v=z+7*cos(2.4*j)+sin(t*1.7);
     const y=height(u,v)+.93+.26*sin(t*3);
     const f=.7+.65*sin(24*natureClock+j*4);
     const wing=j%2?rgba(251,187,78):rgba(220,237,254);
     for(const side of [-1,1]){
       const w=.13*cos(f)*side,h=.13*sin(f);
       quad([u,y,v-.05],[u+w,y+h,v-.08],[u+w*1.12,y+h,v+.065],[u,y,v+.04],wing,false);
     }
   }
 }
}
function drawOutings(){
 for(const i of [5,7]){
   const [x,z]=places[i];
   if(Math.hypot(state.x-x,state.z-z)<(i===7?160:28))outingDetails(i);
 }
}
let excursionGoal='';
function excursionPoint(name){
 if(name==='Stallet')return [FINISH.x,FINISH.z,name];
 return places.find(p=>p[2]===name);
}
function nearbyPlace(x,z){
 return places.find(([u,v])=>(x-u)**2+(z-v)**2<144)?.[2];
}
function excursionLabel(){
 const target=excursionPoint(excursionGoal);
 if(!target)return nearbyPlace(state.x,state.z)||horseName()+' · Fri ridning';
 const remaining=outingRoute.distance();
 if(remaining!==null)return target[2]+' · '+remaining+' m längs vägen';
 const dx=target[0]-state.x,dz=target[1]-state.z;
 const turn=headingDiff(Math.atan2(dx,dz),state.heading);
 const arrow=Math.abs(turn)>2.6?'↓':turn>1.1?'←':turn< -1.1?'→':turn>.24?'↖':turn<-.24?'↗':'↑';
 return arrow+' '+target[2]+' · '+Math.round(Math.hypot(dx,dz))+' m';
}
function updateExcursions(){
 const list=$('#excursion');
 list.replaceChildren(new Option('Ingen vägvisning',''),new Option('Hem till stallet','Stallet'));
 for(const [,,name] of places)list.add(new Option((ridePrefs.visited.includes(name)?'✓ ':'')+name,name));
 list.value=excursionGoal;
 $('#journalTitle').textContent='Helenas utflyktsbok · '+ridePrefs.visited.length+'/'+places.length;
 const entries=$('#journalEntries');
 entries.replaceChildren();
 places.forEach(([x,z,name],index)=>{
   const seen=ridePrefs.visited.includes(name);
   const entry=document.createElement('li');
   const title=document.createElement('button');
   title.textContent=(seen?'✓ ':'◇ ')+name;
   title.type='button';
   title.setAttribute('aria-label','Visa vägen till '+name);
   title.onclick=()=>{
     list.value=name;
     list.dispatchEvent(new Event('change'));
     $('#journal').open=false;
     list.focus();
   };
   entry.append(title);
   const note=document.createElement('p');
   const firstHorse=ridePrefs.firstVisit?.[name];
   const withHorse=seen&&Object.hasOwn(HORSES,firstHorse)?'Hit red du först med '+HORSES[firstHorse].name+'. ':'';
   note.textContent=seen?withHorse+fieldNotes[index]:Math.round(Math.hypot(x-state.x,z-state.z))+' m fågelvägen';
   entry.append(note);
   entries.append(entry);
 });
}
function discover(){
 if(freeRide&&excursionGoal){
   const p=excursionPoint(excursionGoal);
   if(p&&Math.hypot(state.x-p[0],state.z-p[1])<(excursionGoal==='Stallet'?3:12)){
     if(guideOn){
       state.speed=0;selectGait(0);guideOn=false;trailChoice=null;refreshTrailUI();
     }
     if(ridePrefs.visited.includes(excursionGoal)||excursionGoal==='Stallet')notice('Framme vid '+excursionGoal);
     outingRoute.reset();
     excursionGoal='';
     saveRide();
   }
 }
 if(guideOn&&!freeRide)return;
 const visited=ridePrefs.visited;
 for(let [x,z,name] of places){
   if(!visited.includes(name)&&Math.hypot(x-state.x,z-state.z)<12){
     visited.push(name);
     ridePrefs.firstVisit={...ridePrefs.firstVisit,[name]:horseKey};
     storePrefs();
     notice(visited.length===places.length?'Alla åtta platser upptäckta!':name+' · '+visited.length+'/8 upptäckta');
     if(freeRide)showHint(fieldNotes[places.findIndex(p=>p[2]===name)],4600);
   }
 }
 if(Math.max(Math.abs(state.x),Math.abs(state.z))>LIMIT-9&&natureClock>edgeHint){
   showHint('Vid kartans kant · vänd in mot dalen',2300);edgeHint=natureClock+5;
 }
}
let edgeHint=0;
function mapPlaces(){
 mc.save();mc.textAlign='center';mc.font='bold 6px Arial';
 const dest=freeRide&&excursionPoint(excursionGoal);
 if(dest){
   const at=mapxy(dest[0],dest[1]);
   mc.beginPath();mc.arc(...at,7,0,TAU);mc.lineWidth=2;mc.strokeStyle='#fff5ae';mc.stroke();
 }
 for(const [x,z,name] of places){
   const [u,v]=mapxy(x,z),seen=ridePrefs.visited.includes(name);
   mc.fillStyle=seen?'#a6efb0':'#b8e3ff';mc.strokeStyle='#122f38';mc.lineWidth=1.2;
   mc.beginPath();mc.moveTo(u,v-4);mc.lineTo(u+3.6,v);mc.lineTo(u,v+4);mc.lineTo(u-3.6,v);mc.closePath();mc.fill();mc.stroke();
   if(mapOpen){
     mc.lineWidth=2;mc.strokeText(name,u,v+10);mc.fillText(name,u,v+10);
   }
 }
 mc.restore();
}

// Generate a fixed world grid in small reusable patches. Never move the grass with the camera.
const meadowTiles=new Map();
function paved(x,z){return x>-15&&x<18&&z>-12&&z<21}

// Map the same occupied cells used for the woodland edge to streamed meadow
// tiles. Register individual plants once; only nearby leaves need geometry.
const understory=new Map(),thickets=[];
function indexWoodland(){
 const cells=new Set(),cell=(x,z)=>Math.floor(x/16)*1024+Math.floor(z/16);
 for(const [x,z] of forests)cells.add(cell(x,z));
 for(const [x,z,h,type] of forests){
  if(farmyard(x,z))continue;
  const edge=[[-16,0],[16,0],[0,-16],[0,16]].some(([u,v])=>!cells.has(cell(x+u,z+v)));
  const seed=x*47+z*13;
  for(let i=0;i<(edge?6:4);i++){
   const k=seed+29*i,angle=skyHash(k)*TAU,radius=1+skyHash(k+1)*h*.29;
   const a=x+radius*cos(angle),b=z+radius*sin(angle);
   if(paved(a,b)||inArena(a,b)||nearPath(a,b,.72)||nearWater(a,b,.28))continue;
   if(i<2&&skyHash(seed+12)<(edge?.64:.42)&&!nearPath(a,b,1.8)&&!nearWater(a,b,1.2)){
    const size=.67+skyHash(k+4)*.68;
    const base=height(a,b),green=type?rgba(89,133,51):rgba(51,105,66);
    thickets.push({x:a,z:b,y:base,size,green});
    if(!software){
     for(let j=0;j<3;j++){
      const bearing=angle+j*2.39,d=j===0?0:.73*size;
      const X=a+cos(bearing)*d,Z=b+sin(bearing)*d;
      const crown=height(X,Z)+size*(j===0?.85:.46);
      leafCrown(X,crown,Z,size*.81,size*.68,col(green,1.14-j*.115),k+j);
     }
    }
   }
   const key=Math.floor(a/8)*1024+Math.floor(b/8);
   if(!understory.has(key))understory.set(key,[]);
   understory.get(key).push([a,height(a,b)-.06,b,.63+skyHash(k+2)*.59,angle,edge&&type&&i%3===0]);
  }
 }
}
function woodlandLeaves(values,plants){
 for(const [x,y,z,s,phase,gold] of plants){
  const count=mobile?6:9;
  for(let i=0;i<count;i++){
   const a=phase+i*2.4,dx=cos(a),dz=sin(a),wide=.105*s;
   const size=s*(.72+.38*sin(i*1.7+phase));
   const point=(r,v,w)=>[x+dx*r*size-dz*w*wide,y+v*size,z+dz*r*size+dx*w*wide];
   const root=point(0,0,0),tip=point(.79,.43+.15*cos(i),0);
   const left=point(.39,.55,1),right=point(.39,.55,-1),vein=point(.41,.62,0);
   const tint=.85+.22*cos(a);
   const leaf=gold?[.54,.64,.19]:[.29,.53,.21];
   const face=(a,b,c,k)=>{
    const colour=col(leaf,k*tint);
    values.push(...a,...colour,...b,...colour,...c,...colour);
   };
   face(root,left,vein,.69);face(root,vein,right,.94);
   face(vein,left,tip,1.08);face(vein,tip,right,1.26);
  }
 }
}
function paintWoodland(plants,view,project){
 for(const [x,y,z,s,phase,gold] of plants){
  const base=view([x,y,z]);
  if(base[2]<1||base[2]>17)continue;
  const [a,b]=project(base);
  if(a<0||a>canvas.width)continue;
  const size=b-project(view([x,y+s,z]))[1];
  for(let i=0;i<6;i++){
   const u=cos(phase+i*2.4),h=size*(.35+.3*skyHash(i+x));
   ctx.fillStyle=skyRgb((gold?[.54,.64,.19]:[.22,.47,.21]).map((v,j)=>v*atmosphere.light[j]*(.72+i*.083)));
   ctx.beginPath();ctx.moveTo(a,b);
   ctx.quadraticCurveTo(a+size*u*.36,b-h*1.7,a+size*u*.78,b-h*.72);
   ctx.quadraticCurveTo(a+size*u*.33,b-h*1.19,a,b);ctx.fill();
  }
 }
}
function makeTile(ix,iz){
 const values=[],samples=[];
 let seed=((ix*73856093)^(iz*19349663))>>>0;
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const count=software?12:mobile?15:19;
 for(let i=0;i<count;i++)for(let j=0;j<count;j++){
   const x=8*(ix+(i+r())/count),z=8*(iz+(j+r())/count);
   const t=nearestTrail(x,z);
   const edge=t?t.d-t.seg.path.w/2:5;
   if(edge<-.05||inArena(x,z)||paved(x,z)||nearWater(x,z,-.12))continue;
   const y=height(x,z)-.028,patch=sin(x*.71+sin(z))*.5+cos(z*.53+x*.3)*.5;
   const size=(.25+r()*.24+patch*.078)*clamp(edge+.22,.18,1);
   const colour=(.52+r()*.32+patch*.19)*groundLight(x,z);
   if(software){samples.push([x,y,z,size,colour]);continue}

   const tile=Math.floor(r()*16),theta=r()*Math.PI;
   for(let k=0;k<2;k++){
     let a=theta+k*1.571,dx=.46*cos(a),dz=.46*sin(a);
     const corner=(u,v)=>values.push(x+(u*2-1)*dx,y+v*size,z+(u*2-1)*dz,
       (tile%4+u)/4,(Math.floor(tile/4)+v)/4,-1-v);
     corner(0,0);corner(1,0);corner(1,1);corner(0,0);corner(1,1);corner(0,1);
   }
 }
 const plants=understory.get(ix*1024+iz)||[];
 if(software)return {samples,plants};
 woodlandLeaves(values,plants);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
 return {buffer,count:values.length/6};
}
function meadow(eye,target,view,project){
 const X=Math.floor(eye[0]/8),Z=Math.floor(eye[2]/8),forward=norm(sub(target,eye));
 const radius=software?18:mobile?26:34;
 const palette=software?[[.58,.72,.28],[.43,.59,.26],[.31,.48,.23]].map(c=>skyRgb(c.map((v,i)=>v*atmosphere.light[i]))):null;
 for(let [key,t] of meadowTiles)if(Math.hypot(t.x-X,t.z-Z)>radius/8+3){
   if(t.buffer)gl.deleteBuffer(t.buffer);
   meadowTiles.delete(key);
 }
 const limit=Math.ceil(radius/8)+1;
 for(let x=X-limit;x<=X+limit;x++)for(let z=Z-limit;z<=Z+limit;z++){
   const dx=x*8+4-eye[0],dz=z*8+4-eye[2],d=Math.hypot(dx,dz);
   if(d>radius+5.7||dx*forward[0]+dz*forward[2]<d*.3-9)continue;
   const key=x*1024+z;
   let t=meadowTiles.get(key);
   if(!t){t=makeTile(x,z);t.x=x;t.z=z;meadowTiles.set(key,t)}
   if(!software){draw(t.buffer,t.count);continue}
   for(let [u,y,v,h,c] of t.samples){
     const root=view([u,y,v]);if(root[2]<1||root[2]>radius)continue;
     const [a,b]=project(root),[l,m]=project(view([u+.09*sin(natureClock*2+u),y+h,v]));
     if(a<0||a>canvas.width)continue;
     ctx.fillStyle=Math.abs(u-places[5][0])<35&&Math.abs(v-places[5][1])<35?
      skyRgb(moorPaint(u,v,[.52,.62,.27]).map((v,i)=>v*atmosphere.light[i]*c*1.38)):
      palette[c>.77?0:c>.56?1:2];
     const scale=b-m;
     ctx.beginPath();
     for(let k=-1;k<=1;k++){
       const base=a+k*scale*.13;
       ctx.moveTo(base-scale*.095,b);
       ctx.lineTo(l+k*scale*.29,m+Math.abs(k)*scale*(.18+.23*c));
       ctx.lineTo(base+scale*.095,b);
     }
     ctx.fill();
   }
   paintWoodland(t.plants,view,project);
 }
 if(software)for(const [x,y,z,h,c,heath] of meadowBlooms){
  if(Math.abs(x-eye[0])>24||Math.abs(z-eye[2])>24)continue;
  const top=view([x+.065*sin(natureClock*1.6+x+z),y+h,z]);
  if(top[2]<.7||top[2]>24)continue;
  const [u,v]=project(top),[a,b]=project(view([x,y,z]));
  const radius=Math.min(11,Math.max(.7,(b-v)*.14));
  ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(u,v);
  ctx.strokeStyle=skyRgb(atmosphere.light.map((v,i)=>[.29,.35,.15][i]*v));ctx.lineWidth=1;ctx.stroke();
  if(heath){
    ctx.fillStyle=skyRgb(atmosphere.light.map((v,i)=>[.31,.38,.16][i]*v));
    ctx.beginPath();ctx.moveTo(a-radius,b);ctx.lineTo(u-radius*1.5,v+radius);ctx.lineTo(u,v+radius*2.7);
    ctx.lineTo(u+radius*1.6,v+radius*.67);ctx.lineTo(a+radius*.44,b);ctx.fill();
    for(let i=0;i<3;i++){
     const w=radius*(.75-i*.17),k=v+radius*(.83-i*.85),p=u+.22*radius*sin(x+z+i*3);
     ctx.fillStyle=skyRgb(c.map((ch,j)=>ch*atmosphere.light[j]*(.69+.17*i)));
     ctx.beginPath();ctx.moveTo(p-w,k);ctx.lineTo(p,k-w*2.45);ctx.lineTo(p+w,k);ctx.lineTo(p,k+w*.24);ctx.fill();
    }
  }else{
    ctx.fillStyle=skyRgb(c.map((v,i)=>v*atmosphere.light[i]));
    ctx.beginPath();
    for(let i=0;i<10;i++){
     const angle=i*TAU/10,r=i%2?radius:radius*.43;
     ctx.lineTo(u+r*cos(angle),v+r*.56*sin(angle));
    }
    ctx.fill();
    if(radius>1.8){
     ctx.fillStyle=skyRgb(atmosphere.light.map((v,i)=>[1,.74,.15][i]*v));
     ctx.beginPath();ctx.arc(u,v,radius*.23,0,TAU);ctx.fill();
    }
  }
 }
}

// Adapted from Medvind's meadow-turf atlas for WebGL 1. Coverage and tone share a texel.
function bindTurf(){
 let n=731;
 const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 const pixels=new Uint8Array(512*512*2);
 for(let tile=0;tile<16;tile++)for(let i=0;i<54;i++){
   const x=10+rand()*108,lean=(rand()-.5)*24+(tile%4-1.5)*4;
   const h=(46+rand()*73)*(1-.5*((x-64)/60)**2),width=1.05+rand()*1.25,tone=132+rand()*122;
   for(let y=0;y<h;y++){
     const t=y/h,center=x+lean*t*t,r=width*Math.sqrt(1-t*t);
     for(let a=Math.max(2,Math.floor(center-r));a<=Math.min(125,center+r);a++){
       const k=2*((Math.floor(tile/4)*128+y)*512+(tile%4)*128+a);
       pixels[k]=Math.max(pixels[k],Math.round(255*Math.min(1,r+1-Math.abs(a-center))));
       pixels[k+1]=tone;
     }
   }
 }
 gl.activeTexture(gl.TEXTURE1);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,512,512,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,pixels);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.uniform1i(gl.getUniformLocation(prog,'turf'),1);
 gl.activeTexture(gl.TEXTURE0);
}
function flareRoots(x,z,h){
 if(software)return;
 for(let k=0;k<7;k++){
   let a=k*2.399963,len=h*(.071+.018*sin(k*17.53)),cx=cos(a),cz=sin(a);
   let tip=[x+len*cx,height(x+len*cx,z+len*cz)-.034,z+len*cz];
   let top=[x,height(x,z)+.77,z],knee=[x+cx*.45,height(x,z)+.20,z+cz*.45];
   for(let s of [-1,1]){
     let base=[x-cz*s*.22,height(x,z)-.13,z+cx*s*.22];
     tri(base,top,knee,bark);tri(base,knee,tip,brownbark);
   }
 }
}
