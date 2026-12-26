// AGPL-3.0-only • Decisions shared by the local lab and school. No action authority.
// Provisional proxies from the existing Soul answers, with neutral priors for an unanswered Soul.
export function traits(p){
  const votes=Object.values(p.answers??{});
  const weight=(...styles)=>(1+votes.filter(x=>styles.includes(x)).length)/(2+votes.length);
  return {confidence:weight('lead','bold','welcome'),uncertainty:weight('curious','bold','welcome'),
    sensitivity:weight('peace','care','drive'),loyalty:weight('loyal','care','peace')};
}

export function lunchConcern(me,state){
  if(!me.soul.chat || me.soul.social==='Solo' || Object.keys(me.friends).length)return;
  const {confidence,sensitivity}=traits(me);
  state.nerves=.45+sensitivity*.6-confidence*.3;
  state.lunch=true;
  return 'Who am I going to sit with at lunch?';
}
export function distracted(me,subject,state){
  if(state.pastLunch){
    return state.pastLunch===1?
      `I got through lunch last time. Why am I planning it during ${subject}?`:
      `I can figure out lunch when I get there. Back to ${subject}.`;
  }
  const {confidence,sensitivity}=traits(me);
  return sensitivity>=confidence?
    'What if I ask at lunch and nobody says yes? '+(subject==='Mathematics'?'Wait. What number?':`Wait. What did I miss in ${subject}?`):
    'I could ask for a seat at lunch. Wait, where were we?';
}
export function releaseLunch(state){
  state.lunch=false;state.nerves*=.4;
  state.pastLunch=Math.min(2,(state.pastLunch??0)+1);
  return 'Lunch is over. I can stop worrying about finding a seat.';
}
