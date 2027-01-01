import {describe,it,expect} from 'vitest';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
const require=createRequire(import.meta.url),G=require('../public/stripe-grants.js'),M=require('../public/model.js'),PM=require('../public/plan-migrate.js'),L=require('../public/liquidity.js');
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const D=new Function('return ('+html.match(/const D=(\{[\s\S]*?\n\});/)[1]+')')();
function plan(){const p={...D,observedOn:null,homePurchaseYear:2099,stripePolicy:'retain'};p.stripeGrants={...G.setup(p),enabled:true,throughYear:null,referenceTender:100,reference409a:80,referenceValuation:160e9};return p;}
describe('simplified Stripe',()=>{
 it('preserves effective cash and stock for all years including hybrid overrides; migration is idempotent',()=>{
  const p=G.prefillManual(plan(),2027);p.stripeGrants.manualComp[2029]={cash:350000,stock:0};const before=JSON.stringify(p),s=PM.migrateP(p);
  for(let y=2026;y<=2058;y++){const old=M.normComp(p,y-2026),n=M.normComp(s,y-2026);expect(n.cash).toBe(old.cash);expect(n.stock).toBe(old.stock);}
  expect(s.stripeGrants.enabled).toBe(false);expect(s.stripeGrants.actualGrants).toEqual(p.stripeGrants.actualGrants);expect(PM.migrateP(s)).toEqual(s);expect(JSON.stringify(p)).toBe(before);
 });
 it('income is independent of price growth, new stock is added once, and February marks the opening balance',()=>{
  const p=PM.migrateP(plan()),q=structuredClone(p);q.stripeRetY0=.8;
  expect(M.normComp(q,1)).toEqual(M.normComp(p,1));
  const a=M.run(p).R,b=M.run(q).R;
  expect(a[0].sEnd).toBeCloseTo(b[0].sEnd,6);expect(b[1].sEnd).toBeGreaterThan(a[1].sEnd);
  let prior=p.startingStripeEquity||0;for(const r of a){expect(Math.abs(r.sNew-(r.normStock-r.sVestTax))).toBeLessThanOrEqual(1);expect(Math.abs(r.sEnd-(prior+r.sAppr+r.sAdded-r.sHold))).toBeLessThanOrEqual(2);prior=r.sEnd;}
 });
 it('valuation ceiling controls the actual holdings path too',()=>{
  const p=PM.migrateP(plan());p.stripeGrants.valuationCeiling=160e9;const rows=M.run(p).R;
  expect(rows[1].sMarked).toBe(0);expect(G.pricePath(p,2026,2027)[2027].valuation).toBe(160e9);
 });
 it('converts old saved cases using their own assumptions and shared live award facts',()=>{
  const p=plan(),saved=G.stripFacts(p);saved.stripeGrants.defaultPEG=100000;
  const expected=G.withFacts(saved,p.stripeGrants),live=PM.migrateP(p);
  const actual=PM.migrateP(G.withFacts(saved,live.stripeGrants));
  expect(M.normComp(actual,2).stock).toBe(M.normComp(expected,2).stock);
 });
 it('roll-forward keeps manual calendar-year compensation and the valuation anchor',()=>{
  const p=PM.migrateP(plan()),q=PM.rollForwardParams(p);
  for(let i=0;i<20;i++)expect(M.normComp(q,i)).toEqual(M.normComp(p,i+1));
  expect(q.stripeGrants.referenceValuation).toBe(G.pricePath(p,2026,2027)[2027].valuation);
 });
 it('never offers arbitrary QCA sales or March vests in February',()=>{
  const p=PM.migrateP(plan()),windows=L.saleWindows(2026,{heldValue:0,vestPerQuarter:100},p);
  expect(windows.some(w=>w.kind==='elective')).toBe(false);expect(windows[0].cap).toBe(0);
 });
});

describe('Stripe valuation matrix',()=>{
 const rows=Array.from({length:12},(_,i)=>({yr:2026+i,sGross:15000,sVestRate:.25}));
 function input(){
  const p=PM.migrateP(plan());
  return {...p,startingStripeEquity:60000,stripeRetY0:0,stripeRetY1:0};
 }
 it('shows ten calendar years and accumulates net shares using each May price',()=>{
  const p=input(), before=JSON.stringify(p);
  const m=G.valuationMatrix(p,rows,2027,.25);
  expect(m.rates).toEqual([.1,.15,.2,.25,.3]);
  expect(m.years.map(row=>row.year)).toEqual(Array.from({length:10},(_,i)=>2027+i));
  const first=m.years[0].cells[0];
  const opening=600+150*.75*.25;
  expect(first.mayPrice).toBeCloseTo(100*1.1,8);
  expect(first.grossShares).toBeCloseTo(15000/first.mayPrice,8);
  expect(first.shares).toBeCloseTo(opening+first.grossShares*.75,8);
  expect(first.value).toBeCloseTo(first.shares*100*1.1**(1+11/12),8);
  const next=m.years[1].cells[0];
  expect(next.shares).toBeCloseTo(first.shares+next.netNewShares,8);
  expect(m.years.at(-1).cells[4].grossShares).toBeLessThan(m.years.at(-1).cells[0].grossShares);
  expect(JSON.stringify(p)).toBe(before);
 });
 it('keeps dollar values on a relative price index and shares a real quote across cases',()=>{
  const p=input();
  p.stripeGrants={...p.stripeGrants,referenceTender:1.1,priceYear:2027,prices:{2026:{tender:1}}};
  const unquoted=G.valuationMatrix(p,rows,2027,0);
  expect(unquoted.priced).toBe(false);
  p.stripeGrants.matrixSharePrice={year:2026,price:100};
  const q=G.withFacts(G.stripFacts(p),p.stripeGrants);
  const quoted=G.valuationMatrix(q,rows,2027,0);
  expect(quoted.priced).toBe(true);
  expect(quoted.referencePrice).toBe(100);
  expect(quoted.years[0].cells[0].value).toBeCloseTo(unquoted.years[0].cells[0].value,8);
  expect(quoted.years[0].cells[0].shares*100).toBeCloseTo(unquoted.years[0].cells[0].shares,8);
 });
 it('applies dilution to share price and keeps fixed CAGR through future overrides',()=>{
  const p=input();
  p.stripeGrants={...p.stripeGrants,dilutionRate:.05,valuationCeiling:160e9,prices:{2027:{tender:999,grant:999,valuation:999e9}}};
  const cell=G.valuationMatrix(p,rows,2027,0).years[0].cells[2];
  expect(cell.yearEndValuation).toBeCloseTo(160e9*1.2**(1+11/12),3);
  expect(cell.mayPrice).toBeCloseTo(100*(1.2/1.05),8);
 });
});

function workspace(){
 const elements={chartArea:{innerHTML:''}},messages=[],p=PM.migrateP(plan());
 const ctx={P:p,activeTab:'stripe',_collapsedSections:new Set(['norm']),setTab(tab){ctx.activeTab=tab;elements.chartArea.innerHTML=vm.runInContext('normCompensationHtml()',ctx)},StripeGrants:G,normComp:M.normComp,structuredClone,scenarios:[{name:'Conservative',params:{...p,stripeRetY0:.1}}],scenarioPlan:p=>p,fmt:n=>'$'+Math.round(n),document:{getElementById:id=>elements[id]},markDirty(){},buildControls(){},embedControls:()=>'',savePlannerState(){},showToast:m=>messages.push(m)};
 ctx.render=()=>vm.runInContext('renderStripeWorkspace([])',ctx);vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../public/stripe-grants-ui.js',import.meta.url),'utf8'),ctx);
 return {ctx,elements,messages,call:s=>vm.runInContext(s,ctx)};
}
describe('simple Stripe UI',()=>{
 it('puts years across the top and shows each row’s company values in billions',()=>{
  const w=workspace();
  Object.assign(w.ctx,{PlannerTime:{year:()=>2026},run:M.run,stripeVestRemaining:M.stripeVestRemaining,fmtF:w.ctx.fmt});
  for(const valuation of [210e9,null]){
   w.ctx.P.stripeGrants.referenceValuation=valuation;
   w.call("stripeWorkspaceSet('matrix')");
   const table=w.elements.chartArea.innerHTML;
   expect([...table.matchAll(/<th scope="col">([^<]+)</g)].map(m=>m[1])).toEqual(['CAGR',...Array.from({length:10},(_,i)=>String(2027+i))]);
   expect([...table.matchAll(/<th scope="row">([^<]+)</g)].map(m=>m[1])).toEqual(['10%','15%','20%','25%','30%']);
   const amounts=[...table.matchAll(/<span class="sg-company-value">([^<]+)</g)].map(m=>m[1]);
   expect(amounts).toHaveLength(50);
   for(const [i,amount] of amounts.entries()){
    const rate=1.1+.05*Math.floor(i/10);
    const billions=Math.round((valuation/1e9||160)*rate**(i%10+1+11/12));
    expect(amount).toBe('$'+billions.toLocaleString('en-US')+'B');
   }
   expect(w.ctx.P.stripeGrants.referenceValuation).toBe(valuation);
  }
 });
 it('renders compensation and valuation with no award controls and a readable scenario table',()=>{
  const w=workspace();for(const t of ['income','prices']){w.call(`stripeWorkspaceSet('${t}')`);if(t==='income'){expect(w.ctx.activeTab).toBe('inputs');expect(w.ctx._collapsedSections.has('norm')).toBe(false);}expect(w.elements.chartArea.innerHTML).not.toMatch(/NaN|undefined|Awards & elections|Use grant model through/);}
  expect(w.elements.chartArea.innerHTML).toContain('Conservative');expect(w.elements.chartArea.innerHTML).toContain('$176B');
  const pts=JSON.parse(w.elements.chartArea.innerHTML.match(/data-pts='([^']+)'/)[1]);expect(pts).toHaveLength(33);
 });
 it('shows annual compensation through 2037 and leaves later years to growth controls',()=>{
  const w=workspace();w.call("stripeWorkspaceSet('income')");
  expect(w.elements.chartArea.innerHTML).toContain('sg-comp-cash-2037');
  expect(w.elements.chartArea.innerHTML).not.toContain('sg-comp-cash-2038');
  expect(w.elements.chartArea.innerHTML).toContain('From 2038 onward');
 });
 it('edits the same first-eleven-year inputs and isolates later overrides',()=>{
  const w=workspace();w.call("stripeWorkspaceSet('income')");w.call("stripeManualSet(2026,'stock','123000')");expect(M.normComp(w.ctx.P,0).stock).toBe(123000);
  const old=w.ctx.P.stripeManualLater;w.call("stripeManualSet(2040,'cash','0')");expect(M.normComp(w.ctx.P,14).cash).toBe(0);expect(old[2040].cash).toBeGreaterThan(0);
  w.call("stripeManualSet(2026,'stock','-1')");expect(M.normComp(w.ctx.P,0).stock).toBe(123000);expect(w.messages.length).toBe(1);
 });
 it('takes the valuation in billions, the unit anyone actually writes it in',()=>{
  const w=workspace();w.call("stripeWorkspaceSet('prices')");
  w.call("stripeGrantSet('referenceValuation','160')");
  expect(w.ctx.P.stripeGrants.referenceValuation).toBe(160e9);   // stored in dollars
  const html=w.elements.chartArea.innerHTML;
  expect(html).toContain('Reference valuation ($B)');
  expect(html).toContain('id="sg-grant-referenceValuation" type="number" min="0" step="any" value="160"');
  expect(html).toContain('$160B');       // and nothing rounds it to $0B
  expect(html).not.toContain('$0B');
  w.call("stripeGrantSet('valuationCeiling','400')");
  expect(w.ctx.P.stripeGrants.valuationCeiling).toBe(400e9);
 });

 it('reads a figure saved under the old dollars label in the unit it can only have meant',()=>{
  // $160 is not a company valuation; $106.5B is. Only the first can be a units mistake.
  const healed=PM.migrateP({stripeSimplified:true,stripeGrants:{referenceValuation:160,valuationCeiling:400}});
  expect(healed.stripeGrants.referenceValuation).toBe(160e9);
  expect(healed.stripeGrants.valuationCeiling).toBe(400e9);
  const real={stripeSimplified:true,stripeGrants:{referenceValuation:106.5e9,valuationCeiling:null}};
  expect(PM.migrateP(real).stripeGrants.referenceValuation).toBe(106.5e9);
  expect(PM.migrateP(real).stripeGrants.valuationCeiling).toBeNull();
  expect(PM.migrateP(PM.migrateP(healed))).toEqual(PM.migrateP(healed));   // idempotent
 });

 it('edits a compensation cell without rebuilding the table under the cursor',()=>{
  // The table scrolls and is thirty-three rows deep. Re-rendering it on every blur sent it
  // back to the top and dropped the focus Tab had just moved on, which made working down a
  // column impossible. Totals update in place instead.
  const src=fs.readFileSync(new URL('../public/stripe-grants-ui.js',import.meta.url),'utf8');
  const body=src.slice(src.indexOf('function stripeManualSet'),src.indexOf('function stripeRefreshComp'))
    .split('\n').filter(l=>!l.trim().startsWith('//')).join('\n');
  expect(body).not.toMatch(/[^a-zA-Z]render\(\)/);
  expect(body).toContain('stripeRefreshComp()');

  const w=workspace();w.call("stripeWorkspaceSet('income')");w.ctx.buildControls=()=>{throw new Error('Rebuilt the active compensation table')};
  for(const y of [2032,2040])for(const k of ['cash','stock'])w.elements[`sg-comp-${k}-${y}`]={value:'',tagName:'INPUT'};
  for(const y of [2032,2040])w.elements['sg-total-'+y]={textContent:''};
  w.call("stripeManualSet(2032,'cash','333333')");
  expect(w.elements['sg-comp-cash-2032'].value).toBe(333333);
  expect(w.elements['sg-total-2032'].textContent).toBe('$'+Math.round(333333+M.normComp(w.ctx.P,6).stock));
  // A year that later years are derived from moves them too, so every row refreshes.
  w.ctx.P.stripeManualLater={};   // 2040 now grows off 2036 rather than carrying its own figure
  w.call("stripeManualSet(2036,'cash','"+Math.round(M.normComp(w.ctx.P,10).cash)+"')");
  const before=w.elements['sg-total-2040'].textContent;
  w.call("stripeManualSet(2036,'cash','900000')");
  expect(w.elements['sg-total-2040'].textContent).not.toBe(before);
 });

 it('has an explicit empty state and no fabricated valuation',()=>{
  const w=workspace();w.ctx.P.stripeGrants.referenceValuation=null;w.call("stripeWorkspaceSet('prices')");expect(w.elements.chartArea.innerHTML).toContain('Enter a reference company valuation');expect(w.elements.chartArea.innerHTML).not.toContain('<figure');
 });
});

describe('Tender calendar and available wealth',()=>{
 it('uses February to size the May grant and keeps the December estimate separate',()=>{
  const p=PM.migrateP(plan());
  p.stripeRetY0=.25;p.stripeRetY1=.6;
  const {plans}=G.tenderSchedule(p,[{yr:2027,sGross:125000,sVestRate:.4,sEnd:500000}]);
  expect(plans[0]).toMatchObject({year:2027,rate:.25,valuation:200e9,tender:125,may:125,gross:1000,net:600});
  const cell=G.valuationMatrix(p,[{yr:2027,sGross:125000,sVestRate:.4}],2027,0).years[0].cells[3];
  expect(cell.mayPrice).toBe(125);
  expect(cell.tenderValuation).toBe(200e9);
  expect(cell.yearEndPrice).toBeGreaterThan(cell.mayPrice);
 });
 it('uses recorded May prices and keeps the tender calendar aligned in a rolled plan',()=>{
  const p=PM.migrateP(plan());
  p.stripeGrants.prices={2027:{grant:120}};
  const r=G.tenderSchedule(p,[{yr:2027,sGross:12000}]).plans[0];
  expect(r.may).toBe(120);
  expect(r.gross).toBe(100);
  const q=PM.rollForwardParams(p);
  expect(G.tenderSchedule(q,M.run(q).R).plans[0]).toMatchObject({year:2028,rate:p.stripeRetY1});
 });
 it('leaves share counts blank when the tender is a relative index',()=>{
  const p=PM.migrateP(plan());
  p.stripeGrants.referenceTender=1;
  const row={yr:2027,sGross:12000,sVestRate:.3};
  expect(G.tenderSchedule(p,[row]).plans[0].gross).toBeNull();
  p.stripeGrants.matrixSharePrice={price:100,year:2026};
  expect(G.tenderSchedule(p,[row]).plans[0].may).toBeCloseTo(115);
 });
 it('counts vested Stripe once before and after sales while excluding retirement and private assets',()=>{
  for(const stripePolicy of ['retain','sell','deficit']){
   const p={...PM.migrateP(plan()),startingStripeEquity:500000,otherAssets:50000,stripePolicy};
   for(const r of M.run(p).R){
    expect(r.liquidAssets).toBe(r.liq+r.sEnd);
    expect(r.nw).toBe(r.liquidAssets+r.otherAssets-r.otherDebt+r.eq);
   }
  }
 });
});

describe('February after rollover',()=>{
 function rolled(){
  const p=PM.migrateP(plan());
  p.stripeGrants.matrixSharePrice={year:2026,price:100};
  return PM.rollForwardParams({...p,startingStripeEquity:640000,stripeRetY0:.25,stripeObservedMonth:11});
 }
 function show(p,billions){
  const w=workspace();w.ctx.P=structuredClone(p);w.ctx.fmtF=w.ctx.fmt;
  w.call("stripeWorkspaceSet('prices')");
  w.call("stripeGrantSet('referenceValuation','"+billions+"')");
  const saved=PM.migrateP(JSON.parse(JSON.stringify(w.ctx.P)));
  const rows=M.run(saved).R;
  w.ctx.rows=rows;w.call('renderStripeWorkspace(rows)');
  const schedule=G.tenderSchedule(saved,rows);
  return {saved,rows,r:rows[0],grant:schedule.opening,view:w.elements.chartArea.innerHTML};
 }
 it('revalues only carried shares, keeps basis and updates May, December and the following February',()=>{
  const a=show(rolled(),200),b=show(a.saved,240),c=show(b.saved,144);
  for(const [x,mark,price] of [[a,800000,125],[b,960000,150],[c,576000,90]]){
   expect(x.r.sBeg).toBe(640000);
   expect(x.r.sBeg+x.r.sAppr).toBe(mark);
   expect(x.view).toContain('$640000 → $'+mark);
   expect(x.r.sEnd).toBeCloseTo(mark+x.r.sAdded,0);
   expect(x.grant.may).toBeCloseTo(price);
   expect(x.grant.gross).toBeCloseTo(x.r.sGross/price);
   expect(x.r.sBasis).toBe(a.r.sBasis);
   expect(x.rows[1].sBeg).toBe(x.r.sEnd);
   expect(x.rows[1].sMarked).toBeCloseTo(x.saved.stripeRetY0);
   expect(x.saved.stripeGrants.prices[2026].valuation).toBe(160e9);
  }
  const w=workspace();
  w.elements.summaries={};
  Object.assign(w.ctx,{P:b.saved,rows:b.rows,D,_stripeYear:2027,cockpitExRet:true,UI:{money:w.ctx.fmt,pct:n=>Math.round(n*100)+'%'}});
  w.call(html.slice(html.indexOf('function renderStripeTab('),html.indexOf('function planLiquidComparable(')));
  w.call('renderStripeTab(rows,P)');
  const screen=w.elements.chartArea.innerHTML;
  expect(screen).toContain('Feb 2027 · projected position');
  expect(screen).toContain('$960000');
  expect(screen).toContain('shares at $150.00');
  expect(screen).toContain('Following tender · Feb 2028');
  expect(b.r.nw-a.r.nw).toBe(160000);
  expect(b.rows[1].sEnd).toBeGreaterThan(a.rows[1].sEnd);
  expect(show(b.saved,240).r.sEnd).toBe(b.r.sEnd);
 });
 it('respects January observations, dilution, recorded May prices and post-tender observations',()=>{
  const p=rolled();p.observedOn='2027-01-19';
  p.stripeGrants.dilutionRate=.05;
  p.stripeGrants.prices[2027]={grant:115,valuation:200e9};
  const x=show(p,240);
  expect(x.r.sMarked).toBeCloseTo(1.5/1.05-1);
  expect(x.grant.may).toBe(115);
  for(const obs of [{observedOn:'2027-02-28'},{stripeObservedMonth:3}]){
   const after=M.run({...x.saved,...obs}).R[0];
   expect(after.sMarked).toBe(0);
   expect(after.sTenderPending).toBe(false);
  }
 });
 it('keeps the opening share count constant in the matrix and rolls the corrected quote again',()=>{
  const a=show(rolled(),240);
  const m=G.valuationMatrix(a.saved,a.rows,2028,1);
  const cell=m.years[0].cells[0];
  expect(cell.shares-cell.netNewShares).toBeCloseTo(6400+a.grant.net);
  const next=PM.rollForwardParams(a.saved);
  expect(next.stripeGrants.prices[2027].tender).toBeCloseTo(150);
  expect(M.run(next).R[0].sMarked).toBeCloseTo(a.saved.stripeRetY0);
 });
});

describe('saved January plan with only a current quote',()=>{
 function january(){
  return {...PM.migrateP(plan()),planStartYear:2027,startingStripeEquity:647000,
   observedOn:'2027-01-01',stripeRetY0:.3,stripeGrants:{...G.setup({planStartYear:2027}),
   referenceTender:1,referenceValuation:230e9,matrixSharePrice:{year:2027,price:88}}};
 }
 it('uses last February for the opening shares, shows this February before vesting and leaves 2028 growth separate',()=>{
  for(const prior of [undefined,{tender:1,valuation:0}]){
   const p=january();if(prior)p.stripeGrants.prices[2026]=prior;
   const rows=M.run(p).R,r=rows[0];
   expect(r.sBeg).toBe(647000);
   expect(r.sMarked).toBeCloseTo(230/160-1);
   expect(r.sBeg+r.sAppr).toBe(930063);
   expect(rows[1].sMarked).toBeCloseTo(.3);
   const data=G.tenderSchedule(p,rows);
   expect(data.opening.may).toBeCloseTo(88);
   expect(data.plans[0].tender).toBeCloseTo(114.4);
   const w=workspace();Object.assign(w.ctx,{P:p,rows,fmtF:w.ctx.fmt});
   const view=w.call('stripeTenderHtml(rows,P.stripeGrants)');
   expect(view).toContain('<option selected>2027</option>');
   expect(view).toContain('May 2027 · Estimated grant');
   expect(view).not.toContain('stripeRetY-1');
   w.call("stripeGrantSet('referenceValuation','240')");
   expect(M.run(w.ctx.P).R[0].sAppr).toBe(323500);
   expect(w.ctx.P.stripeGrants.matrixSharePrice.price).toBeCloseTo(88*240/230);
  }
 });
 it('uses dated shares over inferred shares, then expires the count after rollover or a new mark',()=>{
  const p=january();p.stripeGrants.openingShares={year:2026,count:10909};
  const rows=M.run(p).R;
  expect(rows[0].sBeg+rows[0].sAppr).toBe(959992);
  const cell=G.valuationMatrix(p,rows,2028,1).years[0].cells[0];
  expect(cell.shares-cell.netNewShares).toBeCloseTo(10909+G.tenderSchedule(p,rows).opening.net);
  expect(M.run({...p,observedOn:'2027-03-01'}).R[0].sMarked).toBe(0);
  expect(G.vestedCount(PM.rollForwardParams(p))).toBeNull();
 });
});

