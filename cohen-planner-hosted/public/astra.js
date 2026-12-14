'use strict';
// Presentation and temporary projections share the live plan's annual engine.
const Astra=(()=>{
 const money=(v,exact=false)=>UI.money(v,{exact});
 const signed=v=>UI.money(v,{signed:true});
 const esc=UI.escapeHtml;
 const mark=`<svg viewBox="0 0 42 42" class="as-mark" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.55">${[0,60,120].map(a=>`<ellipse cx="21" cy="21" rx="8" ry="19" transform="rotate(${a} 21 21)"/>`).join('')}</g><circle cx="21" cy="21" r="2.6" fill="currentColor"/></svg>`;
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
 let cleanup=[],year=null,target=5e6,metric='nw',draft=null,identity='',paused=reduced.matches;
 function navigation(){
  const rail=document.querySelector('.tabs');
  const logo=rail.querySelector('.ex-rail-label');
  logo.innerHTML=mark+'<b>ASTRA</b>';logo.classList.add('as-logo');
  rail.querySelectorAll('[role=tab]').forEach(btn=>{const svg=btn.querySelector('svg');if(svg&&paths[btn.dataset.tab])svg.outerHTML=icon(btn.dataset.tab)});
  rail.querySelector('.ex-rail-secondary').textContent='Portfolio & tools';
  const h=document.querySelector('.brand h1');
  const titles={cockpit:'Overview',projection:'Future',today:['budget','spending'].includes(_todayView)?'Spending':'Accounts',home:'Decisions',inputs:'Assumptions',advisor:'Advisor',stripe:'Stripe equity'};
  h.innerHTML=`<span>Cohen Family</span><i>/</i>${titles[activeTab]||'Planner'}`;
  h.setAttribute('aria-label','Cohen Family · '+titles[activeTab]);
  const mobile=document.querySelector('.hdr-right');
  if(!mobile.querySelector('.as-mobile'))mobile.insertAdjacentHTML('afterbegin',`<button class="as-mobile" aria-label="Jump to a view" onclick="openPalette()">${mark}</button>`);
 }
 // A loop of light, built from individual phase-shifted curves with a slowly rotating camera.
 function orbit(canvas){
  const ctx=canvas.getContext('2d'),area=canvas.parentElement;
  let w,h,raf=0,last=0,tx=0,ty=0,px=0,py=0,visible=true;
  const button=area.querySelector('.as-motion');
  if(!ctx){button.remove();return}
  const toggle=()=>{button.innerHTML=icon(paused?'play':'pause');button.setAttribute('aria-label',paused?'Animate light field':'Pause light field')};
  toggle();
  const {sin,cos,PI}=Math,tau=2*PI;
  const stars=Array.from({length:180},(_,i)=>[.5+sin(i*421.33)*.49,.5+sin(i*58.134)*.49,.35+.5*sin(71*i)**2]);
  function paint(t){
   if(!w||!h)return;
   px+=(tx-px)*.075;py+=(ty-py)*.075;
   ctx.clearRect(0,0,w,h);
   ctx.save();ctx.translate(w*.55,h*.51);
   const scale=Math.min(h*.41,w*.275);
   ctx.globalCompositeOperation='lighter';
   for(const [x,y,r] of stars){
    ctx.fillStyle='rgba(157,201,255,'+(.28+.19*sin(54*x+t))+')';
    ctx.fillRect((x-.55)*w,(y-.51)*h,r*1.5,r*1.5);
   }
   ctx.rotate(-.27+px*.11);
   ctx.scale(scale,scale);
   const haze=ctx.createRadialGradient(0,0,.28,0,0,1.65);
   haze.addColorStop(0,'#10133400');haze.addColorStop(.42,'#11537862');haze.addColorStop(1,'#0b1f6600');
   ctx.fillStyle=haze;ctx.fillRect(-2,-2,4,4);
   const spectrum=ctx.createLinearGradient(-1,-.55,1,.45);
   ['#3169ed','#39ffe0','#baf9ff','#379ff9','#936aff','#ffc3ee'].forEach((c,i)=>spectrum.addColorStop(i/5,c));
   ctx.strokeStyle=spectrum;
   const tilt=.6+.14*sin(.43*t)+py*.2;
   const strands=w<400?64:105;
   for(let j=0;j<strands;j++){
    const v=tau*j/strands,sv=sin(v),cv=cos(v);
    ctx.beginPath();
    for(let i=0;i<=154;i++){
     const a=tau*i/154,u=3*a+t*.38+.65*sv,rad=.94+.12*cos(u)+.28*cv+.075*sin(2*a-v+t*.4);
     const x=rad*cos(a),y=tilt*rad*sin(a)+.24*sv+.16*sin(2*a+.65*t+cv)+.09*cos(u);
     if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.closePath();ctx.lineWidth=(j%7===0?1.03:.59)/scale;
    ctx.globalAlpha=.13+.25*(.5+.5*cos(v+t*.55))**4;ctx.stroke();
   }
   for(let j=0;j<3;j++){
    const rx=1.62+j*.19,ry=.28+.12*j,ang=-.06+j*.28,theta=t*.19+j*2.3;
    ctx.save();ctx.rotate(ang);
    ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,tau);ctx.lineWidth=.7/scale;ctx.globalAlpha=.36;ctx.stroke();
    ctx.globalAlpha=1;ctx.fillStyle='#c6f9ff';ctx.shadowColor='#23e9fa';ctx.shadowBlur=10;
    ctx.beginPath();ctx.arc(rx*cos(theta),ry*sin(theta),2.4/scale,0,tau);ctx.fill();ctx.restore();
   }
   ctx.restore();
  }
  function loop(ms){
   if(paused||!visible||!canvas.isConnected)return;
   if(ms-last>=(w<400?64:48)){paint(ms*.001);last=ms}
   raf=requestAnimationFrame(loop);
  }
  function resume(){cancelAnimationFrame(raf);if(visible&&!paused)raf=requestAnimationFrame(loop)}
  const size=new ResizeObserver(()=>{
   w=canvas.clientWidth;h=canvas.clientHeight;
   const d=Math.min(2,window.devicePixelRatio||1);
   canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);paint(paused?1:performance.now()*.001);
  });size.observe(canvas);
  const io=new IntersectionObserver(([en])=>{visible=en.isIntersecting;resume()});io.observe(canvas);
  area.onpointermove=e=>{const b=area.getBoundingClientRect();tx=(e.clientX-b.x)/b.width-.5;ty=(e.clientY-b.y)/b.height-.5};
  area.onpointerleave=()=>{tx=ty=0};
  button.onclick=()=>{paused=!paused;toggle();resume()};
  cleanup.push(()=>{size.disconnect();io.disconnect();cancelAnimationFrame(raf)});
 }
 function position(root,rows){
  const reg=root.querySelector('[data-tense=now]'),pos=reg.querySelector('.cp-position'),wealth=pos.querySelector('.cp-wealth');
  const refresh=root.querySelector('.cp-heading button');
  refresh.addEventListener('click',()=>{if(!_demoMode&&!_spendLoading)loadSpending()});
  refresh.innerHTML=icon('refresh');refresh.title='Refresh balances';refresh.setAttribute('aria-label','Refresh balances');
  const source=reg.querySelector('.cp-source');
  source.append(refresh);
  const now=rows.find(r=>r.yr===PlannerTime.year())||rows[0];
  const hero=wealth.querySelector('#cp-hero');
  const value=hero.dataset.source==='observed'?_ovw.summary.netWorth-(cockpitExRet?Number(_ovw.summary.byClass?.retirement?.total)||0:0):deflate(cpNw(now),now.yr);
  if(Number.isFinite(value))hero.textContent=money(value,true);
  const stage=document.createElement('div');stage.className='as-sky';
  stage.innerHTML=`<canvas aria-hidden="true"></canvas><button class="as-motion"></button>`;
  const metrics=pos.querySelector('.cp-metrics'),cash=metrics.children[1],stripe=metrics.children[2];
  const retirement=Array.from(reg.querySelectorAll('.so-position-detail .cp-metric')).find(el=>el.querySelector('span')?.textContent==='Retirement');
  if(retirement){
   metrics.append(retirement);
   const extra=reg.querySelector('.so-position-detail');
   if(!extra.children.length)extra.closest('details')?.remove();
  }
  if(cash&&stripe){metrics.prepend(cash,stripe)}
  const ordered=[cash,stripe,retirement,Array.from(metrics.children).find(el=>el.querySelector('span')?.textContent==='Monthly cash margin')].filter(Boolean);
  ordered.forEach((el,i)=>{
   metrics.append(el);el.querySelector('strong').insertAdjacentHTML('afterend',icon('expand'));
   el.classList.add('as-stat');el.style.setProperty('--signal',['#59e5db','#ad9cff','#81b6ff','#ffcd8c'][i]);
   const detail=el.querySelector('small');
   if(detail)el.title=detail.textContent;
  });
  if(retirement)retirement.querySelector('span').textContent=cockpitExRet?'Retirement · excluded':'Retirement';
  const margin=ordered.at(-1);
  if(margin?.querySelector('small'))margin.querySelector('span').textContent=now.yr+' cash margin / mo';
  wealth.querySelector('.cp-eyebrow').textContent=hero.dataset.source==='observed'?'Net worth':'Projected net worth · Dec '+now.yr;
  stage.append(wealth);pos.prepend(stage);wealth.append(source);orbit(stage.querySelector('canvas'));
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
  const value=r=>deflate(metric==='nw'?cpNw(r):metric==='cash'?r.incFull-r.totEFull:r.liq,r.yr);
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
    grid+=`<text x="0" y="${y(v)+4}">${money(Math.round(v))}</text><path stroke="${v===0?'#47536a':'#293449'}" stroke-dasharray="${v===0?'':'3 5'}" d="M48 ${y(v)} H${w-12}"/>`;
   }
   const ticks=Math.min(R.length-1,w<410?3:6);
   for(let i=0;i<=ticks;i++){
    const j=Math.round((R.length-1)*i/(ticks||1));
    grid+=`<text text-anchor="${i===ticks?'end':'middle'}" x="${x(j)}" y="${h-6}">${R[j].yr}</text>`;
   }
   const path=(d,color,dashed)=>`<path d="${d}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dashed?'6 5':'none'}" fill="none"/>`;
   plot.setAttribute('viewBox',`0 0 ${w} ${h}`);
   plot.innerHTML=`<defs><linearGradient id="asArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#41e3d5" stop-opacity=".32"/><stop offset="1" stop-color="#42c0ff" stop-opacity=".015"/></linearGradient></defs>${grid}<path d="${shade}" fill="url(#asArea)"/>${path(main,'#62e7dd',false)}${dirty?path(line(alt),'#be9aff',true):''}<g class="as-pointer"></g>`;
   guide=()=>{
    const index=year-first;
    const dot=(v,c)=>`<circle cy="${y(v)}" r="10" fill="${c}" opacity=".18"/><circle cy="${y(v)}" r="4.5" fill="${c}" stroke="#101823" stroke-width="1.5"/>`;
    el('.as-pointer').innerHTML=`<g transform="translate(${x(index)},0)"><line y1="6" y2="${h-27}" stroke="#a4bee6" opacity=".65" stroke-dasharray="3 4"/>${dot(base[index],'#65ffe9')}${dirty?dot(alt[index],'#ceafff'):''}</g>`;
   };
   read();
  }
  function read(){
   const row=R[year-first],preview=B[year-first],v=value(row),d=value(preview)-v;
   el('#as-plan').textContent=year+' · Plan';
   el('#as-val').textContent=money(v);
   el('#as-val').title=money(v,true);
   el('#as-alt').hidden=!dirty;
   el('#as-alt b').textContent=money(value(preview));
   el('.as-sim>p').textContent=dirty?year+' '+names[metric].toLowerCase()+' · '+signed(d)+' vs plan':'Slide to compare · Preview only';
   el('#as-alt b').title=money(value(preview),true);
   el('#as-inspect').innerHTML=year+' '+icon('expand');
   el('#as-caption').textContent=(dirty?signed(d)+' · ':'')+(metric==='nw'?cockpitExRet?'Excl. retirement':'Incl. retirement':metric==='cash'?'Annual cash pay less spending':'Cash + taxable');
   el('#as-dollars').textContent=period();
   scrub.value=year;scrub.setAttribute('aria-valuetext',year+' '+names[metric]+' '+money(v,true)+(dirty?', preview '+money(value(preview),true):''));
   all('[data-year]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.year==year));
   guide?.();
  }
  function select(y){year=y;read()}
  function stop(){clearInterval(playing);playing=0;el('#as-play').innerHTML=icon('play');el('#as-play').setAttribute('aria-label','Play through years')}
  el('#as-play').onclick=()=>{
   if(playing){stop();return}
   if(year===last)select(first);
   el('#as-play').innerHTML=icon('pause');el('#as-play').setAttribute('aria-label','Pause');
   playing=setInterval(()=>{if(year<last)select(year+1);if(year>=last)stop()},480);
  };
  scrub.oninput=()=>{stop();select(+scrub.value)};
  el('#as-inspect').onclick=()=>lifeOpenYear(year);
  el('#as-dollars').onclick=()=>toggleInflation();
  all('[data-series]').forEach(b=>b.onclick=()=>{metric=b.dataset.series;update(false)});
  const events=PlannerDecisions.milestones(P,R).filter(x=>x.kind==='home'||x.label.startsWith('Peak')||x.label.startsWith('Baby'));
  const lowest=R.reduce((a,b)=>a.liq<=b.liq?a:b);
  events.push({yr:lowest.yr,label:'Lowest liquidity'});
  el('.as-dates').innerHTML=events.sort((a,b)=>a.yr-b.yr).map(e=>`<button data-year="${e.yr}">${esc(e.label.replace('Move into your home','Home purchase').replace(' arrives',''))} <b>${e.yr}</b></button>`).join('');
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
  cleanup.push(()=>{clearInterval(playing);cancelAnimationFrame(frame);resize.disconnect()});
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
  section.innerHTML=`<div class="as-top"><h2>Year ahead</h2><div class="as-tabs">${choices.map(x=>`<button data-annual="${x.yr}" aria-pressed="${yr===x.yr}">${x.yr}</button>`).join('')}</div></div>
   <div class="as-year-body"><div class="as-year-plan"><div class="as-kicker">${yr} plan ${personal.length?' · '+personal.join(' · '):'· Full year'}</div>
   <div class="as-annual-fig" data-negative="${r.flowFull<0}">${fmt('Net cash pay',money(r.incFull))}${fmt('Spending',money(plan))}${fmt('Net incl. stock',signed(r.flowFull))}</div>
   <div class="as-band" aria-hidden="true">${[r.hFull+r.upkeepFull,r.tuFull+r.ccFull,plan-r.hFull-r.upkeepFull-r.tuFull-r.ccFull].map((v,i)=>`<i style="flex:${Math.max(0,v)}"></i>`).join('')}</div>
   <div class="as-band-key">${['Home','Care + school','Other'].map((l,i)=>`<span>${l} ${money([r.hFull+r.upkeepFull,r.tuFull+r.ccFull,plan-r.hFull-r.upkeepFull-r.tuFull-r.ccFull][i])}</span>`).join('')}</div></div>${upcoming?main+tracking:tracking+main}</div>
   ${cashClosing?`<p class="as-issue">Home closing · ${amount(cashClosing)} separate from spending.</p>`:''}
   <details><summary>${yr} breakdown & next steps</summary>
   <div class="as-break"><div>${fmt('Monthly spending plan',monthly(plan))}${fmt('Household gross income',amount(r.gross))}${r.bizOverhead?fmt('Business overhead',amount(r.bizOverhead)):''}${r.preTax?fmt('Pre-tax deductions',amount(r.preTax)):''}${fmt('Income & payroll taxes',amount(r.tax))}${fmt('After-tax income incl. equity',amount(r.netTC))}${fmt('Net stock income',amount(r.netTC-r.incFull))}${fmt('Cash after spending',amount(margin))}${fmt('Net incl. stock after spending',amount(r.flowFull))}${fmt('Year-end net worth '+(cockpitExRet?'ex-retirement':'incl. retirement'),amount(cpNw(r)))}
   <button data-open-year>Explore ${yr} ${icon('expand')}</button></div><div>
   <b>${upcoming?'Biggest changes from '+(yr-1):'Where to look first'}</b>
   ${upcoming&&prev?changes.slice(0,4).map(x=>fmt(label(x.k),signed(x.d)+'/yr')).join(''):complete&&over.length?over.slice(0,4).map(x=>fmt(label(x.key),signed(x.actual-x.planned)+'/mo')).join(''):'<p>'+action+'</p>'}
   ${change?'<p class="as-guide">'+change+'</p>':''}
   ${complete?'<b>'+now+' spending pace</b>'+fmt('Monthly plan',monthly(current.totEFull))+fmt('Monthly average',amount(actual.perMonth))+fmt('Budget left per month, including this month',amount(room))+fmt('At this pace by December',amount(actual.perMonth*12))+fmt('Projected vs budget',signed(actual.perMonth*12-current.totEFull)):''}
   ${openMonth?'<p>'+openMonth+'Excluded from the pace calculation.</p>':''}
   ${actual?.unmappedTotal?`<p>${amount(actual.unmappedTotal)} of ${now} spending is unmapped and included in the total.</p>`:''}
   <p>Plan figures are for the full calendar year in nominal dollars. Tracking compares verified closed months against an even monthly budget. Seasonal costs can shift the pace.</p></div></div></details>`;
  for(const b of section.querySelectorAll('[data-annual]'))b.onclick=()=>{annualChoice=Number(b.dataset.annual);yearAhead(section,R);section.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};
  section.querySelector('[data-budget]').onclick=()=>{_budgetYear=yr;experienceUtility('today','budget')};
  section.querySelector('[data-spend]').onclick=()=>experienceUtility('today','spending');
  section.querySelector('[data-open-year]').onclick=()=>lifeOpenYear(yr);
 }


 function render(R){
  cleanup.forEach(f=>f());cleanup=[];
  navigation();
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
 return {render,trial,annualData,refreshYear(){const el=document.querySelector(".as-year");if(el)yearAhead(el,run(P).R)}};
})();
