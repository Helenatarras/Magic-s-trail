'use strict';
// Local-space joints, world-space hoof contacts. The skin is generated around the posed bones.
const equine={bones:new Map(),muscles:new Map(),feet:new Map()};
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
// The ears have independent pose channels. They follow nearby animals and
// birds and sounds behind them, or perk forward at the rider's praise.
const horseEarState={pitch:[.24,.24],swivel:[0,0],praiseUntil:-1,uneasyUntil:-1,nextListen:0,listen:null};
function listenToRider(){
 horseEarState.praiseUntil=natureClock+2.1;
}
function updateHorseEars(dt){
 const e=horseEarState,t=natureClock;
 if(t>=e.nextListen){
  e.nextListen=t+.65;
  let best=null,dist=26;
  for(const a of [...encounterCache,...birdPoses()]){
   const dx=a.x-state.x,dz=a.z-state.z,d=Math.hypot(dx,dz);
   if(d>2&&d<dist){best={bearing:headingDiff(Math.atan2(dx,dz),state.heading),distance:d};dist=d}
  }
  e.listen=best;
 }
 const smoother=1-Math.exp(-dt*5.2);
 for(let i=0;i<2;i++){
  const side=i===0?-1:1;
  let pitch=.26+.10*sin(t*.73+i*2.7),swivel=.09*sin(t*1.1+i*3.1);
  // A brief independent flick even in quiet stretches of forest.
  const flick=Math.max(0,sin(t*.58+i*2.8))**12;
  pitch-=flick*.50;swivel+=side*flick*.32;
  if(e.listen){
   const b=e.listen.bearing,attention=clamp(1-e.listen.distance/30,.15,1);
   const soundSide=Math.sign(b)===side;
   if(soundSide){swivel=clamp(b,-1.7,1.7)*.7;pitch=mix(pitch,Math.abs(b)>1.65?-.76:.16,attention+.18)}
  }
  // An obstacle refusal/blocked route can cause a short pinned-ear reaction.
  if(t<e.uneasyUntil){pitch=-1.05;swivel=side*.16}
  // Friendly praise is a positive cue: both ears perk forwards together.
  if(t<e.praiseUntil){pitch=.48;swivel=side*.035}
  if(jumpPlan||jumpTime>=0){pitch=.36;swivel=side*.05}
  e.pitch[i]=mix(e.pitch[i],pitch,smoother);e.swivel[i]=mix(e.swivel[i],swivel,smoother);
 }
}
// Anatomical construction plane: 200 units per metre, forward, down, lateral.
// The side outlines determine cross-sections, not camera-facing silhouettes.
function sportHorse(visitor=null){
 const npc=!!visitor;
 const b=npc?HORSES.qimra:currentHorse(),small=b===HORSES.qimra,grey=b===HORSES.mirre;
 const scale=(npc?.90:b.scale)/200,wide=b.width,depth=b.length;
 const riderScale=npc?1:1/b.scale;
 const x=npc?visitor.x:state.x,z=npc?visitor.z:state.z,h=npc?visitor.h:state.heading;
 const base=ridingSurface(x,z),cp=cos(h),sp=sin(h);
 const phase=npc?visitor.moving*.55:state.phase,g=npc?1:state.gait||state.lastGait||1;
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
 const bounce=([0,2.4,6,9][g]*stride*travel)+1.2*sin(natureClock*2.7)*(1-moving);
 const lean=npc?0:state.roll*.74,curve=npc?0:state.bend*.65;
 const nod=(g===1?10*sin(phase*2-.5):g===3?13*sin(phase+.2):4*stride)*travel+2*sin(natureClock*2.4);
 const coat=grey?rgba(191,188,181):small?rgba(65,49,47):rgba(142,81,48);
 const dark=grey?rgba(105,101,99):small?rgba(33,28,32):rgba(84,46,29);
 const mane=grey?rgba(134,127,116):rgba(26,23,27);
 const ink=rgba(26,24,29),leather=rgba(48,36,32),steel=rgba(188,187,172),ivory=rgba(240,237,226);
 const navy=rgba(34,43,64),skin=rgba(224,167,128),gold=rgba(202,167,100);
 const near=npc||software,segments=npc?8:software?14:mobile?18:22;
 const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const pt=(u,v,w=0)=>[u,v,w];
 const segment=(a,b,t,r,d=r)=>[...blend(a,b,t),r,d];
 const root=p=>{
   let f=(p[0]-390)*depth,y=660-p[1]+bounce;
   const a=f*cos(pitch)-(y-265)*sin(pitch);
   y=265+(y-265)*cos(pitch)+f*sin(pitch);
   const shift=curve*(a*a*.00055+Math.max(a-105,0)**2*.0012);
   const w=p[2]*wide+shift+y*lean;
   return [x+scale*(w*cp+a*sp),base+air+scale*(y-lean*p[2]),z+scale*(a*cp-w*sp)];
 };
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
       row.push([p,col(pigment,Math.max(.4,light)*shade)]);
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
 [550,343,456,53],[568,363,444,40],[577,388,426,22],[579,406,410,3]];
 skinMesh(barrel.map(([u,top,bot,r])=>{
   const y=bot+belly*clamp(1-Math.abs(397-u)/166,0,1);
   return [u,(top+y)/2,0,(y-top)/2,r+sin(natureClock*2.4)*1.3];
 }),coat,'long');
 // The neck arches from the withers and extends independently as the horse jumps.
 const neckPoint=(u,v,w=0)=>{
   const weight=clamp((338-v)/99,0,1);
   return [u+weight*fold*32,v+weight*(nod+fold*9),w];
 };
 record('neck','withers',neckPoint(553,266));
 const neck=[[426,555,383,44],[439,559,335,62],[459,565,301,59],[490,573,276,51],
 [519,589,255,44],[548,607,238,37],[573,626,228,27],[597,627,224,17],[610,617,223,3]];
 skinMesh(neck.map(([l,r,v,d])=>[...neckPoint((l+r)/2,v),(r-l)/2,d]),coat,'up');
 // The player's mane is a continuous crest of dark hair, not disconnected
 // round beads. Other horses keep the existing braided competition mane.
 if(!npc){
   const maneRows=neck.slice(1).map(([u,,v],i)=>[...neckPoint(u-2,v,0),i===0?2:6+(i%2),i===0?4:9+i*.6]);
   skinMesh(maneRows,mane,'bone',software?10:14);
   if(!small)for(let i=1;i<neck.length-2;i++){
     const [u,,v]=neck[i],a=neckPoint(u-1,v,8);
     const z=5+sin(natureClock*1.4+i)*1.8;
     skinMesh([[...a,5,4],[a[0]-7,a[1]+13,a[2]+z,4,3],[a[0]-9,a[1]+25,a[2]+z+5,1,1]],col(mane,.9),'bone',5);
   }
 }else for(let i=2;i<neck.length-1;i++){
   const [u,,v]=neck[i],[u2,,v2]=neck[i+1];
   for(let j=0;j<2;j++){
     let a=neckPoint(mix(u,u2,j*.5),mix(v,v2,j*.5));
     ell(a[0],a[1]-1,0,8,6,8,mane,0,7,4);
   }
 }
 const poll=record('poll','neck',neckPoint(620,242));
 const headAngle=-.27*fold-.025*travel*sin(phase)+(grey?-.06:0);
 function head(u,v,w=0){
   const dx=u-620,dy=v-242;
   return [poll[0]+dx*cos(headAngle)-dy*sin(headAngle),poll[1]+dx*sin(headAngle)+dy*cos(headAngle),w];
 }
 record('nose','poll',head(654,377));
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
   const i=side<0?0:1,ep=npc?.23+.17*sin(natureClock*.9+side):horseEarState.pitch[i],ey=npc?.13*sin(natureClock+side):horseEarState.swivel[i];
   // Rotate the shaft from the base, then swivel its shell about its own axis.
   // Positive pitch is forward; negative pitch folds it towards the rider.
   const earPoint=(u,v,w)=>{
     const du=u-620,dv=v-248,dw=(w-17)*side;
     const a=du*cos(ey)-dw*sin(ey),b=du*sin(ey)+dw*cos(ey);
     return head(620+a*cos(ep)-dv*sin(ep),248+a*sin(ep)+dv*cos(ep),side*17+b-dv*.105*side);
   };
   const rows=[[620,248,17,9,7],[622,237,17,11,8],[624,225,17,9,6],[626,213,17,5.5,4],[627,204,17,.8,1]];
   skinMesh(rows.map(([u,v,w,r,d])=>[...earPoint(u,v,w),r,d]),(j)=>col(j>2?dark:coat,j===4?.66:.92),'bone',npc?8:12);
   // Inner cup faces the direction the ear is listening. In the saddle view
   // it comes into view naturally when the ear turns backwards.
   const c=rgba(101,62,52);
   const lo=earPoint(630,240,17),a=earPoint(634,227,12),b=earPoint(634,227,22),tip=earPoint(630,211,17);
   tri(lo,a,tip,col(c,.86),false);tri(lo,tip,b,c,false);
   ell(...H(635,291,32),8,5.1,3.8,ink,0,9,5);
   bead(H(638,289,35),1.6,1.5,ivory);
   ell(...H(664,369,21),6.4,8.1,3.4,ink,0,8,4);
   cord([H(640,379,19),H(652,382,22),H(670,381,12)],1.35,ink);
   cord([H(608,237,20),H(604,266,28),H(614,311,31),H(625,337,23),H(630,355,20)],3.3,ink);
   cord([H(606,265,30),H(637,264,31),H(663,265,7),H(665,265,0)],3.6,navy);
   cord([H(606,266,32),H(638,267,32),H(665,267,0)],.97,gold);
   cord([H(620,343,15),H(639,346,25),H(660,346,22),H(673,346,0)],3.8,ink);
   const ring=Array.from({length:11},(_,i)=>H(627+8*cos(i*TAU/10),352+8*sin(i*TAU/10),24));
   cord(ring,1.55,steel);
   bead(H(615,312,34),2.6,3,gold);
 }
 // The dock leads the tail, whose individual locks trail behind the gait.
 const lift=travel*30+fold*43+(grey?14:0);
 const sway=12*sin(natureClock*2.2)+15*travel*sin(phase-.8);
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
   const offset=g===1?(fore?.25:0)+(side>0?.5:0):g===3?(fore?.43:0)+(side>0?.21:0):(fore?.5:0)+(side>0?.5:0);
   const t=(cycle+offset+(npc?0:state.pivot*.65))%1;
   const swing=clamp((t-duty)/(1-duty),0,1);
   const recovery=sin(PI*swing);
   const dx=(t<duty?1-2*t/duty:-cos(PI*swing))*reach;
   const stance=fore?512:251;
   const w=side*(fore?39:42);
   let footX=stance+dx+side*9*(1-moving);
   const lift=recovery*([0,31,68,79][g]*moving+36*pivot)*(1+.18*sin(2*PI*swing));
   const groundPoint=root([footX,660,w]);
   const contact=!npc&&t<duty&&moving>.26&&arc===0&&Math.abs(state.turnRate)<.75;
   const previous=equine.feet.get(id);
   if(contact&&previous&&previous.t<=t){
     const u=390+((previous.x-x)*sp+(previous.z-z)*cp)/(scale*depth);
     if(Math.abs(u-footX)<35)footX=u;
   }
   if(!npc){
     if(contact){const p=root([footX,660,w]);equine.feet.set(id,{x:p[0],z:p[2],t})}
     else equine.feet.delete(id);
   }
   const surface=ridingSurface(groundPoint[0],groundPoint[2]);
   const level=clamp((base-surface)/scale,-105,105);
   const footY=649-lift+(level+bounce+pitch*(footX-390)-lean*w)*(1-.9*recovery);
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
   skinMesh([[...knee,14,13],segment(knee,ankle,.18,10,9),segment(knee,ankle,.67,8,7.5),
     segment(knee,ankle,.91,10,9),[...ankle,12,11],segment(ankle,foot,.58,9,10),[...foot,10,10]],
     i=>socks&&i>=3?ivory:grey?dark:ink,'bone',npc?6:software?9:12);
   const angle=fore?high*1.32:-high*.68;
   const hoofPoint=(u,v)=>[foot[0]+cos(angle)*u+sin(angle)*v,foot[1]+cos(angle)*v-sin(angle)*u,w];
   skinMesh([[...hoofPoint(-2,-9),10,10],[...hoofPoint(0,-5),13,12],[...hoofPoint(4,9),18,14],[...hoofPoint(4,11),16,13],[...hoofPoint(4,12),1,1]],
     i=>i===3?steel:socks?rgba(136,122,103):rgba(51,48,46),'bone',10);
 }
 // Quilted pad, rolled piping, saddle flaps, seat and girth follow the same back.
 for(let s of [-1,1]){
   const patch=(u,v)=>[u+v*.02,v,s*(53+33*sin(clamp((v-307)/97,0,1)*1.68))];
   const edge=[[327,311],[327,345],[323,376],[329,391],[343,395],[430,395],[452,382],[467,344],[465,305]];
   const panel=edge.map(([u,v])=>patch(u,v));
   for(let j=0;j<panel.length;j++)tri(patch(384,351),panel[j],panel[(j+1)%panel.length],ivory,false);
   cord(panel,2.4,navy);
   for(let j=0;j<6;j++)cord([patch(328+j*12,358),patch(349+j*12,390)],.8,rgba(190,190,185),4);
   skinMesh([[399,307,s*48,48,17],[393,333,s*70,45,17],[391,367,s*86,31,11],[391,382,s*88,20,7],[391,386,s*88,3,2]],leather,'up',10);
   cord([[415,362,s*89],[429,411,s*81],[447,455,s*63],[459,475,s*39],[461,482,0]],10,ink);
 }
 ell(375,313,0,63,18,51,leather,0,14,6);
 ell(343,307,0,22,12,43,leather,0,12,6);
 ell(430,304,0,15,16,30,leather,0,12,6);
 if(!npc&&state.dismounted){transform=null;return}
 // The hips rise out of the saddle. The rider folds around them and releases the reins.
 const rise=travel*(g===2?9*(1-cos(phase)):g===3?8+6*sin(phase):0);
 const seat=pt(387-8*fold,290-rise-34*fold);
 const angle=.034+fold*.95+travel*(g===3?.17+.06*sin(phase):.024*sin(phase));
 const R=(u,v,w=0)=>{
   const up=(293-v)*riderScale,dx=(u-387)*riderScale;
   return [seat[0]+dx*cos(angle)+up*sin(angle),seat[1]+dx*sin(angle)-up*cos(angle),w*riderScale];
 };
 const firstPerson=!npc&&state.first;
 const jacket=npc?visitor.a.coat:navy;
 if(!firstPerson){
   const torso=[[385,304,30,32],[384,294,39,43],[388,272,34,41],[389,245,24,32],[391,229,24,32],
     [397,204,36,39],[396,184,35,43],[396,169,30,42],[397,155,17,24],[398,151,12,15]];
   skinMesh(torso.map(([u,v,r,d])=>[...R(u,v),r*riderScale,d*riderScale]),jacket,'bone',14);
   tube(R(400,165),R(402,132),16*riderScale,14*riderScale,ivory,9);
   tri(R(410,153,-15),R(410,153,15),R(433,200),ivory,false);
   for(let side of [-1,1]){
     tri(R(410,151,15*side),R(422,179,26*side),R(431,215,5*side),col(jacket,1.42),false);
     if(fold<.3)tri(R(371,261,31*side),R(344,312,51*side),R(388,295,49*side),jacket);
     for(let i=0;i<3;i++)bead(R(430-i*6,204+16*i,6*side),2,2,gold);
   }
   const face=(u,v,w=0)=>{const a=R(400,131);return [a[0]+(u-400)*riderScale,a[1]+(v-131)*riderScale,w*riderScale]};
   skinMesh([[402,97,9,10],[403,108,24,21],[405,124,23,20],[409,140,17,16],[415,149,10,10],[416,151,3,3]]
     .map(([u,v,r,d])=>[...face(u,v),r*riderScale,d*riderScale]),skin,'up',12);
   const helmet=rgba(28,36,50);
   skinMesh([[402,81,3,3],[402,83,13,14],[402,89,23,22],[402,98,28,26],[402,112,30,27],[402,116,29,26]]
     .map(([u,v,r,d])=>[...face(u,v),r*riderScale,d*riderScale]),helmet,'up',14);
   ell(...face(429,113),19*riderScale,2.8,24*riderScale,ink,0,12,4);
   ell(...face(383,122),10,18,19,rgba(69,43,29),0,10,6);
   bead(face(371,135),12,12,rgba(71,44,31));
   for(let s of [-1,1]){
     cord([face(395,115,s*21),face(402,139,s*16),face(415,149,s*7)],1.9,ink);
     bead(face(420,122,s*15),2.2,1.8,ink);
     bead(face(396,125,s*20),3,5,skin);
   }
   bead(face(427,130),3.7,4.2,skin);
 }
 const reinEnds=[];
 for(let s of [-1,1]){
   const S=(u,v,w)=>[u,v,s*w];
   const knee=S(421+22*fold,352-23*fold,91);
   const heel=S(389+17*fold,445-16*fold,99);
   if(!firstPerson){
     const hip=[seat[0]-13,seat[1],s*36];
     skinMesh([[...hip,23,23],segment(hip,knee,.22,31,25),segment(hip,knee,.55,26,21),segment(hip,knee,.87,19,17),[...knee,17,16],segment(knee,heel,.12,14,14)],ivory,'bone',12);
     skinMesh([[...knee,18,18],segment(knee,heel,.13,20,18),segment(knee,heel,.42,17,15),segment(knee,heel,.83,11,11),[...heel,11,11]],ink,'bone',11);
     const shoe=(du,dv,dw)=>[heel[0]+du,heel[1]+dv,heel[2]+s*dw];
     ell(...shoe(10,0,0),24,10,12,ink,0,12,6);
     cord([shoe(-10,9,0),shoe(31,6,0)],3.3,ink);
     cord([S(392,325,94),shoe(14,-22,14)],2.3,leather);
     cord([shoe(14,-21,14),shoe(10,9,16),shoe(10,9,-14),shoe(14,-21,-14),shoe(14,-21,14)],1.9,steel);
   }
   // A proper closed rein grip: the hands are carried above the withers,
   // wrists in line with the forearms, thumbs up and fingers curled around
   // the reins. In first person the visible sleeves enter from below.
   const shoulder=R(386,181,s*39),elbow=firstPerson?S(411+fold*28,305-22*fold,54):R(395,249,s*47);
   const hand=firstPerson?S(491+fold*61+nod*.30,245+nod*.45-19*fold,43):S(456+fold*91+nod*.24,284+nod*.55-46*fold,49);
   const wrist=[hand[0]-13,hand[1]+4,hand[2]+s*2];
   const sleeve=firstPerson?[[...elbow,13,12],segment(elbow,wrist,.3,12,11),segment(elbow,wrist,.75,10,9),[...wrist,8,7.5]]:
     [[...shoulder,12,13],segment(shoulder,elbow,.19,18,17),segment(shoulder,elbow,.72,14,14),[...elbow,15,14],segment(elbow,wrist,.32,13,12),segment(elbow,wrist,.86,9,9),[...wrist,8,8]];
   skinMesh(sleeve,jacket,'bone',12);
   const glove=rgba(66,48,41),seam=rgba(91,67,54);
   const G=(u,v,w)=>[hand[0]+u,hand[1]+v,hand[2]+s*w];
   ell(...G(-2,0,1),11,10.5,7,glove,0,12,7);
   // Four curled fingers, the knuckles forming a gentle arc.
   for(let k=0;k<4;k++){
     const v=-6+k*4.1,off=1.3*Math.abs(k-1.5);
     const a=G(3-off,v,3),b=G(10-off,v,-1),c=G(7-off,v,-7),d=G(1-off,v+1,-7);
     tube(a,b,3.1,2.9,seam,7);tube(b,c,2.9,2.7,glove,7);tube(c,d,2.7,2.1,glove,6);
   }
   // The thumb lies over the rein, rather than a separate floating ball.
   tube(G(-5,-6,-2),G(3,-11,-4),4.1,3.5,glove,8);
   tube(G(3,-11,-4),G(10,-9,-5),3.5,2.6,seam,7);
   const grip=G(8,4,-6),bit=head(627,352,s*24);
   const nearHand=blend(grip,bit,.22),middle=blend(grip,bit,.55),tip=blend(grip,bit,.83);
   if(firstPerson){
     nearHand[1]=grip[1]+1;nearHand[2]=s*48;
     middle[1]=grip[1]+15;middle[2]=s*48;tip[1]-=13;tip[2]=s*44;
   }else{nearHand[2]=s*58;middle[2]=s*63;middle[1]+=4;tip[2]=s*43}
   cord([grip,nearHand,middle,tip,bit],firstPerson?2.0:1.75,rgba(43,31,26),7);
   // The short excess comes out under the thumb and rests against the neck.
   const end=G(0,-8,-6);reinEnds.push(end);
 }
 // The reins are joined behind the hands, with their bight lying against
 // the withers rather than dangling as two separate cut ends.
 const [leftEnd,rightEnd]=reinEnds;
 if(leftEnd&&rightEnd){
   const u=leftEnd[0]-26,v=leftEnd[1]+35;
   cord([leftEnd,[u+16,v-19,leftEnd[2]+1],[u+8,v-10,-33],[u,v,-17],[u-3,v+4,0],[u-4,v+5,10],[u,v+4,29],[u+16,v-14,rightEnd[2]-1],rightEnd],1.7,leather,7);
 }
 transform=null;
}
