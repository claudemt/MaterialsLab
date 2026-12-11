export const KB_EV=8.617333262145e-5;
export const BAND_CURVATURE=2.5; 
export function occupation(E,Ef,T){
 if(!(T>0))return E<Ef?1:E>Ef?0:.5;
 const x=(E-Ef)/(KB_EV*T);
 return x>0?Math.exp(-x)/(1+Math.exp(-x)):1/(1+Math.exp(x));
}
export const holeOccupation=(E,Ef,T)=>occupation(-E,-Ef,T);
export const thermalWidth=T=>2*Math.log(9)*KB_EV*T;
export function bandEnergy(k,Eg,branch='c'){return branch==='c'?Eg/2+BAND_CURVATURE*k*k:-Eg/2-BAND_CURVATURE*k*k;}
export function availableWaveNumbers(E,Eg){
 const modes=[];
 for(const branch of ['c','v']){const k2=branch==='c'?(E-Eg/2)/BAND_CURVATURE:(-Eg/2-E)/BAND_CURVATURE;if(k2>=-1e-12){const k=Math.sqrt(Math.max(0,k2));modes.push({branch,k});if(k>1e-8)modes.push({branch,k:-k});}}
 return modes;
}
