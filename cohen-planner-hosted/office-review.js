'use strict';
const Time=require('./public/planner-time');
const Model=require('./public/model');
const {sales}=require('./public/family-office');
const money=n=>Math.round(Math.abs(n)).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const direction=n=>n<0?'down':'up';
const valid=Number.isFinite;
const change=n=>direction(n)+' '+money(n);
const diff=(a,b)=>valid(a)&&valid(b)?a-b:null;
const material=(d,min)=>valid(d)&&Math.abs(d)>=min;


// Only daily aggregates cross into the family brief. The feed receives none of them.
function snapshot(ctx,run=Model.run){
 const {accounts:a,P:p,today,sources,spending}=ctx,year=Time.year(today);
 const r=ctx.R.find(x=>x.yr===year);
 const complete=sources.accounts==='ok'&&a?.complete===true&&valid(a.netWorth);
 const months=spending?.completeMonths||[];
 const verified=sources.spending==='ok'&&months.length>=3&&valid(spending.monthlyExpense);
 const out={day:today,year,plan:ctx.baseline||'live',ideas:[],limits:[]};
 if(complete){
  out.worth=a.netWorth;
  out.outside=a.accessible;
  out.stripe=a.stripeVested;
  out.debt=a.debt;
  out.count=Object.values(a.byClass||{}).reduce((n,c)=>n+(c.accounts?.length||0),0);
  out.asOf=a.asOf?Time.day(a.asOf):null;
 }else out.limits.push('Balance coverage is incomplete. Changes in wealth are hidden.');
 if(verified){out.spend=spending.monthlyExpense;out.months=months.length;out.through=months.at(-1)}
 else out.limits.push('Spending comparisons need at least three verified months.');
 if(!r||p.planStartYear!==year||!valid(r.liq)){
  out.limits.push('Refresh the plan start year before comparing funding choices.');
  return out;
 }
 if(valid(r.incFull)&&valid(r.totEFull))out.margin=r.incFull-r.totEFull;
 out.budget=r.totEFull;
 out.pay=r.incFull;
 const floor=p.liquidReserveFloor??p.stripeLiquidFloor??500000;
 const alt=changes=>run({...p,...changes}).R.find(x=>x.yr===year);
 const idea=(type,title,text,open)=>out.ideas.push({type,title,text,open});
 if(!complete||p._annualStress||p._fiPrepared)return out;
 if(out.asOf!==today){
  out.limits.push('Opportunity tests need balances dated today.');
  return out;
 }
 const available=r.liq-floor;
 if(sales(r)>0){
  const frozen=alt({_annualStress:{[year]:{stripeSalesBlocked:true}}});
  if(frozen&&sales(frozen)===0&&valid(frozen.liq)){
   const room=frozen.liq-floor;
   if(room>=0&&r.liq>=0){
    idea('Funding','Test keeping '+money(sales(r))+' of Stripe',
     `Without further Stripe sales, cash and taxable investments would finish ${year} ${money(room)} above the reserve. ${frozen.sEnd>r.sEnd?'You would keep more exposure to Stripe. ':''}Check bills against cash on hand before relying on a year-end balance.`,'stripe');
   }else if(r.liq>=0){
    idea('Funding','Check cash before the next sale',
     `The plan sells ${money(sales(r))} of Stripe. Without those sales, ${frozen.liq<0?'the year ends '+money(frozen.liq)+' short':'spending stays funded but uses '+money(-room)+' of the reserve'}. Confirm the sale date against the next large payment.`,'stripe');
   }
  }
 }
 if(r.liq<0||!verified||available<0)return out;
 if(r.sRet>0&&p.stripePolicy!=='sell'&&!r.fiActive){
  const more=alt({stripePolicy:'sell'});
  const freed=more?.liq-r.liq,less=r.sEnd-more?.sEnd;
  if(freed>=1000&&less>0&&sales(more)>sales(r)&&valid(more.netWorth-r.netWorth)){
   const d=more.netWorth-r.netWorth;
   idea('Investments','What would diversifying change?',
    `Selling available new vests instead of holding them leaves ${money(less)} less in Stripe and ${money(freed)} more in cash and taxable investments at year-end. ${Math.abs(d)<1?'Modeled net worth is unchanged.':'Modeled net worth is '+change(d)+'.'} Confirm election dates and sale limits before making a change.`,'stripe');
  }
 }
 // A sensitivity, never an inference of individual contribution room from
 // household payroll. Compare full-year tax, even when balances start midyear.
 if(!r.fiActive&&valid(p.pretax401k)&&r.normCash>0&&out.margin-(r.dpOut||0)>=1000&&available>=1000&&
    spending.monthlyExpense*12<=r.totEFull&&Time.day(today)<year+'-12-31'){
  const higher=alt({pretax401k:p.pretax401k+1000});
  const deferred=r.tax-higher?.tax,cost=r.netTC-higher?.netTC;
  if(deferred>0&&cost>0&&Math.abs(deferred+cost-1000)<=3){
   idea('Tax planning','What if you deferred another $1,000?',
    `The ${year} model estimates ${money(deferred)} less current tax and ${money(cost)} less net compensation across cash and stock for a $1,000 increase in pre-tax contributions. Check each person’s remaining room and payroll cutoff. This estimates the current year only.`,'inputs');
  }
 }
 return out;
}

function compare(now,old){
 const changes=[];
 if(!old||old.day>=now.day)return changes;
 const add=(title,text,open)=>changes.push({title,text,open});
 if(now.year===old.year&&now.plan===old.plan){
  const m=diff(now.margin,old.margin),pay=diff(now.pay,old.pay),budget=diff(now.budget,old.budget);
  if(material(m,500)&&valid(pay)&&valid(budget)){
   const driver=Math.abs(pay)>Math.abs(budget)?'after-tax pay is '+change(pay):'planned spending is '+change(budget);
   add('Annual cash margin is '+change(m),
    `The largest change is that ${driver}. ${now.margin>=0?'Paychecks now leave '+money(now.margin):'Paychecks now fall '+money(now.margin)+' short'} before stock and closing payments.`,'budget');
  }
 }
 const spend=diff(now.spend,old.spend);
 if(now.months===old.months&&material(spend,100)){
  add('Monthly spending is '+change(spend),
    `The ${now.months}-month average is now ${money(now.spend)} through ${now.through}. ${now.through===old.through?'The same period was revised. Check imported transactions.':'The comparison includes newly verified months. Check one-time expenses before revising the budget.'}`,'spending');
 }
 const worth=diff(now.worth,old.worth);
 if(valid(worth)&&now.count!==old.count){
  add('The account list changed','Check which balances were included before comparing net worth.','overview');
 }else if(valid(worth)){
  const outside=diff(now.outside,old.outside),stripe=diff(now.stripe,old.stripe),debt=diff(old.debt,now.debt);
  if(valid(outside)&&valid(stripe)&&valid(debt)){
   const parts=[['Cash and taxable investments',outside],['Vested Stripe',stripe],['The impact of debt on wealth',debt],['Other assets',worth-outside-stripe-debt]].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
   if(material(worth,1000)||material(parts[0][1],1000)){
    const [label,d]=parts[0];
    add(Math.abs(worth)<1?'The mix of assets changed':'Net worth is '+change(worth),
     `${label} accounted for the largest move (${change(d)}). Transfers, contributions and prices can all move balances. This includes retirement accounts.`,'overview');
   }
  }
 }
 return changes;
}

// Shared across devices. Refreshes and feed reads never advance the comparison.
// Store a reference to the last opened daily brief, not a second balance history.
async function visit(db,now=Date.now(),record=true){
 const {isCurrent}=require('./daily-review');
 const row=(await db.query("SELECT id,completed_at,detection FROM briefings WHERE id LIKE 'daily_%' AND status='ready' ORDER BY generated_at DESC LIMIT 1")).rows[0];
 const data=row?.detection,current=data?.office;
 const live=!!current&&isCurrent(data.signal,row.completed_at,now);
 const day=Time.day(new Date(now));
 const receipt=(await db.query('SELECT read_at,read_for FROM office_activity WHERE read_at IS NOT NULL ORDER BY read_at DESC LIMIT 1')).rows[0];
 const result={checked:row?.completed_at||null,read:receipt?.read_at||null,
  readLatest:!!receipt?.read_for&&live&&+receipt.read_for===+row.completed_at,
  overdue:!receipt?.read_at||now-receipt.read_at.getTime()>36*3600000,live};
 if(!live)return result;
 const old=(await db.query(`SELECT b.detection->'office' AS prior FROM office_activity a
  JOIN briefings b ON a.brief_id=b.id WHERE a.day<$1 AND a.brief_id<>$2 ORDER BY a.day DESC LIMIT 1`,[day,row.id])).rows[0]?.prior;
 if(record)await db.query(`INSERT INTO office_activity(day,brief_id) VALUES($1,$2)
  ON CONFLICT(day) DO UPDATE SET brief_id=EXCLUDED.brief_id`,[day,row.id]);
 return {...result,day:current.day,plan:current.plan,previous:old?.day||null,changes:compare(current,old),
   ideas:current.ideas,limits:current.limits,partial:!!data.signal.coverageIssue,
   warnings:data.openKeys?.length||0};
}
async function readReceipt(db,checked){
 await db.query(`INSERT INTO office_activity(day,read_at,read_for) VALUES($1,NOW(),$2)
 ON CONFLICT(day) DO UPDATE SET read_at=NOW(),read_for=EXCLUDED.read_for`,[Time.day(),checked]);
}
module.exports={snapshot,compare,visit,readReceipt};
