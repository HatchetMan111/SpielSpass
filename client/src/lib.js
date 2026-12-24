'use strict';
// Geteilte Konstanten + kleine Helfer für alle drei Seiten (Start / TV / Handy)

export const GAMES = [
  { id: 'quiz', name: 'Quiz', icon: '❓', desc: 'Fragen + Punkte', min: 1 },
  { id: 'tl', name: 'Zeitvideo', icon: '🎬', desc: 'YouTube-Videos einordnen', min: 1 },
  { id: 'ah', name: 'Airhockey', icon: '🏒', desc: '2 Teams · Schläger ziehen', min: 2 },
  { id: 'hot', name: 'Heiße Kartoffel', icon: '🥔', desc: '2–12 · Weitergeben, bevor sie knallt', min: 2 },
  { id: 'ttt', name: 'Kreuz & Kreis', icon: '❌', desc: '2 Spieler · Drei in einer Reihe', min: 2 },
  { id: 'sea', name: 'Flottenjagd', icon: '🚢', desc: '2 Spieler · Schiffe versenken', min: 2 },
  { id: 'mole', name: 'Maulwurf-Alarm', icon: '🔨', desc: '1–12 · Schnelle Hände', min: 1 },
  { id: 'chess', name: 'Schach', icon: '♟', desc: '2 Spieler · Brett tippen', min: 2 },
  { id: 'fr', name: 'Farbrausch', icon: '🃏', desc: '2–6 · Kartenspiel', min: 2 },
  { id: 'slf', name: 'Stadt-Land-Fluss', icon: '✏️', desc: 'Timer + Kontrolle', min: 1 },
  { id: 'bingo', name: 'Bingo', icon: '🎱', desc: 'Karten aufs Handy', min: 1 },
  { id: 'vier', name: 'Vier in Reihe', icon: '🔴', desc: '2 Spieler', min: 2 },
  { id: 'wolf', name: 'Dorf & Wölfe', icon: '🐺', desc: '4–12 · Rollen', min: 4 },
  { id: 'gw', name: 'Geheimworte', icon: '🕵️', desc: '2 Teams + Chefs', min: 3 },
  { id: 'bluff', name: 'Bluff-Poker', icon: '🂠', desc: '2–8 · Chips', min: 2 },
  { id: 'mr', name: 'Malen & Raten', icon: '🎨', desc: '3+ · Canvas', min: 2 },
  { id: 'wg', name: 'Würfelglück', icon: '🎲', desc: '1–6 · Kniffel', min: 1 },
  { id: 'wv', name: 'Wortverbot', icon: '🤐', desc: '2 Teams · 60 s', min: 4 },
];

export const GAME_NAME = Object.fromEntries(GAMES.map(g => [g.id, g.name]));

export const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐯', '🐨', '🐵', '🦄', '🐝', '⚽', '🎮', '🚀'];

export const PIECES_W = { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' };
export const PIECES_B = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
export const SUIT = { h: '♥', d: '♦', c: '♣', s: '♠' };

export const FR_COLORS = ['R', 'G', 'B', 'Y'];
export const FR_LABEL = { R: 'Rot', G: 'Grün', B: 'Blau', Y: 'Gelb', W: 'Wild' };

export const WG_CATS = [
  ['ones', '1er'], ['twos', '2er'], ['threes', '3er'], ['fours', '4er'], ['fives', '5er'], ['sixes', '6er'],
  ['three', '3 Gleiche'], ['four', '4 Gleiche'], ['full', 'Full House'], ['small', 'Kl. Straße'], ['large', 'Gr. Straße'], ['kniffel', 'Kniffel'], ['chance', 'Chance'],
];

export const MR_COLORS = ['#111111', '#dc2626', '#2563eb', '#16a34a', '#d97706'];
export const SEA_SHIPS = [4, 3, 3, 2, 1];
export const SEA_N = 8;

export function fmtCd(ts, now) {
  if (!ts) return '';
  const s = Math.max(0, Math.round((ts - (now || Date.now())) / 1000));
  return '⏱ ' + (s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + 's');
}

export function gamePhaseWaiting(state) {
  if (!state) return true;
  const g = state.game;
  if (g === 'quiz') return !state.quiz || state.quiz.phase === 'lobby';
  if (g === 'tl') return !state.tl || state.tl.phase === 'video' || state.tl.phase === 'done';
  if (g === 'wolf') return !state.wolf || state.wolf.phase === 'lobby';
  if (g === 'mr') return !state.mr;
  if (g === 'ah') return !state.ah || state.ah.phase === 'lobby';
  if (g === 'hot') return !state.hot || state.hot.phase === 'lobby';
  if (g === 'ttt') return !state.ttt;
  if (g === 'sea') return !state.sea || state.sea.phase === 'lobby';
  if (g === 'mole') return !state.mole || state.mole.phase === 'lobby';
  return !state[g];
}

export function winKeyOf(state) {
  if (!state) return null;
  if (state.quiz && state.quiz.phase === 'done') return 'quiz';
  if (state.fr && state.fr.winner) return 'fr:' + state.fr.winner;
  if (state.vier && state.vier.winner) return 'vier:' + state.vier.winner;
  if (state.bingo && state.bingo.winner) return 'bingo:' + state.bingo.winner;
  if (state.wolf && state.wolf.winner) return 'wolf:' + state.wolf.winner;
  if (state.gw && state.gw.winner) return 'gw:' + state.gw.winner;
  if (state.bluff && state.bluff.phase === 'done') return 'bluff:' + (state.bluff.winners || []).join(',');
  if (state.wg && state.wg.done) return 'wg:' + (state.wg.winners || []).join(',');
  if (state.tl && state.tl.phase === 'done') return 'tl:' + JSON.stringify(state.tl.scores || {});
  if (state.ah && state.ah.phase === 'done' && state.ah.winner) return 'ah:' + state.ah.round + ':' + state.ah.winner + ':' + (state.ah.score || []).join('-');
  if (state.hot && state.hot.phase === 'done' && state.hot.winnerId) return 'hot:' + state.hot.round + ':' + state.hot.winnerId;
  if (state.ttt && state.ttt.winner) return 'ttt:' + state.ttt.round + ':' + state.ttt.winner;
  if (state.sea && state.sea.phase === 'done' && state.sea.winner) return 'sea:' + state.sea.round + ':' + state.sea.winner;
  if (state.mole && state.mole.phase === 'done' && state.mole.winners && state.mole.winners.length) return 'mole:' + state.mole.round + ':' + state.mole.winners.map(w => w.id).join(',');
  return null;
}

// "Du bist dran"-Banner für Handys – gleiche Keys/Texte wie die alte play.js
export function turnInfo(state, myId, priv) {
  if (!state) return null;
  const me = myId;
  if (state.game === 'chess' && state.chess) {
    const C = state.chess, over = /# Schachmatt|Remis/.test((C.history || []).join(' '));
    const myC = C.whiteId === me ? 'w' : C.blackId === me ? 'b' : null;
    if (over) return { key: 'chess-over', mine: false, text: '🏁 Partie beendet.' };
    const mine = !!myC && myC === C.turn;
    return { key: 'chess-' + C.turn + '-' + C.history.length, mine, text: mine ? '🔔 DU bist am Zug!' : 'Am Zug: ' + (C.turn === 'w' ? 'Weiß' : 'Schwarz') };
  }
  if (state.game === 'fr' && state.fr) {
    if (state.fr.winner) return { key: 'fr-over', mine: false, text: '🏆 ' + state.fr.winner + ' gewinnt!' };
    const mine = state.fr.turnId === me;
    return { key: 'fr-' + state.fr.turn + '-' + state.fr.top.value + state.fr.top.color, mine, text: mine ? '🔔 DU bist am Zug!' : state.fr.turn + ' ist am Zug' + (state.fr.turnOnline === false ? ' (offline)' : '') };
  }
  if (state.game === 'vier' && state.vier) {
    const V = state.vier;
    if (V.winner) return { key: 'vier-over', mine: false, text: '🏁 Spiel beendet.' };
    const myC = V.rId === me ? 'R' : V.yId === me ? 'Y' : null;
    const mine = !!myC && myC === V.turn;
    return { key: 'vier-' + V.turn + '-' + V.board.flat().join(''), mine, text: mine ? '🔔 DU bist am Zug! Tippe eine Spalte.' : 'Am Zug: ' + (V.turn === 'R' ? '🔴 Rot' : '🟡 Gelb') };
  }
  if (state.game === 'quiz' && state.quiz && state.quiz.phase === 'question') return { key: 'quiz-' + state.quiz.qIndex, mine: true, text: '❓ Beantworte die Frage!' };
  if (state.game === 'slf' && state.slf && state.slf.phase === 'write') return { key: 'slf-' + state.slf.round, mine: true, text: '✏️ Buchstabe ' + state.slf.letter + ' – schreib deine Wörter!' };
  if (state.game === 'wolf' && state.wolf) {
    const W = state.wolf, meA = (W.alive.find(a => a.id === me) || {});
    if (W.phase === 'night' && meA.alive) {
      if (!priv || !priv.wrole) return { key: 'wolf-n', mine: false, text: '🌙 Nacht… Rolle lädt…' };
      if (priv.wrole === 'W') return { key: 'wolf-n', mine: true, text: '🐺 Wähle ein Opfer!' };
      if (priv.wrole === 'S') return { key: 'wolf-n', mine: true, text: '🔮 Prüfe einen Spieler!' };
      return { key: 'wolf-n', mine: false, text: '😴 Schlafen…' };
    }
    if (W.phase === 'day' && meA.alive) return { key: 'wolf-d', mine: true, text: '🗳️ Stimme ab!' };
    if (W.winner) return { key: 'wolf-over', mine: false, text: '🏁 ' + (W.winner === 'Wölfe' ? '🐺 Wölfe siegen!' : '🧑‍🌾 Dorf siegt!') };
  }
  if (state.game === 'gw' && state.gw) {
    const G = state.gw;
    if (G.winner) return { key: 'gw-over', mine: false, text: '🏆 ' + (G.winner === 'R' ? 'Rot' : 'Blau') + ' gewinnt!' };
    const amChef = !!(priv && priv.gkey);
    if (G.phase === 'hint') return { key: 'gw-h', mine: amChef, text: amChef ? '🔔 DU gibst den Hinweis!' : 'Chef denkt nach…' };
    return { key: 'gw-g', mine: false, text: (G.turn === 'R' ? '🔴 Rot' : '🔵 Blau') + ' rät: ' + (G.hint ? '„' + G.hint.word + '“ ' + G.hint.n : '') };
  }
  if (state.game === 'bluff' && state.bluff) {
    const B = state.bluff;
    if (B.phase === 'done') return { key: 'bluff-over', mine: false, text: '🏆 ' + B.winners.join(', ') };
    const mine = B.turnId === me;
    return { key: 'bluff-' + B.turnId + '-' + B.pot, mine, text: mine ? '🔔 DU bist am Zug! Check/Call/Fold' : (B.turn || '–') + ' ist am Zug · Pot ' + B.pot };
  }
  if (state.game === 'mr' && state.mr) {
    const M = state.mr;
    if (M.phase === 'done') return { key: 'mr-over', mine: false, text: '🏁 Runde vorbei.' };
    const mine = M.drawerId === me;
    return { key: 'mr-' + M.round, mine, text: mine ? '🎨 DU malst! (' + M.wordLen + ' Buchstaben)' : M.drawer + ' malt – rate mit!' };
  }
  if (state.game === 'wg' && state.wg) {
    const W = state.wg;
    if (W.done) return { key: 'wg-over', mine: false, text: '🏆 ' + W.winners.join(', ') };
    const mine = W.turnId === me;
    return { key: 'wg-' + W.turnId + '-' + W.rollsLeft, mine, text: mine ? '🔔 DU würfelst!' : (W.turn || '–') + ' würfelt' };
  }
  if (state.game === 'wv' && state.wv) {
    const V = state.wv;
    const mine = V.explainerId === me;
    return { key: 'wv-' + V.explainer + '-' + V.scores.A + V.scores.B, mine, text: mine ? '🔔 DU erklärst für Team ' + V.explTeam + '!' : V.explainer + ' erklärt für Team ' + V.explTeam };
  }
  if (state.game === 'tl' && state.tl) {
    const T = state.tl;
    if (T.phase === 'done') return { key: 'tl-done', mine: false, text: '🏆 Spiel beendet – Endstand auf dem TV' };
    if (T.phase === 'video') return { key: 'tl-video-' + T.round, mine: false, text: '📺 Video läuft – schau auf den TV' };
    if (T.phase === 'placing') {
      const mine = !(T.haveSubmitted && T.haveSubmitted[me]);
      return { key: 'tl-place-' + T.round, mine, text: mine ? '🔔 Jetzt einordnen!' : 'Warte auf die anderen…' };
    }
    if (T.phase === 'reveal') return { key: 'tl-reveal-' + T.round, mine: false, text: '✅ Auflösung: ' + (T.resolution ? T.resolution.year : '') };
  }
  if (state.game === 'ah' && state.ah) {
    const A = state.ah;
    const teamName = t => (t === 'L' ? '🔴 Rot' : '🔵 Blau');
    if (A.phase === 'lobby') return { key: 'ah-lobby-' + A.round, mine: false, text: '🏒 Team am Handy wählen – dann Start' };
    if (A.phase === 'done') return { key: 'ah-done-' + A.round, mine: false, text: '🏆 ' + teamName(A.winner) + ' gewinnt!' };
    if (A.phase === 'goal') return { key: 'ah-goal-' + A.round + '-' + (A.goalFor || ''), mine: false, text: '🥅 Tor für ' + teamName(A.goalFor) + '!' };
    if (A.phase === 'count') return { key: 'ah-count-' + A.round, mine: false, text: '⏳ Gleich geht’s los – Schläger bereit!' };
    return { key: 'ah-play-' + A.round, mine: false, text: '🏒 Schläger ziehen! ' + A.score[0] + ' : ' + A.score[1] };
  }
  if (state.game === 'hot' && state.hot) {
    const H = state.hot;
    if (H.phase === 'lobby') return { key: 'hot-lobby', mine: false, text: '🥔 Heiße Kartoffel – Start drücken!' };
    if (H.phase === 'done') return { key: 'hot-done-' + H.round, mine: false, text: H.winner ? '🏆 ' + H.winner + ' gewinnt!' : '🏁 Runde beendet.' };
    if (H.phase === 'boom') return { key: 'hot-boom-' + H.round + '-' + (H.boomId || '') + '-' + (H.passes || 0), mine: H.boomId === me, text: '💥 ' + (H.boomName || 'Jemand') + ' ist explodiert!' };
    if (H.holderId === me) return { key: 'hot-hold-' + H.round + '-' + (H.passes || 0), mine: true, text: '🔥 DU hast die Kartoffel – gib sie weiter!' };
    return { key: 'hot-wait-' + H.round + '-' + (H.holderId || '') + '-' + (H.passes || 0), mine: false, text: '🥔 Die Kartoffel hat ' + (H.holder || '…') };
  }
  if (state.game === 'ttt' && state.ttt) {
    const T = state.ttt;
    if (T.winner) return { key: 'ttt-over-' + T.round, mine: false, text: T.winner === 'draw' ? '🤝 Unentschieden!' : '🏆 ' + (T.winner === 'X' ? '❌ X' : '⭕ O') + ' gewinnt die Runde!' };
    const myM = T.xId === me ? 'X' : T.yId === me ? 'O' : null;
    const mine = !!myM && myM === T.turn;
    return { key: 'ttt-' + T.round + '-' + T.turn + '-' + (T.board || []).join(''), mine, text: mine ? '🔔 DU bist am Zug!' : 'Am Zug: ' + (T.turn === 'X' ? '❌ X' : '⭕ O') };
  }
  if (state.game === 'sea' && state.sea) {
    const S = state.sea;
    const side = S.aId === me ? 'A' : S.bId === me ? 'B' : null;
    if (S.phase === 'lobby') return { key: 'sea-lobby', mine: false, text: '🚢 Seite wählen – dann Schiffe setzen' };
    if (S.phase === 'place') {
      const rdy = side && (side === 'A' ? S.a && S.a.ready : S.b && S.b.ready);
      return { key: 'sea-place-' + S.round + '-' + (side || 'x') + '-' + (rdy ? '1' : '0'), mine: !!side && !rdy, text: side ? (rdy ? '✅ Flotte bereit – warte auf Gegner' : '🚢 Setze deine Flotte!') : 'Die Spieler setzen ihre Flotten…' };
    }
    if (S.phase === 'done') {
      const w = S.winner === 'A' ? S.a : S.winner === 'B' ? S.b : null;
      return { key: 'sea-done-' + S.round, mine: false, text: w ? '🏆 ' + (w.name || (S.winner === 'A' ? 'A' : 'B')) + ' gewinnt!' : '🏁 Spiel beendet.' };
    }
    const mine = !!side && S.turn === side;
    const tn = S.turn === 'A' ? (S.a.name || 'A') : (S.b.name || 'B');
    return { key: 'sea-' + S.round + '-' + S.turn + '-' + Object.values(S.shotsAt || {}).reduce((n, o) => n + Object.keys(o || {}).length, 0), mine, text: mine ? '🔔 DU bist am Zug – schießen!' : 'Am Zug: ' + tn };
  }
  if (state.game === 'mole' && state.mole) {
    const M = state.mole;
    if (M.phase === 'lobby') return { key: 'mole-lobby', mine: false, text: '🔨 Maulwurf-Alarm – Start drücken!' };
    if (M.phase === 'done') {
      const names = (M.winners || []).map(w => w.name).join(', ');
      return { key: 'mole-done-' + M.round, mine: false, text: names ? '🏆 ' + names + ' gewinnt!' : '🏁 Runde vorbei – niemand hat getroffen.' };
    }
    return { key: 'mole-play-' + M.round, mine: true, text: '🔨 Klopfe die Maulwürfe!' };
  }
  return null;
}
