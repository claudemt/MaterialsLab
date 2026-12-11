import {STRENGTH_DEFAULTS,STRENGTH_CONSTANTS,STORAGE,strengthState,deriveStrength,rootDensity,flowStress,grainMesh,clamp} from './materials-strength-core.mjs';

const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,n=3)=>Number.isFinite(v)?Number(v.toPrecision(n)).toString():'—';
const superscript=v=>String(v).replace(/[0-9-]/g,c=>({'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','-':'⁻'}[c]));
const scientific=v=>{if(!v)return '0';const p=Math.floor(Math.log10(Math.abs(v)));return fmt(v/10**p)+' × 10'+superscript(p);};
const paletteOf=p=>({bg:'#0d1720',surface:'#142430',text:'#edf4f7',muted:'#b0c2cd',grid:'#324552',accent:'#61d4e5',accent2:'#a5b8ff',good:'#8bd7ae',warm:'#e9ad6d',line:'#8b9eaa',...p});
const tx=(x,y,t,c,anchor='start',size=14)=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="${anchor}" font-size="${size}" font-family="inherit">${esc(t)}</text>`;
const line=(x1,y1,x2,y2,c,dash='',width=1)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}/>`;
const path=points=>points.map((p,i)=>(i?'L':'M')+p.map(x=>x.toFixed(3)).join(',')).join(' ');
const stroke=(points,c,width=2.4,dash='')=>`<path d="${path(points)}" fill="none" stroke="${c}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${dash?` stroke-dasharray="${dash}"`:''}/>`;
const dot=(x,y,c,r=5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="var(--paper, #10212c)" stroke-width="2"/>`;
function frame(width,height,domain,opts={}){
 const box={x:62,y:48,w:Math.max(100,width-86),h:Math.max(100,height-(opts.bottom??66)-48)};
 const X=v=>box.x+(v-domain.x[0])/(domain.x[1]-domain.x[0])*box.w,Y=v=>box.y+box.h-(v-domain.y[0])/(domain.y[1]-domain.y[0])*box.h;
 return {...box,X,Y,domain};
}
function axes(b,p,{xticks,yticks,xlabel,ylabel,xf=fmt,yf=fmt}){
 let out='';
 for(const y of yticks)out+=line(b.x,b.Y(y),b.x+b.w,b.Y(y),p.grid)+tx(b.x-10,b.Y(y)+5,yf(y),p.muted,'end');
 for(const x of xticks)out+=line(b.X(x),b.y,b.X(x),b.y+b.h,p.grid)+tx(b.X(x),b.y+b.h+23,xf(x),p.muted,'middle');
 out+=`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="${p.grid}"/>`;
 out+=tx(b.x+b.w/2,b.y+b.h+48,xlabel,p.text,'middle');
 out+=`<text transform="translate(17 ${b.y+b.h/2}) rotate(-90)" fill="${p.text}" font-size="14" font-family="inherit" text-anchor="middle">${esc(ylabel)}</text>`;
 return out;
}
function legend(items,p,x=62,y=22,gap=104){return items.map(([label,color,dash],i)=>line(x+i*gap,y-5,x+18+i*gap,y-5,color,dash||'',2.5)+tx(x+25+i*gap,y,label,p.text)).join('');}
let meshKey='',mesh=[],meshMarkers=[];
function renderGrains({state:s,data:d,width:w,height:h,palette}){
 const p=paletteOf(palette),box={x:24,y:40,w:Math.max(120,w-48),h:Math.max(170,h-134)},physicalWidth=100,physicalHeight=physicalWidth*box.h/box.w;
 const key=[s.d,physicalHeight].join(':');if(key!==meshKey){
  mesh=grainMesh(s.d,physicalWidth,physicalHeight);meshKey=key;
  meshMarkers=Array.from({length:700},(_,i)=>{
   const x=.8+((i*.61803398875+.17)%1)*(physicalWidth-1.6),y=.8+((i*.754877666+.31)%1)*(physicalHeight-1.6);let nearest=mesh[0],dist=Infinity;
   for(const cell of mesh){const ds=(cell.x-x)**2+(cell.y-y)**2;if(ds<dist){dist=ds;nearest=cell;}}
   return {x,y,angle:nearest.orientation};
  });
 }
 const {nu}=STRENGTH_CONSTANTS,ex=d.current.strain,ey=-nu*d.current.elastic-.5*d.current.plastic;
 const scale=box.w/(physicalWidth*1.09),cx=box.x+box.w/2,cy=box.y+box.h/2;
 const X=x=>cx+(x-physicalWidth/2)*scale*(1+ex),Y=y=>cy+(y-physicalHeight/2)*scale*(1+ey);
 const boundaryPoints=[[0,0],[physicalWidth,0],[physicalWidth,physicalHeight],[0,physicalHeight]].map(([x,y])=>[X(x),Y(y)]);
 let out=`<g data-strength-view="grains" data-grain-d="${s.d}" data-rho="${d.current.rho}" data-plastic-strain="${d.current.plastic}" data-grain-count="${mesh.length}" data-physical-window="${physicalWidth},${physicalHeight}">`;
 out+=tx(24,23,'二维组织示意',p.muted)+tx(w-24,23,'ρ  '+scientific(d.current.rho)+' m⁻²',p.text,'end');
 out+=`<defs><clipPath id="ms-strength-grains"><polygon points="${boundaryPoints.map(q=>q.join(',')).join(' ')}"/></clipPath></defs>`;
 out+=`<g clip-path="url(#ms-strength-grains)">`;
 for(let n=0;n<mesh.length;n++){
  const cell=mesh[n],points=cell.poly.map(([x,y])=>[X(x),Y(y)]),tone=(Math.sin(cell.orientation*2)+1)/2;
  out+=`<polygon points="${points.map(q=>q.map(v=>v.toFixed(2)).join(',')).join(' ')}" fill="${tone>.5?p.accent:p.accent2}" fill-opacity="${.08+.20*tone}" stroke="${p.line}" stroke-width="1.2"/>`;
 }
 const markCount=Math.round(20+680*(Math.sqrt(d.current.rho)-1e6)/(rootDensity(.08,0)-1e6));
 for(let k=0;k<Math.min(700,markCount);k++){
  const mark=meshMarkers[k],lx=Math.cos(mark.angle)*.65,ly=Math.sin(mark.angle)*.65;
  out+=line(X(mark.x-lx),Y(mark.y-ly),X(mark.x+lx),Y(mark.y+ly),p.accent,'',1.3);
  if(k%3===0)out+=line(X(mark.x),Y(mark.y),X(mark.x+ly*.65),Y(mark.y-lx*.65),p.accent,'',1.3);
 }
 out+='</g>';
 out+=`<polygon points="${boundaryPoints.map(q=>q.join(',')).join(' ')}" fill="none" stroke="${p.line}" stroke-width="1.5"/>`;
 const rulerY=box.y+box.h+17,rulerX=24,rulerW=20*scale;
 out+=line(rulerX,rulerY,rulerX+rulerW,rulerY,p.text,'',2)+line(rulerX,rulerY-4,rulerX,rulerY+4,p.text)+line(rulerX+rulerW,rulerY-4,rulerX+rulerW,rulerY+4,p.text)+tx(rulerX+rulerW+9,rulerY+5,'20 μm',p.text);
 const barY=h-36,bw=w-48,parts=[[s.sigma0,p.line],[d.grainIncrement/1e6,p.accent],[d.hardeningIncrement/1e6,p.warm]];let x=24;
 for(const [v,c] of parts){const ww=bw*v/d.stressMax;out+=`<rect x="${x}" y="${barY}" width="${ww}" height="12" rx="2" fill="${c}"/>`;x+=ww;}
 out+=legend([['σ₀',p.line],['d⁻¹ᐟ²',p.accent],['Δ√ρ',p.warm]],p,24,h-7,(w-48)/3);
 return out+'</g>';
}
function renderCurve({state:s,data:d,width:w,height:h,palette}){
 const p=paletteOf(palette),b=frame(w,h,{x:[0,8],y:[0,d.stressMax]},{bottom:96}),curve=d.curve.map(q=>[b.X(q.strain*100),b.Y(q.stress/1e6)]),q=d.current;
 let out=`<g data-strength-view="curve" data-stress="${q.stress}" data-strain="${q.strain}" data-rho="${q.rho}"><defs><clipPath id="ms-strength-curve"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/></clipPath></defs>`;
 out+=legend([['σ(ε)',p.accent],['卸载',p.line,'5 5']],p);
 out+=axes(b,p,{xticks:w<480?[0,4,8]:[0,2,4,6,8],yticks:Array.from({length:5},(_,i)=>d.stressMax*i/4),xlabel:'ε / %',ylabel:'σ / MPa'});
 out+=`<g clip-path="url(#ms-strength-curve)">`+stroke(curve,p.accent,3)+line(b.x,b.Y(d.initialYield/1e6),b.x+b.w,b.Y(d.initialYield/1e6),p.muted,'3 5');
 out+=line(b.X(q.plastic*100),b.Y(0),b.X(q.strain*100),b.Y(q.stress/1e6),p.line,'5 5',2);
 out+=line(b.X(q.strain*100),b.y,b.X(q.strain*100),b.y+b.h,p.accent,'3 5')+dot(b.X(q.strain*100),b.Y(q.stress/1e6),p.accent,6)+'</g>';
 out+=tx(w-30,40,'σᵧ₀  '+fmt(d.initialYield/1e6)+' MPa',p.muted,'end');
 const budgetX=62,budgetW=w-86,budgetY=h-18,elasticW=budgetW*q.elastic/.08,plasticW=budgetW*q.plastic/.08;
 out+=`<rect x="${budgetX}" y="${budgetY}" width="${budgetW}" height="10" fill="${p.grid}" rx="3"/><rect x="${budgetX}" y="${budgetY}" width="${elasticW}" height="10" fill="${p.accent2}"/><rect x="${budgetX+elasticW}" y="${budgetY}" width="${plasticW}" height="10" fill="${p.warm}"/>`;
 out+=tx(budgetX,budgetY-6,'εₑ  '+fmt(q.elastic*100)+'%',p.accent2)+tx(budgetX+budgetW,budgetY-6,'εₚ  '+fmt(q.plastic*100)+'%',p.warm,'end');
 return out+'</g>';
}
function renderMechanisms({state:s,data:d,width:w,height:h,palette}){
 const p=paletteOf(palette),b=frame(w,h,{x:[0,8],y:[0,4]}),series=[[],[],[]],cur=d.current.plastic;
 for(let i=0;i<=160;i++){const ep=.08*i/160,z=rootDensity(ep,s.recovery),storage=STORAGE*z/1e15,recovery=s.recovery*z*z/1e15;[storage,recovery,storage-recovery].forEach((v,k)=>series[k].push([b.X(ep*100),b.Y(v)]));}
 let out=`<g data-strength-view="mechanisms" data-density-source="${STORAGE*Math.sqrt(d.current.rho)}" data-density-recovery="${s.recovery*d.current.rho}"><defs><clipPath id="ms-strength-mechanisms"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/></clipPath></defs>`;
 out+=legend([['储存',p.accent],['回复',p.warm],['净增',p.good]],p,62,22,Math.min(108,(w-86)/3));
 out+=axes(b,p,{xticks:w<480?[0,4,8]:[0,2,4,6,8],yticks:[0,1,2,3,4],xlabel:'εₚ / %',ylabel:'dρ/dεₚ / 10¹⁵ m⁻²'});
 out+='<g clip-path="url(#ms-strength-mechanisms)">'+series.map((pts,i)=>stroke(pts,[p.accent,p.warm,p.good][i],i===2?3.2:2.2,i===1?'6 4':'')).join('');
 out+=line(b.X(cur*100),b.y,b.X(cur*100),b.y+b.h,p.text,'3 5');
 const z=Math.sqrt(d.current.rho),net=(STORAGE*z-s.recovery*z*z)/1e15;out+=dot(b.X(cur*100),b.Y(net),p.good,6)+'</g></g>';
 return out;
}
function renderTolerance({state:s,data:d,width:w,height:h,palette}){
 const p=paletteOf(palette),b=frame(w,h,{x:[-1.7,2.3],y:[0,d.stressMax]}),yf=d.current.flow/1e6,safeY=Math.sqrt(.6)*yf;
 const X=a=>b.X(Math.log10(a*1000)),Y=stress=>b.Y(stress/1e6);
 let out=`<g data-strength-view="tolerance" data-crossover-crack="${d.aCross}" data-critical-stress="${d.sigmaK}" data-reload-yield="${d.current.flow}" data-zone-ratio="${d.zoneRatio}" data-competition="${d.competition}"><defs><clipPath id="ms-strength-tolerance"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/></clipPath><pattern id="ms-strength-lefm-outside" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M-2,2L2,-2M0,10L10,0M8,12L12,8" stroke="${p.warm}" stroke-opacity=".17" stroke-width="1"/></pattern></defs>`;
 out+=legend([['σᵧ',p.accent],['Kᵢc',p.warm]],p);
 out+=axes(b,p,{xticks:w<480?[-1,0,1,2]:[-1.7,-1,0,1,2,2.3],yticks:Array.from({length:5},(_,i)=>d.stressMax*i/4),xlabel:'a / mm',ylabel:'σ / MPa',xf:v=>fmt(10**v,2)});
 out+='<g clip-path="url(#ms-strength-tolerance)">';
 out+=`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${Math.max(0,b.Y(safeY)-b.y)}" fill="url(#ms-strength-lefm-outside)"/>`;
 out+=line(b.x,b.Y(safeY),b.x+b.w,b.Y(safeY),p.warm,'2 6');
 out+=line(b.x,b.Y(yf),b.x+b.w,b.Y(yf),p.accent,'',2.6);
 const solid=d.thresholdCurve.filter(q=>q.scaleSeparated),dashed=d.thresholdCurve.filter(q=>!q.scaleSeparated);
 if(solid.length&&dashed.length)dashed.push(solid[0]);
 if(dashed.length)out+=stroke(dashed.map(q=>[X(q.a),Y(q.stress)]),p.warm,2.4,'6 5');
 if(solid.length)out+=stroke(solid.map(q=>[X(q.a),Y(q.stress)]),p.warm,3);
 out+=line(X(d.a),b.y,X(d.a),b.y+b.h,p.text,'3 5');
 out+=dot(X(d.a),b.Y(yf),p.accent,5);
 if(d.sigmaK/1e6<=d.stressMax)out+=dot(X(d.a),Y(d.sigmaK),p.warm,6);
 const xStar=X(d.aCross);if(xStar>=b.x&&xStar<=b.x+b.w)out+=`<path d="M${xStar},${b.Y(yf)-7}l7,7l-7,7l-7,-7z" fill="${p.text}"/>`;
 out+='</g>';
 out+=tx(w-24,40,'a*  '+fmt(d.aCross*1000)+' mm',p.text,'end');
 out+=tx(b.x+8,b.y+21,'rₚ/a > 0.1',p.warm);
 const note=d.scaleSeparated?'rₚ/a ≤ 0.1':'LEFM 外推';
 out+=tx(w-24,b.y+b.h-10,note,d.scaleSeparated?p.good:p.warm,'end');
 return out+'</g>';
}
export const strengthStudy={
 id:'strength',title:'组织与强度',defaults:STRENGTH_DEFAULTS,
 views:[{id:'grains',label:'组织',probeKey:'strain'},{id:'curve',label:'硬化',probeKey:'strain'},{id:'mechanisms',label:'位错',probeKey:'strain'},{id:'tolerance',label:'容限',probeKey:'crackLog'}],
 controls:[
  {key:'d',label:'晶粒尺度',symbol:'d',min:5,max:100,step:1,unit:'μm',primary:true,when:(s,v)=>v!=='mechanisms'},
  {key:'strain',label:'预应变',symbol:'ε',min:0,max:8,step:.05,unit:'%',primary:true},
  {key:'crackLog',label:'裂纹半长',symbol:'a',min:-1.7,max:2.3,step:.01,unit:'mm',primary:true,format:v=>fmt(10**v),when:(s,v)=>v==='tolerance'},
  {key:'recovery',label:'动态回复',symbol:'k₂',min:0,max:30,step:.5,unit:'',primary:true,when:(s,v)=>v==='mechanisms'},
  {key:'E',label:'杨氏模量',symbol:'E',min:80,max:220,step:5,unit:'GPa'},
  {key:'sigma0',label:'初始基准应力',symbol:'σ₀',min:20,max:160,step:5,unit:'MPa'},
  {key:'kHP',label:'晶粒强化系数',symbol:'k',min:.05,max:.8,step:.01,unit:'MPa√m'},
  {key:'Kc',label:'断裂韧度',symbol:'Kᵢc',min:5,max:100,step:1,unit:'MPa√m',when:(s,v)=>v==='tolerance'}
 ],
 compute:deriveStrength,
 render(args){return ({grains:renderGrains,curve:renderCurve,mechanisms:renderMechanisms,tolerance:renderTolerance}[args.view]||renderGrains)(args);},
 readouts(d,s,v){
  if(v==='tolerance')return [{label:'σᵧ',value:fmt(d.current.flow/1e6),unit:'MPa'},{label:'σK',value:fmt(d.sigmaK/1e6),unit:'MPa'},{label:'rₚ/a',value:fmt(d.zoneRatio),unit:''}];
  if(v==='mechanisms')return [{label:'ρ',value:scientific(d.current.rho),unit:'m⁻²'},{label:'εₚ',value:fmt(d.current.plastic*100),unit:'%'},{label:'dσ/dεₚ',value:fmt(d.current.plasticTangent/1e9),unit:'GPa'}];
  return [{label:'σ',value:fmt(d.current.stress/1e6),unit:'MPa'},{label:'εₚ',value:fmt(d.current.plastic*100),unit:'%'},{label:'ρ',value:scientific(d.current.rho),unit:'m⁻²'}];
 },
 pick({x,y,state,data,view,width,height}){
  if(view==='grains')return {strain:clamp(8*(x-24)/(width-48),0,8)};
  const domain=view==='tolerance'?{x:[-1.7,2.3],y:[0,data.stressMax]}:view==='mechanisms'?{x:[0,8],y:[0,4]}:{x:[0,8],y:[0,data.stressMax]};
  const b=frame(width,height,domain,view==='curve'?{bottom:96}:{});
  if(y<b.y-12||y>b.y+b.h+28)return null;
  const value=clamp((x-b.x)/b.w,0,1);
  if(view==='tolerance')return {crackLog:-1.7+4*value};
  if(view==='mechanisms'){
   
   const ep=.08*value,s=strengthState(state),sigma=flowStress(ep,s);
   return {strain:clamp(100*(ep+sigma/(s.E*1e9)),0,8)};
  }
  return {strain:8*value};
 },
 probeKey:'strain',animation:{key:'strain',min:0,max:8,duration:12}
};
