'use strict';
import { GAMES } from '../lib.js';
import { Card, Btn, Chip, QR, Countdown } from '../ui.jsx';
import {
  QuizStage, ChessStage, FrStage, SlfStage, BingoStage, VierStage,
  WolfStage, GwStage, BluffStage, MrStage, WgStage, WvStage, TlStage, AirhockeyStage,
  HotStage, TttStage, SeaStage, MoleStage,
} from './stages.jsx';

// TV-Gesamtansicht (reine Props – Socket-Wiring passiert in entry-tv.jsx)
export function TvView({ state, emit, code, url, now, toast }) {
  if (!state) return <div className="wrap"><div className="card center">Verbinde…</div></div>;
  const phones = state.players.filter(p => p.id !== state.hostId);
  const online = phones.filter(p => p.online !== false).length;
  // Punktestand nur für das gerade aktive Spiel anzeigen (alte Spiel-Substates bleiben im Raum)
  const scoreMap = ({
    quiz: state.quiz && state.quiz.scores,
    slf: state.slf && state.slf.scores,
    tl: state.tl && state.tl.scores,
    mole: state.mole && Object.fromEntries((state.mole.players || []).map(p => [p.id, p.score || 0])),
  })[state.game] || null;

  return (
    <div className="wrap tv">
      <div className="hostbar card">
        <div>
          <div className="muted">📱 Handy öffnen:</div>
          <div className="joinurl">{url.replace(/^https?:\/\//, '')}</div>
          <div className="muted">Code eingeben:</div>
          <div className="code">{code || '····'}</div>
        </div>
        <div className="center">
          <QR text={url} />
          <div className="muted">QR scannen 📷</div>
        </div>
      </div>

      <Card>
        <h2>Drin ({online}) – Spiel wählen</h2>
        <div className="chips">
          {phones.length
            ? phones.map(p => (
              <Chip key={p.id} off={p.online === false} onKick={() => emit('host:kick', { playerId: p.id }, r => { if (r && !r.ok) toast(r.err || 'Fehler'); })}>
                {p.avatar || '🙂'} <b>{p.name}</b>
              </Chip>
            ))
            : <span className="muted">Noch niemand da – Code und QR stehen oben.</span>}
        </div>
        <div className="cards picker">
          {GAMES.map(g => {
            const active = state.game === g.id;
            const ok = online >= g.min;
            return (
              <div key={g.id} className={'gcard' + (active ? ' live' : '')}>
                <div className="gicon">{g.icon}</div>
                <h3>{g.name}</h3>
                <p className="muted">{g.desc} · {g.min}+ Spieler{ok ? '' : ' (noch zu wenig drin)'}</p>
                <Btn kind={active ? 'primary' : 'alt'} onClick={() => emit('select-game', { game: g.id })}>
                  {active ? '● Läuft' : 'Wählen'}
                </Btn>
              </div>
            );
          })}
        </div>
        <p className="muted">So geht's: 1. Gleiches WLAN 2. URL öffnen oder QR scannen 3. Code + Name eingeben, los!</p>
      </Card>

      <Card className="center ctlrow">
        <GameControls state={state} emit={emit} toast={toast} />
      </Card>

      <div id="stage" className="stage">
        <Stage state={state} emit={emit} now={now} />
      </div>

      <Card>
        <h2>Punkte / Spieler</h2>
        {state.players.map(p => {
          const sc = scoreMap ? ' – ' + (scoreMap[p.id] || 0) + ' P' : '';
          return (
            <div key={p.id} className="player-line">
              <span className={p.online === false ? 'off' : 'on'}>●</span> {p.name}
              {p.id === state.hostId ? ' 📺' : ''}{sc}
            </div>
          );
        }) || null}
      </Card>
      <p className="center"><a href="/">← Start</a></p>
    </div>
  );
}

function Stage({ state, emit, now }) {
  const st = state[state.game];
  switch (state.game) {
    case 'quiz': return <QuizStage st={st} state={state} now={now} />;
    case 'tl': return <TlStage st={st} state={state} emit={emit} now={now} />;
    case 'ah': return <AirhockeyStage st={st} state={state} />;
    case 'hot': return <HotStage st={st} state={state} />;
    case 'ttt': return <TttStage st={st} state={state} />;
    case 'sea': return <SeaStage st={st} state={state} />;
    case 'mole': return <MoleStage st={st} state={state} now={now} />;
    case 'chess': return <ChessStage st={st} state={state} />;
    case 'fr': return <FrStage st={st} state={state} />;
    case 'slf': return <SlfStage st={st} state={state} emit={emit} now={now} />;
    case 'bingo': return <BingoStage st={st} state={state} />;
    case 'vier': return <VierStage st={st} state={state} />;
    case 'wolf': return <WolfStage st={st} state={state} />;
    case 'gw': return <GwStage st={st} state={state} />;
    case 'bluff': return <BluffStage st={st} state={state} />;
    case 'mr': return <MrStage st={st} state={state} now={now} />;
    case 'wg': return <WgStage st={st} state={state} />;
    case 'wv': return <WvStage st={st} state={state} now={now} />;
    default: return null;
  }
}

function GameControls({ state, emit, toast }) {
  const B = (ev, label, warn) => warn
    ? <Btn key={ev} kind="warn" onClick={() => emit(ev, undefined, r => { if (r && !r.ok) toast(r.err || 'Geht gerade nicht'); })}>{label}</Btn>
    : <Btn key={ev} kind="alt" onClick={() => emit(ev)}>{label}</Btn>;
  switch (state.game) {
    case 'quiz': return <>{B('quiz:start', 'Quiz starten', 1)}{B('quiz:next', 'Weiter →')}</>;
    case 'tl': {
      const phase = state.tl && state.tl.phase;
      if (!phase || phase === 'done') return <>{B('tl:start', 'Spiel starten', 1)}</>;
      if (phase === 'video') return <>{B('tl:skipVideo', '⏭ Video überspringen')}</>;
      if (phase === 'placing') return <>{B('tl:revealNow', 'Auflösung zeigen →')}</>;
      if (phase === 'reveal') return <>{B('tl:next', 'Weiter →')}</>;
      return null;
    }
    case 'ah': {
      const phase = state.ah && state.ah.phase;
      return <>{B('ah:start', phase && phase !== 'lobby' && phase !== 'done' ? '🔄 Neues Spiel' : 'Spiel starten', 1)}</>;
    }
    case 'hot': {
      const phase = state.hot && state.hot.phase;
      return <>{B('hot:start', phase && phase !== 'lobby' && phase !== 'done' ? '🔄 Neues Spiel' : 'Spiel starten', 1)}</>;
    }
    case 'ttt': return <>{B('ttt:reset', 'Neue Runde')}</>;
    case 'sea': {
      const phase = state.sea && state.sea.phase;
      return <>{B('sea:reset', phase === 'place' || phase === 'play' ? '🔄 Neues Spiel' : 'Neues Spiel', phase === 'place' || phase === 'play' ? 0 : 1)}</>;
    }
    case 'mole': {
      const phase = state.mole && state.mole.phase;
      return <>{B('mole:start', phase === 'play' ? '🔄 Neustart' : 'Spiel starten', 1)}</>;
    }
    case 'chess': return <>{B('chess:reset', 'Neues Spiel')}</>;
    case 'fr': return <>{B('fr:start', 'Karten geben', 1)}{B('fr:skip', '⏭ Zug überspringen (bei Offline)')}</>;
    case 'slf': return <>{B('slf:start', 'Runde starten (Zufallsbuchstabe)', 1)}{B('slf:stop', 'Stopp! (Einsammeln)')}<CountdownHint state={state} />{B('slf:score', 'Auswerten →')}</>;
    case 'bingo': return <>{B('bingo:start', 'Neues Spiel', 1)}{B('bingo:draw', 'Zahl ziehen 🎱', 1)}</>;
    case 'vier': return <>{B('vier:reset', 'Neues Spiel')}</>;
    case 'wolf': return <>{B('wolf:start', 'Spiel starten (Rollen verteilen)', 1)}{B('wolf:endnight', 'Nacht beenden → Tag')}{B('wolf:endday', 'Abstimmung beenden → Nacht')}</>;
    case 'gw': return <>{B('gw:start', 'Neue Runde', 1)}</>;
    case 'bluff': return <>{B('bluff:start', 'Neue Hand geben', 1)}</>;
    case 'mr': return <>{B('mr:start', 'Neue Runde (nächster malt)', 1)}{B('mr:end', 'Runde beenden')}</>;
    case 'wg': return <>{B('wg:start', 'Neues Spiel', 1)}</>;
    case 'wv': return <>{B('wv:start', 'Neues Spiel (Teams mischen)', 1)}{B('wv:endturn', 'Durchgang beenden → Teamwechsel')}</>;
    default: return <span className="muted">Kein Spiel gewählt</span>;
  }
}

function CountdownHint({ state }) {
  if (!state.slf || state.slf.phase !== 'reveal') return null;
  return <span className="muted" style={{ alignSelf: 'center' }}>→ Auswerten zählt die Punkte (einmal!)</span>;
}
