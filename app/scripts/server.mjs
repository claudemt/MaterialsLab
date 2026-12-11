import http from 'node:http';
import {createReadStream} from 'node:fs';
import {realpath,stat,readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {root,verifyDependencies} from './setup.mjs';

const web=path.join(root,'web');
const tests=path.join(root,'..','tests','web');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.ico':'image/x-icon','.pdf':'application/pdf','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.wasm':'application/wasm','.webmanifest':'application/manifest+json; charset=utf-8','.txt':'text/plain; charset=utf-8'};
const inside=(parent,child)=>{const relative=path.relative(parent,child);return relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative));};
export async function resolveRequest(rawURL,documentRoot=web){
  let pathname;
  try{pathname=decodeURIComponent(new URL(rawURL,'http://localhost').pathname);}catch{return {status:400};}
  if(pathname.includes('\0')||pathname.includes('\\'))return {status:400};
  try{
    const directory=await realpath(documentRoot),candidate=path.resolve(directory,'.'+pathname);
    if(!inside(directory,candidate))return {status:403};
    let resolved=await realpath(candidate);
    if(!inside(directory,resolved))return {status:403};
    let info=await stat(resolved);
    if(info.isDirectory()){resolved=await realpath(path.join(resolved,'index.html'));info=await stat(resolved);}
    if(!inside(directory,resolved)||!info.isFile())return {status:404};
    return {status:200,file:resolved,size:info.size,etag:'"'+info.size.toString(16)+'-'+Math.floor(info.mtimeMs).toString(16)+'"',type:mime[path.extname(resolved).toLowerCase()]||'application/octet-stream'};
  }catch(error){if(['ENOENT','ENOTDIR'].includes(error.code))return {status:404};throw error;}
}
export function createStaticServer(documentRoot=web){
  return http.createServer((request,response)=>{
    async function send(){
      if(!['GET','HEAD'].includes(request.method)){response.writeHead(405,{Allow:'GET, HEAD'});response.end();return;}
      const testPath=documentRoot===web&&request.url.startsWith('/tests/')?request.url.slice('/tests'.length):null;
      const resource=await resolveRequest(testPath??request.url,testPath?tests:documentRoot);
      if(resource.status!==200){response.writeHead(resource.status,{'Content-Type':'text/plain; charset=utf-8'});response.end(request.method==='HEAD'?'':http.STATUS_CODES[resource.status]);return;}
      const headers={'Content-Type':resource.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',ETag:resource.etag};
      if(request.headers['if-none-match']===resource.etag){response.writeHead(304,headers);response.end();return;}
      response.writeHead(200,{...headers,'Content-Length':resource.size});
      if(request.method==='HEAD'){response.end();return;}
      const stream=createReadStream(resource.file);stream.on('error',()=>response.destroy());response.on('close',()=>stream.destroy());stream.pipe(response);
    }
    send().catch(error=>{console.error('Request failed:',error.message);if(!response.headersSent)response.writeHead(500,{'Content-Type':'text/plain'});response.end('Internal server error');});
  });
}
function openBrowser(url){
  const command=process.platform==='win32'?['rundll32',['url.dll,FileProtocolHandler',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
  const child=spawn(command[0],command[1],{detached:true,stdio:'ignore'});child.on('error',()=>console.log('Open the address above in your browser.'));child.unref();
}
async function listen(server,port,host){
  await new Promise((resolve,reject)=>{const fail=error=>{server.off('listening',ready);reject(error);},ready=()=>{server.off('error',fail);resolve();};server.once('error',fail);server.once('listening',ready);server.listen(port,host);});
}
async function loadConfig(){
  const fallback={host:'127.0.0.1',port:8000,open:true};
  try{
    const raw=JSON.parse(await readFile(path.join(root,'..','config','server.json'),'utf8'));
    return {host:typeof raw.host==='string'&&raw.host?raw.host:fallback.host,port:Number.isInteger(raw.port)&&raw.port>=0&&raw.port<=65535?raw.port:fallback.port,open:typeof raw.open==='boolean'?raw.open:fallback.open};
  }catch{return fallback;}
}
async function main(){
  const cfg=await loadConfig();
  const args=process.argv.slice(2);let host=cfg.host,port=cfg.port,open=cfg.open,check=false,strictPort=false;
  for(let i=0;i<args.length;i++){
    if(args[i]==='--host')host=args[++i];else if(args[i]==='--port')port=Number(args[++i]);else if(args[i]==='--strictPort')strictPort=true;else if(args[i]==='--no-open')open=false;else if(args[i]==='--check')check=true;else if(args[i]==='--help'){console.log('node scripts/server.mjs [--port 8000] [--host 127.0.0.1] [--strictPort] [--no-open] [--check]');return;}else throw new Error('Unknown option: '+args[i]);
  }
  if(!host||!Number.isInteger(port)||port<0||port>65535)throw new Error('Invalid host or port.');
  try{await verifyDependencies();}catch(error){throw new Error('Offline resources are not ready. Run install.bat, or npm ci followed by npm run setup.\n'+error.message);}
  for(const file of ['index.html','data/registry.json'])if((await resolveRequest('/'+file)).status!==200)throw new Error('Missing web/'+file);
  if(check){console.log('Ready: entry point, registry and pinned offline dependencies.');return;}
  const server=createStaticServer();
  try{await listen(server,port,host);}catch(error){if(!strictPort&&error.code==='EADDRINUSE'&&['127.0.0.1','localhost','::1'].includes(host))await listen(server,0,host);else throw error;}
  const address=server.address(),displayHost=['0.0.0.0','::'].includes(host)?'127.0.0.1':host,url='http://'+(displayHost.includes(':')?'['+displayHost+']':displayHost)+':'+address.port+'/';
  console.log('[MaterialsLab] '+url);console.log('[MaterialsLab] Press Ctrl+C to stop.');
  if(open)openBrowser(url);
  const stop=()=>server.close(()=>process.exit(0));process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error.message);process.exitCode=1;});
