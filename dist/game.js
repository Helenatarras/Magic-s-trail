'use strict';
const $=s=>document.querySelector(s), canvas=$('#world');
const mobile=matchMedia('(pointer:coarse)').matches||window.innerWidth<700||/iPhone|iPad|Android/i.test(navigator.userAgent);
const originalGL=canvas.getContext('webgl',{alpha:true,antialias:!mobile,premultipliedAlpha:false,powerPreference:mobile?'low-power':'default'});
const software=!originalGL, ctx=software?canvas.getContext('2d',{alpha:false}):null;
const gl=originalGL||new Proxy({}, {get:(_,key)=>key==='getShaderParameter'||key==='getProgramParameter'?()=>true:()=>0});
if(software&&!ctx){$('#welcome').classList.add('hidden');$('#error').classList.remove('hidden');throw Error('Grafik saknas')}
const shader=(type,src)=>{let o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec3 c;uniform mat4 vp;uniform vec3 eye;varying vec3 col;varying float fog;uniform float waterMode;uniform float waterTime; void main(){gl_Position=vp*vec4(p,1.);float ripple=sin(p.x*.65+p.z*.8+waterTime*1.3)*sin(p.x*.25-p.z*.7-waterTime*.8);col=c+waterMode*vec3(.055,.075,.075)*max(0.,ripple);fog=1.-exp(-length(p-eye)*0.0040);}'));
gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 col;varying float fog;uniform vec3 fogColor;uniform vec3 lightColor;void main(){gl_FragColor=vec4(mix(col*lightColor,fogColor,clamp(fog,0.,.92)),1.);}'));
gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const loc={p:gl.getAttribLocation(prog,'p'),c:gl.getAttribLocation(prog,'c'),vp:gl.getUniformLocation(prog,'vp'),eye:gl.getUniformLocation(prog,'eye'),fogColor:gl.getUniformLocation(prog,'fogColor'),lightColor:gl.getUniformLocation(prog,'lightColor'),waterMode:gl.getUniformLocation(prog,'waterMode'),waterTime:gl.getUniformLocation(prog,'waterTime')};gl.enableVertexAttribArray(loc.p);gl.enableVertexAttribArray(loc.c);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
const PI=Math.PI,TAU=2*PI,sin=Math.sin,cos=Math.cos,clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),mix=(a,b,t)=>a+(b-a)*t;
let seed=5721;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const rgba=(r,g,b)=>[r/255,g/255,b/255],col=(c,f)=>c.map(x=>Math.min(1,x*f));
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,v)=>a.map(x=>x*v),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),norm=a=>mul(a,1/(length(a)||1));
let data=[],transform=null;
// Stream static vertices to compact typed chunks instead of retaining millions of boxed numbers.
let staticBuild=!software,staticChunks=[],staticChunk=new Float32Array(262140),staticUsed=0,chunkUsed=0;
function meshCount(){return staticBuild?staticUsed/6:data.length/6}
function vertex(p,c){if(software&&!transform)return;if(transform)p=transform(p);if(!staticBuild){data.push(...p,...c);return}if(chunkUsed===staticChunk.length){staticChunks.push(staticChunk);staticChunk=new Float32Array(262140);chunkUsed=0}staticChunk[chunkUsed++]=p[0];staticChunk[chunkUsed++]=p[1];staticChunk[chunkUsed++]=p[2];staticChunk[chunkUsed++]=c[0];staticChunk[chunkUsed++]=c[1];staticChunk[chunkUsed++]=c[2];staticUsed+=6}
function tri(a,b,c,base,light=true){if(software&&!transform)return;let n=norm(cross(sub(b,a),sub(c,a)));if(n[1]<-.1)n=mul(n,-1);const shade=light?.73+.24*Math.abs(dot(n,[.42,.84,.34])):1;let color=col(base,shade);vertex(a,color);vertex(b,color);vertex(c,color)}
function quad(a,b,c,d,base,light=true){tri(a,b,c,base,light);tri(a,c,d,base,light)}
function ell(x,y,z,rx,ry,rz,c,tilt=0,steps=12,rows=7){if((software||mobile)&&transform){steps=Math.min(steps,10);rows=Math.min(rows,6)}let P=(i,j)=>{let a=i*TAU/steps,b=j*PI/rows-PI/2;let yy=ry*sin(b),zz=rz*cos(b)*sin(a);return [x+rx*cos(b)*cos(a),y+yy*cos(tilt)-zz*sin(tilt),z+yy*sin(tilt)+zz*cos(tilt)]};for(let j=0;j<rows;j++)for(let i=0;i<steps;i++)quad(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1),col(c,.94+.15*(j/rows)))}
function tube(a,b,r1,r2,c,n=8){if(mobile)n=Math.min(n,6);const v=norm(sub(b,a)),u=norm(cross(v,Math.abs(v[1])>.86?[1,0,0]:[0,1,0])),w=cross(v,u);let P=(p,r,i)=>add(p,mul(add(mul(u,cos(i*TAU/n)),mul(w,sin(i*TAU/n))),r));for(let i=0;i<n;i++){quad(P(a,r1,i),P(a,r1,i+1),P(b,r2,i+1),P(b,r2,i),c);if(r2>0)tri(b,P(b,r2,i),P(b,r2,i+1),c);tri(a,P(a,r1,i+1),P(a,r1,i),c)}}
function box(x,y,z,w,h,d,c){let X=w/2,Z=d/2,a=[x-X,y,z-Z],b=[x+X,y,z-Z],cc=[x+X,y,z+Z],dd=[x-X,y,z+Z],e=add(a,[0,h,0]),f=add(b,[0,h,0]),g=add(cc,[0,h,0]),i=add(dd,[0,h,0]);quad(a,b,f,e,c);quad(b,cc,g,f,col(c,.9));quad(cc,dd,i,g,col(c,.95));quad(dd,a,e,i,col(c,.91));quad(e,f,g,i,col(c,1.09))}
// Landscape interpreted from the visible aerial map, not a survey or navigation aid.
// Local coordinates: positive X is west (the renderer faces north along +Z).
function geo(e,n){return [-e,n]}
const HOME={x:20,z:34,heading:1.35};
const FINISH={x:-.5,z:9,pathId:14};
function height(x,z){
 // Gentle south-facing slope, with hand-shaped rolling woodland terrain.
 let flat=clamp((Math.hypot(x,z)-36)/70,0,1);
 return (z*.018+2.3*sin(x*.016)+2.5*sin(z*.014)+1.4*cos((x-z)*.025)+.42*sin(x*.16)*cos(z*.13))*flat;
}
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
function meshHeight(x,z){let xx=Math.floor(x/5)*5,zz=Math.floor(z/5)*5,u=(x-xx)/5,v=(z-zz)/5;let a=height(xx,zz),b=height(xx,zz+5),c=height(xx+5,zz+5),d=height(xx+5,zz);return v>=u?a*(1-v)+b*(v-u)+c*u:a*(1-u)+c*v+d*(u-v)}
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
// Shared pink-grey gravel for the courtyard and its approach.
const yardGravel=rgba(158,149,143),trailFaces=[];
for(const path of paths){
 let q=path.pts,width=path.w*.5,rows=[];
 for(let i=0;i<q.length;i++){let before=q[Math.max(0,i-1)],after=q[Math.min(q.length-1,i+1)],v=norm([after[0]-before[0],0,after[1]-before[1]]),n=[v[2],-v[0]],p=q[i];rows.push({p,n})}
 const pos=(row,t)=>{let x=row.p[0]+row.n[0]*t,z=row.p[1]+row.n[1]*t;return [x,Math.max(meshHeight(x,z),height(x,z))+.16,z]};
 for(let i=0;i<rows.length-1;i++){let a=rows[i],b=rows[i+1],base=path.road?rgba(151,149,137):path.yard?yardGravel:rgba(153,115,75),c=col(base,.96+.045*sin(i*.27));let full=[pos(a,-width),pos(b,-width),pos(b,width),pos(a,width)];trailFaces.push({points:full,c,centre:[(a.p[0]+b.p[0])/2,(a.p[1]+b.p[1])/2]});
  // Subdividing across the width prevents the road from being buried under hills.
  for(let j=0;j<5;j++){let lo=mix(-width,width,j/5),hi=mix(-width,width,(j+1)/5);quad(pos(a,lo),pos(b,lo),pos(b,hi),pos(a,hi),c,false)}
 }
}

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
const groundColor=rgba(88,115,57),moss=rgba(86,106,52),grass=rgba(109,141,72),bark=rgba(94,71,44),brownbark=rgba(91,70,53),greens=[rgba(44,83,56),rgba(52,98,63),rgba(64,107,55),rgba(74,114,62),rgba(89,122,61)],beech=[rgba(103,133,61),rgba(128,142,58),rgba(80,113,49),rgba(154,137,64)];
for(let x=-285;x<285;x+=5)for(let z=-285;z<285;z+=5){let open=pasture(x,z)||farmyard(x,z),base=col(clearcut(x,z)?rgba(143,125,83):open?grass:moss,.86+.22*rand()+.06*sin(x*.1+z*.08));quad(ground(x,z),ground(x,z+5),ground(x+5,z+5),ground(x+5,z),base,false)}
function fir(x,z,h){
 let start=meshCount(),y=height(x,z),c=greens[Math.floor(rand()*greens.length)];
 tube([x,y,z],[x,y+h*.94,z],.18+h*.009,.06,brownbark,7);
 let trunkEnd=meshCount();
 for(let i=0;i<5;i++){let k=i/5,yy=y+h*(.38+k*.46),r=h*(.19*(1-k)+.04),top=[x,y+h*(.62+k*.38),z],ang=rand()*6.28,n=8;
  for(let j=0;j<n;j++){let a=ang+j*TAU/n,b=ang+(j+1)*TAU/n,p=[x+r*cos(a),yy+(j%2?.02:-.16),z+r*sin(a)],q=[x+r*cos(b),yy+((j+1)%2?.02:-.16),z+r*sin(b)];tri(p,q,top,col(c,.82+rand()*.32));tri([x,yy+.15,z],q,p,col(c,.63))}
 }
 let tree=[x,z,h,0];forests.push(tree);treeRanges.push({tree,start,trunkEnd,end:meshCount()});obstacles.push({x,z,r:.55})
}
function leafTree(x,z,h){
 let start=meshCount(),y=height(x,z),c=beech[Math.floor(rand()*beech.length)];
 tube([x,y,z],[x+.22,y+h*.82,z],.28,.10,rgba(117,113,90),7);let trunkEnd=meshCount();
 for(let i=0;i<4;i++){let a=rand()*TAU,r=h*.14,xx=x+sin(a)*r,zz=z+cos(a)*r,yy=y+h*(.74+rand()*.12);tube([x,y+h*.59,z],[xx,yy,zz],.12,.06,bark,5);ell(xx,yy,zz,h*.19,h*.15,h*.19,col(c,.87+.23*rand()),0,7,4)}
 ell(x,y+h*.89,z,h*.20,h*.14,h*.19,c,0,8,4);
 let tree=[x,z,h,1];forests.push(tree);treeRanges.push({tree,start,trunkEnd,end:meshCount()});obstacles.push({x,z,r:.6})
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
 let trim=kind==='stable'?rgba(65,67,61):rgba(230,229,211),glass=rgba(39,48,44);
 for(let side of [-1,1])for(let u=-X+2;u<X-1;u+=kind==='stable'?5.4:kind==='red'?6.1:4.2){let v=side*(Z+.035),bottom=kind==='stable'?h*.42:h*.31,top=kind==='stable'?h*.66:h*.67,half=kind==='stable'?.55:kind==='red'?1.35:.66;
  // Leave the doorway clear rather than drawing a window behind it.
  let doorSide=kind==='red'?-1:1;if(side===doorSide&&Math.abs(u-clamp(doorX,-X+1,X-1))<half+.9)continue;
  faces.push([[P(u-half-.12,bottom-.12,v),P(u+half+.12,bottom-.12,v),P(u+half+.12,top+.12,v),P(u-half-.12,top+.12,v)],trim]);
  v=side*(Z+.05);faces.push([[P(u-half,bottom,v),P(u+half,bottom,v),P(u+half,top,v),P(u-half,top,v)],glass]);
  if(kind!=='stable')faces.push([[P(u-.035,bottom,v+side*.01),P(u+.035,bottom,v+side*.01),P(u+.035,top,v+side*.01),P(u-.035,top,v+side*.01)],trim]);
 }
 let u=clamp(doorX,-X+1,X-1),doorSide=kind==='red'?-1:1,v=doorSide*(Z+.07),door=kind==='stable'?rgba(42,44,40):kind==='red'?rgba(153,187,172):rgba(71,58,47);
 if(kind==='stable'){
  // The stable entrance has a gently arched top in the reference photographs.
  const arch=(v,width,top,bottom)=>{let spring=top-width,ps=[P(u-width,bottom,v),P(u+width,bottom,v)];for(let i=0;i<=8;i++){let t=PI*i/8;ps.push(P(u+width*cos(t),spring+width*sin(t),v))}return ps};
  faces.push([arch(v,.78,h*.8,0),trim]);v=doorSide*(Z+.085);faces.push([arch(v,.70,h*.78,.02),door]);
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
function house(e,n,w,d,h,wall,roof,doorX=0,kind='generic',angle=0){let [x,z]=geo(e,n),b={x,z,w,d,h,wall,roof,doorX,kind,angle};b.faces=buildingFaces(b);buildings.push(b);for(let [ps,c] of b.faces)for(let i=1;i<ps.length-1;i++)tri(ps[0],ps[i],ps[i+1],c,false);obstacles.push({x,z,rx:w/2+.6,rz:d/2+.6,angle})}
// White stable wing, red timber wing and separate white dwelling.
house(-7,6,9,28,3.7,rgba(226,224,208),rgba(112,117,112),3,'stable');
house(3,15,20,8,3.7,rgba(151,57,45),rgba(112,117,112),4,'red');
house(24,-7,11,17,4.2,rgba(231,231,211),rgba(65,62,56),-3,'home',.42);
// The aerial view and garden photographs show a lower adjoining wing on the dwelling.
house(28,-16,10,6,2.7,rgba(231,231,211),rgba(65,62,56),0,'home',.20);
house(3,-15,10,7,2.6,rgba(226,224,208),rgba(100,104,97),0,'outbuilding');
// Terrain-following yard and oval sand riding area west of the farm.
const surfaceFaces=[];
function surface(ps,c){let pts=ps.map(([x,z])=>[x,Math.max(height(x,z),meshHeight(x,z))+.06,z]),centre=ps.reduce((a,p)=>[a[0]+p[0]/ps.length,a[1]+p[1]/ps.length],[0,0]);surfaceFaces.push({points:pts,c,centre});for(let i=1;i<pts.length-1;i++)tri(pts[0],pts[i],pts[i+1],c,false)}
let gravel=yardGravel;
// Gravel is concentrated in the open courtyard, leaving the house garden green.
for(let x=-15;x<3;x+=3)for(let z=-7;z<11;z+=3)surface([[x,z],[x+3,z],[x+3,z+3],[x,z+3]],col(gravel,.97+.035*sin(x*2+z)));
for(let i=0;i<48;i++){let a=i*TAU/48,b=(i+1)*TAU/48,E=(t,r)=>[ARENA.x+cos(t)*ARENA.rx*r,ARENA.z+sin(t)*ARENA.rz*r];for(let j=0;j<4;j++){let lo=j/4,hi=(j+1)/4,c=rgba(184+(i%3)*3,161,119);surface([E(a,lo),E(a,hi),E(b,hi),E(b,lo)],c)}}
function fence(x1,z1,x2,z2){fences.push([x1,z1,x2,z2]);let n=Math.ceil(Math.hypot(x2-x1,z2-z1)/4);for(let i=0;i<=n;i++){let t=i/n,x=mix(x1,x2,t),z=mix(z1,z2,t),y=height(x,z);box(x,y,z,.16,1.23,.16,rgba(119,100,67));if(i<n){let t2=(i+1)/n,xx=mix(x1,x2,t2),zz=mix(z1,z2,t2),yy=height(xx,zz);for(let h of [.45,.93])tube([x,y+h,z],[xx,yy+h,zz],.045,.045,rgba(134,117,77),5)}}}
// Fence the central pasture while leaving gates and game paths open.
function fenceGeo(a,b){fence(...geo(...a),...geo(...b))}
const southFence=fieldPolygons[0];
for(let i=0;i<southFence.length;i++){if(i===0||i===8||i===14)continue;let a=southFence[i],b=southFence[(i+1)%southFence.length];fence(...a,...b)}
for(let i=0;i<22;i++){if(i===4||i===5||i===6)continue;let a=i*TAU/22,b=(i+1)*TAU/22;fence(ARENA.x+cos(a)*(ARENA.rx+.65),ARENA.z+sin(a)*(ARENA.rz+.65),ARENA.x+cos(b)*(ARENA.rx+.65),ARENA.z+sin(b)*(ARENA.rz+.65))}
// A dozen cross-country obstacles, laid perpendicular to existing riding tracks.
// Streams flow along irregular banks through the forest into woodland pools.
// Water sits just above the local terrain mesh, with a continuous ribbon and shoreline.
const waterStart=meshCount(),waterFaces=[],waterSet=new Set();
function waterFace(points,c){let centre=points.reduce((a,p)=>[a[0]+p[0]/points.length,a[1]+p[2]/points.length],[0,0]);let item={points,c,centre};waterFaces.push(item);waterSet.add(item);for(let i=1;i<points.length-1;i++)tri(points[0],points[i],points[i+1],c,false)}
function waterPoint(x,z,h=.23){return [x,Math.max(height(x,z),meshHeight(x,z))+h,z]}
for(let w of waterways){
 const rows=w.pts.map((p,i)=>{let a=w.pts[Math.max(0,i-1)],b=w.pts[Math.min(w.pts.length-1,i+1)],v=norm([b.x-a.x,0,b.z-a.z]);return {...p,ux:v[2],uz:-v[0]}});
 const P=(p,u,h=.23)=>waterPoint(p.x+p.ux*u,p.z+p.uz*u,h);
 for(let i=0;i<rows.length-1;i++){let a=rows[i],b=rows[i+1];
  for(let sign of [-1,1]){waterFace([P(a,sign*a.w,.24),P(b,sign*b.w,.24),P(b,sign*(b.w+.45),.18),P(a,sign*(a.w+.45),.18)],col(rgba(103,99,69),.90+.13*sin(i*.7)));waterFace([P(a,sign*(a.w-.23),.249),P(b,sign*(b.w-.23),.249),P(b,sign*b.w,.245),P(a,sign*a.w,.245)],rgba(78,117,108))}
  for(let k=0;k<4;k++){let l=mix(-1,1,k/4)*.79,r=mix(-1,1,(k+1)/4)*.79,c=col(rgba(64,127,140),.88+.20*sin(i*.25+k*1.6));waterFace([P(a,l*a.w,.25),P(b,l*b.w,.25),P(b,r*b.w,.25),P(a,r*a.w,.25)],c)}
  if(i%3===0){let l=.48*sin(i*1.7),r=l+.15;waterFace([P(a,l*a.w,.263),P(b,(l+.04)*b.w,.263),P(b,(r+.04)*b.w,.263),P(a,r*a.w,.263)],rgba(143,183,181))}
  if(i%4===0){let sign=i%8?1:-1,x=a.x+a.ux*sign*(a.w+.32),z=a.z+a.uz*sign*(a.w+.32),y=Math.max(height(x,z),meshHeight(x,z))+.06;let c=rgba(122,126,112);waterFace([[x-.22,y,z-.18],[x+.22,y,z-.12],[x+.17,y+.20,z+.16],[x-.17,y+.12,z+.19]],c)}
 }
}
for(let p of ponds){
 let N=32,point=(i,r,h)=>{let a=i*TAU/N,edge=1+.09*sin(a*3+1)+.06*cos(a*5),x=p.x+p.rx*cos(a)*edge*r,z=p.z+p.rz*sin(a)*edge*r;return waterPoint(x,z,h)};
 for(let i=0;i<N;i++){for(let j=0;j<4;j++){let lo=j/4,hi=(j+1)/4;waterFace([point(i,lo,.276),point(i+1,lo,.276),point(i+1,hi,.276),point(i,hi,.276)],col(rgba(64,117,126),.95+.13*sin(i*.6+j)))}waterFace([point(i,1,.277),point(i+1,1,.277),point(i+1,1.10,.17),point(i,1.10,.17)],rgba(99,114,77))}
}
const waterEnd=meshCount();
// Woodland hunting stands with platforms, sloping roofs, railings and ladders.
const scenicFaces=[],scenicCentres=[];
function sceneryFace(ps,c){scenicFaces.push({points:ps,c,centre:ps.reduce((a,p)=>[a[0]+p[0]/ps.length,a[1]+p[2]/ps.length],[0,0]),elevation:ps.reduce((sum,p)=>sum+p[1],0)/ps.length});for(let i=1;i<ps.length-1;i++)tri(ps[0],ps[i],ps[i+1],c,false)}
for(let w of waterways){for(let i=2;i<w.pts.length-2;i+=2){let p=w.pts[i],a=w.pts[i-1],b=w.pts[i+1],v=norm([b.x-a.x,0,b.z-a.z]);for(let sign of [-1,1]){let off=p.w+.45+.18*sin(i*1.71+sign),x=p.x+v[2]*sign*off,z=p.z-v[0]*sign*off;if(nearPath(x,z,1.0))continue;let y=Math.max(height(x,z),meshHeight(x,z))+.06;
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
// Small natural wooden finish flags by the stable entrance.
for(let [x,z] of [[-2.25,10],[-.65,7]]){let y=height(x,z);sceneryBox(x,y,z,.095,2.1,.095,rgba(101,77,51));for(let i=0;i<3;i++)for(let j=0;j<2;j++){let a=x+i*.22,b=y+1.6+j*.22;sceneryFace([[a,b,z],[a+.22,b,z],[a+.22,b+.22,z],[a,b+.22,z]],(i+j)%2?rgba(55,78,43):rgba(240,219,168))}}
for(let [x,z] of [[69,48],[117,89],[145,-67],[-94,48],[-174,-110],[202,163]]){let y=height(x,z),wood=rgba(103,86,59);scenicCentres.push({x,z});for(let a of [-1,1])for(let b of [-1,1])sceneryBox(x+a*.8,y,z+b*.8,.16,3.8,.16,wood);sceneryBox(x,y+3.6,z,2.1,.17,2.1,wood);for(let a of [-1,1]){sceneryBox(x+a*.99,y+3.78,z,.12,.87,2.1,wood);sceneryBox(x+a*.99,y+4.4,z,.12,1.1,.12,wood)}sceneryBox(x,y+3.78,z+.99,2.1,.87,.12,wood);sceneryBox(x,y+5.45,z,2.45,.14,2.40,rgba(74,76,61));for(let a of [-1,1])sceneryBox(x+a*.31,y,z-1.10,.11,3.65,.11,wood);for(let h=.32;h<3.6;h+=.38)sceneryBox(x,y+h,z-1.10,.72,.10,.10,wood)}
house(-90,64,5,4,2.4,rgba(142,70,53),rgba(70,80,74),0);house(108,96,6,5,2.8,rgba(142,70,53),rgba(80,82,72),0);house(-160,-102,6,5,2.8,rgba(155,122,78),rgba(78,75,60),0);
const obstacleKinds={
 log:{name:'Fallen trädstam',points:100,depth:.43,clear:.77},
 double:{name:'Stockhög',points:150,depth:.76,clear:1.01},
 stream:{name:'Bäck',points:150,depth:1.19,clear:.32},
 stone:{name:'Stengärde',points:125,depth:.49,clear:.78},
 brush:{name:'Rishinder',points:120,depth:.57,clear:.96},
 coop:{name:'Fasanhus',points:125,depth:.73,clear:.93},
 table:{name:'Timrat bord',points:150,depth:.91,clear:.99},
 ditch:{name:'Torrgrav',points:100,depth:1.04,clear:.33}
};
function makeCourseObstacle(pathId,target,kind){
 const g=crossing(pathId,target),{x,z}=g;
 let o={...obstacleKinds[kind],...g,kind,pathId,id:course.length+1,faces:[],done:false};
 course.push(o);
 // A common mesh is used by both the WebGL and the compatible Canvas renderer.
 const P=(u,v,h=0)=>{let xx=x+o.ux*u+o.nx*v,zz=z+o.uz*u+o.nz*v;return [xx,Math.max(height(xx,zz),meshHeight(xx,zz))+h,zz]};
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
// Static geometry uploaded once.
const staticBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);const staticCount=staticUsed/6;
if(!software){gl.bufferData(gl.ARRAY_BUFFER,staticUsed*4,gl.STATIC_DRAW);let offset=0;for(let chunk of staticChunks){gl.bufferSubData(gl.ARRAY_BUFFER,offset,chunk);offset+=chunk.byteLength}if(chunkUsed)gl.bufferSubData(gl.ARRAY_BUFFER,offset,staticChunk.subarray(0,chunkUsed))}
staticBuild=false;staticChunks=[];staticChunk=null;data=[];
const dynamicBuffer=gl.createBuffer();
const state={...HOME,gait:0,speed:0,distance:0,phase:0,air:0,bend:0,roll:0,turnRate:0,first:true,started:false,paused:false,finished:false,dismounted:false};
const gaitNames=['Halt','Skritt','Trav','Galopp'],gaitSpeed=[0,1.8,4.4,8.5],gaitFrequency=[0,.88,1.45,1.54];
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
 if(!HORSES[key])return;
 horseKey=key;camX=null;
 document.querySelectorAll('input[name="horse-start"]').forEach(r=>r.checked=r.value===key);
 $('#stableHorse').value=key;
 $('#finishText').textContent='Du och '+horseName()+' har klarat alla tolv hinder och ridit hem tillsammans. Janne väntar vid stallet.';
 $('#finishDismount').firstChild.textContent='Hoppa av '+horseName()+' ';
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
function animalPose(a,base=false){
 let t=natureClock*(a.near?.06:a.type==='moose'?.095:a.type==='boar'?.13:.17)+a.phase,r=a.near?1.6:a.type==='hare'?3.2:a.type==='moose'?5.4:a.type==='boar'?3.0:4.4,x=a.x+sin(t)*r,z=a.z+cos(t*.83)*r,d=Math.hypot(x-state.x,z-state.z);
 if(!base){x+=a.avoidX||0;z+=a.avoidZ||0}
 return {a,x,z,y:Math.max(height(x,z),meshHeight(x,z)),h:Math.atan2(cos(t),-.83*sin(t*.83)),moving:natureClock*(a.type==='hare'?3.6:a.type==='moose'?1.5:2.0)+a.phase};
}
function animalMesh(p){
 let {a,x,z,y,h,moving}=p,cp=cos(h),sp=sin(h);
 let scale=a.scale||1;
 transform=q=>[x+(q[0]*cp+q[2]*sp)*scale,y+q[1]*scale,z+(-q[0]*sp+q[2]*cp)*scale];
 if(a.type==='moose'){
   // Tall shoulders, humped back, long legs, broad muzzle and palmated antlers.
   let fur=rgba(90,73,55),shoulder=rgba(76,60,45),legs=rgba(128,115,91),dark=rgba(58,46,36),antler=rgba(179,154,112);
   ell(0,1.66,-.16,.41,.42,.90,fur,0,9,5);ell(0,1.81,.42,.43,.53,.52,shoulder,-.12,9,5);
   ell(0,1.89,.83,.28,.52,.33,fur,.36,9,5);ell(0,2.13,1.07,.23,.25,.49,fur,.22,9,5);
   ell(0,1.99,1.40,.23,.19,.31,dark,.15,9,5);ell(0,1.72,.87,.10,.25,.10,dark,.12,7,4);
   ell(0,1.60,-1.03,.10,.11,.08,dark,0,6,4);
   for(let side of [-1,1]){
     ell(side*.216,2.20,1.16,.031,.033,.026,dark,0,6,3);
     tube([side*.13,2.24,.84],[side*.49,2.50,.75],.096,.021,fur,6);
     if(a.antlers){
       let root=[side*.19,2.29,.95],branch=[side*.45,2.59,.77],palm=[side*.73,2.83,.77];
       tube(root,branch,.062,.047,antler,6);tube(branch,palm,.051,.035,antler,6);
       // A broad flat palm with separated upright tines, not deer-like forks.
       ell(side*.74,2.80,.74,.28,.105,.27,antler,0,8,4);
       for(let j=0;j<4;j++){let base=[side*(.56+j*.13),2.82,.74+(j%2?.13:-.13)],tip=[side*(.62+j*.17),3.10+.09*sin(j*1.6),.74+(j%2?.20:-.20)];tube(base,tip,.05,.011,antler,5)}
     }
     for(let front of [-1,1]){
       let zz=front===1?.59:-.65,off=(side+front)*1.57,b=.20*sin(moving+off),k=.11*Math.max(0,cos(moving+off));
       tube([side*.25,1.59,zz],[side*.24,.83,zz+b*.45],.115,.067,fur,6);
       tube([side*.24,.83,zz+b*.45],[side*.24,.12+k,zz+b],.067,.046,legs,6);
       ell(side*.24,.065+k,zz+b+.025,.082,.068,.12,dark,0,6,3);
     }
   }
 } else if(a.type==='boar'){
   // Low dark body, bristly shoulder ridge, pointed snout and small tusks.
   let young=scale<.7,fur=young?rgba(158,112,65):rgba(77,65,56),dark=rgba(48,43,38),snout=rgba(116,93,76);
   let dip=.06*sin(moving*.7);
   ell(0,.62,-.09,.34,.39,.69,fur,0,10,5);ell(0,.70,.38,.35,.42,.37,col(fur,.86),0,9,5);
   ell(0,.46+dip,.68,.26,.27,.39,fur,.28,9,5);ell(0,.26+dip,.98,.15,.13,.25,snout,.30,8,4);ell(0,.22+dip,1.16,.14,.10,.05,dark,0,7,4);
   tube([0,.66,-.71],[.09,.83,-.93],.035,.010,dark,5);
   for(let side of [-1,1]){
     tube([side*.18,.73,.60],[side*.28,1.00,.47],.112,.014,fur,6);ell(side*.236,.52+dip,.79,.026,.025,.025,dark,0,6,3);
     if(!young)tube([side*.13,.20+dip,.89],[side*.22,.39+dip,1.01],.035,.008,rgba(218,203,166),5);
     for(let front of [-1,1]){let z=front*.43,b=.11*sin(moving+(side+front)*1.57),k=.055*Math.max(0,cos(moving+(side+front)*1.57));tube([side*.21,.48,z],[side*.21,.08+k,z+b],.082,.041,dark,6);ell(side*.21,.055+k,z+b+.02,.062,.05,.08,dark,0,6,3)}
   }
   if(young){for(let side of [-1,1])for(let i=0;i<3;i++){let yy=.61+i*.12,xx=side*(.33-i*.045);tube([xx,yy,-.55],[xx,yy,.26],.027,.023,rgba(215,175,105),5)}}
   else for(let j=0;j<7;j++){let zz=-.28+j*.12;tri([-.07,.97,zz-.07],[.07,.97,zz-.07],[0,1.13+.08*sin(j*.7),zz+.04],dark,false)}
 } else if(a.type==='deer'){
   let fur=rgba(151,111,65),dark=rgba(89,66,43),cream=rgba(220,205,172);
   ell(0,.84,-.03,.22,.24,.53,fur,0,10,5);ell(0,.83,-.42,.23,.23,.24,fur,0,9,5);ell(0,1.08,.35,.15,.36,.19,col(fur,1.05),.4,8,5);ell(0,1.42,.54,.12,.15,.25,fur,-.12,8,5);ell(0,1.35,.73,.11,.08,.08,dark,0,7,4);ell(0,.87,-.59,.13,.11,.05,cream,0,7,4);
   for(let s of [-1,1]){ell(s*.105,1.45,.62,.021,.024,.021,dark,0,6,3);tube([s*.07,1.5,.42],[s*.21,1.73,.39],.066,.015,fur,6);for(let f of [-1,1]){let off=(s+f)*1.57,zz=f*.34,b=.10*sin(moving+off),k=.10*Math.max(0,cos(moving+off));tube([s*.15,.80,zz],[s*.15,.38,zz+b*.6],.065,.038,fur,6);tube([s*.15,.38,zz+b*.6],[s*.15,.04+k,zz+b],.038,.029,col(dark,1.1),6);ell(s*.15,.045+k,zz+b,.042,.042,.056,dark,0,6,3)}}
 } else if(a.type==='fox'){
   let red=rgba(181,83,40),dark=rgba(60,47,38),cream=rgba(229,212,182);
   ell(0,.37,0,.14,.18,.36,red,0,10,6);ell(0,.44,.28,.14,.16,.17,red,0,9,5);ell(0,.47,.43,.09,.08,.16,red,.10,7,4);ell(0,.45,.56,.05,.04,.055,dark,0,6,4);ell(0,.36,.35,.10,.08,.15,cream,0,7,4);
   ell(.04,.32,-.53,.145,.122,.31,red,-.18,9,5);ell(.05,.29,-.77,.10,.09,.13,cream,-.18,7,4);
   for(let side of [-1,1]){tube([side*.09,.53,.27],[side*.12,.72,.24],.077,.009,red,5);ell(side*.103,.49,.39,.023,.02,.023,dark,0,6,3);for(let f of [-1,1]){let z=f*.22+sin(moving+side+f)*.075;tube([side*.105,.32,f*.22],[side*.105,.035,z],.05,.034,dark,5)}}
 } else {
   let fur=rgba(126,114,87),light=rgba(204,190,154),dark=rgba(49,44,36);
   ell(0,.21,-.03,.13,.15,.20,fur,0,8,5);ell(0,.28,.12,.102,.105,.115,fur,0,8,5);ell(0,.17,-.23,.07,.07,.055,light,0,7,4);for(let side of [-1,1]){tube([side*.048,.34,.105],[side*.065,.56,.04],.035,.013,fur,6);ell(side*.092,.31,.16,.018,.018,.018,dark,0,6,4);ell(side*.10,.055,-.09,.061,.045,.095,fur,0,6,4)}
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
function birdPoses(){let out=[];for(let j=0;j<birdHomes.length;j++){let home=birdHomes[j];if(Math.hypot(state.x-home[0],state.z-home[1])>115)continue;for(let i=0;i<5;i++){let type=BIRD_TYPES[j*5+i],t=natureClock*(type[1]>2?.075:.15)+j*2+i*1.25,x=home[0]+sin(t)*(12+i*4),z=home[1]+cos(t)*(11+i*3),y=height(x,z)+(type[1]>2?23:8+i*1.5)+.85*sin(t*.8+i);out.push({x,y,z,type,h:Math.atan2(cos(t),-sin(t)),flap:sin(natureClock*(type[1]>2?3:7)+i*2)})}}return out}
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
function nearbyWildlife(){return wildlife.map(animalPose).filter(p=>Math.hypot(p.x-state.x,p.z-state.z)<(mobile?62:85))}
const visitors=[{path:1,start:23,span:6,side:-3.1,type:'walker',coat:rgba(60,102,121)},{path:2,start:100,span:25,side:2.9,type:'rider',coat:rgba(157,111,70)},{path:5,start:160,span:18,side:2.8,type:'rider',coat:rgba(81,112,86)},{path:3,start:24,span:20,side:-2.7,type:'walker',coat:rgba(139,87,68)},{path:6,start:22,span:19,side:2.8,type:'walker',coat:rgba(64,93,105)},{path:4,start:38,span:24,side:-2.8,type:'rider',coat:rgba(87,99,128)}];
function visitorPoses(all=false,base=false){
 let out=[];for(let a of visitors){let pts=paths[a.path].pts,t=natureClock*(a.type==='rider'?.8:.40)+a.start,q=Math.max(1,Math.min(pts.length-2,a.start-a.span*.35+a.span*.5*(1+sin(t*.07)))),i=Math.floor(q),u=q-i,p=pts[i],b=pts[i+1],dx=b[0]-p[0],dz=b[1]-p[1],h=Math.atan2(dx,dz);
 let side=a.side+(base?0:Math.sign(a.side)*(a.avoidSide||0)),x=mix(p[0],b[0],u)+cos(h)*side,z=mix(p[1],b[1],u)-sin(h)*side;
 if(all||Math.hypot(x-state.x,z-state.z)<(mobile?57:95))out.push({a,x,z,y:height(x,z),h:h+(cos(t*.07)<0?PI:0),moving:natureClock*(a.type==='rider'?4:6)});
 }return out
}
function visitorMesh(p){let {a,x,y,z,h,moving}=p,cp=cos(h),sp=sin(h);transform=q=>[x+q[0]*cp+q[2]*sp,y+q[1],z-q[0]*sp+q[2]*cp];let trousers=rgba(66,70,64),skin=rgba(200,158,121),shoe=rgba(50,44,37);
 function human(X,Y,Z,rider){ell(X,Y+.98,Z,.22,.33,.15,a.coat,0,9,5);ell(X,Y+1.43,Z,.105,.14,.105,skin,0,8,5);ell(X,Y+1.52,Z,.12,.09,.13,rgba(60,60,52),0,8,4);for(let k of [-1,1]){let b=.19*sin(moving+k*1.57);tube([X+k*.11,Y+.72,Z],[X+k*(rider?.34:.12),rider?Y+.20:Y+.38,Z+b],.085,.06,trousers,6);tube([X+k*(rider?.34:.12),rider?Y+.20:Y+.38,Z+b],[X+k*(rider?.35:.12),rider?Y-.16:Y+.02,Z+b*.6],.058,.047,shoe,6);tube([X+k*.20,Y+1.17,Z],[X+k*.25,Y+.79,Z+(rider?.25:-b)],.065,.047,a.coat,6)}}
 if(a.type==='walker'){human(0,0,0,false);let xx=.79,zz=.87,fur=rgba(153,108,66);ell(xx,.39,zz,.15,.19,.33,fur,0,8,5);ell(xx,.54,zz+.31,.105,.12,.15,fur,0,8,5);ell(xx,.50,zz+.43,.075,.075,.10,shoe,0,7,4);for(let k of [-1,1])for(let f of [-1,1])tube([xx+k*.11,.36,zz+f*.23],[xx+k*.11,.035,zz+f*.23+.065*sin(moving+k+f)],.045,.027,fur,5);tube([xx,.45,zz-.31],[xx,.70,zz-.47],.044,.015,fur,5);tube([.25,.78,.02],[xx,.53,zz+.15],.011,.011,rgba(86,69,48),4)}
 else {let coat=rgba(111,95,80),mane=rgba(55,50,45);ell(0,1.26,-.1,.37,.45,.82,coat,0,10,6);ell(0,1.66,.58,.21,.53,.27,coat,.53,9,5);ell(0,1.99,.92,.17,.22,.32,coat,.16,9,5);for(let k of [-1,1])for(let f of [-1,1]){let b=.16*sin(moving+k+f);tube([k*.25,1.14,f*.56],[k*.25,.55,f*.56+b],.095,.055,coat,6);tube([k*.25,.55,f*.56+b],[k*.25,.03,f*.56+b*.65],.055,.045,mane,6)}tube([0,1.40,-.79],[0,.58,-1.03],.09,.042,mane,6);ell(0,1.61,-.04,.42,.12,.37,mane,0,8,4);human(0,1.01,-.05,true)}
 transform=null;
}
const JANNE={x:3.2,z:7.7};
let leftFarm=false,welcomed=false;
function janneMesh(){
 let x=JANNE.x,z=JANNE.z,y=height(x,z),dx=state.x-x,dz=state.z-z,dist=Math.hypot(dx,dz),h=dist<35?Math.atan2(dx,dz):-1.9,cp=cos(h),sp=sin(h);
 transform=q=>[x+q[0]*cp+q[2]*sp,y+q[1],z-q[0]*sp+q[2]*cp];
 const skin=rgba(218,173,140),shirt=rgba(232,230,218),pants=rgba(55,60,62),shoe=rgba(48,42,38),hairColor=rgba(102,95,84),frame=rgba(116,110,104);
 ell(0,1.10,0,.225,.32,.14,shirt,0,10,7);ell(0,.84,0,.19,.13,.115,pants);
 for(let k of [-1,1]){
  tube([k*.105,.89,0],[k*.114,.44,.015],.095,.071,pants,7);tube([k*.114,.44,.015],[k*.12,.07,.015],.07,.052,pants,7);ell(k*.12,.065,.09,.072,.052,.13,shoe);
 }
 tube([0,1.36,0],[0,1.48,0],.075,.068,skin,8);
 ell(0,1.60,0,.124,.167,.115,skin,0,12,8);ell(0,1.716,-.023,.13,.079,.12,hairColor,0,10,6);ell(-.07,1.66,-.05,.061,.084,.085,hairColor,0,8,6);
 for(let k of [-1,1]){
  ell(k*.126,1.60,-.006,.025,.048,.035,skin,0,8,5);ell(k*.047,1.624,.104,.014,.013,.012,rgba(60,64,61),0,8,4);
  let u=k*.047;
  const corners=[[u-.042,1.65,.118],[u+.042,1.65,.118],[u+.042,1.607,.122],[u-.042,1.607,.122]];
  for(let i=0;i<4;i++)tube(corners[i],corners[(i+1)%4],.006,.006,frame,5);
  tube([k*.089,1.644,.116],[k*.125,1.638,-.020],.005,.005,frame,5);
 }
 tube([-.007,1.637,.121],[.007,1.637,.121],.007,.007,frame,5);
 ell(0,1.595,.117,.020,.029,.035,skin,0,8,5);
 tube([-.04,1.548,.104],[0,1.535,.116],.006,.006,rgba(134,78,67),5);tube([0,1.535,.116],[.04,1.548,.104],.006,.006,rgba(134,78,67),5);
 const wave=dist<20&&leftFarm,wiggle=wave?sin(natureClock*5)*.11:0;
 for(let k of [-1,1]){
  let shoulder=[k*.205,1.30,0],elbow=k===1&&wave?[.36,1.39,.015]:[k*.25,1.08,.012],wrist=k===1&&wave?[.42+wiggle,1.68,.04]:[k*.23,.87,.04];
  tube(shoulder,elbow,.072,.053,shirt,8);tube(elbow,wrist,.055,.039,shirt,8);
  ell(wrist[0],wrist[1]+(k===1&&wave?.045:-.035),wrist[2],.039,.061,.026,skin,0,8,5);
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
  const base=animalPose(a,true),dx=base.x-anticipate[0],dz=base.z-anticipate[1],d=Math.hypot(dx,dz),f=clamp((11-d)/8,0,1)*5.5;
  let ux=dx/(d||1),uz=dz/(d||1);if(d<.1){ux=cos(a.phase);uz=sin(a.phase)}
  a.avoidX=mix(a.avoidX||0,ux*f,1-Math.exp(-dt*(f?1.55:.36)));a.avoidZ=mix(a.avoidZ||0,uz*f,1-Math.exp(-dt*(f?1.55:.36)));
 }
 for(let p of visitorPoses(true,true)){
  const a=p.a,d=Math.hypot(p.x-anticipate[0],p.z-anticipate[1]),f=clamp((11-d)/6,0,1)*2.65;
  a.avoidSide=mix(a.avoidSide||0,f,1-Math.exp(-dt*(f?2.3:.45)));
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

function greetAtFarm(){
 let d=Math.hypot(state.x-FINISH.x,state.z-FINISH.z);
 if(d>45){leftFarm=true;welcomed=false}
 if(leftFarm&&!welcomed&&d<12){welcomed=true;notice('Janne: Välkomna hem!');speakLine('Välkomna hem!')}
}
function wildlifeMesh(){let visible=p=>{let dx=p.x-state.x,dz=p.z-state.z,d=dx*sin(state.heading)+dz*cos(state.heading),l=dx*cos(state.heading)-dz*sin(state.heading);return d>-12&&Math.abs(l)<Math.max(14,d*.95+5)};for(let p of nearbyWildlife())if(visible(p))animalMesh(p);for(let b of birdPoses())if(visible(b))birdMesh(b);for(let p of visitorPoses())if(visible(p))visitorMesh(p)}
// Bend the horse's spine into the actual turn, rather than rotating a rigid model.
// The barrel bends a little, the neck flexes more; the entire mesh (including
// the mane, bridle and reins) shares this continuous transformation.
function bendPose(p,bend,rollCos,rollSin){
 if(Math.abs(bend)<.001&&Math.abs(rollSin)<.001)return p;
 let [x,y,z]=p,lateral=x*rollCos+(y-.45)*rollSin;
 let flex=Math.max(0,z-.30),k=.19*bend,n=.44*bend;
 let centre=.5*k*z*z+.5*n*flex*flex,slope=k*z+n*flex,co=1/Math.sqrt(1+slope*slope);
 return [centre+lateral*co,.45+(y-.45)*rollCos-x*rollSin,z-lateral*slope*co];
}
// Smooth vertex-coloured surfaces made from anatomical cross sections.
// Adjacent sections share the same vertices and shading instead of separate balls.
function loft(rings,base,shadeFor=null,steps=18){
 const N=mobile?Math.min(steps,16):steps,rows=[];
 for(let i=0;i<rings.length;i++){
  const [x,y,z,rx,ry]=rings[i],a=rings[Math.max(0,i-1)],b=rings[Math.min(rings.length-1,i+1)];
  const dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dy,dz)||1,ty=dy/len,tz=dz/len,row=[];
  for(let j=0;j<N;j++){
   const k=j*TAU/N,c=cos(k),s=sin(k),p=[x+rx*c,y+ry*s*tz,z-ry*s*ty],normal=norm([c*Math.max(ry,.03),s*tz*Math.max(rx,.03),-s*ty*Math.max(rx,.03)]);
   let light=.73+.22*Math.max(0,dot(normal,[.36,.88,.29]))+.07*Math.max(0,dot(normal,[-.8,.4,-.23]));
   const color=col(shadeFor?shadeFor(i,k,p,base):base,light);
   row.push({p,color})
  }rows.push(row)
 }
 const v=q=>vertex(q.p,q.color);
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<N;j++){const k=(j+1)%N,a=rows[i][j],b=rows[i][k],c=rows[i+1][k],d=rows[i+1][j];v(a);v(b);v(c);v(a);v(c);v(d)}
}

function horse(){
 const breed=currentHorse(),arab=horseKey==='mirre',pony=horseKey==='qimra',scale=breed.scale,sx=scale*breed.width,sz=scale*breed.length;
 const bay=rgba(...breed.coat),bayLight=rgba(...breed.light),bayDark=rgba(...breed.dark),maneColor=rgba(...breed.mane),pink=rgba(...breed.muzzle);
 let phase=state.phase,g=state.gait,A=[0,.24,.43,.58][g]*clamp(state.speed/1.5,0,1),bounce=state.speed>.2?Math.abs(sin(phase*(g===3?.5:1)))*[0,.045,.095,.15][g]:0,y=height(state.x,state.z)+state.air+bounce;
 let h=state.heading,cp=cos(h),sp=sin(h),flight=jumpPlan&&jumpPlan.phase==='flight',pitch=flight?.145*sin(jumpPlan.progress*TAU):0;
 if(flight)A*=.12;
 let rollCos=cos(state.roll),rollSin=sin(state.roll);
 transform=p=>{let q=bendPose(p,state.bend,rollCos,rollSin),yy=1.42+(q[1]-1.42)*cos(pitch)+q[2]*sin(pitch),zz=q[2]*cos(pitch)-(q[1]-1.42)*sin(pitch);return [state.x+q[0]*sx*cp+zz*sz*sp,yy*scale+y,state.z-q[0]*sx*sp+zz*sz*cp]};

 // One continuous barrel, deep chest, gently rounded croup and shoulder.
 const coatTint=(i,a,p,c)=>{let top=sin(a);return c.map((v,k)=>mix(v,(top<0?bayDark:bayLight)[k],Math.abs(top)*.34))};
 const barrel=pony?1.09:arab?.93:1,depth=pony?1.04:arab?.94:1;
 loft([[0,1.44,-1.47,.025,.045],[0,1.45,-1.38,.22,.26],[0,1.46,-1.19,.385,.40],[0,1.43,-.92,.425*barrel,.455*depth],[0,1.42,-.57,.428*barrel,.50*depth],[0,1.40,-.17,.43*barrel,.525*depth],[0,1.43,.22,.39*barrel,.49*depth],[0,1.49,.48,.355,.45],[0,1.59,.70,.305,.36],[0,1.68,.82,.22,.26],[0,1.71,.89,.035,.04]],bay,coatTint,22);
 // A broad neck joins the chest and narrows toward the poll, with breed-dependent toplines.
 const neck=pony?1.08:arab?.87:1;
 const maneShade=(i,a,p,c)=>{let coat=coatTint(i,a,p,c),w=pony?.103:.077,k=clamp((w-Math.abs(p[0]))/.027,0,1)*clamp((sin(a)-.56)/.22,0,1);return coat.map((v,n)=>mix(v,maneColor[n]*(.88+.09*sin(i*.44)),k))};
 loft([[0,1.49,.28,.32,.27],[0,1.64,.47,.36*neck,.38],[0,1.84,.64,.31*neck,.37],[0,2.04,.79,.27*neck,.34],[0,2.22,.96,.23*neck,.29],[0,2.39,1.07,.205*neck,.235],[0,2.55,1.15,.18*neck,.175],[0,2.62,1.21,.13*neck,.125]],bay,maneShade,26);
 // A long wedge-shaped head: poll, pronounced jaw, nasal bridge and tapered muzzle.
 let muzzleCol=arab?rgba(123,120,114):pony?rgba(72,52,43):rgba(101,77,66),headWidth=pony?1.06:arab?.86:1;
 const headColor=(i,a,p,c)=>{
  let top=sin(a),isBlaze=breed.blaze&&top>.79&&i>1&&i<8&&Math.abs(p[0]-(.008+.017*sin(i*1.1)))<(.048+.020*sin(i*.7));
  if(isBlaze)return white;
  if(i>=7)return muzzleCol.map((v,k)=>mix(bayDark[k],v,i===7?.65:.95));
  return coatTint(i,a,p,c)
 };
 loft([[0,2.62,1.12,.08,.08],[0,2.61,1.23,.158*headWidth,.185],[0,2.55,1.36,.216*headWidth,.215],[0,2.47,1.48,.204*headWidth,.202],[0,2.39,1.58,.176*headWidth,arab?.133:.156],[0,2.32,1.68,.151*headWidth,.134],[0,2.26,1.78,.149*headWidth,.112],[0,2.235,1.84,.146*headWidth,.105],[0,2.23,1.90,.103*headWidth,.074],[0,2.23,1.925,.025,.023]],bay,headColor,24);
 if(arab){for(let j=0;j<7;j++)for(let side of [-1,1]){let zz=-.82+j*.17;ell(side*.37,1.48+.034*sin(j*2.7),zz,.009,.017,.024,rgba(170,170,165),0,6,4)}}
 // Almond-shaped eyes, dark nostrils, lips, and thin pointed ears with a hollow inner face.
 for(let side of [-1,1]){
  ell(side*.193*headWidth,2.51,1.425,.034,.033,.049,rgba(74,49,35),-.12,10,6);
  ell(side*.211*headWidth,2.512,1.432,.017,.024,.027,black,-.12,10,6);
  ell(side*.222*headWidth,2.523,1.445,.007,.008,.007,rgba(218,207,181),0,6,4);
  ell(side*.114*headWidth,2.255,1.88,.030,.023,.028,rgba(32,26,24),.32,9,5);
  tube([side*.104*headWidth,2.198,1.83],[side*.068*headWidth,2.192,1.899],.006,.005,bayDark,6);
  const twitch=.025*sin(natureClock*1.3+side*2),ex=side*.128*headWidth,earH=pony?.255:arab?.235:.265;
  loft([[ex,2.62,1.18,.06,.062],[ex+side*.022,2.70,1.21,.055,.048],[ex+side*.039+twitch,2.62+earH*.67,1.235,.037,.031],[ex+side*.064+twitch,2.62+earH,1.255,.012,.008]],bayDark,(i,a,p,c)=>cos(a)*side<-.4?rgba(58,38,33):c,14);
 }
 // Dark mane, forelock and flowing tail.
 // The mane is shaded directly along the crest, with a small forelock and soft tapered tail.
 ell(.008,2.63,1.31,pony?.112:.085,pony?.09:.061,pony?.145:.11,maneColor,.34,12,7);
 const tailSwing=.075*sin(phase*.55),tailDrop=arab?.67:.47,tailZ=(arab?-1.98:-1.76)-state.speed*.028;
 for(let k=0;k<6;k++){
  let off=(k-2.5)*.021,c=col(maneColor,.84+.065*k),root=[off,1.65,-1.38],
  mid=[off+tailSwing*.48,arab?1.61:1.26,arab?-1.76:-1.62],
  mid2=[off*1.35+tailSwing*.88,(tailDrop+1.23)/2,tailZ+.06],
  tip=[off*1.75+tailSwing+.025*sin(phase*.4+k),tailDrop+.045*sin(k*2),tailZ-.035*k];
  tube(root,mid,.037,.041,c,7);tube(mid,mid2,.041,.035,c,7);tube(mid2,tip,.035,.008,c,7);
 }
 // Four independently articulated legs with stockings and hooves.
 for(let front of [true,false])for(let s of [-1,1]){
 let zz=front?.52:-.91,xx=.25*s,off=(front?0:PI)+(s===1?PI:0);if(g===1)off=(front?0:PI/2)+(s===1?PI:0);if(g===3)off=(front?0:2.05)+(s===1?.70:0);
 let a=sin(phase+off)*A,k=Math.max(0,cos(phase+off))*A*.65;
 let hip=[xx,1.42,zz],knee=[xx,.82+k*.12,zz+a*.75+(front?0:-.14)],ankle=[xx,.24+k*.52,zz+a*1.2+(front?0:.05)],hoof=[xx,.07+k*.52,zz+a*1.22+.045];
 if(state.air>.04){let tuck=flight?Math.pow(Math.max(0,sin(PI*jumpPlan.progress)),.6):1;let fold=(front?.43:.34)*tuck;knee[2]+=(front?.11:-.09)*tuck;ankle[1]+=fold;ankle[2]+=(front?-.48:.27)*tuck;hoof[1]+=fold;hoof[2]+=(front?-.48:.27)*tuck}
 tube(hip,knee,front?.117:.158,.071,bayDark,10);ell(...knee,.077,.092,.084,bayDark,0,10,6);
 let stocking=breed.stockings?(s===-1?white:black):arab?rgba(207,206,198):black;let middle=add(ankle,mul(sub(knee,ankle),.57));tube(knee,middle,.071,.047,arab?bayDark:black,8);tube(middle,ankle,.047,.051,stocking,8);tube(ankle,hoof,.051,.069,stocking,8);ell(hoof[0],hoof[1]+.015,hoof[2],.082,.071,.11,arab?rgba(126,122,113):breed.stockings&&s===-1?rgba(132,125,109):rgba(46,45,41),0,8,5);
 }
 // Tack: saddlecloth, close-fitting bridle, snaffle rings and two leather reins.
 const tack=rgba(43,34,28),metal=rgba(151,153,146);
 const reinHand=s=>state.dismounted?[s*.13,1.98,.12]:state.first?[s*.248,2.42+.012*sin(phase+s*.5),.72+(g===3?.055:0)]:[s*.184,2.30,.46+(g===3?.05:0)];
 function grip(s,hand,elbow){
   const glove=rgba(57,49,42),gripShade=rgba(45,42,38),seam=rgba(91,80,68),dir=norm(sub(hand,elbow)),wrist=sub(hand,mul(dir,.075));
   tube(elbow,wrist,state.first?.069:.061,.036,jacket,10);
   tube(wrist,hand,.031,.034,glove,10);
   // Close-fitting gloves form a continuous palm and curled fingers. The thumb rests on top.
   ell(hand[0],hand[1],hand[2]+.012,.037,.049,.044,glove,.15,12,8);
   ell(hand[0]-s*.013,hand[1]-.014,hand[2]+.033,.025,.035,.021,gripShade,.15,10,7);
   let thumbA=[hand[0]+s*.012,hand[1]+.024,hand[2]+.018],thumbB=[hand[0]-s*.012,hand[1]+.041,hand[2]+.041];tube(thumbA,thumbB,.014,.011,glove,8);ell(...thumbB,.012,.014,.013,glove,0,9,5);
   for(let j=0;j<3;j++){let yy=hand[1]-.029+j*.018;tube([hand[0]-s*.027,yy,hand[2]+.031],[hand[0]-s*.032,yy-.003,hand[2]+.016],.0023,.0023,seam,5)}
 }
 function strap(points,r=.012,c=tack){
   for(let i=1;i<points.length;i++)tube(points[i-1],points[i],r,r,c,6);
 }
 for(let s of [-1,1]){
   quad([s*.39,1.72,-.72],[s*.40,1.72,.36],[s*.39,1.23,.30],[s*.38,1.24,-.72],pad);
   // Headpiece and cheekpiece sit on the horse's head, ending at the bit ring.
   const ring=[s*.201,2.285,1.655];
   strap([[s*.151,2.67,1.22],[s*.199,2.58,1.31],[s*.219,2.47,1.42],[s*.203,2.36,1.57],ring],.015);
   let ringPoints=[];
   for(let j=0;j<=12;j++){let a=j*TAU/12;ringPoints.push([ring[0],ring[1]+.039*sin(a),ring[2]+.039*cos(a)])}
   strap(ringPoints,.006,metal);
   // Reins curve gently along the two sides of the neck, from each hand to its bit ring.
   let a=reinHand(s);if(!state.dismounted)a=[a[0]-s*.012,a[1]+.024,a[2]+.043];let b=[s*.30,2.29,.94],c=[s*.265,2.24,1.40],d=[ring[0],ring[1],ring[2]-.033],pts=[];
   for(let j=0;j<=12;j++){let t=j/12,u=1-t;pts.push(a.map((p,k)=>p*u*u*u+3*b[k]*u*u*t+3*c[k]*u*t*t+d[k]*t*t*t))}
   strap(pts,.0095,tack);
 }
 // Noseband follows the muzzle instead of crossing through open space.
 strap([[-.17,2.30,1.67],[-.145,2.38,1.735],[0,2.405,1.77],[.145,2.38,1.735],[.17,2.30,1.67]],.016);
 // Browband and crownpiece follow the contours between the ears.
 strap([[-.198,2.58,1.31],[-.14,2.62,1.49],[0,2.635,1.53],[.14,2.62,1.49],[.198,2.58,1.31]],.014);
 strap([[-.151,2.67,1.22],[-.09,2.70,1.17],[0,2.704,1.16],[.09,2.70,1.17],[.151,2.67,1.22]],.014);
 ell(0,1.91,-.21,.33,.15,.57,leather,0,12,7);
 if(state.first&&!state.dismounted){
   for(let s of [-1,1]){let hand=reinHand(s),elbow=[s*.323,2.13,-.04];grip(s,hand,elbow)}
 }
 // Rider, with helmet and blonde hair, in a brown jacket and grey breeches.
 if(!state.first&&!state.dismounted){
 let lean=flight?.22:state.gait===3?.10:0,ry=2.06,rz=-.26;
 const horseTransform=transform;const humanLocal=p=>[p[0]/sx,ry+(p[1]-ry)/scale,rz+(p[2]-rz)/sz];transform=p=>horseTransform(humanLocal(p));
 ell(0,ry,rz,.27,.16,.25,breeches,0,10,6);ell(0,ry+.35,rz+lean,.24,.43,.17,jacket,.12,12,8);
 ell(0,ry+.80,rz+lean,.11,.14,.11,rgba(224,188,153),0,10,6);
 ell(0,ry+.99,rz+lean,.175,.21,.17,rgba(221,184,148),0,12,8);
 ell(0,ry+1.08,rz+lean-.016,.188,.169,.195,rgba(37,43,43),0,12,7);ell(0,ry+1.02,rz+lean+.13,.185,.035,.15,rgba(31,35,34),0,10,4);
 for(let i=0;i<6;i++)ell((i-2.5)*.052,ry+.91-(i%2)*.037,rz+lean-.15,.063,.17,.065,hair,.05,7,4);
 transform=horseTransform;
 for(let s of [-1,1]){
 let hip=[s*.18,2.07,-.24],knee=[s*.40,1.57,.14],foot=[s*.43,.97,-.02];tube(hip,knee,.116,.094,breeches,8);tube(knee,foot,.092,.068,black,8);ell(s*.43,.96,.08,.10,.076,.17,black,0,8,5);
 let shoulder=humanLocal([s*.22,2.47,rz+lean]),elbow=[s*.27,2.24,.07],hand=reinHand(s);tube(shoulder,elbow,.085,.070,jacket,7);grip(s,hand,elbow);
 }
 }
 transform=null;
}
function matMul(a,b){let r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++)r[c*4+i]=a[i]*b[c*4]+a[4+i]*b[c*4+1]+a[8+i]*b[c*4+2]+a[12+i]*b[c*4+3];return r}
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0])}
function look(eye,target){let z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function draw(buffer,n,first=0){if(n<=0)return;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,24,12);if(buffer===staticBuffer&&first<waterEnd&&first+n>waterStart){let end=first+n,a=Math.max(first,waterStart),b=Math.min(end,waterEnd);gl.uniform1f(loc.waterMode,0);if(a>first)gl.drawArrays(gl.TRIANGLES,first,a-first);gl.uniform1f(loc.waterMode,1);gl.drawArrays(gl.TRIANGLES,a,b-a);gl.uniform1f(loc.waterMode,0);if(end>b)gl.drawArrays(gl.TRIANGLES,b,end-b)}else{gl.uniform1f(loc.waterMode,0);gl.drawArrays(gl.TRIANGLES,first,n)}}
// 0 = hide a tree between the chase camera and rider; 1 = leave trunk only;
// 2 = normal tree. In the saddle view trunks ahead stay visible to avoid invisible collisions.
function treeVisibility(tree,eye){
 let [x,z,h]=tree,dx=x-eye[0],dz=z-eye[2],d=Math.hypot(dx,dz),riderDistance=Math.hypot(x-state.x,z-state.z);
 let vx=state.x-eye[0],vz=state.z-eye[2],l2=vx*vx+vz*vz,t=clamp((dx*vx+dz*vz)/Math.max(.001,l2),0,1),lineDist=Math.hypot(dx-t*vx,dz-t*vz);
 if(!state.first&&(d<2.7||(t<.98&&lineDist<1.6)))return 0;
 if(d<Math.max(4.0,h*.23+1.4)||riderDistance<5.0||(!state.first&&lineDist<h*.23+1.6&&t<.98))return 1;
 return 2;
}
function drawLandscape(eye){
 let begin=0;
 for(let t of treeRanges){let visibility=treeVisibility(t.tree,eye);if(visibility===2)continue;
   let end=visibility===1?t.trunkEnd:t.start;draw(staticBuffer,end-begin,begin);begin=t.end;
 }
 draw(staticBuffer,staticCount-begin,begin);
}
let guideOn=true,manualTrail=0,trailChoice=null,trailDir=1,trailSwitchAt=-Infinity,manualRouteUntil=-Infinity;
let held={},joyX=0,joyPointer=null,joyLastGait=null,jumpTime=-1,jumpRun=null,pendingJump=null,jumpPlan=null,score=0,courseMessageTimer=null,last=performance.now(),camHeading=state.heading,camX=null,camY=null,camZ=null,frames=0;
function reset(){routeVisualAt=-Infinity;shownRoute=[];routeSigns=[];leftFarm=false;welcomed=false;setDismounted(false);resetJoystick();trailChoice=null;trailDir=1;trailSwitchAt=-Infinity;manualRouteUntil=-Infinity;manualTrail=0;Object.assign(state,{...HOME,gait:0,speed:0,distance:0,phase:0,air:0,bend:0,roll:0,turnRate:0});jumpTime=-1;jumpRun=null;pendingJump=null;jumpPlan=null;camX=null;camHeading=state.heading;selectGait(0);updateCourseHUD();showHint('Tillbaka vid gården')}
function selectGait(g){if(state.dismounted&&g>0)return;state.gait=clamp(g,0,3);if(state.gait===0&&!jumpPlan)pendingJump=null;document.querySelectorAll('[data-gait]').forEach(b=>b.classList.toggle('selected',+b.dataset.gait===state.gait));$('#gaitLabel').textContent=gaitNames[state.gait];if(state.gait)showHint(gaitNames[state.gait]+' · följ stigen eller rid fritt',1500)}
function turnCamera(){if(state.dismounted)return;state.first=!state.first;camX=null;updateCameraButton();showHint(state.first?'Ur sadeln':'Se '+horseName()+' och dig',1500)}
function updateCameraButton(){let b=$('#camera');b.setAttribute('aria-pressed',String(state.first));b.setAttribute('aria-label',state.first?'Sadelvy – byt till vy utifrån':'Vy utifrån – byt till sadelvy');b.title=state.first?'Byt till vy utifrån':'Byt till sadelvy';b.innerHTML='◉ <span>'+(state.first?'Sadel':'Utifrån')+'</span>'}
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
function beginJump(){jumpTime=0;jumpRun=null;pendingJump=null;showHint('Hopp!',1000)}
function beginTargetJump(o){
 const oldGait=state.gait||2;
 const headingDot=sin(state.heading)*o.nx+cos(state.heading)*o.nz;
 let sign=Math.sign(longitudinal(o,state.x,state.z))||-Math.sign(headingDot)||1;
 const extent=o.depth+HORSE_CLEARANCE;
 // Centre the crossing within the flags, including when a late press needs a small step back.
 const offset=clamp(lateral(o,state.x,state.z),-Math.min(.7,o.width-.50),Math.min(.7,o.width-.50));
 const point=d=>[o.x+o.ux*offset+o.nx*d,o.z+o.uz*offset+o.nz*d];
 const start=point(sign*extent),end=point(-sign*extent);
 const distance=Math.hypot(end[0]-start[0],end[1]-start[1]);
 if(encounterCache.some(b=>{let dx=end[0]-start[0],dz=end[1]-start[1],t=clamp(((b.x-start[0])*dx+(b.z-start[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(b.x-start[0]-t*dx,b.z-start[1]-t*dz)<b.r+1.35})){pendingJump=null;state.speed=0;selectGait(0);showHint('Vänta tills vägen är fri innan ni hoppar',3200);return}
 const alignDistance=Math.hypot(start[0]-state.x,start[1]-state.z);
 const speed=clamp(gaitSpeed[oldGait],4.6,6.6);
 jumpPlan={o,start,end,origin:[state.x,state.z],phase:alignDistance>.08?'setup':'flight',time:0,setupDuration:clamp(alignDistance/3.5,.12,.9),duration:Math.max(1.05,distance/speed),height:Math.max(1.16,o.clear+.84),heading:Math.atan2(-sign*o.nx,-sign*o.nz),resumeGait:oldGait,sign,extent,progress:0,crossed:false};
 jumpTime=-1;jumpRun=null;pendingJump=null;
 // Starting at a halt still works, then she resumes a comfortable trot.
 if(state.gait===0)selectGait(2);
 state.heading=jumpPlan.heading;
 showHint(alignDistance>.45?horseName()+' tar sats':'Hoppar över '+o.name.toLowerCase(),1400);
 updateCourseHUD();
}
function jump(){
 if(!state.started||state.paused||jumpTime>=0||jumpPlan)return;
 const next=aheadObstacle(18,true);
 if(next){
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
 const t=clamp(p.time/p.duration,0,1);p.progress=t;
 const oldX=state.x,oldZ=state.z;
 state.x=mix(p.start[0],p.end[0],t);state.z=mix(p.start[1],p.end[1],t);state.heading=p.heading;
 state.speed=Math.hypot(p.end[0]-p.start[0],p.end[1]-p.start[1])/p.duration;
 state.distance+=Math.hypot(state.x-oldX,state.z-oldZ);
 // A broad arc gives both forelegs and hind legs sufficient time and clearance.
 state.air=p.height*Math.pow(Math.max(0,sin(PI*t)),.72);
 state.phase+=dt*4;
 if(t>=.50)p.crossed=true;
 if(t===1){
  state.air=0;jumpPlan=null;state.speed=gaitSpeed[state.gait];trailChoice=null;
  // Award only at the landing, beyond the full obstacle and the horse's hindquarters.
  if(p.crossed&&longitudinal(p.o,state.x,state.z)*p.sign<=-(p.o.depth+HORSE_CLEARANCE-.02)){
    if(!p.o.done)award(p.o);else{praiseJump();notice('Hela hindret klarat igen!');showHint('Bra landning!',1200)}
  }
  updateCourseHUD();
 }
}
function updateCourseHUD(){
 const close=aheadObstacle(18,true),next=close||aheadObstacle(46),el=$('#nextObstacle'),button=$('#jump');
 $('#points').textContent=score;$('#courseCount').textContent=course.filter(o=>o.done).length+'/'+course.length+' hinder';
 if(jumpPlan){el.textContent=(jumpPlan.phase==='setup'?'Tar sats · ':'Hoppar hela hindret · ')+jumpPlan.o.name;el.classList.add('ready');button.classList.remove('ready');button.disabled=true;return}
 button.disabled=false;
 if(pendingJump){el.textContent=pendingJump.name+' · hopp förbereds';el.classList.add('ready');button.classList.add('ready');return}
 if(course.every(o=>o.done)&&!close){el.textContent=state.finished?(Math.hypot(state.x-FINISH.x,state.z-FINISH.z)<5?'I mål vid stallet!':'Hinderrundan klar · fri ridning'):'Mål: stallet · '+Math.round(Math.hypot(state.x-FINISH.x,state.z-FINISH.z))+' m fågelvägen';el.classList.remove('ready');button.classList.remove('ready');return}
 if(next){let ready=next.distance<=18;el.textContent=next.o.name+' · '+Math.round(next.distance)+' m · '+(next.o.done?'klarad':next.o.points+' p')+(ready?' · tryck Hoppa':'');el.classList.toggle('ready',ready);button.classList.toggle('ready',ready)}
 else{let closest=null;for(let o of course){if(o.done)continue;let d=Math.hypot(o.x-state.x,o.z-state.z);if(!closest||d<closest.d)closest={o,d}}if(closest&&closest.d<100){let a=Math.atan2(closest.o.x-state.x,closest.o.z-state.z)-state.heading,delta=Math.atan2(sin(a),cos(a));let direction=Math.abs(delta)>2.35?'bakom dig':delta>.17?'åt vänster':delta<-.17?'åt höger':'rakt fram';el.textContent=closest.o.name+' · '+Math.round(closest.d)+' m · '+direction}else el.textContent=nextRouteTarget?'Följ skyltarna mot hinder '+nextRouteTarget.id+' · '+nextRouteTarget.name:'Följ den gula banan och skyltarna';el.classList.remove('ready');button.classList.remove('ready')}
}
function notice(msg){let el=$('#courseNotice');el.textContent=msg;el.classList.add('visible');clearTimeout(courseMessageTimer);courseMessageTimer=setTimeout(()=>el.classList.remove('visible'),3300)}
function award(o){if(o.done)return;o.done=true;routeVisualAt=-Infinity;score+=o.points;saveRide();praiseJump();notice('Bra hopp! +'+o.points+' poäng — '+o.name);showHint('+'+o.points+' poäng!',1800);updateCourseHUD();if(course.every(o=>o.done))notice('Alla hinder klarade! Rid hem till stallet.')}
function resetCourse(){state.finished=false;state.paused=false;$('#finished').classList.add('hidden');for(let o of course)o.done=false;score=0;reset();saveRide();notice('Ny hinderrunda');updateCourseHUD()}

function finishRide(){
 if(state.finished||!course.every(o=>o.done)||jumpPlan||state.air>.05||Math.hypot(state.x-FINISH.x,state.z-FINISH.z)>1.65)return;
 state.finished=true;state.paused=true;state.speed=0;state.bend=0;state.roll=0;state.turnRate=0;selectGait(0);held={};resetJoystick();
 $('#finishedScore').textContent=score;$('#finished').classList.remove('hidden');saveRide();updateCourseHUD();
}
function updateStableButton(){let atStable=Math.hypot(state.x-FINISH.x,state.z-FINISH.z)<3.2;$('#stableDismount').classList.toggle('hidden',state.dismounted||!atStable||state.speed>.4||!!jumpPlan||state.air>.05)}
function setDismounted(on){
 let changed=state.dismounted!==on;state.dismounted=on;
 $('#dismountedPanel').classList.toggle('hidden',!on);$('.controls').classList.toggle('hidden',on);$('.keyboard').classList.toggle('hidden',on);$('#camera').disabled=on;$('#menu').disabled=on;$('.trail-actions').classList.toggle('hidden',on);
 if(changed){state.paused=on;state.speed=0;state.bend=0;state.roll=0;state.turnRate=0;selectGait(0);held={};resetJoystick();camX=null;}
 if(on){$('#finished').classList.add('hidden');$('#paused').classList.add('hidden');$('#place').textContent=horseName()+' · Vid stallet · Avsuttet';}
 updateStableButton();saveRide();
}
function leaveFinish(){ $('#finished').classList.add('hidden');state.paused=false;selectGait(0);updateStableButton();showHint('Rid vidare precis som du vill',2400); }

let ht;function showHint(msg,ms=2500){let el=$('#hint');el.textContent=msg;el.style.opacity=1;clearTimeout(ht);ht=setTimeout(()=>el.style.opacity=0,ms)}
function allowed(x,z){if(Math.abs(x)>274||Math.abs(z)>274)return false;for(let o of obstacles){if(o.r){if(Math.abs(x-o.x)<o.r+.32&&Math.abs(z-o.z)<o.r+.32&&Math.hypot(x-o.x,z-o.z)<o.r+.32)return false}else{let dx=x-o.x,dz=z-o.z,a=o.angle||0,localX=dx*cos(a)+dz*sin(a),localZ=-dx*sin(a)+dz*cos(a);if(Math.abs(localX)<o.rx&&Math.abs(localZ)<o.rz)return false}}return true}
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
function refreshRouteVisual(force=false){
 if(!force&&natureClock-routeVisualAt<.35)return;
 routeVisualAt=natureClock;
 if(!state.started||state.finished){shownRoute=[];routeSigns=[];nextRouteTarget=null;return}
 const p=(trailChoice&&closestOnPath(trailChoice,state.x,state.z))||nearestTrail(state.x,state.z,true,state.heading);
 if(!p||p.d>11){shownRoute=[];routeSigns=[];nextRouteTarget=null;return}
 const dist=ensureRouteDistances();createRouteVisualGraph();
 let dir=trailChoice===p.seg.path?trailDir:(p.seg.tx*sin(state.heading)+p.seg.tz*cos(state.heading)>=0?1:-1);
 let start=routeId(p.seg.path,dir===1?p.seg.i+1:p.seg.i,dir);
 if(!Number.isFinite(dist[start])){shownRoute=[];routeSigns=[];return}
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
 const home=course.every(o=>o.done);shownRoute=out;routeSigns=[];
 let accumulated=0,lastSign=-9;
 for(let i=1;i<out.length-1;i++){
   const prev=out[i-1],q=out[i],next=out[i+1];let d=Math.hypot(q.x-prev.x,q.z-prev.z);accumulated+=d;
   if(accumulated>75)break;
   let branch=q.path!==next.path;
   const nearGoal=Math.hypot(q.x-end.x,q.z-end.z)<8;
   if(accumulated<5||nearGoal||(!branch&&(q.i%9!==0||accumulated-lastSign<9))||accumulated-lastSign<4)continue;
   lastSign=accumulated;
   let ahead=out[Math.min(out.length-1,i+5)],back=out[Math.max(0,i-3)];
   const incoming=Math.atan2(q.x-back.x,q.z-back.z),outgoing=Math.atan2(ahead.x-q.x,ahead.z-q.z),delta=headingDiff(outgoing,incoming);
   const arrow=delta>.34?'←':delta<-.34?'→':'↑',side=-1;
   let x=q.x+cos(incoming)*side*(q.path.w/2+.63),z=q.z-sin(incoming)*side*(q.path.w/2+.63);
   if(nearPath(x,z,-.2)){x=q.x-cos(incoming)*side*(q.path.w/2+.72);z=q.z+sin(incoming)*side*(q.path.w/2+.72)}
   routeSigns.push({x,z,arrow,title:home?'Stallet':nextRouteTarget?'Hinder '+nextRouteTarget.id:'Ridstig',branch});
 }
 // Mark the approach to the destination even when the last part is short.
 if(out.length>3&&meters<60){let q=out[Math.max(1,out.length-4)],prev=out[Math.max(0,out.length-7)],h=Math.atan2(q.x-prev.x,q.z-prev.z);
  routeSigns.push({x:q.x-cos(h)*(q.path.w/2+.73),z:q.z+sin(h)*(q.path.w/2+.73),arrow:'↑',title:home?'Mål · stallet':nextRouteTarget?'Hinder '+nextRouteTarget.id:'Ridstig',branch:false})
 }
}
const signLayer=$('#trailSigns'),signElements=Array.from({length:6},()=>{
 let e=document.createElement('div');e.className='trail-sign hidden';let board=document.createElement('span');board.className='trail-board';let arrow=document.createElement('b'),label=document.createElement('span');board.append(arrow,label);e.append(board);signLayer.append(e);
 return {e,arrow,label};
});
function renderTrailSigns(eye,target){
 if(!state.started||state.paused||state.dismounted){for(let s of signElements)s.e.classList.add('hidden');return}
 refreshRouteVisual();
 const forward=norm(sub(target,eye)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
 const W=canvas.clientWidth,H=canvas.clientHeight,F=H/(2*Math.tan((W<H?70:60)*PI/360));let visible=[];
 for(let s of routeSigns){
   const v=sub([s.x,height(s.x,s.z)+1.55,s.z],eye),d=dot(v,forward);if(d<4||d>65)continue;
   const x=W/2+dot(v,right)*F/d,y=H/2-dot(v,up)*F/d;
   if(x<26||x>W-26||y<50||y>H-90)continue;visible.push({...s,x,y,d})
 }
 visible.sort((a,b)=>a.d-b.d);let placed=[];
 for(let i=0;i<signElements.length;i++){
   const el=signElements[i];let p=visible.shift();
   while(p&&placed.some(q=>Math.abs(p.x-q.x)<55&&Math.abs(p.y-q.y)<37))p=visible.shift();
   if(!p){el.e.classList.add('hidden');continue}placed.push(p);
   el.e.classList.remove('hidden');el.e.style.left=p.x+'px';el.e.style.top=p.y+'px';
   el.e.style.transform='translate(-50%, -50%) scale('+clamp(15/p.d,.53,1.12)+')';
   el.e.style.opacity=String(clamp((75-p.d)/35,.42,1));
   el.arrow.textContent=p.arrow;el.label.textContent=p.title;
 }
}

function routingActive(steer){return Math.abs(steer)<.32&&natureClock>=manualRouteUntil&&!state.finished}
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
 let goal=steer*.52,nextSide=mix(side,goal,1-Math.exp(-dt*5.5));
 let turn=clamp(delta*1.9+signedCurve*1.8+steer*.13,-1,1);
 // Smoothly anticipate changes of tangent. Controlled flex begins before the
 // curve and relaxes gradually after it, rather than snapping to each segment.
 let yaw=clamp(delta*(1-Math.exp(-dt*5.2)),-2.8*dt,2.8*dt);
 return {x:next.x+next.tz*nextSide,z:next.z-next.tx*nextSide,heading:state.heading+yaw,turn,speed,path:next.path,dir:next.dir,ended:next.ended,current,next};
}
function refreshTrailUI(){let p=nearestTrail(state.x,state.z,true);let lost=p&&p.d>p.seg.path.w/2+2.7;$('#findTrail').classList.toggle('hidden',!lost);$('#trailToggle').textContent=guideOn?'Stighjälp på':'Stighjälp av';$('#trailToggle').setAttribute('aria-pressed',String(guideOn))}
function findTrail(){routeVisualAt=-Infinity;let p=nearestTrail(state.x,state.z,true,state.heading);if(!p)return;state.x=p.x;state.z=p.z;state.speed=0;state.air=0;state.bend=0;state.roll=0;state.turnRate=0;jumpTime=-1;pendingJump=null;jumpRun=null;jumpPlan=null;let t=p.seg.tx*sin(state.heading)+p.seg.tz*cos(state.heading)>=0?1:-1;state.heading=Math.atan2(p.seg.tx*t,p.seg.tz*t);camX=null;trailChoice=p.seg.path;trailDir=t;trailSwitchAt=-Infinity;selectGait(0);refreshTrailUI();showHint('Tillbaka på stigen')}
function update(dt){
 if(!state.started||state.paused)return;
 natureClock+=dt;updateEncounters(dt);
 if(jumpPlan){state.bend=mix(state.bend,0,1-Math.exp(-dt*12));state.roll=mix(state.roll,0,1-Math.exp(-dt*12));state.turnRate=0;stepTargetJump(dt);}
 else{
 let left=held.ArrowLeft||held.KeyA,right=held.ArrowRight||held.KeyD;
 let turn=clamp((left?1:0)-(right?1:0)-joyX,-1,1);
 if(Math.abs(turn)>.6&&pendingJump)pendingJump=null;
 state.speed=mix(state.speed,gaitSpeed[state.gait],Math.min(1,dt*2.7));state.speed=yieldForEncounters(state.speed);
 let plan=guidedPlan(dt,turn);
 if(plan){turn=plan.turn;state.speed=plan.speed;}
 let targetBend=clamp(turn*1.85,-1,1),lean=targetBend*(.028+.095*clamp(state.speed/8.5,0,1));
 if(jumpTime>=0){targetBend*=.28;lean*=.3}
 state.bend=mix(state.bend,targetBend,1-Math.exp(-dt*4.8));
 state.roll=mix(state.roll,lean,1-Math.exp(-dt*4.4));
 if(plan){state.heading=plan.heading;state.turnRate=0}else{let wantedRate=turn*(state.speed>5?1.35:state.speed>1?1.65:1.85);state.turnRate=mix(state.turnRate,wantedRate,1-Math.exp(-dt*7));state.heading+=state.turnRate*dt}
 // As soon as the horse reaches the obstacle's safe takeoff line, either honour
 // the queued command or quietly halt. No ground-level clipping through logs.
 const next=aheadObstacle(20,true);
 if(pendingJump&&(!next||next.o!==pendingJump)){pendingJump=null}
 if(next&&Math.abs(longitudinal(next.o,state.x,state.z))<=next.o.depth+HORSE_CLEARANCE+.25&&jumpTime<0){
   if(pendingJump===next.o)beginTargetJump(next.o);
   else if(state.gait>0&&state.speed>.15){state.speed=0;selectGait(0);showHint(horseName()+' väntar framför '+next.o.name.toLowerCase()+' — tryck Hoppa',4000);updateCourseHUD()}
 }
 if(!jumpPlan&&state.speed>.035){
   let nx=plan?plan.x:state.x+sin(state.heading)*state.speed*dt,nz=plan?plan.z:state.z+cos(state.heading)*state.speed*dt;
   let dx=nx-state.x,dz=nz-state.z;
   let blocked=encounterBlocked(nx,nz);
   if(blocked){state.speed=0;if(natureClock-lastEncounterHint>2.8){lastEncounterHint=natureClock;showHint(horseName()+' lämnar plats åt '+blocked.label+' – vänta eller styr förbi',3000)}}
   else if(allowed(nx,nz)){state.x=nx;state.z=nz;state.distance+=Math.hypot(dx,dz);if(plan){if(trailChoice!==plan.path){trailSwitchAt=natureClock;routeVisualAt=-Infinity;}trailChoice=plan.path;trailDir=plan.dir;if(plan.ended){state.speed=0;selectGait(0);showHint('Stigen tar slut här — vänd eller stäng av stighjälpen',3500)}}}
   else if(plan){state.speed=0;selectGait(0);showHint(horseName()+' stannar — välj en annan väg',2500)}
   else if(allowed(nx,state.z)&&!encounterBlocked(nx,state.z)){state.x=nx}else if(allowed(state.x,nz)&&!encounterBlocked(state.x,nz)){state.z=nz}else{state.speed*=.3}
   state.phase+=dt*TAU*gaitFrequency[state.gait]*clamp(state.speed/(gaitSpeed[state.gait]||1),.2,1.2)
 }
 // Free jumps are for fun away from the obstacles; natural hurdles use the
 // distance-based jump above so their whole width is cleared before a landing.
 if(!jumpPlan&&jumpTime>=0){jumpTime+=dt;state.air=Math.max(0,sin(Math.min(1,jumpTime/1.12)*PI)*1.02);if(jumpTime>=1.12){jumpTime=-1;state.air=0;jumpRun=null;praiseJump();notice('Bra!')}}
 }
 greetAtFarm();finishRide();updateStableButton();
 let place=inArena(state.x,state.z)?'Ridbanan':Math.hypot(state.x-FINISH.x,state.z-FINISH.z)<5?'Vid stallet':Math.hypot(state.x,state.z)<48?'Vid gården':clearcut(state.x,state.z)?'Hygget':pasture(state.x,state.z)?'Öppna hagar':state.x>0?'Skogen västerut':'Skogen österut';$('#place').textContent=horseName()+' · '+place;$('#speed').textContent=Math.round(state.speed*3.6)+' km/h';if(state.speed>.5&&state.air<.06)hoofSound();
 weather(dt);if(frames%8===0){updateCourseHUD();refreshTrailUI()}
}
function resize(){let ratio=Math.min(devicePixelRatio||1,mobile?1:software?1.1:1.6,mobile?Math.sqrt(650000/Math.max(1,canvas.clientWidth*canvas.clientHeight)):2),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}}
const mc=$('#map').getContext('2d'),mapScale=.425,mapxy=(x,z)=>[120-x*mapScale,120-z*mapScale];
function mapPoly(pts,color){mc.fillStyle=color;mc.beginPath();pts.forEach((v,i)=>{let q=mapxy(...v);if(i)mc.lineTo(...q);else mc.moveTo(...q)});mc.closePath();mc.fill()}
function drawMap(){
 mc.fillStyle='#566b40';mc.fillRect(0,0,240,240);
 for(let p of fieldPolygons)mapPoly(p,'#9aa76f');for(let p of clearingPolygons)mapPoly(p,'#a59568');
 mc.fillStyle='#344d32';for(let p of forests){let q=mapxy(p[0],p[1]);mc.beginPath();mc.arc(...q,1.1,0,TAU);mc.fill()}
 mc.lineCap='round';mc.lineJoin='round';
 for(let p of paths){mc.strokeStyle=p.road?'#e7d8b8':p.mapped?'#f0ce84':'#b0a384';mc.lineWidth=p.road?2.75:p.mapped?2.4:1.55;mc.beginPath();p.pts.forEach((v,i)=>{let q=mapxy(...v);if(!i)mc.moveTo(...q);else mc.lineTo(...q)});mc.stroke()}
 if(shownRoute.length>1){mc.beginPath();shownRoute.forEach((v,i)=>{const q=mapxy(v.x,v.z);i?mc.lineTo(...q):mc.moveTo(...q)});mc.strokeStyle='#4a452d';mc.lineWidth=4.5;mc.stroke();mc.strokeStyle='#ffe18a';mc.lineWidth=2.7;mc.stroke()}
 for(let w of waterways){mc.strokeStyle='#71a6ac';mc.lineWidth=1.5;mc.beginPath();w.pts.forEach((p,i)=>{let q=mapxy(p.x,p.z);if(i)mc.lineTo(...q);else mc.moveTo(...q)});mc.stroke()}for(let p of ponds){let q=mapxy(p.x,p.z);mc.fillStyle='#78a9ad';mc.beginPath();mc.ellipse(...q,p.rx*mapScale,p.rz*mapScale,0,0,TAU);mc.fill()}
 let h=mapxy(ARENA.x,ARENA.z);mc.fillStyle='#d5bc8b';mc.beginPath();mc.ellipse(...h,ARENA.rx*mapScale,ARENA.rz*mapScale,0,0,TAU);mc.fill();
 for(let b of buildings){let q=mapxy(b.x,b.z);mc.save();mc.translate(...q);mc.rotate(b.angle||0);mc.fillStyle=b.kind==='red'?'#9b5143':b.kind==='home'?'#514c44':'#999c90';mc.fillRect(-b.w*mapScale/2,-b.d*mapScale/2,b.w*mapScale,b.d*mapScale);mc.restore()}
 for(let o of course){let q=mapxy(o.x,o.z);mc.beginPath();mc.arc(...q,4.6,0,TAU);mc.fillStyle=o.done?'#a2d59b':'#f1cb73';mc.strokeStyle='#263a29';mc.lineWidth=1.2;mc.fill();mc.stroke();if(o.done){mc.strokeStyle='#233f28';mc.beginPath();mc.moveTo(q[0]-1.7,q[1]-.3);mc.lineTo(q[0]-.2,q[1]+1.5);mc.lineTo(q[0]+2,q[1]-1.7);mc.stroke()}}
 mc.font='bold 11px system-ui';mc.fillStyle='#fff0c8';mc.textAlign='center';mc.fillText('Gården',132,134);
 let goal=mapxy(FINISH.x,FINISH.z);mc.save();mc.fillStyle='#f6e1ab';mc.strokeStyle='#25382a';mc.lineWidth=1.5;mc.beginPath();mc.arc(...goal,5.7,0,TAU);mc.fill();mc.stroke();mc.fillStyle='#25382a';mc.fillRect(goal[0]-2,goal[1]-3,1,6);for(let i=0;i<2;i++)for(let j=0;j<2;j++)if((i+j)%2===0)mc.fillRect(goal[0]-1+2*i,goal[1]-3+2*j,2,2);mc.font='bold 10px system-ui';mc.textAlign='left';mc.strokeStyle='#25382a';mc.lineWidth=3;mc.strokeText('Mål',goal[0]+8,goal[1]+3);mc.fillStyle='#f8efd5';mc.fillText('Mål',goal[0]+8,goal[1]+3);mc.restore();
 mc.font='bold 10px system-ui';mc.fillStyle='#dbe3c2';mc.fillText('Granskog',48,104);mc.fillText('Hagar',110,181);mc.fillText('Skog',200,75);
 let p=mapxy(state.x,state.z);mc.save();mc.translate(...p);mc.rotate(-state.heading);mc.fillStyle='#fff4c8';mc.strokeStyle='#152a21';mc.lineWidth=2;mc.beginPath();mc.moveTo(0,-8);mc.lineTo(5,5);mc.lineTo(0,2.5);mc.lineTo(-5,5);mc.closePath();mc.stroke();mc.fill();mc.restore();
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
 let gr=ctx.createLinearGradient(0,clamp(horizon,0,H-1),0,H);gr.addColorStop(0,'#98a778');gr.addColorStop(.4,'#748e4d');gr.addColorStop(1,'#516e37');ctx.fillStyle=gr;ctx.fillRect(0,Math.max(0,horizon),W,H);
 const css=c=>'rgb('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+')';
 function fog(c,d){let t=clamp(d/365,0,.60);return c.map((v,i)=>mix(v*atmosphere.light[i],atmosphere.fog[i],t))}
 function polygon(points,c,seal=false){let arr=points.map(view), clipped=[];for(let i=0;i<arr.length;i++){let a=arr[i],b=arr[(i+1)%arr.length];if(a[2]>.18)clipped.push(a);if((a[2]>.18)!==(b[2]>.18)){let t=(.18-a[2])/(b[2]-a[2]);clipped.push(a.map((x,j)=>mix(x,b[j],t)))}}if(clipped.length<3)return;let pp=clipped.map(project);if(pp.every(p=>p[0]<0)||pp.every(p=>p[0]>W)||pp.every(p=>p[1]<0)||pp.every(p=>p[1]>H))return;ctx.beginPath();pp.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();ctx.fillStyle=css(c);ctx.fill();if(seal){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=1.25;ctx.stroke()}}
 // Every track is projected against the terrain rather than a flat background.
 let lines=[];for(let face of [...surfaceFaces,...trailFaces,...waterFaces]){let [x,z]=face.centre,v=view([x,height(x,z),z]);if(v[2]>-8&&v[2]<350&&Math.abs(v[0])<Math.max(10,v[2]*W/F*.67+12))lines.push({p:face.points,d:v[2],c:face.c,water:waterSet.has(face)})}lines.sort((a,b)=>b.d-a.d);for(let l of lines)if(!l.water)polygon(l.p,fog(l.c,l.d),true);for(let l of lines)if(l.water)polygon(l.p,fog(l.c,l.d),true);
 // Trees, buildings and logs share a depth-sorted natural landscape.
 const scenery=[];
 for(let tree of forests){let [x,z,h,type]=tree,b=view([x,height(x,z),z]),visibility=treeVisibility(tree,eye);if(visibility&&b[2]>.4&&b[2]<330&&Math.abs(b[0])<b[2]*W/F*.68+h)scenery.push({d:b[2],tree,b,visibility})}
 for(let b of buildings){let d=view([b.x,height(b.x,b.z),b.z])[2];if(d>-8)for(let face of b.faces)scenery.push({d:faceDepth(face[0],view),buildingFace:face})}
 for(let o of course){let d=view([o.x,height(o.x,o.z),o.z])[2];if(d>-6&&d<220)scenery.push({d,obstacle:o})}
 for(let a of nearbyWildlife()){let d=view([a.x,a.y,a.z])[2];if(d>.3&&d<105&&Math.abs(view([a.x,a.y,a.z])[0])<d*W/F*.65+3)scenery.push({d,animal:a})}
 for(let p of visitorPoses()){let d=view([p.x,p.y,p.z])[2];if(d>.3&&d<105)scenery.push({d,visitor:p})}
 let janneDepth=view([JANNE.x,height(JANNE.x,JANNE.z),JANNE.z])[2];if(janneDepth>.2&&janneDepth<65)scenery.push({d:janneDepth,janne:true});
 for(let f of scenicFaces){let v=view([f.centre[0],f.elevation,f.centre[1]]),d=v[2];if(d>0&&d<160&&Math.abs(v[0])<d*W/F*.7+4)scenery.push({d,scenic:f})}
 for(let b of birdPoses()){let d=view([b.x,b.y,b.z])[2];if(d>1&&d<140&&Math.abs(view([b.x,b.y,b.z])[0])<d*W/F*.65+3)scenery.push({d,bird:b})}
 scenery.sort((a,b)=>b.d-a.d);
 function ellipse(x,y,rx,ry,c){if(rx<=0||ry<=0)return;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=c;ctx.fill()}
 for(let item of scenery){
 if(item.tree){let [x,z,h,type]=item.tree,b=item.b,base=project(b),top=project(view([x,height(x,z)+h,z])),px=base[0],py=base[1],t=top[1],hh=py-t;if(hh<2||hh>H*15)continue;let w=h*.19*F/b[2],tr=Math.max(1,.38*F/b[2]),variation=(sin(x*14+z*2)+1)*.5;
 ellipse(px,py,w*.62,Math.max(1,w*.15),'rgba(26,41,20,.14)');
 ctx.fillStyle=css(fog([.31+variation*.08,.23+variation*.07,.15+variation*.05],b[2]));ctx.fillRect(px-tr*.5,t+hh*.18,tr,hh*.82);
 ctx.fillStyle=css(fog([.51,.39,.24],b[2]));ctx.fillRect(px-tr*.5,t+hh*.28,tr*.23,hh*.72);
 if(item.visibility===1)continue;
 if(type===0){for(let j=0;j<6;j++){let q=j/6,yy=t+hh*(.22+.42*q),peak=t+hh*q*.49,r=w*(.28+q*.9);ctx.beginPath();ctx.moveTo(px,peak);ctx.lineTo(px-r,yy);ctx.lineTo(px-r*.45,yy-hh*.025);ctx.lineTo(px-r*.65,yy+hh*.03);ctx.lineTo(px,yy+hh*.018);ctx.lineTo(px+r*.79,yy+hh*.04);ctx.lineTo(px+r*.46,yy-hh*.025);ctx.lineTo(px+r,yy);ctx.closePath();ctx.fillStyle=css(fog([.14+variation*.09+j*.009,.28+variation*.12+j*.009,.17+variation*.07],b[2]));ctx.fill();ctx.beginPath();ctx.moveTo(px,peak);ctx.lineTo(px+r,yy);ctx.lineTo(px,yy+hh*.018);ctx.closePath();ctx.fillStyle=css(fog([.12+variation*.06,.24+variation*.07,.14+variation*.05],b[2]));ctx.fill()}}
 else{for(let j=0;j<8;j++){let angle=j*2.39,xoff=cos(angle)*w*.67,yoff=sin(angle)*hh*.16,r=w*(.75+j%3*.08);ellipse(px+xoff,t+hh*.23+yoff,r,hh*.15,css(fog([.29+variation*.18+j*.009,.42+variation*.12+j*.007,.18+variation*.07],b[2])))}}
 }else if(item.buildingFace){let [points,color]=item.buildingFace;polygon(points,fog(color,item.d));
 }else if(item.scenic){polygon(item.scenic.points,fog(item.scenic.c,item.d));
 }else if(item.animal||item.bird||item.visitor||item.janne){data=[];if(item.janne)janneMesh();else if(item.animal)animalMesh(item.animal);else if(item.visitor)visitorMesh(item.visitor);else birdMesh(item.bird);paintMesh(data);
 }else if(item.obstacle){let faces=item.obstacle.faces.slice().sort((a,b)=>b[0].reduce((s,p)=>s+view(p)[2],0)/b[0].length-a[0].reduce((s,p)=>s+view(p)[2],0)/a[0].length);for(let [p,c] of faces)polygon(p,fog(c,item.d))}
 }
 for(let [x1,z1,x2,z2] of fences){let n=Math.ceil(Math.hypot(x2-x1,z2-z1)/4);for(let i=0;i<n;i++){let t=i/n,t2=(i+1)/n,x=mix(x1,x2,t),z=mix(z1,z2,t),xx=mix(x1,x2,t2),zz=mix(z1,z2,t2),y=height(x,z),yy=height(xx,zz);if(view([x,y,z])[2]<.2)continue;polygon([[x-.07,y,z],[x+.07,y,z],[x+.07,y+1.2,z],[x-.07,y+1.2,z]],[.39,.31,.19]);for(let k of [.43,.91])polygon([[x,y+k,z],[xx,yy+k,zz],[xx,yy+k+.1,zz],[x,y+k+.1,z]],[.45,.36,.23])}}
 // Nearby tufts and leaf litter mark the motion under the hooves.
 for(let gx=Math.floor((state.x-32)/3)*3;gx<state.x+32;gx+=3)for(let gz=Math.floor((state.z-32)/3)*3;gz<state.z+32;gz+=3){let x=gx+.8*sin(gx*12+gz*19),z=gz+.9*cos(gx*7+gz*17),v=view([x,height(x,z),z]);if(v[2]<1.4||v[2]>35||Math.abs(v[0])>v[2]*W/F*.7||nearPath(x,z,-.75)||inArena(x,z)||farmyard(x,z)||nearWater(x,z))continue;let p=project(v),hh=F/v[2]*.15,ww=hh*.4;ctx.fillStyle='rgba(56,83,36,.48)';ctx.beginPath();ctx.moveTo(p[0]-ww,p[1]);ctx.lineTo(p[0]-ww*.8,p[1]-hh);ctx.lineTo(p[0],p[1]-hh*.40);ctx.lineTo(p[0]+ww*.8,p[1]-hh*.88);ctx.lineTo(p[0]+ww,p[1]);ctx.fill()}
 if(!state.first){let p=project(view([state.x,height(state.x,state.z),state.z])),scale=F/Math.max(1,view([state.x,0,state.z])[2]);ellipse(p[0],p[1],scale*.60,scale*.21,'rgba(24,38,19,.25)')}
 // Render the actual articulated horse mesh with the same camera and geometry as WebGL.
 data=[];horse();paintMesh(data);
 function paintMesh(vertices){let polys=[];for(let i=0;i<vertices.length;i+=18){let a=vertices.slice(i,i+3),b=vertices.slice(i+6,i+9),c=vertices.slice(i+12,i+15),av=view(a),bv=view(b),cv=view(c);if(av[2]<.18||bv[2]<.18||cv[2]<.18)continue;let ap=project(av),bp=project(bv),cp=project(cv);if(Math.abs((bp[0]-ap[0])*(cp[1]-ap[1])-(bp[1]-ap[1])*(cp[0]-ap[0]))<.16)continue;if([ap,bp,cp].every(p=>p[0]<0)||[ap,bp,cp].every(p=>p[0]>W)||[ap,bp,cp].every(p=>p[1]<0)||[ap,bp,cp].every(p=>p[1]>H))continue;polys.push({p:[ap,bp,cp],d:(av[2]+bv[2]+cv[2])/3,c:vertices.slice(i+3,i+6)})}
 polys.sort((a,b)=>b.d-a.d);for(let {p,c} of polys){ctx.beginPath();ctx.moveTo(...p[0]);ctx.lineTo(...p[1]);ctx.lineTo(...p[2]);ctx.closePath();ctx.fillStyle=css(c);ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.25;ctx.stroke()}}

}

function render(now){if(mobile&&now-last<32){requestAnimationFrame(render);return}let dt=clamp((now-last)/1000,0,.16);last=now;update(dt);syncHoofMedia();resize();let y=height(state.x,state.z)+state.air,h=state.heading,delta=Math.atan2(sin(h-camHeading),cos(h-camHeading));camHeading+=delta*(1-Math.exp(-dt*7.0));let f=[sin(camHeading),0,cos(camHeading)],side=[cos(camHeading),0,-sin(camHeading)],portrait=canvas.clientWidth<canvas.clientHeight,eye,target;
 if(state.dismounted){let back=portrait?6.0:5.0;eye=[state.x-back,height(state.x-back,state.z-2.3)+1.7,state.z-2.3];target=[state.x,y+1.43,state.z+.05];}
 else if(state.first){let moving=state.speed>.2,step=moving?Math.abs(sin(state.phase*(state.gait===3?.5:1)))*[0,.045,.095,.15][state.gait]:0,sway=(moving?.016*sin(state.phase):0)+state.roll*.85,chin=.014*sin(state.phase)*clamp(state.speed,0,1),back=-.45;eye=[state.x+f[0]*back+side[0]*sway,y+3.19*currentHorse().scale+step+chin,state.z+f[2]*back+side[2]*sway];target=[state.x+f[0]*18+side[0]*state.bend*.38,y+1.45*currentHorse().scale+step,state.z+f[2]*18+side[2]*state.bend*.38]}else{let back=portrait?8.2:7.3;eye=[state.x-f[0]*back+side[0]*-3.5,y+4.0,state.z-f[2]*back+side[2]*-3.5];target=[state.x+f[0]*2.8,y+1.65,state.z+f[2]*2.8]}
 if(camX===null){[camX,camY,camZ]=eye}else{let a=Math.min(dt*(state.first?16:9),1);camX=mix(camX,eye[0],a);camY=mix(camY,eye[1],a);camZ=mix(camZ,eye[2],a)}
 eye=[camX,camY,camZ];eye[1]=Math.max(eye[1],height(eye[0],eye[2])+1.5);
 paintSky(eye,target,portrait);if(software){softRender(eye,target)}else{gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(loc.vp,false,matMul(perspective((portrait?70:60)*PI/180,canvas.width/canvas.height,.075,360),look(eye,target)));gl.uniform3fv(loc.eye,eye);gl.uniform3fv(loc.fogColor,atmosphere.fog);gl.uniform3fv(loc.lightColor,atmosphere.light);gl.uniform1f(loc.waterTime,natureClock);drawLandscape(eye);data=[];wildlifeMesh();if(Math.hypot(state.x-JANNE.x,state.z-JANNE.z)<65)janneMesh();horse();gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);draw(dynamicBuffer,data.length/6)}paintRain(now);renderTrailSigns(eye,target);if(frames++%(mobile?9:5)===0)drawMap();requestAnimationFrame(render)}
// Field recordings are mixed at their native tempo, with independently adjustable ambience.
const soundFiles={walk:'audio/mixkit-walk.mp3',trot:'audio/mixkit-trot.mp3',canter:'audio/mixkit-canter.mp3',forest:'audio/forest.mp3',leaves:'audio/leaves.mp3',rain:'audio/rain.mp3',land:'audio/mixkit-land.mp3',horse1:'audio/mixkit-snort.mp3',horse2:'audio/mixkit-breath.mp3',horse3:'audio/mixkit-neigh.mp3'};
const gaitTracks=['','walk','trot','canter'];
let audio=null,soundOn=false,master=null,audioLoadStarted=false,voiceBlob=null,praiseUtterance=null,speechPrepared=false,weatherMode='auto',rainAmount=0,hoofVolume=.80,natureVolume=1;
const soundBuffers={},layers={};
// A normal HTML media player works in iOS/Safari even when Web Audio is
// suspended by the operating system or an embedded browser. Each loop has a
// complete recording mix (hoofsteps + birds + wind; rain when appropriate).
const nativePlayer=$('#rideAudio');
const nativeVoice=$('#ownVoiceAudio');
const nativeTracks=['halt','skritt','trav','galopp'];
let audioMode='native',nativeKey='halt-dry',nativeAttempt=0,nativePending=false,nativeBlocked=false,nativeLastSwitch=-Infinity,nativeError='',nativePlaying=false,voiceObjectURL=null;
function paintSoundState(){
 const b=$('#sound'),status=$('#audioStatus');
 let on=soundOn&&!(audioMode==='native'&&nativeBlocked);
 let label=!soundOn?'Ljud av':nativeBlocked&&audioMode==='native'?'Starta ljud':audioMode==='native'&&nativePending?'Laddar ljud…':'Ljud på';
 const description=audioMode==='native'?(nativeBlocked?'Tryck Starta ljud för att tillåta ljud i webbläsaren.':nativePlaying?'Ljudet spelas upp.':nativePending?'Laddar ljudinspelningen…':'Ljudspelaren är redo.'):audio?.state==='running'?'Separata ljud är aktiverade.':'Starta ljud genom att trycka på ljudknappen.';
 if(b.dataset.soundLabel!==label){b.dataset.soundLabel=label;b.innerHTML=(on?'🔊':'🔇')+' <span>'+label+'</span>';b.setAttribute('aria-pressed',String(on))}
 if(status&&status.textContent!==description)status.textContent=description;
}
function chooseNativeKey(){
 const now=performance.now(),g=state.started&&!state.paused&&!state.dismounted&&state.air<.075?state.gait:0;
 // Do not change tracks twice during the first few frames of acceleration.
 // A horse waiting for an obstacle or a passer-by should fall silent after stopping.
 let effective=g;
 if(g&&now-nativeLastSwitch>850&&state.speed<.085)effective=0;
 if(g>1&&state.speed>.085&&state.speed<2.1&&now-nativeLastSwitch>850)effective=1;
 return nativeTracks[effective]+'-'+(rainAmount>.56?'rain':'dry');
}
function startNative(gesture=false){
 const active=soundOn&&state.started&&!document.hidden&&audioMode==='native';
 if(!active){if(!nativePlayer.paused)nativePlayer.pause();nativePlaying=false;nativePending=false;paintSoundState();return}
 if(nativeBlocked&&!gesture)return;
 let key=chooseNativeKey();
 if(gesture&&state.gait>0&&!state.paused&&!state.dismounted&&state.air<.075)key=nativeTracks[state.gait]+'-'+(rainAmount>.56?'rain':'dry');
 // A single, already-unlocked player is reused for every gait and both weather types.
 if(key!==nativeKey){
   nativeKey=key;nativeLastSwitch=performance.now();nativePlaying=false;nativeBlocked=false;nativePending=false;nativeError='';
   nativePlayer.src='audio/mixed/'+(key.startsWith('halt-')?'':'mixkit-')+key+'.mp3';
 }else if(!nativePlayer.paused&&!nativePlayer.ended&&!nativeBlocked){return}
 else if(nativePending&&!gesture){return}
 const request=++nativeAttempt;nativeBlocked=false;nativePending=true;nativeError='';
 nativePlayer.muted=false;try{nativePlayer.volume=1;nativePlayer.playbackRate=1}catch(_){}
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
function useNativeMode(gesture=false){
 audioMode='native';$('#audioMode').value='native';
 if(master&&audio)master.gain.setTargetAtTime(0,audio.currentTime,.03);
 $('#hoofVolume').disabled=true;$('#natureVolume').disabled=true;$('#mixNote').textContent='I kompatibelt läge används en färdig ljudmix. Ändra volymen med din enhets volymknappar.';
 if(gesture)nativeBlocked=false;
 startNative(gesture);
}
function useLayeredMode(){
 nativePlayer.pause();nativeAttempt++;nativePending=false;nativePlaying=false;audioMode='layered';nativeBlocked=false;$('#audioMode').value='layered';
 $('#hoofVolume').disabled=false;$('#natureVolume').disabled=false;$('#mixNote').textContent='Separata volymer för hovslag och skogen.';
 if(soundOn){if(!ensureAudio()){useNativeMode(true);return}syncHoofMedia(true)}paintSoundState();
}

function soundGain(value){const g=audio.createGain();g.gain.value=value;g.connect(master);return g}
function ensureAudio(){
 try{
  if(!audio){let C=window.AudioContext||window.webkitAudioContext;if(!C)return false;audio=new C();master=audio.createGain();master.gain.value=0;let limiter=audio.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=3;master.connect(limiter);limiter.connect(audio.destination)}
  if(audio.state==='suspended'||audio.state==='interrupted')audio.resume().catch(()=>{if(audioMode==='layered')useNativeMode(false)});
  if(!audioLoadStarted){audioLoadStarted=true;for(let [name,url] of Object.entries(soundFiles))fetch(url).then(r=>{if(!r.ok)throw Error('Ljudfil saknas');return r.arrayBuffer()}).then(b=>audio.decodeAudioData(b)).then(b=>{soundBuffers[name]=b;if(name!=='land'&&!name.startsWith('horse'))startLayer(name)}).catch(e=>{console.warn('Ljud:',name,e);if(name==='forest'||name==='walk'){if(audioMode==='layered')useNativeMode(false);$('#sound').title='Tryck på ljudknappen om du inte hör något.'}})}
  return true;
 }catch(e){console.warn(e);return false}
}
function startLayer(name){
 if(layers[name]||!soundBuffers[name]||!audio)return;
 const src=audio.createBufferSource(),gain=soundGain(0);src.buffer=seamlessLoop(soundBuffers[name],gaitTracks.includes(name)?.045:Math.min(3,soundBuffers[name].duration*.2));src.loop=true;src.connect(gain);src.start();layers[name]={src,gain};
}
// Crossfade the end into the beginning once, without playback timers.
function seamlessLoop(input,seconds){
 const overlap=Math.min(Math.floor(seconds*input.sampleRate),Math.floor(input.length/3));
 if(overlap<2)return input;
 const length=input.length-overlap,output=audio.createBuffer(input.numberOfChannels,length,input.sampleRate);
 for(let c=0;c<input.numberOfChannels;c++){
  const from=input.getChannelData(c),to=output.getChannelData(c);
  for(let i=0;i<overlap;i++){const t=i/(overlap-1);to[i]=from[length+i]*(1-t)+from[i]*t}
  to.set(from.subarray(overlap,length),overlap);
 }
 return output;
}
function weather(dt=0){let phase=(natureClock+35)%540,shower=clamp(Math.min((phase-205)/65,(410-phase)/100),0,1),goal=weatherMode==='rain'?1:weatherMode==='dry'?0:shower;rainAmount=mix(rainAmount,goal,1-Math.exp(-dt/12));$('#rainEffect').style.opacity=rainAmount;$('#game').classList.toggle('rainy',rainAmount>.35)}
const rainCanvas=$('#rainEffect'),rainCtx=rainCanvas.getContext('2d');
const drops=Array.from({length:115},(_,i)=>({x:(sin(i*41.7)*43758.5453)%1,y:(cos(i*13.2)*26245.25)%1,rate:.64+(i%7)*.09,len:9+i%13}));
function paintRain(now){
 if(rainAmount<.018)return;let W=canvas.clientWidth,H=canvas.clientHeight;if(rainCanvas.width!==W||rainCanvas.height!==H){rainCanvas.width=W;rainCanvas.height=H}
 rainCtx.clearRect(0,0,W,H);rainCtx.strokeStyle='rgba(225,237,240,.42)';rainCtx.lineWidth=.85;rainCtx.beginPath();
 for(let i=0;i<drops.length*rainAmount;i++){let p=drops[i],u=((p.x-now*.00010*p.rate)%1+1)%1,v=((p.y+now*.00060*p.rate)%1+1)%1,x=u*W,y=v*H;rainCtx.moveTo(x,y);rainCtx.lineTo(x-p.len*.17,y+p.len)}rainCtx.stroke();
}
function layerGain(name,value){
 let l=layers[name];if(l)l.gain.gain.setTargetAtTime(value,audio.currentTime,gaitTracks.includes(name)?.18:1.2);
}
function syncHoofMedia(gesture=false){
 if(soundOn&&state.started&&!document.hidden&&!state.paused&&!state.dismounted&&state.air<.06)occasionalHorseSound();
 if(audioMode==='native'){startNative(gesture);return}
 if(!audio)return;
 const active=soundOn&&state.started&&!document.hidden;
 master.gain.setTargetAtTime(active?1:0,audio.currentTime,.055);
 const riding=active&&!state.paused&&!state.dismounted&&state.air<.06&&state.speed>.10;
 let g=state.gait;
 if(riding&&state.speed>0&&state.speed<2.1&&g>1)g=1;
 const rate=clamp(state.speed/(gaitSpeed[g]||1),.68,1.10);
 for(let i=1;i<=3;i++){let name=gaitTracks[i],l=layers[name];if(!l)continue;
   l.src.playbackRate.setTargetAtTime(i===g?rate:1,audio.currentTime,.12);
   layerGain(name,riding&&i===g?hoofVolume*(.45+.40*clamp(state.speed/(gaitSpeed[g]||1),0,1)):0)
 }
 const n=active?(state.paused?.35:1)*natureVolume:0;
 layerGain('forest',n*(1-.63*rainAmount)*1.12);
 layerGain('leaves',n*(.42+.13*sin(natureClock*.12)+.14*clamp(state.speed/8,0,1))*(1-.2*rainAmount));
 layerGain('rain',n*rainAmount*.88);
}
let nextHorseSound=24,nativeHorse=null;
function occasionalHorseSound(){
 if(natureClock<nextHorseSound)return;
 const name=Math.random()<.12?'horse3':(Math.random()<.5?'horse1':'horse2');
 if(audioMode==='native'){
  nextHorseSound=natureClock+48+Math.random()*65;
  nativeHorse=new Audio(soundFiles[name]);nativeHorse.volume=.42;nativeHorse.play().catch(()=>{});return;
 }
 if(!audio||audio.state!=='running'||!soundBuffers[name])return;
 nextHorseSound=natureClock+48+Math.random()*65;
 const buffer=soundBuffers[name],src=audio.createBufferSource(),gain=soundGain(0),now=audio.currentTime;
 src.buffer=buffer;src.connect(gain);gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.42*hoofVolume,now+.12);gain.gain.setValueAtTime(.42*hoofVolume,now+Math.max(.12,buffer.duration-.22));gain.gain.linearRampToValueAtTime(0,now+buffer.duration);src.start(now);src.onended=()=>{src.disconnect();gain.disconnect()};
}
function ambience(){weather()}
function hoofSound(){} // Recorded gait loops are paced by actual speed in syncHoofMedia.
function landingSound(){
 if(audioMode==='native')return;
 if(!soundOn||!audio||audio.state!=='running'||!soundBuffers.land)return;
 const src=audio.createBufferSource(),gain=soundGain(.56*hoofVolume);src.buffer=soundBuffers.land;src.connect(gain);src.start();
 src.onended=()=>{src.disconnect();gain.disconnect()}
}
function prepareSpeech(){
 if(audioMode==='native')return;
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 try{const synth=window.speechSynthesis;synth.getVoices();synth.resume();if(!speechPrepared){speechPrepared=true;const u=new SpeechSynthesisUtterance('Bra');u.lang='sv-SE';u.volume=0;synth.speak(u)}}catch(e){}
}
function praiseJump(){
 landingSound();
 speakLine('Bra!');
}
function speakLine(message){
 if(!soundOn)return;
 if(message==='Bra!'&&voiceObjectURL&&audioMode==='native'){nativeVoice.currentTime=0;nativeVoice.play().catch(()=>{});return}
 if(message==='Bra!'&&voiceBlob&&audio&&audio.state==='running'){
  const source=audio.createBufferSource(),gain=soundGain(1);source.buffer=voiceBlob;source.connect(gain);source.start();source.onended=()=>{source.disconnect();gain.disconnect()};return;
 }
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 try{
  const synth=window.speechSynthesis,voices=synth.getVoices();
  const voice=voices.find(v=>v.lang.toLowerCase().replace('_','-')==='sv-se')||voices.find(v=>v.lang.toLowerCase().startsWith('sv'));
  const line=new SpeechSynthesisUtterance(message);line.lang='sv-SE';if(voice)line.voice=voice;line.rate=.99;line.pitch=1.03;line.volume=1;
  if(synth.speaking||synth.pending)synth.cancel();
  praiseUtterance=line;line.onend=line.onerror=()=>{if(praiseUtterance===line)praiseUtterance=null};
  synth.resume();synth.speak(line);
 }catch(e){console.warn('Röst',e)}
}
function setSound(on){
 soundOn=!!on;if(soundOn){
   if(audioMode==='native'){nativeBlocked=false;startNative(true)}
   else {if(!ensureAudio()){useNativeMode(true)}else{prepareSpeech();syncHoofMedia(true)}}
 }else{
   nativeAttempt++;nativePlayer.pause();nativeVoice.pause();if(nativeHorse)nativeHorse.pause();nativePlaying=false;nativePending=false;nativeBlocked=false;
   if(window.speechSynthesis){window.speechSynthesis.cancel();praiseUtterance=null}
   if(master&&audio)master.gain.setTargetAtTime(0,audio.currentTime,.045);
 }
 paintSoundState()
}
function resumeGameSound(){
 if(!soundOn||!state.started)return;
 if(audioMode==='native'){startNative(true);return}
 if(ensureAudio()){prepareSpeech();syncHoofMedia(true)}else useNativeMode(true);
}
$('#audioMode').onchange=e=>{if(e.target.value==='native')useNativeMode(true);else useLayeredMode()};
$('#weather').onchange=e=>{weatherMode=e.target.value;weather();syncHoofMedia(true)};
$('#hoofVolume').oninput=e=>{hoofVolume=+e.target.value/100;syncHoofMedia()};
$('#natureVolume').oninput=e=>{natureVolume=+e.target.value/100;syncHoofMedia()};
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
$('#sound').onclick=()=>{if(soundOn&&audioMode==='native'&&nativeBlocked){nativeBlocked=false;nativeKey='';startNative(true)}else setSound(!soundOn)};
useLayeredMode();
$('#mapToggle').onclick=()=>{let big=$('.map').classList.toggle('expanded');$('#mapToggle').setAttribute('aria-expanded',String(big));$('#mapToggle').setAttribute('aria-label',big?'Förminska kartan':'Förstora kartan')};
function pause(){if(!state.started||state.dismounted||!$('#finished').classList.contains('hidden'))return;state.paused=!state.paused;held={};resetJoystick();$('#paused').classList.toggle('hidden',!state.paused)}
const RIDE_KEY='magic-trail-ride-v11';
function saveRide(){if(!state.started||jumpPlan||state.air>.05)return;try{localStorage.setItem(RIDE_KEY,JSON.stringify({horse:horseKey,x:state.x,z:state.z,heading:state.heading,first:state.first,finished:state.finished,dismounted:state.dismounted,done:course.filter(o=>o.done).map(o=>o.id)}))}catch(e){}}
let savedRide=null;try{let r=JSON.parse(localStorage.getItem(RIDE_KEY));if(r&&[r.x,r.z,r.heading].every(Number.isFinite)&&Math.abs(r.x)<=274&&Math.abs(r.z)<=274&&Array.isArray(r.done))savedRide=r}catch(e){}
if(savedRide){horseKey=HORSES[savedRide.horse]?savedRide.horse:'maggie';leftFarm=Math.hypot(savedRide.x-FINISH.x,savedRide.z-FINISH.z)>20;$('#start').innerHTML='Fortsätt ridturen <span>→</span>';$('#startHome').classList.remove('hidden')}
function restoreRide(){if(!savedRide)return;Object.assign(state,{x:savedRide.x,z:savedRide.z,heading:savedRide.heading,first:savedRide.first!==false,gait:0,speed:0});trailChoice=null;for(let o of course)o.done=savedRide.done.includes(o.id);score=course.reduce((n,o)=>n+(o.done?o.points:0),0);state.finished=savedRide.finished===true&&course.every(o=>o.done);if(savedRide.dismounted===true&&Math.hypot(state.x-FINISH.x,state.z-FINISH.z)<3.2)setDismounted(true);camX=null;camHeading=state.heading;updateCameraButton();savedRide=null}
window.addEventListener('pagehide',saveRide);document.addEventListener('visibilitychange',()=>{if(document.hidden){saveRide();syncHoofMedia()}else if(soundOn){if(audioMode==='native')startNative(false);else {ensureAudio();syncHoofMedia()}}});setInterval(saveRide,4000);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();saveRide();state.paused=true;$('#error h2').textContent='Ridturen pausades';$('#error p').textContent='Prova att ladda om spelet. Där du red och dina poäng finns sparade på denna enhet.';$('#error').classList.remove('hidden')});
$('#reload').onclick=()=>location.reload();
setHorse(horseKey);
document.querySelectorAll('input[name="horse-start"]').forEach(r=>r.addEventListener('change',()=>{
 if(!r.checked)return;setHorse(r.value);
 const same=savedRide&&horseKey===(savedRide.horse||'maggie');
 $('#start').textContent=same?'Fortsätt ridturen':'Rid ut med '+horseName();
 $('#startHome').classList.toggle('hidden',!same);
}));
$('#stableHorse').onchange=()=>{if(state.dismounted){setHorse($('#stableHorse').value);saveRide();showHint('Du valde '+horseName())}};
$('#startHome').onclick=()=>{savedRide=null;try{localStorage.removeItem(RIDE_KEY)}catch(e){}$('#start').click()};
$('#start').onclick=()=>{if(savedRide&&horseKey!==(savedRide.horse||'maggie')){savedRide=null;leftFarm=false;welcomed=false;try{localStorage.removeItem(RIDE_KEY)}catch(e){}}restoreRide();state.started=true;$('#place').textContent=horseName()+' · Vid gården';$('#welcome').classList.add('hidden');setSound(true);updateCourseHUD();if(!state.dismounted)showHint(state.finished?'Rid vidare när du vill':'Dra joysticken uppåt eller välj skritt',3500);updateStableButton()};
$('#trailToggle').onclick=()=>{guideOn=!guideOn;manualTrail=0;trailChoice=null;trailSwitchAt=-Infinity;refreshTrailUI();showHint(guideOn?'Stighjälp på — styr vid korsningarna':'Fri ridning')};$('#findTrail').onclick=findTrail;
$('#finishContinue').onclick=leaveFinish;
$('#finishDismount').onclick=()=>setDismounted(true);
$('#finishNew').onclick=()=>resetCourse();
$('#stableDismount').onclick=()=>{if(state.speed<.42&&!jumpPlan&&Math.hypot(state.x-FINISH.x,state.z-FINISH.z)<3.2)setDismounted(true)};
$('#mountAgain').onclick=()=>{setDismounted(false);showHint('Sitt upp och välj gångart')};
$('#dismountNew').onclick=()=>resetCourse();
$('#restartCourse').onclick=()=>{resetCourse();$('#paused').classList.add('hidden');state.paused=false};$('#resume').onclick=()=>{pause();resumeGameSound()};$('#menu').onclick=pause;$('#reset').onclick=()=>{reset();pause()};$('#home').onclick=reset;$('#jump').onclick=()=>{resumeGameSound();jump()};$('#camera').onclick=turnCamera;updateCameraButton();
document.querySelectorAll('[data-gait]').forEach(b=>b.onclick=()=>{selectGait(+b.dataset.gait);resumeGameSound()});
const joystick=$('#joystick'),joyKnob=$('#joyKnob');
function resetJoystick(){
 let p=joyPointer;joyPointer=null;joyX=0;joyLastGait=null;joyKnob.style.transform='translate(0px,0px)';joystick.classList.remove('active');
 if(p!==null&&joystick.hasPointerCapture(p))joystick.releasePointerCapture(p);
}
function moveJoystick(e){
 if(e.pointerId!==joyPointer||state.paused||!state.started)return;
 const rect=joystick.getBoundingClientRect(),r=Math.max(1,(rect.width-joyKnob.offsetWidth)/2-5);
 let dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2;
 let mag=Math.hypot(dx,dy);if(mag>r){dx*=r/mag;dy*=r/mag}
 joyKnob.style.transform='translate('+dx+'px,'+dy+'px)';
 const x=dx/r,y=-dy/r;
 // A small centre dead zone prevents accidental turns; the rest is analogue.
 joyX=Math.sign(x)*Math.pow(Math.max(0,(Math.abs(x)-.045)/.955),.76);
 // Vertical intent changes the gait. Releasing keeps the chosen gait, so long rides
 // do not require holding the thumb down.
 if(Math.abs(y)>.43&&Math.abs(y)>Math.abs(x)*1.45){
   let g=y<-.43?0:y>.88?3:y>.67?2:1;
   if(g!==joyLastGait){joyLastGait=g;if(g!==state.gait){selectGait(g);resumeGameSound()}}
 }else joyLastGait=null;
}
joystick.addEventListener('pointerdown',e=>{if(joyPointer!==null||!state.started||state.paused)return;e.preventDefault();joyPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);joystick.classList.add('active');moveJoystick(e);resumeGameSound()});
joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer){e.preventDefault();moveJoystick(e)}});
for(let event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,e=>{if(e.pointerId===joyPointer)resetJoystick()});
const codes=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Digit0','Digit1','Digit2','Digit3','Space','KeyC','Escape','KeyH'];
window.addEventListener('keydown',e=>{if(!codes.includes(e.code)||!state.started)return;e.preventDefault();held[e.code]=true;if(e.repeat)return;if(e.code==='Escape'){pause();return}if(state.paused)return;if(['ArrowUp','KeyW'].includes(e.code))selectGait(state.gait+1);if(['ArrowDown','KeyS'].includes(e.code))selectGait(state.gait-1);if(e.code.startsWith('Digit'))selectGait(+e.code.slice(-1));if(e.code==='Space')jump();if(e.code==='KeyC')turnCamera();if(e.code==='KeyH')reset();resumeGameSound()});
window.addEventListener('keyup',e=>held[e.code]=false);window.addEventListener('blur',()=>{held={};resetJoystick()});
updateCourseHUD();refreshTrailUI();requestAnimationFrame(render);
