import http from 'node:http';
import {readFile} from 'node:fs/promises';
import handler from './api/check.js';
const files=new Map([['/',['index.html','text/html']],['/index.html',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']],['/icon.svg',['icon.svg','image/svg+xml']]]);
const port=Number(process.env.PORT||3000);
http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/api/check'){
  let parts=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>8192){res.writeHead(413);res.end('Too large');return;}parts.push(chunk);}
  req.body=Buffer.concat(parts).toString('utf8');res.status=(code)=>{res.statusCode=code;return res;};
  res.json=(obj)=>{res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(obj));};return handler(req,res);
 }
 if(!files.has(path)||req.method!=='GET'){res.writeHead(404);res.end('Not found');return;}
 const [f,t]=files.get(path);try{const bytes=await readFile(new URL('./public/'+f,import.meta.url));res.writeHead(200,{'Content-Type':t+'; charset=utf-8','X-Content-Type-Options':'nosniff'});res.end(bytes);}catch{res.writeHead(404);res.end();}
}).listen(port,()=>console.log('Listing Check ready on port '+port));
