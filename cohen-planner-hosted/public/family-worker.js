'use strict';
self.window=self;
importScripts('stripe-grants.js','social-security.js','financial-independence.js','liquidity.js','model.js','family-office.js');
self.onmessage=({data:{plan,start,kind,goal,exRet,real}})=>{
 try{
  const result=FamilyOffice.simulate(plan,start,kind,goal,exRet,250,{run},PlannerFI,done=>self.postMessage({done}),real);
  self.postMessage({result});
 }catch(_){self.postMessage({failed:true})}
};
