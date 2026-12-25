// AGPL-3.0-only. Fictional inventory only; no external creatives or tracking.
export const spots = [
  ['Yesterday’s Pizza','Food','Cafeteria','🍕','Tomorrow’s lunch. Today.','Now with corners!'],
  ['Detention Express','Services','Front Office','⏱️','Why wait until after school?','Get detention NOW!'],
  ['The Homework Channel','TV','Cable Club','📺','All homework. All the time.','Nobody’s watching.'],
  ['Principal’s Choice','Personal Care','School Store','🧼','Deodorant strong enough','for a middle school.'],
  ['Pencilvania','Supplies','School Store','✏️','Our pencils have two erasers.','We all make mistakes.'],
  ['Lost & Foundry','Clothing','Front Office','🧦','Missing a sock?','Buy it back!']
];
export const choices = ['Companies','Product Types','Vendors'].map((title,i)=>[
  title,[...new Set(spots.map(spot=>spot[i]))]
]);
export const outreach='Who’s Trying to Reach Me?', surprise='Surprise Me';
export const options=[...choices.flatMap(([,names])=>names),outreach,surprise];
export function effectiveChoices(selected){return selected.length?selected:[outreach]}
export function episodeSpot(selected,number){
  const choices=effectiveChoices(selected);
  const eligible=spots.filter((_,i)=>spotAt(i*30000,choices));
  return eligible[(number-1)%eligible.length];
}
// Everyone tunes to the same spot. Non-matches stay with the program.
export function spotAt(ms, subscriptions){
  const slot=Math.floor(ms/30000), elapsed=ms%30000;
  const index=slot%spots.length, spot=spots[index];
  const matches=subscriptions.some(value=>value===surprise ||
    (value===outreach && index%2===0) || spot.slice(0,3).includes(value));
  return matches && elapsed<5000 ? {spot,slot,elapsed} : null;
}
