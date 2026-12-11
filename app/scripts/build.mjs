import {cp,mkdir,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {root,verifyDependencies} from './setup.mjs';
await verifyDependencies();
execFileSync(process.execPath,[path.join(root,'scripts/check.mjs')],{cwd:root,stdio:'inherit'});
const destination=path.join(root,'dist');await rm(destination,{recursive:true,force:true});await mkdir(destination,{recursive:true});
await cp(path.join(root,'web'),destination,{recursive:true,filter:source=>!path.relative(path.join(root,'web'),source).split(path.sep).some(part=>part==='tests'||part.startsWith('.'))});
console.log('Built dist/: static site with offline dependencies.');
