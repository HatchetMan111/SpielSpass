'use strict';
/* E2E für Zeitvideo (tl): Server in-process, echte Sockets.
   Prüft: kein Spoiler vor reveal, Einordnen richtig/falsch, Auto-Reveal, Timeout,
   Reconnect, Spät-Einsteiger, Offline blockiert nicht, erzwungene Auflösung,
   Endstand, Admin-API (Links/Anker/Beispiele). */
const fs = require('fs');
const os = require('os');
const path = require('path');

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-tl-'));
process.env.PORT = '8451';
process.env.HOST = '127.0.0.1';
process.env.PARTYPLAY_DATA = dataDir;
process.env.TL_PLACE_MS = '900';

const { server } = require('../server.js');
const content = require('../server/content.js');
const { io } = require('socket.io-client');

const U = 'http://127.0.0.1:8451';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fail = 0;
const ok = (cond, label, detail) => {
  if (cond) console.log('PASS ' + label);
  else { fail++; console.log('FAIL ' + label + (detail ? ' – ' + detail : '')); }
};
const emitP = (s, ev, d) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('ACK timeout ' + ev)), 6000);
  const a = (r) => { clearTimeout(t); res(r); };
  if (d === undefined) s.emit(ev, a); else s.emit(ev, d, a);
});
const connect = (listener) => new Promise((res) => {
  const s = io(U);
  if (listener) s.on('state', listener);
  s.on('connect', () => res(s));
});
const mine = (sock) => new Promise((res) => {
  const t = setTimeout(() => res(null), 2000);
  sock.once('tl:you', (d) => { clearTimeout(t); res(d); });
  sock.emit('tl:mine');
});
const lastState = (states) => states[states.length - 1];

async function main() {
  // Deterministischer Test-Inhalt: Anker 1963/2010, Videos 1980/2000/2020
  content.save({
    anchors: [{ year: 1963, title: 'Bundesliga' }, { year: 2010, title: 'WM' }],
    videos: [
      { id: 'aaaaaaaaaaa', videoId: 'aaaaaaaaaaa', title: 'Tor A', year: 1980, active: true },
      { id: 'bbbbbbbbbbb', videoId: 'bbbbbbbbbbb', title: 'Tor B', year: 2000, active: true },
      { id: 'ccccccccccc', videoId: 'ccccccccccc', title: 'Tor C', year: 2020, active: true },
    ],
  });

  const states = [];
  const tv = await connect(s => states.push(s));
  const { code } = await emitP(tv, 'create-room', { name: 'TV', game: 'quiz', pid: 'tv1', avatar: '📺' });
  await emitP(tv, 'join-room', { code, name: 'TV', pid: 'tv1', avatar: '📺' });
  let p1 = await connect(s => states.push(s));
  let p2 = await connect(s => states.push(s));
  await emitP(p1, 'join-room', { code, name: 'Anna', pid: 'p1', avatar: '🦊' });
  await emitP(p2, 'join-room', { code, name: 'Ben', pid: 'p2', avatar: '🐼' });

  // --- Start: Deck-Reihenfolge mit Math.random=0 deterministisch: 2000, 2020, 1980 ---
  const origRandom = Math.random;
  Math.random = () => 0;
  let r = await emitP(tv, 'tl:start');
  Math.random = origRandom;
  await sleep(150);
  ok(r && r.ok, 'tl:start ok');
  let st = lastState(states);
  ok(st.game === 'tl' && st.tl && st.tl.phase === 'video' && st.tl.round === 0 && st.tl.total === 3, 'Start in Phase video, 3 Runden');
  ok(!JSON.stringify(st.tl).includes('"Tor B"') && !JSON.stringify(st.tl).includes('2000') && st.tl.resolution === null, 'Kein Spoiler vor reveal (Titel/Jahr fehlen)');
  ok(st.tl.videoId === 'bbbbbbbbbbb', 'Runde 1 zeigt Video B');

  // --- Private Timeline ---
  let you = await mine(p1);
  ok(you && you.timeline && you.timeline.length === 2 && you.timeline[0].year === 1963 && you.timeline[1].year === 2010, 'Private Timeline startet mit 2 Ankerkarten');
  ok(you && you.submission === null && you.result === null && you.score === 0, 'Private Daten: keine Abgabe, 0 Punkte');

  // --- Falsche Phase / ungültige Platzierung ---
  { const rr = await emitP(p1, 'tl:place', { gap: 1 }); ok(rr && !rr.ok, 'tl:place in Phase video abgelehnt'); }
  tv.emit('tl:videoEnded');
  await sleep(150);
  st = lastState(states);
  ok(st.tl.phase === 'placing' && st.tl.needed === 2, 'videoEnded → placing (2 Spieler nötig)');
  { const rr = await emitP(p1, 'tl:place', { gap: 99 }); ok(rr && !rr.ok, 'Ungültige Position 99 abgelehnt'); }
  { const rr = await emitP(p1, 'tl:place', { gap: 1.5 }); ok(rr && !rr.ok, 'Ungültige Position 1.5 abgelehnt'); }
  { const rr = await emitP(tv, 'tl:place', { gap: 1 }); ok(rr && !rr.ok, 'TV/Host darf nicht einordnen'); }

  // --- Runde 1: Anna richtig (Lücke 1), Ben falsch (Lücke 0) → Auto-Reveal ---
  r = await emitP(p1, 'tl:place', { gap: 1 });
  ok(r && r.ok, 'Anna platziert (Lücke 1)');
  { const rr = await emitP(p1, 'tl:place', { gap: 1 }); ok(rr && !rr.ok, 'Doppelte Abgabe abgelehnt'); }
  ok(lastState(states).tl.phase === 'placing', 'Wartet noch auf Ben');
  r = await emitP(p2, 'tl:place', { gap: 0 });
  ok(r && r.ok, 'Ben platziert (Lücke 0)');
  await sleep(200);
  st = lastState(states);
  ok(st.tl.phase === 'reveal', 'Alle abgegeben → Auto-Reveal');
  ok(st.tl.resolution && st.tl.resolution.year === 2000 && st.tl.resolution.title === 'Tor B', 'Reveal zeigt Jahr 2000 + Titel');
  { const r1 = (st.tl.results || []).find(x => x.id === p1.id);
    const r2 = (st.tl.results || []).find(x => x.id === p2.id);
    ok(r1 && r1.ok && r1.points === 100 && r2 && !r2.ok && r2.points === 0, 'Ergebnisse: Anna richtig +100, Ben falsch 0'); }
  ok(st.tl.scores[p1.id] === 100 && st.tl.scores[p2.id] === 0, 'Punktestand 100:0');
  you = await mine(p1);
  ok(you && you.result && you.result.ok && you.score === 100 && you.timeline.length === 3 && you.timeline[1].year === 2000, 'Private Timeline nach Reveal enthält die Karte an richtiger Stelle');
  you = await mine(p2);
  ok(you && !you.result.ok && you.timeline.length === 3 && you.timeline[1].year === 2000, 'Karte wird auch bei falscher Schätzung richtig eingefügt');

  // --- Runde 2: 2020 (Lücke 3); Ben richtig, Anna falsch ---
  tv.emit('tl:next'); await sleep(150);
  st = lastState(states);
  ok(st.tl.phase === 'video' && st.tl.round === 1 && st.tl.videoId === 'ccccccccccc', 'Weiter → Runde 2 (Video C)');
  ok(st.tl.resolution === null, 'Reveal-Infos wieder versteckt');
  tv.emit('tl:videoEnded'); await sleep(150);
  p1.emit('tl:place', { gap: 0 }); p2.emit('tl:place', { gap: 3 }); await sleep(200);
  st = lastState(states);
  ok(st.tl.phase === 'reveal' && st.tl.resolution.year === 2020, 'Runde 2 Reveal 2020');
  ok(st.tl.scores[p1.id] === 100 && st.tl.scores[p2.id] === 100, 'Runde 2: Anna falsch, Ben richtig → 100:100');

  // --- Reconnect: Ben kurz offline, Gleiches Gerät (pid) kommt zurück ---
  p2.io.engine.close();
  await sleep(400);
  const p2b = await connect(s => states.push(s));
  const re = await emitP(p2b, 'join-room', { code, name: 'Ben', pid: 'p2', avatar: '🐼' });
  ok(re && re.ok && re.relinked, 'Reconnect mit gleicher PID relinkt');
  you = await mine(p2b);
  ok(you && you.timeline && you.timeline.length === 4 && you.score === 100, 'Timeline + Punkte überleben Reconnect');
  p2 = p2b;

  // --- Spät-Einsteiger: Caro kommt während der Auflösung dazu und erbt die Zeitlinie ---
  const p3 = await connect(s => states.push(s));
  const j3 = await emitP(p3, 'join-room', { code, name: 'Caro', pid: 'p3', avatar: '🐸' });
  ok(j3 && j3.ok, 'Spät-Einsteiger kann mitten im Spiel beitreten');
  you = await mine(p3);
  ok(you && you.timeline && you.timeline.length === 4 && you.score === 0, 'Spät-Einsteiger bekommt dieselbe Zeitlinie (4 Karten)');

  // --- Runde 3: 1980 (Lücke 1); Anna + Caro richtig, Ben falsch → 200:100, danach done ---
  tv.emit('tl:next'); await sleep(150);
  ok(lastState(states).tl.round === 2 && lastState(states).tl.videoId === 'aaaaaaaaaaa', 'Runde 3 zeigt Video A');
  tv.emit('tl:videoEnded'); await sleep(150);
  p1.emit('tl:place', { gap: 1 }); p2.emit('tl:place', { gap: 2 }); p3.emit('tl:place', { gap: 1 }); await sleep(250);
  st = lastState(states);
  ok(st.tl.phase === 'reveal' && st.tl.resolution.year === 1980, 'Runde 3 Reveal 1980');
  ok(st.tl.scores[p1.id] === 200 && st.tl.scores[p2.id] === 100 && st.tl.scores[p3.id] === 100, 'Endstand 200:100 (Caro 100)');
  you = await mine(p3);
  ok(you && you.timeline.length === 5 && you.score === 100 && you.result && you.result.ok, 'Caro: Timeline + richtige Einordnung mitten im Spiel');
  p3.io.engine.close(); await sleep(250);
  tv.emit('tl:next'); await sleep(150);
  st = lastState(states);
  ok(st.tl.phase === 'done' && st.tl.scores[p1.id] === 200, 'Nach letzter Runde: Phase done');

  // --- Timeout: niemand ordnet ein → nach TL_PLACE_MS automatisch Reveal ---
  Math.random = () => 0;
  await emitP(tv, 'tl:start');
  Math.random = origRandom;
  await sleep(120);
  ok(lastState(states).tl.scores[p1.id] === 0 && lastState(states).tl.round === 0, 'Neustart setzt Punkte/Runden zurück');
  tv.emit('tl:videoEnded');
  await sleep(200);
  ok(lastState(states).tl.phase === 'placing', 'Timeout-Test: placing läuft');
  await sleep(1000);
  st = lastState(states);
  ok(st.tl.phase === 'reveal' && st.tl.resolution.year === 2000, 'Timeout → automatisches Reveal');
  ok(st.tl.results.every(x => !x.ok && x.points === 0), 'Timeout: keine Punkte ohne Abgabe');

  // --- Offline blockiert nicht: Anna ordnet ein, Ben geht offline → Reveal ---
  tv.emit('tl:next'); await sleep(150);
  tv.emit('tl:videoEnded'); await sleep(150);
  p1.emit('tl:place', { gap: 0 }); await sleep(80);
  ok(lastState(states).tl.phase === 'placing', 'Wartet auf Ben (online)');
  p2.io.engine.close();
  await sleep(350);
  st = lastState(states);
  ok(st.tl.phase === 'reveal', 'Offline-Spieler blockiert Reveal nicht');

  // --- Host erzwingt Auflösung (tl:revealNow) ---
  tv.emit('tl:next'); await sleep(150);
  tv.emit('tl:videoEnded'); await sleep(150);
  ok(lastState(states).tl.phase === 'placing', 'Neue Runde: placing läuft');
  tv.emit('tl:revealNow'); await sleep(200);
  st = lastState(states);
  ok(st.tl.phase === 'reveal' && st.tl.resolution.year === 1980, 'tl:revealNow erzwingt Auflösung');
  { const r1 = (st.tl.results || []).find(x => x.id === p1.id);
    ok(r1 && !r1.ok && r1.gap === null, 'Erzwungene Auflösung: keine Abgabe → 0 Punkte'); }

  // --- Admin-API ---
  const j = async (method, url, body) => {
    const res = await fetch(U + url, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let js = null; try { js = await res.json(); } catch (e) {}
    return { status: res.status, js };
  };
  { const a = await j('GET', '/api/videos');
    ok(a.status === 200 && a.js.ok && a.js.videos.length === 3 && a.js.anchors.length === 2, 'Admin-API: Video-Liste + Anker ladbar');
    ok(Array.isArray(a.js.examples) && a.js.examples.length === 5 && a.js.examples.every(e => e.videoId && e.year && e.title), 'Admin-API: 5 Beispiel-Videos enthalten'); }
  { const a = await j('POST', '/api/videos', { url: 'kein-link', year: 1999 });
    ok(a.status === 400 && !a.js.ok, 'Admin-API: ungültiger Link abgelehnt'); }
  { const a = await j('POST', '/api/videos', { url: 'https://youtu.be/ddddddddddd', year: 2000, title: 'Doppelt' });
    ok(a.status === 400 && /vergeben/.test(a.js.err || ''), 'Admin-API: doppeltes Jahr abgelehnt'); }
  { const a = await j('POST', '/api/videos', { url: 'https://youtu.be/ddddddddddd', year: 2025, title: 'Tor D', start: '00:10', end: '00:40' });
    ok(a.status === 200 && a.js.ok && a.js.video.id === 'ddddddddddd' && a.js.video.start === 10 && a.js.video.end === 40, 'Admin-API: Video mit Start/Ende angelegt'); }
  { const a = await j('POST', '/api/videos', { url: 'https://www.youtube.com/watch?v=eeeeeeeeeee', year: 1970, title: 'Tor E' });
    ok(a.status === 200 && a.js.ok, 'Admin-API: watch-URL akzeptiert'); }
  { const a = await j('PUT', '/api/anchors', { anchors: [{ year: 1963, title: 'Bundesliga' }] });
    ok(a.status === 200 && a.js.ok && a.js.data.anchors.length === 1, 'Admin-API: eine Ankerkarte erlaubt'); }
  { const a = await j('PUT', '/api/anchors', { anchors: [{ year: 1980, title: 'Kollision' }] });
    ok(a.status === 400, 'Admin-API: Anker-Jahr mit Video-Kollision abgelehnt'); }
  { const a = await j('PUT', '/api/anchors', { anchors: [{ year: 1963, title: 'Bundesliga' }, { year: 2010, title: 'WM' }] });
    ok(a.status === 200 && a.js.ok, 'Admin-API: Anker speichern ok'); }
  { const a = await j('DELETE', '/api/videos/ddddddddddd');
    ok(a.status === 200 && a.js.ok && a.js.data.videos.length === 4, 'Admin-API: Video löschen ok'); }
  { const a = await j('POST', '/api/videos', { url: 'https://youtu.be/fffffffffff', year: 2026, title: 'Neu' });
    ok(a.status === 200 && a.js.ok, 'Admin-API: Anlegen nach Löschen ok'); }
  { const a = await j('POST', '/api/videos', { url: 'https://www.youtube.com/watch?v=nOcDftgR5UQ', title: 'Apollo 11: Landung auf dem Mond', year: 1969, start: 0, end: 0 });
    ok(a.status === 200 && a.js.ok && a.js.video.id === 'nOcDftgR5UQ', 'Admin-API: Beispiel-Video übernehmbar'); }
  { const a = await j('POST', '/api/videos', { url: 'https://www.youtube.com/watch?v=nOcDftgR5UQ', title: 'Doppelt', year: 2027 });
    ok(a.status === 400 && /schon in der Liste/.test(a.js.err || ''), 'Admin-API: Beispiel nicht doppelt übernehmbar'); }
  { const a = await j('POST', '/api/videos', { url: 'https://www.youtube.com/watch?v=ggggggggggg', title: 'Jahr belegt', year: 1969 });
    ok(a.status === 400 && /vergeben/.test(a.js.err || ''), 'Admin-API: Beispiel-Jahr belegt abgelehnt'); }

  [tv, p1, p2].forEach(s => { try { s.close(); } catch (e) {} });
  server.close();
  try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (e) {}
  console.log(fail ? `FAIL: ${fail} Prüfungen fehlgeschlagen` : 'OK: Zeitvideo-Tests komplett grün');
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.log('TIMELINE-FAIL:', e && e.stack || e); process.exit(1); });
