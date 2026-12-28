// AGPL-3.0-only • purely advisory; no mutation or tools
export const choices = {
  interest: ["Art", "Food", "Civics", "Science", "Music"],
  goal: ["Help", "Connect", "Explore"],
  social: ["New faces", "Familiar faces", "Solo"],
  conflict: ["Ask me", "Step away"],
  avoid: ["None", "Hall", "Art", "Food", "Civics", "Science",
    "Gymnasium", "Locker room", "Field house", "Courtyard", "Library", "Homeroom", "Math room", "Computer lab",
    "Makerspace", "Music room", "Auditorium", "Newsroom", "Student commons", "School store", "Market", "Venture center"],
};
export const defaults = {
  ...Object.fromEntries(Object.entries(choices).map(([k, v]) => [k, v[0]])),
  values: "",
  reflection: "",
  walk: false,
  chat: false,
  help: false,
};
export function decide({ soul, options, period, tendencies }) {
  const topics = ["Music", "Art", "Food", "Civics", "Science"];
  return options
    .map((o) => {
      const reasons = [];
      let score = 0;
      function prefer(condition, weight, text) {
        if (condition) {
          score += weight;
          reasons.push(text);
        }
      }
      prefer(topics[o.room] === soul.interest, 20, soul.interest + " interest");
      prefer(
        (o.op === "help" && soul.goal === "Help") ||
          (o.op === "talk" && soul.goal === "Connect") ||
          (o.op === "visit" && soul.goal === "Explore"),
        10,
        soul.goal + " goal",
      );
      prefer(
        ["Homeroom", "Studio", "Lunch", "Clubs", "Lab"][o.room] === period,
        3,
        period + " period",
      );
      prefer(
        (!o.known && soul.social === "New faces") ||
          (o.known && soul.social === "Familiar faces"),
        2,
        soul.social,
      );
      prefer(
        /kind|care|support|service/i.test(soul.values) && o.op === "help",
        4,
        "service value",
      );
      if (tendencies) {
        score += tendencies[o.op] + tendencies[o.known ? 'known' : 'new'];
      }
      return { ...o, score, why: reasons.join(", ") || "available activity" };
    })
    .sort((a, b) => b.score - a.score)[0];
}
// Used by both avatar Auto and resident Auto before scoring a candidate.
export function permits(soul,op){
  if(op==='visit')return soul.walk;
  return soul.social!=='Solo'&&(op==='talk'?soul.chat:op==='help'&&soul.help);
}
