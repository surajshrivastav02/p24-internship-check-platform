import {check} from '../lib/check.js';
import {input} from '../lib/reference.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Use POST for a check.'});}
 if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return res.status(415).json({error:'Send JSON.'});
 let raw;
 try{const payload=req.body;
 if(Number(req.headers['content-length'])>8192||typeof payload==='string'&&Buffer.byteLength(payload)>8192)return res.status(413).json({error:'Request too large.'});
 raw=typeof payload==='string'?JSON.parse(payload):payload;
 if(JSON.stringify(raw||{}).length>8192)return res.status(413).json({error:'Request too large.'});
 input(raw);}catch(e){return res.status(400).json({error:e instanceof SyntaxError?'Invalid JSON.':e.message});}
 try{return res.status(200).json(await check(raw));}catch{return res.status(503).json({error:'The check could not be completed. Please retry.'});}
}
