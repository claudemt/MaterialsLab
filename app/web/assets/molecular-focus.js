
import {molecularCharacters,numberLabel,characterBars,permutationPlot} from './symmetry-analysis.js';
const $=selector=>document.querySelector(selector);
function mount(){
 const shell=$('.mol-shell'),content=$('#mol-content'),workspace=$('.mol-workspace'),stage=$('.mol-stage-section'),inspector=$('.mol-operations'),index=$('.mol-index');
 if(!shell||!content||!workspace||!stage||!inspector||!index)return;
 const media=matchMedia('(max-width:760px)');let drawerOpen=false,appearanceOpen=false,indexOpen=false,detail='action',moleculeKey='',latest=null,analysisKey='',lastInspectorLayout=false;
 const heading=$('.mol-heading'),badge=$('#mol-group-badge'),tools=$('.mol-stage-tools'),stageHead=$('.mol-stage-head'),footer=$('.mol-stage-footer');
 const metrics=$('.mol-geometry-metrics'),extra=$('.mol-metrics-extra'),matrix=$('.mol-operator-detail'),track=$('.mol-track-head'),permutation=$('#mol-permutation'),repr=$('#mol-repr');
 const opHead=$('.mol-panel-heading'),opButtons=$('#mol-operations'),play=$('#mol-play-op'),operationCount=$('#mol-operation-count');
 const toolbar=document.createElement('div');toolbar.className='mf-toolbar';
 const picker=document.createElement('button');picker.type='button';picker.id='mf-picker';picker.className='mf-picker';picker.textContent='分子';picker.setAttribute('aria-controls','mf-index');picker.setAttribute('aria-label','选择分子');index.id='mf-index';
 const appearanceButton=document.createElement('button');appearanceButton.type='button';appearanceButton.className='mf-icon mf-appearance-toggle';appearanceButton.textContent='◈';appearanceButton.title='显示设置';appearanceButton.setAttribute('aria-label','显示设置');appearanceButton.setAttribute('aria-controls','mf-appearance');
 const drawerButton=document.createElement('button');drawerButton.type='button';drawerButton.className='mf-icon mf-toggle';drawerButton.textContent='Q';drawerButton.title='操作矩阵与原子置换';drawerButton.setAttribute('aria-label','操作矩阵与原子置换');drawerButton.setAttribute('aria-controls','mf-inspector');
 const taskTabs=document.createElement('div');taskTabs.className='mf-task-tabs';taskTabs.setAttribute('role','group');taskTabs.setAttribute('aria-label','分子研究');
 for(const [value,label]of [['action','操作'],['bond','测量'],['representation','表示']]){const button=document.createElement('button');button.type='button';button.dataset.mfTask=value;button.textContent=label;taskTabs.append(button);}
 const toolbarTools=document.createElement('div');toolbarTools.className='mf-toolbar-tools';toolbarTools.append(appearanceButton,drawerButton);toolbar.append(picker,badge,taskTabs,toolbarTools);content.prepend(toolbar);
 heading.hidden=true;stageHead.hidden=true;
 const source=document.createElement('div');source.hidden=true;source.className='mf-source';source.append(opButtons,opHead);shell.append(source);
 const operationDock=document.createElement('section');operationDock.className='mf-operation-dock';operationDock.setAttribute('aria-label','当前对称操作');
 const operation=document.createElement('select');operation.id='mf-operation';operation.setAttribute('aria-label','对称操作');
 play.textContent='▷';play.title='播放 / 暂停';play.setAttribute('aria-label','播放对称操作');
 const progress=document.createElement('input');progress.type='range';progress.id='mf-progress';progress.min='0';progress.max='1';progress.step='.001';progress.value='0';progress.disabled=true;progress.setAttribute('aria-label','变换进度');
 const progressValue=document.createElement('output');progressValue.className='mf-progress-value';progressValue.htmlFor='mf-progress';progressValue.textContent='0%';
 const transport=document.createElement('div');transport.className='mf-transport';transport.append(operation,play,progress,progressValue);
 const correspondence=document.createElement('div');correspondence.className='mf-correspondence';
 const tracking=$('#mol-track');tracking.setAttribute('aria-label','追踪原子');
 const mapping=document.createElement('output');mapping.className='mf-mapping-target';mapping.setAttribute('aria-label','映射目标');
 const character=document.createElement('button');character.type='button';character.className='mf-character';character.title='位移与振动特征标';character.setAttribute('aria-label','查看位移与振动特征标');
 correspondence.append(tracking,mapping,character);operationDock.append(correspondence,transport);stage.append(operationDock);
 const display=$('#mol-display-mode');
 const appearance=document.createElement('section');appearance.id='mf-appearance';appearance.className='mf-appearance';appearance.setAttribute('aria-label','显示设置');appearance.hidden=true;
 const repeatLabel=document.createElement('label');repeatLabel.className='mol-checkbox';
 const repeat=document.createElement('input');repeat.id='mf-repeat';repeat.type='checkbox';repeatLabel.append(repeat,' 循环');footer.append(repeatLabel);
 appearance.append(display,$('#mol-projection'),footer);shell.append(appearance);
 const viewRail=document.createElement('div');viewRail.className='mf-view-rail';viewRail.setAttribute('aria-label','视角');
 const reset=$('#mol-reset-view');reset.textContent='↺';reset.title='复位视角';reset.setAttribute('aria-label','复位视角');viewRail.append($('#mol-zoom-in'),$('#mol-zoom-out'),reset);stage.append(viewRail);tools.hidden=true;
 const head=document.createElement('div');head.className='mf-panel-head';
 const detailSelect=document.createElement('select');detailSelect.id='mf-detail-view';detailSelect.setAttribute('aria-label','测量与表示内容');detailSelect.innerHTML='<option value="bond">键长</option><option value="angle">键角</option><option value="torsion">二面角</option><option value="action">Q(g)</option><option value="representation">振动表示</option>';
 const close=document.createElement('button');close.type='button';close.className='mf-icon mf-close';close.textContent='×';close.setAttribute('aria-label','关闭测量与表示');head.append(detailSelect,close);
 const panes={};for(const key of ['bond','angle','torsion','action','representation']){const pane=document.createElement('div');pane.className='mf-pane';pane.dataset.mfPane=key;panes[key]=pane;}
 panes.bond.append(metrics);panes.angle.append($('#mol-angle').closest('.mol-metrics-line'));panes.torsion.append($('#mol-torsion').closest('.mol-metrics-line'));extra.remove();
 const cycles=document.createElement('div');cycles.className='mf-cycles';cycles.setAttribute('aria-label','置换循环');
 const permutationMatrix=document.createElement('div');permutationMatrix.className='mf-permutation-matrix';
 track.remove();panes.action.append(matrix,cycles,permutationMatrix);permutation.hidden=true;panes.action.append(permutation);
 const equation=document.createElement('p');equation.className='mf-repr-equation';equation.textContent='Γvib = Γ3N − Γtrans − Γrot';
 const characters=document.createElement('div');characters.className='mf-characters';
 const charFormula=document.createElement('p');charFormula.className='mf-character-formula';
 const reprState=document.createElement('p');reprState.className='mf-repr-state';
 const theoryLink=document.createElement('a');theoryLink.className='mf-theory-link';theoryLink.href='../docs/molecular-point-groups.html';theoryLink.textContent='推导';panes.representation.append(equation,characters,charFormula,repr,reprState,theoryLink);
 inspector.id='mf-inspector';inspector.setAttribute('aria-label','测量与表示');inspector.replaceChildren(head,...Object.values(panes));
 const backdrop=document.createElement('button');backdrop.type='button';backdrop.className='mf-backdrop';backdrop.setAttribute('aria-label','关闭浮层');backdrop.hidden=true;shell.append(backdrop);
 const closeIndex=document.createElement('button');closeIndex.type='button';closeIndex.className='mf-icon mf-close-index';closeIndex.textContent='×';closeIndex.setAttribute('aria-label','关闭分子选择');$('.mol-index-head').append(closeIndex);$('#mol-index-toggle').hidden=true;
 function apply({reframe=true}={}){
  const reserved=drawerOpen&&!media.matches,layoutChanged=reserved!==lastInspectorLayout;lastInspectorLayout=reserved;
  shell.dataset.inspector=drawerOpen?'open':'closed';shell.dataset.panel=detail;shell.dataset.index=indexOpen?'open':'closed';
  inspector.hidden=!drawerOpen;appearance.hidden=!appearanceOpen;index.hidden=!indexOpen;detailSelect.value=detail;
  for(const [key,pane]of Object.entries(panes))pane.hidden=key!==detail;
  drawerButton.setAttribute('aria-expanded',String(drawerOpen));appearanceButton.setAttribute('aria-expanded',String(appearanceOpen));picker.setAttribute('aria-expanded',String(indexOpen));
  for(const button of taskTabs.querySelectorAll('button'))button.setAttribute('aria-pressed',String(drawerOpen&&(button.dataset.mfTask===detail||button.dataset.mfTask==='bond'&&['angle','torsion'].includes(detail))));
  backdrop.hidden=!(indexOpen||(drawerOpen&&media.matches));
  if(layoutChanged&&reframe)window.Mol3D?.reset({preserveDirection:true,preserveTarget:true});
 }
 function showIndex(open){indexOpen=open;drawerOpen=false;appearanceOpen=false;apply();if(open)$('#mol-search').focus();}
 picker.addEventListener('click',()=>showIndex(!indexOpen));closeIndex.addEventListener('click',()=>{showIndex(false);picker.focus();});
 index.addEventListener('click',event=>{if(event.target.closest('[data-mol]'))showIndex(false);});
 drawerButton.addEventListener('click',()=>{if(drawerOpen&&detail==='action'){drawerOpen=false;apply();}else showDetail('action');});
 function showDetail(value){detail=value;drawerOpen=true;appearanceOpen=false;indexOpen=false;apply();}
 taskTabs.addEventListener('click',event=>{const button=event.target.closest('[data-mf-task]');if(button){const value=button.dataset.mfTask;if(drawerOpen&&detail===value){drawerOpen=false;apply();}else showDetail(value);}});
 character.addEventListener('click',()=>showDetail('representation'));
 cycles.addEventListener('click',event=>{const button=event.target.closest('[data-track]');if(button)window.dispatchEvent(new CustomEvent('ms:mol-pick',{detail:{atom:Number(button.dataset.track)}}));});
 permutationMatrix.addEventListener('click',event=>{const cell=event.target.closest('[data-track]');if(cell)window.dispatchEvent(new CustomEvent('ms:mol-pick',{detail:{atom:Number(cell.dataset.track)}}));});
 permutationMatrix.addEventListener('keydown',event=>{const cell=event.target.closest('[data-track]');if(cell&&['Enter',' '].includes(event.key)){event.preventDefault();window.dispatchEvent(new CustomEvent('ms:mol-pick',{detail:{atom:Number(cell.dataset.track)}}));}});
 appearanceButton.addEventListener('click',()=>{appearanceOpen=!appearanceOpen;drawerOpen=false;indexOpen=false;apply();});
 detailSelect.addEventListener('change',()=>{detail=detailSelect.value;apply();});
 close.addEventListener('click',()=>{drawerOpen=false;apply();drawerButton.focus();});
 backdrop.addEventListener('click',()=>{indexOpen=false;drawerOpen=false;appearanceOpen=false;apply();});
 operation.addEventListener('change',()=>opButtons.querySelector('[data-op="'+operation.value+'"]')?.click());
 progress.addEventListener('input',()=>{
  const value=Number(progress.value),op=latest?.molecule.operations[latest.selection.op];
  if(!op)return;
  if(!window.__molPlayback?.available)window.dispatchEvent(new CustomEvent('ms:mol-play',{detail:{Q:op.Q,det:op.det}}));
  window.dispatchEvent(new CustomEvent('ms:mol-control',{detail:{action:'seek',value}}));
 });
 repeat.addEventListener('change',()=>window.dispatchEvent(new CustomEvent('ms:mol-control',{detail:{action:'repeat',value:repeat.checked}})));
 document.addEventListener('pointerdown',event=>{if(appearanceOpen&&!appearance.contains(event.target)&&!appearanceButton.contains(event.target)){appearanceOpen=false;apply();}});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){const focus=indexOpen?picker:appearanceOpen?appearanceButton:drawerButton;indexOpen=false;drawerOpen=false;appearanceOpen=false;apply();focus.focus();}});
 media.addEventListener('change',apply);
 function update(snapshot){
  const m=snapshot?.molecule;if(!m)return;
  latest=snapshot;
  const key=m.id+'|'+m.operations.map(op=>op.symbol).join('|');
  if(moleculeKey!==key){moleculeKey=key;picker.textContent=m.name;picker.title=m.formula+' · '+m.group;operation.replaceChildren(...m.operations.map((op,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=op.symbol;return option;}));}
  operation.value=String(snapshot.selection.op);operationCount.textContent=m.order===null?'∞':'|G| = '+m.verifiedGroupOrder;badge.title=operationCount.textContent;
  const op=m.operations[snapshot.selection.op],identity=op.Q.every((row,i)=>row.every((x,j)=>Math.abs(x-(i===j?1:0))<1e-7));
  progress.disabled=identity;play.disabled=identity;
  operationDock.dataset.identity=String(identity);operationDock.title=identity?'E · 恒等操作':'';
  const tracked=snapshot.selection.tracked,target=op.mapping[tracked];
  tracking.value=String(tracked);mapping.textContent='→ '+m.atoms[target].el+'₍'+(target+1)+'₎';
  const values=molecularCharacters(m,op);character.innerHTML='χ<sub>3N</sub> '+numberLabel(values.displacement);character.dataset.value=String(values.displacement);
  const nextAnalysis=m.id+'|'+snapshot.selection.op+'|'+tracked;
  if(nextAnalysis!==analysisKey){
   analysisKey=nextAnalysis;
   cycles.replaceChildren(...values.cycles.map(cycle=>{const button=document.createElement('button');button.type='button';button.dataset.track=String(cycle.includes(tracked)?cycle[(cycle.indexOf(tracked)+1)%cycle.length]:cycle[0]);button.textContent='('+cycle.map(i=>i+1).join(' ')+')';button.classList.toggle('active',cycle.includes(tracked));button.setAttribute('aria-pressed',String(cycle.includes(tracked)));button.title=cycle.length===1?'固定原子 '+(cycle[0]+1):'追踪循环中的下一个原子';return button;}));
   permutationMatrix.innerHTML=permutationPlot(op.mapping,tracked);
   characters.innerHTML=characterBars(values);
   charFormula.textContent='χ3N = '+values.fixed+' × '+numberLabel(values.trace)+' = '+numberLabel(values.displacement);
   characters.dataset.characters=JSON.stringify(values);
  }
  reprState.textContent=values.linear?'Γrot：垂直分子轴的两维转动':'';
 }
 function updatePlayback(state){
  progress.value=String(state.progress);progress.disabled=play.disabled;progressValue.value=Math.round(state.progress*100)+'%';
  play.textContent=state.playing?'Ⅱ':'▷';play.setAttribute('aria-label',state.playing?'暂停对称操作':state.progress>=1?'重播对称操作':'播放对称操作');
  play.setAttribute('aria-pressed',String(state.playing));repeat.checked=state.repeat;
 }
 window.addEventListener('ms:mol-playback',event=>updatePlayback(event.detail));if(window.__molPlayback)updatePlayback(window.__molPlayback);
 window.addEventListener('ms:mol-state',event=>update(event.detail));if(window.__molLatest)update(window.__molLatest);apply();
 window.MaterialsLabMolecularUI={
  getState:()=>({detail,drawerOpen,appearanceOpen,indexOpen}),
  setState(state){
   if(!state||typeof state!=='object')return;
   if(Object.hasOwn(panes,state.detail))detail=state.detail;
   indexOpen=state.indexOpen===true;
   drawerOpen=!indexOpen&&state.drawerOpen===true;
   appearanceOpen=!indexOpen&&!drawerOpen&&state.appearanceOpen===true;
   apply({reframe:false});
  }
 };
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
