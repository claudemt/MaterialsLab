
export const TRANSPORT_CONSTANTS=Object.freeze({e:1.602176634e-19,kB:1.380649e-23,Nc:2.8e28,D0:1e-6,EmEV:.8,ks0:1e-4,EsEV:.55,Cdl:.2,z:2});
export const TRANSPORT_DEFAULTS=Object.freeze({temperature:900,dopant:8,thickness:250,voltage:.3,logFrequency:3,electrode:'reference'});
export const TRANSPORT_BOUNDS=Object.freeze({temperature:[700,1200],dopant:[1,16],thickness:[10,2000],voltage:[-.6,.6],logFrequency:[-2,7]});
const finite=(n,fallback)=>Number.isFinite(Number(n))?Number(n):fallback;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ELECTRODE_FACTORS=Object.freeze({slow:.1,reference:1,fast:10});
function requireFinite(name,value){
 const x=typeof value==='number'?value:Number(value);
 if(!Number.isFinite(x))throw new RangeError(`${name} 必须是有限数值（收到 ${String(value)}）。`);
 return x;
}
function requireNonNegative(name,value){
 const x=requireFinite(name,value);
 if(!(x>=0))throw new RangeError(`${name} 必须非负（收到 ${x}）。`);
 return x;
}
export function sanitizeTransport(input={}){
 const s={...TRANSPORT_DEFAULTS,...input};
 for(const [key,[lo,hi]] of Object.entries(TRANSPORT_BOUNDS))s[key]=clamp(finite(s[key],TRANSPORT_DEFAULTS[key]),lo,hi);
 if(!['slow','reference','fast'].includes(s.electrode))s.electrode='reference';
 return s;
}
export function carrierTransport(temperature,dopantFraction,electrode='reference'){
 const c=TRANSPORT_CONSTANTS,T=requireFinite('temperature',temperature),x=requireFinite('dopantFraction',dopantFraction),q=c.z*c.e;
 if(!(T>0))throw new RangeError('temperature must be > 0.');
 if(!(x>=0&&x<=1))throw new RangeError('dopantFraction must satisfy 0 ≤ x ≤ 1.');
 if(!Object.hasOwn(ELECTRODE_FACTORS,electrode))throw new RangeError(`未知电极类型 ${String(electrode)}；仅支持 slow/reference/fast。`);
 const vacancyFraction=x/4,n=x*c.Nc/2,D=c.D0*Math.exp(-c.EmEV*c.e/(c.kB*T));
 const mobility=q*D/(c.kB*T),sigma=n*q*mobility;
 const electrodeFactor=ELECTRODE_FACTORS[electrode];
 const ks=c.ks0*electrodeFactor*Math.exp(-c.EsEV*c.e/(c.kB*T)),j0=q*n*ks;
 return {T,x,q,n,vacancyFraction,D,mobility,sigma,ks,j0,Cdl:c.Cdl,electrodeFactor};
}
export function voltageForCurrent(j,bulkResistance,j0,T){
 const c=TRANSPORT_CONSTANTS;
 const jj=requireFinite('j',j),rb=requireNonNegative('bulkResistance',bulkResistance);
 const exchange=requireFinite('j0',j0),temp=requireFinite('temperature',T);
 if(!(exchange>0))throw new RangeError('j0 must be > 0.');
 if(!(temp>0))throw new RangeError('temperature must be > 0.');
 if(jj===0)return 0;
 return jj*rb+4*c.kB*temp/(c.z*c.e)*Math.asinh(jj/(2*exchange));
}
export function solveCurrent(voltage,bulkResistance,j0,T){
 const v=requireFinite('voltage',voltage),rb=requireNonNegative('bulkResistance',bulkResistance);
 const exchange=requireFinite('j0',j0),temp=requireFinite('temperature',T);
 if(!(exchange>=0))throw new RangeError('j0 must be ≥ 0.');
 if(!(temp>0))throw new RangeError('temperature must be > 0.');
 if(v===0)return {j:0,residual:0,iterations:0};
 if(exchange===0)return {j:0,residual:null,iterations:0,blocked:true,reason:'zero-exchange-current'};
 const c=TRANSPORT_CONSTANTS,sgn=Math.sign(v),absV=Math.abs(v),a=4*c.kB*temp/(c.z*c.e);
 const bulkBound=rb>0?absV/rb:Infinity;
 const interfaceBound=2*exchange*Math.sinh(absV/a);
 let hi=Math.min(bulkBound,Number.isFinite(interfaceBound)?interfaceBound:Infinity);
 if(!Number.isFinite(hi)||!(hi>0)){
  hi=1;
  for(let guard=0;voltageForCurrent(hi,rb,exchange,temp)<absV;guard++){
   if(guard>2048||!Number.isFinite(hi*2))throw new RangeError('无法为给定参数确定电流上界（阻抗/交换电流极端取值）。');
   hi*=2;
  }
 }
 let lo=0;
 for(let i=0;i<72;i++){
  const mid=(lo+hi)/2;
  if(voltageForCurrent(mid,rb,exchange,temp)>absV)hi=mid;else lo=mid;
 }
 const j=sgn*(lo+hi)/2;
 return {j,residual:voltageForCurrent(j,rb,exchange,temp)-v,iterations:72};
}
export function impedanceAt(frequency,bulkResistance,chargeTransferResistance,Cdl=TRANSPORT_CONSTANTS.Cdl){
 const f=requireNonNegative('frequency',frequency),rb=requireNonNegative('bulkResistance',bulkResistance);
 const rct=requireNonNegative('chargeTransferResistance',chargeTransferResistance),cdl=requireNonNegative('Cdl',Cdl);
 const w=2*Math.PI*f,tau=rct*cdl,u=w*tau;
 if(!Number.isFinite(u)){const real=rb,imag=0;return {frequency:f,real,imag,magnitude:Math.abs(real),phase:Math.atan2(imag,real)*180/Math.PI,tau};}
 const d=1+u*u;
 if(!Number.isFinite(d)){const real=rb,imag=0;return {frequency:f,real,imag,magnitude:Math.abs(real),phase:Math.atan2(imag,real)*180/Math.PI,tau};}
 const real=rb+2*rct/d,imag=-2*rct*u/d;
 return {frequency:f,real,imag,magnitude:Math.hypot(real,imag),phase:Math.atan2(imag,real)*180/Math.PI,tau};
}
export function transportPoint(input={}){
 const state=sanitizeTransport(input),carrier=carrierTransport(state.temperature,state.dopant/100,state.electrode),L=state.thickness*1e-6;
 const Rb=L/carrier.sigma,dc=solveCurrent(state.voltage,Rb,carrier.j0,state.temperature);
 const eta=2*TRANSPORT_CONSTANTS.kB*state.temperature/carrier.q*Math.asinh(dc.j/(2*carrier.j0)),bulkDrop=dc.j*Rb;
 const Rct=TRANSPORT_CONSTANTS.kB*state.temperature/(carrier.q*carrier.j0*Math.hypot(1,dc.j/(2*carrier.j0)));
 const RctZero=TRANSPORT_CONSTANTS.kB*state.temperature/(carrier.q*carrier.j0);
 const differentialResistance=Rb+2*Rct,frequency=10**state.logFrequency,Z=impedanceAt(frequency,Rb,Rct);
 const bulkFraction=state.voltage===0?Rb/(Rb+2*RctZero):bulkDrop/state.voltage;
 const crossingThickness=carrier.sigma*2*RctZero;
 return {state,...carrier,L,Rb,...dc,eta,bulkDrop,Rct,RctZero,differentialResistance,frequency,Z,bulkFraction,crossingThickness,cornerFrequency:1/(2*Math.PI*Rct*carrier.Cdl),dissipation:dc.j*state.voltage};
}
export function computeTransport(input={}){
 const p=transportPoint(input),iv=[],bode=[];
 for(let i=0;i<=160;i++){
  const voltage=-.6+1.2*i/160,dc=solveCurrent(voltage,p.Rb,p.j0,p.T);
  iv.push({voltage,j:dc.j,bulkOnly:voltage/p.Rb,interfaceOnly:2*p.j0*Math.sinh(voltage/(4*TRANSPORT_CONSTANTS.kB*p.T/p.q))});
 }
 for(let i=0;i<=180;i++)bode.push(impedanceAt(10**(-2+9*i/180),p.Rb,p.Rct));
 return {...p,iv,bode};
}
