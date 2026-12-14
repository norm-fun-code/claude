'use strict';
// Shared between the planner, the simulation worker and the daily review.
// Expenses, taxes, vesting, cash calls and sales always go through the same model.
(function(root){
 const sales=r=>(r.sSold||0)+(r.sHold||0);
 function compare(plan,other,start,end){
  const span=rows=>rows.filter(r=>r.yr>=start&&r.yr<=end);
  function score(rows){
   const relevant=span(rows),finish=relevant.at(-1);
   if(!finish||finish.yr!==end||relevant.some(r=>!Number.isFinite(r.liq+r.liquidAssets+r.netWorth)))throw Error('Incomplete projection');
   const low=relevant.reduce((a,b)=>a.liq<=b.liq?a:b);
   return {short:relevant.find(r=>r.liq<0)?.yr??null,low:low.liq,lowYear:low.yr,
    liquid:finish.liquidAssets,worth:finish.netWorth,stripe:finish.sEnd,
    sold:relevant.reduce((n,r)=>n+sales(r),0)};
  }
  const a=score(plan),b=score(other);
  return {a,b,end,sold:a.sold-b.sold,liquid:b.liquid-a.liquid,worth:b.worth-a.worth,stripe:b.stripe-a.stripe};
 }
 function careMonths(p,row){
  const age=row.yr-p.kid1Birth;
  const care=row.childEducation?.find(c=>c.child===1)?.care;
  if(!(care>0)||age<0||age>=p.kid1YeshivaStartAge)return null;
  const schedule=p.kid1CareSchedule;
  let months=0;
  for(let m=age*12;m<(age+1)*12;m++){
   if(!schedule?.length){if(m>=(p.childcareStartMonths||0))months++;continue}
   const phase=schedule.find(x=>x&&m>=x.fromMonth&&(x.untilMonth==null||m<x.untilMonth));
   if(phase&&(phase.monthly??phase.rateShare)>0)months++;
  }
  return months?{months,average:care/months}:null;
 }
 // Apply one named scenario only on an independent copy. The stress is a
 // conditional illustration. Its frequency is never used as an event probability.
 function scenario(p,start,kind){
  if(!['income','bear','expense','locked','combined'].includes(kind)||!Number.isInteger(start))throw Error('Unknown stress');
  const shock={},q={...p,_annualStress:shock};
  const combined=kind==='combined';
  const year=i=>shock[start+i]??={};
  if(kind==='income'||combined)year(0).normIncomeScale=0;
  if(kind==='locked'||combined)year(0).stripeSalesBlocked=year(1).stripeSalesBlocked=true;
  if(kind==='expense'||combined)year(0).surprise=25000;
  if(kind==='bear'||combined){
   [-.25,-.10,0].forEach((v,i)=>year(i).market=v);
   // Coupled loss on shares already held, against that year's projected mark.
   year(0).heldHaircut=.30;
  }
  return q;
 }
 function prepare(p,M,FI){
  return p.fiConfig?.enabled&&!p._fiPrepared?FI.prepare(p,M.run):p;
 }
 // Paired paths use the same random draws so the difference reflects the
 // household decision. A fixed seed makes a rerun on the same plan reproducible.
 function simulate(p,start,kind,goal,exRet,trials,M,FI,progress,real=false){
  const base=prepare(p,M,FI),alt=prepare(scenario(p,start,kind),M,FI);
  const sy=base.planStartYear||2026,ey=base.planEndYear||2058,vol=base.mcVol??.14;
  let seed=701203;
  const uniform=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)+.5)/4294967296;
  const sample=y=>{
   const f=base.fiConfig;
   const mean=f?.enabled&&y>=f.transitionYear&&Number.isFinite(f.portfolioReturn)?f.portfolioReturn:base.investReturn;
   const z=Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
   return Math.exp(Math.log1p(mean)-vol*vol/2+z*vol)-1;
  };
  const a={funded:0,reached:0},b={funded:0,reached:0};
  function score(q,returns,counts){
   const rows=M.run(q,returns).R;
   if(!rows.length||rows.some(r=>!Number.isFinite(r.netWorth+r.liq)))throw Error('Invalid simulation');
   if(rows.some(r=>r.liq<0))return;
   counts.funded++;
   // Use the same target definition as Life paths, even before the shock.
   if(rows.some(r=>(exRet?r.nw:r.netWorth)/(real?(1+(base.expenseInflation??.03))**(r.yr-sy):1)>=goal))counts.reached++;
  }
  for(let i=0;i<trials;i++){
   const returns=Array.from({length:ey-sy+1},(_,j)=>sample(sy+j));
   score(base,returns,a);score(alt,returns,b);
   if((i+1)%25===0)progress?.(i+1);
  }
  return {a,b,trials,ey,vol,goal,exRet,real,sy};
 }
 const api={sales,compare,scenario,careMonths,simulate,prepare};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FamilyOffice=api;
})(typeof window!=='undefined'?window:this);
