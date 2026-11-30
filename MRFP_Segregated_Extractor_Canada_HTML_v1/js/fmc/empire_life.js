/* Additional Empire Life product-family layout: Canoe EL Protection Portfolios.
   Keep its title, fund classes, and table geometry independent of the
   existing Empire Life Guaranteed Investment Funds layout. */
function empireCanoeCover(page){
 const clean=UTIL.clean,text=clean(page.text);
 return /\bFund Facts\b/i.test(text)&&/The Empire Life Insurance Company/i.test(text)&&
  /Canoe EL Protection Portfolios/i.test(text)&&/\bQuick Facts\b/i.test(text)&&
  /Fund Portfolio Turnover Rate/i.test(text)&&
  (page.items||[]).some(i=>/^Canoe EL .+ Protection Portfolio$/i.test(clean(i.str))&&i.x>200&&i.y>700&&i.y<745)&&
  (page.items||[]).some(i=>/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+20\d{2}$/i.test(clean(i.str))&&i.x>350&&i.y>675&&i.y<710);
}
function extractEmpireCanoe(index){
 const clean=UTIL.clean,txt=i=>clean(i?.str),center=i=>i.x+(i.w||0)/2;
 const warnings=[],funds=[],results=[];
 const months={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
 const metric=s=>{const t=clean(s).replace(/[†‡*]+$/,'');return UTIL.isNumber(t)||/^(?:[-–—−]|n\/a|na|not available)$/i.test(t)?t:null;};
 const covers=index.filter(empireCanoeCover);
 for(let n=0;n<covers.length;n++){
  const cover=covers[n],end=covers[n+1]?covers[n+1].page-1:index[index.length-1].page;
  const nameItems=(cover.items||[]).filter(i=>/^Canoe EL .+ Protection Portfolio$/i.test(txt(i))&&i.x>200&&i.y>700&&i.y<745);
  const dateItems=(cover.items||[]).filter(i=>/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+20\d{2}$/i.test(txt(i))&&i.x>350&&i.y>675&&i.y<710);
  if(nameItems.length!==1||dateItems.length!==1){warnings.push(`PDF page ${cover.page}: Canoe title or reporting date ambiguous.`);continue;}
  const name=txt(nameItems[0]),dm=txt(dateItems[0]).match(/^(\w+)\s+(\d{1,2}),?\s+(20\d{2})$/i);
  const reportDate=`${dm[3]}-${months[dm[1].toLowerCase()]}-${String(Number(dm[2])).padStart(2,'0')}`;
  const section=index.filter(p=>p.page>=cover.page&&p.page<=end);
  const expense=section.find(p=>/2\.\s*Ongoing Fund Expenses/i.test(clean(p.text))&&
   /trading expense ratio\s*\(TER\)/i.test(clean(p.text))&&
   /fund expense ratio\s*\(FER\)/i.test(clean(p.text))&&
   (p.items||[]).some(i=>/^MER\s*\(%\)$/i.test(txt(i))));
  const fund={name,startPage:cover.page,endPage:end,tablePages:expense?[expense.page]:[],documentType:'Fund Facts',report_date:reportDate};funds.push(fund);
  if(!expense){warnings.push(`${name}: Canoe Ongoing Fund Expenses table / Trading TER definition not validated.`);continue;}
  const headers={};for(const [key,re] of Object.entries({class:/^Fund Class$/i,MER:/^MER\s*\(%\)$/i,trading:/^TER\s*\(%\)$/i,FER:/^FER\s*\(%\)$/i})){
   headers[key]=(expense.items||[]).filter(i=>re.test(txt(i)));
  }
  if(Object.values(headers).some(a=>a.length!==1)||
   ![headers.class[0],headers.MER[0],headers.trading[0],headers.FER[0]].every((h,i,a)=>i===0||center(h)>center(a[i-1]))||
   Object.values(headers).some(a=>Math.abs(a[0].y-headers.MER[0].y)>2.5)){
   warnings.push(`${name}: expense table header geometry ambiguous.`);continue;
  }
  const cmer=center(headers.MER[0]),cclass=center(headers.class[0]),ctrading=center(headers.trading[0]);
  const left=(cclass+cmer)/2,right=(cmer+ctrading)/2;
  const trailer=(expense.items||[]).filter(i=>/^3\.\s*Trailer Commissions$/i.test(txt(i))).sort((a,b)=>b.y-a.y)[0];
  const labels=(expense.items||[]).filter(i=>/^Protection Portfolios\s+\d{2,3}\s*\/\s*\d{2,3}$/i.test(txt(i))&&
   center(i)<left&&i.y<headers.MER[0].y-3&&i.y>(trailer?.y??headers.MER[0].y-170)+2).sort((a,b)=>b.y-a.y);
  if(!labels.length)warnings.push(`${name}: no validated Protection Portfolios class rows.`);
  const ptrLabels=(cover.items||[]).filter(i=>/^Fund Portfolio Turnover Rate$/i.test(txt(i)));
  let ptr=null,ptrEvidence=null;
  if(ptrLabels.length===1){
   const label=ptrLabels[0],cells=(cover.items||[]).filter(i=>Math.abs(i.y-label.y)<2.5&&i.x>=label.x+label.w-1&&metric(i.str)!==null);
   if(cells.length===1){const cell=cells[0];ptr=UTIL.readMetric(metric(cell.str));ptrEvidence={page:cover.page,box:UTIL.box(cell),sourceText:txt(cell),source:txt(cell),isMissing:ptr===null,kind:'empire-life-canoe-fund-portfolio-turnover',scope:'fund-level'};}
   else warnings.push(`${name}: Portfolio Turnover value could not be uniquely aligned.`);
  }else warnings.push(`${name}: Portfolio Turnover label could not be uniquely identified.`);
  const seen=new Set();
  for(const label of labels){
   const cls=txt(label).replace(/\s*\/\s*/g,'/');
   if(seen.has(cls)){warnings.push(`${name}: duplicate ${cls} class row.`);continue;}seen.add(cls);
   const cells=(expense.items||[]).filter(i=>Math.abs(i.y-label.y)<2.4&&center(i)>left&&center(i)<right&&metric(i.str)!==null);
   const cell=cells.length===1?cells[0]:null;
   if(!cell)warnings.push(`${name} / ${cls}: MER source cell missing or ambiguous.`);
   const MER=cell?UTIL.readMetric(metric(cell.str)):null;
   const evidence=cell?{page:expense.page,box:UTIL.box(cell),sourceText:txt(cell),source:txt(cell),isMissing:MER===null,
    kind:'empire-life-canoe-management-expense-ratio',headingText:'Management Expense Ratio (MER)'}:null;
   results.push({row_id:UTIL.key(name,cls,reportDate),fund_name:name,class_name:cls,report_date:reportDate,year:Number(reportDate.slice(0,4)),
    MER,TER:null,PTR:ptr,confidence:'validated-canoe-fund-class-expense-table',verified:false,document_type:'Fund Facts',
    metricStatus:{MER:'not estimated'},evidence:{MER:evidence,TER:null,PTR:ptrEvidence},source_page:expense.page,ptr_scope:'fund-level'});
  }
 }
 if(!funds.length)throw Error('Empire Life Canoe: no valid Fund Facts cover pages.');
 if(!results.length)throw Error('Empire Life Canoe: no validated MER/class rows.');
 const report_date=funds.map(f=>f.report_date).sort().at(-1);
 return {issuer:'The Empire Life Insurance Company',document_type:'Fund Facts',report_date,year:Number(report_date.slice(0,4)),funds,results,warnings};
}

/* Class Plus 2.1 is a separate Empire Life product family from Guaranteed
   Investment Funds and Canoe EL. Require the actual issuer, Fund Facts cover,
   class-plan identifier, fund heading, and Quick Facts financial context.
   Do not interpret Class Plus Fee, which appears on expense pages, as a cover. */
function empireClassPlusCover(page){
 const text=UTIL.clean(page.text),items=page.items||[],clean=UTIL.clean;
 return /\bFund Facts\b/i.test(text)&&
  /The Empire Life Insurance Company/i.test(text)&&
  /\bClass Plus\s+2\.1\b/i.test(text)&&
  /\bQuick Facts\b/i.test(text)&&
  /Fund Portfolio Turnover Rate/i.test(text)&&
  items.some(i=>/^Class Plus\s+2\.1$/i.test(clean(i.str))&&i.x>350&&i.y>700&&i.y<735)&&
  items.some(i=>/^Empire Life .+ GIF\*?$/i.test(clean(i.str))&&i.x>200&&i.y>700&&i.y<745);
}

/* Empire Life standard Fund Facts: recognize the issuer/cover structure before
   attempting financial extraction. Product families are metadata, not a fund-name
   whitelist. Legacy Guaranteed Investment Funds / Canoe EL / Class Plus 2.1
   retain their already-validated paths. */
function empireStandardCoverTitle(page){
 const clean=UTIL.clean,items=page.items||[],text=clean(page.text);
 if(!/\bFund Facts\b/i.test(text)||
    !/The Empire Life Insurance Company/i.test(text)||
    !/\bQuick Facts\b/i.test(text)||
    !/Fund Portfolio Turnover Rate/i.test(text)||
    /Canoe EL Protection Portfolios/i.test(text)||
    /Empire Life Guaranteed Investment Funds/i.test(text)||
    /\bClass Plus\s+2\.1\b/i.test(text))return null;
 // Class Plus 2 is a documented structural variation; unknown Class Plus
 // versions are not approved solely because they share a similar number.
 const plans=items.filter(i=>/^Class Plus\s+[\d.]+$/i.test(clean(i.str))&&i.x>350&&i.y>700);
 if(plans.length&&!(plans.length===1&&/^Class Plus 2$/i.test(clean(plans[0].str))))return null;
 const issuer=items.filter(i=>/^The Empire Life Insurance Company$/i.test(clean(i.str))&&i.x>350&&i.y>730&&i.y<760);
 const dates=items.filter(i=>/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+20\d{2}$/i.test(clean(i.str))&&i.x>350&&i.y>690&&i.y<735);
 if(issuer.length!==1||dates.length!==1)return null;
 // Capture the topmost qualifying heading below the actual issuer heading.
 // This excludes decorative sidebar fragments and the lower product-family
 // line, regardless of whether the fund starts 'Empire Life' or 'Concentric'.
 const possible=items.filter(i=>i.x>200&&i.y<issuer[0].y-3&&i.y>dates[0].y+3&&
   /^.{4,120}\s(?:GIF|Fund)(?:\s+#\d+)?\*?$/i.test(clean(i.str))&&
   !/^(?:The Empire Life Insurance Company|Fund Facts|Quick Facts)$/i.test(clean(i.str)))
   .sort((a,b)=>b.y-a.y);
 if(!possible.length||(possible.length>1&&Math.abs(possible[0].y-possible[1].y)<3))return null;
 const title=clean(possible[0].str).replace(/\*+$/,'').trim();
 const fee=items.filter(i=>/^Fund Expense$/i.test(clean(i.str))&&i.x>300&&i.y>600&&i.y<670);
 const feeSuffix=items.filter(i=>/^Ratio\s*\((?:FER|%)\)$/i.test(clean(i.str))&&fee.some(h=>Math.abs(h.x-i.x)<30&&h.y>i.y&&h.y-i.y<14));
 const units=items.filter(i=>/^Number of Units$/i.test(clean(i.str))&&i.x>480&&i.y>600&&i.y<670);
 const labels=items.filter(i=>/^Fund Class$/i.test(clean(i.str))&&i.x<140&&i.y>600&&i.y<670);
 if(fee.length!==1||feeSuffix.length!==1||units.length!==1||!labels.length)return null;
 return title;
}
function empireStandardCover(page){return !!empireStandardCoverTitle(page);}
function empireStandardCoverVerified(index,page){
 const title=empireStandardCoverTitle(page);
 if(!title)return false;
 // Prevent a plausible but altered cover heading from being associated with
 // a different fund's financial table. Require independent repeated identity
 // on one of the following pages, never a filename/nearby holding.
 return index.some(p=>p.page>page.page&&p.page<=page.page+3&&
  (p.items||[]).some(i=>UTIL.clean(i.str).replace(/\*+$/,'').trim()===title&&i.y>690));
}

function empireStandardFamily(page,title){
 const clean=UTIL.clean,items=page.items||[];
 const ti=items.filter(i=>clean(i.str).replace(/\*+$/,'').trim()===title&&i.x>200&&i.y>700&&i.y<745);
 const dates=items.filter(i=>/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+20\d{2}$/i.test(clean(i.str))&&i.x>350&&i.y>690&&i.y<735);
 if(ti.length!==1||dates.length!==1)return null;
 const family=items.filter(i=>i.x>330&&i.y<ti[0].y-3&&i.y>dates[0].y+3&&
  /^[A-Za-z][A-Za-z0-9 &./()'-]{3,78}$/.test(clean(i.str)));
 if(family.length===1)return clean(family[0].str);
 // Not all Fund Facts have a separate family line. When absent, retain a
 // neutral family identity derived from the issuer's printed document label.
 if(family.length===0)return /^Concordia .+ Fund$/i.test(title)?'Concordia':'Empire Life Fund Facts — no separate plan line';
 return null;
}

/* Empire Life Fund Facts adapter.
   Reads each Fund Facts cover/Quick Facts section for fund identity, as-of date,
   and fund-level portfolio turnover; reads the Ongoing Fund Expenses table for
   class-level MER. In the supplied template, TER is Trading Expense Ratio and FER
   is Fund Expense Ratio, so both are excluded. A future explicit, expanded Total
   Expense Ratio column is eligible; an abbreviation-only TER column is not.
   Coordinates are derived from the actual page's table headings and source cells. */
registerFMC({
 key:'empire_life',
 name:'The Empire Life Insurance Company — Guaranteed Investment Funds',
 detect(index){
  if(index.some(empireCanoeCover)||index.some(empireClassPlusCover)||index.some(p=>empireStandardCoverVerified(index,p)))return true;
  return index.some(page=>{
   const text=UTIL.clean(page.text);
   return /Fund Facts/i.test(text)&&
    /The Empire Life Insurance Company/i.test(text)&&
    /Empire Life Guaranteed Investment Funds/i.test(text)&&
    page.items?.some(item=>/^Empire Life .+ GIF\*?$/i.test(UTIL.clean(item.str))&&item.x>200&&item.y>700&&item.y<745);
  });
 },
 extract(index){
  if(index.some(empireCanoeCover)){
   // A single document containing both known Empire Life product layouts must
   // not silently discard the other family's fund groups.
   if(index.some(page=>/Empire Life Guaranteed Investment Funds/i.test(UTIL.clean(page.text))&&
      /\bQuick Facts\b/i.test(UTIL.clean(page.text)))||index.some(empireClassPlusCover)||index.some(p=>empireStandardCoverVerified(index,p)))
    throw Error('Empire Life: mixed Canoe EL and other Empire Life product layouts in one PDF require separate uploads.');
   return extractEmpireCanoe(index);
  }
  const warnings=[],funds=[],results=[];
  const monthMap={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
  const clean=UTIL.clean;
  const itemCenter=item=>item.x+(item.w||0)/2;
  const itemText=item=>clean(item?.str);
  const isMissingText=text=>/^(?:[-–—−]|n\/a|na|nil|not available)$/i.test(clean(text));
  const metricText=text=>{
   const raw=clean(text).replace(/(?:\*|†|‡)+$/,'');
   return UTIL.isNumber(raw)||isMissingText(raw)?raw:null;
  };
  const parseDate=page=>{
   const item=(page.items||[]).find(i=>/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+20\d{2}$/i.test(itemText(i))&&i.x>350&&i.y>690&&i.y<725);
   const raw=itemText(item);
   const match=raw.match(/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(20\d{2})$/i);
   if(!match)return null;
   const month=monthMap[match[1].toLowerCase()],day=String(Number(match[2])).padStart(2,'0');
   return {date:`${match[3]}-${month}-${day}`,item};
  };
  const isCover=page=>{
   const text=clean(page.text);
   return (empireClassPlusCover(page)||empireStandardCoverVerified(index,page)||
    (/\bFund Facts\b/i.test(text)&&
     /The Empire Life Insurance Company/i.test(text)&&
     /Empire Life Guaranteed Investment Funds/i.test(text)))&&!!parseDate(page);
  };
  const coverPages=index.filter(isCover);
  if(!coverPages.length)throw Error('Empire Life: no supported Fund Facts cover page found.');
  const titleFromCover=page=>{
   const standard=empireStandardCoverTitle(page);
   if(standard)return standard;
   const candidates=(page.items||[]).filter(i=>/^Empire Life .+ GIF\*?$/i.test(itemText(i))&&i.x>200&&i.y>700&&i.y<745)
    .sort((a,b)=>b.y-a.y||a.x-b.x);
   return candidates.length?itemText(candidates[0]).replace(/\*+$/,'').trim():null;
  };
  const findPTR=page=>{
   const labels=(page.items||[]).filter(i=>/^Fund Portfolio Turnover Rate$/i.test(itemText(i)));
   if(labels.length!==1)return {value:null,evidence:null,warning:labels.length?'ambiguous Portfolio Turnover labels':'Portfolio Turnover Rate label not found'};
   const label=labels[0];
   const candidates=(page.items||[]).filter(i=>Math.abs(i.y-label.y)<2.5&&i.x>=label.x+label.w-1)
    .sort((a,b)=>a.x-b.x).filter(i=>metricText(i.str)!==null);
   if(candidates.length!==1)return {value:null,evidence:null,warning:candidates.length?'ambiguous Portfolio Turnover value':'Portfolio Turnover value not found'};
   const cell=candidates[0],parsed=UTIL.readMetric(metricText(cell.str));
   return {value:parsed,evidence:{page:page.page,box:UTIL.box(cell),sourceText:itemText(cell),source:itemText(cell),
    isMissing:parsed===null,kind:'empire-life-fund-facts-portfolio-turnover',scope:'fund-level'}};
  };
  const findExpenseTable=pages=>{
   for(const page of pages){
    const text=clean(page.text);
    if(!/2\.\s*Ongoing Fund Expenses/i.test(text)||
       !/management expense ratio\s*\(MER\)/i.test(text))continue;
    const items=page.items||[];
    const classHeaders=items.filter(i=>/^Fund Class$/i.test(itemText(i)));
    const merHeaders=items.filter(i=>/^MER\s*\(%\)$/i.test(itemText(i)));
    const tradingHeaders=items.filter(i=>/^TER\s*\(%\)$/i.test(itemText(i)));
    const ferHeaders=items.filter(i=>/^FER\s*\(%\)$/i.test(itemText(i)));
    // Only a fully expanded Total Expense Ratio table heading can populate
    // system TER. The bare TER (%) heading in the supplied Empire documents
    // is explicitly Trading Expense Ratio and is deliberately not accepted.
    const totalTerHeaders=items.filter(i=>/^Total Expense Ratio\s*(?:\(%\))?$/i.test(itemText(i)));
    const header=classHeaders.find(c=>{
     const near=list=>list.find(i=>Math.abs(i.y-c.y)<2.2);
     return !!near(merHeaders);
    });
    if(!header)continue;
    const sameY=list=>list.find(i=>Math.abs(i.y-header.y)<2.2);
    const merHeader=sameY(merHeaders),tradingHeader=sameY(tradingHeaders),ferHeader=sameY(ferHeaders),totalTerHeader=sameY(totalTerHeaders);
    const classCenter=itemCenter(header),merCenter=itemCenter(merHeader);
    const numericHeaders=[merHeader,tradingHeader,ferHeader,totalTerHeader].filter(Boolean).sort((a,b)=>itemCenter(a)-itemCenter(b));
    if(!(classCenter<merCenter)||numericHeaders.length<1)continue;
    const boundsFor=target=>{
     const idx=numericHeaders.indexOf(target);if(idx<0)return null;
     const center=itemCenter(target),previous=idx>0?itemCenter(numericHeaders[idx-1]):classCenter;
     const next=idx<numericHeaders.length-1?itemCenter(numericHeaders[idx+1]):null;
     return [(previous+center)/2,next===null?center+(center-previous)/2:(center+next)/2];
    };
    const merBounds=boundsFor(merHeader),tradingBounds=tradingHeader?boundsFor(tradingHeader):null,ferBounds=ferHeader?boundsFor(ferHeader):null,
     totalTerBounds=totalTerHeader?boundsFor(totalTerHeader):null;
    if(!merBounds)continue;
    const trailer=(items.filter(i=>/^3\.\s*Trailer Commissions$/i.test(itemText(i))).sort((a,b)=>b.y-a.y)[0]);
    const bottomY=trailer?.y??(header.y-220);
    const classRight=(classCenter+merCenter)/2;
    const labels=items.filter(i=>{
     const text=itemText(i),center=itemCenter(i);
     return i.x>=15&&center<classRight&&
      i.y<header.y-3&&i.y>bottomY+2&&
      text.length>=1&&text.length<=100&&/^[A-Za-z]/.test(text)&&
      !/^(?:Fund Class|Ongoing Fund Expenses|MER|TER|FER)$/i.test(text)&&
      items.some(c=>Math.abs(c.y-i.y)<2.2&&itemCenter(c)>merBounds[0]&&itemCenter(c)<merBounds[1]&&metricText(c.str)!==null);
    }).sort((a,b)=>b.y-a.y||a.x-b.x);
    const rows=[],seen=new Set();
    for(const label of labels){
     const rawClass=itemText(label),className=/^(?:Class|Series)\s+/i.test(rawClass)?rawClass:/^[A-Z][A-Z0-9-]{0,7}$/.test(rawClass)?`Class ${rawClass}`:rawClass;
     const identity=className.toLowerCase();if(seen.has(identity))continue;seen.add(identity);
     const sameLine=items.filter(i=>Math.abs(i.y-label.y)<2.2);
     const inColumn=(bounds)=>sameLine.filter(i=>{
      const center=itemCenter(i);return center>bounds[0]&&center<bounds[1]&&metricText(i.str)!==null;
     });
     const cells=inColumn(merBounds),tradingCells=tradingBounds?inColumn(tradingBounds):[],
      ferCells=ferBounds?inColumn(ferBounds):[],totalCells=totalTerBounds?inColumn(totalTerBounds):[];
     rows.push({className,label,cell:cells.length===1?cells[0]:null,
      tradingCell:tradingCells.length===1?tradingCells[0]:null,ferCell:ferCells.length===1?ferCells[0]:null,
      terCell:totalTerBounds&&totalCells.length===1?totalCells[0]:null,
      warning:cells.length!==1?(cells.length?'ambiguous MER cell':'MER cell not found'):null,
      terWarning:totalTerBounds&&totalCells.length!==1?(totalCells.length?'ambiguous Total Expense Ratio cell':'Total Expense Ratio cell not found'):null});
    }
    return {page,rows,totalTerHeader,tradingHeader,ferHeader};
   }
   return null;
  };
  /* For newly recognized standard Fund Facts cover styles, require each
     printable class to reconcile across Quick Facts FER and page-3 MER,
     Trading TER and FER cells. The values are never derived for output. */
  const verifiedStandardRow=(cover,expense,entry)=>{
   if(!expense.tradingHeader||!expense.ferHeader||
      !/trading expense ratio\s*\(TER\)/i.test(clean(expense.page.text)))return false;
   if(!entry.cell||!entry.tradingCell||!entry.ferCell)return false;
   const mer=UTIL.readMetric(metricText(entry.cell.str)),trading=UTIL.readMetric(metricText(entry.tradingCell.str)),
     fer=UTIL.readMetric(metricText(entry.ferCell.str));
   if(![mer,trading,fer].every(Number.isFinite)||Math.abs(mer+trading-fer)>0.011)return false;
   const items=cover.items||[],raw=entry.className.replace(/^Class\s+/i,'');
   const fee=items.filter(i=>/^Fund Expense$/i.test(itemText(i))&&i.x>300&&i.y>600&&i.y<670);
   const suffix=items.filter(i=>/^Ratio\s*\((?:FER|%)\)$/i.test(itemText(i))&&fee.some(h=>Math.abs(h.x-i.x)<30&&h.y>i.y&&h.y-i.y<14));
   const nav=items.filter(i=>/^Net Asset(?: Value(?: Per)?)?$/i.test(itemText(i))&&i.x>400&&i.y>600&&i.y<670);
   const unitsHead=items.filter(i=>/^Number of Units$/i.test(itemText(i))&&i.x>480&&i.y>600&&i.y<670);
   if(fee.length!==1||suffix.length!==1||nav.length!==1||unitsHead.length!==1||
      !(fee[0].x<nav[0].x&&nav[0].x<unitsHead[0].x))return false;
   // Compare the exact printed class label, not a loose substring. Long
   // Concentric labels and F-Class guarantee levels must remain distinct.
   const labels=items.filter(i=>itemText(i)===raw&&i.x>=20&&i.x<180&&
     i.y<fee[0].y-9&&i.y>fee[0].y-155);
   if(labels.length!==1)return false;
   const y=labels[0].y;
   const fees=items.filter(i=>Math.abs(i.y-y)<2.4&&i.x>fee[0].x&&
      i.x<nav[0].x&&metricText(i.str)!==null);
   const uos=items.filter(i=>Math.abs(i.y-y)<2.4&&i.x>=unitsHead[0].x&&
      /^(?:\d+|\d{1,3}(?:,\d{3})+)$/i.test(itemText(i)));
   if(fees.length!==1||uos.length!==1)return false;
   const quickFer=UTIL.readMetric(metricText(fees[0].str));
   return Number.isFinite(quickFer)&&Math.abs(quickFer-fer)<0.011;
  };
  for(let i=0;i<coverPages.length;i++){
   const cover=coverPages[i],next=coverPages[i+1];
   const endPage=next?next.page-1:index[index.length-1].page;
   const name=titleFromCover(cover),dateInfo=parseDate(cover);
   if(!name||!dateInfo){warnings.push(`PDF page ${cover.page}: Empire Life fund name or Fund Facts date could not be validated.`);continue;}
   const sectionPages=index.filter(p=>p.page>=cover.page&&p.page<=endPage);
   const expense=findExpenseTable(sectionPages);
   const isClassPlus=empireClassPlusCover(cover);
   const isStandard=empireStandardCover(cover);
   const standardFamily=isStandard?empireStandardFamily(cover,name):null;
   const fund={name,startPage:cover.page,endPage,tablePages:expense?[expense.page.page]:[],documentType:'Fund Facts',report_date:dateInfo.date,
    ...(isClassPlus?{productFamily:'Class Plus 2.1'}:{}),...(standardFamily?{productFamily:standardFamily}:{})};
   funds.push(fund);
   if(!expense){warnings.push(`${name}: Ongoing Fund Expenses table not found or its MER column headings were not validated.`);continue;}
   const ptr=findPTR(cover);
   if(ptr.warning)warnings.push(`${name}: ${ptr.warning}. PTR left blank.`);
   const estimated=/\bMER\s*,\s*TER\s*(?:and|&)\s*FER\s+are\s+estimates\b/i.test(expense.page.text)||
    /\bMER\b.{0,100}\b(?:is|are)\s+estimated\b/i.test(expense.page.text);
   if(!expense.rows.length){warnings.push(`${name}: no class rows were validated in the MER table.`);continue;}
   for(const entry of expense.rows){
    if(isStandard&&(!standardFamily||!verifiedStandardRow(cover,expense,entry))){
     warnings.push(`${name} / ${entry.className}: Quick Facts class/FER or expense MER/Trading TER/FER validation failed; row excluded.`);
     continue;
    }
    let MER=null,merEvidence=null;
    if(entry.cell){
     const source=metricText(entry.cell.str);MER=UTIL.readMetric(source);
     merEvidence={page:expense.page.page,box:UTIL.box(entry.cell),sourceText:itemText(entry.cell),source:itemText(entry.cell),
      isMissing:MER===null,kind:'empire-life-fund-facts-management-expense-ratio',
      headingText:'Management Expense Ratio (MER)',...(estimated?{estimated:true}:{})};
    }else warnings.push(`${name} / ${entry.className}: ${entry.warning}; MER left blank.`);
    let TER=null,terEvidence=null;
    if(expense.totalTerHeader){
     if(entry.terCell){
      const totalSource=metricText(entry.terCell.str);TER=UTIL.readMetric(totalSource);
      terEvidence={page:expense.page.page,box:UTIL.box(entry.terCell),sourceText:itemText(entry.terCell),source:itemText(entry.terCell),
       isMissing:TER===null,kind:'empire-life-fund-facts-total-expense-ratio',headingText:itemText(expense.totalTerHeader)};
     }else if(entry.terWarning)warnings.push(`${name} / ${entry.className}: ${entry.terWarning}; Total TER left blank.`);
    }
    // Scope new Class Plus identities to the policy family, without changing
    // pre-existing Guaranteed Investment Funds/Canoe row identities.
    const row={row_id:isClassPlus?'empire-class-plus-2-1-'+UTIL.key(name,entry.className,dateInfo.date):
      isStandard?'empire-standard-'+UTIL.key(standardFamily,name,entry.className,dateInfo.date):UTIL.key(name,entry.className,dateInfo.date),
     ...(isClassPlus?{productFamily:'Class Plus 2.1'}:{}),...(isStandard?{productFamily:standardFamily}:{}),fund_name:name,class_name:entry.className,
     report_date:dateInfo.date,year:Number(dateInfo.date.slice(0,4)),MER,TER,PTR:ptr.value,
     confidence:'validated-fund-facts-table-and-column',verified:false,document_type:'Fund Facts',
     metricStatus:estimated?{MER:'estimated'}:{},
     evidence:{MER:merEvidence,TER:terEvidence,PTR:ptr.evidence},source_page:expense.page.page,
     ptr_scope:'fund-level'};
    results.push(row);
   }
  }
  if(!funds.length)throw Error('Empire Life: Fund Facts documents were detected, but no fund names/dates could be validated.');
  if(!results.length)throw Error('Empire Life: no class/MER rows could be extracted from validated Ongoing Fund Expenses tables.');
  const dates=funds.map(f=>f.report_date).sort();
  const report_date=dates[dates.length-1];
  return {issuer:'The Empire Life Insurance Company',document_type:'Fund Facts',report_date,
   year:Number(report_date.slice(0,4)),funds,results,warnings};
 }
});
