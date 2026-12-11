
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors={H:'#f6f7fa',C:'#45566b',O:'#e86965',N:'#5486d6',S:'#e7c75b',F:'#7dbd86',Cl:'#62b778',Br:'#aa6e50',I:'#9165b5',Fe:'#bb8a58',Xe:'#74b8cd',B:'#d9a08d',P:'#cc9b61'};
const groupMarkup=s=>{
 const m=s.match(/^([CD])(\d+|∞)([a-z]*)$/);
 if(m)return `${m[1]}<sub>${m[2]}${escape(m[3])}</sub>`;
 const poly=s.match(/^([TOI])([a-z])$/);
 return poly?`${poly[1]}<sub>${escape(poly[2])}</sub>`:escape(s);
};


function texOperation(raw){
 let s=String(raw);
 if(s==='E')return 'E';
 if(s==='i')return 'i';
 if(s==='C(45°)')return String.raw`C(45^{\circ})`;
 s=s.replace(/σ/g,String.raw`\sigma`).replace(/°/g,String.raw`^{\circ}`).replace(/−/g,'-');
 const subs={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9','ₕ':'h','ᵥ':'v'};
 s=s.replace(/[₀-₉ₕᵥ]+/gu,match=>'_{'+[...match].map(c=>subs[c]||c).join('')+'}');
 s=s.replace(/\\sigma_d/g,String.raw`\sigma_{d}`).replace(/\\sigma([a-z])/g,(_,a)=>String.raw`\sigma_{`+a+'}');
 s=s.replace(/′/g,"'");
 return s;
}
const texGroup=s=>{
 const m=s.match(/^([CD])(\d+|∞)([a-z]?)$/);
 if(m)return m[1]+'_{'+m[2].replace('∞',String.raw`\infty `)+m[3]+'}';
 const g=s.match(/^([TOI])([a-z])$/);
 return g?g[1]+'_{'+g[2]+'}':s;
};
let molecules=[],m=null,selectedOp=0,selectedBond=0,tracked=0,zoom=1,panX=0,panY=0,showLabels=false,showHydrogen=true;
let angleChoices=[],torsionChoices=[],groupFilter='',viewCenter=[0,0,0],displayStyle='ball-stick',bondFocused=false;


let orientation=[1,0,0,0];
function unitQ(q){const n=Math.hypot(...q)||1;return q.map(x=>x/n);}
function mulQ(a,b){return [a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],
 a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],
 a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],
 a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];}
function axisQ(axis,angle){const t=Math.sin(angle/2);return [Math.cos(angle/2),axis[0]*t,axis[1]*t,axis[2]*t];}
function rotated(v){const [w,x,y,z]=orientation;const qx=2*(y*v[2]-z*v[1]),qy=2*(z*v[0]-x*v[2]),qz=2*(x*v[1]-y*v[0]);
 return [v[0]+w*qx+(y*qz-z*qy),v[1]+w*qy+(z*qx-x*qz),v[2]+w*qz+(x*qy-y*qx)];}
function turn(dx,dy,height){
 
 
 const rate=2.35/Math.max(240,height);
 const yaw=axisQ([0,0,1],dx*rate),pitch=axisQ([1,0,0],dy*rate);
 orientation=unitQ(mulQ(pitch,mulQ(yaw,orientation)));
}
const VDW={H:1.20,C:1.70,O:1.52,N:1.55,F:1.47,Cl:1.75,Br:1.85,I:1.98,S:1.80,P:1.80,Fe:1.80,B:1.92,Xe:2.16};
function tint(hex,white){const k=parseInt(hex.slice(1),16);return '#'+[16,8,0].map(shift=>Math.round(((k>>shift)&255)*(1-white)+(white>0?255:0)*white).toString(16).padStart(2,'0')).join('');}
function darken(hex,part){const k=parseInt(hex.slice(1),16);return '#'+[16,8,0].map(shift=>Math.round(((k>>shift)&255)*(1-part)).toString(16).padStart(2,'0')).join('');}
const project=(p,s)=>{
 const v=rotated(p.map((x,i)=>x-viewCenter[i]));
 return {x:370+panX+v[0]*s,y:265+panY-v[2]*s,z:v[1]};
};
function resetView(){
 viewCenter=[0,1,2].map(k=>{
  const coords=m.atoms.map(a=>a.p[k]);return (Math.min(...coords)+Math.max(...coords))/2;
 });
 const ranges=[0,1,2].map(k=>Math.max(...m.atoms.map(a=>a.p[k]))-Math.min(...m.atoms.map(a=>a.p[k])));
 const planar=(small,i,j)=>ranges[small]<1e-5&&ranges[i]>1e-3&&ranges[j]>1e-3;
 
 let yaw=.55,pitch=.92;
 if(planar(2,0,1)){yaw=0;pitch=Math.PI/2;}
 else if(planar(1,0,2)){yaw=0;pitch=0;}
 else if(planar(0,1,2)){yaw=Math.PI/2;pitch=0;}
 orientation=unitQ(mulQ(axisQ([1,0,0],-pitch),axisQ([0,0,1],yaw)));
 zoom=1;panX=0;panY=0;
}
function fmt(n){return Math.abs(n)<1e-8?'0':Math.abs(n-1)<1e-8?'1':Math.abs(n+1)<1e-8?'-1':Number(n.toFixed(4)).toString();}
function matTeX(Q){return String.raw`\begin{pmatrix}`+Q.map(row=>row.map(fmt).join('&')).join(String.raw`\\`)+String.raw`\end{pmatrix}`;}
let typeset=Promise.resolve();
function math(root){
 if(!window.MathJax?.typesetPromise)return;
 typeset=typeset.then(()=>window.MathJax.startup?.promise).then(()=>{
  if(!root?.isConnected)return;
  window.MathJax.typesetClear?.([root]);return window.MathJax.typesetPromise([root]);
 }).catch(e=>console.warn('Molecular MathJax:',e));
}
function idLabel(i){return m.atoms[i].el+'₍'+(i+1)+'₎';}
function molList(){
 const q=$('mol-search').value.toLocaleLowerCase().trim();
 const category=$('mol-category').value;
 const subset=molecules.filter(x=>(!category||(x.category||'基础对称模型')===category)&&(!groupFilter||x.group===groupFilter)&&[x.name,x.formula,x.group,x.id,x.inchiKey||''].some(v=>v.toLocaleLowerCase().includes(q)));
 $('mol-counter').textContent=subset.length+' / '+molecules.length;
 $('mol-list').innerHTML=subset.map(x=>`<button type="button" data-mol="${escape(x.id)}" class="${m?.id===x.id?'active':''}" aria-pressed="${m?.id===x.id}"><b>${escape(x.name)}</b><span>${groupMarkup(x.group)}</span></button>`).join('')||'<p>无匹配分子</p>';
}
function opList(){
 $('mol-operations').innerHTML=m.operations.map((o,i)=>`<button type="button" data-op="${i}" aria-pressed="${i===selectedOp}" class="${i===selectedOp?'active':''}">${String.raw`\(${texOperation(o.symbol)}\)`}</button>`).join('');
 $('mol-operation-count').textContent=m.order===null?'连续群 · 示例操作':m.verifiedGroupOrder+' 阶 · 代表操作';
 math($('mol-operations'));
}


function isVisibleAtom(i){return showHydrogen||m.atoms[i].el!=='H';}
function choiceTrack(){
 const prev=Number($('mol-track').value);
 const visible=m.atoms.map((a,i)=>i).filter(isVisibleAtom);
 $('mol-track').innerHTML=visible.map(i=>`<option value="${i}">${escape(idLabel(i))}</option>`).join('');
 const movable=m.operations[selectedOp].mapping.findIndex((v,i)=>v!==i&&isVisibleAtom(i));
 tracked=visible.includes(prev)?prev:movable>=0?movable:(visible[0]??0);
 $('mol-track').value=String(tracked);
}
function bondList(){
 const visible=m.bonds.map((b,i)=>i).filter(i=>m.bonds[i].every(isVisibleAtom));
 if(!visible.includes(selectedBond))selectedBond=visible[0]??-1;
 $('mol-bond').innerHTML=visible.map(i=>{const [a,b]=m.bonds[i];return `<option value="${i}">${escape(idLabel(a))}—${escape(idLabel(b))}</option>`;}).join('');
 $('mol-bond').disabled=!visible.length;
 if(selectedBond>=0)$('mol-bond').value=String(selectedBond);
 measure();
}
function measure(){
 if(!m)return;
 const bond=m.bonds[selectedBond];
 if(!bond){$('mol-bond-value').textContent='—';return;}
 const p=m.atoms[bond[0]].p,q=m.atoms[bond[1]].p;
 $('mol-bond-value').textContent=Math.hypot(...p.map((x,i)=>x-q[i])).toFixed(3)+' Å'+(m.bondKinds?.[selectedBond]==='haptic'?' · η⁵ 配位距离':'');
}
// 键角/二面角交由共享内核处理：退化构型返回 null（显示「—」），不再产生 NaN 或假的 0°。
function ang(a,b,c){
 const value=window.MolecularGeometry.bondAngle(a,b,c);
 return Number.isFinite(value)?value:null;
}
function dihedral(p0,p1,p2,p3){
 const value=window.MolecularGeometry.dihedralAngle(p0,p1,p2,p3);
 return Number.isFinite(value)?value:null;
}
function updateAngleTorsionOptions(){
 for(const [id,choices] of [['mol-angle',angleChoices],['mol-torsion',torsionChoices]]){
  const el=$(id),current=el.value;
  const visible=choices.filter(t=>t.every(isVisibleAtom));
  el.innerHTML=visible.map(t=>`<option value="${escape(JSON.stringify(t))}">${t.map(idLabel).join('—')}</option>`).join('');
  if(visible.some(t=>JSON.stringify(t)===current))el.value=current;
  el.disabled=!visible.length;
 }
 metrics();
}
function metrics(){
 const pair=JSON.parse($('mol-angle').value||'null');
 $('mol-angle-value').textContent=pair?(window.MolecularGeometry.formatAngle(ang(...pair.map(i=>m.atoms[i].p)))):'—';
 const quad=JSON.parse($('mol-torsion').value||'null');
 $('mol-torsion-value').textContent=quad?(window.MolecularGeometry.formatAngle(dihedral(...quad.map(i=>m.atoms[i].p)))):'—';
}
function geometry(){
 selectedBond=0;
 bondList();
 const nbr=m.atoms.map(()=>[]);
 m.bonds.forEach(([a,b])=>{nbr[a].push(b);nbr[b].push(a)});
 const angles=[];
 for(let c=0;c<nbr.length;c++)for(let k=0;k<nbr[c].length;k++)for(let j=k+1;j<nbr[c].length;j++){
  angles.push([nbr[c][k],c,nbr[c][j]]);
 }
 angleChoices=angles;
 const torsions=[];
 for(const [i,j] of m.bonds){
  const left=nbr[i].filter(k=>k!==j),right=nbr[j].filter(k=>k!==i);
  if(!left.length||!right.length)continue;
  const priority=arr=>arr.sort((a,b)=>(m.atoms[a].el==='H')-(m.atoms[b].el==='H'));
  torsions.push([priority(left)[0],i,j,priority(right)[0]]);
 }
 torsionChoices=torsions;
 $('mol-atom-count').textContent=m.atoms.length+' 原子 · '+m.bonds.length+' 键'+(m.stereocenters?.length?' · '+m.stereocenters.length+' 个立体中心'+(m.unspecifiedStereoCount?`（${m.unspecifiedStereoCount} 个未指定）`:''):'');
 updateAngleTorsionOptions();measure();
}
function opDetails(){
 const o=m.operations[selectedOp];
 $('mol-operator-name').textContent=String.raw`\(${texOperation(o.symbol)}\)`;
 math($('mol-operator-name'));
 const identity=o.Q.every((row,i)=>row.every((x,j)=>Math.abs(x-(i===j?1:0))<1e-7));
 $('mol-play-op').hidden=false;$('mol-play-op').disabled=identity;
 $('mol-play-op').title=identity?'恒等操作':'播放 / 暂停';
 $('mol-operator-matrix').innerHTML=String.raw`\[Q = `+matTeX(o.Q)+String.raw`\]`;
 math($('mol-operator-matrix'));
 const target=o.mapping[tracked];
 const count=o.mapping.filter((v,i)=>v!==i).length;
 $('mol-permutation').innerHTML=`<strong>${escape(idLabel(tracked))} → ${escape(idLabel(target))}</strong>`+
   `<small>${count} 个核位置置换 · det Q = ${o.det>0?'+1':'−1'}</small>`;
 render();
}
function renderRepresentation(){
 const box=$('mol-repr'),a=m?.representationAudit;
 if(!box)return;
 if(!a?.finite||!Number.isFinite(a.vibrationalDimensions)){box.hidden=true;box.innerHTML='';return;}
 box.hidden=false;
 const modes=a.linear?'3N−5':'3N−6';
 box.innerHTML=
  `<span><b>${a.vibrationalDimensions}</b>${modes} 振动</span>`+
  `<span><b>${a.totallySymmetricModes??'—'}</b>全对称模式</span>`+
  `<span><b>${a.irInvariantCouplings??'—'} / ${a.ramanInvariantCouplings??'—'}</b>IR / Raman</span>`;
}
function el(name,attr,body=''){
 const props=Object.entries(attr||{}).map(([k,v])=>`${k}="${escape(v)}"`).join(' ');
 return `<${name}${props?' '+props:''}>${body}</${name}>`;
}
function render(){
 if(!m)return;
 const a=m.atoms,b=m.bonds;
 const size=Math.max(.1,...a.map(t=>Math.hypot(...t.p.map((v,k)=>v-viewCenter[k]))));
 const scale=Math.min(205,240/(size+(displayStyle==='spacefill'?1.85:0)))*zoom;
 const projected=a.map(t=>project(t.p,scale));
 window.__molProjection={project:p=>project(p,scale),scale,radius:a.length>35?7.4:a.length>18?9.2:Math.min(25,Math.max(12,scale*.12))};
 const r=a.length>35?7.4:a.length>18?9.2:Math.min(25,Math.max(12,scale*.12));
 let svg='<defs>'+[...new Set(a.map(t=>t.el))].map(elm=>{const base=colors[elm]||'#aab4bc';return `<radialGradient id="mol-shade-${elm}" cx="31%" cy="24%" r="80%"><stop offset="0%" stop-color="${tint(base,.65)}"/><stop offset="34%" stop-color="${tint(base,.2)}"/><stop offset="75%" stop-color="${base}"/><stop offset="100%" stop-color="${darken(base,.45)}"/></radialGradient>`;}).join('')+'</defs>';
 const zaxis=project([viewCenter[0],viewCenter[1],viewCenter[2]+size*1.18],scale),z0=project([viewCenter[0],viewCenter[1],viewCenter[2]-size*1.18],scale);
 
 
 if(m.geometryStatus!=='computed-conformer'&&m.order!==1&&Math.hypot(zaxis.x-z0.x,zaxis.y-z0.y)>28){
  svg+=el('line',{x1:z0.x,y1:z0.y,x2:zaxis.x,y2:zaxis.y,class:'mol-axis'});
  svg+=el('text',{x:zaxis.x+5,y:zaxis.y-5,fill:'var(--muted)', 'font-size':14},'z');
 }
 const objects=[];
 if(displayStyle==='ball-stick')b.forEach(([i,j],index)=>{
  if(!showHydrogen&&(a[i].el==='H'||a[j].el==='H'))return;
  const p=projected[i],q=projected[j],weight=(p.z+q.z)/2;
  const order=m.bondOrders?.[index]??1;
  const haptic=m.bondKinds?.[index]==='haptic';
  const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1;
  const ux=-dy/len,uy=dx/len;
  const multi=haptic?[0]:order>=2.7?[-3.2,0,3.2]:order>=1.8?[-2.2,2.2]:[0];
  const ca=colors[a[i].el]||'#93a5b6',cb=colors[a[j].el]||'#93a5b6';
  const widths=haptic?Math.max(1.2,r*.27):Math.max(2.4,multi.length>1?r*.38:r*.82);
  
  
  let h=multi.map(off=>{
   const x1=p.x+off*ux,y1=p.y+off*uy,x2=q.x+off*ux,y2=q.y+off*uy;
   const mx=(x1+x2)/2,my=(y1+y2)/2;
   const common={'data-bond-id':index,'stroke-width':widths+(bondFocused&&index===selectedBond?.7:0),
     'stroke-linecap':'round','stroke-opacity':bondFocused&&index===selectedBond?1:.9,
     ...(haptic?{'stroke-dasharray':'3 5'}:{})};
   return el('line',{...common,x1,y1,x2:mx,y2:my,stroke:ca})+
          el('line',{...common,x1:mx,y1:my,x2,y2,stroke:cb});
  }).join('');
  if(order>1.05&&order<1.8&&!haptic)h+=el('line',{x1:p.x+3*ux,y1:p.y+3*uy,x2:q.x+3*ux,y2:q.y+3*uy,stroke:'#b8c7d3','stroke-opacity':'.65','stroke-width':1.6,'stroke-dasharray':'4 4'});
  objects.push({z:weight,html:h});
 });
 const op=m.operations[selectedOp],target=op.mapping[tracked];
 a.forEach((t,i)=>{
  if(!showHydrogen&&t.el==='H')return;
  const p=projected[i],rad=displayStyle==='spacefill'?scale*(VDW[t.el]||1.65)*.76:r*(t.el==='H'?.72:1.12);
  let h=el('circle',{'data-atom-id':i,cx:p.x,cy:p.y,r:rad,fill:`url(#mol-shade-${t.el})`,stroke:i===tracked?'#f5c579':'#0b1722','stroke-opacity':i===tracked?'1':'.2','stroke-width':i===tracked?2.5:.75});
  if(showLabels && (a.length<=30||t.el!=='H')){
   h+=el('text',{x:p.x+rad*.75,y:p.y-rad*.5,'font-size':10,'font-weight':700,fill:'var(--text)', 'paint-order':'stroke',stroke:'var(--surface-1)', 'stroke-width':3},`${i+1}`);
  }
  objects.push({z:p.z,html:h});
 });
 
 svg+='<g id="mol-static-molecule">'+objects.sort((a,b)=>a.z-b.z).map(x=>x.html).join('')+'</g>';
 
 for(let i=0;i<a.length;i++){
  if(!isVisibleAtom(i))continue;
  const p=projected[i],rad=Math.max(12,displayStyle==='spacefill'?scale*(VDW[a[i].el]||1.65)*.76:r*(a[i].el==='H'?.83:1.22));
  svg+=el('circle',{'data-atom-id':i,cx:p.x,cy:p.y,r:rad,fill:'transparent','pointer-events':'all',class:'mol-hit-atom'});
 }
 $('mol-stage').innerHTML=svg;
 const state={molecule:m,selection:{tracked,target,bond:selectedBond,bondFocused,style:displayStyle,hydrogen:showHydrogen,labels:showLabels,op:selectedOp}};
 window.__molLatest=state;window.dispatchEvent(new CustomEvent('ms:mol-state',{detail:state}));
}
function pickOp(i,autoPlay=true){
 if(!m||!m.operations[i])return;
 selectedOp=i;
 opList();
 
 const move=m.operations[i].mapping.findIndex((v,k)=>v!==k&&isVisibleAtom(k));
 tracked=move<0?(m.atoms.findIndex((a,k)=>isVisibleAtom(k))):move;
 if(tracked<0)tracked=0;
 $('mol-track').value=String(tracked);
 opDetails();
 const action=m.operations[i];
 if(autoPlay&&action.Q.some((row,k)=>row.some((v,j)=>Math.abs(v-(k===j?1:0))>1e-7)))window.dispatchEvent(new CustomEvent('ms:mol-play',{detail:{Q:action.Q,det:action.det}}));
}
function showMol(id,updateHash=true){
 const found=molecules.find(x=>x.id===id);
 if(!found)return;
 window.dispatchEvent(new Event('ms:mol-interrupt'));
 stopInertia();
 m=found;selectedOp=0;selectedBond=0;bondFocused=false;resetView();
 $('mol-content').hidden=false;
 $('mol-content').classList.toggle('mol-trivial',m.order===1);
 $('mol-title').textContent=m.name;
 $('mol-subtitle').textContent=m.formula;
 $('mol-group-badge').innerHTML=String.raw`\(${texGroup(m.group)}\)`;
 $('mol-structure-label').textContent='三维分子结构';
 $('mol-atom-count').textContent=m.atoms.length+' 原子 · '+m.bonds.length+' 键'+(m.stereocenters?.length?' · '+m.stereocenters.length+' 个立体中心':'');
 renderRepresentation();

 molList();
 
 const chosen=$('mol-list').querySelector('button.active');
 if(chosen){
  const list=$('mol-list'),ly=list.getBoundingClientRect(),cy=chosen.getBoundingClientRect();
  if(cy.top<ly.top||cy.bottom>ly.bottom){
   list.scrollTop+=cy.top-ly.top-4;
  }
 }
 choiceTrack();geometry();pickOp(0,false);math($('mol-group-badge'));
 if(updateHash)history.replaceState(null,'','#'+m.id);
}
$('mol-list').addEventListener('click',e=>{const b=e.target.closest('[data-mol]');if(b){showMol(b.dataset.mol);if(window.matchMedia('(max-width:760px)').matches)setIndexOpen(false);}});
$('mol-index-toggle').addEventListener('click',()=>setIndexOpen(!$('mol-index-body').classList.contains('open')));
function setIndexOpen(open){
 const body=$('mol-index-body'),button=$('mol-index-toggle');
 body.classList.toggle('open',open);
 button.setAttribute('aria-expanded',String(open));
 button.textContent=open?'收起':'列表';
}
$('mol-search').addEventListener('input',molList);
$('mol-category').addEventListener('change',molList);
$('mol-group-grid').addEventListener('click',e=>{
 const b=e.target.closest('[data-mol-group]');if(!b)return;
 groupFilter=b.dataset.molGroup===groupFilter?'':b.dataset.molGroup;
 for(const item of $('mol-group-grid').querySelectorAll('button')){
  const selected=item.dataset.molGroup===groupFilter;
  item.classList.toggle('active',selected);item.setAttribute('aria-pressed',String(selected));
 }
 molList();
});
$('mol-play-op').addEventListener('click',()=>{
 const o=m?.operations[selectedOp];if(!o||$('mol-play-op').disabled)return;
 if(window.__molPlayback?.available)window.dispatchEvent(new CustomEvent('ms:mol-control',{detail:{action:'toggle'}}));
 else window.dispatchEvent(new CustomEvent('ms:mol-play',{detail:{Q:o.Q,det:o.det}}));
});
$('mol-operations').addEventListener('click',e=>{const b=e.target.closest('[data-op]');if(b)pickOp(Number(b.dataset.op))});
$('mol-bond').addEventListener('change',e=>{selectedBond=Number(e.target.value);bondFocused=true;measure();render()});
$('mol-track').addEventListener('change',e=>{tracked=Number(e.target.value);opDetails()});
$('mol-display-mode').addEventListener('click',()=>{
 displayStyle=displayStyle==='ball-stick'?'spacefill':'ball-stick';
 const button=$('mol-display-mode');button.textContent=displayStyle==='ball-stick'?'空间填充':'球棒模型';
 button.setAttribute('aria-pressed',String(displayStyle==='spacefill'));
 window.dispatchEvent(new CustomEvent('ms:mol-interrupt'));render();
});
$('mol-show-labels').addEventListener('change',e=>{showLabels=e.target.checked;render()});
$('mol-show-hydrogen').addEventListener('change',e=>{
 showHydrogen=e.target.checked;bondList();updateAngleTorsionOptions();choiceTrack();pickOp(selectedOp,false);
});
$('mol-angle').addEventListener('change',metrics);
$('mol-torsion').addEventListener('change',metrics);
$('mol-reset-view').addEventListener('click',()=>{stopInertia();resetView();render();window.dispatchEvent(new CustomEvent('ms:mol-view',{detail:{reset:true}}))});
$('mol-zoom-in').addEventListener('click',()=>{zoom=Math.min(2.8,zoom*1.25);render();window.dispatchEvent(new CustomEvent('ms:mol-view',{detail:{zoom:1/1.25}}))});
$('mol-zoom-out').addEventListener('click',()=>{zoom=Math.max(.6,zoom/1.25);render();window.dispatchEvent(new CustomEvent('ms:mol-view',{detail:{zoom:1.25}}))});
const svg=$('mol-stage');let skipNextClick=false,lastPointerTarget=null;


let pendingRender=0,inertiaFrame=0,velocityX=0,velocityY=0,lastGestureTime=0;
function scheduleRender(){
 if(pendingRender)return;
 pendingRender=requestAnimationFrame(()=>{pendingRender=0;if(m)render();});
}
function stopInertia(){if(inertiaFrame)cancelAnimationFrame(inertiaFrame);inertiaFrame=0;velocityX=velocityY=0;}
function applyDragRotation(dx,dy){
 const bounds=svg.getBoundingClientRect();
 const rate=4.55/Math.max(220,Math.min(bounds.width,bounds.height));
 const yaw=axisQ([0,0,1],dx*rate),pitch=axisQ([1,0,0],dy*rate);
 orientation=unitQ(mulQ(pitch,mulQ(yaw,orientation)));
}
function settleRotation(){
 if(inertiaFrame||Math.hypot(velocityX,velocityY)<.22)return;
 let previous=performance.now(),remaining=0;
 function step(now){
  const dt=Math.min(34,Math.max(1,now-previous));previous=now;
  const dx=velocityX*dt,dy=velocityY*dt;
  applyDragRotation(dx,dy);scheduleRender();
  const damping=Math.exp(-dt/88);
  velocityX*=damping;velocityY*=damping;remaining++;
  if(Math.hypot(velocityX,velocityY)>.035&&remaining<28)inertiaFrame=requestAnimationFrame(step);
  else {inertiaFrame=0;velocityX=velocityY=0;}
 }
 inertiaFrame=requestAnimationFrame(step);
}
window.addEventListener('ms:mol-play',stopInertia);

const pointers=new Map();const pointerOrigins=new Map();let gestureMoved=false;
function sceneDelta(dx,dy){const box=svg.getBoundingClientRect();return [dx*740/Math.max(1,box.width),dy*530/Math.max(1,box.height)];}
svg.addEventListener('click',e=>{
 if(!m)return;
 if(skipNextClick){skipNextClick=false;lastPointerTarget=null;return;}
 const atom=e.target.closest('[data-atom-id]'),bond=e.target.closest('[data-bond-id]');
 const atomId=atom?.dataset.atomId??lastPointerTarget?.atom;
 const bondId=bond?.dataset.bondId??lastPointerTarget?.bond;
 lastPointerTarget=null;
 if(atomId!==undefined){tracked=Number(atomId);$('mol-track').value=String(tracked);opDetails();return;}
 if(bondId!==undefined){selectedBond=Number(bondId);bondFocused=true;$('mol-bond').value=String(selectedBond);measure();render();}
});
svg.addEventListener('wheel',e=>{if(!m)return;e.preventDefault();window.dispatchEvent(new CustomEvent('ms:mol-interrupt'));zoom=Math.max(.4,Math.min(9,zoom*Math.exp(-e.deltaY*.0015)));render()},{passive:false});
function pointerPoint(e){return {x:e.clientX,y:e.clientY,button:e.button};}
svg.addEventListener('pointerdown',e=>{
 if(!m)return;
 if(e.button!==0&&e.button!==2)return;
 if(!pointers.size){stopInertia();gestureMoved=false;skipNextClick=false;lastGestureTime=performance.now();
  lastPointerTarget={atom:e.target.closest('[data-atom-id]')?.dataset.atomId,bond:e.target.closest('[data-bond-id]')?.dataset.bondId};}
 pointers.set(e.pointerId,pointerPoint(e));pointerOrigins.set(e.pointerId,pointerPoint(e));

 window.dispatchEvent(new CustomEvent('ms:mol-interrupt'));
 if(svg.setPointerCapture)try{svg.setPointerCapture(e.pointerId)}catch(_){}
 svg.classList.add('dragging');
});
window.addEventListener('pointermove',e=>{
 if(!m||!pointers.has(e.pointerId))return;
 e.preventDefault();
 const old=pointers.get(e.pointerId);pointers.set(e.pointerId,pointerPoint(e));
 const origin=pointerOrigins.get(e.pointerId);
 if(origin&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>5)gestureMoved=true;
 if(pointers.size>=2){velocityX=velocityY=0;
  const others=[...pointers.entries()].filter(([id])=>id!==e.pointerId);
  const other=others[0]?.[1];if(!other)return;
  const dx=e.clientX-old.x,dy=e.clientY-old.y;
  const prev=Math.hypot(old.x-other.x,old.y-other.y),next=Math.hypot(e.clientX-other.x,e.clientY-other.y);
  const [sx,sy]=sceneDelta(dx/2,dy/2);panX+=sx;panY+=sy;
  if(prev>8)zoom=Math.max(.35,Math.min(8,zoom*next/prev));
  gestureMoved=true;scheduleRender();return;
 }
 const dx=e.clientX-old.x,dy=e.clientY-old.y;
 if(Math.hypot(dx,dy)<.05)return;
 if(e.shiftKey||old.button===2){const [sx,sy]=sceneDelta(dx,dy);panX+=sx;panY+=sy;}
 else {
  applyDragRotation(dx,dy);
  
  const now=performance.now(),dt=Math.max(8,now-lastGestureTime);
  const instantX=Math.max(-1.4,Math.min(1.4,dx/dt));
  const instantY=Math.max(-1.4,Math.min(1.4,dy/dt));
  velocityX=.40*velocityX+.60*instantX;
  velocityY=.40*velocityY+.60*instantY;
  lastGestureTime=now;
 }
 scheduleRender();
});
function finishPointer(e){
 if(!pointers.has(e.pointerId))return;
 const prior=pointers.size;
 pointers.delete(e.pointerId);pointerOrigins.delete(e.pointerId);
 if(gestureMoved)skipNextClick=true;
 if(!pointers.size){
  svg.classList.remove('dragging');
  if(prior===1&&gestureMoved&&e.type==='pointerup')settleRotation();
  else stopInertia();
 }
}
for(const name of ['pointerup','pointercancel'])window.addEventListener(name,finishPointer);
window.addEventListener('blur',()=>{pointers.clear();pointerOrigins.clear();stopInertia();svg.classList.remove('dragging')});
svg.addEventListener('dblclick',e=>{e.preventDefault();if(!m)return;stopInertia();resetView();render()});
svg.addEventListener('contextmenu',e=>e.preventDefault());
svg.addEventListener('keydown',e=>{
 const delta={ArrowRight:[28,0],ArrowLeft:[-28,0],ArrowUp:[0,-28],ArrowDown:[0,28]}[e.key];
 if(!delta)return;turn(...delta,530);render();e.preventDefault();
});
window.addEventListener('ms:mol-pick',e=>{
 if(!m)return;const {atom,bond}=e.detail||{};
 if(Number.isInteger(atom)&&isVisibleAtom(atom)){tracked=atom;$('mol-track').value=String(tracked);opDetails();}
 else if(Number.isInteger(bond)&&m.bonds[bond]?.every(isVisibleAtom)){selectedBond=bond;bondFocused=true;$('mol-bond').value=String(bond);measure();render();}
});
window.addEventListener('hashchange',()=>{
 const id=decodeURIComponent(location.hash.slice(1));if(molecules.some(x=>x.id===id))showMol(id,false);
});


let resolveMoleculeReady,rejectMoleculeReady;
const moleculeReady=new Promise((resolve,reject)=>{resolveMoleculeReady=resolve;rejectMoleculeReady=reject;});
moleculeReady.catch(()=>{});
function readyIfComplete(){if(m&&typeof window.__molNoGpu==='boolean')resolveMoleculeReady(window.MaterialsLabMolecules);}
window.addEventListener('ms:mol-renderer-ready',readyIfComplete);
window.MaterialsLabMolecules={
 ready:moleculeReady,
 getState:()=>m?{molecule:m.id,op:selectedOp,tracked,bond:selectedBond,bondFocused,
  style:displayStyle,hydrogen:showHydrogen,labels:showLabels,
  angle:$('mol-angle').value,torsion:$('mol-torsion').value,
  ui:window.MaterialsLabMolecularUI?.getState(),
  playback:window.__molPlayback?{...window.__molPlayback}:null,
  camera:window.Mol3D?.getState(),svg:{orientation:[...orientation],zoom,panX,panY}}:null,
 async setState(state){
  await moleculeReady;
  if(!state||!molecules.some(x=>x.id===state.molecule))return false;
  showMol(state.molecule);
  showHydrogen=state.hydrogen!==false;showLabels=state.labels===true;
  displayStyle=state.style==='spacefill'?'spacefill':'ball-stick';
  $('mol-show-hydrogen').checked=showHydrogen;$('mol-show-labels').checked=showLabels;
  $('mol-display-mode').textContent=displayStyle==='spacefill'?'球棒模型':'空间填充';
  $('mol-display-mode').setAttribute('aria-pressed',String(displayStyle==='spacefill'));
  bondFocused=!!state.bondFocused;
  choiceTrack();geometry();pickOp(Number.isInteger(state.op)&&m.operations[state.op]?state.op:0,false);
  
  
  const bond=$('mol-bond');
  if(Number.isInteger(state.bond)&&[...bond.options].some(option=>option.value===String(state.bond)))selectedBond=state.bond;
  for(const [id,key]of [['mol-angle','angle'],['mol-torsion','torsion']]){
   const input=$(id);if([...input.options].some(option=>option.value===state[key]))input.value=state[key];
  }
  if(Number.isInteger(state.tracked)&&m.atoms[state.tracked]&&isVisibleAtom(state.tracked))tracked=state.tracked;
  $('mol-track').value=String(tracked);$('mol-bond').value=String(selectedBond);
  const view=state.svg;
  if(view?.orientation?.length===4&&view.orientation.every(Number.isFinite))orientation=unitQ(view.orientation);
  if(Number.isFinite(view?.zoom))zoom=Math.max(.4,Math.min(9,view.zoom));
  if(Number.isFinite(view?.panX))panX=view.panX;if(Number.isFinite(view?.panY))panY=view.panY;
  measure();metrics();opDetails();
  if(state.camera)window.Mol3D?.setState(state.camera);
  const playback=state.playback,action=m.operations[selectedOp];
  if(playback)window.dispatchEvent(new CustomEvent('ms:mol-control',{detail:{action:'repeat',value:playback.repeat}}));
  if(playback?.available&&!$('mol-play-op').disabled){
   window.dispatchEvent(new CustomEvent('ms:mol-play',{detail:{Q:action.Q,det:action.det}}));
   window.dispatchEvent(new CustomEvent('ms:mol-control',{detail:{action:'seek',value:playback.progress}}));
   if(playback.playing)window.dispatchEvent(new CustomEvent('ms:mol-control',{detail:{action:'toggle'}}));
  }
  if(state.ui)window.MaterialsLabMolecularUI?.setState(state.ui);
  return true;
 }
};
(async()=>{
 try{
  const response=await fetch('../data/molecules.json',{cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();molecules=data.molecules;
  for(const category of [...new Set(molecules.map(x=>x.category||'基础对称模型'))]){
   const opt=document.createElement('option');opt.value=category;opt.textContent=category;$('mol-category').appendChild(opt);
  }
  if(!Array.isArray(molecules)||molecules.length<20)throw Error('分子数据缺失');
  const groups=[...new Set(molecules.map(x=>x.group))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  $('mol-group-grid').innerHTML=groups.map(g=>`<button type="button" data-mol-group="${escape(g)}" aria-pressed="false">${groupMarkup(g)}</button>`).join('');
  const hash=decodeURIComponent(location.hash.slice(1));showMol(molecules.some(x=>x.id===hash)?hash:'h2o');readyIfComplete();
 }catch(e){$('mol-error').textContent='分子模型未能加载：'+e.message;rejectMoleculeReady(e);}
})();
})();
