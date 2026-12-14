'use strict';
// Presentation and temporary projections share the live plan's annual engine.
const Astra=(()=>{
 const money=(v,exact=false)=>UI.money(v,{exact});
 const signed=v=>UI.money(v,{signed:true});
 const esc=UI.escapeHtml;
 // Two mature pines and a sapling sheltered by the open C.
 const crest=`<path d="M54 4v17h-2C49 10 42 6 33 6 20 6 12 17 12 32s8 26 21 26c10 0 17-5 21-14l2 1c-3 10-12 16-24 16C15 61 3 50 3 32 3 15 16 3 33 3c8 0 12 3 16 3 2 0 3-1 3-2Z"/>
  <path d="M24 14 18 28l3-1-5 10 4-1-5 8h7.5v5h3v-5H28l3-7-5-10 4 1Z"/>
  <path d="M49 19 43 31l3-1-5 9 4-1-2 5h4.5v5h3v-5H58l-5-6 4 1-5-8 3 1Z"/>
  <path d="M36.5 29 32 40l2-1-4 8h5v4h3v-4h5l-4-8 2 1Z"/>`;
 const mark=`<svg viewBox="0 0 62 64" class="as-mark" aria-hidden="true" fill="currentColor">${crest}</svg>`;
 const paths={
  cockpit:'M3 12C3 7 7 3 12 3s9 4 9 9-4 9-9 9-9-4-9-9ZM2 16Q4 10 12 11T22 8M15 7h.1',
  today:'M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2Z M3 10h18M7 15h4',
  projection:'M3 18l6-7 4 3 8-10m-6 0h6v6M3 21h18',
  home:'M6 21v-8c0-4 3-7 7-7h7m-4-4 4 4-4 4M6 14c0 2 3 3 6 3h8m-4-4 4 4-4 4',
  advisor:'M10 3C9 10 8 11 2 12c6 1 7 2 8 9 1-7 2-8 8-9-6-1-7-2-8-9ZM19 2v6m-3-3h6',
  play:'M7 4v16l13-8z',pause:'M8 5v14M16 5v14',refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  expand:'M6 18 18 6M7 6h11v11',tune:'M3 7h6m4 0h8M3 17h11m4 0h3M9 4v6m8 4v6',
  rewind:'M4 12a8 8 0 1 1 2 5M4 6v6h6',split:'M3 18h4c5 0 5-12 10-12h4M3 18h18m-3-3 3 3-3 3M18 3l3 3-3 3',
  star:'M12 2v20M2 12h20M5 5l14 14M5 19 19 5'
 };
 const icon=k=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let cleanup=[],year=null,target=5e6,metric='nw',draft=null,identity='';
 function navigation(){
  const rail=document.querySelector('.tabs');
  const logo=rail.querySelector('.ex-rail-label');
  logo.innerHTML=mark+'<span>Cohen</span>';logo.classList.add('as-logo');
  if(!document.querySelector('link[rel="icon"]')){
   const favicon=document.createElement('link');
   favicon.rel='icon';
   favicon.href='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -4 72 72" fill="#dbbd83"><rect x="-5" y="-4" width="72" height="72" rx="15" fill="#103b31"/>${crest}</svg>`);
   document.head.append(favicon);
  }
  rail.querySelectorAll('[role=tab]').forEach(btn=>{const svg=btn.querySelector('svg');if(svg&&paths[btn.dataset.tab])svg.outerHTML=icon(btn.dataset.tab)});
  rail.querySelector('.ex-rail-secondary').textContent='Portfolio & tools';
  const h=document.querySelector('.brand h1');
  const titles={cockpit:'Overview',projection:'Future',today:['budget','spending'].includes(_todayView)?'Spending':'Accounts',home:'Decisions',inputs:'Assumptions',advisor:'Advisor',stripe:'Stripe equity'};
  h.textContent=titles[activeTab]||'Planner';
  h.setAttribute('aria-label','Cohen Family · '+h.textContent);
  const mobile=document.querySelector('.hdr-right');
  if(!mobile.querySelector('.as-mobile'))mobile.insertAdjacentHTML('afterbegin',`<button class="as-mobile" aria-label="Cohen Family · Jump to a view" onclick="openPalette()">${mark}</button>`);
 }
 // The only animated bars interpolate between two user-selected sets of values.
 function redistribute(band,from){
  if(reduced.matches||!from)return;
  Array.from(band.children).forEach((bar,i)=>{
   const to=Number(bar.style.flexGrow);
   if(from[i]!==to)bar.animate?.([{flexGrow:from[i]},{flexGrow:to}],{duration:360,easing:'ease-out'});
  });
 }
 function shares(values){
  const total=values.reduce((a,b)=>a+b,0);
  return total>0&&values.every(v=>Number.isFinite(v)&&v>=0)?values.map(v=>v/total):null;
 }
 let previousMix=null;
 function portfolio(stage,observed,now){
  const s=observed?_ovw.summary:null;
  const amounts=s?[s.accessible,s.stripeVested,s.byClass?.retirement?.total??0]:[now.liq,now.sEnd,now.k401];
  const weights=shares([amounts[0],amounts[1],cockpitExRet?0:amounts[2]]);
  if(!weights||(observed&&(s.complete!==true||_ovw.partial===true))){previousMix=null;return}
  const names=['Cash + taxable','Vested Stripe','Retirement'];
  const panel=document.createElement('div');
  panel.className='as-mix';
  const pct=v=>(v*100).toFixed(1).replace(/\.0$/,'')+'%';
  panel.innerHTML=`<div class="as-kicker">${observed?'':'Projected '}portfolio mix</div>
   <div class="as-band" aria-hidden="true">${weights.map(v=>`<i style="flex:${v}"></i>`).join('')}</div>
   <div class="as-band-key">${names.map((label,i)=>i===2&&cockpitExRet?'':`<span>${label}<b>${pct(weights[i])}</b></span>`).join('')}</div>`;
  stage.append(panel);
  if(previousMix&&previousMix.excluded!==cockpitExRet&&previousMix.observed===observed&&previousMix.demo===_demoMode)
   redistribute(panel.querySelector('.as-band'),previousMix.weights);
  previousMix={excluded:cockpitExRet,observed,weights,demo:_demoMode};
 }
 function position(root,rows){
  const reg=root.querySelector('[data-tense=now]'),pos=reg.querySelector('.cp-position'),wealth=pos.querySelector('.cp-wealth');
  const refresh=root.querySelector('.cp-heading button');
  refresh.addEventListener('click',()=>{if(!_demoMode&&!_spendLoading)loadSpending()});
  refresh.innerHTML=icon('refresh');refresh.title='Refresh balances and spending';refresh.setAttribute('aria-label',refresh.title);
  const source=reg.querySelector('.cp-source');
  source.append(refresh);
  const now=rows.find(r=>r.yr===PlannerTime.year())||rows[0];
  const hero=wealth.querySelector('#cp-hero');
  const value=hero.dataset.source==='observed'?_ovw.summary.netWorth-(cockpitExRet?Number(_ovw.summary.byClass?.retirement?.total)||0:0):deflate(cpNw(now),now.yr);
  if(Number.isFinite(value))hero.textContent=money(value,true);
  const stage=document.createElement('div');stage.className='as-sky';
  const metrics=pos.querySelector('.cp-metrics'),cash=metrics.children[1],stripe=metrics.children[2];
  const retirement=Array.from(reg.querySelectorAll('.so-position-detail .cp-metric')).find(el=>el.querySelector('span')?.textContent==='Retirement');
  if(retirement){
   metrics.append(retirement);
   const extra=reg.querySelector('.so-position-detail');
   if(!extra.children.length)extra.closest('details')?.remove();
  }
  if(cash&&stripe){
   metrics.prepend(cash,stripe);
   const observed=hero.dataset.source==='observed';
   const combined=observed?Number(_ovw.summary.accessible)+Number(_ovw.summary.stripeVested||0):deflate(now.liquidAssets,now.yr);
   cash.querySelector('span').textContent='Liquid assets';
   cash.querySelector('strong').textContent=money(combined);
   cash.title='Cash + taxable investments + vested Stripe, before sale taxes';
   stripe.querySelector('span').textContent='Of which Stripe';
   const cashOnly=observed?_ovw.summary.accessible:deflate(now.liq,now.yr);
   cash.insertAdjacentHTML('beforeend',`<em>${money(cashOnly)} cash + taxable</em>`);
  }
  const ordered=[cash,stripe,retirement,Array.from(metrics.children).find(el=>el.querySelector('span')?.textContent==='Monthly cash margin')].filter(Boolean);
  ordered.forEach((el,i)=>{
   metrics.append(el);el.querySelector('strong').insertAdjacentHTML('afterend',icon('expand'));
   el.classList.add('as-stat');
   const detail=el.querySelector('small');
   if(detail&&!el.title)el.title=detail.textContent;
  });
  if(retirement)retirement.querySelector('span').textContent=cockpitExRet?'Retirement · excluded':'Retirement';
  const margin=ordered.at(-1);
  if(margin?.querySelector('small'))margin.querySelector('span').textContent=now.yr+' cash margin / mo';
  wealth.querySelector('.cp-eyebrow').textContent=hero.dataset.source==='observed'?'Net worth':'Projected net worth · Dec '+now.yr;
  stage.append(wealth);pos.prepend(stage);wealth.append(source);portfolio(stage,hero.dataset.source==='observed',now);
 }
 function trial(p,preview){
  const q={...p,investReturn:preview.rate};
  if(preview.spend){
   q.headroomFrom=preview.start;q.headroomShift=preview.spend*12;
  }
  if(preview.buy)q.homePrice=preview.price;
  return q;
 }
 function chart(root,R){
  const first=R[0].yr,last=R.at(-1).yr;
  const key=JSON.stringify([activeScenarioIdx,P]);
  const buy=P.housingMode!=='rent'&&P.homePurchaseYear>=first&&P.homePurchaseYear<=last;
  const defaults=()=>({rate:P.investReturn,spend:0,price:P.homePrice,buy,start:Math.min(Math.max(first+1,PlannerTime.year()+1),last)});
  if(key!==identity){draft=defaults();identity=key}
  year=Math.max(first,Math.min(year??first+10,last));
  const pane=document.createElement('section');pane.className='as-lab';
  const names={nw:'Net worth',cash:'Cash flow',liq:'Liquid assets'};
  const slider=(id,label,min,max,step,val)=>`<label class="as-control"><span>${label}</span><output id="as-${id}"></output><input aria-label="${label}" type="range" name="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  pane.innerHTML=`<div class="as-track">
   <div class="as-top"><h2>Trajectory</h2><div class="as-tabs">${Object.entries(names).map(([id,s])=>`<button data-series="${id}">${s}</button>`).join('')}</div></div>
   <div class="as-read"><div><span id="as-plan"></span><b id="as-val"></b></div><div id="as-alt"><span>Preview</span><b></b></div><button id="as-inspect" title="Explore selected year"></button></div>
   <div class="as-chart"><svg role="img" aria-label="Financial projections"></svg><input aria-label="Projection year" type="range" min="${first}" max="${last}" value="${year}"></div>
   <div class="as-foot"><button id="as-play" aria-label="Play through years">${icon('play')}</button><span id="as-caption"></span><button id="as-dollars"></button></div>
   <div class="as-context"></div>
   <div class="as-dates" aria-label="Jump to a milestone"></div>
  </div>
  <div class="as-sim">
   <div class="as-top"><h2>${icon('split')}Parallel plan</h2><button id="as-reset">Reset</button></div>
   <p>Slide to compare · Preview only</p>
   ${slider('rate','Portfolio return',Math.min(0,P.investReturn*100),Math.max(15,P.investReturn*100),.25,draft.rate*100)}
   ${slider('spend','Spending / mo',-5000,5000,250,draft.spend)}
   ${buy?slider('price','Home price',Math.min(P.homePrice,500000),Math.max(5000000,P.homePrice),25000,draft.price):''}
   <div class="as-target"><label>Reach <select aria-label="Net worth target">${[1,2,3,5,7.5,10,15,20,25,30,50].map(m=>`<option value="${m*1e6}" ${m*1e6===target?'selected':''}>$${m}M</option>`).join('')}</select></label><b id="as-hit"></b><small id="as-trade"></small></div>
   <details><summary>How this preview works</summary><p id="as-method"></p></details>
  </div>`;
  root.querySelector('[data-tense=now]').after(pane);
  const el=s=>pane.querySelector(s),all=s=>pane.querySelectorAll(s);
  const plot=el('.as-chart svg'),scrub=el('.as-chart input');
  let B=R,playing=0,dirty=false,frame=0,guide;
  const value=r=>deflate(metric==='nw'?cpNw(r):metric==='cash'?r.incFull-r.totEFull:r.liquidAssets,r.yr);
  const period=()=>inflationView?(P.planStartYear+' dollars'):'Nominal $';
  function draw(){
   const w=plot.clientWidth,h=plot.clientHeight;
   if(w<40||h<40)return;
   const base=R.map(value),alt=B.map(value);
   const min=Math.min(0,...base,...alt),max=Math.max(0,...base,...alt);
   const step0=(max-min||1)/3,mag=10**Math.floor(Math.log10(step0)),step=([1,1.5,2,2.5,3,4,5,6,8,10].find(a=>a*mag>=step0)||10)*mag;
   const hi=Math.ceil(max/step)*step,lo=Math.floor(min/step)*step;
   const x=i=>i/(R.length-1||1)*(w-60)+48,y=v=>12+(hi-v)/(hi-lo||1)*(h-42);
   const line=data=>data.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
   const main=line(base),shade=main+' L'+x(R.length-1)+' '+y(0)+' L48 '+y(0)+' Z';
   let grid='';
   for(let v=lo;v<=hi+step*.01;v+=step){
    grid+=`<text x="0" y="${y(v)+4}">${money(Math.round(v))}</text><path stroke="${v===0?'#819e91':'#d0ddd5'}" stroke-dasharray="${v===0?'':'3 5'}" d="M48 ${y(v)} H${w-12}"/>`;
   }
   const ticks=Math.min(R.length-1,w<410?3:6);
   for(let i=0;i<=ticks;i++){
    const j=Math.round((R.length-1)*i/(ticks||1));
    grid+=`<text text-anchor="${i===ticks?'end':'middle'}" x="${x(j)}" y="${h-6}">${R[j].yr}</text>`;
   }
   const path=(d,color,dashed)=>`<path d="${d}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dashed?'6 5':'none'}" fill="none"/>`;
   plot.setAttribute('viewBox',`0 0 ${w} ${h}`);
   plot.innerHTML=`<defs><linearGradient id="asArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#508870" stop-opacity=".32"/><stop offset="1" stop-color="#b3d2ba" stop-opacity=".015"/></linearGradient></defs>${grid}<path d="${shade}" fill="url(#asArea)"/>${path(main,'#146453',false)}${dirty?path(line(alt),'#a3671d',true):''}<g class="as-pointer"></g>`;
   const point=c=>`<g><circle r="10" fill="${c}" opacity=".14"/><circle r="4.5" fill="${c}" stroke="#fffefa" stroke-width="1.5"/></g>`;
   const pointer=el('.as-pointer');
   pointer.innerHTML=`<line y1="6" y2="${h-27}" stroke="#547465" stroke-dasharray="3 4"/>${point('#146453')}${dirty?point('#a3671d'):''}`;
   guide=(follow)=>{
    const i=year-first;
    // One adjacent step follows a real straight segment of the plotted series.
    const move=(node,cy)=>{
     const next=`translate(${x(i)}px,${cy}px)`,prior=node.style.transform;
     if(!follow)node.getAnimations?.().forEach(a=>a.cancel());
     node.style.transform=next;
     if(follow&&prior&&!reduced.matches)node.animate?.([{transform:prior},{transform:next}],{duration:320,easing:'ease-out'});
    };
    move(pointer.children[0],0);move(pointer.children[1],y(base[i]));
    if(dirty)move(pointer.children[2],y(alt[i]));
   };
   read();
  }
  function read(follow=false){
   const row=R[year-first],preview=B[year-first],v=value(row),d=value(preview)-v;
   el('#as-plan').textContent=year+' · Plan';
   el('#as-val').textContent=money(v);
   el('#as-val').title=money(v,true);
   el('#as-alt').hidden=!dirty;
   el('#as-alt b').textContent=money(value(preview));
   el('.as-sim>p').textContent=dirty?year+' '+names[metric].toLowerCase()+' · '+signed(d)+' vs plan':'Slide to compare · Preview only';
   el('#as-alt b').title=money(value(preview),true);
   el('#as-inspect').innerHTML=year+' '+icon('expand');
   el('#as-caption').textContent=(dirty?signed(d)+' · ':'')+(metric==='nw'?cockpitExRet?'Excl. retirement':'Incl. retirement':metric==='cash'?'Annual cash pay less spending':'Cash + taxable + vested Stripe');
   el('#as-dollars').textContent=period();
   scrub.value=year;scrub.setAttribute('aria-valuetext',year+' '+names[metric]+' '+money(v,true)+(dirty?', preview '+money(value(preview),true):''));
   all('[data-year]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.year==year));
   const prior=R[year-first-1];
   const context=el('.as-context');
   const milestones=events.filter(e=>e.yr===year).map(e=>e.label);
   const change=prior?(dirty?'Plan  ':'')+signed(v-value(prior))+' vs '+prior.yr:'First plan year';
   context.innerHTML=`<b>${esc(milestones.join(' · ')||names[metric])}</b><span>${change}</span>`;
   context.classList.toggle('is-milestone',milestones.length>0);
   guide?.(follow);
  }
  function select(y,follow=false){year=y;read(follow)}
  function stop(){clearTimeout(playing);playing=0;el('#as-play').innerHTML=icon('play');el('#as-play').setAttribute('aria-label','Play through years')}
  el('#as-play').onclick=()=>{
   if(playing){stop();return}
   if(year===last)select(first);
   el('#as-play').innerHTML=icon('pause');el('#as-play').setAttribute('aria-label','Pause');
   function step(){
    if(!pane.isConnected||document.hidden||year>=last){stop();return}
    select(year+1,true);
    if(year>=last){stop();return}
    playing=setTimeout(step,events.some(e=>e.yr===year)?2200:850);
   }
   playing=setTimeout(step,450);
  };
  scrub.oninput=()=>{stop();select(+scrub.value)};
  el('#as-inspect').onclick=()=>lifeOpenYear(year);
  el('#as-dollars').onclick=()=>toggleInflation();
  all('[data-series]').forEach(b=>b.onclick=()=>{metric=b.dataset.series;update(false)});
  const events=PlannerDecisions.milestones(P,R);
  const lowest=R.reduce((a,b)=>a.liquidAssets<=b.liquidAssets?a:b);
  events.push({yr:lowest.yr,label:'Lowest liquid assets',kind:'low'});
  el('.as-dates').innerHTML=events.filter(e=>['low','home'].includes(e.kind)||e.label.startsWith('Peak')||e.label.startsWith('Baby')).sort((a,b)=>a.yr-b.yr).map(e=>`<button data-year="${e.yr}">${esc(e.label.replace('Move into your home','Home purchase').replace(' arrives',''))} <b>${e.yr}</b></button>`).join('');
  all('[data-year]').forEach(b=>b.onclick=()=>{stop();select(+b.dataset.year)});
  const hit=rows=>rows.find(r=>deflate(cpNw(r),r.yr)>=target)?.yr;
  function outcome(){
   const a=hit(R),b=hit(B),same=a===b;
   el('#as-hit').textContent=dirty&&!same?(a||'—')+' → '+(b||'—'):a||'Beyond '+last;
   const gap=B.find(r=>r.liq<0);
   el('#as-trade').textContent=gap?'Funding gap in '+gap.yr+' · review liquidity':dirty?(same?(a?'Same year':'Neither path reaches target'):(a&&b?Math.abs(a-b)+' yr'+(Math.abs(a-b)===1?'':'s')+(b<a?' earlier':' later'):b?'Reached in preview only':'Beyond preview horizon')):'Net worth · '+(cockpitExRet?'excl.':'incl.')+' retirement';
   el('#as-trade').classList.toggle('as-issue',!!gap);
  }
  el('select').onchange=e=>{target=Number(e.target.value);outcome()};
  function update(simulate){
   dirty=draft.rate!==P.investReturn||draft.spend!==0||(buy&&draft.price!==P.homePrice);
   if(simulate)B=dirty?run(trial(P,draft)).R:R;
   for(const b of all('[data-series]'))b.setAttribute('aria-pressed',b.dataset.series===metric);
   for(const input of all('.as-control input')){
    const k=input.name,n=draft[k];
    input.value=k==='rate'?n*100:n;
    input.style.setProperty('--at',(input.value-input.min)/(input.max-input.min)*100+'%');
    el('#as-'+k).textContent=k==='rate'?Number((n*100).toFixed(3))+'%':k==='price'?money(n):signed(n);
   }
   el('#as-reset').disabled=!dirty;
   el('#as-method').textContent='Annual spending changes start in '+draft.start+' and grow with inflation. The portfolio return applies to diversified investments. Stripe '+(P.fiConfig?.enabled?'and portfolio returns follow the saved independence settings from exit.':'keeps its own assumptions.')+(buy?' Purchase year and down payment percentage stay fixed.':'')+' The target uses the first projected year-end, '+(cockpitExRet?'excluding':'including')+' retirement, in '+period()+'.';
   outcome();draw();
  }
  all('.as-control input').forEach(input=>input.oninput=()=>{
   stop();draft[input.name]=Number(input.value)/(input.name==='rate'?100:1);
   cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>update(true));
  });
  el('#as-reset').onclick=()=>{stop();draft=defaults();update(true)};
  const resize=new ResizeObserver(draw);resize.observe(plot);
  cleanup.push(()=>{clearTimeout(playing);cancelAnimationFrame(frame);resize.disconnect()});
  update(true);
 }
 // October opens the next planning cycle. Dates and ledger windows use New York time.
 let annualChoice=null;
 function annualData(R,spend,p,choice,now=PlannerTime.year(),month=PlannerTime.month()){
  const choices=R.filter(r=>r.yr===now||r.yr===now+1);
  const row=choices.find(r=>r.yr===choice)||choices.find(r=>r.yr===now+(month>=9?1:0))||choices[0]||R[0];
  const current=R.find(r=>r.yr===now);
  const verified=new Set(spend?.coverage?.completeMonths||[]);
  const reported=(Array.isArray(spend?.months)?spend.months:[]).filter(m=>
   typeof m?.month==='string'&&m.month.startsWith(now+'-')&&Array.isArray(m.categories)&&m.categories.length&&
   m.categories.every(c=>typeof c?.name==='string'&&Number.isFinite(c.net)));
  const months=reported.filter(m=>verified.has(m.month)&&Number(m.month.slice(5))<=month)
   .sort((a,b)=>a.month.localeCompare(b.month));
  const openKey=now+'-'+String(month+1).padStart(2,'0');
  const open=reported.find(m=>m.month===openKey);
  // Display posted activity on its own. Never extrapolate an open month.
  const partial=!spend?.error&&open&&spend.coverage?.partial===openKey?
   open.categories.reduce((n,c)=>PlannerBudget.lineOfCategory(c.name,p.monarchLineMap)==='ignore'?n:n+c.net,0):null;
  const actual=PlannerBudget.actuals({...spend,months},now,p.monarchLineMap);
  const complete=!!current&&!!actual&&month>0&&actual.months===month&&months.every((m,i)=>Number(m.month.slice(5))===i+1)&&!spend?.status?.lastError;
  const room=complete&&current?(current.totEFull-actual.total)/(12-month):null;
  const reduction=complete&&room>=0?Math.max(0,actual.perMonth-room):null;
  return {choices,row,current,actual,complete,room,reduction,partial};
 }
 function yearAhead(section,R){
  const now=PlannerTime.year(),month=PlannerTime.month();
  const {choices,row:r,current,actual,complete,room,reduction,partial}=annualData(R,_spend,P,annualChoice,now,month);
  const yr=r.yr,upcoming=yr>now,plan=r.totEFull,margin=r.incFull-plan,prev=R.find(x=>x.yr===yr-1);
  const label=k=>esc(({housing:'Housing',tuition:'Tuition',childcare:'Childcare',oneoff:'One-time costs & adjustments'})[k]||LIV_LABEL[k]||k);
  const values=row=>({...row.livFullParts,housing:row.hFull,childcare:row.ccFull,tuition:row.tuFull,upkeep:row.upkeepFull||0,oneoff:row.eAdj||0});
  const before=prev?values(prev):{},lines=Object.entries(values(r)).map(([k,v])=>({k,v,d:v-(before[k]||0)}));
  const changes=lines.filter(x=>Math.abs(x.d)>=1).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d));
  const driver=changes[0],personal=PlannerDecisions.milestones(P,R).filter(m=>m.yr===yr).map(m=>esc(m.label));
  const cashClosing=P.housingMode!=='rent'&&yr===P.homePurchaseYear?cashToClose(P.homePrice,P).total:0;
  const amount=v=>money(Math.round(v),true);
  const monthly=v=>amount(v/12);
  const note=(title,body,action='')=>`<div class="as-note"><b>${title}</b><p>${body}</p>${action}</div>`;
  const budgetButton=`<button data-budget="${yr}">Open ${yr} budget ${icon('expand')}</button>`;
  const openMonth=partial==null?'':amount(partial)+' recorded in '+monthLabel(now+'-'+String(month+1).padStart(2,'0'))+' so far. ';
  let tracking='',over=[];
  if(actual&&current){
   over=experienceBudgetRanking(current,actual,'over').filter(x=>x.actual-x.planned>=50);
   const delta=actual.perMonth-current.totEFull/12;
   const remaining=12-month;
   const status=complete?(Math.abs(delta)<1?'On plan':amount(Math.abs(delta))+'/mo '+(delta>0?'over':'under')+' plan'):'Partial history';
   let next='Check import coverage before adjusting the budget.';
   if(complete){
    if(room<0)next='Already '+amount(-room*remaining)+' above the annual budget.';
    else if(reduction>=1)next='To finish on budget, cut the monthly average by <strong>'+amount(reduction)+'</strong> to '+amount(room)+'.';
    else next='No cut needed at this pace.';
   }
   tracking=note(`${now} pace · ${status}`,`${amount(actual.total)} spent · ${actual.months} verified ${actual.months===1?'month':'months'} through ${monthLabel(actual.through)}. ${next}`,
    `<button data-spend>Review spending ${icon('expand')}</button>`);
  }else tracking=note(now+' tracking',_spendLoading?'Reading Monarch…':month===0?openMonth+'The first comparison will appear after January closes.':openMonth+'No verified closed months available. Check your spending records.',`<button data-spend>Open spending ${icon('expand')}</button>`);
  const action=margin<0?`Cash pay leaves ${monthly(-margin)}/mo to fund from equity or savings.`:`After-tax cash pay leaves ${monthly(margin)}/mo before stock.`;
  const moves=upcoming&&prev?plan-prev.totEFull:0;
  const change=moves?'Plan for '+monthly(Math.abs(moves))+(moves>0?' more':' less')+' per month than in '+prev.yr+' on average.':'';
  const main=upcoming&&prev?note(`${yr} spending · ${signed(plan-prev.totEFull)} vs ${yr-1}`,`${driver?label(driver.k)+' '+signed(driver.d)+'/yr. ':''}${action}`,budgetButton):
   note(over.length&&complete?label(over[0].key)+' · '+amount(over[0].actual-over[0].planned)+'/mo over':'Cash plan',over.length&&complete?'Largest monthly overage versus the annual average budget. Review irregular purchases first.':action,budgetButton);
  const fmt=(l,v)=>`<div><span>${l}</span><strong>${v}</strong></div>`;
  const previous=Array.from(section.querySelectorAll('.as-band i'),i=>Number(i.style.flexGrow));
  const mix=shares([r.hFull+r.upkeepFull,r.tuFull+r.ccFull,plan-r.hFull-r.upkeepFull-r.tuFull-r.ccFull]);
  section.innerHTML=`<div class="as-top"><h2>Year ahead</h2><div class="as-tabs">${choices.map(x=>`<button data-annual="${x.yr}" aria-pressed="${yr===x.yr}">${x.yr}</button>`).join('')}</div></div>
   <div class="as-year-body"><div class="as-year-plan"><div class="as-kicker">${yr} plan ${personal.length?' · '+personal.join(' · '):'· Full year'}</div>
   <div class="as-annual-fig" data-negative="${r.flowFull<0}">${fmt('Net cash pay',money(r.incFull))}${fmt('Spending',money(plan))}${fmt('Net incl. stock',signed(r.flowFull))}</div>
   ${mix?`<div class="as-band" aria-hidden="true">${mix.map(v=>`<i style="flex:${v}"></i>`).join('')}</div>
   <div class="as-band-key">${['Home','Care + school','Other'].map((l,i)=>`<span>${l} ${money(mix[i]*plan)}</span>`).join('')}</div>`:''}</div>${upcoming?main+tracking:tracking+main}</div>
   ${cashClosing?`<p class="as-issue">Home closing · ${amount(cashClosing)} separate from spending.</p>`:''}
   <details><summary>${yr} breakdown & next steps</summary>
   <div class="as-break"><div>${fmt('Monthly spending plan',monthly(plan))}${fmt('Household gross income',amount(r.gross))}${r.bizOverhead?fmt('Business overhead',amount(r.bizOverhead)):''}${r.preTax?fmt('Pre-tax deductions',amount(r.preTax)):''}${fmt('Income & payroll taxes',amount(r.tax))}${fmt('After-tax income incl. equity',amount(r.netTC))}${fmt('Net stock income',amount(r.netTC-r.incFull))}${fmt('Cash after spending',amount(margin))}${fmt('Net incl. stock after spending',amount(r.flowFull))}${fmt('Year-end liquid assets incl. Stripe',amount(r.liquidAssets))}${fmt('Year-end net worth '+(cockpitExRet?'ex-retirement':'incl. retirement'),amount(cpNw(r)))}
   <button data-open-year>Explore ${yr} ${icon('expand')}</button></div><div>
   <b>${upcoming?'Biggest changes from '+(yr-1):'Where to look first'}</b>
   ${upcoming&&prev?changes.slice(0,4).map(x=>fmt(label(x.k),signed(x.d)+'/yr')).join(''):complete&&over.length?over.slice(0,4).map(x=>fmt(label(x.key),signed(x.actual-x.planned)+'/mo')).join(''):'<p>'+action+'</p>'}
   ${change?'<p class="as-guide">'+change+'</p>':''}
   ${complete?'<b>'+now+' spending pace</b>'+fmt('Monthly plan',monthly(current.totEFull))+fmt('Monthly average',amount(actual.perMonth))+fmt('Budget left per month, including this month',amount(room))+fmt('At this pace by December',amount(actual.perMonth*12))+fmt('Projected vs budget',signed(actual.perMonth*12-current.totEFull)):''}
   ${openMonth?'<p>'+openMonth+'Excluded from the pace calculation.</p>':''}
   ${actual?.unmappedTotal?`<p>${amount(actual.unmappedTotal)} of ${now} spending is unmapped and included in the total.</p>`:''}
   <p>Plan figures are for the full calendar year in nominal dollars. Tracking compares verified closed months against an even monthly budget. Seasonal costs can shift the pace.</p></div></div></details>`;
  if(previous.length&&mix)redistribute(section.querySelector('.as-band'),previous);
  for(const b of section.querySelectorAll('[data-annual]'))b.onclick=()=>{annualChoice=Number(b.dataset.annual);yearAhead(section,R);section.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};
  section.querySelector('[data-budget]').onclick=()=>{_budgetYear=yr;experienceUtility('today','budget')};
  section.querySelector('[data-spend]').onclick=()=>experienceUtility('today','spending');
  section.querySelector('[data-open-year]').onclick=()=>lifeOpenYear(yr);
 }


 function render(R){
  cleanup.forEach(f=>f());cleanup=[];
  navigation();
  if(activeTab!=='cockpit')previousMix=null;
  if(activeTab==='cockpit'){
   const root=document.querySelector('.cockpit');
   if(!root?.querySelector('.cp-position')||!R?.length)return;
   position(root,R);chart(root,R);
   const section=document.createElement('section');section.className='as-year';
   root.querySelector('.as-lab').before(section);
   if(!_spend&&!_spendLoading&&!_demoMode)loadSpending();
   yearAhead(section,R);
  }
 }
 return {render,trial,annualData,shares,refreshYear(){const el=document.querySelector(".as-year");if(el)yearAhead(el,run(P).R)}};
})();
