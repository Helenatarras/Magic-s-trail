'use strict';
// Local-space joints, world-space hoof contacts. The skin is generated around the posed bones.
const equine={bones:new Map(),muscles:new Map(),feet:new Map()};
function joint(name,parent,position){
 const base=equine.bones.get(parent);
 equine.bones.set(name,{parent,position,offset:base?sub(position,base.position):position});
 return position;
}
function poseSpine(phase,amplitude){
 const breath=.013*sin(natureClock*2.35);
 joint('pelvis',null,[0,1.52,-.96]);
 joint('lumbar','pelvis',[0,1.77,-.61]);
 joint('thorax','lumbar',[0,1.82,-.1]);
 joint('withers','thorax',[0,1.93,.44]);
 const nod=breath+.053*amplitude*sin(phase+.42);
 joint('neck','withers',[0,2.2+nod*.5,.92]);
 joint('poll','neck',[0,2.62+nod,1.19]);
 joint('nose','poll',[0,2.24+nod,1.84-nod*.44]);
 return p=>{
   let w=clamp((p[2]-.42)/.73,0,1);
   const v=equine.bones.get('poll').position[1]-2.62;
   return [p[0]*(1+breath*(1-w)),p[1]+w*v,p[2]-w*v*.44];
 };
}
// Two rigid links with a preferred flexion direction, solved in the sagittal plane.
function hinge(a,b,l1,l2,sign){
 const dy=b[1]-a[1],dz=b[2]-a[2],d=Math.max(.001,Math.hypot(dy,dz));
 const along=clamp((l1*l1-l2*l2+d*d)/(2*d),0,l1);
 const height=Math.sqrt(Math.max(0,l1*l1-along*along))*sign;
 return [(a[0]+b[0])*.5,a[1]+(along*dy+height*dz)/d,a[2]+(along*dz-height*dy)/d];
}
function muscle(name,a,b,radius,rest,c){
 const d=sub(b,a),len=length(d),compression=clamp((rest-len)/rest,-.18,.3);
 const bulge=radius*(1+compression*.62);
 equine.muscles.set(name,{origin:a,insertion:b,length:len,compression,bulge});
 const u=add(a,mul(d,.36)),v=add(a,mul(d,.67));
 tube(a,u,radius*.73,bulge,c,9);tube(u,v,bulge,bulge*.83,c,9);tube(v,b,bulge*.83,radius*.34,c,9);
}
function horseLegs(breed,coat,shade){
 const moving=clamp(state.speed/1.45,0,1),g=state.gait||1;
 const scale=breed.scale,sx=scale*breed.width,sz=scale*breed.length;
 const dir=state.heading,cp=cos(dir),sp=sin(dir);
 const duty=[0,.63,.44,.255][g],reach=[0,.36,.56,.67][g]*moving;
 const turn=Math.abs(state.turnRate);
 const pivot=clamp(turn/2,0,1)*(1-moving);
 const arc=jumpPlan?.phase==='flight'?jumpPlan.progress:jumpTime>=0?jumpTime/1.12:0;
 const spring=Math.pow(Math.max(0,sin(PI*clamp(arc,0,1))),.8);
 const baseTransform=transform;
 // Transform hip joints with the spine, but solve down to the actual ground in an upright frame.
 const rootY=ridingSurface(state.x,state.z)+state.air;
 function local(q){
   const [x,y,z]=baseTransform(q),dx=x-state.x,dz=z-state.z;
   return [(dx*cp-dz*sp)/sx,(y-rootY)/scale,(dx*sp+dz*cp)/sz];
 }
 transform=p=>[state.x+p[0]*sx*cp+p[2]*sz*sp,rootY+p[1]*scale,state.z-p[0]*sx*sp+p[2]*sz*cp];
 for(let front of [true,false])for(let s of [-1,1]){
   const id=(front?'fore':'hind')+(s>0?'L':'R');
   const offset=g===1?(front?.25:0)+(s>0?.5:0):g===2?(front?.5:0)+(s>0?.5:0):(front?.46:0)+(s>0?.17:0);
   const cycle=(state.phase/TAU+offset+state.pivot*.65)%1;
   const swing=clamp((cycle-duty)/(1-duty),0,1);
   const dz=cycle<duty?1-2*cycle/duty:-cos(PI*swing);
   const heightLift=sin(PI*swing)*([0,.14,.245,.31][g]*moving+.19*pivot);
   let X=.222*s,Z=(front?.502:-.906)+s*.065*(1-moving);
   X+=state.turnRate*.06*dz*(front?1:-1)*moving;
   Z+=dz*reach+(front?-.52:.38)*spring;
   const root=local([s*.236,front?1.57:1.55,front?.52:-.91]);
   const anchor=joint(id,front?'withers':'pelvis',root);
   const previous=equine.feet.get(id);
   const planted=cycle<duty&&moving>.25&&spring<.01&&turn<1.6;
   let wx=state.x+X*sx*cp+Z*sz*sp,wz=state.z-X*sx*sp+Z*sz*cp;
   if(planted&&previous&&previous.cycle<=cycle&&Math.hypot(previous.x-wx,previous.z-wz)<.38){
     wx=previous.x;wz=previous.z;
     X=((wx-state.x)*cp-(wz-state.z)*sp)/sx;
     Z=((wx-state.x)*sp+(wz-state.z)*cp)/sz;
   }
   if(planted)equine.feet.set(id,{x:wx,z:wz,cycle});else equine.feet.delete(id);
   const ground=clamp((ridingSurface(wx,wz)-rootY+state.air)/scale,-.25,.25);
   const hoof=[X,.072+ground+heightLift+(front?.59:.39)*spring,Z];
   const fetlock=add(hoof,[0,.17,-.066]);
   const upper=[root[0],root[1]-.46+heightLift*.28,root[2]+(front?-.113:.215)+.27*(Z-root[2])];
   const joint1=joint(id+(front?'Elbow':'Stifle'),id,upper);
   const knee=hinge(upper,fetlock,front?.46:.49,front?.418:.475,front?1:-1);
   const idle=clamp(1-moving-pivot-spring,0,1);
   knee[2]=mix(knee[2],fetlock[2]+(front?.034:-.075),idle);
   knee[1]=mix(knee[1],(upper[1]+fetlock[1])*.5,idle);
   const prefix=id+(front?'Carpus':'Hock');
   joint(prefix,id+(front?'Elbow':'Stifle'),knee);
   joint(id+'Fetlock',prefix,fetlock);joint(id+'Hoof',id+'Fetlock',hoof);
   muscle(id+(front?'Triceps':'Quadriceps'),anchor,joint1,front?.159:.19,.54,coat);
   muscle(id+(front?'Flexor':'Gastrocnemius'),joint1,knee,front?.096:.116,front?.46:.49,shade);
   // Muscle belly spanning the movable shoulder or haunch.
   const origin=local([s*.22,1.68,front?.21:-1.16]);
   muscle(id+(front?'Deltoid':'Gluteal'),origin,upper,front?.143:.175,.66,coat);
   ell(...knee,.071,.085,.081,shade,0,8,5);
   const sock=breed.stockings&&s===-1?white:horseKey==='mirre'?rgba(185,181,173):black;
   const seam=add(knee,mul(sub(fetlock,knee),.48));
   tube(knee,seam,.061,.048,shade,8);tube(seam,fetlock,.048,.052,sock,8);
   ell(...fetlock,.06,.062,.059,sock,0,8,4);
   tube(fetlock,hoof,.046,.054,sock,7);
   tube([X,hoof[1]-.062,Z+.026],[X,hoof[1]+.065,Z],.097,.063,rgba(56,47,38),9);
 }
 transform=baseTransform;
}

function saddleMesh(barrel,depth){
 // Sample the same cross-sections as the barrel so the pad hugs the back, even on a pony.
 const profiles=[[-.78,.426,.47,1.426],[-.57,.428,.50,1.42],[-.17,.43,.525,1.40],[.22,.39,.49,1.43],[.37,.373,.473,1.455]];
 const gold=rgba(246,192,103);
 for(let side of [-1,1]){
   function cloth(i,j,extra=0){
     const [z,w,h,y]=profiles[i],a=j*.151;
     return [side*(w*barrel+.019+extra)*sin(a),y+(h*depth+.023+extra)*cos(a),z+.05*Math.max(0,j-10)*(i===0?1:i===4?-1:0)];
   }
   for(let i=0;i<4;i++)for(let j=0;j<13;j++){
     quad(cloth(i,j),cloth(i+1,j),cloth(i+1,j+1),cloth(i,j+1),col(pad,1.24-.022*j));
     if(j===12)tube(cloth(i,13),cloth(i+1,13),.013,.013,gold,6);
     if(i===0||i===3){let edge=i?4:0;tube(cloth(edge,j),cloth(edge,j+1),.012,.012,gold,5)}
     if(i===1||i===2)quad(cloth(i,j,.022),cloth(i+1,j,.022),cloth(i+1,j+1,.022),cloth(i,j+1,.022),leather);
   }
   for(let i=0;i<11;i++){
     const strap=a=>[side*(.43*barrel+.02)*cos(a),1.42-(.52*depth+.024)*sin(a),.18];
     tube(strap(i*.144),strap((i+1)*.144),.04,.04,leather,6);
   }
 }
 ell(0,1.964,-.22,.302,.093,.423,leather,0,16,6);
 ell(0,2.012,-.56,.306,.113,.117,rgba(75,46,33),-.22,14,6);
 ell(0,2.02,.113,.206,.103,.119,leather,0,12,6);
}
