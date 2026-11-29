'use strict';
const $=id=>document.getElementById(id);
const form=$('checker'),submit=$('submit'),report=$('report');
let request=null,serial=0;
function node(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;}
function outlink(title,href){let url;try{url=new URL(href);}catch{return node('span',title);}
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return node('span',title);
 const a=node('a',title);a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';return a;}
function group(title,description,links=[]){const box=node('section',null,'block');box.append(node('h3',title));if(description)box.append(node('p',description));if(links.length){const ul=node('ul');for(const l of links){const li=node('li');li.append(outlink(l.title,l.url));if(l.detail)li.append(node('p',l.detail));ul.append(li);}box.append(ul);}return box;}
function show(data){
 const verdict=node('div',null,'verdict '+data.verdict.type),vleft=node('div');const title=node('h2',data.verdict.title);title.id='reporttitle';vleft.append(title,node('p',data.verdict.detail));const print=node('button','Print report','print');print.type='button';print.onclick=()=>window.print();verdict.append(vleft,print);
 const timestamp=new Date(data.checkedAt).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
 const panel=node('div',null,'resultgrid'),facts=node('div'),research=node('div',null,'research');
 facts.append(node('h3','Evidence for this offer'));
 for(const e of data.evidence){const piece=node('article',null,'item'),d=node('span',null,'evidenceMark '+e.level);piece.append(d,node('strong',e.label),node('p',e.text));if(e.url)piece.append(outlink('Open source ↗',e.url));facts.append(piece);}
 if(data.options?.length&&!data.ref){research.append(group('Possible organisations','Check which record refers to the employer in your offer.',data.options.map(r=>({title:r.name,url:r.source,detail:r.about}))));}
 const ref=data.ref;if(ref)research.append(group('Company background',ref.type+' · '+ref.name,[{title:ref.type==='First-party reference'?'Employer careers reference':'Public directory record',url:ref.url},...(ref.website?[{title:'Website listed in the directory',url:ref.website}]:[])]));
 research.append(group('Search on Google','Open a search to compare the exact role, application route and deadline.',data.manual));
 if(data.search.state!=='manual'){research.append(group('Google web results',data.search.state==='unavailable'?'Live web search was unavailable. Use the Google links above.':data.search.items.length?'Search results are leads to inspect.':'No web results returned.',data.search.items));}
 research.append(group('Company news',data.press.state==='unavailable'?'Google News could not be reached for this check.':data.press.items.length?'Background coverage from Google News. Articles may refer to a similarly named organisation.':'Google News returned no coverage for this query.',data.press.items.map(x=>({title:x.title,url:x.url,detail:[x.publisher,x.date&&Number.isFinite(Date.parse(x.date))?new Date(x.date).toLocaleDateString():null].filter(Boolean).join(' · ')}))));
 const school=data.school;if(school){const links=[];if(school.portal)links.push({title:school.domain==='lpu.in'?'Open LPU UMS':'Open institution website',url:school.portal});if(school.source)links.push({title:'Institution reference',url:school.source});if(school.app)links.push({title:'Official LPU Touch instructions',url:school.app});
 research.append(group(school.name,school.domain?'Institution domain: '+school.domain+'. Check signed-in notices in your own account.':'No independent college domain was available. Use the placement office contact you already know.',links));}
 panel.append(facts,research);$('resultbody').replaceChildren(verdict,node('p',data.term+'  /  Checked '+timestamp,'time'),panel);report.hidden=false;report.focus({preventScroll:true});report.scrollIntoView({behavior:'smooth',block:'start'});$('status').textContent='Check complete: '+data.verdict.title;
}
function busy(active){submit.disabled=active;submit.classList.toggle('busy',active);submit.firstChild.textContent=active?'Checking sources… ':'Check internship ';form.setAttribute('aria-busy',String(active));}
function clearResults(){serial++;request?.abort();request=null;busy(false);report.hidden=true;$('error').hidden=true;$('status').textContent='';}
$('example').addEventListener('click',()=>{form.reset();form.elements.company.value='Infosys';form.elements.website.value='https://www.infosys.com/careers/internships.html';form.elements.role.value='InStep';form.elements.company.focus();$('status').textContent='Example populated. Select Check internship to research this programme.';});
form.addEventListener('reset',clearResults);
form.addEventListener('input',()=>{if(request||!report.hidden||!$('error').hidden)clearResults();});
form.addEventListener('submit',async e=>{e.preventDefault();clearResults();const seq=serial,fd=new FormData(form);
 const s=k=>String(fd.get(k)||'').trim();const email=s('email');
 const body={company:s('company'),website:s('website'),emailHost:email?email.slice(email.lastIndexOf('@')+1):'',role:s('role'),college:s('college'),notice:s('notice'),fee:fd.has('fee')};
 function fail(msg){$('error').textContent=msg;$('error').hidden=false;$('status').textContent='Check not completed.';}
 if(!body.company&&!body.website&&!email){fail('Enter a company name, listing website or recruiter email to begin.');form.elements.company.focus();return;}
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){fail('Enter a complete recruiter email, including its domain.');return;}
 for(const field of ['website','notice'])if(body[field]){try{const value=body[field];const u=new URL(/^[a-z][a-z0-9+.-]*:/i.test(value)?value:'https://'+value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error();
 u.search='';u.hash='';body[field]=u.href;}catch{fail('Enter a public website address that starts with HTTP or HTTPS.');return;}}
 request=new AbortController();const current=request,timer=setTimeout(()=>current.abort(),27000);busy(true);$('status').textContent='Checking public sources…';
 try{const r=await fetch('/api/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:current.signal});if(!r.headers.get('content-type')?.includes('application/json'))throw Error('The verification service is unavailable. Open the deployed site or run npm start.');const data=await r.json();if(!r.ok)throw Error(data.error||'Please retry the check.');if(seq===serial)show(data);}
 catch(err){if(seq===serial)fail(err.name==='AbortError'?'The check timed out. Try again shortly.':err.message||'The verification service is unreachable.');}
 finally{clearTimeout(timer);if(seq===serial){request=null;busy(false);}}
});
