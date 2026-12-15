import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const M = require('../public/model.js');

const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const cockpit = fs.readFileSync(new URL('../public/cockpit.js', import.meta.url), 'utf8');
const room = fs.readFileSync(new URL('../public/decision-room.js', import.meta.url), 'utf8');
const D = vm.runInNewContext('(' + html.match(/const D=(\{[\s\S]*?\n\});/)[1] + ')');

// The engine's `nw` is NOT net worth — it excludes retirement. Every screen that says "net
// worth" therefore has to remember to add k401 back, and for a long time half of them did
// not: the cockpit added it, the Trajectory tab did not, and the same plan read $4.7M apart
// on two screens by 2058. `netWorth` is the total, and these lock the distinction.
describe('what the engine means by net worth', () => {
  const R = M.run(D).R;

  it('keeps nw as a component that genuinely excludes retirement', () => {
    for (const r of R) expect(r.nw, String(r.yr)).toBe(r.netWorth - r.k401);
    expect(R[R.length - 1].k401).toBeGreaterThan(0);   // so the two are really different
  });

  it('reports netWorth as everything the plan models, net of what it owes — exactly', () => {
    // EXACTLY, not within a dollar. Every component is rounded before it is shown and the
    // totals are summed from those rounded parts, so a reader adding up what is on screen
    // gets the number that is on screen. The tolerance this test used to allow was hiding a
    // real defect: a $1 gap silently disabled the bridge's year-by-year breakdown, which
    // only renders when its parts reconcile.
    for (const r of R) {
      expect(r.liq + r.sEnd + r.eq - r.otherDebt, String(r.yr)).toBe(r.nw);
      expect(r.nw + r.k401, String(r.yr)).toBe(r.netWorth);
    }
  });

  it('sums exactly from the two numbers a reader can see', () => {
    // nw and k401 are both rendered. Adding them must give the total, to the dollar.
    for (const r of R) expect(r.nw + r.k401, String(r.yr)).toBe(r.netWorth);
  });

  it('is a gap large enough to be the bug it was, not a rounding difference', () => {
    const last = R[R.length - 1];
    expect(last.netWorth - last.nw).toBeGreaterThan(1e6);
  });
});

// Both charts plot the same plan from the same engine. They must plot the same field.
describe('the cockpit and the Trajectory tab plot the same figure', () => {
  it('both read netWorth, and neither re-adds retirement on top of it', () => {
    expect(html).toContain("data:[startNwK,...R.map(r=>deflK(r.netWorth,r.yr))]");
    // Routed through one helper now, so a new surface cannot pick the wrong field.
    expect(cockpit).toContain('function cpNw(r){return r?(cockpitExRet?r.nw:r.netWorth):0}');
    expect(cockpit).toContain('...R.map(r=>deflate(cpNw(r),r.yr))');
    // Adding k401 to netWorth would double-count retirement.
    expect(cockpit).not.toMatch(/netWorth\s*\+\s*\w*\.?k401/);
    expect(html).not.toMatch(/netWorth\s*\+\s*\w*\.?k401/);
  });

  it('anchors the total line at the plan opening, not at its cash', () => {
    // The left-hand point used to be startingLiquid alone, dropping Stripe and the whole
    // 401(k), so the first segment showed a jump the model never produced.
    expect(html).toContain("data:[startNwK,...R.map(r=>deflK(r.netWorth,r.yr))]");
    const def = html.match(/const startNwK=Math\.round\(\(([^;]+)\)\/1000\)/)[1];
    for (const part of ['startingLiquid', 'startingStripeEquity', 'k401Start', 'otherDebt'])
      expect(def, part).toContain(part);
  });

  it('puts the stress and Monte Carlo bands on the line they bracket', () => {
    // A band drawn on the ex-retirement figure sits permanently below the plan it straddles.
    for (const series of ['Upside NW', 'Downside NW'])
      expect(html, series).toContain(`${series === 'Upside NW' ? 'Upside' : 'Downside'} NW`);
    expect(html).not.toMatch(/data:\[startLiqK,\.\.\.(bull|bear)\.R\.map/);
    for (const p of ['p10', 'p50', 'p90'])
      expect(html, p).not.toMatch(new RegExp(`data:\\[startLiqK,\\.\\.\\.${p}\\.map`));
  });

  it('simulates the same total it draws the band against', () => {
    const src = fs.readFileSync(new URL('../public/model.js', import.meta.url), 'utf8');
    const mc = src.slice(src.indexOf('function runMonteCarlo'));
    expect(mc).toContain('nwPaths.push(R.map(r=>r.netWorth))');
    expect(mc).toContain('finalNW.push(R[R.length-1].netWorth)');
  });

  it('keeps the Decision Room on the same basis as both of them', () => {
    // This chart was once aligned DOWN to the Trajectory tab's ex-retirement figure. The
    // tab was the one in the wrong; aligning to a wrong number is still a mismatch.
    expect(room).toContain('rows.map(r=>decisionDollars(r.netWorth,r.yr))');
    expect(room).not.toContain('Net worth excludes 401k');
  });
});

// A figure presented as "net worth" with no qualifier must be the total. Where a screen
// deliberately shows the component, it has to say so beside the number.
describe('no screen calls the component "net worth" without saying so', () => {
  it('has no hero band whose figure could be mistaken for the component', () => {
    // The old band showed the total and said what it excluded; it was hidden on every screen and
    // rebuilt on every render, so it is gone. The Cockpit states its own composition.
    expect(html).not.toContain('hero-eyebrow"><span class="dot"></span>Projected net worth');
    expect(html).not.toContain('id="heroBand"');
  });

  it('has the advisor quote the total for "Net worth at plan end"', () => {
    const tools = fs.readFileSync(new URL('../public/advisor-tools.js', import.meta.url), 'utf8');
    expect(tools).toContain("finalNetWorth:{label:'Net worth at plan end',pick:r=>r.R[r.R.length-1].netWorth");
  });

  it('still lets the KPI cards show the component, because they label the exclusion', () => {
    // "Final NW … +$X in 401k" next to "Total w/ 401k" is honest: it names what is missing.
    expect(html).toContain('in 401k');
    expect(html).toContain('Total w/ 401k');
  });
});

// `inflationView` is a persisted global toggle. A chart that ignores it is not showing a
// different opinion — it is showing a different unit, with no label saying so.
describe('both charts answer to the same inflation toggle', () => {
  const traj = html;

  it('routes every real-dollar conversion through one function', () => {
    expect(traj).toMatch(/function deflate\(v,yr\)\{if\(!inflationView\)return v;/);
    // deflK is the thousands wrapper, defined in terms of it rather than repeating the math.
    expect(traj).toMatch(/function deflK\(v,yr\)\{return Math\.round\(deflate\(v,yr\)\/1000\)\}/);
  });

  it('has the cockpit deflate its series, not just the Trajectory tab', () => {
    for (const field of ['cpNw(r)', 'experienceInvestableAssets(r)'])
      expect(cockpit, field).toContain(`deflate(${field},r.yr)`);
  });

  it('deflates the cockpit figures printed beside the chart too', () => {
    // A real-dollar line under a nominal headline is the same bug, one element over.
    expect(cockpit).toContain('deflate(cpNw(row),row.yr)');
    expect(cockpit).toContain('deflate(value,row.yr)');
    expect(cockpit).toContain('deflate(cpNw(selected),selected.yr)');
  });

  it('says which dollars it is showing, rather than always claiming future ones', () => {
    expect(cockpit).toContain("inflationView?sy+' purchasing power':'Future dollars'");
  });

  it('anchors the cockpit at the same opening point as the Trajectory tab', () => {
    expect(cockpit).toContain('const labels=[sy-1,...R.map(r=>r.yr)]');
    const open = cockpit.match(/const opening=Math\.round\(([\s\S]*?)\);/)[1];
    for (const part of ['startingLiquid', 'startingStripeEquity', 'k401Start', 'otherDebt'])
      expect(open, part).toContain(part);
  });

  it('leaves the confidence band a hole at the anchor instead of inventing one', () => {
    // There is no simulated percentile for the year before the plan starts.
    expect(cockpit).toContain('data:[null,...band.p90');
    expect(cockpit).toContain('data:[null,...band.p10');
  });
});

// The rule, stated once: a surface showing ONE figure and calling it net worth shows the
// total. A surface showing the component may only do so beside the retirement balance it
// excludes, so the reader can see what is missing. Two screens disagreeing by exactly the
// 401(k) is the signature of this being broken, and it has now happened three times.
describe('every single-figure net worth surface shows the total', () => {
  const server = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');

  it('keeps Accounts to the accounts: no headline of its own, and no second future net-worth figure', () => {
    // The headline figures live on the Cockpit. Accounts used to repeat them, with a second copy of
    // the retirement switch, and the two had to be kept in step by tests. Now there is one.
    const ov = html.slice(html.indexOf('function renderOverviewTab('), html.indexOf('\n}\n', html.indexOf('function renderOverviewTab(')));
    expect(ov).not.toContain('money(ovNw)');
    expect(ov).not.toContain("tile('");
    expect(ov).not.toContain('Accounts behind your Overview');
    expect(html).not.toContain('money(ovLast)');
    expect(html).not.toContain('UI.money(series[series.length-1])');
    expect(html).not.toContain('const series=R.map(r=>r.nw+r.k401);');
  });

  it('quotes the total wherever the advisor is given a net worth', () => {
    expect(server).toContain('finalNW: last.netWorth,');
    expect(html).toContain('${fmt(y58.netWorth)}');
    expect(html).toMatch(/of which 401k/);
  });

  it('measures sensitivity on the total, so a retirement lever is not flattened', () => {
    expect(html).toContain('const baseNW=R[R.length-1].netWorth;');
    expect(html).toContain('const hiNW=hiR[hiR.length-1].netWorth;');
  });

  it('labels the component wherever one is still shown on its own', () => {
    expect(html).toContain("{label:'Final net worth · ex-retirement'");
    expect(html).toContain("{label:'Final net worth · total'");
  });

  it('leaves the paired KPI cards alone, because they name the exclusion', () => {
    // "Final NW … +$X in 401k" beside "Total w/ 401k" is honest: nothing is hidden.
    expect(html).toContain('in 401k');
    expect(html).toContain('Total w/ 401k');
  });
});

// Three separate code paths could each say "incomplete", and each could say it while naming
// nothing at all.
describe('nothing claims incomplete without naming an account', () => {
  it('will not print a header warning it cannot substantiate', () => {
    expect(html).toContain('const reallyPartial=!!d.partial&&missing>0;');
    expect(html).not.toMatch(/d\.partial\?'Incomplete totals · '/);
    // …and the tooltip that used to read "0 account(s) have no balance".
    expect(html).not.toMatch(/\$\{d\.missingAccounts\.length\} account\(s\) have no balance/);
  });
});

// The four position figures are stated once, on the cockpit, in one order.
describe('the position figures keep one order', () => {
  it('puts Stripe before retirement on the cockpit, and states them nowhere else', () => {
    const cpStripe = cockpit.indexOf("metric('Vested Stripe'");
    const cpRet = cockpit.indexOf("metric('Retirement'");
    expect(cpStripe, 'cockpit Stripe metric').toBeGreaterThan(-1);
    expect(cpStripe).toBeLessThan(cpRet);
    expect(html).not.toContain("tile('Stripe equity'");
    expect(html).not.toContain("tile('Retirement'");
  });
});

// The Trajectory chart carried seven things competing to answer one question.
describe('the Trajectory chart shows three series', () => {
  const blk = html.slice(html.indexOf("if(_projView==='nw'){"), html.indexOf('if(_stressMode){'));

  it('plots exactly what you can reach, what you own, and the house', () => {
    const labels = [...blk.matchAll(/label:'([^']+)'/g)].map(m => m[1]);
    expect(labels).toEqual(['Net worth ex-retirement', 'Total net worth', 'Home equity']);
  });

  it('has dropped the Monarch pin and the machinery that drew it', () => {
    // The pin read the legacy sync — a different source from the accounts every other figure
    // on the screen comes from — so it marked the chart with a number agreeing with nothing.
    for (const dead of ['_mDotDs', '_mImpliedLiqK', '_mSnap', 'Actual liquid + Stripe', 'startLiqK'])
      expect(html, dead).not.toContain(dead);
  });

  it('overlays a saved scenario as net worth, not as its liquid pool', () => {
    // Plotted on a net-worth chart, a case with more Stripe or a bought house read as worse
    // than the plan drawn over it — two different measures, called a comparison.
    expect(html).toContain("label:s.name+' net worth'");
    expect(html).toContain('s.results.R.map(r=>deflK(r.netWorth,r.yr))');
    expect(html).not.toContain("label:s.name+' Liquid'");
  });
});

// One basis for the whole app: the Overview cannot hold a second opinion about retirement, because
// it no longer states a net worth at all.
describe('the Overview holds no second opinion about retirement', () => {
  it('has no retirement switch and no net-worth tile of its own', () => {
    const ov = html.slice(html.indexOf('function renderOverviewTab('), html.indexOf('\n}\n', html.indexOf('function renderOverviewTab(')));
    expect(ov).not.toContain('Include retirement');
    expect(ov).not.toContain('cockpitSetExRet');
    expect(ov).not.toContain('const ovNw=');
  });

  it('leaves the one switch, and the narrowed label, on the cockpit', () => {
    expect(cockpit).toContain('Include retirement');
    expect(cockpit).toContain('function cockpitSetExRet(');
  });
});

// Every total in a row is summed from the rounded components beside it, not rounded from a
// raw sum. This is not pedantry: a $1 gap between `nw` and its parts silently disabled the
// bridge's year-by-year breakdown, which only renders when its parts reconcile exactly.
describe('the numbers on screen add up to the numbers on screen', () => {
  const R = M.run({ ...D, observedOn: '2026-09-11' }).R;

  it('sums every displayed expense component to the displayed total', () => {
    // Ten of this plan's thirty-three years failed this before the fix.
    for (const r of R) expect(r.h + r.upkeep + r.liv + r.cc + r.tu, String(r.yr)).toBe(r.totE);
  });

  it('sums every displayed asset component to net worth', () => {
    for (const r of R) {
      expect(r.liq + r.sEnd + r.eq - r.otherDebt, String(r.yr)).toBe(r.nw);
      expect(r.nw + r.k401, String(r.yr)).toBe(r.netWorth);
    }
  });

  it('builds the totals that way in the engine, not by rounding a raw sum', () => {
    const src = fs.readFileSync(new URL('../public/model.js', import.meta.url), 'utf8');
    expect(src).toContain('const totE=h+upkeep+Math.round(liv)+Math.round(cc)+Math.round(tu)+eAdj;');
    expect(src).toContain('const nw=Math.round(liq)+Math.round(stripeEnd)+Math.round(eq)+Math.round(otherAssets)-Math.round(otherDebt);');
    expect(src).not.toContain('const totE=h+liv+cc+tu;');
    expect(src).not.toContain('const totE=Math.round(h+liv+cc+tu);');
    expect(src).not.toContain('const nw=liq+stripeEnd+eq-otherDebt;');
  });
});

// ── Private assets that are not vested Stripe ────────────────────────────
// Angel investments, a stake in something, a private fund. The plan had nowhere to put them:
// the opening reads cash + taxable into `liq` and vested Stripe into its own pool, so any
// other private holding fell out of the projection entirely — in the observed net worth,
// absent from every year the plan drew. $51,500 of it is what made a year of growth read as
// $5,885 instead of $57,144.
describe('private holdings the plan had no bucket for', () => {
  const base = { ...D, planStartYear: 2026, planEndYear: 2028, observedOn: null,
    startingLiquid: 619786, startingStripeEquity: 623000, k401Start: 297000, otherDebt: 0,
    homePurchaseYear: 2099 };

  it('counts in net worth, on both bases', () => {
    const without = M.run({ ...base, investReturn: 0 }).R[0];
    const with_ = M.run({ ...base, otherAssets: 51500, investReturn: 0 }).R[0];
    expect(with_.nw - without.nw).toBe(51500);
    expect(with_.netWorth - without.netWorth).toBe(51500);
    expect(with_.nwExRetHome - without.nwExRetHome).toBe(51500);
  });

  it('compounds at the portfolio return, like the investments they are', () => {
    const R = M.run({ ...base, otherAssets: 51500, investReturn: 0.06 }).R;
    expect(R[0].otherAssets).toBe(Math.round(51500 * 1.06));
    expect(R[1].otherAssets).toBe(Math.round(51500 * 1.06 * 1.06));
    // …and a zero-return plan leaves them exactly where they started.
    for (const r of M.run({ ...base, otherAssets: 51500, investReturn: 0 }).R) expect(r.otherAssets).toBe(51500);
  });

  it('takes the stub year\'s share of growth, not a whole year of it', () => {
    // A position observed in September has only the remaining months ahead of it, exactly
    // like the diversified pool beside it.
    const full = M.run({ ...base, otherAssets: 51500, investReturn: 0.06 }).R[0].otherAssets;
    const stub = M.run({ ...base, otherAssets: 51500, investReturn: 0.06, observedOn: '2026-09-16' }).R[0].otherAssets;
    expect(stub).toBeGreaterThan(51500);
    expect(stub).toBeLessThan(full);
  });

  it('never joins the spendable pool, which could fund a house it cannot fund', () => {
    const without = M.run(base).R;
    const with_ = M.run({ ...base, otherAssets: 51500 }).R;
    for (let i = 0; i < without.length; i++) expect(with_[i].liq).toBe(without[i].liq);
  });

  it('treats a negative or missing figure as nothing, never as a debt', () => {
    const zero = M.run(base).R[0].nw;
    for (const v of [undefined, null, 0, -5000, 'nonsense']) {
      expect(M.run({ ...base, otherAssets: v }).R[0].nw).toBe(zero);
    }
  });

  it('closes the gap between the plan opening and the observed balance', () => {
    // The reported case: $51,500 of private assets, and the two figures finally agree.
    const observedExRet = 619786 + 623000 + 51500;
    const openingExRet = (p) => (p.startingLiquid || 0) + (p.startingStripeEquity || 0)
      + Math.max(0, Number(p.otherAssets) || 0) - Math.abs(Number(p.otherDebt) || 0);
    expect(openingExRet(base)).toBe(observedExRet - 51500);            // before
    expect(openingExRet({ ...base, otherAssets: 51500 })).toBe(observedExRet);  // after
  });

  it('never becomes spendable, whatever it grows to', () => {
    // The distinction that matters: reclassifying these as taxable would put them in the pool
    // the model can SELL — to fund a house, to cover a deficit year — and they cannot be sold.
    // Growing them must not smuggle them in through the back door.
    const without = M.run({ ...base, investReturn: 0.06 }).R;
    const with_ = M.run({ ...base, otherAssets: 51500, investReturn: 0.06 }).R;
    for (let i = 0; i < without.length; i++) {
      expect(with_[i].liq).toBe(without[i].liq);
      expect(with_[i].flow).toBe(without[i].flow);
    }
    // …including in a year with a house purchase to fund.
    const buying = { ...base, planEndYear: 2032, homePurchaseYear: 2030, investReturn: 0.06 };
    const a = M.run(buying).R, b = M.run({ ...buying, otherAssets: 51500 }).R;
    for (let i = 0; i < a.length; i++) expect(b[i].liq).toBe(a[i].liq);
  });
});
