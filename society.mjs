// AGPL-3.0-only
const founders = [
  [
    "STEAM Punks",
    "Science, Technology, Engineering, Arts and Math. Sketch a solar go-kart, build a prototype or design the paint job.",
  ],
  [
    "The Fourth Estate",
    "The press is called the fourth estate because it holds power to account. Interview candidates, investigate school decisions and publish the student paper.",
  ],
  [
    "The Side Hustlers",
    "Start a business with classmates. Test an idea, price your first product and pitch General Co-op for funding.",
  ],
];
const classmates = ["Pico", "Maple", "Kit", "Tansy", "Pip", "Dune", "Fig"];
function candidate({ id, name, look }) {
  return { id, name, look };
}
function club(name, description = "", index = -1) {
  return {
    name,
    description,
    members: [],
    tiles: 0,
    work: {},
    history: [],
    index,
  };
}
function start(c, year) {
  const candidates =
    c.index < 0
      ? []
      : Array.from({ length: 3 }, (_, i) => {
          const n = (2 * c.index + i + year) % classmates.length;
          return { id: classmates[n], name: classmates[n], look: (n + 2) % 4 };
        });
  c.race = { year, candidates, ballots: {}, close: null, winner: null };
}
function founded(year) {
  return founders.map(([name, description], i) => {
    const c = club(name, description, i);
    start(c, year);
    return c;
  });
}
export function society() {
  return { events: [], clubs: founded(0), board: { year: 0 } };
}
export function runoff(ids, votes) {
  let active = [...ids];
  const rounds = [];
  while (active.length) {
    const totals = Object.fromEntries(active.map((i) => [i, 0]));
    let n = 0;
    for (const vote of votes) {
      const i = vote.find((i) => active.includes(i));
      if (i !== undefined) {
        totals[i]++;
        n++;
      }
    }
    rounds.push(totals);
    if (!n) break;
    const win = active.find((i) => totals[i] * 2 > n);
    if (win !== undefined) return { winner: win, rounds };
    const low = Math.min(...Object.values(totals));
    active = active.filter(
      (i) => i !== active.findLast((i) => totals[i] === low),
    );
  }
  return { winner: null, rounds };
}

function upgrade(w) {
  if (w.clubs[0].race) return;
  const [old, ...others] = w.clubs,
    clubs = founded(w.board.year);
  // Preserve the old mural and membership, never reinterpret board ballots as president votes.
  w.legacyLanternBoard = w.board;
  Object.assign(clubs[0], {
    members: old.members,
    tiles: old.tiles,
    work: old.work,
  });
  for (const previous of others) {
    const c = Object.assign(club(previous.name), previous);
    if (clubs.some((q) => q.name.toLowerCase() === c.name.toLowerCase()))
      c.name += " (original)";
    start(c, w.board.year);
    clubs.push(c);
  }
  w.clubs = clubs;
}
function finish(c) {
  const b = c.race;
  const ids = b.candidates.map((_, i) => i);
  Object.assign(b, runoff(ids, Object.values(b.ballots)));
  c.president = b.candidates[b.winner];
  c.history.unshift(b);
}
export function advance(w, t) {
  upgrade(w);
  const year = Math.floor(t / 48);
  for (const c of w.clubs) {
    const b = c.race;
    if (b.close !== null && b.close <= t && b.winner === null) finish(c);
    if (year !== b.year) start(c, year);
  }
  w.board = { year };
}
function published({ ballots, ...b }, id) {
  const mine = ballots[id];
  return {
    ...b,
    count: Object.keys(ballots).length,
    voted: !!mine,
    mine:
      mine &&
      b.rounds?.map(
        (round) => mine.find((i) => Object.hasOwn(round, i)) ?? null,
      ),
  };
}
export function summary(w, p) {
  return {
    events: w.events,
    clubs: w.clubs.map((c) => ({
      name: c.name,
      description: c.description,
      tiles: c.tiles,
      joined: c.members.includes(p.id),
      count: c.members.length + (c.index < 0 ? 0 : classmates.length),
      npcs: c.index < 0 ? 0 : classmates.length,
      worked: c.work[p.id] === w.board.year,
      president: c.president,
      race: published(c.race, p.id),
      history: c.history.map((b) => published(b, p.id)),
    })),
  };
}
export function organize(w, p, a, check, record) {
  check(
    p.mode === "Live" && p.age >= 11 && p.age <= 18,
    "Live youth members only",
  );
  const b = w.board;
  function note(type, text) {
    w.events.unshift({ type, text });
    w.events.length = Math.min(w.events.length, 60);
    record(p, w.tick, type, text);
  }
  if (a.op === "create") {
    check(
      typeof a.name === "string" &&
        /^[A-Za-z][A-Za-z0-9 ]{2,22}$/.test(a.name) &&
        !w.clubs.some(
          (c) => c.name.toLowerCase() === a.name.trim().toLowerCase(),
        ),
      "Choose a unique short club name",
    );
    const description = a.description ?? "";
    check(
      typeof description === "string" && description.length <= 220,
      "Use up to 220 characters",
    );
    const created = club(a.name.trim(), description.trim());
    start(created, b.year);
    w.clubs.push(created);
    note("OrganizationCreated", a.name);
    a = { op: "join", club: w.clubs.length - 1 };
  }
  const c = w.clubs[a.club];
  check(Number.isInteger(a.club) && c);
  if (a.op === "join") {
    check(!c.members.includes(p.id));
    c.members.push(p.id);
    if (a.club === 0) {
      p.asked = true;
      p.pending = false;
    }
    note("StudentJoinedClub", "Joined " + c.name);
    return;
  }
  check(c.members.includes(p.id), "Join first");
  if (a.op === "leave") {
    if (c.race.close === null)
      c.race.candidates = c.race.candidates.filter((q) => q.id !== p.id);
    c.members = c.members.filter((i) => i !== p.id);
    note("StudentLeftClub", "Left " + c.name);
    return;
  }
  if (a.op === "project") {
    check(c.work[p.id] !== b.year, "One tile per day");
    c.work[p.id] = b.year;
    c.tiles++;
    p.ledger.unshift({
      day: b.year + 1,
      actor: "Live",
      verified: "painted tile " + c.tiles,
      with: c.name,
      feedback: "No feedback yet",
    });
    note(
      "ContributionRecorded",
      c.name + " mosaic now has " + c.tiles + " tiles",
    );
    return;
  }

  const race = c.race;
  check(
    a.election === race.year && race.winner === null,
    "Voting has ended. Refresh results.",
  );
  if (a.op === "stand") {
    check(
      race.close === null && !race.candidates.some((q) => q.id === p.id),
      "Nominations closed",
    );
    race.candidates.push(candidate(p));
    note("CandidateNominated", `${p.name} for ${c.name} president`);
    return;
  }
  const ids = race.candidates.map((_, i) => i),
    rank = a.rank;
  check(
    a.op === "vote" &&
      !race.ballots[p.id] &&
      Array.isArray(rank) &&
      rank.length &&
      new Set(rank).size === rank.length &&
      rank.every((i) => ids.includes(i)),
    "Duplicate or invalid ballot",
  );
  check(
    a.slate === undefined ||
      a.slate === JSON.stringify(race.candidates.map((q) => q.id)),
    "Candidates changed. Refresh results.",
  );
  if (race.close === null) {
    race.close = Math.min(w.tick + 6, (race.year + 1) * 48);
    // Each founding club has seven scripted classmates. Rotate preferences with the slate.
    if (c.index >= 0)
      classmates.forEach((name, i) => {
        const first = (i + c.index + race.year) % ids.length;
        race.ballots[name] = ids.map(
          (_, j) => (first + j * (i % 2 ? 1 : -1) + ids.length) % ids.length,
        );
      });
  }
  race.ballots[p.id] = rank;
  record(p, w.tick, "BallotSubmitted", "Private ranking accepted");
}
