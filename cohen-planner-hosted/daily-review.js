'use strict';
const Monitors=require('./public/monitors');
const Time=require('./public/planner-time');
const crypto=require('node:crypto');

// Older sessions sometimes saved only the selected what-if. Rebuild the
// canonical Base case using the same shared facts as the browser. Never
// promote an arbitrary selected scenario or change saved assumptions.
async function baseline(db,state){
 if(state?.livePlanParams)return {plan:state.livePlanParams,source:'live'};
 if(!state?.P)return null;
 if(!state.activeScenarioId&&!(state.activeScenarioIdx>=0))return {plan:state.P,source:'live'};
 const {scenarioKey}=require('./audited-comp-scenarios');
 const candidates=(await db.query('SELECT name,params FROM scenarios')).rows.filter(
  row=>scenarioKey(row.name)==='base'&&row.params&&!row.params._archived);
 if(candidates.length!==1)return null;
 const facts=state.P;
 const observed=require('./public/opening').withObserved(candidates[0].params,facts);
 const withGrants=require('./public/stripe-grants').withFacts(observed,facts.stripeGrants);
 const shared=require('./public/shared-lines').attach(withGrants,facts);
 return {plan:{...shared,locationConfig:facts.locationConfig},source:'base'};
}

// Store the full review behind the same login as Watchlist. The external
// notification signal contains no amounts, account IDs or free-form text.
const scope='calendar-v2';
function isCurrent(signal,at,now=Date.now()){
 const age=now-new Date(at).getTime();
 return signal?.scope===scope&&age>=0&&age<=36*3600000&&signal.year===Time.year(new Date(now));
}
function review(ctx,states,previous){
 const today=ctx.today;
 if(!ctx.P||!ctx.R?.length||ctx.sources.plan!=='ok')throw Error('No live projection');
 const year=Time.year(today);
 const raw=Monitors.current(ctx);
 const ranked=Monitors.prioritize(raw.alerts,states,{today,limit:3});
 const detection=Monitors.briefingInput(raw,ranked);
 // Carry forward uncollected conditions across a missed poll. A successful
 // authenticated read, not the passage of a day, establishes the baseline.
 const previousFlags=new Set(previous?.openKeys||[]);
 const flags=[...ranked.priorities,...ranked.more].filter(a=>
  (['critical','warning'].includes(a.severity)&&a.key!=='divergence:spending:below')||
  (a.kind===Monitors.KIND.DECISION_REVIEW&&a.key.endsWith(':reviewBy')));
 const key=a=>a.key+'|'+a.severity;
 const fresh=flags.filter(a=>!previousFlags.has(key(a))&&!(a.severity==='warning'&&previousFlags.has(a.key+'|critical')));
 const topics=[...new Set(fresh.map(a=>a.kind))];
 const issue=raw.failed.length||ctx.sources.accounts!=='ok'||ctx.sources.spending!=='ok'||ctx.P.planStartYear<year||!ctx.R.some(r=>r.yr===year)||ctx.sources.decisions?.startsWith('unavailable');
 const status=fresh.some(a=>a.severity==='critical')?'urgent':fresh.length?'review':issue?'incomplete':'quiet';
 const headline=flags.length?flags.slice(0,3).map(a=>a.title).join('\n'):'No open warnings from the checks that ran.';
 const complete=detection.complete&&!issue;
 const narrative=(ctx.baseline==='base'?'Base case':'Live plan')+' · '+today+'\n'+headline+(issue?'\nCoverage is incomplete. Review data sources before relying on these checks.':'');
 const openKeys=flags.map(key).sort();
 const fingerprint=crypto.createHash('sha256').update(JSON.stringify(openKeys)).digest('hex').slice(0,14);
 return {detection:{...detection,complete,openKeys,pendingKeys:fresh.map(key),signal:{scope,year,status,fingerprint,topics,coverageIssue:!!issue,baseline:ctx.baseline||'live'}},narrative,complete};
}
function createReview({db,context,jobs,clock=Date.now,notify=console.log}){
 let busy=false,finished='',lastTry=0,reported='',timer;
 function signal(day,status,fingerprint='none'){
  const message='COHEN_CHECK_V1 '+day+' '+status+' '+fingerprint;
  if(message!==reported){notify(message);reported=message}
 }
 async function tick(){
  const stamp=clock(),today=Time.day(new Date(stamp));
  if(busy||today===finished||stamp-lastTry<1800000)return;
  busy=true;
  let stage='sync';
  try{
   const sync=await jobs.status();
   if(sync.running)return;
   // Holdings detail is independent of the two feeds used by Watchlist.
   const fresh=name=>sync.sources?.[name]?.ok&&Time.day(sync.sources[name].asOf)===today;
   if(Time.day(sync.lastSuccessAt||'')!==today&&!(fresh('balances')&&fresh('transactions'))){
    stage=!sync.lastAttemptAt?'paused':!sync.lastError?'pending':
     /verify|auth|login|sign in|expired|unauthorized|forbidden|reconnect|session|401|403/i.test(sync.lastError)?'reconnect':
     !fresh('balances')&&!fresh('transactions')?'feeds':!fresh('balances')?'balances':'transactions';
    if(sync.lastError||Number(Time.formatTime(new Date(stamp),{hour:'2-digit',hourCycle:'h23'}).slice(0,2))>=6)
     signal(today,'unavailable',stage);
    return;
   }
   lastTry=stamp;
   const id='daily_'+today+'_'+scope;
   stage='history';
   const prior=await db.query("SELECT id,completed_at,detection FROM briefings WHERE id LIKE 'daily_%' AND status='ready' ORDER BY generated_at DESC LIMIT 1");
   const previous=prior.rows[0];
   if(previous?.id===id){
    finished=today;
    const last=previous.detection?.signal;
    if(last)signal(today,last.status,last.fingerprint);
    return;
   }
   stage='context';
   const ctx=await context(today,{live:true});
   stage='states';
   const states={};
   for(const row of (await db.query('SELECT alert_key,state,snooze_until FROM alert_states')).rows)
    states[row.alert_key]={state:row.state,until:row.snooze_until?.toISOString()||null};
   stage=ctx.sources.plan==='missing'?'live-plan':ctx.sources.plan!=='ok'?'projection':'checks';
   let baseline=previous?.detection;
   if(baseline?.signal?.scope===scope){
    const lastRead=(await db.query(`SELECT b.completed_at,b.detection FROM office_activity a JOIN briefings b ON date_trunc('milliseconds',b.completed_at)=a.read_for
      WHERE b.id LIKE 'daily_%' AND b.status='ready' ORDER BY a.read_at DESC LIMIT 1`)).rows[0];
    // A condition that resolved and returned deserves a fresh review.
    const seen=new Set(lastRead?.detection?.openKeys||[]);
    const pending=new Set(lastRead&&+lastRead.completed_at===+previous.completed_at?[]:baseline.pendingKeys||[]);
    baseline={openKeys:(baseline.openKeys||[]).filter(k=>seen.has(k)&&!pending.has(k))};
   }
   const out=review(ctx,states,baseline);
   // A broken optional comparison must not take down core monitoring.
   try{out.detection.office=require('./office-review').snapshot(ctx)}
   catch{out.detection.office={day:today,year:Time.year(today),plan:ctx.baseline||'live',ideas:[],limits:['Opportunity comparisons could not run.']}}
   stage='persist';
   const saved=await db.query("INSERT INTO briefings (id,status,completed_at,detection,narrative,complete) VALUES ($1,'ready',NOW(),$2,$3,$4) ON CONFLICT (id) DO NOTHING RETURNING id",
    [id,JSON.stringify(out.detection),out.narrative,out.complete]);
   finished=today;
   if(saved.rowCount)signal(today,out.detection.signal.status,out.detection.signal.fingerprint);
  }catch(_){lastTry=stamp;signal(today,'unavailable',stage)}
  finally{busy=false}
 }
 function start(){if(timer)return;tick();timer=setInterval(tick,5*60*1000);timer.unref()}
 return {tick,start};
}
// The private status route deliberately omits all evidence and free text.
async function latest(db){
 const {rows}=await db.query("SELECT completed_at,detection->'signal' AS signal FROM briefings WHERE id LIKE 'daily_%' AND status='ready' ORDER BY generated_at DESC LIMIT 1");
 const row=rows[0],s=row?.signal;
 if(!isCurrent(s,row?.completed_at)||!['quiet','review','urgent','incomplete'].includes(s.status))return {status:'unavailable'};
 return {checkedAt:row.completed_at.toISOString(),status:s.status,coverageIssue:!!s.coverageIssue,baseline:s.baseline==='base'?'base':'live',
  topics:(s.topics||[]).filter(k=>Object.values(Monitors.KIND).includes(k))};
}
module.exports={createReview,review,latest,baseline,isCurrent};
