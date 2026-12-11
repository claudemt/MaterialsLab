
export const apply3=(Q,r)=>Q.map(row=>row.reduce((sum,x,i)=>sum+x*r[i],0));
export const multiply3=(A,B)=>A.map(row=>B[0].map((_,j)=>row.reduce((sum,x,k)=>sum+x*B[k][j],0)));
export const numberLabel=value=>Math.abs(value)<1e-8?'0':Math.abs(value-Math.round(value))<1e-7?String(Math.round(value)):Number(value.toFixed(3)).toString();
export const escapeMarkup=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function permutationCycles(mapping){
 const seen=new Set(),cycles=[];
 for(let i=0;i<mapping.length;i++){
  if(seen.has(i))continue;
  const cycle=[];let current=i;
  while(!seen.has(current)){
   if(!Number.isInteger(current)||current<0||current>=mapping.length)throw Error('Invalid atom permutation');
   seen.add(current);cycle.push(current);current=mapping[current];
  }
  if(current!==i)throw Error('Nonbijective atom permutation');
  cycles.push(cycle);
 }
 return cycles;
}

export function molecularCharacters(molecule,operation){
 const Q=operation.Q,trace=Q[0][0]+Q[1][1]+Q[2][2];
 const fixed=operation.mapping.filter((target,i)=>target===i).length;
 const positions=molecule.atoms.map(atom=>atom.p);
 const center=[0,1,2].map(axis=>positions.reduce((sum,p)=>sum+p[axis],0)/positions.length);
 const vectors=positions.map(p=>p.map((x,i)=>x-center[i]));
 const longest=vectors.reduce((a,b)=>Math.hypot(...b)>Math.hypot(...a)?b:a,[0,0,0]);
 const length=Math.hypot(...longest),axis=length>1e-12?longest.map(x=>x/length):null;
 const linear=!!axis&&vectors.every(v=>{
  const projection=v.reduce((sum,x,i)=>sum+x*axis[i],0);
  return Math.hypot(...v.map((x,i)=>x-projection*axis[i]))<1e-6;
 });
 const axialTrace=operation.det*trace;
 const axisTrace=linear?operation.det*axis.reduce((sum,x,i)=>sum+x*apply3(Q,axis)[i],0):0;
 const rotation=linear?axialTrace-axisTrace:axialTrace;
 
 const rotational=positions.length===1?0:rotation;
 const displacement=fixed*trace,translation=trace,vibration=displacement-translation-rotational;
 return {fixed,total:positions.length,trace,det:operation.det,linear,displacement,translation,rotation:rotational,vibration,cycles:permutationCycles(operation.mapping)};
}

export function characterBars(values){
 const rows=[['3N',values.displacement],['T',values.translation],['R',values.rotation],['vib',values.vibration]];
 const extent=Math.max(1,...rows.map(([,v])=>Math.abs(v))),zero=156,scale=108/extent;
 return `<svg class="sym-character-bars" viewBox="0 0 330 174" role="img" aria-label="位移、平移、转动与振动特征标"><line x1="${zero}" y1="12" x2="${zero}" y2="157" class="sym-zero"/>${rows.map(([label,v],i)=>{
  const y=17+i*36,width=Math.abs(v)*scale,x=v<0?zero-width:zero;
  return `<text x="8" y="${y+17}" class="sym-plot-label">χ<tspan baseline-shift="sub" font-size="12">${label}</tspan></text><rect x="${x}" y="${y}" width="${Math.max(width,1)}" height="25" rx="3" class="sym-bar ${v<0?'negative':'positive'}"/><text x="308" y="${y+18}" text-anchor="end" class="sym-plot-value">${numberLabel(v)}</text>`;
 }).join('')}<text x="${zero}" y="171" text-anchor="middle" class="sym-plot-label">0</text></svg>`;
}

export function permutationPlot(mapping,tracked){
 const n=mapping.length;
 if(n>36)return '';
 const area=276,step=area/n,offset=28;
 const labelStride=n<=16?1:n<=24?2:3;
 const cells=mapping.map((target,i)=>`<rect data-track="${i}" role="button" tabindex="0" aria-label="追踪原子 ${i+1}，映射到 ${target+1}" x="${offset+i*step+1}" y="${offset+target*step+1}" width="${Math.max(1,step-2)}" height="${Math.max(1,step-2)}" rx="${Math.min(3,step/5)}" class="sym-permutation-cell${i===tracked?' selected':''}"><title>${i+1} → ${target+1}</title></rect>`).join('');
 const labels=mapping.map((_,i)=>i%labelStride===0?`<text x="${offset+(i+.5)*step}" y="19" text-anchor="middle">${i+1}</text><text x="19" y="${offset+(i+.5)*step+4}" text-anchor="end">${i+1}</text>`:'').join('');
 const band=`<rect class="sym-permutation-band" x="${offset+tracked*step}" y="${offset}" width="${step}" height="${area}"/><rect class="sym-permutation-band" x="${offset}" y="${offset+mapping[tracked]*step}" width="${area}" height="${step}"/>`;
 return `<svg class="sym-permutation-plot" viewBox="0 0 316 314" role="img" aria-label="原子置换矩阵，列为原子i，行为映射后的原子j"><rect x="${offset}" y="${offset}" width="${area}" height="${area}" class="sym-matrix-field"/>${band}${labels}${cells}</svg>`;
}

export function compositionPlot(A,B,labels=['g','h'],view={yaw:.70,tilt:.49}){
 const AB=multiply3(A,B),BA=multiply3(B,A),candidates=[[.419,.683,1.117],[1,0,0],[0,1,0],[0,0,1]];
 const p=candidates.reduce((best,v)=>{
  const gap=x=>Math.hypot(...apply3(AB,x).map((a,i)=>a-apply3(BA,x)[i]));
  return gap(v)>gap(best)?v:best;
 },candidates[0]);
 const magnitude=Math.hypot(...p),seed=p.map(x=>x/magnitude);
 const left=[seed,apply3(B,seed),apply3(AB,seed)],right=[seed,apply3(A,seed),apply3(BA,seed)];
 const gap=Math.hypot(...left[2].map((x,i)=>x-right[2][i]));
 const yaw=Number.isFinite(view.yaw)?view.yaw:.70,tilt=Number.isFinite(view.tilt)?view.tilt:.49;
 const project=v=>{
  const x=Math.cos(yaw)*v[0]-Math.sin(yaw)*v[1],depth=Math.sin(yaw)*v[0]+Math.cos(yaw)*v[1];
  return [190+155*x,184+155*(Math.sin(tilt)*depth-Math.cos(tilt)*v[2])];
 };
 const panel=(points,description)=>{
  const origin=[190,184],coords=points.map(project),axes=[[1.1,0,0],[0,1.1,0],[0,0,1.1]];
  const cube=[[-.66,-.66,-.66],[.66,-.66,-.66],[-.66,.66,-.66],[.66,.66,-.66],[-.66,-.66,.66],[.66,-.66,.66],[-.66,.66,.66],[.66,.66,.66]];
  const edges=cube.flatMap((v,i)=>[1,2,4].filter(bit=>(i&bit)===0).map(bit=>`<path d="M${project(v)}L${project(cube[i+bit])}" class="sym-cube-edge"/>`)).join('');
  const colors=['#abb8c3','#89d8d3','#ffc679'];
  const vectors=coords.map((q,i)=>{
   if(Math.hypot(q[0]-origin[0],q[1]-origin[1])<4)return `<circle cx="${q[0]}" cy="${q[1]}" r="${6-i}" fill="${colors[i]}"/>`;
   const angle=Math.atan2(q[1]-origin[1],q[0]-origin[0]),head=[q,[q[0]-11*Math.cos(angle-.4),q[1]-11*Math.sin(angle-.4)],[q[0]-11*Math.cos(angle+.4),q[1]-11*Math.sin(angle+.4)]];
   return `<path d="M${origin}L${q}" class="sym-vector vector-${i}"/><polygon points="${head.map(p=>p.join(',')).join(' ')}" fill="${colors[i]}"/>`;
  }).join('');
  const path=`<path d="M${coords[0]}L${coords[1]}L${coords[2]}" class="sym-composition-path"/>`;
  const axisLabels=axes.map((v,i)=>{const q=project(v),x=Math.max(18,Math.min(362,q[0]+(q[0]>origin[0]?9:-9))),y=Math.max(20,Math.min(364,q[1]+(q[1]<origin[1]?-9:18)));return `<path d="M${origin}L${q}" class="sym-axis"/><text x="${x}" y="${y}" text-anchor="middle" class="sym-axis-label">${['x','y','z'][i]}</text>`;}).join('');
  return `<svg class="sym-composition-plot" viewBox="0 0 380 380" role="img" aria-label="${escapeMarkup(description)}">${edges}${axisLabels}${path}${vectors}<circle cx="190" cy="184" r="3" fill="#aebcc7"/></svg>`;
 };
 const panels=[panel(left,`v → (${labels[1]})v → (${labels[0]}${labels[1]})v`),panel(right,`v → (${labels[0]})v → (${labels[1]}${labels[0]})v`)];
 return {gap,panels,seed,endpoints:[left[2],right[2]],svg:`<div class="sym-composition-pair">${panels.join('')}</div>`};
}
