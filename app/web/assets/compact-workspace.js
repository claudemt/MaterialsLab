
const $ = selector => document.querySelector(selector);
const make = (tag, className, text) => {
  const node=document.createElement(tag);if(className)node.className=className;
  if(text!==undefined)node.textContent=text;return node;
};
const pin=(node,properties)=>{if(node)for(const [name,value]of Object.entries(properties))node.style.setProperty(name,value,'important');};
const resize=()=>requestAnimationFrame(()=>{
  window.dispatchEvent(new Event('resize'));
  window.__msRequestSceneRender?.();
});
let instance;



function enhanceButtons(scope){
  for(const control of scope.querySelectorAll('div.chip,div.btn,div.tab,div.mbtn,div.tabbtn,div.mech,div.play-btn')){
    if(control.hasAttribute('role'))continue;
    control.setAttribute('role','button');control.tabIndex=0;
    control.addEventListener('keydown',event=>{
      if(event.target===control&&(event.key==='Enter'||event.key===' ')){
        event.preventDefault();control.click();
      }
    });
  }
}





const R=(id,label,readout,description)=>({kind:'range',id,label,readout,description});
const A=(selector,label,labels)=>({kind:'actions',selector,label,labels});
const S=(id,label,labels)=>({kind:'select',id,label,labels});
const contextProfiles={};
const profiles=(names,items)=>names.split(' ').forEach(name=>contextProfiles[name]=items);
profiles('perovskite',[R('temp-slider','T*',null,'示意归一化温度 T*，无 K 标定')]);
profiles('amorphous_rdf',[A('#tab-sro,#tab-mod','结构'),R('sl-dis','无序度')]);
profiles('hex_four_index',[A('#chip-dir,#chip-plane','指数',['晶向','晶面']),{kind:'range-set',items:[R('slider-s','s'),R('slider-l','l')]}]);
profiles('order_continuum',[A('#preset-in,#preset-gb,#preset-am','结构'),R('slider-rate','v')]);
profiles('miller_index_lab',[A('#t-tab0,#t-tab1,#t-tab2','指数',['标定','面间距','晶向夹角']),{kind:'range-set',items:[R('sl-x','x','#vx'),R('sl-h','h','#vh'),R('sl-ba','b/a','#vba')]}]);
profiles('pauling_radius_ratio',[R('rho-slider','r₊/r₋'),A('#btn-collapse','塌缩')]);
profiles('landau_order_parameter',[R('slider-t','T'),R('slider-e','E')]);
profiles('steel_four_routes',[A('#chip-anneal,#chip-normalize,#chip-quench,#chip-qt','工艺'),R('slider-r','冷速')]);
profiles('spinodal_vs_nucleation',[R('sl-T','T'),A('#chip-run','演化')]);
profiles('bain_strain_variants',[A('#stg-1,#stg-2,#stg-3','阶段',['内嵌胞','贝茵应变','变体']),{kind:'range-set',items:[R('sl-lam','λ'),R('sl-lam3','λ')]}]);
profiles('ttt_cct_cooling_path',[R('slider-rate','冷速'),A('#chip-play','冷却')]);
profiles('Burgers_edge_dislocation cross_slip extended_dislocation climb cross_slip_FR',[R('anim-slider','λ')]);
profiles('dislocation_loop_edge local_slip_and_screw_dislocation local_slip_and_mixed_dislocation dislocation_loop local_slip_and_edge_dislocation',[R('slip-slider','λ')]);
profiles('thompson_tetrahedron',[A('#tab-nota,#tab-vec,#tab-net','视图'),{...A('#p1,#p2,#p3','反应'),labelOnly:true}]);
profiles('diamond_structure',[A('#btn-full,#btn-tetra,#btn-ring','构型')]);
profiles('orbital_hybrid',[A('#btn-sp,#btn-sp2,#btn-sp3','杂化',['sp','sp²','sp³'])]);
profiles('H2O_hydrogen_bond',[A('#btn-dimer,#btn-tetra,#btn-void','构型')]);
profiles('atomic_orbitals',[S('orbital-select','轨道'),R('orbital-n','n','#n-value'),R('orbital-z','Z','#z-value')]);
profiles('metallic_bond',[A('#btn-normal,#btn-electric,#btn-slip','效应')]);
profiles('electron_configuration',[R('slider-z','Z'),{...A('#btn-play','填充'),view:1}]);
profiles('interatomic_potential',[R('slider-eps','ε'),R('slider-t','T')]);
profiles('energy_band',[R('gap-slider','E_g'),R('ef-slider','E_F'),R('temp-slider','T')]);
profiles('Bohr',[A('#element-chips > .chip','元素'),A('#btn-absorb,#btn-emit','跃迁',['吸收 ↑','发射 ↓'])]);
profiles('lcao_to_band',[A('#chip-v1,#chip-v2,#chip-vD','体系'),{kind:'range-set',items:[R('slider-r','R'),R('slider-s','S')]}]);
profiles('band_gap_optics',[A('#chip-transmit,#chip-emit,#chip-pv','过程',['透射','发光','能量']),R('slider-eg','E_g')]);
profiles('ionic_bond',[A('#btn-structure,#btn-coordination,#btn-fracture','构型')]);
profiles('vsepr',[A('#btn-linear,#btn-trigonal,#btn-tetrahedral,#btn-bipyramidal,#btn-octahedral','构型')]);
profiles('kirkendall_marker',[R('slider-r','D_A/D_B'),A('#btn-play','扩散')]);
profiles('random_walk_diffusion',[R('slider-step','n','#val-step'),R('slider-p','p','#val-p'),A('#chip-1d,#chip-2d','维数',['1D','2D']),A('#btn-play','演化')]);
profiles('vacancy_equilibrium',[R('slider-t','T'),R('slider-dh','ΔH_f'),{kind:'conditional-actions',items:[A('#view-g,#view-c','视图',['μᵥ','cᵥ'])]}]);
profiles('kroger_vink_builder',[{...R('slider-dens','n','#val-dens'),labelSource:'#dens-sym'}]);
profiles('csl_sigma',[R('slider-th','θ'),A('#chip-square,#chip-hex','点阵')]);
profiles('young_wetting_triangle',[A('#tab-0,#tab-1,#tab-2','界面',['接触角','热蚀沟','二面角']),{kind:'range-set',items:[R('sl-sv','γ_SV'),R('sl-ratio1','γ_GB/γ_S'),R('sl-ratio2','γ_SS/γ_SL')]}]);
profiles('read_shockley_wall',[R('slider-th','θ'),R('slider-a','A'),A('[data-view]','视图',['联动','晶界','能量'])]);
profiles('sintering_neck_source',[R('slider-T','T'),A('#chip-play','烧结')]);
profiles('phase_diagram_peritectic phase_diagram_binary phase_diagram_compound phase_diagram_peritectoid phase_diagram_isomorphous phase_diagram_monotectic phase_diagram_eutectoid phase_diagram_fe_c',[R('slider-c','c'),R('slider-t','T')]);
profiles('regular_solution_Gx',[R('slider-t','T'),R('slider-x','x')]);
profiles('g_vs_t_melting',[R('sl-tc','T'),A('#chip-cu,#chip-ice','材料',['Cu','H₂O'])]);
profiles('pt_clapeyron',[A('#pr-h2o,#pr-co2,#pr-cu','材料',['H₂O','CO₂','Cu']),R('sl-dv','ΔV')]);
profiles('thermal_activation_landscape',[R('slider-t','T'),R('slider-gb','ΔG‡'),R('slider-d','D'),A('#chip-play','跃迁')]);
profiles('gx_to_eutectic',[R('slider-t','T/Tₘ,A','#val-t','相对 A 组元熔点的归一化温度'),A('#btn-play','冷却')]);
profiles('mixing_lattice',[R('slider-t','T'),A('#chip-run','演化')]);
profiles('ellingham_nomograph',[R('slider-t','T'),R('slider-r','lg pO₂')]);
profiles('phase_diagram_ternary',[R('slider-t','T')]);
profiles('operando_xrd',[A('#chip-two,#chip-ss','相变'),R('slider-x','x')]);
profiles('bragg',[R('ang-slider','θ'),R('d-slider','d')]);
profiles('Scherrer',[R('d-slider','D / nm')]);
profiles('2D_reciprocal',[R('slider-a1','a₁'),R('slider-theta','θ')]);
profiles('3D_reciprocal',[R('sl-a','a'),R('sl-ga','γ')]);
profiles('Fourier_transform',[S('func-select','函数',['单缝','双缝','光栅','自定义']),R('param-slider','a')]);
profiles('Fourier_time_frequency',[R('w1-slider','ω₁'),R('w2-slider','ω₂')]);
profiles('powder_xrd',[R('lam-slider','λ'),R('d1-slider','d₁')]);
profiles('plane_group_17',[A('#tab-gen,#tab-id','模式',['生成','识别']),{kind:'conditional-actions',items:[A('#q-mm,#q-mg,#q-gg','群',['p2mm','p2mg','p2gg']),A('#p-sweater,#p-checker,#p-honey,#p-hbn','图案')]}]);
profiles('3D_crystal_system',[S('ml-cell-system','晶系'),R('sl-a','a')]);
profiles('base_face_center',[A('#btn-0,#btn-1,#btn-2,#btn-3,#btn-4','点阵')]);
profiles('2D_point_group',[A('#controls-bottom .chip','点群',['1','2','3','4','6','m','2mm','3m','4mm','6mm'])]);
profiles('stereographic_projection',[R('slider-rho','ρ','#val-rho'),R('slider-phi','φ','#val-phi')]);
profiles('2D_centering',[A('#btn-oblique,#btn-rectangular,#btn-square,#btn-hexagonal','点阵')]);
profiles('3D_Bravais_lattice',[A('#s-tri,#s-mono,#s-orth,#s-tet,#s-cub,#s-hex,#s-trig','晶系'),A('#c-P,#c-C,#c-I,#c-F','加心',['P','C','I','F'])]);
profiles('symmetry_operations',[A('#tab-cubic,#tab-tetragonal,#tab-orthorhombic','晶系'),{kind:'conditional-actions',items:[A('#panel-cubic button','对称元素'),A('#panel-tetragonal button','对称元素'),A('#panel-orthorhombic button','对称元素')]}]);
profiles('matrix_symmetry',[A('.preset-btns-container button','变换',['C₂ · 180°','C₄ · 90°','mᵧ','m_d']),A('#t-btn-reset','E',['↺ E'])]);
profiles('graphene',[A('#btn-structure,#btn-error,#btn-motif,#btn-lattice','构型')]);
profiles('4mm',[A('#chip-0,#chip-1,#chip-2,#chip-3,#chip-4,#chip-5,#chip-6,#chip-7','操作',['e','c','c²','c³','m','mc','mc²','mc³']),A('#btn-reset','E',['↺ E'])]);
profiles('2D_glide',[A('#btn-translation,#btn-mirror,#btn-glide','操作',['平移','镜面','滑移'])]);
profiles('tessellate',[A('#btn-3,#btn-4,#btn-6,#btn-5','多边形',['3','4','6','5'])]);
profiles('cayley_table',[A('#tab-a,#tab-b,#tab-c','操作',['乘法表','生成元','字串']),A('#btn-n3,#btn-n4','群',['D₃','D₄'])]);
profiles('restriction',[A('#controls-bottom .toggle-btn','旋转阶数',['1','2','3','4','6','5','7','8'])]);
profiles('translation',[A('#btn-0,#btn-1,#btn-2,#btn-3','维数',['0D','1D','2D','3D'])]);
profiles('2D_crystal_systems_symmetry',[A('#btn-oblique,#btn-rectangular,#btn-square,#btn-hexagonal','晶系'),R('slider-theta','θ / °')]);
profiles('sc-planes',[A('#btn-plane001,#btn-plane110,#btn-plane111','晶面',['(001)','(110)','(111)']),R('radius-slider','r')]);
profiles('nucleation_barrier',[R('slider-dt','ΔT'),R('slider-th','θ')]);
profiles('constitutional_undercooling',[A('#mtab-conc,#mtab-temp,#mtab-map','视图',['浓度','过冷','G–v']),R('slider-g','G'),R('slider-v','v')]);
profiles('dendrite_competition',[R('slider-psi','ψ'),A('#btn-play','生长')]);



const labContext={
  perovskite_tolerance:[[['ra','r_A'],['rb','r_B']],0,'t'],
  ellingham:[[['T','T'],['h','ΔH°']],2,'ΔG°'],
  born_lande:[[['r0','r₀'],['born','n']],0,'U_m'],
  vacancies:[[['T','T'],['hf','ΔH_f']],0,'c_v'],
  butler_volmer:[[['eta','η'],['j0','j₀']],0,'j'],
  cfse_d6:[[['delta','Δ₀/P']],0,'ΔE'],
  nernst:[[['logQ','lg Q'],['T','T']],0,'E'],
  morse:[[['D','D_e'],['a','a']],1,'k'],
  regular_solution:[[['T','T'],['x','x']],0,'ΔG_mix'],
  radius_ratio:[[['rplus','r₊'],['rminus','r₋']],1,'CN'],
  ionicity:[[['dchi','Δχ']],0,'P'],
  ion_transport:[[['conc','c'],['D','D']],0,'σ'],
  contact_angle:[[['sv','γ_SV'],['sl','γ_SL']],0,'θ'],
  scheil:[[['fs','f_s'],['k','k']],1,'c_L'],
  diffusivity:[[['T','T'],['t','t']],0,'D'],
  nucleation:[[['gamm','γ'],['dg','|Δg_v|']],0,'r*'],
  ysz_doping:[[['x','x']],0,'c_VO'],
  langmuir_adsorption:[[['p','p'],['K','K']],0,'θ'],
  bond_valence:[[['r','r'],['cn','CN']],0,'V'],
  hall_petch:[[['d','d'],['k','k']],0,'σ_y'],
  creep:[[['sigma','σ'],['T','T']],0,'ε̇'],
  cubic_E:[[['angle','θ'],['c44','C₄₄']],2,'E(θ)'],
  composites:[[['v','V_f'],['Ef','E_f']],0,'E_V'],
  buckling:[[['L','L'],['K','K']],2,'P_cr'],
  irwin:[[['a','a'],['sigma','σ']],0,'K_I'],
  thermal_stress:[[['dt','ΔT'],['alpha','α']],0,'σ'],
  poisson:[[['nu','ν'],['eps','ε₁']],0,'ε₂'],
  kirsch:[[['theta','θ'],['sigma','σ∞']],2,'σ_θθ'],
  schmid:[[['phi','φ'],['lam','λ']],1,'m'],
  mohr:[[['sx','σ_x'],['tau','τ_xy']],1,'σ₁'],
  torsion:[[['T','T'],['d','d']],0,'τ_max'],
  griffith:[[['a','a'],['gamma','γ']],0,'σ_c'],
  elastic_plastic:[[['eps','ε'],['sy','σ_y']],1,'σ'],
  beam:[[['F','F'],['L','L']],0,'δ_max'],
  fatigue_paris:[[['ds','Δσ'],['a0','a₀']],0,'a_c']
};

function authoredVisible(source) {
  if(!source)return false;
  
  
  for(let node=source;node&&!node.classList.contains('ml-compact-section');node=node.parentElement){
    if(node.hidden||node.classList.contains('hidden')||getComputedStyle(node).display==='none')return false;
  }
  return true;
}

function rangeReadout(source,config={}) {
  if(config.readout){const value=document.querySelector(config.readout);if(value)return value.textContent.trim();}
  const adjacent=[source.nextElementSibling,source.previousElementSibling];
  const value=adjacent.find(node=>node?.matches('output,.val-display,.slider-value,.ctrl-value,[id^="val-"],[id^="v-"],[id$="-val"],[id$="-value"]'))
    ||source.parentElement?.querySelector('output,.val-display,.slider-value,.ctrl-value');
  return value?.textContent.trim()||source.value;
}

function sourceLabel(source,config,index) {
  if(config.labels?.[index])return config.labels[index];
  if(source.classList.contains('pg-chip'))return source.id.replace('pg-btn-','');
  const semantic=source.querySelector('.ml-mode-name')||source.querySelector(':scope > span:not(.sub):not([hidden]),:scope > b,:scope > strong')||source;
  return (semantic.getAttribute('aria-label')||semantic.textContent).replace(/\s+/g,' ').trim();
}

function mountExperimentStrip(root,stage,plan) {
  const strip=make('div','ml-experiment-strip');strip.setAttribute('aria-label','实验');
  const controls=make('div','ml-context-controls');
  const reading=make('div','ml-context-reading');reading.setAttribute('aria-live','off');
  strip.append(controls,reading);stage.append(strip);
  const syncers=[];
  const model=location.pathname.split('/').pop().replace(/\.html$/,'');
  const lab=labContext[model];
  const items=lab?lab[0].map(([id,label])=>R(`p-${id}`,label)):(contextProfiles[model]||[]);
  const setText=(node,value)=>{if(node.dataset.contextText!==value){node.dataset.contextText=value;node.textContent=value;}};

  function mountRange(config,host=controls) {
    const field=make('div','ml-context-range');field.dataset.source=config.id;
    const label=make('label','',config.label);const value=make('output');
    value.setAttribute('data-no-math','1');
    const input=make('input');input.type='range';input.id=`ml-context-${config.id}`;label.htmlFor=input.id;
    const head=make('div','ml-context-range-head');head.append(label,value);field.append(head,input);host.append(field);
    input.addEventListener('input',()=>{
      const source=document.getElementById(config.id);if(!source)return;
      source.value=input.value;source.dispatchEvent(new Event('input',{bubbles:true}));
      value.textContent=rangeReadout(source,config);
    });
    input.addEventListener('change',()=>document.getElementById(config.id)?.dispatchEvent(new Event('change',{bubbles:true})));
    syncers.push(()=>{
      const source=document.getElementById(config.id);field.hidden=!authoredVisible(source);if(!source)return;
      for(const key of ['min','max','step','value'])if(input[key]!==source[key])input[key]=source[key];
      input.disabled=source.disabled;
      const symbol=config.labelSource&&document.querySelector(config.labelSource)?.textContent;if(symbol&&label.textContent!==symbol)label.textContent=symbol;
      const full=config.description||source.getAttribute('aria-label')||source.closest('.lab-control')?.querySelector('label')?.textContent||config.label;
      input.setAttribute('aria-label',full);field.title=full;
      const current=rangeReadout(source,config);if(value.textContent!==current)value.textContent=current;
    });
  }
  function mountSelect(config,host=controls) {
    const field=make('select','ml-context-select');field.setAttribute('aria-label',config.label);host.append(field);
    field.addEventListener('change',()=>{const source=document.getElementById(config.id);if(source){source.value=field.value;source.dispatchEvent(new Event('change',{bubbles:true}));}});
    let signature='';
    syncers.push(()=>{
      const source=document.getElementById(config.id);field.hidden=!authoredVisible(source);if(!source)return;
      const next=[...source.options].map(option=>option.value+option.textContent+option.disabled).join('|');
      if(next!==signature){signature=next;field.replaceChildren(...[...source.options].map((option,index)=>{const copy=make('option','',config.labels?.[index]||option.textContent);copy.value=option.value;copy.disabled=option.disabled;return copy;}));}
      field.value=source.value;field.disabled=source.disabled;field.title=config.label;
    });
  }
  function mountActions(config,host=controls,conditional=false) {
    const menu=make('details','ml-context-actions');const trigger=make('summary');
    trigger.title=config.label;trigger.setAttribute('aria-label',config.label);
    const options=make('div','ml-context-menu');options.setAttribute('role','group');options.setAttribute('aria-label',config.label);
    menu.append(trigger,options);host.append(menu);
    let sources=[],buttons=[],lastChosen;
    const activate=source=>{
      if(Number.isInteger(config.view))instance?.selectView(config.view);
      source.click();lastChosen=source;menu.open=false;queueMicrotask(sync);trigger.focus();
    };
    syncers.push(()=>{
      const next=[...document.querySelectorAll(config.selector)];
      menu.hidden=!next.length||(conditional&&!next.some(authoredVisible));
      if(next.length!==sources.length||next.some((node,index)=>node!==sources[index])){
        sources=next;buttons=sources.map((source,index)=>{
          const button=make('button');button.type='button';setText(button,sourceLabel(source,config,index));
          button.addEventListener('click',()=>activate(source));return button;
        });options.replaceChildren(...buttons);
      }
      sources.forEach((source,index)=>{
        const label=sourceLabel(source,config,index);setText(buttons[index],label);buttons[index].setAttribute('aria-label',label);
        const disabled=source.disabled||source.classList.contains('disabled')||source.classList.contains('dis')||source.getAttribute('aria-disabled')==='true';
        buttons[index].disabled=disabled;
        const selected=source.classList.contains('active')||source.classList.contains('on')||source.getAttribute('aria-selected')==='true';
        buttons[index].classList.toggle('active',selected);
        if(config.multi)buttons[index].setAttribute('aria-pressed',String(selected));
      });
      const active=sources.findIndex(node=>node.classList.contains('active')||node.classList.contains('on')||node.getAttribute('aria-selected')==='true');
      const chosen=active>=0?active:Math.max(0,sources.indexOf(lastChosen));
      const text=config.multi||config.labelOnly?config.label:sources[chosen]?sourceLabel(sources[chosen],config,chosen):config.label;
      setText(trigger,text);
      menu.classList.toggle('ml-single-action',sources.length===1);
      trigger.setAttribute('aria-label',config.label+'：'+text);
      trigger.setAttribute('aria-disabled',String(sources.length===1&&buttons[0]?.disabled));
    });
    trigger.addEventListener('click',event=>{
      if(sources.length===1){event.preventDefault();if(!buttons[0].disabled)activate(sources[0]);}
    });
    menu.addEventListener('toggle',()=>{if(menu.open)strip.querySelectorAll('details[open]').forEach(other=>{if(other!==menu)other.open=false;});});
    menu.addEventListener('keydown',event=>{
      if(event.key==='Escape'){menu.open=false;trigger.focus();event.stopPropagation();}
    });
  }
  for(const item of items){
    if(item.kind==='range')mountRange(item);
    else if(item.kind==='select')mountSelect(item);
    else if(item.kind==='actions')mountActions(item);
    else if(item.kind==='range-set')item.items.forEach(config=>mountRange(config));
    else if(item.kind==='conditional-actions')item.items.forEach(config=>mountActions(config,controls,true));
  }
  if(lab){
    const label=make('span','ml-context-reading-label',lab[2]);label.dataset.symbol=lab[2];
    const value=make('strong');value.setAttribute('data-no-math','1');reading.append(label,value);
    syncers.push(()=>{
      const metric=document.querySelectorAll('#lab-metrics .lab-metric')[lab[1]];
      reading.hidden=!metric;if(!metric)return;
      const current=metric.querySelector('.lab-metric-number')?.textContent||'';
      if(value.textContent!==current)value.textContent=current;
      const name=metric.querySelector('.lab-metric-name')?.textContent||lab[2];
      reading.title=name;
      const short=model==='torsion'&&name==='总扭转角'?'φ':model==='fatigue_paris'&&name==='断裂判据'?'判据':lab[2];
      
      
      if(label.dataset.symbol!==short){label.dataset.symbol=short;label.textContent=short;}
    });
  }else reading.hidden=true;
  function sync(){for(const run of syncers)run();}
  
  
  
  let suspended=false,parked=false,previous=0,raf=0;
  const active=()=>!suspended&&!parked&&!document.hidden;
  const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;};
  const tick=time=>{raf=0;if(!active())return;if(time-previous>125){previous=time;sync();}raf=requestAnimationFrame(tick);};
  const resume=()=>{stop();if(active()){sync();previous=performance.now();raf=requestAnimationFrame(tick);}};
  const pause=()=>{suspended=true;stop();};
  const unpause=()=>{suspended=false;resume();};
  const hide=()=>{parked=true;stop();};
  const show=()=>{parked=false;resume();};
  const visibility=()=>document.hidden?stop():resume();
  const eventSync=()=>{if(active())queueMicrotask(sync);};
  document.addEventListener('input',eventSync);document.addEventListener('click',eventSync);document.addEventListener('ml:parameters',eventSync);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('ml:pause',pause);window.addEventListener('ml:resume',unpause);
  window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);
  resume();
  root.dataset.contextProfile=items.length?'curated':'panel';
  return {strip,controls,dispose:()=>{parked=true;stop();
    document.removeEventListener('input',eventSync);document.removeEventListener('click',eventSync);document.removeEventListener('ml:parameters',eventSync);document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener('ml:pause',pause);window.removeEventListener('ml:resume',unpause);window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);
  }};
}



const secondaryGroups = {
  'interatomic_potential.html':'尺度与显示',
  'lcao_to_band.html':'轨道与预设',
  'band_gap_optics.html':'材料与显示',
  'hex_four_index.html':'显示与组合',
  'plane_group_17.html':'对称图谱',
  'sintering_neck_source.html':'通道与尺度',
  'mixing_lattice.html':'成分与显示',
  'ellingham_nomograph.html':'氧化线与显示',
  'nucleation_barrier.html':'晶胚与界面',
  'ttt_cct_cooling_path.html':'成分与组织',
  'spinodal_vs_nucleation.html':'动力学与显示',
  'random_walk_diffusion.html':'偏置与尺度',
  'g_vs_t_melting.html':'热力学参数',
  'young_wetting_triangle.html':'界面与显示',
  'constitutional_undercooling.html':'合金与视野',
  'thermal_activation_landscape.html':'驱动力与显示',
  'vacancy_equilibrium.html':'熵与显示',
  'kirkendall_marker.html':'显示',
  'steel_four_routes.html':'其他工艺'
};

function foldSecondaryControls(controls,label) {
  const nodes=[...controls.querySelectorAll(':scope > .mp-adv')];
  if(!nodes.length)return;
  const fold=make('details','ml-advanced-fold');
  const summary=make('summary','',label);
  const content=make('div','ml-advanced-content');
  controls.append(fold);fold.append(summary,content);content.append(...nodes);
  const sync=()=>fold.hidden=nodes.every(node=>node.hidden||node.classList.contains('hidden'));
  const observer=new MutationObserver(sync);
  for(const node of nodes)observer.observe(node,{attributes:true,attributeFilter:['class','hidden']});
  window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});sync();
}

function compactCrystalPresets(root) {
  const host=root.querySelector('.chip-group-sys');
  const chips=host&&['tri','mono','orth','tet','cub','hex','trig'].map(key=>host.querySelector(`#chip-${key}`));
  if(!host||chips.some(node=>!node))return;
  const chooser=make('select','ml-system-select');chooser.id='ml-cell-system';chooser.setAttribute('aria-label','晶系预设');
  chips.forEach(chip=>{const option=make('option','',chip.textContent);option.value=chip.id;chooser.append(option);});
  chooser.addEventListener('change',()=>chips.find(chip=>chip.id===chooser.value)?.click());
  const sync=()=>{const active=chips.find(chip=>chip.classList.contains('active'));if(active)chooser.value=active.id;};
  const observer=new MutationObserver(sync);observer.observe(host,{subtree:true,attributes:true,attributeFilter:['class']});
  window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
  host.before(chooser);const camera=host.querySelector('#btn-cam-toggle');if(camera)host.before(camera);
  host.hidden=true;sync();
  const stack=root.querySelector('.slider-stack');if(!stack)return;
  const dimensions=[...stack.children].slice(0,3);
  const angles=[...stack.children].slice(3);
  if(dimensions.length!==3||angles.length!==3)return;
  const tabs=make('div','ml-metric-tabs');
  const panels=[dimensions,angles].map((rows,index)=>{
    const pane=make('div','ml-metric-group');pane.id=`ml-panel-metric-${index}`;pane.append(...rows);return pane;
  });
  stack.append(tabs,...panels);
  const small=matchMedia('(max-width:760px)');let active=0;
  const apply=()=>{
    panels.forEach((pane,index)=>{
      pane.hidden=small.matches&&active!==index;
      pane.setAttribute('role',small.matches?'tabpanel':'group');
      pane.setAttribute('aria-labelledby',`ml-tab-metric-${index}`);
    });mark(`metric-${active}`);
  };
  const mark=accessibleTabs(tabs,[{id:'metric-0',label:'a · b · c'},{id:'metric-1',label:'α · β · γ'}],id=>{active=Number(id.slice(-1));apply();},'晶胞度量');
  small.addEventListener('change',apply);window.addEventListener('pagehide',()=>small.removeEventListener('change',apply),{once:true});apply();
}

function accessibleTabs(host,items,onSelect,label) {
  host.setAttribute('role','tablist');host.setAttribute('aria-label',label);
  const buttons=items.map(({id,label:text})=>{
    const button=make('button','ml-compact-tab',text);button.type='button';
    button.id=`ml-tab-${id}`;button.dataset.panel=id;
    button.setAttribute('role','tab');button.setAttribute('aria-controls',`ml-panel-${id}`);
    button.addEventListener('click',()=>onSelect(id));host.append(button);return button;
  });
  host.addEventListener('keydown',event=>{
    const index=buttons.indexOf(document.activeElement);if(index<0)return;
    let next=index;
    if(event.key==='ArrowRight')next=(index+1)%buttons.length;
    else if(event.key==='ArrowLeft')next=(index+buttons.length-1)%buttons.length;
    else if(event.key==='Home')next=0;
    else if(event.key==='End')next=buttons.length-1;
    else return;
    event.preventDefault();onSelect(items[next].id);buttons[next].focus();
  });
  return id=>buttons.forEach(button=>{
    const selected=button.dataset.panel===id;
    button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
  });
}

function frame(node,{display,scroll=false}={}) {
  node.classList.add('ml-compact-frame');
  const properties={position:'relative',inset:'auto',width:'100%',height:'100%',
    'min-width':'0','min-height':'0','max-width':'none','max-height':'none',
    margin:'0','grid-column':'auto','grid-row':'auto','box-sizing':'border-box',overflow:scroll?'auto':'hidden'};
  if(display)properties.display=display;
  pin(node,properties);
}

function mountInspector(root,strip,groups) {
  const inspector=make('aside','ml-compact-inspector');
  inspector.setAttribute('aria-label','模型面板');inspector.id='ml-inspector';
  const head=make('div','ml-compact-inspector-head');
  const section=make('select','ml-compact-section-select');
  section.setAttribute('aria-label','面板内容');
  const close=make('button','ml-compact-close','×');close.type='button';
  close.title='收起面板';close.setAttribute('aria-label','收起面板');
  const body=make('div','ml-compact-inspector-body');
  const panels=new Map();
  const entries=[['parameters','参数'],['data','数据'],['theory','理论']]
    .filter(([key])=>groups[key]?.length);
  for(const [key]of entries) {
    const pane=make('section','ml-compact-pane');pane.id=`ml-panel-${key}`;
    pane.setAttribute('aria-label',entries.find(entry=>entry[0]===key)[1]);
    for(const node of groups[key]){
      node.classList.add('ml-compact-section');
      pin(node,{position:'relative',inset:'auto',width:'100%',height:'auto','min-width':'0','min-height':'0',
        'max-width':'none','max-height':'none',margin:'0','grid-column':'auto','grid-row':'auto','flex':'0 0 auto',overflow:'auto','box-sizing':'border-box',padding:'0',border:'0',background:'transparent','box-shadow':'none'});
      pane.append(node);
    }
    panels.set(key,pane);body.append(pane);
  }
  let current=entries[0]?.[0]||'parameters';
  let opened=false;
  const toggle=make('button','ml-compact-inspector-toggle','⋯');toggle.type='button';
  toggle.title='全部参数、数据与理论';toggle.setAttribute('aria-label','全部参数、数据与理论');
  toggle.setAttribute('aria-controls',inspector.id);
  for(const [id,label]of entries){const option=make('option','',label);option.value=id;section.append(option);}
  function apply(){
    root.classList.toggle('ml-inspector-open',opened);
    inspector.inert=!opened;
    toggle.setAttribute('aria-expanded',String(opened));
    for(const [key,pane]of panels){pane.hidden=key!==current;pane.inert=key!==current;}
    section.value=current;
  }
  function select(id){if(panels.has(id))current=id;opened=true;apply();}
  section.addEventListener('change',()=>select(section.value));
  close.addEventListener('click',()=>{opened=false;apply();toggle.focus();});
  toggle.addEventListener('click',()=>{opened=!opened;apply();});
  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&opened){opened=false;apply();toggle.focus();}});
  head.append(section,close);inspector.append(head,body);root.append(inspector);strip.append(toggle);
  apply();
  return {select,getState:()=>({panel:current,open:opened}),dispose:()=>{}};
}

function setPrimaryViews(stage,views) {
  const viewport=make('div','ml-compact-viewport');viewport.id='ml-primary-viewport';
  const pages=views.map(({node,label},index)=>{
    const pane=make('section','ml-compact-view');pane.id=`ml-panel-view-${index}`;
    pane.setAttribute('role','tabpanel');pane.setAttribute('aria-label',label);
    pane.append(node);viewport.append(pane);return pane;
  });
  let mark=()=>{};
  function select(index){
    pages.forEach((pane,i)=>{
      
      
      pane.classList.toggle('ml-view-active',index===i);pane.inert=index!==i;
      pane.setAttribute('aria-hidden',String(index!==i));
    });mark(`view-${index}`);resize();
  }
  if(views.length>1){
    const tabs=make('div','ml-compact-view-tabs');
    mark=accessibleTabs(tabs,views.map((v,i)=>({id:`view-${i}`,label:v.label})),id=>select(Number(id.slice(5))),'可视化视图');
    stage.append(tabs);
  }
  stage.append(viewport);select(0);
  return select;
}

function makeLab(root) {
  const chart=root.querySelector('.lab-chart-panel');
  const controls=root.querySelector('.lab-control-panel');
  if(!chart||!controls)return null;
  const groups={parameters:[],data:[],theory:[]};
  for(const node of [...controls.children]){
    if(node.matches('.lab-metrics'))groups.data.push(node);
    else if(node.matches('.lab-effects,.lab-relation'))groups.theory.push(node);
    else if(node.matches('.lab-panel-head')){
      const reset=node.querySelector('#lab-reset');if(reset)groups.parameters.push(reset);
      node.hidden=true;
    }else groups.parameters.push(node);
  }
  const reading=root.querySelector('.lab-reading');
  if(reading){reading.open=true;reading.querySelector(':scope > summary')?.setAttribute('hidden','');groups.theory.push(reading);}
  const foot=chart.querySelector('.lab-chart-foot');if(foot)groups.theory.unshift(foot);
  frame(chart,{display:'flex'});pin(chart,{'flex-direction':'column',padding:'8px',gap:'8px'});
  const inner=chart.querySelector('.lab-chart-inner'),coupled=inner?.classList.contains('lab-coupled');
  if(inner&&!coupled)pin(inner,{display:'flex','flex-direction':'column',flex:'1 1 auto','min-height':'0','min-width':'0',overflow:'hidden'});
  const plot=chart.querySelector('.lab-chart-frame');if(plot&&!coupled)pin(plot,{flex:'1 1 0',height:'auto','min-height':'0','max-height':'none',padding:'0',overflow:'hidden'});
  const svg=chart.querySelector('#lab-chart');if(svg)pin(svg,{height:'100%',width:'100%','min-height':'0','max-height':'none'});
  const figure=chart.querySelector('#lab-figure');if(figure&&!coupled)pin(figure,{'min-height':'0','max-height':'36%',overflow:'auto','flex':'0 1 auto'});
  const views=[{node:chart,label:'图形'}];
  return {groups,views};
}

function makeLegacy(root,{embedded=false}={}) {
  const groups={parameters:[],data:[],theory:[]};
  const filename=location.pathname.split('/').pop();
  root.dataset.compactModel=filename.replace(/\.html$/,'');
  if(secondaryGroups[filename])root.dataset.compactSecondary='true';
  const controlNodes=[...root.querySelectorAll('#controls-bottom,#controls,#ctrl-panel')];
  if(!controlNodes.length)return null;
  groups.parameters.push(...controlNodes);
  for(const node of root.querySelectorAll('#status-panel'))groups.data.push(node);
  for(const node of root.querySelectorAll('#formula-panel'))groups.theory.push(node);
  if(root.querySelector('#pg-container .pg-sys')){
    const host=root.querySelector('#pg-container');
    const systems=[...host.querySelectorAll(':scope > .pg-sys')];
    const chooser=make('select','ml-system-select');chooser.id='ml-crystal-system';chooser.setAttribute('aria-label','晶系');
    systems.forEach((system,index)=>{const option=make('option','',system.querySelector('.pg-sys-name')?.textContent||String(index+1));option.value=String(index);chooser.append(option);});
    const sync=()=>{
      const active=systems.findIndex(node=>node.querySelector('.pg-chip.active'));
      const current=active>=0?active:Number(chooser.value)||0;chooser.value=String(current);
      systems.forEach((node,index)=>node.hidden=index!==current);
    };
    chooser.addEventListener('change',()=>systems[Number(chooser.value)]?.querySelector('.pg-chip')?.click());
    host.querySelector('.pg-intro')?.remove();host.prepend(chooser);
    for(const row of systems)row.querySelector('.pg-sys-name')?.setAttribute('hidden','');
    const observer=new MutationObserver(sync);observer.observe(host,{subtree:true,attributes:true,attributeFilter:['class']});
    window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});sync();
    const body=root.querySelector('.pg-body');if(body)groups.data.push(body);
    for(const node of root.querySelectorAll('.pg-body > .pg-note,.pg-body > .pg-gen,.pg-body > .pg-ops-wrap'))groups.theory.push(node);
  }
  const views=[];
  if(root.querySelector('#panel-pt')){
    for(const [id,label]of [['panel-pt','周期表'],['panel-orb','轨道'],['panel-trend','趋势']]){
      const node=root.querySelector(`#${id}`);if(node){frame(node,{display:'flex',scroll:true});views.push({node,label});}
    }
    const oldTabs=root.querySelector('#mob-tabs');if(oldTabs)pin(oldTabs,{display:'none'});
  }else if(filename==='cayley_table.html'){
    
    
    
    const stage=root.querySelector('#stage');
    const graph=stage?.querySelector('#graph-wrapper');
    const table=stage?.querySelector('.tbl-card');
    if(!stage||!graph||!table)return null;
    frame(stage,{display:'grid'});stage.classList.add('ml-cayley-stage','ml-paired-stage');
    frame(graph);graph.classList.add('ml-cayley-geometry');
    const task=make('div','ml-experiment-task ml-cayley-task');stage.append(task);
    table.classList.add('mode-a');task.append(table);
    for(const id of ['card-b1','card-b2']){const card=root.querySelector('#'+id);if(card)task.append(card);}
    enhanceButtons(task);
    views.push({node:stage,label:'群运算'});
  }else if(filename==='kroger_vink_builder.html'){
    const graph=root.querySelector('#graph-wrapper'),equation=root.querySelector('#eq-zone');
    if(!graph||!equation)return null;
    const stage=make('div','ml-paired-stage ml-defect-stage');
    const task=make('div','ml-experiment-task ml-defect-task');
    frame(stage,{display:'grid'});frame(graph);stage.append(graph,task);task.append(equation);
    views.push({node:stage,label:'缺陷反应'});
  }else {
    const stage=root.querySelector(':scope > #stage');
    const graph=stage?.querySelector(':scope > #graph-wrapper')||root.querySelector('#graph-wrapper,#board-wrapper,#canvas-area,#canvas-wrap,#graph-container,#canvas-container');
    const primary=graph||stage;
    if(!primary)return null;
    const computed=getComputedStyle(primary).display;
    frame(primary,{display:computed==='grid'?'grid':computed==='flex'?'flex':'block'});
    views.push({node:primary,label:'图形'});
    if(stage&&graph){
      for(const node of [...stage.children].filter(n=>n!==graph)){frame(node,{scroll:true});views.push({node,label:node.classList.contains('tbl-card')?'乘法表':'分析'});}
    }
    const equation=root.querySelector('#eq-zone');if(equation){frame(equation,{scroll:true});views.push({node:equation,label:'反应式'});views[0].label='晶格';}
    const viewTabs=root.querySelector('#left-col > #tab-row');if(viewTabs)groups.parameters.unshift(viewTabs);
    
    
    if(primary.id==='graph-wrapper'&&primary.querySelector('#canvas-a'))primary.classList.add('ml-fourier-grid');
  }
  for(const header of root.querySelectorAll('#header')){
    for(const node of header.querySelectorAll('button,select,input,a[href]'))if(!node.closest('#lang-toggle,#theme-toggle')&&(!embedded||!node.matches('a[href]')))groups.parameters.push(node);
  }
  
  
  for(const panel of groups.data){
    for(const child of [...panel.children]){
      if(child.matches('.status-desc,.goal,.goal-box,.teach,.note,.hint,.formula-strip,.mp-more')&&!child.querySelector('input,select,button,canvas'))groups.theory.push(child);
    }
  }
  
  for(const controls of controlNodes){
    for(const node of controls.querySelectorAll(':scope > .readout,:scope > .rail-facts,:scope > .ro-grid')){
      if(!node.querySelector('input,select,button,[role=button]'))groups.data.push(node);
    }
    for(const node of controls.querySelectorAll(':scope > .rp-block,:scope > .note,:scope > .hint,:scope > .ctrl-note')){
      if(node.querySelector('input,select,button'))continue;
      groups[node.querySelector('.rp-grid')?'data':'theory'].push(node);
    }
    
    
    for(const button of controls.querySelectorAll('button.toggle-btn')){
      const secondary=button.querySelector(':scope > span.sub');
      const first=button.firstElementChild;
      if(secondary&&first!==secondary&&/^t-btn-(m\d+|view)$/.test(first?.id||'')){
        first.hidden=true;secondary.classList.add('ml-mode-name');
      }
    }
    enhanceButtons(controls);
    for(const caption of controls.querySelectorAll('.tabbtn > small'))caption.hidden=true;
    if(secondaryGroups[filename])foldSecondaryControls(controls,secondaryGroups[filename]);
  }
  if(filename==='3D_crystal_system.html')compactCrystalPresets(root);
  if(filename==='mixing_lattice.html'){
    const row=root.querySelector('#row-x'),input=row?.querySelector('input');
    if(input){
      const sync=()=>{input.disabled=row.classList.contains('off');row.setAttribute('aria-disabled',String(input.disabled));};
      const observer=new MutationObserver(sync);observer.observe(row,{attributes:true,attributeFilter:['class']});
      window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});sync();
    }
  }
  return {groups,views};
}

export function mountCompactWorkspace({embedded=new URLSearchParams(location.search).get('studio')==='1'}={}) {
  if(instance)return instance;
  if(!/\/models\//.test(location.pathname))return null;
  const root=$('#app-layout')||$('.lab-shell');if(!root)return null;
  const plan=root.matches('.lab-shell')?makeLab(root):makeLegacy(root,{embedded});if(!plan)return null;
  document.documentElement.classList.add('ml-compact-document');
  document.body.classList.add('ml-compact-model');
  document.body.style.setProperty('--toolbar-h',embedded?'0px':'44px');
  const css=make('link');css.rel='stylesheet';css.href=new URL('./compact-workspace.css',import.meta.url).href;
  css.addEventListener('load',resize,{once:true});document.head.append(css);
  const originalChildren=[...root.children];root.classList.add('ml-compact-root');root.dataset.embedded=String(embedded);
  pin(root,{position:'fixed',inset:embedded?'0':'44px 0 0',display:'grid','grid-template-columns':'minmax(0,1fr)',
    'grid-template-rows':'minmax(0,1fr)',width:'100%',height:embedded?'100dvh':'calc(100dvh - 44px)',
    'min-width':'0','min-height':'0','max-width':'none','max-height':'none',margin:'0',padding:'0',gap:'0',overflow:'hidden'});
  
  
  root.style.removeProperty('grid-template-columns');root.style.removeProperty('grid-template-rows');
  const stage=make('section','ml-compact-stage');stage.id='ml-stage';stage.setAttribute('aria-label','可视化');
  const selectView=setPrimaryViews(stage,plan.views);root.append(stage);
  const context=mountExperimentStrip(root,stage,plan);
  const inspector=mountInspector(root,context.strip,plan.groups);
  for(const node of originalChildren){
    if(node.parentNode===root){node.classList.add('ml-compact-retired');pin(node,{display:'none'});node.inert=true;}
  }
  
  if(embedded){for(const node of document.querySelectorAll('#site-bar'))pin(node,{display:'none'});}
  else {
    const bar=$('#site-bar');if(bar){bar.classList.add('ml-compact-sitebar');
      const title=bar.querySelector('.site-bar-title');const source=$('#t-title')||$('h1');
      if(title&&source){
        const titleParts=[...source.querySelectorAll(':scope > #t-title-a,:scope > #t-title-b')];
        title.textContent=(titleParts.length?titleParts.map(n=>n.textContent).join(''):source.textContent).trim();
      }
      
      const nav=bar.querySelector('.site-bar-actions');if(nav){
        const menu=make('details','ml-compact-links');const summary=make('summary','','⋯');summary.title='相关页面';summary.setAttribute('aria-label','相关页面');menu.append(summary);
        const panel=make('div','ml-compact-links-panel');menu.append(panel);
        const arrange=()=>{for(const link of [...nav.querySelectorAll(':scope > a')])panel.append(link);};arrange();nav.prepend(menu);
        const observer=new MutationObserver(arrange);observer.observe(nav,{childList:true});
        window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
      }
    }
  }
  
  
  
  document.addEventListener('click',event=>{
    const action=event.target.closest?.('button,.chip,.btn,[role=button]');
    if(!action)return;
    const label=(action.getAttribute('aria-label')||action.textContent||'').trim();
    if(action.matches('#pg-reset,[onclick*="resetView("]')||['复位视角','重置视角','重设视角'].includes(label)){
      window.__mse3dSpin?.resetUp?.();
      queueMicrotask(()=>window.__msRequestSceneRender?.());
    }
  },true);
  instance={...inspector,selectView,root,dispose:()=>{inspector.dispose();context.dispose();},getLayout:()=>({family:root.id==='app-layout'?'scene':'quantitative',views:plan.views.map(v=>v.label),context:root.dataset.contextProfile,...inspector.getState()})};
  window.MaterialsLabCompact=instance;resize();return instance;
}
