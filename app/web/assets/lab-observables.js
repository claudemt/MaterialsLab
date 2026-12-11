
(function(host){
'use strict';
const R=8.314462618,F=96485.33212,e=1.602176634e-19,kB=1.380649e-23,kBeV=8.617333262145e-5;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rad=x=>x*Math.PI/180;
const root=x=>Math.sqrt(Math.max(0,x));
const sample=(probe,fallback,lo=-Infinity,hi=Infinity)=>clamp(Number.isFinite(probe)?probe:fallback,lo,hi);
const physics=host.MaterialLabPhysics||(typeof require==='function'?require('./lab_physics.js'):null);

function coordinationDirections(n){
  const norm=v=>{const m=Math.hypot(...v);return v.map(x=>x/m);};
  if(n===2)return [[-1,0,0],[1,0,0]];
  if(n===3)return Array.from({length:3},(_,i)=>[Math.cos(i*2*Math.PI/3),Math.sin(i*2*Math.PI/3),0]);
  if(n===4)return [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(norm);
  if(n===6)return [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  if(n===8)return [-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>norm([x,y,z]))));
  if(n===12)return [0,1,2].flatMap(zero=>[-1,1].flatMap(a=>[-1,1].map(b=>norm([zero===0?0:a,zero===1?0:zero===0?a:b,zero===2?0:b]))));
  const ring=n-2;
  return [[0,0,1],[0,0,-1],...Array.from({length:ring},(_,i)=>[Math.cos(i*2*Math.PI/ring),Math.sin(i*2*Math.PI/ring),0])];
}

function normalCDF(x){
  const z=Math.abs(x),t=1/(1+.2316419*z),density=Math.exp(-z*z/2)/Math.sqrt(2*Math.PI);
  const tail=density*t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
  return x<0?tail:1-tail;
}

function kirsch(r,theta,sigma){
  const a2=1/(r*r),a4=a2*a2,c=Math.cos(2*theta),s=Math.sin(2*theta);
  return {rr:sigma/2*(1-a2)+sigma/2*(1-4*a2+3*a4)*c,
    tt:sigma/2*(1+a2)-sigma/2*(1+3*a4)*c,
    rt:-sigma/2*(1+2*a2-3*a4)*s};
}



function regularPhaseTemperatures(x,omega){
  if(!(omega>0))return null;
  const W=omega*1000,Tc=W/(2*R);
  if(x<=0||x>=1)return {binodal:0,spinodal:0};
  const y=2*x-1,y2=y*y,ratio=Math.abs(y)<1e-3?1-y2/3-4*y2*y2/45:2*y/(Math.log(x)-Math.log1p(-x));
  return {binodal:Tc*ratio,spinodal:2*W*x*(1-x)/R};
}

function regularPhaseEnvelope(omega,extraCompositions=[]){
  const domain={x:[0,1],T:[0,1600]};
  if(!(omega>0))return {domain,critical:null,binodal:[],spinodal:[]};
  const ends=Array.from({length:21},(_,i)=>10**(-12+i/2));
  const xs=[...new Set([...Array.from({length:201},(_,i)=>i/200),...ends,...ends.map(x=>1-x),...extraCompositions.filter(x=>Number.isFinite(x)&&x>=0&&x<=1)])].sort((a,b)=>a-b);
  const values=xs.map(x=>regularPhaseTemperatures(x,omega));
  return {domain,critical:[.5,omega*1000/(2*R)],binodal:xs.map((x,i)=>[x,values[i].binodal]),spinodal:xs.map((x,i)=>[x,values[i].spinodal])};
}

function derive(id,p,mode,probe){
  switch(id){
  case 'ionicity':return {kind:'polarity',fraction:1-Math.exp(-p.dchi*p.dchi/4),difference:p.dchi};
  case 'radius_ratio':{
    const ratio=p.rplus/p.rminus;
    const n=ratio<2/Math.sqrt(3)-1?2:ratio<Math.sqrt(1.5)-1?3:ratio<Math.SQRT2-1?4:ratio<Math.sqrt(3)-1?6:ratio<1?8:12;
    return {kind:'coordination',n,ratio,r:p.rplus,R:p.rminus,distance:p.rplus+p.rminus,unit:'nm',directions:coordinationDirections(n)};
  }
  case 'born_lande':{
    const A=1.4399645478*96.48533212*p.madelung*p.z1*p.z2;
    return {kind:'energy-bars',rows:[['U_C',-A/p.r0],['U_R',A/(p.born*p.r0)],['U_m',-A/p.r0*(1-1/p.born)]],unit:'kJ/mol',distance:p.r0};
  }
  case 'morse':{
    const r=sample(probe,p.r0),z=Math.exp(-p.a*(r-p.r0));
    return {kind:'bond',r,r0:p.r0,U:p.D*((1-z)**2-1),force:-2*p.D*p.a*z*(1-z),stiffness:2*p.D*p.a*p.a*16.021766};
  }
  case 'vacancies':return {kind:'field',field:'vacancy',domain:{x:[400,1800],y:[.3,2.5],z:[-32,0]},point:[p.T,p.hf],bindings:['T','hf'],labels:['T / K','ΔH_f / eV','lg cᵥ'],key:String(p.ds),at:(T,h)=>-Math.log10(1+Math.exp(h/(kBeV*T)-p.ds))};
  case 'nernst':{
    const chemical=R*p.T*Math.LN10*p.logQ/1000,electric=-chemical;
    return {kind:'energy-bars',rows:[['RT ln Q',chemical],['nF(E−E°)',electric]],unit:'kJ/mol',balanced:true};
  }
  case 'butler_volmer':{
    const a=p.j0*Math.exp(p.alpha*p.n*F*p.eta/(R*p.T)),c=p.j0*Math.exp(-(1-p.alpha)*p.n*F*p.eta/(R*p.T));
    return {kind:'flux',a,c,net:a-c,eta:p.eta,unit:'A/m²'};
  }
  case 'regular_solution':{
    const state=physics.regularCoexistence(p.T,p.omega),[a,b]=state.binodal||[0,1],split=!!state.binodal&&p.x>a&&p.x<b;
    const phase=!state.binodal?'single':split?'coexistence':p.x<=a?'alpha':'beta';
    const diagram={...regularPhaseEnvelope(p.omega,[...(state.binodal||[]),...(state.spinodal||[])]),point:[p.x,p.T],tieLine:(state.binodal||[]).map(x=>[x,p.T]),unstableSection:(state.spinodal||[]).map(x=>[x,p.T])};
    return {kind:'phases',...state,x:p.x,T:p.T,split,phase,fraction:!state.binodal?null:split?(p.x-a)/(b-a):p.x<=a?0:1,diagram};
  }
  case 'contact_angle':{
    const c=(p.sv-p.sl)/p.lv,theta=Math.acos(clamp(c,-1,1));
    return {kind:'drop',theta,cos:c,sv:p.sv,sl:p.sl,lv:p.lv,spreading:p.sv-p.sl-p.lv};
  }
  case 'nucleation':{
    const rs=2*p.gamm/(p.dg*1e6)*1e9,r=sample(probe,rs,0),surface=4*Math.PI*(r*1e-9)**2*p.gamm/e,bulk=-4*Math.PI/3*(r*1e-9)**3*p.dg*1e6/e;
    return {kind:'nucleus',r,rs,surface,bulk,total:surface+bulk,barrier:16*Math.PI*p.gamm**3/(3*(p.dg*1e6)**2)/e};
  }
  case 'diffusivity':{
    const D=p.D0*Math.exp(-p.Q*1000/(R*p.T));
    return {kind:'diffusion',D,t:p.t,sigma:Math.sqrt(2*D*p.t)*1e6};
  }
  case 'ion_transport':{
    const n=p.conc*1e26,q=p.z*e,mu=Math.abs(q)*p.D/(kB*p.T),sigma=n*q*q*p.D/(kB*p.T);
    return {kind:'transport',n,q,D:p.D,mu,sigma,concentration:p.conc,charge:p.z};
  }
  case 'scheil':{
    const limit=p.k===1?1:-Math.expm1(Math.log(p.c0/100)/(1-p.k));
    const valid=p.fs>=0&&p.fs<=limit+1e-12;
    if(!valid)return {kind:'partition',valid:false,fraction:p.fs,limit,initial:p.c0,liquid:null,solid:null,mean:null,solidMass:null,liquidMass:null};
    const liquid=Math.min(100,p.c0*Math.pow(1-p.fs,p.k-1)),solid=p.k*liquid,mean=p.fs>0?p.c0*(-Math.expm1(p.k*Math.log1p(-p.fs)))/p.fs:p.k*p.c0;
    return {kind:'partition',valid:true,fraction:p.fs,limit,liquid,solid,mean,initial:p.c0,solidMass:p.c0*(-Math.expm1(p.k*Math.log1p(-p.fs))),liquidMass:p.c0*(1-p.fs)**p.k};
  }
  case 'bond_valence':return {kind:'coordination',n:p.cn,r:.18,R:.14,distance:p.r/4,unit:'Å',bondDistance:p.r,ratio:Math.exp((p.R0-p.r)/p.B),directions:coordinationDirections(p.cn),valence:p.cn*Math.exp((p.R0-p.r)/p.B)};
  case 'cfse_d6':return {kind:'crystal-field',delta:p.delta,high:-.4*p.delta+1,low:-2.4*p.delta+3,stable:p.delta>1?'LS':p.delta<1?'HS':'HS = LS'};
  case 'perovskite_tolerance':return {kind:'perovskite',ra:p.ra,rb:p.rb,ro:p.ro,a:2*(p.rb+p.ro),t:(p.ra+p.ro)/(Math.SQRT2*(p.rb+p.ro))};
  case 'ysz_doping':return {kind:'occupancy',type:'ysz',cationFraction:p.x,anionVacancy:p.x/4,formulaO:2-p.x/2};
  case 'ellingham':{
    const g=p.h-p.s*p.T/1000,lnp=2*g*1000/(R*p.T);
    return {kind:'energy-bars',rows:[['ΔH°',p.h],['−TΔS°',-p.T*p.s/1000],['ΔG°',g]],unit:'kJ/mol',lnp};
  }
  case 'langmuir_adsorption':return {kind:'occupancy',type:'surface',fraction:p.K*p.p/(1+p.K*p.p),pressure:p.p,K:p.K};
  case 'elastic_plastic':{
    const E=p.E*1000,Et=p.Et*1000,ey=p.sy/E,stress=p.eps<=ey?E*p.eps:p.sy+Et*(p.eps-ey),elastic=stress/E,plastic=Math.max(0,p.eps-elastic);
    return {kind:'strain-budget',terms:[['ε',p.eps],['εₑ',elastic],['εₚ',plastic]],domain:[0,.05],stress,yielded:p.eps>ey};
  }
  case 'poisson':return {kind:'strain-budget',terms:[['ε₁',p.eps],['ε₂ = ε₃',-p.nu*p.eps],['ΔV/V',(1-2*p.nu)*p.eps]],domain:[-.02,.02],nu:p.nu};
  case 'thermal_stress':return {kind:'strain-budget',terms:[['ε_th',p.alpha*1e-6*p.dt],['εₑ',-p.alpha*1e-6*p.dt],['ε',0]],domain:[-.0075,.0075],stress:-p.E*1000*p.alpha*1e-6*p.dt,balanced:true};
  case 'cubic_E':{
    const den=(p.c11-p.c12)*(p.c11+2*p.c12),s11=(p.c11+p.c12)/den,s12=-p.c12/den,s44=1/p.c44;
    const at=t=>1/(s11-2*(s11-s12-s44/2)*(Math.cos(t)*Math.sin(t))**2);
    return {kind:'polar',at,angle:rad(p.angle),value:at(rad(p.angle)),ratio:2*p.c44/(p.c11-p.c12)};
  }
  case 'mohr':{
    const theta=rad(p.theta||0),mid=(p.sx+p.sy)/2,dx=(p.sx-p.sy)/2;
    return {kind:'stress-element',theta,sx:mid+dx*Math.cos(2*theta)+p.tau*Math.sin(2*theta),sy:mid-dx*Math.cos(2*theta)-p.tau*Math.sin(2*theta),tau:-dx*Math.sin(2*theta)+p.tau*Math.cos(2*theta),mean:mid,radius:Math.hypot(dx,p.tau)};
  }
  case 'schmid':{
    const phi=rad(p.phi),lam=rad(p.lam),valid=Math.cos(phi)**2+Math.cos(lam)**2<=1+1e-10,n=[Math.sin(phi),0,Math.cos(phi)],sz=Math.cos(lam),sx=Math.sin(phi)>1e-9?-Math.cos(phi)*sz/Math.sin(phi):1,sy=root(1-sx*sx-sz*sz);
    return {kind:'slip',valid,n,s:[sx,sy,sz],stress:p.sigma,factor:valid?Math.cos(phi)*Math.cos(lam):NaN,phi:p.phi,lambda:p.lam};
  }
  case 'hall_petch':return {kind:'grains',d:p.d,base:p.s0,increment:p.k/Math.sqrt(p.d*1e-6),yield:p.s0+p.k/Math.sqrt(p.d*1e-6)};
  case 'griffith':return {kind:'crack',a:p.a,window:1.2,stress:Math.sqrt(2*p.E*1e9*p.gamma/(Math.PI*p.a/1000))/1e6,label:'σ_c',threshold:1,critical:true};
  case 'irwin':{
    const K=p.Y*p.sigma*Math.sqrt(Math.PI*p.a/1000);
    return {kind:'crack',a:p.a,window:18,stress:p.sigma,label:'σ',threshold:K/p.Kc,K,Kc:p.Kc};
  }
  case 'fatigue_paris':{
    const a0=p.a0/1000,B=p.Y*p.ds*Math.sqrt(Math.PI),ac=(p.Kc/B)**2,end=Math.min(ac,.04),a=sample(probe,p.a0,p.a0,Math.max(p.a0,end*1000));
    return {kind:'crack',a,window:Math.max(5,end*1000*1.15),stress:p.ds,label:'Δσ',threshold:B*Math.sqrt(a/1000)/p.Kc,a0:p.a0,cycles:physics.parisCycles(a/1000,a0,10**p.logC,B,p.m),criticalLength:ac*1000};
  }
  case 'creep':return {kind:'field',field:'creep',domain:{x:[650,1400],y:[20,300],z:[-35,14]},point:[p.T,p.sigma],bindings:['T','sigma'],labels:['T / K','σ / MPa','lg ε̇ / s⁻¹'],key:[p.A,p.n,p.Q].join(','),at:(T,sigma)=>Math.log10(p.A)+p.n*Math.log10(sigma)-p.Q*1000/(R*T*Math.LN10)};
  case 'kirsch':return {kind:'field',field:'kirsch',domain:{x:[-3,3],y:[-2.4,2.4],z:[-350,1050]},point:[Math.cos(rad(p.theta)),Math.sin(rad(p.theta))],labels:['x/a','y/a','σ_θθ / MPa'],key:String(p.sigma),at:(x,y)=>{const r=Math.hypot(x,y);return r<1?NaN:kirsch(r,Math.atan2(y,x),p.sigma).tt;},angle:rad(p.theta),sigma:p.sigma,value:p.sigma*(1-2*Math.cos(2*rad(p.theta)))};
  case 'beam':{
    const L=p.L,I=p.b/1000*(p.h/1000)**3/12,EI=p.E*1e9*I,at=x=>{const u=Math.min(x,L-x);return p.F*u*(3*L*L-4*u*u)/(48*EI);},x=sample(probe,L/2,0,L),max=at(L/2);
    return {kind:'beam',L,F:p.F,b:p.b,h:p.h,I,at,x,deflection:at(x),max,stress:p.F*L*p.h/8000/I/1e6,valid:max/L<=.05&&L/(p.h/1000)>=10};
  }
  case 'buckling':{
    const b=p.b/1000,h=p.h/1000,Ix=b*h**3/12,Iy=h*b**3/12;
    return {kind:'column',b:p.b,h:p.h,L:p.L,K:p.K,Px:Math.PI**2*p.E*1e9*Ix/(p.K*p.L)**2/1000,Py:Math.PI**2*p.E*1e9*Iy/(p.K*p.L)**2/1000};
  }
  case 'torsion':{
    const J=Math.PI*(p.d/1000)**4/32,twist=p.T*p.L/(p.G*1e9*J),r=sample(probe,p.d/2,0,p.d/2),x=sample(probe,p.L,0,p.L);
    return {kind:'torsion',mode:mode||'tau',diameter:p.d,L:p.L,J,twist,T:p.T,G:p.G,r,x,tau:p.T*(r/1000)/J/1e6,max:p.T*(p.d/2000)/J/1e6};
  }
  case 'composites':{
    const EV=p.v*p.Ef+(1-p.v)*p.Em,ER=1/(p.v/p.Ef+(1-p.v)/p.Em);
    return {kind:'composite',v:p.v,Ef:p.Ef,Em:p.Em,EV,ER,loadFraction:p.v*p.Ef/EV};
  }
  default:return null;
  }
}
host.MaterialLabObservables={derive,kirsch,coordinationDirections,normalCDF,regularPhaseTemperatures,regularPhaseEnvelope};
if(typeof module!=='undefined'&&module.exports)module.exports={derive,kirsch,coordinationDirections,normalCDF,regularPhaseTemperatures,regularPhaseEnvelope};
})(typeof window!=='undefined'?window:globalThis);
