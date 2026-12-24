'use strict';
/* Smoke-Test: Spielt TvView + PlayView Render-Pfade mit Hand-Fixtures durch (renderToStaticMarkup).
   Findet Render-Crashes / undefined-NaN-Lecks, bevor echte Nutzer sie sehen. */
const { renderTv, renderPlay } = require('./views/views.cjs');

let fail = 0, n = 0;
const BAD = /undefined|NaN|\[object Object\]/;

function run(states, label) {
  for (const st of states) {
    n++;
    try {
      const tv = renderTv(st, { code: st.code });
      const ph = renderPlay(st, 'sock1', { priv: {} });
      for (const [out, kind] of [[tv, 'TV'], [ph, 'PHONE']]) {
        if (BAD.test(out)) {
          const m = out.match(/.{0,60}(undefined|NaN|\[object Object\]).{0,30}/);
          console.log('RENDER-MIST', label, kind, st.game, (m || ['?'])[0]);
          fail++;
        }
      }
    } catch (e) {
      console.log('RENDER-CRASH', label, st.game, e.message);
      fail++;
    }
  }
  console.log(fail ? `FAIL ${label} (bisher)` : `OK ${label}: Pfade sauber`);
}

// ---- Fixtures: für jedes Spiel problematische Zustaende ----
const players = [
  { id: 'sock1', name: 'Ich', avatar: '🦊', online: true },
  { id: 'p2', name: 'Zwei', avatar: '🐼', online: true },
  { id: 'sockHost', name: 'TV', avatar: '📺', online: true },
];
const base = { code: 'AB12', game: 'quiz', hostId: 'sockHost', players };
const quizStates = [
  { ...base, game: 'quiz', quiz: null },
  { ...base, game: 'quiz', quiz: { qIndex: 0, total: 10, scores: {}, phase: 'lobby', current: null, lastResult: null } },
  { ...base, game: 'quiz', quiz: { qIndex: 0, total: 10, scores: {}, phase: 'question', current: { q: 'Frage?', choices: ['a', 'b'] }, lastResult: null, answered: 1, needed: 2, haveAnswered: { p2: true } } },
  { ...base, game: 'quiz', quiz: { qIndex: 2, total: 10, scores: { p2: 100 }, phase: 'reveal', current: null, lastResult: { correct: 1, correctText: 'b', question: 'Frage?', detail: [{ name: 'Zwei', ok: true }] } } },
  { ...base, game: 'quiz', quiz: { qIndex: 10, total: 10, scores: { p2: 100 }, phase: 'done', current: null, lastResult: null } },
];
const chessB = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => null));
const chessStates = [
  { ...base, game: 'chess', chess: null },
  { ...base, game: 'chess', chess: { board: chessB, turn: 'w', history: [], white: null, black: null, whiteId: null, blackId: null, whiteOnline: true, blackOnline: false, legal: {}, lastMove: null } },
  { ...base, game: 'chess', chess: { board: chessB, turn: 'b', history: ['e2-e4'], white: 'Ich', black: 'Zwei', whiteId: 'sock1', blackId: 'p2', whiteOnline: true, blackOnline: true, legal: { e7: ['e5', 'e6'] }, lastMove: { from: 'e2', to: 'e4' } } },
];
const frStates = [
  { ...base, game: 'fr', fr: null },
  { ...base, game: 'fr', fr: { top: { color: 'R', value: '5' }, color: 'R', turn: 'Ich', turnId: 'sock1', turnOnline: true, counts: [{ name: 'Ich', n: 5 }, { name: 'Zwei', n: 3 }], winner: null } },
  { ...base, game: 'fr', fr: { top: { color: 'W', value: '+4' }, color: 'B', turn: 'Zwei', turnId: 'p2', turnOnline: false, counts: [], winner: 'Ich' } },
];
const slfStates = [
  { ...base, game: 'slf', slf: null },
  { ...base, game: 'slf', slf: { cats: ['Stadt', 'Land'], letter: 'B', round: 1, phase: 'write', scores: {}, progress: {}, answers: null, valid: null } },
  { ...base, game: 'slf', slf: { cats: ['Stadt'], letter: 'B', round: 1, phase: 'reveal', scores: {}, progress: { p2: 1 }, answers: { p2: { Stadt: 'Berlin' } }, valid: { p2: { Stadt: true } } } },
  { ...base, game: 'slf', slf: { cats: ['Stadt'], letter: 'B', round: 2, phase: 'done', scores: { p2: 20 }, progress: {}, answers: { p2: { Stadt: 'Bonn' } }, valid: {} } },
];
const bingoStates = [
  { ...base, game: 'bingo', bingo: null },
  { ...base, game: 'bingo', bingo: { drawn: [1, 2], current: 2, total: 75, phase: 'play', winner: null, players: ['Ich'] } },
  { ...base, game: 'bingo', bingo: { drawn: [], current: null, total: 75, phase: 'done', winner: 'Zwei', players: ['Ich', 'Zwei'] } },
];
const vierB = Array.from({ length: 6 }, () => Array(7).fill(null));
const vierStates = [
  { ...base, game: 'vier', vier: null },
  { ...base, game: 'vier', vier: { board: vierB, turn: 'R', winner: null, r: 'Ich', y: 'Zwei', rId: 'sock1', yId: 'p2', rOnline: true, yOnline: false } },
  { ...base, game: 'vier', vier: { board: vierB, turn: 'Y', winner: 'draw', r: null, y: null, rId: null, yId: null, rOnline: true, yOnline: true } },
];
const wolfStates = [
  { ...base, game: 'wolf', wolf: null },
  { ...base, game: 'wolf', wolf: { phase: 'night', alive: [{ id: 'sock1', name: 'Ich', alive: true }, { id: 'p2', name: 'Zwei', alive: false }], log: ['x'], winner: null, dayVotes: null } },
  { ...base, game: 'wolf', wolf: { phase: 'day', alive: [{ id: 'sock1', name: 'Ich', alive: true }, { id: 'p2', name: 'Zwei', alive: true }], log: [], winner: null, dayVotes: { p2: 'sock1' } } },
  { ...base, game: 'wolf', wolf: { phase: 'done', alive: [], log: [], winner: 'Wölfe', dayVotes: null } },
];
const gwStates = [
  { ...base, game: 'gw', gw: null },
  { ...base, game: 'gw', gw: { words: ['a', 'b'], revealed: [null, 'R'], turn: 'R', phase: 'hint', hint: null, leftR: 9, leftB: 8, winner: null, log: [], chefR: null, chefB: 'Zwei' } },
  { ...base, game: 'gw', gw: { words: ['a'], revealed: ['A'], turn: 'B', phase: 'done', hint: { word: 'x', n: 2 }, leftR: 0, leftB: 3, winner: 'R', log: [], chefR: 'Ich', chefB: null } },
];
const bluffStates = [
  { ...base, game: 'bluff', bluff: null },
  { ...base, game: 'bluff', bluff: { community: [], pot: 0, phase: 'preflop', turnId: 'sock1', turn: 'Ich', players: [{ id: 'sock1', name: 'Ich', chips: 100, folded: false, paid: 0 }], dealer: 'Ich', winners: [], winDesc: null, log: [] } },
  { ...base, game: 'bluff', bluff: { community: [{ r: 'A', s: 'h' }], pot: 30, phase: 'river', turnId: null, turn: null, players: [{ id: 'sock1', name: 'Ich', chips: 0, folded: true, paid: 10 }], dealer: 'Ich', winners: ['Zwei'], winDesc: 'Paar', log: [] } },
];
const mrStates = [
  { ...base, game: 'mr', mr: null },
  { ...base, game: 'mr', mr: { drawerId: 'sock1', drawer: 'Ich', wordLen: 5, strokes: [], phase: 'draw', round: 1, guessed: [], logExtra: null, scores: {} } },
  { ...base, game: 'mr', mr: { drawerId: 'p2', drawer: 'Zwei', wordLen: 5, strokes: [{ c: '#111', w: 4, pts: [[1, 1], [2, 2]] }], phase: 'done', round: 1, guessed: ['Ich'], logExtra: 'Zeit um! Das Wort war „Haus“.', scores: { sock1: 100 } } },
];
const wgStates = [
  { ...base, game: 'wg', wg: null },
  { ...base, game: 'wg', wg: { order: ['sock1', 'p2'], turnId: 'sock1', turn: 'Ich', dice: [1, 2, 3, 4, 5], held: [false, true, false, false, false], rollsLeft: 2, sheets: { sock1: { ones: null }, p2: { ones: 3 } }, totals: { sock1: { sub: 0, bonus: 0, total: 0 }, p2: { sub: 3, bonus: 0, total: 3 } }, done: false, winners: [] } },
  { ...base, game: 'wg', wg: { order: ['sock1'], turnId: null, turn: null, dice: [6, 6, 6, 6, 6], held: [], rollsLeft: 0, sheets: { sock1: { ones: 1 } }, totals: { sock1: { sub: 1, bonus: 0, total: 1 } }, done: true, winners: ['Ich'] } },
];
const wvStates = [
  { ...base, game: 'wv', wv: null },
  { ...base, game: 'wv', wv: { teams: { A: ['Ich', 'Zwei'], B: [] }, explTeam: 'A', explainer: 'Ich', explainerId: 'sock1', scores: { A: 1, B: 0 }, left: 100, lastResult: 'ok' } },
  { ...base, game: 'wv', wv: { teams: { A: [], B: ['Zwei'] }, explTeam: 'B', explainer: 'Zwei', explainerId: 'p2', scores: { A: 0, B: 0 }, left: 0, lastResult: null } },
];

const tlStates = [
  { ...base, game: 'tl', tl: null },
  { ...base, game: 'tl', tl: { phase: 'video', round: 0, total: 3, videoId: 'aaaaaaaaaaa', start: 0, end: 0, anchors: [{ year: 1963, title: 'Bundesliga' }], submitted: 0, needed: 2, haveSubmitted: {}, endsAt: null, scores: { sock1: 0, p2: 0 }, resolution: null, results: null } },
  { ...base, game: 'tl', tl: { phase: 'placing', round: 0, total: 3, videoId: 'aaaaaaaaaaa', start: 0, end: 0, anchors: [{ year: 1963, title: 'Bundesliga' }], submitted: 1, needed: 2, haveSubmitted: { p2: true }, endsAt: Date.now() + 30000, scores: { sock1: 0, p2: 0 }, resolution: null, results: null } },
  { ...base, game: 'tl', tl: { phase: 'reveal', round: 0, total: 3, videoId: 'aaaaaaaaaaa', start: 0, end: 0, anchors: [{ year: 1963, title: 'Bundesliga' }], submitted: 2, needed: 2, haveSubmitted: { sock1: true, p2: true }, endsAt: null, scores: { sock1: 100, p2: 0 }, resolution: { year: 1998, title: 'Tor X', correctGap: 1 }, results: [{ id: 'sock1', name: 'Ich', ok: true, points: 100, gap: 1, correctGap: 1 }, { id: 'p2', name: 'Zwei', ok: false, points: 0, gap: 0, correctGap: 1 }] } },
  { ...base, game: 'tl', tl: { phase: 'done', round: 3, total: 3, videoId: null, start: 0, end: 0, anchors: [], submitted: 0, needed: 2, haveSubmitted: {}, endsAt: null, scores: { sock1: 200, p2: 100 }, resolution: null, results: null } },
];

const ahBase = {
  round: 1, phase: 'play', score: [2, 1], puck: [60, 40],
  paddles: { sock1: [60, 40, 'L'], p2: [140, 60, 'R'] },
  cd: 0, target: 7, winner: null, goalFor: null, teams: { L: ['sock1'], R: ['p2'] },
};
const ahStates = [
  { ...base, game: 'ah', ah: null },
  { ...base, game: 'ah', ah: { ...ahBase, round: 0, phase: 'lobby', score: [0, 0], puck: [100, 50], paddles: {}, teams: { L: ['sock1'], R: [] } } },
  { ...base, game: 'ah', ah: { ...ahBase, phase: 'count', cd: 3, score: [0, 0] } },
  { ...base, game: 'ah', ah: { ...ahBase } },
  { ...base, game: 'ah', ah: { ...ahBase, phase: 'goal', goalFor: 'L' } },
  { ...base, game: 'ah', ah: { ...ahBase, phase: 'done', winner: 'R', score: [2, 7] } },
  { ...base, game: 'ah', ah: { ...ahBase, phase: 'done', winner: 'L', teams: { L: [], R: [] } } },
  { ...base, game: 'ah', ah: { ...ahBase, round: 2, teams: { L: [], R: ['p2'] } } }, // Zuschauer ohne Team
];

const hotAlive = [
  { id: 'sock1', name: 'Ich', avatar: '🦊', online: true },
  { id: 'p2', name: 'Zwei', avatar: '🐼', online: true },
];
const hotStates = [
  { ...base, game: 'hot', hot: null },
  { ...base, game: 'hot', hot: { phase: 'lobby', round: 0, passes: 0, alive: [], holderId: null, holder: null, boomId: null, boomName: null, winnerId: null, winner: null } },
  { ...base, game: 'hot', hot: { phase: 'play', round: 1, passes: 0, alive: hotAlive, holderId: 'sock1', holder: 'Ich', boomId: null, boomName: null, winnerId: null, winner: null } },
  { ...base, game: 'hot', hot: { phase: 'play', round: 1, passes: 3, alive: hotAlive, holderId: 'p2', holder: 'Zwei', boomId: null, boomName: null, winnerId: null, winner: null } },
  { ...base, game: 'hot', hot: { phase: 'boom', round: 1, passes: 1, alive: [hotAlive[1]], holderId: null, holder: null, boomId: 'sock1', boomName: 'Ich', winnerId: null, winner: null } },
  { ...base, game: 'hot', hot: { phase: 'done', round: 2, passes: 0, alive: [hotAlive[1]], holderId: null, holder: null, boomId: null, boomName: null, winnerId: 'p2', winner: 'Zwei' } },
];
const tttBoard = (moves) => { const b = Array(9).fill(null); for (const [i, m] of Object.entries(moves || {})) b[i] = m; return b; };
const tttStates = [
  { ...base, game: 'ttt', ttt: null },
  { ...base, game: 'ttt', ttt: { board: tttBoard(), turn: 'X', xId: null, yId: null, x: null, y: null, xOnline: true, yOnline: true, winner: null, wins: { X: 0, O: 0, draw: 0 }, round: 1 } },
  { ...base, game: 'ttt', ttt: { board: tttBoard({ 0: 'X', 4: 'O', 1: 'X' }), turn: 'O', xId: 'sock1', yId: 'p2', x: 'Ich', y: 'Zwei', xOnline: true, yOnline: false, winner: null, wins: { X: 1, O: 0, draw: 0 }, round: 2 } },
  { ...base, game: 'ttt', ttt: { board: tttBoard({ 0: 'X', 1: 'X', 2: 'X', 3: 'O', 4: 'O' }), turn: 'X', xId: 'sock1', yId: 'p2', x: 'Ich', y: 'Zwei', xOnline: true, yOnline: true, winner: 'X', wins: { X: 1, O: 0, draw: 0 }, round: 1 } },
  { ...base, game: 'ttt', ttt: { board: tttBoard({ 0: 'X', 1: 'O', 2: 'X', 3: 'X', 4: 'O', 5: 'O', 6: 'O', 7: 'X', 8: 'X' }), turn: 'X', xId: 'sock1', yId: 'p2', x: 'Ich', y: 'Zwei', xOnline: true, yOnline: true, winner: 'draw', wins: { X: 1, O: 1, draw: 1 }, round: 3 } },
];
const seaSide = (id, name, ready, shipsLeft, sunk) => ({ id, name, avatar: '🙂', online: true, ready, shipsLeft, sunk });
const seaStates = [
  { ...base, game: 'sea', sea: null },
  { ...base, game: 'sea', sea: { phase: 'lobby', round: 0, turn: null, a: seaSide(null, null, false, 5, []), b: seaSide(null, null, false, 5, []), aId: null, bId: null, shotsAt: { A: {}, B: {} }, winner: null, winnerId: null, lastShot: null } },
  { ...base, game: 'sea', sea: { phase: 'place', round: 1, turn: null, a: seaSide('sock1', 'Ich', true, 5, []), b: seaSide('p2', 'Zwei', false, 5, []), aId: 'sock1', bId: 'p2', shotsAt: { A: {}, B: {} }, winner: null, winnerId: null, lastShot: null } },
  { ...base, game: 'sea', sea: { phase: 'play', round: 1, turn: 'A', a: seaSide('sock1', 'Ich', true, 4, [0, 1, 2, 3]), b: seaSide('p2', 'Zwei', true, 5, []), aId: 'sock1', bId: 'p2', shotsAt: { A: { 0: 'miss', 8: 'hit' }, B: { 16: 'hit', 24: 'miss' } }, winner: null, winnerId: null, lastShot: { by: 'A', cell: 16, hit: true, sunk: false } } },
  { ...base, game: 'sea', sea: { phase: 'done', round: 1, turn: null, a: seaSide('sock1', 'Ich', true, 0, []), b: seaSide('p2', 'Zwei', true, 0, [16, 17, 18]), aId: 'sock1', bId: 'p2', shotsAt: { A: { 0: 'miss' }, B: { 16: 'hit', 17: 'hit', 18: 'hit' } }, winner: 'A', winnerId: 'sock1', lastShot: { by: 'A', cell: 18, hit: true, sunk: true } } },
];
const molePlayers = [
  { id: 'sock1', name: 'Ich', avatar: '🦊', online: true, score: 5 },
  { id: 'p2', name: 'Zwei', avatar: '🐼', online: false, score: 0 },
];
const moleStates = [
  { ...base, game: 'mole', mole: null },
  { ...base, game: 'mole', mole: { phase: 'lobby', round: 0, endsAt: null, players: [], winners: [] } },
  { ...base, game: 'mole', mole: { phase: 'play', round: 1, endsAt: Date.now() + 20000, players: molePlayers, winners: [] } },
  { ...base, game: 'mole', mole: { phase: 'done', round: 1, endsAt: null, players: molePlayers, winners: [{ id: 'sock1', name: 'Ich' }] } },
  { ...base, game: 'mole', mole: { phase: 'done', round: 2, endsAt: null, players: molePlayers.map(p => ({ ...p, score: 0 })), winners: [] } },
];

const all = [...quizStates, ...chessStates, ...frStates, ...slfStates, ...bingoStates, ...vierStates, ...wolfStates, ...gwStates, ...bluffStates, ...mrStates, ...wgStates, ...wvStates, ...tlStates, ...ahStates, ...hotStates, ...tttStates, ...seaStates, ...moleStates];
run(all, 'SMOKE');
// Private Daten (Flottenjagd/Maulwurf) zusätzlich mit gefüllten priv-Daten rendern
{
  n++;
  try {
    const seaSt = { ...base, game: 'sea', sea: seaStates[3].sea };
    const outSea = renderPlay(seaSt, 'sock1', { priv: { sea: { round: 1, side: 'A', phase: 'play', ready: true, fleet: [[0, 1, 2, 3], [16, 17, 18], [24, 25, 26], [40, 41], [63]], shotsAtMe: { 0: 'miss', 8: 'hit' }, shotsAtOpp: { 16: 'hit', 24: 'miss' }, mySunk: [], oppSunk: [], shipsTotal: 5 } } });
    const moleSt = { ...base, game: 'mole', mole: moleStates[2].mole };
    const outMole = renderPlay(moleSt, 'sock1', { priv: { mole: { round: 1, phase: 'play', moles: [{ hole: 4, ttl: 500 }], score: 5, endsAt: Date.now() + 20000 } } });
    for (const [out, kind] of [[outSea, 'SEA-PRIV'], [outMole, 'MOLE-PRIV']]) {
      if (BAD.test(out)) { console.log('RENDER-MIST', kind, (out.match(/.{0,60}(undefined|NaN|\[object Object\]).{0,30}/) || ['?'])[0]); fail++; }
    }
  } catch (e) { console.log('RENDER-CRASH PRIV', e.message); fail++; }
}
console.log(fail ? `FAIL: ${fail}/${n}` : `OK: ${n * 2} Render-Pfade (TV + Handy) sauber`);
process.exit(fail ? 1 : 0);
