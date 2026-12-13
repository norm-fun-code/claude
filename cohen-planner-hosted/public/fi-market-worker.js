'use strict';
// The planner's shared scripts expose their browser APIs on window.
self.window=self;
importScripts('stripe-grants.js','social-security.js','financial-independence.js','liquidity.js','model.js');
self.onmessage=({data:{plan,trials}})=>{
 let funded=0;
 for(let done=0;done<trials;){
  const count=Math.min(50,trials-done);
  const sample=runMonteCarlo(plan,count,'lognormal');
  funded+=count-Math.round(sample.ruinPct*count/100);
  done+=count;
  self.postMessage({done,funded,trials});
 }
};
