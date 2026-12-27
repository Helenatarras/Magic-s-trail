'use strict';
// Optional directions for free rides. The competition's directed graph crosses
// the jumps, so it cannot be used to find a quiet route around them.
const outingRoute=(()=>{
 const step=2,side=Math.floor(2*LIMIT/step)+1,size=side*side;
 const X=i=>(i%side)*step-LIMIT,Z=i=>Math.floor(i/side)*step-LIMIT;
 const index=(x,z)=>Math.round((z+LIMIT)/step)*side+Math.round((x+LIMIT)/step);
 let costs,route=null,destination='',cursor=0;
 // Rasterise the fixed scenery once. The fence buffer covers the gap between
 // adjacent samples. Each shortened segment is checked again before use.
 function build(){
   costs=new Uint8Array(size);
   function fill(x,z,rx,rz,test){
     const left=Math.max(0,Math.floor((x-rx+LIMIT)/step)),right=Math.min(side-1,Math.ceil((x+rx+LIMIT)/step));
     const top=Math.max(0,Math.floor((z-rz+LIMIT)/step)),bottom=Math.min(side-1,Math.ceil((z+rz+LIMIT)/step));
     for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
       const k=j*side+i;
       if(test(i*step-LIMIT,j*step-LIMIT))costs[k]=255;
     }
   }
   for(const o of obstacles){
     if(o.r){
       const r=o.r+1;
       fill(o.x,o.z,r,r,(x,z)=>(x-o.x)**2+(z-o.z)**2<r*r);
     }else{
       const r=Math.hypot(o.rx,o.rz)+1,c=cos(o.angle||0),s=sin(o.angle||0);
       fill(o.x,o.z,r,r,(x,z)=>Math.abs((x-o.x)*c+(z-o.z)*s)<o.rx+.55&&Math.abs((z-o.z)*c-(x-o.x)*s)<o.rz+.55);
     }
   }
   for(const [a,b,c,d] of fences)fill((a+c)/2,(b+d)/2,Math.abs(a-c)/2+2,Math.abs(b-d)/2+2,
     (x,z)=>pointSegmentDistance(x,z,a,b,c,d)<1.36);
   for(const o of course){
     const r=o.width+o.depth+6;
     fill(o.x,o.z,r,r,(x,z)=>Math.abs(lateral(o,x,z))<o.width+1.9&&Math.abs(longitudinal(o,x,z))<o.depth+HORSE_CLEARANCE+1.5);
   }
   for(const p of ponds)fill(p.x,p.z,p.rx+2,p.rz+2,(x,z)=>((x-p.x)/(p.rx+1.4))**2+((z-p.z)/(p.rz+1.4))**2<1);
   for(const w of waterways)for(const p of w.pts)fill(p.x,p.z,p.w+1,p.w+1,(x,z)=>Math.hypot(x-p.x,z-p.z)<p.w+.85);
 }
 function cost(k){
   if(costs[k])return costs[k];
   const x=X(k),z=Z(k),p=nearestTrail(x,z);
   return costs[k]=p&&p.d<=p.seg.path.w*.5+.35?10:paved(x,z)?11:17;
 }
 function clear(a,b){
   if(fenceCrossing(a.x,a.z,b.x,b.z))return false;
   // A diagonal can graze a trunk even when both sampled grid cells
   // are clear. Check the continuous segment against nearby obstacles.
   const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x);
   const minZ=Math.min(a.z,b.z),maxZ=Math.max(a.z,b.z);
   for(const o of obstacles){
     if(o.r){
       const r=o.r+.55;
       if(o.x<minX-r||o.x>maxX+r||o.z<minZ-r||o.z>maxZ+r)continue;
       if(pointSegmentDistance(o.x,o.z,a.x,a.z,b.x,b.z)<r)return false;
     }else{
       const radius=Math.max(o.rx,o.rz)*1.5+1;
       if(o.x<minX-radius||o.x>maxX+radius||o.z<minZ-radius||o.z>maxZ+radius)continue;
       const c=cos(o.angle||0),s=sin(o.angle||0);
       const samples=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*3);
       for(let j=1;j<=samples;j++){
         const x=mix(a.x,b.x,j/samples)-o.x,z=mix(a.z,b.z,j/samples)-o.z;
         if(Math.abs(x*c+z*s)<o.rx+.22&&Math.abs(z*c-x*s)<o.rz+.22)return false;
       }
     }
   }
   const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.5);
   for(let i=1;i<=n;i++){
     const x=mix(a.x,b.x,i/n),z=mix(a.z,b.z,i/n);
     if(costs[index(x,z)]===255)return false;
   }
   return true;
 }
 function plan(x,z,goal){
   if(!costs)build();
   const [tx,tz,name]=goal,tolerance=name==='Stallet'?2.55:9.5;
   const origin={x,z},start=index(x,z),heap=[];
   const scores=new Float32Array(size),parent=new Int32Array(size);
   scores.fill(Infinity);parent.fill(-1);
   function push(k,d,from){
     if(d>=scores[k]-.001)return;
     scores[k]=d;parent[k]=from;
     const value=d+Math.hypot(X(k)-tx,Z(k)-tz)*12/step;
     let i=heap.length;
     while(i){
       const p=(i-1)>>1;
       if(heap[p].value<=value)break;
       heap[i]=heap[p];i=p;
     }
     heap[i]={k,d,value};
   }
   function pop(){
     const first=heap[0],last=heap.pop();
     if(heap.length){
       let i=0;
       while(2*i+1<heap.length){
         let j=2*i+1;
         if(j+1<heap.length&&heap[j+1].value<heap[j].value)j++;
         if(heap[j].value>=last.value)break;
         heap[i]=heap[j];i=j;
       }
       heap[i]=last;
     }
     return first;
   }
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
     const k=start+i+j*side;
     if(k<0||k>=size||Math.abs(X(k)-x)>5||cost(k)===255)continue;
     const a=X(k),b=Z(k),d=Math.hypot(a-x,b-z);
     if(d>4.5||fenceCrossing(x,z,a,b))continue;
     let safe=true;
     for(let t=.25;t<d;t+=.25)if(!allowed(mix(x,a,t/d),mix(z,b,t/d))){safe=false;break}
     if(safe)push(k,d*cost(k)/step,-1);
   }
   while(heap.length){
     const {k,d}=pop();
     if(d>scores[k]+.001)continue;
     if(Math.hypot(X(k)-tx,Z(k)-tz)<tolerance){
       const path=[];
       for(let p=k;p!==-1;p=parent[p])path.push({x:X(p),z:Z(p)});
       path.reverse();
       // Keep the validated first link from the rider's exact position.
       const line=[origin,path[0]];
       for(let a=0;a<path.length-1;){
         let b=Math.min(path.length-1,a+5);
         while(b>a+1&&!clear(path[a],path[b]))b--;
         line.push(path[b]);a=b;
       }
       let remaining=0;
       for(let i=line.length-1;i>=0;i--){
         const p=line[i],q=line[i+1];
         if(q)remaining+=Math.hypot(p.x-q.x,p.z-q.z);
         p.remaining=remaining;
       }
       return line;
     }
     for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
       if(!i&&!j)continue;
       const next=k+j*side+i;
       if(next<0||next>=size||Math.abs(X(next)-X(k))>step||cost(next)===255)continue;
       if(i&&j&&(cost(k+i)===255||cost(k+j*side)===255))continue;
       push(next,d+cost(next)*(i&&j?Math.SQRT2:1),k);
     }
   }
   return null;
 }
 function reset(){route=null;cursor=0;destination=''}
 function active(){
   if(!freeRide||!guideOn||!excursionGoal){reset();return null}
   if(destination!==excursionGoal){
     const point=excursionPoint(excursionGoal);
     if(!point)return null;
     destination=excursionGoal;cursor=1;
     route=plan(state.x,state.z,point);
   }
   return route;
 }
 function follow(dt,steer){
   if(Math.abs(steer)>.32){
     guideOn=false;reset();refreshTrailUI();showHint('Du styr själv · målet finns kvar på kartan');return null;
   }
   if(!active()){
     guideOn=false;reset();refreshTrailUI();showHint('Ingen fri väg härifrån. Rid en bit och försök igen.');return null;
   }
   let p=route[cursor],distance=Math.hypot(p.x-state.x,p.z-state.z);
   while(distance<.025&&cursor+1<route.length){
     p=route[++cursor];distance=Math.hypot(p.x-state.x,p.z-state.z);
   }
   const wanted=Math.atan2(p.x-state.x,p.z-state.z),delta=headingDiff(wanted,state.heading);
   const yaw=clamp(delta,-dt*2.35,dt*2.35);
   const [tx,tz]=excursionPoint(excursionGoal);
   const left=Math.max(0,Math.hypot(tx-state.x,tz-state.z)-(excursionGoal==='Stallet'?3:12));
   const speedLimit=Math.sqrt(.35+6*left);
   let speed=Math.min(state.speed,speedLimit,Math.abs(delta)>.75?0:Math.abs(delta)>.32?2.8:8.5);
   const q=route[cursor+1];
   if(q&&distance<4&&Math.abs(headingDiff(Math.atan2(q.x-p.x,q.z-p.z),wanted))>.4)speed=Math.min(speed,2+distance);
   const f=Math.min(1,speed*dt/Math.max(.001,distance));
   return {x:mix(state.x,p.x,f),z:mix(state.z,p.z,f),speed,heading:state.heading+yaw,turn:clamp(delta*2,-1,1),path:null,dir:1};
 }
 function paint(){
   if(!active())return;
   mc.save();mc.beginPath();mc.moveTo(...mapxy(state.x,state.z));
   for(let i=cursor;i<route.length;i++)mc.lineTo(...mapxy(route[i].x,route[i].z));
   mc.strokeStyle='#14364a';mc.lineWidth=4;mc.stroke();
   mc.strokeStyle='#93e7ff';mc.lineWidth=2;mc.stroke();mc.restore();
 }
 function distance(){
   if(!active())return null;
   const p=route[cursor];return Math.round(p.remaining+Math.hypot(p.x-state.x,p.z-state.z));
 }
 return {reset,plan,follow,paint,distance};
})();

function chooseOuting(name){
 outingRoute.reset();
 if(!name&&excursionGoal)guideOn=false;
 excursionGoal=name;
 trailChoice=null;
 refreshTrailUI();
 updateCourseHUD();
 if(!saveRide()&&!jumpPlan&&jumpTime<0)notice('Kunde inte spara vägvisningen.');
}
