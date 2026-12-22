// AGPL-3.0-only • Fictional family. All household amounts are cents.
import { randomInt } from "node:crypto";
const roles = ["Mom", "Dad"];
// Each row: scene, hands-on, coaching, caution, advocacy. Rotate display order.
const scenes = [
  [
    "A relative asks @ for help covering a surprise bill.",
    "Cover it this time.",
    "Offer to match what they save.",
    "Check the family budget first.",
    "Call the company together to dispute the fee.",
  ],
  [
    "A coworker takes credit for an idea @ shared privately.",
    "Present a working example at the next meeting.",
    "Explain privately why credit matters.",
    "Keep a dated record of the work.",
    "Correct the record in front of the team.",
  ],
  [
    "A storm knocks down a neighbor’s fence. What does @ do?",
    "Bring tools and start clearing debris.",
    "Show them how to brace a panel.",
    "Check for live wires and call a professional.",
    "Organize a neighborhood repair day.",
  ],
  [
    "A friend invites @ to invest in a new café.",
    "Offer a weekend helping in the kitchen.",
    "Go over the menu and prices together.",
    "Ask to see the lease and sales projections.",
    "Ask how the staff will share in the profits.",
  ],
  [
    "A child tells @ that a teacher gave the whole class detention.",
    "Arrange a ride home afterward.",
    "Practice what the child could say tomorrow.",
    "Ask what happened before the punishment.",
    "Ask the principal to reconsider group penalties.",
  ],
  [
    "A neighbor tells @ about a billionaire funding student businesses.",
    "Attend a pitch night.",
    "Help a student practice tough questions.",
    "Look up the investor’s past projects.",
    "Ask students who can overrule them.",
  ],
  [
    "A tire goes flat on the way to a reunion. How does @ respond?",
    "Put on the spare.",
    "Walk a willing passenger through changing it.",
    "Call roadside assistance.",
    "Ask the family to move the gathering closer.",
  ],
  [
    "An old friend asks @ to keep a worrying secret.",
    "Offer to stay with the friend tonight.",
    "Help them decide whom to tell.",
    "Clarify whether anyone is in danger.",
    "Say up front what cannot stay private.",
  ],
  [
    "The park near home is closing early. What does @ do?",
    "Find another place to play.",
    "Help the kids draft a petition.",
    "Find out why hours changed.",
    "Speak at the next parks meeting.",
  ],
  [
    "A new employee freezes during a busy shift with @.",
    "Take over the busiest station.",
    "Talk them through one order.",
    "Pause and check which tasks are safe.",
    "Ask for a better training schedule.",
  ],
  [
    "A family recipe fails just before dinner. What would @ do?",
    "Cook a quick replacement.",
    "Make a second batch with the youngest cook.",
    "Check the ingredients for spoilage.",
    "Suggest that everyone bring a dish next time.",
  ],
  [
    "A friend wants @ to join a tense meeting at school.",
    "Go along for support.",
    "Help them rehearse their opening.",
    "Read the policy before agreeing.",
    "Request time for everyone affected to speak.",
  ],
  [
    "A child asks @ for an expensive instrument.",
    "Rent one for the semester.",
    "Help them earn part of the cost.",
    "Try a borrowed instrument first.",
    "Ask the school to start a lending library.",
  ],
  [
    "A family member misses a train. @ has an early start tomorrow.",
    "Drive out to collect them.",
    "Walk them through booking a new route.",
    "Check the weather before deciding.",
    "Ask the station to honor the missed connection.",
  ],
  [
    "A quiet colleague keeps getting interrupted. What does @ do?",
    "Bring their point back into the discussion.",
    "Offer to practice speaking up together.",
    "Ask privately if they want help.",
    "Propose a turn-taking rule.",
  ],
  [
    "A child shows @ a rude group message.",
    "Sit with them while they mute the thread.",
    "Help them write their own response.",
    "Save the message and ask for context.",
    "Ask the group organizer to address it.",
  ],
  [
    "A local shop gives @ too little change.",
    "Return to the counter now.",
    "Count it again with the cashier.",
    "Review the receipt before speaking.",
    "Ask the manager to check the register for errors.",
  ],
  [
    "A friend asks @ for a job reference after a rough year.",
    "Introduce them to a hiring manager.",
    "Offer a practice interview.",
    "Only describe work personally witnessed.",
    "Ask the employer to accept a skills demonstration.",
  ],
  [
    "A heat wave hits the block where @ lives.",
    "Deliver water to neighbors.",
    "Show the kids how to spot heat illness.",
    "Check on the people most at risk first.",
    "Ask the library to stay open late as a cooling center.",
  ],
  [
    "A child asks @ to help with an unfinished project due tomorrow.",
    "Gather supplies while they work.",
    "Help them decide what to finish first.",
    "Agree on a firm bedtime before starting.",
    "Ask whether the deadline can move.",
  ],
  [
    "An unexpected bonus arrives. What appeals most to @?",
    "Replace a broken appliance.",
    "Let the family plan a small shared purchase.",
    "Keep it for emergencies.",
    "Ask how bonuses were allocated this year.",
  ],
  [
    "A coach benches a child without explanation. How does @ react?",
    "Find a pickup game for tonight.",
    "Practice asking the coach for feedback.",
    "Wait to hear the coach’s account.",
    "Ask the team to publish selection criteria.",
  ],
  [
    "An elderly neighbor asks @ for help using a new phone.",
    "Set it up with them.",
    "Write a guide they can follow next time.",
    "Review privacy settings first.",
    "Ask the provider for more accessible controls.",
  ],
  [
    "A friend is nervous about moving to a new city. What does @ offer?",
    "A day of packing help.",
    "A plan for meeting people there.",
    "A checklist for comparing leases.",
    "Help negotiating a moving allowance.",
  ],
  [
    "A child asks @ about starting a club nobody else has joined.",
    "Help find a meeting space.",
    "Listen to the first recruitment pitch.",
    "Ask what happens if nobody shows up.",
    "Defend the right to start alone.",
  ],
  [
    "The family is split over weekend plans. What would @ suggest?",
    "Arrange two shorter outings.",
    "Let the children work out a compromise.",
    "Compare costs and travel time.",
    "Give first choice to whoever missed out last time.",
  ],
  [
    "A colleague asks @ to swap shifts at short notice.",
    "Cover the shift this once.",
    "Help them arrange a trade.",
    "Check existing commitments first.",
    "Propose a shared emergency rota.",
  ],
  [
    "The bus route near home may disappear. What would @ do?",
    "Set up a carpool.",
    "Practice a different route with the family.",
    "Check the proposed timetable.",
    "Organize riders to testify.",
  ],
  [
    "A friend asks @ to judge a contest their child entered.",
    "Offer to help set up instead.",
    "Help another judge learn the scoring system.",
    "Decline to avoid a conflict.",
    "Suggest anonymous judging for everyone.",
  ],
  [
    "A child tells @ they failed at something they cared about.",
    "Spend the evening doing something comforting.",
    "Ask what they would try differently.",
    "Give them space before discussing it.",
    "Ask whether they had a fair chance.",
  ],
];
const portraits = [
  [
    "often helps by getting straight to work",
    "taking over can crowd out someone else’s chance to try",
  ],
  [
    "tends to turn a problem into a chance to learn",
    "a lesson may feel like pressure when someone just wants comfort",
  ],
  [
    "often pauses to check the facts and protect what matters",
    "waiting for certainty can let a good opening pass",
  ],
  [
    "is quick to question rules and speak up for others",
    "speaking for someone may not be what they wanted",
  ],
];
const jobs = [
  ["Between jobs", 0],
  ["Gig work", 8400],
  ["Hourly shifts", 11500],
  ["Salaried", 17800],
  ["Self-employed", 15100],
];
function parent() {
  const [job, income] = jobs[randomInt(jobs.length)];
  return { job, income, answers: [], memories: [], trust: 50 };
}
export function household(p, day) {
  if (p.household) return p.household;
  const Mom = parent(),
    Dad = parent(),
    income = Mom.income + Dad.income;
  const debt = randomInt(0, 1500000);
  return (p.household = {
    married: true,
    Mom,
    Dad,
    day,
    cash:
      randomInt(0, 3) === 0 ? randomInt(0, 18000) : randomInt(20000, 800000),
    assets: randomInt(0, 9000000),
    debt,
    bills: Math.max(4800, Math.round((income * randomInt(58, 114)) / 100)),
  });
}
function preference(person) {
  const counts = [0, 0, 0, 0];
  for (const value of person.answers) counts[value]++;
  return person.answers.length
    ? person.answers.find((v) => counts[v] === Math.max(...counts))
    : 2;
}
// Only family information is passed to autonomous decisions, never the player's world state.
export function advanceHome(home, day) {
  if (day <= home.day) return;
  const elapsed = day - home.day;
  // Aggregate older missed days at baseline; simulate the most recent month individually.
  if (elapsed > 30) {
    const net =
      (home.Mom.income + home.Dad.income - home.bills) * (elapsed - 30);
    home.cash += net;
    if (home.cash < 0) {
      home.debt -= home.cash;
      home.cash = 0;
    }
    home.day = day - 30;
  }
  while (home.day < day) {
    home.day++;
    for (const role of roles) {
      const person = home[role];
      const variable = ["Gig work", "Hourly shifts", "Self-employed"].includes(
        person.job,
      );
      home.cash += Math.round(
        (person.income * (variable ? randomInt(70, 131) : 100)) / 100,
      );
    }
    home.cash -= home.bills;
    if (home.cash < 0) {
      home.debt -= home.cash;
      home.cash = 0;
    }
    for (const role of roles) {
      const person = home[role];
      const strategy = preference(person);
      const surplus = Math.max(0, home.cash - home.bills * 3);
      const amount = Math.min(1000, surplus);
      person.lastAction = [
        "Paid down debt",
        "Set aside money for learning",
        "Kept cash for emergencies",
        "Reviewed household expenses",
      ][strategy];
      if (strategy === 0) {
        const paid = Math.min(home.debt, amount);
        home.debt -= paid;
        home.cash -= paid;
        if (!paid) person.lastAction = "Held remaining cash";
      }
      if (strategy === 1) {
        home.cash -= amount;
        home.learning = (home.learning || 0) + amount;
        if (!amount) person.lastAction = "Deferred a savings contribution";
      }
      if (strategy === 3 && home.day % 7 === 0)
        home.bills = Math.max(4800, home.bills - 25);
    }
  }
}
function question(role, person) {
  const i = person.answers.length;
  const scene = (index) =>
    scenes[(index + (role === "Dad" ? 1 : 0)) % scenes.length];
  const prompt = (index) => scene(index)[0].replaceAll("@", role);
  const base = { answered: i, total: scenes.length };
  if (person.reply) base.reply = person.reply;
  if (i === scenes.length) {
    const top = preference(person),
      example = person.answers.lastIndexOf(top);
    return {
      ...base,
      summary: [
        `${role} ${portraits[top][0]}.`,
        `${prompt(example)} You chose: “${scene(example)[top + 1]}”`,
        `One possible blind spot: ${portraits[top][1]}.`,
      ],
    };
  }
  return {
    ...base,
    id: `${role}-${i}`,
    prompt: prompt(i),
    options: [0, 1, 2, 3].map((k) => scene(i)[1 + ((i + k) % 4)]),
  };
}
export function familyView(home) {
  return Object.fromEntries(
    roles.map((role) => [role, question(role, home[role])]),
  );
}
export function familyAction(p, a, check) {
  check(
    !p.account || p.account.acknowledged,
    "Acknowledge registration first.",
  );
  check(roles.includes(a.parent), "Choose Mom or Dad.");
  const home = p.household,
    person = home[a.parent];
  if (a.op === "parentAnswer") {
    const q = question(a.parent, person);
    check(
      q.id &&
        q.id === a.id &&
        Number.isInteger(a.choice) &&
        a.choice >= 0 &&
        a.choice < 4,
      "Reopen Soul for the current question.",
    );
    person.answers.push((person.answers.length + a.choice) % 4);
    return;
  }
  check(
    a.op === "askFee" &&
      p.mode === "Live" &&
      p.account?.balance < 0 &&
      person.fee === undefined,
    "No outstanding request available.",
  );
  const amount = Math.round(-p.account.balance * 100);
  person.fee = amount;
  person.memories.push({
    source: "child",
    subject: "registration",
    reported: amount,
  });
  const style = preference(person);
  const offer = [amount, Math.ceil(amount / 2), Math.min(amount, 2500), 0][
    style
  ];
  const available = Math.max(0, home.cash - home.bills);
  person.paid = Math.min(available, offer);
  home.cash -= person.paid;
  p.account.balance = (person.paid - amount) / 100;
  person.reply =
    style === 3
      ? "Let’s ask the office why they charge everyone this fee before we pay."
      : !person.paid
        ? "I wish I could help, but we need what’s left for bills."
        : `I put $${(person.paid / 100).toFixed(2)} toward registration. ` +
          (person.paid < offer
            ? "That’s all we can spare right now."
            : [
                "That one’s on me.",
                "What’s your plan for the rest?",
                "I want to keep some money for emergencies.",
              ][style]);
  return person.reply;
}
