import {occupation,holeOccupation,thermalWidth,bandEnergy,availableWaveNumbers,KB_EV} from './fermi-core.mjs';
import {createCanvasView,axes,curve,point,bindPointer,palette} from './scientific-canvas.js';
const $=s=>document.querySelector(s),state={Eg:1,Ef:0,T:300,E:.5,aux:'occupation'};
let bandMap,fermiMap,thermalMap,drawRevision=0;
const fixedDelta=.55,bandColors={c:palette.negative,v:palette.purple};
const bandView=createCanvasView($('#band-canvas'),drawBands),fermiView=createCanvasView($('#fermi-canvas'),drawOccupation),thermalView=createCanvasView($('#thermal-canvas'),drawThermal);
const formatProbability=v=>v===0?'0':v>=.001?v.toFixed(v<.1?4:3):v.toExponential(2);
function update(){
 const fc=occupation(state.Eg/2,state.Ef,state.T),hv=holeOccupation(-state.Eg/2,state.Ef,state.T),f=occupation(state.E,state.Ef,state.T),available=availableWaveNumbers(state.E,state.Eg);
 $('#gap-val').textContent=state.Eg.toFixed(2)+' eV';$('#ef-val').textContent=state.Ef.toFixed(2)+' eV';$('#temp-val').textContent=Math.round(state.T)+' K';
 $('#band-current').textContent='E = '+state.E.toFixed(3)+' eV';$('#band-probe').textContent=available.length?'f = '+formatProbability(f):'E ∉ 谱';
 $('#fermi-width').textContent='ΔE₁₀–₉₀ = '+(1000*thermalWidth(state.T)).toFixed(1)+' meV';
 $('#thermal-fc').textContent='f_c = '+formatProbability(fc);$('#thermal-hv').textContent='h_v = '+formatProbability(hv);
 $('#phase-text').textContent=state.Eg<0?'能带重叠':state.Eg===0?'零隙接触':state.Ef>state.Eg/2?'E_F ∈ CB':state.Ef<-state.Eg/2?'E_F ∈ VB':'E_F ∈ 禁带';
 drawRevision++;bandView.invalidate();fermiView.invalidate();thermalView.invalidate();
}
function clip(ctx,map,draw){ctx.save();ctx.beginPath();ctx.rect(map.x,map.y,map.w,map.h);ctx.clip();draw();ctx.restore();}
function drawBands({ctx,width:W,height:H}){
 bandMap=axes(ctx,{x:58,y:64,w:Math.max(130,W-92),h:Math.max(100,H-142)},{xmin:-1.1,xmax:1.1,ymin:-5.2,ymax:5.2},{xLabel:'κ',yLabel:'E / eV',xTicks:4,yTicks:4});
 const m=bandMap;
 clip(ctx,m,()=>{
  if(state.Eg>0){ctx.fillStyle='#8ba6b00c';ctx.fillRect(m.x,m.Y(state.Eg/2),m.w,m.Y(-state.Eg/2)-m.Y(state.Eg/2));}
  for(const branch of ['c','v']){
   ctx.save();ctx.beginPath();const boundary=Array.from({length:221},(_,i)=>{const k=-1.1+2.2*i/220;return[m.X(k),m.Y(bandEnergy(k,state.Eg,branch))];});
   for(let i=0;i<boundary.length;i++)i?ctx.lineTo(...boundary[i]):ctx.moveTo(...boundary[i]);
   const close=branch==='c'?m.y:m.y+m.h;ctx.lineTo(m.x+m.w,close);ctx.lineTo(m.x,close);ctx.closePath();ctx.clip();
   for(let py=m.y;py<m.y+m.h;py+=2){const E=m.unY(py),f=occupation(E,state.Ef,state.T);ctx.fillStyle=branch==='c'?`rgba(128,214,220,${.07+.45*f})`:`rgba(189,165,226,${.07+.45*f})`;ctx.fillRect(m.x,py,m.w,2.3);}ctx.restore();
   curve(ctx,boundary,{color:bandColors[branch],width:2.8});
  }
  const yf=m.Y(state.Ef);curve(ctx,[[m.x,yf],[m.x+m.w,yf]],{color:palette.positive,width:1.6,dash:[7,5]});
  const ye=m.Y(state.E);curve(ctx,[[m.x,ye],[m.x+m.w,ye]],{color:palette.yellow,width:1.2,dash:[3,5]});
  for(const mode of availableWaveNumbers(state.E,state.Eg))if(Math.abs(mode.k)<=1.1)point(ctx,m.X(mode.k),ye,palette.yellow,5);
 });
 ctx.font='15px system-ui';ctx.textAlign='left';ctx.fillStyle=palette.positive;ctx.fillText('E_F',m.x+m.w-35,m.Y(state.Ef)-8);
 ctx.fillStyle=palette.negative;ctx.fillText('CB',m.X(.1),Math.max(m.y+17,m.Y(state.Eg/2)-12));ctx.fillStyle=palette.purple;ctx.fillText('VB',m.X(.1),Math.min(m.y+m.h-8,m.Y(-state.Eg/2)+23));
 if(state.Eg>0){ctx.fillStyle=palette.sub;ctx.textAlign='center';ctx.fillText('E_g = '+state.Eg.toFixed(2)+' eV',m.X(-.58),m.Y(0)+5);}
}
function drawOccupation({ctx,width:W,height:H}){
 fermiMap=axes(ctx,{x:51,y:63,w:Math.max(100,W-77),h:Math.max(62,H-142)},{xmin:-fixedDelta,xmax:fixedDelta,ymin:0,ymax:1},{xLabel:'(E−E_F) / eV',yLabel:'f(E)',xTicks:2,yTicks:2});const m=fermiMap;
 if(state.T>0)curve(ctx,[[m.X(-fixedDelta),m.Y(1)],[m.X(0),m.Y(1)],[m.X(0),m.Y(0)],[m.X(fixedDelta),m.Y(0)]],{color:palette.muted,dash:[4,4],width:1.3});
 const points=Array.from({length:241},(_,i)=>{const d=-fixedDelta+2*fixedDelta*i/240;return[m.X(d),m.Y(occupation(state.Ef+d,state.Ef,state.T))];});curve(ctx,points,{width:2.7});
 const half=thermalWidth(state.T)/2;
 if(half>0&&half<fixedDelta){const y=m.Y(.15);curve(ctx,[[m.X(-half),y],[m.X(half),y]],{color:palette.yellow,width:1.5});point(ctx,m.X(-half),y,palette.yellow,2.5);point(ctx,m.X(half),y,palette.yellow,2.5);}
 const d=state.E-state.Ef;if(Math.abs(d)<=fixedDelta){curve(ctx,[[m.X(d),m.Y(0)],[m.X(d),m.Y(occupation(state.E,state.Ef,state.T))]],{color:palette.yellow,width:1,dash:[3,4]});point(ctx,m.X(d),m.Y(occupation(state.E,state.Ef,state.T)));}
 for(const [edge,color,label]of[[state.Eg/2,palette.negative,'CB'],[-state.Eg/2,palette.purple,'VB']]){const e=edge-state.Ef;if(Math.abs(e)<=fixedDelta){const x=m.X(e);point(ctx,x,m.Y(occupation(edge,state.Ef,state.T)),color,4);ctx.fillStyle=color;ctx.font='14px system-ui';ctx.textAlign=e>0?'right':'left';ctx.fillText(label,x,m.y+17);}}
}
function drawThermal({ctx,width:W,height:H}){
 thermalMap=axes(ctx,{x:51,y:63,w:Math.max(100,W-77),h:Math.max(62,H-142)},{xmin:0,xmax:1500,ymin:-30,ymax:0},{xLabel:'T / K',yLabel:'lg p',xTicks:3,yTicks:3});const m=thermalMap;
 const symmetric=Math.abs(state.Ef)<1e-8;
 const plot=(fn,color)=>{let points=[];for(let T=1;T<=1500;T+=5){const p=fn(T),lg=Math.log10(p);if(lg>=-30&&Number.isFinite(lg))points.push([m.X(T),m.Y(lg)]);}if(points.length>1)curve(ctx,points,{color});};
 plot(T=>occupation(state.Eg/2,state.Ef,T),palette.negative);
 if(!symmetric)plot(T=>holeOccupation(-state.Eg/2,state.Ef,T),palette.purple);
 curve(ctx,[[m.X(state.T),m.y],[m.X(state.T),m.y+m.h]],{color:palette.yellow,width:1,dash:[3,4]});
 for(const [p,color]of[[occupation(state.Eg/2,state.Ef,state.T),palette.negative],[holeOccupation(-state.Eg/2,state.Ef,state.T),palette.purple]]){const lg=Math.log10(p);if(lg>=-30&&Number.isFinite(lg))point(ctx,m.X(state.T),m.Y(lg),color,4);}
 ctx.font='14px system-ui';ctx.textAlign='right';ctx.fillStyle=palette.sub;ctx.fillText(symmetric?'f_c = h_v':'f_c   h_v',m.x+m.w,m.y+18);
}
bindPointer($('#band-canvas'),(x,y)=>{if(!bandMap)return;const k=Math.max(-1.1,Math.min(1.1,bandMap.unX(x))),E=bandMap.unY(y),c=bandEnergy(k,state.Eg,'c'),v=bandEnergy(k,state.Eg,'v');state.E=Math.abs(c-E)<Math.abs(v-E)?c:v;update();});
bindPointer($('#fermi-canvas'),x=>{if(!fermiMap)return;state.E=state.Ef+Math.max(-fixedDelta,Math.min(fixedDelta,fermiMap.unX(x)));update();});
bindPointer($('#thermal-canvas'),x=>{if(!thermalMap)return;const input=$('#temp-slider');input.value=String(Math.round(Math.max(0,Math.min(1500,thermalMap.unX(x)))/10)*10);input.dispatchEvent(new Event('input',{bubbles:true}));});
$('#band-canvas').addEventListener('keydown',event=>{if(!['ArrowUp','ArrowDown','Home'].includes(event.key))return;event.preventDefault();state.E=event.key==='Home'?state.Eg/2:Math.max(-5.2,Math.min(5.2,state.E+(event.key==='ArrowUp'?1:-1)*(event.shiftKey ? .25 : .05)));update();});
$('#fermi-canvas').addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home'].includes(event.key))return;event.preventDefault();state.E=event.key==='Home'?state.Ef:state.Ef+Math.max(-fixedDelta,Math.min(fixedDelta,state.E-state.Ef+(event.key==='ArrowRight'?1:-1)*(event.shiftKey ? .05 : .01)));update();});
$('#thermal-canvas').addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const input=$('#temp-slider');input.value=event.key==='Home'?0:event.key==='End'?1500:Math.max(0,Math.min(1500,state.T+(event.key==='ArrowRight'?1:-1)*(event.shiftKey?100:10)));input.dispatchEvent(new Event('input',{bubbles:true}));});
for(const [selector,key]of[['#gap-slider','Eg'],['#ef-slider','Ef'],['#temp-slider','T']])$(selector).addEventListener('input',event=>{state[key]=Number(event.target.value);update();});
function setAux(value){state.aux=value;for(const b of document.querySelectorAll('.ml-linked-aux-tabs button'))b.setAttribute('aria-selected',String(b.dataset.pane===value));for(const pane of document.querySelectorAll('.ml-linked-aux .ml-linked-pane'))pane.dataset.active=String(pane.dataset.pane===value);fermiView.invalidate();thermalView.invalidate();}
for(const button of document.querySelectorAll('.ml-linked-aux-tabs button'))button.addEventListener('click',()=>setAux(button.dataset.pane));
function getState(){return {...state,drawRevision,fc:occupation(state.Eg/2,state.Ef,state.T),hv:holeOccupation(-state.Eg/2,state.Ef,state.T),width1090:thermalWidth(state.T)};}
function setState(saved={}){for(const [key,min,max,selector]of[['Eg',-1,4,'#gap-slider'],['Ef',-3,3,'#ef-slider'],['T',0,1500,'#temp-slider']]){if(Number.isFinite(saved[key]))state[key]=Math.max(min,Math.min(max,saved[key]));$(selector).value=state[key];}if(Number.isFinite(saved.E))state.E=saved.E;setAux(saved.aux==='thermal'?'thermal':'occupation');update();}
const views=[bandView,fermiView,thermalView];window.MaterialsLabExperiment={ready:Promise.resolve(),getState,setState,pause:()=>views.forEach(v=>v.pause()),resume:()=>views.forEach(v=>v.resume()),dispose:()=>views.forEach(v=>v.dispose())};
window.MLBands={getState,occupation,availableWaveNumbers};update();
