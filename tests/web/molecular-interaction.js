const $=id=>document.getElementById(id),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let frame,win,doc,results=[];
const assert=(ok,message)=>{if(!ok)throw new Error(message);};
async function until(read,timeout=16000){const start=performance.now();while(performance.now()-start<timeout){const result=read();if(result)return result;await sleep(35);}throw new Error('Timed out');}
const settle=()=>new Promise(resolve=>win.requestAnimationFrame(()=>win.requestAnimationFrame(resolve)));
const difference=(a,b)=>Math.max(0,...a.map((p,i)=>Math.hypot(...p.map((v,j)=>v-b[i][j]))));
const action=()=>win.Mol3D.getActionState();
const advancing=(min=.15)=>until(()=>{const state=action();return state.progress>min&&state.progress<1&&state.playing&&state;},6000);
const atoms=state=>state.atomPositions.map(a=>a.p);
function control(id,value,type='input'){const el=doc.getElementById(id);if(el.type==='checkbox')el.checked=value;else el.value=String(value);el.dispatchEvent(new win.Event(type,{bubbles:true}));}
function chooseOp(index){control('mf-operation',index,'change');}
async function chooseMolecule(id){doc.querySelector(`[data-mol="${id}"]`).click();await settle();}
function inspectErrors(){const p=win.__materialslabBrowserProbe;return [...(p?.errors||[]),...(p?.rejections||[]),...(p?.consoleErrors||[]),...(p?.resources||[])];}
function report(){const data={tested:results.length,passed:results.filter(r=>r.pass).length,results};$('report').textContent=JSON.stringify(data,null,2);window.__molecularReport=data;}
async function check(name,fn){$('status').textContent=name;try{results.push({name,pass:true,evidence:await fn()});}catch(e){results.push({name,pass:false,error:String(e),runtime:win?inspectErrors():[]});}report();}
async function run(){
 $('run').disabled=true;results=[];frame?.remove();frame=document.createElement('iframe');$('preview').replaceChildren(frame);
 const runner=new URL('browser.html',import.meta.url);runner.searchParams.set('runner','1');runner.searchParams.set('target',new URL('../molecules/index.html',import.meta.url).href);frame.src=runner.href;
 try{
  win=await until(()=>frame.contentWindow?.__materialslabBrowserProbe?.loaded&&frame.contentWindow);doc=win.document;
  await until(()=>win.MaterialsLabMolecules?.ready&&win.Mol3D?.ready);await win.MaterialsLabMolecules.ready;await settle();
  await check('Idle play schedules actual atomic motion',async()=>{
   await chooseMolecule('h2o');const before=action();doc.getElementById('mol-play-op').click();const mid=await advancing();
   const delta=difference(atoms(before),atoms(mid));assert(mid.playing&&mid.progress>.1&&mid.progress<.8,'Progress did not advance continuously');assert(delta>.1,'Nuclear coordinates did not move');
   return{progress:mid.progress,maxAtomicDisplacementAngstrom:delta};
  });
  await check('Pause freezes geometry; scrub changes it',async()=>{
   doc.getElementById('mol-play-op').click();const before=action();await sleep(300);const paused=action();assert(!paused.playing&&Math.abs(paused.progress-before.progress)<1e-10,'Pause advanced time');assert(difference(atoms(before),atoms(paused))<1e-10,'Pause changed nuclei');
   control('mf-progress',.5);await settle();const scrub=action();assert(Math.abs(scrub.progress-.5)<1e-10&&!scrub.playing,'Scrub did not stop at requested progress');
   return{pausedProgress:paused.progress,scrubProgress:scrub.progress,maxAtomicDisplacementAngstrom:difference(atoms(paused),atoms(scrub))};
  });
  await check('Proper endpoint equals Qr; replay starts again',async()=>{
   control('mf-progress',1);await settle();const end=action(),m=win.__molLatest.molecule,Q=m.operations[win.__molLatest.selection.op].Q;
   const expected=end.atomPositions.map(a=>Q.map(row=>row.reduce((sum,v,j)=>sum+v*m.atoms[a.index].p[j],0)));
   assert(difference(atoms(end),expected)<1e-6,'Proper endpoint disagrees with exact Qr');doc.getElementById('mol-play-op').click();const replay=await advancing(.08);assert(replay.playing&&replay.progress>0&&replay.progress<.6,'Replay failed');
   return{endpointErrorAngstrom:difference(atoms(end),expected),replayProgress:replay.progress};
  });
  await check('Mirror maps markers without deforming nuclei',async()=>{
   chooseOp(2);control('mf-progress',0);await settle();const a=action();doc.getElementById('mol-play-op').click();const b=await advancing(.15);
   assert(difference(atoms(a),atoms(b))<1e-9,'Reflection fabricated a deforming molecule');assert(a.markerPositions.length&&difference(a.markerPositions,b.markerPositions)>.04,'Reflection correspondence did not animate');
   return{nuclearDisplacement:difference(atoms(a),atoms(b)),markerDisplacement:difference(a.markerPositions,b.markerPositions)};
  });
  await check('Identity cannot start a fake animation',async()=>{
   const i=win.__molLatest.molecule.operations.findIndex(o=>o.symbol==='E');chooseOp(i);await settle();assert(doc.getElementById('mol-play-op').disabled,'Identity play is enabled');assert(!action().available&&!action().playing,'Identity owns animation');return{operation:i,disabled:true};
  });
  await check('Linear-axis rotation has a moving directional probe',async()=>{
   await chooseMolecule('co2');control('mf-progress',0);await settle();const a=action();doc.getElementById('mol-play-op').click();const b=await advancing(.15);
   assert(difference(atoms(a),atoms(b))<1e-7,'Axial rotation moved fixed nuclei');assert(a.markerPositions.length&&difference(a.markerPositions,b.markerPositions)>.03,'Axial direction probe did not move');
   return{nuclearDisplacement:difference(atoms(a),atoms(b)),probeChange:difference(a.markerPositions,b.markerPositions)};
  });
  await check('Studio suspension pauses elapsed time and resumes',async()=>{
   await chooseMolecule('nh3');doc.getElementById('mol-play-op').click();await advancing(.15);win.dispatchEvent(new win.Event('ml:pause'));const a=action();await sleep(350);const b=action();
   assert(b.suspended&&Math.abs(a.progress-b.progress)<1e-10,'Suspension consumed elapsed time');win.dispatchEvent(new win.Event('ml:resume'));const c=await advancing(b.progress+.07);assert(!c.suspended&&c.progress>b.progress+.05,'Resume did not restart rendering');
   return{before:a.progress,suspended:b.progress,resumed:c.progress};
  });
  await check('Loop crosses endpoint; disabling repeat stops at Qr',async()=>{
   control('mf-repeat',true,'change');control('mf-progress',.97);doc.getElementById('mol-play-op').click();const loop=await until(()=>{const state=action();return state.playing&&state.progress<.4&&state;},6000);assert(loop.playing&&loop.progress<.4,'Loop did not return through the start');
   control('mf-repeat',false,'change');control('mf-progress',.97);doc.getElementById('mol-play-op').click();const end=await until(()=>{const state=action();return !state.playing&&state.progress===1&&state;},6000);assert(!end.playing&&end.progress===1,'Nonrepeating action did not finish');return{loopProgress:loop.progress,finalProgress:end.progress};
  });
  await check('Scientific state restores molecule, operation, camera and progress',async()=>{
   control('mf-progress',.38);await settle();const saved=win.MaterialsLabMolecules.getState(),before=action();await chooseMolecule('ch4');await win.MaterialsLabMolecules.setState(saved);await settle();const restored=win.MaterialsLabMolecules.getState(),after=action();
   assert(restored.molecule===saved.molecule&&restored.op===saved.op,'Identity/operation was not restored');assert(Math.abs(restored.playback.progress-.38)<1e-10,'Progress was not restored');assert(difference(atoms(before),atoms(after))<1e-8,'Restored geometry changed');
   assert(difference([saved.camera.position,saved.camera.target,saved.camera.up],[restored.camera.position,restored.camera.target,restored.camera.up])<1e-8,'Camera changed');return{molecule:restored.molecule,op:restored.op,progress:restored.playback.progress};
  });
  await check('Rotation, inversion and improper rotation across molecular shapes',async()=>{
   const evidence=[];for(const [id,index] of [['benzene',2],['ch4',2],['sf6',1],['h2o2',0]]){
    await chooseMolecule(id);chooseOp(index);control('mf-progress',0);await settle();const a=action();control('mf-progress',.5);await settle();const b=action();
    const displacement=difference(atoms(a),atoms(b));const marker=a.markerPositions.length?difference(a.markerPositions,b.markerPositions):0;
    assert(displacement>.02||marker>.02,id+' has no observable geometric response');evidence.push({id,operation:win.__molLatest.molecule.operations[index].symbol,displacement,marker});
   }return evidence;
  });
  await check('Projection and specimen details remain reachable',async()=>{
   doc.querySelector('.mf-appearance-toggle').click();const projection=doc.getElementById('mol-projection');assert(projection.getBoundingClientRect().height>=30,'Projection remained in a hidden toolbar');const before=win.Mol3D.getState().projection;projection.click();await settle();assert(win.Mol3D.getState().projection!==before,'Projection button did not change camera');
   doc.querySelector('.mf-toggle').click();control('mf-detail-view','action','change');assert(doc.getElementById('mol-operator-matrix').getBoundingClientRect().height>0,'Q panel is hidden');return{projection:win.Mol3D.getState().projection};
  });
  await check('Mobile layout contains its controls and canvas',async()=>{
   frame.style.width='390px';frame.style.height='844px';doc.querySelector('.mf-close').click();await sleep(150);const root=doc.documentElement,dock=doc.querySelector('.mf-operation-dock').getBoundingClientRect(),progress=doc.getElementById('mf-progress').getBoundingClientRect();
   assert(root.scrollWidth<=390&&root.scrollHeight<=844,'Document overflows');assert(dock.left>=0&&dock.right<=390&&progress.width>40,'Playback controls clip on mobile');return{viewport:[root.clientWidth,root.clientHeight],dock:[dock.width,dock.height],slider:progress.width};
  });
  await check('Runtime has no script/resource errors',async()=>{const errors=inspectErrors();assert(!errors.length,JSON.stringify(errors));return{errors};});
 }catch(e){results.push({name:'Setup',pass:false,error:String(e)});}
 $('status').textContent='Done';$('run').disabled=false;report();
}
async function runSVG(){
 $('run').disabled=true;results=[];frame?.remove();frame=document.createElement('iframe');$('preview').replaceChildren(frame);frame.src=new URL('molecular-svg-runner.html',import.meta.url);
 try{
  win=await until(()=>frame.contentWindow?.__SVGTestProbe?.loaded&&frame.contentWindow);doc=win.document;await win.MaterialsLabMolecules.ready;await settle();
  await check('WebGL failure selects the operational SVG renderer',async()=>{assert(win.__molNoGpu===true,'SVG fallback was not selected');assert(doc.getElementById('mol-stage').getBoundingClientRect().height>0,'SVG stage is hidden');return{renderer:'svg'};});
  await check('SVG play moves projected nuclei and pause freezes them',async()=>{
   doc.getElementById('mol-play-op').click();await settle();const a=win.MolSVG.getActionState();
   const b=await until(()=>{const s=win.MolSVG.getActionState();return s.progress>.2&&s.progress<1&&s;},6000);
   assert(difference(a.atomPositions,b.atomPositions)>5,'SVG nuclei did not move');doc.getElementById('mol-play-op').click();const paused=win.MolSVG.getActionState();await sleep(180);
   assert(!paused.playing&&win.MolSVG.getActionState().progress===paused.progress,'SVG pause advanced time');return{progress:b.progress,displacementPx:difference(a.atomPositions,b.atomPositions)};
  });
  await check('SVG scrub, reflection and identity controls work',async()=>{
   control('mf-progress',.5);await settle();assert(win.MolSVG.getActionState().progress===.5,'SVG seek failed');chooseOp(2);control('mf-progress',.2);await settle();const a=win.MolSVG.getActionState();control('mf-progress',.8);await settle();const b=win.MolSVG.getActionState();
   assert(a.markerPositions.length&&JSON.stringify(a.markerPositions)!==JSON.stringify(b.markerPositions),'SVG reflection marker did not move');chooseOp(3);assert(doc.getElementById('mol-play-op').disabled&&!win.MolSVG.getActionState().available,'SVG identity played');
   assert(!win.__SVGTestProbe.errors.length,JSON.stringify(win.__SVGTestProbe.errors));return{errors:win.__SVGTestProbe.errors};
  });
 }catch(e){results.push({name:'SVG setup',pass:false,error:String(e)});}
 $('status').textContent='Done';$('run').disabled=false;report();
}
const selectedRun=new URLSearchParams(location.search).has('svg')?runSVG:run;
$('run').addEventListener('click',selectedRun);if(new URLSearchParams(location.search).has('run'))selectedRun();
