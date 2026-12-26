// AGPL-3.0-only • One fictional Eville sixth-grade community per lab week.
import {createHash} from 'node:crypto';
import {traits} from './autoday-social.mjs';

const social=17,workshop=9;
const seeking=p=>Object.values(p.crushes??{}).some(c=>c.active);
const canGo=(p,room)=>p.soul.walk && p.soul.avoid!=='Hall' &&
  p.soul.avoid!==(room===social?'Student commons':'Library');

export function tauTrial(people,tauAuto=false){
  // Draw only from the starting snapshot, not the movement or conversation stream.
  const states=people.map(p=>({seed:p.seed,joined:false,verified:false,daysAttended:0}));
  const state=p=>states[p.id];
  const roll=(p,day,key)=>createHash('sha256').update(JSON.stringify(
    ['tau-v1',state(p).seed,p.id,day,key])).digest().readUInt32BE()/2**32;
  const allowed=p=>(p.npc || tauAuto===true) && p.soul.chat && p.soul.social!=='Solo';
  function phone(p,day,phase){
    if(!allowed(p))return;
    const s=state(p);
    if(s.checked!==day){
      s.checked=day;
      const {confidence,sensitivity}=traits(p);
      const interest=.14+confidence*.32+sensitivity*.32+(seeking(p)?.22:0)+(p.soul.goal==='Connect'?.1:0);
      if(!s.joined && roll(p,day,'join')<interest*(day===1?1:.4))s.joined=true;
    }
    if(phase.type==='lunch' && s.browsed!==day && s.joined && s.organizing!==day){
      s.browsed=day;
      const {sensitivity,uncertainty}=traits(p);
      // The scheduled table is an alternative to asking someone directly.
      const interest=.18+sensitivity*.4+(1-uncertainty)*.18+(seeking(p)?.24:0);
      if(canGo(p,social)&&roll(p,day,'RSVP')<interest)s.rsvp=day;
    }
  }
  function destination(p,day){
    const s=state(p);
    if(!allowed(p))return;
    const room=s.organizing===day?workshop:s.rsvp===day?social:null;
    if(room && canGo(p,room) && roll(p,day,'show up')<.84){
      s.visit={day,room};
      return {room,x:6+p.id%3,y:6};
    }
  }
  function atTable(p,day,elapsed){
    const visit=state(p).visit;
    return elapsed>=0 && elapsed<1200 && visit?.day===day && visit.room===p.room &&
      p.y===6 && Math.abs(p.x-7)<=1;
  }
  function checkIn(p,day){
    const s=state(p);
    if(s.attended!==day){s.attended=day;s.daysAttended++}
  }
  // The caller has checked visibility, distance, availability and ordinary chat.
  function talk(p,q,day,at,slot,say,elapsed){
    const s=state(p),r=state(q);
    if(!allowed(p)||!s.checked)return;
    const reply=allowed(q);
    if(slot.type==='club' && reply && atTable(p,day,elapsed) && atTable(q,day,elapsed)){
      if(p.room===social){
        checkIn(p,day);checkIn(q,day);
        say(p,'I checked in at the Tau Social. Want to share this table?');
        say(q,'I checked in too. Let’s pull up another chair.');
      }else{
        say(p,'What if we ask for written directions when the lesson sounds like gibberish?');
        say(q,roll(q,day,at)<.5?'I’d rather ask for an example first.':'Let’s draft a note for our teacher.');
      }
      return {accepted:true};
    }
    const {confidence,sensitivity}=traits(p);
    // Anyone can convene a study group; no membership or verification check.
    if(slot.type==='lunch' && reply && p.soul.help && canGo(p,workshop) &&
      s.rsvp!==day && s.organizing!==day && s.asked!==day &&
      roll(p,day,'organize')<confidence*.55+(p.soul.interest==='Civics'?.35:0)){
      s.asked=day;s.organizing=day;
      say(p,'Our lessons sound like gibberish. Help me plan a fix in the library after school? It’s open to everyone.');
      const accepted=q.soul.help && canGo(q,workshop) && r.rsvp!==day && roll(q,day,'help')<.35+traits(q).loyalty;
      if(accepted)r.organizing=day;
      say(q,accepted?'I’ll bring my notes.':'Not today. I have other plans.');
      return {accepted};
    }
    if(s.joined && !s.verified && reply && p.friends[q.id] && s.requested!==day &&
      roll(p,day,'request')<.25+confidence){
      s.requested=day;
      say(p,'Would you verify me on Tau? Here’s my screen.');
      const accepted=r.joined && !!q.friends[p.id] && roll(q,day,`verify ${p.id}`)<.28+traits(q).loyalty;
      if(accepted)s.verified=true;
      say(q,accepted?'That’s you. I tapped Verify.':'I’ll pass, thanks.');
      return {accepted};
    }
    if(s.told===day || roll(p,day,at)>(day===1?.55:.1)+confidence*.25+(seeking(p)?.12:0)-sensitivity*.08)return;
    s.told=day;
    say(p,slot.type==='lunch' && s.rsvp===day?'I sent an RSVP for the Tau Social in the commons after school.':
      day===1?'The seventh graders already use Tau. It just showed up on our phones!':
      s.joined?'I joined Eville sixth grade on Tau.':'I’m still skipping Tau.');
    if(!reply)return {accepted:false,notice:true};
    say(q,r.joined?'I joined Tau.':r.checked?'I’m passing for now.':'Where is it on the phone?');
    return {accepted:true};
  }
  function status(id){
    const {joined,verified,daysAttended}=states[id];
    return {joined,verified,daysAttended};
  }
  return {phone,talk,status,destination,atTable};
}
