'use strict';
// Calendar-year grant ledger shared by browser, server and projections. No stored derived totals.
(function(root){
  const finite=(v,d=0)=>v!==null&&v!==''&&Number.isFinite(Number(v))?Number(v):d;
  const positive=(v,d)=>Math.max(.000001,finite(v,d));
  const active=p=>p.stripeGrants?.enabled===true;
  const iso=(y,m,d)=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  function dates(p){return (p.stripeVestDates||p.stripeVestMonths?.map(m=>[m,1])||[[3,15],[6,15],[9,15],[12,15]]).slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);}
  function setup(p){return {version:1,enabled:false,throughYear:(p.planStartYear||2026)+1,manualComp:{},priceYear:p.planStartYear||2026,referenceTender:null,reference409a:null,referenceValuation:null,valuationCeiling:null,dilutionRate:0,grantGrowth:0,defaultARG:77800,defaultPEG:50000,defaultMultiplier:1,defaultElection:'arg',cashAlreadyIncluded:0,years:{},prices:{},actualGrants:[]};}
  function award(p,y){
    const c=p.stripeGrants||setup(p), row=c.years?.[y]||{};
    // Carry the most recent explicit dollar inputs forward (promotions persist).
    const prior=Object.keys(c.years||{}).map(Number).filter(v=>v<y).sort((a,b)=>b-a)[0];
    const prev=prior==null?{}:c.years[prior];
    const factor=(1+finite(c.grantGrowth))**Math.max(0,y-(prior??c.priceYear));
    return {arg:Math.max(0,finite(row.arg,finite(prev.arg,finite(c.defaultARG,77800))*factor)),peg:Math.max(0,finite(row.peg,finite(prev.peg,finite(c.defaultPEG,50000))*factor)),multiplier:Math.max(0,finite(row.multiplier,finite(prev.multiplier,finite(c.defaultMultiplier,1)))),election:row.election||prev.election||c.defaultElection||'arg',qca:row.qca||prev.qca||['cash','cash','cash','cash'],cashAlreadyIncluded:Math.max(0,finite(row.cashAlreadyIncluded,finite(prev.cashAlreadyIncluded,finite(c.cashAlreadyIncluded))))};
  }

  // Older saved plans without a boundary keep all-year grants. New setups use two years.
  // An absolute cutoff does not move when the plan's start year rolls forward.
  function throughYear(p){return p.stripeGrants?.throughYear??Infinity;}
  function usesGrants(p,year){return active(p)&&year<=throughYear(p);}
  function manualComp(p,year){
    const entries=p.stripeGrants?.manualComp||{}, exact=entries[year];
    const prior=Object.keys(entries).map(Number).filter(y=>y<year).sort((a,b)=>b-a)[0];
    if(exact)return {cash:Number(exact.cash),stock:Number(exact.stock)};
    if(prior!=null){const n=year-prior;return {cash:entries[prior].cash*(1+(p.normGrowth??.01))**n,stock:entries[prior].stock*(1+(p.normStockGrowth??p.normGrowth??.01))**n};}
    const i=year-(p.planStartYear||2026),n=Math.max(0,i-10);
    return {cash:(p['normCashY'+Math.min(i,10)]??275000)*(1+(p.normGrowth??.01))**n,stock:(p['normStockY'+Math.min(i,10)]??150000)*(1+(p.normStockGrowth??p.normGrowth??.01))**n};
  }
  // Freeze future comp once; subsequent award/price edits must not change manual income.
  // Preserve edited manual years when switching to grants and back again.
  function prefillManual(p,cutoff){
    const c=JSON.parse(JSON.stringify(p.stripeGrants||setup(p)));
    c.throughYear=cutoff;c.manualComp=c.manualComp||{};
    const next={...p,stripeGrants:c};
    if(cutoff==null||validate(next).length)return next;
    const sy=p.planStartYear||2026,ey=p.planEndYear||2058,ledger=compile(next);
    for(let y=Math.max(sy,cutoff+1);y<=ey;y++){
      if(c.manualComp[y])continue;
      const i=y-sy,n=Math.max(0,i-10);
      const base=(p['normCashY'+Math.min(i,10)]??275000)*(1+(p.normGrowth??.01))**n;
      c.manualComp[y]={cash:Math.max(0,base-award(next,y).cashAlreadyIncluded)+ledger.years[y].cash,stock:ledger.years[y].stock};
    }
    return next;
  }


  // Manual annual stock income covers ALL vests, including older awards. Distribute it
  // over the existing quarterly dates solely for tax/holding timing, never add grant rows.
  function manualYear(p,year,prices){
    const stock=manualComp(p,year).stock, pr=prices[year], ds=dates(p);
    const events=ds.map(([m,d])=>{const q=Math.floor((m-1)/3),income=stock/ds.length,shares=income/pr.vestFMV[q];return {grantId:'Manual:'+year,type:'Manual',grantYear:year,status:'Manual',date:iso(year,m,d),quarter:q+1,shares,cash:0,stock:income,market:shares*pr.tender,vestPrice:pr.vestFMV[q],tenderPrice:pr.tender};});
    return {year,stock,cash:0,market:events.reduce((s,e)=>s+e.market,0),shares:events.reduce((s,e)=>s+e.shares,0),events,arg:0,peg:0,qcaStock:0,manual:true};
  }

  function returnFor(p,y){const i=y-(p.planStartYear||2026);return Math.max(-.99,finite(i>=0&&i<10?p['stripeRetY'+i]:null,finite(p.stripeLongTermReturn,.08)));}
  // Rollover saves last February's quote and moves the valuation editor
  // to this February. Keep the historical quote fixed when editing the new one.
  function priorTender(p){
    const sy=p.planStartYear||2026,c=p.stripeGrants;
    const prior=c?.prices?.[sy-1];
    if(!c||c.enabled||Number(c.priceYear??sy)!==Number(sy)||!(c.referenceValuation>0))return null;
    // Older plans retained only a relative index, or no historical row.
    // Use the same known 2026 valuation as the matrix, only for that year.
    const valuation=prior?.valuation>0?Number(prior.valuation):Number(sy)===2027?160e9:null;
    if(!valuation)return null;
    return {valuation,tender:prior?.tender>0?Number(prior.tender):1,estimated:!(prior?.valuation>0)};
  }
  function pendingTender(p){
    const sy=p.planStartYear||2026;
    const month=p.stripeObservedMonth;
    const before=month!=null?month<2:!p.observedOn||String(p.observedOn).slice(0,10)<sy+'-02-01';
    return before?priorTender(p):null;
  }
  function pricePath(p,from,to){
    const c=p.stripeGrants, base=finite(c.priceYear,p.planStartYear||2026), out={};
    const ref=positive(c.referenceTender,1), val=finite(c.referenceValuation), ratio=positive(c.reference409a,ref)/ref;
    const prior=priorTender(p);
    const anchor=prior?prior.tender*(val/prior.valuation)/(1+Math.max(0,finite(c.dilutionRate))):ref;
    let tender=ref, valuation=val;
    // Pre-anchor prices are estimates at the reference price unless explicitly entered.
    for(let y=Math.min(from,base);y<=Math.max(to,base);y++){
      const o=c.prices?.[y]||{};
      if(y<base){tender=ref;valuation=val;}
      if(y===base-1&&prior){tender=prior.tender;valuation=prior.valuation;}
      if(y>base){
        const old=valuation, growth=1+returnFor(p,y-1);
        valuation=old>0?old*growth:0;
        if(c.valuationCeiling>0&&valuation>old)valuation=Math.max(old,Math.min(valuation,c.valuationCeiling));
        tender*= (old>0?valuation/old:growth)/(1+Math.max(0,finite(c.dilutionRate)));
      }
      if(o.valuation>0){if(valuation>0)tender*=o.valuation/valuation;valuation=Number(o.valuation);}
      if(o.tender>0)tender=Number(o.tender);
      // A historical override must not move the anchor itself.
      if(y===base){
        valuation=prior?val:finite(o.valuation,val);
        tender=prior&&pendingTender(p)?anchor:positive(o.tender,anchor);
      }
      const qa=Array.from({length:4},(_,q)=>positive(o.q409a?.[q],tender*ratio));
      const fmv=Array.from({length:4},(_,q)=>positive(o.vestFMV?.[q],qa[q]));
      out[y]={year:y,tender,valuation,grant:positive(o.grant,tender),q409a:qa,vestFMV:fmv,historicalEstimate:y<base&&!(o.grant>0)};
    }
    return out;
  }

  // Scale the plan's relative price index with a real, dated tender quote. Both
  // displays use the same quote, including after a calendar-year rollover.
  function shareBasis(p,end,freeze=false){
    const sy=p.planStartYear||2026,c={...setup(p),...p.stripeGrants};
    const quoted=c.matrixSharePrice;
    const quoteYear=Number.isInteger(quoted?.year)&&quoted.year>=2000&&quoted.year<=2100?quoted.year:sy;
    const prices=freeze?Object.fromEntries(Object.entries(c.prices||{}).filter(([year])=>Number(year)<=end)):c.prices;
    const history=pricePath({...p,stripeGrants:{...c,prices}},Math.min(sy,quoteYear),Math.max(end,quoteYear));
    const quotedPrice=positiveMatrixPrice(quoted?.price);
    // Older manual plans used $1 for a relative price index. A rolled-forward index
    // can have a higher value while retaining that $1 mark in its price history.
    const relativeTender=Number(c.referenceTender)===1||Object.values(c.prices||{}).some(row=>Number(row?.tender)===1);
    const existingPrice=positiveMatrixPrice(c.prices?.[c.priceYear]?.tender)||positiveMatrixPrice(c.referenceTender);
    const priced=Boolean(quotedPrice||(!relativeTender&&existingPrice));
    const scale=quotedPrice?quotedPrice/history[quoteYear].tender:1;
    return {quoteYear,quotedPrice,priced,scale,path:history,referencePrice:priced?history[quoteYear].tender*scale:null};
  }

  function vestedCount(p){
    const record=p.stripeGrants?.openingShares;
    return record?.year===Number(p.planStartYear)-1&&record.count>0&&Number.isFinite(record.count)?record.count:null;
  }
  function openingRate(p,prior,quote){
    const count=vestedCount(p);
    if(count&&p.startingStripeEquity>0){
      const basis=shareBasis(p,p.planStartYear);
      if(basis.priced)return count*quote.tender*basis.scale/p.startingStripeEquity-1;
    }
    return quote.tender/prior.tender-1;
  }
  function tenderSchedule(p,rows){
    const sy=p.planStartYear||2026;
    const basis=shareBasis(p,sy+10);
    const estimate=row=>{
      const year=row.yr,price=basis.path[year];
      const tender=basis.priced?price.tender*basis.scale:null;
      const may=basis.priced?price.grant*basis.scale:null;
      const stock=Math.max(0,finite(row.sGross));
      const gross=may?stock/may:null;
      const net=gross===null?null:gross*(1-Math.min(1,Math.max(0,finite(row.sVestRate))));
      return {year,tender,may,valuation:price.valuation,stock,gross,net,ending:row.sEnd,rate:returnFor(p,year-1)};
    };
    const plans=rows.filter(r=>r.yr>sy&&r.yr<=sy+10).map(estimate);
    const opening=rows.find(r=>r.yr===sy&&r.sTenderPending);
    return {...basis,plans,opening:opening?estimate(opening):null};
  }

  const matrixRates=[.10,.15,.20,.25,.30];
  function valuationMatrix(p,rows,firstYear,openingVestFraction){
    const sy=p.planStartYear||2026;
    const c={...setup(p),...p.stripeGrants};
    const anchorYear=Math.max(sy,firstYear-1);
    const {quoteYear,quotedPrice,priced,scale,path:history}=shareBasis(p,anchorYear,true);
    const anchor=history[anchorYear];
    // When the plan only has a relative share-price index, use the February
    // 2026 tender as the matrix's company valuation reference.
    const valuationYear=anchor.valuation>0?anchorYear:2026;
    const valuationBase=anchor.valuation>0?anchor.valuation:160e9;
    const dilution=Math.max(0,finite(c.dilutionRate));

    function vest(row,mayPrice){
      const stockIncome=Math.max(0,finite(row.sGross));
      const grossShares=stockIncome/mayPrice;
      const withholding=Math.min(1,Math.max(0,finite(row.sVestRate)));
      const vestFraction=row.yr===sy?openingVestFraction:1;
      return {stockIncome,grossShares,withholding,netNewShares:grossShares*(1-withholding)*vestFraction};
    }
    const pending=pendingTender(p);
    let openingShares=(pending&&priced&&p.startingStripeEquity>0&&vestedCount(p))||
      Math.max(0,finite(p.startingStripeEquity))/((pending?.tender||history[sy].tender)*scale);
    for(const row of rows.filter(row=>row.yr<firstYear)){
      const {yr}=row;
      const may=history[yr].grant;
      openingShares+=vest(row,may*scale).netNewShares;
    }
    const years=rows.filter(row=>row.yr>=firstYear&&row.yr<firstYear+10);
    const paths=matrixRates.map(rate=>{
      const shareGrowth=(1+rate)/(1+dilution);
      let shares=openingShares;
      return years.map(row=>{
        const elapsed=row.yr-anchorYear;
        // The May award uses that February's price. Later appreciation changes
        // the December value, never the size of the award. Scenario columns
        // keep a fixed CAGR independent of the plan's future price overrides.
        const mayPrice=anchor.tender*scale*shareGrowth**elapsed;
        const tenderValuation=valuationBase*(1+rate)**(row.yr-valuationYear);
        const yearEndPrice=anchor.tender*scale*shareGrowth**(elapsed+11/12);
        const yearEndValuation=valuationBase*(1+rate)**(row.yr-valuationYear+11/12);
        const received=vest(row,mayPrice);
        shares+=received.netNewShares;
        return {year:row.yr,rate,...received,mayPrice,tenderValuation,yearEndPrice,yearEndValuation,shares,value:shares*yearEndPrice};
      });
    });
    return {priced,quoteYear,quotedPrice,referencePrice:priced?history[quoteYear].tender*scale:null,
      valuationYear,valuationBase,assumedValuation:!(anchor.valuation>0),dilution,rates:matrixRates,
      years:years.map((row,i)=>({year:row.yr,cells:paths.map(path=>path[i])}))};
  }
  function positiveMatrixPrice(value){
    const price=Number(value);
    return Number.isFinite(price)&&price>0?price:null;
  }
  function validate(p){
    const c=p.stripeGrants, errors=[];
    if(!c)return ['Set up the grant model first.'];
    for(const k of ['referenceTender','reference409a'])if(!(Number(c[k])>0&&Number.isFinite(Number(c[k]))))errors.push(`Enter a positive ${k==='referenceTender'?'reference tender price':'reference 409A price'}.`);
    if(c.throughYear!=null&&(!Number.isInteger(c.throughYear)||c.throughYear<2000||c.throughYear>2100))errors.push('Grant-model end year must be a calendar year or all years.');
    for(const [y,v]of Object.entries(c.manualComp||{}))if(!/^\d{4}$/.test(y)||!v||['cash','stock'].some(k=>v[k]==null||!Number.isFinite(Number(v[k]))||v[k]<0))errors.push('Manual compensation needs non-negative cash and stock amounts.');
    if(c.valuationCeiling>0&&!(c.referenceValuation>0))errors.push('A valuation ceiling requires a reference valuation.');
    for(const k of ['priceYear'])if(!Number.isInteger(c[k])||c[k]<2000||c[k]>2100)errors.push('Reference year must be between 2000 and 2100.');
    for(const k of ['referenceValuation','valuationCeiling','cashAlreadyIncluded','defaultARG','defaultPEG','defaultMultiplier'])if(c[k]!=null&&(!Number.isFinite(Number(c[k]))||c[k]<0))errors.push(`${k} must be a non-negative number.`);
    for(const k of ['dilutionRate','grantGrowth'])if(c[k]!=null&&(!Number.isFinite(Number(c[k]))||c[k]<0||c[k]>1))errors.push(`${k} must be between 0 and 1.`);
    for(const row of Object.values(c.years||{})){
      for(const k of ['arg','peg','multiplier','cashAlreadyIncluded'])if(row[k]!=null&&(!Number.isFinite(Number(row[k]))||row[k]<0))errors.push(`Award ${k} must be a non-negative number.`);
      if(row.election&&!['arg','qca'].includes(row.election))errors.push('Choose ARG or QCA for the annual award.');
      if(row.qca&&(row.qca.length!==4||row.qca.some(v=>!['stock','cash'].includes(v))))errors.push('QCA needs four cash/stock choices.');
    }
    for(const row of Object.values(c.prices||{}))for(const v of [row.grant,row.tender,row.valuation,...(row.q409a||[]),...(row.vestFMV||[])])if(v!=null&&(!(v>0)||!Number.isFinite(Number(v))))errors.push('Price overrides must be positive or blank.');
    const ds=dates(p);if(ds.length!==4||ds.some(([m,d])=>m<1||m>12||d<1||d>28))errors.push('Use four valid quarterly vest dates (days 1–28).');
    const keys=new Set();
    for(const g of c.actualGrants||[]){
      const key=`${g.type}:${g.year}`;
      if(keys.has(key))errors.push(`Only one actual ${key} schedule is allowed; combine tranches in its vest rows.`);keys.add(key);
      if(!['ARG','PEG'].includes(g.type)||!Number.isInteger(Number(g.year)))errors.push('Actual grants need a type and grant year.');
      if(!Array.isArray(g.vests)||!g.vests.length)errors.push(`${key} needs at least one vest row.`);
      if(g.type==='ARG'&&award(p,Number(g.year)).election==='qca')errors.push(`ARG ${g.year} has actual shares. Keep its ARG election or remove that schedule before choosing QCA.`);
      if(g.scheduleMode==='remaining'&&!/^\d{4}-\d{2}-\d{2}$/.test(g.asOf||''))errors.push('Remaining schedules need an as-of date.');
      const unique=new Set();for(const v of g.vests||[]){if(unique.has(v.date))errors.push(`${key} repeats a vest date.`);unique.add(v.date);}
      for(const v of [...(g.vests||[]),...(g.history||[])]){const d=new Date(v.date+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v.date||(v.shares!=null&&(!Number.isFinite(Number(v.shares))||v.shares<0)))errors.push(`${key} has an invalid vest date or share amount.`);}
    }
    return errors;
  }
  function compile(p){
    const errors=validate(p);if(errors.length)throw new Error(errors.join(' '));
    const c=p.stripeGrants, sy=p.planStartYear||2026, ey=p.planEndYear||2058;
    const from=Math.min(sy-2,...(c.actualGrants||[]).map(g=>Number(g.year)));
    const prices=pricePath(p,from,ey+2), years={}, grants=[], warnings=[];
    for(let y=sy;y<=ey;y++)years[y]={year:y,stock:0,cash:0,market:0,shares:0,events:[],arg:0,peg:0,qcaStock:0};
    function add(g,date,shares,cash=0,status=g.status){
      const y=Number(date.slice(0,4));if(!years[y])return;
      const q=Math.floor((Number(date.slice(5,7))-1)/3), pr=prices[y];
      const stock=shares*pr.vestFMV[q], market=shares*pr.tender;
      const event={grantId:g.id,type:g.type,grantYear:g.year,status,date,quarter:q+1,shares,cash,stock,market,vestPrice:pr.vestFMV[q],tenderPrice:pr.tender,grantPrice:g.price};
      const yr=years[y];yr.events.push(event);yr.stock+=stock;yr.cash+=cash;yr.market+=market;yr.shares+=shares;
      yr[g.type==='PEG'?'peg':g.type==='ARG'?'arg':'qcaStock']+=stock;
    }
    const actual=new Map((c.actualGrants||[]).map(g=>[`${g.type}:${g.year}`,g]));
    for(let y=from;y<=ey;y++){
      const a=award(p,y), price=prices[y].grant;
      for(const type of ['ARG','PEG']){
        const known=actual.get(`${type}:${y}`);
        if(type==='ARG'&&a.election==='qca'&&!known)continue;
        const dollars=type==='ARG'?a.arg:a.peg*a.multiplier, n=type==='ARG'?4:8;
        const g={id:`${type}:${y}`,type,year:y,dollars,price:known?.grantPrice>0?Number(known.grantPrice):price,status:'Estimated',shares:dollars/price,vests:[]};
        const starts=c.years?.[y]?.[type==='ARG'?'argFirstVest':'pegFirstVest'];
        const candidates=[];
        for(let vy=y;vy<=y+3;vy++)for(const [m,d]of dates(p)){const date=iso(vy,m,d);if(starts?date>=starts:m>5||vy>y)candidates.push(date);}
        const estimated=candidates.slice(0,n).map(date=>({date,shares:dollars/price/n,status:'Estimated'}));
        if(known){
          const past=known.scheduleMode==='remaining'?estimated.filter(v=>v.date<=known.asOf).map(v=>{const h=known.history?.find(h=>h.date===v.date&&h.shares!=null);return h?{...v,shares:Number(h.shares),status:'Actual'}:v;}):[];
          const future=known.scheduleMode==='remaining'?estimated.filter(v=>v.date>known.asOf):estimated;
          g.vests=[...past,...known.vests.map((v,i)=>({date:v.date,shares:v.shares==null?(future[i]?.shares??dollars/price/n):Number(v.shares),status:v.shares==null?'Estimated':'Actual'}))];
          g.status=g.vests.every(v=>v.status==='Actual')?'Actual':'Mixed';
          if(g.status==='Mixed')warnings.push(`${type} ${y}: missing share amounts use the May-price estimate; actual rows stay fixed.`);
        }else g.vests=estimated;
        g.shares=g.vests.reduce((s,v)=>s+v.shares,0);
        if(y<sy&&dollars>0&&prices[y].historicalEstimate&&g.vests.some(v=>v.status==='Estimated'))warnings.push(`${type} ${y}: historical May price is estimated; enter its price or actual shares.`);
        grants.push(g);for(const v of g.vests)add(g,v.date,v.shares,0,v.status);
      }
      // QCA covers the same June-to-March award year as ARG. An actual ARG supersedes QCA.
      if(a.election==='qca'&&!actual.has(`ARG:${y}`)){
        const g={id:`QCA:${y}`,type:'QCA',year:y,status:'Estimated',dollars:a.arg,price:null,shares:0,vests:[]};
        const ds=[];for(let vy=y;vy<=y+1;vy++)for(const [m,d]of dates(p))if(vy>y||m>5)ds.push(iso(vy,m,d));
        ds.slice(0,4).forEach((date,i)=>{const yy=Number(date.slice(0,4)),q=Math.floor((Number(date.slice(5,7))-1)/3),cash=a.qca[i]!=='stock'?a.arg/4:0,shares=cash?0:a.arg/4/prices[yy].q409a[q];g.shares+=shares;g.vests.push({date,shares,cash});add(g,date,shares,cash);});grants.push(g);
      }
    }
    for(const yr of Object.values(years))yr.events.sort((a,b)=>a.date.localeCompare(b.date)||a.grantId.localeCompare(b.grantId));
    if(!c.actualGrants?.length)warnings.push('All grants are estimated. Enter actual schedules to anchor existing awards.');
    return {years,grants,prices,warnings:[...new Set(warnings)]};
  }
  // ── What a saved case may and may not keep ───────────────────────────────
  // Same division opening balances make, applied to the grant model. A case is a set of
  // ASSUMPTIONS: how big future awards are, how fast they grow, how much dilution to expect.
  // The grant letters you have actually received, and the prices the tender has actually
  // printed, are not assumptions — they are facts, and they are the same facts in every case.
  //
  // Freezing them into a case meant a case saved before you entered your grants carried an
  // empty ledger, and loading it switched the whole grant model off. The projection fell back
  // to the flat-percentage estimate and lost $3.5M by 2058 without saying a word.
  //
  // `enabled` is a fact in this sense too: whether you model grants at all is how the plan is
  // built, not one of the futures a case is asking about. It follows the live plan.
  const FACT_KEYS=['version','enabled','throughYear','priceYear','referenceTender','reference409a',
    'referenceValuation','prices','actualGrants','matrixSharePrice','openingShares'];
  const clone=v=>v&&typeof v==='object'?JSON.parse(JSON.stringify(v)):v;

  function stripFacts(params){
    const out={...(params||{})};
    if(!out.stripeGrants)return out;
    const c={...out.stripeGrants};
    for(const k of FACT_KEYS)delete c[k];
    out.stripeGrants=c;
    return out;
  }
  // Re-attach today's facts as a case is loaded. A case saved before the grant model existed
  // has no grant assumptions of its own to honour, so it inherits the live model whole rather
  // than turning it off.
  function withFacts(params,live){
    const out={...(params||{})};
    if(!live)return out;
    if(!out.stripeGrants){out.stripeGrants=clone(live);return out;}
    const c={...out.stripeGrants};
    for(const k of FACT_KEYS)if(Object.prototype.hasOwnProperty.call(live,k))c[k]=clone(live[k]);
    if(c.manualComp===undefined&&live.manualComp)c.manualComp=clone(live.manualComp);
    // Old cases must be converted using their own award assumptions before disabling grants.
    if(!out.stripeSimplified&&live.legacyGrantEnabled)c.enabled=true;
    out.stripeGrants=c;
    return out;
  }

  const api={active,throughYear,usesGrants,manualComp,manualYear,prefillManual,setup,award,returnFor,pricePath,pendingTender,vestedCount,openingRate,tenderSchedule,valuationMatrix,validate,compile,dates,
    FACT_KEYS,stripFacts,withFacts};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.StripeGrants=api;
})(typeof window!=='undefined'?window:this);
