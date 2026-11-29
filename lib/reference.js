// First-party starting points; contact domains are references, never mailbox authentication.
export const employers = [
 {name:'Infosys', aliases:['Infosys Limited','Infosys Ltd'],email:['infosys.com'],hosts:['infosys.com','www.infosys.com'],path:/^\/(careers|instep)(\/|\.|$)/i,source:'https://www.infosys.com/careers/internships.html',about:'IT services and consulting. Its student careers page describes several internship programmes.'},
 {name:'Tata Consultancy Services',aliases:['TCS','Tata Consultancy Services Limited'],email:['tcs.com'],hosts:['www.tcs.com','tcs.com'],path:/^\/careers\//i,source:'https://www.tcs.com/careers/india/internship',about:'IT services and consulting. The India careers site describes its research internship programme.'},
 {name:'Microsoft',aliases:['Microsoft Corporation','Microsoft India'],email:['microsoft.com'],hosts:['careers.microsoft.com','jobs.careers.microsoft.com','apply.careers.microsoft.com','www.microsoft.com','microsoft.com'],path:/^\/(v2\/global\/en|global\/en|careers|careers\/v2|en-us\/careers)\//i,source:'https://careers.microsoft.com/v2/global/en/universityinternship',about:'Technology company with student programmes listed on Microsoft Careers.'},
 {name:'Google',aliases:['Google LLC','Google India'],email:['google.com'],hosts:['www.google.com','google.com','careers.google.com'],path:/^\/about\/careers\/applications\//i,source:'https://www.google.com/about/careers/applications/students/',about:'Technology company. Google Careers publishes student opportunities and application routes.'},
 {name:'Amazon',aliases:['Amazon India','Amazon.com, Inc.','Amazon.com'],email:['amazon.com'],hosts:['amazon.jobs','www.amazon.jobs','www.amazon.com','amazon.com'],path:/^\/(?:[a-z]{2}\/)?(?:jobs\/|content\/en\/career-programs\/)/i,source:'https://www.amazon.jobs/content/en/career-programs/university/internships-for-students',about:'Technology and retail company. Its student internship information and vacancies are published on Amazon Jobs.'}
];
export const lpu={name:'Lovely Professional University',domain:'lpu.in',source:'https://www.lpu.in/student-services/ums.php',portal:'https://ums.lpu.in/',app:'https://www.lpu.in/events/freshmeninduction/reporting-process.php'};
export const personalDomains=new Set(['gmail.com','googlemail.com','outlook.com','hotmail.com','live.com','yahoo.com','yahoo.co.in','icloud.com','proton.me','protonmail.com','aol.com','rediffmail.com','mail.com']);
export function normalize(s){return String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
export function publicHost(s){
 if(!s || s.length>253 || s.includes('@') || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i.test(s))return false;
 return !/\.(?:localhost|local|internal|invalid|test)$/i.test(s);
}
export function web(s){
 if(!s||/\s|[\\]/.test(s)||s.length>1500)return null;
 try{const u=new URL(/^[a-z][a-z0-9+.-]*:/i.test(s)?s:'https://'+s);if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||!publicHost(u.hostname))return null;u.hash='';u.search='';return u;}catch{return null;}
}
export function byName(s){const n=normalize(s);return employers.find(o=>[o.name,...o.aliases].some(k=>normalize(k)===n));}
export function byHost(s){return employers.find(o=>o.hosts.includes(s)||o.email.includes(s));}
export function google(q){return 'https://www.google.com/search?'+new URLSearchParams({q}).toString();}
export function input(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Provide a company name, a listing URL or a recruiter email.');
 function line(key,max){const v=raw[key]??'';if(typeof v!=='string'||v.length>max||/[\x00-\x1f]/.test(v))throw Error('One of the details is too long or malformed.');return v.trim();}
 const company=line('company',110),role=line('role',110),college=line('college',110),link=line('website',1500),notice=line('notice',1500),emailHost=line('emailHost',253).toLowerCase();
 const site=web(link),campus=web(notice);
 if(link&&!site||notice&&!campus)throw Error('Enter a public HTTP or HTTPS website without a password or port.');
 if(emailHost&&!publicHost(emailHost))throw Error('Enter a valid recruiter email with a public domain.');
 if(!company&&!emailHost&&!site)throw Error('Add a company name, a recruiter email or a listing website.');
 return {company,role,college,site,campus,emailHost,fee:raw.fee===true};
}
