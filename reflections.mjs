// AGPL-3.0-only • Fictional choices, not a psychological test.
// Answers persist by stable question ID and motive, not by display position.
const styles = {
  welcome: [
    'looks for the person who hasn’t quite found a place yet. A small invitation can make a room feel less closed off.',
    'an invitation can land like a spotlight when someone really wants a quiet moment',
    'makes the first move socially, even when nobody has asked for an introduction',
    'talk', 'new'],
  loyal: [
    'remembers who was there before the crowd showed up. Friends may count on that most when a better offer comes along.',
    'standing by a friend can look like taking sides before hearing the whole story',
    'gives an old promise a lot of weight when something new comes up',
    'help', 'known'],
  curious: [
    'often notices the one detail that doesn’t fit. A question from @ can change what the whole group thinks the problem is.',
    'one more question can feel like a delay to someone who is ready to act',
    'would rather follow a loose thread than settle for the first explanation',
    'visit', 'new'],
  care: [
    'notices when someone needs a little help but might not want an audience. A classmate may remember the small favor long after the big event.',
    'jumping in to help can leave somebody less room to try on their own',
    'pays attention to what would make the next few minutes easier for one person',
    'help', ''],
  drive: [
    'likes the feeling of getting a hard thing right. Other people may see the finished work without noticing how many tries went into it.',
    'holding out for a better result can make it hard to enjoy a good one',
    'finds a way to practice when something matters, even without an audience',
    'visit', 'known'],
  lead: [
    'can turn a room full of opinions into a first step. When everyone is waiting, classmates may look to @ to get things moving.',
    'a plan can sound final to quieter classmates even when it was meant as a suggestion',
    'starts organizing as soon as a group gets stuck',
    'talk', ''],
  peace: [
    'pays attention to the temperature of a room. People who disagree may both feel safe telling @ their side of the story.',
    'giving an argument time to cool can look like silence to someone who wanted backup',
    'looks for a way people can disagree and still sit together tomorrow',
    'talk', 'known'],
  bold: [
    'is willing to go first without knowing how the room will react. That can give someone else the nerve to speak up too.',
    'a quick leap can leave a more cautious friend feeling left behind',
    'sometimes learns more from taking a chance than from waiting for a sure thing',
    'visit', 'new'],
};

const questions = [
  ['lunch', 'A new student is eating alone. Friends across the cafeteria are waving @ over.', {
    care:'Sit with the new student for a while.', welcome:'Invite the new student to join the table.', loyal:'Join the friends who saved a seat.', curious:'Ask the friends what they know about the new student.'}],
  ['audition', 'The lead in the school play is out sick. @ knows half the lines. Curtain in ten minutes.', {
    bold:'Go on and make up the missing lines.', lead:'Divide the part among several actors.', drive:'Spend every last minute learning the lines.', peace:'Ask the understudy what would feel comfortable.'}],
  ['credit', 'A teacher praises @ for an idea that started with a shy friend.', {
    loyal:'Give the friend credit right away.', care:'Check privately before naming the friend.', lead:'Explain how the team built the idea together.', welcome:'Invite the friend to explain the best part.'}],
  ['bell', 'The last bell rings twice. Nobody knows why. @ has a bus to catch.', {
    curious:'Stop at the office to find out.', drive:'Head straight to the bus and finish a puzzle.', peace:'Wait with the group until things settle.', bold:'Try the unfamiliar shortcut to the bus stop.'}],
  ['partner', 'A partner wants to scrap a science project that @ spent all week building.', {
    drive:'Give the original design one more trial.', curious:'Find out what changed the partner’s mind.', lead:'Set a deadline for choosing between designs.', loyal:'Stick with the partner even if the design changes.'}],
  ['dance', 'At the dance, @ spots two friends who haven’t spoken since a fight.', {
    peace:'Talk to each one separately first.', bold:'Ask them both to dance at once.', welcome:'Start a group dance anyone can join.', care:'Keep the one sitting alone company.'}],
  ['keys', 'The music teacher lets @ use the practice room for ten minutes.', {
    drive:'Work on the hardest bar of a familiar song.', welcome:'Ask someone in the hall to play a duet.', curious:'Try the instrument with the strange keys.', bold:'Record a brand-new song in one take.'}],
  ['rain', 'Rain cancels field day. Everyone is talking over everyone else in @’s homeroom.', {
    lead:'Put three indoor games up for a vote.', loyal:'Help a friend salvage the relay they planned.', care:'Get dry towels for the soaked runners.', peace:'Find a game both sides of the room like.'}],
  ['seat', 'The bus is filling up. @ promised a friend the last window seat, but a younger kid looks carsick.', {
    care:'Offer the window seat to the younger kid.', loyal:'Keep the seat and offer the aisle instead.', peace:'Ask the friend about switching before deciding.', bold:'Ask the whole bus who can trade seats.'}],
  ['paper', 'The school paper offers @ one story for the front page.', {
    curious:'Investigate the locked door under the stairs.', welcome:'Interview students who just transferred in.', drive:'Write the sports feature and aim for a prize.', lead:'Get every homeroom to contribute a headline.'}],
  ['vote', 'A tie leaves @’s club without a president. Practice starts in five minutes.', {
    lead:'Make a rotation schedule for the two candidates.', bold:'Volunteer to run practice today.', peace:'Give the candidates a minute alone to work it out.', curious:'Ask what each candidate would actually change.'}],
  ['race', 'A friend slows down near the end of a race. @ is close to a personal best.', {
    loyal:'Finish side by side as planned.', drive:'Go for the time and meet up at the finish.', care:'Slow down and check for an injury.', welcome:'Get the crowd cheering for the last runners.'}],
  ['mural', 'There’s one blank corner on the mural. Everyone asks @ what belongs there.', {
    welcome:'Leave space for new students’ signatures.', bold:'Paint something nobody will expect.', lead:'Sketch a layout for the class to fill in.', loyal:'Bring back a friend’s discarded design.'}],
  ['rumor', 'Two classmates tell @ opposite stories about a missing trophy.', {
    curious:'Ask who last saw the trophy.', peace:'Wait until both can tell the story together.', drive:'Retrace the whole route before lunch ends.', care:'Check in on the student getting blamed.'}],
  ['solo', 'A friend and @ both want the only solo in the concert.', {
    bold:'Audition first and set the bar.', loyal:'Practice together and cheer for each other.', drive:'Spend lunch polishing a difficult ending.', peace:'Suggest a duet instead.'}],
  ['market', 'At the school fair, @ has a stack of unsold raffle tickets.', {
    care:'Take a tired volunteer’s turn at the booth.', lead:'Split up the remaining tickets by hallway.', curious:'Ask passersby what would make them stop.', welcome:'Walk around introducing people to the booth.'}],
  ['text', 'A joke in the group chat lands badly. @ knows the sender well.', {
    loyal:'Explain what the friend meant.', peace:'Move the conversation out of the group chat.', bold:'Say exactly why the joke didn’t work.', care:'Message the person who went quiet.'}],
  ['robot', 'The robot turns left instead of right. @ has one free period before the exhibition.', {
    drive:'Repeat the course until the turns are reliable.', curious:'Take the steering apart to see why.', welcome:'Invite the neighboring team over for a look.', lead:'Assign someone to each possible cause.'}],
  ['trip', 'A museum trip gives @ twenty minutes away from the guided tour.', {
    curious:'Follow a trail of unfamiliar symbols.', loyal:'See the exhibit a friend has been talking about.', bold:'Volunteer for the live demonstration.', lead:'Plan a route that fits three exhibits.'}],
  ['yearbook', 'The yearbook needs one more photo from @’s class by Friday.', {
    peace:'Find a picture everyone is happy with.', welcome:'Round up the students missing from the group shot.', care:'Retake a picture for someone who hates theirs.', drive:'Wait for just the right light and reshoot.'}],
  ['lunchline', 'A friend waves @ into a long lunch line. Students behind the friend start grumbling.', {
    peace:'Suggest meeting at the table instead.', bold:'Ask the people in line directly if they mind.', loyal:'Stand with the friend but wait to order.', welcome:'Join the end and strike up a conversation.'}],
  ['garden', 'The class garden is wilting. @ can stay after school today.', {
    lead:'Set up a watering roster.', care:'Bring water to the student doing all the digging.', drive:'Finish weeding the toughest patch.', curious:'Compare the soil in healthy and wilted beds.'}],
  ['prize', 'A team wins a free afternoon. @ gets to choose what the group does.', {
    welcome:'Invite the other team to join in.', lead:'Collect suggestions and run a quick vote.', peace:'Pick something nobody objected to last time.', drive:'Use the time to prepare for the finals.'}],
  ['locker', 'A strange note falls out of @’s locker: “Meet me by the flagpole at lunch.”', {
    bold:'Go at lunch and see who turns up.', curious:'Compare the handwriting with notes from class.', care:'Check whether someone nearby lost a note.', loyal:'Show it to a trusted friend first.'}],
  ['debate', 'During a debate, @ realizes the other side has made a good point.', {
    curious:'Ask them to explain how they got there.', loyal:'Pass a note to a teammate before responding.', peace:'Start with what both sides agree on.', lead:'Propose a revised motion for everyone to consider.'}],
  ['bake', 'The bake sale opens soon and @’s cake has split down the middle.', {
    drive:'Rebuild it layer by layer.', care:'Turn the pieces into samples for waiting kids.', welcome:'Invite nearby students to help decorate it.', bold:'Enter it as a volcano cake.'}],
  ['tutor', 'A younger student asks @ for help with a math problem just before practice.', {
    care:'Stay and walk through the first step.', drive:'Demonstrate the fastest method.', loyal:'Keep the practice commitment and offer help afterward.', lead:'Set up a regular study pair.'}],
  ['radio', 'A caller on the school radio show asks @ a question nobody expected.', {
    bold:'Give an honest answer live.', peace:'Rephrase the question so nobody feels singled out.', curious:'Ask the caller what led to the question.', welcome:'Open the phone lines for more voices.'}],
  ['bench', 'A teammate is benched just before the final. The coach asks @ to take the spot.', {
    loyal:'Talk to the teammate before accepting.', drive:'Start warming up immediately.', bold:'Ask the coach to explain the change in front of the team.', care:'Find out what the teammate needs right now.'}],
  ['lastday', 'On the last day of school, @ has a few minutes left in an empty classroom.', {
    lead:'Leave a plan for next year’s class project.', welcome:'Write a welcome note on the board.', curious:'Look through the oldest class scrapbook.', peace:'Leave a note to settle an unfinished argument.'}],
];

// Share only aggregate preferences with the planner. The server still filters
// actions by permission first; these small weights cannot replace a goal.
export function sampleAnswers(pick){
  return Object.fromEntries(questions.map(([id,,options])=>[id,pick(Object.keys(options))]));
}
export function studentAnswers(name,answers){
  return questions.map(([id,scene,options])=>({
    prompt:scene.replaceAll('@',name),answer:options[answers[id]]??null
  }));
}
export function tendencies(answers = {}) {
  const weights = {talk:0, visit:0, help:0, known:0, new:0};
  const votes = Object.values(answers);
  for (const style of votes) {
    const [, , , action, company] = styles[style];
    weights[action] += 3 / votes.length;
    if (company) weights[company] += 1.5 / votes.length;
  }
  return weights;
}

function describe(name, answers) {
  const totals = new Map();
  for (const [id, style] of Object.entries(answers)) {
    if (!totals.has(style)) totals.set(style, []);
    totals.get(style).push(id);
  }
  const [[first, examples], [second, others]] = [...totals].sort((a,b) => b[1].length - a[1].length);
  const example = (ids, style) => {
    const [, scene, options] = questions.find(([id]) => id === ids.at(-1));
    return `${scene.replaceAll('@',name)} You chose: “${options[style]}”`;
  };
  return [
    `${name} ${styles[first][0].replaceAll('@',name)}`,
    example(examples,first),
    `There’s another side to that. ${name} ${styles[second][2]}.`,
    example(others,second),
    `One possible blind spot: ${styles[first][1]}.`,
  ];
}

export function reflection(player, now) {
  const answers = player.answers ?? {};
  const current = questions.find(([id]) => !Object.hasOwn(answers,id));
  if (!current) return {summary: describe(player.name,answers)};
  const [id, scene, options] = current;
  return {
    id, prompt:scene.replaceAll('@', player.name), options:Object.values(options),
    answered:Object.keys(answers).length, total:questions.length,
    firstPrompt:player.nextPrompt == null, due:now >= (player.nextPrompt ?? 0),
  };
}

export function respond(player, action, now, check) {
  const current = reflection(player, now);
  check(current.id && action.id === current.id, 'That question changed. Reopen Soul for the current question.');
  if (action.op === 'answer') {
    const options = questions.find(([id]) => id === current.id)[2];
    check(Number.isInteger(action.choice) && action.choice >= 0 && action.choice < current.options.length, 'Choose one of the listed responses.');
    player.answers ??= {};
    player.answers[current.id] = Object.keys(options)[action.choice];
  }
  player.nextPrompt = now + 24 * 60 * 60 * 1000;
}

// Only the account owner receives this comparison, and only after both portraits.
export function compareSouls(name,aspiration,past){
  if(!questions.every(([id])=>aspiration?.[id] && past?.[id]))return;
  return questions.map(([id,scene,options])=>({
    prompt:scene.replaceAll('@',name), past:options[past[id]], aspiration:options[aspiration[id]]
  }));
}
