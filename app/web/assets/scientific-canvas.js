
export function createCanvasView(canvas,draw){
 const ctx=canvas.getContext('2d'),abort=new AbortController();let pending=0,paused=false,disposed=false;
 const view={canvas,ctx,width:1,height:1,dpr:1};
 function invalidate(){if(!disposed&&!paused&&!document.hidden&&!pending)pending=requestAnimationFrame(paint);}
 function paint(){pending=0;if(disposed||paused||document.hidden)return;const box=canvas.getBoundingClientRect();if(box.width<2||box.height<2)return;
  view.width=box.width;view.height=box.height;view.dpr=Math.min(devicePixelRatio||1,1.75);
  const w=Math.round(box.width*view.dpr),h=Math.round(box.height*view.dpr);if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  ctx.setTransform(view.dpr,0,0,view.dpr,0,0);ctx.clearRect(0,0,view.width,view.height);draw(view);
 }
 const observer=new ResizeObserver(invalidate);observer.observe(canvas.parentElement);
 function pause(){paused=true;if(pending)cancelAnimationFrame(pending);pending=0;}
 function resume(){if(disposed)return;paused=false;invalidate();}
 document.addEventListener('visibilitychange',invalidate,{signal:abort.signal});
 window.addEventListener('ml:pause',pause,{signal:abort.signal});
 window.addEventListener('ml:resume',resume,{signal:abort.signal});
 window.addEventListener('pageshow',resume,{signal:abort.signal});
 function dispose(){if(disposed)return;pause();disposed=true;observer.disconnect();abort.abort();}
 window.addEventListener('pagehide',event=>{if(!event.persisted)dispose();},{signal:abort.signal});
 invalidate();return Object.assign(view,{invalidate,pause,resume,dispose});
}
export const palette={text:'#edf4f7',sub:'#bbcfdb',grid:'#304757',muted:'#718b9b',accent:'#9cddd9',positive:'#ef9b83',negative:'#80d6dc',yellow:'#e8ca80',purple:'#bda5e2'};
export function axes(ctx,box,domain,{xLabel='',yLabel='',xTicks=4,yTicks=4,grid=true,formatX,formatY}={}){
 const {x,y,w,h}=box,{xmin,xmax,ymin,ymax}=domain;
 const X=v=>x+(v-xmin)/(xmax-xmin)*w,Y=v=>y+h-(v-ymin)/(ymax-ymin)*h;
 const fmt=v=>Math.abs(v)<1e-10?'0':Math.abs(v)>=1e3||Math.abs(v)<.001?v.toExponential(1):Number(v.toPrecision(3)).toString();
 ctx.font='14px system-ui';ctx.lineWidth=1;ctx.strokeStyle=palette.grid;ctx.fillStyle=palette.sub;
 for(let i=0;i<=xTicks;i++){const v=xmin+(xmax-xmin)*i/xTicks,px=X(v);if(grid){ctx.beginPath();ctx.moveTo(px,y);ctx.lineTo(px,y+h);ctx.stroke();}ctx.textAlign='center';ctx.fillText((formatX||fmt)(v),px,y+h+22);}
 for(let i=0;i<=yTicks;i++){const v=ymin+(ymax-ymin)*i/yTicks,py=Y(v);if(grid){ctx.beginPath();ctx.moveTo(x,py);ctx.lineTo(x+w,py);ctx.stroke();}ctx.textAlign='right';ctx.fillText((formatY||fmt)(v),x-9,py+5);}
 ctx.strokeStyle=palette.muted;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+h);ctx.lineTo(x+w,y+h);ctx.stroke();
 ctx.fillStyle=palette.text;ctx.textAlign='right';ctx.fillText(xLabel,x+w,y+h+43);ctx.textAlign='left';ctx.fillText(yLabel,x,y-13);
 return {X,Y,unX:px=>xmin+(px-x)/w*(xmax-xmin),unY:py=>ymax-(py-y)/h*(ymax-ymin),...box};
}
export function curve(ctx,points,{color=palette.accent,width=2.3,dash=[]}={}){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();for(let i=0;i<points.length;i++){const p=points[i];if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);}ctx.stroke();ctx.setLineDash([]);}
export function point(ctx,x,y,color=palette.yellow,r=4){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();}
export function bindPointer(canvas,handler){
 const at=e=>{const b=canvas.getBoundingClientRect();handler(e.clientX-b.left,e.clientY-b.top,e);};
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);at(e);});
 canvas.addEventListener('pointermove',e=>{if(canvas.hasPointerCapture(e.pointerId))at(e);});
 canvas.addEventListener('pointerup',e=>{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);});
}
