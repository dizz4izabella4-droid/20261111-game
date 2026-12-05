// Run: node --test verify.cjs (Node.js 18+). No packages required.
const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('./data.js');
const { DrillEngine } = require('./engine.js');

function fixture(mode = 'mixed', seed = 7) {
  let time = 1000;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const engine = new DrillEngine(data, () => time, random);
  engine.start(mode);
  return { engine, set: t => {time=t;}, advance: ms => {time+=ms;} };
}
function answer(engine, ids = engine.question.answer) {
  for (const id of ids) engine.choose(id);
  if(engine.question.type === 'conflict') engine.commit();
}

test('18 questions, six per type; answer IDs and explanations are complete', () => {
  assert.equal(data.questions.length,18);
  assert.equal(new Set(data.questions.map(q=>q.id)).size,18);
  for(const t of data.types) assert.equal(data.questions.filter(q=>q.type===t).length,6);
  const expected = {F01:'B',F02:'C',F03:'A',F04:'B',F05:'C',F06:'A',O01:'B',O02:'A',O03:'C',O04:'D',O05:'B',O06:'A',C01:'AB',C02:'BC',C03:'AC',C04:'AC',C05:'BC',C06:'AB'};
  for(const q of data.questions) {
    assert.equal(q.answer.join(''),expected[q.id]);
    assert.ok(q.explanation.length>5);
    assert.equal(q.choices.length,q.type==='order'?4:3);
    assert.equal(new Set(q.choices.map(c=>c.id)).size,q.choices.length);
    for(const id of q.answer) assert.ok(q.choices.some(c=>c.id===id));
  }
});

test('filter conditions independently yield exactly one matching shape', () => {
  const rules = {
    F01:c=>c.color==='red' && c.shape!=='circle', F02:c=>c.shape==='triangle' && c.color!=='yellow',
    F03:c=>c.color==='blue' && c.outline, F04:c=>c.color!=='green' && c.shape==='square',
    F05:c=>c.shape==='circle' && c.size==='large', F06:c=>['red','blue'].includes(c.color) && c.shape!=='triangle'
  };
  for(const q of data.questions.filter(q=>q.type==='filter')) assert.deepEqual(q.choices.filter(rules[q.id]).map(c=>c.id),q.answer,q.id);
});

test('order constraints independently yield exactly one valid candidate', () => {
  const rules = {
    O01:p=>p('青')<p('赤') && p('黄')>p('青') && p('赤')<p('黄'),
    O02:p=>p('い')===0 && p('ろ')>p('は'),
    O03:p=>p('緑')===3 && p('白')<p('黒') && p('赤')===p('白')+1,
    O04:p=>p('△')<p('○') && p('□')===p('○')+1,
    O05:p=>p('☆')===2 && p('△')===p('□')-1,
    O06:p=>p('○')===0 && p('☆')===p('□')+1 && p('△')<p('□')
  };
  for(const q of data.questions.filter(q=>q.type==='order')) {
    const matches = q.choices.filter(c=>{const sequence=c.text.replace(/[\s→]/g,'').split('');return rules[q.id](x=>sequence.indexOf(x));});
    assert.deepEqual(matches.map(c=>c.id),q.answer,q.id);
  }
});

test('each contradiction pair is unique under independent possible-world models', () => {
  // Variables: key/empty/wood, light/power, books/clock, inside/white,
  // lamp/boxOpen, redCardCount/blueCardCount/square. These are logical
  // models of the authored records, not application scoring code.
  const models = {
    C01:{worlds:[], predicates:[w=>w.key,w=>w.empty,w=>w.wood]},
    C02:{worlds:[], predicates:[w=>w.light,w=>w.power,w=>!w.power]},
    C03:{worlds:[], predicates:[w=>w.books===3,w=>w.clock,w=>w.books===0]},
    C04:{worlds:[], predicates:[w=>!w.inside,w=>w.white,w=>w.inside]},
    C05:{worlds:[], predicates:[w=>w.lamp,w=>w.open,w=>!w.open]},
    C06:{worlds:[], predicates:[w=>w.red===4,w=>w.blue>=1,w=>w.square]}
  };
  for(const a of [false,true]) for(const b of [false,true]) for(const c of [false,true]) {
    if(!(a&&b))models.C01.worlds.push({key:a,empty:b,wood:c});
    models.C02.worlds.push({light:a,power:b});
    for(const books of [0,1,2,3,4])models.C03.worlds.push({books,clock:a});
    models.C04.worlds.push({inside:a,white:b});models.C05.worlds.push({lamp:a,open:b});
    for(let red=0;red<=4;red++)for(let blue=0;blue<=4-red;blue++)models.C06.worlds.push({red,blue,square:a});
  }
  for(const q of data.questions.filter(q=>q.type==='conflict')) {
    const model=models[q.id];const pairs=[];
    for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)if(!model.worlds.some(w=>model.predicates[i](w)&&model.predicates[j](w)))pairs.push(['ABC'[i],'ABC'[j]]);
    assert.deepEqual(pairs,[q.answer],q.id);
  }
});

test('mixed blocks, both order subtypes, unique questions across 200 seeds', () => {
  for(let seed=1;seed<=200;seed++) {
    const {engine:e}=fixture('mixed',seed);
    assert.equal(e.deck.length,9);assert.equal(new Set(e.deck.map(q=>q.id)).size,9);
    assert.deepEqual(e.deck.map(q=>q.type),['filter','filter','filter','order','order','order','conflict','conflict','conflict']);
    assert.equal(new Set(e.deck.slice(3,6).map(q=>q.subtype)).size,2);
  }
});

test('each single mode completes six unique questions; shuffled IDs score correctly', () => {
  for(const mode of data.types) {
    const {engine:e,advance}=fixture(mode);
    for(let i=0;i<6;i++){assert.equal(e.state,'active');answer(e,[...e.question.answer].reverse());advance(620);e.advance();}
    assert.equal(e.state,'results');assert.equal(e.reason,'complete');assert.equal(e.score,6);assert.equal(e.stats().accuracy,100);
    assert.equal(new Set(e.answers.map(a=>a.question.id)).size,6);
  }
});

test('contradiction: one card cannot commit, deselection, third card, reversed pair', () => {
  const {engine:e}=fixture('conflict'); const pair=[...e.question.answer].reverse();
  e.choose(pair[0]);assert.equal(e.commit(),false);assert.equal(e.answers.length,0);
  e.choose(pair[0]);assert.deepEqual(e.selected,[]);
  e.choose(pair[0]);e.choose(pair[1]);e.choose(e.question.choices.find(c=>!pair.includes(c.id)).id);
  assert.deepEqual(e.selected,pair);assert.equal(e.commit(),true);assert.equal(e.score,1);
});

test('duplicate submits and feedback inputs score only once', () => {
  const {engine:e,advance}=fixture('filter'); const id=e.question.answer[0];
  assert.equal(e.choose(id),true);
  for(let i=0;i<100;i++){assert.equal(e.choose(id),false);assert.equal(e.commit([id]),false);}
  assert.equal(e.answers.length,1);assert.equal(e.score,1);
  advance(619);assert.equal(e.advance(),false);advance(1);assert.equal(e.advance(),true);assert.equal(e.state,'active');
});

test('scores may be negative and statistics use only confirmed answers', () => {
  const {engine:e,advance}=fixture('filter');
  e.choose(e.question.choices.find(c=>!e.question.answer.includes(c.id)).id);advance(620);e.advance();
  answer(e);advance(620);e.advance();e.finish();
  assert.deepEqual([e.score,e.stats().correct,e.stats().wrong,e.stats().accuracy],[0,1,1,50]);
  const {engine:negative}=fixture('order');negative.choose(negative.question.choices.find(c=>!negative.question.answer.includes(c.id)).id);
  assert.equal(negative.score,-1);
});

test('deadline: before accepted, exact and after rejected, feedback still counted', () => {
  for(const [offset,accepted] of [[-1,true],[0,false],[1,false]]) {
    const {engine:e,set}=fixture('filter');set(e.deadline+offset);
    assert.equal(e.choose(e.question.answer[0]),accepted);assert.equal(e.answers.length,accepted?1:0);
    set(e.deadline+1);e.tick();assert.equal(e.state,'results');assert.equal(e.reason,'timeout');
  }
});

test('pending contradiction is excluded at timeout and retry resets all session state', () => {
  const {engine:e,set}=fixture('conflict');e.choose(e.question.answer[0]);set(e.deadline);e.commit();
  assert.equal(e.state,'results');assert.equal(e.answers.length,0);assert.equal(e.stats().accuracy,null);
  e.start('conflict');assert.equal(e.remaining,30000);assert.equal(e.score,0);assert.equal(e.index,0);assert.deepEqual(e.answers,[]);assert.deepEqual(e.selected,[]);
  assert.equal(e.advance(),false);assert.equal(e.state,'active');
});

test('mixed type updates occur only at fourth and seventh question', () => {
  const {engine:e,advance}=fixture();const changed=[];
  for(let i=0;i<9;i++){answer(e);advance(620);e.advance();if(e.state==='active' && e.changedType)changed.push(e.index+1);}
  assert.deepEqual(changed,[4,7]);assert.equal(e.score,9);
});
