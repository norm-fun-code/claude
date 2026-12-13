'use strict';
let fiAdvanced=false;
let fiWhatIf={},fiAnalysisCache=null,fiChart=null,fiYear=2034,fiSeries='portfolio',fiComparisonView='ss',fiReal=false,fiFocus=false,fiSimulation=null,fiWorker=null,fiProgress=0,fiError=false,fiInputTimer=null;
const fiMoney=v=>Number.isFinite(v)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:Math.abs(v)>=1e6?2:0,notation:Math.abs(v)>=1e6?'compact':'standard'}).format(v):'—';
const fiDollars=v=>Number(v).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
function fiIncomeBlur(input,key,previous){
 const raw=input.value.replace(/[$,\s]/g,''),amount=Number(raw);
 if(raw&&Number.isFinite(amount)&&amount>=0&&amount!==previous)fiEdit(key,amount);
 else input.value=fiDollars(previous);
}
const fiEscape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fiTone=s=>s==='Sustainable under assumptions'?'safe':'risk';
const fiEngine=()=>({run,runMonteCarlo});
let fiHelpButton=null,fiHelpPinned=false;
function fiCloseHelp(){
 if(!fiHelpButton)return;
 const tip=document.getElementById(fiHelpButton.getAttribute('aria-controls'));
 if(tip)tip.hidden=true;fiHelpButton.setAttribute('aria-expanded','false');fiHelpButton=null;fiHelpPinned=false;
}
function fiOpenHelp(button,pin=false){
 if(fiHelpButton!==button){fiCloseHelp();fiHelpButton=button;}
 if(pin)fiHelpPinned=true;
 const tip=document.getElementById(button.getAttribute('aria-controls'));if(!tip)return;
 tip.hidden=false;button.setAttribute('aria-expanded','true');
 const rect=button.getBoundingClientRect(),width=Math.min(350,window.innerWidth-32);
 tip.style.width=width+'px';tip.style.left=Math.max(16,Math.min(rect.left,window.innerWidth-width-16))+'px';
 const height=tip.offsetHeight,below=rect.bottom+9;
 tip.style.top=Math.max(12,below+height<=window.innerHeight-12?below:rect.top-height-9)+'px';
}
function fiToggleHelp(button){if(fiHelpButton===button&&fiHelpPinned)fiCloseHelp();else fiOpenHelp(button,true);}
function fiLeaveHelp(button){if(!fiHelpPinned&&document.activeElement!==button)fiCloseHelp();}
if(typeof document!=='undefined'){
 document.addEventListener?.('click',e=>{if(fiHelpButton&&!fiHelpButton.parentElement.contains(e.target))fiCloseHelp();});
 document.addEventListener?.('keydown',e=>{if(e.key==='Escape')fiCloseHelp();});
}
if(typeof window!=='undefined'){
 window.addEventListener('resize',fiCloseHelp);
 window.addEventListener('scroll',e=>{if(fiHelpButton&&!document.getElementById(fiHelpButton.getAttribute('aria-controls'))?.contains(e.target))fiCloseHelp();},true);
}
function fiQueueEdit(key,value){clearTimeout(fiInputTimer);fiInputTimer=setTimeout(()=>fiEdit(key,value),350);}
function fiEdit(key,value){
 clearTimeout(fiInputTimer);
 fiWhatIf={...fiWhatIf,[key]:['normType','stress'].includes(key)?value:Number(value)};fiSimulation=null;fiAnalysisCache=null;
 renderFinancialIndependence();savePlannerState();
}
function fiGetAnalysis(){
 const cfg={...(P.fiConfig||{}),...fiWhatIf,enabled:true};
 cfg.portfolioReturn=cfg.portfolioReturn??.075;
 cfg.vests={};
 const key=JSON.stringify([P,cfg]),signature=key+fiAdvanced;
 if(fiAnalysisCache?.signature===signature)return fiAnalysisCache.data;
 if(fiAnalysisCache?.key!==key)fiCancelMarket();
 const data=PlannerFI.analyze(P,cfg,fiEngine(),{scan:fiAdvanced,stresses:fiAdvanced});fiAnalysisCache={key,signature,data};return data;
}
function fiToggleSS(){const c=fiGetAnalysis().c;if(c.ssLevel>0)fiWhatIf={...fiWhatIf,ssRemembered:c.ssLevel};fiEdit('ssLevel',c.ssLevel>0?0:fiWhatIf.ssRemembered||1);}
function fiSwitch(){fiCancelMarket();fiWhatIf={...fiWhatIf,enabled:fiWhatIf.enabled===false};fiSimulation=null;fiAnalysisCache=null;renderFinancialIndependence();savePlannerState();}
function fiToggleAdvanced(){fiAdvanced=!fiAdvanced;renderFinancialIndependence();}
function fiReset(){fiWhatIf={};fiSimulation=null;fiAnalysisCache=null;renderFinancialIndependence();savePlannerState();}
function fiView(key,value){if(key==='year')fiYear=Number(value);if(key==='series')fiSeries=value;if(key==='real')fiReal=value==='real';if(key==='focus')fiFocus=!fiFocus;if(key==='comparison')fiComparisonView=value;renderFinancialIndependence();}
function fiTryYear(year){fiWhatIf={...fiWhatIf,transitionYear:Number(year)};fiYear=Number(year);fiAnalysisCache=null;fiSimulation=null;renderFinancialIndependence();savePlannerState();}
function fiHistory(who,year,value){const c=fiGetAnalysis().c,key=who+'EarningsHistory',h={...c[key]};if(value==='')delete h[year];else h[year]=Math.max(0,Number(value)||0);fiWhatIf={...fiWhatIf,[key]:h};fiAnalysisCache=null;fiSimulation=null;renderFinancialIndependence();savePlannerState();}
function fiQueueHistory(who,year,value){clearTimeout(fiInputTimer);fiInputTimer=setTimeout(()=>fiHistory(who,year,value),350);}
const fiTrials=2000;
function fiCancelMarket(){
 fiWorker?.terminate();fiWorker=null;fiProgress=0;fiSimulation=null;fiError=false;
}
function fiConfidence(){
 if(fiSimulation){
  const {funded,trials}=fiSimulation,pct=100*funded/trials;
  const band=pct>=95?'Very strong':pct>=90?'Comfortable':pct>=80?'Viable with flexibility':'High risk';
  return `<strong>${Number(pct.toFixed(2))}% · ${band}</strong><span>${funded.toLocaleString('en-US')} of ${trials.toLocaleString('en-US')} paths funded every year</span><button onclick="fiRunSimulation()">Run again</button>`;
 }
 if(fiWorker)return `<progress value="${fiProgress}" max="${fiTrials}"></progress><span>${fiProgress} of ${fiTrials} paths</span><button onclick="fiCancelMarket();fiUpdateConfidence()">Cancel</button>`;
 return `${fiError?'<span>Simulation unavailable. Retry when connected.</span>':''}<button onclick="fiRunSimulation()">Run 2,000 simulations</button>`;
}
function fiUpdateConfidence(){
 const el=document.getElementById('fiConfidence');if(el)el.innerHTML=fiConfidence();
 const box=document.getElementById('fiOutcome');
 if(box&&fiAnalysisCache&&(!fiWorker||fiProgress===0))box.outerHTML=fiOutcome(fiAnalysisCache.data);
}
function fiRunSimulation(){
 if(fiWorker)return;
 const a=fiGetAnalysis();
 fiCancelMarket();
 try{
  const worker=fiWorker=new Worker('/fi-market-worker.js');
  worker.onmessage=({data})=>{
   if(worker!==fiWorker)return;
   fiProgress=data.done;
   if(data.done===fiTrials){worker.terminate();fiWorker=null;fiSimulation=data;}
   fiUpdateConfidence();
  };
  worker.onerror=()=>{if(worker===fiWorker){fiCancelMarket();fiError=true;fiUpdateConfidence();}};
  worker.postMessage({plan:a.plan,trials:fiTrials});
 }catch(e){fiCancelMarket();fiError=true;}
 fiUpdateConfidence();
}
async function fiSave(){
 const a=fiGetAnalysis();if(fiWhatIf.enabled===false)return;
 const name=document.getElementById('fiSaveName')?.value.trim()||`Financial Independence — ${a.c.transitionYear}`;
 const params=keepAssumptions({...P,planEndYear:a.plan.planEndYear,fiConfig:{...a.c,enabled:true}});
 const id=advUuid(),s={id,name,params,color:'#406d52',results:a.result};
 const btn=document.getElementById('fiSaveButton');if(btn)btn.disabled=true;
 try{const r=await fetch('/api/scenarios',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,name,color:s.color,params})});if(!r.ok)throw new Error('HTTP '+r.status);scenarios.push(s);showToast('Saved '+name,'green');renderCaseControl();}
 catch(e){showToast('Scenario was not saved: '+e.message,'red');}finally{if(btn)btn.disabled=false;}
}
let fiReturnsChart=null,fiLongView=false;
const fiRateLabel=r=>Number((100*r).toFixed(3))+'%';
const fiTint=r=>r===.05?'#a46326':r===.075?'#10675c':r===.1?'#446999':'#644a7d';
const fiZoom=c=>Math.max(c.normBirthYear+65,c.transitionYear+10);
function fiOutcome(a){
 const {c,plan,failYear}=a,end=plan.planEndYear;
 const flags=[];
 if(a.rateYear){
  const peak=Number.isFinite(a.peakRate)?' Peak draw of '+fiRateLabel(Number(a.peakRate.toFixed(4)))+' in '+a.peakYear+'.':'';
  flags.push('Withdrawals exceed '+fiRateLabel(c.maxWithdrawal)+' in '+a.highYears+' '+(a.highYears===1?'year':'years')+'.'+peak);
 }
 if(a.reserveYear){
  const target=c.reserve*(1+(plan.expenseInflation||0))**(a.reserveYear-(plan.planStartYear||2026));
  flags.push('Cash and taxable investments first fall below the '+fiMoney(target)+' reserve target in '+a.reserveYear+'.');
 }
 if(a.downturnFailYear)flags.push('A 30% market drop in '+c.transitionYear+' would leave a gap in '+a.downturnFailYear+'.');
 if(fiSimulation&&fiSimulation.funded<.9*fiSimulation.trials)
  flags.push(Number((100*fiSimulation.funded/fiSimulation.trials).toFixed(2))+'% of simulations fund every year, below the 90% target.');
 const state=failYear?'red':flags.length?'yellow':'green';
 let title='Spending funded through '+end;
 let lines=['Income and available investments cover every year.'];
 if(failYear){
  title='First funding gap in '+failYear;
  const row=a.result.R.find(r=>r.yr===failYear);
  lines=[row?.liq<0?'After income and available investments, the year ends '+fiDollars(-row.liq)+' short.':'The projection cannot verify funding for this year.'];
  if(failYear<c.transitionYear)lines.push('The gap occurs before your planned exit.');
  else if(row?.stripeSalesBlocked&&row.sEnd>0)lines.push('Stripe sales are blocked that year.');
  else if(row?.k401>0&&failYear-c.normBirthYear<60)lines.push('The plan allows retirement withdrawals starting in '+(c.normBirthYear+60)+'.');
 }else if(flags.length)lines=flags;
 const label=failYear?'Plan falls short':flags.length?'Funded with '+flags.length+' '+(flags.length===1?'flag':'flags'):'Plan works';
 return `<div class="fi-outcome" id="fiOutcome" role="status" data-state="${state}"><div>
  <span>${label} · Exit in ${c.transitionYear} · ${fiRateLabel(c.portfolioReturn)} annual return</span>
  <h3>${title}</h3>${lines.map(line=>'<p>'+fiEscape(line)+'</p>').join('')}</div>
  <div><span>Portfolio at exit</span><strong>${failYear&&failYear<c.transitionYear?'—':fiMoney(PlannerFI.investments({...a.opening,yr:c.transitionYear},plan,c))}</strong><small>${failYear&&failYear<c.transitionYear?'Gap before exit':'Including '+fiMoney(a.opening.sEnd)+' in Stripe'}</small></div></div>`;
}
function fiReturnPanel(a){
 const {c,returnPaths:paths}=a,selected=c.portfolioReturn;
 const realEnd=PlannerFI.investments(a.final,a.plan,c)/(1+(P.expenseInflation??0))**(a.final.yr-(P.planStartYear||2026));
 const limit=fiRateLabel(c.maxWithdrawal);
 const high=a.highYears?`${a.highYears} yr above ${limit} · ${a.longest} in a row`:`No funded years above ${limit}`;
 const end=a.plan.planEndYear,until=fiLongView?end:Math.min(end,fiZoom(c));
 return `<section class="fi-returns" aria-label="Portfolio return comparison">
  ${fiOutcome(a)}
  ${c.stress!=='base'?`<button class="ui-btn" onclick="fiEdit('stress','base')">Stress test active · Clear stress</button>`:''}
  <div class="fi-confidence"><div><b>Market confidence</b><div id="fiConfidence" aria-live="polite">${fiConfidence()}</div></div>
   <details><summary>How it works</summary><p>Each path varies annual returns from the plan start, using ${fiRateLabel(P.mcVol??.14)} volatility and ${fiRateLabel(selected)} average return from exit. Unsold Stripe follows the same return after exit. Income, spending assumptions and the selected stress stay fixed. Success means every year is funded through ${end}.</p><p>95% and up · Very strong<br>90% to under 95% · Comfortable<br>80% to under 90% · Viable with flexibility<br>Under 80% · High risk</p><p>These are planning guidelines. Results vary across runs.</p></details>
  </div>
  <div class="fi-rate-head"><h3>Annual portfolio return</h3><button class="fi-simple-reset" onclick="fiReset()">Reset preview</button></div>
  <div class="fi-rates" role="group" aria-label="Choose a return">${paths.map(x=>`<button style="--rate:${fiTint(x.rate)}" aria-pressed="${x.rate===selected}" onclick="fiEdit('portfolioReturn',${x.rate})">
   <b>${fiRateLabel(x.rate)}</b><span>${x.failYear?'Gap in '+x.failYear:'Funded to '+end}</span></button>`).join('')}</div>
  <div class="fi-path"><canvas id="fiReturnPaths" role="img" aria-label="Year-end investments at different annual returns"></canvas></div>
  <div class="fi-range"><span>${c.transitionYear-1} – ${until}</span><button aria-pressed="${fiLongView}" onclick="fiLongView=!fiLongView;renderFinancialIndependence()">${fiLongView?'Zoom to '+fiZoom(c):'Full timeline to '+end}</button></div>
  <div class="fi-insights">
   <div><span>Lowest accessible balance</span><b>${a.failYear&&a.failYear<c.transitionYear?'—':fiMoney(Math.max(0,a.minReal))}</b><small>${a.failYear&&a.failYear<c.transitionYear?'Gap before exit':a.minRealYear+' · today’s dollars'}</small></div>
   <div><span>Portfolio in ${end}</span><b>${a.failYear?'—':fiMoney(realEnd)}</b><small>${a.failYear?'Projection stops at gap':'Today’s dollars'}</small></div>
   <div><span>Peak withdrawal</span><b>${a.peakYear?(Number.isFinite(a.peakRate)?fiRateLabel(Number(a.peakRate.toFixed(4))):'No available assets')+' · '+a.peakYear:'—'}</b><small>${high}</small></div>
  </div>
  <p class="fi-downturn"><b>−30% market return in ${c.transitionYear}</b> · ${a.downturnFailYear?'First gap in '+a.downturnFailYear:'Funded through '+end}${!['base','downturn'].includes(c.stress)?' (tested separately)':''}</p>
  <p>One rate from January ${c.transitionYear} for investments, including retirement and unsold Stripe. No new Stripe awards or vesting. Home equity is excluded.</p>
  <small>Chart in nominal dollars · Lines stop at the first funding gap. Private assets enter when tradable.</small>
 </section>`;
}
function fiDrawReturns(a){
 const {c,returnPaths:paths}=a;
 const until=fiLongView?a.plan.planEndYear:fiZoom(c);
 const shown=x=>x.points.filter(p=>p.year<=until);
 const datasets=paths.map(x=>({
   label:fiRateLabel(x.rate),data:shown(x).map(p=>p.value),borderColor:fiTint(x.rate),
   borderWidth:x.rate===c.portfolioReturn?3:2,pointRadius:shown(x).map(p=>p.year===x.failYear?4:0),
   pointBackgroundColor:fiTint(x.rate),pointHoverRadius:4,pointHitRadius:12,
   borderDash:x.rate===.05?[5,3]:x.rate===.1?[2,3]:[],tension:0
 }));
 const compact=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:1});
 fiReturnsChart=new Chart(document.getElementById('fiReturnPaths'),{type:'line',data:{labels:shown(paths[0]).map(p=>p.year),datasets},
   options:{animation:false,responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},
    plugins:{legend:{display:false},datalabels:{display:false},tooltip:{backgroundColor:'#103b31',callbacks:{label:t=>t.dataset.label+'   '+fiMoney(t.parsed.y)}}},
    scales:{x:{ticks:{maxTicksLimit:6,maxRotation:0},grid:{display:false}},y:{beginAtZero:true,ticks:{maxTicksLimit:5,callback:v=>compact.format(v)},grid:{color:'#e3ebe7'}}}}});
}
function renderFinancialIndependence(){
 const host=document.getElementById('fiRoot');if(!host)return;fiCloseHelp();
 const opened=new Set([...host.querySelectorAll('details[open]')].map(d=>d.dataset.fiDetail));
 const a=fiGetAnalysis(),c=a.c,on=fiWhatIf.enabled!==false;
 // A disabled preview shows the original path and can never change the active plan.
 const rows=on?a.result.R:a.original.R,year=Math.max(c.transitionYear,Math.min(fiYear,rows.at(-1).yr));fiYear=year;
 const row=rows.find(r=>r.yr===year)||rows.at(-1),st=a.stats.find(r=>r.yr===year);
 const atYear=(v,y)=>fiReal?v/(1+(P.expenseInflation||0))**(y-(P.planStartYear||2026)):v;
 const unit=v=>fiReal?v/(1+(P.expenseInflation||0))**(year-(P.planStartYear||2026)):v;
 const status=on?a.status:'Preview off',tone=on?fiTone(status):'watch';
 const input=(label,key,value,step=1000)=>`<label>${label}<input type="number" aria-label="${label}" value="${Number(Number(value).toFixed(3))}" min="${key==='horizonAge'?90:key.endsWith('ClaimAge')?62:key.includes('LateStart')||key.includes('LateEnd')?65:key.endsWith('StopAge')?35:key.endsWith('DeathAge')?67:key.includes('Growth')?-.1:0}" max="${key.endsWith('ClaimAge')?70:key.endsWith('StopAge')?90:key.includes('LateStart')||key.includes('LateEnd')?100:1e9}" step="${step}" oninput="fiQueueEdit('${key}',this.value)" onchange="fiEdit('${key}',this.value)"></label>`;
 const growth=(label,key,v)=>`<label>${label}<span class="fi-input-unit"><input type="number" aria-label="${label}" value="${(v*100).toFixed(1)}" min="${['ssCola','ssWageGrowth','healthInflation','maxWithdrawal','privateLiquidityPct','privateBasisPct'].includes(key)||key.endsWith('Source')?0:-10}" max="${key.endsWith('Source')||key==='privateLiquidityPct'||key==='privateBasisPct'?100:key==='maxWithdrawal'?25:['ssCola','ssWageGrowth'].includes(key)?10:15}" step=".5" oninput="fiQueueEdit('${key}',Number(this.value)/100)" onchange="fiEdit('${key}',Number(this.value)/100)">%</span></label>`;
 const detail=(id,title,body)=>`<details data-fi-detail="${id}" ${opened.has(id)?'open':''}><summary>${title}</summary>${body}</details>`;
 const metric=(label,value,caption='')=>`<div class="fi-metric"><span>${label}</span><strong>${value}</strong>${caption?`<small>${caption}</small>`:''}</div>`;
 const next=a.earliest?'Earliest fully funded exit · '+a.earliest:'No fully funded exit in the years tested';
 const percent=v=>Number.isFinite(v)?(v*100).toFixed(1)+'%':'Exhausted';
 const scenarioName=scenarios[activeScenarioIdx]?.name||'Live plan';
 const ssCases=a.ssComparisons,ssNone=ssCases[0],ssReduced=ssCases[1],ssFull=ssCases[2];
 const ssNames=['No Social Security','Reduced · 75%','Full projected · 100%'];

 const fundedYearsSaved=ssNone.solvent!=null&&ssFull.solvent!=null?ssNone.solvent-ssFull.solvent:null;
 const privateValue=r=>r.fiActive?PlannerFI.grossPrivate(r,P,c):0;
 const investmentTotal=r=>r.liq+r.sEnd+privateValue(r)+r.k401;
 const minValue=x=>fiReal?Math.max(0,x.minReal):Math.max(0,x.min);
 const minYear=x=>fiReal?x.minRealYear:x.minYear;
 const portfolioAt=(x,age)=>{const r=x.result.R.find(r=>r.yr===c.normBirthYear+age);return r&&(!x.failYear||r.yr<x.failYear)?fiMoney(atYear(Math.max(0,investmentTotal(r)),r.yr)):'—';};
 const ssControls=['norm','nancy'].map(w=>{const name=w==='norm'?'Norm':'Nancy',r=a.result.R.find(r=>r[w==='norm'?'fiSSNorm':'fiSSNancy']>0);return `<div class="fi-person"><h4>${name}</h4><div class="fi-controls">${input(name+' claiming age (62–70)',w+'ClaimAge',c[w+'ClaimAge'],1)}${input(name+' SSA monthly estimate at full retirement age ('+(P.planStartYear||2026)+' dollars; 0 = modeled)',w+'SSMonthly',c[w+'SSMonthly'],100)}</div><p>${r?'First projected payment year '+r.yr+' · '+fiMoney(atYear(r[w==='norm'?'fiSSNorm':'fiSSNancy'],r.yr))+' / year in the selected dollar basis.':'No benefit is paid under the selected setting.'} ${c[w+'SSMonthly']>0?'SSA override: fixed estimate; confirm its future-earnings assumptions match this exit plan.':'Provisional: missing historical earnings count as zero, not an invented salary history.'}</p></div>`;}).join('');
 const laterControls=['norm','nancy'].map(w=>{const name=w==='norm'?'Norm':'Nancy';return `<div class="fi-person"><h4>${name}</h4><div class="fi-controls">${input(name+' regular retirement age',w+'StopAge',c[w+'StopAge'],1)}${input(name+' annual gross income after 65',w+'LateIncome',c[w+'LateIncome'],10000)}${input(name+' later income start age',w+'LateStart',c[w+'LateStart'],1)}${input(name+' final working age (inclusive)',w+'LateEnd',c[w+'LateEnd'],1)}${growth(name+' later income annual growth',w+'LateGrowth',c[w+'LateGrowth'])}</div></div>`;}).join('');
 const historyRows=Array.from({length:Math.max(0,(P.planStartYear||2026)-Math.min(c.normBirthYear,c.nancyBirthYear)-18)},(_,i)=>Math.min(c.normBirthYear,c.nancyBirthYear)+18+i).map(y=>`<tr><td>${y}</td>${['norm','nancy'].map(w=>`<td><input aria-label="${w==='norm'?'Norm':'Nancy'} covered earnings ${y}" type="number" min="0" step="1000" placeholder="Missing · $0" value="${c[w+'EarningsHistory'][y]??''}" oninput="fiQueueHistory('${w}',${y},this.value)" onchange="fiHistory('${w}',${y},this.value)"></td>`).join('')}</tr>`).join('');

 const annualGap=a.result.R.filter(r=>r.yr>=Math.max(c.normBirthYear+c.normStopAge,c.nancyBirthYear+c.nancyStopAge));
 const firstRetired=annualGap[0];
 const oneLater=a.candidates.find(x=>x.year===c.transitionYear+1),currentEnd=investmentTotal(a.final);
 const extraYearCushion=oneLater?atYear(oneLater.endInvestments-currentEnd,a.final.yr):null;

 
 const fiFunded=!a.failYear;
 const fiHeadline=fiFunded?'Funded through '+a.plan.planEndYear:'First unfunded year · '+a.failYear;
 const fiExplainer='Selling investments to cover expenses is part of the plan. Only an unpaid shortfall fails the funding test. Reserve and withdrawal warnings flag years to review.';
 const fiExitAssets=a.opening?PlannerFI.investments({...a.opening,yr:c.transitionYear},P,c,false):0;
 const fiSelected=ssCases.find(x=>x.level===c.ssLevel);
 const fiCapital=fiSelected?.fundingCapital;
 const guardrails=[
  {id:'funding',label:'Lifetime funding',pass:!a.failYear,title:'Fund every year through '+a.plan.planEndYear,
   text:'Your income, Social Security and available investments must cover modeled spending and taxes every year through '+a.plan.planEndYear+' (Norm age '+(a.plan.planEndYear-c.normBirthYear)+', Nancy age '+(a.plan.planEndYear-c.nancyBirthYear)+'). The model respects investment liquidity and retirement-account access rules. Home equity does not fund spending.'},
  {id:'reserve',label:'Liquidity reserve',pass:!a.reserveYear,title:'Keep a '+fiMoney(c.reserve)+' reserve in '+(P.planStartYear||2026)+' purchasing power',
   text:'Cash plus the taxable portfolio must stay above this floor at each year-end from your exit onward. The floor grows with spending inflation ('+((P.expenseInflation||0)*100).toFixed(1)+'% a year). Stripe, private assets, retirement accounts and home equity do not count toward this reserve unless proceeds have moved into cash or the taxable portfolio.'},
  {id:'withdrawal',label:'Withdrawal rate',pass:!a.rateYear,title:'Annual portfolio funding need ≤ '+(c.maxWithdrawal*100).toFixed(1)+'%',
   text:'Each year: the spending gap after income, plus home closing costs and taxes on investment sales and retirement withdrawals, divided by the start-of-year accessible investment value BEFORE future sale taxes. Eligible investments include cash, taxable assets, vested Stripe, private assets after the assumed liquidity date, and retirement from age 60; other debt is deducted. Sale taxes are charged only as realized, not deducted upfront. This annual limit is a configurable caution flag, not the classic 4% retirement rule or a probability of success.'}
 ];
 const guardrailHelp=guardrails.map(g=>`<span class="fi-guardrail" onmouseenter="fiOpenHelp(this.querySelector('button'))" onmouseleave="fiLeaveHelp(this.querySelector('button'))"><button type="button" class="fi-guardrail-button" data-pass="${g.pass}" aria-label="${g.label} — ${g.pass?'passes':'breached'}. Explain guardrail" aria-controls="fi-help-${g.id}" aria-describedby="fi-help-${g.id}" aria-expanded="false" onfocus="fiOpenHelp(this)" onblur="fiCloseHelp()" onclick="fiToggleHelp(this)"><span>${g.label}</span><span class="fi-info-icon" aria-hidden="true">i</span></button><span class="fi-guardrail-help" id="fi-help-${g.id}" role="tooltip" hidden><strong>${fiEscape(g.title)}</strong><span>${fiEscape(g.text)}</span></span></span>`).join('');
 const fiSimpleInput=(label,key,value,step)=>key==='transitionYear'
  ?`<label>${label}<input type="number" aria-label="${label}" value="${value}" min="${(P.planStartYear||2026)+1}" max="${c.normBirthYear+c.normStopAge}" step="1" onchange="if(this.value)fiEdit('transitionYear',this.value);else this.value=this.defaultValue"></label>`
  :`<label>${label}<input type="text" inputmode="numeric" aria-label="${label}" value="${fiDollars(value)}" onfocus="this.value=String(${Number(value)});this.select()" onblur="fiIncomeBlur(this,'${key}',${Number(value)})" onkeydown="if(event.key==='Enter')this.blur()"></label>`;
 const fiSimpleSS='<label>Social Security assumption<select aria-label="Social Security assumption" onchange="fiEdit(\'ssLevel\',this.value)">'+[[1,'Full estimated benefits'],[.75,'75% of benefits'],[0,'No Social Security']].map(([v,t])=>'<option value="'+v+'" '+(c.ssLevel===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
host.innerHTML=`<section class="fi-panel fi-simple ${fiAdvanced?'fi-show-advanced':''}" aria-label="Financial Independence"><div class="fi-title"><div><span class="fi-eyebrow">FINANCIAL INDEPENDENCE</span><h2>Make work a choice.</h2><p>${fiEscape(scenarioName)} · ${typeof experienceTown==='function'?experienceTown(P.locationConfig):'Current location'} · unchanged lifestyle · through ${a.plan.planEndYear}</p></div><button class="fi-toggle" aria-pressed="${on}" onclick="fiSwitch()">${on?'Preview on':'Preview off'}</button></div>
 ${on?fiReturnPanel(a):'<h3>Your original plan is unchanged.</h3>'}
 <details class="fi-safety-details" data-fi-detail="safety-report" ${opened.has('safety-report')?'open':''} ${!on?'hidden':''}>
 <summary>Funding details & warnings</summary>
 <div class="fi-decision" data-tone="${tone}">
 <h3>${fiEscape(fiHeadline)}</h3><p>${fiEscape(fiExplainer)}</p>
 <div class="fi-decision-facts">
  <div><span>Nonretirement investments at exit</span><strong>${fiMoney(atYear(fiExitAssets,c.transitionYear))}</strong><small>Start of ${c.transitionYear} · before sale taxes · excludes home and retirement</small></div>
  <div><span>Reserve warning</span><strong>${a.reserveYear||'None'}</strong><small>First year below the cash and taxable investment target</small></div>
  <div><span>Withdrawal warning</span><strong>${a.rateYear||'None'}</strong><small>First funded year above ${fiRateLabel(c.maxWithdrawal)} of available investments</small></div>
 </div>
 ${on&&a.transition?(()=>{const exit=a.transition,first=rows.find(r=>r.yr>=c.transitionYear&&(r.sHold+r.sSold)>0),opening=a.opening?.liq??P.startingLiquid??0;
 const proceeds=(exit.sSold||0)+(exit.sHold||0)-(exit.sTotalGainTax||0);
 return '<details class="pd-exit" data-fi-detail="exit-funding"><summary>How much does this exit depend on Stripe?</summary><p>Starting cash &amp; taxable investments: <b>'+fiMoney(atYear(opening,exit.yr))+'</b>. New cash elections after exit: <b>$0</b>. Modeled Stripe sale proceeds in '+exit.yr+': <b>'+fiMoney(atYear(proceeds,exit.yr))+'</b> after sale taxes.</p><p>'+(first?'First modeled sale: '+first.yr+'.':'No Stripe sales modeled after exit.')+' '+(exit.stripeSalesBlocked?'Sales are blocked in the exit year under this stress.':PlannerLiquidity.freelyLiquid(exit.yr,P)?'Stock is assumed freely sellable at exit.':'Sales depend on tender windows; the exit projection uses annual totals.')+'</p></details>';})():''}
 <div class="fi-guardrails" aria-label="Funding test and two warning indicators">${guardrailHelp}</div>
 ${fiAdvanced&&on&&a.status!=='Sustainable under assumptions'?'<p class="fi-cushion-note">'+(fiCapital!=null?'To fund every year after an exit in '+c.transitionYear+', the model estimates '+fiMoney(atYear(fiCapital,c.transitionYear))+' in additional liquid investments.':'Additional capital needed to fund every year could not be solved under the current assumptions.')+'</p>':''}
</div>
</details>
<section class="fi-simple-card" aria-label="Change your financial independence assumptions">
 <div class="fi-simple-card-head"><h3>Life after Stripe</h3></div>
 <div class="fi-simple-inputs">
  ${fiSimpleInput('Exit corporate work in','transitionYear',c.transitionYear,1)}
  ${fiSimpleInput('Your annual part-time income','normIncome',c.normIncome,10000)}
  ${fiSimpleInput('Nancy’s annual practice revenue','nancyIncome',c.nancyIncome,10000)}
  ${fiSimpleSS}
  <label>Custom return (%)<input type="number" aria-label="Custom annual portfolio return (%)" min="-50" max="50" step="0.5" value="${Number((c.portfolioReturn*100).toFixed(3))}" onchange="if(this.value!=='')fiEdit('portfolioReturn',Number(this.value)/100)"></label>
 </div>
 <div class="fi-simple-actions"><button class="ui-btn ui-btn-primary" ${!on?'disabled':''} onclick="fiSave()">Save this scenario</button><span>Preview only · your base plan stays unchanged</span></div><p class="fi-simple-footnote">Social Security estimates are provisional. Income is gross, before taxes and practice costs.</p>
</section>
<div class="fi-simple-more"><button aria-expanded="${fiAdvanced}" onclick="fiToggleAdvanced()">${fiAdvanced?'Hide advanced analysis':'Advanced analysis & assumptions'} <span aria-hidden="true">${fiAdvanced?'−':'+'}</span></button><span>Taxes, Social Security, private assets, stress tests and yearly cash flow</span></div>
<div class="fi-advanced" ${fiAdvanced?'':'hidden'}>
 <section class="fi-ss-comparison" aria-label="Social Security exit comparison"><div class="fi-year-head"><div><span class="fi-eyebrow">HOW SOCIAL SECURITY CHANGES YOUR EXIT</span><h3>One plan. Three safety nets.</h3></div><button class="fi-toggle" aria-pressed="${c.ssLevel>0}" onclick="fiToggleSS()">Social Security ${c.ssLevel>0?'On':'Off'}</button></div><div class="fi-ss-options" role="group" aria-label="Social Security sensitivity">${ssCases.map((x,i)=>`<button aria-pressed="${c.ssLevel===x.level}" onclick="fiEdit('ssLevel',${x.level})">${ssNames[i]}</button>`).join('')}</div><div class="fi-ss-grid">${ssCases.map((x,i)=>`<article data-selected="${x.level===c.ssLevel}" data-tone="${fiTone(x.status)}"><span>${ssNames[i]}</span><strong>${x.earliest||'None found'}</strong><small>Earliest fully funded exit</small><dl><div><dt>${c.transitionYear} transition</dt><dd>${x.status==='Sustainable under assumptions'?'Funded':x.status}</dd></div><div><dt>Portfolio at age 90</dt><dd>${portfolioAt(x,90)}</dd></div><div><dt>First unfunded year</dt><dd>${x.failYear||'None through horizon'}</dd></div></dl></article>`).join('')}</div><div class="fi-ss-impact"><span><b>${fundedYearsSaved===null?'—':fundedYearsSaved}</b> years sooner to a fully funded lifetime</span><span><b>${ssNone.fundingCapital!=null&&ssFull.fundingCapital!=null?fiMoney(atYear(Math.max(0,ssNone.fundingCapital-ssFull.fundingCapital),c.transitionYear)):'—'}</b> less added investment capital · lifetime funding</span></div><p>${fiReal?(P.planStartYear||2026)+' purchasing power.':'Future nominal dollars.'} The exit search holds spending and retirement ages fixed. Each selected exit must cover expenses through ${a.plan.planEndYear}. Healthcare costs respond to taxes and income; inherited lifestyle categories stay fixed.</p></section>
 <div class="fi-controls">${input('Transition year','transitionYear',c.transitionYear,1)}${input('Norm gross income / year','normIncome',c.normIncome,10000)}${input('Nancy practice revenue / year','nancyIncome',c.nancyIncome,10000)}${growth('Norm annual income growth','normGrowth',c.normGrowth)}${growth('Nancy annual revenue growth','nancyGrowth',c.nancyGrowth)}<label>Norm’s work type<select aria-label="Norm work type" onchange="fiEdit('normType',this.value)"><option value="w2" ${c.normType==='w2'?'selected':''}>Part-time W-2</option><option value="consulting" ${c.normType==='consulting'?'selected':''}>Independent consulting</option></select></label></div>
 <div class="fi-context"><span>Expenses preserved</span>${c.extraHealth===0?'<span>Pre-65 health coverage needs a quote</span>':''}<span>Social Security estimates provisional</span><span>${fiRateLabel(c.portfolioReturn)} annual return after exit</span><span>Regular work stops at configured ages</span><button onclick="fiReset()">Reset What-If</button></div>
 ${detail('social-security','Social Security · claiming, estimates & earnings records',`${ssControls}<div class="fi-controls">${growth('Annual Social Security COLA','ssCola',c.ssCola)}${growth('Future national wage / SS cap growth','ssWageGrowth',c.ssWageGrowth)}</div><details data-fi-detail="ss-history"><summary>Enter historical Social Security-covered earnings</summary><p>Use the annual Social Security earnings column from your SSA records, in that year’s nominal dollars. Missing years are zero. Future years always come from the current income model; a transition or lower earnings changes the highest-35-year estimate. You can instead enter an FRA monthly estimate above, in plan-start dollars, with matching future work assumptions.</p><div class="fi-table-wrap"><table><thead><tr><th>Year</th><th>Norm · covered earnings</th><th>Nancy · covered earnings</th></tr></thead><tbody>${historyRows}</tbody></table></div></details><p>Uses the SSA highest 35 wage-indexed years, zero-filled to 35, insured-status credits, age-62 bend points and 90% / 32% / 15% formula; claiming adjustments and COLAs are applied separately. Future wage indexes, caps and COLAs are assumed, not official future SSA amounts. Earnings after claiming can replace lower years starting the following January. Claiming and birthdays use January 1: partial years, the special first-year monthly test and month-specific FRA-year earnings limits require an SSA quote. Before FRA, earned income can withhold benefits; withheld months restore the retirement reduction at FRA. No earnings test after FRA. Spousal benefits add only the excess above own PIA after the other spouse claims; delayed credits do not increase the spousal base.</p><details data-fi-detail="ss-survivor"><summary>Survivor planning assumptions</summary><div class="fi-controls">${input('Norm first survivor year at age (110 = beyond horizon)','normDeathAge',c.normDeathAge,1)}${input('Nancy first survivor year at age (110 = beyond horizon)','nancyDeathAge',c.nancyDeathAge,1)}</div><p>Both are assumed alive throughout the default age-90 horizon. An earlier survivor year removes that person’s earnings and benefit; at or after the survivor’s FRA / selected claim age, the larger own or survivor benefit replaces the smaller, never both in full. Applies delayed credits and the 82.5%-of-PIA widow(er) floor for an early claimant. Survivor years begin January 1 after the assumed death year and use single federal/SS tax thresholds. NY supplemental-tax recapture remains an approximation for a single survivor. Early survivor claiming, dependent-child benefits, remarriage and disability are outside this annual retirement model. Spending is not reduced on death.</p></details><p><a href="https://www.ssa.gov/oact/cola/Benefits.html" target="_blank" rel="noopener">SSA calculation method</a> · <a href="https://www.ssa.gov/oact/quickcalc/early_late.html" target="_blank" rel="noopener">Claiming adjustments</a> · <a href="https://www.irs.gov/publications/p915" target="_blank" rel="noopener">IRS benefit taxation</a></p>`)}
 ${detail('later-income','Income After 65 · optional work & retirement ages',`${laterControls}<p>Zero means no optional later earnings. Regular work ends at the selected regular retirement age, even if before or after 65. Optional work begins at the later of that stopping age and the chosen start age, runs through the final age inclusive, and never stacks with regular income. Amounts are gross nominal dollars in the selected start-age year; growth begins at that start age. Norm keeps the selected W-2 / consulting treatment. Nancy keeps practice overhead, home-office deductions and self-employment taxes.</p>`)}
 ${detail('private','Private investments · future liquidity',`<div class="fi-controls">${input('Private assets tradable from','privateLiquidityYear',c.privateLiquidityYear,1)}${growth('Share of private assets becoming tradable','privateLiquidityPct',c.privateLiquidityPct)}${growth('Estimated tax basis as % of private value','privateBasisPct',c.privateBasisPct)}</div><p>The existing other private assets balance (excluding vested Stripe) remains illiquid before the selected year. From that year, the chosen share becomes saleable, counts toward accessible investments before future sale taxes, and can fund spending when needed. The remainder stays in net worth but cannot fund expenses. Only actual sales trigger capital-gains tax. Basis defaults to 25% of starting private value until you provide actual cost basis. Listing dates, valuations, sale restrictions and future tax rates are assumptions, not guarantees. No additional value is created when assets become public. The original plan remains unchanged.</p>`)}
 ${detail('safety','Safety, retirement & coverage',`<div class="fi-controls">${input('Minimum liquid reserve (plan-start dollars)','reserve',c.reserve,25000)}${growth('Withdrawal warning threshold','maxWithdrawal',c.maxWithdrawal)}${input('Norm birth year','normBirthYear',c.normBirthYear,1)}${input('Nancy birth year','nancyBirthYear',c.nancyBirthYear,1)}${input('Planning horizon age (minimum 90)','horizonAge',c.horizonAge,1)}${input('Extra pre-Medicare health coverage / year at exit','extraHealth',c.extraHealth,1000)}${input('Medicare supplements / Part D per person (2026 dollars)','medicareOther',c.medicareOther,100)}${input('Medicare already in medical budget / household (plan-start dollars)','medicareCredit',c.medicareCredit,100)}${growth('Annual healthcare cost inflation','healthInflation',c.healthInflation)}${input('Norm retirement saving / year','contribution',c.contribution,1000)}${input('Consulting operating costs / year','consultingOverhead',c.consultingOverhead,1000)}${growth('Norm NY-source income share','normNySource',c.normNySource)}${growth('Nancy NY-source practice share','practiceNySource',c.practiceNySource)}</div><p>The withdrawal threshold only flags high draws. The reserve target grows with inflation and affects which assets are sold first. Falling below it triggers a warning. All existing spending is preserved. Extra pre-65 coverage is an incremental household quote at exit, scaled by the number of people under 65. From 65, Part B uses the 2026 $202.90 monthly premium per person plus B/D IRMAA from MAGI two years earlier (including gains and retirement withdrawals), inflated with the healthcare assumption. Part D / supplement / out-of-pocket amounts need quotes; the optional budget credit avoids double-counting premiums already in your medical category. No ACA subsidies, IRMAA life-event appeal, long-term care or Part A premium is inferred. Premium-free Part A assumes at least 40 covered-work credits. Employer matching and current payroll benefits stop at exit. New contributions default to $0. Nancy retains the scenario’s overhead and home-office deductions. Norm’s birth year and coverage costs still need confirmation.</p>`)}
 <div class="fi-chart-head"><div><span class="fi-eyebrow">THE PATH AFTER CORPORATE LIFE</span><h3>Same lifestyle. Different income.</h3></div><div class="fi-chart-controls"><select aria-label="Financial independence comparison" onchange="fiView('comparison',this.value)"><option value="ss" ${fiComparisonView==='ss'?'selected':''}>With / without Social Security</option><option value="original" ${fiComparisonView==='original'?'selected':''}>Original / Financial Independence</option></select><button class="ui-btn" aria-pressed="${fiFocus}" onclick="fiView('focus')">${fiFocus?'Show original comparison':'Focus on FI path'}</button><select aria-label="Financial independence chart measure" onchange="fiView('series',this.value)">${[['portfolio','All investments incl. retirement'],['investments','Investments excl. retirement'],['liquid','Cash + taxable portfolio'],['wealth','Total net worth'],['stripe','Vested Stripe']].map(([v,n])=>`<option value="${v}" ${v===fiSeries?'selected':''}>${n}</option>`).join('')}</select><select aria-label="Financial independence dollar basis" onchange="fiView('real',this.value)"><option value="nominal" ${!fiReal?'selected':''}>Future dollars</option><option value="real" ${fiReal?'selected':''}>${P.planStartYear||2026} dollars</option></select></div></div><div class="fi-trajectory-heading"><span class="fi-eyebrow">YOUR INVESTMENT PATH</span><h3>How your portfolio evolves</h3><p>Same spending, ${c.ssLevel===.75?'75% estimated':'full estimated'} benefits versus no Social Security. ${fiReal?(P.planStartYear||2026)+' purchasing-power dollars':'Future nominal dollars'}.</p></div>
<div class="fi-chart"><canvas id="fiTrajectory" aria-label="Original plan compared with Financial Independence" role="img"></canvas></div><p class="fi-chart-caption">${fiReal?'Inflation-adjusted':'Nominal'} dollars. ${fiComparisonView==='ss'?'Same exit year and lifestyle in both Social Security paths; all investments include retirement accounts, even before withdrawal eligibility.':'The original case line stops at its saved horizon ('+(P.planEndYear||2058)+'); the FI path continues through '+a.plan.planEndYear+'.'} Negative values after a funding failure are cumulative unfunded spending, not available borrowing. Use the legend or focus control to isolate a path.</p>
 <div class="fi-year-head"><h3>A year in focus</h3><select aria-label="Financial independence cash-flow year" onchange="fiView('year',this.value)">${rows.filter(r=>r.yr>=c.transitionYear).map(r=>`<option value="${r.yr}" ${r.yr===year?'selected':''}>${r.yr} · age ${r.yr-c.normBirthYear}</option>`).join('')}</select></div><div class="fi-primary fi-cash">${metric('Gross household earnings',fiMoney(unit(row.gross)))}${metric('After-tax earned income',fiMoney(unit(row.fiNetEarned??row.netTC)),'Before Social Security; after practice costs & retirement saving')}${metric('Social Security · gross',fiMoney(unit(row.fiSS||0)),'Separate from earned income')}${metric('Net household income',fiMoney(unit(row.netTC)),'Includes Social Security after ordinary tax')}${metric('Household spending',fiMoney(unit(row.totEFull)),row.fiHealth?'Includes incremental coverage':'Exactly the selected spending plan')}${metric(row.flowFull>=0?'Annual surplus':'Portfolio funding needed',fiMoney(unit(Math.abs(row.flowFull))),`Draw rate ${percent(on?(st?.rate||0):0)} · sales taxes & closing costs are in the draw rate`)}</div>
 ${detail('ages','Retirement cushion · ages 65, 75, 85 & 90',`<div class="fi-table-wrap"><table><thead><tr><th>Metric</th>${ssNames.map(n=>`<th>${n}</th>`).join('')}</tr></thead><tbody>${[65,75,85,90].map(age=>`<tr><td>Portfolio at ${age} · ${c.normBirthYear+age}</td>${ssCases.map(x=>`<td>${portfolioAt(x,age)}</td>`).join('')}</tr>`).join('')}<tr><td>Additional exit investment capital · lifetime funding only</td>${ssCases.map(x=>`<td>${x.fundingCapital==null?'Not solvable':fiMoney(atYear(x.fundingCapital,c.transitionYear))}</td>`).join('')}</tr><tr><td>Minimum total investment portfolio</td>${ssCases.map(x=>`<td>${fiMoney(Math.max(0,fiReal?x.portfolioMinReal:x.portfolioMin))} · ${fiReal?x.portfolioMinRealYear:x.portfolioMinYear}</td>`).join('')}</tr><tr><td>Minimum accessible investments</td>${ssCases.map(x=>`<td>${fiMoney(minValue(x))} · ${minYear(x)}</td>`).join('')}</tr></tbody></table></div><p>Figures use the selected dollar basis and Norm’s age; birth years are editable. Portfolio includes cash, taxable investments, vested Stripe, eligible tradable private assets and retirement, all before future sale / withdrawal taxes; it excludes home and locked private assets. Accessible balance includes retirement only when eligible. Exhausted assets show $0; the unfunded year remains visible above. Capital figures solve for additional liquid investments at the beginning of the chosen exit year. The inherited pooled capital-gains / basis assumptions apply; spending assumptions stay fixed and they are not a universal nest-egg target. Zero means no added capital needed, not a zero required portfolio.</p>`)}
 ${detail('diagnosis','Why the plan tightens — and what would fix it',`<p>${ssNone.failYear?'Without Social Security, the first unfunded year is '+ssNone.failYear+' (Norm age '+(ssNone.failYear-c.normBirthYear)+').':'Without Social Security, spending is funded through the full horizon.'} ${ssFull.failYear?'Full projected benefits move the first unfunded year to '+ssFull.failYear+'.':'Full projected benefits fund the complete age-'+c.horizonAge+' horizon.'} ${ssReduced.failYear?'At 75% benefits the first unfunded year is '+ssReduced.failYear+'.':'At 75% benefits the horizon is funded.'}</p><p>${firstRetired?'At the first year both regular incomes have stopped ('+firstRetired.yr+'), unchanged lifestyle spending plus healthcare is '+fiMoney(atYear(firstRetired.totEFull,firstRetired.yr))+'; gross Social Security is '+fiMoney(atYear(firstRetired.fiSS||0,firstRetired.yr))+'. ':''}Costs for adult children remain as the original plan models them. Medicare is added separately; household costs never automatically drop because work stops.</p><p>${a.requiredNorm?'Estimated starting income needed from Norm to cover the full horizon with Nancy unchanged · '+fiMoney(a.requiredNorm)+'. ':''}${a.fundingLateIncome>0?'Alternatively, about '+fiMoney(a.fundingLateIncome)+' in annual earnings starting at 65 and growing through 75 closes the modeled shortfall.':''} Use the exit-year rail to test a later corporate exit.</p>`)}

 <div class="fi-section"><span class="fi-eyebrow">FIND YOUR EXIT</span><h3>${fiEscape(next)}</h3><p>Tested through ${c.normBirthYear+c.normStopAge} with the selected return.</p><div class="fi-years" aria-label="Transition year funding results">${a.candidates.map(x=>`<button data-tone="${fiTone(x.status)}" aria-pressed="${x.year===c.transitionYear}" title="${x.status}" onclick="fiTryYear(${x.year})"><strong>${x.year}</strong><span>${x.status==='Sustainable under assumptions'?'Funded':x.status}</span></button>`).join('')}</div><p>${extraYearCushion!=null&&!a.failYear&&!oneLater.failYear?`One extra corporate year (${c.transitionYear+1}) changes the ${a.plan.planEndYear} portfolio by ${fiMoney(extraYearCushion)} in the selected dollar basis. `:''}Each additional year is recalculated with the same retirement ages, income inputs and spending. This is a deterministic search, not a probability of success.</p></div>
 <div class="fi-section"><div class="fi-year-head"><div><span class="fi-eyebrow">STRESS TEST</span><h3>What would break the plan?</h3></div><select aria-label="Financial independence stress preset" onchange="fiEdit('stress',this.value)">${[['base','Base returns'],['downturn','Market decline at exit −30%'],['earnings25','Both incomes −25%'],['earnings50','Both incomes −50%'],['early','Both retire 10 years earlier'],['combined','Stripe −30%, tenders delayed, work interrupted']].map(([v,n])=>`<option value="${v}" ${c.stress===v?'selected':''}>${n}</option>`).join('')}</select></div><div class="fi-stress">${a.stressResults.map(x=>`<div data-tone="${fiTone(x.status)}"><strong>${({base:'Base',downturn:'Market downturn',earnings25:'Earnings −25%',earnings50:'Earnings −50%',early:'Retire 10 years earlier',combined:'Combined Stripe & income stress'})[x.stress]}</strong><span>${x.failYear?'Unfunded':'Funded'}</span><small>${x.failYear?'First gap in '+x.failYear:'Through '+a.plan.planEndYear}</small></div>`).join('')}</div><p>Market stress sets the whole portfolio return to −30% in the exit year, including unsold Stripe. Combined stress marks Stripe down 30%, blocks sales for two years and removes both earned incomes in the exit year. Earnings stress applies to both incomes from exit. Early retirement reduces both stopping ages by 10 years.</p></div>
 ${detail('equity','Equity, taxes & modeling assumptions',`<p>January 1 exit. Future Stripe salary, bonuses, awards and performance grants stop. No new vesting is modeled. Vested holdings earn the same annual return as the rest of the portfolio from the exit year, replacing separate tender price growth.</p><p>Existing tender windows and sale caps apply to vested shares; former-employee participation must be confirmed. Annual liquidity modeling does not guarantee cash on a specific payment date. Accessible investments exclude home equity and still-locked private assets, use gross values before future sale taxes for tradable private assets and Stripe, and include the retirement pool from age 60. Retirement withdrawals incur ordinary income tax; no early withdrawal exceptions are assumed. RMDs begin at 75 using the Uniform Lifetime Table. The existing combined retirement pool is assumed owned by Norm and tax-deferred.</p><p>Consulting pays self-employment tax (with the deductible half), and conservatively uses SSTB QBI treatment. Nancy’s private-practice revenue is before existing overhead and self-employment taxes. NJ/NY sourcing controls apply after exit. Retirement state exclusions, pensions, ACA subsidies, Roth balances and long-term care are not inferred. Social Security is taxed under the federal provisional-income formula (including realized gains and distributions), exempt from NY / NJ state tax, and excluded from payroll taxes. Medicare is an expense, not also deducted from the benefit check. Existing simplified capital-gains and state-tax allocation assumptions remain. Beyond the original horizon, expenses and returns continue under the same model; the original comparison also continues its modeled income. Children’s adult costs are not automatically removed.</p><p><a href="https://www.irs.gov/taxtopics/tc554" target="_blank" rel="noopener">IRS self-employment tax</a> · <a href="https://www.irs.gov/publications/p590b" target="_blank" rel="noopener">IRS retirement distributions & lifetime table</a></p>`)}
 ${detail('annual','Annual income, taxes, spending & withdrawal detail',`<div class="fi-table-wrap"><table><thead><tr><th>Year</th><th>Gross earnings</th><th>Social Security · Norm</th><th>Social Security · Nancy</th><th>SS withheld · earnings test</th><th>SS taxable</th><th>Tax before distributions / sales</th><th>Practice overhead</th><th>Spending</th><th>Gross asset sales</th><th>Sale tax</th><th>Private asset sales</th><th>Private gains tax</th><th>Private assets remaining</th><th>Retirement withdrawal</th><th>Retirement tax</th><th>Extra SS tax from gains</th><th>Medicare increment</th><th>Liquid</th><th>Stripe</th></tr></thead><tbody>${rows.filter(r=>r.yr>=c.transitionYear).map(r=>`<tr><td>${r.yr}</td><td>${fiMoney(r.gross)}</td><td>${fiMoney(r.fiSSNorm||0)}</td><td>${fiMoney(r.fiSSNancy||0)}</td><td>${fiMoney(r.fiSSWithheld||0)}</td><td>${fiMoney(r.fiSSTaxable||0)}</td><td>${fiMoney(r.tax)}</td><td>${fiMoney(r.fiNancyOverhead||0)}</td><td>${fiMoney(r.totEFull)}</td><td>${fiMoney(r.sold+r.sHold+r.sSold)}</td><td>${fiMoney(r.txS+r.sGainTax)}</td><td>${fiMoney(r.fiPrivateSold||0)}</td><td>${fiMoney(r.fiPrivateGainTax||0)}</td><td>${fiMoney(r.otherAssets||0)}</td><td>${fiMoney(r.fiRetDraw||0)}</td><td>${fiMoney(r.fiRetTax||0)}</td><td>${fiMoney(r.fiSSGainTax||0)}</td><td>${fiMoney(r.fiMedicare||0)}</td><td>${fiMoney(r.liq)}</td><td>${fiMoney(r.sEnd)}</td></tr>`).join('')}</tbody></table></div><p>This audit table is always in nominal dollars. Retirement distributions and their incremental taxes are separate from earnings; equity-sale tax is not counted twice.</p>`)}
 <div class="fi-save"><label>Save a separate scenario<input id="fiSaveName" aria-label="Financial independence scenario name" value="Financial Independence — ${c.transitionYear}" maxlength="100"></label><button id="fiSaveButton" class="ui-btn ui-btn-primary" ${!on?'disabled':''} onclick="fiSave()">Save configuration</button><p>The original ${fiEscape(scenarioName)} remains unchanged. Location follows the active plan.</p></div></div></section>`;
 if(fiChart){fiChart.destroy();fiChart=null;}
 if(fiReturnsChart){fiReturnsChart.destroy();fiReturnsChart=null;}
 if(on)fiDrawReturns(a);
 if(!fiAdvanced)return;
 const measure=r=>fiSeries==='portfolio'?investmentTotal(r):fiSeries==='wealth'?r.netWorth:fiSeries==='stripe'?r.sEnd:fiSeries==='liquid'?r.liq:r.liq+r.sEnd+privateValue(r);
 const chartRow=r=>{const v=measure(r);return fiReal?v/(1+(P.expenseInflation||0))**(r.yr-(P.planStartYear||2026)):v;};
 const orig=a.original.R.filter(r=>r.yr>=c.transitionYear-1),now=rows.filter(r=>r.yr>=c.transitionYear-1),years=a.result.R.filter(r=>r.yr>=c.transitionYear-1).map(r=>r.yr),originalByYear=new Map(orig.map(r=>[r.yr,r]));
 const comparisonLevel=c.ssLevel===0?1:c.ssLevel,comparisonCase=ssCases.find(x=>x.level===comparisonLevel);
 const ssRow=(x,y)=>{const r=x.result.R.find(r=>r.yr===y);return r&&(!x.failYear||y<x.failYear)?chartRow(r):null;};
 const originalDatasets=[{label:'Original '+scenarioName,hidden:fiFocus&&fiAdvanced,data:years.map(y=>y>(P.planEndYear||2058)||!originalByYear.has(y)?null:chartRow(originalByYear.get(y))),borderColor:'#99aa8c',borderDash:[5,5],borderWidth:2,pointRadius:0},{label:on?'Financial Independence':'Original (preview off)',data:now.map(r=>on&&a.failYear&&r.yr>=a.failYear?null:!on&&r.yr>(P.planEndYear||2058)?null:chartRow(r)),borderColor:'#285640',backgroundColor:'rgba(61,105,75,.09)',fill:true,borderWidth:3,pointRadius:0,pointHoverRadius:5}];
 const ssDatasets=[{label:'No Social Security',hidden:fiFocus&&fiAdvanced,data:years.map(y=>ssRow(ssNone,y)),borderColor:'#ad8c57',borderDash:[5,5],borderWidth:2,pointRadius:0},{label:comparisonLevel===1?'Full projected Social Security':'75% projected Social Security',data:years.map(y=>ssRow(comparisonCase,y)),borderColor:'#285640',backgroundColor:'rgba(61,105,75,.09)',fill:true,borderWidth:3,pointRadius:0,pointHoverRadius:5}];
 fiChart=new Chart(document.getElementById('fiTrajectory'),{type:'line',data:{labels:years,datasets:fiComparisonView==='ss'&&on?ssDatasets:originalDatasets},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},plugins:{legend:{labels:{color:'#31543b',usePointStyle:true}},tooltip:{backgroundColor:'#193b2c',callbacks:{label:ctx=>ctx.dataset.label+': '+fiMoney(ctx.parsed.y)}}},scales:{x:{ticks:{color:'#64705c',maxTicksLimit:7},grid:{display:false}},y:{ticks:{color:'#64705c',callback:fiMoney},grid:{color:'rgba(53,84,59,.09)'}}}}});
}
