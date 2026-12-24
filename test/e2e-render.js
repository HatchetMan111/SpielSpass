'use strict';
/* E2E + Render: Server in-process, spielt jedes Spiel mit echten Sockets,
   fängt ALLE state-Broadcasts ab und rendert jeden durch TvView + PlayView (renderToString).
   Findet echte "weißer Bildschirm / Room zu"-Bugs mit Server-Daten, nicht Hand-Fixtures. */
process.env.PORT = '8450'; process.env.HOST = '127.0.0.1';
process.env.PARTYPLAY_DATA = require('path').join(require('os').tmpdir(), 'pp-e2e-data-' + process.pid);
process.env.AH_COUNT_MS = '400';
process.env.AH_GOAL_MS = '200';
process.env.HOT_MIN_MS = '250'; process.env.HOT_MAX_MS = '320';
process.env.HOT_BOOM_MS = '120'; process.env.HOT_PASS_CD_MS = '60';
process.env.MOLE_MS = '900'; process.env.MOLE_TICK_MS = '50';
process.env.MOLE_SPAWN_MS = '120'; process.env.MOLE_LIFE_MS = '450';
const { server } = require('../server.js');
const content = require('../server/content.js');
const { renderTv, renderPlay } = require('./views/views.cjs');
const { io } = require('socket.io-client');

const U = 'http://127.0.0.1:8450';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const emitP = (s, ev, d) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('ACK ' + ev)), 6000);
  const a = (r) => { clearTimeout(t); res(r); };
  if (d === undefined) s.emit(ev, a); else s.emit(ev, d, a);
});

async function main() {
  await new Promise(r => server.listen(8450, '127.0.0.1', r));
  content.save({
    anchors: [{ year: 1963, title: 'Bundesliga' }, { year: 2010, title: 'WM' }],
    videos: [
      { id: 'aaaaaaaaaaa', videoId: 'aaaaaaaaaaa', title: 'Tor A', year: 1980, active: true },
      { id: 'bbbbbbbbbbb', videoId: 'bbbbbbbbbbb', title: 'Tor B', year: 2000, active: true },
    ],
  });
  const tv = io(U); const states = [];
  tv.on('state', s => states.push(s));
  await new Promise(r => tv.on('connect', r));
  const { code } = await emitP(tv, 'create-room', { name: 'TV', game: 'quiz', pid: 't1', avatar: '📺' });
  await emitP(tv, 'join-room', { code, name: 'TV', pid: 't1', avatar: '📺' });
  const phones = [];
  for (const nm of ['Anna', 'Ben', 'Caro', 'Dave']) {
    const p = io(U);
    p.on('state', s => states.push(s));
    await new Promise(r => p.on('connect', r));
    await emitP(p, 'join-room', { code, name: nm, pid: 'p' + nm, avatar: '🐼' });
    phones.push(p);
  }
  const P = (i, ev, d) => emitP(phones[i], ev, d);

  // --- Quiz ---
  tv.emit('quiz:start'); await sleep(400);
  phones.forEach(p => p.emit('quiz:answer', { choice: 1 })); await sleep(400);
  tv.emit('quiz:next'); await sleep(400);
  phones[0].emit('quiz:answer', { choice: 2 }); await sleep(300);
  tv.emit('quiz:next'); await sleep(300);
  // --- Schach ---
  tv.emit('select-game', { game: 'chess' }); await sleep(300);
  phones[0].emit('chess:seat', { color: 'w' }); phones[1].emit('chess:seat', { color: 'b' }); await sleep(300);
  await P(0, 'chess:move', { from: 'e2', to: 'e4' }); await sleep(200);
  await P(1, 'chess:move', { from: 'e7', to: 'e5' }); await sleep(200);
  // --- Schach-Zugrecht: Unbeteiligter darf nicht ziehen ---
  { const r = await emitP(phones[2], 'chess:move', { from: 'd2', to: 'd4' });
    if (r.ok) { console.log('BUG: Unbeteiligter konnte Schach ziehen'); process.exitCode = 1; }
    else console.log('PASS Schach-Zugrecht (Zuschauer abgelehnt): ' + r.err); }
  // --- Quiz-Antwort-Validierung ---
  tv.emit('select-game', { game: 'quiz' }); await sleep(300);
  tv.emit('quiz:start'); await sleep(300);
  { phones[0].emit('quiz:answer', { choice: 99 }); await sleep(200);
    const st = states[states.length - 1];
    if (st.quiz && st.quiz.answers && st.quiz.answers[phones[0].id] !== undefined) { console.log('BUG: Quiz-Antwort 99 wurde akzeptiert'); process.exitCode = 1; }
    else console.log('PASS Quiz-Antwort-Validierung (choice=99 abgelehnt)');
    phones[0].emit('quiz:answer', { choice: 1 }); await sleep(200); }
  tv.emit('quiz:next'); await sleep(300);
  // --- Farbrausch ---
  tv.emit('select-game', { game: 'fr' }); await sleep(300);
  tv.emit('fr:start'); await sleep(400);
  phones.forEach(p => p.emit('fr:hand')); await sleep(300);
  tv.emit('fr:skip'); await sleep(200);
  // --- SLF (inkl. Auto-Reveal + Doppel-Auswertung) ---
  tv.emit('select-game', { game: 'slf' }); await sleep(300);
  tv.emit('slf:start'); await sleep(400);
  phones.forEach(p => p.emit('slf:submit', { answers: { Stadt: 'Berlin' } }));
  await sleep(400);
  { const st = states[states.length - 1];
    if (st.slf && st.slf.phase === 'reveal') console.log('PASS SLF Auto-Reveal (alle abgegeben)');
    else console.log('BUG: SLF Auto-Reveal fehlgeschlagen, phase=' + (st.slf && st.slf.phase)); }
  tv.emit('slf:score'); await sleep(200);
  { const st = states[states.length - 1];
    if (st.slf && st.slf.phase === 'done') console.log('PASS SLF Auswertung');
    else console.log('BUG: SLF Auswertung, phase=' + (st.slf && st.slf.phase));
    const pts = st.slf && st.slf.scores ? st.slf.scores[phones[0].id] : null;
    tv.emit('slf:score'); await sleep(200); // Doppel-Auswerten
    const st2 = states[states.length - 1];
    const pts2 = st2.slf.scores[phones[0].id];
    if (pts2 === pts) console.log('PASS SLF Doppel-Auswertung ignoriert (' + pts + ' P bleibt)');
    else { console.log('BUG: SLF Punkte verdoppelt: ' + pts + ' → ' + pts2); process.exitCode = 1; } }
  // --- Bingo ---
  tv.emit('select-game', { game: 'bingo' }); await sleep(300);
  tv.emit('bingo:start'); await sleep(300);
  phones.forEach(p => p.emit('bingo:card')); await sleep(300);
  tv.emit('bingo:draw'); tv.emit('bingo:draw'); await sleep(300);
  phones[0].emit('bingo:claim'); await sleep(200);
  // --- Vier ---
  tv.emit('select-game', { game: 'vier' }); await sleep(300);
  phones[0].emit('vier:seat', { color: 'R' }); phones[1].emit('vier:seat', { color: 'Y' }); await sleep(300);
  await P(0, 'vier:drop', { col: 0 }); await P(1, 'vier:drop', { col: 1 });
  await P(0, 'vier:drop', { col: 0 }); await P(1, 'vier:drop', { col: 1 });
  await P(0, 'vier:drop', { col: 0 }); await P(1, 'vier:drop', { col: 1 });
  await P(0, 'vier:drop', { col: 0 }); await sleep(300);
  // --- select-game-Guard: gleiche Wahl soll nichts zurücksetzen ---
  { const before = JSON.stringify(states[states.length - 1].vier);
    tv.emit('select-game', { game: 'vier' }); await sleep(200);
    const after = JSON.stringify(states[states.length - 1].vier);
    if (before === after && states[states.length - 1].game === 'vier') console.log('PASS select-game-Guard (gleiche Wahl = kein Reset)');
    else { console.log('BUG: select-game gleiche Wahl hat das Spiel zurückgesetzt'); process.exitCode = 1; } }
  // --- Wölfe ---
  tv.emit('select-game', { game: 'wolf' }); await sleep(300);
  await emitP(tv, 'wolf:start'); await sleep(400);
  phones.forEach(p => p.emit('wolf:role')); await sleep(300);
  phones.forEach(p => p.emit('wolf:action', { target: phones[0].id })); await sleep(300);
  tv.emit('wolf:endnight'); await sleep(300);
  phones.forEach(p => p.emit('wolf:vote', { target: phones[0].id })); await sleep(300);
  tv.emit('wolf:endday'); await sleep(300);
  // --- Geheimworte ---
  tv.emit('select-game', { game: 'gw' }); await sleep(300);
  await emitP(tv, 'gw:start'); await sleep(400);
  phones[0].emit('gw:seat', { team: 'R' }); phones[1].emit('gw:seat', { team: 'B' }); await sleep(300);
  phones.forEach(p => p.emit('gw:key')); await sleep(300);
  await P(0, 'gw:hint', { word: 'Test', n: 2 }); await sleep(300);
  phones[3].emit('gw:guess', { idx: 0 }); await sleep(300);
  phones[3].emit('gw:pass'); await sleep(200);
  // --- Bluff (inkl. Reconnect-Chips-Test vorbereiten: Chips notieren) ---
  tv.emit('select-game', { game: 'bluff' }); await sleep(300);
  await emitP(tv, 'bluff:start'); await sleep(400);
  phones.forEach(p => p.emit('bluff:hand')); await sleep(300);
  for (let i = 0; i < 8; i++) {
    const st = states[states.length - 1];
    const tid = st.bluff && st.bluff.turnId;
    const who = [tv, ...phones].find(x => x.id === tid);
    if (!who || st.bluff.phase === 'done') break;
    await emitP(who, 'bluff:action', { act: 'call' }); await sleep(150);
  }
  // --- Malen ---
  tv.emit('select-game', { game: 'mr' }); await sleep(300);
  await emitP(tv, 'mr:start'); await sleep(400);
  phones.forEach(p => p.emit('mr:word')); await sleep(300);
  phones[0].emit('mr:stroke', { stroke: { c: '#dc2626', pts: [[10, 10], [50, 60]] } }); await sleep(300);
  phones[1].emit('mr:guess', { text: 'Nichts' }); await sleep(200);
  tv.emit('mr:end'); await sleep(300);
  // --- Würfel ---
  tv.emit('select-game', { game: 'wg' }); await sleep(300);
  await emitP(tv, 'wg:start'); await sleep(400);
  await P(0, 'wg:roll'); await sleep(200);
  await P(0, 'wg:hold', { idx: 0 }); await sleep(200);
  await P(0, 'wg:roll'); await sleep(200);
  await P(0, 'wg:score', { cat: 'chance' }); await sleep(300);
  // --- Wortverbot ---
  tv.emit('select-game', { game: 'wv' }); await sleep(300);
  await emitP(tv, 'wv:start'); await sleep(400);
  phones.forEach(p => p.emit('wv:card')); await sleep(300);
  const wvState = states[states.length - 1];
  const expl = [tv, ...phones].find(x => x.id === wvState.wv.explainerId);
  await emitP(expl, 'wv:next', { mode: 'right' }); await sleep(300);
  tv.emit('wv:endturn'); await sleep(300);
  // --- Zeitvideo (YouTube-Videos) ---
  tv.emit('select-game', { game: 'tl' }); await sleep(250);
  await emitP(tv, 'tl:start'); await sleep(300);
  phones.forEach(p => p.emit('tl:mine')); await sleep(200);
  tv.emit('tl:videoEnded'); await sleep(250);
  phones[0].emit('tl:place', { gap: 0 }); phones[1].emit('tl:place', { gap: 1 });
  phones[2].emit('tl:place', { gap: 0 }); phones[3].emit('tl:place', { gap: 0 });
  await sleep(350);
  tv.emit('tl:next'); await sleep(250);
  tv.emit('tl:videoEnded'); await sleep(250);
  phones.forEach(p => p.emit('tl:place', { gap: 0 })); await sleep(350);
  tv.emit('tl:next'); await sleep(250);
  { const st = states[states.length - 1];
    if (st.tl && st.tl.phase === 'done' && Object.keys(st.tl.scores).length === 4) console.log('PASS Zeitvideo bis done gespielt');
    else { console.log('BUG: Zeitvideo nicht bis done, phase=' + (st.tl && st.tl.phase)); process.exitCode = 1; } }
  // --- Airhockey ---
  tv.emit('select-game', { game: 'ah' }); await sleep(250);
  await P(0, 'ah:seat', { team: 'L' }); await P(1, 'ah:seat', { team: 'R' }); await sleep(250);
  await emitP(tv, 'ah:start', { target: 3 }); await sleep(200);
  { const st = states[states.length - 1];
    if (st.ah && st.ah.phase === 'count') console.log('PASS Airhockey Start (count)');
    else { console.log('BUG: Airhockey Start phase=' + (st.ah && st.ah.phase)); process.exitCode = 1; } }
  phones[0].emit('ah:move', { x: 80, y: 40 }); phones[1].emit('ah:move', { x: 120, y: 60 });
  await sleep(650); // Countdown 400 ms → play
  { const st = states[states.length - 1];
    if (st.ah && st.ah.phase === 'play') console.log('PASS Airhockey läuft (play)');
    else { console.log('BUG: Airhockey play phase=' + (st.ah && st.ah.phase)); process.exitCode = 1; } }
  // --- Heiße Kartoffel ---
  tv.emit('select-game', { game: 'hot' }); await sleep(250);
  await emitP(tv, 'hot:start'); await sleep(120);
  { const st = states[states.length - 1];
    if (st.hot && st.hot.phase === 'play') console.log('PASS Heiße Kartoffel gestartet');
    else { console.log('BUG: Hot nicht gestartet'); process.exitCode = 1; }
    const holder = phones.find(p => p.id === st.hot.holderId);
    if (holder) {
      const target = phones.find(p => p.id !== holder.id && p.id !== st.hostId);
      const r = await emitP(holder, 'hot:pass', { target: target.id });
      if (r.ok) console.log('PASS Heiße Kartoffel Weitergabe'); else { console.log('BUG: hot:pass ' + r.err); process.exitCode = 1; }
    } }
  for (let i = 0; i < 60; i++) { const st = states[states.length - 1]; if (st.hot && st.hot.phase === 'done') break; await sleep(100); }
  { const st = states[states.length - 1];
    if (st.hot && st.hot.phase === 'done') console.log('PASS Heiße Kartoffel bis Sieger');
    else { console.log('BUG: Hot nicht bis done, phase=' + (st.hot && st.hot.phase)); process.exitCode = 1; } }
  // --- Kreuz & Kreis ---
  tv.emit('select-game', { game: 'ttt' }); await sleep(250);
  phones[0].emit('ttt:seat', { mark: 'X' }); phones[1].emit('ttt:seat', { mark: 'O' }); await sleep(250);
  await P(0, 'ttt:move', { cell: 0 }); await P(1, 'ttt:move', { cell: 3 });
  await P(0, 'ttt:move', { cell: 1 }); await P(1, 'ttt:move', { cell: 4 });
  await P(0, 'ttt:move', { cell: 2 }); await sleep(250);
  { const st = states[states.length - 1];
    if (st.ttt && st.ttt.winner === 'X') console.log('PASS Kreuz & Kreis bis Sieg');
    else { console.log('BUG: TTT winner=' + (st.ttt && st.ttt.winner)); process.exitCode = 1; } }
  tv.emit('ttt:reset'); await sleep(200);
  // --- Flottenjagd ---
  tv.emit('select-game', { game: 'sea' }); await sleep(250);
  await P(0, 'sea:seat', { side: 'A' }); await P(1, 'sea:seat', { side: 'B' }); await sleep(200);
  await P(0, 'sea:random'); await sleep(150);
  await P(1, 'sea:random'); await sleep(250);
  { const st = states[states.length - 1];
    if (st.sea && st.sea.phase === 'play') console.log('PASS Flottenjagd startet (play)');
    else { console.log('BUG: Sea phase=' + (st.sea && st.sea.phase)); process.exitCode = 1; }
    const shooter = st.sea.turn === 'A' ? phones[0] : phones[1];
    const r = await emitP(shooter, 'sea:shoot', { cell: 0 }); await sleep(200);
    if (r.ok) console.log('PASS Flottenjagd Schuss'); else { console.log('BUG: sea:shoot ' + r.err); process.exitCode = 1; } }
  // --- Maulwurf-Alarm ---
  tv.emit('select-game', { game: 'mole' }); await sleep(250);
  await emitP(tv, 'mole:start'); await sleep(250);
  { const st = states[states.length - 1];
    if (st.mole && st.mole.phase === 'play') console.log('PASS Maulwurf-Alarm gestartet');
    else { console.log('BUG: Mole nicht gestartet'); process.exitCode = 1; } }
  await sleep(1100);
  { const st = states[states.length - 1];
    if (st.mole && st.mole.phase === 'done') console.log('PASS Maulwurf-Alarm bis Rundenende');
    else { console.log('BUG: Mole nicht done, phase=' + (st.mole && st.mole.phase)); process.exitCode = 1; } }
  // --- Kick + Offline-Zustände ---
  { const st = states[states.length - 1];
    const me = st.bluff.players.find(p => p.id === phones[2].id);
    global.__chipsBefore = me ? me.chips : null; }
  await emitP(tv, 'host:kick', { playerId: phones[3].id }); await sleep(300);
  phones[2].io.engine.close(); await sleep(700); // offline-Punkt
  const re = await emitP(io(U), 'join-room', { code, name: 'Caro', pid: 'pCaro', avatar: '🐼' }); await sleep(300);
  { const st = re.state || states[states.length - 1];
    const caro = st.players.find(p => p.name === 'Caro');
    if (caro && st.bluff) {
      const me = st.bluff.players.find(p => p.id === caro.id);
      const before = global.__chipsBefore;
      if (me && me.chips === before) console.log('PASS Bluff-Chips über Reconnect gerettet (' + before + ')');
      else console.log('BUG: Bluff-Chips nach Reconnect: vorher=' + before + ' nachher=' + (me ? me.chips : 'fehlt'));
    } }

  // ------- Alle gefangenen States durch React-Renderer -------
  let fail = 0, checked = 0;
  const BAD = /undefined|NaN|\[object Object\]/;
  const renderOne = (kind, sockId, st, idx) => {
    try {
      const out = kind === 'tv'
        ? renderTv(st, { code: st.code })
        : renderPlay(st, sockId, { priv: {} });
      if (BAD.test(out)) {
        const m = out.match(/.{0,60}(undefined|NaN|\[object Object\]).{0,30}/);
        console.log('MIST', kind, '#' + idx, st.game, (m || ['?'])[0]);
        fail++;
      }
      checked++;
    } catch (e) {
      console.log('CRASH', kind, '#' + idx, st.game, 'sock=' + String(sockId).slice(0, 8), e.message);
      fail++;
    }
  };
  const uniq = [];
  const seen = new Set();
  for (const st of states) {
    const k = JSON.stringify(st);
    if (!seen.has(k)) { seen.add(k); uniq.push(st); }
  }
  console.log('Abgespielt:', states.length, 'Broadcasts →', uniq.length, 'einzigartige States');
  // TV-Sicht + 2 Phone-Sichten (Anna=phones[0], Ben=phones[1])
  uniq.forEach((st, i) => {
    renderOne('tv', tv.id, st, i);
    renderOne('play', phones[0].id, st, i);
    renderOne('play', phones[1].id, st, i);
  });
  console.log(fail ? `FAIL: ${fail} Render-Fehler (von ${checked})` : `OK: ${checked} Render-Pfade sauber (echte Server-States)`);
  [tv, ...phones, re].forEach(x => { try { x.close(); } catch (e) {} });
  server.close();
  console.log('DONE-EXIT');
  process.exit(fail || process.exitCode ? 1 : 0);
}
main().catch(e => { console.log('E2E-FAIL:', e.message); process.exit(1); });
