'use strict';
// Draw Medvind's sky into the riding game's existing background. Keep its
// astronomical layer between the sky and the translucent volume pass.
const rideSky=(()=>{
 let renderer,failed=false,bytes;
 async function unpack(){
  const raw=atob(medvindArt.packedClouds),zipped=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)zipped[i]=raw.charCodeAt(i);
  const stream=new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
  bytes=new Uint8Array(await new Response(stream).arrayBuffer());
 }
 function create(){
  const surface=document.createElement('canvas'),g=surface.getContext('webgl2',{alpha:true,antialias:false,depth:false});
  if(!g)return null;
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true});
  surface.addEventListener('webglcontextrestored',()=>{renderer=null;failed=false});
  function program(code){
   const p=g.createProgram();
   function compile(type,src){
    const s=g.createShader(type);
    g.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);g.compileShader(s);
    if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
    g.attachShader(p,s);g.deleteShader(s);
   }
   compile(g.VERTEX_SHADER,`uniform vec3 forward,across,upward;
    out vec3 ray;
    void main(){
     vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
     gl_Position=vec4(q,0.,1.);ray=forward+across*q.x+upward*q.y;
    }`);
   compile(g.FRAGMENT_SHADER,'in vec3 ray;out vec4 colour;\n#define texture2D texture\n#define gl_FragColor colour\n'+code);
   g.linkProgram(p);
   if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
   const locations=new Map();
   return values=>{
    g.useProgram(p);
    for(const [key,value] of Object.entries(values)){
     if(!locations.has(key))locations.set(key,g.getUniformLocation(p,key));
     const loc=locations.get(key);
     if(loc===null)continue;
     if(['noiseTex','atlas','vapour'].includes(key))g.uniform1i(loc,value);
     else if(typeof value==='number')g.uniform1f(loc,value);
     else g['uniform'+value.length+'fv'](loc,value);
    }
   };
  }
  const sky=program(`uniform vec3 high,middle,horizon,sun,moonDir,cameraPosition,body,edge;
   uniform float night,moonLight,moonSize,blueHour,storm,clock,airTime;
   uniform vec4 climate;
   uniform sampler2D noiseTex;
   float fetchWeight(vec2 p){return 0.;}
   `+medvindArt.sky+'void main(){colour=vec4(sky(normalize(ray)),1.);}');
  const clouds=program(medvindArt.clouds+'void main(){bank(normalize(ray));}');
  function texture(unit,size,data){
   const type=unit?g.TEXTURE_3D:g.TEXTURE_2D;
   g.activeTexture(g.TEXTURE0+unit);g.bindTexture(type,g.createTexture());
   if(unit)g.texImage3D(type,0,g.R8,size,size,size,0,g.RED,g.UNSIGNED_BYTE,data);
   else g.texImage2D(type,0,g.RGBA,size,size,0,g.RGBA,g.UNSIGNED_BYTE,data);
   g.texParameteri(type,g.TEXTURE_MIN_FILTER,g.LINEAR);
   g.texParameteri(type,g.TEXTURE_MAG_FILTER,g.LINEAR);
  }
  const rand=medvindArt.rand(43221);
  texture(0,256,Uint8Array.from({length:256*256*4},()=>rand()*256));
  texture(1,medvindArt.cloudSize*4,bytes);
  texture(2,32,Uint8Array.from({length:32**3},(_,i)=>medvindArt.hashCell(i,87)*256));
  return {surface,g,sky,clouds};
 }
 function draw(frame,uniforms,banks,between){
  if(failed||!bytes||software)return false;
  try{
   renderer??=create();
   if(!renderer){failed=true;return false}
   const {surface,g,sky,clouds}=renderer,{W,H,F,forward,right,up}=frame;
   if(surface.width!==W||surface.height!==H){surface.width=W;surface.height=H}
   g.viewport(0,0,W,H);
   const common={...uniforms,forward,across:right.map(v=>v*W/(2*F)),upward:up.map(v=>v*H/(2*F)),atlas:1,vapour:2,noiseTex:0};
   sky(common);g.drawArrays(g.TRIANGLES,0,3);
   if(between){
    skyCtx.drawImage(surface,0,0);
    between();
    g.clear(g.COLOR_BUFFER_BIT);
   }
   clouds(common);
   g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);
   g.enable(g.SCISSOR_TEST);
   for(const {bank,dx,dy,dz,radius,alpha} of banks){
    const kind=bank.shape<.23?1:2;
    const id=kind===1?19+Math.floor(bank.shape/.23*6):Math.floor((bank.shape-.23)/.77*19);
    const radii=[radius*1.21,radius*(kind===1?.36:.52),radius*(kind===1?.98:.79)];
    const origin=[-dx/radii[0],-dy/radii[1],-dz/radii[2]];
    let x0=W,y0=H,x1=0,y1=0;
    for(let i=0;i<8;i++){
     const v=[dx+(i&1?1:-1)*radii[0],dy+(i&2?1:-1)*radii[1],dz+(i&4?1:-1)*radii[2]];
     const scale=F/Math.max(.01,dot(v,forward)),x=W/2+dot(v,right)*scale,y=H/2+dot(v,up)*scale;
     x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
    }
    const l=Math.max(0,Math.floor(x0)),b=Math.max(0,Math.floor(y0)),w=Math.min(W,Math.ceil(x1))-l,h=Math.min(H,Math.ceil(y1))-b;
    if(w<=0||h<=0)continue;
    g.scissor(l,b,w,h);
    clouds({origin,radii,volume:[id,mobile?11:17],style:[alpha,kind,0,bank.seed]});
    g.drawArrays(g.TRIANGLES,0,3);
   }
   g.disable(g.SCISSOR_TEST);g.disable(g.BLEND);
   skyCtx.drawImage(surface,0,0);
   return true;
  }catch(error){failed=true;console.warn('Medvind sky',error);return false}
 }
 if(typeof DecompressionStream!=='undefined')unpack().catch(e=>{failed=true;console.warn(e)});
 return {draw};
})();
