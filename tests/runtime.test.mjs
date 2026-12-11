import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,mkdir,writeFile,symlink,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createStaticServer,resolveRequest} from '../app/scripts/server.mjs';

const temporary=await mkdtemp(path.join(os.tmpdir(),'materials runtime '));
let checks=0;
try{
  const publicRoot=path.join(temporary,'材料 项目');await mkdir(path.join(publicRoot,'nested'),{recursive:true});
  await writeFile(path.join(publicRoot,'index.html'),'<main>MaterialsLab</main>');
  await writeFile(path.join(publicRoot,'nested','index.html'),'<main>nested</main>');
  await writeFile(path.join(publicRoot,'模块.mjs'),'export const value=1;');
  await writeFile(path.join(temporary,'outside.txt'),'not public');
  for(const request of ['/', '/index.html?view=crystal', '/nested/']){const r=await resolveRequest(request,publicRoot);assert.equal(r.status,200);assert.equal(r.type,'text/html; charset=utf-8');checks+=2;}
  const module=await resolveRequest('/%E6%A8%A1%E5%9D%97.mjs',publicRoot);assert.equal(module.status,200);assert.equal(module.type,'text/javascript; charset=utf-8');assert.equal(module.size,21);checks+=3;
  for(const request of ['/missing.js','/nested/missing']){assert.equal((await resolveRequest(request,publicRoot)).status,404);checks++;}
  for(const request of ['/%ZZ','/%00','/%5C..%5Coutside.txt']){assert.equal((await resolveRequest(request,publicRoot)).status,400);checks++;}
  assert.equal((await resolveRequest('/%2e%2e%2foutside.txt',publicRoot)).status,403);checks++;
  try{await symlink(path.join(temporary,'outside.txt'),path.join(publicRoot,'escape.txt'));assert.equal((await resolveRequest('/escape.txt',publicRoot)).status,403);checks++;}catch(error){if(!['EPERM','EACCES','ENOTSUP','EBADF'].includes(error.code))throw error;}
  console.log(JSON.stringify({suite:'local runtime',checks,status:'pass'}));
}finally{await rm(temporary,{recursive:true,force:true});}

const server=createStaticServer();
try{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url=`http://127.0.0.1:${server.address().port}`;
  for(const [file,type] of [['/tests/browser.html','text/html'],['/tests/browser-suite.js','text/javascript']]){
    const response=await fetch(url+file,{method:'HEAD'});
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-type'),new RegExp(`^${type}`));
  }
}finally{await new Promise(resolve=>server.close(resolve));}
