'use strict';
/* Airhockey-Tests: Physik-Einheiten (Track, Bande, Schläger, Tor, Sieg) +
   Socket-E2E (Teams, Start, Countdown, Live-Snapshots, Schläger-Clamp, Tor/Sieg,
   Reconnect) – Server in-process, echte Sockets. */
process.env.PORT = '8472';
process.env.HOST = '127.0.0.1';
process.env.AH_COUNT_MS = '350';
process.env.AH_GOAL_MS = '220';

const { server, rooms, ahNew, ahStep, ahSnap } = require('../server.js');
const { io } = require('socket.io-client');
const U = 'http://127.0.0.1:8472';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fail = 0;
const ok = (cond, label, detail) => {
  if (cond) console.log('PASS ' + label);
  else { fail++; console.log('FAIL ' + label + (detail ? ' – ' + detail : '')); }
};
const emitP = (s, ev, d) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('ACK ' + ev)), 6000);
  const a = (r) => { clearTimeout(t); res(r); };
  if (d === undefined) s.emit(ev, a); else s.emit(ev, d, a);
});
const waitState = (s, cond, ms = 5000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('STATE timeout')), ms);
  const h = (st) => { try { if (cond(st)) { clearTimeout(t); s.off('state', h); res(st); } } catch (e) {} };
  s.on('state', h);
});

function fakeGame() {
  const room = { code: null, players: new Map(), ah: ahNew() };
  const a = room.ah;
  a.round = 1; a.teams.L = ['a']; a.teams.R = ['b']; a.target = 7;
  a.paddles = {
    a: { x: 24, y: 50, tx: 24, ty: 50, vx: 0, vy: 0, team: 'L' },
    b: { x: 176, y: 50, tx: 176, ty: 50, vx: 0, vy: 0, team: 'R' },
  };
  return room;
}

async function unitTests() {
  // Countdown → Anstoß
  { const room = fakeGame(), a = room.ah;
    a.phase = 'count'; a.countEndsAt = 0;
    ahStep(room, 0.02);
    ok(a.phase === 'play' && Math.hypot(a.puck.vx, a.puck.vy) > 50, 'count → play mit Puck-Anstoß'); }
  // Bande prallt ab
  { const room = fakeGame(), a = room.ah;
    a.phase = 'play'; a.puck = { x: 50, y: 1, vx: 0, vy: -120 };
    ahStep(room, 0.02);
    ok(a.phase === 'play' && a.puck.y >= 3.2 - 0.01 && a.puck.vy > 0, 'Bande oben reflektiert Puck'); }
  // Schläger trifft Puck
  { const room = fakeGame(), a = room.ah;
    a.phase = 'play'; a.puck = { x: 36, y: 50, vx: -40, vy: 0 };
    a.paddles.a.tx = 60; // Schläger fährt nach rechts in den Puck
    ahStep(room, 0.02);
    ok(a.puck.vx > 60, 'Schläger-Schuss beschleunigt Puck nach rechts', 'vx=' + a.puck.vx.toFixed(1)); }
  // Schläger bleibt in eigener Hälfte
  { const room = fakeGame(), a = room.ah;
    a.phase = 'count'; a.countEndsAt = Date.now() + 5000;
    a.paddles.a.tx = 190; a.paddles.a.ty = 150;
    for (let i = 0; i < 40; i++) ahStep(room, 0.02);
    ok(a.paddles.a.x <= 100 - 5.8 + 0.01 && a.paddles.a.y <= 100 - 5.8 + 0.01, 'Schläger bleibt in eigener Hälfte + im Feld'); }
  // Tor für R (linkes Tor)
  { const room = fakeGame(), a = room.ah;
    a.phase = 'play'; a.puck = { x: 2.5, y: 50, vx: -150, vy: 0 };
    ahStep(room, 0.02);
    ok(a.phase === 'goal' && a.score.R === 1 && a.goalFor === 'R' && a.score.L === 0, 'Tor links zählt für Team R'); }
  // Kein Tor außerhalb der Toröffnung
  { const room = fakeGame(), a = room.ah;
    a.phase = 'play'; a.puck = { x: 2.5, y: 10, vx: -150, vy: 0 };
    ahStep(room, 0.02);
    ok(a.phase === 'play' && a.score.R === 0 && a.puck.vx > 0, 'Bande neben dem Tor reflektiert (kein Tor)'); }
  // Tor → Countdown mit zurückgesetzten Positionen
  { const room = fakeGame(), a = room.ah;
    a.phase = 'goal'; a.goalFor = 'L'; a.score.L = 1; a.goalUntil = 0;
    a.paddles.a.x = 80; a.paddles.a.y = 10;
    ahStep(room, 0.02);
    ok(a.phase === 'count' && a.paddles.a.x === 24 && a.paddles.a.y === 50 && a.puck.x === 100, 'Nach Tor: Countdown + Positionen zurück'); }
  // Ziel erreicht → done + Gewinner
  { const room = fakeGame(), a = room.ah;
    a.phase = 'goal'; a.goalFor = 'L'; a.score.L = 7; a.target = 7; a.goalUntil = 0;
    ahStep(room, 0.02);
    ok(a.phase === 'done' && a.winner === 'L', 'Zieltreffer → done + Gewinner'); }
  // Snapshot-Format
  { const room = fakeGame(), a = room.ah;
    a.phase = 'play'; const s = ahSnap(room);
    ok(Array.isArray(s.puck) && Array.isArray(s.paddles.a) && s.paddles.a[2] === 'L' && s.score[0] === 0, 'Snapshot kompakt (puck/paddles/score)'); }
}

async function socketTests() {
  if (!server.listening) await new Promise(r => server.once('listening', r));
  const tv = io(U); let cur = null; tv.on('state', s => cur = s);
  const snaps = [];
  await new Promise(r => tv.on('connect', r));
  const { code } = await emitP(tv, 'create-room', { name: 'TV', game: 'ah', pid: 't1', avatar: '📺' });
  tv.on('ah', s => snaps.push(s));
  const mk = async (nm, pid) => {
    const p = io(U); await new Promise(r => p.on('connect', r));
    await emitP(p, 'join-room', { code, name: nm, pid, avatar: '🐼' });
    p.on('ah', s => snaps.push(s));
    return p;
  };
  const p1 = await mk('Lena', 'p1'), p2 = await mk('Ben', 'p2'), p3 = await mk('Caro', 'p3');
  await sleep(150);
  ok(cur && cur.game === 'ah' && cur.ah && cur.ah.phase === 'lobby', 'Raum startet mit Airhockey-Lobby');
  // Team wählen
  { const r = await emitP(p1, 'ah:seat', { team: 'L' }); if (!r.ok) throw new Error('seat L: ' + r.err); }
  await emitP(p2, 'ah:seat', { team: 'R' });
  await sleep(150);
  ok(cur.ah.teams.L.includes(p1.id) && cur.ah.teams.R.includes(p2.id) && cur.ah.paddles[p1.id], 'Teams + Schläger beim Seaten angelegt');
  // Ein Spieler allein reicht nicht (zweiter Raum)
  {
    const tv2 = io(U); await new Promise(r => tv2.on('connect', r));
    const r2 = await emitP(tv2, 'create-room', { name: 'TV', game: 'ah', pid: 't2', avatar: '📺' });
    const q = io(U); await new Promise(r => q.on('connect', r));
    await emitP(q, 'join-room', { code: r2.code, name: 'Solo', pid: 'pq', avatar: '🐼' });
    const r = await emitP(tv2, 'ah:start', {});
    ok(!r.ok && /Mind\. 2/.test(r.err || ''), 'Start mit 1 Spieler wird abgelehnt', r.err || 'ok');
    tv2.close(); q.close();
  }
  // Start: dritter Spieler wird automatisch zugeteilt, Countdown läuft
  { const pStart = waitState(tv, s => s.ah && s.ah.phase === 'count', 3000);
    const r = await emitP(tv, 'ah:start', { target: 1 });
    if (!r.ok) throw new Error('ah:start: ' + r.err);
    const st = await pStart;
    ok(st.ah.teams.L.length + st.ah.teams.R.length === 3 && st.ah.teams.L.length > 0 && st.ah.teams.R.length > 0, 'Start: 3 Spieler auf beide Teams verteilt');
    ok(st.ah.score[0] === 0 && st.ah.score[1] === 0 && st.ah.round === 1, 'Start: Score 0, Runde 1'); }
  // Countdown → play + Live-Snapshots
  await waitState(tv, s => s.ah && s.ah.phase === 'play', 3000);
  ok(cur.ah.phase === 'play', 'Countdown endet in Phase play');
  const n0 = snaps.length;
  await sleep(250);
  ok(snaps.length > n0 + 3, 'Live-Snapshots kommen (~50/s)', 'neu=' + (snaps.length - n0));
  { const last = snaps[snaps.length - 1];
    ok(last && last.phase === 'play' && Array.isArray(last.puck) && !('teams' in last), 'Snapshot enthält Puck/Phase, keine Teams'); }
  // Schläger bewegen + Clamp auf eigene Hälfte
  { const before = snaps[snaps.length - 1];
    p1.emit('ah:move', { x: 190, y: 50 }); // absichtlich in die gegnerische Hälfte
    await sleep(350);
    const after = snaps[snaps.length - 1];
    const b = before.paddles[p1.id], a = after.paddles[p1.id];
    ok(a && a[0] <= 100 - 5.8 + 0.05, 'Schläger-Clamp: bleibt in linker Hälfte', 'x=' + (a && a[0]));
    ok(Math.abs(a[0] - b[0]) > 20, 'Schläger bewegt sich zum Ziel', 'vorher=' + (b && b[0]) + ' nachher=' + (a && a[0])); }
  // Tor + Sieg (target=1) über die echte Physik
  { const room = rooms.get(code);
    room.ah.puck = { x: 2.5, y: 50, vx: -150, vy: 0 };
    const st = await waitState(tv, s => s.ah && s.ah.phase === 'done', 4000);
    ok(st.ah.winner === 'R' && st.ah.score[1] === 1 && st.ah.score[0] === 0, 'Tor linkes Tor → Team R gewinnt bei target=1');
    await sleep(120);
    const last = snaps[snaps.length - 1];
    ok(last && last.phase === 'done' && last.winner === 'R', 'Done-Snapshot kommt beim Sieg');
    ok(room.ah.timer === null, 'Tick-Loop stoppt nach dem Sieg'); }
  // Neues Spiel nach Sieg: Score zurück, neue Runde
  { const pStart = waitState(tv, s => s.ah && s.ah.phase === 'count' && s.ah.round === 2, 3000);
    const r = await emitP(tv, 'ah:start', { target: 2 });
    if (!r.ok) throw new Error('Neustart: ' + r.err);
    const st = await pStart;
    ok(st.ah.score[0] === 0 && st.ah.score[1] === 0 && st.ah.target === 2, 'Neues Spiel setzt Score zurück'); }
  // Reconnect: Team + Schläger wandern mit neuer Socket-ID um
  { const oldId = p2.id;
    p2.io.engine.close(); await sleep(250);
    const re = io(U); await new Promise(r => re.on('connect', r));
    const r = await emitP(re, 'join-room', { code, name: 'Ben', pid: 'p2', avatar: '🐼' });
    await sleep(150);
    ok(r.ok && r.state.ah.teams.R.includes(re.id) && !r.state.ah.teams.R.includes(oldId) && r.state.ah.paddles[re.id], 'Reconnect: Team + Schläger umgezogen', JSON.stringify(r.state.ah.teams.R));
    re.close(); }

  for (const x of [tv, p1, p3]) try { x.close(); } catch (e) {}
  server.close();
}

async function main() {
  await unitTests();
  await socketTests();
  console.log(fail ? `FAIL: ${fail}` : 'ALLE AIRHOCKEY-TESTS OK');
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.log('AIRHOCKEY-FAIL:', e && e.stack || e); process.exit(1); });
