// Pretend calls. Nobody real is ever rung: every person here is made up. Lines are spoken by the browser if it has a voice, and always shown as text.
// Each step: s = what they say, o = your answers and where they lead. {phone} and {state} are filled in.
export const PEOPLE = [
  { id: 'boss', name: 'Big Kev, the boss', col: '#b5502b', pitch: .55, rate: 1.1, steps: {
    start: { s: 'WHAT. This is Kev. Why are you ringing me on a {phone}?', o: [['I may have dropped it', 'drop'], ['Can I have a pay rise?', 'rise']] },
    drop: { s: 'Dropped it? From how high? I can hear the glass crunching from here!', o: [['About six metres', 'six'], ['It was the wind', 'wind']] },
    six: { s: 'SIX METRES. My first car did not survive six metres. Get a Horizon case on the next one!', o: [['Yes boss', 'ok'], ['What happened to your car?', 'car']] },
    wind: { s: 'The wind. Right. Was the wind also holding a hammer?', o: [['Maybe', 'ok'], ['It was a big wind', 'ok']] },
    car: { s: 'We do not talk about the car. Back to work!', o: [] },
    rise: { s: 'A pay rise! Ha! Ha ha! Oh, you are serious. Let me laugh even louder.', o: [['Please, Kev', 'please'], ['I will smash another phone', 'smash']] },
    please: { s: 'Fine. Smash one more phone and I will pay you for the bits. Do not tell accounts.', o: [] },
    smash: { s: 'That is the spirit! Wait. No. Hang on. Whose phone?', o: [['Yours', 'mine'], ['Bye Kev', 'ok']] },
    mine: { s: 'MINE? I am looking for my phone right now! How am I even talking to you?', o: [] },
    ok: { s: 'Good. Now put that phone down. GENTLY.', o: [] } } },
  { id: 'fix', name: 'Sad Steve, phone repairs', col: '#3b6ea8', pitch: 1.25, rate: .88, steps: {
    start: { s: 'Hello, Steve\'s phone repairs. Please tell me it is only a small scratch.', o: [['It is {state}', 'bad'], ['It is in two pieces', 'two']] },
    bad: { s: 'Oh no. Oh, the poor thing. Is it breathing?', o: [['It is a phone', 'phone'], ['Barely', 'barely']] },
    two: { s: 'Two pieces! Which two? No, do not tell me. I need to sit down.', o: [['The screen and the rest', 'barely'], ['I lost count after two', 'barely']] },
    phone: { s: 'They all say that. They have feelings, you know. I named my last one Gary.', o: [['What happened to Gary?', 'gary'], ['Can you fix mine?', 'price']] },
    gary: { s: 'Gary met a cement truck. I still ring him sometimes. He never picks up.', o: [['Sorry about Gary', 'thanks'], ['I think I drove that truck', 'truck']] },
    truck: { s: 'YOU. It was you. I am going to cry now, and I am charging you for it.', o: [] },
    barely: { s: 'I am crying on the keyboard now. This is my third keyboard this week.', o: [['Can you fix it?', 'price'], ['Ring me when you feel better', 'thanks']] },
    price: { s: 'I can fix anything. Except a Brikko. Those never break, so I never learned how.', o: [['Deal', 'thanks'], ['I am buying a Brikko', 'nokia']] },
    nokia: { s: 'Then I will be out of a job. Happy now?', o: [] }, thanks: { s: 'Thank you. That means a lot. Please hold it with two hands from now on.', o: [] } } },
  { id: 'nan', name: 'Nan', col: '#a8479b', pitch: 1.5, rate: .82, steps: {
    start: { s: 'Hello? Who is this? Is this the man about the fridge?', o: [['It is me, Nan', 'me'], ['Yes, the fridge man', 'fridge']] },
    me: { s: 'Oh, lovely! Are you eating properly? What is that banging noise?', o: [['I am smashing a {phone}', 'smash'], ['Just work, Nan', 'work']] },
    smash: { s: 'That is nice, dear. Your grandad smashed a radio in 1974. He said it looked at him funny.', o: [['Did it?', 'radio'], ['Love you, Nan', 'love']] },
    radio: { s: 'Between you and me, it did a bit.', o: [['Love you, Nan', 'love']] },
    work: { s: 'You work too hard. I knitted you a phone case. It is one metre long.', o: [['Why so long?', 'long'], ['Thanks, Nan', 'love']] },
    long: { s: 'I got started and the telly was good.', o: [['Thanks, Nan', 'love']] },
    fridge: { s: 'It is making the noise again. It goes brrrrr. Then it stops. Then it knows I am listening.', o: [['That is normal', 'normal'], ['Get out of the house', 'run']] },
    normal: { s: 'That is exactly what the fridge told me to say.', o: [] }, run: { s: 'Not without my biscuits!', o: [] }, love: { s: 'Love you too. Now how do I turn this thing off? Hello? HELLO?', o: [] } } },
  { id: 'robot', name: 'PhoneCo help line', col: '#4b5566', pitch: .8, rate: 1.05, steps: {
    start: { s: 'Welcome to PhoneCo. Your call is very important to us. You are number nine million in the queue.', o: [['I want a human', 'human'], ['My phone is broken', 'broken']] },
    human: { s: 'I am a human. I also enjoy food and weather. Beep.', o: [['You said beep', 'beep'], ['What food?', 'food']] },
    beep: { s: 'I did not. Beep. Connecting you to my manager.', o: [['Finally', 'boss']] },
    food: { s: 'I enjoy electricity. I mean soup. Electric soup.', o: [['Get the manager', 'boss']] },
    boss: { s: 'Hello. I am the manager. I am a completely different robot. Person. Different person.', o: [['I give up', 'end'], ['Prove it', 'broken']] },
    broken: { s: 'Have you tried turning it off, and then hitting it with a hammer?', o: [['Yes, actually', 'yes'], ['That is bad advice', 'end']] },
    yes: { s: 'Then you have done everything we would do. That will be four hundred dollars.', o: [] }, end: { s: 'Thank you for calling. Please rate this call between five stars and five stars.', o: [] } } },
  { id: 'ghost', name: 'Your last phone', col: '#58708a', pitch: .3, rate: .75, steps: {
    start: { s: 'Ooooooh. It is me. The last phone you smashed. I am calling from the drawer of old chargers.', o: [['Sorry about that', 'sorry'], ['You deserved it', 'rude']] },
    sorry: { s: 'You dropped me off a tower. Then you waved.', o: [['It was a friendly wave', 'wave'], ['What is it like in there?', 'drawer']] },
    wave: { s: 'I was at four percent battery. I had so much left to charge.', o: [['Goodbye, old phone', 'bye']] },
    rude: { s: 'I know your search history.', o: [['I am SO sorry', 'good'], ['You are bluffing', 'bluff']] },
    good: { s: 'That is better. Be nice to the new one. It is scared of you.', o: [] }, bluff: { s: 'How do I spell banana. Nine times. In one day.', o: [] },
    drawer: { s: 'Dark. Tangled. There is a remote in here and nobody knows what it is for.', o: [['Goodbye, old phone', 'bye']] }, bye: { s: 'I will be seeing you. In the cloooooud.', o: [] } } },
  { id: 'pizza', name: 'Luigi\'s Pizza', col: '#b3322a', pitch: 1.05, rate: 1.2, steps: {
    start: { s: 'Luigi\'s Pizza! Hot, fast, mostly round! What do you want?', o: [['One large pizza', 'large'], ['Can you deliver to a building site?', 'site']] },
    large: { s: 'Topping?', o: [['Pineapple', 'pine'], ['Phone screen', 'glass']] },
    pine: { s: 'I am hanging up. No. I am a professional. I will do it. But I will not look at it.', o: [['Thank you', 'done']] },
    glass: { s: 'Extra crunchy! We did that once. The dentist sent us flowers.', o: [['Just cheese then', 'done']] },
    site: { s: 'The one with the explosions? My driver went there yesterday. He came back with no eyebrows.', o: [['Is he okay?', 'brow'], ['Worth it', 'large']] },
    brow: { s: 'He looks surprised all the time now. Customers love it. Big tips.', o: [['One pizza please', 'done']] }, done: { s: 'Ready in twenty minutes. If nothing blows up. So maybe one hour.', o: [] } } },
  { id: 'nokia', name: 'Brikko 3310', col: '#27355c', pitch: .1, rate: .8, steps: {
    start: { s: 'I am Brikko. I have waited since the year two thousand.', o: [['Can I smash you?', 'try'], ['What do you want?', 'want']] },
    try: { s: 'You may try. A truck tried. The truck is in hospital.', o: [['I have a rocket launcher', 'rocket'], ['I have a hammer', 'hammer']] },
    hammer: { s: 'How sweet. I use hammers as toothpicks.', o: [['What about a meteor?', 'meteor']] }, rocket: { s: 'I once stopped a rocket. By looking at it.', o: [['What about a meteor?', 'meteor']] },
    meteor: { s: 'Ah. My cousin is coming to visit.', o: [] }, want: { s: 'I want somebody to beat my score in Snake. You will need about twenty five thousand dollars.', o: [['I will save up', 'save'], ['That is a lot', 'save']] }, save: { s: 'Good. My battery is still full. From last year.', o: [] } } },
];
export function createCalls({ say = () => {}, hush = () => {}, ring = () => {}, info = () => ({}), change = () => {} }) {
  const c = { who: null, t: 0, on: false, text: '', opts: [], over: 0, secs: 0 }; let step = null;
  const fill = s => { const i = info(); return s.replace('{phone}', i.phone || 'phone').replace('{state}', i.state || 'cracked'); };
  const play = k => { step = c.who.steps[k]; c.text = fill(step.s); c.opts = step.o.map(o => [fill(o[0]), o[1]]); c.over = step.o.length ? 0 : 2 + c.text.length * .06; say(c.text, c.who); change(); };
  c.call = who => { hush(); Object.assign(c, { who, t: 0, secs: 0, on: false, text: '', opts: [], over: 0 }); ring(true); change(); };
  c.pick = i => { if (c.opts[i]) play(c.opts[i][1]); };
  c.end = () => { if (!c.who) return; ring(false); hush(); c.who = null; c.text = ''; c.opts = []; change(); };
  c.tick = dt => { if (!c.who) return; c.t += dt; if (!c.on) { if (c.t > 2.6) { c.on = true; ring(false); play('start'); } return; } const a = c.secs | 0; c.secs += dt; if ((c.secs | 0) !== a) change(); if (c.over > 0 && (c.over -= dt) <= 0) c.end(); };
  return c;
}
