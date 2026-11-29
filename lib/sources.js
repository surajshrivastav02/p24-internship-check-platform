import {normalize,web,publicHost,lpu,google} from './reference.js';
const UA='ListingCheckP24/1.0 (student project; public organisation research)';
const TIMEOUT=4000;
export async function read(url,{fetcher=fetch,type='json',limit=500000,method='GET',headers={},body}={}){
 const r=await fetcher(url,{method,headers:{'User-Agent':UA,...headers},body,redirect:'manual',signal:AbortSignal.timeout(TIMEOUT)});
 if(!r.ok){const e=Error('Source response '+r.status);e.status=r.status;throw e;}
 if(Number(r.headers.get('content-length'))>limit)throw Error('Source exceeded size limit');
 const reader=r.body?.getReader();if(!reader)throw Error('Empty source');
 const pieces=[];let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>limit){await reader.cancel();throw Error('Source exceeded size limit');}pieces.push(value);}}finally{reader.releaseLock();}
 const s=Buffer.concat(pieces).toString('utf8');return type==='json'?JSON.parse(s):s;
}
const wikibase=params=>'https://www.wikidata.org/w/api.php?'+new URLSearchParams({format:'json',...params});
export async function directory(name,fetcher){
 const list=await read(wikibase({action:'wbsearchentities',search:name,language:'en',limit:'5',type:'item'}),{fetcher});
 const hits=(list.search||[]).filter(x=>/^Q\d+$/.test(x.id));if(!hits.length)return {state:'empty',options:[]};
 const data=await read(wikibase({action:'wbgetentities',ids:hits.map(x=>x.id).join('|'),props:'labels|descriptions|aliases|claims',languages:'en'}),{fetcher,limit:1900000});
 const options=[];
 for(const h of hits){const e=data.entities?.[h.id];if(!e)continue;
 const sites=(e.claims?.P856||[]).filter(c=>c.rank!=='deprecated'&&!c.qualifiers?.P582).map(c=>web(c.mainsnak?.datavalue?.value)).filter(Boolean);
 if(!sites.length)continue;
 const label=e.labels?.en?.value||h.label,aliases=(e.aliases?.en||[]).map(a=>a.value);
 options.push({name:label,about:e.descriptions?.en?.value||'',source:'https://www.wikidata.org/wiki/'+h.id,website:sites[0].href,domains:[...new Set(sites.map(u=>u.hostname.replace(/^www\./,'')))],exact:[label,...aliases].some(x=>normalize(x)===normalize(name))});
 }
 const exact=options.filter(x=>x.exact);
 return {state:exact.length===1?'candidate':options.length?'ambiguous':'empty',candidate:exact.length===1?exact[0]:null,options};
}
export async function institution(name,fetcher){
 if(!name)return null;
 if(['lpu','lovely professional university','lpu in','www lpu in'].includes(normalize(name)))return {...lpu,kind:'campus reference'};
 const raw=await read('https://api.ror.org/v2/organizations?'+new URLSearchParams({query:name}),{fetcher,limit:650000});
 const matches=(raw.items||[]).filter(i=>i.status==='active'&&i.names?.some(n=>normalize(n.value)===normalize(name)));
 if(matches.length!==1)return {name,kind:'unconfirmed'};
 const org=matches[0],site=web((org.links||[]).find(v=>v.type==='website')?.value);
 if(!site)return {name,kind:'unconfirmed'};
 return {name:org.names.find(n=>n.types?.includes('ror_display'))?.value||name,domain:site.hostname.replace(/^www\./,''),source:org.id,portal:site.href,kind:'ROR record'};
}
function decodeXml(v){return String(v||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&(?:amp|lt|gt|quot|apos|#39|#x27);/g,e=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'",'&#x27;':"'"}[e]));}
export async function news(name,fetcher){
 const url='https://news.google.com/rss/search?'+new URLSearchParams({q:'"'+name.replaceAll('"','')+'"',hl:'en-IN',gl:'IN',ceid:'IN:en'});
 const xml=await read(url,{fetcher,type:'text',limit:950000});
 if(!/<rss\b/i.test(xml))throw Error('Unexpected feed');
 const value=(s,k)=>decodeXml(s.match(new RegExp('<'+k+'(?: [^>]*)?>([\\s\\S]*?)</'+k+'>','i'))?.[1]).trim();
 return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0,4).map(m=>({title:value(m[1],'title'),url:value(m[1],'link'),publisher:value(m[1],'source'),date:value(m[1],'pubDate')})).filter(x=>web(x.url)?.hostname==='news.google.com');
}
export async function googleResults(query,fetcher,key){
 if(!key)return {state:'manual',items:[]};
 const j=await read('https://google.serper.dev/search',{fetcher,method:'POST',headers:{'Content-Type':'application/json','X-API-KEY':key},body:JSON.stringify({q:query,gl:'in',num:4})});
 return {state:'live',items:(j.organic||[]).filter(r=>web(r.link)).slice(0,4).map(r=>({title:r.title,url:r.link,detail:r.snippet||''}))};
}
export function boardTarget(u){
 if(!u)return null;let m;
 if(['job-boards.greenhouse.io','boards.greenhouse.io'].includes(u.hostname)&&(m=u.pathname.match(/^\/([a-z0-9_-]{1,80})\/jobs\/(\d{1,18})\/?$/i))){
 return {provider:'Greenhouse',api:'https://boards-api.greenhouse.io/v1/boards/'+m[1]+'/jobs/'+m[2],id:m[2],board:m[1]};}
 if(['jobs.lever.co','jobs.eu.lever.co'].includes(u.hostname)&&(m=u.pathname.match(/^\/([a-z0-9_-]{1,80})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/apply)?\/?$/i))){
 return {provider:'Lever',api:'https://'+(u.hostname.includes('.eu.')?'api.eu.lever.co':'api.lever.co')+'/v0/postings/'+m[1]+'/'+m[2]+'?mode=json',id:m[2],board:m[1]};}
 return null;
}
async function publicPage(u,fetcher){
 const html=await read(u.href,{fetcher,type:'text',limit:1450000});
 return html;
}
export async function listing(u,org,fetcher){
 if(!u)return {state:'absent'};
 const board=boardTarget(u);
 if(board){try{const data=await read(board.api,{fetcher,limit:700000});
 if(String(data.id)!==board.id||!(data.title||data.text))return {state:'unresolved'};
 return {state:'board',title:data.title||data.text,provider:board.provider,board:board.board,url:u.href,source:board.api};}catch(e){if(e.status===404||e.status===410)return {state:'missing',provider:board.provider,source:board.api};throw e;}}
 if(!org?.hosts.includes(u.hostname)||!org.path.test(u.pathname)||u.protocol!=='https:')return {state:'unresolved'};
 // Fetch only reviewed careers hosts and path prefixes. User query strings are discarded.
 const html=await publicPage(u,fetcher);
 const jobs=[];function collect(node){if(Array.isArray(node)){node.forEach(collect);return;}if(!node||typeof node!=='object')return;const types=[node['@type']].flat();if(types.includes('JobPosting'))jobs.push(node);if(node['@graph'])collect(node['@graph']);}
 for(const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){try{collect(JSON.parse(m[1]));}catch{}}
 if(jobs.length!==1||typeof jobs[0].title!=='string')return {state:'official-page',url:u.href};
 const j=jobs[0];const until=typeof j.validThrough==='string'?j.validThrough:'';const end=until?Date.parse(/^\d{4}-\d\d-\d\d$/.test(until)?until+'T23:59:59Z':until):NaN;
 return {state:Number.isFinite(end)&&end<Date.now()?'expired':'structured',title:j.title.slice(0,180),issuer:typeof j.hiringOrganization?.name==='string'?j.hiringOrganization.name:'',until,url:u.href};
}
export async function campusNotice(campus,inst,company,role,fetcher){
 if(!campus)return {state:'absent'};
 if(!inst?.domain)return {state:'unknown'};
 const match=campus.hostname===inst.domain||campus.hostname.endsWith('.'+inst.domain);
 if(!match)return {state:'different'};
 if(!['lpu.in','www.lpu.in'].includes(campus.hostname)||campus.protocol!=='https:')return {state:'domain'};
 const html=await publicPage(campus,fetcher);
 const words=normalize(decodeXml(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ')));
 const contains=s=>!!s&&(' '+words+' ').includes(' '+normalize(s)+' ');
 return {state:'public-page',companyMention:contains(company),roleMention:contains(role)};
}
export function manualSearches(term,role,inst,orgDomain){
 const name=term.replaceAll('"','');const quoted='"'+name+'"';const roleWords=role||'internship';
 return [{title:'Company background',url:google(quoted+' company official website')},{title:'Current internship listing',url:google([orgDomain?'site:'+orgDomain:quoted,roleWords,'careers'].join(' '))},...(inst?[{title:'College placement notices',url:google([inst.domain?'site:'+inst.domain:inst.name,quoted,roleWords].join(' '))}]:[])];
}
