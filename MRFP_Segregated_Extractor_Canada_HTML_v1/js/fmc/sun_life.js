/* Sun Life Assurance Company of Canada — SunWise and Clarica Fund Facts.
   Product-specific branches: SunWise Elite Segregated Funds (Class A/B/C),
   SunWise I Segregated Funds (Basic/Full),
   SunWise Essential Series (Investment/Estate/Income), and
   SunWise Essential Series 2 (Investment/Estate/Income SL Only), and
   SunWise II (Full/Combined/Basic, with and without 2001 qualifier).
   Clarica Portfolio and Clarica MVP have distinct validated sales-option / fund-version tables.
   Quick Facts shows FER, NEVER MER (or FER range in Essential 2).
   The MER source is the separate
   Ongoing fund expenses table; printed TER there means TRADING expense ratio,
   never Total Expense Ratio. Preserve the insurer, not the underlying manager. */
/* Website-printed GIF Fund Facts: native text only. The HTML print text order
   is cell-major; validate geometry as well as ordered labels. No class/family
   whitelist, fixed class count, fixed page number or fund-name exceptions. */
function sunGifRoute(){
 const issuer='Sun Life Assurance Company of Canada', clean=i=>UTIL.clean(i?.str),
  list=p=>(p?.items||[]).filter(i=>clean(i)), one=a=>a.length===1?a[0]:null,
  join=a=>UTIL.clean(a.map(clean).join(' ')), right=i=>i.x+i.w,
  near=(a,b,t=2)=>Math.abs(a.y-b.y)<=t,
  missing=s=>/^(?:N\/A|NA|[-–—−]|Nil|not available)$/i.test(s),
  numeric=s=>/^\d+(?:,\d{3})*(?:\.\d+)?$/.test(s)?Number(s.replace(/,/g,'')):null,
  date=s=>{const m=s.match(/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}),? (20\d{2})$/i);
   if(!m)return null;const month=['january','february','march','april','may','june','july','august','september','october','november','december'].indexOf(m[1].toLowerCase());
   const d=new Date(Date.UTC(+m[3],month,+m[2]));return d.getUTCMonth()===month?d.toISOString().slice(0,10):null;},
  box=a=>({left:Math.min(...a.map(i=>i.x)),right:Math.max(...a.map(right)),top:Math.max(...a.map(i=>i.y)),bottom:Math.min(...a.map(i=>i.y))}),
  evidence=(p,i,kind,scope,blank=false)=>({page:p.page,source:clean(i),sourceText:clean(i),box:UTIL.box(i),kind,scope,isMissing:blank});
 function candidate(p){
  const a=list(p),i=a.findIndex(v=>clean(v)===issuer);
  // Require a cover issuer, Fund Facts and the website-print signature in the
  // header, not an occurrence of an insurer/manager in holdings or footnotes.
  return i>=0&&i<3&&clean(a[i+1])==='FUND FACTS'&&a[i].y>a[i+1].y&&
   a.slice(i+2,i+12).some(v=>/^sunlifegifs\.ca\/fundfacts\/?$/i.test(clean(v)));
 }
 function cover(p){
  if(!candidate(p))return null;const a=list(p),i=a.findIndex(v=>clean(v)===issuer),
   quick=one(a.filter(v=>clean(v)==='Quick facts'));
  const d=a.findIndex((v,j)=>j>i+2&&j<i+12&&date(clean(v)));
  const family=clean(a[i+2]), title=a.slice(i+3,d), name=join(title);
  if(!quick||d<i+4||!family||!name.startsWith(family+' ')||
   !title.every((v,j)=>v.y<(j?title[j-1]:a[i+2]).y&&Math.abs(v.x-a[i].x)<5)||
   a[d].y>=title.at(-1).y||quick.y>=a[d].y)return null;
  return {family,name,publicationDate:date(clean(a[d])),quick};
 }
 // Read consecutive wrapped heading cells in source order. Match the complete
 // heading, never a loose MER/TER substring in explanatory text.
 function headers(a,patterns){
  let at=0;const groups=[];
  for(const re of patterns){let g=[];while(at<a.length&&g.length<5){g.push(a[at++]);if(re.test(join(g)))break;}
   if(!re.test(join(g)))return null;groups.push(g);}
  const bounds=groups.map(box);
  if(bounds.some((b,j)=>j&&(b.left<bounds[j-1].right-2||Math.abs(b.top-bounds[0].top)>15)))return null;
  return {bounds,rest:a.slice(at)};
 }
 const summaryHeads=[/^Date fund created$/i,/^Date series available$/i,/^Total value of the fund$/i,/^Total value on$/i,/^Fund manager$/i,/^Fund sub-\s*advisor$/i,/^Portfolio turnover rate$/i];
 const quickHeads=[/^(?:Guarantee Series - )?Sales charge option$/i,/^Minimum investment$/i,/^Management expense ratio\s*\(MER\)\s*\(%\)$/i,/^Net asset value per unit$/i,/^Number of units outstanding$/i];
 function quickTable(p,h){
  const a=list(p),start=a.indexOf(h.quick),end=a.findIndex((v,j)=>j>start&&clean(v)==='What does the fund invest in?');
  if(end<0)throw Error('Quick facts boundary missing');
  const b=a.slice(start+1,end),split=b.findIndex(v=>/^(?:Guarantee Series - Sales charge|Sales charge)(?: option)?$/i.test(clean(v)));
  if(split<0)throw Error('Quick facts class heading missing');
  const summary=headers(b.slice(0,split),summaryHeads),classes=headers(b.slice(split),quickHeads);
  if(!summary||!classes)throw Error('unsupported Quick facts header/column arrangement');
  const sb=summary.bounds,cb=classes.bounds;
  const s=summary.rest;
  if(!s.length||s.some(v=>v.y>=Math.min(...sb.map(b=>b.bottom))||v.y<=Math.max(...cb.map(b=>b.top))))throw Error('summary row geometry');
  // Summary cells are left aligned, headings centered. Use the gap between
  // preceding header and following header to bound the cell start, then require
  // the date/turnover cell to have the expected content and be unique.
  const ds=one(s.filter(v=>v.x>=sb[2].right-8&&v.x<sb[4].left-10&&/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/i.test(clean(v))));
  const dc=ds?s.filter(v=>Math.abs(v.x-ds.x)<2):[];
  const d=date(join(dc));if(!d||d>h.publicationDate)throw Error('financial reference date not verified');
  const pc=s.filter(v=>v.x>=sb[5].right-8&&v.x<=sb[6].right+3);
  const ptr=one(pc);if(!ptr||!(missing(clean(ptr))||/^\d+(?:\.\d+)?\s*%$/.test(clean(ptr))))throw Error('PTR column/cell not verified');
  // Each row consists of a nonempty, arbitrary published label, then four
  // same-baseline financial cells. Wrapped label lines surround that baseline.
  const rows=new Map(),invalid=new Set();let rest=classes.rest.slice(),lastY=Infinity;
  while(rest.length){
   const k=rest.findIndex(v=>v.x>=cb[0].right-3); // minimum investment column
   if(k<1||rest.length<k+4)throw Error('Quick facts row/cell mapping incomplete');
   const label=rest.slice(0,k),cells=rest.slice(k,k+4),name=join(label),[min,mer,nav,uos]=cells;
   rest=rest.slice(k+4);
   if(rows.has(name)||invalid.has(name))throw Error('duplicate Quick facts class '+name);
   const geom=label.every(v=>right(v)<=min.x+1&&Math.abs(v.y-min.y)<=Math.max(8,label.length*6))&&
    cells.every((v,j)=>near(v,min)&&v.x>=cb[j].right-8&&v.x<=cb[j+1].right+2&&(!j||v.x>right(cells[j-1])))&&
    min.y<lastY-3&&min.y<Math.min(...cb.map(b=>b.bottom));
   lastY=min.y;
   if(!geom){invalid.add(name);continue;}
   const money=v=>/^\$\d+(?:,\d{3})*(?:\.\d+)?$/.test(clean(v));
   const mv=numeric(clean(mer)),uv=numeric(clean(uos)),unavailable=missing(clean(mer))&&missing(clean(nav))&&missing(clean(uos));
   if(!(unavailable||(mv!==null&&uv!==null&&money(nav)&&money(min)))){invalid.add(name);continue;}
   rows.set(name,{mer,uos,unavailable,value:mv});
  }
  if(!rows.size&&!invalid.size)throw Error('no Quick facts classes');
  return {date:d,ptr,rows,invalid};
 }
 function ongoing(section,h){
  const candidates=section.flatMap(p=>list(p).filter(v=>clean(v)==='Ongoing fund expenses').map(v=>({p,v})));
  const c=one(candidates);if(!c)throw Error('missing/ambiguous Ongoing fund expenses');
  const {p,v}=c,a=list(p),start=a.indexOf(v),end=a.findIndex((i,j)=>j>start&&clean(i)==='Trailing commission');
  if(end<0)throw Error('Ongoing fund expenses boundary missing or split');
  const b=a.slice(start+1,end),head=b.findIndex(i=>/^Guarantee series$/i.test(clean(i)));
  if(head<0||!(/Trading Expense Ratio\s*\(TER\)/i.test(join(b.slice(0,head)))))throw Error('ongoing expense heading/definition not verified');
  const hd=headers(b.slice(head),[/^Guarantee series$/i,/^MER\s*\(%\)$/i]);
  if(!hd)throw Error('unsupported Ongoing fund expenses columns');
  const rows=new Map(),invalid=new Set();let rest=hd.rest.slice(),lastY=Infinity;
  while(rest.length){
   const k=rest.findIndex(i=>i.x>=hd.bounds[1].left-3);
   if(k<1)throw Error('ongoing class/metric mapping incomplete');
   const label=rest.slice(0,k),mer=rest[k],name=join(label);rest=rest.slice(k+1);
   if(rows.has(name)||invalid.has(name))throw Error('duplicate ongoing class '+name);
   const valid=label.every(i=>right(i)<=mer.x+1&&Math.abs(i.y-mer.y)<=Math.max(8,label.length*6))&&
    Math.abs(mer.x-hd.bounds[1].left)<=4&&mer.y<lastY-3&&mer.y<hd.bounds[1].bottom;
   lastY=mer.y;const value=numeric(clean(mer));
   if(!valid||(value===null&&!missing(clean(mer)))){invalid.add(name);continue;}
   rows.set(name,{mer,value,unavailable:value===null});
  }
  return {p,rows,invalid};
 }
 function verifyContinuation(section,h){
  // Browser page counters, when printed, must be complete and in order.
  const counters=section.map(p=>one(list(p).filter(i=>/^\d+\/\d+$/.test(clean(i))&&i.y<35&&i.x>p.width*.8)));
  if(counters.some(Boolean)&&!counters.every((i,j)=>i&&clean(i)===`${j+1}/${section.length}`))throw Error('continuation page numbering mismatch');
  // The website repeats the full fund name in the annual performance table.
  // Verify each title cell against the cover, not an arbitrary holdings name.
  let count=0;
  for(const p of section){const a=list(p);for(let j=0;j<a.length;j++){
   if(!/^20\d{2}$/.test(clean(a[j]))||!a[j+1]||!a[j+2]||!near(a[j],a[j+1])||!near(a[j],a[j+2])||a[j+1].x<=a[j].x||a[j+2].x<=a[j+1].x||!/^[-+]?\d+(?:\.\d+)?$/.test(clean(a[j+2])))continue;
   // Limit to rows in the performance table by heading in same page.
   if(!a.slice(0,j).some(i=>clean(i)==='Fund Name'))continue;
   if(clean(a[j+1])!==h.name)throw Error('continuation performance fund title mismatch');count++;
  }}
  // No history is possible for newly launched funds. Do not require a return
  // table, but require page-counter continuity in that case.
  if(!count&&!counters.every(Boolean))throw Error('continuation identity not verified');
 }
 function extract(index){
  const warnings=[],funds=[],results=[],seen=new Set(),covers=index.map((p,i)=>candidate(p)?i:-1).filter(i=>i>=0);
  for(let n=0;n<covers.length;n++){
   const section=index.slice(covers[n],covers[n+1]??index.length),p=section[0];let h;
   try{
    h=cover(p);if(!h)throw Error('cover/title identity failure');verifyContinuation(section,h);
    const q=quickTable(p,h),o=ongoing(section,h),f={name:h.name,productFamily:h.family,startPage:p.page,endPage:section.at(-1).page,
     tablePages:[p.page],documentType:'Fund Facts',report_date:q.date,publicationDate:h.publicationDate,
     secondaryCheck:{status:'matched',validated:0,mismatches:0,unavailableClasses:[]}};funds.push(f);
    const terms=section.map(v=>v.text||'').join(' '),estimateMention=/estimat/i.test(terms);
    // No qualifying estimate wording occurs in supplied GIF samples. Unknown
    // estimate disclosures are flagged for review; never infer from UOS/age.
    const all=new Set([...q.rows.keys(),...o.rows.keys(),...q.invalid,...o.invalid]);
    for(const cls of all){
     const before=q.rows.get(cls),after=o.rows.get(cls),id=UTIL.key(h.family+' / '+h.name,cls,q.date);
     if(before?.unavailable&&after?.unavailable){f.secondaryCheck.unavailableClasses.push(cls);continue;}
     if(!before||!after||before.unavailable||after.unavailable||before.value!==after.value||seen.has(id)){
      f.secondaryCheck.mismatches++;warnings.push(`${h.name} / ${cls}: class/row or cross-page MER validation failed`);continue;}
     seen.add(id);f.secondaryCheck.validated++;
     const ptr=missing(clean(q.ptr))?null:numeric(clean(q.ptr).replace(/\s*%$/,''));
     if(estimateMention)warnings.push(`${h.name} / ${cls}: estimate wording present; MER estimate scope unverified`);
     results.push({row_id:id,fund_name:h.name,class_name:cls,report_date:q.date,year:+q.date.slice(0,4),MER:before.value,TER:null,PTR:ptr,
      metricStatus:{MER:estimateMention?'unverified':'not estimated'},evidence:{MER:{...evidence(p,before.mer,'sun-life-gif-quick-facts-mer','class'),
       crossCheck:evidence(o.p,after.mer,'sun-life-gif-ongoing-fund-expenses-mer','class')},TER:null,
       PTR:evidence(p,q.ptr,'sun-life-gif-quick-facts-portfolio-turnover','fund-level',ptr===null)},
      source_page:p.page,ptr_scope:'fund-level',document_type:'Fund Facts',confidence:'source-column-and-cross-page-mer-validated',verified:false});
    }
    if(f.secondaryCheck.mismatches)f.secondaryCheck.status='mismatch';
   }catch(e){warnings.push(`${h?.name||'Sun Life GIF page '+p.page}: ${e.message}`);}
  }
  if(!results.length)throw Error('Sun Life GIF: no validated MER class rows. '+warnings.join('; '));
  return {issuer,document_type:'Fund Facts',report_date:results[0].report_date,year:results[0].year,funds,results,warnings};
 }
 return {candidate,extract};
}
const SUN_GIF=sunGifRoute();

registerFMC({
 key:'sun_life',name:'Sun Life Assurance Company of Canada',
 detect(index){
  if(index.some(SUN_GIF.candidate))return true;
  const text=index.map(p=>p.text||'').join(' ');
  return /Sun Life Assurance Company of Canada/i.test(text)&&
   (/Sun\s*Wise\s+[A-Z][A-Za-z0-9 ]{0,50}\s+Segregated Funds/i.test(text)||
    /Clarica (?:Portfolio|MVP) Segregated Funds/i.test(text))&&
   /Ongoing fund expenses/i.test(text)&&/Portfolio turnover rate:/i.test(text);
 },
 extract(index){
  const warnings=[],funds=[],results=[],seen=new Set(),
   months={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
  const str=i=>UTIL.clean(i?.str),items=p=>(p?.items||[]).filter(i=>str(i)),pct=t=>/^\d+(?:\.\d{1,2})?%$/.test(str(t)),number=t=>UTIL.readMetric(str(t)),
   near=(a,b)=>Math.abs(a.y-b.y)<1.8,
   one=(list,tag)=>list.length===1?list[0]:null,
   hit=(page,cell,kind,scope)=>({page:page.page,sourceText:str(cell),source:str(cell),box:UTIL.box(cell),
    isMissing:number(cell)===null,kind,scope});
  const onLine=(p,anchor)=>items(p).filter(i=>near(i,anchor));
  const parseDate=(a,forSeries2)=>{
   // Essential 2 prints its date on the LEFT; Elite/I/Essential on the right.
   const hits=a.filter(i=>/^As of [A-Za-z]+ \d{1,2},? 20\d{2}$/.test(str(i))&&
    i.y>700&&i.y<730&&(forSeries2?i.x<160:i.x>400));
   const m=str(one(hits)).match(/^As of ([A-Za-z]+) (\d{1,2}),? (20\d{2})$/);
   return m&&months[m[1].toLowerCase()]?`${m[3]}-${months[m[1].toLowerCase()]}-${m[2].padStart(2,'0')}`:null;
  };
  const series2Header=p=>{
   const a=items(p);
   // On pages 2/3 the issuer and series are right-aligned, not at x<325.
   if(!one(a.filter(i=>str(i)==='Sun Life Assurance Company of Canada'&&i.y>750)))return null;
   const familyItems=a.filter(i=>i.y>745&&i.y<762&&
    /^(?:Sun|Wise|Essential Series 2 Segregated Funds)$/.test(str(i)));
   if(familyItems.length!==3||UTIL.clean(familyItems.sort((a,b)=>a.x-b.x).map(str).join(' '))
      !=='Sun Wise Essential Series 2 Segregated Funds')return null;
   const title=a.filter(i=>i.x<420&&i.y>730&&i.y<744&&i.h>=11).sort((a,b)=>a.x-b.x);
   const name=UTIL.clean(title.map(i=>i.str).join(' ')).replace(/^Sun\s+Wise\b/,'SunWise');
   if(!/^SunWise Essential 2 .+ (?:Fund|Bundle)$/.test(name))return null;
   const date=parseDate(a,true);
   return date?{issuer:'Sun Life Assurance Company of Canada',family:'essential2',name,date}:null;
  };
  const header=p=>{
   // Distinct page template: Essential Series 2 has smaller right-aligned headers.
   if(items(p).some(i=>str(i)==='Essential Series 2 Segregated Funds'&&i.y>740))return series2Header(p);
   // PDF.js splits the stylized 'SunWise' into 'Sun' and 'Wise'.
   // Use printed header baselines, never holdings text or file names.
   const top=items(p).filter(i=>i.x<325&&i.y>720&&i.y<780&&i.h>=12);
   const ys=[...new Set(top.map(i=>Math.round(i.y*2)/2))].sort((a,b)=>b-a);
   if(ys.length!==3)return null;
   const lines=ys.map(y=>UTIL.clean(top.filter(i=>Math.abs(i.y-y)<1.6).sort((a,b)=>a.x-b.x).map(i=>i.str).join(' '))
    .replace(/\bSun\s+Wise\b/g,'SunWise'));
   if(lines[0]!=='Sun Life Assurance Company of Canada')return null;
   const family=lines[1]==='Clarica Portfolio Segregated Funds'?'clarica-portfolio':
    lines[1]==='Clarica MVP Segregated Funds'?'clarica-mvp':
    lines[1]==='SunWise Elite Segregated Funds'?'elite':
    lines[1]==='SunWise I Segregated Funds'?'i':lines[1]==='SunWise II Segregated Funds'?'ii':
    lines[1]==='SunWise Essential Series Segregated Funds'?'essential':null;
   if(!family)return null;
   if(family==='clarica-portfolio'&&!/^Clarica SF .+ Fund$/.test(lines[2]))return null;
   if(family==='clarica-mvp'&&!/^Clarica MVP .+ Fund$/.test(lines[2]))return null;
   if(!family.startsWith('clarica-')&&!/^SunWise (?:Elite )?.+ Fund$/.test(lines[2]))return null;
   if(family==='essential'&&!lines[2].startsWith('SunWise Essential '))return null;
   if(family==='elite'&&!lines[2].startsWith('SunWise Elite '))return null;
   if((family==='i'||family==='ii')&&(lines[2].startsWith('SunWise Elite ')||
    lines[2].startsWith('SunWise Essential ')))return null;
   const date=one(items(p).filter(i=>i.x>400&&i.y>700&&i.y<730&&/^As of [A-Za-z]+ \d{1,2},? 20\d{2}$/.test(str(i))));
   const m=str(date).match(/^As of ([A-Za-z]+) (\d{1,2}),? (20\d{2})$/);
   if(!m||!months[m[1].toLowerCase()])return null;
   return {issuer:lines[0],family,name:lines[2],date:`${m[3]}-${months[m[1].toLowerCase()]}-${m[2].padStart(2,'0')}`};
  };
  // Separate verified GIF and legacy covers in a combined PDF without
  // changing any legacy table extraction. Normal single-family input follows
  // the original route unchanged.
  if(index.some(SUN_GIF.candidate)){
   const boundaries=index.map((p,i)=>({i,gif:SUN_GIF.candidate(p),legacy:!!header(p)&&items(p).some(v=>/^Quick facts:$/i.test(str(v)))})).filter(b=>b.gif||b.legacy);
   if(boundaries[0]?.i!==0)throw Error('Sun Life: unverified pages before first fund cover');
   if(boundaries.every(b=>b.gif))return SUN_GIF.extract(index);
   const groups=[];
   for(const b of boundaries)if(!groups.length||groups.at(-1).gif!==b.gif)groups.push(b);
   const merged={issuer:'Sun Life Assurance Company of Canada',document_type:'Fund Facts',funds:[],results:[],warnings:[]},keys=new Set();
   for(let j=0;j<groups.length;j++){
    const g=groups[j],part=index.slice(g.i,groups[j+1]?.i??index.length);
    try{const out=g.gif?SUN_GIF.extract(part):this.extract(part);
     merged.funds.push(...out.funds);merged.warnings.push(...out.warnings);
     for(const r of out.results){if(keys.has(r.row_id)){merged.warnings.push(`${r.fund_name} / ${r.class_name}: duplicate class identity`);continue;}keys.add(r.row_id);merged.results.push(r);}
    }catch(e){merged.warnings.push(`Sun Life pages ${part[0].page}–${part.at(-1).page}: ${e.message}`);}
   }
   if(!merged.results.length)throw Error('Sun Life: no validated MER class rows. '+merged.warnings.join('; '));
   merged.report_date=merged.results[0].report_date;merged.year=merged.results[0].year;return merged;
  }
  const labels=family=>family==='elite'?['Class A','Class B','Class C']:
   family==='i'?['Basic','Full']:family==='ii'?['Full 2001','Combined 2001','Basic 2001','Full','Combined','Basic']:
   family==='essential2'?['Investment','Estate','Income (SL Only)']:
   ['Investment','Estate','Income'];
  const claricaLabels=(p,family)=>{
   // Clarica Portfolio may print ONE shared No-load/DSC row, or TWO
   // individually priced No-load and DSC rows. Do not expand a shared row.
   // MVP prints two distinct contract versions; the 1987 suffix is material.
   const a=items(p),heading=family==='clarica-portfolio'?'Sales charge option':'Fund version',
    h=one(a.filter(i=>str(i)===heading&&i.x<120&&i.y>615&&i.y<675));
   if(!h)return null;
   const allowed=family==='clarica-portfolio'?['No-load/DSC','No-load','DSC']:['MVP','MVP (1987)'];
   const printed=a.filter(i=>allowed.includes(str(i))&&i.x<120&&i.y<h.y-10&&i.y>h.y-68)
    .sort((x,y)=>y.y-x.y).map(str);
   if(family==='clarica-portfolio'){
    if(printed.length===1&&printed[0]==='No-load/DSC')return printed;
    if(printed.length===2&&printed[0]==='No-load'&&printed[1]==='DSC')return printed;
    return null;
   }
   return printed.length===2&&printed[0]==='MVP'&&printed[1]==='MVP (1987)'?printed:null;
  };
  const claricaQuick=(p,family,names)=>{
   const a=items(p),heading=family==='clarica-portfolio'?'Sales charge option':'Fund version',
    labelHead=one(a.filter(i=>str(i)===heading&&i.x<120&&i.y>615&&i.y<675)),
    ferHead=one(a.filter(i=>str(i)==='Fund expense ratio (FER)'&&labelHead&&Math.abs(i.y-labelHead.y)<9)),
    navHead=one(a.filter(i=>str(i)==='Net asset value per unit'&&ferHead&&Math.abs(i.y-ferHead.y)<9)),
    uosHead=one(a.filter(i=>str(i)==='Units outstanding'&&ferHead&&Math.abs(i.y-ferHead.y)<9));
   if(!names||!labelHead||!ferHead||!navHead||!uosHead||
    !(labelHead.x<ferHead.x&&ferHead.x<navHead.x&&navHead.x<uosHead.x))return null;
   const rows=new Map();
   for(const name of names){
    const label=one(a.filter(i=>str(i)===name&&i.x<120&&i.y<labelHead.y-10&&i.y>labelHead.y-68)),
     line=label?onLine(p,label):[],
     fer=one(line.filter(i=>pct(i)&&i.x>ferHead.x-15&&i.x<navHead.x-25)),
     nav=one(line.filter(i=>/^\$[\d,]+\.\d\d$/.test(str(i))&&i.x>navHead.x-10&&i.x<uosHead.x-20)),
     qty=one(line.filter(i=>/^\d{1,3}(?:,\d{3})*$/.test(str(i))&&i.x>uosHead.x-10));
    if(!label||!fer||!nav||!qty)return null;
    rows.set(name,{fer,uos:Number(str(qty).replace(/,/g,''))});
   }
   return rows;
  };
  const claricaOngoing=(p,family,names)=>{
   if(!names)return null;
   const a=items(p),anchor=one(a.filter(i=>str(i)==='Ongoing fund expenses'&&i.x<100&&i.y>450)),
    heading=family==='clarica-portfolio'?'Sales charge option':'Fund version',
    classHead=one(a.filter(i=>str(i)===heading&&anchor&&i.x<120&&i.y<anchor.y-25&&i.y>anchor.y-145)),
    merHead=one(a.filter(i=>str(i)==='MER'&&classHead&&i.y>classHead.y+9&&i.y<classHead.y+26)),
    terHead=one(a.filter(i=>str(i)==='TER%'&&classHead&&near(i,classHead))),
    ferHead=one(a.filter(i=>str(i)==='FER%'&&classHead&&near(i,classHead))),
    insuranceHead=one(a.filter(i=>/^Annual insurance fee/i.test(str(i))&&classHead&&Math.abs(i.y-classHead.y)<26)),
    next=one(a.filter(i=>str(i)==='Servicing commission'&&classHead&&i.y<classHead.y));
   if(!anchor||!classHead||!merHead||!terHead||!ferHead||!insuranceHead||!next||
    !a.some(i=>/trading expense ratio \(TER\)/i.test(str(i))&&i.y<anchor.y&&i.y>anchor.y-90)||
    !(classHead.x<merHead.x&&merHead.x<terHead.x&&terHead.x<ferHead.x&&ferHead.x<insuranceHead.x))return null;
   const centers=[merHead,terHead,ferHead,insuranceHead].map(i=>i.x+i.w/2);
   if(centers.some((v,j)=>j&&v-centers[j-1]<35))return null;
   const rows=new Map();
   for(const name of names){
    const label=one(a.filter(i=>str(i)===name&&i.x<120&&i.y<classHead.y-10&&i.y>next.y+8)),
     line=label?onLine(p,label).filter(i=>pct(i)&&i.x>125):[],cells=[];
    for(let j=0;j<4;j++){
     const left=j===0?centers[0]-75:(centers[j-1]+centers[j])/2;
     const right=j===3?centers[3]+75:(centers[j]+centers[j+1])/2;
     const cell=one(line.filter(i=>{const x=i.x+i.w/2;return x>left&&x<right&&Math.abs(x-centers[j])<76;}));
     if(!cell)return null;
     cells.push(cell);
    }
    if(!label||new Set(cells).size!==4||line.length!==4)return null;
    rows.set(name,{mer:cells[0],tradingTer:cells[1],fer:cells[2],insurance:cells[3]});
   }
   return rows;
  };
  const quickTable=(p,family)=>{
   const a=items(p),ferHead=one(a.filter(i=>/^Fund expense ratio \(FER\)$/i.test(str(i))&&i.y>550));
   const clsHead=one(a.filter(i=>str(i)==='Class'&&i.x<95&&ferHead&&Math.abs(i.y-ferHead.y)<8));
   const navHead=one(a.filter(i=>/^Net asset value per unit$/i.test(str(i))&&ferHead&&Math.abs(i.y-ferHead.y)<8));
   const uosHead=one(a.filter(i=>/^Units outstanding$/i.test(str(i))&&ferHead&&Math.abs(i.y-ferHead.y)<8));
   if(!ferHead||!clsHead||!navHead||!uosHead||!(ferHead.x<navHead.x&&navHead.x<uosHead.x))return null;
   const rows=new Map();
   for(const name of labels(family)){
    const label=one(a.filter(i=>str(i)===name&&i.x<100&&i.y<clsHead.y-8&&i.y>clsHead.y-(family==='ii'?115:70)));
    if(!label)return null;
    const line=onLine(p,label),fer=one(line.filter(i=>i.x>ferHead.x-10&&i.x<navHead.x-30&&pct(i))),
     nav=one(line.filter(i=>i.x>navHead.x+3&&i.x<uosHead.x-15&&/^\$[\d,]+\.\d\d$/.test(str(i)))),
     uos=one(line.filter(i=>i.x>uosHead.x+10&&/^\d{1,3}(?:,\d{3})*$/.test(str(i))));
    if(!fer||!nav||!uos)return null;
    rows.set(name,{fer,uos:Number(str(uos).replace(/,/g,''))});
   }
   return rows;
  };
  const ongoingTable=(p,family)=>{
   const a=items(p);
   const anchor=one(a.filter(i=>str(i)==='Ongoing fund expenses'&&i.x<100&&i.y>400));
   if(!anchor||!a.some(i=>/trading expense ratio \(TER\)/i.test(str(i))&&i.y<anchor.y&&i.y>anchor.y-90))return null;
   const classHead=one(a.filter(i=>str(i)===(family==='ii'?'Guarantee Level':'Class')&&i.x<100&&i.y<anchor.y&&i.y>anchor.y-150)),
    merHead=one(a.filter(i=>str(i)==='MER'&&classHead&&i.y>=classHead.y-2&&i.y<classHead.y+25)),
    terHead=one(a.filter(i=>str(i)==='TER%'&&classHead&&near(i,classHead))),
    ferHead=one(a.filter(i=>str(i)==='FER%'&&classHead&&near(i,classHead))),
    feeHead=one(a.filter(i=>/^Annual insurance fee/i.test(str(i))&&classHead&&Math.abs(i.y-classHead.y)<25)),
    riderHead=family==='ii'?one(a.filter(i=>str(i)==='Optional Rider'&&classHead&&
     Math.abs(i.y-classHead.y)<25)):null;
   if(!classHead||!merHead||!terHead||!ferHead||!feeHead||
    !(merHead.x<terHead.x&&terHead.x<ferHead.x&&ferHead.x<feeHead.x)||
    (family==='ii'&&(!riderHead||riderHead.x<feeHead.x||
     !a.some(i=>str(i)==='Earnings Enhancement Benefit'&&Math.abs(i.y-riderHead.y)<25))))return null;
   const next=one(a.filter(i=>family==='elite'?str(i)==='Optional Riders':str(i)==='Servicing commission'));
   if(!next||next.y>=classHead.y)return null;
   // Different families have different column widths. Anchor each metric
   // to its OWN printed column heading, never assume fixed PDF x positions.
   const centers=[merHead,terHead,ferHead,feeHead,...(family==='ii'?[riderHead]:[])].map(i=>i.x+i.w/2);
   if(centers.some((x,j)=>j&&x-centers[j-1]<25))return null;
   const rows=new Map();
   for(const name of labels(family)){
    const label=one(a.filter(i=>str(i)===name&&i.x<100&&i.y<classHead.y-10&&i.y>next.y+8));
    if(!label)return null;
    const line=onLine(p,label).filter(i=>i.x>110&&i.x<580);
    const cells=[];
    for(let k=0;k<centers.length;k++){
     const candidates=line.filter(i=>i.x>=centers[k]-55&&i.x<=centers[k]+40&&
      (pct(i)||/^(?:--|—|–|-)$/.test(str(i)))&&
      centers.every((center,j)=>j===k||Math.abs((i.x+i.w/2)-center)>Math.abs((i.x+i.w/2)-centers[k])-1));
     const cell=one(candidates);
     if(!cell)return null;
     cells.push(cell);
    }
    if(new Set(cells).size!==centers.length)return null;
    rows.set(name,{mer:cells[0],tradingTer:cells[1],fer:cells[2],insurance:cells[3],
     ...(family==='ii'?{rider:cells[4]}:{})});
   }
   return rows;
  };
  const essentialQuick=(p)=>{
   // Page 1 only has TWO printed FER rows: Investment / Estate (combined), Income.
   // Do not incorrectly infer MER from these FER values.
   const a=items(p),head=one(a.filter(i=>str(i)==='Fund expense ratio (FER)'&&i.y>620)),
    cls=one(a.filter(i=>str(i)==='Class'&&head&&Math.abs(i.y-head.y)<9)),
    nav=one(a.filter(i=>str(i)==='Net asset value per unit'&&head&&Math.abs(i.y-head.y)<9)),
    uos=one(a.filter(i=>str(i)==='Units outstanding'&&head&&Math.abs(i.y-head.y)<9)),
    options=one(a.filter(i=>str(i)==='Class option'&&i.y>590));
   if(!head||!cls||!nav||!uos||!options||!(cls.x<head.x&&head.x<nav.x&&nav.x<uos.x))return null;
   for(const name of ['Investment','Estate','Income']){
    if(!one(onLine(p,options).filter(i=>str(i)===name&&i.x>200)))return null;
   }
   const map=new Map();
   for(const [label,expanded] of [['Investment / Estate',['Investment','Estate']],['Income',['Income']]]){
    const anchor=one(a.filter(i=>str(i)===label&&i.x<120&&i.y<cls.y-8&&i.y>cls.y-60));
    if(!anchor)return null;
    const line=onLine(p,anchor),fer=one(line.filter(i=>pct(i)&&i.x>head.x&&i.x<nav.x-20)),
     navcell=one(line.filter(i=>/^\$[\d,]+\.\d\d$/.test(str(i))&&i.x>nav.x&&i.x<uos.x-20)),
     qty=one(line.filter(i=>/^\d{1,3}(?:,\d{3})*$/.test(str(i))&&i.x>uos.x));
    if(!fer||!navcell||!qty)return null;
    const val=Number(str(qty).replace(/,/g,''));
    for(const name of expanded)map.set(name,{fer,uos:val});
   }
   return map;
  };
  const essential2Quick=p=>{
   const a=items(p),ferHead=one(a.filter(i=>str(i)==='Fund expense ratio (FER):'&&i.y>600)),
    ferToken=ferHead&&one(onLine(p,ferHead).filter(i=>i.x>ferHead.x+ferHead.w&&
     /^(?:\d+\.\d\d)%(?: to \d+\.\d\d%)?$/.test(str(i)))),
    m=str(ferToken).match(/^(\d+\.\d\d)%(?: to (\d+\.\d\d)%)?$/),
    unitsHead=one(a.filter(i=>str(i)==='Number of units outstanding'&&i.y>660)),
    navHead=one(a.filter(i=>str(i)==='Net asset value per unit'&&i.y>660)),
    options=one(a.filter(i=>str(i)==='Class option'&&i.y>600));
   if(!m||!unitsHead||!navHead||!options||!(navHead.x<unitsHead.x)||
    Number(m[1])>Number(m[2]||m[1])||!a.some(i=>str(i)==='FERs include taxes.'))return null;
   for(const re of [/^Investment$/,/^Estate$/,/^Income \(SL only\)$/]){
    if(!one(onLine(p,options).filter(i=>re.test(str(i))&&i.x>250)))return null;
   }
   // Some Essential 2 funds have only Investment outstanding; others combine
   // Investment/Estate with an Income (SL Only) class. Validate the *printed*
   // NAV and UOS pairs instead of requiring all three to exist.
   const patterns=[
    {re:/^Investment\/Estate Class ([\d,]+) units$/,nav:/^Investment\/Estate Class \$[\d,]+\.\d\d$/,names:['Investment','Estate']},
    {re:/^Investment Class ([\d,]+) units$/,nav:/^Investment Class \$[\d,]+\.\d\d$/,names:['Investment']},
    {re:/^Estate Class ([\d,]+) units$/,nav:/^Estate Class \$[\d,]+\.\d\d$/,names:['Estate']},
    {re:/^Income Class \(SL Only\) ([\d,]+) units$/,nav:/^Income Class \(SL Only\) \$[\d,]+\.\d\d$/,names:['Income (SL Only)']}
   ];
   const units=new Map(),seenGroups=[];
   for(const spec of patterns){
    const u=one(a.filter(i=>spec.re.test(str(i))&&i.y<unitsHead.y&&i.y>unitsHead.y-100&&i.x>=unitsHead.x-18)),
     nav=one(a.filter(i=>spec.nav.test(str(i))&&i.y<navHead.y&&i.y>navHead.y-100&&i.x>=navHead.x-18&&i.x<unitsHead.x));
    if(Boolean(u)!==Boolean(nav))return null;
    if(!u)continue;
    if(Math.abs(u.y-nav.y)>2)return null;
    const qty=Number(str(u).match(spec.re)[1].replace(/,/g,''));
    for(const name of spec.names){if(units.has(name))return null;units.set(name,qty);}
    seenGroups.push(spec);
   }
   // An unrecognized unit-count/NAV label is an unsupported layout, not a
   // reason to silently omit a class.
   const allUnits=a.filter(i=>/Class(?: \(SL Only\))? [\d,]+ units$/.test(str(i))&&i.y<unitsHead.y&&i.y>unitsHead.y-100);
   const allNav=a.filter(i=>/Class(?: \(SL Only\))? \$[\d,]+\.\d\d$/.test(str(i))&&i.y<navHead.y&&i.y>navHead.y-100);
   if(!units.size||allUnits.length!==seenGroups.length||allNav.length!==seenGroups.length)return null;
   return {ferMin:Number(m[1]),ferMax:Number(m[2]||m[1]),units};
  };
  const essentialOngoing=(p,family)=>{
   const a=items(p),anchor=one(a.filter(i=>str(i)==='Ongoing fund expenses'&&i.y>250));
   if(!anchor||!a.some(i=>/trading expense ratio \(TER\)/i.test(str(i))&&i.y<anchor.y&&i.y>anchor.y-110))return null;
   // Validate EXACT class MER, Trading TER and FER headings. Later insurance fee
   // tables have another 'MER' but do not have this three-column header.
   const merHead=one(a.filter(i=>/^MER \(annual rate as a % of the$/.test(str(i))&&i.y<anchor.y)),
    terHead=one(a.filter(i=>str(i)==='TER%'&&merHead&&Math.abs(i.y-merHead.y)<8)),
    ferHead=one(a.filter(i=>str(i)==='FER%'&&merHead&&Math.abs(i.y-merHead.y)<8)),
    classHead=family==='essential'?one(a.filter(i=>str(i)==='Class'&&terHead&&Math.abs(i.y-terHead.y)<6)):null;
   if(!merHead||!terHead||!ferHead||!(merHead.x<terHead.x&&terHead.x<ferHead.x)||
    (family==='essential'&&!classHead)||
    (family==='essential2'&&!a.some(i=>str(i)==='MERs include taxes'&&i.y<merHead.y)))return null;
   if(family==='essential2'){
    // The repeated fund title above the cost matrix is an additional anchor.
    const fundTitle=a.filter(i=>i.y>merHead.y+10&&i.y<merHead.y+40&&i.x<420)
     .sort((x,y)=>x.x-y.x).map(i=>i.str).join(' ').replace(/^Sun\s+Wise\b/,'SunWise');
    if(!/^SunWise Essential 2 .+ (?:Fund|Bundle)$/.test(UTIL.clean(fundTitle)))return null;
   }
   const centers=[merHead,terHead,ferHead].map(i=>i.x+i.w/2);
   if(centers[1]-centers[0]<55||centers[2]-centers[1]<55)return null;
   const out=new Map();
   for(const cls of labels(family)){
    const simple=cls==='Income (SL Only)'?'Income':cls;
    const label=one(a.filter(i=>str(i)===simple&&i.y<terHead.y-10&&i.y>terHead.y-75&&
     i.x<(family==='essential'?100:115)));
    if(!label)return null;
    if(cls==='Income (SL Only)'&&!one(a.filter(i=>str(i)==='(SL Only)'&&
      Math.abs(i.x-label.x)<15&&i.y<label.y-4&&i.y>label.y-18)))return null;
    const candidates=onLine(p,label).filter(i=>(pct(i)||(family==='essential2'&&str(i)==='N/A'))&&i.x>120);
    const metric=[];
    for(let j=0;j<3;j++){
     const left=j===0?centers[0]-75:(centers[j-1]+centers[j])/2;
     const right=j===2?centers[2]+70:(centers[j]+centers[j+1])/2;
     const cell=one(candidates.filter(i=>{const x=i.x+i.w/2;return x>left&&x<right&&Math.abs(x-centers[j])<60;}));
     if(!cell)return null;
     metric.push(cell);
    }
    if(new Set(metric).size!==3)return null;
    const unavailable=family==='essential2'&&metric.every(i=>str(i)==='N/A');
    // Partial rows (one N/A and two numeric values) are ambiguous; fail closed.
    if(family==='essential2'&&!unavailable&&metric.some(i=>!pct(i)))return null;
    out.set(cls,{mer:metric[0],tradingTer:metric[1],fer:metric[2],unavailable});
   }
   return out;
  };
  const ptrCell=p=>{
   const a=items(p),anchor=one(a.filter(i=>/^Portfolio turnover rate:$/i.test(str(i))&&i.y>610));
   if(!anchor)return null;
   return one(onLine(p,anchor).filter(i=>i.x>anchor.x+anchor.w+0.5&&i.x<590&&pct(i)));
  };
  const covers=index.filter(p=>header(p)&&items(p).some(i=>/^Quick facts:$/i.test(str(i))));
  if(!covers.length){
   const named=index.map(p=>p.text||'').join(' ').match(/(?:Sun\s*Wise\s+[A-Z][A-Za-z0-9 ]{0,50}|Clarica (?:Portfolio|MVP))\s+Segregated Funds/i);
   throw Error(named?'Sun Life: unsupported product family or document header ('+UTIL.clean(named[0])+'); no values guessed.':
    'Sun Life: no verified fund cover headings.');
  }
  for(let n=0;n<covers.length;n++){
   const p=covers[n],h=header(p),end=n+1<covers.length?covers[n+1].page-1:index[index.length-1].page,
    candidate=index.filter(q=>q.page>p.page&&q.page<=end&&items(q).some(i=>str(i)==='How much does it cost?'));
   const same=candidate.filter(q=>{const v=header(q);return !!v&&v.family===h.family&&v.name===h.name&&v.date===h.date;});
   const f={name:h.name,productFamily:h.family==='clarica-portfolio'?'Clarica Portfolio Segregated Funds':
    h.family==='clarica-mvp'?'Clarica MVP Segregated Funds':
    h.family==='elite'?'SunWise Elite Segregated Funds':
    h.family==='i'?'SunWise I Segregated Funds':h.family==='ii'?'SunWise II Segregated Funds':
    h.family==='essential'?'SunWise Essential Series Segregated Funds':
    'SunWise Essential Series 2 Segregated Funds',
    startPage:p.page,endPage:end,tablePages:same.map(q=>q.page),documentType:'Fund Facts',report_date:h.date,
    secondaryCheck:{status:'unverified',validated:0,mismatches:0}};
   funds.push(f);
   if(same.length!==1){warnings.push(`${h.name}: missing/ambiguous matching Ongoing fund expenses page`);continue;}
   const q=same[0],clarica=h.family.startsWith('clarica-'),
    classNames=clarica?claricaLabels(p,h.family):labels(h.family),
    quick=clarica?claricaQuick(p,h.family,classNames):h.family==='essential'?essentialQuick(p):
     h.family==='essential2'?essential2Quick(p):quickTable(p,h.family),
    ongoing=clarica?claricaOngoing(q,h.family,classNames):
     h.family==='essential'||h.family==='essential2'?essentialOngoing(q,h.family):ongoingTable(q,h.family),
    ptr=ptrCell(p);
   if(!quick||!ongoing||!ptr){warnings.push(`${h.name}: missing/ambiguous FER, MER, or PTR table`);continue;}
   f.secondaryCheck.status='matched';
   if(h.family==='essential2'){
    // One printed FER or a range describes AVAILABLE classes only. Explicit
    // N/A rows must have no disclosed NAV/UOS; numeric rows must have units.
    const classList=labels(h.family),available=classList.filter(cls=>!ongoing.get(cls).unavailable),
     missing=classList.filter(cls=>ongoing.get(cls).unavailable),
     all=available.map(cls=>number(ongoing.get(cls).fer));
    f.secondaryCheck.unavailableClasses=missing;
    if(!all.length||available.some(cls=>!quick.units.has(cls))||
     missing.some(cls=>quick.units.has(cls))||all.some(v=>v===null)||
     Math.min(...all)!==quick.ferMin||Math.max(...all)!==quick.ferMax){
     f.secondaryCheck.status='mismatch';f.secondaryCheck.mismatches=1;
     warnings.push(`${h.name}: page-1 class availability / FER values do not match page-2 expense rows`);continue;
    }
   }
   if(/total expense ratio/i.test((p.text||'')+' '+(q.text||'')))
    warnings.push(`${h.name}: Total Expense Ratio text requires separate source-table validation; do not reinterpret printed Trading TER`);
   for(const cls of (clarica?classNames:labels(h.family))){
    // A printed N/A/N/A/N/A row is unavailable, not an estimated MER record.
    if(h.family==='essential2'&&ongoing.get(cls).unavailable)continue;
    const before=h.family==='essential2'?{uos:quick.units.get(cls),fer:null}:quick.get(cls),
     after=ongoing.get(cls),id=UTIL.key(clarica?f.productFamily+' / '+h.name:h.name,cls,h.date);
    if(seen.has(id)){warnings.push(`${h.name} / ${cls}: duplicate class identity`);continue;}
    seen.add(id);
    const mer=number(after.mer),ter=number(after.tradingTer),fer=number(after.fer),
     preFer=before.fer?number(before.fer):null,
     insurance=after.insurance?number(after.insurance):null,ptrV=number(ptr);
    // Both independent FER tables must agree, and arithmetic independently
    // verifies that MER is the MER column, not FER, Trading TER or rider fees.
    if(mer===null||fer===null||ter===null||
      (h.family!=='essential2'&&(preFer===null||fer!==preFer))||
      Math.abs((mer+ter)-fer)>0.016||
      ((h.family==='elite'||h.family==='i'||h.family==='ii'||clarica)&&insurance===null)||
      (h.family==='ii'&&number(after.rider)===null)||ptrV===null){
     f.secondaryCheck.mismatches++;warnings.push(`${h.name} / ${cls}: MER or cross-page FER verification failed`);continue;
    }
    let estimated=false;
    if(before.uos===0){
     const terms=(p.text||'')+' '+(q.text||'');
     if(!/zero units outstanding.{0,100}MER.{0,60}estimat/i.test(terms)){
      f.secondaryCheck.mismatches++;warnings.push(`${h.name} / ${cls}: zero UOS with no explicit estimated MER policy`);continue;
     }
     estimated=true;
    }
    if(/[†‡*]/.test(str(after.mer))){
     f.secondaryCheck.mismatches++;warnings.push(`${h.name} / ${cls}: unexplained MER cell qualifier`);continue;
    }
    f.secondaryCheck.validated++;
    results.push({row_id:id,fund_name:h.name,class_name:cls,report_date:h.date,year:Number(h.date.slice(0,4)),
     MER:mer,TER:null,PTR:ptrV,metricStatus:{MER:estimated?'estimated':'not estimated'},
     evidence:{MER:hit(q,after.mer,clarica?'sun-life-clarica-ongoing-fund-expenses-mer':'sun-life-sunwise-ongoing-fund-expenses-mer','class'),TER:null,
      PTR:hit(p,ptr,clarica?'sun-life-clarica-quick-facts-portfolio-turnover':'sun-life-sunwise-quick-facts-portfolio-turnover','fund-level')},
     source_page:q.page,ptr_scope:'fund-level',document_type:'Fund Facts',
     confidence:h.family==='essential2'?'source-columns-arithmetic-and-fer-range-validated':
      'source-column-and-cross-page-fer-validated',verified:false});
   }
   if(f.secondaryCheck.mismatches)f.secondaryCheck.status='mismatch';
  }
  if(!results.length)throw Error('Sun Life: no validated MER class rows.');
  return {issuer:'Sun Life Assurance Company of Canada',document_type:'Fund Facts',report_date:results[0].report_date,
   year:Number(results[0].report_date.slice(0,4)),funds,results,warnings};
 }
});
