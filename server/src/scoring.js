import { randomUUID } from 'node:crypto';
const players = [
  [
    'A. Kapoor',
    'R. Menon',
    'V. Desai',
    'S. Reddy',
    'M. Singh',
    'N. Joshi',
    'I. Patel',
    'D. Verma',
    'K. Roy',
    'P. Rao',
    'A. Khan'
  ],
  [
    'J. Dawson',
    'L. Harris',
    'O. Wright',
    'M. Cooper',
    'T. Reed',
    'H. Walsh',
    'S. Clarke',
    'D. Finch',
    'R. Moore',
    'B. Hughes',
    'C. Turner'
  ]
];
export const rate = (runs, balls, multiplier = 6)=>balls ? +(runs * multiplier / balls).toFixed(2) : 0;
function innings(index) {
  return {
    runs: 0,
    wickets: 0,
    legal: 0,
    extras: 0,
    striker: 0,
    partner: 1,
    partnership: 0,
    pairBalls: 0,
    freeHit: false,
    fall: [],
    overs: [],
    recent: [],
    batting: players[index].map((name)=>({
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: ''
      })),
    bowling: players[1 - index].slice(6).reverse().map((name)=>({
        name,
        runs: 0,
        balls: 0,
        wickets: 0
      }))
  };
}

export function fresh(latestSequence = 0) {
  return {
    publicMatchId: 'demo',
    matchCycleId: randomUUID(),
    teams: [
      'India',
      'Australia'
    ],
    players,
    venue: 'Wankhede Stadium, Mumbai',
    toss: 'India won the toss and chose to bat',
    currentInnings: 1,
    currentScore: 0,
    legalDeliveries: 0,
    wickets: 0,
    target: null,
    matchStatus: 'live',
    latestSequence,
    simulatorState: {
      cards: [
        innings(0)
      ]
    }
  };
}
export const current = (m)=>m.simulatorState.cards.at(-1);
export const overs = (n)=>Math.floor(n / 6) + '.' + n % 6;
const outcomes = [
  ...Array(28).fill('0'),
  ...Array(36).fill('1'),
  ...Array(10).fill('2'),
  '3',
  ...Array(12).fill('4'),
  ...Array(6).fill('6'),
  'W',
  'W',
  'W',
  'W',
  'Wd',
  'Wd',
  'Wd',
  'Nb'
];

export function play(m, kind = outcomes[Math.floor(Math.random() * outcomes.length)]) {
  if (m.matchStatus === 'complete') Object.assign(m, fresh(m.latestSequence));
  if (m.matchStatus === 'break') {
    m.currentInnings = 2;
    m.matchStatus = 'live';
    m.simulatorState.cards.push(innings(1));
  }
  const c = current(m), over = Math.floor(c.legal / 6) + 1, ballNumber = c.legal % 6 + 1;
  const bat = c.batting[c.striker], bowl = c.bowling[(over - 1) % 5];
  if (c.freeHit && kind === 'W') kind = '0';
  const isWicket = kind === 'W', extras = Number([
    'Wd',
    'Nb'
  ].includes(kind)), batsmanRuns = Number(kind) || 0;
  const totalRuns = extras + batsmanRuns, isLegalDelivery = !extras;
  const o = c.overs[over - 1] ??= {
    number: over,
    runs: 0,
    balls: [],
    complete: false
  };
  o.runs += totalRuns;
  o.balls.push(kind);
  c.recent = [
    ...c.recent,
    kind
  ].slice(-6);
  c.runs += totalRuns;
  c.extras += extras;
  c.partnership += totalRuns;
  bowl.runs += totalRuns;
  bat.runs += batsmanRuns;
  if (kind === '4') bat.fours++;
  if (kind === '6') bat.sixes++;
  if (kind === 'Nb') c.freeHit = true;
  if (isLegalDelivery) {
    c.freeHit = false;
    c.legal++;
    c.pairBalls++;
    bat.balls++;
    bowl.balls++;
    if (ballNumber === 6) o.complete = true;
  }
  function swap() {
    [c.striker, c.partner] = [
      c.partner,
      c.striker
    ];
  }
  if (isWicket) {
    c.wickets++;
    bowl.wickets++;
    bat.out = 'b ' + bowl.name;
    c.fall.push(c.runs + '–' + c.wickets + ' (' + bat.name + ', ' + overs(c.legal) + ')');
    if (c.wickets < 10) c.striker = c.wickets + 1;
    c.partnership = 0;
    c.pairBalls = 0;
  }
  if (batsmanRuns % 2) swap();
  if (o.complete) swap();
  const endsInnings = c.legal === 120 || c.wickets === 10 || Boolean(m.target && c.runs >= m.target);
  if (endsInnings) {
    if (m.currentInnings === 1) {
      m.target = c.runs + 1;
      m.matchStatus = 'break';
    } else {
      m.matchStatus = 'complete';
      m.simulatorState.result = c.runs >= m.target ? 'Australia won by ' + (10 - c.wickets) + ' wicket(s)' : c.runs === m.target - 1 ? 'Match tied' : 'India won by ' + (m.target - 1 - c.runs) + ' run(s)';
    }
  }
  Object.assign(m, {
    currentScore: c.runs,
    wickets: c.wickets,
    legalDeliveries: c.legal
  });
  return {
    matchId: 'demo',
    matchCycleId: m.matchCycleId,
    seq: ++m.latestSequence,
    innings: m.currentInnings,
    over,
    ballNumber,
    batsman: bat.name,
    bowler: bowl.name,
    batsmanRuns,
    extras,
    totalRuns,
    deliveryType: kind,
    isLegalDelivery,
    isWicket,
    scoreSnapshot: {
      runs: c.runs,
      wickets: c.wickets,
      legal: c.legal,
      rate: rate(c.runs, c.legal),
      status: m.matchStatus,
      target: m.target,
      overComplete: o.complete,
      overRuns: o.runs
    },
    endsInnings,
    timestamp: new Date(),
    commentaryStatus: 'pending'
  };
}
