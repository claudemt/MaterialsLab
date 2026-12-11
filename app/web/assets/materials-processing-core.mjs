
export const PROCESSING_CONSTANTS=Object.freeze({
  gasConstant:8.31446261815324, equilibriumTemperature:1200,
  initialTemperature:1100, terminalTemperature:300,
  molarTransformationEnthalpy:20000, velocityPrefactor:.1,
  cellLength:80e-6, maxDensity:10**14.7, seed:27541
});
export const PROCESSING_DEFAULTS=Object.freeze({
  program:'hold',temperature:800,rate:100,logTime:1.35,
  logDensity:14,activation:80,section:0,grainInitial:10,grainActivation:120
});


export const GRAIN_GROWTH_CONSTANTS=Object.freeze({prefactor:1e-4,exponent:2});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
export function sanitizeProcessing(input={}){
  return {
    program:input.program==='cool'?'cool':'hold',
    temperature:clamp(finite(input.temperature,800),350,1090),
    rate:clamp(finite(input.rate,100),1,500),
    logTime:clamp(finite(input.logTime,1.35),-2,3),
    logDensity:clamp(finite(input.logDensity,14),13,14.7),
    activation:clamp(finite(input.activation,80),65,100),
    section:clamp(finite(input.section,0),-40,40),
    grainInitial:clamp(finite(input.grainInitial,10),5,60),
    grainActivation:clamp(finite(input.grainActivation,120),100,180)
  };
}
export function growthVelocity(temperature,activationKJ=80){
  const T=Number(temperature), C=PROCESSING_CONSTANTS;
  if(!(T>0)||T>=C.equilibriumTemperature)return 0;
  const deltaMu=C.molarTransformationEnthalpy*(1-T/C.equilibriumTemperature);
  return C.velocityPrefactor*Math.exp(-activationKJ*1000/(C.gasConstant*T))
    *(-Math.expm1(-deltaMu/(C.gasConstant*T)));
}
export function thermalTemperature(time,input={}){
  const state=sanitizeProcessing(input), C=PROCESSING_CONSTANTS;
  const floor=state.program==='hold'?state.temperature:C.terminalTemperature;
  return Math.max(floor,C.initialTemperature-state.rate*Math.max(0,time));
}


export function integrateVelocity(lower,upper,activationKJ=80,panels=128){
  if(!(upper>lower))return 0;
  const n=Math.max(2,2*Math.ceil(panels/2)), h=(upper-lower)/n;
  let sum=growthVelocity(lower,activationKJ)+growthVelocity(upper,activationKJ);
  for(let i=1;i<n;i++)sum+=(i%2?4:2)*growthVelocity(lower+i*h,activationKJ);
  return sum*h/3;
}
export function growthDistance(time,input={},panels=128){
  const state=sanitizeProcessing(input), C=PROCESSING_CONSTANTS;
  const t=Math.max(0,Number(time)||0), floor=state.program==='hold'?state.temperature:C.terminalTemperature;
  const rampTime=(C.initialTemperature-floor)/state.rate;
  const temperature=thermalTemperature(t,state);
  return integrateVelocity(temperature,C.initialTemperature,state.activation,panels)/state.rate
    +Math.max(0,t-rampTime)*growthVelocity(floor,state.activation);
}
export function grainGrowthCoefficient(temperature,activationKJ=120){
  return temperature>0?GRAIN_GROWTH_CONSTANTS.prefactor*Math.exp(-activationKJ*1000/(PROCESSING_CONSTANTS.gasConstant*temperature)):0;
}
export function integratedGrainGrowth(time,input={},panels=128){
  const state=sanitizeProcessing(input),C=PROCESSING_CONSTANTS,t=Math.max(0,Number(time)||0);
  const floor=state.program==='hold'?state.temperature:C.terminalTemperature,T=thermalTemperature(t,state);
  const n=Math.max(2,2*Math.ceil(panels/2)),h=(C.initialTemperature-T)/n;
  let sum=grainGrowthCoefficient(T,state.grainActivation)+grainGrowthCoefficient(C.initialTemperature,state.grainActivation);
  for(let i=1;i<n;i++)sum+=(i%2?4:2)*grainGrowthCoefficient(T+i*h,state.grainActivation);
  return sum*h/(3*state.rate)+Math.max(0,t-(C.initialTemperature-floor)/state.rate)*grainGrowthCoefficient(floor,state.grainActivation);
}
export function annealedGrain(time,input={},panels=128){
  const state=sanitizeProcessing(input),initial=state.grainInitial*1e-6,integral=integratedGrainGrowth(time,state,panels);
  const diameter=Math.sqrt(initial*initial+integral),coefficient=grainGrowthCoefficient(thermalTemperature(time,state),state.grainActivation);
  return {initial,diameter,integral,coefficient,rate:coefficient/(2*diameter),boundaryAreaRatio:initial/diameter,model:'single-phase-normal-growth'};
}
export function transformedFraction(radius,density){
  if(!(radius>0)||!(density>0))return 0;
  return -Math.expm1(-(4*Math.PI/3)*density*radius**3);
}
export function radiusAtFraction(fraction,density){
  if(!(density>0))return Infinity;
  if(fraction<=0)return 0;
  if(fraction>=1)return Infinity;
  return Math.cbrt(-3*Math.log1p(-fraction)/(4*Math.PI*density));
}
export function isothermalTime(fraction,temperature,density,activationKJ=80){
  const velocity=growthVelocity(temperature,activationKJ);
  return velocity>0?radiusAtFraction(fraction,density)/velocity:Infinity;
}
function mulberry32(seed){
  return ()=>{let t=seed+=0x6D2B79F5;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}


function createMarkedCloud(){
  const C=PROCESSING_CONSTANTS, random=mulberry32(C.seed), mean=C.maxDensity*C.cellLength**3;
  let sum=0,count=0;
  while((sum-=Math.log(Math.max(Number.MIN_VALUE,random())))<mean)count++;
  return Array.from({length:count},(_,id)=>({id,x:random()*C.cellLength,y:random()*C.cellLength,z:random()*C.cellLength,mark:random()}));
}
const markedCloud=createMarkedCloud();
export function processingSeeds(density){
  const f=clamp(density/PROCESSING_CONSTANTS.maxDensity,0,1);
  return markedCloud.filter(point=>point.mark<f);
}
function wrappedDistance(x,period){const a=Math.abs(x)%period;return Math.min(a,period-a);}
let sectionCache=null;
export function sectionDistances(density,section=0,resolution=80){
  const key=[density,section,resolution].join('|');
  if(sectionCache?.key===key)return sectionCache;
  const seeds=processingSeeds(density),length=PROCESSING_CONSTANTS.cellLength,z=section*1e-6;
  const samples=[];
  for(let row=0;row<resolution;row++)for(let col=0;col<resolution;col++){
    const x=(col+.5)*length/resolution,y=(row+.5)*length/resolution;
    let nearest=Infinity;
    for(const seed of seeds){
      const dx=wrappedDistance(x-seed.x,length),dy=wrappedDistance(y-seed.y,length),dz=wrappedDistance(z-seed.z,length);
      nearest=Math.min(nearest,dx*dx+dy*dy+dz*dz);
    }
    samples.push(nearest);
  }
  samples.sort((a,b)=>a-b);
  sectionCache={key,seeds,samples,resolution,length,section};return sectionCache;
}
export function sampledSectionFraction(radius,sectionData){
  const distances=sectionData.samples, r2=radius*radius;
  let lo=0,hi=distances.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(distances[mid]<=r2)lo=mid+1;else hi=mid;}
  return distances.length?lo/distances.length:0;
}
export function sphericalSections(radius,seeds,section=0){
  const L=PROCESSING_CONSTANTS.cellLength, z=section*1e-6, circles=[];
  for(const seed of seeds){
    const dz=wrappedDistance(z-seed.z,L);
    if(dz>=radius)continue;
    const r=Math.sqrt(Math.max(0,radius*radius-dz*dz));
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const x=seed.x+i*L,y=seed.y+j*L;
      if(x+r<0||x-r>L||y+r<0||y-r>L)continue;
      circles.push({id:seed.id,x,y,r,dz});
    }
  }
  return circles;
}
let kineticsCache=null,grainCache=null;
export function computeProcessing(input={}){
  const state=sanitizeProcessing(input),time=10**state.logTime,density=10**state.logDensity;
  const temperature=thermalTemperature(time,state),radius=growthDistance(time,state),fraction=transformedFraction(radius,density);
  const key=[state.program,state.temperature,state.rate,state.logDensity,state.activation].join('|');
  if(kineticsCache?.key!==key){
    const history=Array.from({length:181},(_,i)=>{
      const logTime=-2+5*i/180,t=10**logTime,R=growthDistance(t,state);
      return {logTime,time:t,temperature:thermalTemperature(t,state),radius:R,fraction:transformedFraction(R,density)};
    });
    const isothermal=history.map(point=>({logTime:point.logTime,fraction:transformedFraction(point.time*growthVelocity(state.temperature,state.activation),density)}));
    const ttt=Array.from({length:181},(_,i)=>{
      const T=350+(1198-350)*i/180;
      return {temperature:T,logTimes:[.1,.5,.9].map(f=>Math.log10(isothermalTime(f,T,density,state.activation)))};
    });
    const velocity=Array.from({length:241},(_,i)=>{const T=300+900*i/240;return {temperature:T,velocity:growthVelocity(T,state.activation)};});
    const nose=velocity.reduce((a,b)=>b.velocity>a.velocity?b:a,velocity[0]);
    kineticsCache={key,history,isothermal,ttt,velocity,nose};
  }
  const grainKey=[state.program,state.temperature,state.rate,state.grainInitial,state.grainActivation].join('|');
  if(grainCache?.key!==grainKey){
    grainCache={key:grainKey,history:kineticsCache.history.map(point=>({logTime:point.logTime,time:point.time,...annealedGrain(point.time,state)}))};
  }
  const grain={...annealedGrain(time,state),history:grainCache.history};
  const sectionData=sectionDistances(density,state.section);
  return {state,time,density,temperature,radius,fraction,growthRate:growthVelocity(temperature,state.activation),
    sectionFraction:sampledSectionFraction(radius,sectionData),seedCount:sectionData.seeds.length,
    sections:sphericalSections(Math.min(radius,PROCESSING_CONSTANTS.cellLength*2),sectionData.seeds,state.section),
    ...kineticsCache,
    referenceTemperature:state.temperature, meanSpacing:Math.cbrt(1/density),
    isothermalHalfTime:isothermalTime(.5,state.temperature,density,state.activation),grain
  };
}
