import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { magnitMiddleware } from './magnit.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.json':'application/json; charset=utf-8'};
http.createServer((req,res)=>magnitMiddleware(req,res,()=>{
  (async()=>{
    const url=new URL(req.url,'http://127.0.0.1');
    const target=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(target!==root&&!target.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
    try{const content=await fs.readFile(target);res.setHeader('Content-Type',types[path.extname(target)]??'application/octet-stream');res.end(content);}
    catch{res.writeHead(404);res.end('Not found');}
  })().catch(()=>{res.writeHead(500);res.end('Server error');});
})).listen(Number(process.env.PORT)||4173,'127.0.0.1',()=>console.log('AI Meal Planner: http://127.0.0.1:'+(Number(process.env.PORT)||4173)));
