'use strict';
/* Vollspiel-Tests für die v0.11.0-Partyspiele: Heiße Kartoffel, Kreuz & Kreis, Flottenjagd, Maulwurf-Alarm.
   Echte Server-Sockets, echte Timer (per Env verkürzt), inkl. Validierungs- und Reconnect-Fällen. */
process.env.PORT = '8460'; process.env.HOST = '127.0.0.1';
process.env.HOT_MIN_MS = '260'; process.env.HOT_MAX_MS = '320';
process.env.HOT_BOOM_MS = '120'; process.env.HOT_PASS_CD_MS = '60';
process.env.MOLE_MS = '1300'; process.env.MOLE_TICK_MS = '40';
process.env.MOLE_SPAWN_MS = '100'; process.env.MOLE_LIFE_MS = '450';

const { server, seaNormFleet, seaRandomFleet, tttWinMark } = require('../server.js');
const { io } = require('socket.io-client');
const U = 'http://127.0.0.1:8460';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const emitP = (s, ev, d) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('ACK ' + ev)), 6000);
  const a = (r) => { clearTimeout(t); res(r); };
  if (d === undefined) s.emit(ev, a); else s.emit(ev, d, a);
});
const waitState = (sock, cond, ms = 7000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('STATE timeout')), ms);
  const h = (st) => { try { if (cond(st)) { clearTimeout(t); sock.off('state', h); res(st); } } catch (e) {} };
  sock.on('state', h);
});
const waitEvent = (sock, ev, cond, ms = 3000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('EVENT timeout ' + ev)), ms);
  const h = (d) => { try { if (!cond || cond(d)) { clearTimeout(t); sock.off(ev, h); res(d); } } catch (e) {} };
  sock.on(ev, h);
});

let fail = 0;
const ok = (label, cond, extra) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra && !cond ? ' – ' + extra : ''));
  if (!cond) fail++;
};

async function main() {
  await new Promise(r => server.listen(8460, '127.0.0.1', r));
  const tv = io(U); let cur = null; tv.on('state', s => cur = s);
  await new Promise(r => tv.on('connect', r));
  const { code } = await emitP(tv, 'create-room', { name: 'TV', game: 'quiz', pid: 't1', avatar: '📺' });
  await emitP(tv, 'join-room', { code, name: 'TV', pid: 't1', avatar: '📺' });
  const mk = async (nm, pid) => {
    const p = io(U);
    await new Promise(r => p.on('connect', r));
    await emitP(p, 'join-room', { code, name: nm, pid, avatar: '🐼' });
    return p;
  };
  const a = await mk('Anna', 'pa'), b = await mk('Ben', 'pb'), c = await mk('Caro', 'pc');

  // ---------- Heiße Kartoffel ----------
  tv.emit('select-game', { game: 'hot' }); await sleep(150);
  let r = await emitP(tv, 'hot:start');
  ok('Hot startet', !!(r && r.ok && cur.hot && cur.hot.phase === 'play' && cur.hot.alive.length === 3));
  const phones = [a, b, c];
  const holder = phones.find(p => p.id === cur.hot.holderId);
  const otherPhone = phones.find(p => p !== holder);
  const thirdPhone = phones.find(p => p !== holder && p !== otherPhone);
  ok('Hot: Halter steht fest', !!holder && cur.hot.holder === ({ [a.id]: 'Anna', [b.id]: 'Ben', [c.id]: 'Caro' })[holder.id]);
  r = await emitP(otherPhone, 'hot:pass', { target: holder.id });
  ok('Hot: Nicht-Halter kann nicht weitergeben', !r.ok);
  r = await emitP(holder, 'hot:pass', { target: otherPhone.id });
  ok('Hot: Weitergabe klappt', !!(r.ok && cur.hot.holderId === otherPhone.id && cur.hot.passes === 1));
  r = await emitP(holder, 'hot:pass', { target: thirdPhone.id });
  ok('Hot: Weitergabe-Cooldown greift', !r.ok);
  const boom = await waitState(tv, s => s.hot && s.hot.phase === 'boom', 2500);
  ok('Hot: Explosion (boom) mit Opfer', !!boom.hot.boomName && boom.hot.alive.length === 2);
  const doneH = await waitState(tv, s => s.hot && s.hot.phase === 'done', 6000);
  ok('Hot: Sieger nach zwei Explosionen', !!doneH.hot.winner && doneH.hot.alive.length === 1 && doneH.hot.winnerId === doneH.hot.alive[0].id);
  // Neustart mit nur 2 Handys? Drei sind noch da; prüfe Mindestspieler nicht nötig.

  // ---------- Kreuz & Kreis ----------
  ok('TTT-Logik: Reihe erkannt', tttWinMark(['X', 'X', 'X', null, 'O', null, null, null, 'O']) === 'X');
  ok('TTT-Logik: keine Reihe', tttWinMark(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']) === null);
  tv.emit('select-game', { game: 'ttt' }); await sleep(150);
  ok('TTT initialisiert', !!(cur.ttt && cur.ttt.board.length === 9 && cur.ttt.board.every(v => v === null)));
  r = await emitP(a, 'ttt:seat', { mark: 'X' });
  ok('TTT: Sitz X vergeben', r.ok && cur.ttt.xId === a.id);
  r = await emitP(b, 'ttt:seat', { mark: 'O' });
  ok('TTT: Sitz O vergeben', r.ok && cur.ttt.yId === b.id);
  r = await emitP(c, 'ttt:seat', { mark: 'X' });
  ok('TTT: belegter Sitz abgelehnt', !r.ok);
  r = await emitP(c, 'ttt:move', { cell: 4 });
  ok('TTT: Zuschauer abgelehnt', !r.ok);
  r = await emitP(b, 'ttt:move', { cell: 4 });
  ok('TTT: Nicht-am-Zug abgelehnt', !r.ok);
  r = await emitP(a, 'ttt:move', { cell: 0 }); ok('TTT: X setzt 0', r.ok);
  r = await emitP(b, 'ttt:move', { cell: 3 }); ok('TTT: O setzt 3', r.ok);
  r = await emitP(a, 'ttt:move', { cell: 1 }); ok('TTT: X setzt 1', r.ok);
  r = await emitP(b, 'ttt:move', { cell: 4 }); ok('TTT: O setzt 4', r.ok);
  r = await emitP(a, 'ttt:move', { cell: 2 });
  ok('TTT: X gewinnt oben', !!(r.ok && cur.ttt.winner === 'X' && cur.ttt.wins.X === 1));
  r = await emitP(b, 'ttt:move', { cell: 5 });
  ok('TTT: nach Sieg kein Zug mehr', !r.ok);
  tv.emit('ttt:reset'); await sleep(150);
  ok('TTT: Reset behält Serie, O beginnt', cur.ttt.board.every(v => v === null) && cur.ttt.turn === 'O' && cur.ttt.wins.X === 1 && cur.ttt.round === 2);
  // Zweite Runde: O gewinnt (0,1,2)
  await emitP(b, 'ttt:move', { cell: 0 }); await emitP(a, 'ttt:move', { cell: 3 });
  await emitP(b, 'ttt:move', { cell: 1 }); await emitP(a, 'ttt:move', { cell: 4 });
  r = await emitP(b, 'ttt:move', { cell: 2 });
  ok('TTT: O gewinnt Runde 2', !!(r.ok && cur.ttt.winner === 'O' && cur.ttt.wins.O === 1));
  // Dritte Runde: Unentschieden
  tv.emit('ttt:reset'); await sleep(120);
  // X: 0,1,5,6,8  O: 2,3,4,7 -> draw board X O O / X O X / O X X? Let's build: X0 O2 X1 O3 X5 O4 X6 O7 X8 -> X:0,1,5,6,8 (5), O:2,3,4,7 (4) check no line: O has 2,3,4? 3,4,5 no; 2,4,6 no; 0,3,6 no; 1,4,7 no; 2,5,8 no. X: 0,1,2? no 2 is O; 6,7,8? 7 O. good.
  for (const [sock, cell] of [[a, 0], [b, 2], [a, 1], [b, 3], [a, 5], [b, 4], [a, 6], [b, 7], [a, 8]]) {
    const rr = await emitP(sock, 'ttt:move', { cell });
    if (!rr.ok) { ok('TTT Draw-Zug ' + cell, false, rr.err); break; }
  }
  ok('TTT: Unentschieden erkannt', cur.ttt.winner === 'draw' && cur.ttt.wins.draw === 1);

  // ---------- Flottenjagd ----------
  const validFleet = [[0, 1, 2, 3], [16, 17, 18], [24, 25, 26], [40, 41], [63]];
  ok('Sea: gültige Flotte akzeptiert', !!seaNormFleet(validFleet));
  ok('Sea: falsche Längen abgelehnt', seaNormFleet([[0, 1, 2], [16, 17], [32, 33, 34, 35], [48, 49], [63]]) === null);
  ok('Sea: Überlappung abgelehnt', seaNormFleet([[0, 1, 2, 3], [2, 10, 18], [24, 25, 26], [40, 41], [63]]) === null);
  ok('Sea: Diagonale abgelehnt', seaNormFleet([[0, 9, 18, 27], [16, 17, 18], [24, 25, 26], [40, 41], [63]]) === null);
  ok('Sea: Lücke abgelehnt', seaNormFleet([[0, 1, 3, 4], [16, 17, 18], [24, 25, 26], [40, 41], [63]]) === null);
  ok('Sea: Zufallsflotte immer gültig', [1, 2, 3, 4, 5].every(() => !!seaNormFleet(seaRandomFleet())));

  tv.emit('select-game', { game: 'sea' }); await sleep(150);
  r = await emitP(a, 'sea:seat', { side: 'A' }); ok('Sea: A sitzt', r.ok && cur.sea.aId === a.id);
  r = await emitP(b, 'sea:seat', { side: 'B' }); ok('Sea: B sitzt, Platzierphase', r.ok && cur.sea.bId === b.id && cur.sea.phase === 'place');
  r = await emitP(c, 'sea:seat', { side: 'A' }); ok('Sea: belegte Seite abgelehnt', !r.ok);
  r = await emitP(c, 'sea:random'); ok('Sea: Zuschauer ohne Seite abgelehnt', !r.ok);
  r = await emitP(a, 'sea:fleet', { ships: [[0, 1, 2], [16, 17], [32, 33, 34, 35], [48, 49], [63]] });
  ok('Sea: ungültige Flotte abgelehnt', !r.ok && cur.sea.phase === 'place');
  r = await emitP(a, 'sea:random'); ok('Sea: Zufallsflotte A', r.ok && cur.sea.a.ready && cur.sea.phase === 'place');
  r = await emitP(a, 'sea:random'); ok('Sea: Flotte nachträglich nicht änderbar', !r.ok);
  r = await emitP(b, 'sea:random'); ok('Sea: Zufallsflotte B startet Spiel', r.ok && cur.sea.phase === 'play' && (cur.sea.turn === 'A' || cur.sea.turn === 'B'));
  const getMine = (sock) => { const p = waitEvent(sock, 'sea:you'); sock.emit('sea:mine'); return p; };
  const mineA = await getMine(a), mineB = await getMine(b);
  ok('Sea: private Flotten kommen an', !!(mineA && mineA.fleet && mineA.fleet.length === 5 && mineB && mineB.fleet && mineB.fleet.length === 5));
  ok('Sea: öffentlicher State leakt keine Flotten', !JSON.stringify(cur.sea).includes(JSON.stringify(mineA.fleet[0])));
  {
    const turnSide = cur.sea.turn, oppSide = turnSide === 'A' ? 'B' : 'A';
    const turnSock = turnSide === 'A' ? a : b, otherSock = turnSide === 'A' ? b : a;
    const enemyFleet = (turnSide === 'A' ? mineB : mineA).fleet;
    const enemyCells = new Set(enemyFleet.flat());
    const hitCell = enemyFleet[0][0];
    const missCell = [...Array(64).keys()].find(i => !enemyCells.has(i));
    let rr = await emitP(otherSock, 'sea:shoot', { cell: hitCell });
    ok('Sea: Nicht-am-Zug abgelehnt', !rr.ok);
    rr = await emitP(turnSock, 'sea:shoot', { cell: hitCell });
    ok('Sea: Treffer zählt und Zug bleibt', !!(rr.ok && rr.hit === true && cur.sea.turn === turnSide && cur.sea.shotsAt[oppSide][hitCell] === 'hit'));
    rr = await emitP(turnSock, 'sea:shoot', { cell: hitCell });
    ok('Sea: Doppelschuss abgelehnt', !rr.ok);
    rr = await emitP(turnSock, 'sea:shoot', { cell: missCell });
    ok('Sea: Fehlschuss wechselt Zug', !!(rr.ok && rr.hit === false && cur.sea.turn === oppSide && cur.sea.shotsAt[oppSide][missCell] === 'miss'));
    let steps = 0;
    while (cur.sea.phase === 'play' && steps < 80) {
      steps++;
      const side = cur.sea.turn, os = side === 'A' ? 'B' : 'A';
      const shooter = side === 'A' ? a : b;
      const fleet = (side === 'A' ? mineB : mineA).fleet;
      const shots = cur.sea.shotsAt[os];
      const target = fleet.flat().find(c => shots[c] === undefined);
      if (target === undefined) { ok('Sea: Zielzelle gefunden', false); break; }
      const res = await emitP(shooter, 'sea:shoot', { cell: target });
      if (!res || !res.ok) { ok('Sea: Automatik-Schuss', false, res && res.err); break; }
      await sleep(15);
    }
    ok('Sea: Spiel bis Sieg durchgespielt', cur.sea.phase === 'done' && !!cur.sea.winner && cur.sea.winnerId === (cur.sea.winner === 'A' ? a.id : b.id), 'phase=' + cur.sea.phase);
    const wSock = cur.sea.winner === 'A' ? a : b;
    const victory = await getMine(wSock);
    ok('Sea: nach Sieg keine Schüsse mehr', (await emitP(wSock, 'sea:shoot', { cell: 0 })).ok === false);
    ok('Sea: private Flotte des Siegers intakt', !!(victory && victory.fleet && victory.fleet.length === 5));
  }

  // ---------- Maulwurf-Alarm ----------
  tv.emit('select-game', { game: 'mole' }); await sleep(150);
  r = await emitP(tv, 'mole:start');
  ok('Mole startet', !!(r.ok && cur.mole && cur.mole.phase === 'play' && cur.mole.players.length === 3));
  const snapP = waitEvent(a, 'mole:you', d => d && d.phase === 'play' && d.moles && d.moles.length, 2500);
  const snap = await snapP;
  ok('Mole: privater Snapshot mit aktivem Maulwurf', snap.moles.length >= 1);
  const activeHoles = new Set(snap.moles.map(m => m.hole));
  const emptyHole = [...Array(9).keys()].find(i => !activeHoles.has(i));
  if (emptyHole !== undefined) {
    const miss = await emitP(a, 'mole:whack', { hole: emptyHole });
    ok('Mole: leeres Loch zählt nicht', !miss.ok);
  }
  const hole = snap.moles[0].hole;
  const w1 = await emitP(a, 'mole:whack', { hole });
  await sleep(30);
  ok('Mole: Treffer zählt', !!(w1.ok && w1.score >= 1 && cur.mole.players.find(p => p.id === a.id).score >= 1), JSON.stringify({ w1, hole }));
  r = await emitP(tv, 'mole:whack', { hole: 0 });
  ok('Mole: TV spielt nicht mit', !r.ok);
  const doneM = await waitState(tv, s => s.mole && s.mole.phase === 'done', 4000);
  ok('Mole: Runde endet mit Sieger', doneM.mole.winners.length >= 1 && doneM.mole.players.length === 3 && doneM.mole.winners[0].id === a.id);

  // ---------- Reconnect übernimmt neue Spiele ----------
  // (Kurzcheck für relinkRoom: ttt-Sitz + sea-Seite bleiben nach Reconnect erhalten)
  tv.emit('select-game', { game: 'ttt' }); await sleep(150);
  await emitP(a, 'ttt:seat', { mark: 'X' }); await emitP(b, 'ttt:seat', { mark: 'O' });
  await sleep(150);
  a.io.engine.close(); await sleep(450);
  const a2 = await emitP(io(U), 'join-room', { code, name: 'Anna', pid: 'pa', avatar: '🐼' });
  await sleep(200);
  ok('Reconnect: TTT-Sitz übernommen', !!(a2 && a2.ok && a2.state.ttt && a2.state.ttt.xId === a2.state.players.find(p => p.name === 'Anna').id));

  for (const x of [tv, a, b, c]) { try { x.close(); } catch (e) {} }
  console.log(fail ? `FAIL: ${fail}` : 'ALLE PARTYSPIELE-TESTS OK');
  server.close();
  console.log('DONE-EXIT');
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.log('PARTYGAMES-FAIL:', e && e.stack || e); process.exit(1); });
