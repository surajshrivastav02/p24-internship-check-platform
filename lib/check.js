import {input,byName,byHost,normalize,personalDomains} from './reference.js';
import {directory,institution,news,googleResults,listing,campusNotice,manualSearches,boardTarget} from './sources.js';
const task=(fn,fallback)=>Promise.resolve().then(fn).catch(()=>fallback);
// Only public background results are reused. Vacancy and email comparisons run on each check.
const background = new Map();
async function cached(key,fetcher,fn){
 if(fetcher!==fetch)return fn();
 const existing=background.get(key);
 if(existing&&existing.until>Date.now())return existing.value;
 const value=Promise.resolve().then(fn);
 if(background.size>=128)background.delete(background.keys().next().value);
 background.set(key,{until:Date.now()+300_000,value});
 try{return await value;}catch(err){if(background.get(key)?.value===value)background.delete(key);throw err;}
}
function sig(label,text,level='neutral',url=''){return {label,text,level,url};}
function inferTerm(data,board){
 const host=data.site?.hostname||data.emailHost||'';
 return data.company||board?.board||host.replace(/^www\./,'');
}
export async function check(raw,{fetcher=fetch,googleKey=process.env.SERPER_API_KEY}={}){
 const d=input(raw),board=boardTarget(d.site);
 const dirBySite=byHost(d.site?.hostname),dirByEmail=byHost(d.emailHost);
 const org=d.company?byName(d.company):dirBySite&&dirByEmail&&dirBySite!==dirByEmail?null:dirBySite||dirByEmail;
 const term=org?.name||inferTerm(d,board);
 const collegeSource=task(()=>cached('college:'+d.college,fetcher,()=>institution(d.college,fetcher)),{name:d.college,kind:'source unavailable'});
 const [wiki,school,press,post,search,campus]=await Promise.all([
  org?{state:'reference',options:[]}:task(()=>cached('org:'+term,fetcher,()=>directory(term,fetcher)),{state:'unavailable',options:[]}),
  collegeSource,
  task(async()=>({state:'live',items:await cached('news:'+term,fetcher,()=>news(term,fetcher))}),{state:'unavailable',items:[]}),
  task(()=>listing(d.site,org,fetcher),{state:'unavailable'}),
  task(()=>googleResults(term+' '+(d.role||'internship')+' official careers',fetcher,googleKey),{state:'unavailable',items:[]}),
  collegeSource.then(school=>task(()=>campusNotice(d.campus,school,d.company||org?.name,d.role,fetcher),{state:'unavailable'}))
 ]);
 const evidence=[];const flags=[];
 const ref=org?{name:org.name,about:org.about,url:org.source,type:'First-party reference',domains:org.email}:wiki.candidate?{name:wiki.candidate.name,about:wiki.candidate.about,url:wiki.candidate.source,website:wiki.candidate.website,type:'Wikidata directory candidate',domains:wiki.candidate.domains}:null;
 if(ref)evidence.push(sig('Organisation identified',ref.about+(d.company?'':' The suggested organisation was inferred from a submitted domain.'),'reference',ref.url));
 else evidence.push(sig('Organisation unresolved',wiki.state==='ambiguous'?'Several possible directory records were found. Compare their names and business descriptions.':wiki.state==='unavailable'?'The public directory could not be reached. Use the company background search below.':'No independent domain reference was identified for this name.'));
 if(d.emailHost){
  const h=d.emailHost;
  if(personalDomains.has(h)){flags.push('Public email provider');evidence.push(sig('Recruiter email · public provider',h+' is a shared email service. Ask the employer to confirm the recruiter through its careers contact.','caution'));}
  else if(org&&org.email.includes(h))evidence.push(sig('Recruiter email · domain matches',h+' matches a reference domain for '+org.name+'. The sender and mailbox have not been authenticated.','reference',org.source));
  else if(ref?.domains.some(domain=>h===domain||h.endsWith('.'+domain)))evidence.push(sig('Recruiter email · related domain',h+' is within a directory-listed domain or a subdomain. Confirm this specific mail route independently.','neutral',ref.url));
  else if(ref){flags.push('Different email domain');evidence.push(sig('Recruiter email · different domain',h+' differs from '+ref.domains.join(', ')+'. An agency may use a separate domain. Confirm its authority directly.','caution',ref.url));}
  else evidence.push(sig('Recruiter email · unconfirmed',h+' has no independently matched employer domain for comparison.'));
 }
 if(d.site){
  const h=d.site.hostname;
  if(org?.hosts.includes(h))evidence.push(sig('Listing website · recognised host',h+' appears in the employer reference. A host match alone does not establish a current vacancy.','reference',org.source));
  else if(board)evidence.push(sig('Listing website · recruiting platform',board.provider+' hosts the board named '+board.board+'. Check that the employer links to this board.'));
  else if(ref){evidence.push(sig('Listing website · external host',h+' is outside the reviewed first-party website list. Look for this link on the employer’s careers site.','caution',ref.url));}
  else evidence.push(sig('Listing website · unconfirmed',h+' was supplied by the user. Confirm its ownership independently.'));
 }
 let matchedPosting=false;
 if(post.state==='board')evidence.push(sig('Published job-board record',post.title+' appears on the '+post.provider+' board “'+post.board+'”. Compare the role and board owner with the employer’s website.','reference',post.source));
 if(post.state==='structured'){
  const roleFit=!d.role||normalize(post.title)===normalize(d.role);
  const issuerFit=!d.company||!!byName(post.issuer)&&byName(post.issuer)===org;
  matchedPosting=!!org&&roleFit&&issuerFit&&/\bintern(?:ship)?s?\b/i.test(post.title)&&!!post.until&&Number.isFinite(Date.parse(post.until));
  evidence.push(sig('Employer job record',post.title+(post.issuer?' · '+post.issuer:'')+(post.until?' · Published closing date '+post.until:'. No closing date was provided.')+(roleFit?'':' The entered role title differs.')+(issuerFit?'':' The hiring organisation could not be independently matched.'),'reference',post.url));
 }
 if(post.state==='expired'||post.state==='missing'){flags.push('Posting no longer available');evidence.push(sig('Vacancy status',post.state==='expired'?'The published closing date has passed for '+post.title+'.':'The job board did not return a published record for that exact ID.','caution',post.source||post.url));}
 if(post.state==='official-page')evidence.push(sig('Specific vacancy unresolved','The careers page was reached. It did not expose a single structured job record for this opening.','neutral',post.url));
 if(['unavailable','unresolved'].includes(post.state))evidence.push(sig('Specific vacancy unresolved',post.state==='unavailable'?'The listing source could not be read during this check. Open the employer’s careers route separately.':'This link has no supported exact-posting check. Use the role or vacancy ID when searching.'));
 if(d.fee){flags.push('Upfront payment');evidence.push(sig('Upfront payment reported','You marked that payment was requested before starting. Pause payment and ask the employer or placement cell for independent confirmation.','caution'));}
 if(d.campus){
 const msg={unknown:'The college domain could not be independently established.',different:'The notice host differs from the college domain on record.',domain:'The host belongs to the recorded college domain. Check the actual notice, role and last date in the portal.',unavailable:'The public college page could not be read. Sign in to your usual college portal separately if necessary.'};
 if(campus.state==='public-page')evidence.push(sig('College notice · public page',('Company name '+(campus.companyMention?'found':'not found')+'. '+(d.role?'Role wording '+(campus.roleMention?'found':'not found')+'. ':'')+'Mentions can refer to earlier intakes. Check the deadline.'),'neutral',d.campus.href));
 else evidence.push(sig('College notice',msg[campus.state]||'No campus corroboration was found.',campus.state==='different'?'caution':'neutral',school?.source));
 }
 const qualifiedDomain=org&&((d.site&&org.hosts.includes(d.site.hostname))||org.email.includes(d.emailHost));
 const verdict=flags.length?{type:'caution',title:'Pause and verify',detail:flags.join(' · ')+'. Get confirmation through an independently found employer or college contact.'}:
 matchedPosting?{type:'positive',title:'Public posting corroborated',detail:'An internship record on a reviewed employer host supports the posting. Confirm the recruiter and any offer terms separately.'}:
 post.state==='board'?{type:'neutral',title:'Public job record found',detail:'The board publishes this opening. The employer’s link to the board and the recruiter’s authority still need confirmation.'}:
 qualifiedDomain?{type:'neutral',title:'Domain match only',detail:'At least one domain matches the employer reference. The specific opening and recruiter still need independent confirmation.'}:
 {type:'neutral',title:'More evidence needed',detail:'There is not enough independent evidence to establish that this particular offer is genuine.'};
 const manual=manualSearches(term,d.role,school,org?new URL(org.source).hostname:wiki.candidate?.domains?.[0]);
 return {checkedAt:new Date().toISOString(),term,verdict,evidence,ref,options:wiki.options||[],school,press,search,manual};
}
