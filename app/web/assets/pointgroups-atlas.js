
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tex=s=>`\\(${String(s)}\\)`;


const entryTeX={
 '0':'0','1':'1','-1':'-1','I':'i','-I':'-i',
 '1/2':String.raw`\frac{1}{2}`,'-1/2':String.raw`-\frac{1}{2}`,
 '1/4':String.raw`\frac{1}{4}`,'3/4':String.raw`\frac{3}{4}`,
 'sqrt(3)/2':String.raw`\frac{\sqrt{3}}{2}`,
 '-sqrt(3)/2':String.raw`-\frac{\sqrt{3}}{2}`,
 'sqrt(3)/4':String.raw`\frac{\sqrt{3}}{4}`,
 '-sqrt(3)/4':String.raw`-\frac{\sqrt{3}}{4}`,
 '1/2 + sqrt(3)*I/2':String.raw`\frac{1}{2}+\frac{\sqrt{3}}{2}i`,
 '1/2 - sqrt(3)*I/2':String.raw`\frac{1}{2}-\frac{\sqrt{3}}{2}i`,
 '-1/2 + sqrt(3)*I/2':String.raw`-\frac{1}{2}+\frac{\sqrt{3}}{2}i`,
 '-1/2 - sqrt(3)*I/2':String.raw`-\frac{1}{2}-\frac{\sqrt{3}}{2}i`,
 '(1 - sqrt(3)*I)**2/4':String.raw`-\frac{1}{2}-\frac{\sqrt{3}}{2}i`
};
const matrix=m=>`\\begin{bmatrix}${m.map(r=>r.map(x=>entryTeX[x]??x).join('&')).join('\\\\')}\\end{bmatrix}`;
const order=['C1','Ci','C2','Cs','C2h','D2','C2v','D2h','C4','S4','C4h','D4','C4v','D2d','D4h','C3','C3i','D3','C3v','D3d','C6','C3h','C6h','D6','C6v','D3h','D6h','T','Th','O','Td','Oh'];

const systems={
 三斜:['C1','Ci'],
 单斜:['C2','Cs','C2h'],
 正交:['D2','C2v','D2h'],
 四方:['C4','S4','C4h','D4','C4v','D2d','D4h'],
 三方:['C3','C3i','D3','C3v','D3d'],
 六方:['C6','C3h','C6h','D6','C6v','D3h','D6h'],
 立方:['T','Th','O','Td','Oh']
};
const systemOf=id=>Object.keys(systems).find(name=>systems[name].includes(id))||'全部';
let all=null,selected='C4v',molecular=[],system='全部',symmetryGraphics=null;
const real=z=>z[0];
const complex=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
const latexRep=(s)=>tex(s);
const plainHM=s=>esc(s).replace(/\\bar\s*([1346])/g,'<span class="pg-overbar">$1</span>');
function plainIrrep(s){
 return s.replace(/\\chi/g,'χ').replace(/_\{([^}]+)\}/g,(_,v)=>'('+v+')')
         .replace(/_([0-9])/g,(_,v)=>String.fromCharCode(8320+Number(v)))
         .replace(/\\/g,'');
}


let typesetQueue=Promise.resolve();
function math(root){
 if(!root || !window.MathJax?.typesetPromise)return typesetQueue;
 typesetQueue=typesetQueue.then(()=>window.MathJax.startup?.promise).then(()=>{
   if(!root.isConnected)return;
   window.MathJax.typesetClear?.([root]);
   return window.MathJax.typesetPromise([root]);
 }).catch(err=>{console.warn('MathJax typeset failed:',err);});
 return typesetQueue;
}


function syncTableScroll(){
 const table=$('pg-character-table');
 const scroll=table?.closest('.pg-table-scroll');
 if(!scroll)return;
 const frame=scroll.closest('.pg-table-frame');
 const hint=$('pg-scroll-hint');
 const overflow=scroll.scrollWidth>scroll.clientWidth+2;
 frame?.classList.toggle('is-scrollable',overflow);
 frame?.classList.toggle('at-end',scroll.scrollLeft+scroll.clientWidth>=scroll.scrollWidth-2);
 if(hint)hint.hidden=!overflow;
}
function get(){return all?.[selected]}
function setSystem(name){
 if(name!=='全部'&&!systems[name])return;
 system=name;
 $('pg-system').value=name;
 if(all)groupList();
}
function groupList(){
 const q=$('pg-search').value.trim().toLowerCase();
 const visible=order.filter(id=>(!q&&(system==='全部'||systems[system].includes(id)))||
   (q&&[id,all[id].hm.replaceAll('\\bar','-').replaceAll('{','').replaceAll('}',''),all[id].hm].some(s=>s.toLowerCase().includes(q))));
 const html=visible.map(id=>`<button type="button" data-group="${id}" class="${id===selected?'active':''}" aria-pressed="${id===selected}" title="${esc(all[id].hm)}">${id}<small>${plainHM(all[id].hm)}</small></button>`).join('');
 $('pg-group-list').innerHTML=html||'<span>无匹配点群</span>';
 const count=$('pg-index-count');
 if(count)count.textContent=(q?'检索结果 ':(system==='全部'?'全部 ':system+'晶系 '))+visible.length+' / 32';
}
function label(ir){return latexRep(ir.name)}
let inspectedCharacter=null;
function closeCharacter(restoreFocus=false){
 $('pg-character-inspector').hidden=true;
 if(restoreFocus&&inspectedCharacter?.isConnected)inspectedCharacter.focus();
 document.querySelector('.pg-character-cell.selected')?.classList.remove('selected');
 inspectedCharacter=null;
}
function inspectCharacter(cell){
 const g=get(),ci=Number(cell.dataset.class),ir=g.irreps.find(item=>item.key===cell.dataset.irrep);
 if(!ir||!g.classes[ci])return;
 closePopovers();inspectedCharacter=cell;cell.classList.add('selected');
 const element=g.elements[g.classes[ci].representative],D=element.irreps[ir.key];
 $('pg-element').value=String(element.index);$('pg-representation').value='ir:'+ir.key;updateMatrix();
 $('pg-character-caption').textContent=plainIrrep(ir.name)+' · '+element.word;
 $('pg-character-matrix').innerHTML=`\\[D(g)=${matrix(D)}\\]\\[\\chi(g)=\\mathrm{tr}\\,D(g)=${ir.charactersTeX[ci]}\\]`;
 $('pg-character-inspector').hidden=false;
 $('pg-character-inspector').dataset.selection=JSON.stringify({group:selected,irrep:ir.key,element:element.index,classIndex:ci,matrix:D,character:ir.characters[ci]});
 math($('pg-character-matrix'));
}
function charTable(g){
 const head=`<thead><tr><th title="不可约表示 / 共轭类">Γ / C</th>${g.classes.map((c,i)=>{
  const e=g.elements[c.representative];return `<th title="${esc(c.indices.map(j=>g.elements[j].word).join(', '))}">${esc(e.word)}<small>${tex(e.operation_type)} · ${c.size}</small></th>`;
 }).join('')}</tr></thead>`;
 $('pg-class-members').innerHTML=g.classes.map((c,i)=>`<div><strong>${i+1}</strong><span>${c.indices.map(j=>esc(g.elements[j].word)).join('，')}</span></div>`).join('');
 const rows=g.irreps.map(ir=>`<tr><td>${label(ir)} <small>(d=${ir.dimension})</small></td>${ir.charactersTeX.map((c,i)=>`<td><button type="button" class="pg-character-cell" data-irrep="${esc(ir.key)}" data-class="${i}" title="${esc(plainIrrep(ir.name))} · ${esc(g.elements[g.classes[i].representative].word)} · D(g)" aria-label="${esc(plainIrrep(ir.name))}，共轭类 ${i+1}，查看矩阵">${tex(c)}</button></td>`).join('')}</tr>`).join('');
 $('pg-character-table').innerHTML=head+`<tbody>${rows}</tbody>`;
 math($('pg-character-table')).then(syncTableScroll);
 syncTableScroll();
}
function decompositions(g){
 const T={polar:['极向量','(x,y,z)'],axial:['轴向量','(R_x,R_y,R_z)'],quadratic:['对称二次基','(x^2,y^2,z^2,2yz,2zx,2xy)']};
 $('pg-decompositions').innerHTML=Object.entries(T).map(([key,[name,basis]])=>{
  const decomp=Object.entries(g.decomposition[key]).map(([ir,n])=>(n===1?'':`${n}`)+ir).join(' \\oplus ');
  return `<div class="pg-decomp"><h4>${name}</h4><p>${tex(decomp||'0')}</p><small>${tex(basis)}</small></div>`;
 }).join('');
 math($('pg-decompositions'));
}
function identityRep(g){return g.irreps.find(ir=>ir.dimension===1&&ir.characters.every(z=>Math.abs(z[0]-1)<1e-9&&Math.abs(z[1])<1e-9))}
function invariantSummary(g){
 const trivial=identityRep(g);
 if(!trivial)return;
 const rank=g.decomposition.quadratic[trivial.name]||0;
 $('pg-invariants').innerHTML=`<p>\\(Q(g)TQ(g)^T=T\\) <span title="独立的对称二阶张量分量数">· <strong>${rank}</strong> 个独立分量</span></p><details class="pg-note"><summary>条件</summary><p>\\(T\\) 为对称二阶性质张量。独立分量数等于平凡表示在 \\(\\operatorname{Sym}^2 Q\\) 中的重数。</p></details>`;
 math($('pg-invariants'));
}
function products(g){
 const options=g.elements.map(e=>`<option value="${e.index}">${e.index+1}. ${esc(e.word)}</option>`).join('');
 $('pg-product-a').innerHTML=options;$('pg-product-b').innerHTML=options;
 let first=null;
 for(let a=1;a<g.order&&!first;a++)for(let b=1;b<g.order;b++){
   if(g.product[a][b]!==g.product[b][a]){first=[a,b];break;}
 }
 const [a,b]=first||[Math.min(1,g.order-1),0];
 $('pg-product-a').selectedIndex=a;$('pg-product-b').selectedIndex=b;
 updateProduct();
}
const compositionHome={yaw:.70,tilt:.49};
let compositionView={...compositionHome},compositionOrder='ab',compositionDrag=null,compositionFrame=0;
const compactComposition=window.matchMedia('(max-width:760px)');
function compositionGeometry(){
 const g=get();if(!g)return null;
 const a=Number($('pg-product-a').value)||0,b=Number($('pg-product-b').value)||0;
 const Q=e=>e.Q.map(row=>row.map(x=>entryToComplex(x)[0]));
 return symmetryGraphics.compositionPlot(Q(g.elements[a]),Q(g.elements[b]),[g.elements[a].word,g.elements[b].word],compositionView);
}
function drawComposition(){
 compositionFrame=0;
 const result=$('pg-product-result'),stage=result.querySelector('.pg-composition-stage'),visual=compositionGeometry();
 if(!stage||!visual)return;
 stage.querySelectorAll('.pg-composition-geometry').forEach((plot,i)=>{plot.innerHTML=visual.panels[i];});
 stage.dataset.camera=JSON.stringify(compositionView);
 stage.dataset.vectors=JSON.stringify({seed:visual.seed,endpoints:visual.endpoints});
}
function queueComposition(){if(!compositionFrame)compositionFrame=requestAnimationFrame(drawComposition);}
function selectComposition(order,focus=false){
 compositionOrder=order==='ba'?'ba':'ab';
 const result=$('pg-product-result');result.dataset.order=compositionOrder;
 result.querySelectorAll('[data-composition-order]').forEach(button=>{
  const active=button.dataset.compositionOrder===compositionOrder;
  button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
  if(active&&focus)button.focus();
 });
 result.querySelectorAll('[data-order-panel]').forEach(panel=>panel.setAttribute('aria-hidden',String(compactComposition.matches&&panel.dataset.orderPanel!==compositionOrder)));
}
function updateProduct(){
 const g=get();if(!g)return;
 const a=Number($('pg-product-a').value)||0,b=Number($('pg-product-b').value)||0;
 const ab=g.product[a][b],ba=g.product[b][a],ei=g.elements;
 const clazz=g.classes.find(c=>c.indices.includes(a));
 const cen=g.elements.filter(e=>g.product[a][e.index]===g.product[e.index][a]);
 const visual=compositionGeometry(),result=$('pg-product-result');
 compositionDrag=null;if(compositionFrame){cancelAnimationFrame(compositionFrame);compositionFrame=0;}
 result.classList.remove('is-rotating');
 result.dataset.composition=JSON.stringify({a,b,ab,ba,gap:visual.gap});
 const keys=(middle,end)=>`<div class="pg-vector-key" aria-label="作用顺序"><span class="vector-0">v</span><i>→</i><span class="vector-1">${middle}</span><i>→</i><span class="vector-2">${end}</span></div>`;
 result.innerHTML=`<div class="pg-composition-tools"><nav class="pg-composition-switch" role="tablist" aria-label="运算顺序"><button type="button" role="tab" data-composition-order="ab" aria-controls="pg-order-ab">gh</button><button type="button" role="tab" data-composition-order="ba" aria-controls="pg-order-ba">hg</button></nav><button type="button" class="pg-icon pg-composition-reset" title="复位视向 · Home" aria-label="复位视向" data-composition-reset>↺</button></div>`+
 `<div class="pg-composition-stage" role="group" aria-live="off" tabindex="0" aria-label="gh 与 hg 的几何比较；拖动或方向键旋转；Home 复位" title="拖动旋转 · Home 复位">`+
 `<figure id="pg-order-ab" data-order-panel="ab" role="tabpanel" aria-label="先 h 后 g"><figcaption>gh = <strong>${esc(ei[ab].word)}</strong></figcaption><div class="pg-composition-geometry">${visual.panels[0]}</div>${keys('hv','ghv')}</figure>`+
 `<figure id="pg-order-ba" data-order-panel="ba" role="tabpanel" aria-label="先 g 后 h"><figcaption>hg = <strong>${esc(ei[ba].word)}</strong></figcaption><div class="pg-composition-geometry">${visual.panels[1]}</div>${keys('gv','hgv')}</figure></div>`+
 `<div class="pg-product-footer"><div class="pg-meta pg-product-meta"><span class="pg-commutator">gh ${ab===ba?'=':'≠'} hg</span><span title="g 的逆元">g⁻¹ <b>${esc(ei[g.inverse[a]].word)}</b></span><span title="g 的阶">ord(g) <b>${g.elementOrders[a]}</b></span></div>`+
 `<details class="pg-product-centralizer"><summary title="中心化子">C<sub>G</sub>(g)</summary><div class="pg-centralizer-content"><p>\\(|G|=|C_G(g)|\\,|[g]|=${cen.length}\\times ${clazz.size}=${g.order}\\)</p><p class="pg-center-members">\\(C_G(g)\\) = { ${cen.map(e=>esc(e.word)).join('，')} }</p></div></details></div>`;
 const stage=result.querySelector('.pg-composition-stage');stage.dataset.camera=JSON.stringify(compositionView);stage.dataset.vectors=JSON.stringify({seed:visual.seed,endpoints:visual.endpoints});
 selectComposition(compositionOrder);math(result);
}
function transitionSelect(g){
 const opts=g.irreps.map(ir=>`<option value="${esc(ir.key)}">${esc(plainIrrep(ir.name))}</option>`).join('');
 $('pg-transition-i').innerHTML=opts;$('pg-transition-f').innerHTML=opts;
 const triv=identityRep(g);if(triv){$('pg-transition-i').value=triv.key;}
 $('pg-transition-f').selectedIndex=Math.min(g.irreps.length-1,1);
 updateTransition();
}
function updateTransition(){
 const g=get();if(!g)return;
 const i=g.irreps.find(ir=>ir.key===$('pg-transition-i').value);
 const f=g.irreps.find(ir=>ir.key===$('pg-transition-f').value);
 const label=$('pg-transition-o').value;
 if(!i||!f)return;
 const chars=operatorCharacters(g,label);
 const n=transitionMultiplicity(g,i,f,chars);
 if(!Number.isInteger(n)||n<0){$('pg-transition-result').textContent='角色重数未通过整数校验';return;}
 $('pg-transition-result').innerHTML=`<p><strong>${n?'允许':'禁止'}</strong> <span title="平凡表示的重数">· m = ${n}</span><span class="pg-transition-pair">${labelIrrep(i)} → ${labelIrrep(f)}</span></p>`+
 `<details class="pg-transition-proof"><summary>χ 内积</summary><div class="pg-transition-formula">\\[m=\\frac{1}{${g.order}}\\sum_C |C|\\,\\overline{\\chi_{${f.name}}(C)}\\,\\chi_O(C)\\,\\chi_{${i.name}}(C)=${n}\\]</div></details>`;
 const key=g.name+'|'+selected+'|'+label;
 const grid=$('pg-transition-grid');
 if(grid.dataset.key!==key){
  grid.dataset.key=key;
  grid.innerHTML='<table class="pg-transition-map"><thead><tr><th title="行：末态；列：初态">f \\ i</th>'+g.irreps.map(ir=>`<th>${esc(plainIrrep(ir.name))}</th>`).join('')+'</tr></thead><tbody>'+g.irreps.map(final=>'<tr><th>'+esc(plainIrrep(final.name))+'</th>'+g.irreps.map(initial=>{
   const value=transitionMultiplicity(g,initial,final,chars);
   return `<td><button type="button" data-initial="${esc(initial.key)}" data-final="${esc(final.key)}" data-multiplicity="${value}" class="${value?'allowed':'forbidden'}" aria-label="${esc(plainIrrep(initial.name))} 到 ${esc(plainIrrep(final.name))}，重数 ${value}">${value||'·'}</button></td>`;
  }).join('')+'</tr>').join('')+'</tbody></table>';
 }
 for(const cell of grid.querySelectorAll('button')){const active=cell.dataset.initial===i.key&&cell.dataset.final===f.key;cell.classList.toggle('selected',active);cell.setAttribute('aria-pressed',String(active));}
 grid.dataset.selected=JSON.stringify({initial:i.key,final:f.key,multiplicity:n,operator:label});
 math($('pg-transition-result'));
}
function labelIrrep(ir){return esc(plainIrrep(ir.name));}
function operatorCharacters(g,label){
 return g.classes.map(c=>{
   const elem=g.elements[c.representative][label==='polar'?'Q':label];
   let z=[0,0];for(let j=0;j<elem.length;j++){
     const v=entryToComplex(elem[j][j]);z[0]+=v[0];z[1]+=v[1];
   }
   return z;
 });
}
function transitionMultiplicity(g,i,f,chars){
 let v=[0,0];
 g.classes.forEach((c,k)=>{
   
   const x=complex(complex([f.characters[k][0],-f.characters[k][1]],chars[k]),i.characters[k]);
   v[0]+=c.size*x[0]/g.order;v[1]+=c.size*x[1]/g.order;
 });
 const n=Math.round(v[0]);
 return Math.abs(v[0]-n)>1e-7||Math.abs(v[1])>1e-7||n<0?NaN:n;
}

const numericScalar={'I':[0,1],'-I':[0,-1]};
function entryToComplex(v){
 if(numericScalar[v])return numericScalar[v];
 if(/^[-+]?(?:\d+|\d+\/\d+)$/.test(v)){
   const parts=v.split('/').map(Number);return [parts.length===2?parts[0]/parts[1]:parts[0],0];
 }
 if(/^[-]?sqrt\(3\)\/(?:2|4)$/.test(v)){const s=v.startsWith('-')?-1:1;return [s*Math.sqrt(3)/Number(v.split('/')[1]),0];}
 
 
 throw Error('Unsupported real trace scalar: '+v);
}
function ops(g){
 const el=$('pg-element'), rep=$('pg-representation');
 el.innerHTML=g.elements.map(e=>`<option value="${e.index}">${e.index+1}. ${esc(e.word)} · ${esc(e.operation_type)}</option>`).join('');
 rep.innerHTML=`<option value="Q">极向量 Q (3维)</option><option value="axial">轴向量 det(Q) Q (3维)</option><option value="quadratic">对称二次基 (6维)</option>${g.irreps.map(ir=>`<option value="ir:${esc(ir.key)}">${esc(plainIrrep(ir.name))} (维数 ${ir.dimension})</option>`).join('')}`;
 el.selectedIndex=Math.min(1,g.elements.length-1);
 updateMatrix();
}
function updateMatrix(){
 const g=get();if(!g)return;
 const elem=g.elements[Number($('pg-element').value)||0];
 const rep=$('pg-representation').value;
 const m=rep.startsWith('ir:')?elem.irreps[rep.slice(3)]:elem[rep];
 if(!m)return;
 const ci=g.classes.findIndex(c=>c.indices.includes(elem.index));
 const dim=m.length;const char=g.irreps.find(ir=>ir.key===rep.slice(3));
 $('pg-matrix-detail').innerHTML=`<div class="pg-meta"><span title="操作类型">${tex(elem.operation_type)}</span><span>det Q <b>${elem.det}</b></span><span title="共轭类编号 / 类大小">C${ci+1} <b>× ${g.classes[ci].size}</b></span><span title="当前表示维数">d <b>${dim}</b></span></div><div class="pg-matrix-formula">\\[${rep==='Q'?`Q(g)=${matrix(m)}`:`D(g)=${matrix(m)}`}\\]</div>${rep!=='Q'?'<details><summary>Q(g)</summary>\\['+`Q(g)=${matrix(elem.Q)}`+'\\]</details>':''}${char?`<p>${tex(`\\chi_{${char.name}}(g)=${char.charactersTeX[ci]}`)}</p>`:''}`;
 math($('pg-matrix-detail'));
}
function tensorSelect(g){
 const opts=g.irreps.map(ir=>`<option value="${esc(ir.key)}">${esc(plainIrrep(ir.name))}</option>`).join('');
 $('pg-tensor-a').innerHTML=opts;$('pg-tensor-b').innerHTML=opts;
 if(g.irreps.length>1){
   const largest=g.irreps.reduce((best,ir,i)=>ir.dimension>g.irreps[best].dimension?i:best,1);
   $('pg-tensor-a').selectedIndex=largest;
   $('pg-tensor-b').selectedIndex=largest;
 }
 updateTensor();
}
function updateTensor(){
 const g=get();if(!g)return;
 const A=g.irreps.find(ir=>ir.key===$('pg-tensor-a').value);const B=g.irreps.find(ir=>ir.key===$('pg-tensor-b').value);
 if(!A||!B)return;
 const terms=[];const N=g.order;
 for(const ir of g.irreps){
  let sum=[0,0];for(let i=0;i<g.classes.length;i++){
   const c=complex(complex(A.characters[i],B.characters[i]),[ir.characters[i][0],-ir.characters[i][1]]);
   sum[0]+=g.classes[i].size*c[0]/N;sum[1]+=g.classes[i].size*c[1]/N;
  }
  const m=Math.round(sum[0]);if(Math.abs(sum[0]-m)>1e-6||Math.abs(sum[1])>1e-6){
   $('pg-tensor-result').textContent='数据校验失败：分解系数不为非负整数';return;
  }
  if(m>0)terms.push((m===1?'':m.toString())+ir.name);
 }
 $('pg-tensor-result').innerHTML=`\\[${A.name}\\otimes ${B.name}=${terms.join(' \\oplus ')||'0'}\\]`;
 math($('pg-tensor-result'));
}
function show(id){
 if(!all?.[id])return;
 selected=id;const g=get();$('pg-result').hidden=false;closeCharacter();
 $('pg-title').innerHTML=`${id} · ${tex(g.hm)}`;
 const inversion=g.elements.some(e=>e.Q.every((row,i)=>row.every((x,j)=>x===(i===j?'-1':'0'))));
 const abelian=g.product.every((row,i)=>row.every((v,j)=>v===g.product[j][i]));
 $('pg-info').textContent=`${inversion?'中心对称':'非中心对称'} · ${abelian?'阿贝尔群':'非阿贝尔群'}`;
 $('pg-stat').innerHTML=`<span title="群阶">|G|<b>${g.order}</b></span><span title="共轭类数">k<b>${g.classes.length}</b></span><span title="中心的阶">|Z|<b>${g.center.length}</b></span>`;
 charTable(g);decompositions(g);invariantSummary(g);products(g);ops(g);tensorSelect(g);transitionSelect(g);
 if(system!=='全部'&&!systems[system].includes(id))setSystem(systemOf(id));
 groupList();math($('pg-title'));
 const examples=molecular.filter(m=>m.group===id);
 $('pg-molecule-examples').hidden=!examples.length;
 $('pg-molecule-examples').innerHTML=examples.length?examples.map(m=>`<a href="../molecules/index.html#${encodeURIComponent(m.id)}">${esc(m.name)}</a>`).join(''):'';
 $('pg-molecule-examples').closest('details').hidden=!examples.length;
 $('pg-status').textContent='';
 if(history.replaceState)history.replaceState(null,'',`#${id}`);
}
async function start(){
 $('pg-status').textContent='';
 try{
  symmetryGraphics=await import('./symmetry-analysis.js');
  const response=await fetch('../data/pointgroups.json',{cache:'no-store'});
  if(!response.ok)throw Error(`HTTP ${response.status}`);
  all=await response.json();if(order.some(id=>!all[id]))throw Error('点群数据不完整');
  try{const m=await fetch('../data/molecules.json');if(m.ok)molecular=(await m.json()).molecules||[];}catch(_){}
  const hash=decodeURIComponent(location.hash.slice(1));if(all[hash])selected=hash;
  setSystem(systemOf(selected));
  show(selected);
 }catch(error){
  $('pg-status').textContent='矩阵数据加载失败：'+error.message;
 }
}

const views={representation:[['characters','χ 特征标'],['basis','物理基'],['elements','D(g) 矩阵']],algebra:[['multiply','gh 群乘'],['products','Γ₁ ⊗ Γ₂']],transitions:[['transitions','选择定则']]};
const remembered={representation:'characters',algebra:'multiply',transitions:'transitions'};
let currentTask='representation',currentView='characters';
function activateView(name){
 if(!views[currentTask].some(([key])=>key===name))return;
 currentView=name;remembered[currentTask]=name;$('pg-view').value=name;closeCharacter();
 const centralizer=$('pg-product-result').querySelector('details');if(centralizer)centralizer.open=false;
 for(const key of Object.values(views).flat().map(([key])=>key))$('pg-panel-'+key).hidden=key!==name;
 const activeTab=document.querySelector('[data-pg-task="'+currentTask+'"]');activeTab.setAttribute('aria-controls','pg-panel-'+name);
 math($('pg-panel-'+name)).then(syncTableScroll);
}
function activateTask(name,focus=false){
 if(!views[name])return;currentTask=name;
 for(const tab of document.querySelectorAll('[data-pg-task]')){const active=tab.dataset.pgTask===name;tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;if(active&&focus)tab.focus();}
 $('pg-view').replaceChildren(...views[name].map(([key,label])=>{const option=document.createElement('option');option.value=key;option.textContent=label;return option;}));
 $('pg-view').hidden=views[name].length<2;activateView(remembered[name]);
}
const pgTabs=document.querySelector('.pg-tabs');
pgTabs?.addEventListener('click',event=>{const tab=event.target.closest('[data-pg-task]');if(tab)activateTask(tab.dataset.pgTask);});
pgTabs?.addEventListener('keydown',event=>{
 if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
 const tabs=[...pgTabs.querySelectorAll('[data-pg-task]')],at=tabs.findIndex(t=>t.getAttribute('aria-selected')==='true');
 const index=event.key==='Home'?0:event.key==='End'?tabs.length-1:(at+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
 activateTask(tabs[index].dataset.pgTask,true);event.preventDefault();
});
$('pg-view').addEventListener('change',event=>activateView(event.target.value));
function closePopovers(){
 closeCharacter();
 const centralizer=$('pg-product-result').querySelector('details');if(centralizer)centralizer.open=false;
 $('pg-index').hidden=true;$('pg-details-drawer').hidden=true;$('pg-index-backdrop').hidden=true;
 $('pg-index-toggle').setAttribute('aria-expanded','false');$('pg-details-toggle').setAttribute('aria-expanded','false');
}
function toggleIndex(open){closePopovers();if(open){$('pg-index').hidden=false;$('pg-index-backdrop').hidden=false;$('pg-index-toggle').setAttribute('aria-expanded','true');$('pg-search').focus();}else $('pg-index-toggle').focus();}
function toggleDetails(open){closePopovers();if(open){$('pg-details-drawer').hidden=false;$('pg-index-backdrop').hidden=false;$('pg-details-toggle').setAttribute('aria-expanded','true');math($('pg-panel-details'));$('pg-details-close').focus();}else $('pg-details-toggle').focus();}
$('pg-index-toggle').addEventListener('click',()=>toggleIndex($('pg-index').hidden));
$('pg-index-close').addEventListener('click',()=>toggleIndex(false));
$('pg-details-toggle').addEventListener('click',()=>toggleDetails($('pg-details-drawer').hidden));
$('pg-details-close').addEventListener('click',()=>toggleDetails(false));
$('pg-index-backdrop').setAttribute('aria-label','关闭浮层');
$('pg-index-backdrop').addEventListener('click',()=>{if(!$('pg-index').hidden)toggleIndex(false);else toggleDetails(false);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(!$('pg-index').hidden)toggleIndex(false);else if(!$('pg-details-drawer').hidden)toggleDetails(false);else if(!$('pg-character-inspector').hidden)closeCharacter(true);else{const details=$('pg-product-result').querySelector('details[open]');if(!details)return;details.open=false;details.querySelector('summary').focus();}event.preventDefault();}});
$('pg-group-list').addEventListener('click',event=>{const btn=event.target.closest('button[data-group]');if(btn){show(btn.dataset.group);toggleIndex(false);}});
$('pg-system').addEventListener('change',event=>setSystem(event.target.value));
$('pg-search').addEventListener('input',()=>all&&groupList());
$('pg-product-a').addEventListener('change',updateProduct);
$('pg-product-b').addEventListener('change',updateProduct);
const productResult=$('pg-product-result');
function endCompositionDrag(event){
 if(!compositionDrag||event.pointerId!==compositionDrag.pointerId)return;
 compositionDrag=null;productResult.classList.remove('is-rotating');
 if(productResult.hasPointerCapture(event.pointerId))productResult.releasePointerCapture(event.pointerId);
 if(compositionFrame){cancelAnimationFrame(compositionFrame);drawComposition();}
}
productResult.addEventListener('pointerdown',event=>{
 const stage=event.target.closest('.pg-composition-stage');
 if(!stage||event.button!==0||compositionDrag)return;
 compositionDrag={pointerId:event.pointerId,x:event.clientX,y:event.clientY,...compositionView};
 productResult.setPointerCapture(event.pointerId);productResult.classList.add('is-rotating');stage.focus({preventScroll:true});event.preventDefault();
});
productResult.addEventListener('pointermove',event=>{
 if(!compositionDrag||event.pointerId!==compositionDrag.pointerId)return;
 compositionView={yaw:compositionDrag.yaw+(event.clientX-compositionDrag.x)*.008,tilt:Math.max(-1.3,Math.min(1.3,compositionDrag.tilt+(event.clientY-compositionDrag.y)*.008))};
 queueComposition();
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])productResult.addEventListener(name,endCompositionDrag);
productResult.addEventListener('click',event=>{
 const tab=event.target.closest('[data-composition-order]');if(tab){selectComposition(tab.dataset.compositionOrder);return;}
 if(event.target.closest('[data-composition-reset]')){compositionView={...compositionHome};drawComposition();return;}
 const summary=event.target.closest('.pg-product-centralizer summary');if(summary&&!summary.parentElement.open)closePopovers();
});
productResult.addEventListener('keydown',event=>{
 const tab=event.target.closest('[data-composition-order]');
 if(tab&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
  selectComposition(event.key==='Home'?'ab':event.key==='End'?'ba':compositionOrder==='ab'?'ba':'ab',true);event.preventDefault();return;
 }
 if(!event.target.matches('.pg-composition-stage')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key))return;
 if(event.key==='Home')compositionView={...compositionHome};
 else if(event.key==='ArrowLeft')compositionView.yaw-=.12;
 else if(event.key==='ArrowRight')compositionView.yaw+=.12;
 else compositionView.tilt=Math.max(-1.3,Math.min(1.3,compositionView.tilt+(event.key==='ArrowUp'?-.12:.12)));
 drawComposition();event.preventDefault();
});
productResult.addEventListener('dblclick',event=>{if(event.target.closest('.pg-composition-stage')){compositionView={...compositionHome};drawComposition();}});
compactComposition.addEventListener('change',()=>selectComposition(compositionOrder));
$('pg-transition-i').addEventListener('change',updateTransition);
$('pg-transition-f').addEventListener('change',updateTransition);
$('pg-transition-o').addEventListener('change',updateTransition);
$('pg-transition-grid').addEventListener('click',event=>{const cell=event.target.closest('[data-initial]');if(cell){$('pg-transition-i').value=cell.dataset.initial;$('pg-transition-f').value=cell.dataset.final;updateTransition();}});
$('pg-character-table').addEventListener('click',event=>{const cell=event.target.closest('[data-irrep]');if(cell)inspectCharacter(cell);});
$('pg-character-close').addEventListener('click',()=>closeCharacter(true));
$('pg-element').addEventListener('change',updateMatrix);
$('pg-representation').addEventListener('change',updateMatrix);
$('pg-tensor-a').addEventListener('change',updateTensor);
$('pg-tensor-b').addEventListener('change',updateTensor);
window.addEventListener('hashchange',()=>{let id=decodeURIComponent(location.hash.slice(1));if(all?.[id])show(id)});
const pgTableScroll=document.querySelector('.pg-table-scroll');
pgTableScroll?.addEventListener('scroll',syncTableScroll,{passive:true});
window.addEventListener('resize',syncTableScroll);
start();
})();
