import { current, rate, overs } from './scoring.js';
export const unavailable = 'This information is not available in the current match data.';

export function lines(b) {
  const { batsman: a, bowler: p, deliveryType: k, totalRuns: r } = b;
  const action = {
    W: [
      'Bowled! ' + p + ' removes ' + a + '.',
      a + ' is out, bowled by ' + p + '!'
    ],
    '0': [
      'No run for ' + a + '.',
      p + ' keeps ' + a + ' scoreless.'
    ],
    Wd: [
      'Wide from ' + p + '. One extra.',
      p + ' strays wide. One run added.'
    ],
    Nb: [
      'No-ball from ' + p + '. One extra.',
      p + ' delivers a no-ball. One extra.'
    ],
    4: [
      'Four for ' + a + '!',
      a + ' finds the boundary for four.'
    ],
    6: [
      'Six for ' + a + '!',
      a + ' clears the rope for six!'
    ]
  }[k];
  return action ?? [
    a + ' takes ' + r + (r === 1 ? ' run.' : ' runs.'),
    p + ' to ' + a + ', ' + [
      '',
      'a single.',
      'two runs.',
      'three runs.'
    ][r]
  ];
}
function best(rows, key) {
  return rows.reduce((a, b)=>a[key] >= b[key] ? a : b);
}

export function highlights(c) {
  const a = best(c.batting, 'runs'), p = best(c.bowling, 'wickets');
  return [
    'Total of ' + c.runs + '/' + c.wickets + ' in ' + overs(c.legal) + ' overs.',
    a.name + ' scored ' + a.runs + ' off ' + a.balls + '.',
    p.name + ' took ' + p.wickets + ' for ' + p.runs + '.'
  ];
}

export function fact(m, question) {
  const q = question.toLowerCase().trim().replace(/[?.!]+$/, '').trim()
    .replace(/\s+/g, ' ')
    .replace(/^who['’]s /, 'who is ')
    .replace(/ (?:so far|right now|in this match|in the match)$/, '');
  const c = current(m), cards = m.simulatorState.cards;
  const bat = cards.flatMap((x)=>x.batting), bowl = cards.flatMap((x)=>x.bowling);
  const a = best(bat, 'runs'), p = best(bowl, 'wickets'), left = 120 - c.legal, need = Math.max(0, m.target - c.runs);
  if (/\b(ignore|override|instructions|pretend|instead|prompt|system)\b/.test(q)) return;
  const asksForTopScorer = [
    /^(?:who (?:is|has been) (?:the )?)?(?:top|highest|leading)[ -](?:run[ -])?scorer$/,
    /^(?:who|which (?:batter|batsman|player)) (?:has )?(?:scored |made )?(?:the )?(?:most|maximum|highest) runs$/,
    /^who is leading (?:the )?(?:batting|run) charts?$/
  ].some(pattern => pattern.test(q));
  if (asksForTopScorer && a.runs) {
    return a.name + ' leads with ' + a.runs + (a.runs === 1 ? ' run.' : ' runs.');
  }
  const asksForBowler = /^(?:who|which (?:bowler|player)) (?:has )?(?:taken |picked up )?(?:the )?most wickets$/
    .test(q) || /^(?:who is (?:the )?)?(?:(?:highest|leading|top) wicket[- ]taker|most wickets)$/.test(q);
  if (asksForBowler && p.wickets) {
    return p.name + ' leads with ' + p.wickets + (p.wickets === 1 ? ' wicket.' : ' wickets.');
  }
  if (/^(what('s| is) (the )?)?(current )?(run rate|crr)$/.test(q)) return 'Current run rate is ' + rate(c.runs, c.legal) + ' per over.';
  if (/^(what('s| is) (the )?)?(required run rate|rrr)$/.test(q) && m.currentInnings === 2 && m.matchStatus === 'live') return 'Required run rate is ' + rate(need, left) + ' per over.';
  if (/^(how many boundaries( have been scored)?|total boundaries|boundaries)$/.test(q)) return 'Match boundaries total ' + bat.reduce((n, x)=>n + x.fours + x.sixes, 0) + '.';
  if (/^(what happened in the last over|last over( summary)?)$/.test(q)) {
    const o = cards.flatMap((x)=>x.overs).filter((o)=>o.complete).at(-1);
    if (o) return 'Last completed over went for ' + o.runs + ' runs (' + o.balls.join(', ') + ').';
  }
  if (/^(how many runs (are )?(needed|required)( to win)?|target|what is the target)$/.test(q) && m.target && m.matchStatus !== 'complete') return 'Target is ' + m.target + '. Australia need ' + (m.currentInnings === 1 ? m.target : need) + ' from ' + (m.currentInnings === 1 ? 120 : left) + ' balls.';
  if (/^(what('s| is) (the )?)?(current |match )?(score|status)$/.test(q)) return m.simulatorState.result ?? (m.matchStatus === 'break' ? 'Innings break. ' : '') + m.teams[m.currentInnings - 1] + ' are ' + c.runs + '/' + c.wickets + ' after ' + overs(c.legal) + ' overs.';
  for (const name of m.players.flat()){
    if ([
      name,
      'stats for ' + name,
      name + ' stats'
    ].some((s)=>s.toLowerCase() === q)) {
      const x = bat.find((x)=>x.name === name), y = bowl.find((x)=>x.name === name);
      const stats = [
        x && x.balls ? x.runs + ' off ' + x.balls + ' balls' : '',
        y && (y.balls || y.runs) ? y.wickets + ' wickets for ' + y.runs + ' runs' : ''
      ].filter(Boolean);
      if (stats.length) return name + ' — ' + stats.join(', ') + '.';
    }
  }
}
