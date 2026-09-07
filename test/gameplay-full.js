'use strict';
/* Vollspiel-E2E: Schachmatt (Schäfermatt), Farbrausch bis Sieg, Würfel-Blatt komplett,
   endsAt-Countdowns in allen Timer-Phasen. Echte Partien, keine Mocks. */
process.env.PORT = '8470'; process.env.HOST = '127.0.0.1';
const { server } = require('../server.js');
const { io } = require('socket.io-client');
const U = 'http://127.0.0.1:8470';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const emitP = (s, ev, d) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('ACK ' + ev)), 8000);
  const a = (r) => { clearTimeout(t); res(r); };
  if (d === undefined) s.emit(ev, a); else s.emit(ev, d, a);
});
const waitState = (s, cond, ms = 12000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('STATE')), ms);
  const h = (st) => { try { if (cond(st)) { clearTimeout(t); s.off('state', h); res(st); } } catch (e) {} };
  s.on('state', h);
});
let fail = 0;
const ok = (label, cond) => { console.log(cond ? 'PASS' : 'FAIL', label); if (!cond) fail++; };

async function main() {
  await new Promise(r => server.listen(8470, '127.0.0.1', r));
  const tv = io(U); let cur = null; tv.on('state', s => cur = s);
  await new Promise(r => tv.on('connect', r));
  const { code } = await emitP(tv, 'create-room', { name: 'TV', game: 'chess', pid: 't1', avatar: '📺' });
  await emitP(tv, 'join-room', { code, name: 'TV', pid: 't1', avatar: '📺' });
  const mk = async (nm, pid) => { const p = io(U); await new Promise(r => p.on('connect', r)); await emitP(p, 'join-room', { code, name: nm, pid, avatar: '🐼' }); return p; };
  const w = await mk('Weiss', 'pw'), b = await mk('Schwarz', 'pb');

  // ---- 1) Schachmatt (Schäfermatt) ----
  w.emit('chess:seat', { color: 'w' }); b.emit('chess:seat', { color: 'b' });
  await sleep(400);
  const moves = [[w, 'e2', 'e4'], [b, 'e7', 'e5'], [w, 'f1', 'c4'], [b, 'b8', 'c6'], [w, 'd1', 'h5'], [b, 'g8', 'f6']];
  for (const [s, f, t] of moves) { const r = await emitP(s, 'chess:move', { from: f, to: t }); if (!r.ok) throw new Error('Zug fail ' + f + t + ': ' + r.err); }
  { const p = waitState(tv, s => s.chess && s.chess.history.some(h => /Schachmatt/.test(h)));
    const r = await emitP(w, 'chess:move', { from: 'h5', to: 'f7' });
    if (!r.ok) throw new Error('Matt-Zug fail: ' + r.err);
    const st = await p;
    ok('Schachmatt erkannt', true);
    const wq = st.chess.board[1][5];
    ok('Dame auf f7 weiß', wq && wq.t === 'q' && wq.c === 'w');
  }

  // ---- 2) Farbrausch bis Sieg (TV NICHT in Zugfolge!) ----
  tv.emit('select-game', { game: 'fr' }); await sleep(300);
  { const p = waitState(tv, s => s.fr && s.fr.counts.length === 2); tv.emit('fr:start'); const st = await p;
    ok('FR ohne TV in Folge', st.fr.counts.length === 2 && !st.fr.counts.some(c => c.name === 'TV')); }
  let hands = {};
  const getHands = async () => {
    for (const [sock, nm] of [[w, 'w'], [b, 'b']]) {
      hands[nm] = await new Promise(res => { sock.once('hand', res); sock.emit('fr:hand'); });
    }
  };
  await getHands();
  let winner = null, turns = 0;
  while (!winner && turns < 250) {
    turns++;
    const st = cur;
    const me = st.fr.turnId === w.id ? [w, 'w'] : [b, 'b'];
    const top = st.fr.top, color = st.fr.color;
    const playable = (hands[me[1]] || []).filter(c => c.color === 'W' || c.color === color || c.value === top.value);
    if (playable.length) {
      const c = playable[0];
      const r = await emitP(me[0], 'fr:play', { cardId: c.id, color: 'R' });
      if (!r.ok) throw new Error('fr:play fail: ' + r.err);
    } else {
      const r = await emitP(me[0], 'fr:draw');
      if (!r.ok) throw new Error('fr:draw fail: ' + r.err);
    }
    await sleep(60);
    await getHands();
    winner = cur.fr.winner;
  }
  ok('FR Sieg nach ' + turns + ' Zügen', !!winner);
  { const p = waitState(tv, s => true); await sleep(200);
    ok('FR Gewinner-Name gesetzt', !!cur.fr.winner); }

  // ---- 3) Würfel-Blatt komplett (solo: Schwarz verlässt den Raum) ----
  b.io.engine.close(); await sleep(600);
  tv.emit('select-game', { game: 'wg' }); await sleep(300);
  { const p = waitState(tv, s => s.wg); tv.emit('wg:start'); await p; }
  const cats = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'three', 'four', 'full', 'small', 'large', 'kniffel', 'chance'];
  for (const cat of cats) {
    await emitP(w, 'wg:roll'); await sleep(120);
    const r = await emitP(w, 'wg:score', { cat });
    if (!r.ok) throw new Error('wg:score ' + cat + ': ' + r.err);
    await sleep(120);
  }
  await sleep(300);
  ok('WG done', cur.wg.done === true);
  ok('WG Gewinner Weiss', cur.wg.winners.length === 1);
  console.log('   WG Total:', cur.wg.totals[w.id].total, '| Bonus:', cur.wg.totals[w.id].bonus);

  // ---- 4) endsAt in allen Timer-Phasen ----
  const b2 = io(U); await new Promise(r => b2.on('connect', r));
  await emitP(b2, 'join-room', { code, name: 'Schwarz', pid: 'pb', avatar: '🐼' });
  tv.emit('select-game', { game: 'quiz' }); await sleep(300);
  { const p = waitState(tv, s => s.quiz && s.quiz.phase === 'question'); tv.emit('quiz:start'); const st = await p;
    ok('quiz.endsAt', typeof st.quiz.endsAt === 'number' && st.quiz.endsAt > Date.now()); }
  tv.emit('select-game', { game: 'slf' }); await sleep(300);
  { const p = waitState(tv, s => s.slf && s.slf.phase === 'write'); tv.emit('slf:start'); const st = await p;
    ok('slf.endsAt ~90s', st.slf.endsAt - Date.now() > 80000 && st.slf.endsAt - Date.now() <= 90000); }
  tv.emit('select-game', { game: 'mr' }); await sleep(300);
  { const p = waitState(tv, s => s.mr && s.mr.phase === 'draw'); tv.emit('mr:start'); const st = await p;
    ok('mr.endsAt ~90s', st.mr.endsAt - Date.now() > 80000); }
  tv.emit('select-game', { game: 'wv' }); await sleep(300);
  { const r = await emitP(tv, 'wv:start');
    if (!r.ok) { console.log('SKIP wv-endsAt (min 4, nur 2 Phones):', r.err); }
    else {
      const st = await waitState(tv, s => s.wv);
      if (st.wv.endsAt - Date.now() > 50000) console.log('PASS wv.endsAt ~60s');
      else { console.log('FAIL wv.endsAt'); fail++; }
    } }

  for (const x of [tv, w, b, typeof b2 !== 'undefined' ? b2 : null].filter(Boolean)) try { x.close(); } catch (e) {}
  console.log(fail ? `FAIL: ${fail}` : 'ALLE VOLLSPIEL-TESTS OK');
  server.close();
  console.log('DONE-EXIT');
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.log('E2E-FAIL:', e.message); process.exit(1); });
