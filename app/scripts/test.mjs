import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const appRoot=fileURLToPath(new URL('../',import.meta.url));
const testsRoot=path.join(appRoot,'..','tests');
async function collect(directory){
  const out=[];
  for(const entry of await readdir(directory,{withFileTypes:true})){
    if(entry.name==='node_modules'||entry.name.startsWith('.'))continue;
    const p=path.join(directory,entry.name);
    if(entry.isDirectory())out.push(...await collect(p));
    else if(entry.name.endsWith('.test.mjs'))out.push(p);
  }
  return out;
}
const names=(await collect(testsRoot)).sort();
if(!names.length)throw new Error('No tests/*.test.mjs found.');
const result=spawnSync(process.execPath,['--test',...names],{cwd:appRoot,stdio:'inherit'});
if(result.error)throw result.error;
process.exitCode=result.status??1;
