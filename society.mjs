// AGPL-3.0-only
export function club(name) {
  return { name, members: [], tiles: 0, work: {} };
}
function event(w, type, text) {
  w.events.unshift({ type, text });
  if (w.events.length > 60) w.events.pop();
}
function begin(w, y, count) {
  const candidates = ["Sky", "Wren", "Brook"].map((n) => ({
    name: n + " " + (y + 1),
    age: 18,
  }));
  const seats = Array.from({ length: 5 }, (_, i) =>
    i < count
      ? { name: `Reserve ${y + 1}-${i + 1}`, age: 18 }
      : { name: `Founder ${i + 1}`, age: 35 + y },
  );
  w.board = {
    year: y,
    seats,
    candidates,
    ballots: {},
    close: null,
    winner: null,
    rounds: [],
  };
  for (const q of candidates) event(w, "CandidateNominated", q.name);
  event(w, "ElectionOpened", "Seat 1 · year " + y);
}
export function society() {
  const w = { events: [], clubs: [club("Lantern Club")] };
  begin(w, 0, 0);
  return w;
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
export function advance(w, t) {
  const b = w.board,
    y = Math.floor(t / 48);
  if (b.close !== null && t >= b.close && b.winner === null) {
    Object.assign(
      b,
      runoff(
        b.candidates.flatMap((c, i) => (c.age === 18 ? [i] : [])),
        Object.values(b.ballots),
      ),
    );
    if (b.winner !== null) {
      b.seats[0] = b.candidates[b.winner];
      event(w, "ElectionCertified", b.seats[0].name);
    }
  }
  if (y > b.year) {
    const youth = b.seats.filter((q) => q.age === 18);
    for (const q of youth) event(w, "BoardMemberAgedOut", q.name);
    if (y > b.year + 1)
      event(w, "CohortRotation", `Reserve succession through year ${y}`);
    begin(w, y, Math.max(youth.length, Math.min(5, Math.floor(y / 4))));
  }
}
export function summary(w, p) {
  const { ballots, ...board } = w.board;
  return {
    board: {
      ...board,
      voted: !!ballots[p.id],
      count: Object.keys(ballots).length,
    },
    events: w.events,
    clubs: w.clubs.map(({ name, members, tiles, work }) => ({
      name,
      tiles,
      count: members.length,
      joined: members.includes(p.id),
      worked: work[p.id] === board.year,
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
    event(w, type, text);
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
    w.clubs.push(club(a.name.trim()));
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
  check(
    a.op === "vote" &&
      a.club === 0 &&
      a.election === b.year &&
      b.winner === null &&
      !b.ballots[p.id],
    "Closed, stale or duplicate ballot",
  );
  const r = a.rank;
  check(
    Array.isArray(r) &&
      r.length &&
      new Set(r).size === r.length &&
      r.every((i) => Number.isInteger(i) && b.candidates[i]?.age === 18),
    "Invalid ranking",
  );
  b.ballots[p.id] = r;
  b.close ??= Math.min(w.tick + 6, (b.year + 1) * 48);
  record(p, w.tick, "BallotSubmitted", "Private ranking accepted");
}
