// AGPL-3.0-only • Private fictional Auto-day state, never an instruction to act.
// Provisional lab tuning, not population estimates. One good conversation
// (even with help and maximum attraction) cannot cross the threshold of 4.
export function reflectOnDay(student,people,day){
  if(!student.social)return;
  const feelings=student.crushes??={};
  // Retain 80% overnight. A quiet day or declined conversation adds
  // nothing. Cap accumulated warmth and forget negligible traces.
  for(const [key,feeling] of Object.entries(feelings)){
    feeling.warmth*=.8**(day-feeling.lastDay);
    feeling.lastDay=day;
    if(feeling.warmth<.2)delete feelings[key];
  }
  const {talk,help,known}=student.temper;
  // Only direct memories written by meet, not friends, bystanders or a
  // partner's version of the encounter. Ownership and action permissions
  // do not affect private feelings.
  for(const memory of student.memories){
    if(memory.day!==day || !memory.ok)continue;
    const peer=people[memory.peer];
    if(!peer?.social)continue;
    const key=peer.social.key,draw=student.social.perceptions[key];
    if(draw===undefined)continue;
    const feeling=feelings[key]??={warmth:0,lastDay:day};
    const familiarity=feeling.warmth>0 ? known*.4 : 0;
    const kindness=memory.helpedMe ? .6+help*.2 : 0;
    feeling.warmth+=.5+draw*.18+talk*.2+familiarity+kindness;
  }
  for(const feeling of Object.values(feelings)){
    feeling.warmth=Math.min(8,feeling.warmth);
    feeling.active=feeling.warmth>=4;
  }
}
