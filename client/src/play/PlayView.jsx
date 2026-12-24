'use strict';
import { GAMES, GAME_NAME, gamePhaseWaiting, turnInfo } from '../lib.js';
import { Card, Btn, TurnBanner } from '../ui.jsx';
import {
  QuizCtrl, ChessCtrl, FrCtrl, SlfCtrl, BingoCtrl, VierCtrl,
  WolfCtrl, GwCtrl, BluffCtrl, MrCtrl, WgCtrl, WvCtrl, TlCtrl, AirhockeyCtrl,
  HotCtrl, TttCtrl, SeaCtrl, MoleCtrl,
} from './ctrls.jsx';

// Handy-Gesamtansicht (reine Props – Socket-Wiring passiert in entry-play.jsx)
export function PlayView({ state, myId, emit, me, priv, toast, copyLink }) {
  if (!state) return null;
  const ti = turnInfo(state, myId, priv);
  const st = state[state.game];

  return (
    <div className="wrap play">
      <TurnBanner ti={ti} />
      <Roster state={state} myId={myId} waiting={gamePhaseWaiting(state)} />

      <div className="center">
        <Btn kind="alt" onClick={copyLink}>🔗 Einladungs-Link kopieren</Btn>
      </div>

      <Controller state={state} st={st} myId={myId} emit={emit} priv={priv} toast={toast} />

      <details className="card">
        <summary>🎬 Spielsteuerung (geht auch ohne TV – antippen)</summary>
        <div className="muted">Spiel wechseln:</div>
        <div className="switcher">
          {GAMES.map(g => (
            <button key={g.id} type="button"
              className={'btn btn-alt sw' + (state.game === g.id ? ' active' : '')}
              onClick={() => emit('select-game', { game: g.id })}>{g.icon}</button>
          ))}
        </div>
        <GameButtons state={state} emit={emit} toast={toast} />
      </details>

      <p className="center muted">Spiel: {GAME_NAME[state.game] || state.game} · {me.avatar} {me.name}</p>
    </div>
  );
}

function Roster({ state, myId, waiting }) {
  const others = state.players.filter(p => p.id !== myId && p.id !== state.hostId);
  return (
    <div className="center">
      {others.length > 0 && (
        <div className="chips center">
          {others.map(p => (
            <span key={p.id} className={'chip' + (p.online === false ? ' off' : '')}>{p.avatar || '🙂'} {p.name}</span>
          ))}
        </div>
      )}
      {waiting && <div className="center muted">Du bist drin! 👀 Schau auf den TV…</div>}
    </div>
  );
}

function Controller({ state, st, myId, emit, priv, toast }) {
  switch (state.game) {
    case 'quiz': return <QuizCtrl st={st} state={state} myId={myId} emit={emit} />;
    case 'tl': return <TlCtrl st={st} state={state} myId={myId} emit={emit} tl={priv.tl} toast={toast} />;
    case 'ah': return <AirhockeyCtrl st={st} state={state} myId={myId} emit={emit} toast={toast} />;
    case 'hot': return <HotCtrl st={st} state={state} myId={myId} emit={emit} toast={toast} />;
    case 'ttt': return <TttCtrl st={st} myId={myId} emit={emit} toast={toast} />;
    case 'sea': return <SeaCtrl st={st} myId={myId} emit={emit} sea={priv.sea} toast={toast} />;
    case 'mole': return <MoleCtrl st={st} myId={myId} emit={emit} mole={priv.mole} toast={toast} />;
    case 'chess': return <ChessCtrl st={st} state={state} myId={myId} emit={emit} toast={toast} />;
    case 'fr': return <FrCtrl st={st} state={state} emit={emit} hand={priv.hand} toast={toast} />;
    case 'slf': return <SlfCtrl st={st} state={state} myId={myId} emit={emit} toast={toast} />;
    case 'bingo': return <BingoCtrl st={st} emit={emit} bcard={priv.bcard} toast={toast} />;
    case 'vier': return <VierCtrl st={st} emit={emit} toast={toast} />;
    case 'wolf': return <WolfCtrl st={st} state={state} myId={myId} emit={emit} wrole={priv.wrole} toast={toast} />;
    case 'gw': return <GwCtrl st={st} state={state} myId={myId} emit={emit} gkey={priv.gkey} toast={toast} />;
    case 'bluff': return <BluffCtrl st={st} myId={myId} emit={emit} bhand={priv.bhand} toast={toast} />;
    case 'mr': return <MrCtrl st={st} state={state} myId={myId} emit={emit} mword={priv.mword} toast={toast} />;
    case 'wg': return <WgCtrl st={st} myId={myId} emit={emit} toast={toast} />;
    case 'wv': return <WvCtrl st={st} myId={myId} emit={emit} vcard={priv.vcard} toast={toast} />;
    default: return <Card>Unbekanntes Spiel</Card>;
  }
}

function GameButtons({ state, emit, toast }) {
  const B = (ev, label, warn) => warn
    ? <Btn key={ev} kind="warn" onClick={() => emit(ev, undefined, r => { if (r && !r.ok) toast(r.err || 'Geht gerade nicht'); })}>{label}</Btn>
    : <Btn key={ev} kind="alt" onClick={() => emit(ev)}>{label}</Btn>;
  switch (state.game) {
    case 'quiz': return <>{B('quiz:start', '▶ Quiz starten', 1)}{B('quiz:next', 'Weiter →')}</>;
    case 'tl': {
      const phase = state.tl && state.tl.phase;
      if (!phase || phase === 'done') return <>{B('tl:start', '▶ Spiel starten', 1)}</>;
      if (phase === 'video') return <>{B('tl:skipVideo', '⏭ Video überspringen')}</>;
      if (phase === 'placing') return <>{B('tl:revealNow', '👁 Auflösung zeigen')}</>;
      if (phase === 'reveal') return <>{B('tl:next', 'Weiter →')}</>;
      return null;
    }
    case 'ah': {
      const phase = state.ah && state.ah.phase;
      return <>{B('ah:start', phase && phase !== 'lobby' && phase !== 'done' ? '🔄 Neues Spiel' : '▶ Spiel starten', 1)}</>;
    }
    case 'hot': {
      const phase = state.hot && state.hot.phase;
      return <>{B('hot:start', phase && phase !== 'lobby' && phase !== 'done' ? '🔄 Neues Spiel' : '▶ Spiel starten', 1)}</>;
    }
    case 'ttt': return <>{B('ttt:reset', '🔄 Neue Runde')}</>;
    case 'sea': {
      const phase = state.sea && state.sea.phase;
      return <>{B('sea:reset', phase === 'place' || phase === 'play' ? '🔄 Neues Spiel' : 'Neues Spiel', 1)}</>;
    }
    case 'mole': {
      const phase = state.mole && state.mole.phase;
      return <>{B('mole:start', phase === 'play' ? '🔄 Neustart' : '▶ Spiel starten', 1)}</>;
    }
    case 'chess': return <>{B('chess:reset', '🔄 Neues Spiel')}</>;
    case 'fr': return <>{B('fr:start', '🃏 Karten geben', 1)}{B('fr:skip', '⏭ Zug überspringen')}</>;
    case 'slf': return <>{B('slf:start', '▶ Runde starten', 1)}{B('slf:stop', '⏹ Stopp!')}{B('slf:score', 'Auswerten →')}</>;
    case 'bingo': return <>{B('bingo:start', '▶ Neues Spiel', 1)}{B('bingo:draw', '🎱 Zahl ziehen', 1)}</>;
    case 'vier': return <>{B('vier:reset', '🔄 Neues Spiel')}</>;
    case 'wolf': return <>{B('wolf:start', '▶ Spiel starten', 1)}{B('wolf:endnight', '🌙→☀️ Nacht beenden')}{B('wolf:endday', '🗳️ Abstimmung beenden')}</>;
    case 'gw': return <>{B('gw:start', '▶ Neue Runde', 1)}</>;
    case 'bluff': return <>{B('bluff:start', '🂠 Neue Hand', 1)}</>;
    case 'mr': return <>{B('mr:start', '▶ Neue Runde', 1)}{B('mr:end', '⏹ Runde beenden')}</>;
    case 'wg': return <>{B('wg:start', '▶ Neues Spiel', 1)}</>;
    case 'wv': return <>{B('wv:start', '▶ Neues Spiel', 1)}{B('wv:endturn', '⏭ Durchgang beenden')}</>;
    default: return null;
  }
}
