'use strict';
import { useEffect, useRef } from 'react';
import { fmtCd, WG_CATS } from '../lib.js';
import { Card, Countdown, PCard, Piece, PicCanvas } from '../ui.jsx';
import { YtPlayer } from '../yt.jsx';
import { useAhLive, mergeAh } from '../ah.jsx';

// ---------- TV-Stage: 13 Spiel-Ansichten (reine Funktionen von state) ----------

export function QuizStage({ st, state, now }) {
  if (!st || st.phase === 'lobby') return <div className="tv-big">Quiz bereit – „Quiz starten“ drücken</div>;
  if (st.phase === 'done') {
    const rank = rankOf(state, st.scores);
    return <Card><h2>Endergebnis</h2><RankList rank={rank} /></Card>;
  }
  if (st.phase === 'reveal') {
    return (
      <Card>
        <div className="muted">{st.lastResult.question || ''}</div>
        <h2>Richtig: {st.lastResult.correctText || ('Antwort ' + (st.lastResult.correct + 1))}</h2>
        <div>{(st.lastResult.detail || []).map((d, i) => <div key={i}>{d.ok ? '✅' : '❌'} {d.name}</div>)}</div>
        <p className="muted">Weiter geht's automatisch – oder „Weiter →“ drücken zum Überspringen.</p>
      </Card>
    );
  }
  const c = st.current;
  const names = state.players.filter(p => p.id !== state.hostId).map(p => (st.haveAnswered && st.haveAnswered[p.id] ? '✅' : '⏳') + ' ' + p.name).join(' · ');
  return (
    <>
      <div className="muted center">Frage {st.qIndex + 1} / {st.total} – am Handy antworten! <b>{st.answered} / {st.needed} Antworten drin</b> <Countdown endsAt={st.endsAt} now={now} /></div>
      <div className="center muted" style={{ margin: '4px 0' }}>{names}</div>
      <div className="tv-big">{c.q}</div>
      {c.choices.map((t, i) => <Card key={i} className="center big-choice"><b>{i + 1}.</b> {t}</Card>)}
    </>
  );
}

export function ChessStage({ st, state }) {
  if (!st) return <div className="tv-big">Schach bereit – Sitze am Handy wählen</div>;
  const last = st.lastMove || {};
  const sq = (x, y) => 'abcdefgh'[x] + (8 - y);
  const cells = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const cls = (x + y) % 2 ? 'b' : 'w';
    const isLast = last.from === sq(x, y) || last.to === sq(x, y);
    cells.push(<div key={x + '-' + y} className={'sq ' + cls + (isLast ? ' last' : '')}><Piece p={st.board[y][x]} /></div>);
  }
  return (
    <>
      <div className="board">{cells}</div>
      <div className="center muted">
        Am Zug: <b>{st.turn === 'w' ? 'Weiß' : 'Schwarz'}</b> · Weiß: {st.white || '–'} · Schwarz: {st.black || '–'}
        <br />Zug am Handy eingeben (z.B. E2 → E4). Verlauf: {(st.history || []).join(' ') || '–'}
      </div>
    </>
  );
}

export function FrStage({ st, state }) {
  if (!st) return <div className="tv-big">Farbrausch bereit – „Karten geben“ drücken</div>;
  return (
    <>
      <div className="muted center">Am Zug: <b>{st.turn}</b>{st.turnOnline === false ? ' (offline)' : ''} · Aktive Farbe: <b>{st.color}</b></div>
      <div className={'topcard U' + st.color}>{st.top.value} <small>({st.top.color})</small></div>
      <Card>{st.counts.map((c, i) => <div key={i}>• {c.name}: <b>{c.n}</b> Karten</div>)}</Card>
      {st.winner && <div className="tv-big">🏆 {st.winner} gewinnt!</div>}
    </>
  );
}

export function SlfStage({ st, state, emit, now }) {
  if (!st) return <div className="tv-big">Stadt-Land-Fluss bereit – „Runde starten“ drücken</div>;
  const rank = rankOf(state, st.scores);
  return (
    <>
      <div className="muted center">Runde {st.round} · Buchstabe:{st.phase === 'write' ? ' ' : ''} <Countdown endsAt={st.phase === 'write' ? st.endsAt : null} now={now} /></div>
      <div className="tv-big">{st.letter}</div>
      <Card className="center"><b>Kategorien:</b> {st.cats.join(' · ')}</Card>
      {st.phase === 'write' ? (
        <Card>
          <h2>Schreiben… (Handy)</h2>
          {Object.entries(st.progress).map(([id, n]) => {
            const p = state.players.find(x => x.id === id);
            return <div key={id}>{n >= st.cats.length ? '✅' : '✏️'} {p ? p.name : '?'} ({n}/{st.cats.length})</div>;
          })}
        </Card>
      ) : (
        <Card>
          <h2>Kontrolle – Ungültiges antippen</h2>
          {st.cats.map(cat => (
            <div key={cat}>
              <h3>{cat}</h3>
              {state.players.map(p => {
                const w = (st.answers[p.id] || {})[cat] || '–';
                const ok = (st.valid[p.id] || {})[cat] !== false;
                return (
                  <div key={p.id} className="row" style={{ alignItems: 'center', marginBottom: 4 }}>
                    <div className="grow">{ok ? '✅' : '❌'} <b>{p.name}:</b> {w}</div>
                    <BtnSmall onClick={() => emit('slf:toggle', { pid: p.id, cat })}>Umschalten</BtnSmall>
                  </div>
                );
              })}
            </div>
          ))}
        </Card>
      )}
      {st.phase === 'done' && <Card><h2>Punktestand</h2><RankList rank={rank} /></Card>}
    </>
  );
}

function BtnSmall({ onClick, children }) {
  return <button type="button" className="btn btn-alt btn-sm" onClick={onClick}>{children}</button>;
}

export function BingoStage({ st, state }) {
  if (!st) return <div className="tv-big">Bingo bereit – „Neues Spiel“ drücken</div>;
  const drawn = new Set(st.drawn);
  const cols = [['B', 1], ['I', 16], ['N', 31], ['G', 46], ['O', 61]];
  return (
    <>
      <div className="muted center">Gezogen: {st.drawn.length}/75</div>
      <div className="tv-big">{st.current ? '🎱 ' + st.current : '–'}</div>
      <div className="bgboard">
        {cols.map(([L, lo]) => (
          <div key={L} className="bgcol">
            <div className="bgcell head">{L}</div>
            {Array.from({ length: 15 }, (_, i) => {
              const n = lo + i;
              return <div key={n} className={'bgcell' + (drawn.has(n) ? ' hit' : '') + (st.current === n ? ' cur' : '')}>{n}</div>;
            })}
          </div>
        ))}
      </div>
      <Card><h2>Mitspieler ({st.players.length})</h2>{st.players.join(', ') || '–'}</Card>
      {st.winner && <div className="tv-big">🏆 BINGO! {st.winner}</div>}
    </>
  );
}

export function VierStage({ st, state }) {
  if (!st) return <div className="tv-big">Vier in einer Reihe – „Neues Spiel“</div>;
  return (
    <>
      <div className="vboard">
        {st.board.map((row, r) => row.map((v, c) => (
          <div key={r + '-' + c} className={'vcell ' + (v === 'R' ? 'vr' : v === 'Y' ? 'vy' : '')}>{v ? '●' : ''}</div>
        )))}
      </div>
      <div className="center muted">
        Am Zug: <b style={{ color: st.turn === 'R' ? '#f87171' : '#facc15' }}>{st.turn === 'R' ? '🔴 Rot' : '🟡 Gelb'}</b>
        {' '}· Rot: {st.r || '–'} · Gelb: {st.y || '–'}
      </div>
      {st.winner === 'draw' && <div className="tv-big">Unentschieden!</div>}
      {st.winner && st.winner !== 'draw' && <div className="tv-big">🏆 {st.winner === 'R' ? 'Rot' : 'Gelb'} gewinnt!</div>}
    </>
  );
}

export function WolfStage({ st, state }) {
  if (!st) return <div className="tv-big">Dorf & Wölfe bereit – Rollen verteilen (min. 4 Spieler + TV)</div>;
  const tally = {};
  if (st.phase === 'day' && st.dayVotes) for (const t of Object.values(st.dayVotes)) tally[t] = (tally[t] || 0) + 1;
  return (
    <>
      <div className="tv-big">{st.phase === 'night' ? '🌙 NACHT – alle schlafen ein…' : st.phase === 'day' ? '☀️ TAG – diskutiert & stimmt ab!' : '🏁 Spiel vorbei'}</div>
      <Card>
        <h2>Dorfbewohner</h2>
        {st.alive.map(a => {
          const p = state.players.find(x => x.id === a.id), on = !p || p.online !== false;
          return <div key={a.id}>{a.alive ? (on ? '🧑' : '📴') : '💀'} {a.name}{a.alive ? (on ? '' : ' (offline)') : ' (ausgeschieden)'}</div>;
        })}
      </Card>
      {st.phase === 'day' && st.dayVotes && (
        <Card>
          <h2>Stimmen</h2>
          {Object.entries(tally).map(([id, n]) => {
            const p = state.players.find(x => x.id === id);
            return <div key={id}>{p ? p.name : '?'}: {n}</div>;
          })}
        </Card>
      )}
      <Card><h2>Chronik</h2>{st.log.map((l, i) => <div key={i}>{l}</div>)}</Card>
      {st.winner && <div className="tv-big">{st.winner === 'Wölfe' ? '🐺 Die Wölfe gewinnen!' : '🧑‍🌾 Das Dorf gewinnt!'}</div>}
    </>
  );
}

export function GwStage({ st, state }) {
  if (!st) return <div className="tv-big">Geheimworte bereit – „Neue Runde“ drücken</div>;
  return (
    <>
      <div className="center muted">
        Am Zug: <b>{st.turn === 'R' ? '🔴 Rot' : '🔵 Blau'}</b> · Rot offen: {st.leftR} · Blau offen: {st.leftB}
        {' '}· Chef Rot: {st.chefR || '–'} · Chef Blau: {st.chefB || '–'}
      </div>
      {st.hint && <div className="tv-big">„{st.hint.word}“ – {st.hint.n}</div>}
      <div className="gwgrid">
        {st.words.map((w, i) => {
          const r = st.revealed[i];
          return <div key={i} className={'gwcell ' + (r === 'R' ? 'gr' : r === 'B' ? 'gb' : r === 'N' ? 'gn' : r === 'A' ? 'ga' : '')}>{w}</div>;
        })}
      </div>
      <Card><h2>Verlauf</h2>{st.log.map((l, i) => <div key={i}>{l}</div>)}</Card>
      {st.winner && <div className="tv-big">🏆 {st.winner === 'R' ? '🔴 Rot' : '🔵 Blau'} gewinnt!</div>}
    </>
  );
}

export function BluffStage({ st, state }) {
  if (!st) return <div className="tv-big">Bluff-Poker bereit – „Neue Hand geben“ drücken</div>;
  const phaseDe = { preflop: 'Pre-Flop', flop: 'Flop', turn: 'Turn', river: 'River', done: 'Ende' }[st.phase];
  return (
    <>
      <div className="center muted">Phase: <b>{phaseDe}</b> · Pot: <b>{st.pot}</b> · Dealer: {st.dealer || '–'} · Am Zug: <b>{st.turn || '–'}</b></div>
      <div className="center handrow">
        {st.community.length ? st.community.map((c, i) => <PCard key={i} c={c} big />) : <span className="muted">Noch keine offenen Karten</span>}
      </div>
      <Card>
        <h2>Spieler</h2>
        {st.players.map(p => (
          <div key={p.id}>{p.folded ? '🚶' : '🃏'} <b>{p.name}</b> · {p.chips} Chips{st.phase !== 'done' && p.paid ? ' · bezahlt ' + p.paid : ''}</div>
        ))}
      </Card>
      <Card><h2>Verlauf</h2>{st.log.map((l, i) => <div key={i}>{l}</div>)}</Card>
      {st.phase === 'done' && <div className="tv-big">🏆 {st.winners.join(', ')}{st.winDesc ? ' (' + st.winDesc + ')' : ''}</div>}
    </>
  );
}

export function MrStage({ st, state, now }) {
  if (!st) return <div className="tv-big">Malen & Raten bereit – „Neue Runde“ drücken</div>;
  const rank = rankOf(state, st.scores);
  return (
    <>
      <div className="muted center">
        Runde {st.round} · malt: <b>{st.drawer}</b> · Wortlänge: {st.wordLen} · geraten: {st.guessed.join(', ') || '–'}
        {st.phase === 'draw' ? ' · ' : ''}<Countdown endsAt={st.phase === 'draw' ? st.endsAt : null} now={now} />
      </div>
      <PicCanvas strokes={st.strokes} className="tvpic" />
      <Card><h2>Punkte</h2><RankList rank={rank} /></Card>
      {st.logExtra && <div className="tv-big">{st.logExtra}</div>}
    </>
  );
}

export function WgStage({ st, state }) {
  if (!st) return <div className="tv-big">Würfelglück bereit – „Neues Spiel“ drücken</div>;
  return (
    <>
      <div className="center muted">Am Zug: <b>{st.turn || '–'}</b> · Würfe übrig: {st.rollsLeft}</div>
      <div className="center dice">{st.dice.map((d, i) => <span key={i}>{'⚀⚁⚂⚃⚄⚅'[d - 1]}</span>)}</div>
      <Card className="scrollx">
        <table className="sheet">
          <thead><tr><th></th>{st.order.map(id => <th key={id}>{nameOf2(state, id)}</th>)}</tr></thead>
          <tbody>
            {WG_CATS.map(([c, lab]) => (
              <tr key={c}><td>{lab}</td>{st.order.map(id => {
                const v = st.sheets[id] ? st.sheets[id][c] : null;
                return <td key={id}>{v === null || v === undefined ? '·' : v}</td>;
              })}</tr>
            ))}
            <tr><td><b>Total</b></td>{st.order.map(id => {
              const t = st.totals[id] || { sub: 0, bonus: 0, total: 0 };
              return <td key={id}><b>{t.total}</b> <span className="muted">({t.sub}{t.bonus ? '+' + t.bonus : ''})</span></td>;
            })}</tr>
          </tbody>
        </table>
      </Card>
      {st.done && <div className="tv-big">🏆 {st.winners.join(', ')}</div>}
    </>
  );
}

export function WvStage({ st, state, now }) {
  if (!st) return <div className="tv-big">Wortverbot bereit – „Neues Spiel“ drücken</div>;
  return (
    <>
      <div className="tv-big">Team {st.explTeam} – erklärt: {st.explainer}</div>
      <div className="center muted"><Countdown endsAt={st.endsAt} now={now} /></div>
      <div className="center score-line">🅰 {st.scores.A} : {st.scores.B} 🅱</div>
      <div className="row">
        <Card><h2>Team A</h2>{st.teams.A.join(', ') || '–'}</Card>
        <Card><h2>Team B</h2>{st.teams.B.join(', ') || '–'}</Card>
      </div>
      {st.lastResult && <Card className="center">{st.lastResult}</Card>}
    </>
  );
}

// ---------- Zeitvideo (YouTube-Clips) ----------
export function TlStage({ st, state, emit, now }) {
  if (!st) return <div className="tv-big">Zeitvideo bereit – „Spiel starten“ drücken</div>;
  if (st.phase === 'done') {
    return (
      <Card>
        <h2>🏁 Endergebnis</h2>
        <RankList rank={rankOf(state, st.scores || {})} />
        <p className="muted center">Titel &amp; Videos pflegen unter <a href="/admin">/admin</a></p>
      </Card>
    );
  }
  if (st.phase === 'reveal') {
    const res = st.resolution || {};
    const results = st.results || [];
    return (
      <>
        <div className="muted center">Runde {st.round + 1} / {st.total} – Auflösung</div>
        <div className="tl-year-big">{res.year}</div>
        <div className="tv-big">{res.title}</div>
        <Card>
          <h2>Eingeordnet</h2>
          {results.map(r => (
            <div key={r.id} className="player-line">
              {r.ok ? '✅' : '❌'} {r.name} {r.ok ? <b className="ok">+100</b> : <span className="muted">+0</span>}
            </div>
          ))}
          {!results.length && <span className="muted">Keine Spieler</span>}
        </Card>
        <p className="muted center">„Weiter →“ für die nächste Runde.</p>
      </>
    );
  }
  if (st.phase === 'placing') {
    const players = state.players.filter(p => p.id !== state.hostId);
    return (
      <>
        <div className="muted center">
          Runde {st.round + 1} / {st.total} – am Handy einordnen! <b>{st.submitted} / {st.needed}</b> <Countdown endsAt={st.endsAt} now={now} />
        </div>
        <div className="tv-big">📍 Wo gehört dieses Video hin?</div>
        <Card>
          {players.length
            ? players.map(p => {
              const done = st.haveSubmitted && st.haveSubmitted[p.id];
              const off = p.online === false;
              return (
                <div key={p.id} className="player-line">
                  {done ? '✅' : off ? '⚪' : '⏳'} {p.name}{off ? ' (offline – blockiert nicht)' : ''}
                </div>
              );
            })
            : <span className="muted">Keine Spieler – „Auflösung zeigen“ drücken.</span>}
        </Card>
      </>
    );
  }
  // Phase video: TV spielt das Video, Jahr/Titel bleiben bis zur Auflösung verborgen
  return (
    <>
      <div className="muted center">Runde {st.round + 1} / {st.total} · Welches Jahr? · Schau auf den TV</div>
      <YtPlayer key={st.round + ':' + st.videoId} videoId={st.videoId} start={st.start || 0} end={st.end || 0}
        onEnded={() => emit && emit('tl:videoEnded')} />
      <p className="muted center">Danach am Handy in die Zeitlinie einordnen. Titel &amp; Jahr gibt's erst bei der Auflösung.</p>
    </>
  );
}

// ---------- Airhockey (TV = Spielfeld) ----------
const AH_NAME = { L: '🔴 ROT', R: '🔵 BLAU' };
export function AirhockeyStage({ st, state }) {
  const live = useAhLive();
  const a = mergeAh(st, live);
  if (!a) return <div className="tv-big">🏒 Airhockey bereit – Handys wählen ihr Team, dann „Spiel starten“</div>;
  const players = (state && state.players) || [];
  const roster = t => ((a.teams && a.teams[t]) || []).map(id => {
    const p = players.find(x => x.id === id);
    return p ? ((p.avatar || '🙂') + ' ' + p.name) : '?';
  }).join(' · ') || '–';
  return (
    <>
      <div className="ah-scorebar">
        <div className="ah-teamname L">🔴 ROT<div className="ah-players">{roster('L')}</div></div>
        <div className="ah-score">{a.score[0]} : {a.score[1]}</div>
        <div className="ah-teamname R">🔵 BLAU<div className="ah-players">{roster('R')}</div></div>
      </div>
      <div className="ahrinkwrap">
        <AhBoard a={a} players={players} />
        {a.phase === 'lobby' && (
          <div className="ahoverlay"><div>
            <div className="tv-big">🏒 Airhockey</div>
            <div className="muted center">Am Handy Team wählen (🔴 Rot / 🔵 Blau) – dann „Spiel starten“<br />Erster auf {a.target} Tore gewinnt.</div>
          </div></div>
        )}
        {a.phase === 'count' && <div className="ahoverlay"><div className="ahcd">{a.cd || 0}</div></div>}
        {a.phase === 'goal' && <div className="ahoverlay"><div className={'ahgoal ' + (a.goalFor || '')}>🥅 TOR!<br /><small>{AH_NAME[a.goalFor] || ''} trifft</small></div></div>}
        {a.phase === 'done' && <div className="ahoverlay"><div className={'ahgoal ' + (a.winner || '')}>🏆 {AH_NAME[a.winner] || ''} GEWINNT!<br /><small>{a.score[0]} : {a.score[1]}</small></div></div>}
      </div>
      <p className="muted center">Schläger am Handy ziehen · Puck über die Banden · Erster auf {a.target} Tore</p>
    </>
  );
}

function AhBoard({ a, players }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    drawAh(cv, a, players);
  }, [a, players]);
  return <canvas ref={ref} width={1000} height={520} className="ahrink" />;
}

function ahRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawAh(cv, a, players) {
  const ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return;
  const W = cv.width, H = cv.height, pad = 18;
  const sx = (W - pad * 2) / 200, sy = (H - pad * 2) / 100;
  const X = x => pad + x * sx, Y = y => pad + y * sy;
  ctx.clearRect(0, 0, W, H);
  // Spielfläche
  ahRoundRect(ctx, X(0), Y(0), X(200) - X(0), Y(100) - Y(0), 28);
  const g = ctx.createLinearGradient(0, Y(0), 0, Y(100));
  g.addColorStop(0, '#132a52'); g.addColorStop(0.5, '#0c1b36'); g.addColorStop(1, '#132a52');
  ctx.fillStyle = g; ctx.fill();
  ctx.save();
  ahRoundRect(ctx, X(0), Y(0), X(200) - X(0), Y(100) - Y(0), 28); ctx.clip();
  // Mittellinie + Anspielkreis
  ctx.strokeStyle = 'rgba(248,113,113,.55)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(X(100), Y(0)); ctx.lineTo(X(100), Y(100)); ctx.stroke();
  ctx.beginPath(); ctx.arc(X(100), Y(50), Y(22) - Y(0), 0, Math.PI * 2); ctx.stroke();
  // Torräume
  ctx.strokeStyle = 'rgba(148,163,184,.28)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(X(0), Y(50), Y(26) - Y(0), -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(X(200), Y(50), Y(26) - Y(0), Math.PI / 2, Math.PI * 1.5); ctx.stroke();
  // Tore (links Rot, rechts Blau)
  const gy1 = Y(50 - 18), gy2 = Y(50 + 18);
  ctx.fillStyle = '#ef4444'; ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 24; ctx.fillRect(X(0) - 8, gy1, 18, gy2 - gy1);
  ctx.fillStyle = '#3b82f6'; ctx.shadowColor = '#3b82f6'; ctx.fillRect(X(200) - 10, gy1, 18, gy2 - gy1);
  ctx.shadowBlur = 0;
  ctx.restore();
  // Bande
  ctx.strokeStyle = '#3a5486'; ctx.lineWidth = 9;
  ahRoundRect(ctx, X(0), Y(0), X(200) - X(0), Y(100) - Y(0), 28); ctx.stroke();
  // Puck
  const pk = a.puck || [100, 50];
  ctx.beginPath(); ctx.arc(X(pk[0]), Y(pk[1]), Math.max(10, 3.3 * sy), 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc'; ctx.shadowColor = '#93c5fd'; ctx.shadowBlur = 18; ctx.fill(); ctx.shadowBlur = 0;
  ctx.lineWidth = 3; ctx.strokeStyle = '#0f172a'; ctx.stroke();
  // Schläger
  const rad = Math.max(18, 5.8 * sy);
  for (const [id, p] of Object.entries(a.paddles || {})) {
    const cx = X(p[0]), cy = Y(p[1]), team = p[2];
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = team === 'L' ? '#ef4444' : '#3b82f6';
    ctx.shadowColor = team === 'L' ? 'rgba(239,68,68,.7)' : 'rgba(59,130,246,.7)'; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
    const pl = (players || []).find(q => q.id === id);
    ctx.font = Math.round(rad * 1.05) + 'px system-ui, -apple-system, "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText((pl && pl.avatar) || '🙂', cx, cy + 1);
  }
}

function nameOf2(state, id) { const p = state.players.find(x => x.id === id); return p ? p.name : '?'; }

// ---------- Heiße Kartoffel ----------
export function HotStage({ st, state }) {
  if (!st) return <div className="tv-big">🥔 Heiße Kartoffel bereit – „Spiel starten“ drücken</div>;
  if (st.phase === 'lobby') return <div className="tv-big">🥔 Heiße Kartoffel – „Spiel starten“ drücken</div>;
  const alive = st.alive || [];
  const holder = alive.find(a => a.id === st.holderId);
  return (
    <>
      <div className="muted center">Runde {st.round || 1} · {alive.length} übrig</div>
      {st.phase === 'play' && (
        <>
          <div className="hot-stage">
            <div className="hot-potato">🥔</div>
            <div className="hot-holder">
              {holder ? <><div className="hot-avatar">{holder.avatar || '🙂'}</div><b>{holder.name}</b></> : <span>…</span>}
            </div>
          </div>
          <div className="tv-big hot-yell">🔥 {st.holder || '…'} hat die Kartoffel!</div>
          <div className="muted center">Weitergeben am Handy – wer sie hält, wenn die Lunte brennt, fliegt raus.</div>
        </>
      )}
      {st.phase === 'boom' && (
        <div className="hot-boom">
          <div className="hot-boom-emoji">💥</div>
          <div className="tv-big">{st.boomName || 'Jemand'} ist explodiert!</div>
        </div>
      )}
      {st.phase === 'done' && (
        <div className="hot-win">
          <div className="hot-boom-emoji">🏆</div>
          <div className="tv-big">{st.winner ? st.winner + ' gewinnt!' : 'Runde beendet!'}</div>
        </div>
      )}
      <Card>
        <h2>Noch im Spiel</h2>
        <div className="chips">
          {alive.map(a => (
            <span key={a.id} className={'chip' + (a.online === false ? ' off' : '') + (a.id === st.holderId ? ' hot-chip' : '')}>
              {a.avatar || '🙂'} {a.name}{a.id === st.holderId ? ' 🥔' : ''}
            </span>
          ))}
          {!alive.length && <span className="muted">–</span>}
        </div>
      </Card>
    </>
  );
}

// ---------- Kreuz & Kreis (Tic-Tac-Toe) ----------
const TTT_WIN_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export function TttStage({ st }) {
  if (!st) return <div className="tv-big">❌⭕ Kreuz &amp; Kreis bereit – Sitze am Handy wählen</div>;
  const b = st.board || [];
  const winLine = st.winner && st.winner !== 'draw'
    ? (TTT_WIN_LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]) || [])
    : [];
  return (
    <>
      <div className="ttt-board">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className={'ttt-cell' + (winLine.includes(i) ? ' win' : '') + (b[i] === 'X' ? ' x' : b[i] === 'O' ? ' o' : '')}>
            {b[i] === 'X' ? '✕' : b[i] === 'O' ? '◯' : ''}
          </div>
        ))}
      </div>
      <div className="center muted">
        Am Zug: <b>{st.turn === 'X' ? '❌ X' : '⭕ O'}</b> · ❌ X: {st.x || '–'} · ⭕ O: {st.y || '–'}
        <br />Serie: ❌ {st.wins && st.wins.X || 0} · ⭕ {st.wins && st.wins.O || 0} · 🤝 {st.wins && st.wins.draw || 0} · Runde {st.round || 1}
      </div>
      {st.winner === 'draw' && <div className="tv-big">🤝 Unentschieden!</div>}
      {st.winner && st.winner !== 'draw' && <div className="tv-big">🏆 {st.winner === 'X' ? '❌ X' : '⭕ O'} gewinnt die Runde!</div>}
    </>
  );
}

// ---------- Flottenjagd (Schiffe versenken) ----------
export function SeaStage({ st }) {
  if (!st) return <div className="tv-big">🚢 Flottenjagd bereit – „Neues Spiel“ drücken</div>;
  if (st.phase === 'lobby') return <div className="tv-big">🚢 Flottenjagd – am Handy Seite A oder B wählen</div>;
  const N = 8;
  const board = side => {
    const info = (side === 'A' ? st.a : st.b) || {};
    const shots = (st.shotsAt && st.shotsAt[side]) || {};
    const sunk = new Set(info.sunk || []);
    return (
      <div className="sea-board">
        <div className="sea-board-head">
          <b>{side === 'A' ? '🅰' : '🅱'} {info.name || '–'}</b>
          <span className="muted"> · {info.ready ? '✅ bereit' : '⏳ setzt'}{st.phase !== 'place' && st.phase !== 'lobby' ? ' · 🚢 ' + (info.shipsLeft || 0) + ' übrig' : ''}</span>
        </div>
        <div className="sea-grid tv">
          {Array.from({ length: N * N }, (_, i) => {
            const v = shots[i];
            const isSunk = sunk.has(i);
            return (
              <div key={i} className={'sea-cell' + (v === 'miss' ? ' miss' : '') + (v === 'hit' ? ' hit' : '') + (isSunk ? ' sunk' : '')}>
                {v === 'miss' ? '•' : v === 'hit' ? (isSunk ? '🔥' : '💥') : ''}
              </div>
            );
          })}
        </div>
      </div>
    );
  };
  return (
    <>
      <div className="center sea-status">
        {st.phase === 'place' && <b>Flotten werden platziert – 🅰 {st.a && st.a.ready ? '✅' : '⏳'} · 🅱 {st.b && st.b.ready ? '✅' : '⏳'}</b>}
        {st.phase === 'play' && <b>Am Zug: {st.turn === 'A' ? '🅰 ' + ((st.a && st.a.name) || 'A') : '🅱 ' + ((st.b && st.b.name) || 'B')}</b>}
        {st.lastShot && st.phase !== 'place' && (
          <span className="muted"> · {st.lastShot.hit ? (st.lastShot.sunk ? '🔥 Schiff versenkt!' : '💥 Treffer!') : '💧 Wasser!'} ({st.lastShot.by === 'A' ? '🅰' : '🅱'})</span>
        )}
      </div>
      <div className="sea-boards">{board('A')}{board('B')}</div>
      {st.phase === 'done' && <div className="tv-big">🏆 {st.winner === 'A' ? '🅰 ' + ((st.a && st.a.name) || 'A') : '🅱 ' + ((st.b && st.b.name) || 'B')} gewinnt!</div>}
      <p className="muted center">Ziel: Alle 5 gegnerischen Schiffe (4, 3, 3, 2, 1) versenken. Treffer = gleich nochmal schießen.</p>
    </>
  );
}

// ---------- Maulwurf-Alarm ----------
export function MoleStage({ st, now }) {
  if (!st) return <div className="tv-big">🔨 Maulwurf-Alarm bereit – „Spiel starten“ drücken</div>;
  if (st.phase === 'lobby') return <div className="tv-big">🔨 Maulwurf-Alarm – „Spiel starten“ drücken</div>;
  const players = [...(st.players || [])].sort((a, b) => (b.score || 0) - (a.score || 0));
  return (
    <>
      <div className="muted center">
        {st.phase === 'play' ? <>Zeit: <Countdown endsAt={st.endsAt} now={now} /> · Wer klopft am schnellsten?</> : 'Runde vorbei!'}
      </div>
      <div className="mole-hero">🔨 🐹</div>
      <div className="mole-board">
        {players.map((p, i) => (
          <div key={p.id} className={'mole-card' + (i === 0 && p.score > 0 ? ' lead' : '') + (p.online === false ? ' off' : '')}>
            <span className="mole-ava">{p.avatar || '🙂'}</span>
            <span className="mole-name">{p.name}</span>
            <b className="mole-pts">{p.score || 0}</b>
          </div>
        ))}
        {!players.length && <span className="muted">Noch keine Spieler</span>}
      </div>
      {st.phase === 'done' && (
        <div className="tv-big">{(st.winners && st.winners.length) ? '🏆 ' + st.winners.map(w => w.name).join(', ') + ' gewinnt!' : '🏁 Runde vorbei – niemand hat getroffen.'}</div>
      )}
      <p className="muted center">Auf dem Handy die Maulwürfe antippen, sobald sie auftauchen!</p>
    </>
  );
}
function rankOf(state, scores) {
  return state.players.filter(p => p.id !== state.hostId)
    .map(p => ({ n: p.name, s: scores[p.id] || 0 }))
    .sort((a, b) => b.s - a.s);
}
function RankList({ rank }) {
  return <div>{rank.map((r, i) => <div key={i} className="rank-line">{i + 1}. {r.n} – {r.s} P</div>)}</div>;
}
