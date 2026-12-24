'use strict';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { AVATARS, FR_COLORS, FR_LABEL, PIECES_W, PIECES_B, WG_CATS, MR_COLORS, SEA_SHIPS, SEA_N } from '../lib.js';
import { useNow } from '../hooks.js';
import { Card, Btn, PCard, PicCanvas } from '../ui.jsx';
import { YtPlayer } from '../yt.jsx';
import { useAhLive, mergeAh } from '../ah.jsx';

// ---------- Handy-Controller: 13 Spiele ----------
// Alle Komponenten sind rein (props: st=Spiel-Substate, state, myId, emit, priv=private Socket-Daten)
// Eingaben leben in lokalem State → Broadcasts löschen nichts mehr beim Tippen.

export function QuizCtrl({ st, state, myId, emit }) {
  if (!st || st.phase === 'lobby') return <Card>Warte auf Start… oder starte selbst unten.</Card>;
  if (st.phase === 'done') return <Card><h2>Fertig!</h2>Sieh aufs TV für das Ergebnis.</Card>;
  if (st.phase === 'reveal') {
    const me = (st.lastResult.detail || []).find(d => d.id === myId);
    return (
      <Card>
        {me ? (me.ok
          ? <div className="tv-big ok">✅ Richtig! +100</div>
          : <><div className="tv-big bad">❌ Leider falsch</div><div className="center">Richtig: <b>{st.lastResult.correctText}</b></div></>)
          : null}
        <div className="muted center">Nächste Frage kommt automatisch…</div>
      </Card>
    );
  }
  const answered = st.haveAnswered && st.haveAnswered[myId];
  return (
    <Card>
      <h2>{st.current.q} <CountdownInline endsAt={st.endsAt} /></h2>
      {st.current.choices.map((t, i) => (
        <Btn key={i} kind="alt" className="qchoice" onClick={() => emit('quiz:answer', { choice: i })}>
          {i + 1}. {t}
        </Btn>
      ))}
      {answered && <p className="muted center">Antwort abgegeben ✓ – warte auf die anderen…</p>}
    </Card>
  );
}
// Tickender Inline-Countdown (eigene Uhr, kein Broadcast nötig)
function CountdownInline({ endsAt }) {
  const now = useNow(500);
  if (!endsAt) return null;
  const s = Math.max(0, Math.round((endsAt - now) / 1000));
  return <span className="cd">⏱ {s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + 's'}</span>;
}

export function ChessCtrl({ st, state, myId, emit, toast }) {
  if (!st) return <Card>Warte auf TV…</Card>;
  const [selSq, setSelSq] = useState(null);
  const myC = st.whiteId === myId ? 'w' : st.blackId === myId ? 'b' : null;
  const flip = myC === 'b';
  const last = st.lastMove || {};
  const cells = [];
  for (let dr = 0; dr < 8; dr++) {
    const y = flip ? 7 - dr : dr;
    cells.push(<div key={'l' + y} className="clab">{8 - y}</div>);
    for (let dc = 0; dc < 8; dc++) {
      const x = flip ? 7 - dc : dc;
      const sq = 'abcdefgh'[x] + (8 - y);
      const p = st.board[y][x];
      const cls = (x + y) % 2 ? 'b' : 'w';
      const isSel = selSq === sq;
      const isTgt = selSq && (st.legal[selSq] || []).includes(sq);
      const isLast = last.from === sq || last.to === sq;
      cells.push(
        <div key={sq} className={'csq ' + cls + (isSel ? ' sel' : '') + (isLast ? ' last' : '')}
          onClick={() => {
            if (selSq && (st.legal[selSq] || []).includes(sq)) {
              setSelSq(null);
              emit('chess:move', { from: selSq, to: sq }, r => { if (!r.ok) toast(r.err); });
              return;
            }
            setSelSq(st.legal[sq] ? (selSq === sq ? null : sq) : null);
          }}>
          {p && <span className={p.c === 'w' ? 'piece-w' : 'piece-b'}>{(p.c === 'w' ? PIECES_W : PIECES_B)[p.t]}</span>}
          {isTgt && <span className="dot" />}
        </div>
      );
    }
  }
  return (
    <Card>
      <h2>♟ Schach {myC === 'w' ? '(Du: Weiß)' : myC === 'b' ? '(Du: Schwarz)' : ''}</h2>
      <div className="cboard">
        {cells}
        <div className="clab"></div>
        {[0, 1, 2, 3, 4, 5, 6, 7].map(dc => <div key={dc} className="clab">{'abcdefgh'[flip ? 7 - dc : dc]}</div>)}
      </div>
      <div className="row">
        <Btn kind="alt" onClick={() => emit('chess:seat', { color: 'w' })}>Weiß {st.white || ''}{st.white && !st.whiteOnline ? ' (offline)' : ''}</Btn>
        <Btn kind="alt" onClick={() => emit('chess:seat', { color: 'b' })}>Schwarz {st.black || ''}{st.black && !st.blackOnline ? ' (offline)' : ''}</Btn>
      </div>
      <p className="muted">Figur antippen → Punkte zeigen mögliche Züge → Ziel antippen. Bauer wird automatisch Dame. Verlauf: {(st.history || []).join(' ') || '–'}</p>
    </Card>
  );
}

export function FrCtrl({ st, state, emit, hand, toast }) {
  const [wild, setWild] = useState('R');
  if (!st) return <Card>Noch nicht gegeben.</Card>;
  return (
    <Card>
      <h2>Farbrausch</h2>
      <div className={'topcard U' + st.color}>{st.top.value} <small>({st.top.color})</small></div>
      <div className="muted center">Am Zug: {st.turn}{st.turnOnline === false ? ' (offline)' : ''}</div>
      <div className="fr-hand">
        {(hand || []).map(c => (
          <div key={c.id} className={'ucard U' + c.color}
            onClick={() => emit('fr:play', { cardId: c.id, color: wild }, r => { if (!r.ok) toast(r.err); })}>
            {c.value}<br /><small>{c.color}</small>
          </div>
        ))}
        {!hand && <span className="muted">Hand lädt…</span>}
        {hand && !hand.length && <span className="muted">Keine Karten mehr 🎉</span>}
      </div>
      <Btn kind="alt" onClick={() => emit('fr:draw', undefined, () => {})}>Karte ziehen</Btn>
      <div className="row">
        <select value={wild} onChange={e => setWild(e.target.value)}>
          {FR_COLORS.map(c => <option key={c} value={c}>{FR_LABEL[c]}</option>)}
        </select>
      </div>
    </Card>
  );
}

export function SlfCtrl({ st, state, myId, emit, toast }) {
  const [vals, setVals] = useState({});
  const [sent, setSent] = useState(false);
  if (!st || st.phase === 'lobby') return <Card>Warte auf Start… oder starte selbst unten.</Card>;
  if (st.phase === 'done') return <Card><h2>Runde vorbei!</h2>Punkte: {st.scores[myId] || 0}</Card>;
  if (st.phase === 'reveal') {
    return (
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
                  <button type="button" className="btn btn-alt btn-sm" onClick={() => emit('slf:toggle', { pid: p.id, cat })}>↔</button>
                </div>
              );
            })}
          </div>
        ))}
      </Card>
    );
  }
  const mine = st.progress[myId] || 0;
  return (
    <Card>
      <h2>SLF · Buchstabe <b>{st.letter}</b> <CountdownInline endsAt={st.endsAt} /></h2>
      <div className="muted">Felder ausgefüllt: {mine}/{st.cats.length} · Wenn alle fertig sind, wird automatisch eingesammelt.</div>
      {st.cats.map(c => (
        <label key={c}>{c}
          <input value={vals[c] || ''} maxLength={30} autoComplete="off" placeholder={st.letter + '…'}
            onChange={e => setVals(v => ({ ...v, [c]: e.target.value }))} />
        </label>
      ))}
      {sent
        ? <p className="ok center">Abgesendet! ✅ Warte auf die anderen…</p>
        : <Btn onClick={() => {
          const a = {}; for (const c of st.cats) a[c] = vals[c] || '';
          emit('slf:submit', { answers: a }, () => setSent(true));
        }}>Fertig! Absenden</Btn>}
    </Card>
  );
}

export function BingoCtrl({ st, emit, bcard, toast }) {
  if (!st) return <Card>Warte auf Start… oder starte selbst unten.</Card>;
  const drawn = new Set(st.drawn);
  if (st.phase === 'done') return <Card><h2>🏆 BINGO! Gewinner siehe TV.</h2>{bcard && <BingoGrid card={bcard} drawn={drawn} />}</Card>;
  return (
    <Card>
      <h2>🎱 Bingo</h2>
      <div className="bignum">{st.current ? '🎱 ' + st.current : '–'}</div>
      <div className="muted center">{st.drawn.length}/75 gezogen</div>
      {bcard && <BingoGrid card={bcard} drawn={drawn} />}
      {!bcard && <p className="muted center">Karte lädt…</p>}
      <Btn kind="warn" onClick={() => emit('bingo:claim', undefined, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>BINGO rufen!</Btn>
    </Card>
  );
}
function BingoGrid({ card, drawn }) {
  return (
    <div className="bgrid">
      {card.map((row, r) => row.map((v, c) => {
        const hit = v === 'FREE' || drawn.has(v);
        return <div key={r + '-' + c} className={'bcell' + (hit ? ' hit' : '') + (v === 'FREE' ? ' free' : '')}>{v === 'FREE' ? '★' : v}</div>;
      }))}
    </div>
  );
}

export function VierCtrl({ st, emit, toast }) {
  if (!st) return <Card>Warte auf TV…</Card>;
  return (
    <Card>
      <h2>Vier in einer Reihe</h2>
      <div className="vboard small">
        {st.board.map((row, r) => row.map((v, c) => (
          <div key={r + '-' + c} className={'vcell vtap ' + (v === 'R' ? 'vr' : v === 'Y' ? 'vy' : '')}
            onClick={() => emit('vier:drop', { col: c }, r => { if (r && !r.ok) toast(r.err); })}>{v ? '●' : ''}</div>
        )))}
      </div>
      <div className="muted center">Spalte direkt antippen 👆 oder Tasten unten</div>
      <div className="row">
        <Btn kind="alt" onClick={() => emit('vier:seat', { color: 'R' })}>🔴 Rot {st.r || ''}{st.r && !st.rOnline ? ' (offline)' : ''}</Btn>
        <Btn kind="alt" onClick={() => emit('vier:seat', { color: 'Y' })}>🟡 Gelb {st.y || ''}{st.y && !st.yOnline ? ' (offline)' : ''}</Btn>
      </div>
      <div className="center muted">Am Zug: {st.turn === 'R' ? '🔴 Rot' : '🟡 Gelb'}</div>
      <div className="vdrop">
        {[0, 1, 2, 3, 4, 5, 6].map(c => (
          <Btn key={c} onClick={() => emit('vier:drop', { col: c }, r => { if (r && !r.ok) toast(r.err); })}>↓{c + 1}</Btn>
        ))}
      </div>
      {st.winner && <div className="tv-big">{st.winner === 'draw' ? 'Unentschieden!' : '🏆 ' + (st.winner === 'R' ? 'Rot' : 'Gelb') + ' gewinnt!'}</div>}
    </Card>
  );
}

export function WolfCtrl({ st, state, myId, emit, wrole, toast }) {
  if (!st) return <Card>Warte – gleich werden Rollen verteilt… oder starte selbst unten (min. 4 Mitspieler).</Card>;
  const me = (st.alive.find(a => a.id === myId) || {});
  const others = st.alive.filter(a => a.alive && a.id !== myId);
  const act = (target, cb) => emit('wolf:action', { target }, r => { if (r && !r.ok) toast(r.err); else if (cb) cb(r); });
  return (
    <Card>
      <h2>Dorf & Wölfe</h2>
      <div className="wrole">
        {wrole === 'W' ? <span>🐺 <b>Du bist WOLF!</b> Wähle nachts ein Opfer.</span>
          : wrole === 'S' ? <span>🔮 <b>Du bist SEHERIN!</b> Prüfe nachts einen Spieler.</span>
          : wrole === 'D' ? <span>🧑 <b>Du bist Dorfbewohner.</b> Schlaf nachts, stimme tags ab.</span>
          : <span>Noch keine Rolle – warte auf Start.</span>}
      </div>
      <div className="muted">{me.alive ? 'Du lebst.' : 'Du bist ausgeschieden 💀 (zuschauen).'} Phase: {st.phase === 'night' ? '🌙 Nacht' : st.phase === 'day' ? '☀️ Tag' : '🏁 Ende'}</div>
      {st.phase === 'night' && me.alive && wrole === 'W' && (
        <>
          <h3>🐺 Opfer wählen:</h3>
          {others.map(a => <Btn key={a.id} kind="alt" onClick={() => act(a.id, () => toast('Notiert!'))}>{a.name}</Btn>)}
        </>
      )}
      {st.phase === 'night' && me.alive && wrole === 'S' && (
        <>
          <h3>🔮 Wen prüfen?</h3>
          {others.map(a => <Btn key={a.id} kind="alt" onClick={() => act(a.id, r => toast(r.isWolf ? '🐺 ' + r.name + ' ist ein WOLF!' : '🧑 ' + r.name + ' ist unschuldig'))}>{a.name}</Btn>)}
        </>
      )}
      {st.phase === 'night' && me.alive && wrole !== 'W' && wrole !== 'S' && <div className="tv-big">😴 Schlafen…</div>}
      {st.phase === 'day' && me.alive && (
        <>
          <h3>🗳️ Wen verbannen?</h3>
          {others.map(a => <Btn key={a.id} kind="alt" onClick={() => emit('wolf:vote', { target: a.id }, r => { if (r && !r.ok) toast(r.err); })}>{a.name}</Btn>)}
        </>
      )}
      {st.winner && <div className="tv-big">{st.winner === 'Wölfe' ? '🐺 Wölfe siegen!' : '🧑‍🌾 Dorf siegt!'}</div>}
      <div className="subcard"><h3>Chronik</h3>{st.log.map((l, i) => <div key={i}>{l}</div>)}</div>
    </Card>
  );
}

export function GwCtrl({ st, state, myId, emit, gkey, toast }) {
  const [word, setWord] = useState('');
  const [n, setN] = useState('3');
  if (!st) return <Card>Warte auf Start… oder starte selbst unten.</Card>;
  const amChef = !!gkey;
  return (
    <Card>
      <h2>🕵️ Geheimworte</h2>
      <div className="muted">Am Zug: <b>{st.turn === 'R' ? '🔴 Rot' : '🔵 Blau'}</b> · Rot offen: {st.leftR} · Blau offen: {st.leftB}</div>
      <div className="row">
        <Btn kind="alt" onClick={() => emit('gw:seat', { team: 'R' })}>🔴 Chef Rot {st.chefR || ''}</Btn>
        <Btn kind="alt" onClick={() => emit('gw:seat', { team: 'B' })}>🔵 Chef Blau {st.chefB || ''}</Btn>
      </div>
      {st.hint && <div className="center hintline">„<b>{st.hint.word}</b>“ – {st.hint.n}</div>}
      {gkey && <ChefKey st={st} keyArr={gkey} />}
      {!amChef && st.phase === 'guess' && (
        <>
          <div className="gwgrid">
            {st.words.map((w, i) => st.revealed[i] ? (
              <div key={i} className={'gwcell ' + (st.revealed[i] === 'R' ? 'gr' : st.revealed[i] === 'B' ? 'gb' : st.revealed[i] === 'N' ? 'gn' : 'ga')}>{w}</div>
            ) : (
              <button key={i} type="button" className="gwcell" onClick={() => emit('gw:guess', { idx: i }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>{w}</button>
            ))}
          </div>
          <Btn kind="alt" onClick={() => emit('gw:pass')}>⏭ Passen (Zug abgeben)</Btn>
        </>
      )}
      {amChef && st.phase === 'hint' && (
        <>
          <div className="row">
            <input value={word} maxLength={24} placeholder="Hinweiswort" onChange={e => setWord(e.target.value)} />
            <select value={n} onChange={e => setN(e.target.value)} style={{ maxWidth: 110 }}>
              {[1, 2, 3, 4, 5].map(x => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <Btn onClick={() => emit('gw:hint', { word, n }, r => { if (r && !r.ok) toast(r.err); else { setWord(''); } })}>Hinweis senden</Btn>
        </>
      )}
      {st.phase === 'done' && <div className="tv-big">🏆 {st.winner === 'R' ? '🔴 Rot' : '🔵 Blau'} gewinnt!</div>}
      {!amChef && st.phase === 'hint' && <p className="muted">Chef denkt nach – siehe TV.</p>}
    </Card>
  );
}
function ChefKey({ st, keyArr }) {
  return (
    <div className="gwgrid small">
      {st.words.map((w, i) => {
        const r = st.revealed[i];
        const k = keyArr[i];
        const c = r ? (k === 'R' ? 'gr' : k === 'B' ? 'gb' : k === 'N' ? 'gn' : 'ga') : (k === 'R' ? 'kr' : k === 'B' ? 'kb' : k === 'N' ? 'kn' : 'ka');
        return <div key={i} className={'gwcell ' + c}>{w}{r ? ' ✓' : ''}</div>;
      })}
    </div>
  );
}

export function BluffCtrl({ st, myId, emit, bhand, toast }) {
  if (!st) return <Card>Warte auf Start… oder gib selbst unten.</Card>;
  const me = st.players.find(p => p.id === myId) || {};
  const toCall = Math.max(0, 10 - (me.paid || 0));
  return (
    <Card>
      <h2>🂠 Bluff-Poker</h2>
      <div className="muted">Pot: <b>{st.pot}</b> · Deine Chips: <b>{me.chips || 0}</b> · Phase: {st.phase}{me.folded ? ' · <b>Du hast gefoldet</b>' : ''}</div>
      <div className="center handrow">
        {bhand && bhand.length ? bhand.map((c, i) => <PCard key={i} c={c} big />) : <span className="muted">Keine Karten – warte auf nächste Hand.</span>}
      </div>
      <div className="center muted">Offen: {st.community.map(c => (c.r === 'T' ? '10' : c.r) + c.s).join(' ') || '–'}</div>
      {st.phase !== 'done' && !me.folded && (
        <div className="row">
          <Btn kind="alt" onClick={() => emit('bluff:action', { act: 'check' }, r => { if (r && !r.ok) toast(r.err); })}>Check</Btn>
          <Btn onClick={() => emit('bluff:action', { act: 'call' }, r => { if (r && !r.ok) toast(r.err); })}>Call {toCall}</Btn>
          <Btn kind="warn" onClick={() => emit('bluff:action', { act: 'fold' })}>Fold</Btn>
        </div>
      )}
      {st.phase === 'done' && <div className="tv-big">🏆 {st.winners.join(', ')}{st.winDesc ? ' (' + st.winDesc + ')' : ''}</div>}
    </Card>
  );
}

export function MrCtrl({ st, state, myId, emit, mword, toast }) {
  const [color, setColor] = useState(MR_COLORS[0]);
  const [guess, setGuess] = useState('');
  const drawing = useRef(false);
  const curPts = useRef([]);
  if (!st || st.phase === 'lobby') return <Card>Warte auf Start… oder starte selbst unten.</Card>;
  const mine = st.drawerId === myId;
  const canDraw = mine && st.phase === 'draw';

  const pos = (cv, e) => {
    const r = cv.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / r.width * 500), Math.round((e.clientY - r.top) / r.height * 500)];
  };
  const setup = useCallback((cv) => {
    if (!canDraw) return;
    cv.style.touchAction = 'none'; cv.style.cursor = 'crosshair';
    cv.onpointerdown = (e) => {
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      drawing.current = true; curPts.current = [pos(cv, e)];
    };
    cv.onpointermove = (e) => {
      if (!drawing.current) return;
      e.preventDefault();
      const p = pos(cv, e), l = curPts.current[curPts.current.length - 1];
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 3) {
        curPts.current.push(p);
        const ctx = cv.getContext('2d');
        ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
      }
    };
    const up = () => {
      if (!drawing.current) return;
      drawing.current = false;
      if (curPts.current.length > 1) emit('mr:stroke', { stroke: { c: color, pts: curPts.current } });
      curPts.current = [];
    };
    cv.onpointerup = up; cv.onpointercancel = up;
  }, [canDraw, color, emit]);

  return (
    <Card>
      <h2>🎨 Malen & Raten (Runde {st.round}) <CountdownInline endsAt={st.phase === 'draw' ? st.endsAt : null} /></h2>
      <div className="mword">
        {mword ? <span>🎨 Dein Wort: <b>{mword}</b> ({mword.length} Buchstaben)</span> : mine ? <span>Dein Wort steht nur dir zu – mal los!</span> : <span>Warte auf Rundenstart…</span>}
      </div>
      <PicCanvas strokes={st.strokes} onSetup={setup} className="mycv" />
      {st.phase === 'done' ? (
        <div className="tv-big">{st.logExtra || 'Runde vorbei!'}</div>
      ) : mine ? (
        <>
          <div className="colorrow">
            {MR_COLORS.map(c => (
              <button key={c} type="button" className={'colorbtn' + (c === color ? ' sel' : '')} style={{ background: c }}
                onClick={() => setColor(c)}>●</button>
            ))}
          </div>
          <Btn kind="alt" onClick={() => emit('mr:clear')}>🧹 Alles weg</Btn>
        </>
      ) : (
        <>
          <div className="row">
            <input value={guess} maxLength={30} autoComplete="off" placeholder="Dein Tipp…"
              onChange={e => setGuess(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { emit('mr:guess', { text: guess }, r => { if (r && r.right) toast('Richtig! +100 🎉'); }); setGuess(''); } }} />
            <Btn onClick={() => { emit('mr:guess', { text: guess }, r => { if (r && r.right) toast('Richtig! +100 🎉'); }); setGuess(''); }}>Raten</Btn>
          </div>
          <p className="muted">Erraten von: {st.guessed.join(', ') || '–'}</p>
        </>
      )}
    </Card>
  );
}

export function WgCtrl({ st, myId, emit, toast }) {
  if (!st) return <Card>Warte auf Start… oder starte selbst unten.</Card>;
  const mine = st.turnId === myId;
  const mySheet = st.sheets[myId] || {};
  return (
    <Card>
      <h2>🎲 Würfelglück</h2>
      <div className="dice tapdice">
        {st.dice.map((d, i) => (
          <span key={i} className={st.held[i] ? 'held' : ''} onClick={() => mine && emit('wg:hold', { idx: i }, r => { if (r && !r.ok) toast(r.err); })}>{'⚀⚁⚂⚃⚄⚅'[d - 1]}</span>
        ))}
      </div>
      <div className="muted center">Würfe übrig: {st.rollsLeft} · Antippen = halten · Total: {st.totals[myId] ? st.totals[myId].total : 0}</div>
      {mine && !st.done && <Btn onClick={() => emit('wg:roll', undefined, r => { if (r && !r.ok) toast(r.err); })}>🎲 Würfeln ({st.rollsLeft})</Btn>}
      {mine && !st.done && st.rollsLeft < 3 && (
        <div className="cards">
          {WG_CATS.map(([c, lab]) => {
            const used = mySheet[c] !== null && mySheet[c] !== undefined;
            return (
              <Btn key={c} kind="alt" disabled={used}
                onClick={() => emit('wg:score', { cat: c }, r => { if (r && !r.ok) toast(r.err); })}>
                {lab}{used ? ': ' + mySheet[c] : ''}
              </Btn>
            );
          })}
        </div>
      )}
      {st.done && <div className="tv-big">🏆 {st.winners.join(', ')}</div>}
    </Card>
  );
}

export function WvCtrl({ st, myId, emit, vcard, toast }) {
  if (!st) return <Card>Warte auf Start… oder starte selbst unten.</Card>;
  const mine = st.explainerId === myId;
  return (
    <Card>
      <h2>🤐 Wortverbot – Team {st.explTeam} <CountdownInline endsAt={st.endsAt} /></h2>
      <div className="center score-line">🅰 {st.scores.A} : {st.scores.B} 🅱</div>
      <div className="muted">Erklärt: <b>{st.explainer}</b> · {st.left} Karten übrig</div>
      <div className="vcardbox">
        {vcard
          ? <><div className="topcard UY">{vcard[0]}</div><div className="subcard">🚫 Verboten:<br />{vcard.slice(1).map((x, i) => <span key={i}>• {x}<br /></span>)}</div></>
          : <p className="muted">Du rätst – Karte bleibt geheim! 🤫</p>}
      </div>
      {mine ? (
        <div className="row">
          <Btn onClick={() => emit('wv:next', { mode: 'right' })}>✅ Richtig +1</Btn>
          <Btn kind="alt" onClick={() => emit('wv:next', { mode: 'skip' })}>⏭ Skip</Btn>
        </div>
      ) : (
        <Btn kind="warn" onClick={() => emit('wv:next', { mode: 'foul' }, r => { if (r && r.ok) toast('Verstoß notiert!'); })}>🤐 VERSTOSS! (+1 Gegner)</Btn>
      )}
      {st.lastResult && <p className="muted">{st.lastResult}</p>}
    </Card>
  );
}

// ---------- Zeitvideo (YouTube-Clips) ----------
function gapText(timeline, gap) {
  const before = gap > 0 ? timeline[gap - 1] : null;
  const after = gap < timeline.length ? timeline[gap] : null;
  if (before && after) return 'zwischen ' + before.year + ' und ' + after.year;
  if (after) return 'früher als ' + after.year;
  if (before) return 'später als ' + before.year;
  return 'an den Anfang';
}

export function TlCtrl({ st, state, myId, emit, tl, toast }) {
  const [sel, setSel] = useState(null);
  const [sentLocal, setSentLocal] = useState(false);
  const [showPlayer, setShowPlayer] = useState(false);
  const [phoneEnded, setPhoneEnded] = useState(false);
  const roundKey = st ? st.round + ':' + st.phase : 'none';
  useEffect(() => { if (st) emit('tl:mine'); }, [roundKey, st && st.videoId, emit]);
  useEffect(() => { setSel(null); setSentLocal(false); setShowPlayer(false); setPhoneEnded(false); }, [roundKey]);

  if (!st) {
    return <Card>Zeitvideo bereit – „Spiel starten“ unten antippen. Videos &amp; Anker unter <a href="/admin">/admin</a> pflegen.</Card>;
  }
  const mine = tl && tl.round === st.round ? tl : null;
  const timeline = (mine && mine.timeline) || (st.anchors || []).map(a => ({ id: 'anchor-' + a.year, year: a.year, title: a.title, anchor: true }));
  const submitted = sentLocal || (mine && mine.submission !== null && mine.submission !== undefined) || !!(st.haveSubmitted && st.haveSubmitted[myId]);

  if (st.phase === 'video') {
    return (
      <Card>
        <h2>🎬 Runde {st.round + 1} / {st.total}</h2>
        <div className="tv-big">📺 Schau auf den TV</div>
        <p className="muted center">Das Video läuft auf dem Fernseher. Danach ordnest du es in deine Zeitlinie ein.</p>
        <Btn kind="alt" onClick={() => setShowPlayer(v => !v)}>{showPlayer ? 'Video-Player ausblenden' : '▶ Video hier öffnen (ohne TV)'}</Btn>
        {showPlayer && (
          <>
            <YtPlayer key={st.round + ':' + st.videoId} videoId={st.videoId} start={st.start || 0} end={st.end || 0}
              onEnded={() => setPhoneEnded(true)} label="Video hier starten" />
            {phoneEnded
              ? <Btn kind="warn" onClick={() => emit('tl:videoEnded')}>✅ Video fertig – jetzt einordnen</Btn>
              : <p className="muted center">Ohne TV: Video ansehen, danach erscheint hier „Video fertig“.</p>}
          </>
        )}
      </Card>
    );
  }

  if (st.phase === 'placing') {
    return (
      <Card>
        <h2>📍 Wo gehört dieses Video hin? <CountdownInline endsAt={st.endsAt} /></h2>
        <p className="muted center">Tippe die passende Lücke in deiner Zeitlinie – dann bestätigen.</p>
        <div className="tl-list">
          {timeline.map((c, i) => (
            <Fragment key={c.id || i}>
              <button type="button" className={'tl-gap' + (sel === i ? ' sel' : '')} disabled={submitted} onClick={() => setSel(i)}>
                {sel === i ? '👉 ' : ''}{gapText(timeline, i)}
              </button>
              <div className={'tl-card' + (c.anchor ? ' anchor' : '')}>
                <span className="tl-year">{c.year}</span>
                <span className="tl-title">{c.title}</span>
              </div>
            </Fragment>
          ))}
          <button type="button" className={'tl-gap' + (sel === timeline.length ? ' sel' : '')} disabled={submitted} onClick={() => setSel(timeline.length)}>
            {sel === timeline.length ? '👉 ' : ''}{gapText(timeline, timeline.length)}
          </button>
        </div>
        {submitted ? (
          <div className="tl-wait">✅ Eingeordnet – warte auf die anderen…</div>
        ) : (
          <>
            <Btn disabled={sel === null} onClick={() => {
              if (sel === null) return;
              emit('tl:place', { gap: sel }, r => {
                if (r && r.ok) { setSentLocal(true); toast('Eingeordnet ✓'); }
                else toast((r && r.err) || 'Geht gerade nicht');
              });
            }}>{sel === null ? 'Lücke wählen' : '✅ Hier einordnen'}</Btn>
            {sel !== null && <Btn kind="alt" onClick={() => setSel(null)}>Auswahl aufheben</Btn>}
          </>
        )}
      </Card>
    );
  }

  if (st.phase === 'reveal') {
    const res = st.resolution || {};
    const result = (mine && mine.result) || ((st.results || []).find(r => r.id === myId) || null);
    const beforeTimeline = timeline.filter(c => !(c.year === res.year && !c.anchor));
    return (
      <Card>
        <div className="center muted">Runde {st.round + 1} / {st.total} – Auflösung</div>
        <div className="tl-year-big">{res.year}</div>
        <div className="center tv-big">{res.title}</div>
        {result ? (result.ok
          ? <div className="tv-big ok">✅ Richtig! +100</div>
          : (
            <>
              <div className="tv-big bad">❌ Leider falsch</div>
              <div className="center">Richtig wäre: <b>{gapText(beforeTimeline, res.correctGap)}</b></div>
              {result.gap !== null && <div className="center muted">Deine Wahl: {gapText(beforeTimeline, result.gap)}</div>}
            </>
          ))
          : <div className="center muted">Du warst in dieser Runde nicht dabei.</div>}
        <div className="center muted" style={{ marginTop: 8 }}>Punkte: <b>{mine ? mine.score : (st.scores[myId] || 0)}</b> · Weiter am TV</div>
      </Card>
    );
  }

  // done
  const rows = state.players.filter(p => p.id !== state.hostId)
    .map(p => ({ name: p.name, s: (st.scores || {})[p.id] || 0 }))
    .sort((a, b) => b.s - a.s);
  return (
    <Card>
      <h2>🏁 Fertig!</h2>
      <div className="tv-big">Du: {(mine ? mine.score : (st.scores[myId] || 0))} P</div>
      {rows.map((r, i) => <div key={i} className="rank-line">{i + 1}. {r.name} – {r.s} P</div>)}
    </Card>
  );
}

// ---------- Airhockey (TV = Spielfeld, Handy = Schläger) ----------
const AH_TEAM_NAME = { L: '🔴 Rot', R: '🔵 Blau' };
function ahTeamOf(st, myId) {
  if (!st || !st.teams) return null;
  if ((st.teams.L || []).includes(myId)) return 'L';
  if ((st.teams.R || []).includes(myId)) return 'R';
  return null;
}

export function AirhockeyCtrl({ st, state, myId, emit, toast }) {
  const live = useAhLive();
  const a = mergeAh(st, live);
  const myTeam = ahTeamOf(a, myId);
  if (!a) return <Card>Airhockey bereit – Team wählen und „Spiel starten“ unten antippen.</Card>;
  const players = (state && state.players) || [];
  const nameOfP = id => { const p = players.find(x => x.id === id); return p ? p.name : '?'; };
  const teamList = t => ((a.teams && a.teams[t]) || []).map(nameOfP).join(', ') || '–';
  const canSeat = a.phase === 'lobby' || a.phase === 'count';

  if (a.phase === 'lobby' || !myTeam) {
    return (
      <Card>
        <h2>🏒 Airhockey</h2>
        <p className="muted center">Zieh deinen Schläger auf dem Spielfeld unten mit dem Finger – dein Tor ist unten, der Puck läuft über den TV. Erster auf {a.target} Tore gewinnt.</p>
        {canSeat && (
          <>
            <div className="center muted">Wähle dein Team:</div>
            <div className="row">
              <Btn kind={myTeam === 'L' ? 'primary' : 'alt'} onClick={() => emit('ah:seat', { team: 'L' }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>🔴 Team Rot</Btn>
              <Btn kind={myTeam === 'R' ? 'primary' : 'alt'} onClick={() => emit('ah:seat', { team: 'R' }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>🔵 Team Blau</Btn>
            </div>
          </>
        )}
        <div className="ah-teams">
          <div><b>🔴 Rot:</b> {teamList('L')}</div>
          <div><b>🔵 Blau:</b> {teamList('R')}</div>
        </div>
        {a.phase === 'lobby' && <p className="muted center">Start: „▶ Spiel starten“ unten in der Spielsteuerung (mind. 1 Spieler pro Team).</p>}
        {a.phase === 'count' && <div className="tv-big">⏳ {a.cd || 0}</div>}
        {a.phase === 'goal' && <div className="tv-big">🥅 Tor für {AH_TEAM_NAME[a.goalFor]}!</div>}
        {a.phase === 'done' && <div className="tv-big">🏆 {AH_TEAM_NAME[a.winner]} gewinnt! {a.score[0]} : {a.score[1]}</div>}
        {!myTeam && a.phase !== 'lobby' && a.phase !== 'done' && <p className="muted center">Du schaust zu – beim nächsten Spiel Team wählen.</p>}
      </Card>
    );
  }

  return (
    <Card>
      <div className="ah-head">
        <span><b>{AH_TEAM_NAME[myTeam]}</b> · Du: {nameOfP(myId)}</span>
        <span className="muted">Erster auf {a.target}</span>
      </div>
      <div className="center score-line">🔴 {a.score[0]} : {a.score[1]} 🔵</div>
      {a.phase === 'done' ? (
        <div className="tv-big">{a.winner === myTeam ? '🏆 Gewonnen!' : '😢 Verloren – nochmal?'}<br /><small>{a.score[0]} : {a.score[1]}</small></div>
      ) : (
        <>
          <AhPad a={a} myId={myId} myTeam={myTeam} emit={emit} players={players} />
          {a.phase === 'count' && <div className="center tv-big">⏳ {a.cd || 0}</div>}
          {a.phase === 'goal' && <div className="center tv-big">🥅 Tor für {AH_TEAM_NAME[a.goalFor]}!</div>}
          <p className="muted center">Finger auf dem Feld ziehen = Schläger bewegen. Schau auf den TV!</p>
        </>
      )}
    </Card>
  );
}

function AhPad({ a, myId, myTeam, emit, players }) {
  const padRef = useRef(null);
  const drag = useRef(false);
  const lastSent = useRef(0);
  const send = (e, force) => {
    const el = padRef.current; if (!el) return;
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (!force && now - lastSent.current < 28) return;
    lastSent.current = now;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    const u = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const v = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    const y = u * 100;
    const d = (1 - v) * 100;
    const x = myTeam === 'L' ? d : 200 - d;
    emit('ah:move', { x, y });
  };
  const down = (e) => {
    e.preventDefault();
    drag.current = true;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {}
    send(e, true);
  };
  const move = (e) => { if (!drag.current) return; e.preventDefault(); send(e, false); };
  const up = (e) => { if (!drag.current) return; drag.current = false; send(e, true); };
  const pos = (x, y, team) => {
    const d = team === 'L' ? x : 200 - x;
    return { left: y + '%', top: (100 - d) + '%' };
  };
  const entries = Object.entries(a.paddles || {});
  const puck = a.puck || [100, 50];
  const pd = myTeam === 'L' ? puck[0] : 200 - puck[0];
  return (
    <div className="ahpad" ref={padRef}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="ahpad-line" />
      <div className={'ahpad-goal ' + myTeam} />
      <div className="ahpad-label">DEIN TOR ↓</div>
      {entries.filter(([, p]) => p[2] === myTeam).map(([id, p]) => {
        const pl = players.find(q => q.id === id);
        return (
          <div key={id} className={'ahdot ' + p[2] + (id === myId ? ' me' : '')} style={pos(p[0], p[1], p[2])}>
            {(pl && pl.avatar) || '🙂'}
          </div>
        );
      })}
      {pd <= 100 && <div className="ahpuck" style={{ left: Math.max(0, Math.min(100, puck[1])) + '%', top: (100 - Math.max(0, pd)) + '%' }} />}
    </div>
  );
}

// ---------- Heiße Kartoffel ----------
export function HotCtrl({ st, state, myId, emit, toast }) {
  if (!st) return <Card>Heiße Kartoffel bereit – „Spiel starten“ unten antippen.</Card>;
  const alive = st.alive || [];
  const others = alive.filter(a => a.id !== myId);
  if (st.phase === 'lobby') {
    return (
      <Card>
        <h2>🥔 Heiße Kartoffel</h2>
        <p className="muted center">Mind. 2 Spieler · Start unten in der Spielsteuerung. Wer die Kartoffel bei 💥 hält, fliegt raus.</p>
      </Card>
    );
  }
  if (st.phase === 'boom') {
    return (
      <Card>
        <div className="tv-big">💥 {(st.boomName || 'Jemand')} ist explodiert!</div>
        <p className="muted center">{st.boomId === myId ? 'Autsch – du warst es. Die nächste Runde kommt gleich…' : 'Glück gehabt – die nächste Runde kommt gleich…'}</p>
      </Card>
    );
  }
  if (st.phase === 'done') {
    return <Card><div className="tv-big">{st.winner ? '🏆 ' + st.winner + ' gewinnt!' : '🏁 Runde beendet!'}</div></Card>;
  }
  if (st.holderId === myId) {
    return (
      <Card>
        <div className="hot-phone mine">
          <div className="hot-phone-emoji">🔥🥔</div>
          <h2>DU hast die Kartoffel!</h2>
          <p className="muted center">Tippe auf jemanden, um sie weiterzugeben – schnell!</p>
        </div>
        <div className="hot-targets">
          {others.map(a => (
            <button key={a.id} type="button" className="hot-target" disabled={a.online === false}
              onClick={() => emit('hot:pass', { target: a.id }, r => { if (r && !r.ok) toast(r.err || 'Geht gerade nicht'); })}>
              <span className="hot-tava">{a.avatar || '🙂'}</span>
              <span>{a.name}</span>
              <span className="muted">{a.online === false ? 'offline' : 'Weitergeben →'}</span>
            </button>
          ))}
          {!others.length && <span className="muted center">Niemand mehr da – gleich explodiert sie?</span>}
        </div>
      </Card>
    );
  }
  return (
    <Card>
      <div className="hot-phone">
        <div className="hot-phone-emoji">🥔</div>
        <h2>Die Kartoffel ist bei {st.holder || '…'}</h2>
        <p className="muted center">Warte ab, bis sie bei dir landet – dann schnell weitergeben!</p>
      </div>
      <div className="chips center">
        {alive.map(a => (
          <span key={a.id} className={'chip' + (a.id === st.holderId ? ' hot-chip' : '') + (a.online === false ? ' off' : '')}>
            {a.avatar || '🙂'} {a.name}{a.id === st.holderId ? ' 🥔' : ''}
          </span>
        ))}
      </div>
    </Card>
  );
}

// ---------- Kreuz & Kreis ----------
export function TttCtrl({ st, myId, emit, toast }) {
  if (!st) return <Card>Warte auf TV…</Card>;
  const myMark = st.xId === myId ? 'X' : st.yId === myId ? 'O' : null;
  const b = st.board || [];
  return (
    <Card>
      <h2>❌⭕ Kreuz &amp; Kreis</h2>
      <div className="row">
        <Btn kind={myMark === 'X' ? 'primary' : 'alt'} onClick={() => emit('ttt:seat', { mark: 'X' }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>
          ❌ X {st.x || ''}{st.x && !st.xOnline ? ' (offline)' : ''}
        </Btn>
        <Btn kind={myMark === 'O' ? 'primary' : 'alt'} onClick={() => emit('ttt:seat', { mark: 'O' }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>
          ⭕ O {st.y || ''}{st.y && !st.yOnline ? ' (offline)' : ''}
        </Btn>
      </div>
      <div className="ttt-board small">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} type="button"
            className={'ttt-cell' + (b[i] === 'X' ? ' x' : b[i] === 'O' ? ' o' : '') + (!b[i] && !st.winner ? ' tap' : '')}
            onClick={() => { if (!b[i] && !st.winner) emit('ttt:move', { cell: i }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); }); }}>
            {b[i] === 'X' ? '✕' : b[i] === 'O' ? '◯' : ''}
          </button>
        ))}
      </div>
      <div className="center muted">
        Am Zug: {st.winner ? '–' : (st.turn === 'X' ? '❌ X' : '⭕ O')} · Serie ❌ {st.wins && st.wins.X || 0} : {st.wins && st.wins.O || 0} ⭕ · 🤝 {st.wins && st.wins.draw || 0}
      </div>
      {st.winner && <div className="tv-big">{st.winner === 'draw' ? '🤝 Unentschieden!' : '🏆 ' + (st.winner === 'X' ? '❌ X' : '⭕ O') + ' gewinnt die Runde!'}</div>}
      {!myMark && !st.winner && <p className="muted center">Wähle X oder O – dann tippe ein freies Feld.</p>}
      {myMark && !st.winner && st.turn !== myMark && <p className="muted center">Dein Zeichen: {myMark === 'X' ? '❌ X' : '⭕ O'} – warte auf den Zug.</p>}
    </Card>
  );
}

// ---------- Flottenjagd (Schiffe versenken) ----------
function seaPlacementCells(start, len, horiz) {
  const r = Math.floor(start / SEA_N), c = start % SEA_N, cells = [];
  for (let i = 0; i < len; i++) {
    const rr = horiz ? r : r + i, cc = horiz ? c + i : c;
    if (rr >= SEA_N || cc >= SEA_N) return null;
    cells.push(rr * SEA_N + cc);
  }
  return cells;
}
function seaRandomShipsClient() {
  for (let tries = 0; tries < 300; tries++) {
    const ships = [], used = new Set(); let ok = true;
    for (const len of SEA_SHIPS) {
      let placed = null;
      for (let k = 0; k < 80 && !placed; k++) {
        const cells = seaPlacementCells(Math.floor(Math.random() * 64), len, Math.random() < 0.5);
        if (!cells || cells.some(n => used.has(n))) continue;
        placed = cells;
      }
      if (!placed) { ok = false; break; }
      placed.forEach(n => used.add(n)); ships.push(placed);
    }
    if (ok) return ships;
  }
  return [[0, 1, 2, 3], [16, 17, 18], [32, 33, 34], [48, 49], [63]];
}
function SeaGrid({ shots, sunkCells, fleet, onCell, editable }) {
  const sunk = new Set(sunkCells || []);
  const fleetCells = new Set();
  for (const ship of fleet || []) for (const c of ship) fleetCells.add(c);
  return (
    <div className="sea-grid phone">
      {Array.from({ length: SEA_N * SEA_N }, (_, i) => {
        const v = (shots || {})[i];
        const mine = fleetCells.has(i);
        const cls = 'sea-cell' + (v === 'miss' ? ' miss' : '') + (v === 'hit' ? ' hit' : '') + (sunk.has(i) ? ' sunk' : '') + (mine ? ' mine' : '');
        if (onCell) {
          return <button key={i} type="button" className={cls + (editable ? ' tap' : '')} onClick={() => onCell(i)}>{v === 'miss' ? '•' : v === 'hit' ? (sunk.has(i) ? '🔥' : '💥') : (mine ? '▪' : '')}</button>;
        }
        return <div key={i} className={cls}>{v === 'miss' ? '•' : v === 'hit' ? (sunk.has(i) ? '🔥' : '💥') : (mine ? '▪' : '')}</div>;
      })}
    </div>
  );
}

export function SeaCtrl({ st, myId, emit, sea, toast }) {
  const [slots, setSlots] = useState([null, null, null, null, null]);
  const [selSlot, setSelSlot] = useState(0);
  const [orient, setOrient] = useState(true);
  const roundKey = st ? ((st.round || 0) + ':' + st.phase + ':' + (st.aId || 'x') + ':' + (st.bId || 'y')) : 'none';
  useEffect(() => { setSlots([null, null, null, null, null]); setSelSlot(0); setOrient(true); }, [roundKey]);
  if (!st) return <Card>Flottenjagd bereit – unten „Neues Spiel“ antippen.</Card>;
  const mySide = st.aId === myId ? 'A' : st.bId === myId ? 'B' : null;
  const priv = sea && st.round && sea.round === st.round ? sea : null;

  if (st.phase === 'lobby' || !mySide) {
    return (
      <Card>
        <h2>🚢 Flottenjagd</h2>
        <p className="muted center">2 Spieler · Schiffe versenken auf 8×8. Jeder setzt 5 Schiffe (4, 3, 3, 2, 1) und schießt abwechselnd. Treffer = nochmal schießen.</p>
        {st.phase === 'lobby' && !mySide && (
          <>
            <div className="center muted">Wähle deine Seite:</div>
            <div className="row">
              <Btn kind="alt" onClick={() => emit('sea:seat', { side: 'A' }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>🅰 Seite A {st.a && st.a.name ? '(' + st.a.name + ')' : ''}</Btn>
              <Btn kind="alt" onClick={() => emit('sea:seat', { side: 'B' }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>🅱 Seite B {st.b && st.b.name ? '(' + st.b.name + ')' : ''}</Btn>
            </div>
          </>
        )}
        {mySide && st.phase === 'lobby' && <p className="muted center">Warte, bis der Gegner eine Seite wählt…</p>}
        {!mySide && st.phase !== 'lobby' && <p className="muted center">Du schaust zu – beim nächsten Spiel Seite wählen.</p>}
      </Card>
    );
  }

  const myInfo = mySide === 'A' ? st.a : st.b;
  const oppSide = mySide === 'A' ? 'B' : 'A';
  const oppInfo = oppSide === 'A' ? st.a : st.b;

  if (st.phase === 'place') {
    const allSet = slots.every(Boolean);
    const serverReady = !!(myInfo && myInfo.ready);
    if (serverReady) {
      const fleet = (priv && priv.fleet) ? priv.fleet : slots.filter(Boolean);
      return (
        <Card>
          <h2>🚢 Flottenjagd – {mySide === 'A' ? '🅰' : '🅱'}</h2>
          <div className="tv-big ok">✅ Flotte bereit!</div>
          <p className="muted center">Warte, bis der Gegner seine Flotte gesetzt hat…</p>
          <SeaGrid shots={{}} fleet={fleet} />
        </Card>
      );
    }
    const ownerOf = i => slots.findIndex(cells => cells && cells.includes(i));
    const placedSet = new Set(slots.filter(Boolean).flat());
    const onOwnCell = i => {
      const owner = ownerOf(i);
      if (owner >= 0) {
        const next = slots.slice(); next[owner] = null; setSlots(next); setSelSlot(owner); return;
      }
      let slot = selSlot;
      if (slots[slot]) slot = slots.findIndex(c => !c);
      if (slot < 0) { toast('Alle Schiffe sind schon gesetzt – tippe ein Schiff an, um es zu entfernen.'); return; }
      const cells = seaPlacementCells(i, SEA_SHIPS[slot], orient);
      if (!cells) return toast('Passt nicht – das Schiff würde über den Rand ragen.');
      if (cells.some(c => placedSet.has(c))) return toast('Da liegt schon ein Schiff – bitte woanders setzen.');
      const next = slots.slice(); next[slot] = cells; setSlots(next);
      const nx = next.findIndex(c => !c); setSelSlot(nx < 0 ? slot : nx);
    };
    return (
      <Card>
        <h2>🚢 Flotte setzen – {mySide === 'A' ? '🅰' : '🅱'} <span className="muted">({slots.filter(Boolean).length}/5)</span></h2>
        <p className="muted center">Schiff wählen, dann ein Feld antippen. Schiff antippen = entfernen.</p>
        <div className="chips center">
          {SEA_SHIPS.map((len, idx) => (
            <button key={idx} type="button" className={'sea-ship-btn' + (selSlot === idx ? ' sel' : '') + (slots[idx] ? ' done' : '')}
              onClick={() => setSelSlot(idx)}>
              {'🚢'.repeat(1)} {len}er {slots[idx] ? '✓' : ''}
            </button>
          ))}
        </div>
        <div className="row">
          <Btn kind="alt" onClick={() => setOrient(o => !o)}>↔/↕ {orient ? 'Waagerecht ↔' : 'Senkrecht ↕'}</Btn>
          <Btn kind="alt" onClick={() => { setSlots(seaRandomShipsClient()); setSelSlot(0); }}>🎲 Zufällig</Btn>
        </div>
        <SeaGrid shots={{}} fleet={slots.filter(Boolean)} onCell={onOwnCell} editable />
        {serverReady ? null : (
          <Btn disabled={!allSet} onClick={() => {
            if (!allSet) return;
            emit('sea:fleet', { ships: slots.map(cells => ({ cells: cells || [] })) }, r => { if (!r || !r.ok) toast((r && r.err) || 'Fehler'); });
          }}>{allSet ? '✅ Flotte abschicken' : 'Erst alle 5 Schiffe setzen'}</Btn>
        )}
      </Card>
    );
  }

  // play / done
  const myTurn = st.phase === 'play' && st.turn === mySide && !st.winner;
  const shotsAtOpp = (st.shotsAt && st.shotsAt[oppSide]) || {};
  const shotsAtMe = (st.shotsAt && st.shotsAt[mySide]) || {};
  const myFleet = (priv && priv.fleet) || [];
  const oppSunk = (oppInfo && oppInfo.sunk) || [];
  const onTarget = i => {
    if (!myTurn || shotsAtOpp[i] !== undefined) return;
    emit('sea:shoot', { cell: i }, r => {
      if (!r || !r.ok) { if (r && r.err) toast(r.err); return; }
      toast(r.sunk ? '🔥 Schiff versenkt – nochmal!' : r.hit ? '💥 Treffer – nochmal!' : '💧 Wasser – Gegner ist dran');
    });
  };
  const winnerName = st.winner ? ((st.winner === 'A' ? st.a : st.b) || {}).name : null;
  return (
    <Card>
      <h2>🚢 Flottenjagd – {mySide === 'A' ? '🅰' : '🅱'} {myInfo && myInfo.name ? '(' + myInfo.name + ')' : ''}</h2>
      {st.phase === 'done' ? (
        <div className="tv-big">{st.winner === mySide ? '🏆 Gewonnen!' : '😢 Verloren – nochmal?'}</div>
      ) : (
        <div className={'turnb' + (myTurn ? ' me' : '')}>
          {myTurn ? '🔔 DU bist dran – tippe aufs gegnerische Feld!' : '⏳ ' + ((oppInfo && oppInfo.name) || 'Gegner') + ' ist am Zug…'}
        </div>
      )}
      {st.lastShot && (
        <div className="center muted">
          Letzter Schuss ({st.lastShot.by === 'A' ? '🅰' : '🅱'}): {st.lastShot.hit ? (st.lastShot.sunk ? '🔥 Schiff versenkt!' : '💥 Treffer!') : '💧 Wasser!'}
        </div>
      )}
      <h3>🎯 Gegnerisches Feld – {oppInfo && oppInfo.name ? oppInfo.name : '–'} <span className="muted">(🚢 {oppInfo && oppInfo.shipsLeft !== undefined ? oppInfo.shipsLeft : '–'} übrig)</span></h3>
      <SeaGrid shots={shotsAtOpp} sunkCells={oppSunk} onCell={onTarget} editable={myTurn} />
      <h3>🛡️ Dein Feld</h3>
      <SeaGrid shots={shotsAtMe} sunkCells={(priv && priv.mySunk) || []} fleet={myFleet} />
      <p className="muted center">Treffer = nochmal schießen. Alle 5 Schiffe des Gegners versenken = Sieg!</p>
      {st.phase === 'done' && <div className="muted center">{st.winner === 'A' ? '🅰 ' : '🅱 '}{winnerName || ''} gewinnt!</div>}
    </Card>
  );
}

// ---------- Maulwurf-Alarm ----------
export function MoleCtrl({ st, myId, emit, mole, toast }) {
  const [snap, setSnap] = useState(null);
  const now = useNow(80);
  useEffect(() => { if (mole) setSnap({ ...mole, at: Date.now() }); else setSnap(null); }, [mole]);
  if (!st) return <Card>Maulwurf-Alarm bereit – „Spiel starten“ unten antippen.</Card>;
  if (st.phase === 'lobby') {
    return (
      <Card>
        <h2>🔨 Maulwurf-Alarm</h2>
        <p className="muted center">30 Sekunden · Tippe die Maulwürfe, sobald sie auftauchen. Wer am meisten trifft, gewinnt!</p>
      </Card>
    );
  }
  const my = (st.players || []).find(p => p.id === myId);
  const score = my ? (my.score || 0) : 0;
  if (!my) {
    if (st.phase === 'done') {
      const names = (st.winners || []).map(w => w.name).join(', ');
      return (
        <Card>
          <div className="tv-big">{names ? '🏆 ' + names + ' gewinnt!' : '🏁 Runde vorbei!'}</div>
          <p className="muted center">Du warst nicht dabei – beim nächsten Start bist du es.</p>
        </Card>
      );
    }
    return <Card><h2>🔨 Maulwurf-Alarm</h2><p className="muted center">Runde läuft – du schaust zu. Beim nächsten Start bist du dabei!</p></Card>;
  }
  if (st.phase === 'done') {
    const names = (st.winners || []).map(w => w.name).join(', ');
    return (
      <Card>
        <div className="tv-big">Dein Ergebnis: {score} 🐹</div>
        {names ? <div className="tv-big">🏆 {names} gewinnt!</div> : <div className="muted center">Niemand hat getroffen.</div>}
      </Card>
    );
  }
  const mySnap = snap && snap.round === st.round && snap.phase === 'play' ? snap : null;
  const active = new Set();
  if (mySnap) for (const m of mySnap.moles || []) if ((now - mySnap.at) < (m.ttl || 0)) active.add(m.hole);
  return (
    <Card>
      <h2>🔨 Maulwurf-Alarm <CountdownInline endsAt={st.endsAt} /></h2>
      <div className="center score-line">🐹 {score}</div>
      <div className="mole-grid">
        {Array.from({ length: 9 }, (_, i) => {
          const up = active.has(i);
          return (
            <button key={i} type="button" className={'mole-hole' + (up ? ' up' : '')}
              onPointerDown={e => {
                e.preventDefault();
                emit('mole:whack', { hole: i }, r => {
                  if (r && !r.ok && up) toast(r.err || 'Daneben!');
                });
              }}>
              {up ? '🐹' : ''}
            </button>
          );
        })}
      </div>
      <p className="muted center">Tippe die Maulwürfe, sobald sie aus dem Loch kommen!</p>
      <div className="chips center">
        {(st.players || []).map(p => (
          <span key={p.id} className={'chip' + (p.id === myId ? ' hot-chip' : '') + (p.online === false ? ' off' : '')}>
            {p.avatar || '🙂'} {p.name}: {p.score || 0}
          </span>
        ))}
      </div>
    </Card>
  );
}

export function AvatarPicker({ value, onPick }) {  return (
    <div className="avrow">
      {AVATARS.map(a => (
        <button key={a} type="button" className={a === value ? 'sel' : ''} onClick={() => onPick(a)}>{a}</button>
      ))}
    </div>
  );
}
