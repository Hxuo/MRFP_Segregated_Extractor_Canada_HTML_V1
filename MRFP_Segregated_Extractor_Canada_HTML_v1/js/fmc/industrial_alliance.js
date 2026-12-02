/* Industrial Alliance Insurance and Financial Services Inc. — IA Clarington GIF Fund Facts.
   Two-page fund sections: Quick Facts identifies the published Guarantee A/B/C
   options and fund PTR; Ongoing Fund Expenses verifies the same class MER.
   In this source "TER" expressly means TRADING Expense Ratio, NOT the app's
   Total Expense Ratio. TER is therefore null; FER is cross-check only.
   No fixed fund-name list, invented guarantee options or filename routing. */
/* IAG Savings and Retirement Plan / My Education+ single-fund investment
   profiles. The original insurer is stated on each paired Legal Notices page.
   A fund profile provides a published MER per guarantee/series, but no PTR,
   Trading TER, Total TER, or independent FER verification. Fund Fee Rate is a
   separate fee and must never be substituted for, or added to, MER. */
function iaProfileHas(p,test){return (p.items||[]).some(i=>test(UTIL.clean(i.str),i));}
function iaProfileCover(p){
 return iaProfileHas(p,(s,i)=>/^As at [A-Za-z]+ \d{1,2},? 20\d{2}$/.test(s)&&i.y>740&&i.x>450)&&
  iaProfileHas(p,(s,i)=>/^Guarantee Option$/i.test(s)&&i.x>335&&i.y>680)&&
  iaProfileHas(p,(s,i)=>s==='MER'&&i.x>440&&i.x<515&&i.y>680)&&
  iaProfileHas(p,(s,i)=>/^Fund Fee Rate %$/i.test(s)&&i.x>500&&i.y>680)&&
  iaProfileHas(p,(s,i)=>/^Fund code:\s*\d+$/i.test(s)&&i.y<70)&&
  iaProfileHas(p,(s,i)=>/\(iA\)$/i.test(s)&&i.x<240&&i.y>640&&i.y<720)&&
  iaProfileHas(p,(s)=>/^Management expense ratio \(GST and HST included\)\.$/i.test(s));
}
function iaProfileLegalNotice(p){
 return iaProfileHas(p,(s,i)=>/^Legal Notices$/i.test(s)&&i.y>670)&&
  iaProfileHas(p,(s,i)=>/^iA Financial Group is a business name and trademark of$/i.test(s)&&i.y<90)&&
  iaProfileHas(p,(s,i)=>/^Industrial Alliance Insurance and Financial Services Inc\.$/i.test(s)&&i.y<90);
}
function iaProfileDocument(index){
 if(!index.length||index.length%2)return false;
 for(let n=0;n<index.length;n+=2){
  if(!iaProfileCover(index[n])||!iaProfileLegalNotice(index[n+1])||index[n+1].page!==index[n].page+1)return false;
 }
 return true;
}
function iaProfileExtract(index){
 const clean=UTIL.clean,one=xs=>xs.length===1?xs[0]:null;
 const v=i=>clean(i?.str),cx=i=>i.x+(i.w||0)/2;
 const near=(a,b)=>Math.abs(a.y-b.y)<2;
 const months={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
 const funds=[],results=[],warnings=[],seen=new Set();
 for(let n=0;n<index.length;n+=2){
  const p=index[n],notice=index[n+1],a=p.items||[];
  if(!iaProfileCover(p)||!iaProfileLegalNotice(notice))throw Error(`Industrial Alliance profile: issuer/cover mismatch on PDF pages ${p.page}-${notice.page}`);
  const heading=one(a.filter(i=>i.x<240&&i.y>640&&i.y<720&&/\(iA\)$/i.test(v(i))));
  const dateItem=one(a.filter(i=>i.x>450&&i.y>740&&/^As at [A-Za-z]+ \d{1,2},? 20\d{2}$/i.test(v(i))));
  const code=one(a.filter(i=>i.y<70&&/^Fund code:\s*\d+$/i.test(v(i))));
  const optionHeader=one(a.filter(i=>i.x>335&&i.y>680&&v(i)==='Guarantee Option'));
  const merHeader=one(a.filter(i=>i.x>440&&i.x<515&&i.y>680&&v(i)==='MER'));
  const feeHeader=one(a.filter(i=>i.x>500&&i.y>680&&v(i)==='Fund Fee Rate %'));
  const dateMatch=v(dateItem).match(/^As at ([A-Za-z]+) (\d{1,2}),? (20\d{2})$/i);
  const reportDate=dateMatch&&months[dateMatch[1].toLowerCase()]?`${dateMatch[3]}-${months[dateMatch[1].toLowerCase()]}-${dateMatch[2].padStart(2,'0')}`:null;
  if(!heading||!reportDate||!code||!optionHeader||!merHeader||!feeHeader||
     !(cx(optionHeader)<cx(merHeader)&&cx(merHeader)<cx(feeHeader))||
     Math.abs(optionHeader.y-merHeader.y)>4||Math.abs(merHeader.y-feeHeader.y)>4){
   throw Error(`Industrial Alliance profile: missing or ambiguous heading/date/fee-column structure on PDF page ${p.page}`);
  }
  const name=v(heading),fundCode=v(code).replace(/^Fund code:\s*/i,'');
  const left=(cx(optionHeader)+cx(merHeader))/2,right=(cx(merHeader)+cx(feeHeader))/2;
  const lower=optionHeader.y-78,upper=optionHeader.y-3;
  // Series identities are obtained from the printed table, never a fixed list.
  const labels=a.filter(i=>i.x>=optionHeader.x-3&&i.x+i.w<merHeader.x-3&&i.y<upper&&i.y>lower&&
   /\bSeries\b/i.test(v(i))&&/^[A-Za-z0-9 /-]+$/.test(v(i)));
  if(!labels.length)throw Error(`Industrial Alliance profile: no validated published series on PDF page ${p.page}`);
  const fund={name,startPage:p.page,endPage:notice.page,tablePages:[p.page],documentType:'Investment Fund Profile',report_date:reportDate,
   fundCode,secondaryCheck:{status:'validated-single-page-mer-table',validated:0,mismatches:0}};
  funds.push(fund);
  const claimed=new Set();
  const mers=a.filter(i=>i.x>left&&i.x<right&&i.y<upper&&i.y>lower&&/^\d+(?:\.\d+)?$/.test(v(i)));
  for(const item of mers){if(!labels.some(label=>near(item,label)))warnings.push(`${name}: unmatched numeric MER-column cell on PDF page ${p.page}`);}
  for(const label of labels.sort((x,y)=>y.y-x.y)){
   const cls=v(label),id=UTIL.key(name,cls,reportDate),cells=a.filter(i=>near(i,label));
   const m=one(cells.filter(i=>cx(i)>left&&cx(i)<right&&/^\d+(?:\.\d+)?$/.test(v(i))));
   const fees=cells.filter(i=>cx(i)>right&&cx(i)<Math.min(p.width||612,cx(feeHeader)+60));
   const fee=one(fees.filter(i=>/^(?:-|\d+(?:\.\d+)?)$/.test(v(i))));
   const mer=m?UTIL.readMetric(v(m)):null;
   const valid=mer!==null&&mer>=0&&mer<=50&&fee&&fees.length===1;
   if(claimed.has(cls)||seen.has(id))throw Error(`Industrial Alliance profile: duplicate published series ${name} / ${cls}`);
   claimed.add(cls);seen.add(id);
   if(!valid){fund.secondaryCheck.mismatches++;warnings.push(`${name} / ${cls}: missing or ambiguous MER/Fund Fee Rate row evidence`);}
   else fund.secondaryCheck.validated++;
   results.push({row_id:id,fund_name:name,class_name:cls,report_date:reportDate,year:Number(reportDate.slice(0,4)),
    MER:valid?mer:null,TER:null,PTR:null,metricStatus:{MER:'not estimated'},
    evidence:{MER:valid?{page:p.page,box:UTIL.box(m),sourceText:v(m),source:v(m),isMissing:false,
     kind:'industrial-alliance-iag-profile-mer',scope:'guarantee-series-option'}:null,TER:null,PTR:null},
    source_page:p.page,ptr_scope:'not disclosed',document_type:'Investment Fund Profile',
    confidence:valid?'single-page-mer-column-and-series-validated':'unverified-mer-or-fee-column'});
  }
  if(fund.secondaryCheck.mismatches)fund.secondaryCheck.status='partial-mer-evidence';
 }
 if(!results.length)throw Error('Industrial Alliance profile: no validated series found.');
 const reportDate=results.map(r=>r.report_date).sort().at(-1);
 return {issuer:'Industrial Alliance Insurance and Financial Services Inc.',document_type:'Investment Fund Profile',
  report_date:reportDate,year:Number(reportDate.slice(0,4)),funds,results,warnings};
}


/* IAG Savings and Retirement Plan (IAG SRP) Fund Facts: separate verified
   two-page Quick Facts / Ongoing Fund Expenses structure. Published series
   and MER values are matched across the two original pages by exact label.
   Trading TER, FER and contract guarantee fees are validation-only; the
   application Total TER remains null. PTR belongs to the fund on page 1.
   The accompanying contract/marketing pages are not extra fund records. */
function iaSrpHas(p,check){return (p.items||[]).some(i=>check(UTIL.clean(i.str),i));}
function iaSrpTitle(s){
 const t=UTIL.clean(s).replace(/[¹²³⁴]+$/,'');
 return /\(iA\) FUND$/i.test(t)&&t.length>12?t:null;
}
function iaSrpCover(p){
 return iaSrpHas(p,(s,i)=>s==='FUND FACTS'&&i.x>470&&i.y>740)&&
  iaSrpHas(p,(s,i)=>/^Industrial Alliance Insurance and Financial Services Inc\.\s*\/\s*IAG Savings and Retirement Plan$/i.test(s)&&i.y>735)&&
  iaSrpHas(p,(s,i)=>!!iaSrpTitle(s)&&i.x>240&&i.y>705)&&
  iaSrpHas(p,(s,i)=>/^Information as at [A-Za-z]+ \d{1,2},? 20\d{2}$/i.test(s)&&i.y>690)&&
  iaSrpHas(p,(s,i)=>s==='QUICK FACTS'&&i.y>660)&&
  iaSrpHas(p,(s,i)=>s==='Guarantee Option'&&i.x>290&&i.y>625)&&
  iaSrpHas(p,(s,i)=>/^MER[¹²³⁴*]*$/i.test(s)&&i.x>420&&i.y>625);
}
function iaSrpExtract(index){
 const clean=UTIL.clean,one=arr=>arr.length===1?arr[0]:null;
 const v=i=>clean(i?.str),cx=i=>i.x+(i.w||0)/2;
 const near=(a,b)=>Math.abs(a.y-b.y)<2.3;
 const months={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
 const numeric=s=>/^\d+(?:\.\d+)?%$/.test(s);
 const metric=i=>i&&numeric(v(i))?UTIL.readMetric(v(i)):null;
 const evidence=(page,item,kind,scope)=>item?{page:page.page,box:UTIL.box(item),sourceText:v(item),source:v(item),isMissing:false,kind,scope}:null;
 const title=(p,cover)=>one((p.items||[]).filter(i=>iaSrpTitle(v(i))&&i.x>240&&i.y>(cover?705:740)));
 const covers=index.filter(iaSrpCover).sort((a,b)=>a.page-b.page);
 if(!covers.length)throw Error('Industrial Alliance IAG SRP: no verified Fund Facts cover.');
 // Different IA brands have distinct table contracts; never silently extract
 // only the IAG SRP subset of a mixed PDF with another known template.
 if(index.some(p=>iaProfileCover(p))||index.some(p=>iaSrpHas(p,(s,i)=>
   /^Industrial Alliance Insurance and Financial Services Inc\.\s*\/\s*IA Clarington GIF$/i.test(s)&&i.y>720)))
  throw Error('Industrial Alliance IAG SRP: mixed insurer product templates must be imported separately.');
 const funds=[],results=[],warnings=[],seen=new Set();
 for(const p of covers){
  const q=index.find(t=>t.page===p.page+1);
  if(!q)throw Error(`Industrial Alliance IAG SRP: missing expense page following PDF page ${p.page}`);
  const a=p.items||[],b=q.items||[],nameItem=title(p,true),costName=title(q,false);
  const name=iaSrpTitle(v(nameItem));
  if(!name||!costName||iaSrpTitle(v(costName))!==name||
     !iaSrpHas(q,s=>s==='HOW MUCH DOES IT COST?')||
     !iaSrpHas(q,s=>s==='ONGOING FUND EXPENSES'))
   throw Error(`Industrial Alliance IAG SRP: fund identity or Ongoing Fund Expenses mismatch on PDF pages ${p.page}-${q.page}`);
  const dateItem=one(a.filter(i=>/^Information as at [A-Za-z]+ \d{1,2},? 20\d{2}$/i.test(v(i))&&i.y>690));
  const dm=v(dateItem).match(/^Information as at ([A-Za-z]+) (\d{1,2}),? (20\d{2})$/i);
  const reportDate=dm&&months[dm[1].toLowerCase()]?`${dm[3]}-${months[dm[1].toLowerCase()]}-${dm[2].padStart(2,'0')}`:null;
  if(!reportDate)throw Error(`Industrial Alliance IAG SRP: invalid or ambiguous reporting date on PDF page ${p.page}`);
  const hc=one(a.filter(i=>v(i)==='Guarantee Option'&&i.x>290&&i.y>625)),
   hm=one(a.filter(i=>/^MER[¹²³⁴*]*$/i.test(v(i))&&i.x>420&&i.y>625)),
   hn=one(a.filter(i=>v(i)==='Net Asset Value per Unit'&&i.x>475&&i.y>625));
  if(!hc||!hm||!hn||!(cx(hc)<cx(hm)&&cx(hm)<cx(hn))||
     Math.abs(hc.y-hm.y)>4||Math.abs(hm.y-hn.y)>4)
   throw Error(`Industrial Alliance IAG SRP: invalid Quick Facts class/MER/NAV header on PDF page ${p.page}`);
  const c1=(cx(hc)+cx(hm))/2,c2=(cx(hm)+cx(hn))/2;
  const coverLabels=a.filter(i=>i.x>=hc.x-3&&i.x+i.w<hm.x-3&&i.y<hc.y-3&&i.y>hc.y-120&&
    /\bSeries\b/i.test(v(i))&&/^[A-Za-z0-9 \/-]+[¹²³⁴]?$/.test(v(i))).sort((x,y)=>y.y-x.y);
  const coverRows=new Map();
  for(const label of coverLabels){
   const cls=v(label).replace(/[¹²³⁴]+$/,'');
   if(coverRows.has(cls))throw Error(`Industrial Alliance IAG SRP: duplicate Quick Facts class ${name} / ${cls}`);
   const cells=a.filter(i=>near(i,label));
   coverRows.set(cls,{label,mer:one(cells.filter(i=>cx(i)>c1&&cx(i)<c2&&numeric(v(i)))),nav:one(cells.filter(i=>cx(i)>c2&&/^\$\d+(?:\.\d+)?$/.test(v(i))))});
  }
  // The expense header deliberately has an additional Guarantee Fee column;
  // TER in this table is expressly trading costs, NOT Total Expense Ratio.
  const description=iaSrpHas(q,s=>/fund expense ratio \(FER\).*trading expense ratio \(TER\)/i.test(s));
  const tradingLabel=iaSrpHas(q,s=>/fund's trading costs/i.test(s));
  const ho=one(b.filter(i=>v(i)==='Guarantee Option'&&i.x<150&&i.y>200&&i.y<500)),
   hmer=one(b.filter(i=>/^MER\*?$/i.test(v(i))&&i.x>220&&i.x<345&&i.y>300&&i.y<450)),
   hter=one(b.filter(i=>v(i)==='TER'&&i.x>335&&i.x<445&&i.y>300&&i.y<450)),
   hfer=one(b.filter(i=>v(i)==='FER'&&i.x>425&&i.x<510&&i.y>300&&i.y<450)),
   hfee=one(b.filter(i=>v(i)==='Guarantee Fee'&&i.x>505&&i.y>300&&i.y<450));
  if(!description||!tradingLabel||!ho||!hmer||!hter||!hfer||!hfee||
     !(cx(ho)<cx(hmer)&&cx(hmer)<cx(hter)&&cx(hter)<cx(hfer)&&cx(hfer)<cx(hfee))||
     Math.abs(hmer.y-hter.y)>3||Math.abs(hter.y-hfer.y)>3||Math.abs(hfer.y-hfee.y)>3||
     ho.y>hmer.y||hmer.y-ho.y>30)
   throw Error(`Industrial Alliance IAG SRP: invalid MER/Trading TER/FER/Guarantee Fee columns on PDF page ${q.page}`);
  const e1=(cx(ho)+cx(hmer))/2,e2=(cx(hmer)+cx(hter))/2,e3=(cx(hter)+cx(hfer))/2,e4=(cx(hfer)+cx(hfee))/2;
  const expenseLabels=b.filter(i=>i.x>=ho.x-3&&i.x+i.w<hmer.x-12&&i.y<ho.y-4&&i.y>ho.y-145&&
    /\bSeries\b/i.test(v(i))&&/^[A-Za-z0-9 \/-]+$/.test(v(i))).sort((x,y)=>y.y-x.y);
  const expenseRows=new Map();
  for(const label of expenseLabels){
   const cls=v(label);
   if(expenseRows.has(cls))throw Error(`Industrial Alliance IAG SRP: duplicate expense class ${name} / ${cls}`);
   const cells=b.filter(i=>near(i,label));
   expenseRows.set(cls,{label,
    mer:one(cells.filter(i=>cx(i)>e1&&cx(i)<e2&&numeric(v(i)))),
    trading:one(cells.filter(i=>cx(i)>e2&&cx(i)<e3&&numeric(v(i)))),
    fer:one(cells.filter(i=>cx(i)>e3&&cx(i)<e4&&numeric(v(i)))),
    fee:one(cells.filter(i=>cx(i)>e4&&cx(i)<(q.width||612)&&/^(?:-|\d+(?:\.\d+)?%)$/.test(v(i))))});
  }
  if(!coverRows.size||!expenseRows.size)throw Error(`Industrial Alliance IAG SRP: no published series rows on PDF pages ${p.page}-${q.page}`);
  const fund={name,startPage:p.page,endPage:(covers.find(x=>x.page>p.page)?.page||index.at(-1).page+1)-1,
    tablePages:[q.page],documentType:'Fund Facts',report_date:reportDate,
    secondaryCheck:{status:'matched',validated:0,mismatches:0}};
  funds.push(fund);
  if(coverRows.size!==expenseRows.size||[...coverRows.keys()].some(k=>!expenseRows.has(k))){
   fund.secondaryCheck.status='class-mismatch';warnings.push(`${name}: Quick Facts and expense published classes do not match exactly`);
  }
  const ptrLabel=one(a.filter(i=>v(i)==='Portfolio Turnover Rate:'&&i.x<200&&i.y>580)),
   ptrCell=ptrLabel?one(a.filter(i=>near(i,ptrLabel)&&i.x>ptrLabel.x+ptrLabel.w-0.5&&i.x<270&&numeric(v(i)))):null;
  const ptr=metric(ptrCell);
  if(ptr===null)warnings.push(`${name}: missing or ambiguous fund-level PTR on PDF page ${p.page}`);
  const extraMers=b.filter(i=>i.y<ho.y-4&&i.y>ho.y-145&&cx(i)>e1&&cx(i)<e2&&numeric(v(i)));
  for(const i of extraMers){if(!expenseLabels.some(label=>near(i,label)))warnings.push(`${name}: unmatched MER-column cell on PDF page ${q.page}`);}
  for(const [cls,rec] of expenseRows){
   const first=coverRows.get(cls),id=UTIL.key(name,cls,reportDate);
   if(seen.has(id))throw Error(`Industrial Alliance IAG SRP: duplicate output ${name} / ${cls}`);
   seen.add(id);
   const mer=metric(rec.mer),trading=metric(rec.trading),fer=metric(rec.fer);
   const verified=!!first&&!!first.nav&&mer!==null&&metric(first.mer)===mer&&
     trading!==null&&fer!==null&&!!rec.fee&&Math.round((mer+trading)*100)===Math.round(fer*100);
   if(!verified){fund.secondaryCheck.mismatches++;warnings.push(`${name} / ${cls}: Quick Facts MER, Trading TER/FER, NAV or Guarantee Fee evidence failed`);}
   else fund.secondaryCheck.validated++;
   results.push({row_id:id,fund_name:name,class_name:cls,report_date:reportDate,year:Number(reportDate.slice(0,4)),
    MER:verified?mer:null,TER:null,PTR:ptr,metricStatus:{MER:'unverified'},
    evidence:{MER:verified?evidence(q,rec.mer,'industrial-alliance-iag-srp-expenses-mer','published-guarantee-series'):null,
      TER:null,PTR:ptrCell?evidence(p,ptrCell,'industrial-alliance-iag-srp-quick-facts-ptr','fund-level'):null},
    source_page:q.page,ptr_scope:'fund-level',document_type:'Fund Facts',
    confidence:verified?'cross-page-mer-fer-validated':'unverified-class-or-mer'});
  }
  if(fund.secondaryCheck.mismatches)fund.secondaryCheck.status='mismatch';
 }
 if(!results.length)throw Error('Industrial Alliance IAG SRP: no validated published classes.');
 return {issuer:'Industrial Alliance Insurance and Financial Services Inc.',document_type:'Fund Facts',
  report_date:results.map(r=>r.report_date).sort().at(-1),year:Number(results[0].report_date.slice(0,4)),funds,results,warnings};
}

/* Industrial Alliance Fund Codes and Management Expense Ratios brochure:
   issuer-specific multi-fund estimated-MER matrix. Only direct, printed MER
   and Reduced MER cells qualify. Never use fund codes, MER reductions,
   guarantee fees, or F-Class advisory fees as MER; PTR and Total TER null.
   The cover and estimated-MER column legends are required, and source cells
   remain page/coordinate-backed. Existing Fund Facts/profile routes untouched. */
function iaBrochureDocument(index){
 if(index.length<8)return false;
 const v=UTIL.clean,front=index.slice(0,3).map(p=>v((p.items||[]).map(i=>i.str).join(' '))).join(' ');
 return /Fund Codes and Management Expense Ratios/i.test(front)&&/[A-Za-z]+ 20\d{2}/i.test(front)&&
  /IAG Savings and Retirement Plan/i.test(front)&&
  index.slice(-3).some(p=>(p.items||[]).some(i=>/^Industrial Alliance Insurance and Financial Services Inc\.$/i.test(v(i.str))))&&
  index.some(p=>(p.items||[]).some(i=>/Estimated Management Expense Ratio/i.test(v(i.str))));
}
function iaBrochureSchema(page){
 const a=page.items||[],v=i=>UTIL.clean(i.str),near=(x,y,t=9)=>Math.abs(x-y)<t;
 const head=(re,x)=>a.some(i=>i.y>510&&near(i.x,x,10)&&re.test(v(i)));
 const leg=a.some(i=>i.x<230&&i.y>510&&/Estimated Management Expense Ratio/i.test(v(i)));
 if(!leg)return null;
 // These distinct header families repeat on the second half of each table.
 const legacy=head(/^Guaranteed Surrender Series$/i,436)&&head(/^MER \(\%\)$/i,718);
 const fClass=a.some(i=>i.x>300&&i.x<550&&i.y>510&&/^F-CLASS$/i.test(v(i)));
 const reduced=a.some(i=>i.x>400&&i.y>510&&/^Reduced MER/i.test(v(i)));
 const prestige=a.some(i=>i.x>320&&i.x<500&&i.y>510&&/PRESTIGE\s+(?:300|500)/i.test(v(i)));
 const tier=prestige?(/PRESTIGE 300/i.test(a.filter(i=>i.x>320&&i.x<500&&i.y>510).map(v).join(' '))?'300':'500'):null;
 let family,columns;
 const c=(x,hx,label,codeRange)=>({x,headerX:hx,label,codeRange});
 if(legacy){
  family='legacy';columns=[
   c(332,327,'Ecoflextra — Classic Series 75/75'),
   c(388,383,'Ecoflextra — Guaranteed Surrender Series (before 2009-01-01)'),
   c(500,495,'Ecoflextra — Guaranteed Surrender Series (on/after 2009-01-01)'),
   c(611,606,'IAG SRP — Ecoflextra Series 75/100'),
   c(723,718,'Ecoflex / My Education — Legacy')];
 }else if(reduced&&prestige&&fClass){
  family='f-prestige';columns=[
   c(458,440,`IAG SRP — Classic Series 75/75 F-Class Prestige ${tier}`,[315,347]),
   c(653,633,`IAG SRP — Series 75/100 F-Class Prestige ${tier}`,[510,543])];
 }else if(reduced&&prestige){
  family='prestige';columns=[
   c(488,477,`IAG SRP / My Education+ RESP — Classic Series 75/75 Prestige ${tier}`,[302,431]),
   c(697,687,`IAG SRP — Series 75/100 Prestige ${tier}`,[515,644])];
 }else if(fClass&&!reduced){
  family='f-class';columns=[
   c(388,383,'IAG SRP — Classic Series 75/75 F-Class',[318,352]),
   c(500,495,'IAG SRP — Series 75/100 F-Class',[430,464]),
   c(667,662,'IAG SRP — Ecoflex Series 100/100 F-Class',[598,631])];
 }else if(!reduced&&!fClass&&head(/^FORLIFE Series$/i,678)){
  family='regular';columns=[
   c(332,327,'IAG SRP — Classic Series 75/75'),
   c(388,383,'My Education+ RESP — Classic Series 75/75'),
   c(444,439,'IAG SRP — Series 75/100'),
   c(555,550,'IAG SRP — Ecoflex Series 100/100'),
   c(666,661,'IAG SRP — FORLIFE Series')];
 }else return null;
 // An explicit MER (or Reduced MER) column heading is mandatory for *each*
 // populated region. Fail closed if source columns change or become ambiguous.
 for(const col of columns){
  const re=family==='prestige'||family==='f-prestige'?/^Reduced MER/i:/^MER \(\%\)$/i;
  if(!head(re,col.headerX))return null;
 }
 const headers=a.filter(i=>i.y>510&&/^(?:MER \(\%\)|Reduced MER(?: .*)?)$/i.test(v(i)));
 const maxY=Math.min(...columns.map(col=>headers.filter(i=>near(i.x,col.headerX,10)).map(i=>i.y)).flat())-5;
 if(!Number.isFinite(maxY)||maxY<450)return null;
 return {family,columns,maxY};
}
function iaBrochureExtract(index){
 if(!iaBrochureDocument(index))throw Error('Industrial Alliance MER brochure: missing verified cover or estimated MER document identity.');
 if(index.some(p=>iaSrpCover(p)||iaProfileCover(p)||iaSrpHas(p,(s,i)=>
   /^Industrial Alliance Insurance and Financial Services Inc\.\s*\/\s*IA Clarington GIF$/i.test(s)&&i.y>720)))
  throw Error('Industrial Alliance MER brochure: mixed IA template families must be imported separately.');
 const v=i=>UTIL.clean(i?.str),near=(a,b,t=1.6)=>Math.abs(a-b)<=t;
 const numeric=s=>/^\d+(?:\.\d+)?$/.test(s),eligible=s=>/^(?:-|–|—|\d+(?:\.\d+)?)$/.test(s);
 const coverText=UTIL.clean(index.slice(0,3).map(p=>(p.items||[]).map(i=>i.str).join(' ')).join(' '));
 const coverDate=coverText.match(/\b([A-Za-z]+) (20\d{2})\b/);
 const footnotes=index.flatMap(p=>(p.items||[]).map(i=>v(i))).join(' ');
 const feeDate=footnotes.match(/\bas at ([A-Za-z]+) (\d{1,2}),? (20\d{2})\b/i);
 const months={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
 if(!coverDate||!feeDate||coverDate[1].toLowerCase()!==feeDate[1].toLowerCase()||coverDate[2]!==feeDate[3]||!months[feeDate[1].toLowerCase()])
  throw Error('Industrial Alliance MER brochure: cover date disagrees with effective-fee-date footnote.');
 const reportDate=`${feeDate[3]}-${months[feeDate[1].toLowerCase()]}-${feeDate[2].padStart(2,'0')}`;
 const year=Number(feeDate[3]),funds=[],results=[],warnings=[],seen=new Set(),fundMap=new Map();
 const considered=[];
 for(const p of index){
  const a=p.items||[],isTable=a.some(i=>i.x<230&&i.y>510&&/Estimated Management Expense Ratio/i.test(v(i)));
  if(!isTable)continue;
  const schema=iaBrochureSchema(p);
  if(!schema)throw Error(`Industrial Alliance MER brochure: unsupported or damaged estimated-MER matrix headers on PDF page ${p.page}`);
  considered.push({page:p.page,family:schema.family});
  // A financial data row must have a source fund label, two asset-allocation
  // cells at the printed x positions, and the template's full MER cell matrix.
  const labels=a.filter(i=>i.x>37&&i.x<44&&i.y>87&&i.y<schema.maxY&&
   !/^(?:\*|†)/.test(v(i))&&!/^\d+$/.test(v(i))).sort((x,y)=>y.y-x.y);
  for(const label of labels){
   const y=label.y,cells=a.filter(i=>near(i.y,y)&&i.x>238&&i.x<765);
   const asset=oneBand(cells,240,267,eligible),eq=oneBand(cells,271,307,eligible);
   if(!asset||!eq||(!numeric(v(asset))&&!numeric(v(eq))))continue;
   const extras=a.filter(i=>i.x>label.x+label.w-4&&i.x<240&&near(i.y,y,1.2)&&/^[®™]$/.test(v(i)));
   const tm=a.filter(i=>i.x>label.x+label.w-4&&i.x<240&&i.y>y&&i.y-y<6&&/^(?:TM|®)$/i.test(v(i)));
   const suffix=extras.some(i=>v(i)==='®')?'®':tm.some(i=>/TM/i.test(v(i)))?'™':'';
   const name=v(label)+suffix;
   if(!name||name.length>150)continue;
   let fund=fundMap.get(name);
   if(!fund){fund={name,startPage:p.page,endPage:p.page,tablePages:[],documentType:'Estimated MER Brochure',report_date:reportDate,
     secondaryCheck:{status:'source-column-validated',validated:0,mismatches:0}};funds.push(fund);fundMap.set(name,fund);}
   fund.endPage=Math.max(fund.endPage,p.page);
   if(!fund.tablePages.includes(p.page))fund.tablePages.push(p.page);
   for(const col of schema.columns){
    const cell=oneAt(cells,col.x,eligible),raw=v(cell);
    if(raw==='-'||raw==='–'||raw==='—')continue;
    const cls=col.label,id=UTIL.key(name,cls,reportDate);
    if(!cell){
     // An entirely missing table cell cannot prove a published value;
     // it is not fabricated as a zero or recovered from adjacent columns.
     warnings.push(`${name} / ${cls}: missing MER-column source cell on PDF page ${p.page}`);
     continue;
    }
    if(!numeric(raw)){warnings.push(`${name} / ${cls}: invalid MER-column text on PDF page ${p.page}`);continue;}
    const mer=UTIL.readMetric(raw);
    const codeOK=!col.codeRange||cells.some(i=>i.x>col.codeRange[0]&&i.x<col.codeRange[1]&&/^[A-Z0-9]{4,6}$/.test(v(i)));
    const verified=mer!==null&&mer>=0&&mer<=50&&codeOK;
    if(seen.has(id))throw Error(`Industrial Alliance MER brochure: duplicate fund/series identity ${name} / ${cls}`);
    seen.add(id);
    if(!verified){warnings.push(`${name} / ${cls}: invalid MER, missing matching fund code, or shifted evidence on PDF page ${p.page}`);fund.secondaryCheck.mismatches++;}
    else fund.secondaryCheck.validated++;
    results.push({row_id:id,fund_name:name,class_name:cls,report_date:reportDate,year:year,
     MER:verified?mer:null,TER:null,PTR:null,metricStatus:{MER:'estimated'},
     evidence:{MER:verified?{page:p.page,box:UTIL.box(cell),sourceText:raw,source:raw,isMissing:false,
      estimated:true,kind:'industrial-alliance-estimated-mer-brochure',scope:'product-series-pricing-tier'}:null,
      TER:null,PTR:null},source_page:p.page,ptr_scope:'not disclosed',
     document_type:'Estimated MER Brochure',confidence:verified?'printed-estimated-mer-column-and-fund-validated':'unverified-estimated-mer'});
   }
  }
 }
 if(!considered.length||!results.length)throw Error('Industrial Alliance MER brochure: no validated MER matrix results.');
 // Original brochure has seven two-page financial sections; fail closed if a
 // table family disappears or a page is accidentally treated as code-only.
 const count={};for(const r of considered)count[r.family]=(count[r.family]||0)+1;
 if(!['regular','prestige','f-class','f-prestige','legacy'].every(k=>count[k]>=2))
  throw Error('Industrial Alliance MER brochure: incomplete financial table families.');
 for(const f of funds)if(f.secondaryCheck.mismatches)f.secondaryCheck.status='partial-source-evidence';
 return {issuer:'Industrial Alliance Insurance and Financial Services Inc.',document_type:'Estimated MER Brochure',
  report_date:reportDate,year:year,funds,results,warnings};
 function oneAt(cells,x,okay){const candidates=cells.filter(i=>Math.abs(i.x-x)<=7&&okay(v(i)));return candidates.length===1?candidates[0]:null;}
 function oneBand(cells,left,right,okay){const candidates=cells.filter(i=>i.x>=left&&i.x<=right&&okay(v(i)));return candidates.length===1?candidates[0]:null;}
}

/* IAG Savings and Retirement Plan amendment rider (October 2026).
   This is neither the IA Clarington booklet nor the estimated MER brochure.
   The 31 published non-F-Class series are checked against both Fund Facts
   pages and the rider's standard amendment schedules (PDF pages 5-6).
   The additional 31 F-Class options come only from the explicit F-Class MER
   columns (PDF pages 8-9). All values are source-estimated. Trading TER,
   FER, guarantee fees, management fees and underlying fees are not Total TER.
   The entire announced five-fund schedule must validate or the import fails
   closed; partial success on a subset of funds would be misleading. */
function iaRiderDocument(index){
 if(index.length<16)return false;
 const has=(p,re)=>(p.items||[]).some(i=>re.test(UTIL.clean(i.str)));
 return has(index[0],/RIDER TO THE IAG SAVINGS AND RETIREMENT PLAN/i)&&
  has(index[0],/Industrial Alliance Insurance and Financial Services Inc\./i)&&
  index.some(p=>has(p,/AMENDMENT EFFECTIVE ON OCTOBER 26, 2026/i))&&
  index.some(p=>has(p,/Five funds are added to the fund offer/i))&&
  index.some(p=>has(p,/MER is estimated since the fund is new or is newly available in the Series/i));
}
function iaRiderCover(p){
 const has=(re,filter)=>(p.items||[]).some(i=>re.test(UTIL.clean(i.str))&&filter(i));
 return has(/^FUND FACTS$/i,i=>i.x>490&&i.y>740)&&
  has(/^Industrial Alliance Insurance and Financial Services Inc\.\s*\/\s*IAG Savings and Retirement Plan$/i,i=>i.y>735)&&
  has(/^.{4,150} FUND$/i,i=>i.x>240&&i.y>725&&i.y<745)&&
  has(/^Information as at [A-Za-z]+ \d{1,2},? 20\d{2}$/i,i=>i.y>710)&&
  has(/^QUICK FACTS$/i,i=>i.y>680)&&
  has(/^Guarantee Option$/i,i=>i.x>290&&i.y>650);
}
function iaRiderExtract(index){
 if(!iaRiderDocument(index))throw Error('Industrial Alliance rider: unverified rider identity.');
 const v=i=>UTIL.clean(i?.str),one=xs=>xs.length===1?xs[0]:null,
  near=(a,b,t=1.55)=>Math.abs(a.y-b.y)<=t,cx=i=>i.x+(i.w||0)/2,
  pct=s=>/^\d+(?:\.\d+)?%$/.test(s),number=s=>/^\d+(?:\.\d+)?$/.test(s),
  missing=s=>/^(?:-|–|—)$/.test(s),
  className=s=>UTIL.clean(s).replace(/[¹²³⁴*†]+$/g,'').trim(),
  shortName=s=>UTIL.clean(s).replace(/\*/g,'').replace(/\s+FUND$/i,'').trim().toLowerCase(),
  evidence=(p,i,kind)=>({page:p.page,box:UTIL.box(i),sourceText:v(i),source:v(i),isMissing:false,estimated:true,kind,scope:'published-guarantee-series'});
 const pages=new Map(index.map(p=>[p.page,p]));
 const covers=index.filter(iaRiderCover).sort((a,b)=>a.page-b.page);
 // The announcement states five additions; don't silently accept the lone
 // recognized (iA) title or a truncated copy of the inserted Fund Facts.
 if(covers.length!==5)throw Error(`Industrial Alliance rider: incomplete five-fund rider, ${covers.length}/5 verified Fund Facts covers.`);
 if(covers.at(-1).page+3!==index.at(-1).page)throw Error('Industrial Alliance rider: unexpected trailing pages after last Fund Facts section.');
 const dates=new Set(),funds=[],results=[],byName=new Map(),seen=new Set();
  const labelsOn=(p,labels)=>new Map(labels.map(i=>[className(v(i)),i]));
 const getHeader=(p,re,filter)=>one((p.items||[]).filter(i=>re.test(v(i))&&filter(i)));
 for(let n=0;n<covers.length;n++){
  const p=covers[n],q=pages.get(p.page+1);
  if(!q||!pages.has(p.page+2)||!pages.has(p.page+3)||
     (n+1<covers.length&&covers[n+1].page!==p.page+4))
   throw Error(`Industrial Alliance rider: incomplete four-page Fund Facts section at PDF page ${p.page}.`);
  const head=getHeader(p,/^.{4,150} FUND$/i,i=>i.x>240&&i.y>725&&i.y<745);
  const name=v(head),qname=getHeader(q,/^.{4,150} FUND$/i,i=>i.x>240&&i.y>750);
  if(!name||v(qname)!==name||!q.items.some(i=>v(i)==='ONGOING FUND EXPENSES'))
   throw Error(`Industrial Alliance rider: fund identity/expense-page mismatch on pages ${p.page}-${q.page}.`);
  const dateItem=getHeader(p,/^Information as at [A-Za-z]+ \d{1,2},? 20\d{2}$/i,i=>i.y>710);
  if(!/^Information as at October 26,? 2026$/i.test(v(dateItem)))
   throw Error(`Industrial Alliance rider: unexpected reporting date on page ${p.page}.`);
  const reportDate='2026-10-26';dates.add(reportDate);
  const keyName=shortName(name);
  if(byName.has(keyName))throw Error(`Industrial Alliance rider: duplicate fund identity ${name}.`);
  const hm=getHeader(p,/^MER$/i,i=>i.x>435&&i.x<480&&i.y>650),
   hc=getHeader(p,/^Guarantee Option$/i,i=>i.x>300&&i.y>650),
   hn=getHeader(p,/^Net Asset Value per Unit$/i,i=>i.x>480&&i.y>650);
  if(!hm||!hc||!hn||!(cx(hc)<cx(hm)&&cx(hm)<cx(hn))||Math.abs(hm.y-hc.y)>4)
   throw Error(`Industrial Alliance rider: invalid Quick Facts MER/NAV headers on page ${p.page}.`);
  const coverLabels=(p.items||[]).filter(i=>i.x>310&&i.x<375&&i.y>595&&i.y<hc.y-3&&
    /\bSeries\b/.test(v(i))&&/^[A-Za-z0-9 /-]+[¹²³⁴]?$/.test(v(i)));
  const coverRows=labelsOn(p,coverLabels),hmer=getHeader(q,/^MER\*$/i,i=>i.x>270&&i.x<325&&i.y>370&&i.y<450),
   hter=getHeader(q,/^TER$/i,i=>i.x>355&&i.x<405&&i.y>370&&i.y<450),
   hfer=getHeader(q,/^FER$/i,i=>i.x>435&&i.x<490&&i.y>370&&i.y<450),
   hfee=getHeader(q,/^Guarantee Fee$/i,i=>i.x>495&&i.y>370&&i.y<450),
   ho=getHeader(q,/^Guarantee Option$/i,i=>i.x<120&&i.y>340&&i.y<410);
  if(!hmer||!hter||!hfer||!hfee||!ho||
     !(cx(ho)<cx(hmer)&&cx(hmer)<cx(hter)&&cx(hter)<cx(hfer)&&cx(hfer)<cx(hfee))||
     !q.items.some(i=>/fund expense ratio \(FER\).*trading expense ratio \(TER\)/i.test(v(i)))||
     !q.items.some(i=>/fund's trading costs/i.test(v(i)))||
     !q.items.some(i=>/If a fund is new or newly added to a Series, the MER and TER are estimated/i.test(v(i))))
   throw Error(`Industrial Alliance rider: invalid expense column or estimate evidence on page ${q.page}.`);
  const expenseLabels=(q.items||[]).filter(i=>i.x>20&&i.x<60&&i.y>245&&i.y<ho.y-4&&
   /\bSeries\b/.test(v(i))&&/^[A-Za-z0-9 /-]+$/.test(v(i)));
  const expenseRows=labelsOn(q,expenseLabels);
  if(!coverRows.size||coverRows.size!==expenseRows.size||
     [...coverRows.keys()].some(k=>!expenseRows.has(k)))
   throw Error(`Industrial Alliance rider: Quick Facts/expense class mismatch for ${name}.`);
  const ptrLabel=getHeader(p,/^Portfolio Turnover Rate:$/i,i=>i.x<200&&i.y>600&&i.y<660),
   unitsLabel=getHeader(p,/^Number of Units Outstanding:$/i,i=>i.x<220&&i.y>600&&i.y<670);
  if(!ptrLabel||!unitsLabel)throw Error(`Industrial Alliance rider: absent source PTR/units labels for ${name}.`);
  const ptrCells=p.items.filter(i=>near(i,ptrLabel,2)&&i.x>ptrLabel.x+ptrLabel.w-2&&i.x<300);
  const unitCells=p.items.filter(i=>near(i,unitsLabel,2)&&i.x>unitsLabel.x+unitsLabel.w-2&&i.x<300);
  if(ptrCells.length!==1||!missing(v(ptrCells[0]))||unitCells.length!==1||!missing(v(unitCells[0])))
   throw Error(`Industrial Alliance rider: expected explicit missing PTR/units for newly launched ${name}.`);
  const fm={name,startPage:p.page,endPage:p.page+3,tablePages:[q.page],documentType:'Fund Facts Rider',report_date:reportDate,
   secondaryCheck:{status:'matched',validated:0,mismatches:0}};
  funds.push(fm);byName.set(keyName,{fund:fm,quick:new Map(),expense:new Map(),standard:new Map(),fClass:new Map()});
  const c1=(cx(hc)+cx(hm))/2,c2=(cx(hm)+cx(hn))/2,
   e1=(cx(ho)+cx(hmer))/2,e2=(cx(hmer)+cx(hter))/2,e3=(cx(hter)+cx(hfer))/2,e4=(cx(hfer)+cx(hfee))/2;
  for(const [cls,label] of coverRows){
   const row=expenseRows.get(cls),cells=p.items.filter(i=>near(i,label)),erow=q.items.filter(i=>near(i,row));
   const qmer=one(cells.filter(i=>cx(i)>c1&&cx(i)<c2&&pct(v(i)))),
    nav=one(cells.filter(i=>cx(i)>c2&&Math.abs(cx(i)-cx(hn))<24&&/^(?:\$\d+(?:\.\d+)?|\d+(?:\.\d+)?|–|-|—)$/.test(v(i)))),
    m=one(erow.filter(i=>cx(i)>e1&&cx(i)<e2&&pct(v(i)))),
    t=one(erow.filter(i=>cx(i)>e2&&cx(i)<e3&&pct(v(i)))),
    f=one(erow.filter(i=>cx(i)>e3&&cx(i)<e4&&pct(v(i)))),
    fee=one(erow.filter(i=>cx(i)>e4&&cx(i)<q.width&&(/^(?:-|–|—)$/.test(v(i))||pct(v(i)))));
   const mer=UTIL.readMetric(v(m)),trading=UTIL.readMetric(v(t)),fer=UTIL.readMetric(v(f));
   if(!qmer||!nav||!m||!t||!f||!fee||mer===null||trading===null||fer===null||
     UTIL.readMetric(v(qmer))!==mer||Math.round((mer+trading)*100)!==Math.round(fer*100)||
     mer<0||mer>50)
    throw Error(`Industrial Alliance rider: financial cross-page MER/FER/NAV validation failed: ${name} / ${cls}.`);
   const id=UTIL.key(name,cls,reportDate);if(seen.has(id))throw Error(`Industrial Alliance rider: duplicate series identity ${name} / ${cls}`);
   seen.add(id);fm.secondaryCheck.validated++;
   byName.get(keyName).standard.set(cls,mer);
   const result={row_id:id,fund_name:name,class_name:cls,report_date:reportDate,year:2026,
    MER:mer,TER:null,PTR:null,metricStatus:{MER:'estimated'},
    evidence:{MER:evidence(q,m,'industrial-alliance-iag-rider-expenses-mer'),TER:null,PTR:null},
    source_page:q.page,ptr_scope:'not disclosed',document_type:'Fund Facts Rider',
    confidence:'rider-quick-facts-expenses-mer-fer-validated'};
   results.push(result);
  }
 }
 if(dates.size!==1||results.length!==31)throw Error(`Industrial Alliance rider: incomplete standard MER coverage ${results.length}/31.`);
 // Amendment table col schemas: exact PRINTED MERs, not management fees,
 // underlying fund fees, guarantee fees, or calculated Prestige reductions.
 const schemas=[
  {page:5,kind:'standard',cols:[[362.1,'Classic Series 75/75'],[398.1,'Series 75/100'],[434.1,'Ecoflex Series 100/100']]},
  {page:6,kind:'standard',cols:[[394.2,'Classic Series 75/75 Prestige 300'],[429.8,'Classic Series 75/75 Prestige 500'],[465.8,'Series 75/100 Prestige 300'],[501.8,'Series 75/100 Prestige 500']]},
  {page:8,kind:'f-class',cols:[[362.1,'Classic Series 75/75 F-Class'],[398.1,'Series 75/100 F-Class'],[434.1,'Ecoflex Series 100/100 F-Class']]},
  {page:9,kind:'f-class',cols:[[393.6,'Classic Series 75/75 F-Class Prestige 300'],[429.6,'Classic Series 75/75 F-Class Prestige 500'],[465.6,'Series 75/100 F-Class Prestige 300'],[501.6,'Series 75/100 F-Class Prestige 500']]}
 ];
 let standardChecks=0,fChecks=0;
 for(const schema of schemas){
  const p=pages.get(schema.page);if(!p)throw Error(`Industrial Alliance rider: missing amendment MER page ${schema.page}.`);
  const hdr=p.items.filter(i=>/Management Expense Ratio/i.test(v(i)));
  const estimate=p.items.some(i=>/MER is estimated since the fund is new or is newly available in the Series/i.test(v(i)));
  const intro=p.items.some(i=>/MER/i.test(v(i))&&/AS AT OCTOBER 26,?\s*2026/i.test(v(i)));
  if(!hdr.length||!estimate||!intro||
    (schema.kind==='f-class'&&!p.items.some(i=>/F-CLASS/i.test(v(i)))))
   throw Error(`Industrial Alliance rider: altered MER amendment schedule on page ${schema.page}.`);
  const labels=p.items.filter(i=>i.x>31&&i.x<39&&i.y>205&&i.y<650&&
    /\*/.test(v(i))&&/[A-Za-z]{4}/.test(v(i)));
  if(labels.length!==5)throw Error(`Industrial Alliance rider: expected five source fund rows on schedule page ${schema.page}, found ${labels.length}.`);
  const covered=new Set();
  for(const label of labels){
   const key=shortName(v(label)),entry=byName.get(key);
   if(!entry||covered.has(key))throw Error(`Industrial Alliance rider: unpaired or duplicate amendment fund row ${v(label)} on page ${schema.page}.`);
   covered.add(key);const cells=p.items.filter(i=>near(i,label));
   // All displayed slots must be present (a printed '-' means no series).
   for(const [x,cls] of schema.cols){
    const cell=one(cells.filter(i=>Math.abs(i.x-x)<9&&(number(v(i))||missing(v(i)))));
    if(!cell)throw Error(`Industrial Alliance rider: missing or shifted amendment MER cell on page ${schema.page} / ${v(label)} / ${cls}.`);
    if(missing(v(cell))){
     if(schema.kind==='standard'&&entry.standard.has(cls))
      throw Error(`Industrial Alliance rider: published MER missing from amendment cross-check ${entry.fund.name} / ${cls}.`);
     continue;
    }
    const mer=UTIL.readMetric(v(cell));
    if(mer===null||mer<0||mer>50)throw Error(`Industrial Alliance rider: invalid matrix MER on page ${schema.page} / ${entry.fund.name} / ${cls}.`);
    if(schema.kind==='standard'){
     if(!entry.standard.has(cls)||entry.standard.get(cls)!==mer)
      throw Error(`Industrial Alliance rider: MER differs between amendment and Fund Facts for ${entry.fund.name} / ${cls}.`);
     standardChecks++;
    }else{
     const id=UTIL.key(entry.fund.name,cls,'2026-10-26');
     if(seen.has(id))throw Error(`Industrial Alliance rider: duplicate F-Class series identity ${entry.fund.name} / ${cls}.`);
     seen.add(id);entry.fClass.set(cls,mer);entry.fund.secondaryCheck.validated++;
     if(!entry.fund.tablePages.includes(p.page))entry.fund.tablePages.push(p.page);
     results.push({row_id:id,fund_name:entry.fund.name,class_name:cls,report_date:'2026-10-26',year:2026,
      MER:mer,TER:null,PTR:null,metricStatus:{MER:'estimated'},
      evidence:{MER:evidence(p,cell,'industrial-alliance-iag-rider-f-class-mer'),TER:null,PTR:null},
      source_page:p.page,ptr_scope:'not disclosed',document_type:'Fund Facts Rider',
      confidence:'rider-explicit-f-class-mer-column-validated'});fChecks++;
    }
   }
  }
  if(covered.size!==5)throw Error(`Industrial Alliance rider: incomplete source fund rows on page ${schema.page}.`);
 }
 if(standardChecks!==31||fChecks!==31||results.length!==62||seen.size!==62)
  throw Error(`Industrial Alliance rider: incomplete/duplicate series coverage (standard ${standardChecks}/31, F-Class ${fChecks}/31).`);
 for(const fund of funds)fund.tablePages.sort((a,b)=>a-b);
 return {issuer:'Industrial Alliance Insurance and Financial Services Inc.',document_type:'Fund Facts Rider',
  report_date:'2026-10-26',year:2026,funds,results,warnings:[]};
}

registerFMC({
 key:'industrial_alliance',
 name:'Industrial Alliance Insurance and Financial Services Inc. — IA Clarington GIF',
 detect(index){if(iaRiderDocument(index)||iaBrochureDocument(index)||iaProfileDocument(index)||index.some(iaSrpCover))return true;return index.some(p=>{
  const a=p.items||[],v=i=>UTIL.clean(i.str);
  return a.some(i=>/^FUND FACTS$/i.test(v(i))&&i.y>745)&&
   a.some(i=>/^Industrial Alliance Insurance and Financial Services Inc\.\s*\/\s*IA Clarington GIF$/i.test(v(i))&&i.y>730)&&
   a.some(i=>/^IA CLARINGTON .+ GIF[¹²³⁴]?$/i.test(v(i))&&i.y>710&&i.x>200)&&
   a.some(i=>/^Information as at [A-Za-z]+ \d{1,2},? 20\d{2}$/i.test(v(i))&&i.y>700)&&
   a.some(i=>/^QUICK FACTS$/i.test(v(i))&&i.y>680)&&
   a.some(i=>/^Guarantee Option$/i.test(v(i))&&i.x>300&&i.y>620);
 });},
 extract(index){
  if(iaRiderDocument(index))return iaRiderExtract(index);
  if(iaBrochureDocument(index))return iaBrochureExtract(index);
  if(iaProfileDocument(index))return iaProfileExtract(index);
  if(index.some(iaSrpCover))return iaSrpExtract(index);
  if(index.some(iaProfileCover))throw Error('Industrial Alliance: profile PDF is missing a matching insurer Legal Notices page or contains mixed templates.');
  const clean=UTIL.clean, warnings=[],funds=[],results=[],seen=new Set();
  const months={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
  const value=i=>clean(i?.str),cx=i=>i.x+(i.w||0)/2;
  const sameY=(a,b)=>Math.abs(a.y-b.y)<2.2;
  const numeric=s=>/^\d+(?:\.\d+)?%$/.test(s);
  const metric=i=>i&&numeric(value(i))?UTIL.readMetric(value(i)):null;
  const option=s=>{const m=s.match(/^Guarantee\s+([ABC])[¹²³⁴]?$/i);return m?`Guarantee ${m[1].toUpperCase()}`:null;};
  const evidence=(p,i,kind,scope)=>i?{page:p.page,box:UTIL.box(i),sourceText:value(i),source:value(i),isMissing:metric(i)===null,kind,scope}:null;
  const one=(arr)=>arr.length===1?arr[0]:null;
  const cover=p=>{
   const a=p.items||[];
   return a.some(i=>/^FUND FACTS$/i.test(value(i))&&i.y>745)&&
    a.some(i=>/^Industrial Alliance Insurance and Financial Services Inc\.\s*\/\s*IA Clarington GIF$/i.test(value(i))&&i.y>730)&&
    a.some(i=>/^QUICK FACTS$/i.test(value(i))&&i.y>680)&&
    a.some(i=>/^IA CLARINGTON .+ GIF[¹²³⁴]?$/i.test(value(i))&&i.y>710&&i.x>200);
  };
  const columnValue=(p,label,xlow,xhigh)=>one((p.items||[]).filter(i=>sameY(i,label)&&cx(i)>xlow&&cx(i)<xhigh&&numeric(value(i))));
  const title=p=>{
   const hits=(p.items||[]).filter(i=>/^IA CLARINGTON .+ GIF[¹²³⁴]?$/i.test(value(i))&&i.y>710&&i.x>200);
   return hits.length===1?value(hits[0]).replace(/[¹²³⁴]$/,''):null;
  };
  const date=p=>{
   const hits=(p.items||[]).filter(i=>/^Information as at [A-Za-z]+ \d{1,2},? 20\d{2}$/i.test(value(i))&&i.y>690);
   if(hits.length!==1)return null;
   const m=value(hits[0]).match(/^Information as at ([A-Za-z]+) (\d{1,2}),? (20\d{2})$/i);
   return m&&months[m[1].toLowerCase()]?`${m[3]}-${months[m[1].toLowerCase()]}-${m[2].padStart(2,'0')}`:null;
  };
  const firstTable=p=>{
   const a=p.items||[],o=one(a.filter(i=>/^Guarantee Option$/i.test(value(i))&&i.x>300&&i.y>620)),
    m=one(a.filter(i=>/^MER$/i.test(value(i))&&i.x>400&&i.y>620)),
    nav=one(a.filter(i=>/^Net Asset Value per Unit$/i.test(value(i))&&i.x>470&&i.y>620));
   if(!o||!m||!nav||!(cx(o)<cx(m)&&cx(m)<cx(nav))||Math.abs(o.y-m.y)>3||Math.abs(m.y-nav.y)>3)return null;
   const labels=a.filter(i=>option(value(i))&&i.x>300&&i.x<m.x&&i.y<o.y-4&&i.y>o.y-65)
    .sort((x,y)=>y.y-x.y);
   const rows=new Map();
   for(const label of labels){
    const id=option(value(label));
    if(rows.has(id))return null;
    const mer=columnValue(p,label,(cx(o)+cx(m))/2,(cx(m)+cx(nav))/2);
    rows.set(id,{label,mer});
   }
   return rows.size?rows:null;
  };
  const expenseTable=p=>{
   const a=p.items||[],text=clean((p.text||'')+' '+a.map(value).join(' '));
   if(!/fund expense ratio\s*\(FER\).*?trading expense ratio\s*\(TER\)/i.test(text)||
      !a.some(i=>/^ONGOING FUND EXPENSES$/i.test(value(i))))return null;
   const o=one(a.filter(i=>/^Guarantee Option$/i.test(value(i))&&i.x<130&&i.y>370&&i.y<500)),
    m=one(a.filter(i=>/^MER\*?$/i.test(value(i))&&i.x>250&&i.x<380&&i.y>370&&i.y<500)),
    t=one(a.filter(i=>/^TER$/i.test(value(i))&&i.x>380&&i.x<475&&i.y>370&&i.y<500)),
    f=one(a.filter(i=>/^FER$/i.test(value(i))&&i.x>475&&i.y>370&&i.y<500)),
    tradingDescription=a.some(i=>/fund's trading costs/i.test(value(i))&&i.y>390&&i.y<480);
   if(!o||!m||!t||!f||!tradingDescription||!(cx(o)<cx(m)&&cx(m)<cx(t)&&cx(t)<cx(f))||
      Math.abs(m.y-t.y)>3||Math.abs(t.y-f.y)>3||o.y>m.y||m.y-o.y>30)return null;
   const labels=a.filter(i=>option(value(i))&&i.x<160&&i.y<o.y-5&&i.y>o.y-75).sort((x,y)=>y.y-x.y);
   const rows=new Map();
   for(const label of labels){
    const id=option(value(label));if(rows.has(id))return null;
    rows.set(id,{label,mer:columnValue(p,label,(cx(o)+cx(m))/2,(cx(m)+cx(t))/2),
     trading:columnValue(p,label,(cx(m)+cx(t))/2,(cx(t)+cx(f))/2),
     fer:columnValue(p,label,(cx(t)+cx(f))/2,Math.min(p.width||612,cx(f)+55))});
   }
   return rows.size?rows:null;
  };
  const ptr=p=>{
   const a=p.items||[],labels=a.filter(i=>/^Portfolio Turnover Rate:$/i.test(value(i))&&i.x<180&&i.y>580);
   if(labels.length!==1)return {value:null,evidence:null,reason:'ambiguous or missing Portfolio Turnover Rate label'};
   const cells=a.filter(i=>sameY(i,labels[0])&&i.x>labels[0].x+labels[0].w-0.5&&i.x<260&&numeric(value(i)));
   if(cells.length!==1)return {value:null,evidence:null,reason:'ambiguous or missing Portfolio Turnover Rate cell'};
   return {value:metric(cells[0]),evidence:evidence(p,cells[0],'industrial-alliance-quick-facts-ptr','fund-level')};
  };
  const covers=index.filter(cover).sort((a,b)=>a.page-b.page);
  if(!covers.length)throw Error('Industrial Alliance: no validated IA Clarington Fund Facts cover pages.');
  for(let z=0;z<covers.length;z++){
   const p=covers[z],name=title(p),reportDate=date(p),end=z+1<covers.length?covers[z+1].page-1:index.at(-1).page;
   if(!name||!reportDate){warnings.push(`PDF page ${p.page}: ambiguous fund heading or reporting date`);continue;}
   const fund={name,startPage:p.page,endPage:end,tablePages:[],documentType:'Fund Facts',report_date:reportDate};
   funds.push(fund);
   const coverRows=firstTable(p),expenses=index.filter(q=>q.page>p.page&&q.page<=end).filter(q=>{
    const a=q.items||[];
    return a.some(i=>/^HOW MUCH DOES IT COST\?$/i.test(value(i)))&&
     a.some(i=>/^ONGOING FUND EXPENSES$/i.test(value(i)));
   });
   if(!coverRows||expenses.length!==1){warnings.push(`${name}: no unique Quick Facts / Ongoing Fund Expenses table`);continue;}
   const q=expenses[0],secondName=title(q),expenseRows=expenseTable(q);
   // Cost-page title is printed without the cover-page footnote superscript.
   if(secondName!==name||!expenseRows){warnings.push(`${name}: expense-page title or MER/Trading TER/FER structure mismatch`);continue;}
   fund.endPage=q.page;fund.tablePages=[q.page];const turnover=ptr(p);
   if(turnover.reason)warnings.push(`${name}: ${turnover.reason}`);
   fund.secondaryCheck={status:'matched',validated:0,mismatches:0};
   if(coverRows.size!==expenseRows.size||[...coverRows.keys()].some(k=>!expenseRows.has(k))){
    fund.secondaryCheck.status='class-mismatch';
    warnings.push(`${name}: guarantee options differ across Quick Facts and Ongoing Fund Expenses`);
   }
   if(/\btotal expense ratio\b/i.test(clean(q.text)))warnings.push(`${name}: separately disclosed Total Expense Ratio requires new source-column validation; left blank.`);
   for(const [className,rec] of expenseRows){
    const first=coverRows.get(className),id=UTIL.key(name,className,reportDate);
    if(seen.has(id)){warnings.push(`${name} / ${className}: duplicate option ignored`);continue;}seen.add(id);
    // Verify corresponding class, exact cover MER, Ongoing MER, and FER=MER+Trading TER.
    const mer=metric(rec.mer),trading=metric(rec.trading),fer=metric(rec.fer);
    const verified=!!first&&mer!==null&&metric(first.mer)===mer&&trading!==null&&fer!==null&&
     Math.round((mer+trading)*100)===Math.round(fer*100);
    if(!verified){fund.secondaryCheck.mismatches++;warnings.push(`${name} / ${className}: MER, Quick Facts class, or FER reconciliation failed`);}
    else fund.secondaryCheck.validated++;
    results.push({row_id:id,fund_name:name,class_name:className,report_date:reportDate,year:Number(reportDate.slice(0,4)),
     MER:verified?mer:null,TER:null,PTR:turnover.value,metricStatus:{MER:'unverified'},
     evidence:{MER:verified?evidence(q,rec.mer,'industrial-alliance-ongoing-expenses-mer','guarantee-option'):null,
      TER:null,PTR:turnover.evidence},source_page:q.page,ptr_scope:'fund-level',document_type:'Fund Facts',
     confidence:verified?'cross-page-mer-fer-validated':'unverified-class-or-mer'});
   }
   if(fund.secondaryCheck.mismatches)fund.secondaryCheck.status='mismatch';
  }
  if(!results.length)throw Error('Industrial Alliance: no valid published Guarantee Option rows.');
  return {issuer:'Industrial Alliance Insurance and Financial Services Inc.',document_type:'Fund Facts',
   report_date:results.map(r=>r.report_date).sort().at(-1),year:Number(results[0].report_date.slice(0,4)),funds,results,warnings};
 }
});
