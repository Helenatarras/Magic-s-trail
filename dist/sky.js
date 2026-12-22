'use strict';
// The palette follows the same warm dusk and deep blue night as Medvind.
const atmosphere={fog:[.73,.78,.67],light:[1,1,1]};
const skyCanvas=document.querySelector('#sky'),skyCtx=skyCanvas.getContext('2d');
const skyGrades=[
 [0,[.30,.55,.72],[.84,.88,.79],[1,1,1]],
 [180,[.29,.50,.70],[.89,.81,.65],[1,.96,.88]],
 [350,[.40,.32,.55],[1,.60,.36],[1,.76,.62]],
 [480,[.18,.20,.40],[.70,.40,.48],[.66,.61,.72]],
 [600,[.035,.07,.17],[.15,.20,.34],[.39,.45,.60]],
 [820,[.035,.07,.17],[.15,.20,.34],[.39,.45,.60]],
 [970,[.22,.25,.46],[.75,.48,.48],[.69,.67,.76]],
 [1080,[.43,.48,.65],[1,.72,.48],[1,.84,.73]],
 [1200,[.30,.55,.72],[.84,.88,.79],[1,1,1]]
];
const blend3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function gradeAt(t){let i=0;while(i<skyGrades.length-2&&t>skyGrades[i+1][0])i++;let a=skyGrades[i],b=skyGrades[i+1],u=clamp((t-a[0])/(b[0]-a[0]),0,1);u=u*u*(3-2*u);return [blend3(a[1],b[1],u),blend3(a[2],b[2],u),blend3(a[3],b[3],u)]}
function paintSky(eye,target,portrait){
 let W=canvas.width,H=canvas.height;if(skyCanvas.width!==W||skyCanvas.height!==H){skyCanvas.width=W;skyCanvas.height=H}
 let [top,horizon,light]=gradeAt(natureClock%1200),overcast=rainAmount*.72;
 top=blend3(top,[.30,.36,.41],overcast);horizon=blend3(horizon,[.61,.64,.62],overcast);
 atmosphere.fog=blend3(horizon,[.60,.64,.63],.30);atmosphere.light=blend3(light,[.68,.73,.76],overcast*.6);
 const rgb=c=>'rgb('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+')';
 let g=skyCtx.createLinearGradient(0,0,0,H*.78);g.addColorStop(0,rgb(top));g.addColorStop(1,rgb(horizon));skyCtx.fillStyle=g;skyCtx.fillRect(0,0,W,H);
 let forward=norm(sub(target,eye)),heading=Math.atan2(forward[0],forward[2]),fov=(portrait?70:60)*PI/180,scale=H/(2*Math.tan(fov/2));
 let day=natureClock%1200,angle=Math.atan2(sin(2.15-heading),cos(2.15-heading));
 let altitude=.48*cos((day/1200)*TAU)-.08,sx=W/2+Math.tan(angle)*scale,sy=H*.49-altitude*scale;
 if(Math.abs(angle)<1.35&&altitude>-.12){let r=Math.max(8,H*.035),glow=skyCtx.createRadialGradient(sx,sy,0,sx,sy,r*4);glow.addColorStop(0,'rgba(255,239,188,.8)');glow.addColorStop(1,'rgba(255,190,115,0)');skyCtx.fillStyle=glow;skyCtx.fillRect(sx-r*4,sy-r*4,r*8,r*8);skyCtx.globalAlpha=1-overcast*.9;skyCtx.fillStyle='#fff0c1';skyCtx.beginPath();skyCtx.arc(sx,sy,r,0,TAU);skyCtx.fill();skyCtx.globalAlpha=1}
 let night=clamp((.55-light[0])*3,0,1);skyCtx.fillStyle='rgba(230,239,255,'+(night*.7)+')';for(let i=0;i<85;i++){let a=Math.atan2(sin(i*2.399-heading),cos(i*2.399-heading));if(Math.abs(a)>fov)continue;let x=W/2+Math.tan(a)*scale,y=H*(.04+((i*73)%41)/100);skyCtx.fillRect(x,y,Math.max(1,W/1000),Math.max(1,W/1000))}
 for(let i=0;i<24;i++){let bearing=i*TAU/24+.12*sin(i*7)+natureClock*.0009,a=Math.atan2(sin(bearing-heading),cos(bearing-heading));if(Math.abs(a)>1.12)continue;let x=W/2+Math.tan(a)*scale,y=H*(.23+.07*sin(i*7.7)),w=H*(.10+.035*(i%4))/Math.max(.5,cos(a)),h=w*.27;skyCtx.globalAlpha=.72;skyCtx.fillStyle=rgb(blend3(blend3([.92,.91,.85],horizon,.35),[.38,.42,.46],overcast));for(let j=0;j<5;j++){skyCtx.beginPath();skyCtx.ellipse(x+(j-2)*w*.22,y-h*(j%3)*.23,w*(.25+(j%2)*.08),h*(.65+(j%3)*.12),0,0,TAU);skyCtx.fill()}skyCtx.fillStyle=rgb(blend3(horizon,[.30,.32,.38],.35+overcast*.35));skyCtx.beginPath();skyCtx.ellipse(x,y+h*.32,w*.67,h*.31,0,0,TAU);skyCtx.fill()}
 skyCtx.globalAlpha=1;
}
