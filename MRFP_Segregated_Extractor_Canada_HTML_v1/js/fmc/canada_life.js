/* Canada Life Fund Facts adapter: layout-classified Segregated Funds Policy,
   Freedom Funds / Marketwatch, Generations, FAA/FIF and Investor Series Contract. The policy matrix uses vertical
   series × horizontal guarantee columns; the simpler layouts use validated
   guarantee-option/level rows. Page 1 is the primary MER/PTR evidence source;
   page 2 independently cross-checks MER. Printed TER means Trading Expense Ratio
   and FER means Fund Expense Ratio; neither may populate Total TER. */
registerFMC({
 key:'canada_life',
 name:'The Canada Life Assurance Company — Segregated Funds Fund Facts',
 detect(index){
  return index.some(page=>{
   const text=UTIL.clean(page.text);
   return /The Canada Life Assurance Company/i.test(text)&&
    /FUND FACTS/i.test(text)&&
    (/Canada Life Segregated Funds Policy/i.test(text)||
     /Canada Life Freedom Funds and Marketwatch policies originally with London Life/i.test(text)||
     /Canada Life Generations(?:\s*(?:TM|™|®)|\b)/i.test(text)||
     /Canada Life Investor Series Contract/i.test(text)||
     /Flexible Accumulation Annuity and Flexible Income Fund investments originally with Great-West Life/i.test(text))&&
    /Quick facts/i.test(text)&&
    /Portfolio turnover rate/i.test(text);
  });
 },
 extract(index){
  const warnings=[],funds=[],results=[];
  const clean=UTIL.clean;
  const textOf=item=>clean(item?.str);
  const cx=item=>item.x+(item.w||0)/2;
  const numericOrDash=value=>{
   const raw=clean(value).replace(/[†‡*]+$/,'');
   return UTIL.isNumber(raw)||/^(?:[-–—−]|n\/a|na|nil|not available)$/i.test(raw)?raw:null;
  };
  const monthMap={january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',july:'07',august:'08',september:'09',october:'10',november:'11',december:'12'};
  const parseDate=page=>{
   const match=clean(page.text).match(/All information as at\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(20\d{2})/i);
   if(!match)return null;
   return `${match[3]}-${monthMap[match[1].toLowerCase()]}-${String(Number(match[2])).padStart(2,'0')}`;
  };
  const isCover=page=>{
   const text=clean(page.text);
   return /The Canada Life Assurance Company/i.test(text)&&
    /FUND FACTS/i.test(text)&&/Canada Life Segregated Funds Policy/i.test(text)&&
    /Quick facts/i.test(text)&&/Portfolio turnover rate/i.test(text)&&!!parseDate(page);
  };
  // This is a different Canada Life PRODUCT layout, not a different issuer.
  // Keep an explicit family guard so unrelated London Life or marketing pages
  // cannot be misclassified simply because they mention Canada Life.
  const isFreedomCover=page=>{
   const text=clean(page.text);
   return /The Canada Life Assurance Company/i.test(text)&&
    /FUND FACTS/i.test(text)&&
    /Canada Life Freedom Funds and Marketwatch policies originally with London Life/i.test(text)&&
    /Quick facts/i.test(text)&&/Portfolio turnover rate/i.test(text)&&!!parseDate(page);
  };
  const isGenerationsCover=page=>{
   const text=clean(page.text);
   return /The Canada Life Assurance Company/i.test(text)&&
    /FUND FACTS/i.test(text)&&/Canada Life Generations(?:\s*(?:TM|™|®)|\b)/i.test(text)&&
    /Quick facts/i.test(text)&&/Portfolio turnover rate/i.test(text)&&!!parseDate(page);
  };
  const isFAAFIFCover=page=>{
   const text=clean(page.text);
   return /The Canada Life Assurance Company/i.test(text)&&
    /FUND FACTS/i.test(text)&&
    /Flexible Accumulation Annuity and Flexible Income Fund investments originally with Great-West Life/i.test(text)&&
    /Quick facts/i.test(text)&&/Portfolio turnover rate/i.test(text)&&!!parseDate(page);
  };
  // Investor Series Contract is another Canada Life Fund Facts product, with
  // guarantee-policy rows and an *additional* enhanced-guarantee-benefit fee.
  // Keep its route isolated from the other four previously supported families.
  const isInvestorCover=page=>{
   const text=clean(page.text);
   return /The Canada Life Assurance Company/i.test(text)&&
    /FUND FACTS/i.test(text)&&/Canada Life Investor Series Contract/i.test(text)&&
    /Quick facts/i.test(text)&&/Portfolio turnover rate/i.test(text)&&
    /Guarantee policy/i.test(text)&&!!parseDate(page);
  };
  // Classify a known issuer's table layout before parsing any financial cells.
  // A supported issuer name alone is never enough to select a layout.
  const coverLayout=page=>isCover(page)?'policy-matrix':
   isFreedomCover(page)?'freedom':isGenerationsCover(page)?'generations':
   isFAAFIFCover(page)?'faa-fif':isInvestorCover(page)?'investor-series':null;
  const fundTitle=page=>{
   // Some Canada Life PDFs place a registered-trademark mark in its own
   // text item, slightly above the fund name. It is not a second fund title.
   const items=page.items||[];
   const isMark=item=>/^[®™©℠]+$/.test(textOf(item));
   // Booklet cover pages can contain tiny decorative sidebar text close to
   // the real heading. Require title-sized PDF text, not just title position.
   // This also keeps the existing Fidelity trademark-glyph handling intact.
   const candidates=items.filter(item=>item.x<200&&item.y>710&&item.y<745&&
    (item.h||0)>=10&&textOf(item)&&!isMark(item)&&
    !/(?:FUND FACTS|Canada Life|Assurance Company|All information)/i.test(textOf(item)))
    .sort((a,b)=>b.y-a.y||a.x-b.x);
   if(candidates.length!==1)return null;
   const title=candidates[0],right=title.x+(title.w||0);
   const marks=items.filter(item=>isMark(item)&&item.x>=right-2&&item.x<=right+20&&Math.abs(item.y-title.y)<12);
   // Preserve the source trademark, but never infer one if it is absent or ambiguous.
   return textOf(title)+(marks.length===1?textOf(marks[0]):'');
  };
  const parseSeriesName=raw=>{
   const text=clean(raw).replace(/[¹²³]/g,'').replace(/\s+/g,' ');
   let head=text.split(':')[0].trim();
   if(!/\bseries\b/i.test(head)){
    const match=text.match(/^(.+?\bseries(?:\s+\d+)?)(?:\s|$)/i);
    if(!match)return null;
    head=match[1].trim();
   }
   if(!head||head.length>70)return null;
   return head.split(/\s+/).map(word=>word.charAt(0).toUpperCase()+word.slice(1).toLowerCase()).join(' ');
  };
  const isEstimateNote=page=>/if there are zero units outstanding,\s*the MER shown is an estimate/i.test(clean(page.text));
  const findNoteItem=page=>(page.items||[]).find(item=>/if there are zero units outstanding/i.test(textOf(item))&&/MER shown is an estimate/i.test(textOf(item)))||null;
  const parsePTR=page=>{
   const labels=(page.items||[]).filter(item=>/^Portfolio turnover rate:?$/i.test(textOf(item)));
   if(labels.length!==1)return {value:null,evidence:null,warning:labels.length?'ambiguous Portfolio Turnover Rate label':'Portfolio Turnover Rate label not found'};
   const label=labels[0];
   const cells=(page.items||[]).filter(item=>Math.abs(item.y-label.y)<2.5&&item.x>=label.x+label.w-2&&numericOrDash(item.str)!==null);
   if(cells.length!==1)return {value:null,evidence:null,warning:cells.length?'ambiguous Portfolio Turnover Rate value':'Portfolio Turnover Rate value not found'};
   const cell=cells[0],value=UTIL.readMetric(numericOrDash(cell.str));
   return {value,evidence:{page:page.page,box:UTIL.box(cell),sourceText:textOf(cell),source:textOf(cell),isMissing:value===null,
    kind:'canada-life-fund-facts-portfolio-turnover-rate',scope:'fund-level'}};
  };
  const lineGroups=(items,maxX,minY,maxY)=>{
   const lines=[];
   for(const item of (items||[]).filter(i=>i.x<maxX&&i.y<=maxY&&i.y>=minY&&textOf(i)).sort((a,b)=>b.y-a.y||a.x-b.x)){
    let line=lines.find(g=>Math.abs(g.y-item.y)<2.2);
    if(!line){line={y:item.y,items:[]};lines.push(line);}
    line.items.push(item);
   }
   for(const line of lines){line.items.sort((a,b)=>a.x-b.x);line.text=line.items.map(textOf).join(' ').replace(/\s+/g,' ').trim();}
   return lines.sort((a,b)=>b.y-a.y);
  };
  const findSeriesBlocks=(page,policyY)=>{
   const lines=lineGroups(page.items,118,policyY-145,policyY-7);
   const blocks=[];
   for(const line of lines){
    let block=blocks[blocks.length-1];
    if(!block||block.topY-line.y>10.5){block={topY:line.y,bottomY:line.y,lines:[]};blocks.push(block);}
    block.bottomY=Math.min(block.bottomY,line.y);block.lines.push(line);
   }
   return blocks.map(block=>{
    const raw=block.lines.map(line=>line.text).join(' ').replace(/\s+/g,' ').trim();
    return {...block,raw,seriesName:parseSeriesName(raw)};
   }).filter(block=>block.seriesName);
  };
  // Primary MER source: the Quick Facts matrix on page 1. Each guarantee-policy
  // heading spans a horizontal MER/NAV/UOS group; MER is aligned by its own header,
  // not by the centre of the wider guarantee group.
  const findCoverMERTable=page=>{
   const text=clean(page.text),items=page.items||[];
   if(!/guarantee policy/i.test(text)||!/quick facts/i.test(text)||!/portfolio turnover rate/i.test(text))return null;
   const merHeaders=items.filter(i=>/^MER\s*\(%\)$/i.test(textOf(i))).sort((a,b)=>cx(a)-cx(b));
   const uosHeaders=items.filter(i=>/^UOS$/i.test(textOf(i))&&merHeaders.length&&Math.abs(i.y-merHeaders[0].y)<2.5).sort((a,b)=>cx(a)-cx(b));
   if(!merHeaders.length||uosHeaders.length!==merHeaders.length)return null;
   const headerY=merHeaders.reduce((n,i)=>n+i.y,0)/merHeaders.length;
   if(merHeaders.some(i=>Math.abs(i.y-headerY)>2.5))return null;
   const policyItems=items.filter(i=>/^\d{2,3}\s*\/\s*\d{2,3}$/.test(textOf(i))&&i.y>headerY+4&&i.y<headerY+28)
    .sort((a,b)=>cx(a)-cx(b));
   if(policyItems.length!==merHeaders.length)return null;
   const policyLevels=policyItems.map(item=>({level:textOf(item).replace(/\s+/g,''),item,center:cx(item)}));
   if(new Set(policyLevels.map(p=>p.level)).size!==policyLevels.length)return null;
   const policyY=policyLevels.reduce((n,p)=>n+p.item.y,0)/policyLevels.length;
   const lines=lineGroups(items,210,policyY-115,headerY-5);
   const parsedRows=[],seen=new Set();
   for(const line of lines){
    const seriesName=parseSeriesName(line.text);
    if(!seriesName)continue;
    if(seen.has(seriesName)){parsedRows.push({seriesName,warning:'duplicate series label'});continue;}
    seen.add(seriesName);
    const cells=merHeaders.map(header=>{
     const matches=items.filter(item=>Math.abs(item.y-line.y)<2.5&&numericOrDash(item.str)!==null&&Math.abs(cx(item)-cx(header))<20);
     return matches.length===1?matches[0]:null;
    });
    if(cells.some(cell=>!cell))parsedRows.push({seriesName,warning:'MER cells could not be aligned to every guarantee-policy heading'});
    else parsedRows.push({seriesName,cells,line});
   }
   if(!parsedRows.length)return null;
   return {page,policyLevels,policyY,rows:parsedRows,merHeaders,uosHeaders,headerY,kind:'quick-facts-primary'};
  };
  // Secondary-only source: the Ongoing Expenses matrix on page 2. It may confirm
  // page-1 MER values, but it never supplies the production value or evidence cell.
  const findOngoingExpensesMERTable=pages=>{
   for(const page of pages){
    const text=clean(page.text),items=page.items||[];
    if(!/2\.\s*Ongoing expenses/i.test(text)||
       !/management expense ratio\s*\(MER\)/i.test(text)||
       !/trading expense ratio\s*\(TER\)/i.test(text)||
       !/fund expense ratio\s*\(FER\)/i.test(text))continue;
    const merHeaders=items.filter(i=>/^MER\s*\(%\)$/i.test(textOf(i)));
    const tradingHeaders=items.filter(i=>/^TER\s*\(%\)$/i.test(textOf(i)));
    const ferHeaders=items.filter(i=>/^FER\s*\(%\)$/i.test(textOf(i)));
    if(merHeaders.length!==1||tradingHeaders.length!==1||ferHeaders.length!==1)continue;
    const merHeader=merHeaders[0],tradingHeader=tradingHeaders[0],ferHeader=ferHeaders[0];
    const policyItems=items.filter(i=>/^\d{2,3}\s*\/\s*\d{2,3}$/.test(textOf(i))&&
      i.y<merHeader.y&&i.y>merHeader.y-38&&Math.abs(i.y-merHeader.y)>8&&cx(i)<cx(tradingHeader)-20)
      .sort((a,b)=>cx(a)-cx(b));
    const policyLevels=[];
    for(const item of policyItems){
     const level=textOf(item).replace(/\s+/g,'');
     if(!policyLevels.some(p=>p.level===level))policyLevels.push({level,item,center:cx(item)});
    }
    if(!policyLevels.length||policyLevels.length!==policyItems.length)continue;
    const policyY=policyLevels.reduce((sum,p)=>sum+p.item.y,0)/policyLevels.length;
    const blocks=findSeriesBlocks(page,policyY);
    if(!blocks.length)continue;
    const parsedRows=[],seen=new Set();
    for(const block of blocks){
     if(seen.has(block.seriesName)){parsedRows.push({seriesName:block.seriesName,warning:'duplicate series label'});continue;}
     seen.add(block.seriesName);
     const candidateYs=[];
     for(const item of items){
      if(numericOrDash(item.str)===null||item.x<Math.min(...policyLevels.map(p=>p.center))-25||item.x>Math.max(...policyLevels.map(p=>p.center))+25)continue;
      if(item.y>=block.bottomY-2.2&&item.y<=block.topY+2.2&&!candidateYs.some(y=>Math.abs(y-item.y)<2.0))candidateYs.push(item.y);
     }
     const complete=[];
     for(const y of candidateYs){
      const cells=policyLevels.map(policy=>{
       const matches=items.filter(item=>Math.abs(item.y-y)<2.0&&numericOrDash(item.str)!==null&&Math.abs(cx(item)-policy.center)<25);
       return matches.length===1?matches[0]:null;
      });
      if(cells.every(Boolean))complete.push({y,cells});
     }
     if(complete.length!==1){parsedRows.push({seriesName:block.seriesName,warning:complete.length?'ambiguous secondary MER row':'secondary MER cells could not be aligned'});continue;}
     parsedRows.push({seriesName:block.seriesName,cells:complete[0].cells,block});
    }
    return {page,policyLevels,policyY,rows:parsedRows,merHeader,tradingHeader,ferHeader};
   }
   return null;
  };
  const crossCheckPage2=(primary,secondary,fundName)=>{
   if(!secondary)return {status:'unavailable',page:null,matched:0,mismatches:0};
   const secondaryRows=new Map(secondary.rows.filter(r=>r.cells).map(r=>[r.seriesName,r]));
   const secondaryLevels=new Map(secondary.policyLevels.map((p,i)=>[p.level,i]));
   let matched=0,mismatches=0;
   for(const row of primary.rows.filter(r=>r.cells)){
    const other=secondaryRows.get(row.seriesName);if(!other)continue;
    for(let col=0;col<primary.policyLevels.length;col++){
     const level=primary.policyLevels[col].level,otherCol=secondaryLevels.get(level);
     if(otherCol===undefined||!other.cells[otherCol])continue;
     const a=UTIL.readMetric(numericOrDash(row.cells[col].str));
     const b=UTIL.readMetric(numericOrDash(other.cells[otherCol].str));
     matched++;
     if(a!==b){mismatches++;warnings.push(`${fundName}: Page 2 secondary MER cross-check differs for ${row.seriesName} ${level}; Page 1 remains the primary source.`);}
    }
   }
   return {status:mismatches?'mismatch':matched?'matched':'unavailable',page:secondary.page.page,matched,mismatches};
  };
  const findUOSRows=(cover,seriesNames,guaranteeCount)=>{
   const items=cover.items||[];
   const headers=items.filter(i=>/^UOS$/i.test(textOf(i))&&i.y>635&&i.y<675).sort((a,b)=>cx(a)-cx(b));
   if(headers.length!==guaranteeCount)return {rows:new Map(),warning:`expected ${guaranteeCount} UOS columns but found ${headers.length}`};
   const labels=items.filter(i=>i.x<210&&i.y>590&&i.y<650&&/\bseries\b/i.test(textOf(i)));
   const rows=new Map();let warning=null;
   for(const seriesName of seriesNames){
    const matching=labels.filter(item=>parseSeriesName(textOf(item))===seriesName);
    if(matching.length!==1){warning=`${seriesName}: expected one matching Quick Facts series row, found ${matching.length}`;continue;}
    const label=matching[0],sameLine=items.filter(item=>Math.abs(item.y-label.y)<2.5&&numericOrDash(item.str)!==null);
    const values=headers.map(header=>{
     const matches=sameLine.filter(item=>Math.abs(cx(item)-cx(header))<19);
     if(matches.length!==1)return null;
     const raw=clean(matches[0].str).replace(/,/g,'');
     return /^\d+$/.test(raw)?{value:Number(raw),item:matches[0]}:null;
    });
    if(values.some(value=>!value)){warning=`${seriesName}: UOS values could not be aligned to every guarantee-policy column`;continue;}
    rows.set(seriesName,values);
   }
   return {rows,warning};
  };

  // Single MER/NAV/UOS-column layouts share a geometry validator but retain
  // issuer-family-specific row labels. No fund names or row counts are hardcoded.
  const simpleHeader=layout=>layout==='generations'?/^Guarantee level$/i:/^Guarantee option$/i;
  const isSimpleOptionLabel=(value,layout)=>layout==='generations'?
   /^Generations(?:\s+(?:[IVX]+|[a-z][a-z0-9 -]{1,32}))?$/i.test(clean(value)):
   layout==='faa-fif'?
   /^All guarantee options\s*[-–—]\s*(?:Back-end load|No-load) units$/i.test(clean(value)):
   /^(?:all options|(?:75|100)\s*\/\s*(?:75|100))$/i.test(clean(value));
  const oneHeader=(items,pattern)=>{
   const hits=items.filter(i=>pattern.test(textOf(i)));
   return hits.length===1?hits[0]:null;
  };
  const alignedCell=(items,rowY,header,limit)=>{
   const hits=items.filter(i=>Math.abs(i.y-rowY)<2.6&&numericOrDash(i.str)!==null&&Math.abs(cx(i)-cx(header))<limit);
   return hits.length===1?hits[0]:null;
  };
  const findSimpleQuickMERTable=(page,layout)=>{
   const items=page.items||[];
   const optionHeader=oneHeader(items,simpleHeader(layout)),
    merHeader=oneHeader(items,/^MER\s*\(%\)$/i),
    navHeader=oneHeader(items,/^NAV\s*\(\$\)$/i),
    uosHeader=oneHeader(items,/^UOS$/i);
   if(!optionHeader||!merHeader||!navHeader||!uosHeader||
    !(cx(optionHeader)<cx(merHeader)&&cx(merHeader)<cx(navHeader)&&cx(navHeader)<cx(uosHeader))||
    [merHeader,navHeader,uosHeader].some(h=>Math.abs(h.y-optionHeader.y)>3))return null;
   const labels=items.filter(i=>i.x>=optionHeader.x-4&&i.x<merHeader.x-35&&
    i.y<optionHeader.y-4&&i.y>optionHeader.y-92&&isSimpleOptionLabel(i.str,layout));
   if(!labels.length)return null;
   const rows=[],seen=new Set();
   for(const label of labels.sort((a,b)=>b.y-a.y)){
    const name=textOf(label).replace(/\s*\/\s*/g,'/');
    if(seen.has(name)){rows.push({className:name,warning:'duplicate guarantee-option label'});continue;}
    seen.add(name);
    const merCell=alignedCell(items,label.y,merHeader,20),
     navCell=alignedCell(items,label.y,navHeader,20),
     uosCell=alignedCell(items,label.y,uosHeader,22);
    if(!merCell||!navCell||!uosCell){rows.push({className:name,warning:'MER/NAV/UOS cells could not be aligned to the same guarantee-option row'});continue;}
    // The UOS column provides an independent geometry cross-check. It is NOT
    // an estimate indicator unless a relevant PDF footnote expressly says so.
    if(!/^\d{1,3}(?:,\d{3})*$/.test(textOf(uosCell))){rows.push({className:name,warning:'Units Outstanding cell is not an unambiguous integer'});continue;}
    rows.push({className:name,label,merCell,navCell,uosCell});
   }
   return {page,rows,optionHeader,merHeader,navHeader,uosHeader};
  };
  const findSimpleOngoingMERTable=(pages,layout)=>{
   for(const page of pages){
    const text=clean(page.text),items=page.items||[];
    if(!/2\.\s*Ongoing expenses/i.test(text)||
      !/trading expense ratio\s*\(TER\)/i.test(text)||
      !/fund expense ratio\s*\(FER\)/i.test(text))continue;
    const merHeader=oneHeader(items,/^MER\s*\(%\)$/i),
     tradingHeader=oneHeader(items,/^TER\s*\(%\)$/i),
     ferHeader=oneHeader(items,/^FER\s*\(%\)$/i);
    const optionHeaders=items.filter(i=>simpleHeader(layout).test(textOf(i))&&merHeader&&Math.abs(i.y-merHeader.y)<3);
    const optionHeader=optionHeaders.length===1?optionHeaders[0]:null;
    if(!optionHeader||!merHeader||!tradingHeader||!ferHeader||
      !(cx(optionHeader)<cx(merHeader)&&cx(merHeader)<cx(tradingHeader)&&cx(tradingHeader)<cx(ferHeader))||
      [merHeader,tradingHeader,ferHeader].some(h=>Math.abs(h.y-optionHeader.y)>3))continue;
    const labels=items.filter(i=>i.x>=optionHeader.x-4&&i.x<merHeader.x-35&&
      i.y<optionHeader.y-4&&i.y>optionHeader.y-92&&isSimpleOptionLabel(i.str,layout));
    if(!labels.length)continue;
    const rows=new Map();
    for(const label of labels){
     const name=textOf(label).replace(/\s*\/\s*/g,'/');
     const cell=alignedCell(items,label.y,merHeader,22);
     if(rows.has(name)||!cell){rows.set(name,null);continue;}
     rows.set(name,{cell,label});
    }
    return {page,rows,merHeader,tradingHeader,ferHeader};
   }
   return null;
  };
  // Canada Life Investor Series Contract: page-1 Quick Facts has MER/NAV/UOS
  // columns; page-2 Ongoing Expenses has MER and a *separate* Enhanced
  // Guarantee Benefit Fee. That fee must never become MER or Total TER.
  const investorPolicyLabel=value=>/^\d{2,3}% maturity and \d{2,3}% (?:maximum )?death benefit guarantee$/i.test(clean(value));
  const investorValidMoney=value=>/^\d+(?:\.\d{1,2})?$/.test(clean(value));
  const investorValidUOS=value=>/^\d{1,3}(?:,\d{3})*$/.test(clean(value));
  const investorHeaders=(page,secondary)=>{
   const items=page.items||[];
   const option=oneHeader(items,/^Guarantee policy$/i);
   const mer=oneHeader(items,secondary?/^MER \(Annual rate$/i:/^MER\s*\(\%\)$/i);
   if(!option||!mer||!(cx(option)<cx(mer)))return null;
   if(secondary){
    const fee=oneHeader(items,/^Enhanced$/i),feeLine=oneHeader(items,/^Benefit Fee$/i),
     merLine=oneHeader(items,/^fund[’']s value\)$/i);
    if(!fee||!feeLine||!merLine||!(cx(mer)<cx(fee))||
     Math.abs(fee.y-mer.y)>3||Math.abs(option.y-feeLine.y)>10||
     Math.abs(merLine.y-feeLine.y)>3)return null;
    return {option,mer,fee};
   }
   const nav=oneHeader(items,/^NAV\s*\(\$\)$/i),uos=oneHeader(items,/^UOS$/i);
   if(!nav||!uos||!(cx(mer)<cx(nav)&&cx(nav)<cx(uos))||
    [mer,nav,uos].some(h=>Math.abs(h.y-option.y)>3))return null;
   return {option,mer,nav,uos};
  };
  const investorRows=(page,headers,secondary)=>{
   if(!headers)return null;
   const items=page.items||[];
   const labels=items.filter(i=>i.x>=headers.option.x-5&&i.x<headers.mer.x-35&&
    i.y<headers.option.y-5&&i.y>headers.option.y-70&&investorPolicyLabel(i.str))
    .sort((a,b)=>b.y-a.y);
   if(!labels.length)return null;
   const rows=new Map();
   for(const label of labels){
    const className=textOf(label);
    if(rows.has(className)){rows.set(className,{warning:'duplicate guarantee-policy label'});continue;}
    const mer=alignedCell(items,label.y,headers.mer,22);
    const extra=secondary?(()=>{
     const matches=items.filter(i=>Math.abs(i.y-label.y)<2.6&&Math.abs(cx(i)-cx(headers.fee))<22&&
      (investorValidMoney(i.str)||/^--$/.test(textOf(i))));
     return matches.length===1?matches[0]:null;
    })():null;
    const nav=secondary?null:alignedCell(items,label.y,headers.nav,22);
    const uos=secondary?null:alignedCell(items,label.y,headers.uos,22);
    const feeText=textOf(extra);
    if(!mer||!investorValidMoney(mer.str)||
      (secondary&&(!extra||!(investorValidMoney(feeText)||/^--$/.test(feeText))))||
      (!secondary&&(!nav||!uos||!investorValidMoney(nav.str)||!investorValidUOS(uos.str)))){
     rows.set(className,{label,warning:'MER/NAV/UOS or MER/benefit-fee row is not independently aligned and validated'});
    }else rows.set(className,{label,mer,nav,uos,fee:extra});
   }
   return rows;
  };
  const investorPTR=page=>{
   const items=page.items||[];
   const labels=items.filter(i=>/^Portfolio turnover rate:$/i.test(textOf(i)));
   if(labels.length!==1)return {value:null,evidence:null,warning:'Investor Series PTR label missing or ambiguous'};
   const label=labels[0],cells=items.filter(i=>Math.abs(i.y-label.y)<2.5&&i.x>=label.x+label.w-1&&
    /^(?:\d+(?:\.\d+)?%|--|[-–—]|n\/a)$/i.test(textOf(i)));
   if(cells.length!==1)return {value:null,evidence:null,warning:'Investor Series PTR cell missing or ambiguous'};
   const cell=cells[0],raw=textOf(cell),value=/^\d/.test(raw)?UTIL.readMetric(raw):null;
   return {value,evidence:{page:page.page,box:UTIL.box(cell),sourceText:raw,source:raw,
    isMissing:value===null,kind:'canada-life-investor-series-portfolio-turnover-rate',scope:'fund-level'}};
  };
  const extractInvestorFund=(cover,sectionPages,reportDate,name,fund)=>{
   const items=cover.items||[],h=investorHeaders(cover,false),primary=investorRows(cover,h,false);
   const secondaryCandidates=sectionPages.filter(p=>p.page!==cover.page&&
    /The Canada Life Assurance Company/i.test(clean(p.text))&&
    /Canada Life Investor Series Contract/i.test(clean(p.text))&&
    /2\.\s*Ongoing expenses/i.test(clean(p.text))&&
    /enhanced guaranteed benefits fee/i.test(clean(p.text))&&parseDate(p)===reportDate&&
    fundTitle(p)===name);
   // The same printed title/date must anchor page 2, not another fund's table.
   const second=secondaryCandidates.length===1?secondaryCandidates[0]:null;
   const sh=second?investorHeaders(second,true):null;
   const checked=second?investorRows(second,sh,true):null;
   fund.tablePages=[cover.page,...(second?[second.page]:[])];
   fund.secondaryMERValidation={status:'unavailable',page:second?.page||null,matched:0,mismatches:0};
   if(!primary){warnings.push(`${name}: Investor Series Quick Facts guarantee-policy MER/NAV/UOS table not validated.`);return;}
   if(!checked){warnings.push(`${name}: Investor Series page-2 Ongoing Expenses MER/Enhanced Guarantee Benefit Fee table or fund identity not validated; no MER records accepted.`);return;}
   const ptr=investorPTR(cover);
   if(ptr.warning)warnings.push(`${name}: ${ptr.warning}; PTR blank.`);
   let matched=0,mismatches=0;
   for(const [className,r] of primary){
    const other=checked.get(className);
    if(r.warning||!other||other.warning||!other.mer){
     warnings.push(`${name} / ${className}: Investor Series guarantee row not cross-validated on both pages.`);continue;
    }
    const first=UTIL.readMetric(textOf(r.mer)),secondValue=UTIL.readMetric(textOf(other.mer));
    if(first===null||first!==secondValue){
     mismatches++;warnings.push(`${name} / ${className}: page-1 and page-2 MER conflict; row omitted.`);continue;
    }
    matched++;
    const merEvidence={page:cover.page,box:UTIL.box(r.mer),sourceText:textOf(r.mer),source:textOf(r.mer),
     kind:'canada-life-investor-series-management-expense-ratio',headingText:'MER (%)'};
    results.push({row_id:UTIL.key(name,className,reportDate),fund_name:name,class_name:className,
     report_date:reportDate,year:Number(reportDate.slice(0,4)),MER:first,TER:null,PTR:ptr.value,
     confidence:'validated-investor-series-guarantee-policy',verified:false,document_type:'Fund Facts',
     metricStatus:{},evidence:{MER:merEvidence,TER:null,PTR:ptr.evidence},
     source_page:cover.page,ptr_scope:'fund-level',guarantee_policy:className,
     product_family:'Canada Life Investor Series Contract'});
   }
   for(const label of checked.keys())if(!primary.has(label)){
    mismatches++;warnings.push(`${name}: unmatched Investor Series page-2 guarantee policy ${label}.`);
   }
   fund.secondaryMERValidation={status:mismatches?'mismatch':matched===primary.size&&checked.size===primary.size?'matched':'partial',
    page:second.page,matched,mismatches};
  };
  const extractSimpleFund=(cover,sectionPages,reportDate,name,fund,layout)=>{
   const table=findSimpleQuickMERTable(cover,layout),secondary=findSimpleOngoingMERTable(sectionPages,layout);
   if(!table){warnings.push(`${name}: ${layout} Quick Facts MER/guarantee table not validated.`);return;}
   if(layout==='faa-fif'){
    const expected=['All guarantee options - Back-end load units','All guarantee options - No-load units'];
    if(table.rows.length!==2||expected.some(label=>!table.rows.some(r=>r.className===label&&!r.warning))){
     warnings.push(`${name}: FAA/FIF requires exactly two unambiguous printed load-option rows; fund omitted.`);return;
    }
   }
   fund.tablePages=[cover.page];
   const ptr=parsePTR(cover);
   if(ptr.warning)warnings.push(`${name}: ${ptr.warning}; PTR left blank.`);
   let matched=0,mismatches=0;
   for(const r of table.rows){
    if(r.warning){warnings.push(`${name} / ${r.className}: ${r.warning}.`);continue;}
    const raw=numericOrDash(r.merCell.str),MER=UTIL.readMetric(raw);
    const other=secondary?.rows.get(r.className);
    if(other?.cell){
     matched++;
     if(UTIL.readMetric(numericOrDash(other.cell.str))!==MER){
      mismatches++;
      warnings.push(`${name} / ${r.className}: page-2 MER cross-check disagrees with primary page-1 MER.`);
     }
    }
    // FAA/FIF and Generations require matching page-2 MER evidence for each
    // identical published option. No FER, Trading TER or management fees.
    if((layout==='generations'||layout==='faa-fif')&&
      (!other?.cell||UTIL.readMetric(numericOrDash(other.cell.str))!==MER)){
     warnings.push(`${name} / ${r.className}: no agreeing secondary MER source; row omitted.`);
     continue;
    }
    const estimated=layout==='faa-fif'&&Number(textOf(r.uosCell).replace(/,/g,''))===0&&
     sectionPages.some(isEstimateNote);
    const notePage=estimated?sectionPages.find(isEstimateNote):null;
    const noteItem=notePage?findNoteItem(notePage):null;
    if(layout==='faa-fif'&&Number(textOf(r.uosCell).replace(/,/g,''))===0&&!estimated){
     warnings.push(`${name} / ${r.className}: zero UOS but no estimate footnote; status not asserted.`);
    }
    const merEvidence={page:cover.page,box:UTIL.box(r.merCell),sourceText:textOf(r.merCell),source:textOf(r.merCell),
     isMissing:MER===null,kind:layout==='freedom'?'canada-life-freedom-funds-management-expense-ratio':
      layout==='faa-fif'?'canada-life-faa-fif-management-expense-ratio':
      'canada-life-generations-management-expense-ratio',headingText:'Management Expense Ratio (MER)',
      ...(estimated?{estimated:true}:{})};
    results.push({row_id:UTIL.key(name,r.className,reportDate),fund_name:name,class_name:r.className,
     report_date:reportDate,year:Number(reportDate.slice(0,4)),MER,TER:null,PTR:ptr.value,
     confidence:layout==='freedom'?'validated-freedom-funds-guarantee-option':
      layout==='faa-fif'?'validated-faa-fif-load-option':'validated-generations-guarantee-row',
     verified:false,document_type:'Fund Facts',metricStatus:estimated?{MER:'estimated'}:{},
     ...(estimated?{metricStatusEvidence:{MER:{reason:'Zero Units Outstanding and printed estimate footnote.',
      uos:{page:cover.page,box:UTIL.box(r.uosCell),sourceText:textOf(r.uosCell)},
      footnote:{page:notePage.page,box:noteItem?UTIL.box(noteItem):null,
       sourceText:noteItem?textOf(noteItem):'If there are zero units outstanding, the MER shown is an estimate.'}}}}:{}),
     evidence:{MER:merEvidence,TER:null,PTR:ptr.evidence},source_page:cover.page,ptr_scope:'fund-level',
     ...(layout==='generations'?{guarantee_level:r.className}:{guarantee_option:r.className}),
     ...(layout==='faa-fif'?{product_family:'Flexible Accumulation Annuity and Flexible Income Fund investments originally with Great-West Life'}:{})});
   }
   fund.secondaryMERValidation={status:!secondary?'unavailable':mismatches?'mismatch':matched?'matched':'unavailable',
    page:secondary?.page.page||null,matched,mismatches};
   if(!secondary)warnings.push(`${name}: page-2 ongoing-expense MER cross-check not found.`);
   else if(matched!==table.rows.filter(r=>!r.warning).length)warnings.push(`${name}: page-2 MER cross-check did not confirm every option row.`);
  };
  const coverPages=index.filter(page=>coverLayout(page));
  if(!coverPages.length)throw Error('Canada Life: no supported Fund Facts cover page found.');
  for(let i=0;i<coverPages.length;i++){
   const cover=coverPages[i],next=coverPages[i+1],endPage=next?next.page-1:index[index.length-1].page;
   const name=fundTitle(cover),reportDate=parseDate(cover);
   if(!name||!reportDate){warnings.push(`PDF page ${cover.page}: fund title or Fund Facts as-of date could not be validated.`);continue;}
   const sectionPages=index.filter(page=>page.page>=cover.page&&page.page<=endPage);
   const layout=coverLayout(cover);
   if(layout==='investor-series'){
    const fund={name,startPage:cover.page,endPage,tablePages:[],documentType:'Fund Facts',
     report_date:reportDate,layout};
    funds.push(fund);
    extractInvestorFund(cover,sectionPages,reportDate,name,fund);
    continue;
   }
   if(layout==='freedom'||layout==='generations'||layout==='faa-fif'){
    const fund={name,startPage:cover.page,endPage,tablePages:[],documentType:'Fund Facts',report_date:reportDate,
     ...((layout==='generations'||layout==='faa-fif')?{layout}:{})};
    funds.push(fund);
    extractSimpleFund(cover,sectionPages,reportDate,name,fund,layout);
    continue;
   }
   const table=findCoverMERTable(cover);
   const secondaryTable=findOngoingExpensesMERTable(sectionPages);
   const fund={name,startPage:cover.page,endPage,tablePages:table?[table.page.page]:[],documentType:'Fund Facts',report_date:reportDate};
   funds.push(fund);
   if(!table){warnings.push(`${name}: Quick Facts page-1 MER matrix not found or its guarantee-policy headings were not validated.`);continue;}
   fund.secondaryMERValidation=crossCheckPage2(table,secondaryTable,name);
   const seriesNames=table.rows.map(row=>row.seriesName);
   if(new Set(seriesNames).size!==seriesNames.length)warnings.push(`${name}: duplicate series labels detected in the MER matrix.`);
   const uos=findUOSRows(cover,seriesNames,table.policyLevels.length);
   if(uos.warning)warnings.push(`${name}: ${uos.warning}. Affected MER estimate status left unverified.`);
   const notePage=sectionPages.find(isEstimateNote)||null;
   const noteItem=notePage?findNoteItem(notePage):null;
   const hasEstimateNote=!!notePage;
   const ptr=parsePTR(cover);
   if(ptr.warning)warnings.push(`${name}: ${ptr.warning}; PTR left blank.`);
   for(const seriesRow of table.rows){
    if(seriesRow.warning){warnings.push(`${name} / ${seriesRow.seriesName}: ${seriesRow.warning}.`);continue;}
    const uosValues=uos.rows.get(seriesRow.seriesName)||null;
    for(let col=0;col<table.policyLevels.length;col++){
     const policy=table.policyLevels[col],cell=seriesRow.cells[col];
     const raw=numericOrDash(cell.str),MER=UTIL.readMetric(raw);
     const uosCell=uosValues?.[col]||null;
     const estimated=!!(uosCell&&uosCell.value===0&&hasEstimateNote);
     if(uosCell?.value===0&&!hasEstimateNote)warnings.push(`${name} / ${seriesRow.seriesName} ${policy.level}: zero UOS found but estimate footnote is absent; MER estimate status not asserted.`);
     const className=`${seriesRow.seriesName} ${policy.level}`;
     const merEvidence={page:cover.page,box:UTIL.box(cell),sourceText:textOf(cell),source:textOf(cell),isMissing:MER===null,
      kind:'canada-life-fund-facts-management-expense-ratio',headingText:'Management Expense Ratio (MER)',...(estimated?{estimated:true}:{})};
     const row={row_id:UTIL.key(name,className,reportDate),fund_name:name,class_name:className,
      report_date:reportDate,year:Number(reportDate.slice(0,4)),MER,TER:null,PTR:ptr.value,
      confidence:'validated-series-by-guarantee-matrix',verified:false,document_type:'Fund Facts',
      metricStatus:estimated?{MER:'estimated'}:{},
      ...(estimated?{metricStatusEvidence:{MER:{reason:'Corresponding Units Outstanding is zero and the source footnote states that MER is an estimate.',
       uos:{page:cover.page,box:UTIL.box(uosCell.item),sourceText:textOf(uosCell.item),guaranteeLevel:policy.level},
       footnote:{page:notePage.page,box:noteItem?UTIL.box(noteItem):null,sourceText:noteItem?textOf(noteItem):'If there are zero units outstanding, the MER shown is an estimate.'}}}}:{}),
      evidence:{MER:merEvidence,TER:null,PTR:ptr.evidence},source_page:cover.page,ptr_scope:'fund-level',
      series_name:seriesRow.seriesName,guarantee_policy:policy.level};
     results.push(row);
    }
   }
   if(!uos.rows.size)warnings.push(`${name}: no validated UOS series rows; MER estimate flags were not applied.`);
  }
  if(!funds.length)throw Error('Canada Life: Fund Facts documents were detected, but no fund title/date could be validated.');
  if(!results.length)throw Error('Canada Life: no MER records could be extracted from a validated Fund Facts table.');
  const dates=funds.map(f=>f.report_date).sort();
  const report_date=dates[dates.length-1];
  return {issuer:'The Canada Life Assurance Company',document_type:'Fund Facts',report_date,
   year:Number(report_date.slice(0,4)),funds,results,warnings};
 }
});
