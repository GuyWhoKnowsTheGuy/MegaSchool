// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {labSchool} from './server.mjs';
import {cohort,simulate,playtest,viewDay} from './autoday.mjs';
const school=labSchool();

test('a lunch worry interrupts a lesson, slows the actual walk and subsides on a welcoming reply',()=>{
  const people=cohort(school),control=simulate(structuredClone(people),school,1,null,{inner:false});
  const day=simulate(people,school,1),me=viewDay(day,0);
  assert(me.thoughts?.length,'Channel 01 has its own inner voice');
  assert.equal(me.thoughts[0].title,'Who am I sitting with?');
  assert(me.thoughts.every(t=>t.title && t.title!==t.feeling && t.title.length<=48));
  const lunch=me.plan.find(s=>s.type==='lunch'),pass=me.plan.find(s=>s.end===lunch.start);
  const math=me.plan.find(s=>s.name==='Mathematics');
  assert(me.thoughts.some(t=>t.at>=math.start&&t.at<math.end&&/lunch/i.test(t.text)));
  const pause=me.thoughts.find(t=>t.at===pass.start);
  assert(pause);
  const firstMove=d=>d.tracks[0].find(t=>t.at>=pass.start).at;
  assert(firstMove(day)>=pause.end && firstMove(control)<pause.end);
  const welcome=me.encounters.find(e=>e.at>=lunch.start&&e.accepted);
  assert(me.thoughts.some(t=>t.at===welcome.lines[1].at&&t.feeling==='relief'));
  assert(me.thoughts.some(t=>t.at===welcome.end && t.feeling==='relief'),'reflection after the conversation');
  assert.deepEqual(day.encounters,control.encounters);
  assert(!Object.hasOwn(viewDay(day,1),'thoughts'));
});

test('the same private week remembers a brush-off, but only Tau experience shapes a Tau opinion',()=>{
  const {days,tauDays}=playtest(school);
  for(const w of [days,tauDays]){
    for(const [me,...others] of w){
      for(const t of me.thoughts)assert(t.title!==t.text && !t.title.endsWith('…') && t.title.length<=48,t.title);
      for(const other of others)assert(!('thoughts' in other));
      assert(me.thoughts.every((t,i)=>t.at>=0 && t.end<=me.seconds && t.end>t.at && (!i || t.at>=me.thoughts[i-1].end)));
      assert(me.thoughts.some(t=>me.cuts.some(c=>t.at>=c.start&&t.at<c.end)));
      assert(me.thoughts.some(t=>!me.cuts.some(c=>t.at>=c.start&&t.at<c.end)));
    }
    const monday=w[0][0],tuesday=w[1][0];
    const no=monday.encounters.findLast(e=>!e.accepted&&e.pair[0]===0);
    assert(tuesday.thoughts.some(t=>t.text.includes(monday.roster[no.pair[1]].name)&&t.at<1800));
    const feelings=new Set(w.flatMap(([me])=>me.thoughts.map(t=>t.feeling)));
    for(const f of ['relief','anxiety','joy','embarrassment','disappointment'])assert(feelings.has(f),f);
  }
  const tuesday=days[1][0],lunch=tuesday.plan.find(s=>s.type==='lunch');
  assert(tuesday.thoughts.some(t=>t.at===lunch.end && t.feeling==='relief'));
  assert(!tuesday.encounters.some(e=>e.at<lunch.end&&e.pair.includes(days[0][0].encounters.findLast(e=>!e.accepted&&e.pair[0]===0).pair[1])));
  assert(days.slice(2).some(([me])=>!me.thoughts.some(t=>t.at===14700)),'coping changes the next walk');
  assert(!tauDays[1][0].thoughts.some(t=>t.text.includes('Tau table')),'an overheard RSVP was for yesterday');
  assert(!days.some(([me])=>me.thoughts.some(t=>/Tau/.test(t.text))));
  const opinions=tauDays.flatMap(([me])=>me.thoughts.filter(t=>/Tau/.test(t.text)));
  assert(opinions.length>=3 && new Set(opinions.map(t=>t.feeling)).size>=2);
  assert.equal(opinions[0].at,tauDays[0][0].encounters.find(e=>e.lines[0].text.includes('Tau')).at);
  const delegated=playtest(school,undefined,{tauAuto:true});
  assert.deepEqual(days,delegated.days);
  assert(delegated.tauDays.some(([d])=>d.thoughts.some(t=>/sure about it/.test(t.text)&&
    d.encounters.some(e=>e.lines.some(l=>l.at===t.at && l.id===0 && l.text.includes('joined'))))),
    'a spoken fact and an unspoken reservation coexist');
  const checkIn=delegated.tauDays.find(([me])=>me.tau.daysAttended);
  assert(checkIn[0].thoughts.some(t=>t.feeling==='joy'&&/Tau/.test(t.text)));
});

test('Soul changes the response without exposing answers or granting movement or speech',()=>{
  const dayFor=soul=>simulate(cohort(school,{name:'Copy',look:1,answers:{a:'bold',b:'lead'},soul}),school,1);
  const quiet=dayFor({social:'Solo',values:'PRIVATE INPUT'});
  assert(!quiet.encounters.some(e=>e.pair.includes(0)));
  assert(quiet.thoughts.length && !JSON.stringify(quiet.thoughts).includes('PRIVATE INPUT'));
  const confident=dayFor({walk:true,chat:true,goal:'Connect'});
  assert(!confident.thoughts.some(t=>t.at===14700));
});
