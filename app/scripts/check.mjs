import {readFile,readdir,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parse as parseJS} from 'acorn';
import {parse as parseHTML} from 'parse5';
import {root,verifyDependencies} from './setup.mjs';

const web=path.join(root,'web');
const ignored=new Set(['node_modules','deps','vendor','.runtime','.openai','dist','.git']);
const external=value=>/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value);
const relativeName=file=>path.relative(root,file).split(path.sep).join('/');
async function exists(file,directory=false){try{const s=await stat(file);return directory?s.isDirectory():s.isFile();}catch{return false;}}
async function walk(directory){const files=[];for(const entry of await readdir(directory,{withFileTypes:true})){if(ignored.has(entry.name)||entry.name.startsWith('.'))continue;const p=path.join(directory,entry.name);if(entry.isDirectory())files.push(...await walk(p));else files.push(p);}return files;}
function elements(node,list=[]){if(node.tagName)list.push(node);for(const child of node.childNodes||[])elements(child,list);if(node.content)elements(node.content,list);return list;}
const attrs=node=>Object.fromEntries((node.attrs||[]).map(x=>[x.name,x.value]));
const text=node=>(node.childNodes||[]).map(x=>x.value||'').join('');
function imports(ast){const result=[];const pending=[ast];while(pending.length){const n=pending.pop();if(!n||typeof n!=='object')continue;if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration','ImportExpression'].includes(n.type)&&n.source?.type==='Literal'&&typeof n.source.value==='string')result.push(n.source.value);for(const value of Object.values(n)){if(Array.isArray(value))pending.push(...value);else if(value&&typeof value==='object')pending.push(value);}}return result;}
function localTarget(value,base){const pathname=decodeURIComponent(value.split(/[?#]/,1)[0]);return pathname.startsWith('/')?path.resolve(web,'.'+pathname):path.resolve(path.dirname(base),pathname);}
async function checkProject(){
  const errors=[],stats={html:0,javascriptFiles:0,inlineScripts:0,eventHandlers:0,importMaps:0,moduleEntries:0,models:0,workspaces:0};
  const error=(file,message)=>errors.push(relativeName(file)+': '+message);
  try{await verifyDependencies();}catch(e){errors.push('Dependencies: '+e.message);}
  const files=await walk(root),html=files.filter(p=>p.startsWith(web+path.sep)&&p.endsWith('.html')),sourceModes=new Map(),entries=[],moduleCache=new Map();
  async function reference(value,base,directory=false){if(!value||external(value))return null;let target;try{target=localTarget(value,base);}catch{error(base,'invalid URL '+value);return null;}if(!await exists(target,directory))error(base,'missing resource '+value);return target;}
  function syntax(code,file,mode,line=0){try{return parseJS(code,{ecmaVersion:'latest',sourceType:mode,locations:true,allowHashBang:true});}catch(e){error(file,`JavaScript ${mode} syntax at ${e.loc?.line+line}:${e.loc?.column}: ${e.message}`);return null;}}
  for(const file of html){
    stats.html++;const nodes=elements(parseHTML(await readFile(file,'utf8'),{sourceCodeLocationInfo:true})),map={};
    for(const node of nodes){
      const a=attrs(node);
      for(const [name,value]of Object.entries(a))if(name.startsWith('on')&&value){stats.eventHandlers++;syntax('function eventHandler(event){'+value+'\n}',file,'script',(node.sourceCodeLocation?.startLine||1)-1);}
      if(node.tagName==='script'&&a.type==='importmap'){
        stats.importMaps++;try{const data=JSON.parse(text(node));Object.assign(map,data.imports);for(const target of Object.values(data.imports||{})){if(typeof target!=='string')throw new Error('Import targets must be strings.');if(external(target))error(file,'remote import map target '+target);else await reference(target,file,target.endsWith('/'));}}catch(e){error(file,'invalid import map: '+e.message);}
      }
      for(const key of ['src','href'])if(a[key])await reference(a[key],file);
      if(node.tagName!=='script'||a.type==='importmap')continue;
      const mode=a.type==='module'?'module':'script';
      if(a.src){if(!external(a.src)){const target=localTarget(a.src,file);if(!sourceModes.has(target))sourceModes.set(target,new Set());sourceModes.get(target).add(mode);if(mode==='module')entries.push({file,source:target,map:{...map},code:null});}continue;}
      if(a.type&&a.type!=='module'&&!['text/javascript','application/javascript'].includes(a.type)){if(a.type==='application/json'){try{JSON.parse(text(node));}catch(e){error(file,'invalid JSON script: '+e.message);}}continue;}
      if(!text(node).trim())continue;stats.inlineScripts++;const ast=syntax(text(node),file,mode,(node.sourceCodeLocation?.startTag?.endLine||1)-1);if(mode==='module'&&ast)entries.push({file,source:file,map:{...map},specs:imports(ast)});
    }
  }
  for(const file of files.filter(p=>/\.(?:js|mjs|cjs)$/.test(p))){
    stats.javascriptFiles++;const code=await readFile(file,'utf8');let modes=sourceModes.get(file);
    if(!modes)modes=new Set([file.endsWith('.mjs')||/^\s*(?:import|export)\s/m.test(code)?'module':'script']);
    for(const mode of modes){const ast=syntax(code,file,mode);if(ast&&mode==='module')moduleCache.set(file,imports(ast));}
  }
  async function graph(file,context,map,seen){
    if(seen.has(file)||file.includes(path.sep+'deps'+path.sep))return;seen.add(file);
    if(!await exists(file))return;
    let specs=moduleCache.get(file);if(!specs){const ast=syntax(await readFile(file,'utf8'),file,'module');specs=ast?imports(ast):[];moduleCache.set(file,specs);}
    await resolveSpecs(specs,file,context,map,seen);
  }
  async function resolveSpecs(specs,file,context,map,seen){
    for(const spec of specs){
      let target;
      if(spec.startsWith('.')||spec.startsWith('/'))target=await reference(spec,file);
      else{
        const key=Object.keys(map).filter(k=>k===spec||(k.endsWith('/')&&spec.startsWith(k))).sort((a,b)=>b.length-a.length)[0];
        if(!key){error(context,'unmapped browser import '+spec+' in '+relativeName(file));continue;}
        target=await reference(map[key]+(key.endsWith('/')?spec.slice(key.length):''),context);
      }
      if(target)await graph(target,context,map,seen);
    }
  }
  for(const entry of entries){stats.moduleEntries++;const seen=new Set();if(entry.specs)await resolveSpecs(entry.specs,entry.source,entry.file,entry.map,seen);else await graph(entry.source,entry.file,entry.map,seen);}
  for(const file of files.filter(p=>p.startsWith(web+path.sep)&&p.endsWith('.css'))){const code=await readFile(file,'utf8');for(const match of code.matchAll(/url\(\s*['"]?([^'"\)]+)['"]?\s*\)/g))await reference(match[1].trim(),file);}
  const registryPath=path.join(web,'data/registry.json');
  try{
    const registry=JSON.parse(await readFile(registryPath,'utf8')),models=registry.models||[],workspaces=registry.workspaces||[],groups=registry.groups||[];
    stats.models=models.length;stats.workspaces=workspaces.length;
    const modelIDs=new Set(models.map(m=>m.id)),workspaceIDs=new Set(workspaces.map(w=>w.id));
    if(modelIDs.size!==models.length||workspaceIDs.size!==workspaces.length)error(registryPath,'duplicate IDs');
    const membership=groups.flatMap(g=>g.models||[]);if(membership.length!==modelIDs.size||new Set(membership).size!==modelIDs.size||membership.some(id=>!modelIDs.has(id)))error(registryPath,'group membership does not match models');
    const modelRoot=path.join(web,'models'),modelFiles=files.filter(p=>p.startsWith(modelRoot+path.sep));
    for(const file of modelFiles)if(!file.endsWith('.html'))error(file,'models directory may only contain .html files');
    const actual=new Set(modelFiles.filter(p=>p.endsWith('.html')).map(p=>path.relative(web,p).split(path.sep).join('/'))),listed=new Set(models.map(m=>m.path));
    if(actual.size!==listed.size||[...actual].some(p=>!listed.has(p)))error(registryPath,'model files and catalog routes differ');
    const chapterDirs=new Map();
    for(const m of models){
      const parts=String(m.path||'').split('/');
      if(parts[0]!=='models'||!parts[1]?.startsWith(m.chapter+'-')||!m.path.endsWith('.html'))error(registryPath,m.id+' path must be models/'+m.chapter+'-*/<Name>.html');
      else if(chapterDirs.has(m.chapter)&&chapterDirs.get(m.chapter)!==parts[1])error(registryPath,m.id+' chapter directory '+parts[1]+' differs from '+chapterDirs.get(m.chapter));
      else chapterDirs.set(m.chapter,parts[1]);
      if(!String(m.doc||'').startsWith('docs/'+m.chapter+'-'))error(registryPath,m.id+' doc must match chapter '+m.chapter);
    }
    const panelWorkspaces=workspaces.filter(w=>w.panel),panelFiles=new Set(files.filter(p=>p.startsWith(path.join(web,'panels')+path.sep)&&p.endsWith('.html')).map(p=>path.relative(web,p).split(path.sep).join('/')));
    if(panelFiles.size!==panelWorkspaces.length||panelWorkspaces.some(w=>!panelFiles.has(w.path)))error(registryPath,'panel pages and panel workspaces differ');
    for(const w of panelWorkspaces){
      if(w.path!=='panels/'+w.id.replace(/^panel-/,'')+'.html')error(registryPath,w.id+' path should match workspace id');
      if(w.module!=='assets/panel-studio.js'||w.exportName!=='mountPanel'||w.panel!==true)error(registryPath,w.id+' has invalid panel registration');
    }
    for(const entry of [...models,...workspaces]){
      for(const target of [entry.path,entry.module,entry.doc,...(entry.css||[])])if(target)await reference(target,path.join(web,'index.html'));
      for(const id of entry.related||[])if(!modelIDs.has(id))error(registryPath,entry.id+' refers to unknown model '+id);
      for(const id of entry.sourceModels||[])if(!modelIDs.has(id))error(registryPath,entry.id+' refers to unknown source model '+id);
    }
  }catch(e){error(registryPath,e.message);}
  return {status:errors.length?'fail':'pass',...stats,errors:[...new Set(errors)]};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const result=await checkProject();console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='pass'?0:1;}catch(e){console.error(e.stack);process.exitCode=1;}
}
