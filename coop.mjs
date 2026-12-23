// AGPL-3.0-only · All money in this module is fictional and in cents.
import {holdings,settleLease} from './public/lease.js';
import {fed} from './public/fed.js';
const youth = (p) => p.age >= 11 && p.age <= 18;
function credit(p, cents) {
  if (!p.account)
    p.account = { fee: 0, balance: 0, dueDay: null, acknowledged: true };
  p.account.balance = (Math.round(p.account.balance * 100) + cents) / 100;
}
export function settle(w, year, record) {
  // Opening operating cash is separate from silver and lease income.
  const fund = (w.fund ??= {
    start: year,
    period: year,
    cash: 10000,
    ventures: [],
  });
  if(!fund.silver){
    fund.silver=holdings(year,Number(process.env.SCHOOL_LEASE_MONTHS||12),Number(process.env.SCHOOL_LEASE_DAILY_CENTS||2));
    fund.period=year;
  }
  fund.percent ??= 50;
  fund.ballots ??= {};
  fund.report ??= { wages: 0, purchases: 0, returns: 0, shifts: 0 };
  for (const [id, v] of fund.ventures.entries()) {
    v.id = id;
    v.units ??= v.sales * 5;
    if (v.stockDay !== year) {
      v.stockDay = year;
      v.stock = v.sold === year ? 0 : 5;
      v.hiring = false;
    }
  }
  const eligible = w.players.filter((p) => p.beneficiary && youth(p));
  for (const p of w.players) if (!youth(p)) p.beneficiary = false;
  if (year <= fund.period) return;
  const votes = Object.values(fund.ballots).sort((a, b) => a - b);
  if (votes.length) {
    const low = votes[Math.floor((votes.length - 1) / 2)],
      high = votes[Math.floor(votes.length / 2)];
    fund.percent = (low + high) / 2;
  }
  fund.ballots = {};
  const silver=fund.silver;
  const daily=silver.daily*silver.ounces;
  const each=Math.floor(daily*fund.percent/(100*(eligible.length||1)));
  const duration=30*silver.months;
  let income=settleLease(silver,year);
  // Playtest rollover at identical terms. Skip complete missed contracts in O(1).
  if(year>=silver.end){
    const whole=Math.floor((year-silver.end)/duration);
    const skipped=whole*duration*daily;
    silver.income+=skipped;income+=skipped;
    silver.start=silver.paidThrough=silver.end+whole*duration;
    silver.end=silver.start+duration;
    income+=settleLease(silver,year);
  }
  const dividend=each*(income/daily);
  fund.cash+=income-dividend*eligible.length;
  fund.period = year;
  for (const p of eligible) {
    credit(p, dividend);
    p.dividends = (p.dividends || 0) + dividend;
    record(
      p,
      year * 48,
      "Dividend",
      `General Co-op paid ${fed(dividend/100)}`,
      "Equal beneficiary share",
    );
  }
}
// A fictional stall sells five units per school day. Grants buy the first batch only.
const products = [
  ["Team shirts", "Athletes", 5, 15],
  ["Circuit kits", "Inventors", 6, 18],
  ["Art prints", "Collectors", 3, 10],
];
const offerCents = 2500;
function enterprise(w, p, a, check, record) {
  const fund = w.fund;
  const owned = fund.ventures.filter((v) => v.owner === p.id);
  const business = Number.isInteger(a.venture)
    ? fund.ventures[a.venture]
    : a.venture === undefined && owned.length === 1
      ? owned[0]
      : undefined;
  if (a.op === "pitch") {
    check(
      !owned.some((v) => v.product === a.product),
      "You already run this type of venture.",
    );
    const { product, customer, price } = a;
    check(
      [product, customer].every((i) => Number.isInteger(i) && !!products[i]) &&
        Number.isInteger(price) &&
        price >= 1 &&
        price <= 50,
      "Choose a product, audience and whole FED price from 1 to 50 FED.",
    );
    const [name, , cost, limit] = products[product];
    const votes = [
      [
        "Maple",
        customer === product,
        "Show me customers who need this product.",
      ],
      ["Pico", price > cost, "Charge more than the cost of supplies."],
      ["Kit", price <= limit, `Our customers can spend at most ${fed(limit)}.`],
    ];
    const grant = 500 * cost;
    const approved = votes.every((v) => v[1]) && fund.cash >= grant;
    const proposal = { product, name, customer, price, votes, grant, approved };
    if (approved) {
      fund.cash -= grant;
      fund.ventures.push({
        ...proposal,
        id: fund.ventures.length,
        owner: p.id,
        owned: 100,
        sales: 0,
        units: 0,
        listed: true,
        stockDay: fund.period,
        stock: 5,
        hiring: false,
      });
      delete p.proposal;
    } else p.proposal = proposal;
    record(
      p,
      w.tick,
      "Youth panel",
      approved
        ? `Granted ${fed(grant / 100)} for ${name} supplies`
        : "Revise your pitch or check the fund balance",
    );
    return;
  }
  check(business, "Select a venture.");
  const owner = w.players.find((q) => q.id === business.owner);
  const peer = a.op === "work" || a.op === "buy";
  check(
    owner && (peer ? owner !== p : owner === p),
    "Choose a different stall.",
  );
  if (a.op === "listStall") {
    check(!business.listed, "Already listed.");
    business.listed = true;
    return;
  }
  if (peer || a.op === "hire") check(business.listed, "This stall is private.");
  if (a.op === "offer") {
    check(
      a.op === "offer" && business.sales > 0 && business.owned === 100,
      "No open offer.",
    );
    // Simulated independent offer. Youth panel matches only with sufficient cash.
    const matches = fund.cash >= offerCents;
    if (matches) fund.cash -= offerCents;
    business.buyer = matches ? "General Co-op" : "Outside investor";
    business.owned = 90;
    credit(p, offerCents);
    record(
      p,
      w.tick,
      "Equity",
      `${business.buyer} paid ${fed(offerCents / 100)} for 10% of ${business.name}`,
    );
    return;
  }
  // Legacy single-stall clients may still sell their own remaining batch.
  const legacy =
    a.op === "sell" && a.venture === undefined && owned.length === 1;
  check(
    business.stock > 0 &&
      (legacy || (a.period === fund.period && a.stock === business.stock)),
    "Stock changed. Refresh the market.",
  );
  if (a.op === "hire") {
    check(!business.hiring, "Shift already posted.");
    business.hiring = true;
    return;
  }
  if (a.op === "work") check(business.hiring, "Shift closed.");
  if (a.op === "buy") {
    const item = `${business.name} · stall ${business.id + 1}`;
    check(!Object.hasOwn(p.locker.items, item), "You already own this item.");
    check(
      p.account?.balance >= business.price,
      "Earn enough FED first.",
    );
    credit(p, -business.price * 100);
    p.locker.items[item] = "bag";
    fund.report.purchases++;
    record(p, w.tick, "Purchase", `Bought ${item} for ${fed(business.price)}`);
  }
  const quantity = a.op === "buy" ? 1 : business.stock;
  const margin = batchProfit(business, quantity);
  const wage = a.op === "work" ? Math.floor(margin / 5) : 0;
  if (wage) {
    credit(p, wage);
    fund.report.wages += wage;
    fund.report.shifts++;
    record(
      p,
      w.tick,
      "Shift",
      `${business.name}: earned ${fed(wage/100)} for selling ${quantity} units`,
    );
  }
  const share = Math.round(((margin - wage) * (100 - business.owned)) / 100);
  if (business.buyer === "General Co-op") {
    fund.cash += share;
    fund.report.returns += share;
  }
  const earnings = margin - wage - share;
  credit(owner, earnings);
  business.units += quantity;
  business.stock -= quantity;
  business.sales++;
  business.earnings = (business.earnings || 0) + earnings;
  if (!business.stock) {
    business.sold = fund.period;
    business.hiring = false;
  }
  record(
    owner,
    w.tick,
    "Market",
    `${business.name}: ${quantity} sold · ${fed(earnings/100)} after costs, wages and profit sharing`,
    peer ? "Student marketplace" : "Your choice",
  );
}
function batchProfit(v, quantity) {
  const covered = Math.min(quantity, Math.max(0, 5 - v.units));
  return (
    100 * (quantity * v.price - (quantity - covered) * products[v.product][2])
  );
}
export function cooperative(w, p) {
  const { cash, start, period } = w.fund,
    elapsed = period - start;
  const trusts = ["Management", "Asset"].map((name) => ({
    name,
    seats: Array.from({ length: 5 }, (_, i) =>
      i < Math.floor(elapsed / 4)
        ? { name: `${name} cohort ${elapsed}-${i + 1}`, age: 18 }
        : { name: `${name} founder ${i + 1}`, age: 35 + elapsed },
    ),
  }));
  const ventures = w.fund.ventures.filter((v) => v.owner === p.id);
  const market = w.fund.ventures
    .filter((v) => v.listed)
    .map((v) => ({
      id: v.id,
      name: v.name,
      grant: v.grant,
      buyer: v.buyer,
      owner: w.players.find((q) => q.id === v.owner)?.name,
      mine: v.owner === p.id,
      price: v.price,
      stock: v.stock,
      hiring: v.hiring,
      wage: Math.floor(batchProfit(v, v.stock) / 5),
      purchased: Object.hasOwn(p.locker.items, `${v.name} · stall ${v.id + 1}`),
    }));
  return {
    ventures,
    market,
    period,
    proposal: p.proposal,
    report: w.fund.report,
    percent: w.fund.percent,
    vote: w.fund.ballots[p.id],
    voters: Object.keys(w.fund.ballots).length,
    products,
    offerCents,
    business: w.fund.ventures.find((v) => v.owner === p.id) ?? p.proposal,
    holdings: w.fund.ventures
      .filter((v) => v.buyer === "General Co-op")
      .map((v) => v.name),
    member: !!p.beneficiary,
    eligible: youth(p),
    cash,
    silver:w.fund.silver,
    elapsed,
    trusts,
    members: w.players.filter((q) => q.beneficiary).length,
  };
}
export function manage(w, p, a, check, record) {
  check(
    p.mode === "Live" && youth(p),
    "Only a live student aged 11–18 can do this.",
  );
  if (a.op === "allocation") {
    check(
      p.beneficiary &&
        a.period === w.fund.period &&
        [25, 50, 75].includes(a.percent) &&
        !w.fund.ballots[p.id],
      "Enroll and vote once per school day.",
    );
    w.fund.ballots[p.id] = a.percent;
    return;
  }
  if (
    ["pitch", "sell", "offer", "buy", "hire", "work", "listStall"].includes(
      a.op,
    )
  )
    return enterprise(w, p, a, check, record);
  const join = a.op === "optIn";
  check(["optIn", "optOut"].includes(a.op) && !!p.beneficiary !== join);
  p.beneficiary = join;
  record(
    p,
    w.tick,
    "General Co-op",
    join ? "Enrolled for future dividends" : "Left the dividend program",
  );
}
