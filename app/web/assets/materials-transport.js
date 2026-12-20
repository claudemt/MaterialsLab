import {TRANSPORT_DEFAULTS, TRANSPORT_CONSTANTS, carrierTransport, computeTransport} from './materials-transport-core.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const f=(v,d=3)=>Number.isFinite(v)?Number(v.toPrecision(d)).toString():'—';
const colors=p=>({bg:'#f4f8fa',surface:'#e5eef3',text:'#172b38',muted:'#526c7c',grid:'#c4d4de',accent:'#176d70',accent2:'#a95617',good:'#286d3c',warm:'#af3151',line:'#38556a',...p});
const text=(x,y,s,attrs='')=>`<text x="${x}" y="${y}" font-size="14" ${attrs}>${esc(s)}</text>`;
const rect=(x,y,w,h,fill,attrs='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${attrs}/>`;
const line=(x1,y1,x2,y2,color,attrs='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" ${attrs}/>`;
const dot=(x,y,c,r=5,attrs='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${attrs}/>`;
const path=(pts,color,attrs='')=>`<path d="${pts.map((v,i)=>(i?'L':'M')+v.map(n=>f(n,7)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" ${attrs}/>`;
const box=(width,height,right=28)=>({x:64,y:46,w:Math.max(150,width-64-right),h:Math.max(100,height-108)});
function axes(b,xdom,ydom,xt,yt,p,{xLabel='',yLabel='',xFormat=f,yFormat=f}={}){
 const X=v=>b.x+(v-xdom[0])/(xdom[1]-xdom[0])*b.w,Y=v=>b.y+b.h-(v-ydom[0])/(ydom[1]-ydom[0])*b.h;
 let s='';
 for(const v of xt)s+=line(X(v),b.y,X(v),b.y+b.h,p.grid,'stroke-width="1" opacity=".6"')+text(X(v),b.y+b.h+22,xFormat(v),'text-anchor="middle"');
 for(const v of yt)s+=line(b.x,Y(v),b.x+b.w,Y(v),p.grid,'stroke-width="1" opacity=".6"')+text(b.x-10,Y(v)+5,yFormat(v),'text-anchor="end"');
 s+=line(b.x,b.y+b.h,b.x+b.w,b.y+b.h,p.line)+line(b.x,b.y,b.x,b.y+b.h,p.line);
 s+=text(b.x+b.w/2,b.y+b.h+48,xLabel,'text-anchor="middle"');
 s+=text(16,b.y+b.h/2,yLabel,`text-anchor="middle" transform="rotate(-90 16 ${b.y+b.h/2})"`);
 return {s,X,Y};
}
const clip=(id,b)=>`<defs><clipPath id="${id}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/></clipPath></defs>`;
function legend(items,p,x=64,y=20,width=300){const step=Math.min(88,(width-x-12)/items.length);let s='';items.forEach(([name,color,dashed],i)=>{const left=x+i*step;s+=line(left,y-4,left+20,y-4,color,`stroke-width="2.5" ${dashed?'stroke-dasharray="5 4"':''}`)+text(left+25,y,name);});return s;}
function heatColor(t){
 const stops=[[206,228,236],[146,208,217],[92,184,186],[238,206,142],[222,139,98]],u=clamp(t,0,1)*4,i=Math.min(3,Math.floor(u)),a=u-i;
 return 'rgb('+stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*a)).join(',')+')';
}
function conductivityView({state,data,width,height,palette}){
 const p=colors(palette),b=box(width,height,72),a=axes(b,[700,1200],[1,16],b.w<400?[700,900,1200]:[700,800,900,1000,1100,1200],[1,4,8,12,16],p,{xLabel:'T / K',yLabel:'x / %'});
 let s='',nx=34,ny=26;
 for(let i=0;i<nx;i++)for(let k=0;k<ny;k++){
  const T=700+500*(i+.5)/nx,x=(1+15*(k+.5)/ny)/100,sigma=carrierTransport(T,x,state.electrode).sigma;
  s+=rect(b.x+i*b.w/nx,b.y+(ny-k-1)*b.h/ny,b.w/nx+.25,b.h/ny+.25,heatColor((Math.log10(sigma)+3)/4));
 }
 s+=a.s;
 const contourValues=[.01,.1,1];
 for(const sigma of contourValues){
  const pts=[];for(let k=0;k<=100;k++){
   const T=700+5*k,unit=carrierTransport(T,.01,state.electrode).sigma,x=sigma/unit;
   if(x>=1&&x<=16)pts.push([a.X(T),a.Y(x)]);
  }
  if(pts.length>1){s+=path(pts,'#142737','stroke-width="1.5" stroke-dasharray="5 4" opacity=".85"');const t=pts[Math.floor(pts.length*.68)];s+=text(t[0]+5,t[1]-7,f(sigma),`fill="#142737" stroke="#ffffff" stroke-width="3" paint-order="stroke"`);}
 }
 const X=a.X(state.temperature),Y=a.Y(state.dopant);
 s+=line(b.x,Y,X,Y,'#38556a','stroke-dasharray="4 4" opacity=".8"')+line(X,Y,X,b.y+b.h,'#38556a','stroke-dasharray="4 4" opacity=".8"');
 s+=dot(X,Y,'#ffffff',6,'stroke="'+p.accent+'" stroke-width="2.5" data-transport-probe="conductivity"');
 const lx=b.x+b.w+19,lh=b.h;
 for(let i=0;i<50;i++)s+=rect(lx,b.y+i*lh/50,13,lh/50+.3,heatColor(1-i/49));
 for(let exp=-3;exp<=1;exp++)s+=text(lx+19,b.y+lh*(1-(exp+3)/4)+5,({'-3':'10⁻³','-2':'10⁻²','-1':'10⁻¹','0':'1','1':'10'})[exp]);
 s+=text(64,21,'σ / S m⁻¹');
 return `<g fill="${p.text}" data-transport-view="conductivity" data-temperature="${state.temperature}" data-dopant="${state.dopant}" data-sigma="${data.sigma}" data-density="${data.n}">${s}</g>`;
}
function potentialView({state,data,width,height,palette}){
 const p=colors(palette),b=box(width,height,30),a=axes(b,[-.12,1.12],[-.65,.65],[0,.25,.5,.75,1],[-.6,-.3,0,.3,.6],p,{xLabel:'s / L',yLabel:'φ / V'});
 let s=rect(a.X(0),b.y,a.X(1)-a.X(0),b.h,p.accent,'opacity=".065"')+a.s;
 s+=rect(a.X(0)-6,b.y,12,b.h,p.accent2,'opacity=".26"')+rect(a.X(1)-6,b.y,12,b.h,p.accent2,'opacity=".26"');
 const physical=[[-.12,0],[0,0],[0,data.eta],[1,state.voltage-data.eta],[1,state.voltage],[1.12,state.voltage]];
 s+=path(physical.map(([x,y])=>[a.X(x),a.Y(y)]),p.accent,'stroke-width="3.5"');
 s+=dot(a.X(1.08),a.Y(state.voltage),p.accent2,6,'stroke="'+p.bg+'" stroke-width="2"');
 const fractions=[(1-data.bulkFraction)/2,data.bulkFraction,(1-data.bulkFraction)/2],labelY=20;
 let left=b.x;
 fractions.forEach((part,i)=>{const bw=part*b.w;s+=rect(left,labelY+7,bw,5,i===1?p.accent:p.accent2);if(bw>46)s+=text(left+bw/2,labelY,i===1?'jL/σ':'η','text-anchor="middle"');left+=bw;});
 
 const dir=Math.sign(data.j),arrowY=b.y+23,cx=b.x+b.w*.52,span=Math.min(64,b.w*.22),end=cx-dir*span;
 if(dir){s+=line(cx+dir*span,arrowY,end,arrowY,p.warm,'stroke-width="2"');s+=path([[end+dir*7,arrowY-4],[end,arrowY],[end+dir*7,arrowY+4]],p.warm);s+=text(cx,arrowY-9,'Vᴏ••','text-anchor="middle" fill="'+p.warm+'"');}
 return `<g fill="${p.text}" data-transport-view="potential" data-current="${data.j}" data-bulk-drop="${data.bulkDrop}" data-interface-drop="${data.eta}" data-potential-profile="${esc(JSON.stringify(physical))}">${s}</g>`;
}
function currentView({state,data,width,height,palette}){
 const p=colors(palette),b=box(width,height,25),scale=j=>Math.asinh(j),limit=scale(1e6),jt=[-1e6,-1e4,-1e2,0,1e2,1e4,1e6];
 const a=axes(b,[-.6,.6],[-limit,limit],[-.6,-.3,0,.3,.6],jt.map(scale),p,{xLabel:'V / V',yLabel:'j / A m⁻² · asinh',yFormat:v=>{const j=Math.sinh(v),n=Math.round(Math.log10(Math.abs(j)));return Math.abs(j)<1e-8?'0':(j<0?'−':'')+(n===0?'1':'10'+({2:'²',4:'⁴',6:'⁶'}[n]||n));}});
 const id='transport-iv-clip';let s=a.s+clip(id,b)+legend([['总',p.accent],['体',p.line,true],['界面',p.accent2,true]],p,64,20,width);
 s+=`<g clip-path="url(#${id})">`;
 s+=path(data.iv.map(v=>[a.X(v.voltage),a.Y(scale(v.bulkOnly))]),p.line,'stroke-dasharray="5 4" opacity=".8"');
 s+=path(data.iv.map(v=>[a.X(v.voltage),a.Y(scale(v.interfaceOnly))]),p.accent2,'stroke-dasharray="5 4" opacity=".85"');
 s+=path(data.iv.map(v=>[a.X(v.voltage),a.Y(scale(v.j))]),p.accent,'data-transport-current-curve="true" stroke-width="3"');
 s+=line(a.X(state.voltage),b.y,a.X(state.voltage),b.y+b.h,p.muted,'stroke-dasharray="4 4" opacity=".6"')+dot(a.X(state.voltage),a.Y(scale(data.j)),p.accent2,6,'stroke="'+p.bg+'" stroke-width="2"');
 s+='</g>';
 return `<g fill="${p.text}" data-transport-view="current" data-current="${data.j}" data-voltage="${state.voltage}" data-solver-residual="${data.residual}" data-current-scale="asinh(j / (1 A m^-2))">${s}</g>`;
}
function impedanceView({state,data,width,height,palette}){
 const p=colors(palette),b=box(width,height,65),a=axes(b,[-2,7],[-2,5],[-2,0,2,4,6],[-2,-1,0,1,2,3,4,5],p,{xLabel:'f / Hz',yLabel:'|Z| / Ω cm²',xFormat:v=>({'-2':'10⁻²',0:'1',2:'10²',4:'10⁴',6:'10⁶'})[v],yFormat:v=>({'-2':'10⁻²','-1':'10⁻¹',0:'1',1:'10',2:'10²',3:'10³',4:'10⁴',5:'10⁵'})[v]});
 const P=phase=>b.y-phase/90*b.h,id='transport-bode-clip';let s=a.s+clip(id,b)+legend([['|Z|',p.accent],['arg Z',p.accent2]],p,64,20,width);
 for(const q of [0,-45,-90])s+=text(b.x+b.w+10,P(q)+5,q+'°','fill="'+p.accent2+'"');
 s+=`<g clip-path="url(#${id})">`;
 s+=path(data.bode.map(z=>[a.X(Math.log10(z.frequency)),a.Y(Math.log10(z.magnitude*1e4))]),p.accent,'data-bode-magnitude="true" stroke-width="3"');
 s+=path(data.bode.map(z=>[a.X(Math.log10(z.frequency)),P(z.phase)]),p.accent2,'data-bode-phase="true"');
 s+=line(a.X(state.logFrequency),b.y,a.X(state.logFrequency),b.y+b.h,p.muted,'stroke-dasharray="4 4"');
 s+=dot(a.X(state.logFrequency),a.Y(Math.log10(data.Z.magnitude*1e4)),p.accent,6,'stroke="'+p.bg+'" stroke-width="2"');
 s+=dot(a.X(state.logFrequency),P(data.Z.phase),p.accent2,5,'stroke="'+p.bg+'" stroke-width="2"');s+='</g>';
 return `<g fill="${p.text}" data-transport-view="impedance" data-frequency="${data.frequency}" data-impedance-real="${data.Z.real}" data-impedance-imag="${data.Z.imag}" data-bias-current="${data.j}" data-charge-transfer-resistance="${data.Rct}">${s}</g>`;
}
const views={conductivity:conductivityView,potential:potentialView,current:currentView,impedance:impedanceView};
export const transportStudy={
 id:'transport',title:'扩散与输运',
 views:[{id:'conductivity',label:'缺陷'},{id:'potential',label:'电势'},{id:'current',label:'伏安'},{id:'impedance',label:'阻抗'}],
 defaults:{...TRANSPORT_DEFAULTS},
 controls:[
  {key:'temperature',label:'温度',symbol:'T',min:700,max:1200,step:5,unit:'K',primary:true},
  {key:'dopant',label:'受主阳离子占比',symbol:'x',min:1,max:16,step:.2,unit:'%',primary:true},
  {key:'thickness',label:'电解质膜厚',symbol:'L',min:10,max:2000,step:10,unit:'μm',primary:true,when:(state,view)=>view!=='conductivity'},
  {key:'voltage',label:'相对平衡的外加偏压',symbol:'V',min:-.6,max:.6,step:.005,unit:'V',primary:false,when:(state,view)=>view!=='conductivity'},
  {key:'logFrequency',label:'小信号频率',symbol:'f',min:-2,max:7,step:.05,unit:'Hz',format:v=>f(10**v),primary:false,when:(state,view)=>view==='impedance'},
  {key:'electrode',label:'界面速率前因子',symbol:'kₛ₀',kind:'select',options:[{value:'slow',label:'0.1 ×'},{value:'reference',label:'1 ×'},{value:'fast',label:'10 ×'}],primary:false,when:(state,view)=>view!=='conductivity'}
 ],
 compute:computeTransport,
 render(args){return (views[args.view]||conductivityView)(args);},
 pick({x,y,state,data,view,width,height}){
  const b=box(width,height,view==='conductivity'?72:view==='impedance'?65:view==='current'?25:30);
  if(x<b.x||x>b.x+b.w||y<b.y||y>b.y+b.h)return null;
  const u=clamp((x-b.x)/b.w,0,1),v=clamp(1-(y-b.y)/b.h,0,1);
  if(view==='conductivity')return {temperature:Math.round((700+500*u)/5)*5,dopant:Math.round((1+15*v)*5)/5};
  if(view==='potential')return {voltage:Math.round(clamp(-.65+1.3*v,-.6,.6)*200)/200};
  if(view==='current')return {voltage:Math.round((-.6+1.2*u)*200)/200};
  if(view==='impedance')return {logFrequency:Math.round((-2+9*u)*20)/20};
  return null;
 },
 probeKey:view=>view==='conductivity'?'temperature':view==='impedance'?'logFrequency':'voltage',
 readouts(data,state,view){
  if(view==='conductivity')return [{label:'nᵥ',value:f(data.n),unit:'m⁻³'},{label:'D',value:f(data.D),unit:'m²/s'},{label:'σ',value:f(data.sigma),unit:'S/m'}];
  if(view==='potential')return [{label:'j',value:f(data.j/10),unit:'mA/cm²'},{label:'jL/σ',value:f(data.bulkDrop),unit:'V'},{label:'η',value:f(data.eta),unit:'V'}];
  if(view==='current')return [{label:'j',value:f(data.j/10),unit:'mA/cm²'},{label:'dV/dj',value:f(data.differentialResistance*1e4),unit:'Ω cm²'},{label:'体相',value:f(data.bulkFraction*100),unit:'%'}];
  return [{label:'|Z|',value:f(data.Z.magnitude*1e4),unit:'Ω cm²'},{label:'arg Z',value:f(data.Z.phase),unit:'°'},{label:'f꜀',value:f(data.cornerFrequency),unit:'Hz'}];
 }
};
