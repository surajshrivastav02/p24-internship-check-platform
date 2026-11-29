import test from 'node:test';
import assert from 'node:assert/strict';
import {check} from '../lib/check.js';
import {input,web,employers} from '../lib/reference.js';
import {listing,boardTarget,institution,directory,googleResults,campusNotice} from '../lib/sources.js';
import handler from '../api/check.js';
const noNet=async()=>{throw Error('offline');};
const cfg={fetcher:noNet,googleKey:''};
const res=v=>new Response(typeof v==='string'?v:JSON.stringify(v));
test('requires an identity and excludes private domains, URL credentials and malformed emails',()=>{
 for(const raw of [{},{website:'file:///etc'},{website:'https://username:pass@a.com/'},{website:'127.0.0.1'},{emailHost:'x@y.com'}])assert.throws(()=>input(raw));
 assert.equal(input({website:'www.infosys.com/careers/?token=hidden#pdf'}).site.href,'https://www.infosys.com/careers/');
});
test('company known, no evidence of an opening',async()=>{
 const r=await check({company:'Infosys',college:'LPU'},cfg);assert.equal(r.verdict.title,'More evidence needed');assert.equal(r.school.domain,'lpu.in');assert.equal(r.press.state,'unavailable');assert.equal(r.search.state,'manual');
});
test('email-only domain match is bounded, free-mail and suffix impersonation get flagged',async()=>{
 assert.equal((await check({emailHost:'infosys.com'},cfg)).verdict.title,'Domain match only');
 for(const emailHost of ['infosys.com.other.org','infosys-careers.org','gmail.com'])assert.equal((await check({company:'Infosys',emailHost},cfg)).verdict.type,'caution');
 assert.equal((await check({company:'TCS',fee:true},cfg)).verdict.type,'caution');
});
test('board records need a matching ID and supported host/path',async()=>{
 const url=web('https://job-boards.greenhouse.io/p24/jobs/3991');assert.equal(boardTarget(url).id,'3991');
 assert.equal(boardTarget(web('https://job-boards.greenhouse.io.another.org/p24/jobs/3991')),null);
 assert.equal((await listing(url,null,async()=>res({id:3991,title:'Software Intern'}))).state,'board');
 assert.equal((await listing(url,null,async()=>res({id:2444,title:'Software Intern'}))).state,'unresolved');
 assert.equal((await listing(url,null,async()=>new Response('',{status:404}))).state,'missing');
 assert.match(boardTarget(web('https://jobs.eu.lever.co/company/4bfcdae9-d348-406a-9003-618847d5b582')).api,/api.eu.lever.co/);
});
test('only approved career URLs are fetched, and structured jobs check role, employer and deadline',async()=>{
 const page=(end,title='AI Intern',issuer='Infosys')=>'<script type="application/ld+json">'+JSON.stringify({'@type':'JobPosting',title,validThrough:end,hiringOrganization:{name:issuer}})+'</script>';
 const base={company:'Infosys',role:'AI Intern',website:'https://www.infosys.com/careers/jobs/test'};
 const run=(html,extra={})=>check({...base,...extra},{googleKey:'',fetcher:async u=>{if(!String(u).startsWith('https://www.infosys.com/careers/'))throw Error('other service');return res(html);}});
 assert.equal((await run(page('2099-01-01'))).verdict.type,'positive');
 assert.notEqual((await run(page('2099-01-01','Sales Lead'))).verdict.type,'positive');
 assert.notEqual((await run(page('2099-01-01','AI Intern','Other company'))).verdict.type,'positive');
 assert.notEqual((await run(page(''))).verdict.type,'positive');
 assert.equal((await run(page('2001-01-01'))).verdict.type,'caution');
 assert.equal((await run('<h1>Student programmes</h1>')).verdict.title,'Domain match only');
 let count=0;await listing(web('https://www.infosys.com/admin'),employers[0],async()=>{count++;});assert.equal(count,0);
});
test('directory ambiguity and college sources stay explicit',async()=>{
 const f=async u=>String(u).includes('wbsearchentities')?res({search:[{id:'Q1',label:'Acme'},{id:'Q2',label:'Acme'}]}):res({entities:Object.fromEntries(['Q1','Q2'].map(k=>[k,{labels:{en:{value:'Acme'}},claims:{P856:[{rank:'normal',mainsnak:{datavalue:{value:'https://acme.org/'}}}]}}]))});
 assert.equal((await directory('Acme',f)).state,'ambiguous');
 const school=await institution('Test College',async()=>res({items:[{status:'active',id:'https://ror.org/example',names:[{value:'Test College',types:['ror_display']}],links:[{type:'website',value:'https://www.college.edu'}]}]}));
 assert.equal(school.domain,'college.edu');assert.equal((await campusNotice(web('https://college.edu.other.org'),school,'Acme','Intern',noNet)).state,'different');
});
test('Google web lookup respects optional configuration, key stays server-side',async()=>{
 const data=await googleResults('Acme internship',async(url,init)=>{assert.equal(url,'https://google.serper.dev/search');assert.equal(init.headers['X-API-KEY'],'test-key');return res({organic:[{title:'Employer site',link:'https://acme.org/jobs',snippet:'Careers'}]});},'test-key');
 assert.equal(data.items.length,1);assert.ok(!JSON.stringify(data).includes('test-key'));assert.equal((await googleResults('Acme',noNet,'')).state,'manual');
});
test('public campus notice checks specific terms',async()=>{
 const r=await campusNotice(web('https://www.lpu.in/news/notice'),{domain:'lpu.in'},'Infosys','AI Intern',async()=>res('<p>Infosys announced an AI Intern role.</p>'));
 assert.equal(r.companyMention,true);assert.equal(r.roleMention,true);
});
test('API rejects GET and malformed requests',async()=>{
 function response(){return {headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(v){this.data=v;return this;}};}
 for(const [req,code] of [[{method:'GET',headers:{}},405],[{method:'POST',headers:{'content-type':'text/plain'}},415],[{method:'POST',headers:{'content-type':'application/json'},body:'{'},400]]){
 const r=response();await handler(req,r);assert.equal(r.statusCode,code);}
});
