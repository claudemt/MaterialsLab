
import {createMolecularPlayback, isIdentityOperation} from './molecular-playback.js';
(()=>{'use strict';
const svg=document.getElementById('mol-stage');
if(!svg)return;
const NS='http://www.w3.org/2000/svg';
let current=null,frame=0,sequence=0,draw=null,studioSuspended=false;
const playback=createMolecularPlayback({invalidate:schedule,onChange:state=>{
 if(window.__molNoGpu===false)return;
 window.__molPlayback=state;window.dispatchEvent(new CustomEvent('ms:mol-playback',{detail:state}));
}});
function schedule(){
 if(frame||!draw||document.hidden||studioSuspended)return;
 frame=requestAnimationFrame(time=>{frame=0;if(!draw||document.hidden||studioSuspended)return;draw(time);if(playback.active)schedule();});
}
function syncSuspension(){playback.suspend(studioSuspended||document.hidden);if(studioSuspended||document.hidden){cancelAnimationFrame(frame);frame=0;}else schedule();}
document.addEventListener('visibilitychange',syncSuspension);
window.addEventListener('ml:pause',()=>{studioSuspended=true;syncSuspension();});
window.addEventListener('ml:resume',()=>{studioSuspended=false;syncSuspension();});
window.addEventListener('pagehide',()=>{studioSuspended=true;syncSuspension();});
window.addEventListener('pageshow',()=>{studioSuspended=false;syncSuspension();});
window.addEventListener('ms:mol-control',e=>{
 if(window.__molNoGpu===false)return;
 if(e.detail?.action==='toggle')playback.toggle();
 if(e.detail?.action==='seek')playback.seek(Number(e.detail.value));
 if(e.detail?.action==='repeat')playback.setRepeat(e.detail.value);
});
window.MolSVG={getActionState:()=>({...playback.state,renderer:'svg',
 atomPositions:[...svg.querySelectorAll('.mol-moving-atom')].map(el=>[Number(el.getAttribute('cx')),Number(el.getAttribute('cy'))]),
 markerPositions:[...svg.querySelectorAll('.mol-action-correspondence-head,.mol-action-probe-head')].map(el=>el.getAttribute('d'))})};
const C={H:'#f6f7fa',C:'#45566b',O:'#e86965',N:'#5486d6',S:'#e7c75b',F:'#7dbd86',Cl:'#62b778',Br:'#aa6e50',I:'#9165b5',Fe:'#bb8a58',Xe:'#74b8cd',B:'#d9a08d',P:'#cc9b61'};
const VDW={H:1.20,C:1.70,O:1.52,N:1.55,F:1.47,Cl:1.75,Br:1.85,I:1.98,S:1.80,P:1.80,Fe:1.80,B:1.92,Xe:2.16};
const mul=(Q,p)=>Q.map(row=>row.reduce((s,x,i)=>s+x*p[i],0));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a);
const unit=a=>{const n=norm(a)||1;return a.map(x=>x/n)};
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const scale=(a,k)=>a.map(x=>x*k);
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const smooth=x=>x*x*(3-2*x);
const trace=Q=>Q[0][0]+Q[1][1]+Q[2][2];
function eigenAxis(Q,eigen){
 const rows=Q.map((r,i)=>r.map((x,j)=>x-(i===j?eigen:0)));
 const candidates=[cross(rows[0],rows[1]),cross(rows[0],rows[2]),cross(rows[1],rows[2])].sort((a,b)=>norm(b)-norm(a));
 return norm(candidates[0])>1e-6?unit(candidates[0]):null;
}
function rot(Q,p,t){
 const theta=Math.acos(Math.max(-1,Math.min(1,(trace(Q)-1)/2)));
 if(theta<1e-7)return p;
 let a=eigenAxis(Q,1);
 if(!a)return mix(p,mul(Q,p),t);
 
 const skew=[Q[2][1]-Q[1][2],Q[0][2]-Q[2][0],Q[1][0]-Q[0][1]];
 if(dot(a,skew)<-1e-7)a=scale(a,-1);
 const ct=Math.cos(theta*t),st=Math.sin(theta*t);
 return add(add(scale(p,ct),scale(cross(a,p),st)),scale(a,dot(a,p)*(1-ct)));
}
const E=(name,attrs={},text)=>{const e=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e};
window.addEventListener('ms:mol-interrupt',()=>cancel());
function cancel(){sequence++;cancelAnimationFrame(frame);frame=0;draw=null;playback.cancel();svg.querySelector('#mol-operation-animation')?.remove();svg.classList.remove('mol-is-animating');const base=svg.querySelector('#mol-static-molecule');if(base)base.style.opacity='';current=null;}
function guide(layer,m,Q,project,span,det){
 const xyz=[0,0,0],isIdentity=Q.every((r,i)=>r.every((x,j)=>Math.abs(x-(i===j?1:0))<1e-7));
 if(isIdentity)return;
 if(det<0&&Math.abs(trace(Q)+3)<1e-5){
   const p=project(xyz);layer.append(E('path',{d:`M ${p.x-5} ${p.y} L ${p.x+5} ${p.y} M ${p.x} ${p.y-5} L ${p.x} ${p.y+5}`,class:'mol-action-axis'}));
   layer.append(E('text',{x:p.x+13,y:p.y-12,class:'mol-action-chip'},'反演中心'));return;
 }
 const reflection=det<0&&Math.abs(trace(Q)-1)<1e-5;
 if(reflection){
  const n=eigenAxis(Q,-1);
  if(n){
   let v=unit(cross(n,[0,0,1]));if(norm(v)<.2)v=unit(cross(n,[0,1,0]));
   const w=unit(cross(n,v)), corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>project(add(scale(v,a*span*.74),scale(w,b*span*.74))));
   layer.append(E('polygon',{points:corners.map(p=>`${p.x},${p.y}`).join(' '),class:'mol-action-plane'}));
   
  }
  return;
 }
 const a=eigenAxis(Q,det>0?1:-1);
 if(a){const p=project(scale(a,-span)),q=project(scale(a,span));layer.append(E('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,class:'mol-action-axis'}));
 layer.append(E('text',{x:q.x+8,y:q.y-6,class:'mol-action-chip'},det>0?'旋转轴':'反旋转轴'));}
}
function start(data){
 cancel();
 const snap=window.__molLatest,proj=window.__molProjection;
 if(!snap?.molecule||!proj||window.__molNoGpu===false)return;
 const m=snap.molecule,Q=data?.Q||m.operations[snap.selection.op]?.Q;
 if(!Q||Q.length!==3||isIdentityOperation(Q))return;
 const det=data.det??m.operations[snap.selection.op]?.det??1;
 const id=++sequence,layer=E('g',{id:'mol-operation-animation',class:'mol-action-guide'});
 svg.append(layer);current=layer;current.action={molecule:m.id,operation:snap.selection.op,Q,det};
 const project=proj.project,atoms=m.atoms,bonds=m.bonds;
 const base=svg.querySelector('#mol-static-molecule');
 svg.classList.add('mol-is-animating');if(base)base.style.opacity=det>0?'.17':'.94';
 const visible=i=>snap.selection.hydrogen||atoms[i].el!=='H';
 const span=Math.max(1.5,...atoms.map(a=>norm(a.p)))*1.15;
 guide(layer,m,Q,project,span,det);
 
 
 const proper=det>0;
 const tr=trace(Q),mirror=det<0&&Math.abs(tr-1)<1e-5;
 const inversion=det<0&&Math.abs(tr+3)<1e-5;
 const stationary=!atoms.some(a=>norm(add(mul(Q,a.p),scale(a.p,-1)))>1e-5);
 const motion=E('g',{'class':'mol-moving-structure'});layer.append(motion);
 const bondEls=[];
 const spacefill=snap.selection.style==='spacefill';
 if(!spacefill)bonds.forEach(([i,j],k)=>{
  if(!visible(i)||!visible(j))return;
  const order=m.bondOrders?.[k]??1,kind=m.bondKinds?.[k];
  const offsets=kind==='haptic'?[0]:order>=2.7?[-3.3,0,3.3]:order>=1.8?[-2.3,2.3]:[0];
  const ca=C[atoms[i].el]||'#9fb1bd',cb=C[atoms[j].el]||'#9fb1bd';
  for(const offset of offsets){
   
   
   for(const [part,color] of [[0,ca],[1,cb]]){
    const e=E('line',{stroke:color,'stroke-width':kind==='haptic'?2.0:Math.max(2.0,proj.radius*.55),
      'stroke-linecap':'round',opacity:kind==='haptic'?.48:.98});
    if(kind==='haptic')e.setAttribute('stroke-dasharray','3 4');
    if(proper)motion.append(e);bondEls.push({el:e,i,j,offset,part});
   }
  }
  if(!kind&&order>1.05&&order<1.8){
   const e=E('line',{stroke:'#b8c7d3','stroke-width':1.5,'stroke-dasharray':'4 4',opacity:.65});
   if(proper)motion.append(e);bondEls.push({el:e,i,j,offset:3.1,part:-1});
  }
 });
 const movingAtoms=atoms.map((atom,i)=>{
  if(!visible(i))return null;
  const r=spacefill?proj.scale*(VDW[atom.el]||1.65)*.76:proj.radius*(atom.el==='H'?.72:1.12);
  const sphere=E('circle',{r,fill:`url(#mol-shade-${atom.el})`,class:'mol-moving-atom',stroke:i===snap.selection.tracked?'#f5c579':'none','stroke-width':2.5});
  if(proper)motion.append(sphere);
  return {el:sphere,i};
 }).filter(Boolean);
 
 
 
 
 const properAxis=proper&&stationary?eigenAxis(Q,1):null;
 let directionProbe=null,directionLine=null,directionTip=null;
 if(properAxis){
  const test=Math.abs(properAxis[2])<.8?[0,0,1]:[0,1,0];
  directionProbe=scale(unit(cross(properAxis,test)),span*.7);
  directionLine=E('path',{class:'mol-action-probe'});directionTip=E('path',{class:'mol-action-probe-head'});
  layer.append(directionLine);layer.append(directionTip);
 }
 const probe=scale([.72,-.41,.60],span*.53);
 const pp=project(probe),qp=project(mul(Q,probe));
 const probeMoves=Math.hypot(pp.x-qp.x,pp.y-qp.y)>24;
 let probeLine=null,probeHead=null,normalInset=null;
 if(det<0&&probeMoves){
  probeLine=E('path',{class:'mol-action-probe'});layer.append(probeLine);
  probeHead=E('path',{class:'mol-action-probe-head'});layer.append(probeHead);
 }else if(det<0&&(stationary||mirror)){
  
  
  normalInset=E('g',{class:'mol-action-normal-inset'});
  normalInset.append(E('text',{x:25,y:479,class:'mol-action-chip'},'法向'));
  const line=E('line',{x1:92,y1:461,x2:92,y2:495,stroke:'#6b9dbc','stroke-width':1.5});
  normalInset.append(line);
  const arrow=E('path',{class:'mol-action-probe-head'});normalInset.append(arrow);
  layer.append(normalInset);normalInset.arrow=arrow;
 }
 
 
 const correspondences=[];
 if(!proper){
  const chosen=new Set();
  const candidates=atoms.map((a,i)=>({i,j:m.operations[snap.selection.op]?.mapping[i]??i,
    distance:norm(add(mul(Q,a.p),scale(a.p,-1)))}))
    .filter(x=>visible(x.i)&&visible(x.j)&&x.distance>1e-5)
    .sort((a,b)=>Number(atoms[a.i].el==='H')-Number(atoms[b.i].el==='H')||b.distance-a.distance);
  for(const c of candidates){
   if(chosen.has(c.i)||chosen.has(c.j))continue;
   chosen.add(c.i);chosen.add(c.j);
   const p=project(atoms[c.i].p),q=project(mul(Q,atoms[c.i].p));
   const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy);
   if(len<6)continue;
   const sign=correspondences.length%2===0?1:-1;
   const bend=Math.min(40,len*.20)*sign;
   const ctrl={x:(p.x+q.x)/2-dy/len*bend,y:(p.y+q.y)/2+dx/len*bend};
   const curve=E('path',{d:`M ${p.x} ${p.y} Q ${ctrl.x} ${ctrl.y} ${q.x} ${q.y}`,class:'mol-action-correspondence','pathLength':1,'stroke-dasharray':'1','stroke-dashoffset':1});
   const head=E('path',{class:'mol-action-correspondence-head'});
   layer.append(curve);layer.append(head);correspondences.push({curve,head,p,q,ctrl});
   if(correspondences.length===3)break;
  }
 }
 let drawTick=0;
 function tick(now){
  if(id!==sequence||!svg.isConnected)return;
  const fraction=smooth(playback.step(now));
  const position=p=>rot(Q,p,fraction);
  const pts=proper?atoms.map(a=>project(position(a.p))):null;
  for(const b of proper?bondEls:[]){
   const v=pts[b.i],w=pts[b.j],dx=w.x-v.x,dy=w.y-v.y;
   const l=Math.hypot(dx,dy)||1,ox=-dy/l*b.offset,oy=dx/l*b.offset;
   const from=b.part===1?.5:0,to=b.part===0?.5:1;
   b.el.setAttribute('x1',v.x+ox+dx*from);b.el.setAttribute('y1',v.y+oy+dy*from);
   b.el.setAttribute('x2',v.x+ox+dx*to);b.el.setAttribute('y2',v.y+oy+dy*to);
  }
  if(proper)for(const a of movingAtoms){a.el.setAttribute('cx',pts[a.i].x);a.el.setAttribute('cy',pts[a.i].y);}
  
  
  if(proper&&++drawTick%3===0){
   const sorted=[...bondEls.map(b=>({el:b.el,z:(pts[b.i].z+pts[b.j].z)/2})),
                 ...movingAtoms.map(a=>({el:a.el,z:pts[a.i].z}))];
   sorted.sort((a,b)=>a.z-b.z);
   for(const item of sorted)motion.append(item.el);
  }
  if(directionLine){
   const p=project([0,0,0]),q=project(rot(Q,directionProbe,fraction));
   const ux=q.x-p.x,uy=q.y-p.y,L=Math.hypot(ux,uy)||1;
   directionLine.setAttribute('d',`M ${p.x} ${p.y} L ${q.x} ${q.y}`);
   directionTip.setAttribute('d',`M ${q.x} ${q.y} L ${q.x-9*ux/L-4*uy/L} ${q.y-9*uy/L+4*ux/L} L ${q.x-9*ux/L+4*uy/L} ${q.y-9*uy/L-4*ux/L} Z`);
  }
  for(const c of correspondences){
   c.curve.setAttribute('stroke-dashoffset',String(1-fraction));
   const t=fraction,om=1-t;
   const x=om*om*c.p.x+2*om*t*c.ctrl.x+t*t*c.q.x;
   const y=om*om*c.p.y+2*om*t*c.ctrl.y+t*t*c.q.y;
   const dx=2*om*(c.ctrl.x-c.p.x)+2*t*(c.q.x-c.ctrl.x);
   const dy=2*om*(c.ctrl.y-c.p.y)+2*t*(c.q.y-c.ctrl.y);
   const len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
   c.head.setAttribute('d',t<.045?'':`M ${x} ${y} L ${x-9*ux-3.5*uy} ${y-9*uy+3.5*ux} L ${x-9*ux+3.5*uy} ${y-9*uy-3.5*ux} Z`);
  }
  if(probeLine){
   const q=project(proper?position(probe):mix(probe,mul(Q,probe),fraction));probeLine.setAttribute('d',`M ${pp.x} ${pp.y} L ${q.x} ${q.y}`);
   const dir=unit([q.x-pp.x,q.y-pp.y,0]);
   const tip=[[q.x,q.y],[q.x-10*dir[0]-4*dir[1],q.y-10*dir[1]+4*dir[0]],[q.x-10*dir[0]+4*dir[1],q.y-10*dir[1]-4*dir[0]]];
   probeHead.setAttribute('d',`M ${tip[0].join(' ')} L ${tip[1].join(' ')} L ${tip[2].join(' ')} Z`);
  }
  if(normalInset){
   const y=461+34*fraction;
   normalInset.arrow.setAttribute('d',`M 92 ${y} l -5 ${fraction>.5?-8:8} h 10 Z`);
  }

 }
 draw=tick;playback.start();
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)playback.seek(1);
}
window.addEventListener('ms:mol-state',event=>{
 if(!current)return;
 const action=current.action,previous=playback.state;
 if(action?.molecule===event.detail?.molecule.id&&action.operation===event.detail.selection.op){
  start(action);playback.seek(previous.progress);if(previous.playing)playback.toggle();
 }else cancel();
});
window.addEventListener('ms:mol-play',e=>{if(document.getElementById('mol-webgl')?.classList.contains('ready'))return;start(e.detail)});
})();
