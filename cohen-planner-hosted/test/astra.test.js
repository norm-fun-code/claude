import {describe,it,expect} from 'vitest';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const M=require('../public/model.js');
const read=file=>fs.readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const defaults=vm.runInNewContext('('+read('index.html').match(/const D=(\{[\s\S]*?\n\});/)[1]+')');
const {annualData,trial,shares}=vm.runInNewContext(read('astra.js')+';Astra',{
 UI:{escapeHtml:String},matchMedia:()=>({matches:true}),PlannerBudget:require('../public/budget.js')
});
const rows=[{yr:2026,totEFull:12000},{yr:2027,totEFull:24000}];
const plan={monarchLineMap:{transfer:'ignore'}};
const ledger={
 endDate:'2026-03-15',
 coverage:{completeMonths:['2026-01','2026-02','2026-03']},
 months:['03','02','01'].map(month=>({month:'2026-'+month,categories:[
  {name:'Groceries',net:1400},{name:'Unclassified test',net:100},{name:'Transfer',net:500}
 ]}))
};
describe('Year ahead',()=>{
 it('defaults to the current calendar year through September, rolls in October and allows either year',()=>{
  const year=(m,chosen)=>annualData(rows,null,plan,chosen,2026,m).row.yr;
  expect(year(0)).toBe(2026);
  expect(year(8)).toBe(2026);
  expect(year(9)).toBe(2027);
  expect(year(11,2026)).toBe(2026);
  expect(year(0,2027)).toBe(2027);
  expect(annualData(rows,null,plan,null,2027,11).row.yr).toBe(2027);
 });
 it('uses verified, closed months and the current budget even with next year selected',()=>{
  const a=annualData(rows,ledger,plan,2027,2026,2);
  expect(a.complete).toBe(true);
  expect(a.actual).toMatchObject({months:2,total:3000,unmappedTotal:200,through:'2026-02'});
  expect(a.room).toBe(900);
  expect(a.reduction).toBe(600);
 });
 it('suppresses action amounts for January, incomplete coverage, bad rows or failed feeds',()=>{
  for(const source of [null,{...ledger,coverage:{}},{...ledger,status:{lastError:'sync'}},
   {...ledger,months:ledger.months.slice(0,2)},{...ledger,error:'unavailable'},
   {...ledger,months:[...ledger.months,ledger.months[2]]},
   {...ledger,months:[ledger.months[1],{month:'2026-01',categories:[]}]}]){
   expect(annualData(rows,source,plan,null,2026,2)).toMatchObject({complete:false,reduction:null,room:null});
  }
  expect(annualData(rows,ledger,plan,null,2026,0).actual).toBeNull();
 });
 it('surfaces reported January spending without using it as a full month',()=>{
  const jan={...ledger,endDate:'2026-01-15',coverage:{completeMonths:[],partial:'2026-01'}};
  expect(annualData(rows,jan,plan,null,2026,0)).toMatchObject({partial:1500,actual:null,reduction:null,complete:false});
 });
 it('never suggests extra spending and distinguishes a breached annual budget',()=>{
  const a=totEFull=>annualData([{yr:2026,totEFull}],ledger,plan,null,2026,2);
  expect(a(24000).reduction).toBe(0);
  expect(a(2000)).toMatchObject({room:-100,reduction:null});
 });
});
describe('Parallel plan',()=>{
 it('runs on a copy, beginning the recurring change in the requested year',()=>{
  const p={...defaults,planStartYear:2026,expenseInflation:.03};
  const saved=JSON.stringify(p);
  const preview=trial(p,{rate:p.investReturn,spend:1000,start:2027,buy:false,price:1});
  const before=M.run(p).R,after=M.run(preview).R;
  expect(after.slice(0,3).map((r,i)=>r.totEFull-before[i].totEFull)).toEqual([0,12000,12360]);
  expect(preview.homePrice).toBe(p.homePrice);
  expect(JSON.stringify(p)).toBe(saved);
 });
 it('models price and rate independently and clears the expense adjustment at zero',()=>{
  const p=trial(defaults,{rate:.05,spend:0,buy:true,price:1800000});
  expect(p).toMatchObject({investReturn:.05,homePrice:1800000});
  expect(p.headroomShift).toBeUndefined();
  expect(M.run(p).R.at(-1).netWorth).not.toBe(M.run(defaults).R.at(-1).netWorth);
 });
});

describe('Portfolio and spending proportions',()=>{
 it('rescales the same balances when retirement is included',()=>{
  expect(shares([600,200,0])).toEqual([.75,.25,0]);
  expect(shares([600,200,200])).toEqual([.6,.2,.2]);
 });
 it('omits the bar when a percentage would misrepresent a balance',()=>{
  for(const values of [[0,0,0],[100,-10,50],[500,undefined,0],[NaN,20,10]]){
   expect(shares(values)).toBeNull();
  }
 });
});
