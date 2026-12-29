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
export function decide(input) {
  const {growth}=input;
  if(!growth)return rank(input);
  // Same eligible candidates, ties and concerns; only learned weights differ.
  const current=rank(input,growth),base=rank(input);
  if(!current||current.index===base.index)return current;
  function label(o){
    const peer=o.peerName??o.q?.name??o.q?.pose?.name;
    return peer?o.op+' with '+peer:o.room!=null?o.op+' in room '+o.room:'a quiet meal';
  }
  const pull=o=>(growth.delta[o.op]??0)+growth.delta[o.known?'known':'new'];
  const priority=o=>({help:'Help',talk:'Connect',visit:'Explore'})[o.op]===growth.aspiration?growth.bonus:0;
  const motive=[];
  if(pull(current)!==pull(base))motive.push(`tendencies +${pull(current)} vs +${pull(base)}`);
  if(priority(current)!==priority(base))motive.push(`${growth.aspiration} aspiration +${growth.bonus}`);
  current.why+=` · ${label(current)} instead of ${label(base)}: ${motive.join(', ')||'changed rankings'} after experiences on ${growth.dates.join(', ')}`;
  return current;
}
function rank({ soul, options, period, tendencies, concern },growth) {
  const topics = ["Music", "Art", "Food", "Civics", "Science"];
  const ranked = options
    .map((o,index) => {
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
      if(o.tie)prefer(true,o.tie.weight,o.tie.reason);
      if(o.pull)prefer(true,o.pull.weight,o.pull.reason);
      if (tendencies) {
        score += (tendencies[o.op]??0) + tendencies[o.known ? 'known' : 'new'];
      }
      if(growth){
        score+=(growth.delta[o.op]??0)+growth.delta[o.known?'known':'new'];
        if(({help:'Help',talk:'Connect',visit:'Explore'})[o.op]===growth.aspiration)score+=growth.bonus;
      }
      return { ...o, index, score, why: reasons.join(", ") || "available activity" };
    })
    .sort((a, b) => b.score - a.score);
  const best=ranked[0];
  // Compare with the ordinary winner. A second hello can outweigh a goal,
  // not a strong service preference. Never add a candidate or claim a tie.
  if(concern){
    const hello=ranked.find(o=>o.op==='talk'&&(o.id??o.q?.index??'avatar')===concern.peer);
    if(hello&&hello!==best&&hello.score+11>best.score){
      hello.score+=11;
      hello.why+=`, hoping to get past that awkward first hello with ${concern.name}`;
      return hello;
    }
  }
  // Break an otherwise equal choice, never add an option or trump a goal.
  const familiar=ranked.find(o=>o.op==='talk'&&o.chats&&o.score===best.score);
  if(familiar&&familiar!==best)return {...familiar,why:familiar.why+', I think I remember several chats with them'};
  const trusted=ranked.find(o=>o.op==='talk'&&o.trust&&o.score===best.score);
  if(trusted&&trusted!==best)return {...trusted,why:trusted.why+', a lingering sense of trust'};
  return best;
}
// Used by both avatar Auto and resident Auto before scoring a candidate.
export function permits(soul,op){
  if(op==='visit')return soul.walk;
  return soul.social!=='Solo'&&(op==='talk'?soul.chat:op==='help'&&soul.help);
}
