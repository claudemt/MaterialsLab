
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
const defaultFormat=v=>typeof v==='number'?Number(v.toPrecision(4)).toString():String(v);
const LIGHT={bg:'#f4f8fa',surface:'#e5eef3',text:'#172b38',muted:'#526c7c',grid:'#c4d4de',accent:'#087c79',accent2:'#a95617',good:'#286d3c',warm:'#af3151',line:'#38556a'};
const LECTURE={characterization:'04-diffraction.html',processing:'10-transformations.html',strength:'12-mechanics.html',transport:'11-crystal-chemistry.html'};
let instance=0;
function mountMaterialStudy(container,study,options={}){
  const prefix='material-'+(++instance)+'-',abort=new AbortController();
  const saved=options.state?.parameters||options.state||{};
  const defaultView = study.defaults.view ?? study.views[0].id;
  let state = {...study.defaults, ...saved};
  let view = study.views.some(v => v.id === saved.view) ? saved.view : defaultView;
  let data=null,dataKey='',width=0,height=0,scheduled=0,animationFrame=0,lastTime=0,playing=false,paused=false,disposed=false,custom=null,customView='',compareView='',gesture=false;
  const compareCustom=new Map(),compareObservers=[];
  const fields=new Map(),root=document.createElement('section');root.className='materials-study';root.dataset.study=study.id;root.setAttribute('aria-label',study.title);
  root.innerHTML='<div class="material-viewbar"><nav role="tablist" aria-label="观测量">'+study.views.map(v=>'<button type="button" role="tab" data-view="'+esc(v.id)+'">'+esc(v.label)+'</button>').join('')+'</nav><div class="material-tools"><button type="button" data-action="play" aria-label="播放" hidden>▶</button><button type="button" data-action="reset" aria-label="恢复默认" title="恢复默认">↺</button><button type="button" data-action="parameters" aria-expanded="false" aria-controls="'+prefix+'drawer">参数</button></div></div><div class="material-body"><section class="material-main"><div class="material-stage"><div class="material-custom" hidden></div><svg class="material-visual" role="slider" tabindex="0" aria-label="图内取样，方向键微调"></svg></div><footer class="material-dock"><div class="material-readouts" aria-label="当前物理量"></div><div class="material-primary"></div></footer></section><aside class="material-compare" aria-label="对比视图"></aside></div><button class="material-backdrop" data-action="close" aria-label="关闭参数" hidden></button><aside class="material-drawer" id="'+prefix+'drawer" aria-label="模型参数" hidden><header><strong>参数</strong><button type="button" data-action="close" aria-label="关闭参数">×</button></header><div class="material-secondary"></div><a class="material-theory-link" href="docs/'+esc(LECTURE[study.id]||'04-diffraction.html')+'">模型与推导</a></aside>';
  container.replaceChildren(root);
  const $=s=>root.querySelector(s),svg=$('.material-visual'),stage=$('.material-stage'),drawer=$('.material-drawer'),compare=$('.material-compare');
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:abort.signal});
  const controls=study.controls||[];
  const probeKey=()=>study.views.find(v=>v.id===view)?.probeKey||study.probeKeys?.[view]||(typeof study.probeKey==='function'?study.probeKey(view):study.probeKey);
  const canAnimate=()=>Boolean(study.animation)&&(!study.animation.when||study.animation.when(state,view));
  function sanitize(){
    for(const c of controls){
      if(c.kind==='select'){if(!c.options.some(o=>String(o.value)===String(state[c.key])))state[c.key]=c.options[0].value;}
      else{state[c.key]=clamp(finite(state[c.key],study.defaults[c.key]),c.min??-Infinity,c.max??Infinity);if(c.integer)state[c.key]=Math.round(state[c.key]);}
    }
    state.view=view;
  }
  function snapshot(){
    if(custom?.getState)state.camera=custom.getState();
    return {parameters:JSON.parse(JSON.stringify({...state,view}))};
  }
  function notify(){if(!disposed)options.onStateChange?.(snapshot());}
  function palette(){return LIGHT;}
  function controlLabel(c){return c.symbol||c.label||c.key;}
  for(const c of controls){
    const item=document.createElement('div');item.className='material-control';item.dataset.control=c.key;
    const id=prefix+c.key;
    item.innerHTML='<div class="material-control-head"><label for="'+id+'" title="'+esc(c.label||c.key)+'">'+esc(controlLabel(c))+'</label><output for="'+id+'"></output></div>'+(c.kind==='select'?'<select id="'+id+'" aria-label="'+esc(c.label||c.key)+'">'+c.options.map(o=>'<option value="'+esc(o.value)+'">'+esc(o.label)+'</option>').join('')+'</select>':'<input id="'+id+'" type="range" aria-label="'+esc(c.label||c.key)+'" min="'+c.min+'" max="'+c.max+'" step="'+(c.step??'any')+'">');
    const input=item.querySelector('input,select');input.dataset.parameter=c.key;
    listen(input,c.kind==='select'?'change':'input',()=>setParameters({[c.key]:c.kind==='select'?input.value:Number(input.value)}));
    fields.set(c.key,{control:c,item,input,output:item.querySelector('output')});
    $(c.primary?'.material-primary':'.material-secondary').append(item);
  }
  function syncControls(){
    for(const {control:c,item,input,output} of fields.values()){
      item.hidden=typeof c.when==='function'?!c.when(state,view):false;
      if(input!==document.activeElement||input.type==='range')input.value=String(state[c.key]);
      output.textContent=c.kind==='select'?'':(c.format?c.format(state[c.key],state):defaultFormat(state[c.key]))+(c.unit?' '+c.unit:'');
      if(c.kind!=='select')input.setAttribute('aria-valuetext',output.textContent);
    }
    root.querySelectorAll('button[data-view]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.view===view));b.tabIndex=b.dataset.view===view?0:-1;});
    const play=$('[data-action="play"]');play.hidden=!canAnimate();play.textContent=playing?'Ⅱ':'▶';play.setAttribute('aria-label',playing?'暂停':'播放');play.setAttribute('aria-pressed',String(playing));
    const key=probeKey();
    const control=controls.find(c=>c.key===key);
    if(control){svg.setAttribute('aria-valuemin',control.min);svg.setAttribute('aria-valuemax',control.max);svg.setAttribute('aria-valuenow',state[key]);svg.setAttribute('aria-valuetext',fields.get(key).output.textContent);svg.setAttribute('aria-label',control.label+'；图内拖动或方向键微调');}
    svg.dataset.view=view;root.dataset.view=view;
  }
  function disposeCustom(){if(custom){if(custom.getState)state.camera=custom.getState();custom.dispose?.();custom=null;customView='';}}
  function disposeCompareCustom(id){const item=compareCustom.get(id);if(item){item.dispose?.();compareCustom.delete(id);}}
  function clearCompare(){for(const id of [...compareCustom.keys()])disposeCompareCustom(id);for(const observer of compareObservers.splice(0))observer.disconnect();compare.replaceChildren();compareView='';}
  function buildCompare(){
    clearCompare();compareView=view;
    for(const v of study.views){
      if(v.id===view)continue;
      const card=document.createElement('article');card.className='material-compare-card';card.dataset.panelView=v.id;
      card.innerHTML='<button type="button" class="material-compare-head" data-compare-view="'+esc(v.id)+'" aria-label="切换到'+esc(v.label)+'"><strong>'+esc(v.label)+'</strong><span class="material-compare-metric"></span></button><div class="material-compare-stage"><div class="material-compare-custom" hidden></div><svg class="material-compare-visual" role="img" aria-label="'+esc(v.label)+'"></svg></div>';
      compare.append(card);
      const observer=new ResizeObserver(schedule);observer.observe(card.querySelector('.material-compare-stage'));compareObservers.push(observer);
    }
  }
  function scopeSvgIds(markup,idPrefix){
    const ids=new Map();
    markup=markup.replace(/(\sid=")([^"]+)(")/g,(match,head,id,tail)=>{const next=idPrefix+id;ids.set(id,next);return head+next+tail;});
    if(!ids.size)return markup;
    return markup.replace(/url\(#([^)]+)\)/g,(match,id)=>ids.has(id)?'url(#'+ids.get(id)+')':match).replace(/href="#([^"]+)"/g,(match,id)=>ids.has(id)?'href="#'+ids.get(id)+'"':match);
  }
  function render(){
    scheduled = 0;
    if (disposed || paused) return;
    sanitize();syncControls();
    const rect=stage.getBoundingClientRect();width=Math.max(240,rect.width);height=Math.max(160,rect.height);
    const key=JSON.stringify(Object.fromEntries(Object.entries(state).filter(([k])=>!['view','camera'].includes(k))));
    if(key!==dataKey||!data){data=study.compute(state);dataKey=key;}
    root.dataset.parameters=JSON.stringify(Object.fromEntries(controls.map(c=>[c.key,state[c.key]])));
    if(compareView!==view)buildCompare();
    const values=study.readouts?.(data,state,view)||[];
    $('.material-readouts').innerHTML=values.slice(0,3).map(v=>'<span><span class="material-observable-label">'+esc(v.label)+'</span><strong>'+esc(v.value)+'</strong>'+(v.unit?'<small>'+esc(v.unit)+'</small>':'')+'</span>').join('');
    const wantsCustom=typeof study.mountView==='function'&&study.customViews?.includes(view);
    svg.toggleAttribute('hidden',wantsCustom);$('.material-custom').hidden=!wantsCustom;
    if(wantsCustom){
      if(!custom||customView!==view){disposeCustom();customView=view;custom=study.mountView($('.material-custom'),{state,data,view,palette:palette(),onCameraChange:camera=>{state.camera=camera;notify();}});}
      custom.update?.({state,data,view,palette:palette()});custom.resize?.();
    }else{
      disposeCustom();svg.setAttribute('viewBox','0 0 '+width+' '+height);
      svg.innerHTML=study.render({state,data,view,width,height,palette:palette()});
    }
    for(const card of compare.querySelectorAll('.material-compare-card')){
      const id=card.dataset.panelView,v=study.views.find(item=>item.id===id);if(!v)continue;
      const compareStage=card.querySelector('.material-compare-stage'),box=compareStage.getBoundingClientRect();
      if(box.width<40||box.height<40)continue;
      const cs=card.querySelector('.material-compare-visual'),cc=card.querySelector('.material-compare-custom');
      const cw=Math.max(200,box.width),ch=Math.max(120,box.height);
      const wantsCustom=typeof study.mountView==='function'&&study.customViews?.includes(id);
      cs.toggleAttribute('hidden',wantsCustom);cc.hidden=!wantsCustom;
      if(wantsCustom){
        let item=compareCustom.get(id);
        if(!item){item=study.mountView(cc,{state,data,view:id,palette:palette(),onCameraChange:camera=>{state.camera=camera;notify();}});compareCustom.set(id,item);}
        item.update?.({state,data,view:id,palette:palette()});item.resize?.();
      }else{
        if(compareCustom.has(id))disposeCompareCustom(id);
        cs.setAttribute('viewBox','0 0 '+cw+' '+ch);
        cs.innerHTML=scopeSvgIds(study.render({state,data,view:id,width:cw,height:ch,palette:palette()}),prefix+'cmp-'+id+'-');
      }
      const metric=study.readouts?.(data,state,id)?.[0],metricNode=card.querySelector('.material-compare-metric');
      if(metricNode)metricNode.textContent=metric?`${metric.label} ${metric.value}${metric.unit?' '+metric.unit:''}`:'';
    }
  }
  function schedule() {
    if (!scheduled && !paused && !disposed) scheduled = requestAnimationFrame(render);
  }
  function setParameters(patch={}){
    if(patch.parameters)patch=patch.parameters;
    if(patch.view&&study.views.some(v=>v.id===patch.view))view=patch.view;
    for(const key of Object.keys(study.defaults))if(patch[key]!==undefined)state[key]=patch[key];
    if(patch.camera){state.camera=patch.camera;custom?.restoreState?.(patch.camera);}
    sanitize();if(!canAnimate()){playing=false;lastTime=0;cancelAnimationFrame(animationFrame);animationFrame=0;}schedule();notify();
  }
  function selectView(next){if(next===view)return;view=next;state.view=view;if(!canAnimate()){playing=false;cancelAnimationFrame(animationFrame);animationFrame=0;}disposeCustom();buildCompare();schedule();notify();}
  function drawerOpen(open){drawer.hidden=!open;$('.material-backdrop').hidden=!open;$('[data-action="parameters"]').setAttribute('aria-expanded',String(open));if(open)drawer.querySelector('input,select,button')?.focus();else $('[data-action="parameters"]').focus();}
  function tick(now){animationFrame=0;if(!playing||paused||disposed)return;
    if(lastTime){const a=study.animation,dt=Math.min(.1,(now-lastTime)/1000);state[a.key]=Math.min(a.max,state[a.key]+(a.max-a.min)*dt/a.duration);schedule();notify();if(state[a.key]>=a.max)playing=false;}
    lastTime=now;if(playing)animationFrame=requestAnimationFrame(tick);else{lastTime=0;syncControls();}
  }
  function togglePlay(){if(!canAnimate())return;playing=!playing;lastTime=0;if(playing){if(state[study.animation.key]>=study.animation.max)state[study.animation.key]=study.animation.min;if(!paused)animationFrame=requestAnimationFrame(tick);}else{cancelAnimationFrame(animationFrame);animationFrame=0;}syncControls();}

  function reset() {
    playing = false;
    lastTime = 0;
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    disposeCustom();
    state = {...study.defaults};
    view = defaultView;
    dataKey = '';
    buildCompare();
    schedule();
    notify();
  }

  listen(root,'click',event=>{
    const tab=event.target.closest('button[data-view]');if(tab){selectView(tab.dataset.view);return;}
    const compareHead=event.target.closest('button[data-compare-view]');if(compareHead){selectView(compareHead.dataset.compareView);return;}
    const action=event.target.closest('[data-action]')?.dataset.action;
    if(action==='parameters')drawerOpen(drawer.hidden);
    if(action==='close')drawerOpen(false);
    if(action==='play')togglePlay();
    if(action==='reset')reset();
  });
  listen(root.querySelector('[role="tablist"]'),'keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const i=study.views.findIndex(v=>v.id===view);selectView(study.views[event.key==='Home'?0:event.key==='End'?study.views.length-1:(i+(event.key==='ArrowRight'?1:-1)+study.views.length)%study.views.length].id);root.querySelector('[data-view="'+view+'"]').focus();});
  listen(drawer,'keydown',event=>{if(event.key==='Escape'){event.stopPropagation();drawerOpen(false);}if(event.key==='Tab'){const focusable=[...drawer.querySelectorAll('button,input,select,a')].filter(el=>!el.closest('[hidden]')),i=focusable.indexOf(document.activeElement);if(event.shiftKey&&i===0){event.preventDefault();focusable.at(-1)?.focus();}else if(!event.shiftKey&&i===focusable.length-1){event.preventDefault();focusable[0]?.focus();}}});
  function pick(event){const box=svg.getBoundingClientRect(),patch=study.pick?.({x:(event.clientX-box.left)*width/box.width,y:(event.clientY-box.top)*height/box.height,state,data,view,width,height});if(patch)setParameters(patch);}
  listen(svg,'pointerdown',event=>{if(event.button!==0)return;gesture=true;svg.setPointerCapture(event.pointerId);svg.focus({preventScroll:true});pick(event);});
  listen(svg,'pointermove',event=>{if(gesture)pick(event);});
  listen(svg,'pointerup',()=>{gesture=false;});listen(svg,'pointercancel',()=>{gesture=false;});
  listen(svg,'keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;const key=probeKey(),c=controls.find(c=>c.key===key);if(!c||c.kind==='select')return;event.preventDefault();const step=Number(c.step)||((c.max-c.min)/200);setParameters({[key]:event.key==='Home'?c.min:event.key==='End'?c.max:state[key]+(['ArrowRight','ArrowUp'].includes(event.key)?1:-1)*step*(event.shiftKey?10:1)});});
  const observer=new ResizeObserver(schedule);observer.observe(stage);
  const api = {
    getState: snapshot, getPhysics: () => data, setParameters, resize: schedule,
    pause() {
      paused = true;
      lastTime = 0;
      cancelAnimationFrame(scheduled);
      scheduled = 0;
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      custom?.pause?.();
      for(const item of compareCustom.values())item.pause?.();
    },
    resume() {
      if (disposed) return;
      paused = false;
      lastTime = 0;
      custom?.resume?.();
      for(const item of compareCustom.values())item.resume?.();
      schedule();
      if (playing && !animationFrame) animationFrame = requestAnimationFrame(tick);
    },
    dispose() {
      disposed = true;
      abort.abort();
      observer.disconnect();
      clearCompare();
      cancelAnimationFrame(scheduled);
      cancelAnimationFrame(animationFrame);
      disposeCustom();
      root.remove();
    },
  };
  root.materialsAPI=api;sanitize();buildCompare();render();return api;
}
export async function mountProcessing(container,options){const {processingStudy}=await import('./materials-processing.js');return mountMaterialStudy(container,processingStudy,options);}
export async function mountStrength(container,options){const {strengthStudy}=await import('./materials-strength.js');return mountMaterialStudy(container,strengthStudy,options);}
export async function mountTransport(container,options){const {transportStudy}=await import('./materials-transport.js');return mountMaterialStudy(container,transportStudy,options);}
export async function mountCharacterization(container,options){const {characterizationStudy}=await import('./materials-characterization.js');return mountMaterialStudy(container,characterizationStudy,options);}
