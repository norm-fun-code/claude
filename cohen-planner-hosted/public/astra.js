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
  const lowest=R.reduce((a,b)=>deflate(a.liquidAssets,a.yr)<=deflate(b.liquidAssets,b.yr)?a:b);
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
  el('.as-target select').onchange=e=>{
   target=Number(e.target.value);outcome();
   if(chapter==='risk'){
    storyWorker?.terminate();storyWorker=null;
    const result=root.querySelector('.fo-result'),button=root.querySelector('[data-sim]');
    if(button)button.disabled=false;
    if(result&&!result.hidden)result.textContent='Target changed to '+money(target)+'. Run the comparison again for this target.';
   }
  };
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
  const missing=[],unverified=[],months=[];
  for(let i=1;i<=month;i++){
   const key=now+'-'+String(i).padStart(2,'0');
   const matches=reported.filter(m=>m.month===key);
   const records=Array.isArray(spend?.months)?spend.months.filter(m=>m.month===key):[];
   if(!records.length)missing.push(key);
   else if(records.length!==1||matches.length!==1||!verified.has(key)||(spend.endDate&&key>=spend.endDate.slice(0,7)))unverified.push(key);
   else months.push(matches[0]);
  }
  const failed=!!(spend?.error||spend?.status?.lastError);
  const openKey=now+'-'+String(month+1).padStart(2,'0');
  const open=reported.find(m=>m.month===openKey);
  // Display posted activity on its own. Never extrapolate an open month.
  const partial=!spend?.error&&open&&spend.coverage?.partial===openKey?
   open.categories.reduce((n,c)=>PlannerBudget.lineOfCategory(c.name,p.monarchLineMap)==='ignore'?n:n+c.net,0):null;
  const actual=PlannerBudget.actuals({...spend,months},now,p.monarchLineMap);
  const complete=!!current&&!!actual&&month>0&&actual.months===month&&months.every((m,i)=>Number(m.month.slice(5))===i+1)&&!spend?.status?.lastError;
  const room=complete&&current?(current.totEFull-actual.total)/(12-month):null;
  const reduction=complete&&room>=0?Math.max(0,actual.perMonth-room):null;
  return {choices,row,current,actual,complete,room,reduction,partial,failed,missing,unverified};
 }

 let chapter='family',riskKind='combined',extraMonthly=500,spendingChoice=false,storyOpen=false,storyWorker;
 const storyButton=(id,text)=>`<button data-story-link="${id}" ${id==='budget'?'data-budget':''}>${esc(text)} ${icon('expand')}</button>`;
 function coverageText(d,now,month){
  if(!d.current)return 'This year falls outside the selected plan.';
  if(_spendLoading&&!_spend)return 'Checking Monarch for closed months…';
  if(d.failed)return 'The spending sync failed. The pace comparison will return after a successful sync.';
  if(!month)return 'The first comparison arrives after January closes.';
  if(d.complete)return '';
  const list=keys=>new Intl.ListFormat('en-US').format(keys.map(k=>PlannerTime.formatDate(k+'-01',{month:'long'})));
  const {missing,unverified}=d;
  if(missing.length+unverified.length>4)return `Only ${d.actual?.months||0} of ${month} closed months are verified for ${now}. Check the import before changing the budget.`;
  const pieces=[];
  if(unverified.length)pieces.push(`We have transactions for ${list(unverified)}, but the import hasn’t confirmed every day of the month.`);
  if(missing.length)pieces.push(`No spending records came through for ${list(missing)}.`);
  return pieces.join(' ')+' We’ve left the '+now+' pace out until the record is complete.';
 }
 function familyChapter(r,prev,following,data,changes,label,now,month){
  const yr=r.yr,margin=r.incFull-r.totEFull;
  const birth=Array.from({length:P.numKids},(_,i)=>i+1).find(i=>P['kid'+i+'Birth']===yr);
  const care=FamilyOffice.careMonths(P,r);
  const named=(P.planItems||[]).map(it=>resolvePlanItem(P,it)).filter(it=>it&&it.from===yr&&it.to===yr&&it.amount>0&&it.label&&it.category==='oneoff').sort((a,b)=>b.amount-a.amount);
  const upcoming=yr>now,change=prev?r.totEFull-prev.totEFull:0;
  const one=changes.find(x=>x.k==='oneoff'),driver=changes.find(x=>x.d*change>0);
  const cushion=margin>0?`Your paychecks cover the plan with ${exact(margin/12)} a month left on average, before stock.`:margin<0?`Cash pay alone falls short by ${exact(-margin/12)} a month on average. ${r.flowFull>=0?'Stock income could cover that difference if you sell enough shares.':'Even with stock income, the plan needs other funds.'}`:'Cash pay just covers planned spending before stock.';
  let title=birth===1?'Your first year as a family of three':birth?'A new baby joins the family':r.dpOut?'The year you move into your home':yr===P.nancyRampYear?'Nancy opens her practice':r.tuFull>0&&prev&&!prev.tuFull?'The first year of tuition':margin>=0?'What your paychecks can cover':'Where savings come into play';
  const story=[];
  if(!upcoming&&data.complete){
   const gap=data.actual.total-data.current.totEFull*month/12;
   title=data.room<0?'Spending has passed the annual budget':Math.abs(gap)<1?'Spending is on pace':gap>0?'A chance to bring spending back in line':'Some room in the budget';
   story.push(`Through ${monthLabel(data.actual.through)}, you spent ${exact(data.actual.total)}${Math.abs(gap)<1?', right on the budgeted pace':', '+exact(Math.abs(gap))+(gap>0?' above':' below')+' an even share of the annual budget'}.`);
   if(data.room<0)story.push(`The year is already ${exact(data.actual.total-r.totEFull)} over budget. Review one-time purchases before revising recurring costs.`);
   else if(data.reduction>0)story.push(`To finish on plan, average ${exact(data.room)} a month through December, including spending already posted this month.`);
   else story.push('No cut is needed at this pace. Check what’s still due before treating the difference as savings.');
  }else{
   if(prev&&Math.abs(change)>=1){
    const why=driver&&!(care&&care.months<12&&driver.k==='childcare')?
     ` The biggest change is ${label(driver.k).toLowerCase()}, ${driver.d>0?'up':'down'} ${money(Math.abs(driver.d))}${one===driver&&named.length&&!r.fiHealth&&named[0].amount<=r.eAdj?', including '+esc(named[0].label):''}.`:'';
    story.push(`You’ve planned ${money(Math.abs(change))} ${change>0?'more':'less'} spending than in ${prev.yr}.${why}`);
   }
   if(care&&care.months<12)story.push(`The budget covers ${['','one month','two months','three months','four months','five months','six months','seven months','eight months','nine months','ten months','eleven months'][care.months]} of childcare at ${exact(care.average)} a month on average.`);
   if(r.dpOut)story.push(`Closing needs another ${money(r.dpOut)}, separate from the spending budget.`);
   story.push(cushion);
  }
  let tip='What to watch',text;
  if(r.liq<0){tip='A funding gap';text=`Even after available sales and withdrawals, ${exact(-r.liq)} remains unfunded in ${yr}. Review the largest upcoming payments first.`}
  else if(!upcoming&&!data.complete){tip='Tracking '+now;text=data.actual?.months&&!data.failed?exact(data.actual.total)+' spent across '+data.actual.months+' verified months. Wait for complete coverage before adjusting the budget.':'Use the budget to check upcoming bills while you wait for verified spending.'}
  else if(following&&following.ccFull>r.ccFull&&care&&care.months<12){
   tip=FamilyOffice.careMonths(P,following)?.months===12?'When care runs all year':'Looking into '+following.yr;
   text=`Childcare rises by ${money(following.ccFull-r.ccFull)} in ${following.yr}. ${following.incFull>=following.totEFull?'That still leaves '+exact((following.incFull-following.totEFull)/12)+'/mo in cash.':'The plan would need '+exact((following.totEFull-following.incFull)/12)+'/mo beyond cash pay.'}`;
  }else if(following&&one?.d>0&&following.eAdj<r.eAdj){
   tip='What falls away';text=`The plan carries ${money(r.eAdj-following.eAdj)} less in adjustments in ${following.yr}. Keep those costs separate when setting a monthly routine.`;
  }else if(!upcoming&&data.complete){
   const high=experienceBudgetRanking(r,data.actual,'over').find(x=>x.actual-x.planned>=50);
   text=high?`${label(high.key)} is running ${exact(high.actual-high.planned)}/mo above budget. Check whether the difference repeats before adjusting your plan.`:cushion;
  }else if(following){
   const v=following.incFull-following.totEFull;
   tip='Looking into '+following.yr;
   text=`Cash pay ${v<0?'falls short of spending by':'covers spending with'} ${exact(Math.abs(v)/12)}/mo ${v<0?'to fund':'left'} before stock. ${following.dpOut?'Allow another '+money(following.dpOut)+' for closing.':''}`;
  }else text='Use the breakdown to separate everyday expenses from one-time costs.';
  return {title,story:story.join(' '),tip,text,link:storyButton('budget','Open '+yr+' budget')};
 }
 function capitalChapter(r,R){
  const yr=r.yr,held=r.sEnd,liquid=r.liquidAssets,sales=FamilyOffice.sales(r);
  const weight=liquid>0&&r.liq>=0?Math.round(held/liquid*100):null;
  const quote=StripeGrants.tenderSchedule(P,R).plans.find(x=>x.year===yr&&x.stock>0&&!r.fiActive);
  const first=R.find(x=>x.yr>=yr&&FamilyOffice.sales(x)>0);
  const salesText=sales?`The plan sells ${money(sales)} of Stripe in ${yr}${r.sTotalGainTax>0?', with '+money(r.sTotalGainTax)+' in estimated gains tax':''}.`:
   first?`No sales are modeled in ${yr}. The first planned sale is in ${first.yr}.`:'The plan assumes no further Stripe sales.';
  const story=`${weight==null?'The cash and taxable balance leaves no meaningful percentage to report.':'At year-end, the plan puts '+weight+'% of liquid assets in Stripe. A 30% drop in that position alone would reduce liquid assets by '+money(held*.30)+' before taxes.'} ${salesText}`;
  let tip='What changed',text='Two complete account snapshots are needed to compare net worth.';
  const change=_hist?.change;
  if(!change?.blocked&&Number.isFinite(change?.delta)&&change.from&&change.to){
   const fmt=d=>PlannerTime.formatDate(d,{month:'short',day:'numeric',year:'numeric'});
   text=`Total net worth moved ${signed(change.delta)} between ${fmt(change.from)} and ${fmt(change.to)}. ${change.coverage?.covered&&Number.isFinite(change.residual?.amount)?signed(change.residual.amount)+' remains unexplained after cash flows.':'Transfers and cash flows can affect that change.'}`;
  }
  const grant=quote?.may?` The ${P.stripeGrants?.prices?.[yr]?.grant>0?'recorded grant':'February tender'} price implies about ${Math.round(quote.gross).toLocaleString('en-US')} gross May shares.`:quote?' Enter the tender price per share to estimate May shares.':'';
  return {title:held>0?'How much rides on Stripe?':'The move beyond Stripe',story:story+grant,tip,text,link:storyButton(quote?'tender':'accounts',quote?'Review '+yr+' tender':'Review accounts')};
 }
 function choiceChapter(r,R){
  const end=R.at(-1).yr;
  const canDelay=P.housingMode!=='rent'&&P.homePurchaseYear>=r.yr&&P.homePurchaseYear+2<=end;
  const home=canDelay&&!spendingChoice;
  const start=home?P.homePurchaseYear:Math.min(end,Math.max(r.yr,PlannerTime.year()+1));
  const finish=home?start+2:Math.min(end,start+9);
  const copy=home?{...P,homePurchaseYear:finish}:{...P,headroomFrom:start,headroomShift:extraMonthly*12};
  const B=run(copy).R;
  const c=FamilyOffice.compare(R,B,r.yr,finish);
  const diff=(n)=>Math.abs(n)<1?'unchanged':money(Math.abs(n))+(n>0?' higher':' lower');
  const early=B.find(x=>x.yr===start).liquidAssets-R.find(x=>x.yr===start).liquidAssets;
  const story=home?`Waiting until ${finish} leaves liquid assets ${diff(early)} at the end of ${start}. Once both paths include the house, the difference is ${signed(c.liquid)} at the end of ${finish}.`:
   `Starting in ${start}, spending ${exact(Math.abs(extraMonthly))} ${extraMonthly<0?'less':'more'} each month, adjusted for inflation, leaves liquid assets ${diff(c.liquid)} in ${finish}.`;
  const short=B.find(x=>x.yr>=r.yr&&x.liq<0);
  const note=c.sold?`You’d sell ${money(Math.abs(c.sold))} ${c.sold>0?'less':'more'} Stripe through ${finish}.`:`Total Stripe sales through ${finish} stay the same.`;
  const text=short?`The preview has a funding gap in ${short.yr}. ${note}`:`${note} Total net worth, including retirement, is ${diff(c.worth)} in ${finish}.`;
  const control=`<button data-switch-choice>${home?'Test monthly spending':'Test purchase timing'}</button>`;
  return {title:home?'What if you waited two years to buy?':'What could you change each month?',story,tip:short?'Funding to review':'The trade-off',text,link:storyButton(home?'housing':'budget',home?'Explore housing':'Open budget'),tools:home?control:
   `<label>Monthly spending change <select data-extra>${[-1000,-500,500,1000,2000].map(n=>`<option value="${n}" ${extraMonthly===n?'selected':''}>${signed(n)}</option>`).join('')}</select></label>`+(canDelay?control:'')};
 }


 const risks=[['combined','Combined shock'],['income','Income interruption'],['locked','Delayed Stripe sales'],['bear','Bear market'],['expense','Unexpected expense']];
 function riskChapter(r,R){
  const start=R.find(x=>x.yr>=r.yr&&x.yr>PlannerTime.year())?.yr;
  if(!start)return {title:'No future year to test',story:'Extend the plan to run a full-year stress test.',tip:'Projection horizon',text:'Stress tests start with a full future year.',link:storyButton('open','Review the year')};
  const combined=riskKind==='combined';
  const shocks=[];
  if(combined||riskKind==='income')shocks.push('Norm loses one year of pay and stock grants');
  if(combined||riskKind==='locked')shocks.push('Stripe sales pause for two years');
  if(combined||riskKind==='bear')shocks.push('portfolio returns are −25%, −10% and 0% over three years, with an additional 30% drop in previously held Stripe in the first year');
  if(combined||riskKind==='expense')shocks.push('an unexpected bill costs $25,000');
  const describe=new Intl.ListFormat('en-US',{type:'conjunction'}).format(shocks);
  const q=FamilyOffice.scenario(P,start,riskKind);
  const B=run(q).R,year=B.at(-1).yr;
  const {a,b}=FamilyOffice.compare(R,B,start,year);
  const title=b.short?`The first shortfall arrives in ${b.short}`:`Spending stays funded through ${year}`;
  const story=`In this test starting in ${start}, ${describe}. ${b.short?'The plan cannot cover '+exact(-B.find(x=>x.yr===b.short).liq)+' in '+b.short+' after available sales.':'The lowest cash and taxable balance is '+money(b.low)+' in '+b.lowYear+'.'}`;
  const tip=a.short?'In the original plan':'Without the shock';
  const text=a.short?`The original plan already shows a shortfall in ${a.short}. Review that year first.`:`Cash and taxable investments bottom out at ${money(a.low)} in ${a.lowYear}. Vested Stripe stays in liquid assets, but can only fund bills when sales are allowed.`;
  const tools=`<label>Test <select data-risk>${risks.map(([id,label])=>`<option value="${id}" ${id===riskKind?'selected':''}>${label}</option>`).join('')}</select></label>`;
  return {title,story,tip,text,tools,link:`<button data-sim="${start}">Run 250 market paths ${icon('play')}</button>`};
 }
 function simulateStory(section,button){
  storyWorker?.terminate();
  const display=section.querySelector('.fo-result');
  display.hidden=false;
  const fail=()=>{display.textContent='Simulation unavailable. The scenario above uses your fixed assumptions.';button.disabled=false;storyWorker?.terminate()};
  try{
   const worker=storyWorker=new Worker('/family-worker.js');
   const start=+button.dataset.sim;
   button.disabled=true;
   display.textContent='Comparing the same 250 market paths…';
   worker.onerror=fail;
   worker.onmessage=({data})=>{
    if(worker!==storyWorker||!display.isConnected)return worker.terminate();
    if(data.failed)return fail();
    if(!data.result){display.textContent=`Compared ${data.done} of 250 paths…`;return}
    const {a,b,ey,vol,goal,exRet,trials,real,sy}=data.result;
    display.innerHTML=`<strong>${b.funded} of ${trials} paths covered spending with the shock, compared with ${a.funded} without it.</strong>
      <p>${b.reached} stressed paths stayed funded and reached ${money(goal)} in net worth (${real?sy+" dollars":"nominal dollars"}) ${exRet?'excluding':'including'} retirement by ${ey}. The original plan did both in ${a.reached} paths.</p>
      <small>Illustration using the same simulated annual returns in both plans, with ${Number((vol*100).toFixed(2))}% volatility.${['combined','bear'].includes(riskKind)?' The stress replaces three annual market returns starting in '+start+'.':''} Other Stripe assumptions follow the plan. These counts don’t predict how often a shock will happen.</small>`;
    worker.terminate();button.disabled=false;
   };
   worker.postMessage({plan:P,start,kind:riskKind,goal:target,exRet:cockpitExRet,real:inflationView});
  }catch(_){fail()}
 }
 function tellStory(section,r,R,data,changes,label,now,month){
  storyWorker?.terminate();storyWorker=null;
  const prev=R.find(x=>x.yr===r.yr-1),following=R.find(x=>x.yr===r.yr+1);
  const content=section.querySelector('.fo-body');
  const card=chapter==='capital'?capitalChapter(r,R):chapter==='choice'?choiceChapter(r,R):
   chapter==='risk'?riskChapter(r,R):familyChapter(r,prev,following,data,changes,label,now,month);
  for(const b of section.querySelectorAll('[data-chapter]'))b.setAttribute('aria-pressed',String(b.dataset.chapter===chapter));
  content.innerHTML=`<article><span class="fo-kicker">${r.yr} · ${chapter==='risk'?'Stress test':chapter==='choice'?'Preview only':'Family plan'}</span><h3>${card.title}</h3><p>${card.story}</p>
   ${card.tools?`<div class="fo-tools">${card.tools}</div>`:''}</article>
   <aside><b>${card.tip}</b><p>${card.text}</p>${card.link}</aside>
   <div class="fo-result" role="status" hidden></div>`;
  const bind=(selector,event,fn)=>{const node=content.querySelector(selector);if(node)node[event]=fn};
  const again=selector=>{tellStory(section,r,R,data,changes,label,now,month);content.querySelector(selector)?.focus({preventScroll:true})};
  bind('[data-risk]','onchange',e=>{riskKind=e.target.value;again('[data-risk]')});
  bind('[data-extra]','onchange',e=>{extraMonthly=Number(e.target.value);again('[data-extra]')});
  bind('[data-switch-choice]','onclick',()=>{spendingChoice=!spendingChoice;again('[data-switch-choice]')});
  bind('[data-sim]','onclick',e=>simulateStory(section,e.currentTarget));
  bind('[data-story-link]','onclick',e=>{
   switch(e.currentTarget.dataset.storyLink){
    case 'budget':_budgetYear=r.yr;experienceUtility('today','budget');break;
    case 'accounts':experienceUtility('today','overview');break;
    case 'tender':stripeTenderYear=r.yr;stripeWorkspace='assumptions';experienceUtility('stripe');break;
    case 'housing':_homeView='housing';experienceUtility('home');break;
    case 'open':lifeOpenYear(r.yr);break;
   }
  });
 }

 function yearAhead(section,R){
  const now=PlannerTime.year(),month=PlannerTime.month();
  const data=annualData(R,ledger(),P,annualChoice,now,month);
  const {choices,row:r,current,actual,complete,room,partial}=data;
  const yr=r.yr,upcoming=yr>now,plan=r.totEFull,margin=r.incFull-plan,prev=R.find(x=>x.yr===yr-1);
  const label=k=>esc(({housing:'Housing',tuition:'Tuition',childcare:'Childcare',oneoff:'One-time costs and adjustments'})[k]||LIV_LABEL[k]||k);
  const values=row=>({...row.livFullParts,housing:row.hFull,childcare:row.ccFull,tuition:row.tuFull,upkeep:row.upkeepFull||0,oneoff:row.eAdj||0});
  const before=prev?values(prev):{},lines=Object.entries(values(r)).map(([k,v])=>({k,v,d:v-(before[k]||0)}));
  const changes=lines.filter(x=>Math.abs(x.d)>=1).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d));
  const amount=v=>money(Math.round(v),true);
  const monthly=v=>amount(v/12);
  const openMonth=partial==null?'':amount(partial)+' recorded in '+monthLabel(now+'-'+String(month+1).padStart(2,'0'))+' so far. ';
  const over=actual&&current&&complete?experienceBudgetRanking(current,actual,'over').filter(x=>x.actual-x.planned>=50):[];
  const action=margin<0?`Cash pay leaves ${monthly(-margin)}/mo to fund from equity or savings.`:`After-tax cash pay leaves ${monthly(margin)}/mo before stock.`;
  const moves=upcoming&&prev?plan-prev.totEFull:0;
  const change=moves?'Plan for '+monthly(Math.abs(moves))+(moves>0?' more':' less')+' per month than in '+prev.yr+' on average.':'';
  const fmt=(l,v)=>`<div><span>${l}</span><strong>${v}</strong></div>`;
  const tax=!upcoming&&activeScenarioIdx<0&&typeof _inbox!=='undefined'?_inbox?.taxPlan:null;
  const reserve=tax?.projectedLiability===r.tax&&Number.isFinite(tax.shortfallVsLiability)?tax.shortfallVsLiability:null;
  const expanded=section.querySelector('details')?.open??storyOpen;
  const previous=Array.from(section.querySelectorAll('.as-band i'),i=>Number(i.style.flexGrow));
  const mix=shares([r.hFull+r.upkeepFull,r.tuFull+r.ccFull,plan-r.hFull-r.upkeepFull-r.tuFull-r.ccFull]);
  const chapters=[['family','Family'],['capital','Portfolio'],['choice','Decisions'],['risk','Stress test']];
  section.innerHTML=`<div class="as-top"><h2>Year ahead</h2><div class="as-tabs">${choices.map(x=>`<button data-annual="${x.yr}" aria-pressed="${yr===x.yr}">${x.yr}</button>`).join('')}</div></div>
   <div class="fo-nav" role="group" aria-label="Stories for ${yr}">${chapters.map(([id,name])=>`<button data-chapter="${id}">${name}</button>`).join('')}</div>
   <div class="fo-body"></div>
   <div class="fo-progress"><span>${complete?`${actual.months} verified ${actual.months===1?'month':'months'} through ${monthLabel(actual.through)}. ${room<0?'Annual budget exceeded.':data.reduction>=1?'Average '+amount(room)+'/mo over the remaining months to stay on plan.':'Spending is within budget at this pace.'}`:esc(coverageText(data,now,month))}</span><button data-spend>Review spending ↗</button></div>
   <details><summary>See the ${yr} numbers</summary>
   <div class="as-year-plan">
   <div class="as-annual-fig" data-negative="${r.flowFull<0}">${fmt('Net cash pay',money(r.incFull))}${fmt('Spending',money(plan))}${fmt('Net incl. stock',signed(r.flowFull))}</div>
   ${mix?`<div class="as-band" aria-hidden="true">${mix.map(v=>`<i style="flex:${v}"></i>`).join('')}</div>
   <div class="as-band-key">${['Home','Care + school','Other'].map((l,i)=>`<span>${l} ${money(mix[i]*plan)}</span>`).join('')}</div>`:''}</div>
   ${r.dpOut?`<p>Closing requires another ${amount(r.dpOut)}, separate from spending.</p>`:''}
   <div class="as-break"><div>${fmt('Monthly spending plan',monthly(plan))}${fmt('Household gross income',amount(r.gross))}${r.bizOverhead?fmt('Business overhead',amount(r.bizOverhead)):''}${r.preTax?fmt('Pre-tax deductions',amount(r.preTax)):''}${fmt('Income & payroll taxes',amount(r.tax))}${reserve==null?'':fmt('Projected tax less recorded payments, before future withholding',amount(reserve))}${r.sTotalGainTax>0?fmt('Estimated tax on Stripe sales',amount(r.sTotalGainTax)):''}${fmt('After-tax income incl. equity',amount(r.netTC))}${fmt('Net stock income',amount(r.netTC-r.incFull))}${fmt('Cash after spending',amount(margin))}${fmt('Net incl. stock after spending',amount(r.flowFull))}${fmt('Year-end liquid assets incl. Stripe',amount(r.liquidAssets))}${fmt('Year-end net worth '+(cockpitExRet?'ex-retirement':'incl. retirement'),amount(cpNw(r)))}
   <button data-open-year>Explore ${yr} ${icon('expand')}</button></div><div>
   <b>${upcoming?'Biggest changes from '+(yr-1):'Where to look first'}</b>
   ${upcoming&&prev?changes.slice(0,4).map(x=>fmt(label(x.k),signed(x.d)+'/yr')).join(''):complete&&over.length?over.slice(0,4).map(x=>fmt(label(x.key),signed(x.actual-x.planned)+'/mo')).join(''):'<p>'+action+'</p>'}
   ${change?'<p class="as-guide">'+change+'</p>':''}
   ${complete?'<b>'+now+' spending pace</b>'+fmt('Monthly plan',monthly(current.totEFull))+fmt('Monthly average',amount(actual.perMonth))+fmt('Budget left per month, including this month',amount(room))+fmt('At this pace by December',amount(actual.perMonth*12))+fmt('Projected vs budget',signed(actual.perMonth*12-current.totEFull)):''}
   ${openMonth?'<p>'+openMonth+'Excluded from the pace calculation.</p>':''}
   ${actual?.unmappedTotal?`<p>${amount(actual.unmappedTotal)} of ${now} spending is unmapped and included in the total.</p>`:''}
   <p>Plan figures are for the full calendar year in nominal dollars. Tracking compares verified closed months against an even monthly budget. Seasonal costs can shift the pace.</p></div></div></details>`;
  const details=section.querySelector('details');details.open=expanded;
  details.ontoggle=()=>{if(details.isConnected)storyOpen=details.open};
  const read=()=>tellStory(section,r,R,data,changes,label,now,month);
  read();
  for(const b of section.querySelectorAll('[data-chapter]'))b.onclick=()=>{chapter=b.dataset.chapter;read()};
  if(previous.length&&mix)redistribute(section.querySelector('.as-band'),previous);
  for(const b of section.querySelectorAll('[data-annual]'))b.onclick=()=>{annualChoice=Number(b.dataset.annual);yearAhead(section,R);section.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};

  section.querySelector('[data-spend]').onclick=()=>experienceUtility('today','spending');
  section.querySelector('[data-open-year]').onclick=()=>lifeOpenYear(yr);
 }



 // A rule-based reading of the selected case. The current budget always uses
 // closed months, independently of which year is open in the annual detail.
 function briefingData(R,spend,p,now,month){
  const data=annualData(R,spend,p,null,now,month);
  const {current,actual,complete,room}=data;
  const next=R.find(r=>r.yr===now+1);
  const horizon=R.filter(r=>r.yr>=now&&r.yr<=now+1);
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
  const planned=!gap&&(!complete||(mo>=9&&next&&!['above','exceeded'].includes(status)));
  let title,body;
  if(gap){
   title=`A projected funding gap in ${gap.yr}`;
   body=`The plan ends ${gap.yr} short by ${exact(-gap.liq)} after modeled sales and withdrawals.${gap.dpOut?' Closing costs and the down payment require '+exact(gap.dpOut)+' that year.':''}`;
  }else if(planned){
   const cash=FamilyAdvice.cash(P,focus);
   title=cash.extra&&cash.margin>0&&!cash.closing?`What’s left after childcare in ${focus.yr}?`:cash.title;
   body=cash.extra&&cash.margin>0&&!cash.closing?
     `Your paychecks cover the year’s spending, including ${cash.care.months===1?'one month':cash.care.months+' months'} of childcare. That leaves ${exact(cash.margin)} before stock, or ${exact(cash.monthly)} a month on average. An extra month of care at ${exact(cash.extra)} would ${cash.margin>=cash.extra?'leave '+exact(cash.margin-cash.extra)+' for the year.':'put you '+exact(cash.extra-cash.margin)+' over cash pay.'}`:cash.story;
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
  const link=planned?'Explore with Advisor':action==='funding'?'Inspect '+gap.yr:action==='spending'?'Review spending':action==='tender'?'Feb '+tender.yr+' Stripe tender':action==='home'?'Check '+home.yr+' home purchase':'Open '+focus.yr+' budget';
  const item=(label,v)=>`<div><span>${label}</span><strong>${v}</strong></div>`;
  const rail=el.querySelector('.cf-copy');
  rail.innerHTML=`<div class="cf-date">${_demoMode?'Demo · ':''}Family briefing &nbsp; / &nbsp; ${period}</div>
    <h2>${esc(title)}</h2><p>${esc(body)}</p>
    <div class="cf-actions"><button data-review="${action}">${link} ${icon('expand')}</button><button data-evidence aria-expanded="false" aria-controls="cf-proof">See the numbers</button></div>`;
  const proof=el.querySelector('#cf-proof');
  proof.innerHTML=`<div class="cf-facts">${gap?
    item('First shortfall',gap.yr)+item('Unfunded spending',exact(-gap.liq))+item('Closing',exact(gap.dpOut||0)):!planned&&complete?
    item('Spent through '+through,exact(actual.total))+item('Budget / month',exact(current.totEFull/12))+item('Actual / month',exact(actual.perMonth))+item(room<0?'Over annual plan':'Budget remaining',exact(Math.abs(current.totEFull-actual.total))):
    item(focus.yr+' net cash pay',exact(focus.incFull))+item('Planned spending',exact(focus.totEFull))+item('Cash after spending',exact(focus.incFull-focus.totEFull))}</div>
    ${planned&&complete?`<p>Through ${through}, ${now} spending averaged ${exact(actual.perMonth)} a month against a budget of ${exact(current.totEFull/12)}.</p>`:''}
    ${!complete?`<p>${esc(coverageText(d,now,mo))}</p><button class="cf-ledger">Review ${now} spending ↗</button>`:''}
    <p>${complete?`${actual.months} verified ${actual.months===1?'month':'months'} from Monarch compared with an even monthly budget. The open month is excluded.${actual.unmappedTotal?' Includes '+exact(actual.unmappedTotal)+' uncategorized spending.':''}`:'Full-year estimates from the selected plan. Only complete, closed months count toward spending pace.'} Cash pay excludes stock. ${focus.dpOut?'Home closing expenses are separate. ':''}Figures use nominal dollars.</p>
    ${home?`<p>${home.yr} home purchase · ${exact(home.dpOut)} at closing. Projected year-end liquid assets of ${exact(home.liquidAssets)} include ${exact(home.sEnd)} in vested Stripe.</p>`:''}
    ${tender?`<p>February ${tender.yr} tender · ${P.stripeGrants?.prices?.[tender.yr]?.grant>0?'The recorded grant price overrides the tender for May.':'The tender price determines estimated May shares on '+exact(tender.sGross)+' of planned stock income.'}</p>`:''}`;
  proof.hidden=!proofOpen;
  const evidence=rail.querySelector('[data-evidence]');
  const sync=()=>{evidence.setAttribute('aria-expanded',String(!proof.hidden));evidence.textContent=proof.hidden?'See the numbers':'Hide the numbers'};
  sync();evidence.onclick=()=>{proofOpen=!proofOpen;proof.hidden=!proofOpen;sync()};
  proof.querySelector('.cf-ledger')?.addEventListener('click',()=>experienceUtility('today','spending'));
  rail.querySelector('[data-review]').onclick=()=>{
   if(planned){advFocusYear=focus.yr;advSection='advice';advTopic='cash';experienceUtility('advisor');return}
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
 // The daily brief always refers to the household baseline. Draft scenarios
 // and the fictional demo must never become visit checkpoints.
 let reviewCache=null,reviewPending=false,reviewTime=0,reviewOpen=false,seenDay='';
 function officePanel(host,watch){
  if(_demoMode||!_planLoaded)return;
  const container=document.createElement('div');
  container.className='office-panel'+(watch?' office-watch':'');
  if(watch)host.querySelector('.wl-coverage')?.after(container);else host.append(container);
  function paint(){
   if(_demoMode||!container.isConnected)return;
   const d=reviewCache;
   if(!d){container.textContent='Checking the daily review…';return}
   const fmt=t=>t?PlannerTime.formatTime(t):'No record yet';
   const date=t=>PlannerTime.formatDate(t,{month:'short',day:'numeric'});
   const live=d.live&&Date.now()-Date.parse(d.checked)<=36*3600000&&PlannerTime.year(d.day)===PlannerTime.year();
   const changes=live?d.changes:[],ideas=live?d.ideas:[];
   const label=!live?'Daily review unavailable':d.previous?'Since '+date(d.previous):'Daily review';
   const lead=!live?'Check the latest sync':d.warnings?d.warnings+' '+(d.warnings===1?'item':'items')+' flagged at the daily check':
    changes[0]?.title||(d.partial||d.limits.length?'Some checks need data':ideas[0]?.title||(d.previous?'No material change detected':'Your first comparison starts here'));
   const link={stripe:'Explore Stripe',overview:'Review accounts',inputs:'Plan assumptions',budget:'View budget',spending:'Review spending',watch:'Open Watchlist'};
   const card=x=>`<article><small>${esc(x.type||'Since your visit')}</small><h4>${esc(x.title)}</h4><p>${esc(x.text)}</p><button data-office-go="${esc(x.open)}">${esc(link[x.open]||'Review')} ↗</button></article>`;
   const status=d.failed?'Unable to check monitoring':!live?'Check overdue or unavailable':d.readLatest?'Latest check read':!d.read?'Awaiting first recorded read':d.overdue?'No read in 36 hours':'Awaiting latest read';
   const receipt=`<div class="office-receipt"><div><b>Daily check</b>${esc(fmt(d.checked))}</div><div><b>Authenticated feed read</b>${esc(fmt(d.read))}</div>
     <div><b>${status}</b>A read confirms access. Reader identity and notification delivery are unverified.</div></div>`;
   const items=[...changes,...ideas];
   const notes=live?[(d.plan==='base'?'Base case':'Live plan')+' · '+date(d.day)+(d.previous?' compared with '+date(d.previous):'. Changes will appear after your next visit on a different review day.'),
    ...(d.partial?['Some data is incomplete. Review coverage in Watchlist.']:[]),...d.limits]:['No current comparison. Check the account sync and try again.'];
   container.innerHTML=watch?receipt:`<details ${reviewOpen?'open':''}><summary><small>${esc(label)}</small><strong>${esc(lead)}</strong><span>${ideas.length?ideas.length+' '+(ideas.length===1?'idea':'ideas'):'Details'} <i>+</i></span></summary>
    <div class="office-body"><div class="office-meta">${esc(notes.join(' '))}</div>
    ${items.length?`<div class="office-notes">${items.map(card).join('')}</div>`:''}
    ${receipt}<button data-office-go="watch">Open Watchlist ↗</button></div></details>`;
   const fold=container.querySelector('details');
   if(fold)fold.ontoggle=()=>{if(fold.isConnected)reviewOpen=fold.open};
   for(const b of container.querySelectorAll('[data-office-go]'))b.onclick=()=>{
    const key=b.dataset.officeGo;
    if(key==='inputs'){_collapsedSections.delete('norm');buildControls();experienceUtility('inputs');return}
    if(key==='stripe'){experienceUtility('stripe');return}
    if(key==='budget')_budgetYear=PlannerTime.year();
    experienceUtility('today',key);
   };
  }
  async function refresh(){
   if(!container.isConnected||_demoMode||document.hidden||reviewPending)return;
   const seen=!watch&&activeTab==='cockpit';
   if(reviewCache&&Date.now()-reviewTime<300000&&(!reviewCache.live||!seen||seenDay===PlannerTime.day()))return;
   reviewPending=true;
   try{
    const r=await fetch('/api/office-review',{method:'POST',headers:{'Content-Type':'application/json','X-Planner-View':'overview'},body:JSON.stringify({seen}),cache:'no-store'});
    if(!r.ok)throw Error();
    const data=await r.json();
    if(_demoMode)return;
    reviewCache=data;
    if(seen&&data.live)seenDay=PlannerTime.day();
   }catch{reviewCache={failed:true}}
   finally{
    reviewTime=Date.now();reviewPending=false;
    if(!_demoMode){
     const target=document.querySelector('.office-panel');
     target?.repaint?.();
     if(target!==container&&reviewCache?.live&&!seen)target?.recheck?.();
    }
   }
  }
  container.repaint=paint;container.recheck=refresh;
  paint();refresh();
  const visible=()=>{if(!document.hidden){paint();refresh()}};
  document.addEventListener('visibilitychange',visible);
  cleanup.push(()=>document.removeEventListener('visibilitychange',visible));
 }

 function render(R){
  cleanup.forEach(f=>f());cleanup=[];
  navigation();
  if(activeTab!=='cockpit')previousMix=null;
  if(_demoMode){reviewCache=null;reviewOpen=false;seenDay=''}
  if(activeTab==='today'&&_todayView==='watch'){
   const watch=document.querySelector('.wl');
   if(watch?.querySelector('.wl-coverage'))officePanel(watch,true);
  }
  if(activeTab==='cockpit'){
   const root=document.querySelector('.cockpit');
   if(!root?.querySelector('.cp-position')||!R?.length)return;
   cleanup.push(()=>{storyWorker?.terminate();storyWorker=null});
   position(root,R);
   const hero=document.createElement('section');
   hero.className='cf-hero';hero.setAttribute('aria-label','Family briefing');
   hero.innerHTML=`<div class="cf-scene">${ridge()}<div class="cf-copy"></div></div><div id="cf-proof" hidden></div>`;
   root.querySelector('[data-tense=now]').before(hero);
   briefing(hero,R);officePanel(hero,false);chart(root,R);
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
