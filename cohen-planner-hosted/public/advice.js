'use strict';
// Every number in a note is reproducible by the assistant's read-only tool.
// All alternatives use copies. Points in time below refer to calendar year ends.
(function(root){
 const office=typeof module!=='undefined'&&module.exports?require('./family-office'):root.FamilyOffice;
 const usd=n=>Math.round(n).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
 const difference=n=>Math.abs(n)<1?'unchanged':usd(Math.abs(n))+(n>0?' higher':' lower');
 const remaining=n=>n>0?usd(n):n<0?'a '+usd(-n)+' gap':'nothing left over';
 function cash(p,row){
  const year=row.yr,margin=row.incFull-row.totEFull,care=office.careMonths(p,row);
  const first=care&&care.months<12&&year===p.kid1Birth;
  const extra=first?Math.round(care.average):null;
  const closing=row.dpOut||0;
  const monthly=Math.round(Math.abs(margin)/12);
  const title=closing?`How much does the ${year} closing require?`:margin===0?`Paychecks just cover the ${year} budget`:
   margin<0?`The ${year} budget needs ${usd(-margin)} beyond paychecks`:
   first?`After childcare, ${usd(margin)} left in ${year}`:`${usd(margin)} left after ${year} spending`;
  const costs=first?` including ${care.months===1?'one month':care.months+' months'} of childcare at ${usd(extra)} a month on average`:'';
  const story=`You expect ${usd(row.incFull)} in take-home pay and ${usd(row.totEFull)} in spending${costs}.`;
  const note=closing?` Closing takes another ${usd(closing)}, leaving ${remaining(margin-closing)} before stock or savings.`:
    margin<0?` That’s ${usd(monthly)} a month on average to cover with stock or savings.`:
    margin===0?' That leaves no room for extra costs before stock.':
    first?` One extra month at that rate would leave ${remaining(margin-extra)} for the year, before stock.`:
    ` That leaves ${usd(monthly)} a month on average before counting Stripe shares.`;
  return {year,margin,monthly,closing,extra,care:care||null,title,story:story+note};
 }
 // Compare the same sales freeze across all candidates. A later purchase
 // must still occur inside the freeze, and every projection runs to the end.
 function scan(p,rows,year,run){
  const end=rows.at(-1).yr;
  if(typeof run!=='function'||year>=end||p._fiPrepared||p._annualStress||p.headroomShift)return null;
  const start=rows.find(r=>r.yr===year);
  if(!start||start.stubFrac<1||rows.some(r=>r.liq<0))return null;
  const buy=p.homePurchaseYear;
  const housing=p.housingMode!=='rent'&&buy>=year&&buy<=year+5&&buy<end&&rows.some(r=>r.yr===buy&&r.dpOut>0);
  const until=housing?Math.min(end,buy+2):year+1;
  const freeze=Object.fromEntries(Array.from({length:until-year+1},(_,i)=>[year+i,{stripeSalesBlocked:true}]));
  const sales=rs=>rs.filter(r=>r.yr>=year&&r.yr<=until).reduce((n,r)=>n+office.sales(r),0);
  const floor=r=>p.fiConfig?.enabled&&r.yr>=p.fiConfig.transitionYear?
    (p.fiConfig.reserve??p.liquidReserveFloor??500000)*(1+(p.expenseInflation??0))**(r.yr-rows[0].yr):p.liquidReserveFloor??p.stripeLiquidFloor??500000;
  const score=rs=>{
   if(rs.length!==rows.length||rs.some((r,i)=>r.yr!==rows[i].yr||!Number.isFinite(r.liq+r.netWorth+r.liquidAssets)))throw Error('Incomplete alternative');
   const future=rs.filter(r=>r.yr>=year);
   const low=future.reduce((a,b)=>a.liq<=b.liq?a:b);
   return {gap:rs.find(r=>r.liq<0)?.yr||null,low:low.liq,lowYear:low.yr,sales:sales(rs),
    free:Math.min(...future.map(r=>r.liq-floor(r))),worth:future.find(r=>r.yr===until).netWorth};
  };
  const blocked=q=>score(run({...q,_annualStress:freeze}).R);
  const normal=score(rows),pause=blocked(p);
  if(pause.sales!==0)return null;
  const options=[];
  function test(label,changes,cost){
   const q={...p,...changes};
   const a=score(run(q).R),b=blocked(q);
   const pass=!a.gap&&!b.gap&&b.sales===0;
   options.push({label,cost,normal:a,pause:b,pass});
  }
  const through=year+'–'+until;
  const facts=[['Stripe sales in plan · '+through,usd(normal.sales)],['Without sales',pause.gap?'Gap in '+pause.gap:'Funded to '+end]];
  let title,story,action,best;
  const reserveTest=!pause.gap&&pause.free<0&&normal.free>=0;
  if(pause.gap||reserveTest){
   if(housing)for(const wait of [1,2]){
    if(buy+wait<=until)test('Buy in '+(buy+wait),{homePurchaseYear:buy+wait});
   }
   // Only reduce spending before the cash call. Do not implicitly assume
   // permanently lower lifestyle costs or a raise to close a one-time gap.
   const to=Math.min((housing?buy:pause.gap||pause.lowYear)-1,year+2);
   if(to>=year)for(const cut of [250,500,1000]){
    if(rows.some(r=>r.yr>=year&&r.yr<=to&&r.livFull<cut*12*(1+(p.expenseInflation||0))**(r.yr-year)))continue;
    test(usd(cut)+'/mo less in '+(year===to?year:year+'–'+to),{headroomFrom:year,headroomTo:to,headroomShift:-cut*12},cut);
   }
   if(!options.length)return null;
   if(reserveTest)for(const x of options)x.pass=x.pass&&x.pause.free>=0&&x.normal.free>=0;
   best=options.find(x=>x.pass&&x.cost)||options.find(x=>x.pass);
   title=best?best.cost?'A temporary cut could protect your plans':'A later closing could reduce reliance on Stripe':'Where the plan needs a tender';
   story=`Your plan covers spending. If Stripe sales stop for ${through}, the first gap appears in ${pause.gap}.`;
   if(reserveTest){
    title='How much of your reserve would you use?';
    story=`If Stripe sales pause for ${through}, spending stays funded through ${end}. At its lowest, the balance outside Stripe falls ${usd(-pause.free)} below your planned reserve.`;
    action=best?`${best.label}. That keeps the reserve intact in both tests. Compare that trade-off with using some of the reserve.`:'Every alternative tested uses some of the reserve. Decide how much of that buffer you want to protect before changing the plan.';
   }else if(best){
    story+=` With one change, spending stays funded through ${end} even during that pause.`;
    action=`${best.label}. ${best.cost?'That’s the smallest temporary cut tested that works.':'That’s the earliest later date tested that works.'} ${best.pause.free<0||best.normal.free<0?'At least one test still uses part of your reserve.':'The modeled reserve holds.'}`;
   }else action='None of the changes tested covers every year without those sales. Confirm the sale dates before committing to a large payment.';
  }else{
   const margin=start.incFull-start.totEFull-(start.dpOut||0);
   const choices=[1000,2500,5000,10000,15000,25000].filter(x=>x<=margin);
   if(!choices.length||normal.free<0||pause.free<0)return null;
   for(const amount of choices){
    test(usd(amount)+' once',{headroomFrom:year,headroomTo:year,headroomShift:amount},amount);
    const last=options.at(-1);
    last.pass=last.pass&&last.normal.free>=0&&last.pause.free>=0&&last.normal.sales<=normal.sales;
   }
   best=options.filter(x=>x.pass).at(-1);
   if(!best)return null;
   title=`Room for a one-time ${usd(best.cost)} expense`;
   story=`Your ${year} paychecks could cover that extra cost, leaving ${usd(margin-best.cost)} before stock. Even if Stripe sales pause for ${through}, the model covers every year through ${end} and keeps your reserve intact.`;
   action=`Treat this as flexibility for a one-off need. A recurring commitment would need its own test. Check when the cash arrives before paying a deposit.`;
   facts.push(['Cash margin before extra cost',usd(margin)]);
  }
  if(best){
   facts.push(['Lowest balance outside Stripe during or after pause',usd(best.pause.low)+' in '+best.pause.lowYear],
    ['Net worth change in '+until+' with usual sales',difference(best.normal.worth-normal.worth)]);
  }
  return {id:'opportunity',label:'Opportunities',title,story,action,facts,year,end,until,normal,pause,options,best:best?.label||null,
   method:`Illustration in nominal dollars. The same ${through} sales pause applies to every alternative. All years through ${end} must be funded. ${pause.gap||reserveTest?'Temporary spending changes grow with inflation until the end of the period shown. Purchase price and down payment percentage stay fixed.':'One-time amounts are capped at the year’s cash margin and $25,000. The reserve must hold with and without the pause. The largest passing amount tested is shown.'} Timing within a year can still matter.`,
   prompt:`Explain the opportunity shown for ${year}. Compare the alternatives in family_review with and without the ${through} Stripe sales pause. What would change your recommendation?`};
 }

 function review(p,R,year,run){
  const row=R.find(x=>x.yr===year);
  if(!row||![row.totEFull,row.incFull,row.liq].every(Number.isFinite))throw Error('No complete plan for that year');
  const c=cash(p,row),end=R.at(-1).yr,notes=[];
  const future=R.filter(r=>r.yr>=year);
  const gap=future.find(r=>r.liq<0);
  const add=(id,label,title,story,action,facts,prompt)=>notes.push({id,label,title,story,action,facts,prompt});
  if(gap){
   const short=usd(-gap.liq);
   add('gap','Shortfall',`${gap.yr} is the first year the plan can’t fund`,
    `After modeled sales and withdrawals, ${short} is still missing.${gap.dpOut?' The home purchase needs '+usd(gap.dpOut)+' at closing that year.':''}`,
    'Start with the first uncovered year. Check which payments fall due before funds arrive.',
    [['First shortfall',short],['Planned spending',usd(gap.totEFull)],['Closing',usd(gap.dpOut||0)]],
    `What is driving the ${gap.yr} shortfall? Compare two feasible ways to close it and show which still protects later years.`);
  }
  const next=future[1];
  const careMore=next&&next.ccFull>row.ccFull&&c.care&&c.care.months<12;
  const after=c.margin-c.closing;
  const follow=careMore?`Childcare rises by ${usd(next.ccFull-row.ccFull)} in ${next.yr}. After spending, paychecks would leave ${remaining(next.incFull-next.totEFull)} before stock${next.dpOut?' and closing':''}.`:'';
  const action=after<0?'Check when the payments fall due against the next opportunity to sell shares.':after===0?'Identify a source for unexpected costs before adding a fixed bill.':
   c.extra?`${after>=c.extra?'Keep '+usd(c.extra)+' available until you settle on a start date. That gives you the option to start earlier without counting on a Stripe sale.':'Confirm the start date before committing. One extra month would use more than the available cash margin.'}`:
   'Check the next year’s recurring bills before committing this surplus.';
  add('cash',c.extra?'Childcare':'Cash flow',c.extra?'What if care starts a month earlier?':`How far will ${year} paychecks go?`,
    (c.extra&&!c.closing?
     `The budget already includes ${c.care.months===1?'one month':c.care.months+' months'} of care. One more at ${usd(c.extra)} would ${c.margin>=c.extra?'reduce the cash cushion from '+usd(c.margin)+' to '+usd(c.margin-c.extra):'leave a '+usd(c.extra-c.margin)+' gap before stock'}.`:c.story)+(follow?' '+follow:''),action,
    [['After-tax cash',usd(row.incFull)],['Spending',usd(row.totEFull)],['Before stock and closing',usd(c.margin)],
    ...(c.closing?[['After closing',usd(after)]]:[]),...(c.extra?[['With extra care',usd(after-c.extra)]]:[])],
    c.extra?`What would starting childcare a month earlier change for us in ${year}? Compare the annual cash cushion with ${year+1} and separate recurring costs from one-time expenses.`:
    `In ${year}, what is the biggest pressure on paychecks? Explain the change from the prior year and what we could adjust before selling shares.`);
  const buy=p.homePurchaseYear;
  if(p.housingMode!=='rent'&&buy>=year&&buy+2<=end&&future.some(r=>r.yr===buy&&r.dpOut>0)){
   const later=buy+2;
   const alternative=run({...p,homePurchaseYear:later}).R;
   const comparison=office.compare(R,alternative,year,later);
   const early=alternative.find(r=>r.yr===buy).liquidAssets-R.find(r=>r.yr===buy).liquidAssets;
   const sold=comparison.sold;
   const sale=Math.abs(sold)<1?'Stripe sales stay the same':`You sell ${usd(Math.abs(sold))} ${sold>0?'less':'more'} Stripe`;
   const short=alternative.find(r=>r.yr>=year&&r.liq<0);
   const choose=short?`Waiting leaves a funding gap in ${short.yr}. Test a lower purchase price before relying on timing.`:
    gap?`The later purchase covers spending through ${end}. Check how the extra years of renting fit the family’s plans.`:
    comparison.worth<0?'Waiting costs you projected net worth. I’d delay only if the extra time or cash flexibility matters more.':
    comparison.liquid>0&&comparison.worth>0?`I’d favor ${later} if two more years of renting work for the family. Both dates cover spending, but waiting keeps more wealth available after closing.`:
    `Both dates cover projected spending. Decide whether the flexibility before ${later} is worth the extra time renting.`;
   add('home','Home',`Buy in ${buy} or wait until ${later}?`,
    `Waiting leaves liquid assets ${difference(early)} at the end of ${buy}. By the end of ${later}, when you own the home either way, liquid assets are ${difference(comparison.liquid)} and total net worth is ${difference(comparison.worth)}. ${sale} through ${later}.`,
    choose,[[`${later} liquid assets`,usd(comparison.a.liquid)],['If you wait',usd(comparison.b.liquid)],['Net worth change incl. retirement',usd(comparison.worth)]],
    `Compare buying in ${buy} with waiting until ${later}. What changes in Stripe sales, liquid assets and net worth once both plans own the home? What would make you favor the other date?`);
  }
  const sale=future.find(r=>office.sales(r)>0);
  if(sale&&sale.yr<end){
   const start=sale.yr,finish=start+1;
   const blocked=run(office.scenario(p,start,'locked')).R;
   const span=blocked.filter(r=>r.yr>=start&&r.yr<=finish);
   const low=span.reduce((a,b)=>a.liq<=b.liq?a:b);
   const first=span.find(r=>r.liq<0);
   const planned=future.filter(r=>r.yr>=start&&r.yr<=finish).reduce((sum,r)=>sum+office.sales(r),0);
   const reserve=p.liquidReserveFloor??p.stripeLiquidFloor;
   const timing=first?first.dpOut?`Check the sale window before committing to the ${first.yr} closing. Moving the purchase is one way to test the timing risk.`:
    `To cover ${first.yr} without a sale, identify ${usd(-first.liq)} of other funds or spending that can wait.`:
    reserve>0?low.liq<reserve?`The balance dips ${usd(reserve-low.liq)} below your reserve in ${low.yr}. Check the timing of large bills before relying on this buffer.`:
    `The lowest year-end balance is ${usd(low.liq-reserve)} above your reserve. Check the dates of large bills before assuming that cash is available all year.`:
    'Check when large bills fall due. This test covers annual funding, so it cannot confirm the cash will be available on a particular day.';
   const danger=first&&!future.some(r=>r.yr<=first.yr&&r.liq<0);
   add('stripe','Stripe',`Could you go two years without selling Stripe?`,
     `The plan sells ${usd(planned)} of Stripe across ${start} and ${finish}. With both years blocked, ${first?'spending falls short by '+usd(-first.liq)+' in '+first.yr:'cash and taxable investments outside Stripe reach a low of '+usd(low.liq)+' in '+low.yr+'. Both years stay funded'}.`,
     timing,
     [['First sale year',String(start)],['Planned sales',usd(planned)],['Low outside Stripe',usd(low.liq)],...(reserve>0?[['Reserve target',usd(reserve)]]:[])],
     `Test no Stripe sales in ${start} and ${finish}. Which household commitment depends most on a tender, and what is the first decision we should revisit?`);
   if(danger&&!gap)notes.unshift(notes.pop());
  }else if(row.sEnd>0){
   const loss=usd(row.sEnd*.30);
   add('stripe','Stripe','How exposed is the family to Stripe?',
    `A 30% drop in the projected year-end position alone would reduce ${year} liquid assets by ${loss} before taxes. This illustration leaves other assets unchanged.`,
    'Match upcoming payments to assets available on their due dates. Vested Stripe counts as liquid, but sale windows still matter.',
    [['Vested Stripe',usd(row.sEnd)],['Liquid assets',usd(row.liquidAssets)],['Illustrative loss',loss]],
    `Which upcoming payments depend on Stripe in ${year}? Show the effect of a 30% lower year-end position separately from changes to new grants.`);
  }
  if(!gap&&typeof run==='function'){
   const extra=scan(p,R,year,run);
   if(extra)notes.splice(extra.pause.gap?0:1,0,extra);
  }
  return {year,notes};
 }
 const api={cash,review,scan};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FamilyAdvice=api;
})(typeof window!=='undefined'?window:this);
