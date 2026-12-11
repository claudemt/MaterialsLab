import * as THREE from 'three';
import {createSceneRuntime,disposeObject} from './scene-runtime.js';
import {atomMaterial} from './atom-visuals.js';
import {CHARACTERIZATION_DEFAULTS,Q_DOMAIN,computeCharacterization} from './materials-characterization-core.mjs';
const fmt=(v,n=3)=>Number(v.toPrecision(n)).toString();
const text=(x,y,t,p,size=14,extra='')=>'<text x="'+x+'" y="'+y+'" fill="'+p+'" font-size="'+size+'" '+extra+'>'+t+'</text>';
const path=(points,x,y)=>points.map((p,i)=>(i?'L':'M')+x(p[0]).toFixed(2)+','+y(p[1]).toFixed(2)).join(' ');
function layout(width,height){const y=width<600?74:height<390?44:58;return {x:width<600?57:82,y,w:width-(width<600?76:118),h:Math.max(80,height-y-62)};}
function axes(b,xd,yd,xt,yt,p,log=false){
 const x=v=>b.x+(v-xd[0])*b.w/(xd[1]-xd[0]),y=v=>log&&v<=0?b.y+2*b.h:b.y+b.h-(log?(Math.log10(v)-Math.log10(yd[0]))/(Math.log10(yd[1])-Math.log10(yd[0])):(v-yd[0])/(yd[1]-yd[0]))*b.h;
 let html='';for(const t of xt)html+='<line x1="'+x(t)+'" y1="'+b.y+'" x2="'+x(t)+'" y2="'+(b.y+b.h)+'" stroke="'+p.grid+'" opacity=".6"/>'+text(x(t),b.y+b.h+24,fmt(t),p.muted,14,'text-anchor="middle"');
 for(const t of yt)html+='<line x1="'+b.x+'" y1="'+y(t)+'" x2="'+(b.x+b.w)+'" y2="'+y(t)+'" stroke="'+p.grid+'" opacity=".6"/>'+text(b.x-10,y(t)+5,t===1000?'10³':t===100000?'10⁵':fmt(t),p.muted,14,'text-anchor="end"');
 return {x,y,html};
}
function spectrum({state,data,view,width,height,palette:p}){
 const b=layout(width,height),parts=view==='components',a=axes(b,Q_DOMAIN,[.01,50],width<600?[10,40,70,100]:[10,30,50,70,90,110],[.01,.1,1,10],p,true);
 const series=parts?[['coherent',p.accent,'相干'],['diffuse',p.accent2,state.u===0?'弥散 0':'弥散'],['total',p.line,'总强度']]:[['ideal',p.muted,'u = 0'],['total',p.accent,'当前']];
 let html=a.html+text(b.x,width<600?23:b.y-25,'I / (N f²)',p.text,16)+text(b.x+b.w/2,b.y+b.h+49,'q / nm⁻¹',p.text,15,'text-anchor="middle"');
 html+='<defs><clipPath id="character-spectrum"><rect x="'+b.x+'" y="'+b.y+'" width="'+b.w+'" height="'+b.h+'"/></clipPath></defs>';
 series.forEach(([key,color,label],i)=>{const lx=b.x+b.w-(series.length-i)*(width<600?77:100),ly=width<600?48:b.y-27;html+='<line x1="'+lx+'" y1="'+ly+'" x2="'+(lx+17)+'" y2="'+ly+'" stroke="'+color+'" stroke-width="2"/>'+text(lx+22,ly+5,label,color,14);html+='<path data-series="'+key+'" d="'+path(data.spectrum.map(v=>[v.q,v[key]]),a.x,a.y)+'" fill="none" stroke="'+color+'" stroke-width="'+(key==='total'?2.5:1.7)+'" '+(key==='ideal'?'stroke-dasharray="5 5"':'')+' clip-path="url(#character-spectrum)"/>';});
 html+='<line x1="'+a.x(state.q)+'" x2="'+a.x(state.q)+'" y1="'+b.y+'" y2="'+(b.y+b.h)+'" stroke="'+p.accent2+'" opacity=".8" stroke-dasharray="4 5"/><circle data-q="'+state.q+'" data-intensity="'+data.selected.total+'" cx="'+a.x(state.q)+'" cy="'+a.y(data.selected.total)+'" r="5" fill="'+p.accent2+'" clip-path="url(#character-spectrum)"/>';
 return html;
}
function distances({state,data,width,height,palette:p}){
 const b=layout(width,height),zero=!(data.u>0),yMax=zero?120:100000,a=axes(b,[0,2.4],[zero?0:.1,yMax],width<600?[0,.8,1.6,2.4]:[0,.4,.8,1.2,1.6,2,2.4],zero?[0,40,80,120]:[.1,10,1000,100000],p,!zero);
 let html=a.html+'<defs><clipPath id="character-pairs"><rect x="'+b.x+'" y="'+b.y+'" width="'+b.w+'" height="'+b.h+'"/></clipPath></defs>'+text(b.x,b.y-25,zero?'2 Mᵣ / N':'P(r) / nm⁻¹',p.text,16)+text(b.x+b.w/2,b.y+b.h+49,'r / nm',p.text,15,'text-anchor="middle"');
 if(zero){for(const shell of data.cluster.shells){const r=shell.distanceInA*data.a;if(r>2.4)break;const v=2*shell.count/data.count;html+='<path data-distance="'+r+'" d="M'+a.x(r)+','+a.y(0)+'V'+a.y(v)+'" stroke="'+p.accent+'" stroke-width="2"/>';}}
 else html+='<path data-pair-distribution="'+data.u+'" d="'+path(data.distribution.map(v=>[v.r,v.value]),a.x,a.y)+'" fill="none" stroke="'+p.accent+'" stroke-width="2.2" clip-path="url(#character-pairs)"/>';
 html+='<line data-pair-probe="'+state.r+'" x1="'+a.x(state.r)+'" x2="'+a.x(state.r)+'" y1="'+b.y+'" y2="'+(b.y+b.h)+'" stroke="'+p.accent2+'" stroke-dasharray="4 5"/>';
 return html;
}
function mountCrystal(container,{state,data,palette,onCameraChange}){
 container.replaceChildren();const canvas=document.createElement('div');Object.assign(canvas.style,{position:'absolute',inset:'0'});container.append(canvas);
 const note=document.createElement('div');note.className='material-custom-label';note.textContent='独立位移样本';container.append(note);
 const buttons=document.createElement('div');buttons.className='material-custom-key';buttons.innerHTML='<button type="button" aria-label="适配晶粒">⤢</button><button type="button" aria-label="切换投影">3D</button>';container.append(buttons);
 let runtime,group,lastKey='',lastCells='',current=data,disposed=false;
 const fit=()=>runtime.fit({center:[0,0,0],radius:Math.sqrt(3)*current.extent/2+.1},{preserveDirection:true,padding:1.12});
 runtime=createSceneRuntime(canvas,{projection:state.camera?.projection||'perspective',label:'有限晶粒，拖动旋转，滚轮缩放',onReset:fit,onInteractionEnd:()=>onCameraChange(runtime.getState())});
 buttons.children[0].addEventListener('click',()=>{fit();onCameraChange(runtime.getState());});
 buttons.children[1].addEventListener('click',()=>{runtime.setProjection(runtime.getState().projection==='perspective'?'orthographic':'perspective');onCameraChange(runtime.getState());});
 function update({state,data,palette}){
  current=data;const key=[data.cluster.lattice,data.cluster.cells,data.a,data.u,palette.bg].join(':');if(key===lastKey)return;lastKey=key;
  if(group)disposeObject(group);group=new THREE.Group();runtime.scene.add(group);
  const geometry=new THREE.SphereGeometry(.30*data.nearest,20,14),material=atomMaterial({color:palette.accent}),atoms=new THREE.InstancedMesh(geometry,material,data.count),matrix=new THREE.Matrix4();
  data.points.forEach((p,i)=>{matrix.makeTranslation(...p);atoms.setMatrixAt(i,matrix);});atoms.instanceMatrix.needsUpdate=true;group.add(atoms);
  const box=new THREE.Box3(new THREE.Vector3(-data.extent/2,-data.extent/2,-data.extent/2),new THREE.Vector3(data.extent/2,data.extent/2,data.extent/2));
  group.add(new THREE.Box3Helper(box,new THREE.Color(palette.grid)));
  container.dataset.atomCount=String(data.count);container.dataset.rms=String(data.u);
  if(lastCells!==data.cluster.lattice+data.cluster.cells){lastCells=data.cluster.lattice+data.cluster.cells;fit();}runtime.invalidate();
 }
 update({state,data,palette});if(state.camera)runtime.restoreState(state.camera);
 return {update,resize:()=>runtime.resize(),pause:()=>runtime.pause(),resume:()=>runtime.resume(),getState:()=>runtime.getState(),restoreState:s=>runtime.restoreState(s),dispose(){if(disposed)return;disposed=true;runtime.dispose();container.replaceChildren();}};
}
export const characterizationStudy={
 id:'characterization',title:'结构与表征',views:[{id:'spectrum',label:'散射'},{id:'crystal',label:'晶粒'},{id:'pairs',label:'原子对'},{id:'components',label:'分量'}],defaults:{...CHARACTERIZATION_DEFAULTS},
 controls:[
 {key:'cells',label:'晶胞边长数',symbol:'n',min:2,max:7,step:1,integer:true,unit:'',primary:true},
 {key:'u',label:'单坐标位移均方根',symbol:'u',min:0,max:.035,step:.0005,unit:'nm',primary:true},
 {key:'q',label:'散射矢量模',symbol:'q',min:8,max:110,step:.1,unit:'nm⁻¹',primary:true,when:(_,v)=>['spectrum','components'].includes(v)},
 {key:'r',label:'原子对距离',symbol:'r',min:0,max:2.4,step:.005,unit:'nm',primary:true,when:(_,v)=>v==='pairs'},
 {key:'a',label:'晶格常数',symbol:'a',min:.28,max:.65,step:.005,unit:'nm'},
 {key:'lattice',label:'晶格',kind:'select',options:[{value:'fcc',label:'fcc'},{value:'bcc',label:'bcc'}]}
 ],compute:computeCharacterization,render:args=>args.view==='pairs'?distances(args):spectrum(args),
 readouts:(data,state,view)=>view==='pairs'?[{label:'d₁',value:fmt(data.nearest),unit:'nm'},{label:'r',value:fmt(state.r),unit:'nm'},{label:'N',value:data.count}]:[{label:'D',value:fmt(data.extent),unit:'nm'},{label:'N',value:data.count},view==='crystal'?{label:'u',value:fmt(data.u),unit:'nm'}:{label:'I/(Nf²)',value:fmt(data.selected.total)}],
 probeKey:view=>view==='pairs'?'r':'q',
 pick:({x,y,state,view,width,height})=>{const b=layout(width,height);if(x<b.x||x>b.x+b.w||y<b.y||y>b.y+b.h)return null;const u=(x-b.x)/b.w;return view==='pairs'?{r:u*2.4}:{q:Q_DOMAIN[0]+u*(Q_DOMAIN[1]-Q_DOMAIN[0])};},
 customViews:['crystal'],mountView:mountCrystal
};
