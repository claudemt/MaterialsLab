
const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let serial=0;

export function createSceneControls(container,{onChange,signal}={}){
  const prefix='scene-control-'+(++serial)+'-';
  let controls=[],signature='';
  container.classList.add('ui-scene-controls');
  container.setAttribute('role','group');
  container.setAttribute('aria-label','主操作');
  const receive=event=>{
    const input=event.target.closest('[data-scene-control]');
    if(!input)return;
    if(event.type==='input'&&input.tagName==='SELECT')return;
    if(event.type==='change'&&input.type==='range')return;
    const spec=controls.find(item=>item.key===input.dataset.sceneControl);
    if(!spec)return;
    onChange?.(spec.key,spec.type==='select'?input.value:Number(input.value));
  };
  container.addEventListener('input',receive,{signal});
  container.addEventListener('change',receive,{signal});
  return {
    update(next){
      controls=next.filter(Boolean);
      const nextSignature=JSON.stringify(controls.map(({key,type,label,title,min,max,step,options})=>({key,type,label,title,min,max,step,options})));
      if(signature!==nextSignature){
        signature=nextSignature;
        container.innerHTML=controls.map(spec=>{
          const id=prefix+spec.key,label=escapeHTML(spec.label),title=escapeHTML(spec.title||spec.label);
          if(spec.type==='select')return `<label class="ui-scene-select" for="${id}"><span>${label}</span><select id="${id}" data-scene-control="${escapeHTML(spec.key)}" aria-label="${title} · 主操作">${spec.options.map(option=>`<option value="${escapeHTML(option.value)}">${escapeHTML(option.label)}</option>`).join('')}</select></label>`;
          return `<div class="ui-scene-range"><div><label for="${id}" title="${title}">${label}</label><output for="${id}" data-scene-output="${escapeHTML(spec.key)}"></output></div><input id="${id}" data-scene-control="${escapeHTML(spec.key)}" type="range" min="${spec.min}" max="${spec.max}" step="${spec.step??'any'}" aria-label="${title} · 主操作"></div>`;
        }).join('');
      }
      container.dataset.controls=String(controls.length);
      for(const spec of controls){
        const input=container.querySelector(`[data-scene-control="${spec.key}"]`);
        input.value=String(spec.value);input.disabled=!!spec.disabled;
        const output=container.querySelector(`[data-scene-output="${spec.key}"]`);
        if(output){const text=spec.display??String(spec.value);output.textContent=text;input.setAttribute('aria-valuetext',text);}
      }
    }
  };
}

export function pointerFraction(event,element,left=0,right=1){
  const box=element.getBoundingClientRect();
  return Math.max(0,Math.min(1,((event.clientX-box.left)/Math.max(1,box.width)-left)/(right-left)));
}

export function bindTabKeys(container,buttons,{signal}={}){
  container.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const items=typeof buttons==='function'?buttons():buttons;
    const index=items.indexOf(event.target);
    if(index<0)return;
    event.preventDefault();
    const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowRight'?1:-1)+items.length)%items.length;
    items[next].click();items[next].focus();
  },{signal});
}
