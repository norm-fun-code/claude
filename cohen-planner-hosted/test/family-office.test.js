import {describe,it,expect} from 'vitest';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const M=require('../public/model'),FI=require('../public/financial-independence');
const Office=require('../public/family-office'),Daily=require('../daily-review');
const src=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const p={...vm.runInNewContext('('+src.match(/const D=(\{[\s\S]*?\n\});/)[1]+')'),planStartYear:2026,planEndYear:2035};
describe('Annual stories',()=>{
 it('respects the actual number of paid care months',()=>{
  const plan={kid1Birth:2027,kid1YeshivaStartAge:3,kid1CareSchedule:[{fromMonth:8,untilMonth:18,monthly:3800}]};
  const year=yr=>Office.careMonths(plan,{yr,childEducation:[{child:1,care:15200}]});
  expect(year(2027)).toEqual({months:4,average:3800});
  expect(year(2028).months).toBe(6);
  expect(year(2029)).toBeNull();
 });
 it('isolates shocks, including the expense, from the saved plan',()=>{
  const A=M.run(p).R,B=M.run(Office.scenario(p,2027,'expense')).R;
  expect(A[0].liq).toBe(B[0].liq);
  expect(B[1].totEFull-A[1].totEFull).toBe(25000);
  expect(B[2].totEFull).toBe(A[2].totEFull);
  const C=M.run(Office.scenario(p,2027,'combined')).R;
  for(const r of C.slice(1,3))expect(Office.sales(r)).toBe(0);
  expect(C[1].sEnd).toBeLessThanOrEqual(A[1].sEnd);
  expect(p._annualStress).toBeUndefined();
 });
 it('pairs identical paths and reruns reproducibly',()=>{
  const seen=[];
  const model={run:(q,returns)=>{seen.push(returns);return M.run(q,returns)}};
  const sim=()=>Office.simulate(p,2027,'income',5000000,true,4,model,FI);
  const a=sim();
  expect(seen[0]).toEqual(seen[1]);
  expect(seen[0]).not.toEqual(seen[2]);
  expect(sim()).toEqual(a);
  expect(a.b.reached).toBeLessThanOrEqual(a.b.funded);
 });
 it('includes a one-time bill once when independence freezes spending',()=>{
  const q={...p,fiConfig:{enabled:true,transitionYear:2027}};
  const year=x=>M.run(Office.prepare(x,M,FI)).R[1];
  expect(year(Office.scenario(q,2027,'expense')).totEFull-year(q).totEFull).toBe(25000);
 });
});
const ctx={today:'2026-12-13',P:{planStartYear:2026,housingMode:'rent',liquidReserveFloor:500000},
 R:[{yr:2026,liq:250000,sEnd:0,nw:250000}],sources:{plan:'ok',accounts:'ok',spending:'ok'}};
describe('Private daily checks',()=>{
 it('alerts once, respects dismissal and escalates a real shortfall',()=>{
  const first=Daily.review(ctx,{}).detection;
  expect(first.signal.status).toBe('review');
  expect(Daily.review(ctx,{},first).detection.signal.status).toBe('quiet');
  expect(Daily.review(ctx,{[first.priorities[0].key]:{state:'dismissed'}}).detection.signal.status).toBe('quiet');
  const urgent=Daily.review({...ctx,P:{housingMode:'rent'},R:[{yr:2026,liq:-10}]},{},first);
  expect(urgent.detection.signal.status).toBe('urgent');
  expect(Daily.review({...ctx,sources:{plan:'ok'}},{},first).detection.signal.status).toBe('incomplete');
 });
 it('waits for a successful sync, then persists once and logs no financial details',async()=>{
  const clock=()=>Date.parse('2026-12-13T18:00:00Z');
  const log=[],writes=[];
  let success=null;
  const jobs={status:async()=>({lastSuccessAt:success})};
  const db={query:async(sql,args)=>{if(sql.startsWith('INSERT'))writes.push(args);return {rows:[],rowCount:1}}};
  const service=Daily.createReview({db,context:async()=>ctx,jobs,clock,notify:s=>log.push(s)});
  await service.tick();await service.tick();
  expect(log).toEqual(['COHEN_CHECK_V1 2026-12-13 unavailable paused']);
  success=new Date(clock()).toISOString();
  await service.tick();await service.tick();
  expect(writes).toHaveLength(1);
  expect(log[1]).toMatch(/^COHEN_CHECK_V1 2026-12-13 review [a-f0-9]{14}$/);
  expect(log).toHaveLength(2);
 });
 it('exposes only the time, status, coverage and approved topics',async()=>{
  const date=new Date();
  const db={query:async()=>({rows:[{completed_at:date,signal:{scope:'calendar-v1',year:require('../public/planner-time').year(date),status:'review',topics:['concentration','secret'],amount:987654}}]})};
  expect(await Daily.latest(db)).toEqual({checkedAt:date.toISOString(),status:'review',topics:['concentration'],coverageIssue:false,baseline:'live'});
  expect(await Daily.latest({query:async()=>({rows:[]})})).toEqual({status:'unavailable'});
 });
});

it('uses a unique saved Base when the household has only a selected what-if',async()=>{
 const testCase={name:'Base case',params:{...p,investReturn:.06}};
 const db={query:async()=>({rows:[testCase,{name:'Optimistic',params:{investReturn:.14}}]})};
 const selected={P:{...p,investReturn:.14},activeScenarioIdx:1};
 const result=await Daily.baseline(db,selected);
 expect(result.source).toBe('base');
 expect(result.plan.investReturn).toBe(.06);
 expect(M.run(result.plan).R[0].netWorth).toBeTypeOf('number');
 expect((await Daily.baseline(db,{...selected,livePlanParams:p})).source).toBe('live');
 expect(await Daily.baseline({query:async()=>({rows:[testCase,testCase]})},selected)).toBeNull();
});
it('runs after the core sync even when separate holdings detail is unavailable',async()=>{
 const now='2026-12-13T15:00:00Z',source={ok:true,asOf:now},log=[];
 const service=Daily.createReview({clock:()=>Date.parse(now),notify:m=>log.push(m),
  context:async()=>ctx,db:{query:async()=>({rows:[],rowCount:1})},
  jobs:{status:async()=>({sources:{balances:source,transactions:source,holdings:{ok:false}}})}});
 await service.tick();
 expect(log[0]).toContain('2026-12-13 review');
});

const Advice=require('../public/advice');
describe('Advisor and Overview share calendar-year evidence',()=>{
 it('uses actual paid months and distinguishes a margin from an extra bill',()=>{
  const plan={...p,kid1Birth:2027,kid1YeshivaStartAge:3,kid1CareSchedule:[{fromMonth:8,untilMonth:18,monthly:3800}]};
  const row={yr:2027,incFull:227264,totEFull:212000,childEducation:[{child:1,care:15200}]};
  const note=Advice.cash(plan,row);
  expect(note).toMatchObject({monthly:1272,margin:15264,extra:3800,care:{months:4}});
  expect(note.story).toContain('$11,464');
  expect(note.story).not.toContain('closing');
  expect(Advice.cash(plan,{...row,dpOut:30000}).story).toContain('$14,736');
  expect(Advice.cash(plan,{...row,incFull:190000}).story).toContain('$1,833');
 });
 it('uses the same purchase date comparison and keeps changes off the plan',()=>{
  const plan={...p,housingMode:'buy',homePurchaseYear:2030,startingLiquid:1500000};
  const old=JSON.stringify(plan),R=M.run(plan).R;
  const report=Advice.review(plan,R,2027,M.run);
  const after=M.run({...plan,homePurchaseYear:2032}).R.find(x=>x.yr===2032);
  const home=report.notes.find(n=>n.id==='home');
  expect(home.facts[1][1]).toEqual('$'+Math.round(after.liquidAssets).toLocaleString('en-US'));
  expect(JSON.stringify(plan)).toEqual(old);
  expect(JSON.stringify(report)).not.toMatch(/NaN|undefined/);
 });
 it('elevates an unfunded year even if ending assets recover',()=>{
  const rows=[{yr:2027,incFull:1,totEFull:2,liq:-1},{yr:2028,liq:1e6}];
  expect(Advice.review({housingMode:'rent'},rows,2027,M.run).notes[0].id).toBe('gap');
 });
 it('signals a due decision once without disclosing its title',()=>{
  const c={...ctx,decisions:[{id:'test',title:'Private note',reviewBy:ctx.today}],R:[{yr:2026,liq:900000}]};
  const a=Daily.review(c,{}).detection;
  expect(a.signal).toMatchObject({status:'review',topics:['decisionReview']});
  expect(JSON.stringify(a.signal)).not.toContain('Private note');
  expect(Daily.review(c,{},a).detection.signal.status).toBe('quiet');
 });
});

const Monitors=require('../public/monitors');
describe('Watchlist and private daily review share one Eastern calendar year',()=>{
 const later={yr:2032,liq:-500000,sPct:.8,dpOut:750000};
 const safe={yr:2026,liq:700000,nw:1000000,sPct:.1};
 const plan={...ctx.P,housingMode:'buy',homePurchaseYear:2032,homePrice:2e6,concentrationThreshold:.35};
 const long={...ctx,P:plan,R:[safe,later],decisions:[{id:'home',title:'2032 purchase',
  reconsiderWhen:[{metric:'liquidFloor',op:'lt',value:0},{metric:'homePrice',op:'gt',value:1e6}]}]};
 it('excludes future home, concentration and reserve breaches from all alert surfaces',()=>{
  expect(Monitors.detect(long).alerts.length).toBeGreaterThan(1);
  const d=Daily.review(long,{}).detection;
  expect(d.signal.status).toBe('quiet');
  expect(JSON.stringify(d)).not.toContain('2032');
  expect(d.openKeys).toEqual([]);
 });
 it('preserves the current warning even when a later year is much worse',()=>{
  const d=Daily.review({...long,R:[...ctx.R,later]},{}).detection;
  expect(d.signal.status).toBe('review');
  expect(d.priorities[0].year).toBe(2026);
  expect(d.priorities[0].severity).toBe('warning');
 });
 it('keeps imminent closings and ignores completed quarters',()=>{
  const home={...ctx,P:{...plan,homePurchaseYear:2026,homePurchaseQuarter:4},R:[{...safe,dpOut:750000}],
   liquidity:{purchaseQuarter:p=>p.homePurchaseQuarter,fundingCheck:()=>({fundable:false,shortfall:200000,available:550000,fromStripe:0})}};
  expect(Daily.review(home,{}).detection.signal.status).toBe('urgent');
  expect(Daily.review({...home,P:{...home.P,homePurchaseQuarter:3}},{}).detection.signal.status).toBe('quiet');
 });
 it('rolls over at New York midnight and never substitutes a later year for missing data',()=>{
  const c={...long,R:[safe,{yr:2027,liq:-20}],taxPlan:{quarterlyPayment:1000},decisions:[]};
  expect(Monitors.current({...c,today:'2027-01-01T04:59:59Z'}).alerts).toHaveLength(0);
  expect(Monitors.current({...c,today:'2027-01-01T05:00:00Z'}).alerts[0].year).toBe(2027);
  expect(Daily.review({...c,R:[later]},{}).detection.signal.status).toBe('incomplete');
 });
 it('blocks obsolete, stale and prior-calendar-year briefings',async()=>{
  const now=Date.parse('2027-01-01T05:00:00Z');
  const s=Daily.review(ctx,{}).detection.signal;
  expect(Daily.isCurrent(s,new Date(now-1000),now)).toBe(false);
  expect(Daily.isCurrent(s,new Date(now-37*3600000),now-60000)).toBe(false);
  const db={query:async()=>({rows:[{completed_at:new Date(),signal:{status:'urgent'}}]})};
  expect(await Daily.latest(db)).toEqual({status:'unavailable'});
 });
 it('puts a due review ahead of a year-end observation with the same severity',()=>{
  const a=[{key:'later',severity:'info',year:2026},{key:'due',severity:'info',dueDate:ctx.today}];
  expect(Monitors.prioritize(a,{},{today:ctx.today}).priorities[0].key).toBe('due');
 });
});
describe('Opportunity comparisons and purchasing power',()=>{
 it('rechecks the later closing under the same sales pause without editing the original',()=>{
  const q={...p,startingLiquid:900000,homePurchaseYear:2030,housingMode:'buy',planEndYear:2058};
  const saved=JSON.stringify(q);
  const out=Advice.scan(q,M.run(q).R,2027,M.run);
  expect(out.pause.gap).toBeTruthy();
  expect(out.options.find(o=>o.label==='Buy in 2032')).toMatchObject({pass:true,pause:{sales:0,gap:null}});
  expect(JSON.stringify(q)).toEqual(saved);
 });
 it('limits one-offs to annual cash and rejects an option with a later shortfall',()=>{
  const q={housingMode:'rent',liquidReserveFloor:500};
  const run=x=>({R:[2027,2028,2029].map(yr=>({yr,incFull:10000,totEFull:3000,
   liq:x.headroomShift>=5000&&yr===2029?-1000:10000,liquidAssets:10000,netWorth:10000}))});
  const out=Advice.scan(q,run(q).R,2027,run);
  expect(out.best).toBe('$2,500 once');
  expect(out.options.at(-1)).toMatchObject({cost:5000,pass:false});
 });
 it('matches inflation and retirement settings for goals',()=>{
  const model={run:()=>({R:[{yr:2027,netWorth:110,nw:90,liq:20}]})};
  const sim=(real,exRet)=>Office.simulate({...p,expenseInflation:.2},2027,'expense',100,exRet,1,model,FI,null,real).a;
  expect(sim(false,false).reached).toBe(1);
  expect(sim(true,false).reached).toBe(0);
  expect(sim(false,true).reached).toBe(0);
 });
});

it('keeps brokerage basis separate from Stripe in the closing check',()=>{
 const outputs=[];
 const liquidity={purchaseQuarter:()=>4,fundingCheck:(input,p)=>{
  outputs.push([input.otherCash,p.costBasisPct]);
  return {fundable:true,fromStripe:0,available:input.otherCash};
 }};
 for(const costBasisPct of [.5,.75])Monitors.current({...ctx,liquidity,
  P:{...ctx.P,housingMode:'buy',homePurchaseYear:2026,startingLiquid:600000,startingStripeEquity:100000,
   stripeStartingBasisPct:.8,costBasisPct,capGainsTaxRate:.2},
  R:[{yr:2026,liq:600000,dpOut:10000}]});
 expect(outputs).toEqual([[90000,.8],[95000,.8]]);
});
