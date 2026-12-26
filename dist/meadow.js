'use strict';
const LIMIT=420,softLandmarks=[];
const places=[
  [102,126,'Näckrosdammen'],[-95,85,'Rävudden'],[328,244,'Stenringen'],
  [-340,239,'Björkbacken'],[12,-348,'Väderkvarnen'],[-307,-243,'Ljungheden'],
  [332,-120,'Tallhöjden'],[62,351,'Utsikten']
];
function outerForest(){
 let n=128;
 const roll=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<920;i++){
   const x=roll()*870-435,z=roll()*870-435;
   if(Math.max(Math.abs(x),Math.abs(z))<282||places.some(([u,v])=>Math.hypot(u-x,v-z)<13))continue;
   if(sin(x*.07)+cos(z*.066)<-.75)continue;
   if(i%6===0)leafTree(x,z,9+roll()*7);else fir(x,z,10+roll()*13);
 }
 // Ridge silhouettes form a continuous rim outside the riding area.
 for(let i=0;i<4;i++)for(let j=-480;j<480;j+=21){
   const x=i<2?j:(i===2?455:-455),z=i>=2?j:(i?455:-455);
   // Rolling wooded ridges, softened by distance haze.
   const ridge=u=>{
     const X=i<2?u:x,Z=i>=2?u:z;
     const Y=height(X,Z)+15+8*sin(u*.024+i)+4*sin(u*.056)+2*sin(u*.14);
     return [[X,Y,Z],[X,Y-90,Z]];
   };
   const [a,b]=ridge(j),[c,d]=ridge(j+21);
   quad(a,b,d,c,rgba(49,93,97),false);
   roll();roll(); // keep subsequent landmark seeds unchanged
 }
 for(let [x,z,name] of places){
   const y=height(x,z);
   if(software){data=[];transform=p=>p}
   if(name==='Väderkvarnen'){
     tube([x,y-.8,z],[x,y+8,z],3.2,1.95,rgba(211,181,137),12);
     tube([x,y+8,z],[x,y+11,z],2.65,.18,rgba(125,52,36),12);
     box(x,y,z+2.9,1.6,2.4,.33,rgba(72,49,32));
     obstacles.push({x,z,r:3.3});
   }else if(name==='Stenringen'){
     for(let i=0;i<9;i++){
       let u=x+8*cos(i*TAU/9),v=z+8*sin(i*TAU/9),b=height(u,v);
       tube([u,b-.4,v],[u+.25,b+2+roll()*2,v],1.2,.7,rgba(127,136,112),6);
       obstacles.push({x:u,z:v,r:1});
     }
   }else if(name==='Utsikten'){
     for(let i of [-1,1])for(let j of [-1,1])box(x+i*1.6,y-.9,z+j*1.6,.24,6.4,.24,bark);
     box(x,y+3.9,z,4,.22,4,bark);
     tube([x,y+5.4,z],[x,y+7,z],3.5,.1,rgba(151,65,41),4);
     for(let i=0;i<11;i++)box(x,y+i*.36,z-1.6,1.4,.11,.15,bark);
     obstacles.push({x,z,r:2.2});
   }else if(name==='Björkbacken'||name==='Tallhöjden'){
     for(let i=0;i<12;i++){
       const u=x+sin(i*2.39)*(7+i),v=z+cos(i*2.39)*(7+i),b=height(u,v);
       if(name==='Tallhöjden'){fir(u,v,17+roll()*7);continue}
       tube([u,b-.35,v],[u+.3,b+9,v],.24,.15,rgba(229,219,192),7);
       for(let j=0;j<7;j++)box(u+.035*j,b+j*.85,v,.41,.13,.43,rgba(76,75,64));
       ell(u,b+9,v,3,4,3,rgba(173,184,58),0,8,5);
       obstacles.push({x:u,z:v,r:.38});
     }
   }
   if(software){softLandmarks.push({x,z,mesh:data});data=[];transform=null;continue}
   for(let j=0;j<200;j++){
     let u=x+roll()*25-12,v=z+roll()*25-12,b=height(u,v);
     if(nearWater(u,v))continue;
     const c=name==='Ljungheden'?rgba(185,102,187):j%2?rgba(255,207,69):rgba(255,242,183);
     tri([u-.035,b,v],[u+.035,b,v],[u,b+.5,v],greens[3]);
     ell(u,b+.5,v,.11,.085,.11,c,0,4,2);
   }
 }
}
function drawMill(){
 const [x,z]=places[4],y=height(x,z)+6.7;
 if(Math.hypot(x-state.x,z-state.z)>235)return;
 for(let j=0;j<4;j++){
   const a=natureClock*.42+j*PI/2;
   const P=(u,v)=>[x+cos(a)*u-sin(a)*v,y+sin(a)*u+cos(a)*v,z+3.5];
   tube(P(0,0),P(6,0),.14,.08,bark,5);
   quad(P(1,0),P(6,0),P(6,1.05),P(1,.34),rgba(255,232,180),false);
 }
}
const fieldNotes=[
 'Vid strandkanten flyter näckrosorna i små grupper.',
 'Här går det att följa stranden runt viken.',
 'Nio stenar står i en cirkel. Prova att rida in i mitten.',
 'Titta upp mellan de ljusa björkstammarna.',
 'Stanna en stund och följ kvarnvingarna med blicken.',
 'Mellan tuvorna blommar ljungen i lila.',
 'Här hörs vinden i tallarna.',
 'Vänd hästen mot gården och se ut över dalen.'
];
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
}
function discover(){
 if(freeRide&&excursionGoal){
   const p=excursionPoint(excursionGoal);
   if(p&&Math.hypot(state.x-p[0],state.z-p[1])<(excursionGoal==='Stallet'?3:12)){
     if(ridePrefs.visited.includes(excursionGoal))notice('Framme vid '+excursionGoal);
     excursionGoal='';
   }
 }
 if(guideOn&&!freeRide)return;
 const visited=ridePrefs.visited;
 for(let [x,z,name] of places){
   if(!visited.includes(name)&&Math.hypot(x-state.x,z-state.z)<12){
     visited.push(name);storePrefs();
     notice(visited.length===places.length?'Alla åtta platser upptäckta!':name+' · '+visited.length+'/8 upptäckta');
     if(freeRide)showHint(fieldNotes[places.findIndex(p=>p[2]===name)],4600);
   }
 }
 if(Math.max(Math.abs(state.x),Math.abs(state.z))>LIMIT-9&&natureClock>edgeHint){
   showHint('Vid bergskanten · vänd in mot dalen',2300);edgeHint=natureClock+5;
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
 if(software)return {samples};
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
     ctx.fillStyle=palette[c>.77?0:c>.56?1:2];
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
