'use strict';
// Presentation layer. All values come from the existing model and import modules.
let experienceHousingView='afford';
let lifeYear=null,lifeMode='wealth',lifeContext=null,lifeIsolated=null;
let budgetRankMode='flow';
let spendChartMode='flow';

let budgetShowAll=false;
let spendingStoryView='categories';
// Optional liquidity lens only: never modifies the underlying compensation or equity.
let overviewIncomeView='flex';
function setOverviewIncomeView(mode){
  if(!['income','cash','flex'].includes(mode))return;
  if(mode===overviewIncomeView)return;
  overviewIncomeView=mode;
  const story=typeof document!=='undefined'&&document.querySelector?.('.cockpit .so-story');
  story?.updateIncome?.();
}
const OVERVIEW_ARG_LEVELS={
  conservative:[[2028,80000],[2030,100000]],
  base:[[2028,100000],[2033,150000]],
  optimistic:[[2028,100000],[2032,150000]]
};
function overviewArgScenario(){
  const name=typeof scenarios!=='undefined'&&activeScenarioIdx>=0?
    String(scenarios[activeScenarioIdx]?.name||''):'Base Case';
  if(/^conservative(?: case| scenario| plan)?$/i.test(name))return 'conservative';
  if(/^optimistic(?: case| scenario| plan)?$/i.test(name))return 'optimistic';
  return 'base';
}
function overviewArgAvailability(r){
  const year=Number(r.yr),stock=Math.max(0,Number(r.normStock)||0);
  if(year<2028||!stock)return{gross:0,net:0,retain:0};
  const levels=OVERVIEW_ARG_LEVELS[overviewArgScenario()];
  const tier=levels.filter(v=>year>=v[0]).at(-1);
  const gross=Math.min(stock,tier?tier[1]:0);
  const vest=Number(r.sVestRate);
  const retain=Number.isFinite(vest)?Math.max(0,Math.min(1,1-vest)):
    (stock?Math.max(0,Math.min(1,(Number(r.sIncomeNet)||0)/stock)):0);
  return{gross,net:gross*retain,retain};
}
function overviewIncomeRow(r,mode='flex'){
  const cash=Number(r.incFull)||0,total=Number(r.netTC)||0,spent=Number(r.totEFull)||0;
  const arg=overviewArgAvailability(r);
  // The optional cash election RECLASSIFIES after-tax equity; it never adds
  // income beyond total after-tax compensation or changes PEG.
  const flex=Math.max(cash,Math.min(total,cash+arg.net));
  const available=mode==='cash'?cash:mode==='income'?total:flex;
  return{row:r,cash,total,spent,arg,flex,available,margin:available-spent,
    cashGap:Math.max(0,spent-cash),residual:Math.max(0,spent-flex),
    status:cash>=spent?'cash':flex>=spent?'arg':'extra'};
}
function experienceIncomeReadout(rows,mode='flex'){
  const details=rows.map(r=>overviewIncomeRow(r,mode));
  const pressureDetail=details.reduce((a,b)=>deflate(b.margin,b.row.yr)<deflate(a.margin,a.row.yr)?b:a);
  const gaps=details.filter(d=>d.margin<0);
  const counts={cash:0,arg:0,extra:0};details.forEach(d=>counts[d.status]++);
  return{pressure:pressureDetail.row,pressureDetail,gaps,details,counts,
    monthly:Math.abs(pressureDetail.margin)/12};
}
const experienceFolds=new Set();
const experienceEscape=s=>UI.escapeHtml(s);
const experienceMoney=v=>UI.money(v,{exact:Math.abs(v)<10000});
function experienceMetric(label,value,note,tone=''){
  return `<div class="ex-metric ${tone}"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;
}
function experienceHeader(kicker,title,description,action=''){
  return `<header class="ex-heading"><div><span class="ex-kicker">${kicker}</span><h2>${title}</h2>${description?'<p>'+description+'</p>':''}</div>${action}</header>`;
}
function experienceFold(parent,nodes,title,key){
  const items=[...nodes].filter(Boolean);if(!items.length)return null;
  const d=document.createElement('details');d.className='ex-detail';d.dataset.fold=key;
  d.open=experienceFolds.has(key);
  const s=document.createElement('summary');s.textContent=title;d.append(s);
  const body=document.createElement('div');body.className='ex-detail-body';d.append(body);
  items[0].before(d);items.forEach(n=>body.append(n));
  d.addEventListener('toggle',()=>{if(d.open)experienceFolds.add(key);else experienceFolds.delete(key);});
  return d;
}
function experienceUtility(tab,sub){
  if(sub){if(tab==='today')_todayView=sub;else if(tab==='stripe')_stripeView=sub;}
  setTab(tab);window.scrollTo({top:0,behavior:'instant'});
}
function experienceNavigation(){
  const tabs=document.querySelector('.tabs');if(!tabs)return;
  const utilityToday=activeTab==='today'&&!['spending','budget'].includes(_todayView);
  const primary=[['cockpit','target','Overview'],['today','card','Spending'],['projection','chart','Future'],['home','home','Decisions'],['advisor','spark','Advisor']];
  tabs.innerHTML=`<div class="ex-rail-label">YOUR PRIVATE OFFICE</div>`+primary.map(([key,icon,label])=>{
    const on=activeTab===key&&!utilityToday;
    return `<button role="tab" data-tab="${key}" aria-selected="${on}" class="${on?'active':''}" onclick="${key==='today'?"experienceUtility('today','spending')":`experienceUtility('${key}')`}">${UI.icon(icon)}<span>${label}</span></button>`;
  }).join('')+`<div class="ex-rail-label ex-rail-secondary">DETAILS & SOURCES</div>
    <button class="ex-utility ${utilityToday&&_todayView!=='watch'?'selected':''}" onclick="experienceUtility('today','overview')">${UI.icon('circle')}<span>Accounts & holdings</span></button>
    <button class="ex-utility ${activeTab==='stripe'?'selected':''}" onclick="experienceUtility('stripe')">${UI.icon('diamond')}<span>Stripe equity</span></button>
    <button class="ex-utility ${utilityToday&&_todayView==='watch'?'selected':''}" onclick="experienceUtility('today','watch')">${UI.icon('bell')}<span>Watchlist</span><span class="nav-badge" id="navAlertBadge" hidden></span></button>
    <button class="ex-utility ${activeTab==='inputs'?'selected':''}" onclick="experienceUtility('inputs')">${UI.icon('gear')}<span>Plan assumptions</span></button>
    <div class="ex-rail-bottom"><button onclick="openGuidedWalkthrough()">${UI.icon('spark')}<span>Guided walkthrough</span></button><button id="moreBtn" aria-label="Present and export" aria-haspopup="true" aria-expanded="false" onclick="toggleMoreMenu(event)">${UI.icon('doc')}<span>Present & export</span></button><div id="navLive" hidden></div></div>`;
  const st=document.getElementById('subToggle');
  if(activeTab==='today'){
    const views=utilityToday?[['overview','Accounts'],['holdings','Holdings'],['watch','Watchlist']]:[['spending','Spending'],['budget','Budget']];
    st.innerHTML=views.map(([v,l])=>`<button aria-pressed="${_todayView===v}" class="${_todayView===v?'active':''}" onclick="setSubView('${v}')">${l}</button>`).join('');
  }
  if(activeTab==='projection'){
    st.innerHTML=[['life','Life timeline'],['nw','Wealth'],['income','Income & tax'],['cashflow','Cash flow'],['table','Table']].map(([v,l])=>`<button aria-pressed="${_projView===v}" class="${_projView===v?'active':''}" onclick="setSubView('${v}')">${l}</button>`).join('');
  }
  if(activeTab==='home')st.innerHTML=[['explore','Practice'],['housing','Housing'],['family','Family size'],['independence','Independence'],['compare','Compare']].map(([v,l])=>`<button aria-pressed="${_homeView===v}" class="${_homeView===v?'active':''}" onclick="setSubView('${v}')">${l}</button>`).join('');
  try{renderNavLive();}catch(_){}
  document.querySelector('.nav-spark')?.remove();
  officeTools();
  const current=st.querySelector('.active');
  if(current&&current.offsetLeft+current.offsetWidth>st.clientWidth)st.scrollLeft=current.offsetLeft+current.offsetWidth-st.clientWidth+6;
  document.querySelector('.brand h1')?.setAttribute('aria-label','Cohen Family Private Office');
}
function experienceOverview(R){
  const cp=document.querySelector('.cockpit');if(!cp)return;
  cp.classList.add('so-briefing');
  const current=R.find(r=>r.yr===PlannerTime.year())||R[0];
  const years=R.filter(r=>r.yr>=current.yr);
  const heading=cp.querySelector('.cp-heading');
  heading.querySelector('h2').textContent='Overview';
  const now=cp.querySelector('.cp-register[data-tense="now"]');
  const metrics=now.querySelector('.cp-metrics'),allMetrics=[...metrics.children];
  const details=allMetrics.filter(n=>!['Cash + taxable','Vested Stripe'].includes(n.querySelector('span')?.textContent));
  const detailLabel='Balance details';
  const margin=allMetrics.find(n=>n.querySelector('span')?.textContent.includes('cash margin'));
  if(margin){
   margin.querySelector('span').textContent='Monthly cash margin';
   margin.querySelector('small').textContent=current.yr+' plan · after tax, before stock';
   margin.setAttribute('onclick','lifeOpenYear('+current.yr+')');
   metrics.prepend(margin);
  }
  const extra=details.filter(n=>n!==margin);
  if(now.querySelector('#cp-hero').dataset.source!=='observed'){
   for(const n of extra){
    const v=n.querySelector('span').textContent==='Retirement'?current.k401:current.otherAssets;
    n.querySelector('strong').textContent=experienceMoney(deflate(v,current.yr));
   }
  }
  if(extra.length){const more=document.createElement('div');more.className='so-position-detail';extra.forEach(n=>more.append(n));now.append(more);experienceFold(now,[more],detailLabel,'briefing-position');}
  const hero=now.querySelector('#cp-hero');
  const label=now.querySelector('.cp-wealth .cp-eyebrow');
  label.textContent=(hero.dataset.source==='observed'?'Net worth':'Projected · Dec '+current.yr)+(cockpitExRet?' · ex-retirement':' · incl. retirement');
  const switcher=cp.querySelector('.cp-basis');
  if(switcher){switcher.querySelector('em')?.remove();now.querySelector('.cp-wealth').append(switcher);}
  if(hero.dataset.source!=='observed'){
   const vals=[current.liq,current.sEnd].map(v=>deflate(v,current.yr));
   [...metrics.children].filter(m=>m!==margin).forEach((m,i)=>{m.querySelector('strong').textContent=experienceMoney(vals[i]);});
  }
  const brief=document.createElement('section');brief.className='so-story';
  brief.updateIncome=()=>updateOverviewIncome(brief,years);
  brief.updateIncome();
  now.after(brief);
  const decision=document.createElement('section');decision.className='so-decision';
  const buying=P.housingMode!=='rent'&&years.some(r=>r.yr===P.homePurchaseYear);
  decision.innerHTML=`<h3>${buying?'Home purchase · '+P.homePurchaseYear:'Test another scenario'}</h3><button class="ui-btn" onclick="_homeView='${buying?'housing':'explore'}';experienceUtility('home')">${buying?'Check affordability':'Adjust income'} ↗</button>`;
  brief.after(decision);
  const workspace=cp.querySelector('.cp-workspace'),runway=cp.querySelector('section[aria-label="Cash runway and required Stripe sales"]');
  workspace?.querySelector('.cp-floor')?.remove();workspace?.querySelector('.cp-intelligence')?.remove();
  // Keep accounting and watchlist evidence reachable without repeating Future on the landing screen.
  if(workspace){const fold=experienceFold(cp,[workspace],'Projection details & watchlist evidence','briefing-evidence');fold.addEventListener('toggle',()=>{if(fold.open)charts.cockpit?.resize?.();});}
  if(runway){cp.append(runway);experienceFold(cp,[runway],'Liquidity runway & planned equity sales','overview-runway');}
  const signal=document.createElement('div');signal.className='so-watch-note';
  const priorities=_inbox?.priorities||[];
  signal.innerHTML=`<span>${_inboxError?'Watchlist checks unavailable':!_inbox?'Reading watchlist checks…':priorities.length?experienceEscape(priorities[0].title||priorities[0].kind||'A watchlist item needs review'):'No priorities returned by the checks that ran.'}</span><button onclick="experienceUtility('today','watch')">Review checks${priorities.length?' ('+priorities.length+')':''} ↗</button>`;
  if(!_inbox||_inboxError||priorities.length||_inbox.notChecked?.length||_inbox.checksThatFailed?.length)decision.after(signal);
}
// Preserve the live toggle and surrounding cards. Rebuilding Overview here
// would unmount the active control and move the scroll anchor.
function updateOverviewIncome(brief,years){
  const cashOnly=overviewIncomeView==='cash',flexView=overviewIncomeView==='flex';
  const {pressure,pressureDetail,gaps,monthly,counts}=experienceIncomeReadout(years,overviewIncomeView);
  const basis=cashOnly?'cash pay':flexView?'cash + ARG':'income';
  const unit=inflationView?P.planStartYear+' dollars':'nominal dollars';
  const dollars=v=>UI.money(deflate(v,pressure.yr),{exact:true});
  const short=pressureDetail.margin<0;
  const msg=flexView&&pressureDetail.cashGap>0?
    'Cash pay falls short by '+dollars(pressureDetail.cashGap/12)+'/mo. '+(short?'Even a full annual grant election would leave a gap.':'A cash election on your annual grant could cover it.'):
    (cashOnly?'Cash pay':flexView?'Cash pay, including optional grant cash':'Total pay, including vested stock')+(short?' falls short of spending.':' covers spending.');
  const countsText=flexView?`${counts.cash} years covered by cash pay · ${counts.arg} more with annual grant cash · ${counts.extra} requiring additional funds.`:
    `${years.length-gaps.length} of ${years.length} years covered by after-tax ${basis}.`;
  const next=document.createElement('div');
  next.innerHTML=`<div class="so-story-copy">
   <span class="so-eyebrow">Tightest year · ${pressure.yr}</span>
   <h2>${dollars(monthly)}<small> / mo ${short?'gap':'left'}</small></h2>
   <p>${msg}</p><button class="office-link" onclick="lifeOpenYear(${pressure.yr})">Explore ${pressure.yr} ↗</button></div>
   <div class="so-key-number">
   <div class="ex-segments so-income-toggle" role="group" aria-label="Income comparison">
    ${[['cash','Cash pay'],['flex','Cash + ARG'],['income','Total comp']].map(([key,text])=>`<button data-income="${key}" aria-pressed="${key===overviewIncomeView}" onclick="setOverviewIncomeView('${key}')">${text}</button>`).join('')}
   </div>
   <div class="so-flow-lines">${[['After-tax cash pay',pressureDetail.cash],...(flexView?[['Optional grant cash',pressureDetail.flex-pressureDetail.cash]]:cashOnly?[]:[['Vested stock',pressureDetail.total-pressureDetail.cash]]),['Spending',pressureDetail.spent]].map(([l,v])=>`<div class="office-flow"><span>${l}</span><b>${UI.money(deflate(v/12,pressure.yr),{exact:true})}</b></div>`).join('')}
   </div><small>Monthly average · ${unit}</small></div>
   <div class="so-cash-path"><div class="so-path-head"><span>Annual ${basis} less spending</span><span>${years[0].yr} – ${years.at(-1).yr}</span></div>${experienceCashPath(years,pressure.yr,overviewIncomeView)}
   <div class="so-path-key"><span><i class="so-key-cash"></i>${flexView?'Cash covers':'Surplus'}</span>${flexView?'<span><i class="so-key-arg"></i>Grant could cover</span>':''}<span><i class="so-key-extra"></i>Gap</span></div>
   <details><summary>How this compares across years</summary><p>${countsText} ${flexView?'ARG is the annual refresh grant. This estimate uses the selected compensation case, or Base for the live plan, and carries the last grant target beyond 2037. Performance awards stay in stock. Election timing and increments may limit cash. No election or sale is made.':''} This comparison excludes investment returns and existing assets.</p></details></div>`;
  const toggle=brief.querySelector('.so-income-toggle');
  if(!toggle){brief.append(...next.childNodes);return}
  const before=toggle.getBoundingClientRect().top;
  for(const b of toggle.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.income===overviewIncomeView);
  for(const selector of ['.so-story-copy','.so-flow-lines','.so-path-head','.so-path-key','.so-cash-path svg','.so-cash-path details p']){
   const current=brief.querySelector(selector),fresh=next.querySelector(selector);
   if(current&&fresh)current.replaceWith(fresh);
  }
  const shift=toggle.getBoundingClientRect().top-before;
  if(Math.abs(shift)>1)window.scrollBy({top:shift,behavior:'instant'});
}
function experienceCashPath(rows,selected,mode='cash'){
  const basis=mode==='cash'?'cash':mode==='flex'?'cash + ARG':'income';
  const analyzed=rows.map(r=>overviewIncomeRow(r,mode));
  const values=analyzed.map(d=>deflate(d.margin,d.row.yr));
  const pos=Math.max(0,...values),neg=Math.min(0,...values),span=Math.max(1,pos-neg);
  const top=22,bottom=155,height=bottom-top,zero=top+pos/span*height;
  const count=rows.length,step=820/Math.max(1,count),width=Math.max(4,step*.65);
  const y=v=>top+(pos-v)/span*height;
  const bars=rows.map((r,i)=>{const v=values[i],x=58+(i+.5)*step,yy=y(v),h=Math.max(1,Math.abs(yy-zero));
    const status=analyzed[i].status;
    const label=`${r.yr}: ${experienceMoney(Math.abs(v))} annual ${basis} ${v<0?'shortfall':'surplus'}. ${mode==='flex'?(status==='cash'?'Cash pay covers spending.':status==='arg'?'Electable ARG could bridge the gap.':'Additional funding is required.'):'Excludes investment returns and existing asset sales.'} No actual ARG cash election is assumed.`;
    return `<g class="so-year" role="button" tabindex="0" aria-label="${label}. Explore year" onclick="lifeOpenYear(${r.yr})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();lifeOpenYear(${r.yr});}"><title>${label}</title><rect x="${x-step/2}" y="15" width="${step}" height="165" fill="transparent"/><rect class="so-year-bar" x="${x-width/2}" y="${Math.min(yy,zero)}" width="${width}" height="${h}" rx="2" fill="${mode==='flex'?(analyzed[i].status==='cash'?'#397d79':analyzed[i].status==='arg'?'#b27b43':'#a45447'):(v<0?'#b27b43':'#397d79')}" opacity="${r.yr===selected?1:.7}"/>${r.yr===selected?`<circle cx="${x}" cy="${v<0?yy+7:yy-7}" r="3" fill="#283c45"/>`:''}</g>`;}).join('');
  const ticks=[...new Set([0,Math.floor((count-1)/2),count-1])];
  return `<svg class="so-cash-svg" viewBox="0 0 910 205" role="group" aria-label="Annual ${basis} surplus and shortfall by year. Each bar opens that year."><text x="0" y="${top+4}">${experienceMoney(pos)}</text>${neg<0?`<text x="0" y="${bottom+4}">${experienceMoney(neg)}</text>`:''}<line x1="58" x2="878" y1="${zero}" y2="${zero}" stroke="#8faaa8" stroke-width="1"/><text x="884" y="${Math.max(12,zero+4)}">$0</text>${bars}${ticks.map(i=>`<text x="${58+(i+.5)*step}" y="195" text-anchor="middle">${rows[i].yr}</text>`).join('')}</svg>`;
}

// Asset display includes vested Stripe; funding continues to respect sale windows.
function experienceInvestableAssets(row){
  return Number.isFinite(row.nwExRetHome)?row.nwExRetHome:(row.liq||0)+(row.sEnd||0)+(row.otherAssets||0)-(row.otherDebt||0);
}
function experienceTimelineWealth(row){return typeof cockpitExRet!=='undefined'&&cockpitExRet?(row.nw??row.netWorth-(row.k401||0)):row.netWorth;}
function lifeOpenYear(year){lifeYear=year;_projView='life';experienceUtility('projection');}
function renderLifeTimeline(R){
  destroyCharts();
  lifeYear=Math.max(R[0].yr,Math.min(R.at(-1).yr,lifeYear??PlannerTime.year()));
  lifeContext={R};
  const events=cockpitMilestones(R,P);
  const floor=R.reduce((a,b)=>b.liquidAssets<a.liquidAssets?b:a),peak=R.reduce((a,b)=>b.tuFull>a.tuFull?b:a);
  const value=lifeMode==='wealth'?(cockpitExRet?'Year-end wealth · excludes retirement':'Year-end wealth · includes retirement'):'Monthly surplus / shortfall before equity sales';
  document.getElementById('chartArea').innerHTML=`<div class="life-workspace">
    ${experienceHeader('FUTURE / LIFE TIMELINE','Life timeline','')}
    <section class="ex-panel life-chart-panel"><div class="ex-panel-head"><div><span class="ex-kicker">${value}</span><h3 id="lifeChartValue"></h3><p>Projected · ${experienceEscape(scenarios[activeScenarioIdx]?.name||'Working plan')} · ${inflationView?'today’s dollars ('+P.planStartYear+')':'future dollars'}</p></div>
      <div class="ex-segments" aria-label="Timeline chart mode"><button aria-pressed="${lifeMode==='wealth'}" onclick="lifeSetMode('wealth')">Wealth</button><button aria-pressed="${lifeMode==='cash'}" onclick="lifeSetMode('cash')">Cash flow</button></div></div>
    ${lifeMode==='wealth'?`<label class="cp-basis"><input type="checkbox" ${cockpitExRet?'':'checked'} onchange="cockpitSetExRet(!this.checked)"><span>Include retirement</span></label>`:''}
    <div class="life-chart"><canvas id="lifeChart" role="img" aria-label="Projected wealth or annual cash flow across your life timeline"></canvas></div>
    <div class="life-legend" id="lifeLegend"></div>
    <div class="life-scrubber"><button onclick="lifeSelectYear(lifeYear-1)" aria-label="Previous year">‹</button><output id="lifeYearLabel">${lifeYear}</output><input id="lifeYearRange" type="range" min="${R[0].yr}" max="${R.at(-1).yr}" value="${lifeYear}" aria-label="Explore a year" oninput="lifeSelectYear(Number(this.value))"><button onclick="lifeSelectYear(lifeYear+1)" aria-label="Next year">›</button></div>
    <div class="life-jumps"><span>Jump to</span><button onclick="lifeSelectYear(${floor.yr})">Lowest liquid assets · ${floor.yr}</button><button onclick="lifeSelectYear(${peak.yr})">Peak tuition · ${peak.yr}</button>${P.housingMode!=='rent'&&R.some(r=>r.yr===P.homePurchaseYear)?`<button onclick="lifeSelectYear(${P.homePurchaseYear})">Home purchase · ${P.homePurchaseYear}</button>`:''}</div></section>
    <section class="ex-panel life-year-panel"><div class="ex-panel-head"><div><span class="ex-kicker">THE SELECTED YEAR</span><h3 id="lifeChapter"></h3></div><span class="ex-context-pill" id="lifeHome"></span></div><div id="lifeFamily" class="life-family"></div><div id="lifeMetrics" class="ex-answer-band"></div><div id="lifeCashBridge" class="ex-cash-bridge"></div><div id="lifeInsight" class="life-insight"></div><div class="life-year-actions"><button class="ui-btn" onclick="_budgetYear=lifeYear;experienceUtility('today','budget')">Inspect this year’s budget ↗</button><button class="ui-btn" onclick="decisionYear=lifeYear;_homeView='explore';experienceUtility('home')">Test a decision ↗</button><button class="ui-btn" onclick="cockpitQuestion('Review '+lifeYear+' in my current plan. Explain cash pay, spending, required asset sales and the assumptions most worth checking.')">Ask the advisor ↗</button></div></section>
    <details class="ex-detail"><summary>All life milestones</summary><div class="ex-detail-body life-events">${events.map(e=>`<button onclick="lifeSelectYear(${e.yr})"><strong>${e.yr}</strong><span>${experienceEscape(e.label)}${e.extra?' +'+e.extra:''}</span></button>`).join('')}</div></details>
    <details class="ex-detail"><summary>What this projection includes</summary><div class="ex-detail-body"><p>Year-end wealth includes diversified liquid investments, vested Stripe, home equity, other modeled assets and, when selected, retirement, less debt. Cash flow shows whole-year after-tax cash pay and spending; equity sales can fund a shortfall. First-year balances grow only for the period after the opening observation. Returns are assumptions. Employment and contributions continue through the modeled horizon; this is not a retirement withdrawal simulation.</p><button class="ui-btn" onclick="setSubView('table')">Open annual table</button></div></details></div>`;
  const colors={total:'#315c45',liquid:'#829575',cash:'#366855',spend:'#a47f50'};
  const datasets=lifeMode==='wealth'?[
    {label:cockpitExRet?'Net worth · excludes retirement':'Total net worth · incl. retirement',data:R.map(r=>deflate(experienceTimelineWealth(r),r.yr)),borderColor:colors.total,fill:true,backgroundColor:ctx=>{const ch=ctx.chart,area=ch.chartArea;if(!area)return 'rgba(72,106,76,.06)';const g=ch.ctx.createLinearGradient(0,area.top,0,area.bottom);g.addColorStop(0,'rgba(72,106,76,.18)');g.addColorStop(1,'rgba(72,106,76,0)');return g;}},
    {label:'Investable assets · incl. Stripe',data:R.map(r=>deflate(experienceInvestableAssets(r),r.yr)),borderColor:colors.liquid,borderDash:[4,4]}]:[
    {label:'Annual after-tax cash pay',data:R.map(r=>deflate(r.incFull,r.yr)),borderColor:colors.cash},
    {label:'Annual spending',data:R.map(r=>deflate(r.totEFull,r.yr)),borderColor:colors.spend,fill:'-1',backgroundColor:'rgba(164,127,80,.06)'}];
  document.getElementById('lifeLegend').innerHTML=datasets.map((d,i)=>`<button type="button" data-series="${i}" aria-pressed="${lifeIsolated===null||lifeIsolated===i}" title="Click to isolate; click again to show both" onclick="lifeIsolateSeries(${i})"><i style="background:${d.borderColor}"></i>${d.label}</button>`).join('');
  const cursor={id:'lifeCursor',afterDatasetsDraw(ch){const idx=R.findIndex(r=>r.yr===lifeYear),x=ch.scales.x.getPixelForValue(idx);const{ctx,chartArea:a}=ch;ctx.save();ctx.strokeStyle='#53714f';ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(x,a.top);ctx.lineTo(x,a.bottom);ctx.stroke();ctx.setLineDash([]);for(let i=0;i<datasets.length;i++){if(!ch.isDatasetVisible(i))continue;const point=ch.getDatasetMeta(i).data[idx];if(point){ctx.fillStyle=datasets[i].borderColor;ctx.beginPath();ctx.arc(point.x,point.y,5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#f8f7ef';ctx.lineWidth=3;ctx.stroke();}}ctx.restore();}};
  charts.main=new Chart(document.getElementById('lifeChart'),{type:'line',data:{labels:R.map(r=>String(r.yr)),datasets:datasets.map((d,i)=>({...d,hidden:lifeIsolated!==null&&lifeIsolated!==i,tension:.27,borderWidth:2.5,pointRadius:0,pointHitRadius:14}))},plugins:[cursor],options:{responsive:true,maintainAspectRatio:false,animation:_reduceMotion()?false:{duration:450},interaction:{mode:'index',intersect:false},onClick:(e,els,ch)=>{if(els.length)lifeSelectYear(R[els[0].index].yr);else{const idx=Math.max(0,Math.min(R.length-1,Math.round(ch.scales.x.getValueForPixel(e.x))));lifeSelectYear(R[idx].yr);}},plugins:{legend:{display:false},datalabels:{display:false},tooltip:{backgroundColor:'#193b2c',titleColor:'#f0f2f6',bodyColor:'#e5ecdc',padding:14,callbacks:{label:c=>c.dataset.label+': '+experienceMoney(c.parsed.y)}}},scales:{x:{grid:{display:false},ticks:{color:'#62715b',maxTicksLimit:8,font:{size:12}}},y:{grid:{color:'rgba(41,70,45,.10)'},ticks:{color:'#62715b',callback:v=>experienceMoney(v),maxTicksLimit:5,font:{size:12}}}}}});
  lifeSelectYear(lifeYear);
}
function lifeIsolateSeries(index){
  const chart=charts.main;if(!chart||!Number.isInteger(index)||index<0||index>=chart.data.datasets.length)return;
  lifeIsolated=lifeIsolated===index?null:index;
  chart.data.datasets.forEach((_,i)=>chart.setDatasetVisibility(i,lifeIsolated===null||lifeIsolated===i));
  document.querySelectorAll('#lifeLegend button').forEach((button,i)=>button.setAttribute('aria-pressed',String(lifeIsolated===null||lifeIsolated===i)));
  chart.update('none');
}
function lifeSetMode(mode){lifeMode=mode;lifeIsolated=null;render();}
function lifeSelectYear(year){
  if(!lifeContext)return;const R=lifeContext.R;
  lifeYear=Math.max(R[0].yr,Math.min(R.at(-1).yr,Number(year)));const r=R.find(x=>x.yr===lifeYear);if(!r)return;
  document.getElementById('lifeYearRange').value=lifeYear;document.getElementById('lifeYearLabel').textContent=lifeYear;
  const cash=(r.incFull-r.totEFull)/12;
  document.getElementById('lifeChartValue').textContent=lifeMode==='wealth'?experienceMoney(deflate(experienceTimelineWealth(r),r.yr)):experienceMoney(deflate(cash,r.yr))+' / month';
  const milestone=PlannerDecisions.milestones(P,R).filter(x=>x.yr===lifeYear);
  document.getElementById('lifeChapter').textContent=lifeYear+(milestone.length?' · '+milestone.map(x=>x.label).join(' / '):' · Your household');
  const bought=P.housingMode!=='rent'&&lifeYear>=P.homePurchaseYear;
  document.getElementById('lifeHome').textContent=bought?'Owning your home':'Renting';
  document.getElementById('lifeFamily').innerHTML=Array.from({length:P.numKids},(_,i)=>{const age=lifeYear-P['kid'+(i+1)+'Birth'];return `<span class="life-person ${age<0?'future':''}">${UI.icon('circle')}<b>Child ${i+1}</b><small>${age<0?'Arrives '+P['kid'+(i+1)+'Birth']:age===0?'Newborn':'Age '+age}</small></span>`;}).join('');
  const at=v=>experienceMoney(deflate(v,lifeYear));
  document.getElementById('lifeMetrics').innerHTML=experienceMetric('After-tax cash pay',at(r.incFull/12),'Per month · excludes unsold equity')+experienceMetric('Household spending',at(r.totEFull/12),`Per month · tuition ${at(r.tuFull/12)}`)+experienceMetric('Cash surplus / shortfall',at(cash),'Per month · before selling equity',cash<0?'warn':'')+experienceMetric('Liquid assets',at(r.liquidAssets),'Includes '+at(r.sEnd)+' in vested Stripe');
  document.getElementById('lifeInsight').innerHTML=`${UI.icon(cash<0?'alert':'chart')}<div><strong>${cash<0?'Spending exceeds cash pay.':'Cash pay covers modeled spending.'}</strong><p>${cash<0?`The annual cash shortfall is ${at(-cash*12)}. `:''}${r.sSold+r.sHold>0?`${at(r.sSold+r.sHold)} of gross Stripe sales are modeled this year, including funding needs and your sale policy.`:'No gross Stripe sales are modeled for this year.'} ${bought&&lifeYear===P.homePurchaseYear?'The home purchase also uses upfront funds; the monthly surplus excludes the down payment.':''}</p></div>`;
  document.getElementById('lifeCashBridge').innerHTML=experienceCashBridge(r,lifeYear);
  charts.main?.update('none');
}
function experienceBudget(R){
  const bd=document.querySelector('.bd');if(!bd)return;
  const yr=Math.min(R.at(-1).yr,Math.max(R[0].yr,_budgetYear??PlannerTime.year())),r=R.find(x=>x.yr===yr),mo=_budgetUnit==='month';
  const a=PlannerBudget.allocation(P,R,yr),act=yr===PlannerTime.year()?PlannerBudget.actuals(_spend,yr,P.monarchLineMap):null;
  const amt=v=>experienceMoney(v/(mo?12:1));
  bd.querySelector('.bd-head').outerHTML=experienceHeader('SPENDING & BUDGET / PLAN','Budget','');
  const bar=bd.querySelector('.bd-bar');
  const tools=bar?.querySelector('.bd-tools');if(tools){const advanced=document.createElement('details');advanced.className='ex-budget-settings';advanced.innerHTML='<summary>Budget settings</summary>';tools.before(advanced);advanced.append(tools);}
  const mobileTools=bd.querySelector('.bd-tools-m');if(mobileTools)mobileTools.remove();
  const scope=bar?.querySelector('.bd-scope'),settings=bar?.querySelector('.ex-budget-settings');
  if(scope&&settings){
    settings.querySelector('summary').textContent='Edit settings · '+(_budgetScope==='year'?yr+' only':yr+' onward');
    settings.querySelector('summary').after(scope);
  }
  const bucket=bd.querySelector('.bd-buckets');
  const band=document.createElement('section');band.className='ex-answer-band ex-budget-answer';
  band.innerHTML=experienceMetric('Planned spending',amt(r.totEFull),mo?'Per month':'For the whole year')+
    experienceMetric('Actual spending',act?experienceMoney(act.perMonth*(mo?1:12)):'—',act?`${act.months} closed months · ${mo?'monthly average':'annualized pace'}`:'No comparable closed-month records')+
    experienceMetric('Cash invested',amt(a.investing.portfolio),'After spending & emergency savings')+
    experienceMetric('Equity retained',amt(a.investing.stripe),'Stripe kept as shares · not cash');
  bar?.after(band);
  if(bucket)experienceFold(bd,[bucket],'How income is allocated','budget-allocation');
  const rank=document.createElement('section');rank.className='ex-panel ex-budget-chart';
  rank.innerHTML=experienceRankChart(r,act,mo,a);
  band.after(rank);
  const lines=bd.querySelector('.bd-lines');
  // Income, saving, investing and one-off editors remain available, but spending leads.
  for(const [id,title] of [['income','Income & deductions'],['saving','Emergency savings'],['investing','Investment allocation'],['oneoff','Schedule one-off costs']]){
    const sec=lines?.querySelector('#bd-g-'+id);if(sec)experienceFold(lines,[sec],title,'budget-'+id);
  }
  lines?.querySelector('.bd-bottom')?.remove(); // Duplicate total; the answer band covers it explicitly.
  const planItems=lines?[...lines.querySelectorAll(':scope>.cl-group')].find(n=>n.querySelector('.bd-item')):null;
  if(planItems)experienceFold(lines,[planItems],'Scheduled family expenses & plan items','budget-items');
  lines?.querySelectorAll('.bd-row[data-line]').forEach(row=>{
    const key=row.dataset.line,value=Number(row.dataset.planned),ln=act?.lines[key];
    const actual=ln?.perMonth,planned=value/12,delta=actual==null?null:actual-planned;
    const top=row.querySelector('.cl-top');
    const columns=document.createElement('div');columns.className='ex-budget-actual';
    const important=delta!=null&&delta>Math.max(100,planned*.1);
    columns.innerHTML=`<span>${actual==null?'—':experienceMoney(actual*(mo?1:12))}</span><span class="${important?'warn':''}">${delta==null?'—':UI.money(delta*(mo?1:12),{signed:true,exact:true})}</span><button class="ex-row-more" aria-label="Details for ${experienceEscape(LIV_LABEL[key]||key)}" aria-expanded="false">Details</button>`;
    top.append(columns);
    const rest=[...row.children].filter(n=>n!==top);
    rest.filter(n=>n.matches('.cl-track,.bd-callout')).forEach(n=>n.remove());
    const body=document.createElement('div');body.className='ex-row-detail';body.hidden=true;
    rest.filter(n=>n.isConnected).forEach(n=>body.append(n));
    const guideHtml=experienceBudgetGuideHtml(P,r,key);if(guideHtml)body.insertAdjacentHTML('afterbegin',guideHtml);row.append(body);
    const more=columns.querySelector('button');more.onclick=()=>{body.hidden=!body.hidden;more.setAttribute('aria-expanded',String(!body.hidden));more.textContent=body.hidden?'Details':'Close';};
    const actualStrip=body.querySelector('.bd-actual');if(actualStrip)actualStrip.querySelector('.bd-pill')?.remove();
  });
  for(const sec of bd.querySelectorAll('#bd-g-fixed,#bd-g-discretionary')){
    const cols=document.createElement('div');cols.className='ex-budget-columns';cols.innerHTML='<span>Category</span><span>Planned</span><span>Actual pace</span><span>Difference</span><span></span>';
    sec.querySelector('.cl-list')?.before(cols);
  }
  const below=[...bd.children].filter(n=>n.tagName==='DETAILS'&&!n.classList.contains('ex-detail'));
  const calibration=below.filter(n=>/family like|NYC|Baselines/i.test(n.querySelector('summary')?.textContent||''));
  const remaining=below.filter(n=>!calibration.includes(n));
  if(calibration.length)experienceFold(bd,calibration,'Calibrate your household budget','budget-calibration');
  if(remaining.length)experienceFold(bd,remaining,'Across the years, shared cases & import settings','budget-support');
}
function experienceSpending(){
  const w=document.querySelector('.spending-workspace');if(!w)return;

  const nodes=[...w.children];
  const monthly=w.querySelector('#spendMonthlyChart')?.closest('section');
  if(monthly)experienceFold(w,[monthly],'Monthly income & spending history','spending-monthly');
  // One period selector drives the main category lens. The drift chart retains its own explicit window.
  const averages=nodes.find(n=>/average monthly spending/i.test(n.textContent));
  if(averages)averages.classList.add('ex-spend-averages');
}
function experienceHousingSelect(v){experienceHousingView=v;render();}
function experienceHousing(R){
  const ca=document.getElementById('chartArea'),rb=document.getElementById('homeRB'),hs=document.getElementById('homeHS');if(!rb||!hs)return;
  ca.querySelector('.home-sec')?.remove();
  ca.insertAdjacentHTML('afterbegin',experienceHeader('DECISIONS / HOUSING','Housing',''));
  const views=document.createElement('div');views.className='ex-housing-tabs ex-segments';views.setAttribute('aria-label','Housing question');
  views.innerHTML=[['afford','Affordability'],['payment','Payment'],['rentbuy','Rent vs. buy']].map(([v,l])=>`<button aria-pressed="${experienceHousingView===v}" onclick="experienceHousingSelect('${v}')">${l}</button>`).join('');
  ca.querySelector('.ex-heading').after(views);
  rb.hidden=experienceHousingView!=='rentbuy';hs.hidden=experienceHousingView==='rentbuy';
  // These preview controls share the existing rent/buy override state; no saved input is changed.
  const controls=document.createElement('section');controls.className='ex-panel ex-home-controls';
  const keys=['homePrice','homePurchaseYear','downPctg','mortgageRate','maintBase'];
  controls.innerHTML='<div class="ex-panel-head"><h3>Explore the purchase</h3><span>Preview</span></div><div class="ex-control-grid">'+keys.map(key=>{
    const f=RB_LEVERS.find(x=>x[0]===key),v=rbVal(key),min=key==='homePurchaseYear'?R[0].yr:Math.min(f[2],v),max=key==='homePurchaseYear'?R.at(-1).yr:Math.max(f[3],v);
    return `<label>${f[1]}<output id="exHome-${key}">${f[5](v)}</output><input type="range" aria-label="${f[1]}" min="${min}" max="${max}" step="${f[4]}" value="${v}" oninput="experienceHomePeek('${key}',this.value)" onchange="rbSet('${key}',this.value)"></label>`;
  }).join('')+'</div><div class="ex-home-live" id="exHomeLive"></div>'+ (Object.keys(_rbOv).length?'<div class="ex-home-apply"><button class="ui-btn ui-btn-primary" onclick="rbApply()">Apply purchase assumptions</button><button class="ui-btn" onclick="rbReset()">Discard preview</button></div>':'');
  views.after(controls);experienceHomePeek();
  const root=hs.firstElementChild;
  if(root){
    const kids=[...root.children];
    // Preserve every affordability, cash-to-close, funding-stress and mortgage tool in contextual folds.
    const timing=kids.filter(n=>n.tagName!=='DETAILS'&&/What you can afford, by purchase year/.test(n.textContent));
    const payment=kids.filter(n=>/Monthly cost at/.test(n.textContent));
    const answer=kids[0],limits=kids[1],comfort=kids[2];
    if(experienceHousingView==='payment'){
      [answer,limits,comfort].forEach(n=>{if(n)n.hidden=true;});
      if(payment[0])root.prepend(payment[0]);
    }
    if(timing.length)experienceFold(root,timing,'What changes if we buy later?','home-timing');
    const primary=new Set([answer,limits,comfort,...payment]);
    const support=[...root.children].filter(n=>!primary.has(n)&&n.tagName!=='DETAILS');
    if(support.length)experienceFold(root,support,'Closing funds, liquidity & income-interruption stress','home-funding');
    if(experienceHousingView==='afford'&&payment.length)experienceFold(root,payment,'Monthly payment breakdown','home-payment');
  }
  if(experienceHousingView==='afford'&&hs.purchaseCase&&root){
    experienceFold(root,[root.children[0],root.children[1],root.children[2]].filter(Boolean),'Housing target, price limits & savings','home-target-details');
    mountPurchaseDecision(hs.purchaseCase,views,controls,hs);
  }
  const rbroot=rb.firstElementChild;
  if(rbroot){
    const children=[...rbroot.children],levers=children.find(n=>n.querySelector('#rb_homePrice'));
    if(levers){
      const market=levers.firstElementChild; if(market)experienceFold(levers,[market],'Market assumptions','home-markets');
      const homegroup=levers.querySelector('#rb_homePrice')?.closest('div')?.parentElement;
      if(homegroup){for(const inp of homegroup.querySelectorAll('input'))if(keys.includes(inp.id.replace('rb_','')))inp.closest('div').hidden=true;}
    }
    const chart=children.find(n=>n.querySelector('#rbChart'));
    const idx=children.indexOf(chart);
    const details=idx<0?[]:children.slice(idx+1);
    if(details.length)experienceFold(rbroot,details,'Breakeven, funding, full comparison & assumptions','home-rentbuy-details');
  }
}
function experienceHomePeek(key,value){
  const q=rbParams();if(key){q[key]=Number(value);const f=RB_LEVERS.find(x=>x[0]===key);document.getElementById('exHome-'+key).textContent=f[5](Number(value));}
  const cost=housingMonthlyCost(q);
  const el=document.getElementById('exHomeLive');if(el)el.innerHTML=experienceMetric('Monthly housing payment',experienceMoney(cost.all),'Mortgage, property tax & homeowners insurance')+experienceMetric('Annual home upkeep',experienceMoney(cost.maint*12),'Maintenance and repair reserve')+experienceMetric('Down payment',experienceMoney(q.homePrice*q.downPctg/100),'Excludes closing costs')+experienceMetric('Purchase year',q.homePurchaseYear,'');
}
function experienceCompare(){
  const ca=document.getElementById('chartArea');
  ca.insertAdjacentHTML('afterbegin',experienceHeader('DECISIONS / SCENARIOS','Compare scenarios',''));
  const children=[...ca.children],diff=children[1];
  if(diff){const label=[...diff.querySelectorAll('div')].find(n=>n.children.length===0&&n.textContent.includes('Diff view'));if(label)label.textContent='Current plan compared with';}
  const rest=children.slice(2);if(rest.length)experienceFold(ca,rest,'All cases & parameter differences','compare-full');
}
let familySizeTry=null;
function chooseFamilySize(count){
  familySizeTry=count;
  renderFamilySize(run(P).R,P);
  document.getElementById('familySize'+count)?.focus();
}
function familySizeSummary(rows){
  const sum=key=>rows.reduce((n,r)=>n+r[key],0);
  const school=r=>r.ccFull+r.tuFull;
  const peak=rows.reduce((high,r)=>school(r)>school(high)?r:high);
  return {childcare:sum('ccFull'),tuition:sum('tuFull'),spending:sum('totEFull'),
    peak:school(peak),peakYear:peak.yr,netWorth:rows.at(-1).netWorth};
}
function renderFamilySize(rows,p){
  destroyCharts();
  const baseline=Math.min(4,Math.max(1,Number(p.numKids)||1));
  const alternative=familySizeTry??(baseline<4?baseline+1:3);
  const trial=alternative===baseline?rows:run({...p,numKids:alternative}).R;
  const a=familySizeSummary(rows),b=familySizeSummary(trial);
  const exRet=typeof cockpitExRet!=='undefined'&&cockpitExRet;
  const cash=r=>r.incFull-r.totEFull;
  const tight=trial.reduce((x,y)=>cash(y)<cash(x)?y:x);
  const match=rows.find(r=>r.yr===tight.yr);
  a.margin=cash(match);b.margin=cash(tight);
  if(exRet){a.netWorth=rows.at(-1).nw;b.netWorth=trial.at(-1).nw;}
  const first=rows[0].yr,last=rows.at(-1).yr;
  const label=n=>n===1?'1 child':n+' kids';
  const signed=value=>value===0?'—':(value>0?'+':'−')+experienceMoney(Math.abs(value));
  const metrics=[
    ['Cash margin · '+tight.yr,'margin'],['Total household spending','spending'],['Childcare','childcare'],['Tuition','tuition'],
    ['Peak childcare + tuition','peak'],['Net worth in '+last+(exRet?' · ex-retirement':' · total'),'netWorth']
  ];
  const body=metrics.map(([name,key])=>`<tr><th scope="row">${name}</th>
    <td>${experienceMoney(a[key])}${key==='peak'&&a.peak?` <small>(${a.peakYear})</small>`:''}</td>
    <td>${experienceMoney(b[key])}${key==='peak'&&b.peak?` <small>(${b.peakYear})</small>`:''}</td>
    <td>${signed(b[key]-a[key])}</td></tr>`).join('');
  const birthYears=n=>[p.kid1Birth,p.kid2Birth,p.kid3Birth,p.kid4Birth].slice(0,n).map(y=>Number(y)||'—').join(', ');
  document.getElementById('chartArea').innerHTML=experienceHeader('DECISIONS','Family size','The first row compares after-tax cash pay less spending in the preview’s tightest cash year.')+`
    <section class="ex-panel">
      <div class="ex-panel-head"><div><h3>Compare with your plan</h3><p>${first}–${last} · nominal dollars · preview only</p></div>
      <div class="ex-segments" role="group" aria-label="Number of kids to compare">${[1,2,3,4].map(n=>`<button type="button" id="familySize${n}" aria-pressed="${n===alternative}" onclick="chooseFamilySize(${n})">${label(n)}</button>`).join('')}</div></div>
      <div class="tw" style="max-height:none"><table aria-label="Family size comparison"><thead><tr><th scope="col">Impact</th><th scope="col">${label(baseline)} · plan</th><th scope="col">${label(alternative)} · preview</th><th scope="col">Change</th></tr></thead><tbody>${body}</tbody></table></div>
      <p class="ex-chart-caption">Preview birth years: ${birthYears(alternative)}. Uses your current location, housing and earnings assumptions. Home equity is included. Retirement is ${exRet?'excluded':'included'}.</p>
    </section>
    <details class="ex-detail"><summary>Annual costs and cash flow</summary><div class="ex-detail-body tw" style="max-height:none">
      <table aria-label="Family size impact by year"><thead><tr><th scope="col">Year</th><th scope="col">Preview childcare</th><th scope="col">Preview tuition</th><th scope="col">Other spending change</th><th scope="col">Total spending change</th><th scope="col">Take-home less spending change</th></tr></thead>
      <tbody>${rows.map((r,i)=>{const t=trial[i],change=t.totEFull-r.totEFull;return `<tr><th scope="row">${r.yr}</th><td>${experienceMoney(t.ccFull)}</td><td>${experienceMoney(t.tuFull)}</td><td>${signed(change-(t.ccFull-r.ccFull)-(t.tuFull-r.tuFull))}</td><td>${signed(change)}</td><td>${signed(t.flowFull-r.flowFull)}</td></tr>`;}).join('')}</tbody></table>
    </div></details>
    <details class="ex-detail"><summary>What adjusts automatically?</summary><div class="ex-detail-body">
      <p>Childcare and tuition recalculate by birth year and school start age. Kids 2–4 use half of Kid 1’s city childcare rate. Model-driven living costs use each child’s age. Manual budget pins and rules still take precedence; scheduled expenses and housing assumptions stay as entered.</p>
    </div></details>`;
}
function experienceWhatIf(){
  const ca=document.getElementById('chartArea');
  const stress=document.getElementById('wiStress'),levers=document.getElementById('wiKL'),head=levers?.previousElementSibling;
  if(stress)experienceFold(ca,[stress],'Stress the plan: markets, income & housing','decision-stress');
  if(levers)experienceFold(ca,[head,levers].filter(Boolean),'Which assumptions matter most? Sensitivity & simulations','decision-sensitivity');
}
function experienceAdvisor(){
  const ca=document.getElementById('chartArea');
  const h=ca.querySelector('h2');if(h)h.textContent='Advisor';
  const composer=ca.querySelector('.adv-composer');
  if(composer&&!_demoMode){
    const p=document.createElement('div');p.className='ex-advisor-prompts';
    p.innerHTML=[['Selected year','Explain cash flow and the biggest risks in the selected year.'],['Pressure points','Which years are most financially demanding? Separate cash shortfalls, equity sales and liquidity.'],['Housing tradeoffs','Explain what limits our home affordability and what assumptions most change the answer.'],['Check assumptions','Which assumptions in our plan deserve the most scrutiny? Name the evidence and uncertainty.']].map(([label,q])=>`<button onclick="experienceAdvisorPrompt('${q}')">${label} ↗</button>`).join('');
    composer.before(p);
  }
}
function experienceAdvisorPrompt(q){const el=document.getElementById('advInput');if(el){el.value=q;el.focus();}}
let walkthroughIndex=0;
const walkthroughSteps=[['Your position','Start with observed balances and modeled cash flow. Open the composition to inspect account coverage.','cockpit',null],['Your future','Scrub through the years. Family milestones and financial pressure points move together.','projection','life'],['Your spending','See your household plan beside imported actual spending. Open any category to inspect its rules.','today','budget'],['Your decisions','Explore a home purchase, monthly payments and rent versus buy. Preview assumptions before applying them.','home','housing'],['Your advisor','Ask a focused question with the current plan in view. Review proposed changes before accepting them.','advisor',null]];
function openGuidedWalkthrough(){walkthroughIndex=0;walkthroughShow();}
function walkthroughShow(){
  const [title,desc,tab,sub]=walkthroughSteps[walkthroughIndex];
  if(tab==='projection')_projView=sub;if(tab==='home')_homeView=sub;if(tab==='today')_todayView=sub;
  setTab(tab);window.scrollTo({top:0,behavior:'instant'});
  document.getElementById('exWalkthrough')?.remove();
  const el=document.createElement('aside');el.id='exWalkthrough';el.className='ex-walkthrough';el.setAttribute('aria-label','Guided walkthrough');
  el.innerHTML=`<span class="ex-kicker">WALKTHROUGH · ${walkthroughIndex+1} / ${walkthroughSteps.length}</span><button class="ex-walk-close" aria-label="Close walkthrough" onclick="document.getElementById('exWalkthrough').remove()">×</button><h3>${title}</h3><p>${desc}</p><div><button class="ui-btn" ${walkthroughIndex===0?'disabled':''} onclick="walkthroughIndex--;walkthroughShow()">Back</button><button class="ui-btn ui-btn-primary" onclick="${walkthroughIndex===walkthroughSteps.length-1?"document.getElementById('exWalkthrough').remove()":"walkthroughIndex++;walkthroughShow()"}">${walkthroughIndex===walkthroughSteps.length-1?'Finish':'Next →'}</button></div>`;
  document.body.append(el);
}
function experienceEnhance(R){
  if(!_planLoaded)return;
  experienceNavigation();
  if(activeTab==='cockpit')experienceOverview(R);
  if(activeTab==='today'&&_todayView==='budget'){experienceBudget(R);experienceBudgetVisual(R);}
  if(activeTab==='today'&&_todayView==='spending'){experienceSpending();experienceSpendingVisual();}
  if(activeTab==='home'&&['housing','rentbuy'].includes(_homeView))experienceHousing(R);
  if(activeTab==='home'&&_homeView==='compare')experienceCompare();
  if(activeTab==='home'&&_homeView==='explore')experienceWhatIf();
  if(activeTab==='advisor')experienceAdvisor();
  officeProjection(R);
  experienceChartFormatting();
  experienceLocation();
  if(typeof Astra!=='undefined')Astra.render(R);
  document.body.dataset.experience='cockpit';
  if(activeTab!=='home'||_homeView!=='independence'){
   if(typeof fiReturnsChart!=='undefined'&&fiReturnsChart){fiReturnsChart.destroy();fiReturnsChart=null;}
   if(typeof fiChart!=='undefined'&&fiChart){fiChart.destroy();fiChart=null;}
  }
  if(activeTab==='stripe'){
   const nav=document.querySelector('.sg-nav'),current=nav?.querySelector('[aria-pressed=true],.active');
   if(current&&current.offsetLeft+current.offsetWidth>nav.clientWidth)nav.scrollLeft=current.offsetLeft+current.offsetWidth-nav.clientWidth+6;
  }
}
// Complete a focused comparison by default; original matrix remains accessible.
const experienceOriginalHome=renderHomeTab;
renderHomeTab=function(R,p){
  if(p.housingMode!=='rent')return experienceOriginalHome(R,p);
  destroyCharts();document.getElementById('chartArea').innerHTML='<div id="homeRB"></div><div id="homeHS"></div>';
  renderRentBuyTab(R,p,'homeRB');
  const buy={...rbParams(),housingMode:'buy'};renderHousingTab(run(buy).R,buy,'homeHS');
};
afParams=()=>({...rbParams(),housingMode:'buy'});
const experienceCompareRender=renderCompareTab;
renderCompareTab=function(R,p){if(_compareDiffIdx<0&&scenarios.length)_compareDiffIdx=Math.max(0,scenarios.findIndex((s,i)=>i!==activeScenarioIdx));experienceCompareRender(R,p);};
// Header captions used by the original chart modes.
SUB_VIEWS.projection.views.unshift(['life','spark','Life timeline']);
MORE_ACTIONS.unshift(['↗','Guided walkthrough','openGuidedWalkthrough()']);

const towns={deal:'Deal',longBranch:'Long Branch',westLongBranch:'West Long Branch',ocean:'Ocean Township'};
function experienceTown(config){return config?.mode==='deal'?(towns[config.municipality]||'Deal'):'Brooklyn';}
function officeDialog(id,title){
 let panel=document.getElementById(id);
 if(!panel){
  panel=document.createElement('dialog');panel.className='office-dialog';panel.id=id;
  panel.setAttribute('aria-label',title);
  panel.innerHTML=`<header><h2>${title}</h2><button class="ui-btn" onclick="this.closest('dialog').close()">Close ×</button></header>`;
  panel.addEventListener('click',e=>{if(e.target===panel){
   const r=panel.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
  }});
  document.body.append(panel);
 }
 return panel;
}
function officeTools(){
 if(document.getElementById('officeTools'))return;
 const panel=officeDialog('officeTools','More');
 const actions=[['Stripe equity',"experienceUtility('stripe')"],['Accounts & holdings',"experienceUtility('today','overview')"],['Watchlist',"experienceUtility('today','watch')"],['Plan assumptions',"experienceUtility('inputs')"],['Jump to…','openPalette()'],...MORE_ACTIONS.map(([,label,handler])=>[label,handler])];
 panel.insertAdjacentHTML('beforeend','<div class="office-actions">'+actions.map(([label,handler])=>`<button onclick="this.closest('dialog').close();${handler}">${label}<span>↗</span></button>`).join('')+'</div>');
 const hdr=document.querySelector('.hdr-right');
 for(const node of hdr.querySelectorAll('.hdr-status,.logout-btn')){
  panel.append(node);
  node.addEventListener('click',e=>{if(e.target.closest('button'))panel.close();},true);
 }
 hdr.insertAdjacentHTML('beforeend','<button type="button" id="exMobileDetails" class="ui-btn" aria-label="More tools and accounts" onclick="experienceMobileTools()">More</button>');
}
function experienceMobileTools(){officeTools();document.getElementById('officeTools').showModal();}

function officeProjection(R){
 document.getElementById('officeYear')?.remove();
 const options=document.getElementById('chartOptions');
 if(activeTab!=='projection')return;
 const menu=document.createElement('details');
 menu.className='office-options';menu.innerHTML='<summary>Chart settings</summary><div></div>';
 const settings=menu.lastElementChild;
 [...options.children].filter(n=>n.id!=='inflBtn').forEach(n=>settings.append(n));
 if(['nw','table'].includes(_projView))settings.insertAdjacentHTML('beforeend',`<label><input type="checkbox" onchange="cockpitSetExRet(!this.checked)" ${cockpitExRet?'':'checked'}> Include retirement in summary</label>`);
 options.append(menu);
 if(_projView==='life')return;
 const summary=document.createElement('section');
 summary.id='officeYear';
 options.after(summary);
 lifeYear=R.some(r=>r.yr===lifeYear)?lifeYear:(R.find(r=>r.yr===PlannerTime.year())||R[0]).yr;
 summary.innerHTML=`<select aria-label="Inspect projection year">${R.map(r=>`<option ${r.yr===lifeYear?'selected':''}>${r.yr}</option>`).join('')}</select><div aria-live="polite"></div>`;
 const select=summary.firstElementChild;
 const chart=_projView==='table'?null:charts.main;
 function show(year){
  const row=R.find(r=>r.yr===year);if(!row)return;
  lifeYear=year;select.value=String(year);
  const vals=_projView==='income'?[['Gross pay',row.gross],['Income + payroll tax',row.tax]]:
   _projView==='cashflow'?[['Net incl. stock',row.flowFull],['Cash only',row.incFull-row.totEFull]]:
   [[cockpitExRet?'NW ex-retirement':'Total net worth',cpNw(row)],['Cash + taxable',row.liq]];
  summary.lastElementChild.innerHTML=vals.map(([l,v])=>`<div><span>${l}</span><b>${experienceMoney(deflate(v,year))}</b></div>`).join('');
  document.querySelectorAll('#chartArea .yr-cell').forEach(cell=>cell.parentElement.classList.toggle('office-current',parseInt(cell.textContent)===year));
  if(chart)chart.draw();
 }
 select.onchange=()=>{show(+select.value);const row=document.querySelector('.office-current');if(row){const box=row.closest('.tw');if(box)box.scrollTop=row.offsetTop-row.parentElement.offsetTop;}};
 if(chart){
  chart.options.onClick=(event,elements,ch)=>{
   const a=ch.chartArea;
   if(event.x<a.left||event.x>a.right||event.y<a.top||event.y>a.bottom)return;
   show(Number(ch.data.labels[ch.scales.x.getValueForPixel(event.x)]));
  };
  const plugins=chart.config.plugins;
  if(!plugins.some(p=>p.id==='officePin'))plugins.push({id:'officePin',afterDatasetsDraw(ch){
   const index=ch.data.labels.findIndex(y=>Number(y)===lifeYear);if(index<0)return;
   const x=ch.scales.x.getPixelForValue(index),ctx=ch.ctx;
   ctx.save();ctx.setLineDash([3,4]);ctx.strokeStyle='#92713d';ctx.beginPath();ctx.moveTo(x,ch.chartArea.top);ctx.lineTo(x,ch.chartArea.bottom);ctx.stroke();ctx.restore();
  }});
 }
 show(lifeYear);
}

function experienceBudgetRanking(row,actual,mode){
 const values={...row.livFullParts,housing:row.hFull,upkeep:row.upkeepFull??0,childcare:row.ccFull,tuition:row.tuFull,...(row.eAdj?{oneoff:row.eAdj}:{})};
 return Object.entries(values).map(([key,v])=>({key,planned:v/12,actual:actual?.lines[key]?.perMonth??null})).filter(x=>x.planned!==0||(x.actual??0)>0).filter(x=>mode!=='over'||x.actual!=null&&x.actual>x.planned).sort((a,b)=>mode==='over'?(b.actual-b.planned)-(a.actual-a.planned):(b.actual??b.planned)-(a.actual??a.planned));
}
function experienceBudgetReveal(key){const el=key==='oneoff'?document.getElementById('bd-g-oneoff'):document.querySelector('.bd-row[data-line="'+key+'"]');if(!el)return;for(let parent=el.parentElement;parent;parent=parent.parentElement){if(parent.tagName==='DETAILS'){parent.open=true;if(parent.dataset.fold)experienceFolds.add(parent.dataset.fold);}}document.querySelectorAll('.ex-row-highlight').forEach(n=>n.classList.remove('ex-row-highlight'));el.classList.add('ex-row-highlight');el.scrollIntoView({behavior:_reduceMotion()?'instant':'smooth',block:'center'});const details=el.querySelector('.ex-row-detail');if(details?.hidden)el.querySelector('.ex-row-more')?.click();}

// Visual briefing: use the same values as the category table; never infer complete coverage.
function experienceBudgetVisual(R){
 const bd=document.querySelector('.bd');if(!bd)return;
 const yr=Math.min(R.at(-1).yr,Math.max(R[0].yr,_budgetYear??PlannerTime.year())),r=R.find(x=>x.yr===yr),mo=_budgetUnit==='month';
 const act=yr===PlannerTime.year()?PlannerBudget.actuals(_spend,yr,P.monarchLineMap):null;
 const plan=r.totEFull/12,diff=act?act.perMonth-plan:null,ratio=act&&plan>0?act.perMonth/plan:null;
 const driver=experienceBudgetRanking(r,act,'over')[0];
 const displayed=v=>experienceMoney(v*(mo?1:12)),unit=mo?'/mo':'/yr';
 const tone=diff!=null&&diff>Math.max(100,plan*.05)?'warn':'neutral';
 const hero=document.createElement('section');hero.className='ex-briefing ex-budget-briefing';hero.dataset.tone=tone;hero.dataset.state=act?(diff>0?'over':'under'):'plan';
 const headline=act?Math.abs(diff)<100?'Your spending pace is close to plan.':`Spending pace is ${displayed(Math.abs(diff))}${unit} ${diff>0?'above':'below'} plan.`:`Your ${yr} household spending plan.`;
 const future=yr>PlannerTime.year();
 const summary=future?PlannerSuggest.household(P,yr):act?`${act.months} closed months · through ${monthLabel(act.through)}`:'No comparable actuals';
 hero.innerHTML=`<div class="ex-briefing-copy"><span class="ex-kicker">YOUR BUDGET / THE READOUT</span><h2>${headline}</h2><p>${summary}</p>${future?'':`<div class="ex-budget-meter"><div><span>Planned ${displayed(plan)}${unit}</span><strong>${ratio==null?'Actuals unavailable':(ratio*100).toFixed(0)+'% of planned pace'}</strong></div><div class="ex-budget-meter-track"><i style="width:${ratio==null?0:Math.min(100,ratio/1.3*100)}%"></i><b style="left:${100/1.3}%" title="100% of plan"></b></div><small>Budget marker = 100% · scale ends at 130%${ratio>1.3?' (actual is above the scale)':''}</small></div>`}</div><div class="ex-briefing-stat"><span>${act?'Actual spending pace':'Planned household spending'}</span><strong>${displayed(act?act.perMonth:plan)}</strong><small>${mo?'Per month':act?'Annualized / year':'Per year'} · household total</small></div>`;
 const anchor=bd.querySelector('.bd-bar');anchor.after(hero);
 const allocationBand=bd.querySelector('.ex-budget-answer');if(allocationBand)experienceFold(bd,[allocationBand],'Planned cash investing & retained equity','budget-invest-summary');
 if(driver){const note=document.createElement('button');note.className='so-budget-note';note.innerHTML=`<span>${experienceEscape(LIV_LABEL[driver.key]||driver.key)} is the largest overage: <strong>${displayed(driver.actual-driver.planned)}${unit}</strong> above plan.</span><span>Inspect the line ↗</span>`;note.onclick=()=>experienceBudgetReveal(driver.key);hero.after(note);}
 const stage=document.createElement('section');stage.className='so-budget-stage';hero.before(stage);stage.append(hero);const note=bd.querySelector('.so-budget-note');if(note)stage.append(note);const rank=bd.querySelector('.ex-budget-chart');if(rank)stage.append(rank);
 const lines=bd.querySelector('.bd-lines');if(lines)experienceFold(bd,[lines],'Open full budget & edit categories','budget-editor');
 const support=[...bd.children].filter(n=>n.tagName==='DETAILS'&&n.dataset.fold!=='budget-editor');
 if(support.length)experienceFold(bd,support,'Model details, allocation & data','budget-all-details');
 if(act?.unmappedTotal){const warning=document.createElement('button');warning.className='so-mapping-note';warning.textContent=experienceMoney(act.unmappedTotal/act.months)+'/mo of recorded spending has no matched budget category. Review mapping ↗';warning.onclick=()=>experienceRevealElement(bd.querySelector('.bd-map'));stage.after(warning);}
 experiencePlanReview(bd,r,yr,R);

}
let experienceCatchUpBusy=false;
async function experienceCatchUp(){
 if(experienceCatchUpBusy)return;
 experienceCatchUpBusy=true;
 const button=document.querySelector('.so-catch-up');if(button){button.disabled=true;button.textContent='Catching up…';}
 try{await runIncremental();}catch(e){showToast('Could not catch up. Please try again.','red');}
 finally{experienceCatchUpBusy=false;const current=document.querySelector('.so-catch-up');if(current){current.disabled=false;current.textContent='↻ Catch up';}}
}
function spendingYearPicker(months,asOf,scope){
 const current=spendCurrentYear(asOf);
 const years=[...new Set(months.map(m=>String(m.month).slice(0,4)).filter(y=>/^\d{4}$/.test(y)))].sort().reverse();
 if(!years.length)return '';
 return '<label class="sk-year"><span class="ui-sr">Spending year</span><select aria-label="Spending year" onchange="if(this.value)setSpendScopeFromSelect(this.value)"><option value=""'+(!['year','ytd'].includes(scope.kind)||scope.kind==='ytd'&&!years.includes(current)?' selected':'')+'>Year…</option>'+years.map(y=>{
  const active=scope.kind==='year'&&String(scope.year)===y||scope.kind==='ytd'&&y===current;
  return '<option value="'+(y===current?'ytd':'year:'+y)+'"'+(active?' selected':'')+'>'+y+(y===current?' YTD':'')+'</option>';
 }).join('')+'</select></label>';
}
function experienceSpendingVisual(){
 const w=document.querySelector('.spending-workspace');if(!w||!_spend||_spend.error)return;
 const rows=window.__spendingViz?.rows||[];if(!(_spend.months||[]).length)return;
 const allMonths=_spend.months||[],asOf=_spend.endDate,closed=allMonths.filter(m=>m.month<String(asOf).slice(0,7));
 const period=spendScopeLabel(closed,asOf,allMonths);
 const section=document.createElement('section');section.className='ex-spending-visual';
 const partial=_spendScope.kind==='month'&&_spendScope.month===String(_spend.endDate).slice(0,7);
 const sum=rows.reduce((a,x)=>a+x.perMonth,0),max=Math.max(1,...rows.map(x=>x.perMonth));
 section.innerHTML=`<section class="so-spend-chart"><div class="ex-panel-head"><div><span class="ex-kicker">WHERE THE MONEY GOES</span><h3>${experienceMoney(sum)}<small> ${partial?'so far':'average / month'}</small></h3><p>${experienceEscape(period)}</p></div><div class="ex-segments">${[...(allMonths.some(m=>String(m.month).slice(0,4)===spendCurrentYear(asOf))?[['ytd',null,'YTD']]:[]),...[3,6,12].filter(n=>closed.length>=n).map(n=>['recent',n,n+'M']),['all',null,'All']].map(([kind,n,label])=>`<button aria-pressed="${_spendScope.kind===kind&&(kind!=='recent'||Number(_spendScope.months)===n)}" onclick="setSpendScope('${kind}',${n})">${label}</button>`).join('')}</div></div><div class="so-spend-bars">${rows.slice(0,8).map((x,i)=>`<div class="so-spend-row"><span>${experienceEscape(x.name)}</span><div><i style="width:${Math.max(0,x.perMonth)/max*100}%;opacity:${1-i*.065}"></i></div><strong>${experienceMoney(x.perMonth)}</strong><small>${sum>0?(x.perMonth/sum*100).toFixed(0)+'%':'—'}</small></div>`).join('')}</div><p class="ex-chart-caption">${rows.length>8?'Largest 8 of '+rows.length+' categories':''}</p></section>`;
 const yearPicker=spendingYearPicker(allMonths,asOf,_spendScope);
 if(yearPicker)section.querySelector('.ex-panel-head .ex-segments').insertAdjacentHTML('beforeend',yearPicker);
 const chart=section.querySelector('.so-spend-chart'),head=chart.querySelector('.ex-panel-head');
 const selector=document.createElement('div');selector.className='ex-segments sk-switch';selector.setAttribute('aria-label','Spending chart');
 selector.innerHTML=['flow','size'].map(k=>'<button aria-pressed="'+(spendChartMode===k)+'" onclick="spendChartMode=\''+k+'\';render()">'+(k==='flow'?'Money flow':'By size')+'</button>').join('');
 head.after(selector);
 if(spendChartMode==='flow'){
   const scope=spendScopeMonths(closed,asOf,allMonths);
   head.querySelector('h3').textContent=experienceMoney(scope.reduce((n,m)=>n+(Number(m.expense)||0),0))+' spent';
   head.querySelector('p').textContent=period+' · recorded totals'+(_spendScope.kind==='year'&&scope.length<12?' · '+scope.length+' of 12 months with records':'');
   chart.querySelector('.so-spend-bars')?.remove();chart.querySelector('.ex-chart-caption')?.remove();
   selector.insertAdjacentHTML('afterend',flowPicture(flowActual(scope,rows),1));
 }
 const averages=w.querySelector('.ex-spend-averages');if(averages)experienceFold(w,[averages],'Compare 3-, 6- and 12-month averages','spending-averages');

 const lens=[...w.children].find(n=>n.textContent.includes('Categories against your income'));
 if(lens)experienceFold(w,[lens],'All categories, exact amounts & income comparison','spending-category-detail');
 const drift=w.querySelector('#spendLtmChart')?.closest('section'),pace=w.querySelector('.pace');
 const paceData=_spend.paceTotal?.status==='ok'?_spend.paceTotal:_spend.pace;
 const views=[['categories','Where it goes'],...(drift?[['trend','How it’s changing']]:[]),...(pace?[['month',spendPacePeriod(paceData?.month)]]:[])];
 if(!views.some(([key])=>key===spendingStoryView))spendingStoryView='categories';
 const stage=document.createElement('section');stage.className='so-spending-stage';
 stage.innerHTML=`<div class="so-spending-toolbar"><div class="so-question-tabs" aria-label="Spending question">${views.map(([v,label])=>`<button aria-pressed="${spendingStoryView===v}" onclick="spendingStoryView='${v}';render()">${label}</button>`).join('')}</div><button type="button" class="so-catch-up" onclick="experienceCatchUp()" ${experienceCatchUpBusy?'disabled':''} aria-label="Catch up Monarch transactions">${experienceCatchUpBusy?'Catching up…':'↻ Catch up'}</button></div>`;
 w.prepend(stage);stage.append(section);section.hidden=spendingStoryView!=='categories';
 if(drift){stage.append(drift);drift.hidden=spendingStoryView!=='trend';drift.querySelector('h3').textContent='Is our spending rising?';}
 if(pace){stage.append(pace);pace.hidden=spendingStoryView!=='month';}
 const supporting=[...w.children].filter(n=>n!==stage&&!n.classList.contains('ex-heading'));
 if(supporting.length){const detail=experienceFold(w,supporting,'Details','spending-details');detail.addEventListener('toggle',()=>{if(detail.open)charts.spendingMonths?.resize?.();});}
 if(spendingStoryView==='trend'&&charts.spendingLtm){const ch=charts.spendingLtm;for(const axis of Object.values(ch.options.scales||{})){if(axis.ticks)axis.ticks.color='#52666c';if(axis.grid)axis.grid.color='#d6dfdf';}if(ch.options.plugins?.legend?.labels)ch.options.plugins.legend.labels.color='#334b53';ch.resize?.();ch.update('none');}
 const coverage=document.createElement('p');coverage.className='so-source-note';
 const verified=_spend.coverage?.completeMonths?.length||0;
 coverage.textContent=`Monarch · ${closed.length} past months with records · ${verified} verified full months${_spend.state?.lastError?' · an import error needs review':''}.`;
 const details=w.querySelector('[data-fold="spending-details"] .ex-detail-body');
 if(details)details.prepend(coverage);
 if(_spend.state?.lastError){const status=document.createElement('p');status.className='so-source-note';status.textContent='Import needs attention';stage.after(status);}

}

// Every comparison carries its scale, source and exact values, including missing actuals.
function experienceRankChart(row,actual,monthly,allocation){
  if(budgetRankMode==='flow'){
    const graph=flowBudget(row,allocation);
    return '<div class="ex-panel-head"><div><span class="ex-kicker">PLANNED MONEY FLOW</span><h3>Where your income goes</h3><p>'+row.yr+' · '+(monthly?'monthly average':'full year')+'</p></div>'+flowBudgetSwitch(row.yr)+'</div>'+flowPicture(graph,monthly?12:1);
  }
  const future=row.yr>PlannerTime.year(),checks=future?experienceFutureChecks(P,row):[],byLine=new Map(checks.map(c=>[c.line,c]));
  const all=experienceBudgetRanking(row,actual,future?'size':budgetRankMode).filter(x=>!future||budgetRankMode!=='over'||byLine.has(x.key)),rows=budgetShowAll?all:all.slice(0,8);
  const max=Math.max(1,...rows.flatMap(x=>[x.planned,x.actual??0]));
  const factor=monthly?1:12,unit=monthly?'per month':actual?'annualized pace':'per year';
  const exact=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v*factor);
  const head=`<div class="ex-panel-head"><div><span class="ex-kicker">CATEGORY COMPARISON</span><h3>${budgetRankMode==='over'?(future?'Assumptions worth reviewing':'What’s over budget?'):'The biggest spending categories.'}</h3><p>${actual?'Recorded pace and your plan':'Planned amounts'} · ${monthly?'per month':future?'per year':unit}${all.length>8&&!budgetShowAll?' · top 8 of '+all.length:''}</p></div>${flowBudgetSwitch(row.yr)}</div>`;
  const legend=`<div class="ex-rank-key">${actual?'<span><i class="actual"></i>At / under plan</span><span><i class="over"></i>Over plan</span><span><i class="marker"></i>Budget</span>':''}<span><i class="planned"></i>Plan only</span></div>`;
  const bars=rows.map(x=>{
    const name=x.key==='oneoff'?'One-off costs & adjustments':LIV_LABEL[x.key]||x.key,hasActual=x.actual!=null,value=x.actual??x.planned,delta=hasActual?x.actual-x.planned:null;
    const over=hasActual&&delta>0;
    const guide=byLine.get(x.key);
    const detail=hasActual?Math.abs(delta)<1?'Matches plan':`${experienceMoney(Math.abs(delta)*factor)} ${over?'over':'under'} plan`:future&&guide?`${guide.status==='low'?'Below':'Above'} household guide · review`:actual?'No matched actuals':'Planned amount';
    const accessible=`${name}: ${hasActual?'actual pace':'planned'} ${exact(value)}, budget ${exact(x.planned)}, ${unit}. ${detail}. Open budget line.`;
    return `<button class="ex-rank-row" data-kind="${hasActual?'actual':'planned'}" data-over="${over}" data-review="${!!guide}" aria-label="${experienceEscape(accessible)}" title="${experienceEscape(accessible)}" onclick="experienceBudgetReveal('${x.key}')"><span class="ex-rank-label">${experienceEscape(name)}</span><strong>${experienceMoney(value*factor)}</strong><span class="ex-rank-track"><i style="width:${Math.max(0,value)/max*100}%"></i>${hasActual?`<b style="left:${Math.max(0,x.planned)/max*100}%"></b>`:''}</span><small class="ex-rank-delta ${over?'warn':''}">${detail}</small></button>`;
  }).join('');
  return head+(rows.length?legend+bars:`<div class="ex-chart-empty">${future?'No category falls outside the household guide.':actual?'No mapped category is above plan.':'Actual spending is unavailable for this year.'}<span>${future?'This is a broad modeling guide, not a complete assessment. Review upcoming costs below.':actual?'Check unmapped spending before drawing a conclusion.':'Use By size to explore the planned categories.'}</span></div>`)+(all.length>8?`<button class="so-show-all" onclick="budgetShowAll=!budgetShowAll;render()">${budgetShowAll?'Show main categories':'Show all '+all.length+' categories'} ↗</button>`:'')+`<p class="ex-chart-caption">Shared dollar scale · select a category to inspect it${actual?' · imported coverage can affect actual pace':''}.</p>`;
}
function experienceCashBridge(row,year){
  const income=deflate(row.incFull/12,year),spend=deflate(row.totEFull/12,year),delta=income-spend,max=Math.max(1,income,spend);
  const money=v=>experienceMoney(v);
  const bar=(label,v,kind)=>`<div class="ex-cash-row"><span>${label}</span><strong>${money(v)}</strong><div><i data-kind="${kind}" style="width:${Math.max(0,v)/max*100}%"></i></div></div>`;
  return `<div class="ex-cash-title"><span class="ex-kicker">MONTHLY CASH FLOW · ${year}</span><span>${inflationView?'Today’s dollars ('+P.planStartYear+')':'Future dollars'}</span></div><div class="ex-cash-comparison">${bar('Cash pay after tax',income,'income')}${bar('Household spending',spend,'spend')}<div class="ex-cash-result" data-shortfall="${delta<0}"><span>${delta<0?'To fund from assets':'Cash remaining'}</span><strong>${money(Math.abs(delta))}<small>/mo</small></strong><p>${delta<0?'Spending exceeds cash pay.':'Before additional saving or investing.'}</p></div></div><p class="ex-chart-caption">Same scale · cash pay excludes unsold equity · home-purchase funds are separate.</p>`;
}

function experienceBudgetGuide(plan,row,key){
  const band=PlannerSuggest.BANDS[key];if(!band)return null;
  const factor=Math.pow(1+(Number(plan.expenseInflation)||0),Math.max(0,row.yr-(plan.planStartYear||row.yr)))*locationSpendingFactor(plan,key,row.yr);
  const people=PlannerSuggest.people(plan,row.yr),lo=band.per[0]*people*factor,hi=band.per[1]*people*factor;
  const value=row.livFullParts?.[key];if(!Number.isFinite(value))return null;
  const status=value<lo-.5?'low':value>hi+.5?'high':'within';
  // Round inside the band, not above its upper limit or below its lower limit.
  const monthly=status==='high'?Math.floor(hi/12):status==='low'?Math.ceil(lo/12):Math.round(value/12);
  return {lo,hi,value,status,annual:monthly*12,year:row.yr};
}
function experienceBudgetGuideHtml(plan,row,key){
  const g=experienceBudgetGuide(plan,row,key);if(!g)return '';
  const onward=_budgetScope==='onward',flagged=g.status!=='within',carry=onward&&row.livSrc?.[key]==='pin';
  const name=experienceEscape(LIV_LABEL[key]||key),when=onward?'from '+row.yr+' on':'for '+row.yr+' only';
  const action=flagged||carry;
  return `<section class="ex-guide-recommendation"><span class="ex-kicker">${flagged?'ASSUMPTION TO REVIEW':'WITHIN HOUSEHOLD GUIDE'}</span><strong>${name}: ${experienceMoney(g.lo/12)}–${experienceMoney(g.hi/12)}/mo</strong><p>${row.yr} dollars · ${experienceEscape(PlannerSuggest.household(plan,row.yr))} · broad planning range, not measured NYC spending.</p>${flagged?`<p>Your plan is ${experienceMoney(g.value/12)}/mo. ${g.status==='high'?'Consider reducing':'Consider allowing'} it to <strong>${experienceMoney(g.annual/12)}/mo</strong> to bring it within the guide.</p>`:''}${action?`<button class="ui-btn ui-btn-primary" onclick="experienceApplyBudgetGuide('${key}',${row.yr})">${flagged?'Use '+experienceMoney(g.annual/12)+'/mo '+when:'Carry this amount forward from '+row.yr}</button><small>${onward?'Applies from '+row.yr+', growing with expense inflation. Later overrides stay intact.':'Changes '+row.yr+' only.'} Shared across cases. Undo is available.</small>`:''}</section>`;
}
function experienceApplyBudgetGuide(key,year){
  const row=run(P).R.find(r=>r.yr===year);if(!row)return;
  const g=experienceBudgetGuide(P,row,key);if(!g)return;
  const scope=_budgetScope==='onward'?'onward':'year';
  if(g.status==='within'&&!(scope==='onward'&&row.livSrc?.[key]==='pin'))return;
  const annual=g.status==='within'?g.value:g.annual;
  const edit=PlannerBudget.edit(P,{category:key,year,scope,input:{kind:'amount',annual},basis:'net',income:{net:row.netTC,gross:row.gross}});
  if(!edit.ok){showToast(edit.error,'red');return;}
  budgetApply(edit,`${LIV_LABEL[key]||key} → ${experienceMoney(annual/12)}/mo, ${scope==='onward'?'from '+year+' on':year+' only'}`);
  experienceBudgetReveal(key);
}
function experienceFutureChecks(plan,row){
  // Compare future spending in base-year purchasing power, so inflation alone is not a warning.
  const factor=Math.pow(1+(Number(plan.expenseInflation)||0),Math.max(0,row.yr-(plan.planStartYear||row.yr)));
  const base={...row,livFullParts:Object.fromEntries(Object.entries(row.livFullParts||{}).map(([k,v])=>[k,v/(factor*locationSpendingFactor(plan,k,row.yr))]))};
  return PlannerSuggest.checks(plan,[base],row.yr).filter(c=>experienceBudgetGuide(plan,row,c.line)?.status!=='within');
}
function experienceOpenBudgetSuggestion(){
  document.querySelectorAll('.so-nudge').forEach(n=>n.open=true);
  const el=document.querySelector('.bd-assume');if(!el)return;
  for(let n=el;n;n=n.parentElement)if(n.tagName==='DETAILS'){n.open=true;if(n.dataset.fold)experienceFolds.add(n.dataset.fold);}
  el.scrollIntoView({behavior:_reduceMotion()?'instant':'smooth',block:'center'});
}
function experiencePlanReview(bd,row,year,R){
  const future=year>PlannerTime.year(),pending=experiencePendingSuggestions(P,year),checks=future?experienceFutureChecks(P,row):[];
  const source=bd.querySelector('.bd-assume');if(!source)return;
  // Replace nominal-dollar heuristic text in future years with a base-dollar comparison.
  if(future){
    const old=source.querySelector('.bd-checks');if(old)old.remove();
    const guide=document.createElement('div');guide.className='so-guide-detail';
    guide.innerHTML='<p>Household guides use '+P.planStartYear+' purchasing power and broad modeling assumptions. They are not measured spending by comparable NYC households.</p>'+checks.map(c=>`<button onclick="experienceBudgetReveal('${c.line}')"><strong>${experienceEscape(LIV_LABEL[c.line]||c.line)} · ${c.status==='low'?'below':'above'} guide</strong><span>${experienceMoney(c.value/12)}/mo in base-year dollars; guide ${experienceMoney(c.lo/12)}–${experienceMoney(c.hi/12)}/mo. Inspect your assumption ↗</span></button>`).join('');
    source.append(guide);
  }
  if(!pending.length&&!checks.length)return;
  const panel=document.createElement('section');panel.className='so-plan-review';
  panel.innerHTML=`<div class="so-review-head"><div><span class="ex-kicker">${future?'PLAN AHEAD':'UPCOMING COSTS'}</span><h3>Worth planning for.</h3><p>${year}–${year+2} · suggestions to review, not expenses already included.</p></div><button onclick="experienceOpenBudgetSuggestion()">All suggestions ↗</button></div>`;
  const nodes=[...source.querySelectorAll('.bd-sug')];
  for(const [i,node]of nodes.slice(0,2).entries()){
    const e=pending[i];if(!e)continue;
    const d=document.createElement('details');d.className='so-nudge';
    const summary=document.createElement('summary');summary.textContent=e.year+' · '+(e.item?.label||e.title);d.append(summary,node);panel.append(d);
  }
  if(checks.length){const c=checks[0],b=document.createElement('button');b.className='so-review-check';b.innerHTML=`<span>${experienceEscape(LIV_LABEL[c.line]||c.line)} is ${c.status==='low'?'below':'above'} the household guide.<small>Compared in ${P.planStartYear} dollars · ${checks.length} assumption${checks.length===1?'':'s'} to review</small></span><span>Inspect ↗</span>`;b.onclick=()=>experienceBudgetReveal(c.line);panel.append(b);}
  bd.querySelector('.so-budget-stage').after(panel);
}

function experienceRevealElement(el){
  if(!el)return;
  for(let n=el;n;n=n.parentElement)if(n.tagName==='DETAILS'){n.open=true;if(n.dataset.fold)experienceFolds.add(n.dataset.fold);}
  el.scrollIntoView({behavior:_reduceMotion()?'instant':'smooth',block:'center'});
}

function experiencePendingSuggestions(plan,year){
  const start=Math.min(year,plan.planStartYear||year);
  return PlannerSuggest.pending(plan,start,Math.max(2,year+2-start)).filter(e=>e.year>=year&&e.year<=year+2||e.perYear&&e.item.from<year&&e.item.to>=year).map(e=>e.year<year?{...e,year,title:e.title+' · ongoing'}:e);
}

function experienceChartFormatting(){
  if(typeof Chart!=='undefined'&&Chart.defaults)Chart.defaults.color='#64705d';
  for(const chart of Object.values(charts)){
    if(!chart?.options)continue;
    for(const axis of Object.values(chart.options.scales||{})){
      if(axis.ticks)axis.ticks.color='#65705f';
      if(axis.grid)axis.grid.color='rgba(38,65,40,.09)';
      if(axis.title)axis.title.color='#53634c';
    }
    if(chart.options.plugins?.legend?.labels)chart.options.plugins.legend.labels.color='#53634c';
    chart.update?.('none');
  }
}

let locationComparisonCache={signature:'',result:null};
function locationSet(mode){
 P.locationConfig={...(P.locationConfig||{}),mode,moveYear:P.locationConfig?.moveYear??P.homePurchaseYear??2031};
 rebuildScenarioResults();buildControls();render();savePlannerState();
}
function locationEdit(key,value){
 const c={...(P.locationConfig||{}),mode:P.locationConfig?.mode||'brooklyn'};
 if(key==='municipality'){c.municipality=value;delete c.propertyTaxRate;}
 else if(key.startsWith('factor:'))c.factors={...(c.factors||{}),[key.slice(7)]:Math.max(.1,Math.min(2,Number(value)/100))};
 else if(['tuitionFactor','childcareFactor','normNySource','nancyNySource','practiceNySource'].includes(key))c[key]=Math.max(0,Math.min(1,Number(value)/100));
 else if(key==='propertyTaxRate')c[key]=Math.max(0,Math.min(.1,Number(value)/100));
 else if(key==='moveYear')c[key]=Math.max(P.planStartYear||2026,Math.min(P.planEndYear||2070,Math.round(Number(value)||P.planStartYear||2026)));
 else c[key]=Math.max(0,Number(value)||0);
 P.locationConfig=c;rebuildScenarioResults();buildControls();render();savePlannerState();
}
function experienceLocation(){
 if(!_planLoaded)return;
 const previous=document.getElementById('locationBar'),signature=JSON.stringify(P);
 if(previous&&locationComparisonCache.signature===signature)return;
 const wasOpen=previous?.querySelector('details')?.open??true;
 const c=P.locationConfig||{},deal=c.mode==='deal',year=c.moveYear??P.homePurchaseYear??2031;
 const el=document.createElement('section');el.id='locationBar';el.className='ex-location-bar';
 const number=(label,key,value,suffix='',step=1)=>`<label>${label}<span><input type="number" aria-label="${label}" value="${Number(Number(value).toFixed(4))}" step="${step}" min="0" onchange="locationEdit('${key}',this.value)">${suffix}</span></label>`;
 const factor=(label,key)=>number(label,'factor:'+key,Math.round((c.factors?.[key]??DEAL_SPENDING_FACTORS[key])*100),'%');
 if(locationComparisonCache.signature!==signature){
   const bk=run({...P,locationConfig:{...c,mode:'brooklyn'}}),nj=run({...P,locationConfig:{...c,mode:'deal',moveYear:year}});
   const peak=bk.R.filter(r=>r.yr>=year).reduce((a,b)=>b.tuFull>a.tuFull?b:a,bk.R.at(-1));
   const other=nj.R.find(r=>r.yr===peak.yr);
   locationComparisonCache={signature,result:{year:peak.yr,spending:peak.totEFull-other.totEFull,taxes:peak.tax-other.tax,wealth:nj.R.at(-1).netWorth-bk.R.at(-1).netWorth,end:nj.R.at(-1).yr}};
 }
 const impact=locationComparisonCache.result;
 const town=towns[c.municipality]||'Deal',name=experienceTown(c);
 const panel=officeDialog('officeLocation','Long-term home');
 const scroll=panel.scrollTop,focused=document.activeElement?.getAttribute('aria-label');
 const fmtDelta=v=>(v>0?'+':v<0?'−':'')+experienceMoney(Math.abs(v));
 let btn=document.getElementById('officeTown');
 if(!btn){
  btn=document.createElement('button');btn.id='officeTown';btn.className='ui-btn';
  btn.onclick=()=>panel.showModal();
  document.getElementById('caseControl').after(btn);
 }
 btn.textContent=name+' ▾';btn.setAttribute('aria-label','Long-term location · '+name);
 el.innerHTML=`<div class="ex-location-top"><div class="ex-segments" aria-label="Long-term location"><button aria-pressed="${!deal}" onclick="locationSet('brooklyn')">Brooklyn</button><button aria-pressed="${deal}" onclick="locationSet('deal')">${town}, NJ</button></div></div>
 <p>${deal?'NJ costs start in '+year+'.':'Brooklyn costs are active.'} Changes update this plan immediately.</p>
 <details class="ex-location-settings" ${wasOpen?'open':''}><summary>Compare costs & adjust assumptions</summary>
 <p>${town} minus Brooklyn · Same income case and housing inputs. January 1 move in ${year}.</p>
 <div class="ex-location-impact"><span>${impact.year} spending<strong>${fmtDelta(-impact.spending)}</strong></span><span>${impact.year} taxes<strong>${fmtDelta(-impact.taxes)}</strong></span><span>${impact.end} total net worth<strong>${fmtDelta(impact.wealth)}</strong></span></div>
 <div class="ex-location-grid">${number('NJ move year','moveYear',year)}<label>Municipality<select aria-label="NJ municipality" onchange="locationEdit('municipality',this.value)">${[['deal','Deal borough'],['longBranch','Long Branch'],['westLongBranch','West Long Branch'],['ocean','Ocean Township']].map(([v,l])=>`<option value="${v}" ${(c.municipality||'deal')===v?'selected':''}>${l}</option>`).join('')}</select></label>${number('NJ property tax estimate','propertyTaxRate',(c.propertyTaxRate??NJ_PROPERTY_RATES[c.municipality||'deal'])*100,'%',.001)}${number('Tuition vs Brooklyn','tuitionFactor',(c.tuitionFactor??.5)*100,'%')}${number('Kid 1 childcare vs Brooklyn','childcareFactor',(c.childcareFactor??.9)*100,'%')}${factor('Groceries vs Brooklyn','groceries')}${factor('Dining vs Brooklyn','dining')}${factor('Shopping vs Brooklyn','shopping')}${factor('Clothing vs Brooklyn','clothing')}${factor('Vacations vs Brooklyn','vacations')}${factor('Auto expenses vs Brooklyn','auto')}${factor('Insurance vs Brooklyn','insurance')}${factor('Misc / household vs Brooklyn','misc')}${factor('Entertainment vs Brooklyn','entertainment')}${factor('Giving vs Brooklyn','charity')}${factor('Healthcare vs Brooklyn','medical')}${factor('Transit vs Brooklyn','transit')}${factor('Utilities vs Brooklyn','utilities')}${number('Extra car costs / month','autoMonthly',c.autoMonthly??600)}${number('Extra auto insurance / month','insuranceMonthly',c.insuranceMonthly??100)}${number('Extra commuting / month','commuteMonthly',c.commuteMonthly??200)}${number('Norm NY-source pay','normNySource',(c.normNySource??1)*100,'%')}${number('Nancy W-2 NY-source pay','nancyNySource',(c.nancyNySource??1)*100,'%')}${number('Nancy practice NY-source income','practiceNySource',(c.practiceNySource??0)*100,'%')}</div>
 <p>The tuition percentage is your planning assumption, not a verified Hillel fee schedule. Discounts are modeling judgments, not measured local household averages. The editable percentages above are relative to Brooklyn. Car / auto insurance / commuting allowances are additional, grow with inflation, and apply to modeled lines; an explicit budget rule replaces that line’s allowance. Housing, tuition, childcare and taxes are modeled separately. These are editable planning estimates, not measured local price indices. Amount edits in NJ are converted back to the shared Brooklyn baseline.</p><p>NJ tax uses the joint schedule, personal/dependent exemptions, 401(k) exclusion and property-tax deduction. NY-source compensation retains NY tax with a proportionally allocated, limited NJ credit (a planning approximation); no NYC resident tax after moving. NJ pretax benefits are treated as taxable. Capital-gain sales keep the planner’s simplified 20% federal + 3.8% NIIT convention plus NJ marginal tax. No mid-year residency, NJ payroll levies, school fees/busing, shore flood insurance or parcel-specific assessment is inferred.</p>
 <p>Sources: <a href="https://www.nj.gov/treasury/taxation/pdf/current/njtaxratesch.pdf" target="_blank" rel="noopener">NJ income-tax schedule</a> · <a href="https://www.tax.ny.gov/pit/file/nonresident-faqs.htm" target="_blank" rel="noopener">NY sourcing rules</a> · <a href="https://www.nj.gov/treasury/taxation/njit14.shtml" target="_blank" rel="noopener">NJ credit</a> · <a href="https://www.nj.gov/treasury/taxation/pdf/lpt/gtr/2025taxrates.pdf" target="_blank" rel="noopener">2025 property-tax comparison</a>. Effective rates are planning proxies; enter a real property’s tax bill before making a purchase decision. NJ’s transfer fee is seller-paid under current law, so the buyer model excludes it and NYC mortgage recording tax.</p></details>`;
 if(previous)previous.replaceWith(el);else panel.append(el);
 if(panel.open){
  [...el.querySelectorAll('[aria-label]')].find(n=>n.getAttribute('aria-label')===focused)?.focus({preventScroll:true});
  panel.scrollTop=scroll;
 }
}

if(_planLoaded)render();

// Cash-flow Sankey: actuals are posted ledger totals; budgets are annual model rows.
function flowBudgetSwitch(year){
 return '<div class="ex-segments" aria-label="Budget chart">'+[['flow','Money flow'],['size','By size'],['over',year>PlannerTime.year()?'Needs review':'Over budget']].map(([k,l])=>'<button aria-pressed="'+(budgetRankMode===k)+'" onclick="budgetRankMode=\''+k+'\';render()">'+l+'</button>').join('')+'</div>';
}
function flowActual(months,rows){
 const income=months.reduce((n,m)=>n+(m.income||0),0),spend=months.reduce((n,m)=>n+(m.expense||0),0);
 const out=rows.map(r=>[r.name,r.net]),uncat=spend-out.reduce((n,r)=>n+r[1],0);if(Math.abs(uncat)>.005)out.push(['Uncategorized',uncat]);
 const inputs=[['Recorded income',Math.max(0,income)],['Net category refunds',-out.filter(x=>x[1]<0).reduce((n,x)=>n+x[1],0)],['Spending beyond income',Math.max(0,spend-income)]];
 return {inputs,groups:[['Spending',out],['Remaining',[['Income left after spending',Math.max(0,income-spend)]]],['Income reversals',[['Reversed income',Math.max(0,-income)]]]],note:'Posted Monarch transactions. Transfers and card payments excluded. Remaining income is not verified savings.'};
}
function flowBudget(r,a){
 const labels={housing:'Housing',upkeep:'Home upkeep',tuition:'Tuition',childcare:'Childcare',oneoff:'Events & adjustments',groceries:'Groceries',medical:'Medical',shopping:'Shopping',clothing:'Clothing',dining:'Dining',vacations:'Vacations',auto:'Auto',insurance:'Insurance',misc:'Miscellaneous',entertainment:'Entertainment',charity:'Charity',transit:'Transit',utilities:'Utilities & phone'};
 const spend=Object.entries({...r.livFullParts,housing:r.hFull,upkeep:r.upkeepFull,tuition:r.tuFull,childcare:r.ccFull,oneoff:r.eAdj}).map(([k,v])=>[labels[k]||k,Number(v)||0]);
 const cash=r.normCash||0,stock=r.normStock||0,other=r.otherInc||0,nancy=r.gross-cash-stock,net=r.netTC,flow=net-r.totEFull;
 const inputs=[['Norm · cash pay',cash],['Norm · vested stock',stock],['Nancy · gross earnings',nancy],['Other modeled income',other],['Budget credits',-spend.filter(x=>x[1]<0).reduce((n,x)=>n+x[1],0)],['Funding gap',Math.max(0,-flow)]];
 const excess=Math.max(0,flow),save=Math.min(excess,Math.max(0,a?.saving?.total||0)),held=Math.min(excess-save,Math.max(0,a?.investing?.stripe||0)),ded=r.gross+other-net-r.tax,overhead=Math.max(0,Math.min(ded,r.bizOverhead||0));
 return {inputs,groups:[['Deductions',[['Taxes on income',r.tax],['Payroll deductions',ded-overhead],['Practice overhead',overhead]]],['Spending',spend],['Saving & investing',[['Reserve savings',save],['Stripe shares kept',held],['Portfolio allocation',excess-save-held]]]],note:'Operating budget, including vested stock. Home closing costs and investment sales are separate.'};
}
let flowChartSerial=0;
function flowPicture(data,divisor){
 const prefix="sk"+(++flowChartSerial)+"-";
 const esc=experienceEscape,fmt=v=>experienceMoney(v/divisor),exact=v=>UI.money(v/divisor,{exact:true});
 const colors=['#64776b','#ac8056','#597951'],src='#397566',pool='#275542';
 const pos=a=>a.filter(x=>Number.isFinite(x[1])&&x[1]>.000001);
 const ins=pos(data.inputs),groups=data.groups.map(([name,lines],i)=>({name,lines:pos(lines).sort((a,b)=>b[1]-a[1]),color:name==='Spending'?'#a87d53':name==='Remaining'?'#63835a':colors[i%3]})).filter(g=>g.lines.length);
 const total=ins.reduce((n,x)=>n+x[1],0);if(!total)return '<p class="ex-chart-empty">No recorded flow for this period.</p>';
 const cols=[[],[],[],[]],edges=[];
 const node=(col,name,v,color)=>{const o={id:cols[col].length+'c'+col,name,v,color,col};cols[col].push(o);return o;};
 const mid=node(1,'Total resources',total,pool),edge=(a,b,v)=>edges.push({a,b,v});
 ins.forEach(([l,v])=>edge(node(0,l,v,src),mid,v));
 groups.forEach(g=>{const sum=g.lines.reduce((n,x)=>n+x[1],0),parent=node(2,g.name,sum,g.color);edge(mid,parent,sum);
 const keep=g.name==='Spending'?5:3,top=g.lines.slice(0,keep),rest=g.lines.slice(keep);
 if(rest.length)top.push(['Other '+g.name.toLowerCase(),rest.reduce((n,x)=>n+x[1],0)]);
 top.forEach(([l,v])=>edge(parent,node(3,l,v,g.color),v));});
 // The same monetary scale drives every ribbon. Extra label space never fattens a tiny flow.
 const scale=172/total,H=Math.max(...cols.map(col=>col.reduce((n,o)=>n+Math.max(36,o.v*scale+9),0)))+20;
 const X=[8,234,449,669],W=868;
 cols.forEach(col=>{const space=col.reduce((n,o)=>n+Math.max(36,o.v*scale+9),0);let y=(H-space)/2;col.forEach(o=>{const h=Math.max(36,o.v*scale+9);Object.assign(o,{x:X[o.col],h:o.v*scale,y:y+(h-o.v*scale)/2,inPos:0,outPos:0});y+=h;});});
 const defs='<defs>'+edges.map(({a,b},i)=>'<linearGradient id="'+prefix+i+'"><stop stop-color="'+a.color+'"/><stop offset="100%" stop-color="'+b.color+'"/></linearGradient>').join('')+'</defs>';
 const paths=edges.map(({a,b,v},i)=>{const x=a.x+7,z=b.x,m=(x+z)/2,t=a.y+a.outPos,u=b.y+b.inPos,h=v*scale;a.outPos+=h;b.inPos+=h;return '<path data-from="'+a.id+'" data-to="'+b.id+'" fill="url(#'+prefix+i+')" d="M'+x+' '+t+' C'+m+' '+t+' '+m+' '+u+' '+z+' '+u+' v'+h+' C'+m+' '+(u+h)+' '+m+' '+(t+h)+' '+x+' '+(t+h)+' Z"><title>'+esc(a.name+' → '+b.name+' · '+exact(v))+'</title></path>';}).join('');
 const nodes=cols.flat().map(o=>{const label=o.name.length>23?o.name.slice(0,22)+'…':o.name,y=o.y+o.h/2,desc=o.name+' · '+exact(o.v)+' · '+(o.v/total*100).toFixed(1)+'% of resources';return '<g data-node="'+o.id+'" role="button" tabindex="0" aria-pressed="false" aria-label="'+esc(desc)+'" onclick="flowSelect(this)" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();flowSelect(this)}"><title>'+esc(desc)+'</title><rect x="'+o.x+'" y="'+o.y+'" width="7" height="'+Math.max(.8,o.h)+'" rx="3" fill="'+o.color+'"/><rect x="'+o.x+'" y="'+(y-16)+'" width="190" height="33" fill="transparent"/><text x="'+(o.x+12)+'" y="'+(y-2)+'">'+esc(label)+'</text><text class="sk-value" x="'+(o.x+12)+'" y="'+(y+13)+'">'+fmt(o.v)+'</text></g>';}).join('');
 const list=a=>a.map(([l,v])=>'<div><span>'+esc(l)+'</span><strong>'+exact(v)+'</strong></div>').join('');
 return '<div class="sk-flow"><div class="sk-scroll" tabindex="0" role="region" aria-label="Money flow diagram, scroll horizontally on small screens"><svg viewBox="0 0 '+W+' '+H+'" role="group" aria-label="Income sources flowing to uses. Select a label to trace it.">'+defs+paths+nodes+'</svg></div><p class="sk-hint" aria-live="polite">Select a label to trace its flow.</p><details><summary>Amounts & categories</summary><h4>Sources</h4>'+list(ins)+groups.map(g=>'<h4>'+esc(g.name)+'</h4>'+list(g.lines)).join('')+'<p>'+esc(data.note)+'</p></details></div>';
}
function flowSelect(el){
 const wrap=el.closest('.sk-flow'),paths=[...wrap.querySelectorAll('path')],nodes=[...wrap.querySelectorAll('[data-node]')],id=el.dataset.node,on=el.getAttribute('aria-pressed')!=='true',seen=new Set([id]),active=new Set();
 for(const [from,to] of [['from','to'],['to','from']]){const walk=k=>paths.filter(p=>p.dataset[from]===k).forEach(p=>{active.add(p);seen.add(p.dataset[to]);walk(p.dataset[to]);});walk(id);}
 paths.forEach(p=>p.classList.toggle('sk-dim',on&&!active.has(p)));nodes.forEach(n=>{n.classList.toggle('sk-dim',on&&!seen.has(n.dataset.node));n.setAttribute('aria-pressed',String(on&&n===el));});
 wrap.querySelector('.sk-hint').textContent=on?el.getAttribute('aria-label')+' · select again to reset.':'Select a label to trace its flow.';
}
