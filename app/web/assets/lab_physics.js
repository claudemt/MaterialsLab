
(function (host) {
  'use strict';
  const kB = 8.617333262145e-5;      
  const kBj = 1.380649e-23;          
  const R = 8.314462618, F = 96485.33212, qe = 1.602176634e-19;
  const EPS = 1e-300;
  const range = (min, max, n = 181) => Array.from({length:n}, (_,i) => min + (max-min)*i/(n-1));
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const log10 = x => Math.log10(Math.max(x, EPS));
  const fnum = v => !Number.isFinite(v) ? '—'
    : (Math.abs(v) >= 1e6 || (Math.abs(v) > 0 && Math.abs(v) < 1e-4))
      ? v.toExponential(2) : (+v.toPrecision(4)).toString();
  const SUBD = '₀₁₂₃₄₅₆₇₈₉';
  const sub = v => String(v).replace(/\d/g, d => SUBD[+d]);

  
  function parisCycles(a, a0, C, B, m) {
    if (a <= a0) return 0;
    const beta=1-m/2, logRatio=Math.log(a/a0);
    return (Math.abs(beta)<1e-10 ? logRatio : Math.pow(a0,beta)*Math.expm1(beta*logRatio)/beta) / (C*Math.pow(B,m));
  }

  function regularCoexistence(T, omega) {
    const W=omega*1000, Tc=W/(2*R);
    if (!(T<Tc)) return {critical:Tc, binodal:null, spinodal:null};
    const d=Math.sqrt(1-T/Tc), spinodal=[(1-d)/2,(1+d)/2];
    const slope=x=>R*T*Math.log(x/(1-x))+W*(1-2*x);
    let lo=1e-15, hi=spinodal[0];
    for(let i=0;i<90;i++){const mid=(lo+hi)/2;if(slope(mid)>0)hi=mid;else lo=mid;}
    const left=(lo+hi)/2;
    return {critical:Tc,binodal:[left,1-left],spinodal};
  }

  function compute(id, p, mode, probe) {
    let xs = [], ys = [], metrics = [], xLabel = '', yLabel = '', marks = [],
        series = [], note = '', warning = '', domain = null, area = false,
        relation = '', zones = [], features=[];
    const M = (name, value, unit = '') => metrics.push({name, value:fnum(value), unit});
    const S = (name, value, unit = '') => metrics.push({name, value:String(value), unit});

    switch (id) {

    
    case 'ionicity': {
      xs = range(0,4);
      const P = x => 100*(1-Math.exp(-x*x/4));
      ys = [xs.map(P)]; xLabel = '电负性差 Δχ'; yLabel = '经验离子性 P (%)';
      M('经验离子性', P(p.dchi), '%');
      M('共价成分', 100-P(p.dchi), '%');
      M('Δχ = 1.67 时的离子性', P(1.67), '%');
      S('键型', P(p.dchi) >= 50 ? '偏离子键' : '偏共价键');
      marks = [p.dchi]; area = true; series = ['P(Δχ)'];
      domain = {x:[0,4], y:[0,100]};
      relation = 'P=\\left[1-\\exp\\left(-\\frac{(\\Delta\\chi)^2}{4}\\right)\\right]\\times100\\%';
      note = 'Pauling 经验标度，表示键极性趋势，不等同于整数电荷转移。';
      break;
    }
    case 'radius_ratio': {
      const r3 = 2/Math.sqrt(3)-1, r4 = Math.sqrt(1.5)-1,
            r6 = Math.SQRT2-1, r8 = Math.sqrt(3)-1;
      xs = range(0.03,0.25); 
      const cn = rp => {
        const x = rp/p.rminus;
        return x < r3 ? 2 : x < r4 ? 3 : x < r6 ? 4 : x < r8 ? 6 : x < 1 ? 8 : 12;
      };
      ys = [xs.map(cn)];
      xLabel = '阳离子半径 r₊ (nm)'; yLabel = '硬球几何配位数';
      M('半径比 r₊/r₋', p.rplus/p.rminus);
      S('几何配位数', cn(p.rplus));
      M('六配位下限 r₊', r6*p.rminus, 'nm');
      M('八配位下限 r₊', r8*p.rminus, 'nm');
      marks = [p.rplus]; series = ['配位数'];
      domain = {x:[0.03,0.25], y:[0,12]};
      relation = '\\frac{r_+}{r_-}\\ \\text{决定配位区间}';
      note = '硬球几何启发式：0.155、0.225、0.414、0.732、1.0 为区间边界。';
      break;
    }
    case 'born_lande': {
      const e2 = 1.4399645478, scale = 96.48533212; 
      xs = range(0.16,0.50);
      const U = r => -e2*p.madelung*p.z1*p.z2/r*(1-1/p.born)*scale;
      ys = [xs.map(U)];
      xLabel = '最近邻距 r₀ (nm)'; yLabel = '晶格能 U_m (kJ/mol)';
      M('晶格能', U(p.r0), 'kJ/mol');
      M('每对离子', U(p.r0)*1000/6.02214076e23, 'J');
      M('Madelung 常数', p.madelung);
      M('Born 指数 n', p.born);
      marks = [p.r0]; series = ['U_m(r₀)'];
      relation = 'U_m=-\\frac{N_A M z_+z_-e^2}{4\\pi\\varepsilon_0 r_0}\\left(1-\\frac1n\\right)';
      note = '点电荷近似，不含极化与共价修正；负值表示组装放热。';
      break;
    }
    case 'morse': {
      const xlo = Math.max(0.3, p.r0-0.9/p.a), xhi = p.r0+3/p.a;
      xs = range(xlo,xhi);
      const U = r => p.D*(Math.pow(1-Math.exp(-p.a*(r-p.r0)),2)-1);
      ys = [xs.map(U)];
      xLabel = '原子间距 r (Å)'; yLabel = '势能 U (eV)';
      M('解离能 Dₑ', p.D, 'eV');
      M('键刚度 k', 2*p.D*p.a*p.a*16.021766, 'N/m');
      M('平衡键长 rₑ', p.r0, 'Å');
      M('曲率能 ½kr² at rₑ+0.1 Å', 0.5*2*p.D*p.a*p.a*0.01, 'eV');
      marks = [p.r0]; series = ['U(r)'];
      domain = {y:[-p.D-0.4, 1.35*p.D]};
      relation = 'U=D_e[1-e^{-a(r-r_e)}]^2-D_e,\\quad k=2D_ea^2';
      note = '单键模型；二阶曲率给出局域拉伸刚度，不等于宏观杨氏模量。';
      break;
    }
    case 'vacancies': {
      xs = range(400,1800);
      const frac = T => 1/(1+Math.exp(-(p.ds-p.hf/(kB*T))));
      ys = [xs.map(T => log10(frac(T)))];
      xLabel = '温度 T (K)'; yLabel = 'log₁₀ 空位分数';
      M('平衡空位分数', frac(p.T));
      M('每 10⁶ 个原子', frac(p.T)*1e6);
      M('ΔH_f/k_BT', p.hf/(kB*p.T));
      M('形成熵 ΔS_f/k_B', p.ds);
      marks = [p.T]; series = ['log₁₀ c_v'];
      domain = {x:[400,1800]};
      relation = '\\frac{c_v}{1-c_v}=\\exp\\left(\\frac{\\Delta S_f}{k_B}-\\frac{\\Delta H_f}{k_BT}\\right)';
      note = '两态独立格点模型；高浓度下忽略空位间相互作用。';
      break;
    }
    case 'nernst': {
      const slope = -R*p.T*Math.log(10)/(p.n*F);
      const E = q => p.E0 + slope*q;
      xs = range(-6,6); ys = [xs.map(E)];
      xLabel = 'log₁₀ 反应商 Q'; yLabel = '电极电势 E (V)';
      M('电极电势', E(p.logQ), 'V');
      M('每十倍 Q 变化', slope, 'V/dec');
      M('相对 E° 的偏移', E(p.logQ)-p.E0, 'V');
      M('当前反应商 Q', Math.pow(10,p.logQ));
      marks = [p.logQ]; series = ['E(log Q)'];
      domain = {x:[-6,6]};
      relation = 'E=E^\\circ-\\frac{RT}{nF}\\ln Q';
      note = '活度商必须无量纲；忽略非理想性与动力学过电势。';
      break;
    }
    case 'butler_volmer': {
      const ja = eta => p.j0*Math.exp(p.alpha*p.n*F*eta/(R*p.T));
      const jc = eta => p.j0*Math.exp(-(1-p.alpha)*p.n*F*eta/(R*p.T));
      const j = eta => ja(eta)-jc(eta);
      xs = range(-0.35,0.35);
      ys = [xs.map(e => { const v = j(e); return Math.abs(e)<1e-12 ? Number.NaN : Math.log10(Math.abs(v)); }),xs.map(e=>Math.log10(ja(e))),xs.map(e=>Math.log10(jc(e)))];
      xLabel = '过电势 η (V)'; yLabel = 'log₁₀|j| (A/m²)';
      M('净电流密度', j(p.eta), 'A/m²');
      M('阳极分支', ja(p.eta), 'A/m²');
      M('阴极分支', jc(p.eta), 'A/m²');
      M('阳极 Tafel 斜率', Math.LN10*R*p.T/(p.alpha*p.n*F)*1000, 'mV/dec');
      marks = [p.eta]; series = ['|j|','j₊','j₋'];
      domain = {x:[-0.35,0.35], y:[Math.min(-4.5,...ys.flat().filter(Number.isFinite)),Math.max(4.5,...ys.flat().filter(Number.isFinite))]};
      relation = 'j=j_0\\left[e^{\\alpha nF\\eta/RT}-e^{-(1-\\alpha)nF\\eta/RT}\\right]';
      note = '纵轴取对数电流；η=0 时净电流为零，曲线在此断开。忽略传质极化与欧姆降。';
      break;
    }
    case 'regular_solution': {
      const xlogx=x=>x===0?0:x*Math.log(x);
      const G=x=>R*p.T*(xlogx(x)+xlogx(1-x))+p.omega*1000*x*(1-x);
      const coex=regularCoexistence(p.T,p.omega);
      xs=[...new Set([...range(0,1,201),...(coex.binodal||[])])].sort((a,b)=>a-b);ys=[xs.map(x=>G(x)/1000)];
      domain={x:[0,1]};
      xLabel = '组分 B 摩尔分数 x'; yLabel = '混合自由能 ΔG_m (kJ/mol)';
      M('ΔG_m(x)', G(p.x)/1000, 'kJ/mol');
      M('临界温度 T_c', p.omega*1000/(2*R), 'K');
      M('Ω/RT', p.omega*1000/(R*p.T));
      S('状态', p.T < p.omega*1000/(2*R) ? '存在不互溶区' : '单相区');
      if(coex.binodal){
        const [a,b]=coex.binodal,g=G(a)/1000;
        features.push({kind:'segment',x1:a,y1:g,x2:b,y2:g});
        features.push({kind:'band',x0:coex.spinodal[0],x1:coex.spinodal[1],label:'G″ < 0',labelPosition:'top'});
        if(p.x>a&&p.x<b){
          metrics[3]={name:'状态',value:'α + β',unit:''};
          M('β 相分数',(p.x-a)/(b-a));
        }else metrics[3]={name:'状态',value:p.x<=a?'α':'β',unit:''};
        M('共存组成 x_α',a);M('共存组成 x_β',b);
      }
      marks = [p.x]; series = ['ΔG_m(x)'];
      relation = '\\Delta G_m=RT[x\\ln x+(1-x)\\ln(1-x)]+\\Omega x(1-x)';
      note = '对称正则溶液；水平公切线给出共存组成，G″<0 为自旋分解区。';
      break;
    }
    case 'contact_angle': {
      xs = range(0,2);
      const cos = sl => (p.sv-sl)/p.lv;
      const theta = sl => Math.acos(clamp(cos(sl),-1,1))*180/Math.PI;
      ys = [xs.map(theta)];
      xLabel = '固液界面能 γ_SL (J/m²)'; yLabel = '接触角 θ (°)';
      const c = cos(p.sl);
      let state;
      if (c > 1) state = '完全润湿';
      else if (c < -1) state = '完全退润湿';
      else state = '部分润湿';
      if (c > 1) warning = '铺展系数 S>0，杨氏方程无有限接触角；图中 0° 为完全润湿极限。';
      if (c < -1) warning = '界面能差超出部分润湿区间；图中 180° 为退润湿极限。';
      if (c <= 1 && c >= -1) M('平衡接触角', theta(p.sl), '°');
      S('润湿状态', state);
      M('黏附功 W_ad', p.sv+p.lv-p.sl, 'J/m²');
      M('铺展系数 S', p.sv-p.sl-p.lv, 'J/m²');
      marks = [p.sl]; series = ['θ(γ_SL)'];
      domain = {x:[0,2], y:[0,180]};
      relation = '\\cos\\theta=\\frac{\\gamma_{SV}-\\gamma_{SL}}{\\gamma_{LV}}';
      note = '理想光滑表面与稳定三相接触线；不含粗糙度与接触角滞后。';
      break;
    }
    case 'nucleation': {
      const g = p.gamm, dg = p.dg*1e6;         
      const rstar = 2*g/dg;                     
      const dGstar = 16*Math.PI*g*g*g/(3*dg*dg);
      const xmax = 1.6*rstar*1e9;
      xs = range(0, xmax);
      const dG = rn => (4*Math.PI*Math.pow(rn*1e-9,2)*g
        - 4/3*Math.PI*Math.pow(rn*1e-9,3)*dg)/qe; 
      ys = [xs.map(dG),xs.map(r=>4*Math.PI*(r*1e-9)**2*g/qe),xs.map(r=>-4*Math.PI/3*(r*1e-9)**3*dg/qe)];
      xLabel = '晶核半径 r (nm)'; yLabel = '成核自由能 ΔG (eV)';
      M('临界半径 r*', rstar*1e9, 'nm');
      M('成核势垒 ΔG*', dGstar/qe, 'eV');
      M('势垒 / 热能 kT', dGstar/qe/(kB*300));
      marks = [rstar*1e9]; series = ['ΔG','ΔG_s','ΔG_v'];
      if(mode==='parts')domain={y:[Math.min(...ys[2])*1.05,Math.max(...ys[1])*1.05]};
      else{ys=[ys[0]];series=['ΔG'];domain={y:[Math.min(...ys[0])*1.05,Math.max(...ys[0])*1.12]};}
      relation = 'r^*=\\frac{2\\gamma}{\\Delta g_v},\\qquad \\Delta G^*=\\frac{16\\pi\\gamma^3}{3\\Delta g_v^2}';
      note = '均匀球核、尺寸无关界面能；忽略应变能与异质基底。';
      break;
    }
    case 'diffusivity': {
      const D = T => p.D0*Math.exp(-p.Q*1000/(R*T));
      const view = mode || 'arr';
      if (view === 'len') {
        const tmaxH = 24; 
        xs = range(0, tmaxH);
        const ell = th => Math.sqrt(2*D(p.T)*th*3600)*1e6;
        ys = [xs.map(ell)];
        xLabel = '扩散时间 t (h)'; yLabel = '均方根扩散距离 ℓ (μm)';
        M('扩散系数 D(T)', D(p.T), 'm²/s');
        M('扩散距离 ℓ', ell(p.t/3600), 'μm');
        M('√(2Dt) 系数', Math.sqrt(2*D(p.T)*3600)*1e6, 'μm/√h');
        M('当前时间', p.t/3600, 'h');
        marks = [p.t/3600]; area = true; series = ['ℓ(t)'];
        domain = {x:[0,tmaxH]};
        relation = '\\ell_{\\mathrm{rms}}=\\sqrt{2Dt}';
        note = '一维布朗扩散的均方根位移，不是确定的前沿。';
      } else {
        xs = range(450,1600); ys = [xs.map(T => log10(D(T)))];
        xLabel = '温度 T (K)'; yLabel = 'log₁₀ D (m²/s)';
        M('扩散系数 D', D(p.T), 'm²/s');
        M('扩散前因子 D₀', p.D0, 'm²/s');
        M('激活能 Q', p.Q, 'kJ/mol');
        M('−Q/R 斜率', -p.Q*1000/R, 'K');
        marks = [p.T]; series = ['log₁₀ D(T)'];
        domain = {x:[450,1600]};
        relation = 'D=D_0\\exp\\left(-\\frac{Q}{RT}\\right)';
        note = '单一激活机制；扩散距离按当前时间 t 计算。';
      }
      break;
    }
    case 'ion_transport': {
      const sig = T => p.conc*1e26*Math.pow(p.z*qe,2)*p.D/(kBj*T);
      xs = range(300,1300); ys = [xs.map(T => log10(sig(T)))];
      xLabel = '温度 T (K)'; yLabel = 'log₁₀ 电导率 σ (S/m)';
      M('电导率 σ', sig(p.T), 'S/m');
      M('迁移率 μ', p.D*Math.abs(p.z)*qe/(kBj*p.T), 'm²/(V·s)');
      M('电阻率 1/σ', 1/sig(p.T), 'Ω·m');
      M('载流子浓度 n', p.conc*1e26, 'm⁻³');
      marks = [p.T]; series = ['log₁₀ σ(T)'];
      domain = {x:[300,1300]};
      relation = '\\sigma=\\frac{n q^2D}{k_BT}';
      note = '独立载流子、无相关跳跃；晶界阻挡未计入。';
      break;
    }
    case 'scheil': {
      
      
      
      
      const limit=p.k===1?1:-Math.expm1(Math.log(p.c0/100)/(1-p.k));
      const valid=fs=>fs>=0&&fs<=limit+1e-12;
      const liquid=fs=>valid(fs)?Math.min(100,p.c0*Math.pow(1-fs,p.k-1)):null;
      const cs=fs=>valid(fs)?p.k*liquid(fs):null;
      const mean=fs=>valid(fs)?(fs>0?p.c0*(-Math.expm1(p.k*Math.log1p(-fs)))/fs:p.k*p.c0):null;
      xs = [...new Set([...range(0,0.95),...(limit<0.95?[limit]:[])])].sort((a,b)=>a-b);
      ys = [xs.map(cs)];
      xLabel = '凝固分数 f_s'; yLabel = '固相溶质 C_s (wt.%)';
      M('新生固相 C_s', cs(p.fs), 'wt.%');
      M('液相 C_l', liquid(p.fs), 'wt.%');
      M('平均固相 C̅_s', mean(p.fs), 'wt.%');
      if(!valid(p.fs)){
        M('组成上界 f_s,max',limit);
        warning='超过组成上界；该状态不再给出 Scheil 相组成。';
      }
      if(limit<0.95)features.push({kind:'band',x0:limit,x1:.95,label:'超出组成域',labelPosition:'top'});
      marks = [p.fs]; series = ['C_s(f_s)'];
      domain = {x:[0,0.95]};
      relation = 'C_s=kC_0(1-f_s)^{k-1}';
      note = '界面局部平衡，液相混匀、固相无扩散；f_s 为质量分数。';
      break;
    }
    case 'bond_valence': {
      xs = range(1.7,2.6);
      const bvs = r => p.cn*Math.exp((p.R0-r)/p.B);
      ys = [xs.map(bvs)];
      xLabel = '等长键距 r (Å)'; yLabel = '键价和 V (v.u.)';
      M('键价和 V', bvs(p.r), 'v.u.');
      M('单键键价', Math.exp((p.R0-p.r)/p.B), 'v.u.');
      M('偏离最近整数', bvs(p.r)-Math.round(bvs(p.r)), 'v.u.');
      M('经验尺度 B', p.B, 'Å');
      marks = [p.r]; series = ['V(r)'];
      domain = {x:[1.7,2.6]};
      relation = 'V=\\sum_j\\exp\\left(\\frac{R_0-R_{ij}}{B}\\right)';
      note = 'R₀、B 必须针对同一离子对与价态标定。';
      break;
    }
    case 'cfse_d6': {
      xs = range(0,5); const e = d => 2-2*d;
      ys = [xs.map(e)];
      xLabel = '晶场分裂 Δ₀/P'; yLabel = 'E_LS − E_HS (P)';
      M('能量差 E_LS−E_HS', e(p.delta), 'P');
      S('自旋态', p.delta > 1 ? '低自旋' : p.delta < 1 ? '高自旋' : '临界');
      M('临界 Δ₀/P', 1);
      marks = [p.delta]; series = ['E_LS−E_HS'];
      domain = {x:[0,5], y:[-8,2]};
      relation = 'E_{\\mathrm{LS}}-E_{\\mathrm{HS}}=2(P-\\Delta_o)';
      note = 'd⁶ 简化晶场模型；实际还受共价性与结构弛豫影响。';
      break;
    }
    case 'perovskite_tolerance': {
      xs = range(0.1,0.2);
      const t = ra => (ra+p.ro)/(Math.SQRT2*(p.rb+p.ro));
      ys = [xs.map(t)];
      xLabel = 'A 位半径 r_A (nm)'; yLabel = '容忍因子 t';
      M('容忍因子 t', t(p.ra));
      M('t=1 所需 r_A', Math.SQRT2*(p.rb+p.ro)-p.ro, 'nm');
      M('偏离 |t−1|', Math.abs(t(p.ra)-1));
      M('八面体因子 r_B/r_O', p.rb/p.ro);
      marks = [p.ra]; area = true; series = ['t(r_A)'];
      domain = {x:[0.1,0.2]};
      relation = 't=\\frac{r_A+r_O}{\\sqrt2\\,(r_B+r_O)}';
      note = '几何匹配指标，不是相稳定性或铁电性的充分判据。';
      break;
    }
    case 'ysz_doping': {
      xs = range(0,0.25);
      ys = [xs.map(x => x/4*100)];
      xLabel = 'Y 占阳离子位点比例 x'; yLabel = '氧位空位分数 (%)';
      M('氧位空位分数', p.x/4*100, '%');
      M('每阳离子氧空位', p.x/2);
      M('化学式氧原子数', 2-p.x/2);
      S('化学式', 'Zr' + sub((1-p.x).toFixed(2)) + 'Y' + sub(p.x.toFixed(2)) + 'O' + sub((2-p.x/2).toFixed(2)));
      marks = [p.x]; area = true; series = ['空位分数'];
      domain = {x:[0,0.25], y:[0,6.5]};
      relation = 'f_V=\\frac{x}{4},\\qquad [V_O^{\\bullet\\bullet}]=\\frac{x}{2}';
      note = '仅考虑 Y_Zr′ 与 V_O•• 主导的电荷补偿。';
      break;
    }
    case 'ellingham': {
      xs = range(500,1800);
      const lp = T => 2*(p.h*1000-T*p.s)/(R*T*Math.log(10));
      ys = [xs.map(lp)];
      xLabel = '温度 T (K)'; yLabel = 'log₁₀ 平衡氧分压';
      M('log₁₀(p/p°)', lp(p.T));
      M('平衡氧分压 p/p°', Math.pow(10,lp(p.T)));
      M('ΔG°(T)', p.h-p.s*p.T/1000, 'kJ/mol');
      M('反应熵 ΔS°', p.s, 'J/(mol·K)');
      marks = [p.T]; series = ['log₁₀ pO₂'];
      domain = {x:[500,1800]};
      relation = '\\log_{10}\\frac{p_{O_2}}{p^\\circ}=\\frac{2\\Delta G^\\circ}{RT\\ln10}';
      note = '纯凝聚相活度为 1；忽略热容与相变。';
      break;
    }
    case 'langmuir_adsorption': {
      xs = range(0,5);
      const cov = pv => p.K*pv/(1+p.K*pv);
      ys = [xs.map(cov)];
      xLabel = '气体分压 p (bar)'; yLabel = '表面覆盖率 θ';
      M('平衡覆盖率', cov(p.p));
      M('半覆盖分压 1/K', 1/p.K, 'bar');
      M('空位分数 1−θ', 1-cov(p.p));
      M('Kp', p.K*p.p);
      marks = [p.p]; area = true; series = ['θ(p)'];
      domain = {x:[0,5], y:[0,1]};
      relation = '\\theta=\\frac{Kp}{1+Kp}';
      note = '独立、等能、单层位点；实际表面常偏离该模型。';
      break;
    }

    
    case 'elastic_plastic': {
      const E=p.E*1000;
      const ey = p.sy/(p.E*1000);
      const st = e => e <= ey ? p.E*1000*e : p.sy+p.Et*1000*(e-ey);
      xs = range(0,0.05); ys = [xs.map(st)];
      xLabel = '工程应变 ε'; yLabel = '工程应力 σ (MPa)';
      M('屈服应变 ε_y', ey);
      M('当前应力', st(p.eps), 'MPa');
      M('塑性应变', Math.max(0, p.eps-st(p.eps)/E));
      M('硬化比 E_t/E', p.Et/p.E);
      marks = [p.eps]; series = ['σ(ε)'];
      const ep=Math.max(0,p.eps-st(p.eps)/E);
      if(p.eps>ey)features.push({kind:'segment',x1:ep,y1:0,x2:p.eps,y2:st(p.eps),label:'卸载'});
      domain = {x:[0,0.05], y:[0, Math.max(p.sy*1.2, st(0.05)*1.08)]};
      relation = '\\sigma=\\sigma_y+E_t(\\varepsilon-\\sigma_y/E)';
      note = '双线性工程应力–应变；不含颈缩、包辛格效应与应变率效应。';
      break;
    }
    case 'poisson': {
      xs = range(-0.01,0.01); ys = [xs.map(e => -p.nu*e)];
      xLabel = '轴向应变 ε₁'; yLabel = '横向应变 ε₂';
      M('横向应变 ε₂', -p.nu*p.eps);
      M('体积应变 ΔV/V', (1-2*p.nu)*p.eps);
      S('体积变化', (1-2*p.nu)*p.eps > 0 ? '膨胀' : (1-2*p.nu)*p.eps < 0 ? '收缩' : '不变');
      M('泊松比 ν', p.nu);
      marks = [p.eps]; series = ['ε₂(ε₁)'];
      domain = {x:[-0.01,0.01]};
      relation = '\\varepsilon_2=-\\nu\\varepsilon_1,\\quad \\frac{\\Delta V}{V}\\simeq(1-2\\nu)\\varepsilon_1';
      note = '各向同性线弹性、小变形、单轴应力。';
      break;
    }
    case 'cubic_E': {
      const C11 = p.c11, C12 = p.c12, C44 = p.c44;
      if (!(C11-C12 > 0 && C11+2*C12 > 0 && C44 > 0))
        throw new RangeError('弹性常数不满足 Born 稳定性条件');
      const den = (C11-C12)*(C11+2*C12);
      const s11 = (C11+C12)/den, s12 = -C12/den, s44 = 1/C44;
      const E = deg => {
        const th = deg*Math.PI/180, c = Math.cos(th), sn = Math.sin(th);
        return 1/(s11-2*(s11-s12-s44/2)*c*c*sn*sn);
      };
      xs = range(0,90); ys = [xs.map(E)];
      xLabel = '与 [100] 的夹角 θ (°)'; yLabel = '方向杨氏模量 E (GPa)';
      M('E[100]', E(0), 'GPa');
      M('E[110]', E(45), 'GPa');
      M('E(θ)', E(p.angle), 'GPa');
      M('Zener 因子 A', 2*C44/(C11-C12));
      marks = [p.angle]; series = ['E(θ)'];
      domain = {x:[0,90]};
      relation = '\\frac1{E(\\hat n)}=s_{11}-2\\left(s_{11}-s_{12}-\\frac{s_{44}}2\\right)\\sum n_i^2n_j^2';
      note = '[001] 面内方向；刚度须满足 Born 稳定性条件。';
      break;
    }
    case 'mohr': {
      const mid = (p.sx+p.sy)/2, rad = Math.hypot((p.sx-p.sy)/2, p.tau);
      xs = range(0,360);
      ys = [xs.map(a => mid+rad*Math.cos(a*Math.PI/180)),
            xs.map(a => rad*Math.sin(a*Math.PI/180))];
      xLabel = '法向应力 σ (MPa)'; yLabel = '剪应力 τ (MPa)';
      M('平均法向应力', mid, 'MPa');
      M('第一主应力 σ₁', mid+rad, 'MPa');
      M('第二主应力 σ₂', mid-rad, 'MPa');
      M('面内最大剪应力', rad, 'MPa');
      M('主方向 θ_p', 0.5*Math.atan2(2*p.tau, p.sx-p.sy)*180/Math.PI, '°');
      series = ['σ(2θ)','τ(2θ)'];
      relation = '\\sigma_{1,2}=\\frac{\\sigma_x+\\sigma_y}{2}\\pm\\sqrt{\\left(\\frac{\\sigma_x-\\sigma_y}{2}\\right)^2+\\tau_{xy}^2}';
      note = '平面应力；物理面转角 θ 对应莫尔圆上的 2θ。';
      break;
    }
    case 'schmid': {
      const cLam = Math.cos(p.lam*Math.PI/180);
      const phiMin = 90 - p.lam;                 
      const allowed = a => a >= phiMin - 1e-9 && a <= 90 + 1e-9;
      const fac = a => Math.cos(a*Math.PI/180)*cLam;
      xs = range(0,90);
      ys = [xs.map(a => allowed(a) ? p.sigma*fac(a) : Number.NaN)];
      xLabel = '与滑移面法线夹角 φ (°)'; yLabel = '分解剪应力 τ (MPa)';
      if (allowed(p.phi)) {
        M('分解剪应力', p.sigma*fac(p.phi), 'MPa');
        M('Schmid 因子', fac(p.phi));
      } else {
        S('分解剪应力', '—');
        S('Schmid 因子', '—');
        warning = 'cos²φ+cos²λ>1：该角度组合不存在正交的滑移面法线与滑移方向。';
      }
      M('几何允许的 φ 下限', phiMin, '°');
      marks = allowed(p.phi) ? [p.phi] : [];
      zones = phiMin > 1 ? [{x0:0, x1:phiMin, label:'cos²φ+cos²λ>1'}] : [];
      series = ['τ(φ)'];
      relation = '\\tau=\\sigma\\cos\\phi\\cos\\lambda,\\quad \\cos^2\\phi+\\cos^2\\lambda\\le1';
      note = '单轴应力与给定滑移系；固定 λ 时 φ 不能小于 90°−λ。';
      break;
    }
    case 'hall_petch': {
      const sy = d => p.s0+p.k/Math.sqrt(d*1e-6);
      xs = range(1,200); ys = [xs.map(sy)];
      xLabel = '平均晶粒尺寸 d (μm)'; yLabel = '屈服强度 σ_y (MPa)';
      M('屈服强度', sy(p.d), 'MPa');
      M('晶界强化增量', p.k/Math.sqrt(p.d*1e-6), 'MPa');
      M('细化到 10 μm 的增量', sy(10)-sy(p.d), 'MPa');
      marks = [p.d]; area = true; series = ['σ_y(d)'];
      domain = {x:[1,200]};
      relation = '\\sigma_y=\\sigma_0+k_y d^{-1/2}';
      note = '经验关系，仅在标定过的晶粒尺度与组织状态内适用。';
      break;
    }
    case 'griffith': {
      const E = p.E*1e9;
      const sc = a => Math.sqrt(2*E*p.gamma/(Math.PI*a*1e-3))/1e6;
      xs = range(0.005,1); ys = [xs.map(sc)];
      xLabel = '半裂纹长度 a (mm)'; yLabel = '起裂应力 σ_c (MPa)';
      M('临界应力', sc(p.a), 'MPa');
      M('临界能量释放率 G_c', 2*p.gamma, 'J/m²');
      M('100 MPa 下的临界裂纹', 2*E*p.gamma/(Math.PI*Math.pow(100e6,2))*1e3, 'mm');
      M('σ_c√a', sc(p.a)*Math.sqrt(p.a), 'MPa·√mm');
      marks = [p.a]; area = true; series = ['σ_c(a)'];
      domain = {x:[0.005,1]};
      relation = '\\sigma_c=\\sqrt{\\frac{2E\\gamma_s}{\\pi a}}';
      note = '无限板中心穿透裂纹、线弹性平面应力；韧性材料需用断裂阻力。';
      break;
    }
    case 'irwin': {
      const KI = a => p.Y*p.sigma*Math.sqrt(Math.PI*a/1000);
      xs = range(0.05,15);
      ys = [xs.map(KI), xs.map(() => p.Kc)];
      xLabel = '裂纹半长度 a (mm)'; yLabel = '应力强度因子 K (MPa·√m)';
      M('K_I', KI(p.a), 'MPa·√m');
      M('K_I/K_Ic', KI(p.a)/p.Kc);
      M('临界裂纹 a_c', Math.pow(p.Kc/(p.Y*p.sigma),2)/Math.PI*1000, 'mm');
      M('安全系数 K_Ic/K_I', p.Kc/KI(p.a));
      marks = [p.a]; series = ['K_I(a)','K_Ic'];
      const ymax = Math.max(KI(15), p.Kc)*1.08;
      domain = {x:[0.05,15], y:[0, ymax]};
      relation = 'K_I=Y\\sigma\\sqrt{\\pi a}';
      note = '线弹性、平面应变断裂韧度；Y 随裂纹几何变化。';
      break;
    }
    case 'fatigue_paris': {
      const C = Math.pow(10,p.logC), m = p.m, a0 = p.a0/1000;
      const K = a => p.Y*p.ds*Math.sqrt(Math.PI*a);
      const af = Math.pow(p.Kc/(p.Y*p.ds*Math.sqrt(Math.PI)),2);
      if (af <= a0) {
        xs = range(p.a0, p.a0+0.01); ys = [xs.map(() => Number.NaN)];
        S('断裂判据', '初始裂纹已达临界条件');
        warning = '初始裂纹已达到 K_Ic，Paris 稳定扩展不适用。';
        note = '请减小初始裂纹或提高 K_Ic。';
        xLabel = '裂纹半长度 a (mm)'; yLabel = '累计周次 N';
        domain = {x:[p.a0, p.a0+0.01], y:[0,1]};
        metrics.push({name:'临界裂纹半长度',value:fnum(af*1e3),unit:'mm'});
        break;
      }
      const end = Math.min(af, 0.04);
      xs = range(p.a0, end*1000);
      const N = upper => parisCycles(upper,a0,C,p.Y*p.ds*Math.sqrt(Math.PI),m);
      ys = [xs.map(mm => N(mm/1000))];
      xLabel = '裂纹半长度 a (mm)'; yLabel = '累计周次 N';
      M('临界半裂纹长度', af*1e3, 'mm');
      M('积分终点', end*1e3, 'mm');
      M('积分区间周次', N(end));
      M('起始 ΔK', K(a0), 'MPa·√m');
      M('起始 da/dN', C*Math.pow(K(a0),m)*1000, 'mm/cycle');
      marks = [p.a0]; series = ['N(a)'];
      domain = {x:[p.a0, end*1e3], y:[0, N(end)*1.04]};
      relation = '\\frac{\\mathrm da}{\\mathrm dN}=C(\\Delta K)^m,\\quad N=\\int_{a_0}^{a_f}\\frac{\\mathrm da}{C(\\Delta K)^m}';
      note = end < af ? '积分在 40 mm 处截断，周次不是断裂寿命。' : '积分终点取 K_Ic 对应的临界裂纹。';
      if (end < af) warning = '裂纹扩展到 40 mm 时仍未达到 K_Ic，寿命仅为该区间的积分值。';
      break;
    }
    case 'creep': {
      const rate = T => p.A*Math.pow(p.sigma,p.n)*Math.exp(-p.Q*1000/(R*T));
      xs = range(650,1400); ys = [xs.map(T => log10(rate(T)))];
      xLabel = '温度 T (K)'; yLabel = 'log₁₀ 稳态蠕变率 (s⁻¹)';
      M('稳态蠕变率', rate(p.T), 's⁻¹');
      M('1% 应变时间', 0.01/rate(p.T)/3600, 'h');
      M('10⁴ h 累积应变', rate(p.T)*3.6e9, '%');
      M('Q/R', p.Q*1000/R, 'K');
      marks = [p.T]; series = ['log₁₀ ε̇(T)'];
      domain = {x:[650,1400]};
      relation = '\\dot\\varepsilon=A\\sigma^n\\exp\\left(-\\frac{Q}{RT}\\right)';
      note = '稳态 Norton–Arrhenius 拟合；不适用于初生与第三阶段蠕变。';
      break;
    }
    case 'kirsch': {
      const st = t => p.sigma*(1-2*Math.cos(2*t*Math.PI/180));
      xs = range(0,360); ys = [xs.map(st)];
      xLabel = '孔缘角度 θ (°)'; yLabel = '环向应力 σθθ (MPa)';
      M('最大环向应力', 3*p.sigma, 'MPa');
      M('应力集中系数 K_t', 3);
      M('θ 处环向应力', st(p.theta), 'MPa');
      M('最小环向应力', -p.sigma, 'MPa');
      marks = [p.theta]; series = ['σθθ(θ)'];
      domain = {x:[0,360], y:[-1.12*p.sigma, 3.12*p.sigma]};
      relation = '\\sigma_{\\theta\\theta}(a,\\theta)=\\sigma_\\infty[1-2\\cos2\\theta]';
      note = '无限大板、圆孔、单轴远场拉伸；有限宽板需修正。';
      break;
    }
    case 'beam': {
      const I = (p.b/1000)*Math.pow(p.h/1000,3)/12;
      const EI = p.E*1e9*I, L = p.L;
      const def = x => { const xx = Math.min(x, L-x); return p.F*xx*(3*L*L-4*xx*xx)/(48*EI); };
      const maxDef = def(L/2);
      const maxStress = (p.F*L/4)*(p.h/2000)/I/1e6;
      const usable = maxDef/L <= 0.05 && L/(p.h/1000) >= 10;
      xs = range(0,L);
      ys = [xs.map(x => usable ? def(x)*1000 : Number.NaN)];
      xLabel = '梁跨度方向 x (m)'; yLabel = '挠度 δ (mm)';
      if (usable) {
        M('跨中挠度', maxDef*1000, 'mm');
        M('最大弯曲正应力', maxStress, 'MPa');
      } else {
        S('模型适用性', '超出小挠度假设');
        warning = '当前参数超出细长梁小挠度范围，线性公式不作为有效预测。';
      }
      M('挠跨比 δ/L', maxDef/L*100, '%');
      M('截面惯性矩 I', I*1e6, '×10⁻⁶ m⁴');
      M('弯曲应力/模量 σ/E', maxStress/(p.E*1000));
      marks = usable ? [L/2] : []; series = ['δ(x)'];
      domain = {x:[0,L], y:[0, Math.max(0.01, usable?maxDef*1000*1.12:1)]};
      relation = '\\delta_{\\max}=\\frac{FL^3}{48EI},\\quad I=\\frac{bh^3}{12}';
      note = '简支梁、跨中集中力、Euler–Bernoulli；δ/L≤5% 且 L/h≥10 才绘制。';
      break;
    }
    case 'buckling': {
      const bm = p.b/1000, hm = p.h/1000, A = bm*hm;
      const Ix = bm*Math.pow(hm,3)/12, Iy = hm*Math.pow(bm,3)/12;
      const P = I => L => Math.PI*Math.PI*p.E*1e9*I/(p.K*p.K*L*L)/1000; 
      xs = range(0.8,5);
      ys = [xs.map(P(Ix)), xs.map(P(Iy))];
      xLabel = '柱长 L (m)'; yLabel = 'Euler 临界荷载 (kN)';
      const px = P(Ix)(p.L), py = P(Iy)(p.L);
      M('绕 x 轴 P_cr', px, 'kN');
      M('绕 y 轴 P_cr', py, 'kN');
      M('弱轴临界荷载', Math.min(px,py), 'kN');
      M('有效长细比', p.K*p.L/Math.sqrt(Math.min(Ix,Iy)/A));
      M('临界压应力', Math.min(px,py)*1000/(A*1e6), 'MPa');
      marks = [p.L]; series = ['绕 x 轴','绕 y 轴'];
      const ymax = Math.max(P(Ix)(0.8), P(Iy)(0.8))*1.05;
      domain = {x:[0.8,5], y:[0, ymax]};
      relation = 'P_{cr}=\\frac{\\pi^2EI}{(KL)^2}';
      note = '理想直柱、线弹性；两方向端部约束系数相同，弱轴先失稳。';
      break;
    }
    case 'torsion': {
      const J = Math.PI*Math.pow(p.d/1000,4)/32;
      const tauMax = p.T*(p.d/2000)/J/1e6;
      const phiTot = p.T*p.L/(p.G*1e9*J)*180/Math.PI;
      const view = mode || 'tau';
      if (view === 'twist') {
        xs = range(0,p.L);
        ys = [xs.map(x => p.T*x/(p.G*1e9*J)*180/Math.PI)];
        xLabel = '轴向位置 x (m)'; yLabel = '扭转角 φ (°)';
        M('总扭转角', phiTot, '°');
        M('单位长度扭转角', phiTot/p.L, '°/m');
        M('表面最大切应力', tauMax, 'MPa');
        M('极惯性矩 J', J*1e8, '×10⁻⁸ m⁴');
        marks = [p.L]; series = ['φ(x)'];
        domain = {x:[0,p.L], y:[0, Math.max(phiTot*1.1, 0.01)]};
        relation = '\\varphi(x)=\\frac{Tx}{GJ}';
        note = '线弹性 Saint-Venant 扭转；剪切模量改变转角而不改变应力。';
      } else {
        xs = range(0,p.d/2);
        ys = [xs.map(r => p.T*(r/1000)/J/1e6)];
        xLabel = '截面半径 r (mm)'; yLabel = '切应力 τ (MPa)';
        M('表面最大切应力', tauMax, 'MPa');
        M('半半径处切应力', tauMax/2, 'MPa');
        M('极惯性矩 J', J*1e8, '×10⁻⁸ m⁴');
        marks = [p.d/2]; series = ['τ(r)'];
        domain = {x:[0,p.d/2], y:[0, Math.max(tauMax*1.1, 0.01)]};
        relation = '\\tau(r)=\\frac{Tr}{J},\\quad J=\\frac{\\pi d^4}{32}';
        note = '实心圆轴；剪应力与扭矩和半径成正比，与 G、L 无关（切变模量与轴长只影响扭转角）。';
      }
      break;
    }
    case 'composites': {
      const voigt = v => v*p.Ef+(1-v)*p.Em;
      const reuss = v => 1/(v/p.Ef+(1-v)/p.Em);
      xs = range(0,1);
      ys = [xs.map(voigt), xs.map(reuss)];
      xLabel = '纤维体积分数 V_f'; yLabel = '有效模量 (GPa)';
      M('Voigt 上界', voigt(p.v), 'GPa');
      M('Reuss 下界', reuss(p.v), 'GPa');
      M('上界/下界', voigt(p.v)/reuss(p.v));
      M('纤维承载比例', p.v*p.Ef/voigt(p.v));
      marks = [p.v]; series = ['Voigt 上界','Reuss 下界'];
      const ymax = Math.max(p.Ef, p.Em)*1.05;
      domain = {x:[0,1], y:[0, ymax]};
      relation = 'E_V=V_fE_f+(1-V_f)E_m,\\quad E_R=\\left(\\frac{V_f}{E_f}+\\frac{1-V_f}{E_m}\\right)^{-1}';
      note = '一维并联与串联的等应变、等应力极限；三维复合材料需由完整刚度或柔度张量确定界限。';
      break;
    }
    case 'thermal_stress': {
      const st = dT => -p.E*1e3*p.alpha*1e-6*dT;
      xs = range(-150,250); ys = [xs.map(st)];
      xLabel = '温度变化 ΔT (K)'; yLabel = '全约束热应力 σ (MPa)';
      M('热应力', st(p.dt), 'MPa');
      M('自由热应变', p.alpha*1e-6*p.dt);
      M('热应力/模量 |σ|/E', Math.abs(st(p.dt))/(p.E*1000));
      M('线膨胀系数 α', p.alpha, '×10⁻⁶/K');
      marks = [p.dt]; series = ['σ(ΔT)'];
      domain = {x:[-150,250]};
      relation = '\\sigma=-E\\alpha\\Delta T\\quad(\\varepsilon_{\\mathrm{total}}=0)';
      note = '一维完全约束、常 E 与 α、均匀温度；忽略屈服与蠕变松弛。';
      break;
    }
    default: throw new Error('Unknown model '+id);
    }
    return {xs, ys, xLabel, yLabel, metrics, marks, series, note, warning, domain, area, relation, zones, features};
  }
  host.MaterialLabPhysics = {compute, fnum, parisCycles, regularCoexistence};
  if (typeof module !== 'undefined' && module.exports) module.exports = {compute, fnum, parisCycles, regularCoexistence};
})(typeof window !== 'undefined' ? window : globalThis);
