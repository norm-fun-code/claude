'use strict';
// ═══ COHEN FAMILY FINANCIAL PLANNER — PURE ENGINE ═══
// Shared by browser (loaded via <script>) and Node (require'd by tests).
// No DOM dependencies. No global state.

// ── 2026 base tax constants (MFJ, OBBBA rules) ──
// Rev. Proc. 2025-32 § 3.01 Table 1 (MFJ, tax year 2026). Verified against the source by
// tax-rules.js — the 35% band previously ended at 731,200, which is not a 2026 figure.
const FED_BR_2026=[[24800,.10],[100800,.12],[211400,.22],[403550,.24],[512450,.32],[768700,.35],[1e15,.37]];
// NY Tax Law § 601 thresholds with the rates enacted by Chapter 59 of the Laws of 2025
// (Part A), which cut each of the five lowest rates by 0.1 point for 2026 (a further 0.1
// point lands in 2027). Confirmed against NYS-50-T-NYS (1/26).
const FED_BR_2027=[[25600,.10],[104050,.12],[218250,.22],[416650,.24],[529100,.32],[793650,.35],[1e15,.37]];
const FED_SINGLE_2026=[[12400,.10],[50400,.12],[105700,.22],[201775,.24],[256225,.32],[640600,.35],[1e15,.37]];
const FED_SINGLE_2027=[[12800,.10],[52025,.12],[109125,.22],[208325,.24],[264550,.32],[661375,.35],[1e15,.37]];
const NYS_BR_2026=[[17150,.0390],[23600,.0440],[27900,.0515],[161550,.0540],[323200,.0590],[2155350,.0685],[5e6,.0965],[25e6,.103],[1e15,.109]];
const NYS_BR_2027=[[17150,.0380],[23600,.0430],[27900,.0505],[161550,.0530],[323200,.0580],[2155350,.0685],[5e6,.0965],[25e6,.103],[1e15,.109]];
const NYS_BR_2033=[...NYS_BR_2027.slice(0,6),[1e15,.0882]];
const NYC_BR_2026=[[21600,.03078],[45000,.03762],[90000,.03819],[1e15,.03876]];
const SS_CAP_2026=184500;
const SALT_BASE_2026=40400;
const STD_DEDUCT_2026=32200;

function _scaleBr(brackets,f){
  return brackets.map(([top,r])=>[top>=1e14?1e15:Math.round(top*f),r]);
}

function bracketTax(income,brackets){
  let t=0,p=0;
  for(const[top,r]of brackets){const c=Math.min(income,top)-p;if(c<=0)break;t+=c*r;p=top}
  return t;
}

// NY Tax Law 601(d-5), (d-6), (d-7): joint resident filers also pay
// supplemental tax that recaptures lower-bracket benefits as AGI rises.
function nyRecapture(taxable,agi,yr,tableTax,f=1){
  if(agi<=107650*f)return 0;
  if(yr<2033&&agi>25000000*f)return Math.max(0,.109*taxable-tableTax);
  const cut=yr>=2027;
  const bands=yr>=2033
    ?[[27900,161550,0,333,107650],[161550,323200,333,808,161550],[323200,2155350,1141,3393,323200],[2155350,Infinity,4534,42461,2155350]]
    :[[27900,161550,0,333,107650],[161550,323200,333,cut?808:807,161550],[323200,2155350,cut?1141:1140,cut?3393:3071,323200],[2155350,5000000,cut?4534:4211,60350,2155350],[5000000,25000000,cut?64884:64561,32500,5000000]];
  if(taxable<=27900*f)return Math.max(0,(cut?.053:.054)*taxable-tableTax)*Math.min(1,(agi-107650*f)/(50000*f));
  const b=bands.find(([lo,hi])=>taxable>lo*f&&taxable<=hi*f);
  if(!b)return 0;
  return b[2]*f+b[3]*f*Math.max(0,Math.min(1,(agi-b[4]*f)/(50000*f)));
}

// Location is an orthogonal, household-wide overlay. Brooklyn inputs remain canonical.
const NJ_MFJ_BR=[[20000,.014],[50000,.0175],[70000,.0245],[80000,.035],[150000,.05525],[500000,.0637],[1000000,.0897],[1e15,.1075]];
// Category-specific NJ planning assumptions, ex housing / tuition / added transport / taxes.
// .95 means a 5% discount to the Brooklyn baseline.
const DEAL_SPENDING_FACTORS={groceries:.95,dining:.90,shopping:.97,clothing:.97,vacations:1,auto:1,insurance:1,misc:.90,entertainment:.90,charity:1,medical:.95,transit:1,utilities:.95};
const NJ_PROPERTY_RATES={deal:.00435,longBranch:.01370,westLongBranch:.01302,ocean:.01323}; // 2025 effective-rate planning proxies, not parcel bills.
function modeledMonthlyRent(p,yr){
    const rentGrowth=Math.max(0,Number(p.rentInflation??0.03)||0);
  const rentCap=Number(p.rentCap)>0?Number(p.rentCap):Infinity;
  // Rent rises while waiting to buy too. An explicit false can reproduce a legacy
  // flat-rent assumption, but merely choosing buy must not switch off rent inflation.
  const inflateRent=p.housingMode==='rent'||p.rentInflatesBeforePurchase!==false;
  // Rent you set from a year on, or for one year only (Budget → Housing). A one-year figure is exactly
  // what was typed; a from-this-year-on figure restarts the rent there and then grows the way it always did.
  const rentSteps=Array.isArray(p.rentSteps)?p.rentSteps.filter(x=>x&&Number.isFinite(Number(x.from))&&Number(x.monthly)>=0&&Number(x.from)<=yr):[];
  const rentPin=rentSteps.filter(x=>x.only&&Number(x.from)===yr).at(-1);
  const rentRoll=rentSteps.filter(x=>!x.only).reduce((m,x)=>!m||Number(x.from)>=Number(m.from)?x:m,null);
  const rentBase=rentRoll?Number(rentRoll.monthly):Number(p.nycRent||0),rentFrom=rentRoll?Number(rentRoll.from):(p.planStartYear||2026);
  const monthlyRent=rentPin?Number(rentPin.monthly):Math.min(rentCap,rentBase*(inflateRent?(1+rentGrowth)**(yr-rentFrom):1));
  return monthlyRent;
}
function locationActive(p,yr){return p.locationConfig?.mode==='deal'&&yr>=Number(p.locationConfig.moveYear??p.homePurchaseYear??p.planStartYear??2026);}
function locationSpendingFactor(p,key,yr){return locationActive(p,yr)?Math.max(.1,Number(p.locationConfig.factors?.[key]??DEAL_SPENDING_FACTORS[key]??1)):1;}
function locationPropertyRate(p,yr){return locationActive(p,yr)?Number(p.locationConfig.propertyTaxRate??NJ_PROPERTY_RATES[p.locationConfig.municipality??'deal']??NJ_PROPERTY_RATES.deal):(p.propTaxRate??(p.propTaxBase&&p.homePrice?p.propTaxBase/p.homePrice:.012));}
function locationAdditions(p,yr){
 if(!locationActive(p,yr))return {};
 const c=p.locationConfig,inf=(1+(p.expenseInflation||0))**(yr-(p.planStartYear||2026));
 return {auto:(c.autoMonthly??600)*12*inf,insurance:(c.insuranceMonthly??100)*12*inf,transit:(c.commuteMonthly??200)*12*inf};
}
function locationCapitalGainsRate(p,tax,yr){
 if(!locationActive(p,yr))return p.capGainsTaxRate;
 if(p.locationConfig.capGainsRate!=null)return Number(p.locationConfig.capGainsRate);
 const marginal=NJ_MFJ_BR.find(([top])=>tax.njTaxable<top)?.[1]??.1075;
 return .238+marginal; // Existing simplified 20% federal + 3.8% NIIT sale-tax convention.
}
function calcTax(grossIncome,p,yr,numKids){
  const sy=p.planStartYear||2026;
  const taxInf=p.taxInflation??0.025;
  const f=(1+taxInf)**(yr-2026);

  const single=!!p._fiSingle;
  const ssEngine=typeof module!=='undefined'&&module.exports?require('./social-security.js'):window.PlannerSS;
  const official2027=yr>=2027;
  const federalScale=official2027?(1+taxInf)**(yr-2027):f;
  const FED_BR=_scaleBr(single?(official2027?FED_SINGLE_2027:FED_SINGLE_2026):(official2027?FED_BR_2027:FED_BR_2026),federalScale);
  // The federal schedule is indexed by statute. New York's is NOT: § 601 and the NYC
  // Administrative Code set fixed dollar thresholds that only move when the legislature
  // moves them. Escalating them alongside nominal income cancels out real bracket creep
  // that a New York filer actually experiences, understating state and city tax in every
  // later year. `indexStateBrackets` exists only so a saved plan can reproduce the old
  // behaviour on request; the default follows the law.
  const sf=(p.indexStateBrackets??false)?f:1;
  const nyJoint=yr>=2033?NYS_BR_2033:yr>=2027?NYS_BR_2027:NYS_BR_2026;
  const NYS_BR=_scaleBr(single?nyJoint.map(([top,rate],i)=>[top>=1e14?1e15:([8500,11700,13900,80650,215400,1077550,5e6,25e6][i]??1e15),rate]):nyJoint,sf);
  const NYC_BR=_scaleBr(single?[[12000,.03078],[25000,.03762],[50000,.03819],[1e15,.03876]]:NYC_BR_2026,sf);
  const ssCap=p._fiWageGrowth!=null?Math.round(ssEngine.cap(yr,p._fiWageGrowth)):Math.round(official2027?192300*federalScale:SS_CAP_2026*f);
  // F4. The OBBBA cap is NOT indexed to general inflation: it grows 1%/yr through 2029 and
  // reverts to $10,000 from 2030 (IRC § 164(b)(6)(B)-(C), P.L. 119-21 § 70120). Escalating
  // it at the tax-inflation rate forever overstated the deduction in every year from 2030.
  const saltBase=yr>=2030?10000:Math.round(SALT_BASE_2026*1.01**Math.max(0,yr-2026));
  const stdDeduct=Math.round(((official2027?(single?16600:33200):(single?16100:STD_DEDUCT_2026))+(p._fiOver65||0)*(single?2050:1650))*federalScale);

  const pretax=p.pretax401k+p.pretaxBenefits;
  const normSE=p._normSE||0,retirementIncome=p._retirementIncome||0;
  const normW2=p._normW2||0;const nancyW2=p._nancyW2||0;const nancySE=p._nancySE||0;
  const overhead=(p._nancyOverhead||0)+(p._normOverhead||0);

  // ── FICA / SE tax (computed first: half SE tax is deductible above the line) ──
  const normSEBase=normSE*.9235;
  // FICA wages are W-2 wages less §125 cafeteria-plan benefits (health, dental, FSA premiums), which are
  // exempt from Social Security and Medicare. 401(k) deferrals are NOT exempt, so only benefits come off.
  const normFicaW2=Math.max(0,normW2-Math.min(normW2,p.pretaxBenefits||0));
  const normSS=Math.min(normFicaW2,ssCap)*.062+Math.min(normSEBase,Math.max(0,ssCap-normFicaW2))*.124;
  const normMed=normFicaW2*.0145+normSEBase*.029;
  const normSEHalf=.5*(Math.min(normSEBase,Math.max(0,ssCap-normFicaW2))*.124+normSEBase*.029);
  let nancySS=0,nancyMed=0,seTaxHalf=0;
  if(nancySE>0){
    const seBase=nancySE*.9235;
    nancySS=Math.min(seBase,ssCap)*.124;
    nancyMed=seBase*.029;
    seTaxHalf=.5*(nancySS+nancyMed);
  } else {
    nancySS=Math.min(nancyW2,ssCap)*.062;
    nancyMed=nancyW2*.0145;
  }
  const combinedMedWages=normFicaW2+normSEBase+(nancySE>0?nancySE*.9235:nancyW2);
  const addlMedicare=Math.max(0,combinedMedWages-(single?200000:250000))*.009;
  const totalFICA=normSS+normMed+nancySS+nancyMed+addlMedicare;

  // ── AGI ──
  const earnedAgi=Math.max(0,(normW2+normSE+nancyW2+nancySE+retirementIncome)-pretax-seTaxHalf-normSEHalf);
  const socialSecurity=Math.max(0,p._socialSecurity||0);
  const taxableSS=ssEngine.taxable(socialSecurity,earnedAgi+(p._ssOtherIncome||0)+(p._taxExemptInterest||0),single);
  const agi=earnedAgi+taxableSS;

  // ── State and city tax, computed BEFORE the federal deduction ──
  // New York's taxable income comes from AGI and its own standard deduction, never from the
  // federal itemised total, so there is no circularity in computing it first — and it has to
  // be first, because the SALT deduction is a deduction for taxes actually PAID.
  const propertyTaxPaid=p.housingMode!=='rent'&&yr>=p.homePurchaseYear
    ?locationPropertyRate(p,yr)*p.homePrice*(1+p.homeAppreciation)**(yr-p.homePurchaseYear):0;
  // NY Tax Law § 616: a $1,000 exemption for each dependent, on both the state and city return.
  const nyDependents=Math.max(0,Number(p._taxDependents??numKids)||0);
  const nysTaxable=Math.max(0,earnedAgi-(single?8000:16050)-1000*nyDependents);
  const stateTable=bracketTax(nysTaxable,NYS_BR);
  const nyResident=stateTable+nyRecapture(nysTaxable,earnedAgi,yr,stateTable,sf);
  let stateT=nyResident,cityT=bracketTax(nysTaxable,NYC_BR),njTaxable=0,njGrossTax=0,nySourceTax=0,njCredit=0;
  if(locationActive(p,yr)){
    const cfg=p.locationConfig;
    // NJ permits 401(k) exclusion, not federal standard/QBI/half-SE deductions.
    const njGross=Math.max(0,normW2+normSE+nancyW2+nancySE+retirementIncome-(p.pretax401k||0));
    const rentalTax=.18*modeledMonthlyRent(p,yr)*12;
    const njPropertyDeduction=Math.min(15000,propertyTaxPaid||(p.housingMode==='rent'||yr<p.homePurchaseYear?rentalTax:0));
    njTaxable=Math.max(0,njGross-(single?1000:2000)-1500*(p._taxDependents??numKids)-njPropertyDeduction);
    njGrossTax=njGross>20000?bracketTax(njTaxable,single?[[20000,.014],[35000,.0175],[40000,.035],[75000,.05525],[500000,.0637],[1000000,.0897],[1e15,.1075]]:NJ_MFJ_BR):0;
    const clamp=x=>Math.max(0,Math.min(1,Number(x)));
    const nyGross=(normW2+normSE)*clamp(cfg.normNySource??1)+nancyW2*clamp(cfg.nancyNySource??1)+nancySE*clamp(cfg.practiceNySource??0);
    const nyAgi=Math.max(0,normW2+normSE-pretax-normSEHalf)*clamp(cfg.normNySource??1)+nancyW2*clamp(cfg.nancyNySource??1)+Math.max(0,nancySE-seTaxHalf)*clamp(cfg.practiceNySource??0);
    const nyRatio=Math.min(1,nyAgi/Math.max(1,earnedAgi));
    nySourceTax=nyResident*nyRatio;
    // NJ-COJ credit limited to NJ tax attributable to the same doubly-taxed income.
    njCredit=Math.min(nySourceTax,njGrossTax*Math.min(1,Math.max(0,nyGross-(p.pretax401k||0)*clamp(cfg.normNySource??1))/Math.max(1,njGross)));
    stateT=nySourceTax+Math.max(0,njGrossTax-njCredit);cityT=0;
  }

  // ── Itemized deductions ──
  const saltThreshold=505000*1.01**Math.max(0,Math.min(2029,yr)-2026);
  const saltPhaseout=Math.max(0,(agi-saltThreshold)*0.30);
  const saltCap=Math.max(10000,saltBase-saltPhaseout);
  // F4. § 164(a) allows a deduction for eligible taxes PAID OR ACCRUED, and § 164(b)(6) then
  // LIMITS it. Deducting the cap itself handed a household with $2,154 of state and city tax
  // a $40,400 deduction. Eligible taxes here are state and city income tax plus real property
  // tax; the deduction is the lesser of what was paid and the cap.
  const saltPaid=stateT+cityT+propertyTaxPaid;
  const saltDeduction=Math.min(saltPaid,saltCap);
  let mortInt=0,deductibleMortInt=0;
  if(p.housingMode!=='rent'&&yr>=p.homePurchaseYear&&yr<p.homePurchaseYear+30){
    const mortAmt=p.homePrice*(1-p.downPctg/100);
    const mr=p.mortgageRate/100/12;const n=360;
    // F3. At a zero rate the annuity formula divides by zero and every downstream figure
    // becomes NaN. A 0% loan amortises in a straight line and pays no interest at all —
    // an unusual input, but a legitimate one (a family loan, a developer incentive).
    if(mr>0){
      const pmt=mortAmt*(mr*(1+mr)**n)/((1+mr)**n-1);
      let bal=mortAmt;
      for(let y=0;y<yr-p.homePurchaseYear;y++){for(let m=0;m<12;m++){bal-=(pmt-bal*mr)}}
      for(let m=0;m<12;m++){mortInt+=bal*mr;bal-=(pmt-bal*mr)}
    }
    const mortCap=750000;
    // Interest divided by the fixed rate gives the average monthly outstanding
    // balance for the year (IRS Publication 936, interest-paid method).
    const avgBalance=mr>0?mortInt/(mr*12):0;
    deductibleMortInt=avgBalance>0?mortInt*Math.min(1,mortCap/avgBalance):0;
  }
  const charityPaid=Math.max(0,p._qualifiedCharity??(p.baseCharity||0)*(1+(p.expenseInflation||0))**(yr-sy));
  const deductibleCharity=Math.max(0,charityPaid-0.005*agi);
  const itemized=saltDeduction+deductibleMortInt+deductibleCharity;
  // Budget charity is a planning estimate of qualifying cash gifts. A household
  // can exclude any noneligible giving using the qualified-share assumption.
  const standardPlusCash=stdDeduct+(yr>=2026?Math.min(charityPaid,single?1000:2000):0);
  const deduction=Math.max(standardPlusCash,itemized);

  // ── QBI ──
  let qbi=0;
  if(nancySE+normSE>0){
    const businessQBI=Math.max(0,nancySE-seTaxHalf+normSE-normSEHalf);
    const qbiBase=businessQBI*p.nancyQBIRate;
    // IRC 199A uses taxable income BEFORE QBI, not AGI. Nancy's solo health
    // practice is an SSTB with no employee wages or qualified depreciable assets:
    // first limit the eligible SSTB share, then phase in the wage/property limit.
    const beforeQBI=Math.max(0,agi-deduction);
    const threshold=(official2027?(single?208300:416600):(single?201750:403500))*federalScale, band=single?75000:150000;
    const eligible=Math.max(0,Math.min(1,1-(beforeQBI-threshold)/band));
    qbi=Math.min(qbiBase*eligible*eligible,.20*beforeQBI);
    // Active qualified business minimum introduced for 2026. Above the SSTB
    // cutoff there is no qualifying business income and thus no minimum either.
    if(p.nancyQBIRate>0&&businessQBI*eligible>=(official2027?1030:1000)*federalScale)
      qbi=Math.max(qbi,(official2027?415:400)*federalScale);

  }

  const fedTaxable=Math.max(0,agi-deduction-qbi);
  let federal=bracketTax(fedTaxable,FED_BR);
  if(numKids>0){
    const ctcPerKid=(official2027?2300:2200)*federalScale;
    let ctc=numKids*ctcPerKid;
    const ctcPhaseBase=single?200000:400000; // statutory phaseout is not inflation-indexed
    if(agi>ctcPhaseBase)ctc=Math.max(0,ctc-Math.ceil((agi-ctcPhaseBase)/1000)*50);
    federal=Math.max(0,federal-ctc);
  }

  const incomeTax=federal+stateT+cityT;
  const allInTax=incomeTax+Math.max(0,totalFICA);
  const effRate=grossIncome>0?allInTax/grossIncome:0;
  const net=grossIncome+retirementIncome+socialSecurity-allInTax-pretax-overhead;
  return{
    allInTax:Math.round(allInTax),incomeTax:Math.round(incomeTax),
    fica:Math.round(Math.max(0,totalFICA)),federal:Math.round(federal),
    njTaxable,njGrossTax:Math.round(njGrossTax),nySourceTax:Math.round(nySourceTax),njCredit:Math.round(njCredit),state:Math.round(stateT),city:Math.round(cityT),effRate,
    net:Math.round(net),gross:Math.round(grossIncome),agi:Math.round(agi),
    // The steps between gross and net, so a table can show them instead of leaving a gap to explain:
    // pre-tax 401(k) and benefits, practice overhead, and income that is not in gross (retirement draws, Social Security).
    pretax:Math.round(pretax),overhead:Math.round(overhead),otherIncome:Math.round(retirementIncome+socialSecurity),taxableSS:Math.round(taxableSS),socialSecurity,
    deduction:Math.round(deduction),qbi:Math.round(qbi),saltCap:Math.round(saltCap),
    // What was actually deducted, and what was eligible — reporting only the cap made it
    // impossible to see that the cap was being deducted regardless of taxes paid.
    saltPaid:Math.round(saltPaid),saltDeduction:Math.round(saltDeduction),
    propertyTax:Math.round(propertyTaxPaid),
    mortInt:Math.round(mortInt),itemizing:itemized>standardPlusCash
  };
}

function baseTuit(a){
  if(a===2)return 14000;if(a===3)return 12000;if(a===4)return 12000;
  if(a===5)return 25450;if(a<=10)return 31950;if(a<=13)return 35950;
  if(a<=16)return 39500;if(a===17)return 27500;return 0;
}
function kidCost(a){
  if(a<1)return{g:2500,d:-3000,s:4000,m:3000,x:2500,e:0,v:0};
  if(a<3)return{g:2000,d:-2000,s:2500,m:1500,x:2500,e:0,v:0};
  if(a<6)return{g:2500,d:-1000,s:2000,m:1500,x:2000,e:500,v:1000};
  if(a<10)return{g:3000,d:0,s:2500,m:1000,x:3000,e:500,v:1000};
  if(a<13)return{g:3500,d:0,s:2500,m:1000,x:3000,e:500,v:1000};
  return{g:4500,d:500,s:3500,m:1000,x:4000,e:500,v:1000};
}
// NYC planning allowances in plan-start-year dollars; not observed household spending.
// Clothing is separate from goods. Recurring costs exclude baby gear, camp, school and college.
function nycKidCost(a){
  if(a<0||a>=22)return {g:0,d:0,s:0,c:0,m:0,x:0,e:0,v:0};
  const bands=[
    [1,1800,0,1200,600,1800,600,0,0],
    [3,2400,0,900,900,1200,600,600,750],
    [6,3000,600,900,900,1200,900,1200,1500],
    [13,3900,1200,1200,1200,1200,1200,1800,2000],
    [18,5100,1800,1500,1500,1500,1200,2400,2500],
    [22,2550,900,750,750,750,600,1200,1250]
  ];
  const b=bands.find(b=>a<b[0]);
  return Object.fromEntries(['g','d','s','c','m','x','e','v'].map((k,i)=>[k,b[i+1]]));
}
function commonHousehold(p){
  if(p.masterBudget===true)return true;
  const g=p.sharedLines&&p.sharedLines.groups;
  return !!(g&&['household','fixed','essential','childcare','tuition','choice'].every(k=>g[k]));
}
// A zero rate is a legitimate loan, not an absent one: it amortises in a straight line.
// Returning 0 for the payment made a 0% mortgage look free, and the balance never fall.
function mPmt(pr,r,y=30){if(pr<=0)return 0;if(r<=0)return pr/y;const m=r/12,n=y*12;return pr*(m*(1+m)**n)/((1+m)**n-1)*12}
function mBal(pr,r,yp,ty=30){if(yp>=ty||pr<=0)return 0;if(r<=0)return pr*(1-yp/ty);const m=r/12,n=ty*12,pp=yp*12;return pr*((1+m)**n-(1+m)**pp)/((1+m)**n-1)}

const NORM_COMP_YEARS=11; // explicit per-year comp inputs: Y0 (planStartYear) through Y10
const STRIPE_RET_YEARS=10; // explicit per-year Stripe return assumptions: Y0 through Y9

// ── Norm's compensation ────────────────────────────────────────────────────
// Cash and stock are tracked separately because they behave completely differently AFTER
// tax: cash lands in the checking account and is spendable; stock lands as an ASSET that
// only becomes spendable if it is sold. For TAX purposes they are identical — both are
// ordinary W2 income at vest — so calcTax() still sees one combined normW2 figure.
// Past the explicit window each stream compounds at its own growth rate.
const grantEngine=typeof module!=='undefined'&&module.exports?require('./stripe-grants.js'):window.StripeGrants;
// Price half of annual face-value stock as eight equal PEG vest tranches:
 // Q1 from the previous two May grants, Q2–Q4 from the current and previous May.
function optimisticVestingFactor(p,yr){
  if(!p.optimisticVestShare||yr<=Number(p.optimisticStockActualThrough??2026))return 1;
  const path=p._optimisticPricePath||grantEngine.pricePath({...p,stripeGrants:p.stripeGrants||{}},yr-2,yr+1);
  const priceAt=(year,fraction)=>path[year].tender*(path[year+1].tender/path[year].tender)**fraction;
  // May uses February's tender unless the grant itself has a recorded price.
  const grant=y=>path[y].grant;
  let peg=0;
  for(let q=1;q<=4;q++){
    const vest=Number(p.stripeGrants?.prices?.[yr]?.vestFMV?.[q-1])>0?path[yr].vestFMV[q-1]:priceAt(yr,q/4);
    const cohort=q===1?yr-1:yr;
    peg+=vest/grant(cohort)+vest/grant(cohort-1);
  }
  const share=Math.min(1,Math.max(0,Number(p.optimisticVestShare)||0));
  return 1-share+share*peg/8;
}
function normComp(p,yIdx,ledger){
  const result=nominalNormComp(p,yIdx,ledger);
  if(!p.optimisticVestShare||grantEngine.active(p))return result;
  const yr=(p.planStartYear||2026)+yIdx;
  return {...result,stock:result.stock*optimisticVestingFactor(p,yr)};
}
function nominalNormComp(p,yIdx,ledger){
  const last=NORM_COMP_YEARS-1;
  const cashAt=i=>p['normCashY'+i]??275000;
  const stockAt=i=>p['normStockY'+i]??150000;
  if(grantEngine.active(p)){
    const yr=(p.planStartYear||2026)+yIdx;
    if(!grantEngine.usesGrants(p,yr))return grantEngine.manualComp(p,yr);
    const eq=(ledger||grantEngine.compile({...p,planEndYear:Math.max(p.planEndYear||2058,yr)})).years[yr];
    const base=yIdx<NORM_COMP_YEARS?cashAt(yIdx):cashAt(last)*(1+(p.normGrowth??0.01))**(yIdx-last);
    return {cash:Math.max(0,base-grantEngine.award(p,yr).cashAlreadyIncluded)+eq.cash,stock:eq.stock,qcaCash:eq.cash};
  }
  const sy=p.planStartYear||2026, cutoff=Number.isInteger(p.normManualThroughYear)?p.normManualThroughYear:Infinity;
  const baseLast=Math.max(0,Math.min(last,cutoff-sy));
  if(yIdx<=baseLast)return{cash:cashAt(yIdx),stock:stockAt(yIdx)};
  const year=sy+yIdx, entries=Object.fromEntries(Object.entries(p.stripeManualLater||{}).filter(([y])=>Number(y)<=cutoff));
  if(entries[year])return {...entries[year]};
  const prior=Object.keys(entries).map(Number).filter(y=>y<year&&y>(p.planStartYear||2026)+last).sort((a,b)=>b-a)[0];
  if(prior!=null)return {cash:entries[prior].cash*(1+(p.normGrowth??.01))**(year-prior),stock:entries[prior].stock*(1+(p.normStockGrowth??p.normGrowth??.01))**(year-prior)};
  const n=yIdx-baseLast;
  return{
    cash:cashAt(baseLast)*(1+(p.normGrowth??0.01))**n,
    stock:stockAt(baseLast)*(1+(p.normStockGrowth??p.normGrowth??0.01))**n,
  };
}

// W-2 income remains active for every year before private practice starts.
// Unentered later years carry the last entered annual amount until edited.
function nancyW2Income(p,i){
  for(let j=i;j>=0;j--){const v=p['nancyW2Y'+j];if(Number.isFinite(v)&&v>=0)return v;}
  return 100000;
}

// ── Stripe equity ──────────────────────────────────────────────────────────
// Stripe is a single concentrated private-company position, NOT the diversified
// portfolio, so it gets its own explicit return path rather than p.investReturn.
function stripeReturn(p,yIdx){
  if(yIdx<STRIPE_RET_YEARS){
    const v=p['stripeRetY'+yIdx];
    if(typeof v==='number'&&isFinite(v))return v;
  }
  return p.stripeLongTermReturn??0.08;
}

// Average in-year growth factor for ONE year's grant, vesting in 4 equal quarterly lots.
// A lot vesting at the end of quarter q has (4-q)/4 of the year left to appreciate, so the
// Q4 lot earns nothing this year and the Q1 lot earns 9 months' worth. Without this, a
// grant that mostly vests in December would be credited a full year of appreciation.
// SUPERSEDED by the tender calendar below, and kept only so an older saved analysis can
// still be reproduced. It modelled Stripe as appreciating continuously through the year, so
// a Q1 vest earned nine months of growth and a Q4 vest earned none. A private company with
// discrete tender marks does not work that way: every share is worth the same February mark
// regardless of which quarter it vested in. stripeVestFactor is no longer used by run().
// stripeVestFactor is gone. It grew each quarterly vest by a partial year of return, which
// is what a PUBLIC position does. Stripe is private: every share sits at the February mark
// until the next tender, whenever in the year it vested, so the engine credits no intra-year
// growth at all. The helper had been dead since that rewrite, but it was still exported and
// still tested — a function asserting the opposite of what the model does, waiting to be
// picked up by someone who trusted it.

// ── The tender calendar ────────────────────────────────────────────────────
// Stripe is private, so there is no continuous price. The only number anything transacts at
// is the mark set at the February tender, and it holds until the NEXT February tender. Two
// consequences run through the whole model:
//
//   1. A sale during year Y executes at the Feb-Y mark. Year Y's return is not realisable
//      until Feb Y+1. So growth is credited at year END, after that year's sales.
//   2. A position observed mid-year is stated at the Feb mark and ALREADY CONTAINS every
//      vest that has landed so far this year.
//
// Vest dates, as [month, day]: 15 March, 15 June, 15 September, 15 December.
//
// The DAY matters and a month-level schedule got this wrong. A position observed on 11
// September has NOT had the September vest — it lands four days later — so half the grant
// is still ahead, not a quarter. Rounding the schedule to months moved a whole quarterly
// vest into the opening balance that had not happened yet.
//
// Note these are vest dates, not the tender. The tender is in February and sets the PRICE;
// these set when shares arrive. They are different events and the engine keeps them apart.
const STRIPE_VEST_DATES=[[3,15],[6,15],[9,15],[12,15]];
// Legacy month-only form, still exported for callers that only need the months.
const STRIPE_VEST_MONTHS=STRIPE_VEST_DATES.map(([m])=>m);

// A plan may override the schedule either way: `stripeVestDates` as [month,day] pairs, or
// the older `stripeVestMonths`, whose vests are treated as landing on the 1st so that the
// old "vested if its month has been reached" reading is preserved exactly.
function vestDates(p){
  if(Array.isArray(p&&p.stripeVestDates)&&p.stripeVestDates.length)return p.stripeVestDates;
  if(Array.isArray(p&&p.stripeVestMonths)&&p.stripeVestMonths.length)
    return p.stripeVestMonths.map(m=>[m,1]);
  return STRIPE_VEST_DATES;
}
// ── The stub year ────────────────────────────────────────────────────────────
// A plan is built from balances observed on a DATE, and that date is usually not 1 January.
// Everything between the start of the year and that date has already happened and is
// already inside the opening balances. Running a full year of income, spending, saving and
// return on top of them counts those months twice — which is how a position observed at
// $1.59M in September projected to $1.87M by New Year, a $280K gain in fifteen weeks.
//
// `observedOn` is an ISO date. Absent, the whole first year is treated as still ahead,
// which is right for a plan built from 1 January figures and is the engine's default so
// that nothing moves implicitly.
function yearRemaining(p){
  const sy=p.planStartYear||2026;
  if(!p.observedOn)return 1;
  const on=Date.parse(/T/.test(p.observedOn)?p.observedOn:p.observedOn+'T00:00:00Z');
  if(!isFinite(on))return 1;                    // unparseable: assume nothing has happened
  const y=new Date(on).getUTCFullYear();
  if(y<sy)return 1;                             // observed before the plan opens
  if(y>sy)return 0;                             // observed after it closes
  const start=Date.UTC(sy,0,1),end=Date.UTC(sy+1,0,1);
  return Math.min(1,Math.max(0,(end-on)/(end-start)));
}

// The twelve lines inside "living", in the order they are read. Named here rather than at
// each call site, because a surface that invented its own order would put charity beside
// groceries in one place and not another.
const LIV_KEYS=['groceries','dining','shopping','clothing','vacations','auto','insurance',
  'misc','entertainment','charity','medical','transit','utilities'];

// An exact, named living-category value for one plan year. These overrides are intentionally
// separate from expenseAdjY: "set 2027 Misc to $13,125" belongs inside Living, while a truly
// uncategorised renovation or wedding can still live in the one-off column. The key shape is
// kept flat so it survives the same scenario/persistence path as every other plan input.
const livingCategoryKey=(category,yearIndex)=>`living${category[0].toUpperCase()+category.slice(1)}Y${yearIndex}`;
// Reaches the whole plan, not just the first eleven years: the table lets any year's line be
// edited, and carrying an edit forward means writing every later year it covers. One-off
// adjustments keep their own, shorter limit.
const LIV_OVERRIDE_MAX=40;
const CLOTHING_SHARE=0.30;
function livingCategoryOverride(p,category,yr,sy){
  if(!LIV_KEYS.includes(category))return null;
  const i=yr-(sy||p.planStartYear||2026);
  if(i<0||i>LIV_OVERRIDE_MAX)return null;
  const key=livingCategoryKey(category,i);
  if(!p||p[key]===undefined||p[key]===null||p[key]==='')return null;
  const v=Number(p[key]);
  return Number.isFinite(v)?Math.max(0,Math.round(v)):null;
}

// ── Budget rules ─────────────────────────────────────────────────────────────
// A line can follow a RULE instead of the model's own working-out. A rule is a segment that
// starts in a year and keeps applying until the next segment starts — which is how "set it
// once and let it roll" works without a figure for every year.
//   amount : a dollar figure for the year it starts, growing at expense inflation after that
//   pct    : a share of that year's income, every year — it MOVES with income
//   model  : go back to the model's figure from this year on
// Precedence, most specific first: a pin for one named year (livingXxxY<i>), then the rule in
// force that year, then the model. Charity is also resolved before calculating its deduction;
// income-linked giving is solved against the resulting take-home.
const BUDGET_KINDS=['amount','pct','model'];
function budgetSegment(p,category,yr){
  const segs=p&&p.budgetRules&&p.budgetRules[category];
  if(!Array.isArray(segs))return null;
  let best=null;
  for(const s of segs){
    if(!s||!BUDGET_KINDS.includes(s.kind)||!Number.isFinite(Number(s.from))||Number(s.from)>yr)continue;
    if(!best||Number(s.from)>=Number(best.from))best=s;
  }
  return best;
}
function budgetValue(p,category,yr,income){
  const seg=budgetSegment(p,category,yr);
  if(!seg||seg.kind==='model')return null;
  const v=Number(seg.value);
  if(!Number.isFinite(v)||v<0)return null;
  if(seg.kind==='amount')return Math.round(v*(1+(Number(p.expenseInflation)||0))**(yr-Number(seg.from)));
  const refs=p.sharedBudgetIncome||{};
  const years=Object.keys(refs).map(Number).sort((a,b)=>a-b);
  const reference=refs[yr]||refs[years.filter(y=>y<=yr).at(-1)??years[0]];
  // Shared spending lines are measured against one reference income so every case spends the same. The
  // emergency fund is not spending: it is a share of this case's own income, whichever case it is.
  const shared=category!=='emergency'&&commonHousehold(p)&&reference;
  const basis=shared||income;
  const base=seg.basis==='gross'?basis.gross:basis.net;
  return Math.max(0,Math.round(v*(Number(base)||0)));
}
// ── Plan items ───────────────────────────────────────────────────────────────
// Known costs that arrive with a life event — a bar mitzvah, summer camp, furnishing a house —
// kept as NAMED additions rather than folded into a line's figure. Each adds an amount to a
// chosen line (or to the one-off column) for the years it covers, growing with inflation unless
// told otherwise. They sit on top of whatever else the line is doing, a rule or a pin included,
// so adding one never silently overwrites a choice, and removing it puts things back.
function resolvePlanItem(p,it){
  if(!it)return null;
  if(it.anchor==='purchase'){
    const year=Number(p.homePurchaseYear);
    return p.housingMode==='rent'||!Number.isInteger(year)?null:{...it,from:year,to:year};
  }
  if(it.child==null)return it;
  const child=Number(it.child),birth=Number(p['kid'+child+'Birth']);
  if(!Number.isInteger(child)||child<1||child>(p.numKids??1)||!Number.isInteger(birth)||birth<1900)return null;
  return {...it,from:birth+it.fromAge,to:birth+it.toAge};
}
function planItemsFor(p,yr){
  const lines={};let oneOff=0;
  const infl=Number(p&&p.expenseInflation)||0;
  for(const raw of (Array.isArray(p&&p.planItems)?p.planItems:[])){
    const it=resolvePlanItem(p,raw);
    if(!it)continue;
    const from=Number(it.from),to=Number(it.to),amt=Number(it.amount);
    if(!Number.isFinite(from)||!Number.isFinite(to)||!Number.isFinite(amt)||yr<from||yr>to)continue;
    const v=amt*(it.grow===false?1:(1+infl)**(yr-from));
    if(LIV_KEYS.includes(it.category))lines[it.category]=(lines[it.category]||0)+v;else oneOff+=v;
  }
  return{lines,oneOff:Math.round(oneOff)};
}
// A recurring or one-time extra cost used only to ask "how much more could be spent?". It never
// comes from a saved plan — the solver sets it on a copy — and without it nothing changes.
function probeAdjFor(p,yr){
  const v=Number(p&&p.headroomShift);
  if(!Number.isFinite(v)||v===0)return 0;
  const from=Number(p.headroomFrom),to=p.headroomTo==null?Infinity:Number(p.headroomTo);
  if(yr<from||yr>to)return 0;
  return Math.round(v*(1+(Number(p.expenseInflation)||0))**(yr-from));
}

// ── One-off spending, in the year it happens ─────────────────────────────────
// Everything else on the expense side is a LEVEL or a RATE: a monthly rent, a grocery
// baseline, an inflation assumption. All of them apply to every year, so there was no way to
// say "2027 costs $20K more because the baby arrives" without also saying it about 2028 and
// every year after — the advisor's only honest answer was that it could not do it.
//
// `expenseAdjY0…Y10` is a signed dollar adjustment for one specific year, indexed from the
// plan's start. Negative is allowed and means the opposite: a year you skip the holiday.
//
// It is NOT inflated. A figure someone typed against a named year is a figure in that year's
// dollars; compounding it would quietly turn $20,000 in 2027 into something they never said.
// It is NOT scaled by the stub fraction either, for the same reason — the amount is stated
// for the year, not spread across it.
const EXPENSE_ADJ_MAX=10;
function expenseAdjFor(p,yr,sy){
  const i=yr-(sy||p.planStartYear||2026);
  if(i<0||i>EXPENSE_ADJ_MAX)return 0;
  const v=Number(p&&p['expenseAdjY'+i]);
  return Number.isFinite(v)?Math.round(v):0;
}

// Vests are quantised to the dates they actually land on, not to a share of the calendar —
// a position observed on 11 September has had the February, May and August vests, and only
// November is still ahead. That is a quarter of the grant, not the 30% of the year that is
// left. The two fractions are deliberately different and both are right.
function stripeVestRemaining(p){
  const dates=vestDates(p);
  const obs=observedDay(p);
  if(obs==null)return 1;                        // no observation date given: assume Jan 1
  const landed=dates.filter(([m,d])=>m<obs.m||(m===obs.m&&d<=obs.d)).length;
  return Math.max(0,(dates.length-landed)/dates.length);
}
// Where in the year the observation falls, as {m,d}. An explicit `stripeObservedMonth` is
// month-only and keeps its original meaning — "this month has been reached" — which is the
// last day of it, so a vest anywhere in that month counts as landed.
function observedDay(p){
  if(p&&p.stripeObservedMonth!=null)return{m:p.stripeObservedMonth,d:31};
  const sy=(p&&p.planStartYear)||2026;
  if(!p||!p.observedOn)return null;
  const on=Date.parse(/T/.test(p.observedOn)?p.observedOn:p.observedOn+'T00:00:00Z');
  if(!isFinite(on))return null;
  const dt=new Date(on);
  if(dt.getUTCFullYear()<sy)return null;        // before the plan opens: nothing has landed
  if(dt.getUTCFullYear()>sy)return{m:12,d:31};  // after it closes: everything has
  return{m:dt.getUTCMonth()+1,d:dt.getUTCDate()};
}
// The observation month, for callers that only need it.
function observedMonth(p){const o=observedDay(p);return o?o.m:null}

// ── Tax withheld on a vest ─────────────────────────────────────────────────
// What lands in the brokerage account is NOT the grant. Shares are withheld at vest to
// cover the income tax, and what remains — the after-tax position — is the number a person
// reads off their equity portal. Adding a GROSS grant to an AFTER-TAX opening balance
// overstates the holding by the entire withholding, every single year.
//
// Two ways to price it, and the difference matters:
//   • The household's MARGINAL rate. Exact, self-consistent with the rest of the engine,
//     and the right answer for the tax ultimately owed. This is the default because it is
//     derived rather than assumed.
//   • The actual SUPPLEMENTAL WITHHOLDING rate the employer applies (a flat federal rate
//     plus flat state and city rates). This is what determines how many shares are really
//     withheld, and it is usually not the marginal rate. Supply it from a paystub as
//     `stripeVestWithholdingRate` and the model uses it instead.
// Either way the identity holds: cash + after-tax equity = total after-tax compensation.
// Over- or under-withholding simply moves the difference between the two, which is exactly
// what it does in life when the return is filed.
function vestTaxRate(p,taxAll,taxParams,grossIncome,yr,ctcKids,normStock){
  const override=p.stripeVestWithholdingRate;
  if(override!=null&&override>=0&&override<1)return override;
  if(normStock<=0)return 0;
  // Marginal: what the household's whole tax bill would be without the grant. The stock is
  // the top slice of income, so its incremental tax is the difference.
  const without=calcTax(grossIncome-normStock,
    {...taxParams,_normW2:Math.max(0,(taxParams._normW2||0)-normStock)},yr,ctcKids);
  return Math.min(0.9,Math.max(0,(taxAll.allInTax-without.allInTax)/normStock));
}

// ── Stripe lot ledger ──────────────────────────────────────────────────────
// Holdings are kept as dated lots {v: value, b: cost basis, yr: vest year} rather than one
// blended pool, because a forced sale picks lots by specific identification: the ones with
// the SMALLEST unrealised gain go first, since tax per dollar raised is (gain/value) × rate.
// Averaging basis across every lot would overstate the tax on every forced sale — the newest
// shares have barely appreciated and are exactly what you would sell in practice.
function lotsValue(lots){let t=0;for(const L of lots)t+=L.v;return t}
function lotsBasis(lots){let t=0;for(const L of lots)t+=L.b;return t}

// Raise `netNeeded` in after-tax cash from `lots`, cheapest-to-sell first. Mutates the lots.
function sellLots(lots,netNeeded,capRate,grossLimit=Infinity){
  let gross=0,tax=0,gain=0,need=netNeeded;
  // Ascending unrealised-gain fraction. Ties and zero-value lots fall out harmlessly.
  const order=[...lots].sort((a,b)=>
    (a.v>0?(a.v-a.b)/a.v:0)-(b.v>0?(b.v-b.b)/b.v:0));
  for(const L of order){
    if(need<=1e-6||L.v<=1e-6)continue;
    const gainFrac=Math.max(0,(L.v-L.b)/L.v);
    const rate=gainFrac*capRate;
    const take=Math.max(0,Math.min(need/(1-rate),L.v,grossLimit-gross));
    const frac=take/L.v;              // capture before mutating
    L.b*=Math.max(0,1-frac);          // basis leaves proportionally with the shares sold
    L.v-=take;
    gross+=take;gain+=take*gainFrac;tax+=take*rate;need-=take*(1-rate);
  }
  return{gross,tax,gain,shortfall:Math.max(0,need)};
}

// How much of this year's NEWLY VESTED stock to sell for cash, per the retention policy.
// Always returns a vest-date dollar amount within [0, newStock]; legacy/previously-retained
// Stripe is never sold automatically under any policy.
//   netCash  — the year's cash flow before any stock sale (negative = shortfall)
//   liqGrown — the diversified pool after a full year of return, before this year's flows
//   td       — effective tax drag on liquidating diversified assets
function stripeSellAmount(p,newStock,netCash,liqGrown,ret,td){
  const need=Math.max(0,-netCash);
  const clamp=x=>Math.max(0,Math.min(newStock,x));
  // Minimum sale that leaves the diversified pool at or above `floor` at year end.
  // Solved in closed form off the same half-year-convention arithmetic used below, so the
  // policies stay deterministic instead of needing a search.
  const sellForFloor=floor=>{
    const depositNeeded=(floor-liqGrown)/(1+ret/2);
    if(depositNeeded>=0)return depositNeeded-netCash; // pool is short: cash must go IN
    const maxDraw=(liqGrown-floor)*(1-td)/(1+ret/2);  // pool can absorb this much
    return need-maxDraw;
  };
  switch(p.stripePolicy||'deficit'){
    case 'sell':   return newStock;                    // treat all vesting stock as cash
    // "Retain all" still sells if the diversified pool would otherwise go negative —
    // holding stock while the checking account overdrafts isn't a real-world option.
    case 'retain': return clamp(sellForFloor(0));
    case 'floor':  return clamp(sellForFloor(p.liquidReserveFloor??p.stripeLiquidFloor??500000));
    // Fixed % carries the same solvency backstop, so a low % can't silently bankrupt the
    // plan while a year's worth of sellable stock sits untouched.
    case 'pct':    return clamp(Math.max(newStock*(p.stripeSellPct??0.3),sellForFloor(0)));
    case 'deficit':
    default:       return clamp(need); // sell only enough to close this year's cash gap
  }
}

// Years the plan actually reaches for savings — see the note at the return of run().
// Exported so UI code holding only the rows asks exactly the same question the engine does.
function drawYears(R){return R.filter(r=>r.sold>0||r.sHold>0).length}

function run(p,rets,compiledGrants){
  const fiEngine=typeof module!=='undefined'&&module.exports?require('./financial-independence.js'):window.PlannerFI;
  if(p.fiConfig?.enabled&&!p._fiPrepared)return run(fiEngine.prepare(p,run),rets,compiledGrants);
  const fi=p.fiConfig?.enabled?p.fiConfig:null;
  const sy=p.planStartYear||2026;
  const ey=p.planEndYear||2058;
  if(p.optimisticVestShare&&!grantEngine.active(p))
    p={...p,_optimisticPricePath:grantEngine.pricePath({...p,stripeGrants:p.stripeGrants||{}},sy-2,ey+1)};
  const kids=[p.kid1Birth];
  if(p.numKids>=2)kids.push(p.kid2Birth);
  if(p.numKids>=3)kids.push(p.kid3Birth);
  if(p.numKids>=4)kids.push(p.kid4Birth);
  const dp=p.housingMode==='rent'?0:p.homePrice*(p.downPctg/100),ma=p.housingMode==='rent'?0:p.homePrice-dp,am=mPmt(ma,p.mortgageRate/100);
  // F3. `||` treats a deliberate zero as absent, so a household with no retirement balance
  // was silently given $210,000 of it. Nullish coalescing preserves an explicit zero.
  // ── Private assets that are not vested Stripe ────────────────────────────
  // Angel investments, a stake in something, a private fund. Real wealth, and until now the
  // plan had nowhere to put it: the opening reads cash + taxable into `liq` and vested Stripe
  // into its own pool, so a private holding of any other kind fell out of the projection
  // entirely — present in the observed net worth, absent from every year the plan draws.
  //
  // They COMPOUND at the diversified portfolio's return, because that is what they are:
  // investments that appreciate, not a static balance. Borrowed rather than separately
  // assumed — a rate invented for a specific angel investment would be a guess wearing a
  // number — and it is a consequential choice either way: $51,500 at 6% for thirty-two years
  // is roughly $300K, so carrying them flat understates net worth by about as much as
  // leaving them out did.
  //
  // Outside the FI What-If, these remain illiquid and cannot fund expenses.
  // Within FI, only the configured tradable share becomes eligible for sales from
  // its specified liquidity year; taxes apply to realized gains on actual sales.
  // The locked remainder never enters the liquidity waterfall.
  const otherAssetsStart=Math.max(0,Number(p.otherAssets??0)||0);
  let liq=p.startingLiquid,k401=p.k401Start??210000,otherAssets=otherAssetsStart,tT=0,tC=0,tTx=0,tS=0;
   // FI-only: public/otherwise saleable private investments remain in their own pool
   // until actually sold. This avoids treating a future listing as cash or taxing it twice.
   let privateUnlocked=false,privateTradable=0,privateTradableBasis=0;
  // Non-mortgage debt. Absent means zero, and an explicit zero must survive — same
  // nullish-coalescing reason as k401Start above. See the note at `nw` for why this is a
  // flat offset and not a drawdown on liq.
  const otherDebt=Math.abs(Number(p.otherDebt??0))||0;

  // Stripe equity is a wholly separate pool from the diversified `liq`. Basis matters
  // because RSU cost basis IS the vest-date FMV — selling at vest produces essentially no
  // capital gain (the W2 tax was already paid), and only post-vest appreciation is ever a
  // taxable gain. Pre-existing holdings default to basis = value for the same reason.
  // Pre-existing holdings start as a single lot. Basis defaults to full value because these
  // are vested RSUs, whose basis IS the vest-date price.
  const lots=[];
  if((p.startingStripeEquity||0)>0)lots.push({v:p.startingStripeEquity,b:p.startingStripeEquity*(p.stripeStartingBasisPct??1),yr:sy-1});
  let tSNew=0,tSSold=0,tSRet=0,tSHold=0,tSGainTax=0;
  const ssEngine=typeof module!=='undefined'&&module.exports?require('./social-security.js'):window.PlannerSS;
  const ssState=fi?ssEngine.create(p,fi):null;
  const R=[];
  let carryingPrice=null;
  const grantLedger=grantEngine.active(p)?(compiledGrants||grantEngine.compile(p)):null;
  const simplePrices=p.stripeSimplified&&p.stripeGrants?.referenceTender>0?grantEngine.pricePath(p,sy-1,ey+1):null;
  for(let yr=sy;yr<=ey;yr++){
    const fiOn=!!fi&&yr>=fi.transitionYear;
    const sharedReturn=fiOn&&Number.isFinite(fi.portfolioReturn);
    if(fiOn&&!privateUnlocked&&yr>=fi.privateLiquidityYear){
      privateUnlocked=true;
      privateTradable=otherAssets*fi.privateLiquidityPct;
      privateTradableBasis=otherAssetsStart*fi.privateLiquidityPct*fi.privateBasisPct;
    }
    const k401Opening=k401;
    const nk=kids.filter(k=>yr>=k).length;
    const yIdx=yr-sy;
    let {cash:normCash,stock:normStock}=normComp(p,yIdx,grantLedger);
    let eqYear=grantLedger?(grantEngine.usesGrants(p,yr)?grantLedger.years[yr]:grantEngine.manualYear(p,yr,grantLedger.prices)):null;
    const shock=p._annualStress?.[yr]||{};
    const normScale=Math.max(0,Math.min(1,Number(shock.normIncomeScale??1)));
    normCash*=normScale;normStock*=normScale;
    if(eqYear&&normScale!==1){
      const scale=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,['stock','cash','market','shares','arg','peg','qcaStock'].includes(k)&&typeof v==='number'?v*normScale:v]));
      eqYear={...scale(eqYear),events:eqYear.events.map(scale)};
    }
    const obs=yIdx===0?observedDay(p):null;
    let nancyGross,nancyIsSolo=false,nancySENet=0,nancyOH=0,nancyOffice=0;
    if(yr<p.nancyRampYear){nancyGross=nancyW2Income(p,yIdx)}
    else{
      nancyIsSolo=p.nancySoloPractice===1;
      const yrsIn=yr-p.nancyRampYear;
      let cl=yrsIn<0?0:yrsIn>=p.nancyRampYears?p.nancyMaxClients:p.nancyRampClients+(p.nancyMaxClients-p.nancyRampClients)*(yrsIn/p.nancyRampYears);
      nancyGross=Math.round(cl*p.nancyHourlyRate*p.nancyWeeksPerYear);
      if(nancyIsSolo){
        nancyOH=p.nancyPracticeOverhead;
        // The office allocates housing costs already charged below; it is a deduction,
        // not a second cash expense on top of the same home's running costs.
        nancyOffice=p.housingMode!=='rent'&&yr>=p.homePurchaseYear?p.nancyHomeOfficeDeduct:0;
        nancySENet=Math.max(0,nancyGross-nancyOH-nancyOffice);
      }
    }
    let fiNormSE=0,fiNormOH=0;
    if(fiOn){
      const years=yr-fi.transitionYear,earnings=fi.stress==='earnings25'?.75:fi.stress==='earnings50'?.5:fi.stress==='combined'&&years===0?0:1;
      const early=fi.stress==='early'?10:0;
      const normAge=yr-fi.normBirthYear,nancyAge=yr-fi.nancyBirthYear;
      const normWorking=normAge<fi.normStopAge-early&&normAge<fi.normDeathAge,nancyWorking=nancyAge<fi.nancyStopAge-early&&nancyAge<fi.nancyDeathAge;
      // Optional later work REPLACES regular income during its window; it never stacks.
      const normLate=normAge>=fi.normLateStart&&normAge<=fi.normLateEnd&&normAge>=fi.normStopAge-early&&normAge<fi.normDeathAge;
      const nancyLate=nancyAge>=fi.nancyLateStart&&nancyAge<=fi.nancyLateEnd&&nancyAge>=fi.nancyStopAge-early&&nancyAge<fi.nancyDeathAge;
      normCash=normWorking?fi.normIncome*(1+fi.normGrowth)**years*earnings:normLate?fi.normLateIncome*(1+fi.normLateGrowth)**(normAge-fi.normLateStart)*earnings:0;
      // January 1 exit: unvested awards forfeit unless a documented annual continuation is entered.
      normStock=sharedReturn?0:Math.max(0,Number(fi.vests?.[yr]||0));eqYear=null;
      normCash*=normScale;normStock*=normScale;
      if(fi.normType==='consulting'){fiNormOH=normCash>0?fi.consultingOverhead*(1+(p.expenseInflation||0))**years:0;fiNormSE=Math.max(0,normCash-fiNormOH);}
      nancyGross=nancyWorking?fi.nancyIncome*(1+fi.nancyGrowth)**years*earnings:nancyLate?fi.nancyLateIncome*(1+fi.nancyLateGrowth)**(nancyAge-fi.nancyLateStart)*earnings:0;nancyIsSolo=true;
      nancyOH=nancyGross>0?p.nancyPracticeOverhead:0;
      nancyOffice=nancyGross>0&&p.housingMode!=='rent'&&yr>=p.homePurchaseYear?p.nancyHomeOfficeDeduct:0;
      nancySENet=Math.max(0,nancyGross-nancyOH-nancyOffice);
    }
    const uncappedGross=normCash+normStock+nancyGross;
    const cap=fiOn?0:Number(p.combinedIncomeCap)||0;
    const incomeScale=cap>0&&uncappedGross>cap?cap/uncappedGross:1;
    if(incomeScale<1){
      normCash*=incomeScale;normStock*=incomeScale;nancyGross*=incomeScale;
      if(nancyIsSolo)nancySENet=Math.max(0,nancyGross-nancyOH-nancyOffice);
      if(eqYear){
        const scaled=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,['stock','cash','market','shares','arg','peg','qcaStock'].includes(k)&&typeof v==='number'?v*incomeScale:v]));
        eqYear={...scaled(eqYear),events:eqYear.events.map(scaled),incomeCapScale:incomeScale};
      }
    }
    const futureEvents=eqYear?.events.filter(e=>{const m=Number(e.date.slice(5,7)),d=Number(e.date.slice(8,10));return !obs||m>obs.m||(m===obs.m&&d>obs.d);});
    const normW2=normCash+normStock;
    const grossIncome=normW2+nancyGross;
    // How much of this year is still ahead of the observation date. 1 for every year after
    // the first, and 1 in the first year too unless the plan says when it was observed.
    const stub=yIdx===0?yearRemaining(p):1;
    const ctcKids=kids.filter(k=>yr>=k&&(yr-k)<17).length;
    const fiContrib=fiOn?Math.min(fi.contribution,yr<2027?24500:25500*(1+(p.taxInflation??.025))**(yr-2027),fi.normType==='consulting'?fiNormSE*.20:Math.max(0,normCash)):p.pretax401k*normScale;
    const ss=ssState?ssState.step(yr,(fiOn&&fi.normType==='consulting'?normStock:normW2)+fiNormSE*.9235,(nancyIsSolo?nancySENet*.9235:nancyGross),normCash+normStock-fiNormOH,nancyIsSolo?nancySENet:nancyGross):null;
    const socialSecurity=ss?ss.total:0;
    const taxP={...p,_socialSecurity:socialSecurity,_fiSingle:fiOn&&ss.single,_fiWageGrowth:fiOn?fi.ssWageGrowth:null,_fiOver65:fiOn?[ss.people.norm,ss.people.nancy].filter(d=>d.alive&&d.age>=65).length:0,locationConfig:fiOn?{...p.locationConfig,normNySource:fi.normNySource,practiceNySource:fi.practiceNySource}:p.locationConfig,pretax401k:fiContrib,pretaxBenefits:fiOn?0:p.pretaxBenefits*normScale,_normW2:fiOn&&fi.normType==='consulting'?normStock:normW2,_normSE:fiNormSE,_normOverhead:fiNormOH,_nancyW2:nancyIsSolo?0:nancyGross,_nancySE:nancyIsSolo?nancySENet:0,_nancyOverhead:nancyIsSolo?nancyOH:0,_taxDependents:kids.filter(k=>yr>=k&&yr-k<19).length};
    const itemAdds=planItemsFor(p,yr);
    const stressCost=Math.max(0,Number(shock.expenseMultiplier??1));
    const rawCharity=p._fiExpenses?.[yr]?.liv?.charity;
    const charityBase=(p.baseCharity||0)*(1+(p.expenseInflation||0))**(yr-sy);
    const charityPin=livingCategoryOverride(p,'charity',yr,sy);
    const charityAt=income=>rawCharity??Math.round(
      ((charityPin??budgetValue(p,'charity',yr,{net:income,gross:grossIncome})??charityBase)
      +(itemAdds.lines.charity||0))*locationSpendingFactor(p,'charity',yr)*stressCost);
    const qualifiedShare=Math.max(0,Math.min(1,p.qualifiedCharityShare??1));
    taxP._qualifiedCharity=(rawCharity??charityBase)*qualifiedShare;
    let tax=calcTax(grossIncome,taxP,yr,ctcKids);
    for(let i=0;i<16;i++){
      const next=charityAt(tax.net)*qualifiedShare;
      if(Math.abs(next-taxP._qualifiedCharity)<.01)break;
      taxP._qualifiedCharity=next;
      tax=calcTax(grossIncome,taxP,yr,ctcKids);
    }
    // tax.net nets ALL household tax out of ALL comp (cash + stock). Backing the stock
    // straight out leaves exactly the spendable figure:
    //   normCash + nancyGross − taxes − pretax − practice overhead
    // This is equivalent to real sell-to-cover withholding — charging the grant's
    // withholding against cash and receiving the grant gross nets out identically once the
    // resulting shortfall is closed by selling that same stock in the waterfall below.
    // The grant arrives net of withholding; the cash side keeps everything else. Defining
    // cash as the residual means the two always sum to total after-tax compensation, so a
    // change in the withholding rate moves dollars between them and never creates any.
    const vestRate=vestTaxRate(p,tax,taxP,grossIncome,yr,ctcKids,normStock);
    const normStockNet=normStock*(1-vestRate);
    // Tax is computed on the WHOLE year's income, because that is the liability actually
    // owed for it and the effective rate reflects earnings already booked. Only the share of
    // the resulting net that is still to be RECEIVED is spendable from here.
    const qcaCash=eqYear?.cash||0;
    const qcaRate=qcaCash>0?vestTaxRate(p,tax,taxP,grossIncome,yr,ctcKids,qcaCash):0;
    const qcaRemaining=futureEvents?.reduce((s,e)=>s+e.cash,0)||0;
    const cashAvail=(tax.net-normStockNet-qcaCash*(1-qcaRate))*stub+qcaRemaining*(1-qcaRate);
    const futureStockIncome=eqYear?futureEvents.reduce((s,e)=>s+e.stock,0):normStock*(yIdx===0?stripeVestRemaining(p):1);
    const remainingNetComp=cashAvail+futureStockIncome*(1-vestRate);
    const priorMagi=R.find(r=>r.yr===yr-2)?.fiMagi??tax.agi;
    const medicare=fiOn?ssEngine.medicare(p,fi,yr,priorMagi,ss.single):{base:0,irmaa:0,incremental:0};
    const under65=fiOn?['norm','nancy'].filter(w=>yr-fi[w+'BirthYear']<65&&yr-fi[w+'BirthYear']<fi[w+'DeathAge']).length:0;
    const fiHealth=fiOn?fi.extraHealth*(1+fi.healthInflation)**(yr-fi.transitionYear)*under65/2+medicare.incremental:0;
    const inc=cashAvail;
    // ── The same year, stated as a WHOLE year ──
    // The stub exists because the months before the observation date are already inside the
    // opening balances, and the projection must not compound them twice. But "what does this
    // year cost, and does it cover itself" is a question about the calendar year, and a table
    // comparing a quarter of 2026 against all of 2027 answers nothing.
    //
    // Substituting stub=1 collapses: the whole year's QCA cash cancels the term subtracting
    // it, and the whole year's vest cancels the stock withheld from it. What is left is the
    // year's own after-tax income — which is what it should be.
    const incFull=tax.net-normStockNet;
    // A shared FI portfolio earns one return from January of the exit year.
    // Simulation draws already incorporate the applicable year's mean.
    const ordinaryRet=rets?rets[yIdx]:sharedReturn?fi.portfolioReturn:p.investReturn;
    const retFull=Number.isFinite(shock.market)?shock.market:fiOn&&fi.stress==='downturn'&&yr===fi.transitionYear?-.30:ordinaryRet;
    // The opening balance already contains this year's market moves up to the observation
    // date, so only the remainder of the year may be compounded onto it. Compounded, not
    // scaled: a third of a year at 6% is (1.06)^(1/3)−1, not 2%.
    const ret=stub>=1?retFull:Math.pow(1+retFull,stub)-1;
    // Half-year convention: prior balance compounds a full year, this year's
    // contributions (deposited throughout the year) earn ~half a year of return.
    // Contributions are pro-rated too — the ones already made are inside k401Start.
    k401=k401*(1+ret)+(fiOn?fiContrib:(p.pretax401k+p.company401kMatch)*normScale)*stub*(1+ret/2);
    const sub=p.housingMode!=='rent'&&yr>=p.homePurchaseYear;
    // Property tax = rate × current home value (appreciates each year). Falls back
    // to legacy flat propTaxBase/homePrice for saved states without a rate.
    const ptRate=locationPropertyRate(p,yr);
    const homeVal=sub?p.homePrice*(1+p.homeAppreciation)**(yr-p.homePurchaseYear):0;
    const ptax=sub?ptRate*homeVal:0;
    const monthlyRent=modeledMonthlyRent(p,yr);
    const mortgagePayment=sub&&yr<p.homePurchaseYear+30?am:0;
    const ownershipInflation=sub?1.02**(yr-p.homePurchaseYear):1;
    const annualInsurance=sub?insuranceFor(p.homePrice,p):0;
    let payment=sub?mortgagePayment+ptax+annualInsurance*ownershipInflation:monthlyRent*12;
    let housingAndUpkeep=sub?mortgagePayment+ptax+((p.maintBase??0)+annualInsurance)*ownershipInflation:payment;
    const inf=(1+p.expenseInflation)**(yr-sy);
    let gr=p.baseGroceries*inf,di=p.baseDining*inf,sh=p.baseShopping*inf,va=(nk>0?p.postKidVacations:p.baseVacations)*inf;
    let au=p.baseAuto*inf,ins=p.baseInsurance*inf,mi=p.baseMisc*inf,en=p.baseEntertainment*inf;
    let ch=p.baseCharity*inf,md=p.baseMedical*inf,tr=p.baseTransit*inf,ut=p.baseUtilsPhoneNet*inf;
    if(sub&&!commonHousehold(p)){au+=p.suburbAutoBoost*inf;ins+=p.suburbInsBoost*inf;ut+=p.suburbUtilBoost*inf;tr*=.4}
    let childClothing=0;
    for(const kb of kids){if(yr<kb)continue;const a=yr-kb,c=p.nycFamilyBudget?nycKidCost(a):kidCost(a);childClothing+=(c.c||0)*inf;gr+=c.g*inf;di+=c.d*inf;sh+=c.s*inf;md+=c.m*inf;mi+=c.x*inf;en+=c.e*inf;va+=c.v*inf}
    // Living is twelve things, and reporting only their sum meant the largest line on the
    // expense side was the one nobody could see inside. Kept as parts from here on: each is
    // scaled and rounded on its own, and the total is their SUM — so the figures printed
    // beneath the heading add up to the heading, which is the rule everywhere else here.
    // Clothing is carved out of shopping, not added to it: it is a share of the same figure,
    // children's costs included, so splitting the line moves no money and the total is the one
    // the plan had before it existed. Each year takes its own share of that year's shopping.
    const clShare=Math.min(1,Math.max(0,Number(p.clothingShare??CLOTHING_SHARE)));
    // Whole dollars, so the two lines round to exactly what the one line did.
    const cl=p.nycFamilyBudget?Math.round(p.baseShopping*inf*clShare+childClothing):Math.round(sh*clShare);sh-=p.nycFamilyBudget?p.baseShopping*inf*clShare:cl;
    const livRaw={groceries:gr,dining:di,shopping:sh,clothing:cl,vacations:va,auto:au,insurance:ins,
      misc:mi,entertainment:en,charity:ch,medical:md,transit:tr,utilities:ut};
    // Where each line's figure came from, so a screen can say so instead of implying the
    // model worked it out: a pin for this year, a budget rule, or the model itself.
    const livSrc={};
    for(const category of LIV_KEYS){
      const exact=livingCategoryOverride(p,category,yr,sy);
      if(exact!==null){livRaw[category]=exact;livSrc[category]='pin';continue}
      const ruled=budgetValue(p,category,yr,{net:tax.net,gross:tax.gross});
      if(ruled!==null){livRaw[category]=ruled;livSrc[category]='rule'}else livSrc[category]='model';
    }
    for(const k of Object.keys(itemAdds.lines))livRaw[k]+=itemAdds.lines[k];
    const locationAdds=locationAdditions(p,yr);
    for(const k of LIV_KEYS){livRaw[k]*=locationSpendingFactor(p,k,yr);if(livSrc[k]==='model')livRaw[k]+=locationAdds[k]||0;}
    for(const k of LIV_KEYS)livRaw[k]*=stressCost;
    const roundParts=(o,f)=>{
      const out={};for(const k of LIV_KEYS)out[k]=Math.round(o[k]*f);
      // Shopping and clothing are one figure in two lines; round the pair together so scaling a
      // part-year cannot make them disagree by a dollar with what the single line used to say.
      out.shopping=Math.round((o.shopping+o.clothing)*f)-out.clothing;
      return out};
    const sumParts=o=>LIV_KEYS.reduce((t,k)=>t+o[k],0);
    let liv=sumParts(roundParts(livRaw,1));
    // Later kids use half the first child's city rate. That already accounts for
    // moving out of the city, so apply the separate Deal adjustment only to Kid 1.
    const childEducation=kids.map((birth,i)=>({child:i+1,age:yr-birth,care:0,tuition:0}));
    let cc=0;
    const firstCareFactor=locationActive(p,yr)?Number(p.locationConfig.childcareFactor??.9):1;
    const monthlyCare=(p.childcareMonthly??2800)*(1+(p.childcareInflation??p.expenseInflation))**(yr-sy);
    for(let ki=0;ki<kids.length;ki++){
      const kb=kids[ki],a=yr-kb;
      const startAge=ki===0?p.kid1YeshivaStartAge:p.yeshivaStartAge;
      // Childcare does not begin at birth. Leave covers the first months, and charging a
      // newborn's whole first year is a bill for daycare nobody was using — on the default
      // plan that is a full twelve months of it, in the year a child arrives.
      //
      // `childcareStartMonths` is the child's age in MONTHS when it starts. A year covers the
      // child's months [a*12, a*12+12), so the months actually charged are that window's
      // overlap with everything from `start` onward. It falls out right at both ends: a start
      // of 7 charges 5 months in the birth year and 12 thereafter, and a start of 18 charges
      // none in the birth year and 6 in the next.
      const beforeCare=cc;
      if(a>=0&&a<startAge){
        if(ki===0&&Array.isArray(p.kid1CareSchedule)&&p.kid1CareSchedule.length){
          for(let month=a*12;month<(a+1)*12;month++){
            const phase=p.kid1CareSchedule.find(x=>x&&month>=x.fromMonth&&(x.untilMonth==null||month<x.untilMonth));
            if(phase)cc+=phase.monthly??monthlyCare*(phase.rateShare||0);
          }
        }else{
          const months=Math.max(0,Math.min(12,(a+1)*12-(Number(p.childcareStartMonths)||0)));
          cc+=monthlyCare*months*(ki===0?firstCareFactor:.5);
        }
      }
      childEducation[ki].care=(cc-beforeCare)*stressCost;
    }
    // Spending already incurred this year is behind the observation date and is already
    // reflected in the opening balances, so only the remainder is charged. Every reported
    // component is scaled, not just the total, so the parts still sum to it.
    // Kept before the scaling, because "what does 2026 cost" and "what is left of 2026" are
    // both fair questions and the stub row only ever answered the second one. Carried out
    // rather than recovered by dividing totE by stubFrac downstream: that division is off by
    // the rounding on four components, and a total that disagrees with the year beside it by
    // a few hundred dollars is exactly the kind of thing this table exists to rule out.
    cc*=stressCost;
    const frozen=fiOn?p._fiExpenses?.[yr]:null;
    if(frozen){payment=frozen.h;housingAndUpkeep=payment+(frozen.upkeep??0);cc=frozen.cc;for(const k of Object.keys(livRaw))livRaw[k]=frozen.liv[k]??0;liv=sumParts(livRaw);}
    const livFullParts=roundParts(livRaw,1);
    // Round ownership costs together so splitting upkeep preserves the spending total.
    const hFull=Math.round(payment),h=Math.round(payment*stub);
    const upkeepFull=Math.round(housingAndUpkeep)-hFull;
    const upkeep=Math.round(housingAndUpkeep*stub)-h;
    const livFull=liv,ccFull=cc;
    if(stub<1)cc*=stub;
    const livParts=stub<1?roundParts(livRaw,stub):livFullParts;
    liv=sumParts(livParts);
    tC+=cc;
    let tu=0;
    for(let ki=0;ki<kids.length;ki++){
      const kb=kids[ki],a=yr-kb;
      const startAge=ki===0?p.kid1YeshivaStartAge:p.yeshivaStartAge;
      if(a>=startAge&&a<=p.yeshivaEndAge){const bill=baseTuit(a)*(1+p.tuitionInflation)**(yr-sy);tu+=bill;childEducation[ki].tuition=bill;} // C4 fix: yr-sy not yr-2026
    }
    if(locationActive(p,yr))tu*=Number(p.locationConfig.tuitionFactor??.5);
    tu*=stressCost;
    if(frozen)tu=frozen.tu;
    const tuFull=tu;
    // Attribute the exact displayed annual totals; cumulative rounding avoids dollar drift.
    for(const [key,total] of [['care',ccFull],['tuition',tuFull]]){
      const sum=childEducation.reduce((n,c)=>n+c[key],0);let cum=0;
      for(const c of childEducation){const prev=cum;cum+=c[key];c[key]=sum?Math.round(cum/sum*total)-Math.round(prev/sum*total):0;}
    }
    if(stub<1)tu*=stub;
    tT+=tu;
    // Rounded components, summed — not the raw sum, rounded. Each expense line is
    // displayed, and independently rounding the raw total can disagree with the
    // total printed beneath them. Same fault as `nw` and `netWorth`, same fix: the number on
    // screen is the sum of the numbers on screen.
    // A one-off for this year alone — see expenseAdjFor. It is real spending, so it lands in
    // the total the cash waterfall and the net-flow figure are computed from, not in a note
    // beside it.
    const eAdj=(frozen?frozen.oneoff:expenseAdjFor(p,yr,sy)+probeAdjFor(p,yr)+itemAdds.oneOff)+fiHealth+(frozen?0:(shock.surprise||0));
    const totE=h+upkeep+Math.round(liv)+Math.round(cc)+Math.round(tu)+eAdj;
    // Same summing discipline: rounded components summed, never a rounded raw sum.
    const totEFull=hFull+upkeepFull+Math.round(livFull)+Math.round(ccFull)+Math.round(tuFull)+eAdj;
    // The whole-year counterparts of surp, flow and gap, from the whole-year income above.
    // On a year that is not a stub these equal the figures beside them, which is the check
    // that the substitution was right rather than merely plausible.
    const surpFull=incFull-totEFull;
    const flowFull=tax.net-totEFull;
    const surp=cashAvail-totE; // operating cash flow — retained stock is NOT spendable
    // ── Stripe cash waterfall ──
    // Cash comp funds life first. Whatever it can't cover (including the down payment, a
    // real cash outflow) is the gap the retention policy decides how to close.
    const dpThis=(p.housingMode!=='rent'&&yr===p.homePurchaseYear)?cashToClose(p.homePrice,p).total:0;
    let fiRetDraw=0,fiRetTax=0;
    const retAge=fi?yr-fi.normBirthYear:0;
    const retirementNet=amount=>amount-(calcTax(grossIncome,{...taxP,_retirementIncome:amount},yr,ctcKids).allInTax-tax.allInTax);
    // Uniform Lifetime Table, ages 75–100. No early withdrawal exceptions assumed.
    const divisors=[24.6,23.7,22.9,22,21.1,20.2,19.4,18.5,17.7,16.8,16,15.2,14.4,13.7,12.9,12.2,11.5,10.8,10.1,9.5,8.9,8.4,7.8,7.3,6.8,6.4];
    if(fiOn&&retAge>=75){fiRetDraw=Math.min(k401,k401Opening/divisors[Math.min(25,retAge-75)]);fiRetTax=fiRetDraw-retirementNet(fiRetDraw);k401-=fiRetDraw;}
    const netCash=surp-dpThis+fiRetDraw-fiRetTax;
    const sr=sharedReturn?fi.portfolioReturn:grantLedger?grantLedger.prices[yr+1].tender/grantLedger.prices[yr].tender-1:simplePrices?simplePrices[yr+1].tender/simplePrices[yr].tender-1:stripeReturn(p,yIdx);
    const gainsRate=locationCapitalGainsRate(p,tax,yr);
    const gp=1-p.costBasisPct,td=gp*gainsRate;
    // A negative balance is an unfunded shortfall, not a leveraged position. Compounding it
    // at the portfolio's expected return would model an unlimited margin loan accruing at
    // the same rate the portfolio is assumed to earn, so it stays flat instead.
    // Same return, and the same stub-year fraction: a position observed in September has only
    // the remaining months of growth ahead of it, exactly like the diversified pool.
    otherAssets=otherAssets>0?otherAssets*(1+ret):otherAssets;
    if(privateUnlocked)privateTradable=privateTradable>0?privateTradable*(1+ret):privateTradable;
    const openingLiquid=liq+(fiOn&&yr===fi.transitionYear?Math.max(0,p._fiExtraCapital||0):0);
    const liqGrown=openingLiquid>0?openingLiquid*(1+ret):openingLiquid;
    // The waterfall trades the AFTER-TAX grant: withheld shares never reach the account, so
    // they can be neither sold for cash nor retained as equity.
    const liquidityModule=typeof module!=='undefined'&&module.exports?require('./liquidity.js'):window.PlannerLiquidity;
    const marketNet=eqYear?eqYear.market*(1-vestRate):normStockNet;
    const vestByQuarter=eqYear?Array.from({length:4},(_,q)=>futureEvents.filter(e=>e.quarter===q+1).reduce((s,e)=>s+e.market*(1-vestRate),0)):null;
    // In the unified FI view the last pre-exit carrying value is the opening
    // balance. Replace the annual tender mark with portfolio growth exactly once.
    // Keep tax lots and tender liquidity rules intact for actual sales.
    const markRate=sharedReturn?ret:yIdx>0?(grantLedger?grantLedger.prices[yr].tender/grantLedger.prices[yr-1].tender-1:simplePrices?simplePrices[yr].tender/simplePrices[yr-1].tender-1:0):0;
    const stripeSalesBlocked=!!shock.stripeSalesBlocked||(fiOn&&fi.stress==='combined'&&yr<fi.transitionYear+2);
    const haircut=Math.min(1,Math.max(0,shock.heldHaircut||0));
    const saleBudget=stripeSalesBlocked?0:liquidityModule.raisableInYear(yr,{heldValue:lotsValue(lots)*(1+markRate)*(1-haircut),vestPerQuarter:normStockNet/4,vestByQuarter},p);
    // Only the vests still AHEAD of the observation date are in play. The ones that already
    // landed were sold or kept months ago, and either way their effect is inside the opening
    // balances — offering them to the waterfall again would fund the rest of the year twice.
    const vestShareNew=(yr===sy)?stripeVestRemaining(p):1;
    const vestAvail=eqYear?vestByQuarter.reduce((a,b)=>a+b,0):normStockNet*vestShareNew;
    const vestBasis=eqYear?futureStockIncome*(1-vestRate):vestAvail;
    const newSaleTaxRate=vestAvail>0?Math.max(0,1-vestBasis/vestAvail)*gainsRate:0;
    const stripeSold=Math.max(0,Math.min(saleBudget,vestAvail,stripeSellAmount(p,vestAvail*(1-newSaleTaxRate),netCash,liqGrown,ret,td)/(1-newSaleTaxRate)));
    const newSaleTax=stripeSold*newSaleTaxRate;
    const stripeRetained=Math.max(0,vestAvail-stripeSold);
    // ── Stripe equity roll-forward, on the tender calendar ──
    // A private position has ONE price and it moves on ONE date: the February tender. So a
    // calendar year's performance is not visible in that year — it is the step between the
    // Feb yr mark and the Feb yr+1 mark, and it becomes real only at the later one.
    //
    // The rate the reader typed against "2026" is 2026's performance. It therefore lands on
    // the position in February 2027, and belongs to the 2027 row. This previously applied
    // stripeReturn(yIdx) at the END of year yIdx, which credited 2026's gain to the 2026
    // year-end figure — months before any tender had marked it.
    const stripeBegin=lotsValue(lots);
    // The Feb-yr tender: everything carried in from last year is re-marked by LAST year's
    // return. Year 0 gets none — the opening balance is already the most recent mark, and
    // the next tender falls in the following row.
    const marked=sharedReturn?ret:grantLedger?markRate:(yIdx>0?(simplePrices?simplePrices[yr].tender/simplePrices[yr-1].tender-1:stripeReturn(p,yIdx-1)):0);
    const stripePreGrowth=lotsValue(lots);
    if(marked||haircut)for(const L of lots)L.v*=(1+marked)*(1-haircut);
    if(fiOn&&fi.stress==='combined'&&yr===fi.transitionYear)for(const L of lots)L.v*=.7;
    const stripeAppr=lotsValue(lots)-stripePreGrowth;
    // A new assumed return changes the price of existing shares, never their count.
    if(grantLedger)carryingPrice=sharedReturn&&carryingPrice&&stripeBegin>0
      ?carryingPrice*lotsValue(lots)/stripeBegin:grantLedger.prices[yr].tender;
    // Everything reaching here is already remainder-only, so all of it is new equity. What
    // the opening balance was already carrying is reported separately, never re-added.
    const alreadyInOpening=marketNet-vestAvail;
    const newVest=stripeRetained;
    // Basis of a vesting lot is its vest-date fair market value, which is the same mark.
    if(newVest>0)lots.push({v:newVest,b:vestAvail>0?vestBasis*newVest/vestAvail:newVest,yr});
    // ── Funding waterfall for whatever this year's vest could not cover ──
    // Diversified pool first, but only down to the reserve floor; then Stripe holdings;
    // and only if those are exhausted too does the pool go below the floor.
    let txS=0,sold=0,holdSold=0,holdTax=0,netFlow=netCash+stripeSold-newSaleTax,fiSSGainTax=0,fiRealizedGains=0,fiFinalTax=tax;
    let privateSold=0,privateGainTax=0,privateRealizedGains=0;
    if(fiOn||socialSecurity>0){
      const operating=surp-dpThis+stripeSold-newSaleTax;
      const floor=fi.reserve*(1+(p.expenseInflation||0))**(yr-sy),half=1+ret/2;
      let heldGain=0;
      const ordinaryTax=(draw,gains)=>calcTax(grossIncome,{...taxP,_retirementIncome:draw,_ssOtherIncome:gains},yr,ctcKids);
      // Solve sales, distributions and the federal tax on SS together. Capital gains can
      // make more SS taxable; those extra taxes must themselves be funded.
      for(let j=0;j<40;j++){
        const gains=sold*gp+heldGain+privateRealizedGains+(newSaleTaxRate>0?Math.max(0,stripeSold-vestBasis*stripeSold/Math.max(1,vestAvail)):0);
        const extraTax=ordinaryTax(fiRetDraw,gains).allInTax-tax.allInTax;
        const need=-(operating+fiRetDraw-extraTax+sold-txS+holdSold-holdTax+privateSold-privateGainTax);
        if(need<=.01)break;
        const room=Math.max(0,(liqGrown-floor)/half-sold);
        if(room>.01){const take=Math.min(room,need/(1-td));sold+=take;txS+=take*td;continue;}
        if(lotsValue(lots)>.01&&saleBudget-stripeSold-holdSold>.01){
          const raised=sellLots(lots,need,gainsRate,Math.max(0,saleBudget-stripeSold-holdSold));
          holdSold+=raised.gross;holdTax+=raised.tax;heldGain+=raised.gain;if(raised.gross>.01)continue;
        }
        // Tradable private investments can fund deficits once the user-assumed
        // liquidity date arrives. Sell only what is needed; preserve unrealized basis.
        if(privateTradable>.01){
          const basisRatio=Math.min(1,privateTradableBasis/privateTradable);
          const drag=(1-basisRatio)*gainsRate;
          const gross=Math.min(privateTradable,need/Math.max(.01,1-drag));
          const basisUsed=gross*basisRatio;
          privateTradable-=gross;privateTradableBasis=Math.max(0,privateTradableBasis-basisUsed);
          otherAssets=Math.max(0,otherAssets-gross);
          privateSold+=gross;privateRealizedGains+=gross-basisUsed;
          privateGainTax+=(gross-basisUsed)*gainsRate;
          continue;
        }
        if(retAge>=60&&k401>.01){
          const before=ordinaryTax(fiRetDraw,gains).allInTax;
          let lo=0,hi=k401;
          for(let k=0;k<35;k++){const mid=(lo+hi)/2,net=mid-(ordinaryTax(fiRetDraw+mid,gains).allInTax-before);if(net<need)lo=mid;else hi=mid;}
          const take=Math.min(k401,hi);fiRetDraw+=take;k401-=take;continue;
        }
        const below=Math.max(0,liqGrown/half-sold);
        if(below>.01){const take=Math.min(below,need/(1-td));sold+=take;txS+=take*td;continue;}
        break; // Actual assets exhausted. The remaining deficit is unfunded, never a sale.
      }
      fiRealizedGains=sold*gp+heldGain+privateRealizedGains+(newSaleTaxRate>0?Math.max(0,stripeSold-vestBasis*stripeSold/Math.max(1,vestAvail)):0);
      const withGains=ordinaryTax(0,fiRealizedGains);fiFinalTax=ordinaryTax(fiRetDraw,fiRealizedGains);
      fiSSGainTax=withGains.allInTax-tax.allInTax;fiRetTax=fiFinalTax.allInTax-withGains.allInTax;
      netFlow=operating+fiRetDraw-fiRetTax-fiSSGainTax+holdSold-holdTax+privateSold-privateGainTax-txS;
    }else
    if(netFlow<0){
      let need=-netFlow; // net cash still required after the vest
      const floor=fiOn?fi.reserve*(1+(p.expenseInflation||0))**(yr-sy):Math.max(0,p.liquidReserveFloor??p.stripeLiquidFloor??500000);
      // Gross sale that lands the pool exactly on the floor, under the same half-year
      // convention applied below. Selling from the pool is grossed up for cap-gains tax.
      const roomToFloor=Math.max(0,(liqGrown-floor)/(1+ret/2));
      const fromLiq=Math.min(need/(1-td),roomToFloor);
      sold=fromLiq;txS=fromLiq*td;need-=fromLiq*(1-td);
      // Selling shares held from a PRIOR year does realise a gain — unlike a vest-date sale,
      // where basis equals the sale price. Only appreciation above basis is taxed.
      if(need>1e-6){
        const r=sellLots(lots,need,gainsRate,Math.max(0,saleBudget-stripeSold));
        holdSold=r.gross;holdTax=r.tax;need=r.shortfall;
      }
      if(fiOn&&retAge>=60&&need>1e-6&&k401>0){
        let lo=0,hi=k401;
        const priorNet=retirementNet(fiRetDraw);
        for(let j=0;j<35;j++){const mid=(lo+hi)/2; if(retirementNet(fiRetDraw+mid)-priorNet<need)lo=mid;else hi=mid;}
        const take=Math.min(k401,hi),net=retirementNet(fiRetDraw+take)-priorNet;
        fiRetDraw+=take;fiRetTax+=take-net;k401-=take;need=Math.max(0,need-net);
      }
      // Nothing left to sell: the pool breaches the floor, and can go negative. That is a
      // genuinely insolvent plan, and the UI calls it out rather than hiding it.
      if(need>1e-6){const extra=need/(1-td);sold+=extra;txS+=extra*td;}
      netFlow=-sold; // Stripe proceeds fund expenses directly; they never enter the pool
    }
    // No growth is credited here. This year's vests landed at the Feb-yr mark and this
    // year's sales executed at it; the next move in the price is the Feb yr+1 tender, which
    // is the row below.
    // Half-year convention: prior balance compounds a full year, this year's net
    // flow (surplus, withdrawals, down payment) earns ~half a year of return.
    liq=liqGrown+netFlow*(1+ret/2);tTx+=txS;tS+=sold;
    // Drop emptied lots so the ledger stays small across a 33-year Monte Carlo.
    for(let i=lots.length-1;i>=0;i--)if(lots[i].v<=1e-6)lots.splice(i,1);
    const stripeEnd=lotsValue(lots);
    tSNew+=marketNet;tSSold+=stripeSold;tSRet+=stripeRetained;
    tSHold+=holdSold;tSGainTax+=holdTax+newSaleTax;
    let hv=0,mb=0,eq=0;
    // Housing charges a full year's payments, so year-end equity includes those
    // payments too. Tax uses the opening balance to compute that year's interest.
    if(sub){const yo=yr-p.homePurchaseYear;hv=p.homePrice*(1+p.homeAppreciation)**yo;mb=mBal(ma,p.mortgageRate/100,yo+(yo===0?stub:1));eq=hv-mb}
    const kiy=kids.filter((k,ki)=>{const a=yr-k;const sa=ki===0?p.kid1YeshivaStartAge:p.yeshivaStartAge;return a>=sa&&a<=p.yeshivaEndAge}).length;
    // Revolving balance carried, held FLAT across every year. This is float, not term debt:
    // cards cleared in full each month always leave roughly one month of spending
    // outstanding, so it is a permanent constant offset to net worth rather than something
    // that amortises away. Holding it flat is the whole point.
    //
    // It is therefore deducted from net worth but NOT from `liq`. The cash backing the float
    // really is in the account, invested and compounding; only the claim against it is new.
    // Taking it out of `liq` instead would compound a one-month balance for 33 years.
    //
    // A car note or a student loan is NOT this. Term debt carries interest and a payoff
    // schedule, and modelling it as a flat offset would understate early years and overstate
    // late ones. If one is ever added it needs its own amortisation, not this field.
    // Summed from the ROUNDED components, for the same reason netWorth is summed from its
    // rounded parts: liq, sEnd, eq and otherDebt are each rounded before they are shown, so
    // rounding the raw sum instead left the total up to a dollar off the parts printed
    // beside it. That dollar is not cosmetic — it silently disabled the bridge's
    // year-by-year breakdown, which only renders when its parts reconcile exactly.
    const nw=Math.round(liq)+Math.round(stripeEnd)+Math.round(eq)+Math.round(otherAssets)-Math.round(otherDebt);
    const taxInvestment=Math.round(txS)+Math.round(holdTax+newSaleTax)+Math.round(privateGainTax)+Math.round(fiSSGainTax);
    const taxRetirement=Math.round(fiRetTax);
    R.push({yr,stripeSalesBlocked,taxInvestment,taxRetirement,taxTotal:tax.allInTax+taxInvestment+taxRetirement,normG:Math.round(normCash)+Math.round(normStock),normCash:Math.round(normCash),normStock:Math.round(normStock),
      nancyG:Math.round(nancyGross),gross:tax.gross,tax:tax.allInTax,effRate:tax.effRate,
      inc:Math.round(inc),netTC:tax.net,preTax:tax.pretax,bizOverhead:tax.overhead,otherInc:tax.otherIncome,h,upkeep,ptax:Math.round(ptax),hv:Math.round(hv),
      fiActive:fiOn,fiHealth:Math.round(fiHealth),fiNormSE:Math.round(fiNormSE),fiNancyOverhead:Math.round(nancyOH),fiRetDraw:Math.round(fiRetDraw),fiRetTax:Math.round(fiRetTax),fiSSGainTax:Math.round(fiSSGainTax),fiPrivateSold:Math.round(privateSold),fiPrivateGainTax:Math.round(privateGainTax),fiPrivateRealizedGains:Math.round(privateRealizedGains),fiPrivateTradable:Math.round(privateTradable),fiPrivateBasis:Math.round(privateTradableBasis),fiPrivateUnlocked:privateUnlocked,fiSSNorm:Math.round(ss?ss.norm:0),fiSSNancy:Math.round(ss?ss.nancy:0),fiSS:Math.round(socialSecurity),fiSSWithheld:Math.round(ss?ss.withheld:0),fiSSTaxable:fiFinalTax.taxableSS,fiMagi:fiFinalTax.agi+(fiOn?fiRealizedGains:sold*gp+(gainsRate>0?(holdTax+newSaleTax)/gainsRate:0)),fiMedicare:Math.round(medicare.incremental),fiIRMAA:Math.round(medicare.irmaa),fiSSProvisional:fiOn?!(fi.normSSMonthly>0&&fi.nancySSMonthly>0):false,fiNetEarned:fiOn?calcTax(grossIncome,{...taxP,_socialSecurity:0},yr,ctcKids).net:tax.net,fiFundingNeed:fiOn?Math.max(0,-surpFull)+dpThis:0,fiContribution:fiOn?fiContrib:0,fiEmployerMatch:fiOn?0:p.company401kMatch,
      liv:Math.round(liv),livParts,livFullParts,livSrc,livAdds:Object.fromEntries(Object.entries(itemAdds.lines).map(([k,v])=>[k,Math.round(v)])),cc:Math.round(cc),tu:Math.round(tu),eAdj,totE,
      // The WHOLE calendar year, stub or not. On a full year each equals its counterpart.
      // A table comparing a quarter of one year against all of the next answers nothing, so
      // these are what it shows; the projection still carries the remainder forward, and the
      // year-end balances are unchanged by any of this.
      // …and the components of it, so a breakdown opened from a full-year total does not
      // answer with the remainder and contradict the figure that was clicked.
      childEducation,hFull,upkeepFull,ccFull:Math.round(ccFull),tuFull:Math.round(tuFull),
      totEFull,incFull:Math.round(incFull),
      flowFull:Math.round(flowFull),gapFull:Math.round(Math.max(0,-surpFull)),
      surp:Math.round(surp),
      // `flow` is the household's actual net cash flow: everything earned after tax, minus
      // everything spent. It is the figure that answers "am I living within my income", and
      // it is the one to headline. `surp` answers a narrower question — whether the CASH
      // half of the package alone covers the year — and with a stock-heavy grant that is
      // negative almost every year even when the household is comfortably ahead. Leading
      // with surp reads as a deficit that does not exist.
      // In a stub year `totE` covers only the months still ahead, so the income side has to
      // be the matching share or the two describe different periods — full-year pay against
      // a quarter of the spending reported a $306K margin for fifteen weeks, larger than the
      // whole year it was a fraction of.
      flow:Math.round(remainingNetComp-totE),
      // …and a MONTHLY margin is a rate, so it divides by the months actually modelled, not
      // by twelve. Computed here once rather than left to each caller to remember.
      flowMonthly:Math.round(stub>0?(remainingNetComp-totE)/(12*stub):0),
      // Two different questions, and reporting only one of them was misleading.
      //   gap    — shortfall against CASH pay alone. Says how much of the year's vest has to
      //            be sold. Closing it consumes no accumulated wealth.
      //   incGap — what is still short after selling EVERY vesting share. This is the one
      //            that actually eats into savings or previously held Stripe.
      // incGap is always <= gap, and the two differ by exactly that year's grant.
      gap:Math.round(Math.max(0,-surp)),
      incGap:Math.round(Math.max(0,totE-remainingNetComp)),
      // Total cash the funding waterfall must source, including the down payment — a capital
      // outflow, not an operating shortfall, which is why it is kept separate from both gaps.
      need:Math.round(Math.max(0,-netCash)),dpOut:Math.round(dpThis),
      txS:Math.round(txS),sold:Math.round(sold),liq:Math.round(liq),eq:Math.round(eq),
      // sNew is the AFTER-TAX grant — what actually reaches the account — so it is directly
      // comparable to sBeg, which is an after-tax balance. sGross and sVestTax show the
      // withholding that separates them rather than leaving the reader to wonder why the
      // grant on the offer letter and the shares in the portal disagree.
      sBeg:Math.round(stripeBegin),sNew:Math.round(marketNet),
      sIncomeNet:Math.round(normStockNet),sAvailable:Math.round(vestAvail),sTotalGainTax:Math.round(holdTax+newSaleTax),sNewSaleTax:Math.round(newSaleTax),sVestByQuarter:vestByQuarter,
      qcaCash:Math.round(qcaCash),qcaNetQuarters:futureEvents?Array.from({length:4},(_,i)=>futureEvents.filter(e=>e.quarter===i+1).reduce((sum,e)=>sum+e.cash*(1-qcaRate),0)):null,sVestingShares:eqYear?.shares??null,sEndShares:carryingPrice?stripeEnd/carryingPrice:null,
      sGrantDetails:eqYear||null,sGrantWarnings:grantLedger?.warnings||[],
      sGross:Math.round(normStock),sVestTax:Math.round(normStock-normStockNet),
      sVestRate:vestRate,sSold:Math.round(stripeSold),
      // Derived from the two rounded figures rather than rounded independently, so the
      // reported sold + retained always adds back to the reported vest (post-window comp
      // is fractional, and three separate roundings can otherwise drift a dollar apart).
      sRet:Math.round(marketNet)-Math.round(stripeSold),
      // What actually ENTERED the equity ledger this year, versus what the opening balance
      // was already carrying. These differ only in the observation year, and stating both is
      // the difference between a reconcilable dashboard and one that appears to double-count.
      sAdded:Math.round(newVest),sInOpening:Math.round(alreadyInOpening),
      sHold:Math.round(holdSold),sGainTax:Math.round(holdTax),
      location:locationActive(p,yr)?'deal':'brooklyn',taxState:tax.state,taxCity:tax.city,taxNJ:Math.max(0,tax.njGrossTax-tax.njCredit),taxNY:locationActive(p,yr)?tax.nySourceTax:tax.state,capGainsRate:gainsRate,sAppr:Math.round(stripeAppr),sEnd:Math.round(stripeEnd),
      sBasis:Math.round(lotsBasis(lots)),sLots:lots.length,
      // `sRate` is THIS year's performance, which the Feb yr+1 tender marks — that is what
      // the UI means by "after X% assumed return, marked Feb yr+1". `sMarked` is the rate
      // that actually moved this row's position, which is last year's. They are one year
      // apart by construction and confusing them is the bug this block was rewritten for.
      sRate:sr,sMarked:marked,sPct:nw>0?stripeEnd/nw:0,
      // `nw` EXCLUDES retirement. It is a component, not a total, and the name has caused
      // exactly the confusion it invites: the cockpit added k401 back and called the result
      // net worth, while the Trajectory chart plotted `nw` and labelled it "Total NW" — two
      // screens, one engine, and a gap that reached $4.7M by 2058.
      //
      // `netWorth` is the total. Anything presenting a figure to the reader as their net
      // worth reads THIS field; `nw` survives only for the ex-retirement component series
      // and for sPct, whose concentration threshold is calibrated against it.
      // Summed from the ROUNDED components, not rounded from the raw sum. Rounding each
      // independently leaves netWorth up to a dollar off nw + k401, and in an app whose
      // whole claim is that its figures reconcile, a reader who adds the two numbers on
      // screen and gets a third is right to distrust all of them.
      nw,k401:Math.round(k401),netWorth:nw+Math.round(k401),
      // Net worth with BOTH the locked pools removed: no retirement, no home equity. What is
      // left is the money that is actually yours to move — the diversified pool and vested
      // Stripe, less what you owe. Defined here rather than assembled at each call site,
      // because every net-worth figure this app got wrong got wrong by being assembled.
      // Reporting balance. Funding and taxes still draw from the separate
      // cash/taxable and vested share ledgers, each exactly once.
      liquidAssets:Math.round(liq)+Math.round(stripeEnd),
      nwExRetHome:Math.round(liq)+Math.round(stripeEnd)+Math.round(otherAssets)-Math.round(otherDebt),
      otherAssets:Math.round(otherAssets),
      otherDebt:Math.round(otherDebt),
      // What share of this calendar year the row actually models. Below 1 the row is a
      // STUB — the months before the observation date are already in the opening
      // balances — and any surface comparing it with a full year has to say so.
      stubFrac:stub,kiy,nk});
  }
  // Years the plan actually reaches for savings. `surp<0` is NOT this: with a stock-heavy
  // package, cash comp alone rarely covers a year, so surp is negative almost always even
  // when that year's vest closes the gap entirely and nothing is liquidated. Counting surp
  // reads as "33 deficit years, drawing down savings heavily" for a plan that never touches
  // the portfolio — the distinction the cash/stock split exists to make.
  return{R,drawYears:drawYears(R),tT:Math.round(tT),tC:Math.round(tC),tTx:Math.round(tTx),tS:Math.round(tS),am,dp,mm:am/12,
    vestOnlyYears:R.filter(r=>r.surp<0&&r.sold===0&&r.sHold===0).length,
    tSNew:Math.round(tSNew),tSSold:Math.round(tSSold),tSRet:Math.round(tSRet),
    tSHold:Math.round(tSHold),tSGainTax:Math.round(tSGainTax),
    stripeEnd:Math.round(lotsValue(lots)),stripeBasis:Math.round(lotsBasis(lots)),
    stripeAppr:Math.round(lotsValue(lots)-lotsBasis(lots))};
}

// ── One-time and recurring costs of buying ─────────────────────────────────
// The affordability maths previously counted only the down payment and the carrying cost of
// principal, interest, tax and maintenance. A New York purchase carries several thousand to
// six figures of costs beyond that, and they land as CASH at closing — precisely when
// reserves are thinnest.
//
// Rates below are the statutory New York City ones, which are formulaic rather than guessed:
// mansion tax bands from 1% at $1M, mortgage recording tax on loans over $500K, plus title
// and legal. Every one is overridable, and each is stated so the total can be checked.
// [upper bound, rate] — the rate applies from the previous bound up to (not including) this
// one. $1M–$2M is 1.00%, $2M–$3M is 1.25%, and so on. Getting the alignment wrong overcharges
// an entire band, which a test caught: a $1.5M purchase is 1.00%, not 1.25%.
const NYC_MANSION_BANDS=[[2e6,.01],[3e6,.0125],[5e6,.015],[10e6,.0225],[15e6,.0325],[20e6,.035],[25e6,.0375],[Infinity,.039]];
function mansionTax(price,p){
  if(locationActive(p||{},p?.homePurchaseYear??2026))return price*Number(p.locationConfig.buyerTransferTaxRate??0);
  if(p&&p.mansionTaxRate!=null)return price*Number(p.mansionTaxRate);
  if(price<1e6)return 0;
  for(const [top,rate] of NYC_MANSION_BANDS)if(price<top)return price*rate;
  return price*0.039;
}
function closingCosts(price,p){
  const loan=price*(1-(p.downPctg||0)/100);
  const mansion=mansionTax(price,p);
  // NYC mortgage recording tax: 1.925% on loans of $500K+, 1.8% below. Buyer-paid.
  const recording=!locationActive(p,p.homePurchaseYear)&&loan>0?loan*(loan>=5e5?0.01925:0.018):0;
  const titleRate=p.titleInsuranceRate!=null?Number(p.titleInsuranceRate):0.0045;
  const title=price*titleRate;
  const legal=p.closingLegalFees!=null?Number(p.closingLegalFees):5000;
  const other=p.closingOtherFees!=null?Number(p.closingOtherFees):3500; // inspection, appraisal, recording
  const total=mansion+recording+title+legal+other;
  return{mansion,recording,title,legal,other,total,pctOfPrice:price>0?total/price:0};
}
// Cash needed at the table: deposit plus every one-time cost of getting in.
function cashToClose(price,p){
  const down=price*((p.downPctg||0)/100);
  const cc=closingCosts(price,p);
  const moving=p.movingCosts!=null?Number(p.movingCosts):12000;
  return{down,closing:cc.total,moving,total:down+cc.total+moving,breakdown:cc};
}
// Annual carrying cost per $1 of price now includes insurance, which is a real recurring
// obligation the ratio test previously ignored.
function insuranceFor(price,p){
  if(p.homeInsuranceAnnual!=null)return Number(p.homeInsuranceAnnual);
  const rate=p.homeInsuranceRate!=null?Number(p.homeInsuranceRate):0.0035;
  return price*rate;
}

// ── Affordability ──────────────────────────────────────────────────────────
// Two independent limits, because "what can I afford" has two honest answers and they bind
// under different conditions.
//
//  planLimit    — the most expensive house where the plan still HOLDS: the diversified pool
//                 never breaks its reserve floor across the whole horizon. This runs the real
//                 waterfall, so it already accounts for Stripe funding the down payment, the
//                 capital gains that forced sales realise, tuition, everything.
//  comfortLimit — the most expensive house whose all-in carrying cost stays within a target
//                 share of after-tax income in the purchase year. The classic ratio test.
//
// Neither dominates. A big balance sheet with thin cash flow is comfort-limited; strong cash
// flow with little saved is plan-limited. Reporting only one hides the constraint that binds.

// First-year carrying cost uses the same mortgage, tax and insurance rules as run().
// Explicit annual premiums and maintenance stay fixed when testing another price.
function housingMonthlyCost(p,price=p.homePrice){
  const q={...p,homePrice:price};
  const pi=mPmt(price*(1-(p.downPctg||0)/100),(p.mortgageRate||0)/100)/12;
  const tax=locationPropertyRate(q,p.homePurchaseYear)*price/12;
  const maint=(p.maintBase||0)/12,insurance=insuranceFor(price,p)/12;
  const annual=12*(pi+tax+insurance);
  return {pi,tax,maint,insurance,annual,all:Math.round(annual)/12};
}
function housingCostPerDollar(p){
  return p.homePrice>0?housingMonthlyCost(p).annual/p.homePrice:0;
}
function comfortAffordablePrice(p,targetShare,R){
  const rows=R||run(p).R,row=rows.find(r=>r.yr===p.homePurchaseYear)||rows[rows.length-1];
  // The cost is linear at positive prices. Two quotes separate its fixed dollars
  // from its price-dependent portion, including legacy fixed property-tax inputs.
  const q1=housingMonthlyCost(p,100000).annual,q2=housingMonthlyCost(p,200000).annual;
  const slope=(q2-q1)/100000,fixed=2*q1-q2,budget=row.netTC*targetShare;
  if(slope<=1e-12)return budget>=fixed?8000000:0; // upper search bound of the funding test
  return Math.max(0,(budget-fixed)/slope);
}

// Feasibility is monotone in price — a more expensive house is never easier to fund — so
// bisection converges exactly to the step size.
function planAffordablePrice(p,opts){
  const o=opts||{};
  const floor=Math.max(0,p.liquidReserveFloor??500000);
  const step=o.step||10000;
  let lo=o.lo||100000,hi=o.hi||8000000;
  const holds=price=>{
    try{return run({...p,housingMode:'buy',homePrice:price}).R.every(r=>r.liq>=floor-1)}
    catch(e){return false}
  };
  if(!holds(lo))return 0;
  if(holds(hi))return hi;
  while(hi-lo>step){const mid=(lo+hi)/2;if(holds(mid))lo=mid;else hi=mid}
  return Math.floor(lo/step)*step;
}

// Housing comfort is tested against the same home's actual projection in every
// owned year through the last tuition bill. Without upcoming tuition, test the
// modeled mortgage term. The reserve test always uses the entire projection.
function housingYears(p,rows,share){
  const owned=rows.filter(r=>r.yr>=p.homePurchaseYear);
  const end=owned.filter(r=>r.tuFull>0).at(-1)?.yr??Math.min(p.homePurchaseYear+29,owned.at(-1)?.yr??p.homePurchaseYear);
  return owned.filter(r=>r.yr<=end).map(r=>{
    const pin=p['savingEmergencyY'+(r.yr-(p.planStartYear??2026))];
    const emergency=pin!=null&&pin!==''?Number(pin):budgetValue(p,'emergency',r.yr,{net:r.netTC,gross:r.gross});
    // Total additional after-tax saving, inclusive of any explicit emergency goal.
    const saving=Math.max(0,emergency||0,r.netTC*(p.housingSavingShare||0));
    const shareRoom=r.netTC*share,room=r.netTC-(r.totEFull-r.hFull)-saving;
    return {year:r.yr,margin:Math.min(shareRoom,room)-r.hFull,
      shareMargin:shareRoom-r.hFull,spendingMargin:room-r.hFull,
      share:r.netTC>0?r.hFull/r.netTC:(r.hFull>0?Infinity:0),
      gap:Math.max(0,r.hFull-room),reason:shareRoom<=room?'Income-share ceiling':'Spending and savings',
      income:r.netTC,tuition:r.tuFull};
  });
}
function affordability(p,targetShare=.25){
  const floor=p.liquidReserveFloor??500000,cap=8000000,step=1000,cache=new Map();
  function check(price){
    if(cache.has(price))return cache.get(price);
    const rows=run({...p,housingMode:'buy',homePrice:price}).R,years=housingYears(p,rows,targetShare);
    const tight=years.reduce((a,b)=>!a||b.margin<a.margin?b:a,null);
    const reserve=rows.find(r=>r.liq<floor-1);
    const shareTight=years.reduce((a,b)=>!a||b.shareMargin<a.shareMargin?b:a,null);
    const peakShare=years.reduce((a,b)=>!a||b.share>a.share?b:a,null);
    const result={tight,shareTight,peakShare,years,reserveYear:reserve?.yr,plan:!reserve,
      shareOK:!!shareTight&&shareTight.shareMargin>=0,comfort:!!tight&&tight.margin>=0};
    cache.set(price,result);return result;
  }
  function limit(key){
    let lo=0,hi=cap/step;
    if(check(cap)[key])return cap;
    while(hi-lo>1){const m=Math.floor((lo+hi)/2);if(check(m*step)[key])lo=m;else hi=m;}
    return lo*step;
  }
  const plan=limit('plan'),comfort=limit('comfort'),shareLimit=limit('shareOK');
  const max=Math.min(plan,shareLimit);
  const next=check(Math.min(cap,max+step)),nextIncome=check(Math.min(cap,comfort+step)),current=check(p.homePrice);
  const binding=plan<shareLimit?'plan':'share',capped=max===cap;
  return {plan,comfort,shareLimit,max,binding,current:p.homePrice,withinBudget:current.plan&&current.shareOK,
    reason:capped?'Search ceiling':binding==='plan'?'Liquidity reserve':'Income-share ceiling',
    year:capped?null:binding==='plan'?next.reserveYear:next.shareTight?.year,end:current.years.at(-1)?.year,
    shareYear:shareLimit===cap?null:check(shareLimit+step).shareTight?.year,
    incomeYear:comfort===cap?null:nextIncome.tight?.year,peakShare:current.peakShare,
    gaps:current.years.filter(r=>r.gap>0),reserveYear:current.reserveYear};
}

function randNorm(mean,sd){
  let u=0,v=0;while(u===0)u=Math.random();while(v===0)v=Math.random();
  return mean+sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
}

// ── Historical S&P 500 total annual returns (dividends included), 1928–2023 ──
// Approximate, widely-cited figures used only for the optional "historical bootstrap"
// Monte Carlo mode — illustrative of real sequences (crashes, recoveries, boom years),
// not represented as precise to the decimal or audited against a canonical source.
const HIST_SP500_RETURNS=[
  .438,-.083,-.251,-.438,-.086,.500,-.012,.477,.339,-.353,.311,-.004,-.098,-.116,.203,.259,
  .197,.364,-.081,.057,.055,.188,.317,.240,.184,-.010,.526,.316,.066,-.108,.434,.120,.005,
  .269,-.087,.228,.165,.125,-.101,.240,.111,-.085,.040,.143,.190,-.147,-.265,.372,.238,-.072,
  .066,.184,.324,-.049,.214,.225,.063,.322,.185,.058,.165,.317,-.031,.305,.076,.101,.013,
  .376,.230,.334,.286,.210,-.091,-.119,-.221,.287,.109,.049,.158,.055,-.370,.265,.151,.021,
  .160,.324,.137,.014,.120,.218,-.044,.315,.184,.287,-.181,.263
];
// Block bootstrap: draw a random contiguous run from real history (wrapping if the plan
// horizon exceeds the dataset) so autocorrelation/sequence-of-returns risk is preserved,
// unlike i.i.d. draws which understate how real bad decades cluster.
function drawHistoricalBlock(nYears){
  const H=HIST_SP500_RETURNS,n=H.length;
  const startIdx=Math.floor(Math.random()*n);
  const out=[];
  for(let i=0;i<nYears;i++)out.push(H[(startIdx+i)%n]);
  return out;
}

function runMonteCarlo(p,trials=600,mode='lognormal'){
  if(p.fiConfig?.enabled&&!p._fiPrepared){const F=typeof module!=='undefined'&&module.exports?require('./financial-independence.js'):window.PlannerFI;p=F.prepare(p,run);}
  const sy=p.planStartYear||2026;const ey=p.planEndYear||2058;const nYears=ey-sy+1;
  const vol=p.mcVol??.14;const mean=p.investReturn;
  // Lognormal returns: treat `mean` as the ARITHMETIC expected return and derive the
  // log-drift so the simulated geometric mean is correct (drift = ln(1+mean) − vol²/2).
  // A 1+r ~ lognormal draw can never fall below −100% and has a realistic fat right tail,
  // unlike the previous additive-normal draws which understated crash frequency and
  // overstated compounding (E[normal] = arithmetic mean ignores volatility drag).
  const logDrift=Math.log(1+mean)-0.5*vol*vol;
  const shared=p.fiConfig?.enabled&&Number.isFinite(p.fiConfig.portfolioReturn);
  const exitDrift=shared?Math.log1p(p.fiConfig.portfolioReturn)-.5*vol*vol:logDrift;
  const drawRet=(_,i)=>Math.exp(randNorm(shared&&sy+i>=p.fiConfig.transitionYear?exitDrift:logDrift,vol))-1;
  const isHist=mode==='historical';
  const geomMean=isHist
    ? HIST_SP500_RETURNS.reduce((a,b)=>a*(1+b),1)**(1/HIST_SP500_RETURNS.length)-1
    : Math.exp(logDrift)-1; // expected compounded annual growth
  const nwPaths=[],liqPaths=[],exRetPaths=[],finalNW=[],floorLiq=[];let ruin=0,dpFail=0;
  const dpYr=p.homePurchaseYear,dpNeed=cashToClose(p.homePrice,p).total,dpIdx=dpYr-sy;
  const mcGrants=grantEngine.active(p)?grantEngine.compile(p):null;
  for(let t=0;t<trials;t++){
    const rets=isHist?drawHistoricalBlock(nYears):Array.from({length:nYears},drawRet);
    const{R}=run(p,rets,mcGrants);
    // Net worth INCLUDING retirement — the band is drawn against the Total NW line and the
    // percentiles are presented as "net worth at <horizon>". Simulating `nw` here left both
    // sitting a whole 401(k) below the line they describe.
    nwPaths.push(R.map(r=>r.netWorth));liqPaths.push(R.map(r=>r.liq));
    // The same paths without retirement, for a view that excludes it. Collected here rather
    // than re-simulated: a band drawn against one line must come from the same trials that
    // produced it, or the two disagree for reasons no reader could ever find.
    exRetPaths.push(R.map(r=>r.nw));
    finalNW.push(R[R.length-1].netWorth);
    const minLiq=Math.min(...R.map(r=>r.liq));floorLiq.push(minLiq);
    if(minLiq<0||R.some(r=>!Number.isFinite(r.netWorth)))ruin++;
    // Sequence-of-returns risk: probability the liquid pool can't cover the down
    // payment in the purchase year (measured at the prior year-end, before the outflow).
    if(dpIdx>=1&&dpIdx<R.length&&R[dpIdx-1].liq<dpNeed)dpFail++;
  }
  const pct=(arr,q)=>{const s=[...arr].sort((a,b)=>a-b);const idx=(s.length-1)*q;const lo=Math.floor(idx),hi=Math.ceil(idx);return s[lo]+(s[hi]-s[lo])*(idx-lo)};
  const bandFrom=paths=>{
    const b={p10:[],p50:[],p90:[]};
    for(let y=0;y<nYears;y++){
      const col=paths.map(path=>path[y]);
      b.p10.push(pct(col,.10));b.p50.push(pct(col,.50));b.p90.push(pct(col,.90));
    }
    return b;
  };
  const band=bandFrom(nwPaths),bandExRet=bandFrom(exRetPaths);
  finalNW.sort((a,b)=>a-b);
  return{band,bandExRet,trials,vol,geomMean,mode,
    finalP10:pct(finalNW,.10),finalP50:pct(finalNW,.50),finalP90:pct(finalNW,.90),
    ruinPct:ruin/trials*100,
    dpFailPct:p.housingMode!=='rent'&&dpIdx>=1&&dpIdx<nYears?dpFail/trials*100:null,
    liqFloorP10:pct(floorLiq,.10)};
}

// Export for Node (tests) — noop in browser
if(typeof module!=='undefined'&&module.exports){
  module.exports={NJ_MFJ_BR,DEAL_SPENDING_FACTORS,NJ_PROPERTY_RATES,locationActive,locationSpendingFactor,locationPropertyRate,locationAdditions,locationCapitalGainsRate,nycKidCost,commonHousehold,bracketTax,calcTax,run,runMonteCarlo,baseTuit,kidCost,mPmt,mBal,
    normComp,nominalNormComp,optimisticVestingFactor,nancyW2Income,stripeReturn,stripeVestRemaining,yearRemaining,expenseAdjFor,EXPENSE_ADJ_MAX,LIV_OVERRIDE_MAX,CLOTHING_SHARE,BUDGET_KINDS,budgetSegment,budgetValue,planItemsFor,resolvePlanItem,LIV_KEYS,livingCategoryKey,livingCategoryOverride,observedMonth,vestDates,STRIPE_VEST_MONTHS,STRIPE_VEST_DATES,stripeSellAmount,sellLots,lotsValue,lotsBasis,drawYears,
    housingYears,housingMonthlyCost,housingCostPerDollar,comfortAffordablePrice,planAffordablePrice,affordability,
    mansionTax,closingCosts,cashToClose,insuranceFor,NYC_MANSION_BANDS,
    NORM_COMP_YEARS,STRIPE_RET_YEARS,
    FED_BR_2026,NYS_BR_2026,NYC_BR_2026,SS_CAP_2026,SALT_BASE_2026,STD_DEDUCT_2026,
    HIST_SP500_RETURNS};
}
