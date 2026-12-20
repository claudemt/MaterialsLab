import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {PassThrough} from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import {
  aiEnabled,
  buildSidecarHeaders,
  createAiBridge,
  isAiRequestPath,
  parseReadyLine,
  readRequestBody,
  resolveVendorShareAgentFile,
  sendJson
} from '../app/scripts/ai-bridge.mjs';
import {createStaticServer} from '../app/scripts/server.mjs';

let checks=0;
const temporary=await mkdtemp(path.join(os.tmpdir(),'materials ai bridge '));
const servers=[];
const listen=async server=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}`;
};

try{
  assert.equal(parseReadyLine('MATERIALSLAB_AI_READY 43210'),43210);checks++;
  for(const line of ['','MATERIALSLAB_AI_READY 0','MATERIALSLAB_AI_READY 70000','other 12'])assert.equal(parseReadyLine(line),0);checks++;
  assert.equal(isAiRequestPath('/api/ai'),true);assert.equal(isAiRequestPath('/api/ai/status'),true);checks++;
  assert.equal(isAiRequestPath('/api/airead'),false);assert.equal(isAiRequestPath('/api'),false);checks++;
  assert.equal(aiEnabled({}),true);checks++;
  for(const value of ['0','false','OFF','no','disabled'])assert.equal(aiEnabled({MATERIALSLAB_AI_ENABLED:value}),false);checks++;
  assert.equal(aiEnabled({MATERIALSLAB_AI_ENABLED:'1'}),true);checks++;

  const projectRoot=path.join(temporary,'project');
  const webRoot=path.join(projectRoot,'app','vendor','shareagent','web');
  await mkdir(path.join(webRoot,'lib'),{recursive:true});
  await writeFile(path.join(webRoot,'shareagent.js'),"console.log('ok');");
  await writeFile(path.join(webRoot,'lib','style.css'),'body{}');
  await writeFile(path.join(projectRoot,'app','vendor','shareagent','secret.txt'),'secret');
  const resolved=resolveVendorShareAgentFile(projectRoot,'/vendor/shareagent/shareagent.js');
  assert.equal(resolved?.relative,'shareagent.js');assert.equal(resolved?.target,path.resolve(webRoot,'shareagent.js'));checks++;
  assert.equal(resolveVendorShareAgentFile(projectRoot,'/vendor/shareagent/lib/style.css')?.relative,'lib/style.css');checks++;
  for(const candidate of [
    '/vendor/shareagent/',
    '/vendor/shareagent/../secret.txt',
    '/vendor/shareagent/..%2fsecret.txt',
    '/vendor/shareagent/%2e%2e/secret.txt',
    '/vendor/shareagent/%252e%252e/secret.txt',
    '/vendor/shareagent/%5c..%5csecret.txt',
    '/vendor/shareagent/shareagent.js%00.txt',
    '/vendor/shareagent/%ZZ',
    '/vendor/shareagent/lib',
    '/vendor/shareagent/missing.js',
    '/vendor/shareagent/lib/../../secret.txt',
    '/vendor/other/shareagent.js'
  ])assert.equal(resolveVendorShareAgentFile(projectRoot,candidate),null,candidate);checks++;

  const headers=buildSidecarHeaders({
    req:{headers:{'content-type':'application/json','authorization':'Bearer abc','x-shareagent-run':'r1'}},
    internalToken:'internal',
    body:Buffer.from('{}')
  });
  assert.equal(headers['x-materiallab-ai-internal'],'internal');
  assert.equal(headers.authorization,'Bearer abc');
  assert.equal(headers['x-shareagent-run'],'r1');
  assert.equal(headers.accept,'application/json');
  assert.equal(headers.host,'127.0.0.1');
  assert.equal(headers['content-length'],'2');checks++;

  const input=new PassThrough();input.method='POST';input.headers={};
  const reading=readRequestBody(input,16);
  input.end('hello world');
  assert.equal((await reading).toString(),'hello world');checks++;
  const tooLarge=new PassThrough();tooLarge.method='POST';tooLarge.headers={'content-length':'20'};
  await assert.rejects(readRequestBody(tooLarge,4),error=>error.status===413);checks++;
  const streamed=new PassThrough();streamed.method='POST';streamed.headers={};
  const streamedPromise=readRequestBody(streamed,4);
  streamed.write(Buffer.from('12345'));
  await assert.rejects(streamedPromise,error=>error.status===413);streamed.destroy();checks++;
  const getInput=new PassThrough();getInput.method='GET';getInput.headers={'content-length':'99'};
  assert.equal((await readRequestBody(getInput,1)).length,0);checks++;

  const docRoot=path.join(temporary,'doc');
  await mkdir(docRoot,{recursive:true});
  await writeFile(path.join(docRoot,'index.html'),'<main>static</main>');
  const bridge=createAiBridge({
    root:projectRoot,
    enabled:false,
    log:()=>{},
    logError:()=>{}
  });
  const server=createStaticServer(docRoot,{
    projectRoot,
    aiBridge:{
      async handleRequest(req,res,url){
        const body=await readRequestBody(req,1024);
        sendJson(res,200,{route:'ai',method:req.method,path:url.pathname,query:url.search,body:body.toString('utf8')});
      }
    }
  });
  const base=await listen(server);
  const status=await fetch(`${base}/api/ai/status?x=1`);
  assert.equal(status.status,200);
  assert.deepEqual(await status.json(),{route:'ai',method:'GET',path:'/api/ai/status',query:'?x=1',body:''});checks++;
  const echoed=await fetch(`${base}/api/ai/workflows/qa/run`,{method:'POST',headers:{'content-type':'application/json'},body:'{"hello":1}'});
  assert.equal(echoed.status,200);
  assert.equal((await echoed.json()).body,'{"hello":1}');checks++;
  assert.equal((await fetch(`${base}/api/airead`)).status,404);checks++;
  const vendor=await fetch(`${base}/vendor/shareagent/shareagent.js?v=1`);
  assert.equal(vendor.status,200);
  assert.match(vendor.headers.get('content-type'),/^text\/javascript/);
  assert.equal(await vendor.text(),"console.log('ok');");
  const etag=vendor.headers.get('etag');
  assert.ok(etag);checks++;
  const notModified=await fetch(`${base}/vendor/shareagent/shareagent.js`,{headers:{'if-none-match':etag}});
  assert.equal(notModified.status,304);checks++;
  const vendorHead=await fetch(`${base}/vendor/shareagent/shareagent.js`,{method:'HEAD'});
  assert.equal(vendorHead.status,200);
  assert.equal(vendorHead.headers.get('content-length'),String(Buffer.byteLength("console.log('ok');")));checks++;
  for(const candidate of [
    '/vendor/shareagent/..%2fsecret.txt',
    '/vendor/shareagent/%2e%2e/secret.txt',
    '/vendor/shareagent/%5c..%5csecret.txt',
    '/vendor/shareagent/lib',
    '/vendor/shareagent'
  ])assert.equal((await fetch(base+candidate)).status,404,candidate);checks++;
  const page=await fetch(`${base}/`);
  assert.equal(page.status,200);
  assert.equal(await page.text(),'<main>static</main>');checks++;

  const disabledServer=createStaticServer(docRoot,{projectRoot,aiBridge:bridge});
  const disabledBase=await listen(disabledServer);
  const disabledResponse=await fetch(`${disabledBase}/api/ai/status`);
  assert.equal(disabledResponse.status,503);
  const disabledPayload=await disabledResponse.json();
  assert.equal(disabledPayload.code,'ai_disabled');
  assert.equal(disabledPayload.ok,false);checks++;

  const idle=createAiBridge({
    root:projectRoot,
    enabled:true,
    log:()=>{},
    logError:()=>{}
  });
  const idleServer=createStaticServer(docRoot,{projectRoot,aiBridge:idle});
  const idleBase=await listen(idleServer);
  const idleResponse=await fetch(`${idleBase}/api/ai/status`);
  assert.equal(idleResponse.status,503);
  const idlePayload=await idleResponse.json();
  assert.equal(idlePayload.code,'ai_unavailable');
  assert.equal(idlePayload.status,'idle');checks++;
  idle.stop();

  const plainServer=createStaticServer(docRoot,{projectRoot});
  const plainBase=await listen(plainServer);
  assert.equal((await fetch(`${plainBase}/api/ai/status`)).status,404);checks++;

  console.log(JSON.stringify({suite:'ai bridge and static server integration',checks,status:'pass'}));
}finally{
  await Promise.all(servers.map(server=>new Promise(resolve=>server.close(resolve))));
  await rm(temporary,{recursive:true,force:true});
}
