import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const office=require('../office-review'),daily=require('../daily-review'),model=require('../public/model');
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const today='2026-12-14',stamp=new Date(today+'T12:00:00Z');
const p={...vm.runInNewContext('('+html.match(/const D=(\{[\s\S]*?\n\});/)[1]+')'),
 planStartYear:2026,planEndYear:2035,startingLiquid:900000,homePurchaseYear:2030,observedOn:today};
function context(overrides={}){
 const P={...p,...overrides};
 return {P,R:model.run(P).R,today,sources:{plan:'ok',spending:'ok',accounts:'ok'},
  spending:{completeMonths:['2026-09','2026-10','2026-11'],monthlyExpense:5000},
  accounts:{netWorth:1e6,accessible:9e5,stripeVested:1e5,debt:0,complete:true,asOf:today,
    byClass:{cash:{accounts:[{id:'private-test-account'}]}}}};
}
describe('Daily family review',()=>{
 it('prices opportunities with the engine and leaves the plan and account identifiers alone',()=>{
  const c=context(),before=JSON.stringify(c);
  const s=office.snapshot(c);
  expect(JSON.stringify(c)).toEqual(before);
  expect(JSON.stringify(s)).not.toContain('private-test-account');
  const tax=s.ideas.find(i=>i.type==='Tax planning');
  const higher=model.run({...p,pretax401k:p.pretax401k+1000}).R[0];
  expect(tax.text).toContain('$'+(c.R[0].tax-higher.tax));
  expect(tax.text).toContain('$'+(c.R[0].netTC-higher.netTC));
  expect(s.ideas.some(i=>i.type==='Investments')).toBe(true);
  const other=office.snapshot(context({stripePolicy:'sell'}));
  expect(other.ideas.some(i=>i.type==='Funding')).toBe(true);
  expect(other.ideas.some(i=>i.type==='Investments')).toBe(false);
 });
 it('suppresses unsubstantiated opportunities and out-year results',()=>{
  const c=context();
  expect(office.snapshot({...c,accounts:{...c.accounts,complete:false}}).ideas).toEqual([]);
  expect(office.snapshot({...c,accounts:{...c.accounts,asOf:'2026-12-13'}}).ideas).toEqual([]);
  expect(office.snapshot({...c,R:c.R.slice(1)}).ideas).toEqual([]);
  expect(office.snapshot({...c,sources:{...c.sources,spending:'partial'}}).ideas).toEqual([]);
 });
 it('distinguishes transfers from returns and avoids comparing unmatched spending windows or scenarios',()=>{
  const old={...office.snapshot(context()),day:'2026-12-01'};
  const now={...old,day:today,outside:old.outside-7000,stripe:old.stripe+7000,spend:5300,budget:old.budget+5000,margin:old.margin-5000};
  expect(office.compare(now,old).map(x=>x.open)).toEqual(['budget','spending','overview']);
  expect(office.compare(now,old)[2].title).toContain('mix');
  expect(office.compare({...now,months:4,plan:'base'},old)).toHaveLength(1);
  expect(office.compare({...now,count:3},old).at(-1).title).toContain('account list');
  expect(office.compare(now,null)).toEqual([]);
  expect(office.compare(now,now)).toEqual([]);
 });
 it('does not expose comparisons or advance a checkpoint on stale checks, Watchlist reads or a failed feed',async()=>{
  const c=context(),d=daily.review(c,{}).detection;
  d.office=office.snapshot(c);
  const calls=[];
  const db={query:async(sql,args)=>{
   if(sql.startsWith('INSERT'))calls.push(args);
   if(sql.startsWith('SELECT id'))return {rows:[{completed_at:stamp,id:'daily_check',detection:d}]};
   if(sql.startsWith('SELECT read_at'))return {rows:[{read_at:stamp,read_for:stamp}]};
   return {rows:[]};
  }};
  expect(await office.visit(db,+stamp,false)).toMatchObject({live:true,readLatest:true,previous:null});
  expect((await office.visit(db,+stamp+37*3600000)).ideas).toBeUndefined();
  expect(calls).toHaveLength(0);
  await office.visit(db,+stamp);
  expect(calls).toEqual([[today,'daily_check']]);
  await office.readReceipt(db,stamp.toISOString());
  expect(calls[1][1]).toBe(stamp.toISOString());
 });
 it('retries an unread warning and quiets it after collection without exposing the balances',async()=>{
  const c=context({liquidReserveFloor:2000000});
  const seen=daily.review(c,{}).detection;
  expect(seen.signal.status).toBe('review');
  expect(JSON.stringify(seen.signal)).not.toContain('2000000');
  for(const read of [false,true]){
   let saved;
   const db={query:async(sql,args)=>{
    if(sql.startsWith('SELECT id,'))return {rows:[{id:'older',completed_at:stamp,detection:seen}]};
    if(sql.includes('JOIN briefings'))return {rows:read?[{detection:seen,completed_at:stamp}]:[]};
    if(sql.startsWith('INSERT'))saved=JSON.parse(args[1]);
    return {rows:[],rowCount:1};
   }};
   await daily.createReview({db,context:async()=>c,jobs:{status:async()=>({lastSuccessAt:stamp})},clock:()=>+stamp,notify:()=>{}}).tick();
   expect(saved.signal.status).toBe(read?'quiet':'review');
   expect(saved.office.day).toBe(today);
  }
 });
});
