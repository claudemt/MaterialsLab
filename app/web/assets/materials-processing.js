import {PROCESSING_DEFAULTS,PROCESSING_CONSTANTS,computeProcessing,growthVelocity,sanitizeProcessing} from './materials-processing-core.mjs';
import {grainMesh} from './materials-strength-core.mjs';

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fmt=(n,d=3)=>Number.isFinite(n)?Number(n.toPrecision(d)).toString():'—';
const defaults={bg:'#f4f8fa',surface:'#e5eef3',text:'#172b38',muted:'#526c7c',grid:'#c4d4de',accent:'#087c79',accent2:'#a95617',good:'#286d3c',warm:'#af3151',line:'#38556a'};
const text=(x,y,value,color,anchor='start',size=14)=>`<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}">${esc(value)}</text>`;
const line=(x1,y1,x2,y2,color,dash='',width=1)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
function plotBox(width,height){return {x:64,y:48,w:Math.max(80,width-88),h:Math.max(60,height-108)};}
function coordinates(box,domain){return {X:x=>box.x+(x-domain[0])/(domain[1]-domain[0])*box.w,Y:y=>box.y+box.h-(y-domain[2])/(domain[3]-domain[2])*box.h};}
function axes(box,domain,xTicks,yTicks,xLabel,yLabel,p){
  const {X,Y}=coordinates(box,domain);let out='';
  for(const [v,label] of xTicks){out+=line(X(v),box.y,X(v),box.y+box.h,p.grid)+text(X(v),box.y+box.h+25,label,p.muted,'middle');}
  for(const [v,label] of yTicks){out+=line(box.x,Y(v),box.x+box.w,Y(v),p.grid)+text(box.x-10,Y(v)+5,label,p.muted,'end');}
  out+=text(box.x+box.w/2,box.y+box.h+49,xLabel,p.text,'middle');
  const labelX=Math.max(18,box.x-46);
  out+=`<text x="${labelX}" y="${box.y+box.h/2}" transform="rotate(-90 ${labelX} ${box.y+box.h/2})" text-anchor="middle" fill="${p.text}" font-size="14">${esc(yLabel)}</text>`;
  return out;
}
function path(points,X,Y,xKey,yKey,color,width=2.5,dash=''){
  const d=points.filter(point=>Number.isFinite(point[xKey])&&Number.isFinite(point[yKey])).map((point,i)=>(i?'L':'M')+X(point[xKey]).toFixed(2)+','+Y(point[yKey]).toFixed(2)).join(' ');
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
}
function clipping(id,box){return `<defs><clipPath id="${id}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/></clipPath></defs>`;}
const timeTicks=[[-2,'0.01'],[-1,'0.1'],[0,'1'],[1,'10'],[2,'100'],[3,'1000']];
function drawPath({state,data,width,height,palette}){
  const p={...defaults,...palette},box=plotBox(width,height),domain=[-2,3,300,1200],{X,Y}=coordinates(box,domain);
  let out=axes(box,domain,timeTicks,[[400,'400'],[600,'600'],[800,'800'],[1000,'1000'],[1200,'1200']],'t / s','T / K',p);
  out+=text(box.x,22,'TTT',p.muted);
  const colors=[p.line,p.accent,p.good];
  for(let j=0;j<3;j++){
    const x=box.x+54+j*64;
    out+=line(x,17,x+14,17,colors[j],j===1?'':'4 4',2)+text(x+20,22,[10,50,90][j]+'%',p.text);
  }
  if(width>600)out+=text(width-24,22,'T(t)',p.warm,'end');
  out+=clipping('processing-path-clip',box)+'<g clip-path="url(#processing-path-clip)">';
  for(let j=0;j<3;j++)out+=path(data.ttt.map(point=>({x:point.logTimes[j],y:point.temperature})),X,Y,'x','y',colors[j],j===1?2:1.5,j===1?'':'5 5');
  out+=path(data.history,X,Y,'logTime','temperature',p.warm,2,'4 5');
  const past=data.history.filter(point=>point.time<data.time).concat({logTime:state.logTime,temperature:data.temperature});
  out+=path(past,X,Y,'logTime','temperature',p.warm,3.5);
  out+=line(X(state.logTime),box.y,X(state.logTime),box.y+box.h,p.muted,'3 6');
  out+=`<circle data-processing-time="${data.time}" data-processing-temperature="${data.temperature}" cx="${X(state.logTime)}" cy="${Y(data.temperature)}" r="6" fill="${p.warm}" stroke="${p.bg}" stroke-width="2"/>`;
  out+='</g>';
  return out;
}
function drawFraction({state,data,width,height,palette},smallBox=null){
  const p={...defaults,...palette},box=smallBox||plotBox(width,height),domain=[-2,3,0,1],{X,Y}=coordinates(box,domain);
  const ticks=smallBox&&box.w<420?[timeTicks[0],timeTicks[2],timeTicks[5]]:timeTicks;
  let out=axes(box,domain,ticks,[[0,'0'],[.5,'0.5'],[1,'1']],'t / s','X',p);
  if(!smallBox){out+=text(box.x,22,'热历程',p.accent);if(state.program==='hold')out+=text(width-24,22,'恒温 '+fmt(state.temperature)+' K',p.line,'end');}
  const id=smallBox?'processing-micro-curve':'processing-fraction-clip';
  out+=clipping(id,box)+`<g clip-path="url(#${id})">`;
  if(state.program==='hold')out+=path(data.isothermal,X,Y,'logTime','fraction',p.line,1.6,'5 6');
  out+=path(data.history,X,Y,'logTime','fraction',p.accent,3);
  out+=line(X(state.logTime),box.y,X(state.logTime),box.y+box.h,p.muted,'4 5');
  out+=`<circle data-processing-fraction="${data.fraction}" cx="${X(state.logTime)}" cy="${Y(data.fraction)}" r="6" fill="${p.accent}" stroke="${p.bg}" stroke-width="2"/>`;
  out+='</g>';return out;
}
function microLayout(width,height){
  if(width>680){
    const side=Math.max(100,Math.min(height-74,(width-120)*.59));
    return {image:{x:34,y:(height-side)/2-5,w:side,h:side},curve:{x:side+114,y:56,w:Math.max(100,width-side-138),h:Math.max(90,height-116)}};
  }
  const side=Math.max(100,Math.min(width-48,height>460?height*.54:height-98));
  return {image:{x:(width-side)/2,y:40,w:side,h:side},curve:height>460?{x:56,y:side+90,w:width-80,h:Math.max(65,height-side-150)}:null};
}
function drawMicrostructure(args){
  const {state,data,width,height,palette}=args,p={...defaults,...palette},layout=microLayout(width,height),box=layout.image,L=PROCESSING_CONSTANTS.cellLength;
  const X=x=>box.x+x/L*box.w,Y=y=>box.y+y/L*box.h;
  let out=text(box.x,22,'α',p.muted)+text(box.x+32,22,'β',p.accent)+text(box.x+box.w,22,'z '+fmt(state.section)+' μm',p.muted,'end');
  out+=clipping('processing-section-clip',box)+`<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="${p.surface}" stroke="${p.grid}"/>`;
  out+=`<g clip-path="url(#processing-section-clip)" data-processing-radius="${data.radius}" data-processing-section-fraction="${data.sectionFraction}" data-processing-seeds="${data.seedCount}">`;
  for(const c of data.sections)out+=`<circle data-seed="${c.id}" data-cross-radius="${c.r}" cx="${X(c.x)}" cy="${Y(c.y)}" r="${c.r/L*box.w}" fill="${p.accent}"/>`;
  out+='</g>';
  
  out+=line(box.x,box.y+box.h+22,box.x+box.w/4,box.y+box.h+22,p.text,'',3)+text(box.x+box.w/4+10,box.y+box.h+27,'20 μm',p.text);
  if(layout.curve)out+=drawFraction(args,layout.curve);
  else out+=`<rect x="${box.x}" y="${height-17}" width="${box.w}" height="5" rx="2" fill="${p.grid}"/><rect x="${box.x}" y="${height-17}" width="${box.w*data.fraction}" height="5" rx="2" fill="${p.accent}"/>`;
  return out;
}
function drawVelocity({state,data,width,height,palette}){
  const p={...defaults,...palette},box=plotBox(width,height),domain=[300,1200,-5,2.5],{X,Y}=coordinates(box,domain);
  let out=axes(box,domain,[[300,'300'],[600,'600'],[900,'900'],[1200,'1200']],[[-5,'10⁻⁵'],[-3,'10⁻³'],[-1,'10⁻¹'],[1,'10¹']],'T / K','v / μm s⁻¹',p);
  const T=state.temperature,v=growthVelocity(T,state.activation),yv=Math.log10(v*1e6);
  out+=text(box.x,22,'v(T)',p.accent)+text(width-24,22,'Tₘ = 1200 K',p.muted,'end');
  out+=clipping('processing-velocity-clip',box)+'<g clip-path="url(#processing-velocity-clip)">';
  out+=path(data.velocity.filter(point=>point.velocity>0).map(point=>({x:point.temperature,y:Math.log10(point.velocity*1e6)})),X,Y,'x','y',p.accent,3);
  out+=line(X(T),box.y,X(T),box.y+box.h,p.muted,'4 5');
  out+=`<circle data-processing-velocity="${v}" data-selected-temperature="${T}" cx="${X(T)}" cy="${Y(yv)}" r="6" fill="${p.accent2}" stroke="${p.bg}" stroke-width="2"/>`;
  out+='</g>';
  return out;
}
function drawGrainCurve({state,data,width,height,palette},smallBox=null){
  const p={...defaults,...palette},box=smallBox||plotBox(width,height),domain=[-2,3,Math.log10(5),Math.log10(2000)],{X,Y}=coordinates(box,domain);
  const ticks=smallBox&&box.w<420?[timeTicks[0],timeTicks[2],timeTicks[5]]:timeTicks;
  let out=axes(box,domain,ticks,[[1,'10'],[2,'100'],[3,'1000']],'t / s','d / μm',p);
  out+=clipping('processing-grain-curve',box)+'<g clip-path="url(#processing-grain-curve)">';
  out+=line(box.x,Y(Math.log10(state.grainInitial)),box.x+box.w,Y(Math.log10(state.grainInitial)),p.line,'5 5');
  out+=path(data.grain.history.map(point=>({x:point.logTime,y:Math.log10(point.diameter*1e6)})),X,Y,'x','y',p.accent,3);
  out+=line(X(state.logTime),box.y,X(state.logTime),box.y+box.h,p.muted,'4 5');
  out+=`<circle data-annealed-diameter="${data.grain.diameter}" cx="${X(state.logTime)}" cy="${Y(Math.log10(data.grain.diameter*1e6))}" r="6" fill="${p.accent}" stroke="${p.bg}" stroke-width="2"/>`;
  return out+'</g>';
}
function drawGrains(args){
  const {state,data,width,height,palette}=args,p={...defaults,...palette},layout=microLayout(width,height),box=layout.image,L=100;
  const cells=grainMesh(data.grain.diameter*1e6,L,L),X=x=>box.x+x/L*box.w,Y=y=>box.y+y/L*box.h;
  let out=text(box.x,22,'单相退火',p.text)+text(box.x+box.w,22,'d₀ '+fmt(state.grainInitial)+' μm',p.muted,'end');
  out+=`<g data-annealed-grains="${cells.length}" data-grain-boundary-area-ratio="${data.grain.boundaryAreaRatio}">`;
  for(const cell of cells){
    const points=cell.poly.map(([x,y])=>`${X(x).toFixed(2)},${Y(y).toFixed(2)}`).join(' ');
    out+=`<polygon points="${points}" fill="${cell.orientation<Math.PI/2?p.accent:p.accent2}" fill-opacity="${.15+.25*cell.orientation/Math.PI}" stroke="${p.line}" stroke-width="1.15"/>`;
  }
  out+='</g>'+line(box.x,box.y+box.h+22,box.x+box.w/5,box.y+box.h+22,p.text,'',3)+text(box.x+box.w/5+10,box.y+box.h+27,'20 μm',p.text);
  if(layout.curve)out+=drawGrainCurve(args,layout.curve);
  return out;
}
export const processingStudy={
  id:'processing',title:'相变与工艺',
  views:[{id:'path',label:'路径'},{id:'microstructure',label:'组织'},{id:'fraction',label:'转变量'},{id:'growth',label:'生长'},{id:'grains',label:'晶粒'}],
  defaults:{...PROCESSING_DEFAULTS},
  controls:[
    {key:'temperature',label:'温度',symbol:'T',min:350,max:1090,step:5,unit:'K',primary:true,when:(state,view)=>view==='growth'||state.program!=='cool'},
    {key:'rate',label:'冷却速率',symbol:'q',min:1,max:500,step:1,unit:'K/s',primary:true,when:(_,view)=>view!=='growth'},
    {key:'logTime',label:'时间',symbol:'t',min:-2,max:3,step:.01,unit:'s',primary:true,format:value=>fmt(10**value),when:(_,view)=>view!=='growth'},
    {key:'program',label:'热历程',kind:'select',options:[{value:'hold',label:'保温'},{value:'cool',label:'连续冷却'}],when:(_,view)=>view!=='growth'},
    {key:'logDensity',label:'预存形核点密度',symbol:'N₀',min:13,max:14.7,step:.05,unit:'m⁻³',format:value=>(10**value).toExponential(2),when:(_,view)=>!['growth','grains'].includes(view)},
    {key:'activation',label:'相界迁移势垒',symbol:'Q',min:65,max:100,step:1,unit:'kJ/mol',when:(_,view)=>view!=='grains'},
    {key:'grainInitial',label:'退火前晶粒尺度',symbol:'d₀',min:5,max:60,step:1,unit:'μm',when:(_,view)=>view==='grains'},
    {key:'grainActivation',label:'晶粒长大激活能',symbol:'Qɡ',min:100,max:180,step:1,unit:'kJ/mol',when:(_,view)=>view==='grains'},
    {key:'section',label:'截面位置',symbol:'z',min:-40,max:40,step:1,unit:'μm',when:(_,view)=>view==='microstructure'}
  ],
  compute:computeProcessing,
  render(args){
    const state=sanitizeProcessing(args.state),view=args.view||'path';
    const contents=({path:drawPath,microstructure:drawMicrostructure,fraction:drawFraction,growth:drawVelocity,grains:drawGrains}[view]||drawPath)({...args,state});
    return `<g data-processing-view="${view}" data-processing-volume-fraction="${args.data.fraction}" data-processing-growth-distance="${args.data.radius}" data-processing-physical-time="${args.data.time}">${contents}</g>`;
  },
  pick({x,y,state,view,width,height}){
    const box=plotBox(width,height);
    if(view==='growth'){
      if(x<box.x||x>box.x+box.w||y<box.y||y>box.y+box.h)return null;
      return {temperature:clamp(Math.round((300+900*(x-box.x)/box.w)/5)*5,350,1090)};
    }
    if(view==='microstructure'||view==='grains'){
      const {image,curve}=microLayout(width,height);
      if(curve&&x>=curve.x&&x<=curve.x+curve.w&&y>=curve.y&&y<=curve.y+curve.h)return {logTime:clamp(-2+5*(x-curve.x)/curve.w,-2,3)};
      if(x>=image.x&&x<=image.x+image.w&&y>=image.y&&y<=image.y+image.h)return {logTime:clamp(-2+5*(x-image.x)/image.w,-2,3)};
      return null;
    }
    if(x<box.x||x>box.x+box.w||y<box.y||y>box.y+box.h)return null;
    return {logTime:clamp(-2+5*(x-box.x)/box.w,-2,3)};
  },
  probeKey:view=>view==='growth'?'temperature':'logTime',animation:{key:'logTime',min:-2,max:3,duration:18,when:(_,view)=>view!=='growth'},
  readouts(data,state,view){
    if(view==='grains')return [{label:'d',value:fmt(data.grain.diameter*1e6),unit:'μm'},{label:'Sᵥ/Sᵥ₀',value:fmt(data.grain.boundaryAreaRatio)},{label:'K',value:fmt(data.grain.coefficient*1e12),unit:'μm²/s'}];
    if(view==='microstructure')return [{label:'X∞',value:fmt(100*data.fraction),unit:'%'},{label:'Aβ/A',value:fmt(100*data.sectionFraction),unit:'%'},{label:'R',value:fmt(data.radius*1e6),unit:'μm'}];
    if(view==='growth'){
      const T=state.temperature;
      return [{label:'T',value:fmt(T),unit:'K'},{label:'v',value:fmt(growthVelocity(T,state.activation)*1e6),unit:'μm/s'},{label:'T(vₘₐₓ)',value:fmt(data.nose.temperature),unit:'K'}];
    }
    return [{label:'T',value:fmt(data.temperature),unit:'K'},{label:'X',value:fmt(100*data.fraction),unit:'%'},{label:'R',value:fmt(data.radius*1e6),unit:'μm'}];
  }
};
