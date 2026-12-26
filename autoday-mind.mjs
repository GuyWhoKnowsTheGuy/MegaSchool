// AGPL-3.0-only • One inner voice, belonging to the local simulated avatar.
import {traits,lunchConcern,distracted,releaseLunch} from './inner-voice.mjs';

// No roster, forecasts, peer memories, private exchanges or end-of-day
// snapshots. Only this actor’s own actions and lines actually heard so far.
export function innerDay(me,day,project){
  const {confidence,sensitivity}=traits(me);
  const social=me.soul.chat && me.soul.social!=='Solo';
  const state=me.inner??={nerves:0,ease:0,mentions:0,coping:0};
  const thoughts=[];
  let table,declines=0,foundSeat=false;
  const once=new Set();
  const cautious=sensitivity>=confidence;
  state.nerves=Math.max(0,state.nerves*.8-state.coping*.22-state.ease*.08);state.ease*=.6;
  function think(at,feeling,title,text,length=7){
    if(thoughts.at(-1)?.end>at || once.has(text))return;
    once.add(text);
    thoughts.push({at,end:at+length,feeling,text,title});
  }
  const worry=state.setback;
  if(social && worry && !state.coping){
    think(0,'anticipation',`Will I see ${worry.name} again?`,state.ease>state.nerves?
      `Maybe today won’t feel weird if I see ${worry.name}.`:
      `What if I run into ${worry.name} again?`,7);
  }
  function lesson(at,slot){
    if(slot.name==='Homeroom'){
      if(state.setback && state.coping){
        think(at,'anticipation',`How to face ${state.setback.name}`,state.coping===1?
          `I can let ${state.setback.name} say hi first. Yesterday wasn’t so bad.`:
          `I’d rather think about ${project[1]} than worry about ${state.setback.name}.`);
      }else if(state.setback){
        think(at,'anxiety',`An awkward hello at lunch?`,`If I see ${state.setback.name} at lunch… do I look away?`);
      }else{
        const worry=lunchConcern(me,state);
        think(at,'anticipation',worry?'Who am I sitting with?':`Back to ${project[1]}`,worry??`I keep thinking about ${project[1]}.`);
      }
    }else if(slot.name==='Mathematics'){
      if(state.lunch)think(at,state.pastLunch?'anticipation':'anxiety',`Lunch on my mind in class`,distracted(me,slot.name,state));
      else if(state.setback && state.nerves>=.5)think(at,'anxiety',`My mind wanders in math`,state.coping?
        `I’m counting desks instead of listening. Where will ${state.setback.name} sit?`:
        `I’m doing math and still picturing that moment with ${state.setback.name}.`);
      else think(at,'anticipation',`Getting back to math`,`Focus. This is math, not ${project[1]}.`);
    }else if(slot.name==='Art' && table){
      think(at,'anticipation',`The Tau table during art`,table==='mine'?'I’m supposed to be doing art. Will I know anyone at the Tau table?':
        'I should be drawing. What if I’m missing out on that Tau table?');
    }
  }
  function passing(at,dest){
    if(dest.type==='lunch' && (state.lunch||state.setback) && state.nerves>=.5 && me.soul.walk && me.soul.avoid==='None' && me.path.length){
      // Delay an existing route, never select a new one or approach anyone.
      const delay=Math.round(10*state.nerves);
      me.busy=Math.max(me.busy,at+delay);
      think(at,'anxiety',`One breath before lunch`,state.lunch?'Go on. It’s just a seat. Give me a second.':
        `One breath before lunch. I might not even see ${state.setback.name}.`,delay);
    }
  }
  function endLunch(at){
    if(state.lunch)return think(at,'relief',`Past the lunch bell`,releaseLunch(state));
    else if(state.setback && state.setback.day<day){
      think(at,'relief',`Getting through lunch`,state.coping?`I made it through lunch without that whole ${state.setback.name} thing.`:
        `Lunch is over. No awkward hello with ${state.setback.name} after all.`);
      state.coping=Math.min(2,state.coping+1);
      delete state.setback;
    }
    state.lunch=false;state.nerves*=.4;
  }
  function tau(at,line,name){
    if(!/\bTau\b|tapped Verify/.test(line.text))return false;
    const mine=line.id===0;
    if(line.text.includes('checked in')){
      if(!state.sharedTable)think(at,'joy',`My first Tau seat`,'An actual seat with someone! This part of Tau I like.');
      else think(at,'joy',`Sitting with ${name}`,`I get to sit with ${name} at the Tau table!`);
      state.sharedTable=true;table=null;
    }else if(line.text.includes('verify me')){
      think(at,'anxiety',`That verification tap`,mine?'I joined Tau. Why is asking for that one tap so hard?':
        'I know that face. Do I want to be the one to verify it?',5);
    }else if(line.text.includes('tapped Verify')){
      think(at,mine?'pride':'gratitude',`A tap between friends`,mine?'I could do that much. One tap.':`Thanks, ${name}. I’m glad I asked.`);
    }else if(line.text.includes('RSVP')){
      table=mine?'mine':'theirs';state.heardTable=true;
      think(at,'anticipation',`An RSVP for the Tau table`,mine?'I put my name down. Now I have to actually walk in.':
        `So ${name} has plans. A Tau table sounds easier than asking for a seat.`);
    }else if(!mine){
      state.mentions++;
      if(state.joined){
        think(at,'anticipation',`What comes after joining?`,line.text.includes('skipping')?`I joined Tau. ${name} didn’t. We can still hang out.`:
          'I’ve joined Tau. Now what do I actually want to do there?');
      }else if(line.text.includes('skipping')){
        state.heardPass=true;
        think(at,'relief',`${name} skips Tau`,`${name}’s skipping Tau. Good. I hate feeling like I have to decide.`);
      }else if(state.heardPass && line.text.includes('joined')){
        think(at,'anticipation',`${name} joined Tau`,`${name} joined Tau. I’m curious, but I like having a choice.`);
      }else if(state.mentions===1){
        think(at,'anticipation',`Who’s on Tau?`,cautious?'Tau? I want to see it. Not sure I want to be seen on it.':
          'Tau? I wonder who I’d find there.');
      }else{
        think(at,'resentment',`Another talk about Tau`,state.heardTable?'Tau again. I like the table idea. Do we have to keep talking about it?':
          'Tau again. I wanted to talk about something else.');
      }
    }else if(line.text.includes('joined')){
      think(at,'anticipation',`Did I mean it about Tau?`,'I said I joined Tau. I didn’t say I’m sure about it.');
    }
    return true;
  }
  function hear(at,line,first,name,slot,accepted,helped){
    const mine=first.id===0;
    if(tau(at,line,name))return;
    if(line===first){
      if(mine && slot.type==='lunch' && state.lunch)think(at,'anxiety',`Waiting for an answer`,'Please say yes.',5);
      else if(first.text.includes('dots and boxes?'))think(at,'excitement',`Dots and boxes?`,mine?
        'There. I asked. Please want to play.':`A game with ${name}? Me?`,5);
      else if(state.setback?.name===name)think(at,'anxiety',`There’s ${name}`,`There’s ${name}. Don’t make it weird.`,5);
      return;
    }
    if(at===first.at+5){
      if(first.text.includes('verify me')){
        if(mine)think(at,'disappointment',`Asking a friend to verify me`,'Ouch. I wish Tau didn’t make me ask a friend.');
        return;
      }
      if(!accepted && mine){
        state.nerves=Math.min(1,state.nerves*.5+.4+sensitivity*.65-confidence*.25);
        declines++;
        state.setback={name,day};state.ease*=.5;
        if(declines===1)think(at,'embarrassment',`Giving ${name} space`,state.coping?
          `Ugh. I wish I’d waited. I’ll leave ${name} be.`:`My face feels hot. I’ll give ${name} some space.`);
        else if(declines===2)think(at,'disappointment',`A minute with ${name}?`,`I was hoping ${name} would have a minute.`);
        else if(declines===3)think(at,'disappointment',`Another no`,'I’m tired of getting my hopes up.');
      }else if(accepted){
        state.ease=Math.min(1,state.ease+.25);
        if(state.setback?.name===name){
          delete state.setback;state.nerves*=.25;state.coping=Math.min(2,state.coping+1);
          think(at,'relief',`Talking to ${name} again`,`Oh! Talking to ${name} feels normal again.`);
        }else if(slot.type==='lunch' && state.lunch && /seat|sit with|join you for lunch/.test(first.text)){
          think(at,'relief',`A seat together`,mine?'Oh. There’s room for me. I can breathe again.':'Someone wants to sit with me!');
          foundSeat=true;state.lunch=false;state.nerves*=.25;
        }else if(first.text.includes('dots and boxes?')){
          think(at,'joy',`Playing with ${name}`,`I get to play with ${name}! I’m trying not to grin.`);
        }else if(first.text.includes('yesterday') && !mine && !once.has('callback')){
          once.add('callback');
          think(at,'joy',`${name} remembered!`,`${name} remembered what I was working on yesterday!`);
        }else if(slot.type==='lunch' && !mine && !once.has('lunch')){
          once.add('lunch');think(at,'joy',`Lunch with ${name}`,`I’m glad I ran into ${name} at lunch.`);
        }
      }
    }
    if(helped)think(at,mine?'pride':'gratitude',`A hand with the project`,mine?`My idea worked for ${name}!`:
      `I’m glad ${name} helped me with ${project[1]}.`);
  }
  function after(at){
    if(foundSeat){
      think(at,'relief',`Looking back at lunch`,'I spent all morning worrying about that one little question.');
      foundSeat=false;
    }
  }
  function phone(at,{joined}){
    if(joined && !state.joined){
      state.joined=true;
      think(at,'excitement',`My first look inside Tau`,state.mentions?'Okay, I joined Tau. Now I can see for myself.':'I’m in! Who else is on Tau?');
    }
  }
  return {thoughts,lesson,passing,endLunch,hear,after,phone};
}
