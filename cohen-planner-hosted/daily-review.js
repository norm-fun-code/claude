'use strict';
const Monitors=require('./public/monitors');
const Time=require('./public/planner-time');
const crypto=require('node:crypto');

// Store the full review behind the same login as Watchlist. The external
// notification signal contains no amounts, account IDs or free-form text.
function review(ctx,states,previous){
 const today=ctx.today;
 if(!ctx.P||!ctx.R?.length||ctx.sources.plan!=='ok')throw Error('No live projection');
 const fundingOnly=ctx.P.liquidReserveFloor==null&&ctx.P.stripeLiquidFloor==null&&ctx.R.some(r=>r.liq<0);
 const raw=Monitors.detect(fundingOnly?{...ctx,P:{...ctx.P,liquidReserveFloor:0}}:ctx);
 const ranked=Monitors.prioritize(raw.alerts,states,{today,limit:3});
 const detection=Monitors.briefingInput(raw,ranked);
 const previousFlags=new Set(previous?.openKeys||[]);
 const flags=[...ranked.priorities,...ranked.more].filter(a=>['critical','warning'].includes(a.severity)&&a.key!=='divergence:spending:below');
 const key=a=>a.key+'|'+a.severity;
 const fresh=flags.filter(a=>!previousFlags.has(key(a))&&!(a.severity==='warning'&&previousFlags.has(a.key+'|critical')));
 const topics=[...new Set(fresh.map(a=>a.kind))];
 const issue=raw.failed.length||ctx.sources.accounts!=='ok'||ctx.sources.spending!=='ok'||ctx.P.planStartYear<Time.year(today);
 const status=fresh.some(a=>a.severity==='critical')?'urgent':fresh.length?'review':issue?'incomplete':'quiet';
 const headline=flags.length?flags.slice(0,3).map(a=>a.title).join('\n'):'No open warnings from the checks that ran.';
 const complete=detection.complete&&!issue;
 const narrative='Live plan · '+today+'\n'+headline+(issue?'\nCoverage is incomplete. Review data sources before relying on these checks.':'');
 const openKeys=flags.map(key).sort();
 const fingerprint=crypto.createHash('sha256').update(JSON.stringify(openKeys)).digest('hex').slice(0,14);
 return {detection:{...detection,complete,openKeys,signal:{status,fingerprint,topics,coverageIssue:!!issue}},narrative,complete};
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
  try{
   const sync=await jobs.status();
   if(sync.running)return;
   if(!sync.lastSuccessAt||Time.day(sync.lastSuccessAt)!==today){
    if(sync.lastError||Time.formatDate(new Date(stamp),{hour:'2-digit',hourCycle:'h23'})>='06')signal(today,'unavailable');
    return;
   }
   lastTry=stamp;
   const id='daily_'+today;
   const prior=await db.query("SELECT id,detection FROM briefings WHERE id LIKE 'daily_%' AND status='ready' ORDER BY generated_at DESC LIMIT 1");
   const previous=prior.rows[0];
   if(previous?.id===id){
    finished=today;
    const last=previous.detection?.signal;
    if(last)signal(today,last.status,last.fingerprint);
    return;
   }
   const ctx=await context(today,{live:true});
   const states={};
   for(const row of (await db.query('SELECT alert_key,state,snooze_until FROM alert_states')).rows)
    states[row.alert_key]={state:row.state,until:row.snooze_until?.toISOString()||null};
   const out=review(ctx,states,previous?.detection);
   const saved=await db.query("INSERT INTO briefings (id,status,completed_at,detection,narrative,complete) VALUES ($1,'ready',NOW(),$2,$3,$4) ON CONFLICT (id) DO NOTHING RETURNING id",
    [id,JSON.stringify(out.detection),out.narrative,out.complete]);
   finished=today;
   if(saved.rowCount)signal(today,out.detection.signal.status,out.detection.signal.fingerprint);
  }catch(_){lastTry=stamp;signal(today,'unavailable')}
  finally{busy=false}
 }
 function start(){if(timer)return;tick();timer=setInterval(tick,5*60*1000);timer.unref()}
 return {tick,start};
}
// The private status route deliberately omits all evidence and free text.
async function latest(db){
 const {rows}=await db.query("SELECT completed_at,detection->'signal' AS signal FROM briefings WHERE id LIKE 'daily_%' AND status='ready' ORDER BY generated_at DESC LIMIT 1");
 const row=rows[0],s=row?.signal;
 if(!s||!row.completed_at||!['quiet','review','urgent','incomplete'].includes(s.status))return {status:'unavailable'};
 return {checkedAt:row.completed_at.toISOString(),status:s.status,coverageIssue:!!s.coverageIssue,
  topics:(s.topics||[]).filter(k=>Object.values(Monitors.KIND).includes(k))};
}
module.exports={createReview,review,latest};
