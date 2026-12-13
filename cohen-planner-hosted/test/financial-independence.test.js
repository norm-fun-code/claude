import {describe,it,expect,vi} from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';
import M from '../public/model.js';
import F from '../public/financial-independence.js';
import L from '../public/liquidity.js';
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const D=vm.runInNewContext('('+html.match(/const D=(\{[\s\S]*?\n\});/)[1]+')');
const p={...D,observedOn:null,normManualThroughYear:2037};
const analyze=(input={},params=p)=>F.analyze(params,input,M,{scan:false,stresses:false});
describe('Financial Independence overlay uses the shared engine',()=>{
 it('uses Nancy’s confirmed birth year for lifetime and Social Security milestones',()=>{
  const c=F.config(p,{});expect(c.nancyBirthYear).toBe(1998);expect(c.nancyClaimAge).toBe(67);expect(F.horizon(c)).toBe(2088);
  expect(F.config(p,{nancyBirthYear:1997}).nancyBirthYear).toBe(1997);
 });
 it('does not mutate the selected case and disabled configuration is identical to the original',()=>{
  const before=JSON.stringify(p),a=analyze();expect(JSON.stringify(p)).toBe(before);
  expect(M.run({...p,fiConfig:{enabled:false}})).toEqual(M.run(p));
  expect(a.result.R.filter(r=>r.yr<2034)).toEqual(a.original.R.filter(r=>r.yr<2034));
 });
 it('replaces compensation permanently, removes new equity and employer benefits, preserves vested assets',()=>{
  const a=analyze();for(const r of a.result.R.filter(r=>r.yr>=2034&&r.yr<2058)){
   expect(r.normCash).toBeCloseTo(150000*1.02**(r.yr-2034),0);expect(r.normStock).toBe(0);expect(r.sAdded).toBe(0);expect(r.fiEmployerMatch).toBe(0);expect(r.fiContribution).toBe(0);
  }
  const r=a.result.R.find(r=>r.yr===2034);expect(r.sBeg).toBe(a.original.R.find(r=>r.yr===2034).sBeg);expect(r.sEnd).toBeGreaterThan(0);
 });
 it('preserves every spending component through the extended lifetime, even for income-based budget rules',()=>{
  for(const mode of ['brooklyn','deal']){
   const q={...p,locationConfig:{mode,moveYear:2031},budgetRules:{charity:[{from:2030,kind:'pct',value:.05,basis:'gross'}]}};
   const a=analyze({},q);for(let i=0;i<a.result.R.length;i++){
    const x=a.result.R[i],y=a.original.R[i];for(const k of ['hFull','ccFull','tuFull'])expect(x[k],k+' '+x.yr).toBe(y[k]);expect(x.eAdj-(x.fiHealth||0)).toBeCloseTo(y.eAdj,0);expect(x.totEFull-(x.fiHealth||0)).toBeCloseTo(y.totEFull,0);expect(x.livFullParts).toEqual(y.livFullParts);
   }
  }
 });
 it('Nancy revenue is before overhead and payroll uses her net business income',()=>{
  const a=analyze(),r=a.result.R.find(r=>r.yr===2034),q={...p,pretax401k:0,pretaxBenefits:0,_normW2:150000,_nancyW2:0,_nancySE:200000-p.nancyPracticeOverhead-p.nancyHomeOfficeDeduct,_nancyOverhead:p.nancyPracticeOverhead};
  const t=M.calcTax(350000,q,2034,3);expect(r.nancyG).toBe(200000);expect(r.fiNancyOverhead).toBe(p.nancyPracticeOverhead);expect(r.netTC).toBe(t.net);
 });
 it('consulting pays both sides of payroll tax and deducts its operating expenses',()=>{
  const w=analyze(),c=analyze({normType:'consulting'}),o=analyze({normType:'consulting',consultingOverhead:12000});
  const at=a=>a.result.R.find(r=>r.yr===2034);
  expect(at(c).tax).toBeGreaterThan(at(w).tax);expect(at(o).fiNormSE).toBe(138000);expect(at(o).netTC).toBeLessThan(at(c).netTC);
 });
 it('changes both incomes separately and stops each on its own retirement date',()=>{
  const a=analyze({normGrowth:0,nancyGrowth:.03,normStopAge:50,nancyStopAge:55});
  expect(a.result.R.find(r=>r.yr===2035).normCash).toBe(150000);expect(a.result.R.find(r=>r.yr===2035).nancyG).toBe(206000);
  expect(a.result.R.find(r=>r.yr===2043).normCash).toBe(0);expect(a.result.R.find(r=>r.yr===2043).nancyG).toBeGreaterThan(0);expect(a.result.R.find(r=>r.yr===2053).nancyG).toBe(0);
 });
 it('has no hidden threshold and extends until both people reach 90',()=>{
  const a=analyze({horizonAge:70,nancyBirthYear:1996});expect(a.result.R.at(-1).yr).toBe(2086);expect(a.milestones.map(x=>x.age)).toEqual([60,65,70,75,80,85,90]);
  const tiny=analyze({normIncome:0,nancyIncome:0},{...p,startingLiquid:1,startingStripeEquity:0,k401Start:0});expect(tiny.status).toBe('Unsustainable');expect(tiny.failYear).not.toBeNull();
 });
 it('uses gross eligible investments, excluding home and locked private assets',()=>{
  const c=F.config(p,{privateLiquidityPct:0}),r={yr:2034,liq:100000,sEnd:200000,sBasis:100000,capGainsRate:.3,k401:500000,eq:9e6,otherAssets:8e6};
  expect(F.accessible(r,{otherDebt:0},c)).toBe(300000);expect(F.accessible({...r,yr:2053},{otherDebt:0},c)).toBe(800000);
 });
 it('measures the withdrawal rate against gross assets while counting actual sale and distribution taxes once',()=>{
  const q={...p,otherAssets:300000,otherDebt:0},c=F.config(q,{reserve:0,maxWithdrawal:.04});
  const opening={yr:2033,liq:100000,sEnd:200000,sBasis:100000,k401:500000,otherAssets:300000,netWorth:1100000,capGainsRate:.3};
  const row={...opening,yr:2034,fiFundingNeed:20000,txS:300,sGainTax:100,fiRetTax:50,fiPrivateGainTax:200,fiSSGainTax:20};
  const result={R:[opening,row,{...row,yr:2088,fiFundingNeed:0,txS:0,sGainTax:0,fiRetTax:0,fiPrivateGainTax:0,fiSSGainTax:0}]};
  const before=JSON.stringify(result),s=F.summary(result,q,c);
  expect(s.stats[0].available).toBe(600000);expect(s.stats[0].withdrawal).toBe(20670);
  expect(s.stats[0].rate).toBeCloseTo(20670/600000,10);expect(s).not.toHaveProperty("rateYear");
  expect(F.investments({...opening,yr:2034},q,c,false)).toBe(600000);
  expect(F.afterTaxStripe(row,q)).toBe(170000);expect(F.afterTaxPrivate(row,q,c)).toBe(232500);
  expect(JSON.stringify(result)).toBe(before);
 });
 it('allows repeated high draws and reserve dips, but stops at an unfunded year even if balances subsequently recover',()=>{
  const c=F.config(p,{reserve:500000,maxWithdrawal:.04});
  const rows=[0,9000,7000,1000,6000].map((fiFundingNeed,i)=>({yr:2033+i,liq:100000,netWorth:100000,sEnd:0,fiFundingNeed}));
  const q={...p,otherDebt:0};
  const s=F.summary({R:rows},q,c);
  expect(s).toMatchObject({status:'Sustainable under assumptions',reserveYear:2034,peakRate:.09,peakYear:2034});
  rows[2].liq=-1;
  expect(F.summary({R:rows},q,c)).toMatchObject({status:'Unsustainable',failYear:2035,peakYear:2034});
 });
 it('does not spend retirement accounts before 60, applies ordinary tax and RMDs without phantom assets',()=>{
  const a=analyze({normIncome:0,nancyIncome:0,reserve:0},{...p,startingLiquid:2500000,startingStripeEquity:0,k401Start:10000000});
  for(const r of a.result.R.filter(r=>r.yr<2053))expect(r.fiRetDraw).toBe(0);
  expect(a.result.R.some(r=>r.fiRetDraw>0)).toBe(true);expect(a.result.R.some(r=>r.fiRetTax>0)).toBe(true);
  const R=a.result.R;for(let i=1;i<R.length;i++){const r=R[i],last=R[i-1];if(r.yr<2034)continue;
   expect(Math.abs(r.k401-(last.k401*(1+p.investReturn)-r.fiRetDraw))).toBeLessThan(2);
   expect(r.netWorth).toBe(r.liq+r.sEnd+r.eq+r.otherAssets-r.otherDebt+r.k401);
   const cashFlow=r.flowFull-r.dpOut+r.sSold+r.sHold+r.fiRetDraw-r.sGainTax-r.txS-r.fiRetTax;
   const expected=(last.liq>0?last.liq*(1+p.investReturn):last.liq)+cashFlow*(1+p.investReturn/2);
   expect(Math.abs(r.liq-expected)).toBeLessThan(4);
   expect(Math.abs(r.sEnd-(r.sBeg+r.sAppr+r.sAdded-r.sHold))).toBeLessThan(3);
  }
 });
 it('RMD at 75 uses the prior ending balance divided by 24.6 and does not incur FICA',()=>{
  const a=analyze({normIncome:0,nancyIncome:0,reserve:0},{...p,startingLiquid:1e8,k401Start:1e7});
  const before=a.result.R.find(r=>r.yr===2067),r=a.result.R.find(r=>r.yr===2068);expect(r.fiRetDraw).toBeCloseTo(before.k401/24.6,0);
  const base=M.calcTax(0,{...p,pretax401k:0,pretaxBenefits:0,_normW2:0,_nancyW2:0,_nancySE:0},2068,0),ret=M.calcTax(0,{...p,pretax401k:0,pretaxBenefits:0,_normW2:0,_nancyW2:0,_nancySE:0,_retirementIncome:100000},2068,0);expect(ret.fica).toBe(base.fica);expect(ret.allInTax).toBeGreaterThan(base.allInTax);
 });
 it('honors blocked tenders, documented vests only, and separately added health coverage',()=>{
  const base=analyze(),vest=analyze({vests:{2034:20000}});expect(vest.result.R.find(r=>r.yr===2034).normStock).toBe(20000);expect(vest.result.R.find(r=>r.yr===2035).normStock).toBe(0);
  const health=analyze({extraHealth:18000});expect(health.transition.totEFull-base.transition.totEFull).toBe(18000);
  const blocked=analyze({normIncome:0,nancyIncome:0},{...p,_annualStress:{2034:{stripeSalesBlocked:true}}});expect(blocked.transition.sHold).toBe(0);
 });
 it('the 30% downturn changes portfolio returns, never lifestyle expenses',()=>{
  const b=analyze(),d=analyze({stress:'downturn'});expect(d.transition.totEFull).toBe(b.transition.totEFull);expect(d.transition.liq+d.transition.k401).toBeLessThan(b.transition.liq+b.transition.k401);
 });
 it('search statuses come from independent engine runs rather than assigned example years',()=>{
  const a=F.analyze({...p,startingLiquid:20000000},{},M,{stresses:false});expect(a.earliest).not.toBeNull();
  for(const entry of a.candidates.filter(x=>[2031,2034,2040].includes(x.year))){const t=analyze({transitionYear:entry.year},{...p,startingLiquid:20000000});expect(entry.status).toBe(t.status);}
 });
 it('uses the original Monte Carlo engine through age 90',()=>{
  const a=analyze(),mc=M.runMonteCarlo(a.plan,5);expect(mc.band.p50).toHaveLength(a.result.R.length);expect(mc.ruinPct).toBeGreaterThanOrEqual(0);expect(mc.ruinPct).toBeLessThanOrEqual(100);
 });
});

describe('Financial Independence presentation and save isolation',()=>{
 function ui(){
  const host={innerHTML:'',querySelectorAll:()=>[]};const ctx={P:structuredClone(p),scenarios:[{name:'Base Case'}],activeScenarioIdx:0,PlannerFI:F,PlannerLiquidity:L,run:M.run,runMonteCarlo:M.runMonteCarlo,Chart:class{constructor(_,o){this.options=o;}destroy(){}},document:{getElementById:id=>id==='fiRoot'?host:id==='fiSaveName'?{value:'Financial Independence — 2034'}:id==='fiSaveButton'?{disabled:false}:{}},saved:[],keepAssumptions:x=>structuredClone(x),advUuid:()=> 'test-fi-case',fetch:async(_,o)=>{ctx.saved.push(JSON.parse(o.body));return {ok:true}},showToast(){},renderCaseControl(){},savePlannerState(){},setTimeout,clearTimeout};vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../public/financial-independence-ui.js',import.meta.url),'utf8'),ctx);return {ctx,host,call:s=>vm.runInContext(s,ctx)};
 }
 it('renders the primary answer, chart, cash flow and actionable controls without editing P',()=>{
  const t=ui(),before=JSON.stringify(t.ctx.P);t.call('renderFinancialIndependence()');expect(t.host.innerHTML).toContain('Make work a choice.');expect(t.host.innerHTML).toContain('fiTrajectory');expect(t.host.innerHTML).toContain('2034');t.call("fiEdit('normIncome',175000)");expect(JSON.stringify(t.ctx.P)).toBe(before);expect(t.host.innerHTML).toContain('175000');
  t.call('fiSwitch()');expect(t.host.innerHTML).toContain('Your original plan is unchanged.');expect(JSON.stringify(t.ctx.P)).toBe(before);
 });
 it('keeps high draws and reserve use green unless a market test indicates funding risk',()=>{
  const t=ui();
  t.call("fiWhatIf={maxWithdrawal:.04};renderFinancialIndependence();");
  expect(t.call('fiGetAnalysis().c')).not.toHaveProperty('maxWithdrawal');
  expect(t.host.innerHTML).not.toMatch(/Withdrawal warning|Reserve warning|4% retirement rule/);
  t.call('const funded={...fiGetAnalysis(),failYear:null,downturnFailYear:null,peakRate:.09,rateYear:2034,reserveYear:2034}');
  expect(t.call('fiOutcome(funded)')).toContain('data-state="green"');
  expect(t.call('fiOutcome({...funded,downturnFailYear:2062})')).toContain('data-state="yellow"');
  expect(t.call('fiSimulation={funded:1799,trials:2000};fiOutcome(funded)')).toContain('data-state="yellow"');
  expect(t.call('fiOutcome({...funded,failYear:2050})')).toContain('data-state="red"');
 });
 it('makes the five key levers and an accurate lifetime verdict the default view',()=>{
  const t=ui();t.call('renderFinancialIndependence()');
  for(const label of ['Exit corporate work in','Your annual part-time income','Nancy’s annual practice revenue','Social Security assumption','Private assets tradable from'])expect(t.host.innerHTML).toContain(label);
  expect(t.host.innerHTML).toContain('fi-panel fi-simple ');
  expect(t.host.innerHTML).toContain('before sale taxes · excludes home and retirement');
  for(const rule of ['funding','reserve','withdrawal']){
   expect(t.host.innerHTML).toContain('aria-controls="fi-help-'+rule+'"');
   expect(t.host.innerHTML).toContain('id="fi-help-'+rule+'" role="tooltip" hidden');
  }
  expect(t.host.innerHTML).toContain('onclick="fiToggleHelp(this)"');
  expect(t.host.innerHTML).toContain('onfocus="fiOpenHelp(this)"');
  expect(t.host.innerHTML).not.toContain('After estimated sale taxes');
  expect(t.host.innerHTML).toContain('BEFORE future sale taxes');
  expect(t.host.innerHTML).toContain('Advanced analysis &amp; assumptions'.replace('&amp;','&'));
  expect(t.host.innerHTML).toContain('fiTrajectory');
  expect(t.host.innerHTML).toContain('Save this scenario');
  expect(t.host.innerHTML).toContain('Social Security estimates are provisional');
  const a=t.call('fiGetAnalysis()');
  expect(t.host.innerHTML).toContain('Market confidence');
  if(a.failYear)expect(t.host.innerHTML).toContain('First unfunded year');
  expect(t.call('fiAdvanced')).toBe(false);
  t.call('fiToggleAdvanced()');expect(t.call('fiAdvanced')).toBe(true);
  expect(t.host.innerHTML).toContain('fi-show-advanced');
 });
 it('updates the decision levers without changing the base plan',async()=>{
  const t=ui(),before=JSON.stringify(t.ctx.P);t.call('renderFinancialIndependence()');
  t.call("fiEdit('transitionYear',2036);fiEdit('normIncome',175000);fiEdit('nancyIncome',225000);fiEdit('ssLevel',.75);fiEdit('privateLiquidityYear',2038)");
  const c=t.call('fiGetAnalysis().c');
  expect(c.transitionYear).toBe(2036);expect(c.normIncome).toBe(175000);expect(c.nancyIncome).toBe(225000);
  expect(c.ssLevel).toBe(.75);expect(c.privateLiquidityYear).toBe(2038);
  expect(JSON.stringify(t.ctx.P)).toBe(before);
  await t.call('fiSave()');expect(t.ctx.saved[0].params.fiConfig.privateLiquidityYear).toBe(2038);
 });
 it('saves a distinct reusable scenario with no transient expense snapshots or mutations',async()=>{
  const t=ui(),before=JSON.stringify(t.ctx.P);await t.call('fiSave()');expect(t.ctx.saved).toHaveLength(1);const s=t.ctx.saved[0];expect(s.name).toBe('Financial Independence — 2034');expect(s.params.fiConfig.enabled).toBe(true);expect(s.params._fiPrepared).toBeUndefined();expect(s.params._fiExpenses).toBeUndefined();expect(JSON.stringify(t.ctx.P)).toBe(before);expect(t.ctx.scenarios[0].name).toBe('Base Case');
 });
 it('compares against the actual selected original when reopening a saved FI scenario',()=>{
  const q={...p,planEndYear:2083,fiConfig:{enabled:true,transitionYear:2034,normIncome:150000}};
  const a=analyze({normIncome:200000},q);expect(a.original).toEqual(M.run(q));expect(a.result.R.find(r=>r.yr===2034).normCash).toBe(200000);expect(q.fiConfig.normIncome).toBe(150000);
 });
 it('numeric input events recalculate after a short debounce without modifying the base case',()=>{
  vi.useFakeTimers();try{const t=ui(),before=JSON.stringify(t.ctx.P);t.call("fiQueueEdit('transitionYear',2036)");vi.advanceTimersByTime(350);expect(t.call('fiGetAnalysis().c.transitionYear')).toBe(2036);expect(t.host.innerHTML).toContain('Exit in 2036');expect(JSON.stringify(t.ctx.P)).toBe(before);}finally{vi.useRealTimers();}
 });
 it('keeps benefit settings, earnings records and later work in the What-If and saved copy only',async()=>{
  const t=ui(),before=JSON.stringify(t.ctx.P);
  t.call("fiEdit('ssLevel',.75);fiToggleSS();");expect(t.host.innerHTML).toContain('Social Security Off');
  t.call('fiToggleSS()');expect(t.call('fiGetAnalysis().c.ssLevel')).toBe(.75);
  t.call("fiHistory('norm',2025,'100000');fiEdit('nancyLateIncome',50000)");
  expect(JSON.stringify(t.ctx.P)).toBe(before);await t.call('fiSave()');
  expect(t.ctx.saved[0].params.fiConfig.normEarningsHistory[2025]).toBe(100000);
  expect(t.ctx.saved[0].params.fiConfig.ssLevel).toBe(.75);expect(t.ctx.saved[0].params.fiConfig.nancyLateIncome).toBe(50000);
 });
 it('clears stale Monte Carlo results when the underlying case changes',()=>{
  const t=ui();t.call('renderFinancialIndependence();fiSimulation={ruinPct:0};');t.ctx.P.investReturn=.03;t.call('renderFinancialIndependence()');expect(t.call('fiSimulation')).toBeNull();
 });
});

describe('Private investment liquidity in Financial Independence',()=>{
 it('does not make other private assets spendable before the assumed listing date',()=>{
  const q={...p,otherAssets:300000,startingStripeEquity:0};
  const a=analyze({privateLiquidityYear:2036,privateLiquidityPct:1,privateBasisPct:.25},q);
  expect(a.result.R.find(r=>r.yr===2035).fiPrivateUnlocked).toBe(false);
  expect(F.afterTaxPrivate(a.result.R.find(r=>r.yr===2035),q,a.c)).toBe(0);
  const first=a.result.R.find(r=>r.yr===2036);
  expect(first.fiPrivateUnlocked).toBe(true);
  expect(first.fiPrivateTradable).toBeGreaterThan(0);
  expect(F.afterTaxPrivate(first,q,a.c)).toBeGreaterThan(0);
  expect(a.original.R.find(r=>r.yr===2036).fiPrivateUnlocked).toBe(false);
  expect(q.otherAssets).toBe(300000);
 });
 it('unlocks private investments without creating wealth and preserves their historical cost basis',()=>{
  const q={...p,otherAssets:500000,startingLiquid:5000000,startingStripeEquity:0,k401Start:0,investReturn:.05};
  const a=analyze({privateLiquidityYear:2034,privateLiquidityPct:.6,privateBasisPct:.2},q);
  const r=a.result.R.find(r=>r.yr===2034);
  expect(r.fiPrivateSold).toBe(0);
  expect(r.fiPrivateBasis).toBeCloseTo(500000*.6*.2,0);
  expect(r.fiPrivateTradable).toBeGreaterThan(500000*.6);
  expect(r.netWorth).toBe(r.liq+r.sEnd+r.eq+r.otherAssets-r.otherDebt+r.k401);
  expect(F.afterTaxPrivate(r,q,a.c)).toBeLessThan(r.fiPrivateTradable);
 });
 it('sells only tradable private assets when cash is needed and taxes realized gains once',()=>{
  const q={...p,otherAssets:3000000,startingLiquid:0,startingStripeEquity:0,k401Start:0,investReturn:0};
  const a=analyze({transitionYear:2027,privateLiquidityYear:2027,privateLiquidityPct:1,privateBasisPct:.1,normIncome:0,nancyIncome:0,reserve:0},q);
  const locked=analyze({transitionYear:2027,privateLiquidityYear:2027,privateLiquidityPct:0,privateBasisPct:.1,normIncome:0,nancyIncome:0,reserve:0},q);
  expect(a.result.R.some(r=>r.fiPrivateSold>0)).toBe(true);
  expect(a.result.R.some(r=>r.fiPrivateGainTax>0)).toBe(true);
  expect(locked.result.R.every(r=>!r.fiPrivateSold)).toBe(true);
  expect(a.result.R.find(r=>r.yr===2030).liq).toBeGreaterThan(locked.result.R.find(r=>r.yr===2030).liq);
  for(let i=1;i<a.result.R.length;i++){
   const r=a.result.R[i],prev=a.result.R[i-1];if(r.yr<2027)continue;
   expect(Math.abs(r.otherAssets-(prev.otherAssets-r.fiPrivateSold)),r.yr+' private assets').toBeLessThan(3);
  }
 });
 it('exposes the private liquidity controls in the Financial Independence interface',()=>{
  const source=fs.readFileSync(new URL('../public/financial-independence-ui.js',import.meta.url),'utf8');
  for(const key of ['privateLiquidityYear','privateLiquidityPct','privateBasisPct'])expect(source).toContain(key);
  const c=F.config(p,{privateLiquidityYear:2038,privateLiquidityPct:.5,privateBasisPct:.15});
  expect(c.privateLiquidityYear).toBe(2038);
  expect(c.privateLiquidityPct).toBe(.5);
  expect(c.privateBasisPct).toBe(.15);
 });
});

describe('Single portfolio after exit',()=>{
 const plan={...p,startingStripeEquity:500000,startingLiquid:5000000,k401Start:350000,
   stripePolicy:'retain',housingMode:'rent',stripeSimplified:true,
   stripeGrants:{priceYear:2026,referenceTender:100,referenceValuation:160e9,prices:{}}};
 const config={transitionYear:2034,normIncome:650000,nancyIncome:250000,portfolioReturn:.075,vests:{2034:90000,2036:140000}};
 it('holds the original pre-exit path fixed, then compounds each unsold lot once and stops all grants',()=>{
  const original=JSON.stringify(plan),a=analyze(config,plan),b=analyze({...config,portfolioReturn:.05},plan);
  expect(a.result.R.filter(r=>r.yr<2034)).toEqual(b.result.R.filter(r=>r.yr<2034));
  expect(a.opening.sEnd).toBeGreaterThan(0);
  for(const r of a.result.R.filter(r=>r.fiActive)){
   expect([r.sGross,r.normStock,r.sAdded,r.qcaCash,r.fiEmployerMatch]).toEqual([0,0,0,0,0]);
   expect(r.sMarked).toBe(.075);
   expect(Math.abs(r.sEnd+r.sHold-r.sBeg*1.075)).toBeLessThan(2);
  }
  expect(a.transition.sBasis).toBe(a.opening.sBasis);
  expect(Math.abs(a.transition.k401-a.opening.k401*1.075)).toBeLessThan(2);
  expect(JSON.stringify(plan)).toBe(original);
 });
 it('recalculates every line with its own taxes and withdrawals, using identical spending and benefits settings',()=>{
  const a=analyze({...config,ssLevel:.75,normIncome:0,nancyIncome:0},p);
  expect(a.returnPaths.map(x=>x.rate)).toEqual([.05,.075,.1]);
  for(const path of a.returnPaths){
   const trial={...a.plan,fiConfig:{...a.c,portfolioReturn:path.rate}},res=M.run(trial);
   const check=F.summary(res,trial,trial.fiConfig);
   expect(path.failYear).toBe(check.failYear);
   for(const point of path.points){
    const row=res.R.find(r=>r.yr===point.year);
    // Different realized gains can change the income-based Medicare premium.
    // Compare the frozen household budget before that incremental cost (rounded in rows).
    const selected=a.result.R.find(r=>r.yr===row.yr);
    expect(Math.abs((row.totEFull-row.fiHealth)-(selected.totEFull-selected.fiHealth))).toBeLessThan(1);
    expect(row.fiSS).toBe(selected.fiSS);
    expect(point.value).toBe(check.failYear&&point.year>check.failYear?null:F.investments(row,trial,trial.fiConfig));
   }
  }
 });
 it('keeps the vested share count fixed as the portfolio compounds, reducing it only on sales',()=>{
  const q={...plan,stripeSimplified:false,stripeGrants:{...plan.stripeGrants,enabled:true,reference409a:90}};
  const a=analyze(config,q);
  expect(a.opening.sEndShares).toBeGreaterThan(0);
  let count=a.opening.sEndShares;
  for(const r of a.result.R.filter(r=>r.fiActive)){
   if(!r.sHold)expect(r.sEndShares).toBeCloseTo(count,6);
   expect(r.sEndShares).toBeLessThanOrEqual(count+1e-6);
   count=r.sEndShares;
  }
  const b=analyze({...config,normIncome:0,nancyIncome:0,reserve:5e6},q);
  const sale=b.result.R.find(r=>r.fiActive&&r.sHold>0);
  expect(sale.sEndShares).toBeLessThan(b.opening.sEndShares);
 });
 it('supports custom and zero returns with the same downturn for vested Stripe and retirement',()=>{
  const a=analyze({...config,portfolioReturn:0},plan);
  expect(a.returnPaths.map(x=>x.rate)).toEqual([0,.05,.075,.10]);
  expect(a.transition.sEnd).toBe(a.opening.sEnd);
  const b=analyze({...config,stress:'downturn'},plan);
  expect(Math.abs(b.transition.sEnd-b.opening.sEnd*.7)).toBeLessThan(2);
  expect(Math.abs(b.transition.k401-b.opening.k401*.7)).toBeLessThan(2);
 });
});
