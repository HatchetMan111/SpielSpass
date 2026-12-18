'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-regressions-'));
process.env.PORT = '8452';
process.env.HOST = '127.0.0.1';
process.env.PARTYPLAY_DATA = dataDir;
process.env.TL_PLACE_MS = '500';

const { server } = require('../server.js');
const content = require('../server/content.js');
const { io } = require('socket.io-client');
const U = 'http://127.0.0.1:8452';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0;

function check(cond, label, detail) {
  if (cond) console.log('PASS ' + label);
  else { fail++; console.log('FAIL ' + label + (detail ? ' – ' + detail : '')); }
}

function throws(fn) {
  try { fn(); return false; } catch (e) { return true; }
}

function emitP(sock, ev, data) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('ACK timeout ' + ev)), 5000);
    const ack = result => { clearTimeout(timer); resolve(result); };
    if (data === undefined) sock.emit(ev, ack);
    else sock.emit(ev, data, ack);
  });
}

function connect(listener) {
  return new Promise((resolve, reject) => {
    const sock = io(U);
    const timer = setTimeout(() => reject(new Error('Connect timeout')), 5000);
    if (listener) sock.on('state', listener);
    sock.on('connect', () => { clearTimeout(timer); resolve(sock); });
  });
}

function nextState(sock, predicate, ms = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { sock.off('state', handler); reject(new Error('State timeout')); }, ms);
    const handler = state => {
      if (!predicate(state)) return;
      clearTimeout(timer); sock.off('state', handler); resolve(state);
    };
    sock.on('state', handler);
  });
}

function privateValue(sock, requestEvent, responseEvent) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Private event timeout ' + responseEvent)), 3000);
    sock.once(responseEvent, value => { clearTimeout(timer); resolve(value); });
    sock.emit(requestEvent);
  });
}

async function testContentAndClient() {
  const env = { ...process.env };
  delete env.PARTYPLAY_DATA;
  try {
    execFileSync(process.execPath, ['-e', "const path=require('path');const c=require('./server/content.js');if(c.DATA_DIR!==path.join(process.cwd(),'data'))throw new Error(c.DATA_DIR);"], { cwd: root, env, stdio: 'pipe' });
    check(true, 'Video-Standardverzeichnis liegt im Projekt-root/data');
  } catch (e) { check(false, 'Video-Standardverzeichnis liegt im Projekt-root/data', e.message); }

  const migrationDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-migration-'));
  try {
    fs.mkdirSync(path.join(migrationDir, 'server', 'data'), { recursive: true });
    fs.copyFileSync(path.join(root, 'server', 'content.js'), path.join(migrationDir, 'server', 'content.js'));
    fs.writeFileSync(path.join(migrationDir, 'server', 'data', 'videos.json'), JSON.stringify({
      anchors: [{ year: 1963, title: 'Anker' }],
      videos: [{ id: 'aaaaaaaaaaa', videoId: 'aaaaaaaaaaa', title: 'Legacy', year: 2000, active: true }],
    }));
    execFileSync(process.execPath, ['-e', "const fs=require('fs'),path=require('path'),c=require(process.argv[1]);const d=c.load();const file=path.join(path.dirname(process.argv[1]),'..','data','videos.json');if(d.videos[0].title!=='Legacy'||!fs.existsSync(file))throw new Error('Migration fehlgeschlagen');", path.join(migrationDir, 'server', 'content.js')], { env, stdio: 'pipe' });
    check(true, 'Vorhandene Videos aus server/data werden migriert');
  } catch (e) { check(false, 'Vorhandene Videos aus server/data werden migriert', e.message); }
  finally { fs.rmSync(migrationDir, { recursive: true, force: true }); }

  check(content.parseTime('01:02:03', 'Zeit') === 3723, 'hh:mm:ss wird korrekt um gerechnet');
  for (const value of ['01:60:00', '01:00:60', '9'.repeat(100)]) {
    check(throws(() => content.parseTime(value, 'Zeit')), 'Ungültige Zeit abgelehnt: ' + value.slice(0, 24));
  }
  check(throws(() => content.setAnchors([{ year: '1963junk', title: 'Anker' }])), 'Anker-Jahr mit angehängten Zeichen abgelehnt');

  content.save({
    anchors: [{ year: 1963, title: 'Bundesliga' }, { year: 2010, title: 'WM' }],
    videos: [{ id: 'aaaaaaaaaaa', videoId: 'aaaaaaaaaaa', title: 'Alter Titel', year: 2000, active: true }],
  });
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => ({ title: 'Neuer Titel' }) });
  try {
    const updated = await content.updateVideo('aaaaaaaaaaa', { url: 'bbbbbbbbbbb', year: 2000 });
    check(updated.video.videoId === 'bbbbbbbbbbb' && updated.video.title === 'Neuer Titel', 'Video-ID-Wechsel aktualisiert den Titel');
  } finally { global.fetch = originalFetch; }

  const lib = await import('../client/src/lib.js');
  const expected = { fr: 'fr:hand', bingo: 'bingo:card', wolf: 'wolf:role', gw: 'gw:key', bluff: 'bluff:hand', mr: 'mr:word', wv: 'wv:card', tl: 'tl:mine' };
  for (const [game, event] of Object.entries(expected)) {
    check(lib.privateEventForState({ game, [game]: {} }) === event, 'Client lädt private Daten automatisch: ' + game);
  }
  check(lib.privateEventForState({ game: 'quiz', quiz: {} }) === null, 'Öffentliche Spiele fordern keine Privaten Daten an');
  check(lib.privateEventForState({ game: 'fr', fr: null }) === null, 'Nicht initialisierte Spiele fordern keine Daten an');
}

async function testSockets() {
  if (!server.listening) await new Promise(r => server.once('listening', r));
  content.save({
    anchors: [{ year: 1963, title: 'Bundesliga' }, { year: 2010, title: 'WM' }],
    videos: [
      { id: 'aaaaaaaaaaa', videoId: 'aaaaaaaaaaa', title: 'Tor A', year: 1980, active: true },
      { id: 'bbbbbbbbbbb', videoId: 'bbbbbbbbbbb', title: 'Tor B', year: 2000, active: true },
      { id: 'ccccccccccc', videoId: 'ccccccccccc', title: 'Tor C', year: 2020, active: true },
    ],
  });

  const bad = await connect();
  const badRoom = await emitP(bad, 'create-room', { name: 'TV', game: 'unbekannt', pid: 'bad' });
  check(badRoom && !badRoom.ok, 'Unbekanntes Spiel beim Erstellen abgelehnt');
  bad.close();

  const states = [];
  const tv = await connect(s => states.push(s));
  const created = await emitP(tv, 'create-room', { name: 'TV', game: 'quiz', pid: 'tv', avatar: '📺' });
  const code = created.code;
  const phones = [];
  for (let i = 0; i < 4; i++) {
    const phone = await connect(s => states.push(s));
    await emitP(phone, 'join-room', { code, name: 'P' + i, pid: 'p' + i, avatar: '🐼' });
    phones.push(phone);
  }

  tv.emit('select-game', { game: 'unbekannt' });
  await sleep(100);
  check(states[states.length - 1].game === 'quiz', 'Unbekannter Spielwechsel lässt den Raum unverändert');

  let waiting = nextState(tv, s => s.game === 'quiz' && s.quiz && s.quiz.phase === 'question');
  tv.emit('quiz:start');
  await waiting;
  waiting = nextState(tv, s => s.game === 'chess');
  tv.emit('select-game', { game: 'chess' });
  let state = await waiting;
  check(state.quiz === null && state.chess && state.chess.phase !== 'question', 'Spielwechsel entfernt inaktive States und Timer');

  waiting = nextState(tv, s => s.game === 'slf' && s.slf && s.slf.phase === 'write');
  tv.emit('slf:start', { cats: ['Stadt', '__proto__', 'constructor', 'Stadt', '  '] });
  state = await waiting;
  check(JSON.stringify(state.slf.cats) === JSON.stringify(['Stadt', '__proto__', 'constructor']), 'SLF-Kategorien werden getrimmt und dedupliziert');
  const answers = JSON.parse('{"Stadt":"Berlin","__proto__":"Sicher","constructor":"Auch sicher"}');
  waiting = nextState(tv, s => s.slf && s.slf.progress && s.slf.progress[phones[0].id] === 3);
  phones[0].emit('slf:submit', { answers });
  await waiting;
  check(true, 'SLF-Sonderzeichen als Kategorien verursachen keinen Crash');
  waiting = nextState(tv, s => s.slf && s.slf.phase === 'reveal');
  tv.emit('slf:stop');
  await waiting;
  tv.emit('slf:toggle', { pid: '__proto__', cat: 'polluted' });
  tv.emit('slf:toggle', { pid: phones[0].id, cat: 'unbekannt' });
  waiting = nextState(tv, s => s.slf && s.slf.valid && s.slf.valid[phones[0].id] && s.slf.valid[phones[0].id].Stadt === false);
  tv.emit('slf:toggle', { pid: phones[0].id, cat: 'Stadt' });
  state = await waiting;
  check(!({}).polluted, 'SLF-Toggle ermöglicht keine Prototype Pollution');
  check(!Object.hasOwn(state.slf.valid[phones[0].id], 'unbekannt'), 'SLF-Toggle akzeptiert nur vorhandene Kategorien');
  delete Object.prototype.polluted;

  waiting = nextState(tv, s => s.game === 'vier');
  tv.emit('select-game', { game: 'vier' });
  await waiting;
  phones[0].emit('vier:seat', { color: 'R' });
  phones[1].emit('vier:seat', { color: 'Y' });
  await sleep(150);
  const invalidDrop = await emitP(phones[0], 'vier:drop', { col: 'foo' });
  state = states[states.length - 1];
  check(invalidDrop && !invalidDrop.ok && state.vier.turn === 'R' && state.vier.board.flat().every(v => v === null), 'Ungültige Vier-Spalte verändert das Brett nicht');

  waiting = nextState(tv, s => s.game === 'wolf');
  tv.emit('select-game', { game: 'wolf' });
  await waiting;
  const wolfStart = await emitP(tv, 'wolf:start');
  check(wolfStart && wolfStart.ok, 'Wolfs-Spiel mit vier Spielern gestartet');
  let wolf = null;
  for (const phone of phones) {
    const role = await privateValue(phone, 'wolf:role', 'wrole');
    if (role === 'W') { wolf = phone; break; }
  }
  const invalidTarget = wolf && await emitP(wolf, 'wolf:action', { target: '__proto__' });
  check(invalidTarget && !invalidTarget.ok, 'Wolfs-Aktion mit ungültigem Ziel abgelehnt');

  waiting = nextState(tv, s => s.game === 'tl');
  tv.emit('select-game', { game: 'tl' });
  await waiting;
  check((await emitP(tv, 'tl:start')).ok, 'Timeline für Spätbeitritt gestartet');
  waiting = nextState(tv, s => s.tl && s.tl.phase === 'placing');
  tv.emit('tl:videoEnded');
  await waiting;
  waiting = nextState(tv, s => s.tl && s.tl.phase === 'reveal');
  for (const phone of phones) await emitP(phone, 'tl:place', { gap: 0 });
  state = await waiting;
  waiting = nextState(tv, s => s.tl && s.tl.phase === 'video' && s.tl.round === 1);
  tv.emit('tl:next');
  const current = await waiting;
  const late = await connect(s => states.push(s));
  await emitP(late, 'join-room', { code, name: 'Spät', pid: 'late', avatar: '🦊' });
  const lateMine = await privateValue(late, 'tl:mine', 'tl:you');
  const existingMine = await privateValue(phones[0], 'tl:mine', 'tl:you');
  check(lateMine.timeline.length === 3 && JSON.stringify(lateMine.timeline.map(c => c.year)) === JSON.stringify(existingMine.timeline.map(c => c.year)), 'Spätbeitritt übernimmt alle bisher aufgedeckten Timeline-Karten');
  check(!lateMine.timeline.some(c => c.id === current.tl.videoId), 'Aktuelles Video bleibt vor der Auflösung verborgen');

  waiting = nextState(tv, s => s.game === 'fr');
  tv.emit('select-game', { game: 'fr' });
  await waiting;
  check((await emitP(tv, 'fr:start')).ok, 'Farbrausch für Zugfolge-Test gestartet');
  for (let i = 0; i < 2; i++) {
    waiting = nextState(tv, s => s.fr && s.fr.turnId === phones[i + 1].id);
    tv.emit('fr:skip');
    await waiting;
  }
  const expectedTurn = phones[2].id;
  const kick = await emitP(tv, 'host:kick', { playerId: phones[0].id });
  state = states[states.length - 1];
  check(kick.ok && state.fr.turnId === expectedTurn, 'Rauswurf vor dem aktuellen Spieler erhält die Zugfolge');

  const crossOrigin = await fetch(U + '/socket.io/?EIO=4&transport=polling', { headers: { Origin: 'https://example.invalid' } });
  check(!crossOrigin.headers.get('access-control-allow-origin'), 'Socket.IO erlaubt keine beliebigen Cross-Origin-Webseiten');

  for (const sock of [tv, ...phones, late]) { try { sock.close(); } catch (e) {} }
}

async function main() {
  await testContentAndClient();
  await testSockets();
  server.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
  console.log(fail ? 'FAIL: ' + fail + ' Regression-Prüfungen fehlgeschlagen' : 'OK: Alle Regression-Prüfungen grün');
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error('REGRESSION-FAIL:', e && e.stack || e);
  try { server.close(); } catch (err) {}
  try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (err) {}
  process.exit(1);
});
