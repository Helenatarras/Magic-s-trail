'use strict';
const $=s=>document.querySelector(s), canvas=$('#world');
const mobile=matchMedia('(pointer:coarse)').matches||window.innerWidth<700||/iPhone|iPad|Android/i.test(navigator.userAgent);
// MSAA resolves opaque edges against transparent black. The resolved
// colour already contains the fractional coverage of the foliage.
const originalGL=canvas.getContext('webgl',{alpha:true,antialias:!mobile,premultipliedAlpha:true,powerPreference:mobile?'low-power':'default'});
const software=!originalGL, ctx=software?canvas.getContext('2d',{alpha:false}):null;
const gl=originalGL||new Proxy({}, {get:(_,key)=>key==='getShaderParameter'||key==='getProgramParameter'?()=>true:()=>0});
if(software&&!ctx){$('#welcome').classList.add('hidden');$('#error').classList.remove('hidden');throw Error('Grafik saknas')}
const shader=(type,src)=>{let o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,forestVertex));
gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,forestFragment));
gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const loc={p:gl.getAttribLocation(prog,'p'),c:gl.getAttribLocation(prog,'c'),vp:gl.getUniformLocation(prog,'vp'),eye:gl.getUniformLocation(prog,'eye')};gl.enableVertexAttribArray(loc.p);gl.enableVertexAttribArray(loc.c);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
for(const key of ['wind','riderXZ','terrain','wet','clockTime','mount','direction','lettering','fogColor','lightColor','waterMode','waterTime','skyTop','skyHorizon','sunDir','moonDir','nightAmount','rainStrength','groundWet','lakeColor','overcast','windPower','dawnMist','rainFront','lunarPower','lampPower','mvMid','mvDeep','mvSea','mvLight','mvBlue'])loc[key]=gl.getUniformLocation(prog,key);
if(!software){
 gl.activeTexture(gl.TEXTURE4);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,medvindArt.strokes());
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.uniform1i(gl.getUniformLocation(prog,'seaPaint'),4);
 gl.activeTexture(gl.TEXTURE0);
}
const PI=Math.PI,TAU=2*PI,sin=Math.sin,cos=Math.cos,clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),mix=(a,b,t)=>a+(b-a)*t;
let seed=5721;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const rgba=(r,g,b)=>[r/255,g/255,b/255],col=(c,f)=>c.map(x=>Math.min(1,x*f));
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,v)=>a.map(x=>x*v),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),norm=a=>mul(a,1/(length(a)||1));
let data=[],transform=null;
// Reuse the dynamic WebGL upload between frames. Canvas and map signs keep
// their separate arrays, so building signs cannot overwrite the rider.
const movingMesh={length:0,values:new Float32Array(0)};
function appendMoving(p,c){
 const i=movingMesh.length;
 let v=movingMesh.values;
 if(i+6>v.length){
   const next=new Float32Array(Math.max(131072,v.length*2));
   next.set(v);movingMesh.values=v=next;
 }
 v[i]=p[0];v[i+1]=p[1];v[i+2]=p[2];
 v[i+3]=c[0];v[i+4]=c[1];v[i+5]=c[2];
 movingMesh.length=i+6;
}
// Stream static vertices to compact typed chunks instead of retaining millions of boxed numbers.
let staticBuild=!software,staticChunks=[],staticChunk=new Float32Array(262140),staticUsed=0,chunkUsed=0;
function meshCount(){return staticBuild?staticUsed/6:data.length/6}
function vertex(p,c){if(software&&!transform)return;if(transform)p=transform(p);if(!staticBuild){if(data===movingMesh)appendMoving(p,c);else data.push(p[0],p[1],p[2],c[0],c[1],c[2]);return}if(chunkUsed===staticChunk.length){staticChunks.push(staticChunk);staticChunk=new Float32Array(262140);chunkUsed=0}staticChunk[chunkUsed++]=p[0];staticChunk[chunkUsed++]=p[1];staticChunk[chunkUsed++]=p[2];staticChunk[chunkUsed++]=c[0];staticChunk[chunkUsed++]=c[1];staticChunk[chunkUsed++]=c[2];staticUsed+=6}
function tri(a,b,c,base,light=true){
 if(software&&!transform)return;
 if(!light){vertex(a,base);vertex(b,base);vertex(c,base);return}
 // Same local-space face normal and two-sided lighting, without per-face array maps.
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
 const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
 const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
 const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
 const shade=.73+.24*Math.abs(x*inv*.42+y*inv*.84+z*inv*.34);
 const color=[Math.min(1,base[0]*shade),Math.min(1,base[1]*shade),Math.min(1,base[2]*shade)];
 vertex(a,color);vertex(b,color);vertex(c,color)
}
function quad(a,b,c,d,base,light=true){tri(a,b,c,base,light);tri(a,c,d,base,light)}
// Reuse the unit circles for the rider, wildlife and scenery.
const meshCircles=new Map();
function meshCircle(n){
 let ring=meshCircles.get(n);
 if(!ring){
   ring=[];
   for(let i=0;i<=n;i++)ring.push([cos(i*TAU/n),sin(i*TAU/n)]);
   meshCircles.set(n,ring);
 }
 return ring;
}
function ell(x,y,z,rx,ry,rz,c,tilt=0,steps=12,rows=7){
 if((software||mobile)&&transform){steps=Math.min(steps,10);rows=Math.min(rows,6)}
 const ct=cos(tilt),st=sin(tilt),circle=meshCircle(steps);
 let prev;
 for(let j=0;j<=rows;j++){
   const b=j*PI/rows-PI/2,yy=ry*sin(b),cb=cos(b),ring=[];
   for(let i=0;i<=steps;i++){
     const zz=rz*cb*circle[i][1];
     ring.push([x+rx*cb*circle[i][0],y+yy*ct-zz*st,z+yy*st+zz*ct]);
   }
   if(prev){
     const shade=col(c,.94+.15*((j-1)/rows));
     // At either pole one triangle of each quad has zero area.
     for(let i=0;i<steps;i++){
       if(j>1)tri(prev[i],prev[i+1],ring[i+1],shade);
       if(j<rows)tri(prev[i],ring[i+1],ring[i],shade);
     }
   }
   prev=ring;
 }
}
function tube(a,b,r1,r2,c,n=8){
 if(mobile)n=Math.min(n,6);
 const v=norm(sub(b,a)),u=norm(cross(v,Math.abs(v[1])>.86?[1,0,0]:[0,1,0])),w=cross(v,u);
 const circle=meshCircle(n);
 let prevA,prevB;
 for(let i=0;i<=n;i++){
   const ca=circle[i][0],sa=circle[i][1];
   const x=u[0]*ca+w[0]*sa,y=u[1]*ca+w[1]*sa,z=u[2]*ca+w[2]*sa;
   const pa=[a[0]+x*r1,a[1]+y*r1,a[2]+z*r1],pb=[b[0]+x*r2,b[1]+y*r2,b[2]+z*r2];
   if(i){
     quad(prevA,pa,pb,prevB,c);
     if(r2>0)tri(b,prevB,pb,c);
     tri(a,pa,prevA,c);
   }
   prevA=pa;prevB=pb;
 }
}
function box(x,y,z,w,h,d,c){let X=w/2,Z=d/2,a=[x-X,y,z-Z],b=[x+X,y,z-Z],cc=[x+X,y,z+Z],dd=[x-X,y,z+Z],e=add(a,[0,h,0]),f=add(b,[0,h,0]),g=add(cc,[0,h,0]),i=add(dd,[0,h,0]);quad(a,b,f,e,c);quad(b,cc,g,f,col(c,.9));quad(cc,dd,i,g,col(c,.95));quad(dd,a,e,i,col(c,.91));quad(e,f,g,i,col(c,1.09))}
// Landscape interpreted from the visible aerial map, not a survey or navigation aid.
// Local coordinates: positive X is west (the renderer faces north along +Z).
function geo(e,n){return [-e,n]}
const HOME={x:20,z:34,heading:1.35};
const FINISH={x:-.5,z:9,pathId:14};
const height=terrainY;
function ground(x,z){return [x,height(x,z),z]}
const pathsRaw=[
 // Toarps Backaväg: curve and farm crossing, estimated from aerial imagery.
 {w:5.0,road:true,pts:[[6,265],[20,220],[18,148],[5,102],[-7,70],[-4,51],[10,30],[32,15],[79,5],[101,-7],[118,-21],[129,-49],[153,-101],[181,-155],[238,-264]]},
 // Short fictional farm connector to the mapped riding trail.
 {w:3.25,pts:[[10,30],[-20,34],[-36,37],[-60,39],[-85,41],[-99,44]]},
 // Local west section of the association's Ridutflykt, read from its public map.
 {w:3.6,mapped:true,pts:[[-7,70],[-12,78],[-27,86],[-42,88],[-53,84],[-65,75],[-77,59],[-90,48],[-99,44],[-120,38],[-144,34],[-159,28],[-174,18],[-183,7],[-185,-4],[-179,-22],[-176,-42],[-181,-57],[-189,-74],[-198,-91],[-209,-108],[-224,-121],[-242,-125],[-256,-135],[-266,-147],[-263,-169],[-252,-184],[-237,-196],[-222,-202],[-216,-213],[-212,-237],[-216,-254]]},
 // Additional game trails under tree cover; not presented as verified riding routes.
 {w:3.1,pts:[[-42,88],[-58,128],[-78,158],[-126,190],[-181,210],[-225,220],[-260,208]]},
 {w:3.2,pts:[[-176,-42],[-148,-39],[-125,-62],[-107,-100],[-116,-147],[-145,-188],[-193,-218],[-216,-254]]},
 {w:3.4,pts:[[-216,-254],[-170,-254],[-125,-245],[-91,-228],[-74,-192],[-46,-173],[-4,-189],[45,-207],[92,-224],[143,-210],[181,-155]]},
 // Local east section of the same Ridutflykt.
 {w:3.2,mapped:true,pts:[[118,-21],[137,-2],[160,25],[188,52],[212,66],[244,62],[264,57]]},
 {w:3.2,pts:[[101,-7],[135,14],[160,25],[184,90],[224,101],[240,155],[208,202],[158,219],[112,209],[82,142],[18,148]]},
 {w:3.2,pts:[[129,-49],[101,-110],[82,-146],[65,-190],[45,-207]]},
 {w:3.1,pts:[[-78,158],[-52,190],[-25,213],[20,220],[66,237],[113,259],[158,219]]},
 // Extra, fictional return loops. The mapped tracks are not cut off at
 // the edge of the playable landscape, and each former dead end joins a trail.
 {w:3.2,pts:[[6,265],[-9,269],[-24,261],[-34,245],[-30,228],[-25,213]]},
 {w:3.3,pts:[[238,-264],[253,-267],[265,-252],[259,-228],[241,-204],[212,-182],[181,-155]]},
 {w:3.2,pts:[[-260,208],[-267,191],[-264,165],[-248,140],[-219,116],[-189,98],[-154,71],[-120,38]]},
 {w:3.2,pts:[[264,57],[268,80],[266,105],[255,130],[240,155]]},
 // A quiet approach from the road to the stable yard and finish.
 {w:3.1,yard:true,pts:[[32,15],[25,11],[18,6],[8,5],[3,8],[.5,9]]}
].map(p=>({...p,pts:p.pts.map(v=>geo(...v))}));
function sample(pts){let out=[];for(let i=0;i<pts.length-1;i++){let p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)],n=Math.ceil(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])/1.65);for(let j=0;j<n;j++){let t=j/n;out.push([0,1].map(k=>.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t*t*t)))}}out.push(pts[pts.length-1]);return out}
const paths=pathsRaw.map((p,id)=>{let pts=sample(p.pts),lengths=[0];for(let i=1;i<pts.length;i++)lengths.push(lengths[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return {...p,id,pts,lengths,len:lengths[lengths.length-1]}});

const trailGrid=new Map(),trailSegments=[],cellSize=16;
function cellKey(x,z){return Math.floor(x/cellSize)+','+Math.floor(z/cellSize)}
for(let path of paths){for(let i=0;i<path.pts.length-1;i++){let a=path.pts[i],b=path.pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.001)continue;let seg={path,i,x:a[0],z:a[1],dx,dz,len,tx:dx/len,tz:dz/len};trailSegments.push(seg);for(let gx=Math.floor((Math.min(a[0],b[0])-14)/cellSize);gx<=Math.floor((Math.max(a[0],b[0])+14)/cellSize);gx++)for(let gz=Math.floor((Math.min(a[1],b[1])-14)/cellSize);gz<=Math.floor((Math.max(a[1],b[1])+14)/cellSize);gz++){let key=gx+','+gz;if(!trailGrid.has(key))trailGrid.set(key,[]);trailGrid.get(key).push(seg)}}}
function projection(seg,x,z){let t=clamp(((x-seg.x)*seg.dx+(z-seg.z)*seg.dz)/(seg.len*seg.len),0,1),xx=seg.x+seg.dx*t,zz=seg.z+seg.dz*t;return {seg,t,x:xx,z:zz,d:Math.hypot(x-xx,z-zz)}}
function nearestTrail(x,z,wide=false,heading=null){let list=wide?trailSegments:(trailGrid.get(cellKey(x,z))||[]),best=null,rank=Infinity;for(let seg of list){let p=projection(seg,x,z),align=heading===null?1:Math.abs(seg.tx*sin(heading)+seg.tz*cos(heading)),r=p.d+(1-align)*1.8;if(r<rank){rank=r;best=p}}return best}
function nearPath(x,z,extra=0){for(let seg of trailGrid.get(cellKey(x,z))||[]){if(projection(seg,x,z).d<seg.path.w/2+extra+.45)return true}return false}
const courseSpecs=[
 [1,[-49,38],'stream'],[1,[-76,40],'log'],
 [2,[-179,-28],'brush'],[2,[-222,-119],'double'],[2,[-245,-183],'stone'],
 [3,[-63,134],'log'],[4,[-124,-62],'stream'],[5,[-91,-228],'coop'],
 [6,[180,42],'brush'],[7,[224,101],'table'],[8,[101,-110],'stream'],[9,[-25,213],'ditch']
];
function crossing(pathId,target){const path=paths[pathId],pts=path.pts;let idx=1,dist=Infinity;for(let i=1;i<pts.length-1;i++){let d=Math.hypot(pts[i][0]-target[0],pts[i][1]-target[1]);if(d<dist){dist=d;idx=i}}let [x,z]=pts[idx],t=norm([pts[idx+1][0]-pts[idx-1][0],0,pts[idx+1][1]-pts[idx-1][1]]);return {x,z,nx:t[0],nz:t[2],ux:t[2],uz:-t[0],width:path.w/2+.63}}
const waterways=[],ponds=[{x:91,z:123,rx:10,rz:7},{x:-82,z:83,rx:13,rz:9}];
for(let [pathId,g,kind] of courseSpecs){if(kind!=='stream')continue;let o=crossing(pathId,geo(...g)),i=waterways.length,extent=i===0?78:54,pts=[];
 for(let u=-extent;u<=extent;u+=1.3){let bend=(1-Math.exp(-Math.abs(u)/12))*(12*sin(u*.073+i)+6*sin(u*.155+i*.9)),x=o.x+o.ux*u+o.nx*bend,z=o.z+o.uz*u+o.nz*bend;pts.push({x,z,w:1.04+.23*sin(u*.11)*Math.min(1,Math.abs(u)/9)+.16*sin(u*.27)*Math.min(1,Math.abs(u)/9)})}
 waterways.push({pts,o});for(let e of [pts[0],pts[pts.length-1]])ponds.push({x:e.x,z:e.z,rx:i===0?6.6:4.7,rz:i===0?5.1:4.0});
}
function nearWater(x,z,extra=0){for(let p of ponds)if(((x-p.x)/(p.rx+extra+.25))**2+((z-p.z)/(p.rz+extra+.25))**2<1)return true;for(let w of waterways){let o=w.o;if(Math.abs((x-o.x)*o.nx+(z-o.z)*o.nz)>21+extra)continue;for(let p of w.pts)if(Math.abs(x-p.x)<p.w+extra+.75&&Math.abs(z-p.z)<p.w+extra+.75)return true}return false}
buildRelief();
buildGround();
// Shared pink-grey gravel for the courtyard and its approach.
const yardGravel=rgba(158,149,143),trailFaces=[];
for(const path of paths){
 let q=path.pts,width=path.w*.5,rows=[];
 for(let i=0;i<q.length;i++){let before=q[Math.max(0,i-1)],after=q[Math.min(q.length-1,i+1)],v=norm([after[0]-before[0],0,after[1]-before[1]]),n=[v[2],-v[0]],p=q[i];rows.push({p,n})}
 const pos=(row,t)=>{let x=row.p[0]+row.n[0]*t,z=row.p[1]+row.n[1]*t;return [x,height(x,z)+.16-(path.yard?0:.15*smoothUnit((Math.abs(t/width)-.64)/.36)),z]};
 for(let i=0;i<rows.length-1;i++){let a=rows[i],b=rows[i+1],base=path.road?rgba(151,149,137):path.yard?yardGravel:rgba(153,115,75),c=col(base,.96+.045*sin(i*.27));let full=[pos(a,-width),pos(b,-width),pos(b,width),pos(a,width)];trailFaces.push({points:full,c,centre:[(a.p[0]+b.p[0])/2,(a.p[1]+b.p[1])/2]});
  // Subdividing across the width prevents the road from being buried under hills.
  for(let j=0;j<5;j++){let lo=mix(-width,width,j/5),hi=mix(-width,width,(j+1)/5);
   if(path.yard){quad(pos(a,lo),pos(b,lo),pos(b,hi),pos(a,hi),c,false);continue}
   // Trail material uses negative red and carries the lateral coordinate in green.
   const point=(row,v)=>vertex(pos(row,v),[path.road?-2:-1,v/width,c[0]]);
   point(a,lo);point(b,lo);point(b,hi);point(a,lo);point(b,hi);point(a,hi);
  }
 }
}

const trailEnd=meshCount();
// Consistent map and 3D forest openings, traced approximately from the visible geography.
const fieldPolygons=[
 [[-21,-13],[-54,-29],[-74,-62],[-91,-107],[-94,-145],[-75,-173],[-51,-171],[-49,-199],[-27,-222],[-9,-205],[8,-165],[32,-128],[45,-81],[62,-38],[40,-18],[12,-13]],
 [[7,31],[17,70],[23,121],[42,168],[68,211],[84,265],[121,265],[137,228],[114,185],[91,148],[112,125],[133,107],[115,74],[90,49],[51,22],[36,14]],
 [[-67,83],[-88,103],[-83,128],[-60,141],[-49,120],[-45,94]],
 [[159,-144],[183,-144],[215,-162],[247,-211],[263,-245],[237,-260],[211,-234],[189,-205]],
 [[120,160],[145,181],[169,192],[185,165],[205,155],[223,126],[217,98],[187,112],[155,140]]
].map(a=>a.map(v=>geo(...v)));
const clearingPolygons=[
 [[-265,40],[-231,46],[-209,77],[-193,114],[-214,144],[-245,149],[-265,194]],
 [[211,68],[238,58],[265,69],[265,144],[247,174],[230,150]],
 [[-260,-205],[-236,-207],[-219,-237],[-246,-264],[-265,-264]]
].map(a=>a.map(v=>geo(...v)));
function insidePoly(x,z,poly){let inP=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let [a,b]=poly[i],[c,d]=poly[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inP=!inP}return inP}
function pasture(x,z){return fieldPolygons.some(p=>insidePoly(x,z,p))}
function clearcut(x,z){return clearingPolygons.some(p=>insidePoly(x,z,p))}
function farmyard(x,z){return x>-37&&x<50&&z>-27&&z<34}
function openLand(x,z){return pasture(x,z)||clearcut(x,z)||farmyard(x,z)}
const ARENA={x:29,z:5,rx:11.5,rz:16};
function inArena(x,z){return ((x-ARENA.x)/ARENA.rx)**2+((z-ARENA.z)/ARENA.rz)**2<1}
const forests=[], treeRanges=[], obstacles=[], course=[], buildings=[], fences=[];
const groundColor=rgba(88,115,57),moss=rgba(86,106,52),grass=rgba(109,141,72),bark=rgba(94,71,44),brownbark=rgba(91,70,53),greens=[rgba(39,87,76),rgba(49,104,75),rgba(64,107,55),rgba(74,114,62),rgba(89,122,61)],beech=[rgba(103,133,61),rgba(139,163,66),rgba(80,113,49),rgba(105,151,72)];
// Preserve the original tree and wildlife layout when changing ground resolution.
for(let i=0;i<192*192;i++)rand();
const groundStart=meshCount();
// Like Medvind's lund, vary crown width and habit independently of height.
// Retain the old layout RNG sequence (1+5*9 fir, 1+4*3 broadleaf).
// Interpolate tip exposure on the existing branch triangles. The integer
// part of blue distinguishes a conifer tip (2) from the interior (1).
function firFace(a,b,c,base,k){
 const [r,g,blue]=col(base,k);
 vertex(a,[2+r,g,1+blue]);vertex(b,[2+r,g,2+blue]);vertex(c,[2+r,g,1+blue]);
}
function crownTone(c,k){const [r,g,b]=col(c,k);return [2+r,g,b]}
function fir(x,z,h){
 if(software){for(let i=0;i<46;i++)rand();forests.push([x,z,h,0]);obstacles.push({x,z,r:0.55});return}
 flareRoots(x,z,h);
 const start=meshCount(),y=height(x,z),c=greens[Math.floor(rand()*greens.length)];
 const shape=skyHash(x+4*z),width=.14+.115*shape,skirt=.18+.28*skyHash(x-z);
 tube([x,y,z],[x,y+h*.96,z],.18+h*.009,.046,[brownbark[0],-brownbark[1],brownbark[2]],7);
 const trunkEnd=meshCount();
 for(let i=0;i<5;i++){
  const k=i/5,yy=y+h*(skirt+k*(.94-skirt)),r=h*width*(1-.89*k);
  const ang=rand()*TAU,top=[x,y+h*(skirt+(1-skirt)*(.36+.8*k)),z];
  for(let j=0;j<8;j++){
   const a=ang+j*TAU/8,span=.43+.12*sin(j*13+x),length=r*(.83+rand()*.32);
   const v=(angle,f,dy)=>[x+length*f*cos(angle),yy+dy*h,z+length*f*sin(angle)];
   const left=v(a-span,.68,.019),right=v(a+span,.67,.011),tip=v(a,1,-.036-.034*sin(j*3.1+z));
   const tone=.70+.29*k+.13*cos(a-.8);
   firFace(left,tip,top,c,tone);
   firFace(top,tip,right,c,tone*1.14);
   firFace(right,tip,left,c,.59);
  }
 }
 const tree=[x,z,h,0];forests.push(tree);treeRanges.push({tree,start,trunkEnd,end:meshCount()});obstacles.push({x,z,r:.55})
}
function leafCrown(x,y,z,r,h,c,seed){
 const bottom=[x,y-h*.77,z],top=[x+r*.17,y+h,z],lower=[],upper=[];
 for(let i=0;i<8;i++){
  const a=i*TAU/8,variation=skyHash(seed+i);
  lower.push([x+r*cos(a)*(.85+.3*variation),y-h*(.09+.42*variation),z+r*sin(a)]);
  upper.push([x+r*.81*cos(a+.32),y+h*(.37+.4*variation),z+r*.83*sin(a+.32)]);
 }
 for(let i=0;i<8;i++){
  const j=(i+1)%8,tone=.95+.19*cos(i*TAU/8-.7);
  tri(bottom,lower[i],lower[j],crownTone(c,.62),false);
  tri(lower[i],upper[i],lower[j],crownTone(c,tone*.88),false);
  tri(upper[i],upper[j],lower[j],crownTone(c,tone),false);
  tri(upper[i],top,upper[j],crownTone(c,tone*1.24),false);
 }
}
function leafTree(x,z,h){
 if(software){for(let i=0;i<13;i++)rand();forests.push([x,z,h,1]);obstacles.push({x,z,r:0.6});return}
 flareRoots(x,z,h);
 const start=meshCount(),y=height(x,z),c=beech[Math.floor(rand()*beech.length)];
 const seed=x+z*13,birch=skyHash(seed)<.33,width=birch?.135:.18+.07*skyHash(z-x);
 const wood=birch?rgba(207,200,170):rgba(101,79,59);
 tube([x,y,z],[x+.22,y+h*.82,z],birch?.19:.33,.09,[wood[0],-wood[1],wood[2]],7);const trunkEnd=meshCount();
 const phase=skyHash(seed+3)*TAU;
 for(let i=0;i<4;i++){
  let a=phase+i*2.4+rand()*.5,r=h*width*.84,xx=x+sin(a)*r,zz=z+cos(a)*r,yy=y+h*(.54+i*.082+rand()*.09);
  tube([x,y+h*(.33+.068*i),z],[xx,yy,zz],.125,.04,wood,5);
  leafCrown(xx,yy,zz,r,h*.165,col(c,.78+.23*rand()+i*.06),seed+i);
  if(!mobile||i%2===0)leafCrown(xx+r*.69*sin(a+.54),yy-h*.06,zz+r*.69*cos(a+.54),r*.62,h*.092,col(c,.93+i*.064),seed-i);
 }
 leafCrown(x,y+h*.85,z,h*width,h*.19,col(c,1.14),seed*3);
 const tree=[x,z,h,1];forests.push(tree);treeRanges.push({tree,start,trunkEnd,end:meshCount()});obstacles.push({x,z,r:.6})
}
// Preserve deep forest, but keep a generous open riding corridor around every track.
for(let i=0;i<1210;i++){let x=rand()*548-274,z=rand()*548-274;if(openLand(x,z)||nearPath(x,z,7.8)||nearWater(x,z,2))continue;let h=10+rand()*11;if((x< -35&&z<80&&rand()<.65)||rand()<.16)leafTree(x,z,h);else fir(x,z,h)}
for(let p of paths.slice(1)){for(let i=4;i<p.pts.length;i+=9){if(rand()<.3)continue;let q=p.pts[i],prev=p.pts[i-1],next=p.pts[Math.min(p.pts.length-1,i+1)],v=norm([next[0]-prev[0],0,next[1]-prev[1]]);for(let sign of [-1,1]){let off=11+rand()*6,x=q[0]+v[2]*sign*off,z=q[1]-v[0]*sign*off;if(openLand(x,z)||nearPath(x,z,7.8)||nearWater(x,z,2)||forests.some(t=>Math.hypot(x-t[0],z-t[1])<4.2))continue;if(x< -20&&rand()<.52)leafTree(x,z,11+rand()*8);else fir(x,z,12+rand()*9)}}}
// Wild grasses and small stones, clusters at trail edges.
for(let i=0;i<4600;i++){let x=rand()*540-270,z=rand()*540-270;if(nearPath(x,z,-.75)||farmyard(x,z)||inArena(x,z)||nearWater(x,z))continue;let y=height(x,z),c=col(pasture(x,z)?grass:greens[2],.85+rand()*.55),h=.15+rand()*.31;for(let j=0;j<2;j++){let v=rand()*TAU;tri([x-.08,y,z],[x+.08,y,z],[x+cos(v)*.23,y+h,z+sin(v)*.23],c);tri([x,y,z-.10],[x,y,z+.10],[x+sin(v)*.15,y+h*.8,z+cos(v)*.15],c)}}
for(let i=0;i<95;i++){let p=paths[1+Math.floor(rand()*(paths.length-1))],q=p.pts[Math.floor(rand()*p.pts.length)],x=q[0]+(rand()>.5?1:-1)*(2.3+rand()*1.7),z=q[1]+(rand()-.5)*5;if(nearPath(x,z,-.5))continue;let r=.24+rand()*.6;ell(x,height(x,z)+r*.15,z,r,r*.53,r*.85,rgba(112,114,99),0,7,4)}
// Mature trees around the house garden, visible in the aerial and summer photos.
// Preserve the procedural seed so these additions do not alter the rest of the ride.
{let landscapeSeed=seed;for(let [x,z,h] of [[-40,1,9],[-42,-24,10],[-30,-33,9]])leafTree(x,z,h);seed=landscapeSeed}
// Farm buildings based on the reference photographs and aerial view. Dimensions remain estimates.
// Positive red above 4 marks architectural glass. Green stores the
// interior brightness. Collect light positions in the same local frame
// as each window so they follow the building's orientation.
const yardLights=[];
function yardPower(){
 const y=atmosphere.sun[1],night=atmosphere.night;
 return Math.max(smoothUnit((night+.51*(1-night)*Math.exp(-Math.abs(y)*5.5)-.04)/.60),
   .48*(1-smoothUnit(y/.13)))+.09*rainAmount*(1-night);
}
function buildingFaces(b){
 let {x,z,w,d,h,wall,roof,doorX,kind,angle=0}=b,rot=d>w,L=Math.max(w,d),D=Math.min(w,d),Y=h+D*.38,base=height(x,z),P=(u,y,v)=>{let dx=rot?-v:u,dz=rot?u:v;return [x+dx*cos(angle)-dz*sin(angle),base+y,z+dx*sin(angle)+dz*cos(angle)]},X=L/2,Z=D/2;
 let a=P(-X,0,-Z),bb=P(X,0,-Z),c=P(X,0,Z),e=P(-X,0,Z),A=P(-X,h,-Z),B=P(X,h,-Z),C=P(X,h,Z),E=P(-X,h,Z),f=P(-X,Y,0),g=P(X,Y,0);
 let faces=[[[bb,c,C,B],col(wall,.79)],[[e,a,A,E],col(wall,.86)],[[A,E,f],wall],[[B,C,g],wall]];
 // Short wall sections give the software renderer a local depth for roses and
 // other objects in front of long facades, instead of sorting the entire wall.
 let sections=Math.ceil(L/1.5);for(let i=0;i<sections;i++){let u0=-X+L*i/sections,u1=-X+L*(i+1)/sections;
  faces.push([[P(u0,0,-Z),P(u1,0,-Z),P(u1,h,-Z),P(u0,h,-Z)],wall]);
  faces.push([[P(u1,0,Z),P(u0,0,Z),P(u0,h,Z),P(u1,h,Z)],wall]);
  faces.push([[P(u0,h,-Z),P(u1,h,-Z),P(u1,Y,0),P(u0,Y,0)],roof]);
  faces.push([[P(u1,h,Z),P(u0,h,Z),P(u0,Y,0),P(u1,Y,0)],col(roof,.83)]);
 }
 let trim=kind==='stable'?rgba(65,67,61):rgba(230,229,211),glass=[4,0,0];
 for(let side of [-1,1])for(let u=-X+2;u<X-1;u+=kind==='stable'?5.4:kind==='red'?6.1:4.2){let v=side*(Z+.035),bottom=kind==='stable'?h*.42:h*.31,top=kind==='stable'?h*.66:h*.67,half=kind==='stable'?.55:kind==='red'?1.35:.66;
  // Leave the doorway clear rather than drawing a window behind it.
  const firstPane=faces.length;
  let doorSide=kind==='red'?-1:1;if(side===doorSide&&Math.abs(u-clamp(doorX,-X+1,X-1))<half+.9)continue;
  faces.push([[P(u-half-.12,bottom-.12,v),P(u+half+.12,bottom-.12,v),P(u+half+.12,top+.12,v),P(u-half-.12,top+.12,v)],trim]);
  let glow=0;
  if(kind==='stable'&&side===1&&u>-2&&u<0)glow=.67;
  if(kind==='red'&&side===-1&&u>-3&&u<0)glow=.78;
  if(kind==='home'&&rot&&u>1&&u<5)glow=.89;
  if(glow)yardLights.push(P(u,(bottom+top)/2,side*(Z+.19)));
  v=side*(Z+.05);faces.push([[P(u-half,bottom,v),P(u+half,bottom,v),P(u+half,top,v),P(u-half,top,v)],[4,glow,0]]);
  const crossbar=mix(bottom,top,.64),bar=v+side*.017;
  faces.push([[P(u-half,crossbar-.025,bar),P(u+half,crossbar-.025,bar),P(u+half,crossbar+.025,bar),P(u-half,crossbar+.025,bar)],trim]);
  faces.push([[P(u-.035,bottom,v+side*.01),P(u+.035,bottom,v+side*.01),P(u+.035,top,v+side*.01),P(u-.035,top,v+side*.01)],trim]);
  if(kind==='stable'&&side===1){
   // A narrow projecting sill and boxes of red geraniums below the panes.
   const ledge=Z+.22,lo=bottom-.16;
   const board=(x0,y0,x1,y1,z,color)=>faces.push([[P(x0,y0,z),P(x1,y0,z),P(x1,y1,z),P(x0,y1,z)],color]);
   board(u-.73,lo,u+.73,lo+.065,ledge,col(trim,1.34));
   faces.push([[P(u-.73,lo+.065,Z),P(u+.73,lo+.065,Z),P(u+.73,lo+.065,ledge),P(u-.73,lo+.065,ledge)],col(trim,1.58)]);
   if(Math.abs(u)<10){
    const pot=rgba(126,65,41),front=Z+.338;
    faces.push([[P(u-.53,lo-.105,front-.05),P(u+.53,lo-.105,front-.05),P(u+.62,lo+.075,front),P(u-.62,lo+.075,front)],pot]);
    board(u-.64,lo+.045,u+.64,lo+.09,front+.01,col(pot,1.34));
    for(let k of [-1,1])faces.push([[P(u+k*.53,lo-.105,Z),P(u+k*.53,lo-.105,front-.05),P(u+k*.62,lo+.075,front),P(u+k*.62,lo+.075,Z)],col(pot,.82)]);
    for(let j=0;j<20;j++){
     const a=u-.57+j*.06,b=lo+.096+.027*sin(j*17),z=front+.016+.035*cos(j*2.35);
     const leaf=rgba(49,95+23*sin(j*2),49);
     faces.push([[P(a-.085,b,z),P(a,b+.13,z-.042),P(a+.084,b+.02,z),P(a+.035,b-.04,z+.05)],leaf]);
     if(j%2)continue;
     const tip=b+.125+.045*cos(j*1.7);
     board(a-.009,b,a+.009,tip,z,leaf);
     for(let q=0;q<3;q++){
      const xx=a+.037*cos(q*2.1),yy=tip+.035*sin(q*2.1),zz=z+.018+.008*q;
      faces.push([[P(xx-.046,yy,zz),P(xx,yy+.05,zz),P(xx+.043,yy,zz),P(xx,yy-.043,zz)],q===1?rgba(249,119,107):rgba(176+q*19,42,50)]);
     }
    }
   }
  }
  // Paint frame, glass and bars together in the Canvas depth queue.
  if(software)for(let i=firstPane;i<faces.length;i++)faces[i].paneGroup=faces[firstPane][0];
 }
 let u=clamp(doorX,-X+1,X-1),doorSide=kind==='red'?-1:1,v=doorSide*(Z+.07),door=kind==='stable'?rgba(42,44,40):kind==='red'?rgba(153,187,172):rgba(71,58,47);
 if(kind==='stable'){
  // The stable entrance has a gently arched top in the reference photographs.
  const arch=(v,width,top,bottom)=>{let spring=top-width,ps=[P(u-width,bottom,v),P(u+width,bottom,v)];for(let i=0;i<=8;i++){let t=PI*i/8;ps.push(P(u+width*cos(t),spring+width*sin(t),v))}return ps};
  faces.push([arch(v,.78,h*.8,0),trim]);v=doorSide*(Z+.085);faces.push([arch(v,.70,h*.78,.02),door]);
  // Inset oak boards under the arch, hand-forged straps and latch.
  const plank=(x0,y0,x1,y1,z,color)=>faces.push([[P(u+x0,y0,v+z),P(u+x1,y0,v+z),P(u+x1,y1,v+z),P(u+x0,y1,v+z)],color]);
  const lintel=h*.78-.70;
  for(let j=0;j<12;j++){
   const left=-.676+j*.113,right=left+.106,edge=Math.max(Math.abs(left),Math.abs(right));
   const top=lintel+.95*Math.sqrt(.70*.70-edge*edge);
   plank(left,.035,right,top,.015,rgba(77+7*sin(j*7),63+4*cos(j*9),46));
  }
  for(const yy of [.27,1.11,lintel-.14]){
   plank(-.682,yy-.045,.682,yy+.045,.03,trim);
   for(const xx of [-.61,.61])plank(xx-.017,yy-.017,xx+.017,yy+.017,.044,rgba(177,159,115));
  }
  plank(.395,.94,.46,1.17,.045,trim);
  plank(.26,1.01,.459,1.048,.065,rgba(187,151,87));
  // Copper hood, frosted glass and dark metal foot above the arch.
  const ly=h*.875,lz=Z+.22;
  yardLights.unshift(P(u,ly,lz));
  const ring=(y,r)=>Array.from({length:6},(_,j)=>P(u+r*cos(TAU*j/6),ly+y,lz+r*sin(TAU*j/6)));
  const bands=[ring(-.16,.09),ring(-.125,.105),ring(.095,.125),ring(.106,.165),ring(.22,.035)];
  for(let i=0;i<4;i++)for(let j=0;j<6;j++){
   const k=(j+1)%6,a=bands[i],b=bands[i+1];
   faces.push([[a[j],a[k],b[k],b[j]],i===1?[5,1,0]:col(rgba(63,53,43),.84+.24*cos(j))]);
  }
  faces.push([bands[0],trim],[bands[4],trim]);
 }else{
  faces.push([[P(u-.78,0,v),P(u+.78,0,v),P(u+.78,h*.8,v),P(u-.78,h*.8,v)],trim]);
  v=doorSide*(Z+.085);faces.push([[P(u-.70,.02,v),P(u+.70,.02,v),P(u+.70,h*.78,v),P(u-.70,h*.78,v)],door]);
 }
 if(kind==='red'){v=doorSide*(Z+.10);for(let dx of [-.35,.35])faces.push([[P(u+dx-.24,h*.51,v),P(u+dx+.24,h*.51,v),P(u+dx+.24,h*.68,v),P(u+dx-.24,h*.68,v)],glass])}
 // Red vertical timber cladding and the two framed windows on the outer gable.
 if(kind==='red'){
  let boards=col(wall,.83);
  for(let side of [-1,1])for(let u=-X+.3;u<X;u+=.34){let v=side*(Z+.012);faces.push([[P(u,.03,v),P(u+.025,.03,v),P(u+.025,h-.02,v),P(u,h-.02,v)],boards])}
  for(let v of [-D*.23,D*.23]){
   let u=-X-.04,lo=h*.32,hi=h*.68,half=.55;
   faces.push([[P(u,lo-.12,v-half-.12),P(u,lo-.12,v+half+.12),P(u,hi+.12,v+half+.12),P(u,hi+.12,v-half-.12)],trim]);
   u=-X-.055;faces.push([[P(u,lo,v-half),P(u,lo,v+half),P(u,hi,v+half),P(u,hi,v-half)],glass]);
   u=-X-.065;faces.push([[P(u,lo,v-.03),P(u,lo,v+.03),P(u,hi,v+.03),P(u,hi,v-.03)],trim]);
  }
 }
 // Thin seams evoke the corrugated grey metal roofs in the photographs.
 if(kind==='stable'||kind==='red')for(let u=-X+.3;u<X;u+=.48)for(let side of [-1,1]){
  let a=P(u,h+.025,side*Z),b=P(u,Y+.025,0),c=P(u+.045,Y+.025,0),d=P(u+.045,h+.025,side*Z);faces.push([[a,b,c,d],col(roof,1.14)]);
 }
 // White cross-gabled dormer with the pair of dark garden-facing windows.
 // Its proportions are estimated from the photographs; the aerial image has no scale.
 if(kind==='home'&&rot){
  let half=1.9,front=Z+.08,back=Z-2.2,eave=h+1.2,peak=h+2.2,white=wall,dark=rgba(44,43,38),pane=rgba(53,66,63);
  faces.push([[P(-half,h-.05,front),P(half,h-.05,front),P(half,eave,front),P(-half,eave,front)],white]);
  faces.push([[P(-half,eave,front),P(half,eave,front),P(0,peak,front)],white]);
  for(let side of [-1,1])faces.push([[P(side*half,h-.05,front),P(side*half,h-.05,back),P(side*half,eave,back),P(side*half,eave,front)],col(white,.90)]);
  faces.push([[P(-half,eave,front),P(-half,eave,back),P(0,peak,back),P(0,peak,front)],roof]);
  faces.push([[P(half,eave,back),P(half,eave,front),P(0,peak,front),P(0,peak,back)],col(roof,.83)]);
  for(let u of [-.87,.87]){let v=front+.025,lo=h+.15,hi=h+1.02;
   faces.push([[P(u-.48,lo-.08,v),P(u+.48,lo-.08,v),P(u+.48,hi+.08,v),P(u-.48,hi+.08,v)],dark]);
   v+=.015;faces.push([[P(u-.38,lo,v),P(u+.38,lo,v),P(u+.38,hi,v),P(u-.38,hi,v)],pane]);
   v+=.01;faces.push([[P(u-.035,lo,v),P(u+.035,lo,v),P(u+.035,hi,v),P(u-.035,hi,v)],dark]);
  }
 }
 // The photographed house has dark timber in its upper gables.
 if(kind==='home'||kind==='outbuilding')for(let t of [-X,X]){let off=t<0?-.04:.04;faces.push([[P(t+off,h, -Z),P(t+off,h,Z),P(t+off,Y,0)],rgba(47,43,38)])}
 return faces;
}
function house(e,n,w,d,h,wall,roof,doorX=0,kind='generic',angle=0){let [x,z]=geo(e,n),b={x,z,w,d,h,wall,roof,doorX,kind,angle};b.faces=buildingFaces(b);buildings.push(b);
 // Keep the roof and plaster free of moving grass texture. Bake a
 // soft wash of shade under the roofline and at the foundation.
 const base=height(x,z);
 for(let [ps,c] of b.faces){
  const paint=ps.map(p=>{
   if(c[0]>3.5)return c;
   const y=p[1]-base,tint=y>h+.001?1:y<.2?.77:y>h-.05?.84:.99;
   return [6+c[0]*tint,c[1]*tint,c[2]*tint];
  });
  for(let i=1;i<ps.length-1;i++)for(let j of [0,i,i+1])vertex(ps[j],paint[j]);
 }
 obstacles.push({x,z,rx:w/2+.6,rz:d/2+.6,angle})}
// White stable wing, red timber wing and separate white dwelling.
house(-7,6,9,28,3.7,rgba(226,224,208),rgba(112,117,112),3,'stable');
house(3,15,20,8,3.7,rgba(151,57,45),rgba(112,117,112),4,'red');
house(24,-7,11,17,4.2,rgba(231,231,211),rgba(65,62,56),-3,'home',.42);
// The aerial view and garden photographs show a lower adjoining wing on the dwelling.
house(28,-16,10,6,2.7,rgba(231,231,211),rgba(65,62,56),0,'home',.20);
house(3,-15,10,7,2.6,rgba(226,224,208),rgba(100,104,97),0,'outbuilding');
// Port, stable, red wing and the two sides of the dwelling.
gl.uniform3fv(gl.getUniformLocation(prog,'yardLamp[0]'),yardLights.flat());
// Terrain-following yard and oval sand riding area west of the farm.
const surfaceFaces=[];
function surface(ps,c){let pts=ps.map(([x,z])=>[x,height(x,z)+.06,z]),centre=ps.reduce((a,p)=>[a[0]+p[0]/ps.length,a[1]+p[1]/ps.length],[0,0]);surfaceFaces.push({points:pts,c,centre});for(let i=1;i<pts.length-1;i++)tri(pts[0],pts[i],pts[i+1],c,false)}
let gravel=yardGravel;
// Gravel is concentrated in the open courtyard, leaving the house garden green.
for(let x=-15;x<3;x+=3)for(let z=-7;z<11;z+=3)surface([[x,z],[x+3,z],[x+3,z+3],[x,z+3]],col(gravel,.97+.035*sin(x*2+z)));
for(let i=0;i<48;i++){let a=i*TAU/48,b=(i+1)*TAU/48,E=(t,r)=>[ARENA.x+cos(t)*ARENA.rx*r,ARENA.z+sin(t)*ARENA.rz*r];for(let j=0;j<4;j++){let lo=j/4,hi=(j+1)/4,c=rgba(184+(i%3)*3,161,119);surface([E(a,lo),E(a,hi),E(b,hi),E(b,lo)],c)}}
function fence(x1,z1,x2,z2){fences.push([x1,z1,x2,z2]);let n=Math.ceil(Math.hypot(x2-x1,z2-z1)/4);for(let i=0;i<=n;i++){let t=i/n,x=mix(x1,x2,t),z=mix(z1,z2,t),y=height(x,z);box(x,y,z,.16,1.23,.16,rgba(119,100,67));if(i<n){let t2=(i+1)/n,xx=mix(x1,x2,t2),zz=mix(z1,z2,t2),yy=height(xx,zz);for(let h of [.45,.93])tube([x,y+h,z],[xx,yy+h,zz],.045,.045,rgba(134,117,77),5)}}}
// Leave real openings where a mapped trail crosses the pasture or arena.
function fenceWithGates(x1,z1,x2,z2){
 const n=Math.max(1,Math.ceil(Math.hypot(x2-x1,z2-z1)/.4));let start=null;
 for(let i=0;i<n;i++){
  const t=(i+.5)/n,open=nearPath(mix(x1,x2,t),mix(z1,z2,t),1.2);
  if(!open&&start===null)start=i;
  if((open||i===n-1)&&start!==null){
   const end=open?i:i+1;
   if(end>start)fence(mix(x1,x2,start/n),mix(z1,z2,start/n),mix(x1,x2,end/n),mix(z1,z2,end/n));
   start=null;
  }
 }
}
// Fence the central pasture while leaving gates and game paths open.
function fenceGeo(a,b){fence(...geo(...a),...geo(...b))}
const southFence=fieldPolygons[0];
for(let i=0;i<southFence.length;i++){if(i===0||i===8||i===14)continue;let a=southFence[i],b=southFence[(i+1)%southFence.length];fenceWithGates(...a,...b)}
for(let i=0;i<22;i++){if(i===4||i===5||i===6)continue;let a=i*TAU/22,b=(i+1)*TAU/22;fenceWithGates(ARENA.x+cos(a)*(ARENA.rx+.65),ARENA.z+sin(a)*(ARENA.rz+.65),ARENA.x+cos(b)*(ARENA.rx+.65),ARENA.z+sin(b)*(ARENA.rz+.65))}
// A dozen cross-country obstacles, laid perpendicular to existing riding tracks.
// Streams flow along irregular banks through the forest into woodland pools.
// Water sits just above the local terrain mesh, with a continuous ribbon and shoreline.
// Surface metadata in the colour slots. Channel coordinates run along
// the course, while pools use local offsets and an atlas row.
function channel(i,l,r){
 return [[Math.abs(l),i,1.5],[Math.abs(l),i+1,1.5],[Math.abs(r),i+1,1.5],[Math.abs(r),i,1.5]];
}
const waterStart=meshCount(),waterFaces=[],waterSet=new Set();
function waterFace(points,c,material=null){let centre=points.reduce((a,p)=>[a[0]+p[0]/points.length,a[1]+p[2]/points.length],[0,0]);let item={points,c,centre,material};waterFaces.push(item);waterSet.add(item);
 for(let i=1;i<points.length-1;i++){
  if(!material){tri(points[0],points[i],points[i+1],c,false);continue}
  for(const j of [0,i,i+1])vertex(points[j],material[j]);
 }
}
function waterPoint(x,z,h=.23){return [x,height(x,z)+h,z]}
for(let w of waterways){
 const rows=w.pts.map((p,i)=>{let a=w.pts[Math.max(0,i-1)],b=w.pts[Math.min(w.pts.length-1,i+1)],v=norm([b.x-a.x,0,b.z-a.z]);return {...p,ux:v[2],uz:-v[0]}});
 const P=(p,u,h=.23)=>waterPoint(p.x+p.ux*u,p.z+p.uz*u,h);
 for(let i=0;i<rows.length-1;i++){let a=rows[i],b=rows[i+1];
  for(let sign of [-1,1]){waterFace([P(a,sign*a.w,.24),P(b,sign*b.w,.24),P(b,sign*(b.w+.45),.18),P(a,sign*(a.w+.45),.18)],col(rgba(103,99,69),.90+.13*sin(i*.7)));waterFace([P(a,sign*a.w*.785,.249),P(b,sign*b.w*.785,.249),P(b,sign*b.w,.245),P(a,sign*a.w,.245)],rgba(78,117,108),channel(i,.785,1))}
  for(let k=0;k<4;k++){let l=mix(-1,1,k/4)*.79,r=mix(-1,1,(k+1)/4)*.79,c=col(rgba(64,127,140),.88+.20*sin(i*.25+k*1.6));waterFace([P(a,l*a.w,.25),P(b,l*b.w,.25),P(b,r*b.w,.25),P(a,r*a.w,.25)],c,channel(i,l,r))}
  if(i%4===0){let sign=i%8?1:-1,x=a.x+a.ux*sign*(a.w+.32),z=a.z+a.uz*sign*(a.w+.32),y=height(x,z)+.06;let c=rgba(122,126,112);waterFace([[x-.22,y,z-.18],[x+.22,y,z-.12],[x+.17,y+.20,z+.16],[x-.17,y+.12,z+.19]],c)}
 }
}
for(let p of ponds){
 let N=32,point=(i,r,h)=>{let a=i*TAU/N,edge=1+.09*sin(a*3+1)+.06*cos(a*5),x=p.x+p.rx*cos(a)*edge*r,z=p.z+p.rz*sin(a)*edge*r;return [x,r>1?height(x,z)+.04:p.level+.11,z]};
 for(let i=0;i<N;i++){for(let j=0;j<4;j++){let lo=j/4,hi=(j+1)/4;const vertices=[point(i,lo,.276),point(i+1,lo,.276),point(i+1,hi,.276),point(i,hi,.276)];
    const row=ponds.indexOf(p);
    waterFace(vertices,col(rgba(64,117,126),.95+.13*sin(i*.6+j)),vertices.map(([x,,z])=>[(x-p.x)/p.rx,(z-p.z)/p.rz,2+row]))}waterFace([point(i,1,.277),point(i+1,1,.277),point(i+1,1.10,.17),point(i,1.10,.17)],rgba(99,114,77))}
}
const waterEnd=meshCount();
// Groups of pads with a wedge cut out, flowers floating above the water plane.
{
 if(software){data=[];transform=p=>p}
 const y=ponds[0].level+.15;
 for(let j=0;j<29;j++){
   const a=j*2.4,r=j>=21?.42+.23*(j%4):.5+.3*(j%6);
   const cx=(j>=21?98:j<11?96:91)+cos(a)*r,cz=(j>=21?125:j<11?121:126)+sin(a)*r;
   const radius=.20+.05*(j%4),leaf=rgba(66+j%4*9,128+j%5*7,64);
   const edge=i=>[cx+radius*cos(a+i*TAU/12),y,cz+radius*sin(a+i*TAU/12)];
   for(let i=0;i<11;i++)tri([cx,y,cz],edge(i),edge(i+1),leaf);
   if(j%4===0){
     for(let i=0;i<7;i++){
       const t=i*TAU/7;
       const petal=(d,w,h)=>[cx+d*cos(t)-w*sin(t),y+h,cz+d*sin(t)+w*cos(t)];
       quad(petal(0,0,.03),petal(.10,.055,.06),petal(.18,0,.14),petal(.1,-.055,.06),rgba(255,235,229),false);
     }
     ell(cx,y+.085,cz,.06,.04,.06,rgba(251,187,69),0,6,3);
   }
 }
 if(software){softLandmarks.push({x:91,z:123,mesh:data});data=[];transform=null}
}

// Short clumps leave clear sight lines over the water and through the ford.
const reedBeds=[];
function reedsAt(x,y,z,seed,scale){
 if(nearPath(x,z,.65)||inArena(x,z)||paved(x,z))return;
 reedBeds.push([x,y,z,seed,scale]);
 if(software)return;
 for(let k=0;k<11;k++){
  const a=seed+k*2.39,h=(.47+.63*skyHash(k+seed))*scale;
  const dx=cos(a),dz=sin(a),radius=.13+.39*skyHash(seed-k);
  const blade=(r,v,w)=>[x+dx*(radius+r)-w*dz,y+h*v,z+dz*(radius+r)+w*dx];
  const base=blade(0,-.5,-.04),other=blade(0,-.5,.04);
  const mid=blade(.08,.58,-.032),side=blade(.08,.58,.032);
  const green=col(rgba(109,135,58),.67+.55*skyHash(k*3+seed));
  quad(base,other,side,mid,green,false);
  tri(mid,side,blade(.21,1,0),col(green,1.3),false);
  if(k===1||k===4){
   tube(blade(0,-.66,0),blade(.04,1.18,0),.014,.011,rgba(161,157,83),4);
   tube(blade(.04,1.03,0),blade(.055,1.26,0),.034,.024,rgba(109,65,41),4);
  }
 }
}
for(const p of ponds){
 for(let j=0;j<52;j++){
  const a=j*TAU/52,angle=a+.035*sin(19*a);
  if(sin(4*a+p.x)+.62*cos(7*a+p.z)<.32)continue;
  const r=(1+.09*sin(angle*3+1)+.06*cos(angle*5))*(.96+.06*skyHash(a));
  const x=p.x+p.rx*cos(angle)*r,z=p.z+p.rz*sin(angle)*r;
  reedsAt(x,p.level+.09,z,p.x+j*2.7,.67+.53*skyHash(p.z+j));
 }
}
for(const {pts,o} of waterways){
 for(let i=2;i<pts.length-2;i++){
  const p=pts[i],t=norm([pts[i+1].x-pts[i-1].x,0,pts[i+1].z-pts[i-1].z]);
  if(Math.hypot(p.x-o.x,p.z-o.z)<3.8)continue;
  for(const sign of [-1,1]){
   const x=p.x+t[2]*sign*(p.w+.19),z=p.z-t[0]*sign*(p.w+.19);
   const y=height(x,z)+.16;
   if(sin(i*.67+sign*2)>.35)reedsAt(x,y,z,i+sign,.53+.4*skyHash(x));
   if(!software&&skyHash(z)>.47){
    const size=.13+skyHash(x)*.21;
    ell(x,y+.06,z,size,size*.66,size*.78,col(rgba(141,136,104),.7+.3*skyHash(i)),.31,5,3);
   }
  }
 }
}
// Woodland hunting stands with platforms, sloping roofs, railings and ladders.
const scenicFaces=[],scenicCentres=[];
function sceneryFace(ps,c){scenicFaces.push({points:ps,c,centre:ps.reduce((a,p)=>[a[0]+p[0]/ps.length,a[1]+p[2]/ps.length],[0,0]),elevation:ps.reduce((sum,p)=>sum+p[1],0)/ps.length});for(let i=1;i<ps.length-1;i++)tri(ps[0],ps[i],ps[i+1],c,false)}
for(let w of waterways){for(let i=2;i<w.pts.length-2;i+=2){let p=w.pts[i],a=w.pts[i-1],b=w.pts[i+1],v=norm([b.x-a.x,0,b.z-a.z]);for(let sign of [-1,1]){let off=p.w+.45+.18*sin(i*1.71+sign),x=p.x+v[2]*sign*off,z=p.z-v[0]*sign*off;if(nearPath(x,z,1.0))continue;let y=height(x,z)+.06;
 for(let j=0;j<4;j++){let q=j*2.39+i,h=.22+.24*(.5+.5*sin(j*2.3+i)),dx=cos(q)*.19,dz=sin(q)*.19,c=col(rgba(99,125,57),.84+j*.10);sceneryFace([[x+dx-.06,y,z+dz],[x+dx+.06,y,z+dz],[x+dx*2,y+h,z+dz*2]],c);sceneryFace([[x+dx,y,z+dz-.055],[x+dx,y,z+dz+.055],[x+dx*2,y+h,z+dz*2]],c)}
 if(i%6===0){let c=rgba(127,130,115),r=.22+.07*sin(i);sceneryFace([[x-r,y,z-r],[x+r,y,z-r*.6],[x+r*.5,y+r*.7,z+r],[x-r*.6,y+r*.25,z+r]],c)}
}}}
function sceneryBox(x,y,z,w,h,d,c){let a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],cc=[x+w/2,y,z+d/2],dd=[x-w/2,y,z+d/2],A=add(a,[0,h,0]),B=add(b,[0,h,0]),C=add(cc,[0,h,0]),D=add(dd,[0,h,0]);sceneryFace([a,b,B,A],c);sceneryFace([b,cc,C,B],col(c,.8));sceneryFace([cc,dd,D,C],c);sceneryFace([dd,a,A,D],col(c,.9));sceneryFace([A,B,C,D],col(c,1.1))}
// Summer garden details, arranged from the aerial image and family photographs.
// These are visual features only, leaving the riding route and collisions unchanged.
function gardenBush(x,z,r,flowers=false){
 let y=height(x,z),green=rgba(66,111,57);
 for(let j=0;j<7;j++){let a=j*TAU/7,dx=cos(a)*r*.62,dz=sin(a)*r*.62,h=.45+r*(.55+.18*sin(j*4+x));
  sceneryFace([[x+dx-r*.45,y,z+dz],[x+dx+r*.45,y,z+dz],[x+dx,y+h,z+dz]],col(green,.85+(j%3)*.1));
  sceneryFace([[x+dx,y,z+dz-r*.45],[x+dx,y,z+dz+r*.45],[x+dx,y+h,z+dz]],col(green,.92));
  if(flowers)for(let k=0;k<3;k++){let q=j*2.7+k*2.1,fx=x+dx+cos(q)*r*.20,fz=z+dz+sin(q)*r*.20,fy=y+h*(.62+k*.10),c=rgba(239,235,216);sceneryFace([[fx-.12,fy,fz],[fx+.12,fy,fz],[fx,fy+.18,fz]],c);sceneryFace([[fx,fy,fz-.12],[fx,fy,fz+.12],[fx,fy+.18,fz]],c)}
 }
}
// Open-sided shelter at the courtyard end of the white stable. The photographs
// show a dark timber frame, a pale back wall and a grey corrugated lean-to roof.
{
 let left=-7,right=2,front=-6,back=-11,y=height(0,0),wood=rgba(57,53,46),roof=rgba(113,119,115);
 let high=y+3.45,low=y+2.9;
 sceneryFace([[left,low,front],[right,low,front],[right,high,back],[left,high,back]],roof);
 sceneryFace([[left,low-.14,front],[right,low-.14,front],[right,high-.14,back],[left,high-.14,back]],rgba(57,58,51));
 for(let x of [left,-2.5,right]){sceneryBox(x,y,front,.18,2.9,.18,wood);obstacles.push({x,z:front,r:.23})}
 sceneryBox((left+right)/2,y+2.73,front,right-left,.18,.18,wood);
 for(let x=left+.3;x<right;x+=.5)sceneryFace([[x,low+.02,front],[x+.04,low+.02,front],[x+.04,high+.02,back],[x,high+.02,back]],col(roof,1.14));
}
// Low dark hitching rail in front of the white stable, as seen in the yard photos.
{
 let x=1.25,z=2.2,y=height(x,z),iron=rgba(46,45,40);
 for(let dz of [-2,2])sceneryBox(x,y,z+dz,.12,1.35,.12,iron);
 sceneryBox(x,y+1.12,z,.10,.10,4.2,iron);
 obstacles.push({x,z,rx:.32,rz:2.2});
}
// White climbing roses and shrub islands on the gravel side of the red wing.
for(let x of [-11,-7.2,-3.5])gardenBush(x,10.45,1.25,true);
for(let p of [[-12,7],[-8,4],[-1,-3],[-15,-8],[-32,-11],[-34,-16],[-16,-19],[-21,-22],[-37,-4]])gardenBush(p[0],p[1],.9,false);
// Wooden bench beneath the roses and a simple table in the courtyard.
let gardenWood=rgba(109,91,67);
for(let [x,z,w,d] of [[-7,8.8,4,.42],[-12,2,2.4,.85]]){let y=height(x,z);sceneryBox(x,y+.67,z,w,.12,d,gardenWood);for(let dx of [-w*.4,w*.4])sceneryBox(x+dx,y,z,.12,.67,.12,gardenWood)}
// Flagpole and raised planting in the middle of the photographed courtyard.
{
 let x=-11,z=1,y=height(x,z);sceneryBox(x,y,z,.11,7.2,.11,rgba(233,231,214));
 for(let i=0;i<9;i++){let a=i*TAU/9,b=(i+1)*TAU/9,r=1.15;sceneryFace([[x,y+.09,z],[x+cos(a)*r,y+.09,z+sin(a)*r],[x+cos(b)*r,y+.09,z+sin(b)*r]],rgba(96,94,71))}
 gardenBush(x+.38,z+.25,.65,false);
}
// The aerial view shows a light, rectangular greenhouse adjoining the lower wing.
// Its scale is estimated because the supplied map has no scale bar.
{
 let x=-3,z=-21,y=height(x,z),w=7,d=5,h=2.1,peak=3.1,glass=rgba(164,189,180),frame=rgba(223,226,210);
 let a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2];
 let A=add(a,[0,h,0]),B=add(b,[0,h,0]),C=add(c,[0,h,0]),E=add(e,[0,h,0]),p=[x,y+peak,z-d/2],q=[x,y+peak,z+d/2];
 for(let face of [[a,b,B,A],[b,c,C,B],[c,e,E,C],[e,a,A,E],[A,B,p],[E,C,q],[A,E,q,p],[B,C,q,p]])sceneryFace(face,glass);
 for(let dx of [-w/2,-w/4,0,w/4,w/2])for(let dz of [-d/2,d/2])sceneryBox(x+dx,y,z+dz,.09,h,.09,frame);
 for(let dz of [-d/2,-d/4,0,d/4,d/2])for(let dx of [-w/2,w/2])sceneryBox(x+dx,y,z+dz,.09,h,.09,frame);
 for(let dz of [-d/2,d/2]){sceneryBox(x,y+h,z+dz,w,.09,.09,frame);sceneryFace([[x-w/2,y+h,z+dz],[x-w/2+.1,y+h,z+dz],[x,y+peak+.08,z+dz],[x,y+peak,z+dz]],frame);sceneryFace([[x+w/2,y+h,z+dz],[x+w/2-.1,y+h,z+dz],[x,y+peak+.08,z+dz],[x,y+peak,z+dz]],frame)}
 sceneryBox(x,y+peak,z,.09,.09,d,frame);obstacles.push({x,z,rx:w/2+.35,rz:d/2+.35});
}
// Lawn-side pergola, the light canopy and the small timber bridge through the border.
{
 let x=-37,z=-20,y=height(x,z),post=rgba(68,73,65),cloth=rgba(230,225,205);
 for(let dx of [-2,2])for(let dz of [-1.6,1.6])sceneryBox(x+dx,y,z+dz,.09,2.45,.09,post);
 let p=[x,y+3.1,z];for(let [a,b] of [[[-2.2,-1.8],[2.2,-1.8]],[[2.2,-1.8],[2.2,1.8]],[[2.2,1.8],[-2.2,1.8]],[[-2.2,1.8],[-2.2,-1.8]]])sceneryFace([[x+a[0],y+2.45,z+a[1]],[x+b[0],y+2.45,z+b[1]],p],cloth);
 for(let i=0;i<7;i++)sceneryBox(-29,y+.13,-18+i*.27,2,.08,.23,gardenWood);
}
decorateYard();
// Small natural wooden finish flags by the stable entrance.
for(let [x,z] of [[1.65,10.8],[1.65,7.2]]){let y=height(x,z);sceneryBox(x,y,z,.095,2.1,.095,rgba(101,77,51));for(let i=0;i<3;i++)for(let j=0;j<2;j++){let a=x+i*.22,b=y+1.6+j*.22;sceneryFace([[a,b,z],[a+.22,b,z],[a+.22,b+.22,z],[a,b+.22,z]],(i+j)%2?rgba(55,78,43):rgba(240,219,168))}}
for(let [x,z] of [[69,48],[117,89],[145,-67],[-94,48],[-174,-110],[202,163]]){let y=height(x,z),wood=rgba(103,86,59);scenicCentres.push({x,z});for(let a of [-1,1])for(let b of [-1,1])sceneryBox(x+a*.8,y,z+b*.8,.16,3.8,.16,wood);sceneryBox(x,y+3.6,z,2.1,.17,2.1,wood);for(let a of [-1,1]){sceneryBox(x+a*.99,y+3.78,z,.12,.87,2.1,wood);sceneryBox(x+a*.99,y+4.4,z,.12,1.1,.12,wood)}sceneryBox(x,y+3.78,z+.99,2.1,.87,.12,wood);sceneryBox(x,y+5.45,z,2.45,.14,2.40,rgba(74,76,61));for(let a of [-1,1])sceneryBox(x+a*.31,y,z-1.10,.11,3.65,.11,wood);for(let h=.32;h<3.6;h+=.38)sceneryBox(x,y+h,z-1.10,.72,.10,.10,wood)}
house(-90,64,5,4,2.4,rgba(142,70,53),rgba(70,80,74),0);house(108,96,6,5,2.8,rgba(142,70,53),rgba(80,82,72),0);house(-160,-102,6,5,2.8,rgba(155,122,78),rgba(78,75,60),0);
const obstacleKinds={
 log:{name:'Fallen trädstam',definite:'trädstammen',points:100,depth:.43,clear:.77},
 double:{name:'Stockhög',definite:'stockhögen',points:150,depth:.76,clear:1.01},
 stream:{name:'Bäck',definite:'bäcken',points:150,depth:1.19,clear:.32},
 stone:{name:'Stengärde',definite:'stengärdet',points:125,depth:.49,clear:.78},
 brush:{name:'Rishinder',definite:'rishindret',points:120,depth:.57,clear:.96},
 coop:{name:'Fasanhus',definite:'fasanhuset',points:125,depth:.73,clear:.93},
 table:{name:'Timrat bord',definite:'det timrade bordet',points:150,depth:.91,clear:.99},
 ditch:{name:'Torrgrav',definite:'torrgraven',points:100,depth:1.04,clear:.33}
};
function makeCourseObstacle(pathId,target,kind){
 const g=crossing(pathId,target),{x,z}=g;
 let o={...obstacleKinds[kind],...g,kind,pathId,id:course.length+1,faces:[],done:false};
 course.push(o);
 // A common mesh is used by both the WebGL and the compatible Canvas renderer.
 const P=(u,v,h=0)=>{let xx=x+o.ux*u+o.nx*v,zz=z+o.uz*u+o.nz*v;return [xx,height(xx,zz)+h,zz]};
 const face=(pts,c)=>{o.faces.push([pts,c]);for(let i=1;i<pts.length-1;i++)tri(pts[0],pts[i],pts[i+1],c,false)};
 const rect=(u1,v1,u2,v2,y,c)=>face([P(u1,v1,y),P(u2,v1,y),P(u2,v2,y),P(u1,v2,y)],c);
 function cylinder(u1,u2,v,y,r,c){
   const n=10,q=(u,j)=>P(u,v+r*cos(j*TAU/n),y+r*sin(j*TAU/n));
   for(let j=0;j<n;j++){let light=.75+.27*(sin((j+.5)*TAU/n)+1)/2;face([q(u1,j),q(u2,j),q(u2,j+1),q(u1,j+1)],col(c,light));}
   for(let u of [u1,u2]){let end=rgba(173,135,81);for(let j=0;j<n;j++)face([P(u,v,y),q(u,j),q(u,j+1)],end);let r2=r*.47;for(let j=0;j<n;j++)face([P(u,v+r2*cos(j*TAU/n),y+r2*sin(j*TAU/n)),P(u,v+r2*cos((j+1)*TAU/n),y+r2*sin((j+1)*TAU/n)),P(u,v+(r2+.016)*cos((j+1)*TAU/n),y+(r2+.016)*sin((j+1)*TAU/n)),P(u,v+(r2+.016)*cos(j*TAU/n),y+(r2+.016)*sin(j*TAU/n))],rgba(133,94,53))}
 }
 function block(u1,u2,v1,v2,y,h,c){let a=P(u1,v1,y),b=P(u2,v1,y),cc=P(u2,v2,y),d=P(u1,v2,y),A=P(u1,v1,y+h),B=P(u2,v1,y+h),C=P(u2,v2,y+h),D=P(u1,v2,y+h);face([a,b,B,A],col(c,.78));face([b,cc,C,B],col(c,.88));face([cc,d,D,C],col(c,.84));face([d,a,A,D],col(c,.94));face([A,B,C,D],col(c,1.05))}
 const wood=rgba(112,83,52),barkColour=rgba(92,75,56),heartwood=rgba(176,143,95),mossColour=rgba(92,114,64);
 // Uneven, slightly tapered timber with real bark facets, knots and cut end rings.
 function roughLog(u1,u2,v,y,r,seed=1){let N=12,rows=9;
   const Q=(u,j,f=1)=>{let t=(u-u1)/(u2-u1),a=j*TAU/N,rr=r*f*(1-.12*t+.06*sin(j*2.7+seed)+.035*sin(u*7+j));return P(u,v+.035*sin(t*4+seed)+rr*cos(a),y+.025*sin(t*5+seed)+rr*sin(a))};
   for(let i=0;i<rows;i++){let a=mix(u1,u2,i/rows),b=mix(u1,u2,(i+1)/rows);for(let j=0;j<N;j++){let light=.78+.22*(sin((j+.5)*TAU/N)+1)/2+.12*sin(j*4+seed),c=col(barkColour,light);face([Q(a,j),Q(b,j),Q(b,j+1),Q(a,j+1)],c);if(j===3&&i%3!==1)face([Q(a+.03,j,1.016),Q(b-.04,j,1.016),Q(b-.04,j+.45,1.016),Q(a+.03,j+.45,1.016)],col(mossColour,.9+.14*sin(i)))}}
   for(let u of [u1,u2]){let t=(u-u1)/(u2-u1),centre=P(u,v+.035*sin(t*4+seed),y+.025*sin(t*5+seed));for(let j=0;j<N;j++){face([centre,Q(u,j,.94),Q(u,j+1,.94)],heartwood);face([Q(u,j,.94),Q(u,j,1),Q(u,j+1,1),Q(u,j+1,.94)],barkColour);for(let f of [.28,.49,.69,.83])face([Q(u,j,f),Q(u,j+1,f),Q(u,j+1,f+.022),Q(u,j,f+.022)],col(heartwood,.72));}}
 }
 function stone(u,v,y,w,h,d,idx){let c=col(rgba(133,137,123),.82+.24*sin(idx*2.3)),N=6,A=[],B=[];for(let j=0;j<N;j++){let a=j*TAU/N+.28,rad=1+.13*sin(idx*1.7+j*3);A.push(P(u+w*cos(a)*rad,v+d*sin(a)*rad,y));B.push(P(u+w*.78*cos(a+.12)*rad,v+d*.78*sin(a+.12)*rad,y+h*(.86+.13*sin(j+idx))))}for(let j=0;j<N;j++)face([A[j],A[(j+1)%N],B[(j+1)%N],B[j]],col(c,.78+.19*(j/N)));face(B,idx%4===0?col(mossColour,1.05):col(c,1.13))}
 if(kind==='log'){
   // A fallen tree with a broad trunk, moss and short remnants of branches.
   roughLog(-o.width-.19,o.width+.12,0,.37,.38,2);
   for(let u of [-o.width*.72,o.width*.76]){let v=.03,h=.54;face([P(u-.12,v-.19,h),P(u+.12,v-.19,h),P(u+.09,v-.24,h+.17),P(u-.03,v-.25,h+.17)],barkColour)}
 }
 if(kind==='double'){
   // Solid stacked timber, like a traditional cross-country log pile.
   roughLog(-o.width,o.width,-.35,.31,.32,1);roughLog(-o.width+.08,o.width+.08,.34,.31,.33,4);roughLog(-o.width+.06,o.width-.06,0,.69,.31,5);
   for(let sign of [-1,1])stone(sign*(o.width-.15),0,.01,.32,.38,.48,sign+4);
 }
 if(kind==='stone'){
   // Rounded, irregular fieldstones in staggered courses, not square blocks.
   let idx=0;for(let r=0;r<3;r++)for(let u=-o.width+.19+(r%2)*.28;u<o.width-.06;u+=.53){let v=.025*sin(idx*9),h=.25+.06*sin(idx*4.9);stone(u,v,r*.24,.31,h,.43-r*.055,idx++);}
 }
 if(kind==='brush'){
   // Timber base packed with twigs, evergreen branches and a soft, uneven brush top.
   roughLog(-o.width,o.width,-.34,.20,.19,7);roughLog(-o.width,o.width,.34,.20,.19,9);
   for(let i=0;i<Math.ceil(o.width*22);i++){let u=-o.width+(i+.5)*(o.width*2/Math.ceil(o.width*22)),v=.22*sin(i*2.4),h=.72+.23*(.5+.5*sin(i*2.8)),spread=.09+.07*sin(i*.7),green=col(rgba(83,108,58),.8+.22*sin(i*1.41));
    face([P(u-.035,v-.04,.25),P(u+.037,v+.04,.25),P(u+spread,v+.07,h)],wood);for(let j=0;j<3;j++){let h0=.32+j*.18;face([P(u-.15,v-.35,h0-.09),P(u+.15,v-.34,h0-.08),P(u+spread,v,h0+.22)],green);face([P(u-.15,v+.35,h0-.09),P(u+.15,v+.34,h0-.08),P(u+spread,v,h0+.22)],col(green,.91));}}
 }
 if(kind==='coop'){
   // Low wooden pheasant feeder / timber roof-shaped cross-country obstacle.
   let a=-o.width,b=o.width,r=.70,rf=.93;
   face([P(a,-r,0),P(a,r,0),P(a,0,rf)],wood);face([P(b,-r,0),P(b,0,rf),P(b,r,0)],col(wood,.85));
   for(let u=a;u<b;u+=.24){let u2=Math.min(b,u+.235),c=col(wood,.91+.15*sin(u*19));face([P(u,-r,.08),P(u2,-r,.08),P(u2,0,rf),P(u,0,rf)],c);face([P(u,0,rf),P(u2,0,rf),P(u2,r,.08),P(u,r,.08)],col(c,.85))}
   roughLog(a-.02,b+.02,0,.90,.045,2);
 }
 if(kind==='table'){
   // Broad ascending/descending timber sides and a solid top rather than rails.
   let a=-o.width,b=o.width,d=.85,top=.94;
   for(let u=a;u<b;u+=.29){let u2=Math.min(b,u+.285),c=col(wood,.9+.19*sin(u*13));face([P(u,-d,.05),P(u2,-d,.05),P(u2,-.55,top),P(u,-.55,top)],col(c,.86));face([P(u,-.55,top),P(u2,-.55,top),P(u2,.55,top),P(u,.55,top)],col(c,1.06));face([P(u,.55,top),P(u2,.55,top),P(u2,d,.05),P(u,d,.05)],c)}
   for(let u of [a,b])face([P(u,-d,.02),P(u,-.55,top),P(u,.55,top),P(u,d,.02)],col(wood,.75));
   roughLog(a,b,-.55,top,.06,3);roughLog(a,b,.55,top,.06,4);
 }
 if(kind==='ditch'){
   // Dry woodland ditch: irregular soil floor, sloping soil banks and a
   // retaining tree trunk along each lip, distinct from an open stream.
   for(let i=0;i<14;i++){let u=mix(-o.width-.5,o.width+.5,i/14),u2=mix(-o.width-.5,o.width+.5,(i+1)/14),a=.76+.06*sin(i*2.4),b=.76+.06*sin((i+1)*2.4);face([P(u,-a,.20),P(u2,-b,.20),P(u2,b,.20),P(u,a,.20)],col(rgba(68,53,35),.80+.19*sin(i)));for(let sign of [-1,1])face([P(u,sign*a,.20),P(u2,sign*b,.20),P(u2,sign*(b+.30),.34),P(u,sign*(a+.30),.34)],col(rgba(115,86,52),.88+.12*sin(i)))}
   roughLog(-o.width-.3,o.width+.3,-.88,.18,.16,4);roughLog(-o.width-.3,o.width+.3,.88,.18,.16,8);
 }
 // Natural wood markers keep the crossing visible from either direction.
 for(let sign of [-1,1]){let u=sign*(o.width+.16);
   block(u-.045,u+.045,-.045,.045,0,1.20,rgba(113,91,56));
   const c=sign<0?rgba(241,237,210):rgba(180,63,38);
   face([P(u,0,1.18),P(u+sign*.40,0,1.07),P(u,0,.92)],c);
 }
 return o;
}
courseSpecs.forEach(([path,target,kind])=>makeCourseObstacle(path,geo(...target),kind));
plantVerge();outerForest();indexWoodland();if(!software){bindTurf();bindCanopy();bindTreeReflections()}
// Build conservative bounds from the actual static vertices before releasing them.
// Keep draw order and the three original passes (land, water, land) intact.
function landscapeBatches(){
 const groups=[];
 if(software)return groups;
 const stride=staticChunk.length;
 function group(start,end,tree=null){
   if(end<=start)return;
   let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
   for(let v=start*6;v<end*6;){
     const chunk=Math.floor(v/stride),a=staticChunks[chunk]||staticChunk;
     let i=v-chunk*stride,limit=Math.min(stride,end*6-chunk*stride);
     for(;i<limit;i+=6){
       const x=a[i],y=a[i+1],z=a[i+2];
       if(x<x0)x0=x;if(x>x1)x1=x;
       if(y<y0)y0=y;if(y>y1)y1=y;
       if(z<z0)z0=z;if(z>z1)z1=z;
     }
     v=chunk*stride+i;
   }
   groups.push({start,end,tree,x0:x0-.5,y0:y0-.5,z0:z0-.5,x1:x1+.5,y1:y1+.5,z1:z1+.5});
 }
 let cursor=groundStart;
 function fill(end){
   while(cursor<end){
     const boundary=cursor<waterStart?waterStart:cursor<waterEnd?waterEnd:end;
     const stop=Math.min(end,cursor+768,boundary);
     group(cursor,stop);cursor=stop;
   }
 }
 for(const t of treeRanges){
   // flareRoots is emitted immediately before each trunk.
   const rootStart=Math.max(cursor,t.start-7*2*2*3);
   fill(rootStart);group(rootStart,t.end,t);cursor=t.end;
 }
 fill(meshCount());
 return groups;
}
const batches=landscapeBatches();
const multiDraw=software?null:gl.getExtension('WEBGL_multi_draw');
const batchStarts=new Int32Array(batches.length+1),batchCounts=new Int32Array(batches.length+1);
const frustum=new Float32Array(24);
function setFrustum(matrix){
 for(let i=0;i<6;i++)for(let j=0;j<4;j++){
   frustum[4*i+j]=matrix[4*j+3]+(i%2?-1:1)*matrix[4*j+(i>>1)];
 }
}
function inFrame(b){
 for(let i=0;i<24;i+=4){
   const x=frustum[i],y=frustum[i+1],z=frustum[i+2];
   if(x*(x<0?b.x0:b.x1)+y*(y<0?b.y0:b.y1)+z*(z<0?b.z0:b.z1)+frustum[i+3]<-.001)return false;
 }
 return true;
}
function drawBatches(eye){
 gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);
 gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,24,0);
 gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,24,12);
 let count=0,water=false;
 function flush(){
   if(!count)return;
   gl.uniform1f(loc.waterMode,water?1:0);
   if(multiDraw)multiDraw.multiDrawArraysWEBGL(gl.TRIANGLES,batchStarts,0,batchCounts,0,count);
   else for(let i=0;i<count;i++)gl.drawArrays(gl.TRIANGLES,batchStarts[i],batchCounts[i]);
   count=0;
 }
 for(const b of batches){
   if(!inFrame(b))continue;
   const wet=b.start>=waterStart&&b.start<waterEnd;
   if(wet!==water){flush();water=wet}
   let end=b.end;
   if(b.tree){
     const v=treeVisibility(b.tree.tree,eye);
     if(v!==2)end=v===1?b.tree.trunkEnd:b.tree.start;
   }
   if(end<=b.start)continue;
   if(count&&batchStarts[count-1]+batchCounts[count-1]===b.start)batchCounts[count-1]+=end-b.start;
   else {batchStarts[count]=b.start;batchCounts[count++]=end-b.start}
 }
 flush();gl.uniform1f(loc.waterMode,0);
}
// Static geometry uploaded once.
const staticBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);const staticCount=staticUsed/6;
if(!software){gl.bufferData(gl.ARRAY_BUFFER,staticUsed*4,gl.STATIC_DRAW);let offset=0;for(let chunk of staticChunks){gl.bufferSubData(gl.ARRAY_BUFFER,offset,chunk);offset+=chunk.byteLength}if(chunkUsed)gl.bufferSubData(gl.ARRAY_BUFFER,offset,staticChunk.subarray(0,chunkUsed))}
staticBuild=false;staticChunks=[];staticChunk=null;data=[];
const dynamicBuffer=gl.createBuffer();
const state={pivot:0,...HOME,gait:0,speed:0,distance:0,phase:0,air:0,bend:0,roll:0,turnRate:0,first:false,started:false,paused:false,finished:false,dismounted:false};
const gaitNames=['Halt','Skritt','Trav','Galopp'],gaitSpeed=[0,1.8,4.4,8.5],gaitFrequency=[0,1.41,1.61,1.64];
const bay=rgba(125,68,39),bayLight=rgba(150,82,45),bayDark=rgba(100,50,31),black=rgba(35,29,25),white=rgba(239,234,216),pink=rgba(187,151,145),leather=rgba(39,31,26),pad=rgba(131,42,51),jacket=rgba(121,82,53),breeches=rgba(113,119,116),hair=rgba(203,180,128);
// Horse profiles. Dimensions are relative to Maggie's 170 cm at the withers.
const HORSES={
 maggie:{name:'Maggie',height:170,scale:1,width:1,length:1,coat:[125,68,39],light:[150,82,45],dark:[100,50,31],mane:[35,29,25],muzzle:[187,151,145],blaze:true,stockings:true},
 mirre:{name:'Mirre',height:150,scale:150/170,width:.91,length:.99,coat:[204,202,193],light:[228,225,217],dark:[170,170,164],mane:[194,190,181],muzzle:[108,106,103],blaze:false,stockings:false},
 qimra:{name:'Qimra',height:150,scale:150/170,width:1.10,length:.98,coat:[83,53,34],light:[112,73,43],dark:[65,43,30],mane:[31,27,24],muzzle:[64,47,37],blaze:false,stockings:false}
};
let horseKey='maggie';
const currentHorse=()=>HORSES[horseKey];
const horseName=()=>currentHorse().name;
function setHorse(key){
 if(!Object.hasOwn(HORSES,key))return;
 horseKey=key;equine.feet.clear();equine.release.clear();camX=null;
 document.querySelectorAll('input[name="horse-start"]').forEach(r=>r.checked=r.value===key);
 $('#stableHorse').value=key;
 $('#finishText').textContent='Du och '+horseName()+' har klarat alla tolv hinder och ridit hem tillsammans. Janne väntar vid stallet.';
 $('#finishDismount').firstChild.textContent='Hoppa av '+horseName()+' ';
 $('#careOpen').textContent='Klappa '+horseName();
 $('#dismountText').textContent='En stund tillsammans med '+horseName()+'.';
}
// Wildlife encounter groups are spaced across the whole trail network.
// Near the stable there is only one small encounter; farther along, the
// animals are still found in natural pairs/families and on different trails.
const wildlife=[
 {type:'deer',x:77,z:45,phase:.7},{type:'deer',x:81,z:50,phase:2.1},
 {type:'moose',x:173,z:29,phase:.3,antlers:true},{type:'moose',x:177,z:33,phase:1.0},
 {type:'hare',x:203,z:-89,phase:.1},
 {type:'deer',x:232,z:-207,phase:1.9},{type:'deer',x:228,z:-211,phase:3.3},
 {type:'fox',x:127,z:-151,phase:3.5},
 {type:'boar',x:68,z:-200,phase:.5},{type:'boar',x:71,z:-203,phase:1.2},
 {type:'boar',x:66,z:-202,phase:.8,scale:.48},{type:'boar',x:70,z:-201,phase:1.1,scale:.52},
 {type:'deer',x:-152,z:-72,phase:.4},
 {type:'hare',x:-91,z:-218,phase:1.4},
 {type:'fox',x:-150,z:-191,phase:1},
 {type:'moose',x:-235,z:100,phase:1.9,antlers:true},
 {type:'boar',x:-207,z:63,phase:2.1},{type:'boar',x:-211,z:65,phase:2.5,scale:.52},
 {type:'hare',x:-101,z:208,phase:3.2},
 {type:'moose',x:-50,z:240,phase:.2},
 {type:'boar',x:86,z:177,phase:2.6},{type:'boar',x:89,z:179,phase:3.1,scale:.5},
 {type:'fox',x:52,z:133,phase:2.5},
 {type:'deer',x:197,z:114,phase:5.1},
 {type:'moose',x:248,z:126,phase:3.1,antlers:true},
 {type:'boar',x:164,z:-49,phase:4.7},
 {type:'hare',x:-88,z:-127,phase:4.7}
];
let natureClock=0;

const faunaStride={hare:.94,fox:.82,deer:1.55,moose:2.22,boar:1.12};
const faunaSpeed={hare:3.3,fox:3.9,deer:5.7,moose:4.7,boar:3.5};
for(let [x,z,type] of [[307,210,'deer'],[-326,222,'fox'],[100,336,'hare'],[-287,-232,'boar'],[310,-138,'moose'],[-20,-319,'deer'],[-6,-328,'deer'],[181,363,'moose'],[-379,40,'fox']])
 wildlife.push({type,x,z,phase:Math.abs(cos(x))*6,antlers:true});
const treeCells=new Map();
for(let b of obstacles){
 const key=Math.floor(b.x/6)*1024+Math.floor(b.z/6);
 if(!treeCells.has(key))treeCells.set(key,[]);
 treeCells.get(key).push(b);
}
function animalClear(x,z){
 const key=Math.floor(x/6)*1024+Math.floor(z/6);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const list=treeCells.get(key+i*1024+j);
   if(list)for(let b of list)if(Math.hypot(x-b.x,z-b.z)<(b.r||3)+.46)return false;
 }
 return true;
}
// Populate open verges along the entire network, not deep behind the crowns.
// Each group is persistent, and animals can wander and flee naturally.
(function addTrailWildlife(){
 const types=['deer','moose','boar','fox','hare'];let index=0;
 for(const path of paths){
  if(path.yard)continue;
  for(let distance=42;distance<path.len-28;distance+=Math.max(92,path.len/3)){
   let placed=false;
   for(let offset of [0,8,-8,16,-16,24,-24]){
    const q=pathPoint(path,distance+offset,1),type=types[index%types.length];
    if(Math.hypot(q.x,q.z)<52||course.some(o=>Math.hypot(q.x-o.x,q.z-o.z)<19))continue;
    for(let side of [index%2?1:-1,index%2?-1:1]){
     const x=q.x+q.tz*side*(path.w/2+2.6),z=q.z-q.tx*side*(path.w/2+2.6);
     if(!animalClear(x,z)||nearWater(x,z,1)||fenceClearance(x,z)<2||wildlife.some(a=>Math.hypot(x-a.x,z-a.z)<26))continue;
     if(nearPath(x,z,-.2))continue;
     wildlife.push({type,x,z,phase:Math.atan2(q.tx,q.tz)+side*PI/2,antlers:type==='moose'&&index%2===1,trailHome:true});
     ++index;placed=true;break;
    }
    if(placed)break;
   }
  }
 }
})();
// A resident fox stays on dry ground at Rävudden.
for(let i=0;i<20;i++){
 const x=-100-4*cos(i*2.4),z=85+6*sin(i*2.4);
 if(!animalClear(x,z)||nearWater(x,z,1)||nearPath(x,z,1)||fenceClearance(x,z)<2)continue;
 wildlife.push({type:'fox',phase:2.1,x,z,shore:true});break;
}
function stepFauna(a,dt,anticipate){
 if(!a.pose)a.pose={x:a.x,z:a.z,h:a.phase,v:0,phase:0,goal:a.phase,until:0};
 const p=a.pose,dx=p.x-state.x,dz=p.z-state.z,d=dx*dx+dz*dz;
 if(d>116*116)return;
 const ax=p.x-anticipate[0],az=p.z-anticipate[1];
 // Vary flight duration with riding speed. Keep the full
 // avoidance distance at speed, including the predicted riding line.
 const alarm=clamp(Math.abs(state.speed)/5,0,1);
 const scared=d<(a.trailHome?36:81)||ax*ax+az*az<(a.trailHome?31:95);
 if(scared){
   p.goal=Math.atan2(ax,az);p.until=natureClock+1.15+.65*alarm+.22*sin(a.phase);p.run=true;
 }else if(natureClock>p.until){
   p.run=false;
   const home=Math.hypot(a.x-p.x,a.z-p.z);
   p.rest=home<(a.trailHome?6:13)&&!p.rest;
   p.goal=home>(a.trailHome?3.5:8)?Math.atan2(a.x-p.x,a.z-p.z):p.h+1.3*sin(natureClock+a.phase);
   p.until=natureClock+2.2+2.4*(1+sin(a.phase+2*natureClock));
 }
 if(p.blocked>natureClock)p.goal=p.detour;
 const turn=headingDiff(p.goal,p.h),rate=p.run?4.7:1.8;
 p.h+=clamp(turn,-dt*rate,dt*rate);
 const v=(p.run?faunaSpeed[a.type]:p.rest?0:a.type==='hare'?.84:.68)*clamp(1.3-Math.abs(turn)*.7,.04,1);
 p.v=mix(p.v,v,1-Math.exp(-dt*5));
 const stride=faunaStride[a.type]*(a.scale||1)*(p.run?1.38:1);
 const hop=a.type==='hare'?(1-.78*cos(p.phase)):1;
 const travel=dt*p.v*hop,xx=p.x+sin(p.h)*travel,zz=p.z+cos(p.h)*travel;
 if(travel>.00001){
 if(animalClear(xx,zz)&&(!a.shore||!nearWater(xx,zz,.6))&&!fenceCrossing(p.x,p.z,xx,zz)&&Math.max(Math.abs(xx),Math.abs(zz))<LIMIT-1){
     p.x=xx;p.z=zz;p.phase+=TAU*travel/stride;
   }else{
     if(!(p.blocked>natureClock)){p.detour=p.h+2.32;p.blocked=natureClock+1.15}
     p.v=0
   }
 }
}
function animalPose(a){
 const p=a.pose||{x:a.x,z:a.z,h:a.phase,v:0,phase:0};
 const weight=clamp(p.v*2,0,1),y=ridingSurface(p.x,p.z);
 const hop=a.type==='hare'?.21*(.5-.5*cos(p.phase)): .027*(1-cos(p.phase*2));
 return {a,x:p.x,z:p.z,y:y+hop*weight,h:p.h,moving:p.phase,weight};
}
function pawPair(p,side,front,w,l,h,r,fur,dark,X=0,Z=0){
 const hare=p.a.type==='hare';
 const stride=(faunaStride[p.a.type]||p.stride||1)*(p.a.pose?.run?1.38:1);
 const weight=p.weight;
 const t=(p.moving/TAU+(hare?(front>0?.24:0):(side>0?.5:0)+(front>0?.5:0)))%1;
 const swing=Math.max(0,2*t-1);
 const slide=(t<.5?1-4*t:-cos(PI*swing))*stride*.25*weight;
 const lift=Math.min(.25,h*.25)*sin(PI*swing)*weight;
 const hip=[X+side*w,h,Z+front*l],ankle=[hip[0],r*.62+lift,hip[2]+slide];
 const knee=hinge(hip,ankle,h*.54,h*.48,front);
 // A standing hoofed animal carries its weight on nearly straight forelegs.
 if(front>0&&(p.a.type==='deer'||p.a.type==='moose')){
   knee[2]=mix(hip[2]+.018,knee[2],weight);
 }
 tube(hip,knee,r,r*.62,fur,6);tube(knee,ankle,r*.61,r*.43,dark,5);
 ell(ankle[0],ankle[1],ankle[2]+r*.24,r*.75,r*.58,r,dark,0,6,3);
}
const fullEll=ell,fullTube=tube;
function animalMesh(p){
 let {a,x,z,y,h,moving}=p,cp=cos(h),sp=sin(h);
 let scale=a.scale||1;
 const distance=Math.hypot(x-state.x,z-state.z)/scale;
 const near=photoMode||distance<(a.type==='moose'?29:19);
 const far=!near&&distance>39;
 const ell=near?fullEll:(x,y,z,w,h,l,c,t)=>fullEll(x,y,z,w,h,l,c,t,far?5:7,far?3:4);
 const tube=near?fullTube:(a,b,r,s,c)=>fullTube(a,b,r,s,c,4);
 const idle=1-p.weight,offset={moose:.54,deer:.22,fox:.21,boar:.42,hare:.08}[a.type];
 const watch=idle*clamp((18-distance)/7,0,1);
 const look=clamp(headingDiff(Math.atan2(state.x-x,state.z-z),h),-.72,.72);
 const sway=.062*sin(natureClock*1.6+a.phase)*idle+watch*look*.18;
 const nod=.036*sin(moving*2)*p.weight-.14*(idle-watch)*(1+sin(natureClock+a.phase))*(a.type==='moose'||a.type==='deer'?1:.14);
 transform=q=>{
   let u=q[0],v=q[1],w=q[2];
   const head=clamp((w-offset)*3,0,1);
   u+=sway*head;v+=nod*head;
   return [x+(u*cp+w*sp)*scale,y+v*scale,z+(-u*sp+w*cp)*scale];
 };
 function animalLegs(side,w,l,height,r,fur,dark){
   for(let f of [-1,1]){
     if(near)pawPair(p,side,f,w,l,height,r,fur,dark);
     else {
       const step=side*f*sin(moving)*p.weight;
       tube([side*w,height,f*l],[side*w,.01+Math.max(0,step)*height*.16,f*l+step*height*.22],r,r*.48,dark);
     }
   }
 }
 const ink=rgba(36,28,25),ivory=rgba(246,231,201);
 function eye(s,x,y,z,r){
   if(!near)return;
   ell(s*x,y,z,r,r*.95,r*1.12,ink,0,7,4);
   ell(s*(x+r*.82),y+r*.4,z+r*.28,r*.23,r*.22,r*.22,ivory,0,4,3);
 }
 if(a.type==='moose'){
   // Tall shoulders, humped back, long legs, broad muzzle and palmated antlers.
   let fur=rgba(90,73,55),shoulder=rgba(76,60,45),legs=rgba(128,115,91),dark=rgba(58,46,36),antler=rgba(179,154,112);
   ell(0,1.66,-.16,.41,.42,.90,fur,0,9,5);ell(0,1.81,.42,.43,.53,.52,shoulder,-.12,9,5);
   ell(0,1.89,.83,.28,.52,.33,fur,.36,9,5);ell(0,2.13,1.07,.23,.25,.49,fur,.22,9,5);
   ell(0,1.99,1.40,.23,.19,.31,dark,.15,9,5);ell(0,1.72,.87,.10,.25,.10,dark,.12,7,4);
   ell(0,1.60,-1.03,.10,.11,.08,dark,0,6,4);
   for(let side of [-1,1]){
     eye(side,.216,2.20,1.16,.033);
     if(near){
       ell(side*.155,2.025,1.61,.045,.032,.055,ink,.2,6,3);
       ell(side*.26,1.47,-.61,.18,.38,.27,fur,.18,8,5);
     }
     tube([side*.13,2.24,.84],[side*.49,2.50,.75],.096,.021,fur,6);
     if(a.antlers){
       let root=[side*.19,2.29,.95],branch=[side*.45,2.59,.77],palm=[side*.73,2.83,.77];
       tube(root,branch,.062,.047,antler,6);tube(branch,palm,.051,.035,antler,6);
       // A broad flat palm with separated upright tines, not deer-like forks.
       ell(side*.74,2.80,.74,.28,.105,.27,antler,0,8,4);
       for(let j=0;j<4;j++){let base=[side*(.56+j*.13),2.82,.74+(j%2?.13:-.13)],tip=[side*(.62+j*.17),3.10+.09*sin(j*1.6),.74+(j%2?.20:-.20)];tube(base,tip,.05,.011,antler,5)}
     }
     animalLegs(side,.25,.59,1.58,.116,fur,legs);
   }
 } else if(a.type==='boar'){
   // Low dark body, bristly shoulder ridge, pointed snout and small tusks.
   let young=scale<.7,fur=young?rgba(158,112,65):rgba(77,65,56),dark=rgba(48,43,38),snout=rgba(116,93,76);
   let dip=.066*sin(natureClock*2+a.phase);
   ell(0,.62,-.09,.34,.39,.69,fur,0,10,5);ell(0,.70,.38,.35,.42,.37,col(fur,.86),0,9,5);
   ell(0,.46+dip,.68,.26,.27,.39,fur,.28,9,5);ell(0,.26+dip,.98,.15,.13,.25,snout,.30,8,4);ell(0,.22+dip,1.16,.14,.10,.05,dark,0,7,4);
   tube([0,.66,-.71],[.09,.83,-.93],.035,.010,dark,5);
   for(let side of [-1,1]){
     tube([side*.18,.73,.60],[side*.28,1.00,.47],.112,.014,fur,6);
     eye(side,.236,.52+dip,.79,.027);
     if(near){
       ell(side*.052,.23+dip,1.203,.024,.036,.014,ink,0,6,3);
       ell(side*.21,.48,-.44,.14,.26,.23,fur,-.2,8,4);
     }
     if(!young)tube([side*.13,.20+dip,.89],[side*.22,.39+dip,1.01],.035,.008,rgba(218,203,166),5);
     animalLegs(side,.21,.43,.48,.082,fur,dark);
   }
   if(young){for(let side of [-1,1])for(let i=0;i<3;i++){let yy=.61+i*.12,xx=side*(.33-i*.045);tube([xx,yy,-.55],[xx,yy,.26],.027,.023,rgba(215,175,105),5)}}
   else for(let j=0;j<9;j++){
     const zz=-.34+j*.094,top=1.02+.14*j/8;
     const tip=[0,top,zz-.065],root=[0,.94,zz+.09];
     for(const side of [-1,1])tri([side*.09,.95,zz-.04],root,tip,dark);
   }
 } else if(a.type==='deer'){
   const fur=rgba(177,111,60),dark=rgba(81,55,40),cream=rgba(237,219,182);
   ell(0,.84,-.03,.22,.24,.53,fur,0,10,5);
   ell(0,.84,-.41,.23,.25,.24,fur,0,9,5);
   ell(0,1.08,.35,.15,.37,.18,fur,.4,8,5);
   ell(0,1.42,.54,.127,.146,.19,fur,.16,9,5);
   tube([0,1.41,.61],[0,1.35,.79],.105,.056,fur,8);
   ell(0,1.35,.79,.063,.043,.045,ink,0,7,4);
   ell(0,.87,-.604,.156,.157,.068,cream,0,8,5);
   if(near){
     ell(0,1.14,.508,.096,.21,.046,cream,.41,8,4);
     ell(0,1.321,.698,.064,.033,.098,cream,.16,7,4);
   }
   for(let s of [-1,1]){
     eye(s,.112,1.454,.618,.024);
     const ear=[s*(.22+.023*sin(natureClock*3+s)),1.738,.38];
     const mid=[s*.157,1.615,.442];
     tube([s*.066,1.49,.47],mid,.037,.066,fur,7);
     tube(mid,ear,.066,.004,dark,7);
     if(near){
       tri([s*.094,1.54,.51],[s*.213,1.62,.48],[s*.205,1.707,.417],cream,false);
       ell(s*.133,.73,-.37,.104,.235,.172,fur,-.2,8,5);
       ell(s*.132,.759,.307,.093,.212,.127,fur,.19,8,5);
     }
     animalLegs(s,.15,.34,.8,.065,fur,dark);
   }
 } else if(a.type==='fox'){
   const red=rgba(207,89,34),dark=rgba(55,39,34),cream=rgba(248,227,191);
   ell(0,.38,0,.142,.16,.37,red,0,10,6);
   ell(0,.47,.262,.154,.185,.168,red,.25,9,5);
   ell(0,.553,.372,.138,.133,.146,red,0,9,5);
   tube([0,.535,.431],[0,.49,.611],.087,.031,red,7);
   ell(0,.495,.607,.038,.03,.034,ink,0,6,4);
   ell(0,.407,.38,.102,.136,.065,cream,.18,8,5);
   const wave=.093*sin(moving)+idle*.062*sin(natureClock*1.7+a.phase);
   const brush=[wave,.257,-.59],end=[wave*1.7,.225,-.806];
   tube([0,.401,-.267],brush,.057,.127,red,9);
   tube(brush,end,.127,.079,red,9);
   tube(end,[wave*2,.261,-.978],.079,.004,cream,9);
   for(let s of [-1,1]){
     tube([s*.085,.61,.337],[s*.128,.795,.30],.08,.004,dark,6);
     eye(s,.105,.569,.46,.021);
     if(near){
       tri([s*.038,.64,.405],[s*.149,.638,.382],[s*.123,.765,.326],red,false);
       ell(s*.083,.489,.414,.069,.056,.104,cream,.27,7,4);
       ell(s*.086,.322,-.206,.073,.139,.118,red,-.18,7,4);
     }
     animalLegs(s,.095,.216,.32,.048,red,dark);
   }
 } else {
   const fur=rgba(152,120,83),light=rgba(231,213,181),dark=rgba(70,50,40);
   ell(0,.209,-.041,.133,.158,.207,fur,.27,9,5);
   ell(0,.325,.125,.103,.112,.129,fur,.16,9,5);
   ell(0,.211,-.239,.057,.06,.053,ivory,0,7,4);
   ell(0,.213,.096,.09,.11,.08,light,.3,7,4);
   ell(0,.304,.252,.024,.016,.015,dark,0,6,3);
   for(let s of [-1,1]){
     const flick=.026*sin(natureClock*2+a.phase+s)-.113*p.weight;
     const mid=[s*.078,.51+flick*.4,.043+flick],tip=[s*.094,.637+flick*.6,.005+flick*1.7];
     tube([s*.048,.39,.098],mid,.024,.041,fur,7);
     tube(mid,tip,.041,.009,dark,7);
     eye(s,.096,.346,.166,.021);
     if(near){
       ell(s*.079,.17,-.119,.079,.142,.129,fur,-.42,8,5);
       ell(s*.086,.039,-.093,.049,.035,.115,fur,0,7,4);
       ell(s*.033,.288,.222,.036,.03,.034,light,0,6,4);
       tri([s*.043,.416,.116],[s*.111,mid[1],mid[2]+.031],[s*.091,tip[1]-.041,tip[2]+.032],light,false);
     }
     animalLegs(s,.083,.094,.18,.043,fur,dark);
   }
 }
 transform=null;
}
const birdHomes=[[58,50],[188,-78],[10,-196],[-212,183],[10,230],[196,204]];
// Varied woodland and open-country birds, sized relative to one another.
const BIRD_TYPES=[
 ['bofink',.8,[128,90,75]],['lövsångare',.65,[116,132,79]],['grönsångare',.7,[131,150,84]],['svarthätta',.72,[91,91,83]],['gärdsmyg',.58,[115,79,51]],
 ['rödhake',.7,[161,98,61]],['svartvit flugsnappare',.68,[54,55,50]],['talgoxe',.72,[91,115,53]],['blåmes',.6,[75,115,135]],['koltrast',1.05,[45,42,38]],
 ['stenknäck',.85,[143,106,77]],['skogsduva',1.55,[101,108,119]],['nötkråka',1.55,[86,65,57]],['mindre hackspett',.75,[63,57,51]],['mindre flugsnappare',.62,[127,105,82]],
 ['brandkronad kungsfågel',.5,[119,134,76]],['nötväcka',.75,[94,121,133]],['trädkrypare',.62,[108,88,69]],['större hackspett',1.1,[47,48,44]],['nötskrika',1.4,[150,110,91]],
 ['ringduva',1.8,[128,131,136]],['björktrast',1.2,[122,112,98]],['kråka',2,[65,67,65]],['kaja',1.45,[60,62,63]],['skata',1.65,[41,45,46]],
 ['ormvråk',2.8,[103,81,61]],['sparvhök',1.65,[102,105,100]],['glada',3.2,[145,96,68]],['tornfalk',1.75,[151,103,71]],['korp',2.8,[34,35,38]]
];
function birdPoses(){let out=[];for(let j=0;j<birdHomes.length;j++){let home=birdHomes[j];if(Math.hypot(state.x-home[0],state.z-home[1])>115)continue;for(let i=0;i<5;i++){let type=BIRD_TYPES[j*5+i],t=natureClock*(type[1]>2?.075:.15)+j*2+i*1.25,x=home[0]+sin(t)*(12+i*4),z=home[1]+cos(t)*(11+i*3),y=height(x,z)+(type[1]>2?19:3.6+i*.85)+.85*sin(t*.8+i);out.push({x,y,z,type,h:Math.atan2(cos(t),-sin(t)),flap:sin(natureClock*(type[1]>2?3:7)+i*2)})}}return out}
function birdMesh(b){
 let {x,y,z,h,flap,type}=b,cp=cos(h),sp=sin(h),name=type[0],scale=1.6*type[1];
 transform=p=>[x+(p[0]*cp+p[2]*sp)*scale,y+p[1]*scale,z+(-p[0]*sp+p[2]*cp)*scale];
 const c=rgba(...type[2]),dark=col(c,.58),white=rgba(222,218,194),black=rgba(25,27,25),yellow=rgba(229,192,65),orange=rgba(198,100,54),blue=rgba(72,134,170);
 const raptor=['ormvråk','sparvhök','glada','tornfalk'].includes(name),woodpecker=name.includes('hackspett'),tit=name==='talgoxe'||name==='blåmes';
 const breast=name==='rödhake'?orange:tit?yellow:name==='svartvit flugsnappare'?white:name==='ringduva'?rgba(174,151,152):col(c,1.25);
 const head=tit?(name==='blåmes'?blue:black):name==='svarthätta'?black:c;
 ell(0,0,0,.072,.07,.15,c,0,8,5);ell(0,-.025,.035,.058,.045,.112,breast,0,8,5);ell(0,.058,.125,.052,.051,.060,head,0,8,5);
 if(tit){ell(0,.049,.16,.052,.026,.018,white,0,7,4);ell(0,.08,.14,.05,.025,.04,head,0,7,4)}
 if(name==='rödhake')ell(0,.05,.17,.041,.039,.012,orange,0,7,4);
 if(woodpecker)ell(0,.105,.115,.035,.013,.038,rgba(190,43,38),0,7,4);
 if(name==='brandkronad kungsfågel')ell(0,.105,.12,.023,.01,.038,orange,0,7,4);
 for(let side of [-1,1]){
  ell(side*.045,.067,.153,.008,.009,.009,black,0,5,3);
  let span=raptor?.49:.38,tip=[side*span,.19*flap,-.065],mid=[side*.20,.09*flap,.02],root=[side*.04,0,.065],back=[side*.10,0,-.12];
  tri(root,mid,back,c,false);tri(mid,tip,back,dark,false);
  for(let n=0;n<3;n++){let f=n/3,outer=[side*(span-.035*n),.19*flap*(1-f*.2),-.08-.025*n];tri(mid,outer,[side*(.14+.025*n),.025*flap,-.12-.025*n],n%2?c:dark,false)}
  if(woodpecker||tit||name==='bofink'||name==='svartvit flugsnappare'||name==='skata')tri([side*.12,.04*flap,.025],[side*.20,.08*flap,.01],[side*.15,.04*flap,-.025],white,false);
  if(name==='nötskrika')tri([side*.12,.04*flap,.02],[side*.24,.1*flap,-.01],[side*.16,.04*flap,-.055],blue,false);
 }
 let tail=name==='glada'?.34:name==='skata'?.38:.23;
 if(name==='glada'){tri([-.05,0,-.10],[0,0,-.19],[-.08,0,-tail],c,false);tri([.05,0,-.10],[0,0,-.19],[.08,0,-tail],c,false)}else tri([-.05,0,-.10],[.05,0,-.10],[0,0,-tail],dark,false);
 const beak=name==='koltrast'||tit?yellow:raptor?rgba(181,150,83):rgba(166,142,99),beakLength=woodpecker?.12:raptor?.075:.055;
 tri([-.022,.05,.17],[.022,.05,.17],[0,.035,.17+beakLength],beak,false);
 transform=null;
}
function nearbyWildlife(){return wildlife.filter(a=>Math.abs((a.pose||a).x-state.x)<(mobile?62:85)&&Math.abs((a.pose||a).z-state.z)<(mobile?62:85)).map(animalPose)}
const visitors=[{path:1,start:23,span:6,side:-3.1,type:'walker',coat:rgba(60,102,121)},{path:2,start:100,span:25,side:2.9,type:'rider',coat:rgba(157,111,70)},{path:5,start:160,span:18,side:2.8,type:'rider',coat:rgba(81,112,86)},{path:3,start:24,span:20,side:-2.7,type:'walker',coat:rgba(139,87,68)},{path:6,start:22,span:19,side:2.8,type:'walker',coat:rgba(64,93,105)},{path:4,start:38,span:24,side:-2.8,type:'rider',coat:rgba(87,99,128)}];
function visitorPoses(all=false,base=false){
 let out=[];for(let a of visitors){let pts=paths[a.path].pts,t=natureClock*(a.type==='rider'?.8:.40)+a.start,q=Math.max(1,Math.min(pts.length-2,a.start-a.span*.35+a.span*.5*(1+sin(t*.07)))),i=Math.floor(q),u=q-i,p=pts[i],b=pts[i+1],dx=b[0]-p[0],dz=b[1]-p[1],h=Math.atan2(dx,dz);
 let side=a.side+(base?0:Math.sign(a.side)*(a.avoidSide||0)),x=mix(p[0],b[0],u)+cos(h)*side,z=mix(p[1],b[1],u)-sin(h)*side;

  const stride=a.type==='rider'?1.68:.88;
  const facing=h+PI*clamp(.5-4*cos(t*.07),0,1);
  if(!base){
    if(a.last&&a.last.time!==natureClock){
       const dt=natureClock-a.last.time;
       const motion=Math.atan2(x-a.last.x,z-a.last.z);
       const goal=Math.hypot(x-a.last.x,z-a.last.z)>dt*.12?motion:facing;
       a.facing=(a.facing??facing)+clamp(headingDiff(goal,a.facing??facing),-3*dt,3*dt);
       const d=Math.hypot(x-a.last.x,z-a.last.z);a.odometer=(a.odometer||0)+d;a.walk=mix(a.walk||0,clamp(d/Math.max(.0001,natureClock-a.last.time)*2,0,1),.18)}
    a.last={x,z,time:natureClock};
  }
  if(all||Math.hypot(x-state.x,z-state.z)<(mobile?57:95))out.push({a,x,z,y:ridingSurface(x,z),h:a.facing??facing,moving:(a.odometer||0)*TAU/stride,weight:a.walk||0,stride});

 }return out
}
// Keep the leash attached to the walking hand and fit both sets of feet
// to the verge. The extra facial detail is needed only at close range.
function visitorMesh(p){
 if(p.a.type==='rider'){sportHorse(p);transform=null;return}
 const {a,x,y,z,h,moving,weight}=p,c=cos(h),s=sin(h);
 const nearby=(x-state.x)**2+(z-state.z)**2<18*18;
 const ground=(u,v)=>ridingSurface(x+u*c+v*s,z-u*s+v*c)-y;
 transform=q=>[x+q[0]*c+q[2]*s,y+q[1],z-q[0]*s+q[2]*c];
 const pants=rgba(57,66,68),skin=rgba(211,162,122),boot=rgba(50,44,37);
 const coat=a.coat,trim=col(coat,.6),cap=a.path===3?rgba(93,56,36):rgba(51,60,54);
 const gold=rgba(205,165,94),cream=rgba(243,225,182);
 const rise=.026*weight*sin(2*moving),chest=1.135+rise;
 let hand;
 ell(0,chest,0,.217,.34,.145,coat,0,10,7);
 ell(0,chest+.18,.003,.231,.137,.134,coat,0,10,6);
 ell(0,.861+rise,0,.191,.107,.127,pants,0,9,5);
 tube([0,chest+.23,0],[0,chest+.38,0],.073,.068,skin,7);
 tube([0,chest+.241,0],[0,chest+.314,0],.118,.096,trim,8);
 const head=chest+.45;
 ell(0,head,0,.117,.157,.115,skin,0,11,7);
 ell(0,head+.091,-.019,.13,.099,.135,cap,0,11,6);
 ell(0,head+.072,.118,.123,.014,.089,cap,0,10,4);
 if(nearby){
  tube([0,chest+.255,.129],[0,chest,.147],.006,.006,trim,5);
  tube([0,chest,.147],[0,chest-.286,.091],.006,.006,trim,5);
  ell(.005,chest+.196,.144,.009,.021,.005,gold,0,6,4);
  ell(0,head-.016,.111,.018,.023,.024,skin,0,7,5);
  for(const k of [-1,1]){
   ell(k*.046,head+.013,.105,.011,.014,.008,boot,0,6,4);
   ell(k*.113,head,-.014,.021,.039,.025,skin,0,6,4);
   tube([0,head-.068,.108],[k*.031,head-.058,.101],.004,.003,boot,5);
  }
 }
 for(const side of [-1,1]){
  const phase=(moving/TAU+(side===1?.5:0))%1;
  const swing=clamp((phase-.55)/.45,0,1);
  const slide=.275*p.stride*weight*(phase<.55?1-2*phase/.55:-cos(PI*swing));
  const ankle=[side*.108,.083+.103*sin(PI*swing)*weight+ground(side*.108,slide),slide];
  const hip=[side*.105,.88+rise,0],knee=hinge(hip,ankle,.427,.414,1);
  tube(hip,knee,.091,.069,pants,8);tube(knee,ankle,.072,.054,pants,7);
  ell(ankle[0],ankle[1]-.02,slide+.048,.069,.061,.126,boot,0,8,5);
  const shoulder=[side*.188,chest+.159,0],elbow=[side*.24,chest-.084,-.014-slide*.27];
  const wrist=[side*.26,chest-(side===1?.239:.33),side===1?.168-slide*.36:.042-slide*.81];
  ell(...shoulder,.08,.08,.079,coat,0,8,5);
  tube(shoulder,elbow,.077,.061,coat,7);tube(elbow,wrist,.063,.045,coat,7);
  ell(...wrist,.049,.063,.045,skin,0,7,5);
  if(side===1)hand=wrist;
 }
 const xx=.79,zz=.87,dogY=ground(xx,zz);
 const fur=a.path===3?rgba(69,58,51):a.path===6?rgba(199,166,108):rgba(163,107,58);
 const ear=col(fur,.63),breathe=sin(natureClock*2.52)*.009;
 const anchor=transform;
 transform=q=>anchor([q[0],q[1]+dogY,q[2]]);
 ell(xx,.39,zz,.151,.184,.333,fur,0,10,6);
 ell(xx,.413,zz+.19,.14,.192,.16,fur,0,9,6);
 const chin=.545+breathe-.038*weight*cos(moving*2);
 tube([xx,.415,zz+.172],[xx,chin,zz+.318],.121,.099,fur,8);
 tube([xx,.459,zz+.227],[xx,.497,zz+.261],.121,.111,rgba(134,49,32),8);
 ell(xx,chin,zz+.31,.127,.137,.153,fur,0,10,6);
 ell(xx,chin-.035,zz+.435,.081,.071,.11,cream,0,8,5);
 ell(xx,chin-.011,zz+.527,.047,.032,.031,boot,0,8,4);
 for(const side of [-1,1]){
  ell(xx+side*.119,chin-.018,zz+.289,.046,.114,.068,ear,.14*side,8,5);
  if(nearby)ell(xx+side*.071,chin+.023,zz+.429,.017,.021,.014,boot,0,7,4);
  for(const front of [-1,1])pawPair(p,side,front,.11,.214,.367,.05,fur,boot,xx,zz);
 }
 const wag=sin(natureClock*6.4)*.141;
 const joint=[xx+wag*.41,.545,zz-.477];
 tube([xx,.437,zz-.276],joint,.057,.037,fur,7);
 tube(joint,[xx+wag,.645+.065*sin(natureClock*3),zz-.548],.038,.016,cream,6);
 transform=anchor;
 const collar=[xx,.532+dogY,zz+.235];
 let last=hand;
 for(let i=1;i<=6;i++){
  const t=i/6,to=hand.map((v,k)=>mix(v,collar[k],t));
  to[1]-=.17*sin(PI*t);
  tube(last,to,.009,.009,rgba(92,53,35),4);last=to;
 }
 transform=null;
}
const JANNE={x:-1.0,z:4.4};
let leftFarm=false,welcomed=false,janneLookUntil=0,janneFocus=false;
function janneMesh(){
 let x=JANNE.x,z=JANNE.z,y=height(x,z)+.055,dx=state.x-x,dz=state.z-z,dist=Math.hypot(dx,dz),h=janneFocus?Math.atan2(-3.25,1.96):dist<35?Math.atan2(dx,dz):-1.9,cp=cos(h),sp=sin(h);
 transform=q=>[x+q[0]*cp+q[2]*sp,y+q[1],z-q[0]*sp+q[2]*cp];
 const skin=rgba(218,173,140),shirt=rgba(232,230,218),pants=rgba(55,60,62),shoe=rgba(48,42,38),hairColor=rgba(102,95,84),frame=rgba(116,110,104);
 const detail=janneFocus||dist<12;
 const clock=janneFocus?performance.now()/1000:natureClock;
 const placket=rgba(199,198,182),leather=rgba(85,59,39);
 ell(0,1.10,0,.216,.315,.145,shirt,0,14,9);
 ell(0,1.268,0,.231,.137,.129,shirt,0,14,8);
 ell(0,.84,0,.181,.125,.116,pants);
 tube([0,.92,0],[0,.96,0],.166,.177,leather,12);
 if(detail){
  ell(0,.941,.174,.034,.022,.006,rgba(174,142,87),0,8,4);
  const seam=[[0,1.362,.093],[0,1.27,.134],[0,1.19,.142],[0,1.1,.15],[0,1.02,.143],[0,.964,.15]];
  for(let i=1;i<seam.length;i++){
   tube(seam[i-1],seam[i],.006,.006,placket,5);
   const [x,y,z]=seam[i];
   ell(x,y,z+.004,.01,.01,.005,rgba(134,117,91),0,6,4);
  }
  for(const k of [-1,1]){
   tri([k*.013,1.35,.105],[k*.067,1.292,.136],[k*.126,1.37,.078],placket,false);
   tri([k*.013,1.36,.108],[k*.065,1.306,.137],[k*.113,1.382,.078],shirt,false);
  }
  tube([.047,1.23,.131],[.143,1.23,.102],.006,.006,placket,5);
 }
 for(let k of [-1,1]){
  tube([k*.105,.89,0],[k*.114,.44,.015],.095,.071,pants,7);tube([k*.114,.44,.015],[k*.12,.07,.015],.07,.052,pants,7);ell(k*.12,.065,.09,.072,.052,.13,shoe);
 }
 tube([0,1.36,0],[0,1.48,0],.075,.068,skin,8);
 ell(0,1.60,0,.124,.167,.115,skin,0,12,8);ell(0,1.716,-.023,.13,.079,.12,hairColor,0,10,6);ell(-.07,1.66,-.05,.061,.084,.085,hairColor,0,8,6);
 for(let k of [-1,1]){
  ell(k*.126,1.60,-.006,.025,.048,.035,skin,0,8,5);
  const blink=clamp((clock%4.8-4.61)*11,0,2);
  const open=Math.max(.12,Math.abs(1-blink));
  ell(k*.047,1.624,.104,.014,.013*open,.012,rgba(60,64,61),0,8,4);
  if(detail){
   if(open>.7)ell(k*.047-.003,1.628,.116,.004,.004,.003,shirt,0,5,3);
   tube([k*.021,1.668,.101],[k*.081,1.661,.082],.008,.005,hairColor,5);
   ell(k*.108,1.67,-.013,.026,.067,.068,rgba(143,135,119),0,8,5);
   ell(k*.067,1.732,.037,.052,.054,.062,hairColor,0,8,5);
  }
  let u=k*.047;
  const corners=[[u-.042,1.65,.118],[u+.042,1.65,.118],[u+.042,1.607,.122],[u-.042,1.607,.122]];
  for(let i=0;i<4;i++)tube(corners[i],corners[(i+1)%4],.006,.006,frame,5);
  tube([k*.089,1.644,.116],[k*.125,1.638,-.020],.005,.005,frame,5);
 }
 tube([-.007,1.637,.121],[.007,1.637,.121],.007,.007,frame,5);
 ell(0,1.595,.117,.020,.029,.035,skin,0,8,5);
 tube([-.04,1.548,.104],[0,1.535,.116],.006,.006,rgba(134,78,67),5);tube([0,1.535,.116],[.04,1.548,.104],.006,.006,rgba(134,78,67),5);
 // Let the greeting finish even when the ride is stopped at the stable.
 const wave=dist<20,wiggle=wave?sin(clock*5)*.082:0;
 for(let k of [-1,1]){
  const up=k===1&&wave;
  const shoulder=[k*.186,1.283,0],elbow=up?[.389,1.392,.015]:[k*.25,1.08,.012],wrist=up?[.425+wiggle,1.652,.04]:[k*.23,.87,.04];
  ell(...shoulder,.083,.086,.084,shirt,0,9,6);
  tube(shoulder,elbow,.079,.057,shirt,8);
  ell(...elbow,.058,.061,.06,shirt,0,8,5);
  tube(elbow,wrist,.057,.039,shirt,8);
  const [a,b,c]=wrist,dir=up?1:-1;
  tube([a,b-.028*dir,c],wrist,.045,.043,placket,8);
  ell(a,b+.043*dir,c,.043,.063,.029,skin,0,8,5);
  if(detail){
   ell(a-k*.037,b+.038*dir,c+.012,.018,.036,.016,skin,0,6,4);
   if(up)for(let i=-1.5;i<2;i++)tube([a+i*.018,b+.074,c],[a+i*.023,b+.137-.009*Math.abs(i),c],.012,.0095,skin,5);
  }
 }
 transform=null;
}
// A physical space around each encounter: horse, walker, dog, wildlife and Janne.
// Wildlife and visitors also make room before the rider reaches them.
let encounterCache=[];
function encounterBodies(){
 const out=[];
 const push=(p,xx,zz,r,label)=>{const h=p.h||0;out.push({x:p.x+xx*cos(h)+zz*sin(h),z:p.z-xx*sin(h)+zz*cos(h),r,label})};
 for(const p of nearbyWildlife()){
  const a=p.a,k=a.scale||1,r=({moose:.64,deer:.43,boar:.47,fox:.26,hare:.17}[a.type]||.3)*k;
  push(p,0,0,r,'vilt');if(a.type==='moose'||a.type==='deer'||a.type==='boar')push(p,0,.66*k,r*.78,'vilt');
 }
 for(const p of visitorPoses()){
  if(p.a.type==='rider'){push(p,0,-.55,.62,'annan ryttare');push(p,0,.7,.62,'annan ryttare')}
  else {push(p,0,0,.40,'fotgängare');push(p,.79,.87,.40,'hund');push(p,.79,1.18,.27,'hund')}
 }
 push(JANNE,0,0,.4,'Janne');return out
}
function updateEncounters(dt){
 const anticipate=[state.x+sin(state.heading)*Math.min(5,state.speed*1.1),state.z+cos(state.heading)*Math.min(5,state.speed*1.1)];
 for(let a of wildlife){
  stepFauna(a,dt,anticipate);
 }
 for(let p of visitorPoses(true,true)){
  const a=p.a,d=Math.hypot(p.x-anticipate[0],p.z-anticipate[1]),f=clamp((11-d)/6,0,1)*2.65;
  a.avoidSide=(a.avoidSide||0)+clamp(f-(a.avoidSide||0),-.65*dt,1.3*dt);
 }
 encounterCache=encounterBodies();
}
// The player horse is represented by a capsule, including its head and hindquarters.
function encounterClearance(b,x,z,h=state.heading){
 let dx=b.x-x,dz=b.z-z,fx=sin(h),fz=cos(h),t=clamp(dx*fx+dz*fz,-1.02*currentHorse().scale,1.48*currentHorse().scale);
 return Math.hypot(dx-fx*t,dz-fz*t)-b.r-.54*currentHorse().scale;
}
function encounterBlocked(x,z){
 for(let b of encounterCache){
  if(Math.abs(x-b.x)>4||Math.abs(z-b.z)>4)continue;
  const before=encounterClearance(b,state.x,state.z);
  const mid=encounterClearance(b,(state.x+x)/2,(state.z+z)/2),after=encounterClearance(b,x,z);
  if((mid<.10||after<.10)&&after<=before+.015)return b;
 }
 return null
}
function yieldForEncounters(speed){
 if(speed<.15)return speed;
 let fx=sin(state.heading),fz=cos(state.heading),cap=speed;
 for(let b of encounterCache){
  let dx=b.x-state.x,dz=b.z-state.z,forward=dx*fx+dz*fz,lateral=Math.abs(dx*fz-dz*fx);
  if(forward>0&&forward<8&&lateral<b.r+1.25)cap=Math.min(cap,forward<3.6?1.0:1.75);
 }
 return cap;
}
let lastEncounterHint=-10;

function greetAtFarm(gesture=false){
 const d=Math.hypot(state.x-FINISH.x,state.z-FINISH.z);
 if(d>28){leftFarm=true;welcomed=false}
 if(leftFarm&&!welcomed&&d<13&&state.started){welcomed=true;
 janneLookUntil=performance.now()+14000;speakJanne(gesture,!freeRide&&course.every(o=>o.done)?'win':'home')}
}
function lookAtJanne(){selectGait(0);state.speed=0;held={};resetJoystick();janneLookUntil=performance.now()+14000;camX=null;}
function returnToJanne(gesture=true){
 reset();leftFarm=true;Object.assign(state,{x:-3.2,z:8.5,heading:Math.atan2(JANNE.x+3.2,JANNE.z-8.5),gait:0,speed:0});
 camX=null;camHeading=state.heading;updateCourseHUD();updateStableButton();greetAtFarm(gesture);saveRide();
}
function wildlifeMesh(viewHeading){let visible=p=>{let dx=p.x-state.x,dz=p.z-state.z,d=dx*sin(viewHeading)+dz*cos(viewHeading),l=dx*cos(viewHeading)-dz*sin(viewHeading);return d>-12&&Math.abs(l)<Math.max(14,d*.95+5)};for(let p of nearbyWildlife())if(visible(p))animalMesh(p);for(let b of birdPoses())if(visible(b))birdMesh(b);for(let p of visitorPoses())if(visible(p))visitorMesh(p)}
function ridingSurface(x,z){
 const groundY=height(x,z);
 const trail=nearestTrail(x,z);
 const verge=trail?clamp((trail.seg.path.w/2+.38-trail.d)/.68,0,1):0;
 return groundY+Math.max(verge*.16,inArena(x,z)||paved(x,z)?.06:0);
}
function horse(){sportHorse()}
const hoofUniform=gl.getUniformLocation(prog,'hoofCenters[0]');
const liftUniform=gl.getUniformLocation(prog,'liftOff');
const stableHostUniform=gl.getUniformLocation(prog,'stableHost');
const hoofNames=['foreLHoof','foreRHoof','hindLHoof','hindRHoof'];
const hoofCenters=new Float32Array(12);
function prepareHorse(){
 movingMesh.length=0;data=movingMesh;
 if(!janneFocus){
   horse();
   for(let i=0;i<4;i++)hoofCenters.set(equine.bones.get(hoofNames[i]).position,i*3);
   gl.uniform3fv(hoofUniform,hoofCenters);
 }
 gl.uniform1f(liftUniform,janneFocus?1:clamp(state.air*.9,0,1));
 return data;
}
// Use the speed actually reached for the body, camera and layered hoof tracks.
// Hysteresis keeps a short hill or a brief speed change from switching beats twice.
function motionGait(){
 if(state.speed<.18)return state.gait||state.lastGait||1;
 return state.strideGait||state.gait||state.lastGait||1;
}
function advanceStride(dt){
 const speed=state.speed,old=state.strideGait||1;
 const pace=state.strideGait=speed>(old===3?5.15:5.7)?3:speed>(old>=2?2.16:2.55)?2:1;
 const legLength=currentHorse().scale*currentHorse().length;
 const reach=clamp(speed/(gaitSpeed[pace]*.85),.32,1);
 state.phase+=dt*TAU*gaitFrequency[pace]*clamp(speed/(gaitSpeed[pace]*reach*legLength),.05,1.52);
}
function matMul(a,b){let r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++)r[c*4+i]=a[i]*b[c*4]+a[4+i]*b[c*4+1]+a[8+i]*b[c*4+2]+a[12+i]*b[c*4+3];return r}
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0])}
function look(eye,target){let z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function draw(buffer,n,first=0){
 if(n<=0)return;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,24,12);
 if(buffer!==staticBuffer){gl.uniform1f(loc.waterMode,0);gl.drawArrays(gl.TRIANGLES,first,n);return}
 let end=first+n,points=[first,end];for(let boundary of [waterStart,waterEnd])if(boundary>first&&boundary<end)points.push(boundary);points.sort((a,b)=>a-b);
 for(let i=0;i<points.length-1;i++){let start=points[i],count=points[i+1]-start;if(!count)continue;gl.uniform1f(loc.waterMode,start>=waterStart&&start<waterEnd?1:0);gl.drawArrays(gl.TRIANGLES,start,count)}
 gl.uniform1f(loc.waterMode,0);
}
// 0 = hide a tree between the chase camera and rider; 1 = leave trunk only;
// 2 = normal tree. In the saddle view trunks ahead stay visible to avoid invisible collisions.
function treeVisibility(tree,eye){
 let [x,z,h]=tree,dx=x-eye[0],dz=z-eye[2],d=Math.hypot(dx,dz),riderDistance=Math.hypot(x-state.x,z-state.z);
 let vx=state.x-eye[0],vz=state.z-eye[2],l2=vx*vx+vz*vz,t=clamp((dx*vx+dz*vz)/Math.max(.001,l2),0,1),lineDist=Math.hypot(dx-t*vx,dz-t*vz);
 const outside=!state.first||photoMode;
 if(outside&&(d<2.7||(t<.98&&lineDist<1.6)))return 0;
 if(d<Math.max(4.0,h*.23+1.4)||riderDistance<5.0||(outside&&lineDist<h*.23+1.6&&t<.98))return 1;
 return 2;
}
function drawLandscape(eye,target){
 draw(staticBuffer,groundStart);
 gl.uniform1f(loc.terrain,2);
 renderGround(eye,target);
 gl.uniform1f(loc.terrain,1);
 drawBatches(eye);
}
let freeRide=false,mapOpen=false;
let guideOn=true,manualTrail=0,trailChoice=null,trailDir=1,trailSwitchAt=-Infinity,manualRouteUntil=-Infinity;
let held={},joyX=0,joyPointer=null,joyLastGait=null,jumpTime=-1,jumpRun=null,pendingJump=null,jumpPlan=null,score=0,courseMessageTimer=null,last=performance.now(),camHeading=state.heading,camX=null,camY=null,camZ=null,frames=0;
function reset(){janneLookUntil=0;orbit=0;orbitDrag=null;held={};equine.feet.clear();equine.release.clear();timingId=null;routeVisualAt=-Infinity;shownRoute=[];routeSigns=[];leftFarm=false;welcomed=false;setDismounted(false);resetJoystick();trailChoice=null;trailDir=1;trailSwitchAt=-Infinity;manualRouteUntil=-Infinity;manualTrail=0;Object.assign(state,{...HOME,gait:0,speed:0,distance:0,phase:0,strideGait:1,air:0,bend:0,roll:0,turnRate:0});jumpTime=-1;jumpRun=null;pendingJump=null;jumpPlan=null;camX=null;camHeading=state.heading;selectGait(0);updateCourseHUD();showHint('Tillbaka vid gården');saveRide()}
function selectGait(g){if(state.dismounted&&g>0)return;if(g>0)janneLookUntil=0;state.gait=clamp(g,0,3);if(state.gait)state.lastGait=state.gait;if(state.gait===0&&!jumpPlan){pendingJump=null;timingId=null}document.querySelectorAll('[data-gait]').forEach(b=>{const on=+b.dataset.gait===state.gait;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))});$('#gaitLabel').textContent=gaitNames[state.gait];if(state.gait){
   if(state.started&&!ridePrefs.ridingTip){
     ridePrefs.ridingTip=true;storePrefs();
     showHint(mobile?'Tryck Halt när du vill stanna':'Stanna med Halt eller 0',2600);
   }else{
     const direction=guideOn?(freeRide&&excursionGoal?'mot '+excursionGoal:'följer leden'):'du styr själv';
     showHint(gaitNames[state.gait]+' · '+direction,1100);
   }
 }else $('#hint').style.opacity=0}

// Directly selectable views retain Hampus's anatomical horse and side camera.
function chooseCamera(mode){
 if(state.dismounted)return;
 janneLookUntil=0;orbit=0;orbitDrag=null;camX=null;camHeading=state.heading;
 state.first=mode==='saddle';state.profile=mode==='side';
 updateCameraButton();saveRide();
 showHint(state.first?'Ur sadeln':state.profile?'Från sidan':'Hela ekipaget',1050);
}
function turnCamera(){chooseCamera(state.first?'team':state.profile?'saddle':'side')}
function updateCameraButton(){
 const mode=state.first?'saddle':state.profile?'side':'team';
 for(const [id,key] of [['camera','saddle'],['cameraTeam','team'],['cameraSide','side']]){
  const b=$('#'+id);b.setAttribute('aria-pressed',String(mode===key));b.disabled=state.dismounted;
 }
}
// Signed position relative to an obstacle's crossing plane and lateral span.
const longitudinal=(o,x,z)=>(x-o.x)*o.nx+(z-o.z)*o.nz;
const lateral=(o,x,z)=>(x-o.x)*o.ux+(z-o.z)*o.uz;
function aheadObstacle(max=42,includeDone=false){
 const fx=sin(state.heading),fz=cos(state.heading);let best=null;
 for(let o of course){if(o.done&&!includeDone)continue;let direction=fx*o.nx+fz*o.nz;if(Math.abs(direction)<.48)continue;
   let d=-longitudinal(o,state.x,state.z)/direction;if(d<.1||d>max)continue;
   let across=lateral(o,state.x+fx*d,state.z+fz*d);if(Math.abs(across)>o.width+.45)continue;
   if(!best||d<best.distance)best={o,distance:d,direction};
 }return best;
}
// A single press requests a full jump. The flight spans the obstacle plus
// a generous horse-length clearance on *both* banks, rather than a fixed time.
const HORSE_CLEARANCE=2.65;
function beginJump(){saveRide();jumpTime=0;jumpRun=null;pendingJump=null;showHint('Hopp!',1000)}
function beginTargetJump(o){
 const oldGait=state.gait||2;
 const headingDot=sin(state.heading)*o.nx+cos(state.heading)*o.nz;
 let sign=Math.sign(longitudinal(o,state.x,state.z))||-Math.sign(headingDot)||1;
 const extent=o.depth+HORSE_CLEARANCE;
 // Centre the crossing within the flags, including when a late press needs a small step back.
 const offset=clamp(lateral(o,state.x,state.z),-Math.min(.7,o.width-.50),Math.min(.7,o.width-.50));
 const point=d=>[o.x+o.ux*offset+o.nx*d,o.z+o.uz*offset+o.nz*d];
 // Ride straight into the arc when already on line. A moving horse should
 // never have to slow to a walk to cover the last few centimetres.
 const approach=sign*longitudinal(o,state.x,state.z);
 const rolling=state.speed>1&&approach>=extent-.045&&approach<=extent+.46&&
   Math.abs(lateral(o,state.x,state.z)-offset)<.08;
 const start=rolling?[state.x,state.z]:point(sign*extent),end=point(-sign*extent);
 if(fenceCrossing(state.x,state.z,...start)||fenceCrossing(...start,...end)){
  pendingJump=null;state.speed=0;selectGait(0);showHint('Staket i vägen. Rid till en öppning.',3200);return;
 }
 const distance=Math.hypot(end[0]-start[0],end[1]-start[1]);
 if(encounterCache.some(b=>{let dx=end[0]-start[0],dz=end[1]-start[1],t=clamp(((b.x-start[0])*dx+(b.z-start[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(b.x-start[0]-t*dx,b.z-start[1]-t*dz)<b.r+1.35 })){
  // Wildlife can enter the landing zone between approach and takeoff.
  // Hold a guided automatic jump at the line until the capsule is clear.
  // Halt still cancels the queued jump, and manual riders stay stopped.
  state.speed=0;
  if(!freeRide&&guideOn&&ridePrefs.auto&&state.gait>0){
   pendingJump=o;
   if(natureClock-lastEncounterHint>2.8){
    lastEncounterHint=natureClock;
    showHint(horseName()+' väntar tills vägen är fri',3000);
   }
  }else{
   pendingJump=null;selectGait(0);showHint('Vänta tills vägen är fri innan ni hoppar',3200);
  }
  return;
 }
 const alignDistance=Math.hypot(start[0]-state.x,start[1]-state.z);
 const speed=clamp(gaitSpeed[oldGait],4.6,6.6);
 saveRide(); // Last safe ground position before takeoff.
 jumpPlan={o,start,end,origin:[state.x,state.z],phase:alignDistance>.08?'setup':'flight',time:0,setupDuration:clamp(alignDistance/3.5,.12,.9),duration:Math.max(1.05,distance/speed),height:Math.max(1.16,o.clear+.84),heading:Math.atan2(-sign*o.nx,-sign*o.nz),resumeGait:oldGait,sign,extent,progress:0,crossed:false};
 jumpTime=-1;jumpRun=null;pendingJump=null;
 // Starting at a halt still works, then she resumes a comfortable trot.
 if(state.gait===0)selectGait(2);
 state.heading=jumpPlan.heading;
 showHint(alignDistance>.45?horseName()+' tar sats':'Över '+o.definite+'!',1400);
 updateCourseHUD();
}
function jump(automatic=false){
 if(!state.started||state.paused||mapOpen||state.dismounted||pendingJump||jumpTime>=0||jumpPlan)return;
 if(freeRide&&guideOn&&excursionGoal&&state.speed>.5){
   // A recreational jump keeps the route, without targeting a nearby fence.
   beginJump();return;
 }
 const next=aheadObstacle(guideOn?18:12,true);
 if(next){
  timingId=!automatic&&state.speed>1&&next.distance>=6&&next.distance<=11?next.o.id:null;
  const approach=Math.abs(longitudinal(next.o,state.x,state.z));
  if(approach<=next.o.depth+HORSE_CLEARANCE+.45||state.gait===0&&next.distance<=6){beginTargetJump(next.o);return}
  if(state.gait===0)selectGait(2);
  pendingJump=next.o;showHint(horseName()+' förbereder hoppet',1800);updateCourseHUD();return
 }
 // A free jump away from the obstacles is still available.
 if(state.speed>.5)beginJump();else showHint('Välj gångart eller vänd mot ett hinder',2000)
}
function stepTargetJump(dt){
 const p=jumpPlan;if(!p)return;
 p.time+=dt;
 if(p.phase==='setup'){
  let t=clamp(p.time/p.setupDuration,0,1),e=t*t*(3-2*t);
  state.x=mix(p.origin[0],p.start[0],e);state.z=mix(p.origin[1],p.start[1],e);
  state.speed=Math.hypot(p.start[0]-p.origin[0],p.start[1]-p.origin[1])/p.setupDuration;state.air=0;state.phase+=dt*6;state.heading=p.heading;
  if(t===1){p.phase='flight';p.time=0;showHint('Hopp!',1200)}
  return
 }
 const t=p.time>=p.duration-1e-9?1:clamp(p.time/p.duration,0,1);p.progress=t;
 const oldX=state.x,oldZ=state.z;
 state.x=mix(p.start[0],p.end[0],t);state.z=mix(p.start[1],p.end[1],t);state.heading=p.heading;
 state.speed=Math.hypot(p.end[0]-p.start[0],p.end[1]-p.start[1])/p.duration;
 state.distance+=Math.hypot(state.x-oldX,state.z-oldZ);
 // A parabola gives a finite takeoff velocity and constant acceleration.
 state.air=4*p.height*t*(1-t);
 state.phase+=dt*4;
 if(t>=.50)p.crossed=true;
 if(t===1){
  state.air=0;jumpPlan=null;state.strideGait=state.gait||1;state.speed=gaitSpeed[state.gait];trailChoice=null;
  // Carry the unused fraction of the frame into the first ground stride.
  const stride=state.speed*clamp(p.time-p.duration,0,dt);
  if(stride>0){
   const x=state.x+sin(p.heading)*stride,z=state.z+cos(p.heading)*stride;
   if(allowedMove(state.x,state.z,x,z)&&!fenceCrossing(state.x,state.z,x,z)&&!encounterBlocked(x,z)){
    state.x=x;state.z=z;state.distance+=stride;
   }
  }
  // Award only at the landing, beyond the full obstacle and the horse's hindquarters.
  if(p.crossed&&longitudinal(p.o,state.x,state.z)*p.sign<=-(p.o.depth+HORSE_CLEARANCE-.02)){
    if(freeRide){praiseJump();showHint("Fint hopp, "+horseName()+"!",1500);saveRide()}else if(!p.o.done)award(p.o);else{praiseJump();showHint('Fint hopp! Hindret är redan räknat.',2200)}
  }
  updateCourseHUD();
 }
}
function updateCourseHUD(){
 const close=aheadObstacle(guideOn?18:12,true),next=close||(guideOn?aheadObstacle(46):null),el=$('#nextObstacle'),button=$('#jump');
 button.classList.remove('perfect');
 if(freeRide){
   button.disabled=!!jumpPlan;
   button.classList.toggle('ready',!!close&&!jumpPlan);
   el.classList.remove('ready');
   el.textContent=jumpPlan?'I språnget':pendingJump?'Tar sats':excursionLabel();
   return;
 }
  $('#rideTime').textContent=rideTime(elapsed);
  $('#points').textContent=score;$('#courseCount').textContent=course.filter(o=>o.done).length+'/'+course.length+' hinder';
 if(jumpPlan){el.textContent=(jumpPlan.phase==='setup'?'Tar sats · ':'I språnget · ')+jumpPlan.o.name;el.classList.add('ready');button.classList.remove('ready');button.disabled=true;return}
 button.disabled=false;
 if(pendingJump){el.textContent=pendingJump.name+(state.speed<.05?' · väntar':' · tar sats');el.classList.add('ready');button.classList.add('ready');return}
 if(course.every(o=>o.done)&&!close){el.textContent=state.finished?(Math.hypot(state.x-FINISH.x,state.z-FINISH.z)<5?'I mål vid stallet!':'Hinderrundan klar · fri ridning'):'Mål: stallet · '+Math.round(Math.hypot(state.x-FINISH.x,state.z-FINISH.z))+' m fågelvägen';el.classList.remove('ready');button.classList.remove('ready');return}
 if(!guideOn&&!next){
   const goal=course.find(o=>!o.done);
   const angle=headingDiff(Math.atan2(goal.x-state.x,goal.z-state.z),state.heading);
   const direction=Math.abs(angle)>2.35?'bakom dig':angle>.19?'åt vänster':angle<-.19?'åt höger':'rakt fram';
   el.textContent='Hinder '+goal.id+' · '+Math.round(Math.hypot(goal.x-state.x,goal.z-state.z))+' m '+direction;
   el.classList.remove('ready');button.classList.remove('ready');return
 }
 if(next){let ready=next.distance<=18;
  if(next.distance>=6&&next.distance<=11&&state.speed>1&&!ridePrefs.auto&&!next.o.done){
    el.textContent='Hoppa nu! · '+next.o.name;button.classList.add('ready','perfect');el.classList.add('ready');return
  }el.textContent=next.o.name+' · '+Math.round(next.distance)+' m · '+(next.o.done?'redan klart':next.o.points+' p')+(ready?(ridePrefs.auto&&state.gait?' · hopphjälp':' · tryck Hoppa'):'');el.classList.toggle('ready',ready);button.classList.toggle('ready',ready)}
 else{let closest=null;for(let o of course){if(o.done)continue;let d=Math.hypot(o.x-state.x,o.z-state.z);if(!closest||d<closest.d)closest={o,d}}if(guideOn&&nextRouteTarget){el.textContent=nextRouteTarget.name+' · '+Math.round(routeMeters)+' m längs leden'}else if(closest&&closest.d<100){let a=Math.atan2(closest.o.x-state.x,closest.o.z-state.z)-state.heading,delta=Math.atan2(sin(a),cos(a));let direction=Math.abs(delta)>2.35?'bakom dig':delta>.17?'åt vänster':delta<-.17?'åt höger':'rakt fram';el.textContent=closest.o.name+' · '+Math.round(closest.d)+' m · '+direction}else el.textContent=!guideOn||state.finished?'Fri ridning':nextRouteTarget?'Följ skyltarna mot hinder '+nextRouteTarget.id+' · '+nextRouteTarget.name:'Följ den gula banan och skyltarna';el.classList.remove('ready');button.classList.remove('ready')}
}
function notice(msg){let el=$('#courseNotice');el.textContent=msg;el.classList.add('visible');clearTimeout(courseMessageTimer);courseMessageTimer=setTimeout(()=>el.classList.remove('visible'),3300)}
function award(o){
 if(o.done)return;
 o.done=true;routeVisualAt=-Infinity;
 const perfect=timingId===o.id;
 timingId=null;
 chain=perfect?chain+1:0;
 if(perfect)accurate++;
 const extra=perfect?25*Math.min(4,chain):0;
 bonus+=extra;score+=o.points+extra;
 if(!ridePrefs.first||(chain>=3&&!ridePrefs.triple)){
   ridePrefs.first=true;if(chain>=3)ridePrefs.triple=true;storePrefs();
 }
 saveRide();praiseJump();
 notice((perfect?'Perfekt'+(chain>1?' ×'+chain:''):'Bra hopp')+' · +'+(o.points+extra)+' p');
 $('#hint').style.opacity=0;
 updateStats();updateCourseHUD();if(course.every(o=>o.done))notice('Alla hinder klarade! Rid hem till stallet.')}
function resetCourse(){excursionGoal='';elapsed=chain=bonus=accurate=0;timingId=null;recorded=false;state.finished=false;state.paused=false;$('#finished').classList.add('hidden');for(let o of course)o.done=false;score=0;reset();saveRide();notice(freeRide?'Ny utflykt':'Ny hinderrunda');updateCourseHUD()}

function finishRide(){
 if(freeRide)return;
 if(state.finished||!course.every(o=>o.done)||jumpPlan||state.air>.05||Math.hypot(state.x-FINISH.x,state.z-FINISH.z)>1.65)return;
 state.finished=true;state.paused=true;state.speed=0;state.bend=0;state.roll=0;state.turnRate=0;selectGait(0);held={};resetJoystick();
 finishStats();$('#finishedScore').textContent=score;$('#finished').classList.remove('hidden');saveRide();updateCourseHUD();
}
function updateStableButton(){
 $('#stableDismount').classList.toggle('hidden',state.dismounted||state.gait!==0||state.speed>.4||!!jumpPlan||jumpTime>=0);
}
function setDismounted(on){
 endStableMode();
 let changed=state.dismounted!==on;state.dismounted=on;
 $('#dismountedPanel').classList.toggle('hidden',!on);$('.controls').classList.toggle('hidden',on);$('.keyboard').classList.toggle('hidden',on);updateCameraButton();$('#menu').disabled=on;$('.trail-actions').classList.toggle('hidden',on);
 if(changed){state.paused=on;state.speed=0;state.bend=0;state.roll=0;state.turnRate=0;selectGait(0);held={};resetJoystick();camX=null;}
 if(on){$('#finished').classList.add('hidden');$('#paused').classList.add('hidden');$('#place').textContent=horseName()+' · Vid stallet · Avsuttet';}
 if(on)stablePanel();
 updateStableButton();saveRide();
}
function leaveFinish(){ $('#finished').classList.add('hidden');state.paused=false;selectGait(0);updateStableButton();showHint('Rid vidare precis som du vill',2400); }

let ht;function showHint(msg,ms=2500){let el=$('#hint');el.textContent=msg;el.style.opacity=1;clearTimeout(ht);ht=setTimeout(()=>el.style.opacity=0,ms)}
// Use the very same segments for collisions as the rendered rails. A swept
// circle prevents galloping, path guidance and jump alignment tunnelling.
const FENCE_RADIUS=.85;
function pointSegmentDistance(x,z,a,b,c,d){
 const dx=c-a,dz=d-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(x-a-t*dx,z-b-t*dz);
}
function fenceClearance(x,z){let distance=Infinity;for(const [a,b,c,d] of fences)distance=Math.min(distance,pointSegmentDistance(x,z,a,b,c,d));return distance}
function fenceCrossing(x,z,nx,nz){
 for(const [a,b,c,d] of fences){
  if(Math.max(x,nx)<Math.min(a,c)-FENCE_RADIUS||Math.min(x,nx)>Math.max(a,c)+FENCE_RADIUS||Math.max(z,nz)<Math.min(b,d)-FENCE_RADIUS||Math.min(z,nz)>Math.max(b,d)+FENCE_RADIUS)continue;
  const from=pointSegmentDistance(x,z,a,b,c,d),to=pointSegmentDistance(nx,nz,a,b,c,d);
  if(to<FENCE_RADIUS)return true;
  const cross=(px,pz,qx,qz,rx,rz)=>(qx-px)*(rz-pz)-(qz-pz)*(rx-px);
  const c1=cross(x,z,nx,nz,a,b),c2=cross(x,z,nx,nz,c,d),c3=cross(a,b,c,d,x,z),c4=cross(a,b,c,d,nx,nz);
  if(c1*c2<0&&c3*c4<0)return true;
  if(Math.min(from,pointSegmentDistance(a,b,x,z,nx,nz),pointSegmentDistance(c,d,x,z,nx,nz))<FENCE_RADIUS)return true;
 }
 return false;
}
function allowedMove(x,z,nx,nz){return !fenceCrossing(x,z,nx,nz)&&allowed(nx,nz)}
function recoverFencePosition(){
 if(fenceClearance(state.x,state.z)>=FENCE_RADIUS)return;
 for(let radius=1;radius<=5;radius+=.5)for(let i=0;i<24;i++){let a=i*TAU/24,x=state.x+radius*cos(a),z=state.z+radius*sin(a);if(allowed(x,z)){state.x=x;state.z=z;return}}
 Object.assign(state,HOME);
}
function allowed(x,z){if(fenceClearance(x,z)<FENCE_RADIUS)return false;if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT)return false;for(let o of obstacles){if(o.r){if(Math.abs(x-o.x)<o.r+.32&&Math.abs(z-o.z)<o.r+.32&&Math.hypot(x-o.x,z-o.z)<o.r+.32)return false}else{let dx=x-o.x,dz=z-o.z,a=o.angle||0,localX=dx*cos(a)+dz*sin(a),localZ=-dx*sin(a)+dz*cos(a);if(Math.abs(localX)<o.rx&&Math.abs(localZ)<o.rz)return false}}return true}
// Position along a trail is measured by arc length. With stighjälp on,
// Maggie moves along the selected trail instead of extrapolating a straight line.
function pathPoint(path,s,dir){
 s=clamp(s,0,path.len);let lo=0,hi=path.lengths.length-1;
 while(hi-lo>1){let mid=(lo+hi)>>1;if(path.lengths[mid]<=s)lo=mid;else hi=mid}
 let a=path.pts[lo],b=path.pts[lo+1],len=Math.max(.001,path.lengths[lo+1]-path.lengths[lo]),t=clamp((s-path.lengths[lo])/len,0,1),tx=(b[0]-a[0])/len*dir,tz=(b[1]-a[1])/len*dir;
 return {path,s,dir,i:lo,t,x:mix(a[0],b[0],t),z:mix(a[1],b[1],t),tx,tz};
}
const projectS=p=>p.seg.path.lengths[p.seg.i]+p.t*p.seg.len;
function headingDiff(a,b){return Math.atan2(sin(a-b),cos(a-b))}
function closestOnPath(path,x,z){let best=null;for(let seg of trailGrid.get(cellKey(x,z))||[]){if(seg.path!==path)continue;let p=projection(seg,x,z);if(!best||p.d<best.d)best=p}return best}
// The guide prefers unjumped obstacles, using directed distances on the
// actual trail network. At crossroads the joystick can always override it.
let routeGraph=null,routeDistances=null,routeKey='';
const routeId=(path,i,dir)=>path.routeBase+i*2+(dir===1?0:1);
function buildRouteGraph(){
 let count=0,nodes=[],cells=new Map();
 for(let path of paths){path.routeBase=count;count+=path.pts.length*2;for(let i=0;i<path.pts.length;i++){let [x,z]=path.pts[i],n={path,i,x,z},k=Math.floor(x/2.5)+','+Math.floor(z/2.5);nodes.push(n);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(n)}}
 let incoming=Array.from({length:count},()=>[]),edge=(from,to,cost)=>incoming[to].push([from,cost]);
 const tangent=(n,dir)=>{let i=n.i,j=i+dir;if(j<0||j>=n.path.pts.length)j=i-dir;let b=n.path.pts[j],h=Math.atan2(b[0]-n.x,b[1]-n.z);return j===i+dir?h:h+PI};
 for(let n of nodes){let p=n.path;
  for(let dir of [-1,1]){let next=n.i+dir,from=routeId(p,n.i,dir),h=tangent(n,dir);
   if(next>=0&&next<p.pts.length)edge(from,routeId(p,next,dir),Math.abs(p.lengths[next]-p.lengths[n.i]));
   // Turning around at a real endpoint remains possible, but is costly.
   else edge(from,routeId(p,n.i,-dir),25);
   let cx=Math.floor(n.x/2.5),cz=Math.floor(n.z/2.5);
   for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(let m of cells.get((cx+dx)+','+(cz+dz))||[]){
    if(m.path===p)continue;let d=Math.hypot(n.x-m.x,n.z-m.z);if(d>1.75)continue;
    for(let toDir of [-1,1]){let j=m.i+toDir;if(j<0||j>=m.path.pts.length)continue;let angle=Math.abs(headingDiff(tangent(m,toDir),h));if(angle>2.65)continue;edge(from,routeId(m.path,m.i,toDir),d+.4+angle*1.1)}
   }
  }
 }
 return incoming;
}
function ensureRouteDistances(){
 let key=course.map(o=>o.done?'1':'0').join('')+(state.finished?'F':'H');if(key===routeKey&&routeDistances)return routeDistances;
 routeKey=key;if(!routeGraph)routeGraph=buildRouteGraph();
 let dist=new Float64Array(routeGraph.length);dist.fill(Infinity);let heap=[];
 function push(v,d){let i=heap.length;heap.push([v,d]);while(i>0){let j=(i-1)>>1;if(heap[j][1]<=d)break;heap[i]=heap[j];i=j}heap[i]=[v,d]}
 function pop(){let first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++;if(heap[j][1]>=last[1])break;heap[i]=heap[j];i=j}heap[i]=last}return first}
 for(let o of course){if(o.done)continue;let path=paths[o.pathId],best=0,d=Infinity;for(let i=0;i<path.pts.length;i++){let p=path.pts[i],q=Math.hypot(p[0]-o.x,p[1]-o.z);if(q<d){best=i;d=q}}for(let dir of [-1,1]){let v=routeId(path,best,dir);dist[v]=0;push(v,0)}}
 if(course.every(o=>o.done)&&!state.finished){let p=paths[FINISH.pathId],best=p.pts.length-1;for(let dir of [-1,1]){let v=routeId(p,best,dir);dist[v]=0;push(v,0)}}
 while(heap.length){let [v,d]=pop();if(d!==dist[v])continue;for(let [u,cost] of routeGraph[v]){let nd=d+cost;if(nd<dist[u]){dist[u]=nd;push(u,nd)}}}
 routeDistances=dist;return dist;
}
// The gold route uses the very same directed trail graph as the riding guide.
// Sign positions are fixed to trail sample nodes, not the camera.
let routeOut=null,routeNodes=null,shownRoute=[],routeSigns=[],nextRouteTarget=null,routeVisualAt=-Infinity;
function createRouteVisualGraph(){
 if(routeOut)return;
 ensureRouteDistances();
 routeOut=Array.from({length:routeGraph.length},()=>[]);
 routeNodes=Array(routeGraph.length);
 routeGraph.forEach((edges,to)=>edges.forEach(([from,cost])=>routeOut[from].push([to,cost])));
 for(let p of paths)for(let i=0;i<p.pts.length;i++)for(let d of [1,-1]){
   const id=routeId(p,i,d),[x,z]=p.pts[i];
   routeNodes[id]={id,path:p,i,d,x,z}
 }
}
let routeMeters=0;
function refreshRouteVisual(force=false){
 if(!force&&natureClock-routeVisualAt<.35)return;
 routeVisualAt=natureClock;
 if(freeRide||!state.started||state.finished){shownRoute=[];routeSigns=[];nextRouteTarget=null;return}
 const p=(trailChoice&&closestOnPath(trailChoice,state.x,state.z))||nearestTrail(state.x,state.z,true,state.heading);
 if(!p||p.d>11){shownRoute=[];routeSigns=[];nextRouteTarget=null;return}
 const dist=ensureRouteDistances();createRouteVisualGraph();
 let dir=trailChoice===p.seg.path?trailDir:(p.seg.tx*sin(state.heading)+p.seg.tz*cos(state.heading)>=0?1:-1);
 let start=routeId(p.seg.path,dir===1?p.seg.i+1:p.seg.i,dir);
 if(!Number.isFinite(dist[start])){nextRouteTarget=null;shownRoute=[];routeSigns=[];return}
 const out=[{x:state.x,z:state.z,path:p.seg.path,i:-1,d:dir}],visited=new Set();
 let v=start,meters=0;
 for(let n=0;n<1500&&!visited.has(v);n++){
   visited.add(v);const q=routeNodes[v],prev=out[out.length-1];meters+=Math.hypot(q.x-prev.x,q.z-prev.z);out.push(q);
   if(dist[v]<.001)break;
   let best=null,rank=Infinity;
   for(let [to,cost] of routeOut[v]){let value=cost+dist[to];if(value<rank&&dist[to]<dist[v]-.001){best=to;rank=value}}
   if(best===null)break;v=best;
 }
 const end=out[out.length-1];
 nextRouteTarget=course.find(o=>!o.done&&Math.hypot(end.x-o.x,end.z-o.z)<3)||null;
 routeMeters=meters;const home=course.every(o=>o.done);shownRoute=out;routeSigns=[];
 let accumulated=0,lastSign=-9;
 for(let i=1;i<out.length-1;i++){
   const prev=out[i-1],q=out[i],next=out[i+1];let d=Math.hypot(q.x-prev.x,q.z-prev.z);accumulated+=d;
   if(accumulated>94)break;
   let branch=q.path!==next.path||(trailGrid.get(cellKey(q.x,q.z))||[]).some(seg=>seg.path!==q.path&&projection(seg,q.x,q.z).d<1.6);
   const nearGoal=Math.hypot(q.x-end.x,q.z-end.z)<8;
   if(accumulated<1||nearGoal||(!branch&&(q.i%16!==0||accumulated-lastSign<18))||accumulated-lastSign<4)continue;
   lastSign=accumulated;
   let ahead=out[Math.min(out.length-1,i+5)],back=out[Math.max(0,i-3)];
   const incoming=Math.atan2(q.x-back.x,q.z-back.z),outgoing=Math.atan2(ahead.x-q.x,ahead.z-q.z),delta=headingDiff(outgoing,incoming);
   const arrow=delta>.34?'←':delta<-.34?'→':'↑',side=-1;
   let x=q.x+cos(incoming)*side*(q.path.w/2+.63),z=q.z-sin(incoming)*side*(q.path.w/2+.63);
   if(nearPath(x,z,-.2)){x=q.x-cos(incoming)*side*(q.path.w/2+.72);z=q.z+sin(incoming)*side*(q.path.w/2+.72)}
   routeSigns.push({h:incoming,x,z,arrow,title:home?'Stallet':nextRouteTarget?'Hinder '+nextRouteTarget.id:'Ridstig',branch});
 }
 // Mark the approach to the destination even when the last part is short.
 if(out.length>6&&meters<60&&!routeSigns.some(s=>Math.hypot(s.x-end.x,s.z-end.z)<15)){let q=out[Math.max(1,out.length-4)],prev=out[Math.max(0,out.length-7)],h=Math.atan2(q.x-prev.x,q.z-prev.z);
  routeSigns.push({h,x:q.x-cos(h)*(q.path.w/2+.73),z:q.z+sin(h)*(q.path.w/2+.73),arrow:'↑',title:home?'Mål · stallet':nextRouteTarget?'Hinder '+nextRouteTarget.id:'Ridstig',branch:false})
 }
}
function renderJanneUI(eye,target){
 const tag=$('#janneTag'),panel=$('#janneGreeting'),near=state.started&&Math.hypot(state.x-JANNE.x,state.z-JANNE.z)<20;
 const finishOpen=!$('#finished').classList.contains('hidden'),pauseOpen=!$('#paused').classList.contains('hidden');
 $('#talkHere').classList.toggle('hidden',!state.started||Math.hypot(state.x-JANNE.x,state.z-JANNE.z)>40||state.dismounted||state.gait>0||state.speed>.4||!!jumpPlan||state.air>.05||finishOpen||pauseOpen);
 panel.classList.toggle('hidden',!near||!welcomed||state.dismounted||state.gait>0||state.speed>.45||finishOpen||pauseOpen);
 if(!panel.classList.contains('hidden')){
   const label=janneFocus?'Till hästen':'Titta på Janne';
   if($('#janneLook').textContent!==label)$('#janneLook').textContent=label;
 }
 if(!near||finishOpen||pauseOpen||mapOpen||!panel.classList.contains('hidden')){tag.classList.add('hidden');return}
 const forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
 const W=canvas.clientWidth,H=canvas.clientHeight,F=H/(2*Math.tan((W<H?70:60)*PI/360));
 const v=sub([JANNE.x,height(JANNE.x,JANNE.z)+2.02,JANNE.z],eye),d=dot(v,forward);
 if(d<1.1){tag.classList.add('hidden');return}
 const x=W/2+dot(v,right)*F/d,y=H/2-dot(v,up)*F/d;
 if(x<22||x>W-22||y<62||y>H-85){tag.classList.add('hidden');return}
 tag.classList.remove('hidden');tag.style.left=x+'px';tag.style.top=y+'px';
}
function routingActive(steer){return !freeRide&&Math.abs(steer)<.32&&natureClock>=manualRouteUntil&&!state.finished}
function routePotential(p){let dis=ensureRouteDistances(),i=p.dir===1?(p.t<.001?p.i:p.i+1):(p.t>.999?p.i+1:p.i);i=clamp(i,0,p.path.pts.length-1);return dis[routeId(p.path,i,p.dir)]+Math.abs(p.s-p.path.lengths[i])}
function trailConnection(point,steer){
 let best=null,rank=Infinity,wanted=Math.atan2(point.tx,point.tz)+steer*1.12,route=routingActive(steer);
 for(let seg of trailGrid.get(cellKey(point.x,point.z))||[]){if(seg.path===point.path)continue;let p=projection(seg,point.x,point.z);if(p.d>1.8)continue;
  for(let dir of [-1,1]){let heading=Math.atan2(seg.tx*dir,seg.tz*dir),angle=Math.abs(headingDiff(heading,wanted));if(angle>2.65)continue;let s=projectS(p),remaining=dir===1?seg.path.len-s:s;if(remaining<2.8)continue;let q=pathPoint(seg.path,s,dir),r=p.d*2+angle*2.7;
   if(route){let cost=routePotential(q);r+=Number.isFinite(cost)?cost:5000}
   if(r<rank){rank=r;best=q}
  }
 }
 return best;
}
function advanceTrail(point,distance,steer){let p=point,left=distance;
 for(let i=0;i<6;i++){let rest=p.dir===1?p.path.len-p.s:p.s;if(left<=rest+.0001)return {...pathPoint(p.path,p.s+p.dir*left,p.dir),ended:false};let end=pathPoint(p.path,p.dir===1?p.path.len:0,p.dir);left=Math.max(0,left-rest);let link=trailConnection(end,steer);
 // A real endpoint never sends Maggie into trees: if an unusual connector
 // is unavailable, turn around on the same visible track.
 if(!link)return {...pathPoint(p.path,end.s,-p.dir),ended:false,turnaround:true};
 p=link;}
 return {...p,ended:true};
}
function autoBranch(current,steer){
 if(!routingActive(steer)||natureClock-trailSwitchAt<.8)return null;
 // Do not turn away from a nearby obstacle that Maggie is approaching.
 let hurdle=aheadObstacle(9,false);if(hurdle)return null;
 let p=current.path,rest=current.dir===1?p.len-current.s:current.s;if(rest<1.6)return null;
 let probe=Math.min(5.5,rest),stay=pathPoint(p,current.s+current.dir*probe,current.dir),rank=probe+routePotential(stay)-.70,best=null,heading=Math.atan2(current.tx,current.tz);
 for(let seg of trailGrid.get(cellKey(current.x,current.z))||[]){if(seg.path===p)continue;let q=projection(seg,current.x,current.z);if(q.d>1.45)continue;for(let dir of [-1,1]){let pos=projectS(q);if((dir===1?seg.path.len-pos:pos)<2.6)continue;let point=pathPoint(seg.path,pos,dir),angle=Math.abs(headingDiff(Math.atan2(point.tx,point.tz),heading));if(angle<.20||angle>2.55)continue;let r=routePotential(point)+q.d*1.8+angle*1.1+1.1;if(r<rank){rank=r;best=point}}}
 return best;
}
function guidedPlan(dt,steer){
 if(!guideOn){trailChoice=null;return null}
 if(freeRide&&excursionGoal){
   if(!state.gait&&state.speed<.05)return null;
   return outingRoute.follow(dt,steer);
 }
 if(Math.abs(steer)>.32)manualRouteUntil=natureClock+1.6;
 if(state.gait===0){if(Math.abs(steer)>.10){state.speed=0;trailChoice=null;return null}if(state.speed<.05)return null}
 let p=trailChoice&&closestOnPath(trailChoice,state.x,state.z);
 if(!p||p.d>5){p=nearestTrail(state.x,state.z,false,state.heading);if(!p||p.d>6){trailChoice=null;return null}trailChoice=p.seg.path;trailDir=p.seg.tx*sin(state.heading)+p.seg.tz*cos(state.heading)>=0?1:-1}
 let current=pathPoint(trailChoice,projectS(p),trailDir);
 // Steering before a junction selects a branch; on an ordinary curve it
 // adjusts position within the width of the trail, not into the trees.
 if(Math.abs(steer)>.32&&natureClock-trailSwitchAt>.9){
  let wanted=state.heading+steer*1.10,base=Math.abs(headingDiff(Math.atan2(current.tx,current.tz),wanted)),best=null,bestRank=Infinity;
  for(let seg of trailGrid.get(cellKey(state.x,state.z))||[]){if(seg.path===trailChoice)continue;let q=projection(seg,state.x,state.z);if(q.d>1.5)continue;for(let dir of [-1,1]){let h=Math.atan2(seg.tx*dir,seg.tz*dir),angle=Math.abs(headingDiff(h,wanted)),difference=Math.abs(headingDiff(h,Math.atan2(current.tx,current.tz)));if(angle+.28>base||difference<.36||difference>2.5)continue;let pos=projectS(q);if((dir===1?seg.path.len-pos:pos)<2.6)continue;let rank=q.d+angle*1.8;if(rank<bestRank){bestRank=rank;best=pathPoint(seg.path,pos,dir)}}}
  if(best){current=best;trailChoice=best.path;trailDir=best.dir;trailSwitchAt=natureClock}
 }else{let best=autoBranch(current,steer);if(best){current=best;trailChoice=best.path;trailDir=best.dir;trailSwitchAt=natureClock}}
 let look=clamp(state.speed*.45+1.9,2,5.6),ahead=advanceTrail(current,look,steer);
 let tangent=Math.atan2(current.tx,current.tz),aheadTangent=Math.atan2(ahead.tx,ahead.tz),signedCurve=headingDiff(aheadTangent,tangent),curve=Math.abs(signedCurve);
 let dx=ahead.x-state.x,dz=ahead.z-state.z,wanted=Math.hypot(dx,dz)>.28?Math.atan2(dx,dz):tangent,delta=headingDiff(wanted,state.heading);
 // Tight turns are negotiated more slowly, but the selected gait is retained.
 let cap=curve>.13?Math.max(2.4,8.5/(1+curve*2.8)):8.5;
 if(Math.abs(delta)>1.05)cap=Math.min(cap,1.3);
 let speed=Math.min(state.speed,cap),next=advanceTrail(current,speed*dt,steer);
 let side=(state.x-current.x)*current.tz-(state.z-current.z)*current.tx;
 let goal=steer*.38,nextSide=mix(side,goal,1-Math.exp(-dt*3.8));
 let turn=clamp(delta*1.9+signedCurve*1.8+steer*.13,-1,1);
 // Smoothly anticipate changes of tangent. Controlled flex begins before the
 // curve and relaxes gradually after it, rather than snapping to each segment.
 let yaw=clamp(delta*(1-Math.exp(-dt*5.2)),-2.8*dt,2.8*dt);
 return {x:next.x+next.tz*nextSide,z:next.z-next.tx*nextSide,heading:state.heading+yaw,turn,speed,path:next.path,dir:next.dir,ended:next.ended,current,next};
}
const animalNames={deer:'Rådjur',moose:'Älg',boar:'Vildsvin',fox:'Räv',hare:'Hare'};
function refreshNatureCue(){
 const el=$('#natureCue');let found=null,best=34;
 for(const p of nearbyWildlife()){
  const dx=p.x-state.x,dz=p.z-state.z,d=Math.hypot(dx,dz),angle=headingDiff(Math.atan2(dx,dz),state.heading);
  if(d<best&&Math.abs(angle)<1.50){found={p,angle};best=d}
 }
 el.classList.toggle('hidden',!found||state.dismounted);
 if(found){const direction=found.angle>.32?'till vänster':found.angle<-.32?'till höger':'framför dig';const label=animalNames[found.p.a.type]+' '+direction;if(el.textContent!==label)el.textContent=label}
}
function refreshTrailUI(){let p=nearestTrail(state.x,state.z);let lost=!p||p.d>p.seg.path.w/2+2.7;$('#findTrail').classList.toggle('hidden',!guideOn||!lost||!!(freeRide&&excursionGoal));$('#trailToggle').textContent=guideOn?'Stighjälp på':'Stighjälp av';$('#trailToggle').setAttribute('aria-pressed',String(guideOn));$('#trailTogglePause').textContent=guideOn?'Stighjälp på':'Stighjälp av';$('#trailTogglePause').setAttribute('aria-pressed',String(guideOn))}
function findTrail(){routeVisualAt=-Infinity;let p=nearestTrail(state.x,state.z,true,state.heading);if(!p)return;if(fenceCrossing(state.x,state.z,p.x,p.z)){showHint('Rid genom en öppning innan du väljer stigen',3200);return false}state.x=p.x;state.z=p.z;state.speed=0;state.air=0;state.bend=0;state.roll=0;state.turnRate=0;jumpTime=-1;pendingJump=null;jumpRun=null;jumpPlan=null;let t=p.seg.tx*sin(state.heading)+p.seg.tz*cos(state.heading)>=0?1:-1;state.heading=Math.atan2(p.seg.tx*t,p.seg.tz*t);camX=null;trailChoice=p.seg.path;trailDir=t;trailSwitchAt=-Infinity;selectGait(0);refreshTrailUI();showHint('Tillbaka på stigen')}
// Build pressure gradually, but let go promptly. Integrate the rate over
// the whole step so short corrections feel the same at different frame rates.
function steerHorse(input,dt){
 const limit=mix(.96,.57,clamp(state.speed/gaitSpeed[3],0,1));
 const target=input*limit*(state.air>.15?.37:1);
 let rate=state.turnRate;
 // On reversal, unwind the old turn first. Split at zero even if it
 // falls between frames, then ease into the new direction as usual.
 if(rate*target<0){
   const stop=Math.log1p(Math.abs(rate/target))/10;
   const brake=Math.min(dt,stop);
   const change=(target-rate)*(1-Math.exp(-brake*10));
   state.heading+=target*brake-change/10;
   rate=brake===stop?0:rate+change;
   dt-=brake;
 }
 const easing=Math.abs(target)<Math.abs(rate)?17:3.2;
 const change=(target-rate)*(1-Math.exp(-dt*easing));
 state.heading+=target*dt-change/easing;
 state.turnRate=rate+change;
 if(!target&&Math.abs(state.turnRate)<.0001)state.turnRate=0;
}
function update(dt){
 if(!state.started||state.paused||mapOpen)return;
 if(stable.leading){leadStep(dt);return}
 if(!freeRide&&!state.finished&&(state.speed>.1||jumpPlan))elapsed+=dt;
 natureClock+=dt;state.pivot+=dt*Math.abs(state.turnRate)*clamp(1-state.speed/1.5,0,1);updateEncounters(dt);discover();
 if(jumpPlan){state.bend=mix(state.bend,0,1-Math.exp(-dt*12));state.roll=mix(state.roll,0,1-Math.exp(-dt*12));state.turnRate=0;stepTargetJump(dt);}
 else{
 let left=held.ArrowLeft||held.KeyA,right=held.ArrowRight||held.KeyD;
 let turn=clamp((left?1:0)-(right?1:0)-joyX,-1,1);
 if(Math.abs(turn)>.6&&pendingJump){pendingJump=null;timingId=null}
 const gradeFactor=1-clamp(incline(state.x,state.z,state.heading,3)*.65,-.07,.15);
 const paceResponse=state.gait===0?10:guideOn?2.7:3.5;
 state.speed=mix(state.speed,gaitSpeed[state.gait]*gradeFactor,1-Math.exp(-dt*paceResponse));state.speed=yieldForEncounters(state.speed);
 let plan=guidedPlan(dt,turn);
 if(plan){turn=plan.turn;state.speed=plan.speed;}
 let targetBend=clamp(turn,-1,1),lean=targetBend*(.028+.095*clamp(state.speed/8.5,0,1));
 if(jumpTime>=0){targetBend*=.28;lean*=.3}
 state.bend=mix(state.bend,targetBend,1-Math.exp(-dt*4.8));
 state.roll=mix(state.roll,lean,1-Math.exp(-dt*4.4));
 if(plan){state.heading=plan.heading;state.turnRate=0}else steerHorse(targetBend,dt);
 // As soon as the horse reaches the obstacle's safe takeoff line, either honour
 // the queued command or quietly halt. No ground-level clipping through logs.
 const next=aheadObstacle(20,true);
 if(pendingJump&&(!next||next.o!==pendingJump)){pendingJump=null;timingId=null}
 if(!freeRide&&ridePrefs.auto&&next&&next.distance<=10&&state.gait&&jumpTime<0&&!pendingJump)jump(true);
 if(!jumpPlan&&next&&(guideOn||pendingJump||Math.abs(lateral(next.o,state.x,state.z))<next.o.width)&&Math.abs(longitudinal(next.o,state.x,state.z))<=next.o.depth+HORSE_CLEARANCE+.25&&jumpTime<0){
   if(pendingJump===next.o){
     beginTargetJump(next.o);
     if(jumpPlan)stepTargetJump(dt);
   }
   else if(state.gait>0&&state.speed>.15){state.speed=0;selectGait(0);showHint(freeRide?'Styr runt eller välj Hoppa':horseName()+' väntar vid '+next.o.definite+'. Tryck på Hoppa.',4000);updateCourseHUD()}
 }
 if(!jumpPlan&&state.speed>.035){
   let nx=plan?plan.x:state.x+sin(state.heading)*state.speed*dt,nz=plan?plan.z:state.z+cos(state.heading)*state.speed*dt;
   let dx=nx-state.x,dz=nz-state.z;
   let blocked=encounterBlocked(nx,nz);
   if(blocked){state.speed=0;if(natureClock-lastEncounterHint>2.8){lastEncounterHint=natureClock;showHint(horseName()+' lämnar plats åt '+blocked.label+' – vänta eller styr förbi',3000)}}
   else if(fenceCrossing(state.x,state.z,nx,nz)){state.speed=0;selectGait(0);showHint('Staket — rid till en grindöppning',3200)}
   else if(allowedMove(state.x,state.z,nx,nz)){state.x=nx;state.z=nz;state.distance+=Math.hypot(dx,dz);if(plan){if(trailChoice!==plan.path){trailSwitchAt=natureClock;routeVisualAt=-Infinity;}trailChoice=plan.path;trailDir=plan.dir;if(plan.ended){state.speed=0;selectGait(0);showHint('Stigen tar slut här — vänd eller stäng av stighjälpen',3500)}}}
   else if(plan){state.speed=0;selectGait(0);showHint(horseName()+' stannar — välj en annan väg',2500)}
   else if(allowedMove(state.x,state.z,nx,state.z)&&!encounterBlocked(nx,state.z)){state.x=nx}else if(allowedMove(state.x,state.z,state.x,nz)&&!encounterBlocked(state.x,nz)){state.z=nz}else{state.speed*=.3}
   advanceStride(dt)
 }
 // Free jumps are for fun away from the obstacles; natural hurdles use the
 // distance-based jump above so their whole width is cleared before a landing.
 if(!jumpPlan&&jumpTime>=0){jumpTime+=dt;state.air=Math.max(0,sin(Math.min(1,jumpTime/1.12)*PI)*1.02);if(jumpTime>=1.12){jumpTime=-1;state.air=0;jumpRun=null;praiseJump();saveRide();notice('Bra!')}}
 }
 greetAtFarm();finishRide();updateStableButton();
 let place=inArena(state.x,state.z)?'Ridbanan':Math.hypot(state.x-FINISH.x,state.z-FINISH.z)<5?'Vid stallet':Math.hypot(state.x,state.z)<48?'Vid gården':clearcut(state.x,state.z)?'Hygget':pasture(state.x,state.z)?'Öppna hagar':state.x>0?'Skogen västerut':'Skogen österut';$('#place').textContent=horseName()+' · '+place;$('#speed').textContent=Math.round(state.speed*3.6)+' km/h';if(state.speed>.5&&state.air<.06)hoofSound();
 weather(dt);if(natureClock>=hudAt){hudAt=natureClock+.1;updateCourseHUD();refreshTrailUI();refreshNatureCue()}
}
// Wait through brief stalls and require a longer stable period to raise detail.
let renderLevel=0,sampleTime=0,sampleFrames=0,stableWindows=0;
function adaptResolution(dt,resting){
 if(software||resting||photoMode||dt<=0){
   sampleFrames=sampleTime=stableWindows=0;return;
 }
 sampleTime+=dt;sampleFrames++;
 if(sampleTime<2)return;
 const rate=sampleFrames/sampleTime;
 sampleTime=sampleFrames=0;
 if(rate<26)renderLevel=Math.min(2,renderLevel+1);
 stableWindows=rate>29?stableWindows+1:0;
 if(stableWindows>=6){renderLevel=Math.max(0,renderLevel-1);stableWindows=0}
}
function resize(){let ratio=(photoMode?1:1-.12*renderLevel)*Math.min(devicePixelRatio||1,mobile?1.55:software?1.1:1.6,mobile?Math.sqrt(960000/Math.max(1,canvas.clientWidth*canvas.clientHeight)):2),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}}
const mc=$('#map').getContext('2d'),mapScale=.269,mapxy=(x,z)=>[120-x*mapScale,120-z*mapScale];
function mapPoly(pts,color){mc.fillStyle=color;mc.beginPath();pts.forEach((v,i)=>{let q=mapxy(...v);if(i)mc.lineTo(...q);else mc.moveTo(...q)});mc.closePath();mc.fill()}
let mapCache=null;
mc.canvas.width=mc.canvas.height=480;mc.scale(2,2);
function drawMap(){
 if(mapCache){mc.drawImage(mapCache,0,0,240,240)}else{
 mc.fillStyle='#566b40';mc.fillRect(0,0,240,240);
 for(let p of fieldPolygons)mapPoly(p,'#9aa76f');for(let p of clearingPolygons)mapPoly(p,'#a59568');
 mc.fillStyle='#344d32';for(let p of forests){let q=mapxy(p[0],p[1]);mc.beginPath();mc.arc(...q,1.1,0,TAU);mc.fill()}
 reliefMap();mc.lineCap='round';mc.lineJoin='round';
 for(let p of paths){mc.strokeStyle=p.road?'#e7d8b8':p.mapped?'#f0ce84':'#b0a384';mc.lineWidth=p.road?2.75:p.mapped?2.4:1.55;mc.beginPath();p.pts.forEach((v,i)=>{let q=mapxy(...v);if(!i)mc.moveTo(...q);else mc.lineTo(...q)});mc.stroke()}
 mapCache=document.createElement('canvas');mapCache.width=mapCache.height=480;mapCache.getContext('2d').drawImage(mc.canvas,0,0);
 }
 if(shownRoute.length>1){mc.beginPath();shownRoute.forEach((v,i)=>{const q=mapxy(v.x,v.z);i?mc.lineTo(...q):mc.moveTo(...q)});mc.strokeStyle='#4a452d';mc.lineWidth=4.5;mc.stroke();mc.strokeStyle='#ffe18a';mc.lineWidth=2.7;mc.stroke()}
 for(let w of waterways){mc.strokeStyle='#71a6ac';mc.lineWidth=1.5;mc.beginPath();w.pts.forEach((p,i)=>{let q=mapxy(p.x,p.z);if(i)mc.lineTo(...q);else mc.moveTo(...q)});mc.stroke()}for(let p of ponds){let q=mapxy(p.x,p.z);mc.fillStyle='#78a9ad';mc.beginPath();mc.ellipse(...q,p.rx*mapScale,p.rz*mapScale,0,0,TAU);mc.fill()}
 let h=mapxy(ARENA.x,ARENA.z);mc.fillStyle='#d5bc8b';mc.beginPath();mc.ellipse(...h,ARENA.rx*mapScale,ARENA.rz*mapScale,0,0,TAU);mc.fill();
 for(let b of buildings){let q=mapxy(b.x,b.z);mc.save();mc.translate(...q);mc.rotate(b.angle||0);mc.fillStyle=b.kind==='red'?'#9b5143':b.kind==='home'?'#514c44':'#999c90';mc.fillRect(-b.w*mapScale/2,-b.d*mapScale/2,b.w*mapScale,b.d*mapScale);mc.restore()}
 if(!freeRide)for(let o of course){let q=mapxy(o.x,o.z);mc.beginPath();mc.arc(...q,4.6,0,TAU);mc.fillStyle=o.done?'#a2d59b':'#f1cb73';mc.strokeStyle='#263a29';mc.lineWidth=1.2;mc.fill();mc.stroke();if(!o.done&&mapOpen){mc.textAlign='center';mc.font='bold 6px Arial';mc.fillStyle='#17281b';mc.fillText(o.id,...[q[0],q[1]+2])}if(o.done){mc.strokeStyle='#233f28';mc.beginPath();mc.moveTo(q[0]-1.7,q[1]-.3);mc.lineTo(q[0]-.2,q[1]+1.5);mc.lineTo(q[0]+2,q[1]-1.7);mc.stroke()}}
 mc.font='bold 11px system-ui';mc.fillStyle='#fff0c8';mc.textAlign='center';if(!freeRide)mc.fillText('Gården',132,134);
 let goal=mapxy(FINISH.x,FINISH.z);mc.save();mc.fillStyle='#f6e1ab';mc.strokeStyle='#25382a';mc.lineWidth=1.5;mc.beginPath();mc.arc(...goal,5.7,0,TAU);mc.fill();mc.stroke();mc.fillStyle='#25382a';if(freeRide){mc.translate(...goal);mc.beginPath();mc.moveTo(-4,-.5);mc.lineTo(0,-4);mc.lineTo(4,-.5);mc.lineTo(3,-.5);mc.lineTo(3,3);mc.lineTo(1,3);mc.lineTo(1,0);mc.lineTo(-1,0);mc.lineTo(-1,3);mc.lineTo(-3,3);mc.lineTo(-3,-.5);mc.fill();mc.translate(-goal[0],-goal[1]);}else{mc.fillRect(goal[0]-2,goal[1]-3,1,6);for(let i=0;i<2;i++)for(let j=0;j<2;j++)if((i+j)%2===0)mc.fillRect(goal[0]-1+2*i,goal[1]-3+2*j,2,2);}mc.font='bold 10px system-ui';mc.textAlign='left';mc.strokeStyle='#25382a';mc.lineWidth=3;const label=freeRide?'Stallet':'Mål';if(mapOpen||!freeRide){mc.strokeText(label,goal[0]+8,goal[1]+3);mc.fillStyle='#f8efd5';mc.fillText(label,goal[0]+8,goal[1]+3)}mc.restore();
 mc.font='bold 10px system-ui';mc.fillStyle='#dbe3c2';mc.fillText('Granskog',48,104);mc.fillText('Hagar',110,181);mc.fillText('Skog',200,75);
 if(freeRide)outingRoute.paint();if(freeRide||!guideOn||mapOpen)mapPlaces();let p=mapxy(state.x,state.z);mc.save();mc.translate(...p);mc.rotate(-state.heading);mc.fillStyle='#fff4c8';mc.strokeStyle='#152a21';mc.lineWidth=2;mc.beginPath();mc.moveTo(0,-8);mc.lineTo(5,5);mc.lineTo(0,2.5);mc.lineTo(-5,5);mc.closePath();mc.stroke();mc.fill();mc.restore();
 mc.fillStyle='#f0ead3';mc.font='bold 10px system-ui';mc.fillText('N',222,14);mc.beginPath();mc.moveTo(222,20);mc.lineTo(222,31);mc.strokeStyle='#e3dfbf';mc.stroke();
}
// Painter depth uses the full 3D face, including its height above the ground.
function faceDepth(points,view){return points.reduce((sum,p)=>sum+view(p)[2],0)/points.length}
function softRender(eye,target){
 const W=canvas.width,H=canvas.height,forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
 const F=H/(2*Math.tan((canvas.clientWidth<canvas.clientHeight?70:60)*PI/360));
 const view=p=>{let v=sub(p,eye);return [dot(v,right),dot(v,up),dot(v,forward)]};
 const project=p=>[W/2+p[0]*F/p[2],H/2-p[1]*F/p[2]];
 const horizon=H/2+F*forward[1]/Math.max(.4,Math.hypot(forward[0],forward[2]));
 ctx.drawImage(skyCanvas,0,0,W,H);
 const css=c=>'rgb('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+')';
 let gr=ctx.createLinearGradient(0,clamp(horizon,0,H-1),0,H);for(let [stop,c] of [[0,[.60,.65,.47]],[.4,[.45,.56,.30]],[1,[.32,.43,.22]]])gr.addColorStop(stop,css(c.map((v,i)=>v*atmosphere.light[i])));ctx.fillStyle=gr;ctx.fillRect(0,Math.max(0,horizon),W,H);
 const lamplight=yardPower();
 function yardTone(points,color,d){
  if(color[0]>=4){
   const glass=color[0]>4.5;
   return blend3(fog(glass?[.9,.81,.56]:[.22,.29,.31],d),glass?[1,.92,.59]:[1,.68,.33],color[1]*lamplight*(1-clamp(d/175,0,1)));
  }
  const tone=fog(color,d);
  if(lamplight<.01||d>75||points.length<3)return tone;
  const [x,y,z]=mul(add(points[0],points[2]),.5);
  let best=-1,level=0;
  for(let i=0;i<yardLights.length;i++){
   const [a,b,c]=yardLights[i];
   const r=(x-a)**2+((y-b)*.62)**2+(z-c)**2;
   const gain=i===0?.73*Math.exp(-r*.125):.28*Math.exp(-r*.38);
   if(gain>level){level=gain;best=i}
  }
  if(level<.009)return tone;
  const source=view(yardLights[best]);
  if(source[2]<1)return tone;
  const [u,v]=project(source);
  const grad=ctx.createRadialGradient(u,v,0,u,v,(best===0?5.8:3.2)*F/source[2]);
  for(let t of [0,.24,.55,1]){
   const gain=lamplight*(best===0?.8:.32)*(1-smoothUnit(t));
   grad.addColorStop(t,css(tone.map((ch,i)=>mix(ch,(color[i]+.37)*[1,.51,.17][i],gain))));
  }
  return grad;
 }
 function fog(c,d){let t=clamp(d/365+smoothUnit((d-12)/100)*(.39*atmosphere.mist+.27*rainAmount),0,.87);return c.map((v,i)=>mix(v*atmosphere.light[i],atmosphere.fog[i],t))}
 function polygon(points,c,seal=false){let arr=points.map(view), clipped=[];for(let i=0;i<arr.length;i++){let a=arr[i],b=arr[(i+1)%arr.length];if(a[2]>.18)clipped.push(a);if((a[2]>.18)!==(b[2]>.18)){let t=(.18-a[2])/(b[2]-a[2]);clipped.push(a.map((x,j)=>mix(x,b[j],t)))}}if(clipped.length<3)return;let pp=clipped.map(project);if(pp.every(p=>p[0]<0)||pp.every(p=>p[0]>W)||pp.every(p=>p[1]<0)||pp.every(p=>p[1]>H))return;ctx.beginPath();pp.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();ctx.fillStyle=Array.isArray(c)?css(c):c;ctx.fill();if(seal){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=1.25;ctx.stroke()}}
 // Continue the sampled terrain behind the near grid. The last row
 // reaches past the tree cull distance, including uphill views.
 const span=Math.hypot(forward[0],forward[2])||1;
 const farGround=(d,k)=>{
  const offset=d*k*(W*.55/F+.12);
  const x=eye[0]+forward[0]*d/span+right[0]*offset,z=eye[2]+forward[2]*d/span+right[2]*offset;
  return [x,beyondFarm(x,z),z];
 };
 let back=null;
 for(const d of [380,305,245,196,157,126,101,81,65]){
  const row=Array.from({length:37},(_,j)=>farGround(d,j/18-1));
  if(back){
   for(let j=0;j<36;j++){
    const [x,,z]=row[j];
    polygon([back[j],back[j+1],row[j+1],row[j]],fog(col([.32,.48,.28],groundLight(x,z)),d),true);
   }
  }
  back=row;
 }
 // Painter's algorithm for the nearby hills in the Canvas fallback.
 const patches=[];
 for(let a=Math.floor(eye[0]/4)*4-88;a<eye[0]+88;a+=4)
 for(let b=Math.floor(eye[2]/4)*4-88;b<eye[2]+88;b+=4){
   const v=view(ground(a+2,b+2));
   if(v[2]<-3||Math.abs(v[0])>v[2]*W/F*.64+7)continue;
   patches.push({a,b,d:v[2]});
 }
 patches.sort((a,b)=>b.d-a.d);
 for(let {a,b,d} of patches){
   const step=Math.abs(a+2-places[5][0])<32&&Math.abs(b+2-places[5][1])<32&&d<26?1:4;
   for(let x=a;x<a+4;x+=step)for(let z=b;z<b+4;z+=step){
    const u=x+step*.5,v=z+step*.5;
    const c=col(moorPaint(u,v,[.39,.53,.26]),groundLight(u,v));
    polygon([ground(x,z),ground(x,z+step),ground(x+step,z+step),ground(x+step,z)],fog(c,d),true);
   }
 }
 // Every track is projected against the terrain rather than a flat background.
 let lines=[];for(let face of [...surfaceFaces,...trailFaces,...waterFaces]){let [x,z]=face.centre,v=view([x,height(x,z),z]);if(v[2]>-8&&v[2]<350&&Math.abs(v[0])<Math.max(10,v[2]*W/F*.67+12))lines.push({p:face.points,d:v[2],c:face.c,water:waterSet.has(face),material:face.material})}lines.sort((a,b)=>b.d-a.d);for(let l of lines)if(!l.water)polygon(l.p,yardTone(l.p,l.c,l.d),true);for(let l of lines)if(l.water){
  let tone=l.c;
  if(l.material){
   const shallow=l.material.reduce((sum,[u,v,k])=>sum+(k>1.75?Math.hypot(u,v):u),0)/4;
   const bed=blend3([.08,.32,.32],[.36,.41,.26],smoothUnit((shallow-.54)/.49));
   tone=blend3(bed,atmosphere.horizon,.13+.38*smoothUnit(l.d/22));
  }
  polygon(l.p,fog(tone,l.d),true);
 }
 // Reflect actual tree positions into the horizontal water plane. Clip in
 // view space first so riding across a pond never inverts its silhouette.
 for(const pool of ponds){
  if(Math.hypot(pool.x-eye[0],pool.z-eye[2])>54)continue;
  const level=pool.level+.11,outline=[];
  for(let i=0;i<32;i++){
   const a=i*TAU/32,r=1+.09*sin(a*3+1)+.06*cos(a*5);
   outline.push(view([pool.x+pool.rx*cos(a)*r,level,pool.z+pool.rz*sin(a)*r]));
  }
  const clipped=[];
  for(let i=0;i<32;i++){
   const a=outline[i],b=outline[(i+1)%32];
   if(a[2]>.25)clipped.push(a);
   if((a[2]>.25)!==(b[2]>.25)){
    const fraction=(.25-a[2])/(b[2]-a[2]);
    clipped.push(a.map((v,j)=>mix(v,b[j],fraction)));
   }
  }
  if(clipped.length<3)continue;
  ctx.save();ctx.beginPath();
  clipped.forEach((v,i)=>{const [x,y]=project(v);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});
  ctx.closePath();ctx.clip();
  ctx.fillStyle=css(atmosphere.horizon);ctx.globalAlpha=.16;ctx.fillRect(0,0,W,H);
  ctx.fillStyle=css(fog([.07,.23,.21],8));
  for(const [x,z,h,type] of forests){
   const d=Math.hypot(x-pool.x,z-pool.z);
   if(d>90)continue;
   const y=2*level-height(x,z);
   const a=view([x,y,z]),b=view([x,y-h,z]);
   if(a[2]<1||b[2]<1)continue;
   const [u,v]=project(a),[l,m]=project(b),r=h*F*(type?.26:.18)/b[2];
   if(u+r<0||u-r>W)continue;
   ctx.globalAlpha=.38*(1.-d/110);
   ctx.beginPath();ctx.moveTo(u-.07*r,v);ctx.lineTo(u-r,mix(v,m,.48));
   ctx.lineTo(l-r*.57,mix(v,m,type?.9:.7));ctx.lineTo(l,m);
   ctx.lineTo(l+r*.57,mix(v,m,type?.9:.7));ctx.lineTo(u+r,mix(v,m,.48));
   ctx.lineTo(u+.07*r,v);ctx.fill();
  }
  ctx.globalAlpha=.29;ctx.fillStyle=css(atmosphere.horizon);
  for(let j=0;j<110;j++){
   const t=natureClock*.7+j,x=skyHash(j)*W+sin(t)*4,y=H*(.31+.53*skyHash(j+78));
   ctx.fillRect(x,y,3+6*(1+sin(t)),1.2);
  }
  ctx.restore();
 }
 // Trees, buildings and logs share a depth-sorted natural landscape.
 const scenery=[];
 for(let [x1,z1,x2,z2] of fences){let n=Math.ceil(Math.hypot(x2-x1,z2-z1)/4);for(let i=0;i<n;i++){let t=i/n,t2=(i+1)/n,x=mix(x1,x2,t),z=mix(z1,z2,t),xx=mix(x1,x2,t2),zz=mix(z1,z2,t2),y=height(x,z),yy=height(xx,zz);if(view([x,y,z])[2]<.2)continue;const face=(points,c)=>scenery.push({d:faceDepth(points,view),buildingFace:[points,c]});face([[x-.07,y,z],[x+.07,y,z],[x+.07,y+1.2,z],[x-.07,y+1.2,z]],[.39,.31,.19]);for(let k of [.43,.91])face([[x,y+k,z],[xx,yy+k,zz],[xx,yy+k+.1,zz],[x,y+k+.1,z]],[.45,.36,.23])}}
 for(const reeds of reedBeds){
  const b=view(reeds.slice(0,3));
  if(b[2]>1&&b[2]<80&&Math.abs(b[0])<b[2]*W/F*.6+2)scenery.push({d:b[2],b,reeds});
 }
 for(const bush of thickets){
  const b=view([bush.x,bush.y,bush.z]);
  if(b[2]>2&&b[2]<125&&Math.abs(b[0])<b[2]*W/F*.6+3)scenery.push({d:b[2],b,bush});
 }
 for(let tree of forests){let [x,z,h,type]=tree,b=view([x,height(x,z),z]),visibility=treeVisibility(tree,eye);if(visibility&&b[2]>.4&&b[2]<330&&Math.abs(b[0])<b[2]*W/F*.68+h)scenery.push({d:b[2],tree,b,visibility})}
 for(let b of buildings){let d=view([b.x,height(b.x,b.z),b.z])[2];if(d>-8)for(let face of b.faces){
   const depth=face.paneGroup?Math.min(...face.paneGroup.map(p=>view(p)[2]))-.75:faceDepth(face[0],view);
   scenery.push({d:depth,buildingFace:face});
  }}
 for(let o of course){let d=view([o.x,height(o.x,o.z),o.z])[2];if(d>-6&&d<220)scenery.push({d,obstacle:o})}
 for(let a of nearbyWildlife()){let d=view([a.x,a.y,a.z])[2];if(d>.3&&d<105&&Math.abs(view([a.x,a.y,a.z])[0])<d*W/F*.65+3)scenery.push({d,animal:a})}
 for(let p of visitorPoses()){let d=view([p.x,p.y,p.z])[2];if(d>.3&&d<105)scenery.push({d,visitor:p})}
 let janneDepth=view([JANNE.x,height(JANNE.x,JANNE.z),JANNE.z])[2];if(janneDepth>.2&&janneDepth<65)scenery.push({d:janneDepth,janne:true});
 for(let f of scenicFaces){let v=view([f.centre[0],f.elevation,f.centre[1]]),d=v[2];if(d>0&&d<160&&Math.abs(v[0])<d*W/F*.7+4)scenery.push({d,scenic:f})}
 for(const landmark of softLandmarks){
   let d=view(ground(landmark.x,landmark.z))[2];
   if(d>0&&d<160)scenery.push({d,landmark});
 }
 for(let b of birdPoses()){let d=view([b.x,b.y,b.z])[2];if(d>1&&d<140&&Math.abs(view([b.x,b.y,b.z])[0])<d*W/F*.65+3)scenery.push({d,bird:b})}
 if(!state.dismounted){
   refreshRouteVisual();
   for(const s of routeSigns){
     const root=view(ground(s.x,s.z));
     if(root[2]>1&&root[2]<66)scenery.push({d:root[2],sign:s,root});
   }
 }
 meadow(eye,target,view,project);scenery.sort((a,b)=>b.d-a.d);
 function ellipse(x,y,rx,ry,c){if(rx<=0||ry<=0)return;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=c;ctx.fill()}
 for(let item of scenery){
 if(item.landmark){paintMesh(item.landmark.mesh);if(item.landmark.z===-348||item.landmark.z===-243||item.landmark.z===351){
    data=[];transform=p=>p;
    if(item.landmark.z===-348)drawMill();else outingDetails(item.landmark.z===351?7:5);
    transform=null;paintMesh(data)
  }continue}
 if(item.sign){
   const s=item.sign,[x,y]=project(item.root),scale=F/item.d;
   ctx.fillStyle='#704529';ctx.fillRect(x-.08*scale,y-2.12*scale,.16*scale,2.12*scale);
   ctx.drawImage(boardTexture(s),x-1.05*scale,y-1.96*scale,2.1*scale,.525*scale);
   continue;
 }
 if(item.reeds){
  const [x,y]=project(item.b),s=F/item.d,seed=item.reeds[3];
  for(let i=0;i<8;i++){
   const h=s*(.47+.63*skyHash(i+seed))*item.reeds[4],u=cos(i*2.39+seed);
   ctx.fillStyle=css(fog([.38,.49,.21],item.d));
   ctx.beginPath();ctx.moveTo(x+s*(u*.32-.049),y);ctx.lineTo(x+s*u*.54,y-h);ctx.lineTo(x+s*(u*.32+.049),y);ctx.fill();
   if(i%3===0)ellipse(x+s*u*.54,y-h,Math.max(.7,s*.026),h*.12,css(fog([.42,.26,.16],item.d)));
  }
  continue;
 }
 if(item.bush){
  const [x,y]=project(item.b),r=item.bush.size*F/item.d;
  for(let j=0;j<3;j++)ellipse(x+(j-1)*r*.66,y-r*(j===1?.83:.44),r*.78,r*.63,css(fog(col(item.bush.green,j===1?1.12:.9),item.d)));
  continue;
 }
 if(item.tree){let [x,z,h,type]=item.tree,b=item.b,base=project(b),top=project(view([x,height(x,z)+h,z])),px=base[0],py=base[1],t=top[1],hh=py-t;if(hh<2||hh>H*15)continue;let w=h*(type?.19+.08*skyHash(x-z):.14+.115*skyHash(x+4*z))*F/b[2],tr=Math.max(1,.38*F/b[2]),variation=(sin(x*14+z*2)+1)*.5;
 const pine=item.tree[4]==='pine',birch=item.tree[4]==='birch'||type&&skyHash(x+z*13)<.33;
 const wood=birch?[.78,.74,.62]:[.30+variation*.08,.21+variation*.07,.15+variation*.05];
 ellipse(px,py,w*.62,Math.max(1,w*.15),'rgba(26,41,20,.24)');
 ctx.fillStyle=css(fog(wood,b[2]));
 ctx.beginPath();ctx.moveTo(px-tr*1.35,py);ctx.lineTo(px-tr*.54,py-hh*.06);
 ctx.lineTo(px-tr*.17,t+hh*.17);ctx.lineTo(px+tr*.21,t+hh*.17);
 ctx.lineTo(px+tr*.54,py-hh*.06);ctx.lineTo(px+tr*1.26,py);ctx.fill();
 if(tr>2){
  for(let n=0;n<11;n++){
   const off=skyHash(n+x+z),v=py-hh*(.05+.68*off);
   ctx.fillStyle=css(fog(col(wood,birch?.42:.72),b[2]));
   ctx.fillRect(px-tr*(.38-.2*off),v,tr*(.18+.26*skyHash(x-n)),birch?tr*.12:hh*.046);
  }
 }
 if(item.visibility===1)continue;
 if(pine){
  for(let i=0;i<11;i++){
   const f=i/11,u=px+w*cos(i*2.4+x)*(.8-f*.5),v=t+hh*(.46-.4*f);
   ctx.strokeStyle=css(fog(wood,b[2]));ctx.lineWidth=tr*.24;
   ctx.beginPath();ctx.moveTo(px,v+.055*hh);ctx.lineTo(u,v);ctx.stroke();
   ellipse(u,v,w*(.65-.22*f),hh*.051,css(fog([.17+.11*f,.32+.14*f,.24],b[2])));
  }
 }else if(type===0){for(let j=0;j<6;j++){let q=j/6,yy=t+hh*(.22+(.36+.24*skyHash(x-z))*q),peak=t+hh*q*.49,r=w*(.28+q*.9);ctx.beginPath();ctx.moveTo(px,peak);ctx.lineTo(px-r,yy);ctx.lineTo(px-r*.45,yy-hh*.025);ctx.lineTo(px-r*.65,yy+hh*.03);ctx.lineTo(px,yy+hh*.018);ctx.lineTo(px+r*.79,yy+hh*.04);ctx.lineTo(px+r*.46,yy-hh*.025);ctx.lineTo(px+r,yy);ctx.closePath();ctx.fillStyle=css(fog([.14+variation*.09+j*.009,.28+variation*.12+j*.009,.17+variation*.07],b[2]));ctx.fill();ctx.beginPath();ctx.moveTo(px,peak);ctx.lineTo(px+r,yy);ctx.lineTo(px,yy+hh*.018);ctx.closePath();ctx.fillStyle=css(fog([.12+variation*.06,.24+variation*.07,.14+variation*.05],b[2]));ctx.fill()}}
 else{
  for(let j=0;j<9;j++){
   const angle=j*2.39+x,dx=cos(angle)*w*.79,dy=sin(angle)*hh*.16;
   const r=w*(.65+j%3*.09),centre=t+hh*.249+dy;
   const tint=[.27+variation*.19,.43+variation*.14,.19+variation*.06];
   ctx.fillStyle=css(fog(col(tint,.96-dy/hh),b[2]));
   ctx.beginPath();
   for(let k=0;k<9;k++){
    const a=angle+k*TAU/9,u=.83+.25*skyHash(j*13+k+z);
    ctx.lineTo(px+dx+r*cos(a)*u,centre+hh*.15*sin(a)*u);
   }
   ctx.fill();
  }
 }
 }else if(item.buildingFace){let [points,color]=item.buildingFace;polygon(points,yardTone(points,color,item.d));
 }else if(item.scenic){polygon(item.scenic.points,fog(item.scenic.c,item.d));
 }else if(item.animal||item.bird||item.visitor||item.janne){data=[];if(item.janne){if(janneFocus)continue;janneMesh()}else if(item.animal)animalMesh(item.animal);else if(item.visitor)visitorMesh(item.visitor);else birdMesh(item.bird);paintMesh(data);
 }else if(item.obstacle){let faces=item.obstacle.faces.slice().sort((a,b)=>b[0].reduce((s,p)=>s+view(p)[2],0)/b[0].length-a[0].reduce((s,p)=>s+view(p)[2],0)/a[0].length);for(let [p,c] of faces)polygon(p,fog(c,item.d))}
 }

 if(stable.inside){ctx.fillStyle="#765235";ctx.fillRect(0,0,W,H);data=[];stallMesh();paintMesh(data);horseOnly();return}
 function horseOnly(){data=[];horse();paintMesh(data)}
 // Nearby tufts and leaf litter mark the motion under the hooves.
 for(let gx=Math.floor((state.x-32)/3)*3;gx<state.x+32;gx+=3)for(let gz=Math.floor((state.z-32)/3)*3;gz<state.z+32;gz+=3){let x=gx+.8*sin(gx*12+gz*19),z=gz+.9*cos(gx*7+gz*17),v=view([x,height(x,z),z]);if(v[2]<1.4||v[2]>35||Math.abs(v[0])>v[2]*W/F*.7||nearPath(x,z,-.75)||inArena(x,z)||farmyard(x,z)||nearWater(x,z))continue;let p=project(v),hh=F/v[2]*.15,ww=hh*.4;ctx.fillStyle='rgba(56,83,36,.48)';ctx.beginPath();ctx.moveTo(p[0]-ww,p[1]);ctx.lineTo(p[0]-ww*.8,p[1]-hh);ctx.lineTo(p[0],p[1]-hh*.40);ctx.lineTo(p[0]+ww*.8,p[1]-hh*.88);ctx.lineTo(p[0]+ww,p[1]);ctx.fill()}
 if((!state.first||photoMode)&&!janneFocus){
  // The shadow lies on the actual trail surface and follows the length of the horse.
  const sh=[],l=1.48*currentHorse().scale,w=.53*currentHorse().scale;
  for(let i=0;i<24;i++){let t=i*TAU/24,xx=state.x+sin(state.heading)*l*cos(t)+cos(state.heading)*w*sin(t),zz=state.z+cos(state.heading)*l*cos(t)-sin(state.heading)*w*sin(t);sh.push([xx,ridingSurface(xx,zz)+.013,zz])}
  ctx.save();ctx.globalAlpha=.22;polygon(sh,[.08,.12,.07]);ctx.restore();
 }
 // Render the actual articulated horse mesh with the same camera and geometry as WebGL.
 data=[];if(janneFocus){janneMesh();paintMesh(data)}else{horse();paintMesh(data)}
 function paintMesh(vertices){let polys=[];for(let i=0;i<vertices.length;i+=18){let a=vertices.slice(i,i+3),b=vertices.slice(i+6,i+9),c=vertices.slice(i+12,i+15),av=view(a),bv=view(b),cv=view(c);if(av[2]<.18||bv[2]<.18||cv[2]<.18)continue;let ap=project(av),bp=project(bv),cp=project(cv);if(Math.abs((bp[0]-ap[0])*(cp[1]-ap[1])-(bp[1]-ap[1])*(cp[0]-ap[0]))<.16)continue;if([ap,bp,cp].every(p=>p[0]<0)||[ap,bp,cp].every(p=>p[0]>W)||[ap,bp,cp].every(p=>p[1]<0)||[ap,bp,cp].every(p=>p[1]>H))continue;polys.push({p:[ap,bp,cp],d:(av[2]+bv[2]+cv[2])/3,c:[0,1,2].map(k=>(vertices[i+3+k]+vertices[i+9+k]+vertices[i+15+k])/3)})}
 polys.sort((a,b)=>b.d-a.d);for(let {p,c,d} of polys){ctx.beginPath();ctx.moveTo(...p[0]);ctx.lineTo(...p[1]);ctx.lineTo(...p[2]);ctx.closePath();ctx.fillStyle=css(fog(c,d));ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.25;ctx.stroke()}}

}

// Drag on open terrain for a side view. Return gently to the trail on release.
let orbit=0,orbitDrag=null;
canvas.addEventListener('pointerdown',e=>{
 if(!state.started||state.paused||mapOpen||state.first||orbitDrag)return;
 orbitDrag={id:e.pointerId,x:e.clientX,angle:orbit};
 canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
 if(orbitDrag?.id===e.pointerId)orbit=clamp(orbitDrag.angle+(e.clientX-orbitDrag.x)*4/canvas.clientWidth,-PI,PI);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
 if(orbitDrag?.id===e.pointerId)orbitDrag=null;
});
window.addEventListener('blur',()=>{orbitDrag=null});
let nextMobileFrame=0;
// Intersect the whole camera arm with the walls in each building's local axes.
// The old 15-point sweep could skip narrow corners and ignored rotated houses.
function clearCameraArm(x,z,dx,dz,houses=buildings){
 let stop=1;
 const reach=Math.hypot(dx,dz);
 for(const b of houses){
   const ox=x-b.x,oz=z-b.z;
   const radius=reach+.5+Math.hypot(b.w,b.d)*.5;
   if(Math.abs(ox)>radius||Math.abs(oz)>radius)continue;
   const c=cos(b.angle||0),s=sin(b.angle||0);
   let near=0,far=stop;
   for(const [a,d,r] of [[ox*c+oz*s,dx*c+dz*s,b.w*.5+.28],[oz*c-ox*s,dz*c-dx*s,b.d*.5+.28]]){
     if(Math.abs(d)<1e-8){
       if(Math.abs(a)>r){near=2;break}
       continue;
     }
     const t0=(-r-a)/d,t1=(r-a)/d;
     near=Math.max(near,Math.min(t0,t1));far=Math.min(far,Math.max(t0,t1));
   }
   if(near<=far&&far>0)stop=Math.min(stop,near);
 }
 return stop;
}
let cameraArm=1,photoMode=null,careView=null,nextRestFrame=0;
function render(now){
 if(!state.started||document.hidden){last=now;nextMobileFrame=0;requestAnimationFrame(render);return}
 // Keep audio fades alive while the world is frozen under an opaque panel.
 // Never delay an input frame, a photo, or a return to the riding view.
 const resting=!photoMode&&(mapOpen||state.paused&&!$('#paused').classList.contains('hidden'));
 if(resting&&now<nextRestFrame){
   last=now;nextMobileFrame=0;requestAnimationFrame(render);return;
 }
 nextRestFrame=resting?now+250:0;
 // Pace against the original deadline. A late refresh should not lose another whole frame.
 if(mobile){
   if(now+.75<nextMobileFrame){requestAnimationFrame(render);return}
   const interval=1000/30;
   if(now-nextMobileFrame>=interval)nextMobileFrame=now;
   nextMobileFrame+=interval;
 }
 let dt=clamp((now-last)/1000,0,.16);last=now;
 for(let remaining=dt;remaining>0;remaining-=1/30)update(Math.min(remaining,1/30));syncHoofMedia();adaptResolution(dt,resting);resize();let y=ridingSurface(state.x,state.z)+state.air,h=state.heading,delta=Math.atan2(sin(h-camHeading),cos(h-camHeading));
 camHeading+=delta*(1-Math.exp(-dt*(state.first?9:5.8)));if(!orbitDrag)orbit*=Math.exp(-dt*4);
 const cameraYaw=camHeading+(state.first?0:orbit);
 let f=[sin(cameraYaw),0,cos(cameraYaw)],side=[cos(cameraYaw),0,-sin(cameraYaw)],portrait=canvas.clientWidth<canvas.clientHeight,eye,target;
 if(state.dismounted){({eye,target}=stableCamera(y,portrait))}
 else if(state.first){let pace=motionGait(),weight=ridePrefs.steady?0:clamp(state.speed/1.6,0,1)*clamp(1-state.air,0,1),step=weight*(.5-.5*cos(state.phase*(pace===3?1:2)))*[0,.035,.075,.105][pace],sway=weight*(.016*sin(state.phase)+state.roll*.72),chin=.012*sin(state.phase)*weight,back=-.18;eye=[state.x+f[0]*back+side[0]*sway,y+1.79*currentHorse().scale+.88+step+chin,state.z+f[2]*back+side[2]*sway];target=[state.x+f[0]*18+side[0]*state.bend*.38,y+1.05*currentHorse().scale+step,state.z+f[2]*18+side[2]*state.bend*.38]}else{let back=(portrait?8.2:6.7)-Math.min(1,Math.abs(orbit))*(portrait?.6:1.35),offset=portrait?-3.0:-4.2;eye=[state.x-f[0]*back+side[0]*offset,y+3.65,state.z-f[2]*back+side[2]*offset];target=[state.x+f[0]*1.3,y+1.65,state.z+f[2]*1.3]}
 if(state.profile&&!state.first&&!state.dismounted){
   const radius=portrait?Math.max(7.5,2.7*canvas.clientHeight/canvas.clientWidth):4.65;
   const yaw=cameraYaw-.13;
   eye=[state.x-cos(yaw)*radius,y+1.81-state.air*.40,state.z+sin(yaw)*radius];
   target=[state.x,y+1.47-state.air*.40,state.z];
   // Follow translation one-to-one. The camera yaw is already damped.
   camX=null;
 }
 if(!state.dismounted&&!state.profile){
   const grade=clamp(incline(state.x,state.z,camHeading,6),-.24,.24);
   if(state.first)target[1]+=grade*12;
   else {eye[1]-=grade*4.5;target[1]+=grade*2.4}
 }
 if(camX===null){[camX,camY,camZ]=eye}else{let a=1-Math.exp(-dt*(state.first?28:guideOn?12:19));camX=mix(camX,eye[0],a);camY=mix(camY,eye[1],1-Math.exp(-dt*(state.air>.04?14:state.first?18:9)));camZ=mix(camZ,eye[2],a)}
 eye=[camX,camY,camZ];
 if(careView){
   ({eye,target}=careView.camera(now,dt));
 }else if(photoMode){
   const {heading,tilt,zoom}=photoMode;
   const distance=(portrait?Math.max(6,2.7*canvas.clientHeight/canvas.clientWidth):5.3)*zoom;
   const reach=distance*cos(tilt),dx=-reach*sin(heading),dz=-reach*cos(heading);
   const arm=Math.max(.001,clearCameraArm(state.x,state.z,dx,dz));
   const lift=distance*Math.sqrt(Math.max(0,1-(cos(tilt)*arm)**2));
   const close=smoothUnit((.77-zoom)/.39);
   const portraitHeight=1.42*currentHorse().scale+1.06;
   target=[state.x,y+mix(1.42,portraitHeight,close),state.z];
   eye=[state.x+dx*arm,target[1]+lift,state.z+dz*arm];
 }else if(!state.first&&!state.dismounted){
   const dx=camX-state.x,dz=camZ-state.z;
   const limit=clearCameraArm(state.x,state.z,dx,dz);
   // Pull in immediately, ease back out. Clamp after smoothing to keep a
   // previous camera position from sliding through a corner during a turn.
   cameraArm=Math.min(limit,1-(1-cameraArm)*Math.exp(-dt*5.5));
   // Keep the whole horse in frame even when close to plaster. A side
   // view needs more space across a narrow portrait screen.
   const room=state.profile?(portrait?Math.max(6,2.4*canvas.clientHeight/canvas.clientWidth):3.95):5.6;
   const horizontal2=(dx*dx+dz*dz)*cameraArm*cameraArm;
   const rise=Math.sqrt(Math.max(0,room*room-horizontal2));
   const lift=Math.max(0,target[1]+rise-camY);
   eye=[state.x+dx*cameraArm,camY+lift,state.z+dz*cameraArm];
   if(!state.profile){
     target[0]=state.x+1.3*f[0]*cameraArm;
     target[2]=state.z+1.3*f[2]*cameraArm;
   }
   if(cameraArm<.03){
     target[0]-=dx*(.03-cameraArm);target[2]-=dz*(.03-cameraArm);
   }
 }else cameraArm=1;
 if(!careView)eye[1]=Math.max(eye[1],height(eye[0],eye[2])+1.5);
 janneFocus=!stable.inside&&!photoMode&&state.started&&now<janneLookUntil&&(state.speed<.45||state.dismounted||state.paused)&&($('#chat').open||Math.hypot(state.x-JANNE.x,state.z-JANNE.z)<18);
 if(janneFocus){
   // Cut to a clear ground-level view of the greeter, not through the horse's ears.
   let cx=JANNE.x-3.25,cz=JANNE.z+1.96;
   eye=[cx,height(cx,cz)+1.34,cz];
   target=[JANNE.x,height(JANNE.x,JANNE.z)+(canvas.clientHeight<410?1.54:.98),JANNE.z];
 }
 paintSky(eye,target,portrait);if(software){softRender(eye,target)}else{gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const vp=matMul(perspective((portrait?70:60)*PI/180,canvas.width/canvas.height,.075,360),look(eye,target));setFrustum(vp);gl.uniformMatrix4fv(loc.vp,false,vp);gl.uniform3fv(loc.eye,eye);gl.uniform3fv(loc.fogColor,atmosphere.fog);gl.uniform3fv(loc.lightColor,atmosphere.light);gl.uniform1f(loc.waterTime,natureClock);
 gl.uniform3fv(loc.mvMid,atmosphere.middle);gl.uniform3fv(loc.mvDeep,atmosphere.deep);
 gl.uniform3fv(loc.mvSea,atmosphere.sea);gl.uniform3fv(loc.mvLight,atmosphere.sunlight);
 gl.uniform1f(loc.mvBlue,atmosphere.blueHour);gl.uniform3fv(loc.skyTop,atmosphere.top);gl.uniform3fv(loc.skyHorizon,atmosphere.horizon);gl.uniform3fv(loc.sunDir,atmosphere.sun);gl.uniform3fv(loc.moonDir,atmosphere.moon);gl.uniform1f(loc.nightAmount,atmosphere.night);gl.uniform1f(loc.rainStrength,rainAmount);gl.uniform1f(loc.groundWet,atmosphere.wet);
gl.uniform1f(loc.clockTime,natureClock);
gl.uniform3fv(loc.lakeColor,atmosphere.water);
gl.uniform1f(loc.overcast,atmosphere.cover);
gl.uniform1f(loc.wet,rainAmount);
gl.uniform2f(loc.mount,state.x,state.z);
gl.uniform2f(loc.direction,sin(h),cos(h));
gl.uniform1f(loc.terrain,1);
gl.uniform1f(loc.wind,natureClock);
gl.uniform1f(loc.windPower,atmosphere.windPower);
gl.uniform1f(loc.dawnMist,atmosphere.mist);
gl.uniform1f(loc.rainFront,atmosphere.front);
gl.uniform1f(loc.lampPower,yardPower());
gl.uniform1f(loc.lunarPower,atmosphere.moonlight);
gl.uniform2f(loc.riderXZ,state.x,state.z);
gl.uniform2f(stableHostUniform,JANNE.x,JANNE.z);
const riderMesh=prepareHorse();
if(!stable.inside){drawLandscape(eye,target);meadow(eye,target)}
gl.uniform1f(loc.terrain,0);
data=riderMesh;
 if(stable.inside){
   gl.uniform3fv(loc.lightColor,[1.05,.96,.85]);
   stallMesh();
 }else{
 if(!janneFocus&&!careView)drawWaymarks();
 data=riderMesh;
 drawMill();
 drawOutings();
 wildlifeMesh(photoMode?photoMode.heading:state.profile&&!state.first?cameraYaw+PI/2:cameraYaw);
 if(Math.hypot(state.x-JANNE.x,state.z-JANNE.z)<65)janneMesh();
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);
 gl.bufferData(gl.ARRAY_BUFFER,movingMesh.values.subarray(0,movingMesh.length),gl.DYNAMIC_DRAW);
 draw(dynamicBuffer,data.length/6);if(!stable.inside)drawForestLight(eye,target)
 }
 if(!stable.inside)paintRain(natureClock*1000);
 if(photoMode?.capture)photoMode.capture();
 renderJanneUI(eye,target);
 if(frames++%(mobile?9:5)===0)drawMap();
 requestAnimationFrame(render)
}
// Field recordings are mixed at their native tempo, with independently adjustable ambience.
const soundFiles={walk:'audio/mixkit-walk.mp3',trot:'audio/mixkit-trot.mp3',canter:'audio/mixkit-canter.mp3',forest:'audio/dag.mp3',night:'audio/natt.mp3',leaves:'audio/leaves.mp3',rain:'audio/latt-regn.mp3',heavy:'audio/kraftigt-regn.mp3',thunder:'audio/aska.mp3',land:'audio/mixkit-land.mp3',horse1:'audio/mixkit-snort.mp3',horse2:'audio/mixkit-breath.mp3',horse3:'audio/mixkit-neigh.mp3'};
const gaitTracks=['','walk','trot','canter'];
let audio=null,soundOn=false,master=null,audioLoadStarted=false,voiceBlob=null,praiseUtterance=null,speechPrepared=false,weatherMode='auto',rainAmount=0,hoofVolume=.80,natureVolume=1;
const soundBuffers={},layers={};
// A normal HTML media player works in iOS/Safari even when Web Audio is
// suspended by the operating system or an embedded browser. Probe whether
// the device allows per-player volume instead of assuming it does.
const nativePlayer=$('#rideAudio');
const canMixMedia=(()=>{
 try{
   const probe=new Audio();
   probe.volume=.375;
   return probe.volume===.375;
 }catch{return false}
})();
const nativeVoice=$('#ownVoiceAudio'),nativeJanne=$('#janneAudio');
const JANNE_VOICE_KEY='magic-trail-janne-voice-v1';
let janneVoiceData='',janneAudioUnlocked=false,janneAudioRequest=0;
try{janneVoiceData=localStorage.getItem(JANNE_VOICE_KEY)||''}catch(_){}
function showJanneAudioStatus(message){
 $('#janneAudioStatus').textContent=message;
 if($('#chat').open)$('#chatInfo').textContent=message;
 if(state.dismounted&&message)$('#stableActionStatus').textContent=message;
 if(message&&$('#paused').classList.contains('hidden')===false)$('#janneVoiceStatus').textContent=message;
}
function updateJanneRecording(){
 $('#janneVoiceRemove').classList.toggle('hidden',!janneVoiceData);
 $('#janneVoiceStatus').textContent=janneVoiceData?'Jannes inspelade hälsning används på den här enheten.':'Janne har 51 repliker med skånsk röst. En egen hälsning spelas vid hemkomst.';
}
function unlockJanneAudio(){
 if(janneAudioUnlocked)return;
 const request=++janneAudioRequest;
 try{
  nativeJanne.src='audio/tyst.wav';nativeJanne.muted=true;
  const p=nativeJanne.play();
  if(p&&typeof p.then==='function')p.then(()=>{if(request!==janneAudioRequest)return;janneAudioUnlocked=true;nativeJanne.pause();nativeJanne.muted=false;if(janneVoiceData)nativeJanne.src=janneVoiceData}).catch(()=>{nativeJanne.muted=false});
 }catch(_){nativeJanne.muted=false}
}
const janneLines=[
 {group:'free',text:"Ha det så gott, ni två. Jag håller ställningarna här.",src:'audio/janne/free0.mp3'},
 {group:'free',text:"Ta en sväng förbi dammen, vet jag. Där är så fint.",src:'audio/janne/free1.mp3'},
 {group:'free',text:"Ni har väl inte bråttom? Då är ni precis i tid.",src:'audio/janne/free2.mp3'},
 {group:'free',text:"Helena, du får berätta sen vad ni har sett.",src:'audio/janne/free3.mp3'},
 {group:'free',text:"Rid så långt ni har lust. Kaffet går att värma.",src:'audio/janne/free4.mp3'},
 {group:'free',text:"Jaså, ni tänkte ut och lufta er lite? Härligt!",src:'audio/janne/free5.mp3'},
 {group:'adventure',text:"Ta första hindret i lugn och ro, Helena.",src:'audio/janne/adventure0.mp3'},
 {group:'adventure',text:"Tolv hinder i dag. Vi tar ett i taget, va?",src:'audio/janne/adventure1.mp3'},
 {group:'adventure',text:"Nu får ni visa vad ni går för. Ha så skoj!",src:'audio/janne/adventure2.mp3'},
 {group:'adventure',text:"Titta dit du ska, så följer hästen med.",src:'audio/janne/adventure3.mp3'},
 {group:'adventure',text:"Jag hejar härifrån. Det hörs nog ända bort till skogen.",src:'audio/janne/adventure4.mp3'},
 {group:'adventure',text:"Hitta rytmen först. Resten löser ni.",src:'audio/janne/adventure5.mp3'},
 {group:'home',text:"Nämen, där är ni ju! Välkomna hem!",src:'audio/janne/home0.mp3'},
 {group:'home',text:"Jag hörde hovarna långt innan jag såg er.",src:'audio/janne/home1.mp3'},
 {group:'home',text:"Så roligt att se er igen, Helena!",src:'audio/janne/home2.mp3'},
 {group:'home',text:"Där kommer ju mina två favoriter.",src:'audio/janne/home3.mp3'},
 {group:'home',text:"Var det en fin runda? Det ser nästan så ut.",src:'audio/janne/home4.mp3'},
 {group:'home',text:"Precis lagom till kaffet. Det kallar jag tajming.",src:'audio/janne/home5.mp3'},
 {group:'home',text:"Välkomna hem! Jag har sparat en morot.",src:'audio/janne/home6.mp3'},
 {group:'home',text:"Nu blev det liv på gården igen.",src:'audio/janne/home7.mp3'},
 {group:'win',text:"Alla tolv! Det där gjorde ni förbaskat bra!",src:'audio/janne/win0.mp3'},
 {group:'win',text:"Tolv av tolv, Helena. Jag är riktigt imponerad.",src:'audio/janne/win1.mp3'},
 {group:'win',text:"Det där får vi fira. Jag tar fram finporslinet.",src:'audio/janne/win2.mp3'},
 {group:'win',text:"Hela banan och ända hem. Vilket ekipage!",src:'audio/janne/win3.mp3'},
 {group:'win',text:"Jaha, nu får jag väl bygga fler hinder.",src:'audio/janne/win4.mp3'},
 {group:'win',text:"Såja! Nu har ni gjort er förtjänta av en rejäl fikapaus.",src:'audio/janne/win5.mp3'},
 {group:'talk',text:"Jag skulle laga grinden i morse. Sen kom jag på att den redan var lagad.",src:'audio/janne/talk0.mp3'},
 {group:'talk',text:"Du, säg inget till hästarna om var jag har gömt äpplena.",src:'audio/janne/talk1.mp3'},
 {group:'talk',text:"Det är märkligt. Hur mycket man än sopar så har man hö i skorna.",src:'audio/janne/talk2.mp3'},
 {group:'talk',text:"Jag tror minsann att den där hästen förstår vartenda ord.",src:'audio/janne/talk3.mp3'},
 {group:'talk',text:"En morot i fickan, så har man vänner för livet.",src:'audio/janne/talk4.mp3'},
 {group:'talk',text:"Jag hade en hel bulle här nyss. Jag misstänker mig själv.",src:'audio/janne/talk5.mp3'},
 {group:'talk',text:"Man kan ha det sämre än så här i Skåne.",src:'audio/janne/talk6.mp3'},
 {group:'talk',text:"Det bästa med den här gården är när ni kommer hem.",src:'audio/janne/talk7.mp3'},
 {group:'talk',text:"Här är så tyst ibland att man hör hästarna tugga.",src:'audio/janne/talk8.mp3'},
 {group:'talk',text:"Jag tänkte ta mig en ridtur själv. Men vem ska då vinka?",src:'audio/janne/talk9.mp3'},
 {group:'talk',text:"Om du ser mina glasögon nånstans... Nä, vänta. Där satt dom ju.",src:'audio/janne/talk10.mp3'},
 {group:'talk',text:"Du vet väl att du alltid är välkommen hit, Helena?",src:'audio/janne/talk11.mp3'},
 {group:'rain',text:"Det var värst vad det skvalar. Kom in under tak en stund!",src:'audio/janne/rain0.mp3'},
 {group:'rain',text:"Det här kallar jag riktigt bra väder för gräs.",src:'audio/janne/rain1.mp3'},
 {group:'rain',text:"Lite regn har väl ingen dött av. Men jag står gärna här.",src:'audio/janne/rain2.mp3'},
 {group:'rain',text:"Det blir till att hänga på tork i kväll.",src:'audio/janne/rain3.mp3'},
 {group:'night',text:"Så stilla det blir här när det mörknar.",src:'audio/janne/night0.mp3'},
 {group:'night',text:"God kväll, Helena. Skönt att ha er här.",src:'audio/janne/night1.mp3'},
 {group:'night',text:"Jag får nog tända en lampa till i stallet.",src:'audio/janne/night2.mp3'},
 {group:'maggie',text:"Maggie, du och Helena passar så bra ihop.",src:'audio/janne/maggie0.mp3'},
 {group:'maggie',text:"Nämen Maggie, har du nosat upp morötterna igen?",src:'audio/janne/maggie1.mp3'},
 {group:'mirre',text:"Mirre, så fin du är i manen i dag!",src:'audio/janne/mirre0.mp3'},
 {group:'mirre',text:"Jaså Mirre, är det du som håller Helena sällskap?",src:'audio/janne/mirre1.mp3'},
 {group:'qimra',text:"Men titta, där är ju Qimra! Hej på dig, tösen.",src:'audio/janne/qimra0.mp3'},
 {group:'qimra',text:"Qimra, jag ser nog att du spetsar öronen.",src:'audio/janne/qimra1.mp3'}
];

let janneLine=null;
const janneHistory=new Map();
function nextJanne(group){
 const options=janneLines.filter(l=>l.group===group);
 let recent=janneHistory.get(group)||[];
 try{const saved=JSON.parse(localStorage.getItem('toarp-janne-'+group));if(Array.isArray(saved))recent=saved}catch(_){}
 const fresh=options.filter(l=>!recent.includes(l.text));
 const pool=fresh.length?fresh:options;
 const line=pool[Math.floor(Math.random()*pool.length)];
 recent=[line.text,...recent.filter(t=>t!==line.text)].slice(0,options.length-1);
 janneHistory.set(group,recent);
 try{localStorage.setItem('toarp-janne-'+group,JSON.stringify(recent))}catch(_){}
 return line;
}
function chatGroup(){
 const groups=['talk','talk','talk',horseKey];
 if(rainAmount>.35)groups.push('rain','rain');
 if(atmosphere.night>.55)groups.push('night','night');
 return groups[Math.floor(Math.random()*groups.length)];
}
function speakJanne(gesture=false,group='',reply=null){
 showJanneAudioStatus('');
 const own=!reply&&!!janneVoiceData&&(!group||group==='home'||group==='win'||group==='preview');
 if(group==='preview')group=chatGroup();
 if(reply)janneLine=reply;
 else if(own)janneLine=null;
 else if(group||!janneLine)janneLine=nextJanne(group||'home');
 const caption=own?'Janne · Egen hälsning':'Janne: '+janneLine.text;
 $('#janneGreeting p').textContent=caption;
 if(state.dismounted)$('#stableActionStatus').textContent=caption;
 else if(!$('#paused').classList.contains('hidden'))$('#janneVoiceStatus').textContent=caption;
 else if(group==='home'||group==='win')notice(caption);
 if(!soundOn&&reply&&!gesture)return;
 if(!soundOn){if(!gesture){showJanneAudioStatus('Ljudet är av. Tryck Lyssna igen.');return}setSound(true)}
 const request=++janneAudioRequest;
 nativeJanne.pause();nativeJanne.muted=false;
 const src=own?janneVoiceData:janneLine.src;
 if(nativeJanne.getAttribute('src')!==src)nativeJanne.src=src;
 const failed=()=>{if(request===janneAudioRequest&&soundOn)showJanneAudioStatus('Tryck Lyssna igen för att spela hälsningen.')};
 try{
  nativeJanne.currentTime=0;
  nativeJanne.play().then(()=>{if(request===janneAudioRequest)janneAudioUnlocked=true}).catch(failed);
 }catch(_){failed()}
}

updateJanneRecording();
function saveJanneVoice(file){
 if(!file||!file.size){$('#janneVoiceStatus').textContent='Inget ljud spelades in. Försök igen eller välj en ljudfil.';return}
 if(file.size>2*1024*1024){$('#janneVoiceStatus').textContent='Välj ett kort ljudklipp, högst 2 MB.';return}
 const reader=new FileReader();reader.onload=()=>{
   janneVoiceData=String(reader.result);janneAudioUnlocked=false;
   try{localStorage.setItem(JANNE_VOICE_KEY,janneVoiceData);updateJanneRecording()}catch(_){updateJanneRecording();$('#janneVoiceStatus').textContent='Inspelningen används under ridturen, men enheten kunde inte spara den.'}
   nativeJanne.src=janneVoiceData;
 };reader.onerror=()=>{$('#janneVoiceStatus').textContent='Ljudfilen kunde inte läsas.'};reader.readAsDataURL(file);
}
$('#janneVoiceFile').onchange=e=>saveJanneVoice(e.target.files[0]);
let janneRecorder=null,janneMicStream=null,janneRecordingTimer=null;
function stopJanneRecording(){
 clearTimeout(janneRecordingTimer);
 if(janneRecorder&&janneRecorder.state!=='inactive')janneRecorder.stop();
}
$('#janneRecord').onclick=async()=>{
 if(janneRecorder&&janneRecorder.state==='recording'){stopJanneRecording();return}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){$('#janneVoiceStatus').textContent='Spela in i Röstmemon och välj ljudfilen här.';return}
 const button=$('#janneRecord');button.disabled=true;
 try{
   janneMicStream=await navigator.mediaDevices.getUserMedia({audio:true});
   const recorder=new MediaRecorder(janneMicStream),chunks=[];
   janneRecorder=recorder;recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   recorder.onstop=()=>{clearTimeout(janneRecordingTimer);janneMicStream?.getTracks().forEach(t=>t.stop());janneMicStream=null;janneRecorder=null;button.textContent='Spela in Janne';saveJanneVoice(new Blob(chunks,{type:recorder.mimeType||chunks[0]?.type||'audio/mp4'}))};
   recorder.start();button.textContent='Stoppa inspelning';$('#janneVoiceStatus').textContent='Spelar in… Be Janne säga ”Välkomna hem!”';
   janneRecordingTimer=setTimeout(stopJanneRecording,10000);
 }catch(_){janneMicStream?.getTracks().forEach(t=>t.stop());janneMicStream=null;janneRecorder=null;$('#janneVoiceStatus').textContent='Mikrofonen kunde inte öppnas. Spela in i Röstmemon och välj ljudfilen här.'}
 finally{button.disabled=false}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopJanneRecording();stopSoundPreview()}});

$('#janneVoiceRemove').onclick=()=>{nativeJanne.pause();janneVoiceData='';janneAudioUnlocked=false;$('#janneVoiceFile').value='';try{localStorage.removeItem(JANNE_VOICE_KEY)}catch(_){}updateJanneRecording()};
$('#janneVoiceTest').onclick=()=>speakJanne(true,'preview');
$('#janneReplay').onclick=()=>speakJanne(true);
$('#janneLook').onclick=()=>{if(janneFocus){janneLookUntil=0;camX=null}else lookAtJanne()};

$('#finishJanne').onclick=()=>{leaveFinish();lookAtJanne();speakJanne(true,'win')};
const previewPlayer=$('#soundPreview'),previewNames={walk:'Skritt',trot:'Trav',canter:'Galopp',forest:'Skog och fåglar – dag',night:'Skog – natt',leaves:'Vind och löv',rain:'Lätt regn',heavy:'Kraftigt regn',thunder:'Åska',land:'Landning',horse1:'Frustning',horse2:'Hästens andning',horse3:'Gnägga'};
let previewActive=false,previewTimer=null,previewRequest=0;
function stopSoundPreview(message=''){
 ++previewRequest;clearTimeout(previewTimer);previewActive=false;previewPlayer.pause();$('#previewSound').textContent='Provlyssna';$('#previewStatus').textContent=message;
}
$('#previewSound').onclick=()=>{
 if(previewActive){stopSoundPreview('Provlyssningen stoppades.');syncHoofMedia();return}
 if(!soundOn)setSound(true);
 const name=$('#previewTrack').value;if(!soundFiles[name])return;
 previewActive=true;const request=++previewRequest;syncHoofMedia();
 previewPlayer.src=soundFiles[name];previewPlayer.volume=.85;$('#previewSound').textContent='Stoppa provlyssning';$('#previewStatus').textContent='Laddar '+previewNames[name]+'…';
 previewPlayer.play().then(()=>{if(request!==previewRequest)return;$('#previewStatus').textContent='Spelar upp: '+previewNames[name];previewTimer=setTimeout(()=>{stopSoundPreview('Provlyssningen är klar.');syncHoofMedia()},6500)}).catch(()=>{if(request!==previewRequest)return;stopSoundPreview('Ljudet kunde inte spelas. Tryck Provlyssna igen.');syncHoofMedia()});
};
previewPlayer.addEventListener('ended',()=>{if(previewActive){stopSoundPreview('Provlyssningen är klar.');syncHoofMedia()}});
$('#previewTrack').onchange=()=>{stopSoundPreview();$('#previewStatus').textContent='';syncHoofMedia()};
const nativeTracks=['halt','skritt','trav','galopp'];
let audioMode='native',nativeKey='',nativeAttempt=0,nativePending=false,nativeBlocked=false,nativeLastSwitch=-Infinity,nativeError='',nativePlaying=false,voiceObjectURL=null;
function paintSoundState(){
 const b=$('#sound'),status=$('#audioStatus');
 let on=soundOn&&!(audioMode==='native'&&nativeBlocked);
 let label=!soundOn?'Ljud av':(nativeBlocked||nativeNatureBlocked)&&audioMode==='native'?'Starta ljud':audioMode==='native'&&nativePending?'Laddar ljud…':'Ljud på';
 const description=previewActive?'Provlyssning pågår.':audioMode==='native'?((nativeBlocked||nativeNatureBlocked)?'Tryck Starta eller testa ljud för att tillåta alla inspelningar.':nativePlaying?'Ljudet spelas upp.':nativePending?'Laddar ljudinspelningen…':'Ljudspelaren är redo.'):audio?.state==='running'?(Object.keys(soundBuffers).length===Object.keys(soundFiles).length?'Separata ljud är aktiverade.':'Laddar separata ljud…'):'Starta ljud genom att trycka på ljudknappen.';
 if(b.dataset.soundLabel!==label){b.dataset.soundLabel=label;b.innerHTML=(on?'🔊':'🔇')+' <span>'+label+'</span>';b.setAttribute('aria-pressed',String(on))}
 if(status&&status.textContent!==description)status.textContent=description;
}
function chooseNativeKey(){
 const now=performance.now(),g=state.started&&!mapOpen&&!state.paused&&!state.dismounted&&state.air<.075?state.gait:0;
 // Do not change tracks twice during the first few frames of acceleration.
 // A horse waiting for an obstacle or a passer-by should fall silent after stopping.
 let effective=g;
 if(g&&now-nativeLastSwitch>850&&state.speed<.085)effective=0;
 if(g>1&&state.speed>.085&&state.speed<2.1&&now-nativeLastSwitch>850)effective=1;
 return nativeTracks[effective];
}
// Independent nature recordings in both audio modes.
const nativeNatureNames=['forest','night','leaves','rain','heavy','thunder'];
const nativeNature=Object.fromEntries(nativeNatureNames.map(name=>{
 const player=new Audio(),url=soundFiles[name];
 player.loop=true;
 player.preload=url.startsWith('blob:')?'auto':'none';
 if(canMixMedia)player.volume=0;else player.muted=true;
 player.src=url;
 return [name,player];
}));
let nativeNatureLast=performance.now(),nativeNatureBlocked=false;
function natureLevels(){
 const t=((natureClock%1200)+1200)%1200;
 const night=clamp(Math.min((t-420)/180,(1040-t)/180),0,1);
 const storm=stormLevel();
 const greeting=(!nativeJanne.paused&&!nativeJanne.muted)||(performance.now()<janneLookUntil&&Math.hypot(state.x-JANNE.x,state.z-JANNE.z)<18);
 const n=(state.paused||mapOpen) ? .15 : greeting ? .26 : 1, rain=rainAmount;
 const shore=smoothUnit(1-Math.hypot(state.x-91,state.z-123)/42);
 const pines=clamp(1-Math.hypot(state.x-332,state.z+120)/48,0,1);
 return {forest:n*(1-night)*(1-.70*rain)*(.75+.19*shore),night:n*night*(1-.45*rain)*.65,leaves:n*(.24+.32*pines)*(1-.2*rain),rain:n*clamp(rain*2,0,1)*(1-storm*.6)*.35,heavy:n*clamp((rain-.35)/.65,0,1)*(1-storm*.65)*.42,thunder:n*storm*.48,shore:n*shore*(1-.8*rain)};
}
// A quiet lap at the water's edge. Reuse short, filtered fragments of
// the game's light rain recording. Only create a voice near the pond.
let nextLap=0,shoreBus=null;
function waterAtBank(level){
 if(!shoreBus&&level<.01)return;
 if(!shoreBus)shoreBus=soundGain(0);
 const t=audio.currentTime;
 shoreBus.gain.setTargetAtTime(level,t,state.paused||mapOpen?.09:.45);
 if(level<.01||state.paused||mapOpen||t<nextLap||!soundBuffers.rain)return;
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),env=audio.createGain();
 src.buffer=soundBuffers.rain;
 src.playbackRate.value=.51+Math.random()*.23;
 const span=.85+Math.random()*1.38;
 filter.type='lowpass';filter.frequency.value=1650+Math.random()*630;
 filter.frequency.exponentialRampToValueAtTime(540,t+span);
 const amp=.72+.3*Math.random();
 env.gain.setValueAtTime(0,t);
 env.gain.linearRampToValueAtTime(amp,t+span*.23);
 env.gain.exponentialRampToValueAtTime(.001,t+span);
 src.connect(filter);filter.connect(env);
 const pan=audio.createStereoPanner?.();
 if(pan){
   const angle=Math.atan2(91-state.x,123-state.z);
   pan.pan.value=clamp(.65*sin(camHeading-angle),-.65,.65);
   env.connect(pan);pan.connect(shoreBus);
 }else env.connect(shoreBus);
 src.onended=()=>{src.disconnect();filter.disconnect();env.disconnect();pan?.disconnect()};
 src.start(t,Math.random()*Math.max(0,src.buffer.duration-span));
 src.stop(t+span);
 nextLap=t+span*(.77+.52*Math.random());
}
function syncNativeNature(gesture=false){
 const active=soundOn&&state.started&&!document.hidden&&!previewActive&&audioMode==='native';
 const now=performance.now(),step=1-Math.exp(-Math.min((now-nativeNatureLast)/1000,1)/(state.paused||mapOpen||!nativeJanne.paused?.18:1.2));nativeNatureLast=now;
 const levels=natureLevels();
 for(const name of nativeNatureNames){const player=nativeNature[name];
  if(!active){player.pause();continue}
  const target=clamp(levels[name]*(canMixMedia?natureVolume:1)*(name==='forest'?1.2:1),0,1);
  if(canMixMedia){
   player.volume=clamp(player.volume+(target-player.volume)*step,0,1);
   player.muted=natureVolume===0;
  }else{
   // Devices with fixed media gain would otherwise play even a silent
   // thunder track at full volume on a clear day.
   player.muted=target<.065||state.paused||mapOpen;
  }
  if(player.paused&&(gesture||!nativeBlocked&&!nativeNatureBlocked)){const attempt=player.play();if(attempt&&attempt.catch)attempt.catch(err=>{if(err.name!=='AbortError'&&soundOn&&audioMode==='native'&&!previewActive&&!document.hidden){nativeNatureBlocked=true;paintSoundState()}});}
 }
}
function startNative(gesture=false){
 if(gesture)nativeNatureBlocked=false;syncNativeNature(gesture);
 const active=soundOn&&state.started&&!document.hidden&&!previewActive&&audioMode==='native';
 if(!active){if(!nativePlayer.paused)nativePlayer.pause();nativePlaying=false;nativePending=false;paintSoundState();return}
 if(nativeBlocked&&!gesture)return;
 let key=chooseNativeKey();
 if(gesture&&state.gait>0&&!state.paused&&!state.dismounted&&state.air<.075)key=nativeTracks[state.gait];
 // A single, already-unlocked player is reused for every gait and both weather types.
 if(key!==nativeKey){
   nativeKey=key;nativeLastSwitch=performance.now();nativePlaying=false;nativeBlocked=false;nativePending=false;nativeError='';
   nativePlayer.src=key==='halt'?'audio/tyst.wav':soundFiles[gaitTracks[nativeTracks.indexOf(key)]];
 }else if(!nativePlayer.paused&&!nativePlayer.ended&&!nativeBlocked){return}
 else if(nativePending&&!gesture){return}
 const request=++nativeAttempt;nativeBlocked=false;nativePending=true;nativeError='';
 syncNativeHorse();
 try{nativePlayer.playbackRate=1}catch(_){}
 // play() executes within the tap handler when prompted, not from an async decode.
 try{
  const promise=nativePlayer.play();
  if(promise&&typeof promise.then==='function')promise.then(()=>{
   if(request!==nativeAttempt)return;nativePending=false;nativePlaying=!nativePlayer.paused;nativeBlocked=false;paintSoundState();
  }).catch(err=>{
   if(request!==nativeAttempt||audioMode!=='native'||!soundOn||document.hidden)return;
   nativePending=false;nativePlaying=false;
   if(err.name==='AbortError')return;
   nativeBlocked=true;nativeError=err.name||'Ljudet kunde inte starta';paintSoundState();
   console.warn('Magic’s Trail: ljudet behöver startas med ett tryck',nativeError);
  });
  else{nativePending=false;nativePlaying=!nativePlayer.paused;paintSoundState()}
 }catch(err){nativePending=false;nativePlaying=false;nativeBlocked=true;nativeError=err.name;paintSoundState()}
 paintSoundState();
}
nativePlayer.addEventListener('playing',()=>{if(audioMode!=='native'||!soundOn){nativePlayer.pause();return}nativePlaying=true;nativePending=false;nativeBlocked=false;paintSoundState()});
nativePlayer.addEventListener('error',()=>{if(soundOn&&audioMode==='native'){nativePending=false;nativePlaying=false;nativeBlocked=true;nativeError='Ljudfilen kunde inte spelas';paintSoundState()}});
nativePlayer.addEventListener('pause',()=>{nativePlaying=false;paintSoundState()});
function syncNativeHorse(){
 if(!canMixMedia)return;
 nativePlayer.volume=.875*hoofVolume;
 nativePlayer.muted=hoofVolume===0;
 if(nativeHorse)nativeHorse.volume=.525*hoofVolume;
 if(nativeLanding)nativeLanding.volume=.6875*hoofVolume;
}
function useNativeMode(gesture=false){
 audioMode='native';$('#audioMode').value='native';
 if(master&&audio)master.gain.setTargetAtTime(0,audio.currentTime,.03);
 $('#hoofVolume').disabled=$('#natureVolume').disabled=!canMixMedia;
 $('#mixNote').textContent=canMixMedia?'Ställ in hästljud och natur var för sig.':'Använd enhetens volymknappar i kompatibelt läge.';
 syncNativeHorse();
 if(gesture){nativeBlocked=false;nativeNatureBlocked=false;}
 startNative(gesture);
}
function useLayeredMode(){
 nativeHorse?.pause();nativeLanding?.pause();
 nativePlayer.pause();nativeAttempt++;nativePending=false;nativePlaying=false;audioMode='layered';syncNativeNature();nativeBlocked=false;$('#audioMode').value='layered';
 $('#hoofVolume').disabled=false;$('#natureVolume').disabled=false;$('#mixNote').textContent='Hästljud styr hovslag, landningar och hästens läten.';
 if(soundOn){if(!ensureAudio()){useNativeMode(true);return}syncHoofMedia(true)}paintSoundState();
}

function soundGain(value){const g=audio.createGain();g.gain.value=value;g.connect(master);return g}
async function loadRecording(name,url){
 const response=await fetch(url);
 if(!response.ok)throw Error('Ljudfil saknas');
 const bytes=await response.arrayBuffer();
 // The compatibility player can reuse this exact compressed recording.
 // In the single-file edition the source is already a local blob.
 const player=nativeNature[name];
 if(player&&audioMode==='layered'&&player.paused&&!url.startsWith('blob:')){
  player.src=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
  player.preload='auto';
  player.load();
 }
 soundBuffers[name]=await audio.decodeAudioData(bytes);
 if(name!=='land'&&!name.startsWith('horse'))startLayer(name);
 paintSoundState();
}
function ensureAudio(){
 try{
  if(!audio){let C=window.AudioContext||window.webkitAudioContext;if(!C)return false;audio=new C();master=audio.createGain();master.gain.value=0;let limiter=audio.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=3;master.connect(limiter);limiter.connect(audio.destination)}
  if(audio.state==='suspended'||audio.state==='interrupted')audio.resume().catch(()=>{if(audioMode==='layered')useNativeMode(false)});
  if(!audioLoadStarted){audioLoadStarted=true;for(let [name,url] of Object.entries(soundFiles))loadRecording(name,url).catch(e=>{console.warn('Ljud:',name,e);if(name==='forest'||name==='walk'){if(audioMode==='layered')useNativeMode(false);$('#sound').title='Tryck på ljudknappen om du inte hör något.'}})}
  return true;
 }catch(e){console.warn(e);return false}
}
// Peak times in the game's original field recordings. Trim in memory, leaving
// the source clips available as continuous loops for native media playback.
const hoofPeaks={
 walk:[.27,.58,.86,1.12,1.41,1.71,2,2.31,2.58,2.85,3.15,3.43],
 trot:[.31,.67,1.02,1.73,2.09,2.42,2.76,3.13,3.48,3.81],
 canter:[.33,.55,.85,1.06,1.47,1.57,1.88,2.09,2.41,2.61,2.93,3.09]
};
function hoofSurface(x,z){
 if(paved(x,z))return 'yard';
 if(inArena(x,z))return 'sand';
 const t=nearestTrail(x,z);
 if(!t||t.d>t.seg.path.w/2+.24)return 'grass';
 return t.seg.path.road?'yard':'trail';
}
const hoofTone={yard:[8700,1.01,1],trail:[5300,1,.95],sand:[2600,.985,.79],grass:[1550,.965,.68]};
let lastBeatPhase=null,lastBeatGait=0;
function playFootfall(layer,g){
 const name=gaitTracks[g],peaks=hoofPeaks[name];
 const index=layer.index++%peaks.length;
 const [hz,pitch,volume]=hoofTone[hoofSurface(state.x,state.z)];
 const start=audio.currentTime;
 const duration=g===1?.215:g===2?.285:index%2?.185:.094;
 const node=audio.createBufferSource(),env=audio.createGain();
 node.buffer=soundBuffers[name];
 node.playbackRate.value=pitch*(.99+.02*((index*7)%11)/10);
 layer.filter.frequency.setTargetAtTime(hz,start,.035);
 const gain=env.gain;
 gain.setValueAtTime(0,start);
 gain.linearRampToValueAtTime(volume,start+.007);
 gain.setValueAtTime(volume,start+duration*.51);
 gain.linearRampToValueAtTime(0,start+duration);
 node.connect(env);env.connect(layer.filter);
 node.onended=()=>{node.disconnect();env.disconnect()};
 node.start(start,peaks[index]-.025,duration*1.03);
}
function hoofBeats(g,phase,riding){
 // Contact happens at t=0 in rig.js. Diagonal pairs in trot share one beat.
 const previous=lastBeatPhase;
 lastBeatPhase=riding?phase:null;
 const changed=lastBeatGait!==g;lastBeatGait=g;
 if(!riding||previous===null||changed||previous>phase||phase-previous>.48)return 0;
 let beats=0;
 for(const offset of hoofOffsets[g]){
   if(Math.floor(previous+offset)<Math.floor(phase+offset))beats++;
 }
 return beats;
}
function startLayer(name){
 if(layers[name]||!soundBuffers[name]||!audio)return;
 if(hoofPeaks[name]){
   const filter=audio.createBiquadFilter(),gain=soundGain(0);
   filter.type='lowpass';filter.Q.value=-3;filter.frequency.value=5300;
   filter.connect(gain);layers[name]={filter,gain,index:0};
   return;
 }
 const src=audio.createBufferSource(),gain=soundGain(0),clip=soundBuffers[name];
 // Fade before the first start, while the decoded channels are still writable.
 // loopEnd skips the original tail. No second full-size stereo buffer is needed.
 src.loopEnd=seamlessLoop(clip,Math.min(3,clip.duration*.2));
 src.buffer=clip;
 src.loop=true;src.connect(gain);src.start();layers[name]={src,gain};
}
// A changing forecast independent of the day/night cycle. Each situation
// lasts several minutes and blends continuously into the next one.
const weatherSeed=Math.floor(Math.random()*100000),weatherTimeline=[{at:0,cover:.38,rain:0}];
function forecastAt(t){
 while(weatherTimeline[weatherTimeline.length-1].at<t+420){
  let i=weatherTimeline.length,previous=weatherTimeline[i-1],choice=skyHash(weatherSeed+i*19),duration=180+240*skyHash(weatherSeed+i*43);
  let next=choice<.34?{cover:.22+.12*skyHash(i*17+weatherSeed),rain:0}:choice<.72?{cover:.52+.20*skyHash(i*7+weatherSeed),rain:0}:{cover:.82+.15*skyHash(i*13+weatherSeed),rain:.65+.35*skyHash(i*23+weatherSeed)};
  weatherTimeline.push({at:previous.at+duration,...next});
 }
 let i=0;while(i<weatherTimeline.length-2&&weatherTimeline[i+1].at<t)i++;
 let from=weatherTimeline[i],to=weatherTimeline[i+1],u=smoothUnit(((t-from.at)/(to.at-from.at)-.25)/.65);
 return {cover:mix(from.cover,to.cover,u),rain:mix(from.rain,to.rain,u)};
}
function weather(dt=0){
 let forecast=forecastAt(natureClock),targetRain=['rain','heavy','storm'].includes(weatherMode)?1:weatherMode==='light'?.38:weatherMode==='dry'?0:forecast.rain;
 let targetCover=['rain','heavy','storm'].includes(weatherMode)?.96:weatherMode==='light'?.74:weatherMode==='dry'?.30:forecast.cover;
 if(weatherMode==='auto'){
  const cell=showerField(state.x,state.z,natureClock);
  targetRain*=.24+.76*smoothUnit((cell-.24)/.45);
  targetCover=clamp(targetCover+.21*(cell-.5),0,1);
 }
 let targetStorm=weatherMode==='storm'?targetRain:weatherMode==='auto'&&Math.floor(natureClock/540)%4===2?clamp((targetRain-.65)/.35,0,1):0;
 let smoothing=1-Math.exp(-dt/15);
 rainAmount=mix(rainAmount,targetRain,smoothing);atmosphere.cover=mix(atmosphere.cover,targetCover,smoothing);
 atmosphere.storm=mix(atmosphere.storm,targetStorm,1-Math.exp(-dt/22));
 atmosphere.wet=mix(atmosphere.wet,rainAmount,1-Math.exp(-dt/(rainAmount>atmosphere.wet?65:180)));
 $('#rainEffect').style.opacity=rainAmount;$('#game').classList.toggle('rainy',rainAmount>.35);
}
// Crossfade the end into the beginning once, without playback timers.
function seamlessLoop(input,seconds){
 const overlap=Math.min(Math.floor(seconds*input.sampleRate),Math.floor(input.length/3));
 if(overlap<2)return input.duration;
 const length=input.length-overlap;
 for(let c=0;c<input.numberOfChannels;c++){
  const data=input.getChannelData(c);
  for(let i=0;i<overlap;i++){const t=i/(overlap-1);data[i]=data[length+i]*(1-t)+data[i]*t}
 }
 return length/input.sampleRate;
}
const rainCanvas=$('#rainEffect'),rainCtx=rainCanvas.getContext('2d');
const drops=Array.from({length:390},(_,i)=>({
 x:skyHash(i*41.7),y:skyHash(i*13.2),rate:.64+(i%7)*.09,len:9+i%13
}));
let rainVisible=false;
function paintRain(now){
 const W=canvas.clientWidth,H=canvas.clientHeight;
 if(rainAmount<.018){if(rainVisible)rainCtx.clearRect(0,0,rainCanvas.width,rainCanvas.height);rainVisible=false;return}
 rainVisible=true;
 if(rainCanvas.width!==W||rainCanvas.height!==H){rainCanvas.width=W;rainCanvas.height=H}
 rainCtx.clearRect(0,0,W,H);
 const speed=atmosphere.windPower,slant=.12*atmosphere.crosswind*speed;
 const amount=Math.round(Math.min(mobile?230:390,W*H/1450)*(.28+.72*rainAmount));
 for(let k=0;k<3;k++){
  const depth=.52+.39*k;
  rainCtx.strokeStyle='rgba(213,232,248,'+(.24+.09*k)*(1-.29*atmosphere.night)+')';
  rainCtx.lineWidth=.48+depth*.46;rainCtx.beginPath();
  for(let i=k;i<amount;i+=3){
   const p=drops[i],t=now*.001*p.rate*depth;
   const shift=sin(now*.0015+p.x*4)*speed*5;
   const y=(p.y+t*.87)%1*(H+46)-23;
   const x=(p.x*W+shift+slant*(y-H*.5)+W)%W;
   const length=p.len*depth*(.72+.42*rainAmount);
   rainCtx.moveTo(x,y);rainCtx.lineTo(x+length*slant,y+length);
  }
  rainCtx.stroke();
 }
}
function layerGain(name,value){
 let l=layers[name];if(l)l.gain.gain.setTargetAtTime(value,audio.currentTime,gaitTracks.includes(name)?.028:(state.paused||mapOpen||!nativeJanne.paused)?.18:1.2);
}
function syncHoofMedia(gesture=false){
 if(soundOn&&state.started&&!document.hidden&&!state.paused&&!mapOpen&&!state.dismounted&&state.air<.06)occasionalHorseSound();
 if(audioMode==='native'){
   if(document.hidden||state.paused||mapOpen){nativeHorse?.pause();nativeLanding?.pause()}
   lastBeatPhase=null;startNative(gesture);return
 }
 if(!audio)return;
 const active=soundOn&&state.started&&!document.hidden&&!previewActive;
 master.gain.setTargetAtTime(active?1:0,audio.currentTime,.055);
 const riding=active&&!mapOpen&&!state.paused&&!state.dismounted&&state.air<.06&&state.speed>.10;
 const g=motionGait();
 const beats=hoofBeats(g,state.phase/TAU+state.pivot*.65,riding);
 for(let i=1;i<=3;i++){let name=gaitTracks[i],l=layers[name];if(!l)continue;
   if(i===g)for(let beat=0;beat<beats;beat++)playFootfall(l,g);
   layerGain(name,riding&&i===g?hoofVolume*(.45+.40*clamp(state.speed/(gaitSpeed[g]||1),0,1)):0)
 }
 const levels=natureLevels();
 waterAtBank(active?levels.shore*natureVolume:0);
 for(const name of nativeNatureNames)layerGain(name,active?levels[name]*natureVolume*(name==='forest'?3.2:1):0);
}
let nextHorseSound=24,nativeHorse=null,nativeLanding=null;
function occasionalHorseSound(){
 if(natureClock<nextHorseSound)return;
 const name=Math.random()<.12?'horse3':(Math.random()<.5?'horse1':'horse2');
 if(audioMode==='native'){
  nextHorseSound=natureClock+48+Math.random()*65;
  nativeHorse=new Audio(soundFiles[name]);syncNativeHorse();nativeHorse.play().catch(()=>{});return;
 }
 if(!audio||audio.state!=='running'||!soundBuffers[name])return;
 nextHorseSound=natureClock+48+Math.random()*65;
 const buffer=soundBuffers[name],src=audio.createBufferSource(),gain=soundGain(0),now=audio.currentTime;
 src.buffer=buffer;src.connect(gain);gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.42*hoofVolume,now+.12);gain.gain.setValueAtTime(.42*hoofVolume,now+Math.max(.12,buffer.duration-.22));gain.gain.linearRampToValueAtTime(0,now+buffer.duration);src.start(now);src.onended=()=>{src.disconnect();gain.disconnect()};
}
function ambience(){weather()}
function hoofSound(){} // Footfalls are triggered together in syncHoofMedia.
function landingSound(){
 if(audioMode==='native'){if(soundOn){if(nativeLanding)nativeLanding.pause();nativeLanding=new Audio(soundFiles.land);syncNativeHorse();nativeLanding.play().catch(()=>{})}return;}
 if(!soundOn||!audio||audio.state!=='running'||!soundBuffers.land)return;
 const src=audio.createBufferSource(),gain=soundGain(.56*hoofVolume);src.buffer=soundBuffers.land;src.connect(gain);src.start();
 src.onended=()=>{src.disconnect();gain.disconnect()}
}
function prepareSpeech(){
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 try{const synth=window.speechSynthesis;synth.getVoices();synth.resume();if(!speechPrepared){speechPrepared=true;const u=new SpeechSynthesisUtterance('Bra');u.lang='sv-SE';u.volume=0;synth.speak(u)}}catch(e){}
}
function praiseJump(){
 landingSound();
 speakLine('Bra!');
}
function speakLine(message){
 if(!soundOn)return;
 if(message==='Bra!'&&voiceObjectURL&&(audioMode==='native'||!voiceBlob)){nativeVoice.currentTime=0;nativeVoice.play().catch(()=>{});return}
 if(message==='Bra!'&&voiceBlob&&audio&&audio.state==='running'){
  const source=audio.createBufferSource(),gain=soundGain(1);source.buffer=voiceBlob;source.connect(gain);source.start();source.onended=()=>{source.disconnect();gain.disconnect()};return;
 }
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){$('#voiceStatus').textContent='Ingen enhetsröst. Välj en egen kort ljudfil.';return}
 try{
  const synth=window.speechSynthesis,voices=synth.getVoices();
  const voice=voices.find(v=>v.lang.toLowerCase().replace('_','-')==='sv-se')||voices.find(v=>v.lang.toLowerCase().startsWith('sv'));
  const line=new SpeechSynthesisUtterance(message);line.lang='sv-SE';if(voice)line.voice=voice;line.rate=.99;line.pitch=1.03;line.volume=1;
  if(synth.speaking||synth.pending)synth.cancel();
  praiseUtterance=line;line.onend=()=>{if(praiseUtterance===line)praiseUtterance=null};line.onerror=e=>{if(praiseUtterance===line)praiseUtterance=null;if(!['interrupted','canceled'].includes(e.error))$('#voiceStatus').textContent='Enhetsrösten kunde inte spelas. Välj en egen kort ljudfil.'};
  synth.resume();synth.speak(line);
 }catch(e){console.warn('Röst',e)}
}
function setSound(on){
 soundOn=!!on;ridePrefs.mute=!on;storePrefs();if(soundOn){
   if(audioMode==='native'){nativeBlocked=false;nativeNatureBlocked=false;startNative(true);prepareSpeech();unlockJanneAudio()}
   else {if(!ensureAudio()){useNativeMode(true)}else{prepareSpeech();syncHoofMedia(true)}}
 }else{
   nativeAttempt++;nativePlayer.pause();nativeVoice.pause();syncNativeNature();nativeJanne.pause();if(nativeHorse)nativeHorse.pause();if(nativeLanding)nativeLanding.pause();stopSoundPreview();nativePlaying=false;nativePending=false;nativeBlocked=false;
   if(window.speechSynthesis){window.speechSynthesis.cancel();praiseUtterance=null}
   if(master&&audio)master.gain.setTargetAtTime(0,audio.currentTime,.045);
 }
 paintSoundState()
}
function resumeGameSound(){
 if(!soundOn||!state.started)return;
 if(audioMode==='native'){startNative(true);prepareSpeech();unlockJanneAudio();return}
 if(ensureAudio()){prepareSpeech();syncHoofMedia(true)}else useNativeMode(true);
}
$('#audioMode').onchange=e=>{ridePrefs.audioMode=e.target.value;storePrefs();stopSoundPreview();if(e.target.value==='native')useNativeMode(true);else useLayeredMode()};
$('#weather').onchange=e=>{weatherMode=e.target.value;syncHoofMedia(true)};
$('#hoofVolume').oninput=e=>{ridePrefs.hoofVolume=hoofVolume=+e.target.value/100;storePrefs();if(audioMode==='native')syncNativeHorse();syncHoofMedia()};
$('#natureVolume').oninput=e=>{ridePrefs.natureVolume=natureVolume=+e.target.value/100;storePrefs();syncHoofMedia()};
$('#testAudio').onclick=()=>{if(!soundOn)setSound(true);else resumeGameSound();paintSoundState()};
$('#voiceTest').onclick=()=>{if(!soundOn)setSound(true);else if(audioMode==='layered')ensureAudio();speakLine('Bra!')};
$('#voiceFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;const status=$('#voiceStatus');
 if(file.size>15*1024*1024){status.textContent='Välj en kort ljudfil, högst 15 MB.';return}
 try{
   if(voiceObjectURL)URL.revokeObjectURL(voiceObjectURL);voiceObjectURL=URL.createObjectURL(file);nativeVoice.src=voiceObjectURL;
   if(audioMode==='layered'){if(!ensureAudio())throw Error('Ljud saknas');const b=await audio.decodeAudioData(await file.arrayBuffer());if(b.duration>12)throw Error('För lång');voiceBlob=b}
   status.textContent='Din röst används under den här ridturen.';if(!soundOn)setSound(true);speakLine('Bra!')
 }catch(err){status.textContent='Kunde inte läsa filen. Välj ett kort MP3-, M4A- eller WAV-klipp.'}
};
$('#sound').onclick=()=>{if(soundOn&&audioMode==='native'&&(nativeBlocked||nativeNatureBlocked)){nativeBlocked=false;nativeKey='';startNative(true)}else setSound(!soundOn)};
$('#mapToggle').onclick=e=>{
 if(state.paused)return;
 if(freeRide&&!ridePrefs.mapTip){ridePrefs.mapTip=true;storePrefs()}
 if(mapOpen&&freeRide&&e.detail>0&&!e.target.closest('.map-expand')){
   const rect=mc.canvas.getBoundingClientRect();
   const x=(e.clientX-rect.left)*240/rect.width,y=(e.clientY-rect.top)*240/rect.height;
   let closest=null,best=Math.max(10,22*240/rect.width);
   for(const p of [...places,excursionPoint('Stallet')]){
     const [u,v]=mapxy(p[0],p[1]),d=Math.hypot(u-x,v-y);
     if(d<best){best=d;closest=p}
   }
   if(closest){
     chooseOuting(excursionGoal===closest[2]?'':closest[2]);
     showHint(excursionGoal?(guideOn?'Följ den blå vägen till '+excursionGoal:'Mot '+excursionGoal+' · slå på stighjälpen för att följa vägen'):'Vägvisaren är av',3600);
   }
 }
 let big=$('.map').classList.toggle('expanded');mapOpen=big;held={};resetJoystick();drawMap();$('#mapToggle').setAttribute('aria-expanded',String(big));$('#mapToggle').setAttribute('aria-label',big?(freeRide?'Tryck på en plats för vägvisning eller stäng kartan':'Förminska kartan'):'Förstora kartan')};
function pause(){orbitDrag=null;if(mapOpen)$('#mapToggle').click();if(!state.started||state.dismounted||!$('#finished').classList.contains('hidden'))return;state.paused=!state.paused;if(!state.paused){stopJanneRecording();stopSoundPreview();}$('#pauseActionStatus').textContent='';held={};resetJoystick();updateStats();saveRide();$('#paused').classList.toggle('hidden',!state.paused);if(state.paused){$('#paused .pausecard').scrollTop=0;$('#resume').focus?.({preventScroll:true})}}
let hudAt=0,elapsed=0,accurate=0,chain=0,bonus=0,timingId=null,recorded=false;
const ridePrefs={visited:[],auto:false,steady:matchMedia('(prefers-reduced-motion: reduce)').matches,mute:false,best:0,rounds:0};
try{Object.assign(ridePrefs,JSON.parse(localStorage.getItem('mt-prefs-v1')))}catch{}
if(!Array.isArray(ridePrefs.visited))ridePrefs.visited=[];
if(Number.isFinite(ridePrefs.natureVolume))natureVolume=clamp(ridePrefs.natureVolume,0,1.25);
if(Number.isFinite(ridePrefs.hoofVolume))hoofVolume=clamp(ridePrefs.hoofVolume,0,1);
$('#natureVolume').value=Math.round(natureVolume*100);
$('#hoofVolume').value=Math.round(hoofVolume*100);
if(ridePrefs.audioMode==='native')useNativeMode(false);else useLayeredMode();
function storePrefs(){
 try{
   // Another tab may have discovered a place or finished a round since boot.
   let previous;
   try{previous=JSON.parse(localStorage.getItem('mt-prefs-v1'))}catch{}
   if(previous){
     const visits=Array.isArray(previous.visited)?previous.visited.filter(name=>places.some(p=>p[2]===name)):[];
     ridePrefs.visited=[...new Set([...visits,...ridePrefs.visited])];
     if(previous.firstVisit)ridePrefs.firstVisit={...ridePrefs.firstVisit,...previous.firstVisit};
     for(const key of ['first','triple','all'])if(previous[key]===true)ridePrefs[key]=true;
     for(const key of ['best','rounds'])if(Number.isSafeInteger(previous[key]))ridePrefs[key]=Math.max(ridePrefs[key],previous[key]);
   }
   localStorage.setItem('mt-prefs-v1',JSON.stringify(ridePrefs));
   return true;
 }catch{return false}
}
function rideTime(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function performanceSummary(){
 const time=rideTime(elapsed)+' i rörelse';
 if(!accurate)return time;
 return time+' · '+(accurate===1?'1 perfekt hopp':accurate+' perfekta hopp')+' · '+bonus+' bonuspoäng';
}
function updateStats(){
 if(freeRide){updateExcursions();$('#excursionNote').textContent=excursionGoal?'Pilen visar riktningen. Med stighjälp följer hästen den blå vägen runt hinder och stannar vid målet.':'Välj här eller tryck på en diamant på den stora kartan.'}
 const remaining=course.filter(o=>!o.done).length;
 $('#nextGoal').textContent=state.finished?'Du är i mål!':!remaining?'Rid hem till Janne vid stallet.':!ridePrefs.first?'Första hoppet · klara ditt första hinder':!ridePrefs.triple&&!ridePrefs.auto&&remaining+chain>=3?'Tre i rad · '+chain+'/3 perfekta hopp':remaining+' hinder kvar till hemritten';
 $('#places').textContent='Upptäckta platser · '+ridePrefs.visited.length+'/8'+(ridePrefs.visited.length?' — '+ridePrefs.visited.join(', '):' · Följ de blå diamanterna på kartan.');
 $('#stats').textContent=performanceSummary();
 const badges=[
   [ridePrefs.first,'Första hoppet'],[ridePrefs.triple,'Tre i rad'],[ridePrefs.rounds,'Hela leden'],[ridePrefs.all,'Full pott']
 ];
 const badgeList=$('#badges');
 badgeList.replaceChildren();
 for(const [earned,title] of badges){
   const badge=document.createElement('span');
   badge.textContent=(earned?'★ ':'☆ ')+title;
   badge.setAttribute('aria-label',title+(earned?', avklarat':', kvar'));
   if(earned)badge.classList.add('earned');
   badgeList.append(badge);
 }
 $('#record').textContent=ridePrefs.rounds?'Personbästa '+ridePrefs.best+' p · Ritt '+(ridePrefs.rounds+1):'Hoppa tolv hinder och rid hem till Janne';
}
function finishStats(){
 if(recorded)return;
 recorded=true;
 const best=score>ridePrefs.best;
 if(accurate===course.length)ridePrefs.all=true;ridePrefs.rounds++;ridePrefs.best=Math.max(score,ridePrefs.best);
 storePrefs();updateStats();
 const won=['Hela leden',ridePrefs.all?'Full pott':'',ridePrefs.triple?'Tre i rad':'',ridePrefs.first?'Första hoppet':''].filter(Boolean);
 $('#wonBadges').textContent='Dina märken · '+won.map(name=>'★ '+name.replaceAll(' ',' ')).join('   ');
 $('#result').textContent=(best?'Nytt personbästa! ':'')+performanceSummary();
}
for(const option of ['auto','steady']){
 const el=$('#'+option);el.checked=ridePrefs[option];
 el.onchange=()=>{ridePrefs[option]=el.checked;storePrefs()};
}
updateStats();
const ADVENTURE_KEY='magic-trail-ride-v11', FREE_KEY='magic-trail-free-v1';
let RIDE_KEY=ADVENTURE_KEY;
let lastRideText,saveIssue='';
function currentRide(){
 return {excursionGoal:freeRide?excursionGoal:'',guideOn,elapsed,chain,bonus,accurate,horse:horseKey,
   x:state.x,z:state.z,heading:stable.inside?stable.heading:state.heading,first:state.first,profile:!!state.profile,
   finished:state.finished,dismounted:state.dismounted,done:course.filter(o=>o.done).map(o=>o.id)};
}
function rideText(){
 try{return localStorage.getItem(RIDE_KEY)}catch{return undefined}
}
function saveRide(){
 if(!state.started||jumpPlan||jumpTime>=0||state.air>.05)return false;
 let issue='';
 try{
   const before=localStorage.getItem(RIDE_KEY);
   const text=JSON.stringify(currentRide());
   if(before!==lastRideText&&before!==text)issue='En annan flik har ändrat turen.';
   else{
     localStorage.setItem(RIDE_KEY,text);
     lastRideText=text;
   }
 }catch{issue='Ridturen kunde inte sparas på denna enhet.'}
 if(issue&&issue!==saveIssue)notice(issue+' Välj Spara i menyn för en filkopia.');
 saveIssue=issue;
 return !issue;
}
let savedRide=null;
function readRide(key){
 try{
   const r=JSON.parse(localStorage.getItem(key));
   if(!r||![r.x,r.z,r.heading].every(Number.isFinite)||Math.abs(r.x)>LIMIT||Math.abs(r.z)>LIMIT||!Array.isArray(r.done))return null;
   if(!Object.hasOwn(HORSES,r.horse))r.horse='maggie';
   if(key===FREE_KEY)Object.assign(r,{done:[],elapsed:0,chain:0,bonus:0,accurate:0,finished:false});
   return r;
 }catch{return null}
}
function rideSummary(r,free){
 if(!r)return free?'Utforska i egen takt':'Hoppa tolv hinder';
 const place=nearbyPlace(r.x,r.z)||(Math.hypot(r.x-FINISH.x,r.z-FINISH.z)<20?'Vid gården':'Ute i Toarp');
 return HORSES[r.horse].name+' · '+(free?place:r.done.length+'/12 hinder');
}
function startLabels(){
 const same=savedRide&&horseKey===savedRide.horse;
 $('#start').textContent=same?'Fortsätt med '+horseName():'Rid ut med '+horseName()+' →';
 $('#startHome').classList.toggle('hidden',!same);
 updateStats();
 if(freeRide)$('#record').textContent='Rid vart du vill i din egen takt';
 if(savedRide)$('#record').textContent='Sparad tur · '+rideSummary(savedRide,freeRide);
}
function chooseMode(free){
 freeRide=free;
 RIDE_KEY=free?FREE_KEY:ADVENTURE_KEY;
 lastRideText=rideText();
 savedRide=readRide(RIDE_KEY);
 document.body.classList.toggle('free-ride',free);
 for(const btn of document.querySelectorAll('[data-ride]')){
   const isFree=btn.dataset.ride==='free';
   btn.setAttribute('aria-pressed',String(isFree===free));
   btn.querySelector('small').textContent=rideSummary(readRide(isFree?FREE_KEY:ADVENTURE_KEY),isFree);
 }
 guideOn=!free;
 leftFarm=!!savedRide;
 setHorse(savedRide?.horse||horseKey);
 $('.course-hud').setAttribute('aria-label',free?'Fri ridning':'Hinderpoäng');
 $('#reset').textContent=free?'Till gården':'Till gården · behåll poäng';
 $('#switchHorseInfo').textContent=free?'Du återvänder till stallet och väljer häst.':'Du återvänder till stallet och behåller dina hinderpoäng.';
 $('#dismountNew').textContent=free?'Ny utflykt':'Ny hinderrunda';
 startLabels();
}
function restoreRide(){if(!savedRide)return;
 excursionGoal=freeRide&&excursionPoint(savedRide.excursionGoal)?savedRide.excursionGoal:'';
 guideOn=savedRide.guideOn??false;elapsed=Number(savedRide.elapsed)||0;chain=Number(savedRide.chain)||0;
 accurate=Number(savedRide.accurate)||0;bonus=Number(savedRide.bonus)||0;
 Object.assign(state,{x:savedRide.x,z:savedRide.z,heading:savedRide.heading,first:savedRide.first!==false,profile:!!savedRide.profile,gait:0,speed:0});recoverFencePosition();trailChoice=null;for(let o of course)o.done=savedRide.done.includes(o.id);score=course.reduce((n,o)=>n+(o.done?o.points:0),bonus);state.finished=savedRide.finished===true&&course.every(o=>o.done);if(savedRide.dismounted===true)setDismounted(true);camX=null;camHeading=state.heading;updateCameraButton();savedRide=null}
window.addEventListener('pagehide',saveRide);document.addEventListener('visibilitychange',()=>{if(document.hidden){if(stable.leading)stopLeading();if(!state.paused)pause();saveRide();syncHoofMedia()}else if(soundOn){if(audioMode==='native')startNative(false);else {ensureAudio();syncHoofMedia()}}});setInterval(saveRide,4000);
function saveAndExit(statusSelector){
 const status=$(statusSelector);
 if(jumpPlan||jumpTime>=0||state.air>.05){status.textContent='Fortsätt rida tills hästen har landat, pausa igen och spara.';return}
 if(!saveRide()||!storePrefs()){offerRideFile(status);return}
 state.started=false;state.paused=true;location.reload();
}
function switchHorseAtStable(){
 const status=$('#pauseActionStatus');
 if(jumpPlan||jumpTime>=0||state.air>.05){status.textContent='Landa först och pausa sedan igen för att byta häst.';return}
 // Return to the stable without resetting the completed obstacles or points.
 reset();leftFarm=true;Object.assign(state,{x:FINISH.x,z:FINISH.z,heading:-.13,gait:0,speed:0});camX=null;camHeading=state.heading;
 setDismounted(true);greetAtFarm(true);janneLookUntil=0;updateCourseHUD();saveRide();
 $('#stableActionStatus').textContent='Välj häst och tryck på Sitt upp igen.';
 $('#stableHorse').focus({preventScroll:true});
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();const saved=saveRide();state.paused=true;$('#error h2').textContent='Ridturen pausades';$('#error p').textContent=saved?'Ritten är sparad. Ladda om för att fortsätta.':'Det gick inte att spara nu. Vid omladdning används senaste sparade läget om det finns.';$('#error').classList.remove('hidden')});
$('#reload').onclick=()=>location.reload();
document.querySelectorAll('[data-ride]').forEach(btn=>btn.onclick=()=>chooseMode(btn.dataset.ride==='free'));
chooseMode(location.hash==='#utflykt');
if(location.hash==='#utflykt'){try{history.replaceState(null,'',location.pathname+location.search)}catch{}}
document.querySelectorAll('input[name="horse-start"]').forEach(r=>r.addEventListener('change',()=>{
 if(r.checked){setHorse(r.value);startLabels()}
}));
$('#stableHorse').onchange=()=>{if(state.dismounted){setHorse($('#stableHorse').value);stablePanel();saveRide();showHint('Du valde '+horseName())}};
$('#startHome').onclick=()=>beginRide(true);
$('#start').onclick=()=>beginRide(false);
function beginRide(newRide){
 if(rideText()!==lastRideText){
   chooseMode(freeRide);
   $('#record').textContent='Turen har ändrats i en annan flik. Kontrollera valet och tryck igen.';
   return;
 }
 if(savedRide&&(newRide||horseKey!==savedRide.horse)){
   if(!confirm('Ersätt '+(freeRide?'den fria turen':'äventyret')+' med en ny tur på '+horseName()+'? Det andra spelläget påverkas inte.'))return;
   savedRide=null;leftFarm=false;welcomed=false;
 }
 const freshStart=!savedRide;restoreRide();state.started=true;const firstSave=saveRide();$('#place').textContent=horseName()+' · '+(nearbyPlace(state.x,state.z)||(Math.hypot(state.x,state.z)<48?'Vid gården':'Ute i Toarp'));$('#welcome').classList.add('hidden');setSound(!ridePrefs.mute);greetAtFarm();if(soundOn&&!welcomed&&freshStart&&!state.dismounted)speakJanne(false,freeRide?'free':'adventure');drawMap();updateCourseHUD();refreshTrailUI();if(!firstSave)notice('Ritten kan inte sparas på denna enhet.');if(!state.dismounted){
   if(!ridePrefs.ridingTip)showHint(mobile?'Tryck Skritt för att börja rida':'Välj Skritt eller tryck 1 för att rida',4700);
   else if(freeRide&&excursionGoal)showHint('Mot '+excursionGoal+(guideOn?' · välj gångart':''),2300);
   else if(freeRide&&!ridePrefs.mapTip)showHint('Öppna kartan och välj en blå diamant',3500);
   else if(!freeRide&&!ridePrefs.first)showHint(ridePrefs.auto?'Hästen hoppar automatiskt':'Tryck på Hoppa när knappen blir grön',3500);
   else showHint('Välkommen tillbaka till Toarp, Helena',2000);
 }updateStableButton()};
$('#trailToggle').onclick=()=>{
 if(jumpPlan||jumpTime>=0)return;
 guideOn=!guideOn;routeVisualAt=-Infinity;
 outingRoute.reset();const blocked=guideOn&&!(freeRide&&excursionGoal)&&nearestTrail(state.x,state.z,true)?.d>4&&findTrail()===false;
 saveRide();manualTrail=0;trailChoice=null;trailSwitchAt=-Infinity;refreshTrailUI();if(!blocked)showHint(guideOn?(freeRide&&excursionGoal?'Följ den blå vägen · styr själv för att ta över':'Stighjälp på — styr vid korsningarna'):'Stighjälp av · styr själv');updateCourseHUD();drawMap()};$('#findTrail').onclick=findTrail;$('#trailTogglePause').onclick=()=>$('#trailToggle').click();
$('#finishContinue').onclick=leaveFinish;
$('#finishDismount').onclick=()=>setDismounted(true);
$('#finishNew').onclick=()=>resetCourse();
$('#stableDismount').onclick=()=>{if(!state.gait&&state.speed<.42&&!jumpPlan&&jumpTime<0)setDismounted(true)};
$('#mountAgain').onclick=()=>{janneLookUntil=0;$('#stableActionStatus').textContent='';setDismounted(false);$('#place').textContent=horseName();showHint('Välj en gångart för att rida vidare')};
$('#dismountNew').onclick=()=>{
 if(!state.finished&&score&&!confirm('Börja om och nollställa dina '+score+' poäng?'))return;
 resetCourse();
};
$('#excursion').onchange=e=>{
 chooseOuting(e.target.value);
 $('#excursionNote').textContent=excursionGoal?'Pilen visar riktningen. Med stighjälp följer hästen den blå vägen runt hinder och stannar vid målet.':'Välj ett utflyktsmål för att visa riktning och avstånd.';
 updateCourseHUD();drawMap();
};
$('#saveExit').onclick=()=>saveAndExit('#pauseActionStatus');
$('#finishFree').onclick=()=>{
 if(!saveRide()||!storePrefs()){offerRideFile($('#finishActionStatus'));return}
 // Return to the picker to preserve any existing free ride.
 location.hash='utflykt';state.started=false;location.reload();
};
$('#finishSaveExit').onclick=()=>saveAndExit('#finishActionStatus');
$('#stableSaveExit').onclick=()=>saveAndExit('#stableActionStatus');
$('#switchHorse').onclick=switchHorseAtStable;
$('#restartCourse').onclick=()=>{if(score&&!confirm('Starta om hinderbanan och nollställa poängen?'))return;resetCourse();$('#paused').classList.add('hidden');state.paused=false};$('#resume').onclick=()=>{pause();resumeGameSound()};$('#menu').onclick=pause;$('#reset').onclick=()=>{returnToJanne(true);pause()};$('#home').onclick=()=>returnToJanne(true);
const jumpButton=$('#jump');
// A second finger does not synthesize a click while another finger steers.
jumpButton.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&!e.isPrimary&&!jumpButton.disabled){
   e.preventDefault();resumeGameSound();jump();
 }
});
jumpButton.onclick=()=>{resumeGameSound();jump()};
$('#camera').onclick=()=>chooseCamera('saddle');$('#cameraTeam').onclick=()=>chooseCamera('team');$('#cameraSide').onclick=()=>chooseCamera('side');updateCameraButton();
// A thumb on the reins keeps the primary pointer. Browsers can drop the
// second finger's click, so apply the selected gait on contact as for jumps.
document.querySelectorAll('[data-gait]').forEach(b=>{
 const choose=()=>{selectGait(+b.dataset.gait);resumeGameSound()};
 b.onclick=choose;
 b.addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch'&&!e.isPrimary&&joyPointer!==null&&!state.paused&&!mapOpen&&!b.disabled){
     e.preventDefault();choose();
   }
 });
});
const joystick=$('#joystick'),joyKnob=$('#joyKnob');
function resetJoystick(){
 let p=joyPointer;joyPointer=null;stable.forward=0;joyX=0;joyLastGait=null;joyKnob.style.transform='translate(0px,0px)';joystick.classList.remove('active');
 if(p!==null&&joystick.hasPointerCapture(p))joystick.releasePointerCapture(p);
}
function moveJoystick(e){
 if(e.pointerId!==joyPointer||state.paused||!state.started)return;
 const rect=joystick.getBoundingClientRect(),r=Math.max(1,(rect.width-joyKnob.offsetWidth)/2-5);
 let dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2;
 let mag=Math.hypot(dx,dy);if(mag>r){dx*=r/mag;dy*=r/mag}
 joyKnob.style.transform='translate('+dx+'px,'+dy+'px)';
 const x=dx/r,y=-dy/r;
 // Widen the straight corridor during a vertical swipe, without a sudden
 // steering jump when the thumb moves diagonally out of it.
 const deadZone=.18+.32*Math.abs(y);
 joyX=Math.sign(x)*Math.pow(Math.max(0,(Math.abs(x)-deadZone)/(1-deadZone)),1.85);
 if(stable.leading){stable.forward=clamp((y-.1)/.9,0,1);return}
 // Vertical intent changes the gait. Releasing keeps the chosen gait, so long rides
 // do not require holding the thumb down.
 if(Math.abs(y)>.43&&Math.abs(y)>Math.abs(x)*1.45){
   let g=y<-.43?0:y>.84?3:y>.63?2:1;
   // Avoid bouncing between gaits if the thumb rests near a boundary.
   if(g>0&&joyLastGait>0&&Math.abs(g-joyLastGait)===1){
     const boundary=Math.max(g,joyLastGait)===3?.84:.63;
     if(Math.abs(y-boundary)<.04)g=joyLastGait;
   }
   if(g!==joyLastGait){joyLastGait=g;if(g!==state.gait){selectGait(g);resumeGameSound()}}
 }else joyLastGait=null;
}
joystick.addEventListener('pointerdown',e=>{if(joyPointer!==null||!state.started||state.paused)return;e.preventDefault();joyPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);joystick.classList.add('active');moveJoystick(e);resumeGameSound()});
joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer){e.preventDefault();moveJoystick(e)}});
for(let event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,e=>{if(e.pointerId===joyPointer)resetJoystick()});
const codes=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Digit0','Digit1','Digit2','Digit3','Space','KeyC','Escape','KeyH'];
window.addEventListener('keydown',e=>{if(!codes.includes(e.code)||!state.started||e.altKey||e.ctrlKey||e.metaKey)return;
 if((state.paused||mapOpen)&&e.code!=='Escape')return;
 if(e.code==='Escape'&&$('.map').classList.contains('expanded')){$('#mapToggle').click();return}
 if(stable.leading){if(e.code==='Escape'||e.code==='Space'){e.preventDefault();stopLeading();return}if(e.code==='KeyH')return}
 e.preventDefault();held[e.code]=true;if(e.repeat)return;if(e.code==='Escape'){pause();return}if(state.paused)return;if(['ArrowUp','KeyW'].includes(e.code))selectGait(state.gait+1);if(['ArrowDown','KeyS'].includes(e.code))selectGait(state.gait-1);if(e.code.startsWith('Digit'))selectGait(+e.code.slice(-1));if(e.code==='Space')jump();if(e.code==='KeyC')turnCamera();if(e.code==='KeyH')returnToJanne(true);resumeGameSound()});
window.addEventListener('keyup',e=>held[e.code]=false);window.addEventListener('blur',()=>{held={};resetJoystick()});
updateCourseHUD();refreshTrailUI();requestAnimationFrame(render);
// Cache the fixed topography while the rider chooses a horse, when possible.
if(typeof requestIdleCallback==='function'){
 requestIdleCallback(()=>{if(!state.started&&!mapCache&&!document.hidden)drawMap()});
}
if($('#start').textContent==='Förbereder ridturen…')$('#start').textContent='Rid ut med '+horseName();
$('#start').disabled=false;


if (window.visualViewport) {
  const viewport = window.visualViewport;
  const fitRide = () => document.documentElement.style.setProperty('--visible-height', viewport.height + 'px');
  viewport.addEventListener('resize', fitRide);
  fitRide();
}
