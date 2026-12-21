// AGPL-3.0-only · All money in this module is fictional and in cents.
const seed = 25000000;
const rates = [12, 18, 24];
const rent = (rate) => Math.floor((seed * rate) / 36500);
const youth = (p) => p.age >= 11 && p.age <= 18;
function credit(p, cents) {
  if (!p.account)
    p.account = { fee: 0, balance: 0, dueDay: null, acknowledged: true };
  p.account.balance = (Math.round(p.account.balance * 100) + cents) / 100;
}
export function settle(w, year, record) {
  // One advance lease installment funds the first day. No retroactive income on migration.
  const fund = (w.fund ??= {
    start: year,
    period: year,
    cash: rent(rates[0]),
    ventures: [],
  });
  const eligible = w.players.filter((p) => p.beneficiary && youth(p));
  for (const p of w.players) if (!youth(p)) p.beneficiary = false;
  if (year <= fund.period) return;
  let dividend = 0;
  // Count whole cycles rather than walking every missed day.
  rates.forEach((rate, i) => {
    const cycles = (t) =>
      Math.floor((t - fund.start + rates.length - i) / rates.length);
    const days = cycles(year) - cycles(fund.period);
    const each = Math.floor(rent(rate) / 2 / (eligible.length || 1));
    fund.cash += days * (rent(rate) - each * eligible.length);
    dividend += days * each;
  });
  fund.period = year;
  for (const p of eligible) {
    credit(p, dividend);
    p.dividends = (p.dividends || 0) + dividend;
    record(
      p,
      year * 48,
      "Dividend",
      `General Co-op paid $${(dividend / 100).toFixed(2)}`,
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
  const business = fund.ventures.find((v) => v.owner === p.id);
  if (a.op === "pitch") {
    check(!business, "You already have a funded venture.");
    const { product, customer, price } = a;
    check(
      [product, customer].every((i) => Number.isInteger(i) && !!products[i]) &&
        Number.isInteger(price) &&
        price >= 1 &&
        price <= 50,
      "Choose a product, audience and whole-dollar price from $1 to $50.",
    );
    const [name, , cost, limit] = products[product];
    const votes = [
      [
        "Maple",
        customer === product,
        "Show me customers who need this product.",
      ],
      ["Pico", price > cost, "Charge more than the cost of supplies."],
      ["Kit", price <= limit, `Our customers can spend at most $${limit}.`],
    ];
    const grant = 500 * cost;
    const approved = votes.every((v) => v[1]) && fund.cash >= grant;
    const proposal = { product, name, customer, price, votes, grant, approved };
    if (approved) {
      fund.cash -= grant;
      fund.ventures.push({ ...proposal, owner: p.id, owned: 100, sales: 0 });
      delete p.proposal;
    } else p.proposal = proposal;
    record(
      p,
      w.tick,
      "Youth panel",
      approved
        ? `Granted $${grant / 100} for ${name} supplies`
        : "Revise your pitch or check the fund balance",
    );
    return;
  }
  check(business, "Pitch a business first.");
  if (a.op === "sell") {
    check(business.sold !== fund.period, "Sold out for today.");
    const profit =
      5 *
      (business.price - (business.sales ? products[business.product][2] : 0)) *
      100;
    const share = Math.round((profit * (100 - business.owned)) / 100);
    if (business.buyer === "General Co-op") fund.cash += share;
    credit(p, profit - share);
    business.sold = fund.period;
    business.sales++;
    record(
      p,
      w.tick,
      "Market",
      `${business.name}: earned $${((profit - share) / 100).toFixed(2)} after costs and profit sharing`,
    );
  } else {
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
      `${business.buyer} paid $${offerCents / 100} for 10% of ${business.name}`,
    );
  }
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
  return {
    products,
    offerCents,
    business: w.fund.ventures.find((v) => v.owner === p.id) ?? p.proposal,
    holdings: w.fund.ventures
      .filter((v) => v.buyer === "General Co-op")
      .map((v) => v.name),
    member: !!p.beneficiary,
    eligible: youth(p),
    cash,
    seed,
    elapsed,
    rate: rates[elapsed % rates.length],
    trusts,
    members: w.players.filter((q) => q.beneficiary).length,
  };
}
export function manage(w, p, a, check, record) {
  check(
    p.mode === "Live" && youth(p),
    "Only a live student aged 11–18 can do this.",
  );
  if (["pitch", "sell", "offer"].includes(a.op))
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
