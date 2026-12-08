/* LCORE loader data scopes, ID resolution, and exact TXT/CSV output.
   Pure, browser-only; never changes persisted extraction/filter records. */
(function(global){'use strict';
const FILTER=global.MRFP_FILTER;
const HEADER=['Lipper ID','MER','TER','PTR','MRFP Date (MM/DD/YYYY)'];
const keyOf=(doc,row)=>String(doc.hash)+'\u0000'+String(row.row_id);
const norm=s=>FILTER.normalize(s);
const issuerOf=d=>norm(d.fmc_key||d.issuer||d.fmc_name||'');
const identityOf=(doc,row)=>[issuerOf(doc),norm(row.fund_name),norm(row.class_name)].join('\u0001');
function recordsOf(docs){return (docs||[]).flatMap(doc=>(doc.results||[]).map(row=>({doc,row})));}
function uniqueRecords(items){const seen=new Set();return (items||[]).filter(item=>{const key=keyOf(item.doc,item.row);if(seen.has(key))return false;seen.add(key);return true;});}
/* No page slicing here: the 10-group pager controls rendering, not export scope. */
function selectRecords(scope,{active,listed=[],saved=[],fund='all',search='',filterApplied=false,filtered=[]}={}){
 if(scope==='listed')return uniqueRecords(recordsOf(listed));
 if(scope==='all')return uniqueRecords(recordsOf(saved));
 if(scope==='filtered')return filterApplied?uniqueRecords(filtered):[];
 if(scope!=='showed')throw Error('Unsupported download scope: '+scope);
 if(filterApplied)return uniqueRecords(filtered);
 if(!active)return [];
 const chosen=fund==='all'?null:active.funds?.[Number(fund)]?.name;
 if(fund!=='all'&&!chosen)return [];
 const query=String(search||'').toLowerCase().trim();
 return uniqueRecords(recordsOf([active]).filter(({row})=>(!chosen||row.fund_name===chosen)&&(!query||(String(row.fund_name)+' '+String(row.class_name)).toLowerCase().includes(query))));
}
function packAsDocs(records){
 const docs=new Map();for(const {doc,row} of uniqueRecords(records)){
  const key=String(doc.hash);if(!docs.has(key))docs.set(key,{...doc,results:[],funds:[]});
  const target=docs.get(key);target.results.push(row);
  const fund=doc.funds?.find(f=>f.name===row.fund_name);
  if(fund&&!target.funds.some(f=>f.name===fund.name))target.funds.push(fund);
 }return [...docs.values()];
}
function formatDate(value){
 if(value===null||value===undefined||value==='')return '';
 const str=String(value).trim(),m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
 if(!m)throw Error('Invalid reporting date (expected YYYY-MM-DD): '+str);
 const year=+m[1],month=+m[2],day=+m[3],check=new Date(Date.UTC(year,month-1,day));
 if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)throw Error('Invalid reporting date: '+str);
 return `${m[2]}/${m[3]}/${m[1]}`;
}
function metric(value){
 if(value===null||value===undefined||value==='')return '';
 const text=String(value);if(!/^(?:\d+)(?:\.\d+)?$/.test(text)||!Number.isFinite(Number(text)))throw Error('Non-numeric metric cannot be exported: '+text);
 return text;
}
function safeId(value){
 const id=String(value??'');
 if(/[\r\n\t\u0000-\u001f]/.test(id)||/^[=+@-]/.test(id))throw Error('Lipper ID contains unsafe characters.');
 return id;
}
function serialize(records,idByIdentity={},format='csv'){
 if(!['csv','txt'].includes(format))throw Error('Unsupported LCORE format');
 const rows=[HEADER];
 for(const {doc,row} of uniqueRecords(records)){
  const id=typeof idByIdentity.get==='function'?idByIdentity.get(identityOf(doc,row)):idByIdentity[identityOf(doc,row)];
  rows.push([safeId(id),metric(row.MER),doc.terDefinition==='total-expense-ratio-v1'?metric(row.TER):'',metric(row.PTR),formatDate(row.report_date||doc.report_date)]);
 }
 const quote=s=>/[",\r\n]/.test(String(s))?'"'+String(s).replace(/"/g,'""')+'"':String(s);
 const content=rows.map(r=>format==='txt'?r.join('\t'):r.map(quote).join(',')).join('\r\n')+'\r\n';
 return {content,blob:new Blob([content],{type:format==='txt'?'text/plain;charset=utf-8':'text/csv;charset=utf-8'}),rows:rows.length-1};
}
function readEntries(entries,documents){
 const candidates=new Map(),ids=new Set();
 const universe=uniqueRecords(recordsOf(documents)),byRow=new Map(universe.map(x=>[keyOf(x.doc,x.row),x]));
 for(const [index,entry] of (entries||[]).entries()){
  const id=String(entry.id??entry.lipperId??'').trim();if(!id||!entry.name)continue;
  safeId(id);ids.add(id);
  // Reuse existing fund-and-class matcher, but never trust its broadening as an
  // automatic *Lipper ID assignment*. Disambiguate class identities separately.
  const matches=FILTER.matchEntries([{...entry,index}],documents).matches||[];
  const found=[];for(const match of matches){const item=byRow.get(match.docHash+'\u0000'+match.rowId);if(item)found.push(item);}
  const fundMatch=FILTER.fundMatchForEntry(entry,universe.map(x=>x.row.fund_name));
  // Exact published class label takes priority over intentional filtering
  // expansions such as Class A -> A Prestige.
  let matching=found;
  if(fundMatch?.classQuery){
   const exact=found.filter(item=>norm(item.row.class_name)===norm(fundMatch.classQuery));
   if(exact.length)matching=exact;
  }
  if(!candidates.has(id))candidates.set(id,new Set());
  for(const item of matching)candidates.get(id).add(identityOf(item.doc,item.row));
 }
 return candidates;
}
/* An issue exists for each supplied ID with multiple candidate class identities,
   plus an issue when several IDs compete for a single identity. Every ambiguity
   is resolved in one dialog; unresolved / conflicting edges never leak to export. */
function prepareMapping(entries,documents,targetRecords){
 const full=readEntries(entries,documents);
 const scopeKeys=targetRecords?new Set(targetRecords.map(({doc,row})=>identityOf(doc,row))):null;
 const candidates=new Map([...full].filter(([,keys])=>!scopeKeys||[...keys].some(key=>scopeKeys.has(key))));
 const labels=new Map();
 for(const {doc,row} of recordsOf(documents))labels.set(identityOf(doc,row),{issuer:doc.issuer||doc.fmc_key||'',fund:row.fund_name,className:row.class_name});
 const identityCandidates=new Map();
 for(const [id,keys] of candidates)for(const key of keys){if(!identityCandidates.has(key))identityCandidates.set(key,new Set());identityCandidates.get(key).add(id);}
 const issues=[];
 for(const [id,keys] of candidates)if(keys.size>1)issues.push({key:'id:'+id,type:'id',id,title:'One Lipper ID matches multiple classes',candidates:[...keys].sort().map(key=>({value:key,label:`${labels.get(key)?.fund||''} · ${labels.get(key)?.className||''} · ${labels.get(key)?.issuer||''}`}))});
 for(const [key,ids] of identityCandidates)if(ids.size>1)issues.push({key:'class:'+key,type:'class',identity:key,title:'Conflicting Lipper IDs for one class',candidates:[...ids].sort().map(id=>({value:id,label:id})),record:labels.get(key)});
 issues.sort((a,b)=>a.key.localeCompare(b.key));
 return {candidates,issues,labels,identityCandidates};
}
function resolveMapping(prepared,decisions=new Map()){
 const result=new Map(),bad=[];
 for(const [id,keys] of prepared.candidates){
  if(!keys.size)continue;
  const choice=keys.size===1?[...keys][0]:decisions.get('id:'+id);
  if(keys.size>1&&choice===undefined){bad.push('Unresolved Lipper ID '+id);continue;}
  if(!choice)continue;
  if(!keys.has(choice)){bad.push('Invalid class selection for '+id);continue;}
  const classOptions=prepared.identityCandidates.get(choice);
  if(classOptions?.size>1){
   const winner=decisions.get('class:'+choice);
   if(winner===undefined){bad.push('Unresolved conflicting ID for class');continue;}
   if(winner!==id)continue;
  }
  if(result.has(choice)&&result.get(choice)!==id)bad.push('Multiple IDs assigned to one class');
  else result.set(choice,id);
 }
 // A source ID can only identify one fund/class identity in an export.
 const used=new Map();for(const [identity,id] of result){if(used.has(id)&&used.get(id)!==identity)bad.push('Duplicate Lipper ID assigned to different classes: '+id);used.set(id,identity);}
 return {mapping:result,errors:[...new Set(bad)]};
}
global.MRFP_LCORE={HEADER,identityOf,selectRecords,uniqueRecords,packAsDocs,formatDate,serialize,prepareMapping,resolveMapping};
})(globalThis);
