import {mountProcessing,mountStrength,mountTransport,mountCharacterization} from './materials-workspace.js';
const mounts={processing:mountProcessing,strength:mountStrength,transport:mountTransport,characterization:mountCharacterization};
const query=new URLSearchParams(location.search),state={};
for(const [key,value] of query){if(key==='lab'){try{Object.assign(state,JSON.parse(value));}catch{}}else state[key]=Number.isFinite(Number(value))?Number(value):value;}
const api=await mounts[document.body.dataset.study.trim()](document.getElementById('app'),{state,onStateChange:snapshot=>{const url=new URL(location.href);url.search='';url.searchParams.set('lab',JSON.stringify(snapshot.parameters));history.replaceState(null,'',url);}});
document.addEventListener('visibilitychange',()=>document.hidden?api.pause():api.resume());
window.addEventListener('pagehide',()=>api.pause());window.addEventListener('pageshow',()=>api.resume());
window.MaterialsLabMaterialStudy=api;
