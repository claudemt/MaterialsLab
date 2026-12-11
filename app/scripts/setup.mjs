import {cp,mkdir,open,readFile,rename,rm,stat,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

export const root=fileURLToPath(new URL('../',import.meta.url));
export const dependencies=path.join(root,'web/deps');
const versions={three:'0.160.0',mathjax:'3.2.2'};
const required=['three/three.module.min.js','three/addons/geometries/ConvexGeometry.js','three/addons/renderers/CSS2DRenderer.js','three/LICENSE','mathjax/tex-svg.js','mathjax/input/tex/extensions/boldsymbol.js','mathjax/LICENSE'];
const installOperations={cp,mkdir,readFile,rename,rm,stat,writeFile};
export async function lockHash(){return createHash('sha256').update(await readFile(path.join(root,'package-lock.json'))).digest('hex');}

async function checkRequiredFiles(base,names,ops=installOperations){
  for(const name of names){
    const info=await ops.stat(path.join(base,name)).catch(()=>null);
    if(!info||!info.isFile())throw new Error('Missing dependency: '+name);
    if('size' in info&&info.size<=0)throw new Error('Empty dependency file: '+name);
  }
}
export async function verifyDependencies(){
  const manifest=JSON.parse(await readFile(path.join(dependencies,'manifest.json'),'utf8'));
  if(manifest.lockHash!==await lockHash())throw new Error('Dependencies do not match package-lock.json. Run install.bat or npm run setup.');
  for(const [name,version] of Object.entries(versions))if(manifest.versions?.[name]!==version)throw new Error('Wrong dependency version: '+name);
  await checkRequiredFiles(dependencies,required);
  return manifest;
}

// Atomically switch the staged dependency tree into place. The previous tree
// is moved aside first (rename is atomic), so a failure during the final
// rename restores it instead of leaving web/deps deleted. Only after the new
// tree is live is the backup removed.
export async function commitDependencyStage(stage,{target=dependencies,requiredFiles=required,ops=installOperations}={}){
  await checkRequiredFiles(stage,requiredFiles,ops);
  const backup=`${target}.backup-${process.pid}`;
  await ops.rm(backup,{recursive:true,force:true});
  let previousMoved=false;
  try{
    await ops.rename(target,backup);
    previousMoved=true;
  }catch(error){
    if(error.code!=='ENOENT')throw error;
  }
  try{
    await ops.rename(stage,target);
  }catch(error){
    if(previousMoved)await ops.rename(backup,target).catch(()=>{});
    throw error;
  }
  await ops.rm(backup,{recursive:true,force:true}).catch(()=>{});
  return {committed:true,backup};
}

// Cross-process guard so two setup runs cannot interleave their switches.
export async function withInstallLock(operation,lockPath=path.join(root,'web/.deps-install.lock')){
  let handle;
  try{
    handle=await open(lockPath,'wx');
  }catch(error){
    if(error.code==='EEXIST')throw new Error('Another dependency install is already running. If it crashed, delete '+lockPath+' and retry.');
    throw error;
  }
  try{
    return await operation();
  }finally{
    await handle.close().catch(()=>{});
    await rm(lockPath,{force:true}).catch(()=>{});
  }
}

export async function prepareDependencies(){
  for(const [name,version]of Object.entries(versions)){
    const actual=JSON.parse(await readFile(path.join(root,'node_modules',name,'package.json'),'utf8')).version;
    if(actual!==version)throw new Error(`${name}: expected ${version}, found ${actual}. Run npm ci.`);
  }
  return withInstallLock(async()=>{
    const stage=path.join(root,'web/.deps-'+process.pid);
    await rm(stage,{recursive:true,force:true});await mkdir(path.join(stage,'three'),{recursive:true});
    try{
      await cp(path.join(root,'node_modules/three/build/three.module.min.js'),path.join(stage,'three/three.module.min.js'));
      await cp(path.join(root,'node_modules/three/examples/jsm'),path.join(stage,'three/addons'),{recursive:true});
      await cp(path.join(root,'node_modules/three/LICENSE'),path.join(stage,'three/LICENSE'));
      await cp(path.join(root,'node_modules/mathjax/es5'),path.join(stage,'mathjax'),{recursive:true});
      await cp(path.join(root,'node_modules/mathjax/LICENSE'),path.join(stage,'mathjax/LICENSE'));
      await writeFile(path.join(stage,'manifest.json'),JSON.stringify({versions,lockHash:await lockHash()},null,2)+'\n');
      await commitDependencyStage(stage);
    }finally{await rm(stage,{recursive:true,force:true});}
    await verifyDependencies();
    return true;
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    await prepareDependencies();
    execFileSync(process.execPath,[path.join(root,'scripts/build-search.mjs')],{cwd:root,stdio:'inherit'});
    console.log('Ready: pinned dependencies and local search index.');
  }catch(error){console.error('Setup failed:',error.message);process.exitCode=1;}
}
