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
  const mix=stage.querySelector('.as-mix');
  if(mix){
   mix.id='cf-mix';
   const button=document.createElement('button');
   button.className='cf-mix-open';button.setAttribute('aria-controls','cf-mix');
   const toggle=()=>{button.textContent=showMix?'Hide mix −':'Portfolio mix +';button.setAttribute('aria-expanded',String(showMix));stage.classList.toggle('cf-expanded',showMix)};
   button.onclick=()=>{showMix=!showMix;toggle()};toggle();stage.insertBefore(button,mix);
  }
 }
 function trial(p,preview){
  const q={...p,investReturn:preview.rate};
  if(preview.spend){
   q.headroomFrom=preview.start;q.headroomShift=preview.spend*12;
  }
  if(preview.buy){
   q.homePrice=preview.price;
   if(preview.delay)q.homePurchaseYear=p.homePurchaseYear+preview.delay;
  }
  return q;
 }
 function chart(root,R){
  const first=R[0].yr,last=R.at(-1).yr;
  const key=JSON.stringify([_demoMode,activeScenarioIdx,P]);
  const buy=P.housingMode!=='rent'&&P.homePurchaseYear>=first&&P.homePurchaseYear<=last;
  const defaults=()=>({rate:P.investReturn,spend:0,price:P.homePrice,buy,delay:0,start:Math.min(Math.max(first+1,PlannerTime.year()+1),last)});
  if(key!==identity){draft=defaults();identity=key}
  year=Math.max(first,Math.min(year??first+10,last));
  const pane=document.createElement('section');pane.className='as-lab';
  const later=buy&&P.homePurchaseYear>=PlannerTime.year()&&P.homePurchaseYear+2<=last;
  const previewRate=P.investReturn===.05 ? .075:.05;
  const paths=[
   ...(later?[['later','Buy in '+(P.homePurchaseYear+2),{delay:2},P.homePurchaseYear]]:[]),
   ['less','Spend $1K less / mo',{spend:-1000},Math.min(first+10,last)],
   ['return',Number((previewRate*100).toFixed(1))+'% return',{rate:previewRate},Math.min(first+10,last)]
  ];
  const names={nw:'Net worth',cash:'Cash flow',liq:'Liquid assets'};
  const slider=(id,label,min,max,step,val)=>`<label class="as-control"><span>${label}</span><output id="as-${id}"></output><input aria-label="${label}" type="range" name="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  pane.innerHTML=`<div class="as-track">
   <div class="as-top"><h2>Life paths</h2><div class="as-tabs">${Object.entries(names).map(([id,s])=>`<button data-series="${id}">${s}</button>`).join('')}</div></div>
   <div class="cf-options" role="group" aria-label="Try one change at a time">${paths.map(([id,label])=>`<button data-path="${id}">${label}</button>`).join('')}<button data-path="base">My plan</button></div>
   <div class="as-read"><div><span id="as-plan"></span><b id="as-val"></b></div><div id="as-alt"><span>Preview</span><b></b></div><button id="as-inspect" title="Explore selected year"></button></div>
   <div class="as-chart"><svg role="img" aria-label="Financial projections"></svg><input aria-label="Projection year" type="range" min="${first}" max="${last}" value="${year}"></div>
   <div class="as-foot"><button id="as-play" aria-label="Play through years">${icon('play')}</button><span id="as-caption"></span><button id="as-dollars"></button></div>
   <div class="as-context"></div>
   <div class="cf-impact" aria-live="polite"></div>
   <div class="as-dates" aria-label="Jump to a milestone"></div>
  </div>
  <div class="as-sim">
   <div class="as-top"><h2>Fine-tune</h2><button id="as-reset">Reset</button></div>
   <p>Slide to compare · Preview only</p>
   ${later?`<label class="cf-purchase">Purchase year<select aria-label="Purchase year in preview">${[0,1,2].map(i=>`<option value="${i}">${P.homePurchaseYear+i}</option>`).join('')}</select></label>`:''}
   ${slider('rate' ,'Portfolio return',Math.min(0,P.investReturn*100),Math.max(15,P.investReturn*100),.25,draft.rate*100)}
   ${slider('spend','Spending / mo',-5000,5000,250,draft.spend)}
   ${buy?slider('price','Home price',Math.min(P.homePrice,500000),Math.max(5000000,P.homePrice),25000,draft.price):''}
   <div class="as-target"><label>Reach <select aria-label="Net worth target">${[1,2,3,5,7.5,10,15,20,25,30,50].map(m=>`<option value="${m*1e6}" ${m*1e6===target?'selected':''}>$${m}M</option>`).join('')}</select></label><b id="as-hit"></b><small id="as-trade"></small></div>
   <div class="cf-tradeoff"></div>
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
   const zone=dirty?`<path fill="#c3984a" opacity=".16" d="${line(base)} ${alt.map((_,j)=>{const i=alt.length-1-j;return 'L'+x(i)+' '+y(alt[i])}).join(' ')} Z"/>`:'';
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
   plot.innerHTML=`<defs><linearGradient id="asArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#508870" stop-opacity=".32"/><stop offset="1" stop-color="#b3d2ba" stop-opacity=".015"/></linearGradient></defs>${grid}<path d="${shade}" fill="url(#asArea)"/>${zone}${path(main,'#146453',false)}${dirty?path(line(alt),'#a3671d',true):''}<g class="as-pointer"></g>`;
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
   el('.as-sim>p').textContent=dirty?'Preview · '+year+' '+names[metric].toLowerCase()+' '+signed(d)+' vs plan':'Try a change without saving it.';
   const changes=el('.cf-impact');
   const part=(label,delta)=>`<div><span>${label}</span><b>${signed(deflate(delta,year))}</b></div>`;
   changes.hidden=!dirty;
   if(dirty){
    const move=draft.delay?'Buy in '+(P.homePurchaseYear+draft.delay)+' instead of '+P.homePurchaseYear+' · ':'';
    changes.innerHTML=`<div>${move}${year} change vs plan</div>${part('Cash / mo',((preview.incFull-preview.totEFull)-(row.incFull-row.totEFull))/12)}${part('Liquid assets',preview.liquidAssets-row.liquidAssets)}${part('Net worth',cpNw(preview)-cpNw(row))}`;
   }
   el('#as-alt b').title=money(value(preview),true);
   el('#as-inspect').innerHTML=year+' '+icon('expand');el('#as-inspect').title='Open '+year+' in your saved plan';
   el('#as-caption').textContent=(dirty?signed(d)+' · ':'')+(metric==='nw'?cockpitExRet?'Excl. retirement':'Incl. retirement':metric==='cash'?'Annual cash pay less spending':'Cash + taxable + vested Stripe');
   el('#as-dollars').textContent=period();
   scrub.value=year;scrub.setAttribute('aria-valuetext',year+' '+names[metric]+' '+money(v,true)+(dirty?', preview '+money(value(preview),true):''));
   all('[data-year]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.year==year));
   const prior=R[year-first-1];
   const context=el('.as-context');
   const milestones=events.filter(e=>e.yr===year).map(e=>e.kind==='home'&&draft.delay?'Plan · buy home':e.label);
   if(draft.delay&&year===P.homePurchaseYear+draft.delay)milestones.push('Preview · buy home');
   const change=dirty&&draft.delay&&year===P.homePurchaseYear?
    money(deflate(row.dpOut,year))+' closing deferred':prior?(dirty?'Plan  ':'')+signed(v-value(prior))+' vs '+prior.yr:'First plan year';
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
  if(later)el('.as-dates').insertAdjacentHTML('afterbegin','<button hidden data-postponed data-year=""></button>');
  all('[data-year]').forEach(b=>b.onclick=()=>{stop();select(+b.dataset.year)});
  if(later)el('.cf-purchase select').onchange=e=>{stop();draft.delay=Number(e.target.value);update(true)};
  for(const b of all('[data-path]'))b.onclick=()=>{
   stop();const item=paths.find(x=>x[0]===b.dataset.path);
   draft=defaults();
   if(item){Object.assign(draft,item[2]);year=item[3]}
   update(true);
   if(!reduced.matches&&dirty)el('.cf-impact').animate([{opacity:.4,transform:'translateY(-5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'ease-out'});
  };
  const hit=rows=>rows.find(r=>deflate(cpNw(r),r.yr)>=target)?.yr;
  function outcome(){
   const a=hit(R),b=hit(B),same=a===b;
   el('#as-hit').textContent=dirty&&!same?(a||'—')+' → '+(b||'—'):a||'Beyond '+last;
   const gap=B.find(r=>r.yr>=PlannerTime.year()&&r.liq<0);
   el('#as-trade').textContent=gap?'Funding gap in '+gap.yr+' · review liquidity':dirty?(same?(a?'Same year':'Neither path reaches target'):(a&&b?Math.abs(a-b)+' yr'+(Math.abs(a-b)===1?'':'s')+(b<a?' earlier':' later'):b?'Reached in preview only':'Beyond preview horizon')):'Net worth · '+(cockpitExRet?'excl.':'incl.')+' retirement';
   el('#as-trade').classList.toggle('as-issue',!!gap);
   const insight=el('.cf-tradeoff');
   const delta=(v,yr)=>Math.abs(deflate(v,yr))<.5?'unchanged':money(Math.abs(deflate(v,yr)))+(v<0?' lower':' higher');
   const home=buy?R.find(r=>r.yr===P.homePurchaseYear):null;
   const laterYear=home?home.yr+draft.delay:null;
   const peak=events.find(e=>e.label.startsWith('Peak'));
   const checkpoint=peak?.yr??Math.min(last,first+10);
   const focus=dirty&&!draft.delay?checkpoint:laterYear??checkpoint;
   const plan=R[focus-first],projected=B[focus-first];
   let heading,description;
   if(gap){
    heading='First funding gap · '+gap.yr;
    description=`The projection is short by ${money(deflate(-gap.liq,gap.yr))} after modeled sales and withdrawals.`;
   }else if(home&&draft.delay){
    const before=B[home.yr-first].liquidAssets-home.liquidAssets;
    heading='After both purchases';
    description=`Liquid assets are ${delta(before,home.yr)} in ${home.yr} with the preview. After closing in ${focus}, they’re ${delta(projected.liquidAssets-plan.liquidAssets,focus)} compared with the plan.`;
   }else if(dirty){
    heading=peak?'Peak care and tuition · '+focus:'Looking ahead to '+focus;
    description=`Compared with your plan, liquid assets are ${delta(projected.liquidAssets-plan.liquidAssets,focus)} and net worth is ${delta(cpNw(projected)-cpNw(plan),focus)} at year-end.`;
   }else if(home){
    heading='Home purchase · '+focus;
    description=`After ${money(deflate(home.dpOut,focus))} at closing, the plan projects ${money(deflate(home.liquidAssets,focus))} in year-end liquid assets, including vested Stripe.`;
   }else{
    heading=peak?'Peak care and tuition · '+focus:'Looking ahead to '+focus;
    description=`The plan projects ${money(deflate(plan.totEFull,focus))} in annual spending and ${money(deflate(plan.liquidAssets,focus))} in liquid assets at year-end.`;
   }
   insight.innerHTML=`<b>${heading}</b><p>${description}</p><button>View ${gap?.yr??focus} on chart ↑</button>`;
   insight.querySelector('button').onclick=()=>{
    stop();select(gap?.yr??focus);
    el('.as-track').scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
   };
  }
  el('.as-target select').onchange=e=>{target=Number(e.target.value);outcome()};
  function update(simulate){
   dirty=draft.rate!==P.investReturn||draft.spend!==0||(buy&&draft.price!==P.homePrice)||draft.delay>0;
   if(later)el('.cf-purchase select').value=draft.delay;
   const selected=paths.find(x=>JSON.stringify({...defaults(),...x[2]})===JSON.stringify(draft));
   all('[data-path]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.path===(dirty?selected?.[0]:'base'))));
   if(simulate)B=dirty?run(trial(P,draft)).R:R;
   const delayed=el('[data-postponed]');
   if(delayed){delayed.hidden=!draft.delay;delayed.dataset.year=P.homePurchaseYear+draft.delay;delayed.textContent='Preview purchase '+delayed.dataset.year}
   for(const b of all('[data-series]'))b.setAttribute('aria-pressed',b.dataset.series===metric);
   for(const input of all('.as-control input')){
    const k=input.name,n=draft[k];
    input.value=k==='rate'?n*100:n;
    input.style.setProperty('--at',(input.value-input.min)/(input.max-input.min)*100+'%');
    el('#as-'+k).textContent=k==='rate'?Number((n*100).toFixed(3))+'%':k==='price'?money(n):signed(n);
   }
   el('#as-reset').disabled=!dirty;
   el('#as-method').textContent='Each shortcut starts from your plan. Monthly cash compares after-tax cash pay with spending, excluding closing payments and equity. Annual spending changes start in '+draft.start+' and grow with inflation. The portfolio return applies to diversified investments. Stripe '+(P.fiConfig?.enabled?'and portfolio returns follow the saved independence settings from exit.':'keeps its own assumptions.')+(buy?' The down payment percentage stays fixed. Delaying a purchase extends renting and keeps any separate move date in place.':'')+' The target uses the first projected year-end, '+(cockpitExRet?'excluding':'including')+' retirement, in '+period()+'.';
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
 let annualChoice=null,proofOpen=false;
 function ledger(){
  const status=typeof _syncStatus==='undefined'?null:_syncStatus;
  return status?.lastError&&_spend?{..._spend,status}:_spend;
 }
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
  const {choices,row:r,current,actual,complete,room,reduction,partial}=annualData(R,ledger(),P,annualChoice,now,month);
  const yr=r.yr,upcoming=yr>now,plan=r.totEFull,margin=r.incFull-plan,prev=R.find(x=>x.yr===yr-1);
  const label=k=>esc(({housing:'Housing',tuition:'Tuition',childcare:'Childcare',oneoff:'One-time costs & adjustments'})[k]||LIV_LABEL[k]||k);
  const values=row=>({...row.livFullParts,housing:row.hFull,childcare:row.ccFull,tuition:row.tuFull,upkeep:row.upkeepFull||0,oneoff:row.eAdj||0});
  const before=prev?values(prev):{},lines=Object.entries(values(r)).map(([k,v])=>({k,v,d:v-(before[k]||0)}));
  const changes=lines.filter(x=>Math.abs(x.d)>=1).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d));
  const personal=PlannerDecisions.milestones(P,R).filter(m=>m.yr===yr).map(m=>esc(m.label));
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
  if(complete&&upcoming&&prev&&over.length){
   const high=over[0];
   const planned=(values(r)[high.key]||0)/12;
   const difference=high.actual-planned;
   const text=difference>=1?`If that pace continues, it would exceed the ${yr} budget for this category by ${amount(difference)}/mo. Check for one-time charges.`:`The ${yr} budget allows ${amount(planned)}/mo, enough for this year's pace.`;
   tracking=note(`${label(high.key)} · ${amount(high.actual)}/mo this year`,text,`<button data-spend>Review spending ${icon('expand')}</button>`);
  }
  const action=margin<0?`Cash pay leaves ${monthly(-margin)}/mo to fund from equity or savings.`:`After-tax cash pay leaves ${monthly(margin)}/mo before stock.`;
  const moves=upcoming&&prev?plan-prev.totEFull:0;
  const change=moves?'Plan for '+monthly(Math.abs(moves))+(moves>0?' more':' less')+' per month than in '+prev.yr+' on average.':'';
  const main=upcoming&&prev?note(`${yr} spending · ${signed(plan-prev.totEFull)} vs ${yr-1}`,changes.length?changes.slice(0,3).map(x=>label(x.k)+' '+signed(x.d)+'/yr').join('<br>'):action,budgetButton):
   note(over.length&&complete?label(over[0].key)+' · '+amount(over[0].actual-over[0].planned)+'/mo over':'Cash plan',over.length&&complete?'Largest monthly overage versus the annual average budget. Review irregular purchases first.':action,budgetButton);
  const fmt=(l,v)=>`<div><span>${l}</span><strong>${v}</strong></div>`;
  const expanded=section.querySelector('details')?.open;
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
  if(expanded)section.querySelector('details').open=true;
  if(previous.length&&mix)redistribute(section.querySelector('.as-band'),previous);
  for(const b of section.querySelectorAll('[data-annual]'))b.onclick=()=>{annualChoice=Number(b.dataset.annual);yearAhead(section,R);section.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};
  section.querySelector('[data-budget]').onclick=()=>{_budgetYear=yr;experienceUtility('today','budget')};
  section.querySelector('[data-spend]').onclick=()=>experienceUtility('today','spending');
  section.querySelector('[data-open-year]').onclick=()=>lifeOpenYear(yr);
 }



 // A rule-based reading of the selected case. The current budget always uses
 // closed months, independently of which year is open in the annual detail.
 function briefingData(R,spend,p,now,month){
  const data=annualData(R,spend,p,null,now,month);
  const {current,actual,complete,room}=data;
  const next=R.find(r=>r.yr===now+1);
  const horizon=R.filter(r=>r.yr>=now);
  const gap=horizon.find(r=>r.liq<0);
  const home=p.housingMode!=='rent'&&horizon.find(r=>r.yr===p.homePurchaseYear);
  const tenderYear=month<=1?now:now+1;
  const tender=horizon.find(r=>r.yr===tenderYear&&r.yr>p.planStartYear&&r.yr<=p.planStartYear+10&&r.sGross>0&&!r.fiActive);
  const variance=complete?actual.perMonth-current.totEFull/12:null;
  const status=!complete?(month===0?'january':'unknown'):room<0?'exceeded':Math.abs(variance)<1?'even':variance>0?'above':'below';
  const action=gap?'funding':status==='exceeded'||status==='above'||status==='unknown'?'spending':
   home&&home.yr<=now+1?'home':tender?'tender':home?'home':'budget';
  return {...data,status,action,variance,gap,home,tender,next};
 }
 // A fixed landscape in the family's colors. No timers or background motion.
 function ridge(){
  const grove=(n,start,run,ground,height,color)=>Array.from({length:n},(_,i)=>{
   const u=i/(n-1),x=start+run*u,y=ground(u),h=height(u)*(.55+.45*Math.abs(Math.sin(27.41*i+11)));
   return `<use href="#cf-fir" fill="${color}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(h/100).toFixed(3)})"/>`;
  }).join('');
  return `<svg class="cf-ridge" viewBox="0 0 640 300" aria-hidden="true" focusable="false" preserveAspectRatio="xMaxYMid slice">
   <defs>
    <linearGradient id="cf-sky" x2="0" y2="1"><stop stop-color="#113b33"/><stop offset=".56" stop-color="#66877a"/><stop offset=".72" stop-color="#d9b980"/><stop offset="1" stop-color="#173f35"/></linearGradient>
    <linearGradient id="cf-lake" x2="0" y2="1"><stop stop-color="#abc0a4"/><stop offset=".45" stop-color="#528073"/><stop offset="1" stop-color="#1f5044"/></linearGradient>
    <linearGradient id="cf-mist"><stop stop-color="#103b31"/><stop offset=".34" stop-color="#103b31" stop-opacity=".74"/><stop offset=".76" stop-color="#103b31" stop-opacity="0"/></linearGradient>
    <radialGradient id="cf-glow"><stop stop-color="#ffde98" stop-opacity=".55"/><stop offset="1" stop-color="#ffde98" stop-opacity="0"/></radialGradient>
    <path id="cf-fir" d="M0-100 -4-81 -2-82 -8-69 -5-70 -11-59 -6-61 -14-47 -8-49 -18-35 -11-37 -20-25 -14-26 -23-11 -2-14 -2 0H2V-13L22-10 13-26 19-23 11-39 17-36 8-51 14-48 6-63 11-59 5-72 8-69 2-81 4-79Z"/>
   </defs>
   <path fill="url(#cf-sky)" d="M0 0H640V300H0Z"/>
   <circle fill="url(#cf-glow)" cx="422" cy="131" r="152"/>
   <circle fill="#ffe1a1" cx="422" cy="131" r="32"/>
   <g fill="none" stroke="#eed299" stroke-width=".7" opacity=".52"><circle cx="422" cy="131" r="43"/><circle cx="422" cy="131" r="103"/></g>
   <path fill="#9da98c" d="M180 197 265 139 290 144 347 110 373 129 416 154 439 144 451 146 502 110 635 187V210H180Z"/>
   <path fill="#63877a" d="M0 150 246 101 296 127 321 125 367 147 392 151 430 173 455 162 480 158 549 100 642 127V225H0Z"/>
   <path fill="#37685c" d="M50 105Q200 89 280 153L340 167 400 197 455 181 480 176 560 144 650 160V220H0Z"/>
   <path fill="url(#cf-lake)" d="M0 201H640V300H0Z"/>
   <g stroke="#ffe1a1" stroke-linecap="round">${Array.from({length:23},(_,i)=>`<path stroke-width="${i%3===1?1.6:.8}" opacity="${.85-i*.03}" d="M${Math.round(411+Math.sin(i*24)*i)} ${203+i*3}h${Math.round(15+Math.sin(i)*11)}"/>`).join('')}</g>
   <path fill="#1c5043" d="M80 80 262 155 393 216H80Z"/>
   ${grove(48,180,200,u=>130+86*u,u=>80-65*u,'#1c5043')}
   <path fill="#194a3d" d="M438 219 641 147V219Z"/>
   ${grove(62,447,200,u=>219-71*u,u=>15+70*u,'#194a3d')}
   <path fill="#0b322a" d="M640 163Q560 249 465 263L356 300H640Z"/>
   ${grove(26,484,166,u=>265-78*u,u=>36+145*u,'#0b322a')}
   <g fill="#082e26"><use href="#cf-fir" transform="translate(602 273) scale(2.55)"/><use href="#cf-fir" transform="translate(549 259) scale(1.65)"/><use href="#cf-fir" transform="translate(516 263) scale(1.15)"/></g>
   <path fill="#103b31" d="M0 145 229 216 372 265 504 300H0Z"/>
   ${grove(34,145,228,u=>208+65*u,u=>150-117*u,'#103b31')}
   <path fill="url(#cf-mist)" d="M0 0H640V300H0Z"/>
  </svg>`;
 }
 const exact=v=>money(Math.round(v),true);
 function briefing(el,R){
  const now=PlannerTime.year(),mo=PlannerTime.month();
  const d=briefingData(R,ledger(),P,now,mo);
  const {status,action,current,actual,next,variance,room,home,gap,tender,complete}=d;
  const period=PlannerTime.formatDate(PlannerTime.day(),{month:'long',year:'numeric'});
  const through=complete?monthLabel(actual.through):'';
  const focus=d.row;
  let title,body;
  if(gap){
   title=`A projected funding gap in ${gap.yr}`;
   body=`The plan ends ${gap.yr} short by ${exact(-gap.liq)} after modeled sales and withdrawals.${gap.dpOut?' Closing costs and the down payment require '+exact(gap.dpOut)+' that year.':''}`;
  }else if(!complete){
   const free=(focus.incFull-focus.totEFull)/12;
   title=`${focus.yr} cash plan · ${exact(Math.abs(free))}/mo ${free<0?'to fund':'left'}`;
   body=`After planned spending, before stock and asset sales. ${!current?'This year falls outside the selected plan.':mo===0?'Tracking starts after January closes.':_spendLoading?'Checking spending history…':'Spending history is incomplete, so actual pace is unavailable.'}`;
  }else if(status==='exceeded'){
   title=`Spending has passed the ${now} budget`;
   body=`Through ${through}, spending totaled ${exact(actual.total)}, ${exact(actual.total-current.totEFull)} above the full-year plan. Review large purchases before changing recurring expenses.`;
  }else{
   title=status==='even'?'Spending is on budget':`${exact(Math.abs(variance))} ${status==='above'?'over':'under'} budget per month`;
   body=`Through ${through}, spending averaged ${exact(actual.perMonth)}/mo.`;
   if(status==='above')body+=` To finish on budget, average ${exact(room)}/mo or less over the ${12-mo===1?'last month':(12-mo)+' remaining months'}.`;
   else if(next){
    const care=(next.ccFull-current.ccFull)/12,shift=(next.totEFull-current.totEFull)/12;
    const margin=(next.incFull-next.totEFull)/12;
    const child=Array.from({length:P.numKids},(_,i)=>i+1).find(i=>P['kid'+i+'Birth']===next.yr);
    body+=` ${child?'With '+(child===1?'your first child':'baby '+child)+' expected in '+next.yr+', ':('In '+next.yr+', ')}${care>1?'planned childcare rises by '+exact(care)+'/mo':Math.abs(shift)>=1?'planned spending '+(shift>0?'rises':'falls')+' by '+exact(Math.abs(shift))+'/mo':'planned spending stays level'}. Cash pay ${margin<0?'falls short by':'leaves'} ${exact(Math.abs(margin))}/mo before stock.`;
   }else body+=` The annual budget leaves ${exact(room)}/mo for the rest of ${now}.`;
  }
  const link=action==='funding'?'Inspect '+gap.yr:action==='spending'?'Review spending':action==='tender'?'Feb '+tender.yr+' Stripe tender':action==='home'?'Check '+home.yr+' home purchase':'Open '+focus.yr+' budget';
  const item=(label,v)=>`<div><span>${label}</span><strong>${v}</strong></div>`;
  const rail=el.querySelector('.cf-copy');
  rail.innerHTML=`<div class="cf-date">${_demoMode?'Demo · ':''}Family briefing &nbsp; / &nbsp; ${period}</div>
    <h2>${esc(title)}</h2><p>${esc(body)}</p>
    <div class="cf-actions"><button data-review="${action}">${link} ${icon('expand')}</button><button data-evidence aria-expanded="false" aria-controls="cf-proof">See the numbers</button></div>`;
  const proof=el.querySelector('#cf-proof');
  proof.innerHTML=`<div class="cf-facts">${complete?
    item('Spent through '+through,exact(actual.total))+item('Budget / month',exact(current.totEFull/12))+item('Actual / month',exact(actual.perMonth))+item(room<0?'Over annual plan':'Budget remaining',exact(Math.abs(current.totEFull-actual.total))):
    item(focus.yr+' net cash pay',exact(focus.incFull))+item('Planned spending',exact(focus.totEFull))+item('Cash after spending',exact(focus.incFull-focus.totEFull))}</div>
    <p>${complete?`${actual.months} verified ${actual.months===1?'month':'months'} from Monarch compared with an even monthly budget. The open month is excluded.${actual.unmappedTotal?' Includes '+exact(actual.unmappedTotal)+' uncategorized spending.':''}`:'Full-year estimates from the selected plan. Only complete, closed months count toward spending pace.'} Cash pay excludes stock. Home closing expenses are separate. Figures use nominal dollars.</p>
    ${home?`<p>${home.yr} home purchase · ${exact(home.dpOut)} at closing. Projected year-end liquid assets of ${exact(home.liquidAssets)} include ${exact(home.sEnd)} in vested Stripe.</p>`:''}
    ${tender?`<p>February ${tender.yr} tender · ${P.stripeGrants?.prices?.[tender.yr]?.grant>0?'The recorded grant price overrides the tender for May.':'The tender price determines estimated May shares on '+exact(tender.sGross)+' of planned stock income.'}</p>`:''}`;
  proof.hidden=!proofOpen;
  const evidence=rail.querySelector('[data-evidence]');
  const sync=()=>{evidence.setAttribute('aria-expanded',String(!proof.hidden));evidence.textContent=proof.hidden?'See the numbers':'Hide the numbers'};
  sync();evidence.onclick=()=>{proofOpen=!proofOpen;proof.hidden=!proofOpen;sync()};
  rail.querySelector('[data-review]').onclick=()=>{
   if(action==='funding')lifeOpenYear(gap.yr);
   if(action==='spending')experienceUtility('today','spending');
   if(action==='tender'){stripeWorkspace='assumptions';stripeTenderYear=tender.yr;experienceUtility('stripe')}
   if(action==='home'){_homeView='housing';experienceUtility('home')}
   if(action==='budget'){_budgetYear=focus.yr;experienceUtility('today','budget')}
  };
 }


 let mobileView='year',showMix=false;
 function overviewNavigation(root){
  const nav=document.createElement('nav');
  nav.setAttribute('aria-label','Overview sections');nav.className='cf-nav';
  nav.innerHTML=[['year','Year ahead'],['paths','Life paths'],['cash','Cash flow']].map(([key,label])=>`<button data-section="${key}">${label}</button>`).join('');
  root.querySelector('.as-year').before(nav);
  function paint(){
   root.dataset.panel=mobileView;
   for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.section===mobileView));
  }
  for(const b of nav.children)b.onclick=()=>{
   if(mobileView==='paths'&&mobileView!==b.dataset.section)root.querySelector('#as-play[aria-label="Pause"]')?.click();
   mobileView=b.dataset.section;paint();
  };
  paint();
 }
 function render(R){
  cleanup.forEach(f=>f());cleanup=[];
  navigation();
  if(activeTab!=='cockpit')previousMix=null;
  if(activeTab==='cockpit'){
   const root=document.querySelector('.cockpit');
   if(!root?.querySelector('.cp-position')||!R?.length)return;
   position(root,R);
   const hero=document.createElement('section');
   hero.className='cf-hero';hero.setAttribute('aria-label','Family briefing');
   hero.innerHTML=`<div class="cf-scene">${ridge()}<div class="cf-copy"></div></div><div id="cf-proof" hidden></div>`;
   root.querySelector('[data-tense=now]').before(hero);
   briefing(hero,R);chart(root,R);
   const section=document.createElement('section');section.className='as-year';
   root.querySelector('.as-lab').before(section);
   if(!_spend&&!_spendLoading&&!_demoMode)loadSpending();
   yearAhead(section,R);overviewNavigation(root);
  }
 }
 return {render,trial,annualData,briefingData,shares,refreshYear(){
  const el=document.querySelector('.as-year'),hero=document.querySelector('.cf-hero');
  if(!el||activeTab!=='cockpit')return;
  const rows=run(P).R;yearAhead(el,rows);if(hero)briefing(hero,rows);
 }};
})();
