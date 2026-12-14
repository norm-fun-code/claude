'use strict';
// Decision summaries use the existing projection engine; they never mutate the plan.
(function(root){
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const fields={
    homePrice:{label:'Home budget',min:100000,max:6000000,step:50000,format:'money'},
    homePurchaseYear:{label:'Purchase year',min:2026,max:2099,step:1,format:'year'},
    mortgageRate:{label:'Mortgage rate',min:0,max:15,step:0.125,format:'rate'},
    downPctg:{label:'Down payment',min:0,max:100,step:5,format:'pct'},
    maintBase:{label:'Home upkeep / year',min:0,max:80000,step:1000,format:'money'},
    childcareMonthly:{label:'Kid 1 city childcare / month',min:0,max:12000,step:100,format:'money'},
    // When it starts, in months of the child's age. Leave is the lever people actually pull
    // here — "back a month earlier" and "a month later" are real choices, and they move the
    // year a child arrives more than the monthly rate does.
    childcareStartMonths:{label:'Childcare starts at',min:0,max:24,step:1,format:'months'},
    nancyRampYear:{label:'Nancy’s practice start year',min:2026,max:2099,step:1,format:'year'},
    nancyHourlyRate:{label:'Collected hourly rate',min:0,max:1000,step:5,format:'hourly'},
    nancyMaxClients:{label:'Paid sessions per week at capacity',min:0,max:40,step:1,format:'number'},
    nancyWeeksPerYear:{label:'Working weeks per year',min:1,max:52,step:1,format:'number'},
    nancyRampClients:{label:'Paid sessions per week at launch',min:0,max:40,step:1,format:'number'},
    nancyRampYears:{label:'Years to reach capacity',min:0,max:15,step:1,format:'number'},
    investReturn:{label:'Annual portfolio return',min:0,max:0.12,step:0.005,format:'percent'},
  };
  function variant(base,overrides){
    const out={...base};
    for(const [key,value] of Object.entries(overrides)){
      const f=fields[key];
      if(!f||!Number.isFinite(value))throw new Error('Invalid decision input: '+key);
      if(value<f.min||value>f.max)throw new Error('Decision input out of range: '+key);
      out[key]=value;
    }
    // A lighter practice must also cap the initial ramp, otherwise it starts above capacity.
    if('nancyMaxClients' in overrides||'nancyRampClients' in overrides)out.nancyRampClients=Math.min(out.nancyRampClients,out.nancyMaxClients);
    return out;
  }
  function summarize(p,R,year){
    if(!R.length)throw new Error('No projection years');
    const current=R.find(r=>r.yr===year)||R[0];
    const floor=R.reduce((a,b)=>b.liq<a.liq?b:a);
    // Tightest by NET FLOW (all after-tax income less spending), not by the cash-pay-only
    // surplus. With a stock-heavy package the latter is negative in nearly every year, so it
    // picks a "tightest year" that has nothing to do with how tight the year actually is.
    const tightest=R.reduce((a,b)=>b.flow<a.flow?b:a);
    const purchase=p.housingMode==='rent'?null:R.find(r=>r.yr===p.homePurchaseYear)||null;
    const before=R.find(r=>r.yr===p.homePurchaseYear-1);
    // Assets on hand the moment before closing. Stripe belongs here: the funding waterfall
    // sells held shares for the down payment once the portfolio reaches its reserve floor, so
    // measuring readiness against the diversified pool alone understated it by the entire
    // Stripe position — and reported a shortfall for a purchase the model completes.
    const beforeAssets=p.housingMode==='rent'?null:before?before.liq+before.sEnd
      :p.homePurchaseYear===R[0].yr?(p.startingLiquid||0)+(p.startingStripeEquity||0):null;
    const down=p.homePrice*p.downPctg/100;
    const peak=R.reduce((a,b)=>b.tu+b.cc>a.tu+a.cc?b:a);
    const last=R[R.length-1];
    return{current,floor,liquidLow:R.reduce((a,b)=>b.liquidAssets<a.liquidAssets?b:a),tightest,purchase,beforeAssets,down,
      closingBuffer:beforeAssets===null?null:beforeAssets-down,
      // `netWorth` is the SAME measure the Trajectory chart, the cockpit and the Decision
      // Room's own chart report, so the headline reconciles with them line for line.
      //
      // It previously read `last.nw`, which excludes retirement, on the reasoning that the
      // other views reported that and consistency mattered more. Consistency did matter —
      // but those views were the ones in the wrong, labelling a component "net worth". They
      // are fixed; this follows them up rather than holding them down.
      //
      // `exRetirement` keeps the component available for anything that wants to show the
      // split, under a name that cannot be mistaken for the total.
      peak,last,netWorth:last.netWorth,exRetirement:last.nw,
      retirement:last.k401,total:last.netWorth,
      // Years that genuinely reach for savings. Counting r.surp<0 instead would count every
      // year cash pay alone falls short — which, with a stock-heavy package, is nearly all
      // of them even when that year's vest closes the gap and nothing is liquidated.
      deficitYears:R.filter(r=>r.sold>0||r.sHold>0).length};
  }
  function milestones(p,R){
    const events=[];const add=(yr,label,kind)=>{if(R.some(r=>r.yr===yr))events.push({yr,label,kind});};
    for(let i=1;i<=p.numKids;i++){
      const birth=p['kid'+i+'Birth'];
      add(birth,'Baby '+i+' arrives','family');
      add(birth+(i===1?p.kid1YeshivaStartAge:p.yeshivaStartAge),'Kid '+i+' starts school','school');
    }
    if(p.housingMode!=='rent')add(p.homePurchaseYear,'Move into your home','home');
    add(p.nancyRampYear+p.nancyRampYears,'Nancy’s practice at capacity','work');
    const peak=R.reduce((a,b)=>b.tu+b.cc>a.tu+a.cc?b:a);
    if(peak.tu+peak.cc>0)add(peak.yr,'Peak education + care','school');
    return events.sort((a,b)=>a.yr-b.yr);
  }
  function impactYears(p,rows){
    if(!rows.length)return [];
    const years=new Set(rows.map(r=>r.yr));
    const peak=rows.reduce((a,b)=>(b.totEFull??b.totE)>(a.totEFull??a.totE)?b:a);
    const births=Array.from({length:p.numKids},(_,i)=>({key:'child'+(i+1),label:'Child '+(i+1)+' born',year:Number(p['kid'+(i+1)+'Birth'])}));
    return [...births,...(p.housingMode==='rent'?[]:[{key:'purchase',label:'Home purchase',year:p.homePurchaseYear}]),
      {key:'peak',label:'Peak spending',year:peak.yr},{key:'end',label:'Plan end',year:rows.at(-1).yr}].filter(x=>years.has(x.year));
  }
  function preset(p,key){
    const presets={
      smaller:{homePrice:clamp(p.homePrice-200000,100000,6000000)},
      later:{homePurchaseYear:clamp(p.homePurchaseYear+2,p.planStartYear,2099)},
      rate:{mortgageRate:clamp(p.mortgageRate+1,0,15)},
      down:{downPctg:clamp(p.downPctg+10,0,100)},
      care:{childcareMonthly:clamp((p.childcareMonthly??2800)+1000,0,12000)},
      practice:{nancyRampYear:clamp(p.nancyRampYear+1,2026,2099)},
      time:{nancyMaxClients:clamp(p.nancyMaxClients-3,0,40)},
      returns:{investReturn:clamp(p.investReturn-.02,0,.12)},
    };
    if(!presets[key])throw new Error('Unknown decision');
    return presets[key];
  }
  function usableSnapshot(s){
    if(!s||s.partial||!['netWorth','liquid','retirement','assets','liabilities'].every(k=>Number.isFinite(s[k])))return false;
    if(!Number.isFinite(Date.parse(s.syncedAt)))return false;
    // Legacy empty responses were stored as all-zero balances. Require evidence for zero.
    return s.accountCount>0||s.assets!==0||s.liabilities!==0;
  }
  const api={fields,variant,summarize,milestones,impactYears,preset,usableSnapshot};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.PlannerDecisions=api;
})(typeof window!=='undefined'?window:this);
