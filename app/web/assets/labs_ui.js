
(function(){
'use strict';
const S = window.LAB_SPEC;
if (!S) return;
const physics = window.MaterialLabPhysics;
const q = id => document.getElementById(id);
const vals = {};
const ns = 'http://www.w3.org/2000/svg';
const COLORS = ['var(--direct,#85cad9)','var(--symmetry,#e1b17f)','var(--reciprocal,#b3aedc)'];
let mode = S.modes && S.modes.length ? S.modes[0].k : '';
let last = null;




const initialPlots=new Map();
let referencePlot=null, probe=null, rotation=[-.58,.38], chartInteraction=null;
const inner=q('lab-chart').closest('.lab-chart-inner');
const plotSignature=r=>JSON.stringify([r.xs,r.ys]);

function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(ns, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}
function textEl(svg, x, y, str, opt = {}) {
  const t = el('text', {x, y, fill:opt.fill || 'var(--text-2)', 'font-size':opt.size || 14,
    'text-anchor':opt.anchor || 'start', 'font-family':opt.mono ? 'var(--font-mono,monospace)' : 'var(--font-ui,sans-serif)'}, svg);
  t.textContent = str;
  return t;
}
function mathLabel(svg, str, opt = {}) {
  const math = window.MSMathSVG;
  if (math) return math.append(svg, str, opt);
  const t = el('text', {x:opt.x || 0, y:opt.y || 0, fill:opt.color || 'var(--text-2)',
    'font-size':opt.size || 14, 'text-anchor':opt.anchor || 'middle'}, svg);
  t.textContent = str;
  return t;
}
function fmtNum(x) { return physics.fnum(x); }
function niceTicks(lo, hi, target) {
  const span = hi - lo;
  if (!(span > 0)) return [lo];
  const raw = span / Math.max(2, target);
  const p10 = Math.pow(10, Math.floor(Math.log10(raw)));
  const r = raw / p10;
  const step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p10;
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step)
    out.push(+v.toPrecision(12));
  return out.length ? out : [lo, hi];
}
function decimals(step) {
  let d = 0, s = Math.abs(step);
  while (d < 6 && Math.abs(s - Math.round(s)) > 1e-9) { s *= 10; d++; }
  return d;
}
function tickLabel(v, step) {
  const av = Math.abs(v), st = Math.abs(step) || 1;
  if (av < st * 1e-3) return '0';                 
  if (av >= 1e4 || av < 1e-3) return v.toExponential(1).replace('e+', 'e');
  const d = decimals(step);
  let s = (+v.toFixed(d)).toString();
  if (s === '-0') s = '0';
  return s;
}


const controls = q('lab-controls');
function paramText(key) {
  const c = S.params.find(x => x.key === key);
  const v = vals[key];
  if (!c) return fmtNum(v);
  if (c.log) {
    const e = Math.floor(Math.log10(v));
    const mant = v / Math.pow(10, e);
    return mant.toFixed(1) + 'e' + e;
  }
  return fmtNum(v);
}
function activeParams() {
  return S.params.filter(c => !c.modes || !mode || c.modes.includes(mode));
}
function readControl(spec, range, output) {
  range.step = spec.log ? 0.002 : spec.step;
  const position = range.valueAsNumber;
  const value = spec.log ? 10 ** position : position;
  vals[spec.key] = Math.max(spec.min, Math.min(spec.max, value));
  output.textContent = paramText(spec.key) + (spec.unit ? ' ' + spec.unit : '');
}

function createControl(spec) {
  const wrap = document.createElement('div');
  wrap.className = 'lab-control';
  const head = document.createElement('div');
  head.className = 'lab-control-head';
  const name = document.createElement('label');
  name.textContent = window.msMathLabel ? window.msMathLabel(spec.name) : spec.name;
  name.htmlFor = 'p-' + spec.key;
  const output = document.createElement('output');
  output.className = 'lab-current';
  output.id = 'v-' + spec.key;
  output.setAttribute('data-no-math', '1');
  head.append(name, output);
  const range = document.createElement('input');
  range.id = 'p-' + spec.key;
  range.type = 'range';
  range.setAttribute('aria-label', spec.name);
  range.min = spec.log ? Math.log10(spec.min) : spec.min;
  range.max = spec.log ? Math.log10(spec.max) : spec.max;
  range.step = spec.log ? 0.002 : spec.step;
  range.addEventListener('input', () => {
    readControl(spec, range, output);
    schedule();
  });
  wrap.append(head, range);
  return {wrap, range, output};
}

const parameterControls = new Map(S.params.map(spec => [spec.key, createControl(spec)]));

function writeControl(spec, value, exact = false) {
  const {range, output} = parameterControls.get(spec.key);
  const bounded = Math.max(spec.min, Math.min(spec.max, value));
  range.step = exact ? 'any' : spec.log ? 0.002 : spec.step;
  range.value = spec.log ? Math.log10(bounded) : bounded;
  if (!exact) return readControl(spec, range, output);
  vals[spec.key] = bounded;
  output.textContent = paramText(spec.key) + (spec.unit ? ' ' + spec.unit : '');
}

for (const spec of S.params) writeControl(spec, spec.value);
const initialValues = {...vals};
let referenceValues = {...initialValues};

function buildControls() {
  controls.replaceChildren(...activeParams().map(spec => parameterControls.get(spec.key).wrap));
}

const tabs = q('lab-tabs');
function selectMode(k) {
  if (mode === k) return;
  mode = k; probe=null;
  Array.from(tabs.children).forEach(c => {
    c.setAttribute('aria-selected', String(c.dataset.mode === k));
    c.tabIndex = c.dataset.mode === k ? 0 : -1;
  });
  buildControls();
  render();
}
function buildTabs() {
  if (!S.modes || S.modes.length < 2) return;
  tabs.hidden = false;
  S.modes.forEach((m, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lab-tab'; b.textContent = m.label;
    b.dataset.mode = m.k;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(m.k === mode));
    b.tabIndex = m.k === mode ? 0 : -1;
    b.addEventListener('click', () => selectMode(m.k));
    b.addEventListener('keydown', ev => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft' && ev.key !== 'Home' && ev.key !== 'End') return;
      ev.preventDefault();
      const n = S.modes.length;
      let j = i;
      if (ev.key === 'ArrowRight') j = (i + 1) % n;
      else if (ev.key === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (ev.key === 'Home') j = 0;
      else j = n - 1;
      const target = S.modes[j];
      selectMode(target.k);
      tabs.children[j].focus();
    });
    tabs.append(b);
  });
}
buildTabs();
buildControls();


const effects = q('lab-effects');
if (S.effects && S.effects.length) {
  effects.hidden = false;
  const list = q('lab-effects-list');
  for (const e of S.effects) {
    const row = document.createElement('div'); row.className = 'lab-effect';
    row.textContent = e; list.append(row);
  }
}


let metricState = null;
function renderMetrics(ms) {
  const box = q('lab-metrics');
  const key = ms.map(m => m.name).join('|');
  if (metricState && metricState.key === key) {
    ms.forEach((m, i) => {
      metricState.vals[i].textContent = m.value + (m.unit ? ' ' + m.unit : '');
      metricState.items[i].classList.toggle('wide', (m.value + m.unit).length > 16 || m.name.length > 12);
    });
    return;
  }
  box.replaceChildren();
  const vals = [], items = [];
  ms.forEach(m => {
    const item = document.createElement('div'); item.className = 'lab-metric';
    if ((m.value + m.unit).length > 16 || m.name.length > 12) item.classList.add('wide');
    const n = document.createElement('span'); n.className = 'lab-metric-name'; n.textContent = m.name;
    const v = document.createElement('strong'); v.className = 'lab-metric-number';
    if (window.msMathLabel) n.textContent = window.msMathLabel(m.name);
    v.textContent = m.value + (m.unit ? ' ' + m.unit : '');
    v.setAttribute('data-no-math', '1');
    item.append(n, v); box.append(item);
    vals.push(v); items.push(item);
  });
  metricState = {key, vals, items};
}


const ABSCISSA={ionicity:'dchi',radius_ratio:'rplus',born_lande:'r0',vacancies:'T',nernst:'logQ',butler_volmer:'eta',regular_solution:'x',contact_angle:'sl',ion_transport:'T',scheil:'fs',bond_valence:'r',cfse_d6:'delta',perovskite_tolerance:'ra',ysz_doping:'x',ellingham:'T',langmuir_adsorption:'p',elastic_plastic:'eps',poisson:'eps',cubic_E:'angle',mohr:'theta',schmid:'phi',hall_petch:'d',griffith:'a',irwin:'a',creep:'T',kirsch:'theta',buckling:'L',composites:'v',thermal_stress:'dt'};
function binding(){return S.id==='diffusivity'?(mode==='len'?'t':'T'):ABSCISSA[S.id];}
function setParameters(updates, exact = false) {
  for (const spec of S.params) {
    const value = updates[spec.key];
    if (Number.isFinite(value)) writeControl(spec, value, exact);
  }
  schedule();
  document.dispatchEvent(new CustomEvent('ml:parameters'));
}
function selectedX(r){
  const key=binding();
  if(key)return S.id==='diffusivity'&&mode==='len'?vals[key]/3600:vals[key];
  const lo=Math.min(...r.xs),hi=Math.max(...r.xs),fallback=r.marks?.[0]??(lo+hi)/2;
  return Math.max(lo,Math.min(hi,Number.isFinite(probe)?probe:fallback));
}
function selectX(value){
  const key=binding();
  if(key)setParameters({[key]:S.id==='diffusivity'&&mode==='len'?value*3600:value});
  else{probe=value;schedule();}
}
function selectView(view){
  inner.dataset.view=view;
  const buttons=[...document.querySelectorAll('[data-lab-view]')];
  buttons.forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.labView===view));b.tabIndex=b.dataset.labView===view?0:-1;});
  schedule();
}
const viewButtons=[...document.querySelectorAll('[data-lab-view]')];
viewButtons.forEach((b,i)=>{
  b.addEventListener('click',()=>selectView(b.dataset.labView));
  b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const j=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3;selectView(viewButtons[j].dataset.labView);viewButtons[j].focus();});
});


function chartSize(){const frame=q('lab-chart').parentElement;return{w:Math.max(280,Math.round(frame.clientWidth||640)),h:Math.max(180,Math.round(frame.clientHeight||360))};}
function seriesPath(xs,line,X,Y){let d='',cont=false;for(let j=0;j<line.length;j++){const v=line[j];if(!Number.isFinite(v)){cont=false;continue;}d+=(cont?'L':'M')+X(xs[j]).toFixed(2)+','+Y(v).toFixed(2)+' ';cont=true;}return d;}
function interpolate(xs,line,x){
  if(x<=xs[0])return line[0];if(x>=xs[xs.length-1])return line[line.length-1];
  let lo=0,hi=xs.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(xs[mid]<=x)lo=mid;else hi=mid;}
  if(!Number.isFinite(line[lo])||!Number.isFinite(line[hi]))return NaN;
  return line[lo]+(line[hi]-line[lo])*(x-xs[lo])/(xs[hi]-xs[lo]);
}
function selectedValues(r,x){
  const d=window.MaterialLabObservables.derive(S.id,vals,mode,x);
  if(S.id==='radius_ratio')return[d.n];
  if(S.id==='morse')return[d.U];
  if(S.id==='nucleation')return r.ys.length===1?[d.total]:[d.total,d.surface,d.bulk];
  if(S.id==='scheil')return[d.valid?d.solid:NaN];
  if(S.id==='beam')return[d.valid?d.deflection*1000:NaN];
  if(S.id==='fatigue_paris')return[d.criticalLength>vals.a0?d.cycles:NaN];
  if(S.id==='torsion')return[mode==='twist'?d.twist*x/d.L*180/Math.PI:d.tau];
  if(S.id==='butler_volmer')return[Math.abs(d.net)>1e-12?Math.log10(Math.abs(d.net)):NaN,Math.log10(d.a),Math.log10(d.c)];
  return r.ys.map(line=>interpolate(r.xs,line,x));
}
const SHORT={ionicity:['Δχ','P/%'],radius_ratio:['r₊/nm','CN'],born_lande:['r₀/nm','U/kJ mol⁻¹'],morse:['r/Å','U/eV'],vacancies:['T/K','lg cᵥ'],nernst:['lg Q','E/V'],butler_volmer:['η/V','lg |j|'],regular_solution:['x','G/kJ mol⁻¹'],contact_angle:['γSL','θ/°'],ion_transport:['T/K','lg σ'],scheil:['fₛ','Cₛ/wt.%'],bond_valence:['r/Å','V/v.u.'],cfse_d6:['Δ/P','ΔE/P'],perovskite_tolerance:['rA/nm','t'],ysz_doping:['x','VΟ/%'],ellingham:['T/K','lg(p/p°)'],langmuir_adsorption:['p/bar','θ'],elastic_plastic:['ε','σ/MPa'],poisson:['ε₁','ε₂'],cubic_E:['θ/°','E/GPa'],schmid:['φ/°','τ/MPa'],hall_petch:['d/μm','σy/MPa'],griffith:['a/mm','σc/MPa'],irwin:['a/mm','K/MPa√m'],fatigue_paris:['a/mm','N'],creep:['T/K','lg ε̇'],kirsch:['θ/°','σθθ/MPa'],beam:['x/m','δ/mm'],buckling:['L/m','Pcr/kN'],composites:['Vf','E/GPa'],thermal_stress:['ΔT/K','σ/MPa']};
function measureLegend(name){return 36+[...String(name)].reduce((sum,c)=>sum+(/[\u2e80-\uffff]/.test(c)?14:8),0);}
function drawChart(r){
  const svg=q('lab-chart');svg.replaceChildren();const {w,h}=chartSize(),compact=w<560;
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('role','slider');svg.setAttribute('tabindex','0');
  svg.setAttribute('aria-label',S.title+'；拖动游标或使用左右方向键选点');
  const reference=referencePlot&&referencePlot.signature!==plotSignature(r)?referencePlot.data:null;
  const legend=(r.series||[]).length>1?r.series.map((name,i)=>({name,color:COLORS[i%COLORS.length]})):[];
  if(reference)legend.push({name:'参照',color:'var(--text-2)',dash:true});
  let lx=0,ly=0;const entries=legend.map(entry=>{const width=measureLegend(entry.name);if(lx+width>w-24&&lx){lx=0;ly+=23;}const out={...entry,x:12+lx,y:18+ly};lx+=width;return out;});
  const m={l:compact?62:76,r:18,b:46,t:entries.length?ly+42:27},pw=Math.max(50,w-m.l-m.r),ph=Math.max(45,h-m.t-m.b);
  const data=r.ys.flat().filter(Number.isFinite),all=reference?data.concat(reference.ys.flat().filter(Number.isFinite)):data;
  let xlo=r.domain?.x?.[0]??Math.min(...r.xs),xhi=r.domain?.x?.[1]??Math.max(...r.xs);
  if(reference){xlo=Math.min(xlo,reference.domain?.x?.[0]??Math.min(...reference.xs));xhi=Math.max(xhi,reference.domain?.x?.[1]??Math.max(...reference.xs));}
  let ylo=r.domain?.y?.[0]??(all.length?Math.min(...all):-1),yhi=r.domain?.y?.[1]??(all.length?Math.max(...all):1);
  if(reference?.domain?.y){ylo=Math.min(ylo,reference.domain.y[0]);yhi=Math.max(yhi,reference.domain.y[1]);}
  
  if(all.length){ylo=Math.min(ylo,...all);yhi=Math.max(yhi,...all);}
  if(!(yhi>ylo)){const delta=Math.max(1,Math.abs(ylo)*.15);ylo-=delta;yhi+=delta;}
  if(!r.domain?.y){const span=yhi-ylo;if(ylo>=0&&ylo<span*.65)ylo=0;if(yhi<=0&&yhi>-.65*span)yhi=0;const pad=(yhi-ylo)*.04;ylo-=pad;yhi+=pad;}
  if(!(xhi>xlo))xhi=xlo+1;
  const X=x=>m.l+(x-xlo)/(xhi-xlo)*pw,Y=y=>m.t+(yhi-y)/(yhi-ylo)*ph;
  svg.dataset.axisDomain=JSON.stringify({x:[xlo,xhi],y:[ylo,yhi]});svg.dataset.referenceVisible=String(!!reference);
  const defs=el('defs',{},svg),clip=el('clipPath',{id:'lab-plot-clip'},defs);el('rect',{x:m.l,y:m.t,width:pw,height:ph},clip);
  const plot=el('g',{'clip-path':'url(#lab-plot-clip)'},svg);
  el('rect',{x:m.l,y:m.t,width:pw,height:ph,fill:'none',stroke:'var(--line-strong)'},svg);
  const xt=niceTicks(xlo,xhi,compact?4:6),yt=niceTicks(ylo,yhi,h<270?3:5);
  for(const v of xt){const x=X(v);el('line',{x1:x,y1:m.t,x2:x,y2:m.t+ph,stroke:'var(--line)'},plot);textEl(svg,x,m.t+ph+18,tickLabel(v,xt[1]-xt[0]||1),{anchor:'middle',size:14});}
  for(const v of yt){const y=Y(v);el('line',{x1:m.l,y1:y,x2:m.l+pw,y2:y,stroke:'var(--line)'},plot);textEl(svg,m.l-8,y+5,tickLabel(v,yt[1]-yt[0]||1),{anchor:'end',size:14});}
  for(const z of [...(r.zones||[]),...(r.features||[]).filter(f=>f.kind==='band')]){
    const a=Math.max(xlo,z.x0),b=Math.min(xhi,z.x1);if(!(b>a))continue;
    el('rect',{x:X(a),y:m.t,width:X(b)-X(a),height:ph,fill:'var(--symmetry)',opacity:.09},plot);
    if(z.label&&X(b)-X(a)>70)textEl(plot,(X(a)+X(b))/2,z.labelPosition==='top'?m.t+20:m.t+ph-10,z.label,{anchor:'middle',size:14});
  }
  if(r.area&&r.ys.length===1&&data.length){const path=seriesPath(r.xs,r.ys[0],X,Y),base=Math.max(ylo,Math.min(yhi,0));el('path',{d:path+`L${X(r.xs.at(-1))},${Y(base)} L${X(r.xs[0])},${Y(base)}Z`,fill:'var(--accent-soft)',stroke:'none'},plot);}
  if(reference)reference.ys.forEach((line,i)=>{const d=seriesPath(reference.xs,line,X,Y);if(d)el('path',{d,fill:'none',stroke:COLORS[i%COLORS.length],'stroke-width':1.7,'stroke-dasharray':'6 5',opacity:.55,'data-initial-curve':i},plot);});
  r.ys.forEach((line,i)=>{const d=seriesPath(r.xs,line,X,Y);if(d)el('path',{d,fill:'none',stroke:COLORS[i%COLORS.length],'stroke-width':i?2:2.8,'stroke-linejoin':'round','data-current-curve':i},plot);});
  for(const f of r.features||[]){if(f.kind!=='segment')continue;el('line',{x1:X(f.x1),y1:Y(f.y1),x2:X(f.x2),y2:Y(f.y2),stroke:'var(--symmetry)','stroke-width':2,'stroke-dasharray':'5 4','data-physical-feature':'segment'},plot);if(f.label)textEl(plot,X((f.x1+f.x2)/2),Y((f.y1+f.y2)/2)-9,f.label,{anchor:'middle',size:14});}
  const px=selectedX(r),pys=selectedValues(r,px),free=!binding();
  if(free)for(const mark of r.marks||[]){if(Math.abs(mark-px)<1e-8)continue;el('line',{x1:X(mark),x2:X(mark),y1:m.t,y2:m.t+ph,stroke:'var(--muted)','stroke-width':1.2,'stroke-dasharray':'3 5'},plot);}
  el('line',{x1:X(px),x2:X(px),y1:m.t,y2:m.t+ph,stroke:'var(--symmetry)','stroke-width':1.4,'stroke-dasharray':'5 4','data-probe-line':'1'},plot);
  pys.forEach((y,i)=>{if(Number.isFinite(y))el('circle',{cx:X(px),cy:Y(y),r:i?4:5.5,fill:COLORS[i%COLORS.length],stroke:'var(--surface-0)','stroke-width':1.8,'data-probe-dot':i},plot);});
  entries.forEach(e=>{el('line',{x1:e.x,y1:e.y-4,x2:e.x+18,y2:e.y-4,stroke:e.color,'stroke-width':2.2,...(e.dash?{'stroke-dasharray':'4 3'}:{})},svg);mathLabel(svg,e.name,{x:e.x+24,y:e.y,size:14,anchor:'start',color:'var(--text-2)'});});
  const labels=S.id==='diffusivity'?(mode==='len'?['t/h','ℓ/μm']:['T/K','lg D']):S.id==='torsion'?(mode==='twist'?['x/m','φ/°']:['r/mm','τ/MPa']):SHORT[S.id]||['x','y'];
  const symbol=value=>value.includes('/p°')?value:value.split('/')[0];
  textEl(svg,m.l,m.t-8,`${symbol(labels[0])} ${fmtNum(px)}`,{size:14,fill:'var(--text)'});
  textEl(svg,w-m.r,m.t-8,`${symbol(labels[1])} ${Number.isFinite(pys[0])?fmtNum(pys[0]):S.id==='butler_volmer'?'−∞':'—'}`,{anchor:'end',size:14,fill:COLORS[0]});
  mathLabel(svg,labels[0],{x:m.l+pw/2,y:h-6,size:14,color:'var(--text-2)'});
  mathLabel(svg,labels[1],{x:15,y:m.t+ph/2,size:14,rotate:-90,color:'var(--text-2)'});
  if(!data.length)textEl(svg,w/2,h/2,'当前状态不可用',{anchor:'middle',size:16});
  chartInteraction={kind:'line',size:[w,h],bounds:[m.l,m.t,pw,ph],range:[Math.min(...r.xs),Math.max(...r.xs)],domain:[xlo,xhi],selected:px};
  svg.dataset.selectedX=String(px);svg.dataset.selectedY=String(pys[0]);svg.setAttribute('aria-valuemin',chartInteraction.range[0]);svg.setAttribute('aria-valuemax',chartInteraction.range[1]);svg.setAttribute('aria-valuenow',px);svg.setAttribute('aria-valuetext',`${labels[0]} ${fmtNum(px)}，${labels[1]} ${fmtNum(pys[0])}`);
}


function drawMohr(){
  const svg=q('lab-chart');svg.replaceChildren();const{w,h}=chartSize(),m={l:64,r:20,b:44,t:32},pw=w-m.l-m.r,ph=h-m.t-m.b;
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('role','slider');svg.setAttribute('tabindex','0');svg.setAttribute('aria-label','莫尔圆：拖动截面方向；左右方向键旋转');
  const state=window.MaterialLabObservables.derive('mohr',vals),mid=state.mean,rad=state.radius;
  const xlo=-470,xhi=620,ylo=-400,yhi=400,k=Math.min(pw/(xhi-xlo),ph/(yhi-ylo)),x0=m.l+(pw-(xhi-xlo)*k)/2,y0=m.t+(ph-(yhi-ylo)*k)/2,X=v=>x0+(v-xlo)*k,Y=v=>y0+(yhi-v)*k;
  const ww=(xhi-xlo)*k,hh=(yhi-ylo)*k,step=w<560?200:100;
  el('rect',{x:x0,y:y0,width:ww,height:hh,fill:'none',stroke:'var(--line-strong)'},svg);
  for(let v=-400;v<=600;v+=step){el('line',{x1:X(v),x2:X(v),y1:y0,y2:y0+hh,stroke:'var(--line)'},svg);textEl(svg,X(v),y0+hh+18,String(v),{anchor:'middle',size:14});}
  for(let v=-400;v<=400;v+=step){el('line',{x1:x0,x2:x0+ww,y1:Y(v),y2:Y(v),stroke:'var(--line)'},svg);textEl(svg,x0-7,Y(v)+4,String(v),{anchor:'end',size:14});}
  el('line',{x1:x0,x2:x0+ww,y1:Y(0),y2:Y(0),stroke:'var(--line-strong)'},svg);
  const reference=window.MaterialLabObservables.derive('mohr',referenceValues);
  if(reference.mean!==mid||reference.radius!==rad)el('circle',{cx:X(reference.mean),cy:Y(0),r:reference.radius*k,fill:'none',stroke:'var(--muted)','stroke-width':1.6,'stroke-dasharray':'5 5','data-initial-curve':'0'},svg);
  el('circle',{cx:X(mid),cy:Y(0),r:Math.max(1,rad*k),fill:'var(--accent-soft)',stroke:COLORS[0],'stroke-width':2.5,'data-current-curve':'0'},svg);
  el('line',{x1:X(state.sx),y1:Y(state.tau),x2:X(state.sy),y2:Y(-state.tau),stroke:COLORS[1],'stroke-width':1.7,'data-probe-line':'1'},svg);
  for(const[a,b]of[[state.sx,state.tau],[state.sy,-state.tau]])el('circle',{cx:X(a),cy:Y(b),r:5.5,fill:COLORS[1],stroke:'var(--surface-0)','stroke-width':1.6,'data-probe-dot':'0'},svg);
  textEl(svg,m.l,20,`θ ${fmtNum(vals.theta)}°`,{size:14,fill:'var(--text)'});textEl(svg,w-15,20,`σn ${fmtNum(state.sx)} · τn ${fmtNum(state.tau)}`,{size:14,anchor:'end',fill:COLORS[0]});
  mathLabel(svg,'σ / MPa',{x:x0+ww/2,y:h-5,size:14,color:'var(--text-2)'});mathLabel(svg,'τ / MPa',{x:16,y:y0+hh/2,size:14,rotate:-90,color:'var(--text-2)'});
  svg.dataset.axisDomain=JSON.stringify({x:[xlo,xhi],y:[ylo,yhi]});svg.dataset.selectedX=String(vals.theta);svg.dataset.selectedY=String(state.sx);svg.setAttribute('aria-valuemin','0');svg.setAttribute('aria-valuemax','180');svg.setAttribute('aria-valuenow',vals.theta);svg.setAttribute('aria-valuetext',`${vals.theta}°`);
  chartInteraction={kind:'mohr',size:[w,h],center:[X(mid),Y(0)],range:[0,180],selected:vals.theta,start:Math.atan2(vals.tau,(vals.sx-vals.sy)/2)};
}


const chart=q('lab-chart');let chartPointer=null;
function pointAt(event){
  if(!chartInteraction)return;const c=chartInteraction,b=chart.getBoundingClientRect(),x=(event.clientX-b.left)/b.width*c.size[0],y=(event.clientY-b.top)/b.height*c.size[1];
  if(c.kind==='mohr'){const phi=Math.atan2(c.center[1]-y,x-c.center[0]);setParameters({theta:((c.start-phi)*90/Math.PI+180)%180});}
  else{const value=c.domain[0]+(x-c.bounds[0])/c.bounds[2]*(c.domain[1]-c.domain[0]);selectX(Math.max(c.range[0],Math.min(c.range[1],value)));}
}
chart.addEventListener('pointerdown',e=>{if(e.button!==0||!chartInteraction)return;chartPointer=e.pointerId;chart.setPointerCapture(e.pointerId);chart.focus({preventScroll:true});e.preventDefault();pointAt(e);});
chart.addEventListener('pointermove',e=>{if(e.pointerId===chartPointer)pointAt(e);});
const endPointer=e=>{if(e.pointerId!==chartPointer)return;if(chart.hasPointerCapture(e.pointerId))chart.releasePointerCapture(e.pointerId);chartPointer=null;};chart.addEventListener('pointerup',endPointer);chart.addEventListener('pointercancel',endPointer);
chart.addEventListener('keydown',e=>{if(!chartInteraction||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const c=chartInteraction,key=binding(),ctl=S.params.find(p=>p.key===key),div=S.id==='diffusivity'&&mode==='len'?3600:1,step=c.kind==='mohr'?1:ctl&&!ctl.log?ctl.step/div:(c.range[1]-c.range[0])/100;selectX(e.key==='Home'?c.range[0]:e.key==='End'?c.range[1]:Math.max(c.range[0],Math.min(c.range[1],c.selected+(e.key==='ArrowRight'?1:-1)*step*(e.shiftKey?10:1))));});


let scheduled = null;
let paused = false;

function schedule() {
  if (paused || scheduled !== null) return;
  scheduled = requestAnimationFrame(() => {
    scheduled = null;
    render();
  });
}

function pause() {
  paused = true;
  if (scheduled !== null) cancelAnimationFrame(scheduled);
  scheduled = null;
}

function resume() {
  paused = false;
  schedule();
}
let lastRelation=null;
function setRelation(tex){const box=q('lab-relation');if(!tex){box.hidden=true;lastRelation=null;return;}box.hidden=false;if(tex===lastRelation)return;lastRelation=tex;if(window.msSetMath)window.msSetMath(box,tex,true);else box.textContent='\\['+tex+'\\]';}
function renderDiagram(){
  if(!last||inner.dataset.view==='plot')return;
  window.MaterialLabDiagrams?.render(S.id,vals,q('lab-figure'),{mode,probe:selectedX(last),range:S.id==='mohr'?[0,180]:[Math.min(...last.xs),Math.max(...last.xs)],parameterBounds:Object.fromEntries(S.params.map(p=>[p.key,[p.min,p.max]])),reference:referenceValues,rotation,setParameters,setProbe:value=>selectX(Math.max(Math.min(...last.xs),Math.min(Math.max(...last.xs),value))),setRotation:r=>{rotation=r;renderDiagram();}});
}
function render(){
  if (paused) return;
  let r;try{r=physics.compute(S.id,vals,mode,probe);}catch(err){
    q('lab-warning').textContent=err.message;q('lab-warning').hidden=false;q('lab-metrics').replaceChildren();metricState=null;q('lab-chart').replaceChildren();q('lab-figure').replaceChildren();q('lab-relation').hidden=true;q('lab-model-note').textContent='';chartInteraction=null;last=null;q('lab-reference').disabled=true;return;
  }
  q('lab-reference').disabled=false;last=r;if(!initialPlots.has(mode)){try{const data=physics.compute(S.id,referenceValues,mode);initialPlots.set(mode,{data,signature:plotSignature(data)});}catch{initialPlots.set(mode,null);}}
  referencePlot=initialPlots.get(mode);renderMetrics(r.metrics);q('lab-model-note').textContent=r.note||'';q('lab-warning').textContent=r.warning||'';q('lab-warning').hidden=!r.warning;
  renderDiagram();setRelation(r.relation);if(inner.dataset.view!=='scene'){if(S.id==='mohr')drawMohr(r);else drawChart(r);}
  inner.dataset.modelReady='true';
}
q('lab-reference').addEventListener('click',()=>{referenceValues={...vals};initialPlots.clear();q('lab-reference').dataset.recorded='true';q('lab-reference').setAttribute('title','已记录当前参数；再次点击更新参考');render();});
q('lab-reset').addEventListener('click', () => {
  for (const spec of S.params) writeControl(spec, initialValues[spec.key]);
  referenceValues = {...initialValues};
  initialPlots.clear();
  probe = null;
  rotation = [-.58, .38];
  delete q('lab-reference').dataset.recorded;
  render();
});
let observer;
if(window.ResizeObserver){observer=new ResizeObserver(()=>{if(last)schedule();});observer.observe(q('lab-chart').parentElement);observer.observe(q('lab-figure'));}
window.MaterialsLabExperiment={
  ready:Promise.resolve(),
  getState:()=>({parameters:{...vals},mode,view:inner.dataset.view,reference:{...referenceValues},probe:last?selectedX(last):null,rotation:[...rotation]}),
  getPhysics:()=>window.MaterialLabObservables.derive(S.id,vals,mode,last?selectedX(last):undefined),
  setState(state={}){
    if(state.mode!==undefined&&S.modes?.some(m=>m.k===state.mode))selectMode(state.mode);
    setParameters(state.parameters||state,true);
    if(['scene','plot','coupled'].includes(state.view))selectView(state.view);
    if(state.reference){for(const c of S.params){const v=state.reference[c.key];if(Number.isFinite(v)&&v>=c.min&&v<=c.max)referenceValues[c.key]=v;}initialPlots.clear();}
    if(Array.isArray(state.rotation)&&state.rotation.length===2&&state.rotation.every(Number.isFinite))rotation=[...state.rotation];
    if(Number.isFinite(state.probe))probe=state.probe;
    render();
  },
  setParameters,selectMode,selectView,resize:schedule,pause,resume,
  dispose(){pause();observer?.disconnect();}
};
render();
})();
