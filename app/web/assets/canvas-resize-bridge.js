
(() => {
  'use strict';
  const wrapper=document.querySelector('#graph-wrapper');
  if(!wrapper||typeof ResizeObserver==='undefined')return;
  let width=0,height=0,scheduled=0,disposed=false;
  const observe=new ResizeObserver(entries=>{
    const rect=entries[0]?.contentRect;
    if(!rect||rect.width<2||rect.height<2)return;
    if(Math.abs(rect.width-width)<0.5&&Math.abs(rect.height-height)<0.5)return;
    width=rect.width;height=rect.height;
    if(scheduled)return;
    scheduled=requestAnimationFrame(()=>{
      scheduled=0;
      if(disposed||!document.contains(wrapper))return;
      window.dispatchEvent(new Event('resize'));
    });
  });
  observe.observe(wrapper);
  window.addEventListener('pagehide',event=>{if(scheduled)cancelAnimationFrame(scheduled);scheduled=0;observe.disconnect();if(!event.persisted)disposed=true;});
  window.addEventListener('pageshow',event=>{if(!disposed&&event.persisted){width=0;height=0;observe.observe(wrapper);}});
})();
