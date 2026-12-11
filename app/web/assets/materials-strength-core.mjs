
export const STRENGTH_DEFAULTS=Object.freeze({d:20,strain:3,crackLog:.5,E:120,sigma0:60,kHP:.45,Kc:20,recovery:14});
export const STRENGTH_CONSTANTS=Object.freeze({nu:.30,b:2.55e-10,M:3.06,alpha:.30,rho0:1e12,rhoSaturation:4e14});
const limits={d:[5,100],strain:[0,8],crackLog:[-1.7,2.3],E:[80,220],sigma0:[20,160],kHP:[.05,.8],Kc:[5,100],recovery:[0,30]};
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function strengthState(input={}){
 const s={}; for(const [k,v] of Object.entries(STRENGTH_DEFAULTS)){const n=Number(input[k]??v);s[k]=clamp(Number.isFinite(n)?n:v,...limits[k]);}return s;
}
export function initialYield(s){return (s.sigma0+s.kHP/Math.sqrt(s.d*1e-6))*1e6;}
export function shearModulus(s){return s.E*1e9/(2*(1+STRENGTH_CONSTANTS.nu));}
export function taylorCoefficient(s){const {M,alpha,b}=STRENGTH_CONSTANTS;return M*alpha*shearModulus(s)*b;}


export const STORAGE=14*Math.sqrt(STRENGTH_CONSTANTS.rhoSaturation);
export function rootDensity(ep,recovery=14){
 const p=Math.max(0,ep),s0=Math.sqrt(STRENGTH_CONSTANTS.rho0);
 if(recovery<1e-10)return s0+.5*STORAGE*p;
 const change=-Math.expm1(-.5*recovery*p);
 return s0+(STORAGE/recovery-s0)*change;
}
export function density(ep,recovery=14){return rootDensity(ep,recovery)**2;}
export function flowStress(ep,s){return initialYield(s)+taylorCoefficient(s)*(rootDensity(ep,s.recovery)-Math.sqrt(STRENGTH_CONSTANTS.rho0));}
export function hardeningModulus(ep,s){return .5*taylorCoefficient(s)*(STORAGE-s.recovery*rootDensity(ep,s.recovery));}
export function tensileState(totalStrain,input={}){
 const s=strengthState(input),e=Math.max(0,totalStrain),E=s.E*1e9,sy=initialYield(s);
 if(e<=sy/E)return {strain:e,elastic:e,plastic:0,stress:E*e,rho:STRENGTH_CONSTANTS.rho0,flow:sy,plasticTangent:hardeningModulus(0,s),tangent:E,yielded:false};
 let lo=0,hi=e;
 for(let i=0;i<60;i++){const p=(lo+hi)/2;if(p+flowStress(p,s)/E<e)lo=p;else hi=p;}
 const plastic=(lo+hi)/2,stress=flowStress(plastic,s),H=hardeningModulus(plastic,s);
 return {strain:e,elastic:stress/E,plastic,stress,rho:density(plastic,s.recovery),flow:stress,plasticTangent:H,tangent:E*H/(E+H),yielded:true};
}
export function fractureThreshold(a,Kc,Y=1){return Kc*1e6/(Y*Math.sqrt(Math.PI*a));}
export function crossoverCrack(flow,Kc,Y=1){return (Kc*1e6/(Y*flow))**2/Math.PI;}
export function planeStrainPlasticZone(K,flow){return (K/flow)**2/(6*Math.PI);}
export function deriveStrength(input={}){
 const s=strengthState(input),current=tensileState(s.strain/100,s),C=taylorCoefficient(s),sy=initialYield(s),a=10**s.crackLog*1e-3;
 const sigmaK=fractureThreshold(a,s.Kc),aCross=crossoverCrack(current.flow,s.Kc),rp=planeStrainPlasticZone(s.Kc*1e6,current.flow);
 
 
 const bound=flowStress(.08,{...s,d:5}),stressMax=Math.max(300,Math.ceil(bound/1e8)*100);
 const curve=Array.from({length:161},(_,i)=>{const e=.08*i/160;return tensileState(e,s);});
 const thresholdCurve=Array.from({length:241},(_,i)=>{const crack=10**(-1.7+4*i/240)*1e-3,stress=fractureThreshold(crack,s.Kc),ratio=planeStrainPlasticZone(s.Kc*1e6,current.flow)/crack;return {a:crack,stress,zoneRatio:ratio,scaleSeparated:ratio<=.1};});
 return {state:s,current,curve,thresholdCurve,initialYield:sy,grainIncrement:s.kHP/Math.sqrt(s.d*1e-6)*1e6,hardeningIncrement:C*(Math.sqrt(current.rho)-Math.sqrt(STRENGTH_CONSTANTS.rho0)),a,sigmaK,aCross,plasticZone:rp,zoneRatio:rp/a,scaleSeparated:rp/a<=.1,competition:sigmaK<current.flow?'crack-first':'yield-first',stressMax,domains:{strain:[0,8],stress:[0,stressMax],crackLog:[-1.7,2.3]},constant:STRENGTH_CONSTANTS};
}


export function lowAngleBoundary(thetaDegrees,A=.3){
 if(!Number.isFinite(thetaDegrees)||thetaDegrees<0||thetaDegrees>15)throw new RangeError('The low-angle model is restricted to 0–15 degrees.');
 if(!Number.isFinite(A)||A<.1||A>1)throw new RangeError('A must lie between 0.1 and 1.');
 const theta=thetaDegrees*Math.PI/180,b=.25e-9,gamma0=1.5;
 return {theta,spacing:theta===0?Infinity:b/(2*Math.sin(theta/2)),spacingSmallAngle:theta===0?Infinity:b/theta,gamma:theta===0?0:gamma0*theta*(A-Math.log(theta)),b,gamma0,A};
}

function hash(a,b){let n=Math.imul(a+19081,374761393)^Math.imul(b+713,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
function clipHalfPlane(poly,A,B,C){
 const out=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],fp=A*p[0]+B*p[1]-C,fq=A*q[0]+B*q[1]-C,insideP=fp<=1e-9,insideQ=fq<=1e-9;
  if(insideP)out.push(p);if(insideP!==insideQ){const t=fp/(fp-fq);out.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);}}
 return out;
}

export function grainMesh(d,width=100,height=70){
 const nx=Math.ceil(width/d),ny=Math.ceil(height/d),seeds=new Map(),cells=[];
 for(let j=-2;j<=ny+2;j++)for(let i=-2;i<=nx+2;i++)seeds.set(i+','+j,{i,j,x:(i+.5+.32*(hash(i,j)-.5))*d,y:(j+.5+.32*(hash(j+53,i+7)-.5))*d,orientation:hash(i+29,j+17)*Math.PI});
 for(let j=-1;j<=ny;j++)for(let i=-1;i<=nx;i++){
  const seed=seeds.get(i+','+j);let poly=[[0,0],[width,0],[width,height],[0,height]];
  for(let dj=-2;dj<=2&&poly.length;dj++)for(let di=-2;di<=2&&poly.length;di++){
   if(!di&&!dj)continue;const q=seeds.get((i+di)+','+(j+dj));if(!q)continue;
   poly=clipHalfPlane(poly,q.x-seed.x,q.y-seed.y,(q.x*q.x+q.y*q.y-seed.x*seed.x-seed.y*seed.y)/2);
  }
  if(poly.length>=3)cells.push({...seed,poly});
 }
 return cells;
}
