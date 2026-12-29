'use strict';
// Local-space joints, world-space hoof contacts. The skin is generated around the posed bones.
const equine={bones:new Map(),muscles:new Map(),feet:new Map(),release:new Map()};
function joint(name,parent,position){
 const base=equine.bones.get(parent);
 equine.bones.set(name,{parent,position,offset:base?sub(position,base.position):position});
 return position;
}
// Two rigid links with a preferred flexion direction, solved in the sagittal plane.
function hinge(a,b,l1,l2,sign){
 const dy=b[1]-a[1],dz=b[2]-a[2],d=Math.max(.001,Math.hypot(dy,dz));
 const along=clamp((l1*l1-l2*l2+d*d)/(2*d),0,l1);
 const height=Math.sqrt(Math.max(0,l1*l1-along*along))*sign;
 return [(a[0]+b[0])*.5,a[1]+(along*dy+height*dz)/d,a[2]+(along*dz-height*dy)/d];
}
// Anatomical construction plane: 200 units per metre, forward, down, lateral.
// The side outlines determine cross-sections, not camera-facing silhouettes.
function legPhase(g,fore,side){
 return g===1?(fore?.25:0)+(side>0?.5:0):g===3?(fore?.43:0)+(side>0?.21:0):(fore?.5:0)+(side>0?.5:0);
}
const hoofOffsets=[0,1,2,3].map(g=>[...new Set([false,true].flatMap(fore=>[-1,1].map(side=>legPhase(g,fore,side)%1)))]);
function sportHorse(visitor=null){
 const npc=!!visitor;
 const b=npc?HORSES.qimra:currentHorse(),small=b===HORSES.qimra,grey=b===HORSES.mirre;
 const scale=(npc?.90:b.scale)/200,wide=b.width,depth=b.length;
 const riderScale=npc?1:1/b.scale;
 const x=npc?visitor.x:state.x,z=npc?visitor.z:state.z,h=npc?visitor.h:state.heading;
 const base=ridingSurface(x,z),cp=cos(h),sp=sin(h);
 const phase=npc?visitor.moving*.55:state.phase,g=npc?1:motionGait();
 const speed=npc?visitor.weight*1.35:state.speed;
 const moving=clamp(speed/([1,1.8,4.4,8.5][g]*.85),0,1);
 const cycle=(phase/TAU)%1;
 const flight=npc?0:jumpPlan?.phase==='flight'?jumpPlan.progress:jumpTime>=0?jumpTime/1.12:0;
 const arc=Math.max(0,sin(PI*flight)),fold=arc*arc*(3-2*arc);
 const air=npc?0:state.air;
 const travel=moving*(1-fold);
 const stride=g===3?sin(phase):sin(phase*2);
 const grade=clamp(incline(x,z,h,1.45),-.31,.31);
 const pitch=grade*(1-fold)*.88+(g===3?.038*sin(phase-.5):.009*sin(2*phase))*travel+.177*sin(flight*TAU);
 const relax=npc?0:careView?.relax||0;
 const quiet=(1-moving)*(1-fold),clock=(npc||!careView?natureClock:performance.now()/1000)+(grey?3.7:small?1.9:0);
 const breath=sin(clock*(small?1.84:grey?1.68:1.55));
 const bounce=([0,2.4,6,9][g]*stride*travel)+1.4*breath*quiet;
 const lean=npc?0:state.roll*.74,curve=npc?0:state.bend*.65;
 const listen=quiet*Math.pow(.5+.5*cos(clock*(small?.74:grey?.63:.54)),10);
 const nod=(g===1?10*sin(phase*2-.5):g===3?13*sin(phase+.2):4*stride)*travel+2*breath-6*listen;
 const coat=col(grey?rgba(191,188,181):small?rgba(65,49,47):rgba(142,81,48),npc?1:1+.105*(stable.polish[horseKey]||0));
 const dark=grey?rgba(105,101,99):small?rgba(33,28,32):rgba(84,46,29);
 const mane=grey?rgba(134,127,116):rgba(26,23,27);
 const outfit=npc?defaultKit:kit();
 const walking=!npc&&stable.leading,step=sin(phase)*moving;
 const strap=strapColors[outfit.bridle],padColor=padColors[outfit.pad];
 const ink=rgba(26,24,29),leather=seatColors[outfit.saddle],steel=rgba(188,187,172),ivory=rgba(240,237,226);
 const navy=rgba(34,43,64),skin=rgba(224,167,128),gold=rgba(202,167,100);
 const near=npc||software,segments=npc?8:software?14:careView?32:mobile?18:22;
 const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const pt=(u,v,w=0)=>[u,v,w];
 const segment=(a,b,t,r,d=r)=>[...blend(a,b,t),r,d];
 const curveShift=a=>curve*(a*a*.00055+Math.max(a-105,0)**2*.0012);
 const root=p=>{
   let f=(p[0]-390)*depth,y=660-p[1]+bounce;
   const a=f*cos(pitch)-(y-265)*sin(pitch);
   y=265+(y-265)*cos(pitch)+f*sin(pitch);
   const shift=curveShift(a);
   const w=p[2]*wide+shift+y*lean;
   return [x+scale*(w*cp+a*sp),base+air+scale*(y-lean*p[2]),z+scale*(a*cp-w*sp)];
 };
 // Invert the same pitch, roll, bend and scale used to place the skin. This
 // keeps a supporting hoof fixed in world space even as the back rises or turns.
 function planted(px,pz){
   const dx=(px-x)/scale,dz=(pz-z)/scale;
   const a=dx*sp+dz*cp,across=dx*cp-dz*sp-curveShift(a);
   const h=11+clamp((ridingSurface(px,pz)-base-air)/scale,-105,105);
   const w=(across-h*lean)/(wide+lean*lean),localHeight=h+lean*w-265;
   return [390+(a*cos(pitch)+localHeight*sin(pitch))/depth,
     395+bounce-localHeight*cos(pitch)+a*sin(pitch),w];
 }
 transform=root;
 // Skin rings normal to the bone or cut on a fixed plane for the chest, neck and skull.
 function skinMesh(rows,color,axis='bone',count=segments){
   let prev;
   for(let i=0;i<rows.length;i++){
     const [u,v,w,r,d,shade=1]=rows[i],a=rows[Math.max(i-1,0)],e=rows[Math.min(rows.length-1,i+1)];
     const angle=axis==='long'?0:axis==='up'||axis==='haunch'&&i<5?PI/2:Math.atan2(e[1]-a[1],e[0]-a[0]);
     const du=-sin(angle),dv=cos(angle),row=[];
     for(let j=0;j<count;j++){
       const t=TAU*j/count,s=sin(t),c=cos(t);
       const p=[u+du*r*s,v+dv*r*s,w+d*c];
       const top=-dv*s,side=Math.abs(c);
       const light=.59+.32*side+.33*top+.12*du*s+.18*Math.pow(Math.max(0,side*.77+top*.64),16);
       const pigment=typeof color==='function'?color(i,s,c,p):color;
       // As the chest and croup close, their normals point fore and aft.
       // Fade the radial highlights to avoid a star-shaped pinch at either end.
       const value=axis==='long'?mix(.875,light,smoothUnit(d/56)):light;
       row.push([p,col(pigment,Math.max(.4,value)*shade)]);
     }
     if(prev)for(let j=0;j<count;j++){
       const k=(j+1)%count;
       vertex(...prev[j]);vertex(...prev[k]);vertex(...row[k]);vertex(...prev[j]);vertex(...row[k]);vertex(...row[j]);
     }
     prev=row;
   }
 }
 const bead=(a,r,d,c)=>ell(...a,r,d,r,c,0,near?6:9,5);
 function cord(points,r,c,n=5){
   for(let i=1;i<points.length;i++)tube(points[i-1],points[i],r,r,c,n);
 }
 function record(name,parent,p){
   if(!npc)joint(name,parent,root(p));
   return p;
 }
 record('pelvis',null,pt(255,366));
 record('lumbar','pelvis',pt(311,330));record('thorax','lumbar',pt(392,325));
 record('withers','thorax',pt(467,296));
 const belly=small?8:grey?-4:0;
 const barrel=[[180,390,392,4],[186,366,423,26],[198,348,446,45],[216,333,458,61],
 [242,324,465,72],[268,319,463,76],[290,317,459,74],[322,321,469,74],[360,323,480,79],
 [400,316,484,81],[437,302,482,78],[468,295,478,76],[500,303,475,73],[530,322,467,64],
 [550,343,456,53],[568,363,444,40],[577,388,426,22],[579,408,408,0]];
 skinMesh(barrel.map(([u,top,bot,r])=>{
   const y=bot+belly*clamp(1-Math.abs(397-u)/166,0,1);
   return [u,(top+y)/2,0,(y-top)/2,r+sin(clock*2.4)*1.3*clamp(r/40,0,1)];
 }),coat,'long');
 // The neck arches from the withers and extends independently as the horse jumps.
 const neckPoint=(u,v,w=0)=>{
   const weight=clamp((338-v)/99,0,1);
   return [u+weight*fold*32,v+weight*(nod+fold*9+relax*(small?17:grey?13:24)),w];
 };
 record('neck','withers',neckPoint(553,266));
 const neck=[[426,555,383,44],[439,559,335,62],[459,565,301,59],[490,573,276,51],
 [519,589,255,44],[548,607,238,37],[573,626,228,27],[597,627,224,17],[610,617,223,3]];
 skinMesh(neck.map(([l,r,v,d])=>[...neckPoint((l+r)/2,v),(r-l)/2,d]),coat,'up');
 // Follow the crest even as the poll stretches for a jump or drops for a pat.
 const crest=(t,lift=0,w=0)=>{
   const i=Math.min(7,Math.floor(t)),[u,,v]=neck[i],[u2,,v2]=neck[i+1];
   return neckPoint(mix(u,u2,t-i)-lift*(.72-.072*t),mix(v,v2,t-i)-lift,w);
 };
 const hair=grey?rgba(158,152,144):small?rgba(35,28,30):rgba(32,26,28);
 const detail=!near&&(state.first||photoMode||careView);
 skinMesh(Array.from({length:15},(_,j)=>[...crest(1.7+.445*j,1),j===0||j===14?2:5,6]),hair,'bone',6);
 if(!grey&&!small){
   // Button braids sit above a continuous plait. Vary their spacing by arc length.
   for(let i=0;i<10;i++){
     const t=1.98+.59*i;
     const a=crest(t,5);
     ell(...a,7.4,6.8,8.2,col(hair,i%2?1.14:1.04),-.36,detail?10:7,detail?6:4);
     if(detail){
       const shine=rgba(66,51,46);
       cord([crest(t-.16,6,-6),crest(t-.09,10,-4),crest(t+.02,11,0),crest(t+.12,9,5),crest(t+.16,6,7)],.82,shine,4);
       cord([crest(t+.02,5,-8),crest(t+.14,8,-4),crest(t+.21,9,0)],.74,rgba(49,39,39),4);
     }
   }
 }else{
   // Mirre wears a short pale mane. Qimra's longer locks fall to one side.
   const locks=detail?32:17;
   for(let i=0;i<locks;i++){
     const t=1.98+5.88*i/locks,q=sin(i*4.78),k=cos(i*3.13);
     const wave=travel*sin(phase-t*.9)*3+sin(clock*1.6+t)*1.3;
     const len=(grey?8:19)*(1+.22*q)*Math.min(1,(8.5-t)*.64);
     const w=grey?3+k*4:6+k*2,side=grey?1:-1;
     const strand=col(hair,1.08+.22*q+.11*k);
     skinMesh([
       [...crest(t,-1,0),5,7],
       [...crest(t-.06,7,side*w*.5),5,6],
       [...crest(t-.25,9+q*2,side*(w+4)),4,4],
       [...crest(t-.34-.06*q,6-len*.21+wave,side*(w+len*.75+wave)),3,3],
       [...crest(t-.52-.12*k,2-len*.7+wave,side*(w+len+wave)),.3,.3]
     ],strand,'bone',5);
   }
 }
 const poll=record('poll','neck',neckPoint(620,242));
 const headAngle=.092*relax-.27*fold-.025*travel*sin(phase)+(grey?-.06:0);
 function head(u,v,w=0){
   const dx=u-620,dy=v-242;
   return [poll[0]+dx*cos(headAngle)-dy*sin(headAngle),poll[1]+dx*sin(headAngle)+dy*cos(headAngle),w];
 }
 record('nose','poll',head(654,377));
 cord([head(606,246,-23),head(604,229,-16),head(608,219,0),head(604,229,16),head(606,246,23)],3.3,strap);
 const skull=[[617,226,4,5],[618,231,20,20],[623,242,31,27],[626,260,38,31],[628,279,40,33],
 [630,296,39,33],[633,311,36,31],[638,325,31,27],[644,339,26,23],[649,357,24,22],
 [652,369,24,23],[653,382,22,22],[653,391,16,16],[653,394,5,6]];
 skinMesh(skull.map(([u,v,r,d])=>[...head(u,v),r,d]),(i,s,c)=>{
   if(i>=10){if(b.blaze&&s<-.72)return rgba(187,151,145);return grey?rgba(100,96,98):rgba(52,42,42);}
   // Maggie's recognisable broad blaze, tapering to her pale muzzle.
   if(b.blaze&&s<-(i<5?.58:i<8?.72:.78)&&i>=2)return ivory;
   return i===9?dark:coat;
 },'up');
 for(const side of [-1,1]){
   const H=(u,v,d)=>head(u,v,side*d);
   const flick=quiet*Math.pow(.5+.5*cos(clock*1.15+side*1.8),32);
   const ear=side*10+2*sin(clock*2+side)-flick*20+listen*7-relax*(small?23:12);
   skinMesh([[620,248,17,11,8],[622,232,20,10,7],[625+ear,218,23,7,5],[629+ear,205,27,1,1]]
     .map(([u,v,w,r,d])=>[...H(u,v,w),r,d]),grey?dark:ink,'bone',8);
   if(detail){
     tri(H(612,232,20),H(620+ear,212,26),H(614,229,24),grey?coat:dark,false);
   }
   tri(H(623,231,26),H(627+ear,211,28),H(630,232,25),rgba(83,58,51),false);
   const blink=Math.max(relax*(grey?.98:.81),Math.pow(.5+.5*cos(clock*1.37),360));
   ell(...H(635,291,32),8,5.1-4.45*blink,3.8,ink,0,12,6);
   if(blink<.4){
     if(careView&&!npc){
       ell(...H(635,291,35),5.6,4.1,1.7,rgba(102,61,31),0,11,6);
       ell(...H(635,291,36),4.6,2.4,1.4,ink,0,11,5);
       bead(H(632,293,37),.58,.48,ivory);
     }
     bead(H(638,289,careView&&!npc?37:35),1.4,1.28,ivory);
   }
   ell(...H(664,369,21),6.4,8.1,3.4,ink,0,8,4);
   cord([H(640,379,19),H(652,382,22),H(670,381,12)],1.35,ink);
   cord([H(608,237,20),H(604,266,28),H(614,311,31),H(625,337,23),H(630,355,20)],outfit.bridle===2?5:3.3,strap);
   // Follow the radius of the forehead all the way across the blaze.
   const brow=Array.from({length:8},(_,i)=>{
     const a=-.54+(PI/2+.54)*i/7;
     return H(626+41*sin(a),265+2*sin(a),34*cos(a));
   });
   cord(brow,4,strap);
   cord(brow.map(([u,v,w])=>[u+(u-626)*.053,v+2.6,w*1.07]),.92,gold);
   if(careView&&!npc){
     for(const p of brow.slice(1,-1))bead([p[0]+(p[0]-626)*.09,p[1],p[2]*1.106],1.22,1.25,gold);
   }
   cord([H(620,343,15),H(639,346,25),H(660,346,22),H(673,346,0)],outfit.bridle===2?6:3.8,strap);
   const ring=Array.from({length:11},(_,i)=>H(627+8*cos(i*TAU/10),352+8*sin(i*TAU/10),24));
   cord(ring,1.55,outfit.bridle===1?gold:steel);
   bead(H(615,312,34),2.6,3,gold);
 }
 // The dock leads the tail, whose individual locks trail behind the gait.
 const lift=travel*30+fold*43+(grey?14:0);
 const swish=quiet*Math.pow(.5+.5*cos(clock*(grey?.91:small?.82:.7)),8);
 const sway=4*sin(clock*1.9)+15*travel*sin(phase-.8)+swish*58*sin(clock*5.4);
 for(let k=0;k<(near?4:11);k++){
   const delta=sin(2.4*k),q=cos(k*2.4);
   const tail=[[218,346,0,8],[182,355,0,12],[157,384-lift*.49,4,12],[143-lift*.39,439-lift*.78,8,14],
    [134-lift*.61,499-lift,11,15],[120-lift,544-lift,14,13],[89-lift,569-lift,18,8],[54-lift+q*21,584-lift+delta*12,13,1]];
   skinMesh(tail.map(([u,v,w,r],i)=>[u+delta*w,v+sin(i+phase*.6+k)*w*.36,q*w+sway*i/7,r*.9,r*.85]),col(mane,.78+.45*(q+1)), 'bone',5);
 }

// A walk has four beats. Trot pairs the diagonals. In canter the leading fore lands last.
 const duty=[.62,.61,.405,.241][g],reach=[0,78,111,125][g]*moving;
 const pivot=npc?0:clamp(Math.abs(state.turnRate)*.45,0,1)*(1-moving);
 for(const fore of [false,true])for(const side of [-1,1]){
   const id=(fore?'fore':'hind')+(side>0?'L':'R');
   const offset=legPhase(g,fore,side);
   const t=(cycle+offset+(npc?0:state.pivot*.65))%1;
   const swing=clamp((t-duty)/(1-duty),0,1);
   const recovery=sin(PI*swing);
   const dx=(t<duty?1-2*t/duty:-cos(PI*swing))*reach;
   const stance=fore?512:251;
   let w=side*(fore?39:42);
   let footX=stance+dx+side*9*(1-moving);
   const lift=recovery*([0,31,68,79][g]*moving+36*pivot)*(1+.18*sin(2*PI*swing));
   const contact=!npc&&t<duty&&moving>.26&&arc===0&&air<.005&&Math.abs(state.turnRate)<.75;
   const previous=equine.feet.get(id);
   const groundPoint=root([footX,649,w]);
   const surface=ridingSurface(groundPoint[0],groundPoint[2]);
   const level=clamp((base-surface)/scale,-105,105);
   let footY=649-lift+(level+bounce+pitch*(footX-390)-lean*w)*(1-.9*recovery);
   if(contact){
     let anchor=previous&&previous.g===g&&previous.t<=t?previous:null;
     let locked=anchor?planted(anchor.x,anchor.z):null;
     // Release stale contacts after a teleport, a steep step or a rapid turn.
     if(!locked||Math.abs(locked[0]-footX)>65||Math.abs(locked[2]-w)>54){
       anchor={x:groundPoint[0],z:groundPoint[2]};
       locked=planted(anchor.x,anchor.z);
     }
     equine.feet.set(id,{x:anchor.x,z:anchor.z,t,g});
     equine.release.set(id,{g,t,dx:locked[0]-footX,dy:locked[1]-footY,dw:locked[2]-w});
     [footX,footY,w]=locked;
   }else if(!npc){
     equine.feet.delete(id);
     const last=equine.release.get(id);
     if(last&&last.g===g&&last.t<t&&t>=duty&&swing<.4&&air<.005&&moving>.26){
       const amount=1-smoothUnit(swing/.4);
       footX+=last.dx*amount;footY+=last.dy*amount;w+=last.dw*amount;
     }else equine.release.delete(id);
   }
   const tuck=fore?clamp(sin(PI*Math.pow(flight,.76))*1.18,0,1):clamp(sin(PI*flight**1.29)*1.13,0,1);
   const high=tuck*tuck*(3-2*tuck);
   const foot=blend(pt(footX,footY,w),fore?pt(529-side*12,535-side*5,w):pt(136-side*9,604+side*11,w),high);
   const ankle=blend(pt(footX-13,footY-25,w),fore?pt(554-side*11,531-side*4,w):pt(145-side*9,571+side*9,w),high);
   const upper=fore?pt(502+dx*.18,449-19*recovery*moving,side*43):pt(303+dx*.23,450-12*recovery*moving,side*42);
   const elbow=blend(upper,fore?pt(510,436,side*52):pt(264,447,side*46),high);
   const mx=(elbow[0]+ankle[0])*.5,my=(elbow[1]+ankle[1])*.5;
   const bend=fore?6+recovery*moving*54:-(39+recovery*moving*7);
   const hindX=225+dx*.52-8*recovery*moving;
   const slope=(ankle[0]-elbow[0])/Math.max(1,ankle[1]-elbow[1]);
   const knee=blend(pt(fore?mx+bend:hindX,fore?my-bend*clamp(slope,-.42,.42):536-lift*.53,w),fore?pt(608-side*7,458-side*5,w):pt(173-side*8,497+side*8,w),high);
   const origin=fore?pt(511,365,side*38):pt(244,376,side*38);
   record(id,fore?'withers':'pelvis',origin);
   const first=id+(fore?'Elbow':'Stifle'),second=id+(fore?'Carpus':'Hock');
   record(first,id,elbow);record(second,first,knee);record(id+'Fetlock',second,ankle);record(id+'Hoof',id+'Fetlock',foot);
   const flex=clamp(1-length(sub(elbow,knee))/113,-.15,.42);
   if(!npc){
     for(const [name,a,b] of [['proximal',origin,elbow],['middle',elbow,knee],['distal',knee,ankle]]){
       equine.muscles.set(id+name,{origin:root(a),insertion:root(b),length:length(sub(a,b))*scale,flex});
     }
   }

   // Croup and shoulder flow directly into the stifle and elbow.
   const thigh=fore?[
     [504,333,side*35,12,9],[512,369,side*37,46,32],[512,409,side*39,54,34],
     segment(origin,elbow,.91,43,32),segment(elbow,knee,.19,30+flex*5,26),segment(elbow,knee,.52,19,17),
     segment(elbow,knee,.83,14,13),[...knee,13,13]
   ]:[
     [250,332,side*23,15,12],[251,355,side*32,46,30],[249,392,side*35,65,41],
     [254+dx*.102,421,side*40,60,34],[elbow[0]-27,elbow[1],side*43,42,29],
     segment(elbow,knee,.36,28+flex*6,24),segment(elbow,knee,.65,21,17),segment(elbow,knee,.91,15,13),[...knee,14,14]
   ];
   skinMesh(thigh,(i,s,c)=>col(blend(coat,dark,clamp((i-thigh.length+4)/3,0,1)),1+.07*c*side),fore?'bone':'haunch',npc?7:software?11:16);
   const socks=(b.stockings&&((fore&&side===1)||(!fore&&side===-1)))||(grey&&side===1);
   bead(knee,13.4,14,col(dark,.75));bead(ankle,10,11,socks?ivory:ink);
   if(outfit.wraps){
     for(let j=0;j<5;j++){
       const start=.2+j*.15;
       tube(blend(knee,ankle,start),blend(knee,ankle,start+.15),13,12.5,col(padColor,j%2?.91:1),10);
     }
     tube(blend(knee,ankle,.22),blend(knee,ankle,.25),13.3,13.3,gold,10);
   }
   skinMesh([[...knee,14,13],segment(knee,ankle,.18,10,9),segment(knee,ankle,.67,8,7.5),
     segment(knee,ankle,.91,10,9),[...ankle,12,11],segment(ankle,foot,.58,9,10),[...foot,10,10]],
     i=>socks&&i>=3?ivory:grey?dark:ink,'bone',npc?6:software?9:12);
   const angle=fore?high*1.32:-high*.68;
   const hoofPoint=(u,v)=>[foot[0]+cos(angle)*u+sin(angle)*v,foot[1]+cos(angle)*v-sin(angle)*u,w];
   skinMesh([[...hoofPoint(-2,-9),10,10],[...hoofPoint(0,-5),13,12],[...hoofPoint(4,9),18,14],[...hoofPoint(4,11),16,13],[...hoofPoint(4,12),1,1]],
     i=>i===3?steel:socks?rgba(136,122,103):rgba(51,48,46),'bone',10);
 }
 if(outfit.saddle!==3){
 // Quilted pad, rolled piping, saddle flaps, seat and girth follow the same back.
 for(let s of [-1,1]){
   const patch=(u,v)=>[u+v*.02,v,s*(53+33*sin(clamp((v-307)/97,0,1)*1.68))];
   const edge=[[327,311],[327,345],[323,376],[329,391],[343,395],[430,395],[452,382],[467,344],[465,305]];
   const panel=edge.map(([u,v])=>patch(u,v));
   for(let j=0;j<panel.length;j++)tri(patch(384,351),panel[j],panel[(j+1)%panel.length],padColor,false);
   cord(panel,2.4,gold);
   for(let j=0;j<6;j++)cord([patch(328+j*12,358),patch(349+j*12,390)],.8,rgba(190,190,185),4);
   skinMesh([[399,307,s*48,48,17],[393,333,s*70,45,17],[391,367,s*86,31,11],[391,outfit.saddle===1?407:382,s*88,20,7],[391,outfit.saddle===1?413:386,s*88,3,2]],leather,'up',10);
   cord([[415,362,s*89],[429,411,s*81],[447,455,s*63],[459,475,s*39],[461,482,0]],10,ink);
 }
 ell(375,313,0,63,18,51,leather,0,14,6);
 ell(343,307,0,22,outfit.saddle===1?21:12,43,leather,0,12,6);
 ell(430,304,0,15,16,30,leather,0,12,6);
 if(outfit.saddle===2){
   ell(425,294,0,21,18,40,leather);
   tube([425,287,0],[425,262,0],7,10,leather);
   ell(425,262,0,13,5,12,leather);
 }
 }
 if(!npc&&state.dismounted&&!walking){transform=null;return}
 // The hips rise out of the saddle. The rider folds around them and releases the reins.
 const rise=travel*(g===2?9*(1-cos(phase)):g===3?8+6*sin(phase):0);
 const seat=walking?pt(550,660-187*riderScale-4*Math.abs(step)-bounce):pt(387-8*fold,290-rise-34*fold);
 const angle=.034+fold*.95+travel*(g===3?.17+.06*sin(phase):.024*sin(phase));
 const R=(u,v,w=0)=>{
   const up=(293-v)*riderScale,dx=(u-387)*riderScale;
   return [seat[0]+dx*cos(angle)+up*sin(angle),seat[1]+dx*sin(angle)-up*cos(angle),w*riderScale+(walking?-180:0)];
 };
 const firstPerson=!npc&&!walking&&state.first&&!photoMode;
 const jacket=npc?visitor.a.coat:navy;
 if(!firstPerson){
   const torso=[[385,304,30,32],[384,294,39,43],[388,272,34,41],[389,245,24,32],[391,229,24,32],
     [397,204,36,39],[396,184,35,43],[396,169,30,42],[397,155,17,24],[398,151,12,15]];
   skinMesh(torso.map(([u,v,r,d])=>[...R(u,v),r*riderScale,d*riderScale]),jacket,'bone',14);
   tube(R(400,165),R(402,132),16*riderScale,14*riderScale,ivory,9);
   // Follow the curved front of the jacket so the shirt and brass stay visible.
   const bib=[[420,154,12],[428,169,10],[433,184,6],[435,196,0]];
   for(let i=1;i<bib.length;i++){
     const [a,b,c]=bib[i-1],[u,v,w]=bib[i];
     quad(R(a,b,-c),R(a,b,c),R(u,v,w),R(u,v,-w),ivory,false);
   }
   for(let side of [-1,1]){
     const lapel=col(jacket,1.62);
     quad(R(420,154,side*12),R(411,154,side*24),R(426,171,side*24),R(429,170,side*10),lapel,false);
     tri(R(429,170,side*10),R(430,177,side*22),R(435,199,side*2),lapel,false);
     cord([R(421,154,side*12),R(430,170,side*10),R(436,198,side*2)],.75*riderScale,steel,4);
     if(fold<.3)tri(R(371,261,31*side),R(344,312,51*side),R(388,295,49*side),jacket);
     for(const [u,v] of [[434,204],[424,219],[416,234]])bead(R(u,v,side*6),1.85*riderScale,1.85*riderScale,gold);
   }
   const face=(u,v,w=0)=>{const a=R(400,131);return [a[0]+(u-400)*riderScale,a[1]+(v-131)*riderScale,a[2]+w*riderScale]};
   skinMesh([[402,97,9,10],[403,108,24,21],[405,124,23,20],[406,131,21,19],[409,140,17,16],[414,147,10,11],[416,150,3,3]]
     .map(([u,v,r,d])=>[...face(u,v),r*riderScale,d*riderScale]),(i,s,c)=>col(skin,1-.28*s+(i===2?.025:0)),'up',npc?12:18);
   const helmet=rgba(28,36,50);
   skinMesh([[402,81,0,0],[402,83,13,14],[402,89,23,22],[402,98,28,26],[402,112,30,27],[402,116,29,26]]
     .map(([u,v,r,d])=>[...face(u,v),r*riderScale,d*riderScale]),helmet,'up',14);
   ell(...face(429,113),19*riderScale,2.8,24*riderScale,ink,0,12,4);
   const hair=rgba(96,54,30),sunlit=rgba(151,86,42),lip=rgba(130,56,47);
   ell(...face(383,122),12*riderScale,18*riderScale,20*riderScale,hair,0,10,6);
   ell(...face(370,135),14*riderScale,13*riderScale,14*riderScale,hair,0,10,6);
   if(!npc){
     for(let i=-2;i<=2;i++){
       const w=i*5.2;
       cord([face(375,119,w),face(365,123,w+2),face(358+Math.abs(i)*2,132,w+1),face(360+Math.abs(i)*2,141,w-2),face(371,147,w-3)],1.8*riderScale,i%2?hair:sunlit,4);
     }
     cord([face(375,111,-2),face(373,100,-2),face(380,89,-2),face(391,83,-2),face(402,81,-2)],.85,rgba(71,83,98),4);
     cord([face(425,137,-6),face(426.5,139,-3),face(426.8,139.5),face(426.5,139,3),face(425,137,6)],.95*riderScale,lip,4);
   }
   const blinking=!npc&&((clock+2.7)%5.1)<.115;
   for(let s of [-1,1]){
     cord([face(395,115,s*21),face(402,139,s*16),face(415,149,s*7)],1.75*riderScale,ink);
     bead(face(396,125,s*20),3.7*riderScale,5.5*riderScale,skin);
     if(!npc){
       cord([face(386,114,s*22),face(390,124,s*20),face(390,134,s*17),face(380,140,s*14)],3.3*riderScale,sunlit);
       cord([face(402,115,s*22),face(398,120,s*22),face(399,128,s*20)],1.55*riderScale,hair);
       bead(face(400,136,s*18),1.75*riderScale,1.75*riderScale,gold);
       cord([face(425,119,s*8),face(423,118,s*12),face(419,119,s*16)],1.05*riderScale,hair,4);
       if(!blinking)bead(face(424,123,s*11),2.8*riderScale,2.4*riderScale,ivory);
     }
     bead(face(425,123,s*11),2.15*riderScale,(blinking?.45:2.1)*riderScale,ink);
     if(!npc&&!blinking)bead(face(426.8,122.4,s*11.7),.68*riderScale,.68*riderScale,ivory);
   }
   bead(face(427,130),3.2*riderScale,4.2*riderScale,skin);
 }
 for(let s of [-1,1]){
   const S=(u,v,w)=>[u,v,s*w];
   const knee=walking?R(390+21*s*step,377,s*19):S(421+22*fold,352-23*fold,91);
   const heel=walking?R(386+55*s*step,467-21*Math.max(0,-s*cos(phase))*moving,s*19):S(389+17*fold,445-16*fold,99);
   if(!firstPerson){
     const hip=walking?R(386,293,s*19):[seat[0]-13,seat[1],s*36];
     skinMesh([[...hip,23,23],segment(hip,knee,.22,31,25),segment(hip,knee,.55,26,21),segment(hip,knee,.87,19,17),[...knee,17,16],segment(knee,heel,.12,14,14)],ivory,'bone',12);
     skinMesh([[...knee,18,18],segment(knee,heel,.13,20,18),segment(knee,heel,.42,17,15),segment(knee,heel,.83,11,11),[...heel,11,11]],ink,'bone',11);
     const shoe=(du,dv,dw)=>[heel[0]+du,heel[1]+dv,heel[2]+s*dw];
     ell(...shoe(10,0,0),24,10,12,ink,0,12,6);
     cord([shoe(-10,9,0),shoe(31,6,0)],3.3,ink);
     if(!walking&&outfit.saddle!==3){cord([S(392,325,94),shoe(14,-22,14)],2.3,leather);
     cord([shoe(14,-21,14),shoe(10,9,16),shoe(10,9,-14),shoe(14,-21,-14),shoe(14,-21,14)],1.9,steel);}
   }
   const shoulder=R(386,181,s*39),elbow=R(395,249,s*47);
   const hand=walking?R(s===1?447:390+40*step,s===1?270:310,s===1?81:-49):S(456+fold*91+nod*.24,284+nod*.55-46*fold,firstPerson?54:48);
   const sleeve=[segment(elbow,hand,.32,13,12),segment(elbow,hand,.86,9,9),[...hand,8,8]];
   if(!firstPerson)sleeve.unshift([...shoulder,12,13],segment(shoulder,elbow,.19,18,17),segment(shoulder,elbow,.72,14,14),[...elbow,15,14]);
   skinMesh(sleeve,jacket,'bone',10);
   bead(hand,10,12,ink);
   if(walking){
     if(s===1)cord([hand,blend(hand,head(627,352,-24),.4).map((v,i)=>i===1?v+34:v),head(627,352,-24)],2.5,strap);
     continue;
   }
   const bit=head(627,352,s*24),middle=blend(hand,bit,.5);
   middle[2]=s*71;middle[1]+=4;
   const nearHand=blend(hand,middle,.42);nearHand[2]=s*68;
   const tip=blend(middle,bit,.62);tip[2]=s*44;
   cord([hand,nearHand,middle,tip,bit],1.95,strap);
 }
 transform=null;
}
