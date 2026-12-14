'use strict';
let decisionYear=null;
let decisionOverrides={};
let decisionName='';
let decisionBaseKey='';
let decisionSaving=false;
let decisionContext=null;
const decisionMoney=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const decisionEsc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function decisionValue(key,value){
  const f=PlannerDecisions.fields[key];
  if(f.format==='hourly')return decisionMoney(value)+'/hr';
  if(f.format==='months')return value?value+' mo old':'birth';
  return f.format==='money'?decisionMoney(value):f.format==='percent'?(value*100).toFixed(1)+'%'
    :f.format==='rate'?value.toFixed(3).replace(/0+$/,'').replace(/\.$/,'')+'%'
    :f.format==='pct'?value+'%':String(value);
}
function decisionDelta(n){return (n>0?'+':'')+fmt(n);}
function decisionDollars(n,year){return inflationView?n/(1+P.expenseInflation)**(year-P.planStartYear):n;}
function decisionSyncBase(){
  const key=JSON.stringify(P);
  if(decisionBaseKey&&decisionBaseKey!==key){decisionOverrides={};decisionName='';}
  decisionBaseKey=key;
}
// Where it draws. The What-if screen puts it above Key levers, so it is told which element is its own.
let _drHost='chartArea';
function renderDecisionRoom(R,host){
  if(host)_drHost=host;
  decisionSyncBase();
  if(decisionYear===null)decisionYear=Math.max(R[0].yr,Math.min(R[R.length-1].yr,PlannerTime.year()));
  decisionYear=Math.max(R[0].yr,Math.min(R[R.length-1].yr,decisionYear));
  const otherOpen=document.querySelector('#'+_drHost+' .dr-other')?.open;
  const events=PlannerDecisions.milestones(P,R);
  const practiceFields=Object.entries(PlannerDecisions.fields).filter(([key])=>key.startsWith('nancy'));
  const others=Object.entries(PlannerDecisions.fields).filter(([key])=>!key.startsWith('nancy')&&(P.housingMode!=='rent'||!['homePrice','homePurchaseYear','mortgageRate','downPctg','maintBase'].includes(key)));
  const renderControl=([key,f])=>{
    const value=decisionOverrides[key]??P[key];
    const min=['homePurchaseYear','nancyRampYear'].includes(key)?Math.min(P.planStartYear,value):Math.min(f.min,value);
    const max=Math.max(key==='nancyRampYear'?Math.min(f.max,P.planEndYear):f.max,value);
    return `<div class="dr-control"><label for="dr-${key}">${f.label}<output id="dr-value-${key}">${decisionValue(key,value)}</output></label><input id="dr-${key}" type="range" min="${min}" max="${max}" step="${f.step}" value="${value}" oninput="decisionChange('${key}',Number(this.value))"><span>Current plan: ${decisionValue(key,P[key])}</span></div>`;
  };
  document.getElementById('summaries').innerHTML='';
  document.getElementById(_drHost).innerHTML=`<div class="decision-room">
    <section class="dr-card" id="decisionLab"><div class="dr-section-head"><div><span class="dr-kicker">Practice preview</span><h3>Nancy’s private practice</h3><p>Preview the work schedule and what it pays. Your plan stays intact.</p></div><button class="dr-secondary" onclick="decisionReset()">Reset preview</button></div>
      <div class="dr-lab-layout"><div class="dr-sliders">
       <div id="drPracticeSummary" class="dr-practice-summary" aria-live="polite"></div>
       ${practiceFields.map(renderControl).join('')}
       <details class="dr-other" ${otherOpen?'open':''}><summary>Other levers: housing, childcare &amp; returns</summary><div class="dr-presets">${[['smaller','A $200K smaller home'],['later','Buy 2 years later'],['rate','Mortgage rate +1%'],['down','10% more down'],['care','An extra $1K in childcare'],['returns','Returns 2 points lower']].filter(([key])=>P.housingMode!=='rent'||!['smaller','later','rate','down'].includes(key)).map(([key,label])=>`<button onclick="decisionPreset('${key}')">${label}</button>`).join('')}</div>${others.map(renderControl).join('')}</details>
      </div><div class="dr-impact"><div id="decisionImpact" aria-live="polite"></div><div class="dr-save"><label for="decisionName">Scenario name</label><input id="decisionName" type="text" maxlength="80" placeholder="e.g. More family time" value="${decisionEsc(decisionName)}" oninput="decisionName=this.value"><div><button id="decisionSave" class="dr-primary" onclick="decisionSaveScenario()">Save as new scenario</button><button class="dr-secondary" onclick="decisionAsk('variant')">Ask advisor about this</button></div><p id="decisionSaveStatus" role="status">Saving adds a separate scenario for comparison.</p></div></div></div>
    </section>
    <details class="dr-method"><summary>What these numbers include</summary><p>All previews use your existing annual projection and tax model. Liquid assets include cash, taxable investments and vested Stripe. Net worth also accounts for home equity, retirement, other assets and debts. Retirement is also shown separately so you can see its contribution. Monthly margin is net flow: all after-tax pay less all modeled spending. A year can need part of the Stripe vest sold to cover spending and still have positive net flow; that is not a deficit, and the amount to sell is shown beside it. Liquid assets include investments and are not the same as cash. Net flow excludes the home down payment. The closing buffer uses the previous year-end investable balance — the diversified portfolio plus Stripe equity, since the funding waterfall sells held Stripe for the down payment once the portfolio reaches its reserve floor — less the down payment. It excludes closing costs and the capital-gains tax on those sales. The existing model continues employment income and retirement contributions through the end of the plan; this is not a retirement drawdown simulation. Returns are assumptions, not guaranteed outcomes. Home upkeep uses its own annual budget. Changing childcare applies the monthly rate to each eligible child.</p></details>
  </div>`;
  decisionContext={R,events};
  decisionUpdatePreview();
}
function decisionSelectYear(year){
  if(!decisionContext)return;
  const focusId=document.activeElement?.id;
  decisionYear=Math.max(P.planStartYear,Math.min(P.planEndYear,year));
  const slider=document.getElementById('decisionYear');if(slider)slider.value=decisionYear;
  const label=document.getElementById('decisionYearLabel');if(label)label.textContent=decisionYear;
  const picker=document.getElementById('decisionYearPick');if(picker)picker.value=decisionYear;
  decisionUpdatePreview();
  if(focusId)document.getElementById(focusId)?.focus({preventScroll:true});
}
// Step one year without leaving the keyboard or hunting the right option in a list of 33.
function decisionStepYear(by){
  const R=decisionContext&&decisionContext.R;if(!R)return;
  decisionSelectYear(Math.max(R[0].yr,Math.min(R[R.length-1].yr,decisionYear+by)),false);
}
function decisionPreset(key){
  decisionOverrides=PlannerDecisions.preset(P,key);
  decisionName={smaller:'Smaller home',later:'Buy two years later',care:'Higher childcare',practice:'Later practice start',time:'More family time',returns:'Lower returns'}[key];
  renderDecisionRoom(run(P).R);
}
function decisionReset(){decisionOverrides={};decisionName='';renderDecisionRoom(run(P).R);}
function decisionChange(key,value){
  if(value===P[key])delete decisionOverrides[key];else decisionOverrides[key]=value;
  document.getElementById('dr-value-'+key).textContent=decisionValue(key,value);
  decisionUpdatePreview();
}
function decisionUpdatePreview(){
  const base=decisionContext.R;
  const params=PlannerDecisions.variant(P,decisionOverrides);
  const changed=Object.keys(params).filter(k=>params[k]!==P[k]);
  const preview=changed.length?run(params).R:base;
  const a=PlannerDecisions.summarize(P,base,decisionYear),b=PlannerDecisions.summarize(params,preview,decisionYear);
  decisionContext.preview=preview;decisionContext.params=params;
  const practice=document.getElementById('drPracticeSummary');
  if(practice){
    const year=params.nancyRampYear+params.nancyRampYears,start=preview.find(r=>r.yr===params.nancyRampYear),full=preview.find(r=>r.yr===year);
    const gross=full?.nancyG??Math.round(params.nancyHourlyRate*params.nancyMaxClients*params.nancyWeeksPerYear);
    const initial=start?.nancyG??Math.round(params.nancyHourlyRate*(params.nancyRampYears===0?params.nancyMaxClients:params.nancyRampClients)*params.nancyWeeksPerYear);
    const after=gross-(params.nancySoloPractice===1?(params.nancyPracticeOverhead||0):0);
    practice.innerHTML=`<span>Gross revenue at capacity · ${year}${full?'':' · outside projection'}</span><strong>${decisionMoney(gross)}/yr</strong><small>${decisionMoney(initial)} at launch in ${params.nancyRampYear}${params.nancySoloPractice===1?' · '+decisionMoney(after)+' at capacity after practice overhead, before tax':''}</small>`;
  }
  // ── The comparison ──
  // Split in two, because the two halves answer different questions and reading them as one
  // list made only the plan-end rows feel like the answer. The top half is ONE YEAR, chosen
  // here rather than buried in a fold below: a what-if is usually asked about a particular
  // year — the year the baby arrives, the year you buy — and "net worth in 2058" cannot
  // answer that.
  const yr=decisionYear;
  const at=(v,y)=>decisionDollars(v,y==null?yr:y);
  // A change column is the point of the panel, so it is computed rather than left to the
  // reader. Only where BOTH sides are real numbers: a delta between "None" and "Outside
  // horizon" is not a number, and printing one would be an invention.
  //
  // The colour follows whether the change is GOOD, not whether the number went up. More
  // spending, more vest sold to cover it and more years drawing on savings are all rises, and
  // all three are worse — painting them green would have the panel telling you the opposite
  // of what it means. `worseUp` marks those.
  const chg=(x,z,f,worseUp)=>{
    if(!Number.isFinite(x)||!Number.isFinite(z))return '<td class="dr-chg">—</td>';
    const d=z-x;
    if(Math.round(d)===0)return '<td class="dr-chg">no change</td>';
    const good=worseUp?d<0:d>0;
    return `<td class="dr-chg ${good?'dr-up':'dr-down'}">${(d>0?'+':'−')+(f||fmt)(Math.abs(d))}</td>`;
  };
  const housing=a.current.hFull/12,previewHousing=b.current.hFull/12;
  const upkeep=a.current.upkeepFull??0,previewUpkeep=b.current.upkeepFull??0;
  const rows=[
    ['head',`In ${yr}`],
    ['Net flow / mo',decisionMoney(at(a.current.flowFull??a.current.flow)/12),decisionMoney(at(b.current.flowFull??b.current.flow)/12),
      chg(at(a.current.flowFull??a.current.flow)/12,at(b.current.flowFull??b.current.flow)/12,decisionMoney)],
    ['Housing payment / mo',decisionMoney(at(housing)),decisionMoney(at(previewHousing)),chg(at(housing),at(previewHousing),decisionMoney,true)],
    ...(upkeep||previewUpkeep?[['Home upkeep / yr',decisionMoney(at(upkeep)),decisionMoney(at(previewUpkeep)),chg(at(upkeep),at(previewUpkeep),decisionMoney,true)]]:[]),
    ['Total spending',fmt(at(a.current.totEFull??a.current.totE)),fmt(at(b.current.totEFull??b.current.totE)),chg(at(a.current.totEFull??a.current.totE),at(b.current.totEFull??b.current.totE),null,true)],
    ['Vest sold to cover',a.current.gap>0?fmt(at(a.current.gap)):'None',b.current.gap>0?fmt(at(b.current.gap)):'None',
      chg(at(a.current.gap),at(b.current.gap),null,true)],
    ['Liquid assets',fmt(at(a.current.liquidAssets)),fmt(at(b.current.liquidAssets)),chg(at(a.current.liquidAssets),at(b.current.liquidAssets))],
    ['Net worth',fmt(at(a.current.netWorth)),fmt(at(b.current.netWorth)),chg(at(a.current.netWorth),at(b.current.netWorth))],
    ['head','Across the whole plan'],
    [`Net worth ${a.last.yr}`,fmt(at(a.netWorth,a.last.yr)),fmt(at(b.netWorth,b.last.yr)),
      chg(at(a.netWorth,a.last.yr),at(b.netWorth,b.last.yr))],
    [`401k ${a.last.yr}`,fmt(at(a.retirement,a.last.yr)),fmt(at(b.retirement,b.last.yr)),
      chg(at(a.retirement,a.last.yr),at(b.retirement,b.last.yr))],
    ['Lowest liquid assets',`${fmt(at(a.liquidLow.liquidAssets,a.liquidLow.yr))}<small>${a.liquidLow.yr}</small>`,
      `${fmt(at(b.liquidLow.liquidAssets,b.liquidLow.yr))}<small>${b.liquidLow.yr}</small>`,
      chg(at(a.liquidLow.liquidAssets,a.liquidLow.yr),at(b.liquidLow.liquidAssets,b.liquidLow.yr))],
    ['Years drawing on savings',a.deficitYears,b.deficitYears,
      chg(a.deficitYears,b.deficitYears,n=>n+(n===1?' yr':' yrs'),true)],
    ['Before-closing buffer (incl. Stripe)',
      a.closingBuffer===null?(P.housingMode==='rent'?'N/A — renting':'Outside horizon'):`${fmt(at(a.closingBuffer,P.homePurchaseYear))}<small>${P.homePurchaseYear}</small>`,
      b.closingBuffer===null?(params.housingMode==='rent'?'N/A — renting':'Outside horizon'):`${fmt(at(b.closingBuffer,params.homePurchaseYear))}<small>${params.homePurchaseYear}</small>`,
      chg(a.closingBuffer,b.closingBuffer)],
  ];
  const years=base.map(r=>r.yr);
  const funding=(row)=>at(row.flowFull??row.flow),wealth=(row)=>at(row.netWorth);
  const impact=(label,before,after)=>`<div><span>${label}</span><strong>${fmt(after)}</strong>${changed.length?`<small class="${Math.round(after-before)===0?'':after>before?'dr-up':'dr-down'}">${Math.round(after-before)===0?'No change':decisionDelta(after-before)} · current ${fmt(before)}</small>`:''}</div>`;
  const presets=PlannerDecisions.impactYears(P,base);
  document.getElementById('decisionImpact').innerHTML=`<div class="dr-kicker">${changed.length?'PREVIEW VS CURRENT PLAN':'YOUR CURRENT PLAN'}</div>
    <div class="dr-yearpick">
      <label for="decisionYearPick">Compare year</label>
      <button type="button" id="drYearPrev" onclick="decisionStepYear(-1)" aria-label="Previous year"${yr<=years[0]?' disabled':''}>◀</button>
      <select id="decisionYearPick" onchange="decisionSelectYear(Number(this.value),false)">${years.map(y=>`<option value="${y}"${y===yr?' selected':''}>${y}</option>`).join('')}</select>
      <button type="button" id="drYearNext" onclick="decisionStepYear(1)" aria-label="Next year"${yr>=years[years.length-1]?' disabled':''}>▶</button>
    </div>
    <div class="dr-year-presets" role="group" aria-label="Key years">${presets.map(x=>`<button type="button" id="drYear-${x.key}" onclick="decisionSelectYear(${x.year})" aria-pressed="${x.year===yr}">${x.label} · ${x.year}</button>`).join('')}</div>
    <div class="dr-impact-metrics" aria-label="${yr} impact">${impact('Annual cash flow',funding(a.current),funding(b.current))}${impact('Year-end net worth',wealth(a.current),wealth(b.current))}</div>
    <p>${yr} · ${inflationView?P.planStartYear+' dollars':'future dollars'}. Net worth includes retirement. Cash flow is take-home pay (including vested stock) minus spending, excluding the down payment. Peak spending refers to the current plan.</p>
    <table class="dr-comparison"><thead><tr><th>Measure</th><th>Current</th><th>Preview</th><th>Change</th></tr></thead><tbody>
    ${rows.map(r=>r[0]==='head'
      ? `<tr class="dr-group"><th colspan="4">${decisionEsc(r[1])}</th></tr>`
      : `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td>${r[3]}</tr>`).join('')}
    </tbody></table><div class="dr-changes">${changed.length?changed.map(k=>`<div>${decisionEsc(PlannerDecisions.fields[k]?.label||'Nancy’s starting clients')} <strong>${PlannerDecisions.fields[k]?decisionValue(k,P[k])+' → '+decisionValue(k,params[k]):P[k]+' → '+params[k]}</strong></div>`).join(''):'Move a slider or choose a starting point to compare the impact.'}</div>`;
  document.getElementById('decisionSave').disabled=!changed.length||decisionSaving;
  const row=b.current;
  const family=Array.from({length:P.numKids},(_,i)=>({n:i+1,age:row.yr-P['kid'+(i+1)+'Birth']})).filter(k=>k.age>=0);
  const yd=document.getElementById('decisionYearDetail');
  if(yd)yd.innerHTML=`<div class="dr-kicker">${changed.length?'PREVIEW':'CURRENT PLAN'} / ${row.yr}</div><h4>${family.length?family.map(k=>'Kid '+k.n+' · '+(k.age===0?'newborn':'age '+k.age)).join('<br>'):'Before the kids arrive'}</h4><dl><div><dt>Net worth</dt><dd>${fmt(decisionDollars(row.netWorth,row.yr))}</dd></div><div><dt>of which retirement</dt><dd>${fmt(decisionDollars(row.k401,row.yr))}</dd></div><div><dt>Liquid assets</dt><dd>${fmt(decisionDollars(row.liquidAssets,row.yr))}</dd></div><div><dt>Net flow / month</dt><dd class="${row.flow<0?'dr-negative':''}">${decisionMoney(decisionDollars(row.flowMonthly,row.yr))}</dd></div><div><dt>Vest sold to cover</dt><dd>${row.gap>0?fmt(decisionDollars(row.gap,row.yr)):'None needed'}</dd></div><div><dt>Education + care / yr</dt><dd>${fmt(decisionDollars(row.tu+row.cc,row.yr))}</dd></div></dl><p>${params.housingMode!=='rent'&&row.yr===params.homePurchaseYear?`${fmt(b.down)} down payment this year, separate from monthly margin.`:params.housingMode!=='rent'&&row.yr>params.homePurchaseYear?'Homeowner phase':'Renting phase'}</p>`;
  if(document.getElementById('decisionChart'))decisionRenderChart(base,preview,changed.length>0);
}
function decisionRenderChart(base,preview,changed){
  const W=760,H=215,left=60,right=18,top=16,bottom=30;
  // Total net worth, retirement included — the same series the Trajectory tab and the
  // cockpit plot. This chart was previously aligned DOWN to the Trajectory tab's ex-
  // retirement figure; that tab was the one in the wrong, and both now read r.netWorth.
  const series=rows=>rows.map(r=>decisionDollars(r.netWorth,r.yr));
  const av=series(base),bv=series(preview),min=Math.min(0,...av,...bv),max=Math.max(1,...av,...bv),span=max-min;
  const x=i=>left+i/Math.max(1,base.length-1)*(W-left-right),y=v=>top+(max-v)/span*(H-top-bottom);
  const path=values=>values.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+','+y(v).toFixed(2)).join(' ');
  const selected=Math.max(0,base.findIndex(r=>r.yr===decisionYear));
  const ticks=[0,.5,1].map(t=>{const value=min+t*span;return `<line x1="${left}" x2="${W-right}" y1="${y(value)}" y2="${y(value)}" stroke="#d2dbc6"/><text x="${left-10}" y="${y(value)+4}" text-anchor="end">${fmt(value)}</text>`;}).join('');
  const labels=[...new Set([0,Math.floor((base.length-1)/2),base.length-1])].map(i=>`<text x="${x(i)}" y="${H-5}" text-anchor="middle">${base[i].yr}</text>`).join('');
  document.getElementById('decisionChart').innerHTML=`<svg class="dr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Projected net worth from ${base[0].yr} to ${base[base.length-1].yr}. Current plan ends at ${fmt(av[av.length-1])}${changed?', preview at '+fmt(bv[bv.length-1]):''}."><defs><linearGradient id="drFill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#365c43" stop-opacity=".18"/><stop offset="1" stop-color="#365c43" stop-opacity="0"/></linearGradient></defs>${ticks}<path d="${path(av)} L${x(base.length-1)},${H-bottom} L${left},${H-bottom} Z" fill="url(#drFill)"/><path d="${path(av)}" fill="none" stroke="#365c43" stroke-width="3"/>${changed?`<path d="${path(bv)}" fill="none" stroke="#8f682e" stroke-width="3" stroke-dasharray="7 4"/>`:''}<line x1="${x(selected)}" x2="${x(selected)}" y1="${top}" y2="${H-bottom}" stroke="#617255" stroke-dasharray="3 4"/><circle cx="${x(selected)}" cy="${y(bv[selected])}" r="5" fill="${changed?'#8f682e':'#365c43'}" stroke="white" stroke-width="2"/>${labels}</svg><div class="dr-legend"><span>━ Current plan</span>${changed?'<span>┄ What-if preview</span>':''}<span>Net worth includes retirement</span></div>`;
}
async function decisionSaveScenario(){
  if(decisionSaving)return;
  const params={...decisionContext.params};
  if(!Object.keys(params).some(k=>params[k]!==P[k]))return;
  const name=document.getElementById('decisionName').value.trim()||'What-if scenario';
  const scenario={id:advUuid(),name,color:COLORS[scenarios.length%COLORS.length],params,results:run(params)};
  decisionSaving=true;document.getElementById('decisionSave').disabled=true;
  document.getElementById('decisionSaveStatus').textContent='Saving scenario…';
  try{
    const response=await fetch('/api/scenarios',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(scenario)});
    if(!response.ok)throw new Error('HTTP '+response.status);
    scenarios.push(scenario);
    showToast('Scenario saved. Your current plan is unchanged.','green');
    if(activeTab==='home'){render();document.getElementById('decisionSaveStatus').textContent='Saved. Open Compare to view it beside your current plan.';}
  }catch(e){
    if(activeTab==='home')document.getElementById('decisionSaveStatus').textContent='Could not save ('+e.message+'). Your preview is still here. Try again.';
  }finally{decisionSaving=false;const button=document.getElementById('decisionSave');if(button)button.disabled=!Object.keys(decisionContext.params).some(k=>decisionContext.params[k]!==P[k]);}
}
function decisionAsk(kind){
  const context=decisionContext;
  const base=PlannerDecisions.summarize(P,context.R,decisionYear);
  const next=PlannerDecisions.summarize(context.params,context.preview,decisionYear);
  const changes=Object.keys(context.params).filter(k=>context.params[k]!==P[k]).map(k=>`${k}: ${P[k]} → ${context.params[k]}`).join('; ');
  const question=kind==='variant'&&changes?`Help us think through this what-if: ${changes}. The existing model projects ${decisionMoney(next.netWorth-base.netWorth)} change in ${base.last.yr} net worth (excluding the 401k, which is reported separately), ${next.deficitYears} deficit years, and a ${decisionMoney(next.liquidLow.liquidAssets)} liquid floor in ${next.liquidLow.yr}. Explain the family-time and financial trade-offs, the assumptions that matter, and one next step. These are scenario projections, not verified account balances. Do not apply changes.`:`Give us a concise decision brief from our current plan: the next family or housing decision, our tightest cash-flow year by net flow (${base.tightest.yr}, ${decisionMoney(base.tightest.flowMonthly)}/month), and one useful action. Separate model assumptions from verified live data. Do not apply changes.`;
  setTab('advisor');
  const input=document.getElementById('advInput');
  if(input){input.value=question;input.style.height='120px';input.focus();input.scrollIntoView({block:'center',behavior:_reduceMotion()?'auto':'smooth'});showToast('Question prepared. Review it, then press Send.','green');}
}
