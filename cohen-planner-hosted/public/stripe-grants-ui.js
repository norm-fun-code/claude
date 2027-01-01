'use strict';
let stripeWorkspace='overview';
// Fields the reader enters in billions and the model stores in dollars.
const STRIPE_BILLIONS=['referenceValuation','valuationCeiling'];
function stripeWorkspaceSet(view){if(view==='income'){experienceOpenCompensation();return;}stripeWorkspace=['overview','matrix','prices','assumptions'].includes(view)?view:'overview';render();}
function stripeWorkspaceNav(){return `<nav class="sg-nav" aria-label="Stripe workspace">${[['overview','Position'],['matrix','Valuation matrix'],['prices','Valuation path'],['assumptions','Assumptions']].map(([v,l])=>`<button class="${stripeWorkspace===v?'active':''}" aria-current="${stripeWorkspace===v?'page':'false'}" onclick="stripeWorkspaceSet('${v}')">${l}</button>`).join('')}<button class="sg-comp-shortcut" onclick="experienceOpenCompensation()">Edit compensation ↗</button></nav>`;}
function normCompensationHtml(){
  const sy=P.planStartYear||2026,ey=Math.min(P.planEndYear||2058,2037);
  return `<section class="sc">${P.optimisticVestShare?'<p>Base cash pay · Half of stock repriced over eight quarters.</p>':''}<div class="sg-table-wrap"><table><thead><tr><th>Year</th><th title="Salary, bonus and cash awards">Cash compensation</th><th title="Gross stock compensation at vesting">Stock at vesting</th><th>Total</th></tr></thead><tbody>${Array.from({length:ey-sy+1},(_,i)=>{const n=normComp(P,i),face=P.optimisticVestShare?nominalNormComp(P,i):n;return `<tr><th scope="row">${sy+i}</th>${['cash','stock'].map(k=>`<td><input id="sg-comp-${k}-${sy+i}" type="number" min="0" step="any" aria-label="${sy+i} ${k} compensation" value="${Math.round(face[k])}" ${P.optimisticVestShare&&k==='cash'?'readonly':''} onchange="stripeManualSet(${sy+i},'${k}',this.value)"></td>`).join('')}<td id="sg-total-${sy+i}">${fmt(n.cash+n.stock)}</td></tr>`;}).join('')}</tbody></table></div><p class="sg-note">From 2038 onward, growth rates apply.</p></section>`;
}
function experienceOpenCompensation(){
  _collapsedSections.delete('norm');
  setTab('inputs');
  document.getElementById('normCompensationSection')?.scrollIntoView({block:'start',behavior:'smooth'});
}
function stripeGrantIntro(){return '';}
// Put 2037 onward (the years after the eleven explicit ones) back on the growth assumptions: forget every
// figure typed into those rows, so they follow the last explicit year at the cash and stock growth rates again.
let _laterBackup=null;
function stripeManualClear(){
  if(P.optimisticVestShare){showToast('Optimistic cash follows Base. Edit its stock face values in the table.','green');return;}
  const had=P.stripeManualLater||{},n=Object.keys(had).length;
  if(!n)return;
  const from=(P.planStartYear||2026)+11;
  if(!showConfirm(`Go back to the growth assumptions for ${from} onward?\n\nThe ${n} figure${n===1?'':'s'} you typed in those years will be dropped. Years ${from} on will grow from the last year in the table at your growth rates.`))return;
  _laterBackup=had;
  delete P.stripeManualLater;
  markDirty();buildControls();savePlannerState();render();
  showToast(`${from}+ now follows your assumptions. Undo is in Plan assumptions → Norm’s compensation until you reload.`,'green');
}
function stripeManualRestore(){
  if(!_laterBackup)return;
  P.stripeManualLater=_laterBackup;_laterBackup=null;
  markDirty();buildControls();savePlannerState();render();
}
function stripeManualSet(year,key,value){
  if(P.optimisticVestShare&&key==='cash')return;
  if(value.trim()===''||!Number.isFinite(Number(value))||Number(value)<0){showToast('Enter a non-negative annual amount.','red');return;}
  const i=year-(P.planStartYear||2026), n=Number(value);
  if(i<11)P['norm'+(key==='cash'?'Cash':'Stock')+'Y'+i]=n;
  else P.stripeManualLater={...P.stripeManualLater,[year]:{...(P.optimisticVestShare?nominalNormComp(P,i):normComp(P,i)),[key]:n}};
  markDirty();if(activeTab!=='inputs')buildControls();savePlannerState();
  // Deliberately NOT render(). This fires on blur, once per cell, while you are working
  // down a column of thirty-three years — and a full re-render replaces the table, which
  // threw away its scroll position and the focus Tab had just moved on to. Every figure the
  // edit changes is updated in place instead; the rest of the app re-renders on the next
  // tab change, which is the first time any of it is on screen.
  stripeRefreshComp();
}
// A later year's amounts can be derived from an earlier one, so one edit can move many rows.
// Every row is refreshed, except a field the reader is currently typing into.
function stripeRefreshComp(){
  const sy=P.planStartYear||2026, ey=P.planEndYear||2058;
  for(let y=sy;y<=ey;y++){
    const n=normComp(P,y-sy),face=P.optimisticVestShare?nominalNormComp(P,y-sy):n;
    const tot=document.getElementById('sg-total-'+y);
    if(tot)tot.textContent=fmt(n.cash+n.stock);
    for(const k of ['cash','stock']){
      const el=document.getElementById(`sg-comp-${k}-${y}`);
      if(el&&el!==document.activeElement)el.value=Math.round(face[k]);
    }
  }
}
function stripeGrantSet(key,value){
  const raw=value===''?null:Number(value);
  if(raw!==null&&(!Number.isFinite(raw)||raw<0||(key==='priceYear'&&(!Number.isInteger(raw)||raw<2000||raw>2100)))){showToast('Enter a valid non-negative value.','red');return;}
  // Valuations are entered and shown in billions; the model works in dollars.
  const n=raw!==null&&STRIPE_BILLIONS.includes(key)?raw*1e9:raw;
  const previous=P.stripeGrants?.referenceValuation;
  P.stripeGrants={...StripeGrants.setup(P),...P.stripeGrants,enabled:false,[key]:n};
  // Preserve shares per dollar of company valuation when changing the forecast.
  const old=P.stripeGrants;
  if(key==='referenceValuation'&&n>0&&previous>0&&old.matrixSharePrice?.year===old.priceYear&&StripeGrants.pendingTender(P)){
    old.matrixSharePrice={...old.matrixSharePrice,price:old.matrixSharePrice.price*n/previous};
  }
  // A saved valuation override for the rolled year must follow the editor.
  const c=P.stripeGrants;
  if(key==='referenceValuation'&&c.prices?.[c.priceYear]?.valuation>0){
    c.prices={...c.prices,[c.priceYear]:{...c.prices[c.priceYear],valuation:n}};
  }
  // Relative prices suffice for a valuation path; manual compensation needs no share price.
  if(!(P.stripeGrants.referenceTender>0))P.stripeGrants.referenceTender=1;
  markDirty();savePlannerState();
  render();
}
// Update derived cells and charts without replacing the active editor.
// A live input handles Tab, stepper repeats and the on-screen keyboard itself.
function stripePatch(live,next){
  if(live.nodeType!==next.nodeType||live.nodeName!==next.nodeName||live.id!==next.id){
    live.replaceWith(next);return;
  }
  if(live.nodeType!==1){
    if(live.nodeValue!==next.nodeValue)live.nodeValue=next.nodeValue;
    return;
  }
  if(live.localName==='svg'){
    if(!live.isEqualNode(next))live.replaceWith(next);
    return;
  }
  for(const a of Array.from(live.attributes)){
    if(a.name!=='open'&&!next.hasAttribute(a.name))live.removeAttribute(a.name);
  }
  for(const a of next.attributes){
    if(live.getAttribute(a.name)!==a.value)live.setAttribute(a.name,a.value);
  }
  if(live.localName==='input'){
    if(live!==document.activeElement&&live.value!==next.value)live.value=next.value;
    return;
  }
  const oldChildren=Array.from(live.childNodes),children=Array.from(next.childNodes);
  children.forEach((child,i)=>{
    if(oldChildren[i])stripePatch(oldChildren[i],child);
    else live.append(child);
  });
  oldChildren.slice(children.length).forEach(child=>child.remove());
  if(live.localName==='select'&&live.value!==next.value)live.value=next.value;
}
function stripeMount(content){
  const area=document.getElementById('chartArea');
  const html=`<div class="sg-workspace" data-stripe-view="${stripeWorkspace}">${content}</div>`;
  const live=area.firstElementChild;
  if(!live||live.dataset.stripeView!==stripeWorkspace){area.innerHTML=html;return}
  const next=document.createElement('template');
  next.innerHTML=html;
  const root=next.content.firstElementChild;
  // A newly added reference valuation can insert a chart above the editor.
  // Keep the open section itself anchored and preserve horizontal table scroll.
  const anchor=live.querySelector('#sg-growth-editor[open]')||live.querySelector('.sg-calendar');
  const y=anchor?.getBoundingClientRect().top;
  const editor=live.querySelector('#sg-growth-editor');
  if(editor){
    const fresh=root.querySelector('#sg-growth-editor');
    stripePatch(editor,fresh);
    fresh.remove();
    const current=Array.from(live.children).filter(n=>n!==editor);
    const updated=Array.from(root.children);
    updated.forEach((n,i)=>current[i]?stripePatch(current[i],n):live.insertBefore(n,editor));
    current.slice(updated.length).forEach(n=>n.remove());
  }else stripePatch(live,root);
  if(anchor?.isConnected&&y<innerHeight){
    const shift=anchor.getBoundingClientRect().top-y;
    if(Math.abs(shift)>1)window.scrollBy({top:shift,behavior:'instant'});
  }
}
let stripeMatrixData, stripeMatrixChoice;
const stripeMatrixPercent=rate=>Math.round(rate*100)+'%';
const stripeMatrixShares=new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
const stripeMatrixPrice=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
function stripeMatrixSetPrice(input,year=stripeMatrixData.quoteYear){
  const price=input.valueAsNumber;
  if(input.validity.badInput||(input.value!==''&&!(Number.isFinite(price)&&price>0))){
    showToast('Enter a positive share price.','red');
    input.value=P.stripeGrants?.matrixSharePrice?.price??'';
    return;
  }
  const c={...StripeGrants.setup(P),...P.stripeGrants};
  markDirty();
  P.stripeGrants={...c,matrixSharePrice:input.value===''?null:{year,price}};
  savePlannerState();
  render();
}
const stripeMatrixWholeShares=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
function stripeMatrixBillions(value){
  return '$'+Math.round(value/1e9).toLocaleString('en-US')+'B';
}
function stripeMatrixDetail(cell,priced){
  const {year,rate,stockIncome,withholding,mayPrice,grossShares,netNewShares,yearEndPrice,yearEndValuation}=cell;
  const facts=[['Feb '+year+' tender',stripeMatrixBillions(cell.tenderValuation)],['Stock income',fmtF(stockIncome)]];
  if(priced){
    facts.push(
      ['Feb price used in May',stripeMatrixPrice.format(mayPrice)],
      ['Gross new shares',stripeMatrixShares.format(grossShares)],
      [`Net added (${stripeMatrixPercent(withholding)} withheld)`,stripeMatrixShares.format(netNewShares)],
      ['Dec share price',stripeMatrixPrice.format(yearEndPrice)],
      ['Shares held',stripeMatrixShares.format(cell.shares)]
    );
  }
  return `<div class="sg-matrix-selection">
      <h3>${year} · ${stripeMatrixPercent(rate)} CAGR</h3>
      <span><strong>${fmtF(cell.value)}</strong> at a ${stripeMatrixBillions(yearEndValuation)} valuation</span>
    </div>
    <dl>${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}
function stripeMatrixSelect(button){
  const {year,rate}=button.dataset;
  const cell=stripeMatrixData.years.find(row=>row.year===Number(year))?.cells.find(cell=>cell.rate===Number(rate));
  if(!cell)return;
  stripeMatrixChoice=cell;
  const grid=button.closest('table');
  grid.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
  button.setAttribute('aria-pressed','true');
  document.getElementById('sg-matrix-detail').innerHTML=stripeMatrixDetail(cell,stripeMatrixData.priced);
}
function stripeMatrixHtml(R){
  const firstYear=Math.max(P.planStartYear||2026,PlannerTime.year()+1);
  const lastYear=firstYear+9;
  const rows=R.at(-1)?.yr>=lastYear?R:run({...P,planEndYear:lastYear}).R;
  const matrix=StripeGrants.valuationMatrix(P,rows,firstYear,stripeVestRemaining(P));
  stripeMatrixData=matrix;
  const {priced,quoteYear,quotedPrice,referencePrice,dilution,rates,years,valuationYear,valuationBase}=matrix;
  const selected=years.find(row=>row.year===stripeMatrixChoice?.year)?.cells.find(cell=>cell.rate===stripeMatrixChoice.rate);
  const choice=selected||years.at(-1).cells[2];
  stripeMatrixChoice=choice;
  const values=years.flatMap(row=>row.cells.map(cell=>cell.value));
  const low=Math.min(...values), high=Math.max(...values);
  function matrixCell(cell){
    const equity=fmt(cell.value);
    const valuation=stripeMatrixBillions(cell.yearEndValuation);
    const shares=priced?stripeMatrixWholeShares.format(cell.shares)+' shares':'';
    const level=Math.round(8*Math.sqrt((cell.value-low)/(high-low||1)));
    const label=[cell.year,stripeMatrixPercent(cell.rate)+' CAGR',equity+' equity',valuation+' Stripe valuation',shares].filter(Boolean).join(', ');
    return `<td>
      <button type="button" data-year="${cell.year}" data-rate="${cell.rate}" data-level="${level}"
        aria-label="${label}" aria-pressed="${cell===choice}" aria-controls="sg-matrix-detail" onclick="stripeMatrixSelect(this)">
        <strong>${equity}</strong>
        <span class="sg-company-value">${valuation}</span>
        ${priced?`<small>${shares}</small>`:''}
      </button>
    </td>`;
  }
  return `<section class="sc sg-matrix" aria-labelledby="sg-matrix-title">
    <div class="sg-matrix-head">
      <div>
        <h2 id="sg-matrix-title">Stripe equity at year-end</h2>
        <p id="sg-matrix-method">May shares use February’s tender. December includes further growth · <strong>Your stake</strong>${priced?', Stripe’s valuation and shares held':' and Stripe’s valuation'}.</p>
      </div>
      <label class="sg-field"><span>Feb ${quoteYear} share price</span>
        <span class="sg-matrix-input">$<input type="number" id="sg-matrix-price" min="0.01" step="any" inputmode="decimal" value="${quotedPrice??''}" placeholder="${referencePrice==null?'Enter price':referencePrice.toFixed(2)}" onchange="stripeMatrixSetPrice(this)"></span>
      </label>
    </div>
    <div class="sg-table-wrap sg-matrix-scroll" tabindex="0" role="region" aria-label="Stripe valuation matrix">
      <table aria-labelledby="sg-matrix-title" aria-describedby="sg-matrix-method">
        <thead><tr><th scope="col">CAGR</th>${years.map(({year})=>`<th scope="col">${year}</th>`).join('')}</tr></thead>
        <tbody>${rates.map((rate,index)=>`<tr>
          <th scope="row">${stripeMatrixPercent(rate)}</th>
          ${years.map(({cells})=>matrixCell(cells[index])).join('')}
        </tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="sg-matrix-detail" id="sg-matrix-detail" aria-live="polite" aria-atomic="true">${stripeMatrixDetail(choice,priced)}</div>
    <div class="sg-matrix-foot">
      <button type="button" onclick="stripeWorkspaceSet('prices')">Feb ${valuationYear} valuation · ${stripeMatrixBillions(valuationBase)} · ${matrix.assumedValuation?'assumed':'plan'}</button>
      <details>
        <summary>How it’s calculated</summary>
        <p>Each row uses its own fixed CAGR for Stripe’s valuation. Annual stock income ÷ the February tender price estimates gross shares in May. Growth after February affects the modeled December value only. You keep all shares after withholding${dilution>0?`. The share price reflects ${Number((dilution*100).toFixed(2))}% annual dilution`:''}. Your year-end stake equals total shares held × year-end share price.</p>
      </details>
    </div>
    ${priced?'':'<p class="sg-matrix-missing">Enter the February share price to see share counts and implied May prices.</p>'}
  </section>`;
}
let stripeTenderYear=null;
function stripeTenderChange(input){
  if(!input.checkValidity()||input.value===''){
    input.value=input.defaultValue;
    showToast('Enter a growth rate within the supported range.','red');
    return;
  }
  if(input.dataset.year)stripeTenderYear=Number(input.dataset.year);
  U(input.dataset.key,input.valueAsNumber/100);
}
function stripeTenderSelect(year){
  stripeTenderYear=year;
  render();
}
function stripeOpeningSet(input){
  if(!input.checkValidity()||(input.value!==''&&!(input.valueAsNumber>0))){
    input.value=input.defaultValue;showToast('Enter a positive share count.','red');return;
  }
  P.stripeGrants={...P.stripeGrants,openingShares:input.value===''?null:{year:P.planStartYear-1,count:input.valueAsNumber}};
  markDirty();savePlannerState();render();
}
function stripeTenderHtml(R,c){
  const sy=P.planStartYear||2026;
  const data=StripeGrants.tenderSchedule(P,R);
  const {opening,priced,quoteYear,quotedPrice,referencePrice}=data;
  const plans=opening?[opening,...data.plans]:data.plans;
  if(!plans.length)return '';
  const focus=plans.find(x=>x.year===stripeTenderYear)||plans[0];
  const labelPrice=v=>v==null?'—':stripeMatrixPrice.format(v);
  const count=v=>v==null?'—':stripeMatrixShares.format(v);
  const bn=v=>v>0?stripeMatrixBillions(v):'—';
  const dollars=v=>v==null?'—':fmtF(v);
  const input=(year,rate)=>{
    const key=year?'stripeRetY'+(year-sy-1):'stripeLongTermReturn';
    const label=year?'February '+year+' tender growth':'Tender growth from '+(sy+11);
    return `<span class="sg-percent"><input type="number" aria-label="${label}" id="tender-${key}" data-key="${key}" data-year="${year||''}" min="-99" max="${year?300:100}" step="any" value="${Number((rate*100).toFixed(4))}" onchange="stripeTenderChange(this)">%</span>`;
  };
  const afterExit=y=>P.fiConfig?.enabled&&y>=P.fiConfig.transitionYear;
  const lines=plans.map(x=>`<tr class="${focus.year===x.year?'sg-selected':''}">
   <th scope="row"><button type="button" id="sg-pick-${x.year}" aria-pressed="${focus.year===x.year}" onclick="stripeTenderSelect(${x.year})">Feb ${x.year}</button></th>
   <td>${x===opening?`<button type="button" class="sg-jump" onclick="stripeWorkspaceSet('prices')">${stripeMatrixPercent(x.valuation/StripeGrants.pendingTender(P).valuation-1)} ↗</button>`:input(x.year,x.rate)}</td>
   <td>${bn(x.valuation)}</td>
   ${priced?`<td>${labelPrice(x.tender)}</td>`:''}
   <td>${dollars(x.stock)}</td>
   ${priced?`<td>${count(x.gross)}</td>`:''}
   <td>${dollars(x.ending)}</td></tr>`).join('');
  const y=focus.year,override=c.prices?.[y]?.grant>0;
  const grant=focus.stock===0?'No new shares':priced?count(focus.gross)+' shares':dollars(focus.stock)+' stock income';
  const fy=afterExit(y)&&P.fiConfig.portfolioReturn!=null;
  const feb=focus.valuation>0?bn(focus.valuation):priced?labelPrice(focus.tender):stripeMatrixPercent(focus.rate)+' growth';
  const hint=priced?`${dollars(focus.stock)} ÷ ${labelPrice(focus.may)} · ${count(focus.net)} after withholding`:'Enter a tender share price below to see share counts.';
  return `<section class="sc sg-tenders">
   <div class="sg-tender-head"><h3>From tender to holdings</h3><label>Year <select aria-label="Tender year" onchange="stripeTenderSelect(Number(this.value))">${plans.map(x=>`<option ${x===focus?'selected':''}>${x.year}</option>`).join('')}</select></label></div>
   <div class="sg-steps" aria-live="polite">
    <div><span>Feb ${y} · Tender</span><strong>${feb}</strong><small>${priced&&focus.valuation>0?labelPrice(focus.tender)+' per share':`Growth from Feb ${y-1}`}</small></div>
    <div><span>May ${y} · Estimated grant</span><strong>${grant}</strong><small>${focus.stock?hint:'Stock income is zero this year.'}</small></div>
    <div><span>Dec ${y} · Vested holdings</span><strong>${dollars(focus.ending)}</strong><small>After withholding and sales · ${fy?'portfolio return':'February price'}</small></div>
   </div>
   <p class="sg-note">${override?'May uses your recorded grant price.':'May uses the February tender price to estimate shares from annual stock income.'} ${fy?'The portfolio return takes over at exit.':'The plan carries the tender price through December.'} <button class="sg-jump" onclick="stripeWorkspaceSet('matrix')">Model growth after February ↗</button></p>
   ${opening&&priced?`<div class="sg-start"><label>Dec ${sy-1} vested shares <span class="sg-percent"><input id="sg-opening-shares" type="number" min="0.001" step="any" inputmode="decimal" placeholder="Optional" value="${StripeGrants.vestedCount(P)??''}" onchange="stripeOpeningSet(this)"></span></label></div>`:''}
   <div class="sg-start"><label>Feb ${quoteYear} tender price per share <span class="sg-percent">$<input id="sg-tender-quote" type="number" min="0.01" step="any" inputmode="decimal" value="${quotedPrice??''}" placeholder="${referencePrice==null?'Enter price':referencePrice.toFixed(2)}" onchange="stripeMatrixSetPrice(this,${quoteYear})"></span></label>
    <button class="sg-jump" onclick="stripeWorkspaceSet('prices')">${c.referenceValuation>0?'Feb '+c.priceYear+' valuation · '+bn(c.referenceValuation):'Set reference valuation'} ↗</button></div>
   <div class="sg-tender-head"><h3>Tender growth</h3><div class="sg-presets">${['conservative','base','bull'].map(k=>`<button onclick="applyStripePreset('${k}')">${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</div></div>
   <p class="sg-note">Each rate compares February with the previous February. Select a year to see the math above.${c.dilutionRate>0?' Share prices include '+Number((c.dilutionRate*100).toFixed(2))+'% annual dilution.':''}${c.valuationCeiling>0?' Company valuation growth is capped at '+bn(c.valuationCeiling)+'.':''}</p>
   <div class="sg-table-wrap sg-calendar" tabindex="0" role="region" aria-label="Tender assumptions and share estimates">
    <table><thead><tr><th>Tender</th><th>Growth</th><th>Valuation</th>${priced?'<th>Feb price</th>':''}<th>Stock income</th>${priced?'<th>May shares · gross</th>':''}<th>Dec holdings</th></tr></thead><tbody>${lines}</tbody></table>
   </div>
   <label class="sg-long">Feb ${sy+11} tender onward ${input(null,P.stripeLongTermReturn??.08)}</label>
   ${P.fiConfig?.enabled?`<p class="sg-note">New Stripe awards stop in ${P.fiConfig.transitionYear}.${P.fiConfig.portfolioReturn!=null?' Existing holdings then follow your portfolio return.':''}</p>`:''}
  </section>`;
}

function renderStripeWorkspace(R){
  const sy=P.planStartYear||2026,ey=P.planEndYear||2058,c={...StripeGrants.setup(P),...P.stripeGrants};
  const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  let h=stripeWorkspaceNav();
  if(stripeWorkspace==='matrix'){
    stripeMount(h+stripeMatrixHtml(R));
    return;
  }
  h+=`<header class="ui-head"><div><span class="ui-eyebrow">STRIPE EQUITY</span><h2>${stripeWorkspace==='income'?'Your compensation. Your assumptions.':stripeWorkspace==='assumptions'?'Stripe equity assumptions':'February tender valuations'}</h2></div></header>`;
  if(stripeWorkspace==='assumptions'){
    h+=stripeTenderHtml(R,c);
    h+=`<section class="sc sg-assume"><h3>Opening balance, withholding & sales</h3>${embedControls('stripe')}</section>`;
  }else if(stripeWorkspace==='income'){
    h+=normCompensationHtml();
    h+=`<section class="sc sg-assume"><h3>Growth, 401(k) and benefits</h3>${embedControls('norm')}</section>`;
  }else{
    // Billions in, billions out. The field used to be labelled in dollars, so "160" — the
    // only way anyone writes $160B — was read as one hundred and sixty dollars and every
    // figure downstream rounded to $0B.
    const field=(label,key,v)=>{
      const shown=v==null?'':STRIPE_BILLIONS.includes(key)?v/1e9:v;
      return `<label class="sg-field"><span>${label}</span><input id="sg-grant-${key}" type="number" min="0" step="any" value="${shown}" onchange="stripeGrantSet('${key}',this.value)"></label>`;
    };
    h+=`<section class="sc"><h3>Company valuation</h3><div class="sg-fields">${field('Reference valuation ($B)','referenceValuation',c.referenceValuation)}${field('Reference February year','priceYear',c.priceYear)}${field('Valuation ceiling ($B, optional)','valuationCeiling',c.valuationCeiling)}</div>${StripeGrants.pendingTender(P)&&R[0]?.sTenderPending?`<p class="sg-note">Feb ${sy} · ${fmtF(R[0].sBeg)} → ${fmtF(R[0].sBeg+R[0].sAppr)} before new vests</p>`:''}<p class="sg-note"><button class="sg-jump" onclick="stripeWorkspaceSet('assumptions')">View the share calculation ↗</button></p>${c.dilutionRate>0?`<p class="sg-note">Your existing ${(c.dilutionRate*100).toFixed(1)}% annual dilution assumption is preserved.</p>`:''}</section>`;
    if(c.referenceValuation>0){
      const candidates=[{name:'Current plan',p:P},...scenarios.map(s=>({name:s.name||'Saved scenario',p:scenarioPlan(s.params)}))];
      const paths=candidates.map(x=>({...x,prices:StripeGrants.pricePath({...x.p,stripeGrants:{...c,...x.p.stripeGrants}},sy,ey)}));
      // A positive valuation must never print as $0B: below a billion, say so in its own unit.
      // Whole numbers, and a positive valuation never prints as $0B: below a billion, say it
      // in its own unit rather than rounding it away.
      const bn=v=>!(v>0)?'$0':v>=1e9?'$'+Math.round(v/1e9).toLocaleString('en-US')+'B'
        :v>=1e6?'$'+Math.round(v/1e6).toLocaleString('en-US')+'M'
        :'$'+Math.round(v).toLocaleString('en-US');
      h+=stripeGrantChart(Object.values(paths[0].prices).filter(p=>p.year>=sy&&p.year<=ey).map(p=>({year:p.year,value:p.valuation})),'February valuation · current scenario',bn);
      h+=`<details class="sc polish-fold refine-fold"><summary>Year-by-year scenario values</summary><div class="sg-table-wrap"><table><thead><tr><th>February</th>${paths.map(x=>`<th>${esc(x.name)}</th>`).join('')}</tr></thead><tbody>${Array.from({length:ey-sy+1},(_,i)=>`<tr><th scope="row">${sy+i}</th>${paths.map(x=>`<td>${bn(x.prices[sy+i].valuation)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
    }else h+=`<section class="sc"><p>Enter a reference company valuation to see its projected value each year and compare your saved scenarios.</p></section>`;
    h+=`<details class="sc polish-fold" id="sg-growth-editor"><summary>Edit February tender growth · selected scenario</summary><div class="sg-fields">${Array.from({length:10},(_,i)=>`<label class="sg-field"><span>Feb ${sy+i+1} tender growth %</span><input type="number" min="-99" max="300" step="any" value="${((P['stripeRetY'+i]??.08)*100).toFixed(1)}" data-key="stripeRetY${i}" data-year="${sy+i+1}" onchange="stripeTenderChange(this)"></label>`).join('')}<label class="sg-field"><span>Feb ${sy+11} onward %</span><input type="number" min="-99" max="100" step="any" value="${((P.stripeLongTermReturn??.08)*100).toFixed(1)}" data-key="stripeLongTermReturn" onchange="stripeTenderChange(this)"></label>${field('Annual dilution (0.01 = 1%)','dilutionRate',c.dilutionRate)}</div></details>`;
  }
  stripeMount(h);
}
function stripeGrantChart(points,label,format){
  const max=Math.max(1,...points.map(p=>p.value)),min=Math.min(0,...points.map(p=>p.value));
  const xy=points.map((p,i)=>[40+i*820/Math.max(1,points.length-1),155-(p.value-min)/(max-min)*115]);
  const marks=[0,Math.floor((points.length-1)/2),points.length-1];
  // Every year of the path is readable, not just the three that fit as labels: the chart
  // carries its own points and reports whichever one the pointer is nearest.
  const hover=points.map((p,i)=>[String(p.year),format(p.value),Math.round(xy[i][1]*100)/100]);
  return `<figure class="sg-chart"><figcaption>${label} <span class="sg-chart-read" data-idle="Projected · selected scenario">Projected · selected scenario</span></figcaption><svg viewBox="0 0 900 190" role="img" aria-label="${label}: ${format(points[0].value)} in ${points[0].year}, ${format(points.at(-1).value)} in ${points.at(-1).year}" data-pts='${JSON.stringify(hover)}' onpointermove="stripeChartHover(event,this)" onpointerleave="stripeChartLeave(this)"><line x1="40" y1="155" x2="860" y2="155" stroke="var(--bd)"/><line class="sg-cross" x1="40" y1="24" x2="40" y2="155" stroke="#54784c" stroke-width="1" stroke-dasharray="3 3" opacity="0"/><polyline points="${xy.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#54784c" stroke-width="3"/>${marks.map(i=>`<circle cx="${xy[i][0]}" cy="${xy[i][1]}" r="4" fill="#54784c"/>`).join('')}<circle class="sg-hoverdot" r="6" fill="#54784c" stroke="var(--s1)" stroke-width="2" opacity="0"/></svg><div class="sg-chart-labels">${marks.map(i=>`<span>${points[i].year}<strong>${format(points[i].value)}</strong></span>`).join('')}</div></figure>`;
}
// Nearest-year readout. The pointer never has to land on a point; it picks the closest.
function stripeChartHover(e,svg){
  let pts;try{pts=JSON.parse(svg.dataset.pts||'[]')}catch(_){return}
  if(!pts.length)return;
  const r=svg.getBoundingClientRect();if(!r.width)return;
  const step=pts.length>1?820/(pts.length-1):0;
  const i=Math.max(0,Math.min(pts.length-1,step?Math.round(((e.clientX-r.left)/r.width*900-40)/step):0));
  const cx=40+i*step, cross=svg.querySelector('.sg-cross'), dot=svg.querySelector('.sg-hoverdot');
  cross.setAttribute('x1',cx);cross.setAttribute('x2',cx);cross.setAttribute('opacity','1');
  dot.setAttribute('cx',cx);dot.setAttribute('cy',pts[i][2]);dot.setAttribute('opacity','1');
  const out=svg.parentElement.querySelector('.sg-chart-read');
  if(out){out.textContent=`${pts[i][0]} · ${pts[i][1]}`;out.classList.add('live');}
}
function stripeChartLeave(svg){
  svg.querySelector('.sg-cross')?.setAttribute('opacity','0');
  svg.querySelector('.sg-hoverdot')?.setAttribute('opacity','0');
  const out=svg.parentElement.querySelector('.sg-chart-read');
  if(out){out.textContent=out.dataset.idle||'';out.classList.remove('live');}
}
