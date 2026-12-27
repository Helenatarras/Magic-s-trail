'use strict';
// Toarp. Mapzen Terrain Tiles, terrarium/13/4391/2538, sampled near 56.29697,12.99974.
// European terrain produced using Copernicus data and information funded by the EU (EU-DEM).
// https://registry.opendata.aws/terrain-tiles/ | https://github.com/tilezen/joerd/blob/master/docs/attribution.md
// Decimetres, north to south, west to east. Game X increases westward.
const toarpDEM=[
[1023,1003,979,948,911,878,865,852,844,843,844,850,857,862,867,871,863,848,833,819,801,797,805,815,819],
[1013,994,971,942,908,880,867,855,847,846,847,853,860,862,861,860,855,848,839,829,815,810,815,821,820],
[991,974,954,930,903,879,868,856,849,847,846,850,855,852,850,847,844,839,834,829,821,818,820,822,815],
[955,944,929,912,893,875,864,855,847,843,839,839,840,833,834,836,830,822,816,817,819,820,819,815,805],
[920,911,901,890,877,863,854,846,839,833,829,825,821,814,818,824,817,805,799,806,817,821,817,807,795],
[893,883,872,863,853,842,834,826,820,818,816,811,805,800,805,812,806,795,792,805,821,824,814,800,788],
[871,860,846,836,828,820,812,804,800,802,804,799,792,789,794,800,797,790,791,806,823,823,808,791,780],
[853,841,827,818,813,807,799,790,788,794,801,796,789,785,787,789,790,790,794,805,814,809,792,775,765],
[838,829,816,808,805,800,793,782,782,792,802,798,791,784,780,779,784,792,798,800,796,785,769,754,745],
[831,825,815,807,800,793,786,776,775,787,797,794,786,775,769,766,773,784,790,786,775,763,749,736,727],
[833,831,825,814,798,784,778,770,768,776,783,780,772,758,753,752,756,763,766,763,754,743,732,722,713],
[835,836,832,820,798,779,774,769,766,769,773,767,756,742,739,738,739,742,744,742,736,727,718,709,702],
[834,834,830,819,800,783,779,776,774,775,773,761,746,732,729,726,726,728,731,730,726,718,706,697,695],
[829,828,823,814,801,789,787,786,786,785,779,762,744,728,723,717,715,719,723,722,718,709,697,688,690],
[822,819,812,806,799,792,792,795,796,795,788,771,750,730,722,714,711,715,718,713,705,696,687,683,686],
[814,808,801,797,794,792,796,801,804,804,800,784,762,737,725,715,711,714,715,705,690,681,679,681,683],
[805,799,794,791,791,792,798,805,810,812,811,798,777,749,734,721,716,716,712,698,681,674,677,682,685],
[798,794,791,790,790,792,799,807,813,817,820,812,795,766,748,732,724,718,709,694,677,673,679,686,691],
[793,791,791,793,795,799,805,811,818,824,829,825,813,786,763,742,728,715,700,687,674,672,679,686,692],
[791,791,794,800,807,814,819,823,827,832,838,838,829,804,775,746,724,703,685,675,668,668,673,680,684],
[791,791,796,806,818,827,831,833,836,842,851,853,846,820,785,747,716,689,668,663,661,661,664,670,673],
[790,791,797,806,817,827,831,835,842,856,870,872,863,834,793,748,712,679,656,653,653,653,655,659,663],
[790,791,796,802,808,817,823,829,844,867,888,889,876,846,801,750,711,675,650,646,646,646,646,649,654],
[790,788,791,794,800,809,815,821,838,866,891,892,880,853,807,757,717,681,654,648,645,643,643,643,649],
[789,785,782,785,793,803,807,811,826,853,879,884,876,853,813,767,730,695,668,659,651,647,645,643,648]
];
const terrainSize=961, terrainRadius=480, relief=1.28;
const elevations=new Float32Array(terrainSize*terrainSize);
const groundTiles=[];
let terrainIndex,terrainCount;
function ramp(a,b,t){
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return u*u*(3-2*u);
}
function cubic(a,b,c,d,k){return b+.5*k*(c-a+k*(2*a-5*b+4*c-d+k*(3*(b-c)+d-a)))}
function topo(x,z){
 const u=Math.max(0,Math.min(23.999,(480-x)/40)),v=Math.max(0,Math.min(23.999,(480-z)/40));
 const i=Math.floor(u),j=Math.floor(v),t=u-i,s=v-j;
 function row(y){
   const r=toarpDEM[Math.max(0,Math.min(24,y))];
   return cubic(r[Math.max(0,i-1)],r[i],r[i+1],r[Math.min(24,i+2)],t);
 }
 return .1*cubic(row(j-1),row(j),row(j+1),row(j+2),s);
}
function hashGround(i,j){
 let n=Math.imul(i,374761393)+Math.imul(j,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/2147483648-1;
}
// A 961 m row samples the same noise lattice repeatedly. Only generate
// hashes for a new cell row. Keep double precision until final storage.
function roughBand(size,dx=0,dz=0){
 const columns=new Uint16Array(terrainSize),fractions=new Float64Array(terrainSize);
 const first=Math.floor((-480+dx)/size);
 for(let k=0;k<terrainSize;k++){
   const x=(k-480+dx)/size,i=Math.floor(x);
   columns[k]=i-first;fractions[k]=ramp(0,1,x-i);
 }
 let a=new Float64Array(columns[960]+2),b=new Float64Array(a.length),last=-Infinity,v=0;
 function row(z){
  const u=(z+dz)/size,j=Math.floor(u);
  v=ramp(0,1,u-j);
  if(last===j)return;
  if(last+1===j){const t=a;a=b;b=t}
  else for(let i=0;i<a.length;i++)a[i]=hashGround(i+first,j);
  for(let i=0;i<b.length;i++)b[i]=hashGround(i+first,j+1);
  last=j;
 }
 function value(k){
  const i=columns[k],u=fractions[k];
  return mix(mix(a[i],a[i+1],u),mix(b[i],b[i+1],u),v);
 }
 return {row,value};
}
function terrainIndexAt(x,z){return (z+480)*961+x+480}
function buildRelief(){
 const centre=topo(0,0),verge=new Float32Array(elevations.length).fill(10);
 const stream=new Float32Array(elevations.length).fill(10);
 // Stamp distance to the edge of each winding track and watercourse once at load time.
 function mark(layer,x,z,dx,dz,width){
   const r=Math.ceil(width+6),inv=1/(dx*dx+dz*dz||1);
   for(let v=Math.floor(z)-r;v<=z+r;v++)for(let u=Math.floor(x)-r;u<=x+r;u++){
     const a=u-x,b=v-z,k=clamp((a*dx+b*dz)*inv,0,1),i=terrainIndexAt(u,v);
     layer[i]=Math.min(layer[i],Math.sqrt((a-k*dx)**2+(b-k*dz)**2)-width);
   }
 }
 for(const s of trailSegments)mark(verge,s.x,s.z,s.dx,s.dz,s.path.w*.5);
 for(const w of waterways)for(let k=1;k<w.pts.length;k++){
   const a=w.pts[k-1],b=w.pts[k];mark(stream,a.x,a.z,b.x-a.x,b.z-a.z,a.w);
 }
 // Interpolate each DEM row horizontally once, then blend down the columns.
 const rows=toarpDEM.map(r=>Float64Array.from({length:961},(_,k)=>{
  const u=Math.min(23.999,(960-k)/40),i=Math.floor(u);
  return cubic(r[Math.max(0,i-1)],r[i],r[i+1],r[Math.min(24,i+2)],u-i);
 }));
 const bands=[roughBand(36,39,-71),roughBand(16,-5),roughBand(7),roughBand(3.2,3,-21),roughBand(1.56),roughBand(19,-83,17),roughBand(8)];
 const [moorA,moorB,rippleA,rippleB,rippleC,moisture,lip]=bands;
 for(let z=-480;z<=480;z++){
  for(const band of bands)band.row(z);
  const v=Math.min(23.999,(480-z)/40),j=Math.floor(v);
  const a=rows[Math.max(0,j-1)],b=rows[j],c=rows[j+1],e=rows[Math.min(24,j+2)];
  for(let x=-480;x<=480;x++){
   const k=x+480;
   const i=terrainIndexAt(x,z),d=verge[i],bank=stream[i];
   const farm=ramp(0,32,Math.max(Math.abs(x-5)-42,Math.abs(z-1)-27));
   const hill=(.1*cubic(a[k],b[k],c[k],e[k],v-j)-centre)*relief;
   const moor=moorA.value(k)*2.12+moorB.value(k)*.76;
   const off=ramp(.1,2.9,d),dry=ramp(.3,4,bank);
   const ripples=rippleA.value(k)*.36+rippleB.value(k)*.154+rippleC.value(k)*.068;
   // Discontinuous drainage cuts with a raised outer lip. Leave gaps at junctions.
   const wet=ramp(-.4,.28,moisture.value(k));
   const cut=d-2.45-.33*lip.value(k);
   const ditch=wet*(-.53*(1-ramp(0,1.69,Math.abs(cut)))+.134*(1-ramp(0,1.15,Math.abs(cut-1.91))));
   const gully=Math.abs(x-182-17*sin(z*.042)-5*sin(z*.097));
   const hollow=-.87*(1-ramp(0,3.9,gully))*ramp(57,100,z)*(1-ramp(196,247,z));
   const channel=-.43*(1-ramp(-.12,3,bank));
   const details= ripples*(.16+.84*off)+ditch+hollow*off;
   elevations[i]=farm*(hill+moor*(.58+.42*dry)+dry*details+channel);
 }
 }
 // Calm, level pools with a gently sloping rim and a bed below the water plane.
 for(const p of ponds){
   const level=height(p.x,p.z);p.level=level;
   for(let z=Math.floor(p.z-p.rz-15);z<=p.z+p.rz+15;z++)for(let x=Math.floor(p.x-p.rx-15);x<=p.x+p.rx+15;x++){
     const d=(Math.hypot((x-p.x)/p.rx,(z-p.z)/p.rz)-1)*Math.min(p.rx,p.rz);
     const i=terrainIndexAt(x,z);
     elevations[i]=mix(level-.14*(1-ramp(-3,0,d)),elevations[i],ramp(1,11,d));
   }
 }
 // Limit isolated steep edges so a horse can cross a ditch at walking pace.
 for(const sign of [1,-1,1,-1]){
   const start=sign===1?962:elevations.length-963;
   for(let i=start;i>=962&&i<elevations.length-962;i+=sign){
     if(i%961===0||i%961===960)continue;
     const a=elevations[i-sign],b=elevations[i-961*sign];
     elevations[i]=clamp(elevations[i],Math.max(a,b)-.39,Math.min(a,b)+.39);
   }
 }
}
function terrainY(x,z){
 const u=clamp(x+480,0,959.99999),v=clamp(z+480,0,959.99999);
 const a=u|0,b=v|0,i=a+961*b,s=u-a,t=v-b,H=elevations;
 return t>=s?H[i]*(1-t)+H[i+961]*(t-s)+H[i+962]*s:H[i]*(1-s)+H[i+1]*(s-t)+H[i+962]*t;
}
function incline(x,z,h,r=1.8){
 const dx=sin(h)*r,dz=cos(h)*r;
 return (terrainY(x+dx,z+dz)-terrainY(x-dx,z-dz))/(2*r);
}
function groundLight(x,z){
 const dx=terrainY(x+1,z)-terrainY(x-1,z),dz=terrainY(x,z+1)-terrainY(x,z-1);
 return clamp(.96-.42*dx+.62*dz,.56,1.27);
}
// Shared indices across patches keep the one-metre ground grid within WebGL 1 limits.
function buildGround(){
 if(software)return;
 const side=60,n=side+1,indices=[];
 for(let z=0;z<side;z++)for(let x=0;x<side;x++){
   let k=z*n+x;indices.push(k,k+n,k+n+1,k,k+n+1,k+1);
 }
 terrainIndex=gl.createBuffer();terrainCount=indices.length;
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,terrainIndex);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 const buffer=gl.createBuffer(),verts=new Float32Array(n*n*4);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,256*verts.byteLength,gl.STATIC_DRAW);
 for(let z=-480;z<480;z+=side)for(let x=-480;x<480;x+=side){
   let i=0;
   for(let b=z;b<=z+side;b++)for(let a=x;a<=x+side;a++){
     verts[i++]=a;verts[i++]=elevations[terrainIndexAt(a,b)];verts[i++]=b;verts[i++]=groundLight(a,b);
   }
   const offset=groundTiles.length*verts.byteLength;
   gl.bufferSubData(gl.ARRAY_BUFFER,offset,verts);
   groundTiles.push({buffer,x:x+30,z:z+30,offset});
 }
}
function renderGround(eye,target){
 gl.bindBuffer(gl.ARRAY_BUFFER,groundTiles[0].buffer);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,terrainIndex);
 const forward=norm(sub(target,eye));
 for(const tile of groundTiles){
   const x=tile.x-eye[0],z=tile.z-eye[2];
   if(x*forward[0]+z*forward[2]<-70||x*x+z*z>405*405)continue;
   gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,16,tile.offset);
   gl.vertexAttribPointer(loc.c,1,gl.FLOAT,false,16,tile.offset+12);
   gl.drawElements(gl.TRIANGLES,terrainCount,gl.UNSIGNED_SHORT,0);
 }
}
function reliefMap(){
 const img=mc.getImageData(0,0,480,480);
 for(let j=0;j<480;j++)for(let i=0;i<480;i++){
   const x=(240-i)/(2*mapScale),z=(240-j)/(2*mapScale);
   const h=terrainY(x,z),s=groundLight(x,z),k=4*(j*480+i);
   const contour=Math.abs(h/5-Math.round(h/5))<.035;
   const gain=(.98+(s-.96)*1.6)*(contour?.76:1);
   for(let c=0;c<3;c++)img.data[k+c]=img.data[k+c]*gain+clamp(h,-16,26)*(c===2?-.23:.64);
 }
 mc.putImageData(img,0,0);
}
