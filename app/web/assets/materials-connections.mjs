
import {annealedGrain} from './materials-processing-core.mjs';
import {deriveStrength} from './materials-strength-core.mjs';
import {transportPoint} from './materials-transport-core.mjs';

export function connectionParameters(snapshot={}){
  const values=snapshot.parameters||snapshot;
  return {...values,...(snapshot.view!==undefined?{view:snapshot.view}:{}),...(snapshot.mode!==undefined?{mode:snapshot.mode}:{})};
}
const finite=v=>typeof v==='number'&&Number.isFinite(v);
function transfer(id,label,route,patch,quantity,limits={},scope=''){
  const failures=Object.entries(limits).filter(([key,[lo,hi]])=>!finite(patch[key])||patch[key]<lo||patch[key]>hi);
  return {id,label,route,patch,quantity,enabled:failures.length===0,
    reason:failures.map(([key,[lo,hi]])=>`${key} ∈ [${lo}, ${hi}]`).join('；'),scope};
}
const tool=id=>({type:'tool',id}),model=id=>({type:'model',id});

export function materialConnections(route,snapshot={},observables=null){
  if(!route?.id)return [];
  const s=connectionParameters(snapshot);
  if(route.type==='tool'&&route.id==='processing'){
    if(s.view!=='grains')return [];
    const grain=observables?.grain||annealedGrain(10**Number(s.logTime??1.35),s),d=grain.diameter*1e6;
    return [transfer('anneal-strength','组织强度',tool('strength'),{d,strain:0,view:'grains'},
      {symbol:'d',value:d,unit:'μm'},{d:[5,100]},'单相退火的平均晶粒尺度；力学常数由目标教学材料给定。')];
  }
  if(route.type==='tool'&&route.id==='strength'){
    const d=observables?.current?observables:deriveStrength(s),state=d.state;
    const result=[transfer('strength-hall-petch','晶粒强化',model('12-06'),{s0:state.sigma0,k:state.kHP,d:state.d,view:'scene'},
      {symbol:'σᵧ₀',value:d.initialYield/1e6,unit:'MPa'},{s0:[0,500],k:[.05,1],d:[1,200]},'初始屈服；不把预变形产生的位错强化重复算入 σ₀。')];
    if(s.view==='tolerance')result.push(transfer('strength-irwin','裂纹强度',model('12-08'),
      {sigma:d.current.flow/1e6,Y:1,a:d.a*1000,Kc:state.Kc,view:'scene'},
      {symbol:'a',value:d.a*1000,unit:'mm'},{sigma:[30,500],Y:[.8,2],a:[.05,15],Kc:[5,120]},'同一裂纹半长与 Kᵢc，以再加载流动阈值作为对照远场应力。'));
    return result;
  }
  if(route.type==='model'&&route.id==='12-06')return [transfer('hall-petch-strength','塑性硬化',tool('strength'),
    {sigma0:Number(s.s0),kHP:Number(s.k),d:Number(s.d),strain:0,view:'curve'},
    {symbol:'d',value:Number(s.d),unit:'μm'},{sigma0:[20,160],kHP:[.05,.8],d:[5,100]},'交接初始屈服参数；目标从零预应变开始。')];
  if(route.type==='tool'&&route.id==='transport'){
    const d=observables?.sigma!==undefined?observables:transportPoint(s);
    const result=[transfer('transport-compensation','电荷补偿',model('11-17'),{x:d.x,view:'scene'},
      {symbol:'x',value:d.x,unit:''},{x:[0,.25]},'x 为受主阳离子分数；氧位空位比例为 x/4。'),
    transfer('transport-conductivity','扩散电导',model('11-12'),{conc:d.n/1e26,z:2,D:d.D,T:d.T,view:'scene'},
      {symbol:'σ',value:d.sigma,unit:'S/m'},{conc:[.01,30],z:[1,3],D:[1e-14,1e-8],T:[300,1300]},'同温度下的 n、D 与电荷数；基础曲线固定 D，温度扫描不沿用激活律。')];
    if(s.view!=='conductivity')result.push(transfer('transport-interface','界面反应',model('11-07'),
      {j0:d.j0,alpha:.5,T:d.T,n:2,eta:d.eta,view:'scene'},
      {symbol:'η',value:d.eta,unit:'V'},{j0:[1e-5,1e5],alpha:[.2,.8],T:[280,1300],n:[1,2],eta:[-.35,.35]},'单个对称界面的过电势；η 不等于器件总电压。'));
    return result;
  }
  if(route.type==='tool'&&route.id==='characterization'){
    const lattice=s.lattice,a=Number(s.a);
    if(!['fcc','bcc'].includes(lattice))return [];
    return [transfer('cluster-lattice','周期晶格',tool('structures'),{structure:lattice,aNm:a,mode:'lattice'},
      {symbol:'a',value:a,unit:'nm'},{aNm:[.2,.9]},'相同晶格与晶胞尺度，转为周期结构的几何表达。'),
    transfer('cluster-diffraction','单胞衍射',tool('diffraction'),{structure:lattice,a,h:1,k:1,l:lattice==='fcc'?1:0,presentation:'phase'},
      {symbol:'a',value:a,unit:'nm'},{a:[.2,.9]},'同一理想晶格的单胞结构因子；所选代表反射不由粉末谱游标反推。')];
  }
  if(route.type==='tool'&&['structures','diffraction'].includes(route.id)&&['fcc','bcc'].includes(s.structure)){
    const a=Number(route.id==='structures'?s.aNm:s.a);
    return [transfer('periodic-cluster','有限晶体',tool('characterization'),{lattice:s.structure,a,u:0,cells:5,view:'crystal'},
      {symbol:'a',value:a,unit:'nm'},{a:[.28,.65]},'同一晶格与晶胞尺度；以五个晶胞边长、零位移的有限样本开始。')];
  }
  return [];
}
