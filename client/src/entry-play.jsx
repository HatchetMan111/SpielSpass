'use strict';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { io } from 'socket.io-client';
import { PlayView } from './play/PlayView.jsx';
import { AvatarPicker } from './play/ctrls.jsx';
import { Card, Btn, Toast } from './ui.jsx';
import { unlockAudio, useSockEvent, buzz, fanfarePhone } from './hooks.js';
import { GAME_NAME, turnInfo } from './lib.js';
import { AhLiveProvider } from './ah.jsx';

const qs = new URLSearchParams(location.search);

function devicePid() {
  try {
    let pid = localStorage.getItem('pp_pid');
    if (!pid) { pid = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pp_pid', pid); }
    return pid;
  } catch (e) { return 'sess-' + Math.random().toString(36).slice(2); }
}

function PlayApp() {
  const sock = useRef(io());
  const [joined, setJoined] = useState(null); // Code oder null
  const [kicked, setKicked] = useState(false);
  const [connLost, setConnLost] = useState(false);
  const [state, setState] = useState(null);
  const [relinked, setRelinked] = useState(false);
  const [priv, setPriv] = useState({});
  const [me, setMe] = useState({ name: '', avatar: '🦊' });
  const [codeIn, setCodeIn] = useState((qs.get('room') || '').toUpperCase());
  const [nameIn, setNameIn] = useState('');
  const [avatar, setAvatar] = useState('🦊');
  const [err, setErr] = useState('');
  const [toastMsg, setToastMsg] = useState(null);
  const lastGame = useRef(null);
  const lastKey = useRef(null);
  const kickedRef = useRef(false);
  const joinedRef = useRef(null);

  const toast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toast._t);
    toast._t = setTimeout(() => setToastMsg(null), 2600);
  }, []);

  useEffect(() => {
    unlockAudio();
    try {
      setAvatar(localStorage.getItem('pp_avatar') || '🦊');
      setNameIn(qs.get('name') || localStorage.getItem('pp_name') || '');
    } catch (e) {}
  }, []);

  const doJoin = useCallback((silent) => {
    const code = (codeIn || '').toUpperCase().trim();
    const name = (nameIn || '').trim().slice(0, 24);
    if (!silent) setErr('');
    if (code.length !== 4) { if (!silent) setErr('Bitte den 4-stelligen Code vom TV eingeben.'); return; }
    if (!name) { if (!silent) setErr('Bitte deinen Namen eingeben.'); return; }
    sock.current.emit('join-room', { code, name, pid: devicePid(), avatar }, r => {
      if (!r || !r.ok) {
        if (silent) {
          joinedRef.current = null;
          setJoined(null);
          setErr('Raum gibt es nicht mehr – bitte neu beitreten.');
        } else setErr((r && r.err) || 'Beitreten fehlgeschlagen.');
        return;
      }
      joinedRef.current = code;
      setJoined(code);
      setRelinked(!!r.relinked);
      setMe({ name, avatar });
      try { localStorage.setItem('pp_name', name); localStorage.setItem('pp_avatar', avatar); } catch (e) {}
    });
  }, [codeIn, nameIn, avatar]);

  useEffect(() => {
    const s = sock.current;
    s.on('connect', () => {
      setConnLost(false);
      if (kickedRef.current) return;
      if (!joinedRef.current) {
        if (qs.get('name')) doJoin();
      } else doJoin(true);
    });
    s.on('disconnect', () => { if (!kickedRef.current) setConnLost(true); });
    s.on('kicked', () => {
      kickedRef.current = true;
      joinedRef.current = null;
      setKicked(true);
    });
    s.on('state', st => {
      if (lastGame.current !== null && lastGame.current !== st.game) setPriv({});
      lastGame.current = st.game;
      setState(st);
    });
    return () => { s.off('connect'); s.off('disconnect'); s.off('kicked'); s.off('state'); };
  }, [doJoin]);

  // Private Einzeldaten (Hand, Karten, Rolle, Wort …)
  useSockEvent(sock.current, 'hand', cards => setPriv(p => ({ ...p, hand: cards })));
  useSockEvent(sock.current, 'bcard', c => setPriv(p => ({ ...p, bcard: c })));
  useSockEvent(sock.current, 'wrole', r => setPriv(p => ({ ...p, wrole: r })));
  useSockEvent(sock.current, 'gkey', k => setPriv(p => ({ ...p, gkey: k })));
  useSockEvent(sock.current, 'bhand', h => setPriv(p => ({ ...p, bhand: h })));
  useSockEvent(sock.current, 'mword', w => setPriv(p => ({ ...p, mword: w })));
  useSockEvent(sock.current, 'vcard', c => setPriv(p => ({ ...p, vcard: c })));
  useSockEvent(sock.current, 'tl:you', d => setPriv(p => ({ ...p, tl: d })));
  useSockEvent(sock.current, 'sea:you', d => setPriv(p => ({ ...p, sea: d })));
  useSockEvent(sock.current, 'mole:you', d => setPriv(p => ({ ...p, mole: d })));

  // Private Spieldaten (Hände, Rollen, Karten …) nachladen – der Server pusht sie nur auf Anfrage.
  // Ohne diesen Effekt blieben Wolf-Rollen, Geheimworte-Schlüssel, Bluff-Hände usw. leer.
  useEffect(() => {
    if (!state || !joinedRef.current) return;
    const ev = ({
      fr: 'fr:hand', bingo: 'bingo:card', wolf: 'wolf:role', gw: 'gw:key',
      bluff: 'bluff:hand', mr: 'mr:word', wv: 'wv:card',
      sea: 'sea:mine', mole: 'mole:mine',
    })[state.game];
    if (ev) sock.current.emit(ev);
  }, [state]);

  // "Du bist dran"-Ton/Vibration + Sieg-Fanfare (einmal pro Key)
  useEffect(() => {
    if (!state || !joinedRef.current) return;
    const ti = turnInfo(state, sock.current.id, priv);
    if (!ti) return;
    if (ti.key !== lastKey.current) {
      lastKey.current = ti.key;
      if (/🏆/.test(ti.text)) fanfarePhone();
      else if (ti.mine) { buzz(); }
    }
  }, [state, priv]);

  const emit = useCallback((ev, data, ack) => {
    const s = sock.current;
    if (data === undefined) s.emit(ev, ack); else s.emit(ev, data, ack);
  }, []);

  const copyLink = useCallback(() => {
    const url = location.origin + '/play?room=' + (joinedRef.current || codeIn);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => toast('Link kopiert!')).catch(() => {});
    else window.prompt('Link kopieren:', url);
  }, [codeIn, toast]);

  // -------- Join-Formular --------
  if (!joined || !state) {
    return (
      <div className="wrap">
        <h1>📱 Mitspielen</h1>
        <Card>
          <label>Raum-Code vom TV
            <input value={codeIn} maxLength={4} placeholder="····" autoComplete="off" autoCapitalize="characters"
              className="codein" onChange={e => setCodeIn(e.target.value.toUpperCase().slice(0, 4))} />
          </label>
          <label>Dein Name
            <input value={nameIn} maxLength={24} placeholder="z.B. Alex" autoComplete="off"
              onChange={e => setNameIn(e.target.value)} />
          </label>
          <div className="muted">Dein Emoji:</div>
          <AvatarPicker value={avatar} onPick={setAvatar} />
          <div className="joinerr">{err}</div>
          <Btn onClick={() => doJoin()}>Beitreten →</Btn>
          <p className="muted center">Code steht groß auf dem TV – oder QR scannen, dann ist er schon eingetragen.</p>
        </Card>
        {connLost && <Card className="center">📡 Verbindung weg – verbinde neu… deine Sitzung bleibt erhalten.</Card>}
        {kicked && <Card className="center"><h2>Rausgeworfen 🥾</h2><p>Der Host (TV) hat dich entfernt.</p><Btn onClick={() => { kickedRef.current = false; setKicked(false); location.href = '/play'; }}>Neu beitreten</Btn></Card>}
        <p className="center muted"><a href="/">Start</a></p>
        <Toast msg={toastMsg} />
      </div>
    );
  }

  return (
    <div className="wrap">
      <div className="metag">
        <span>{me.avatar} {me.name} · Raum {joined}{relinked ? ' ✅' : ''}</span>
        <span className="muted">Spiel: {GAME_NAME[state.game] || state.game}</span>
      </div>
      {connLost && <Card className="center">📡 Verbindung weg – verbinde neu… deine Sitzung bleibt erhalten.</Card>}
      <AhLiveProvider sock={sock.current}>
        <PlayView state={state} myId={sock.current.id} emit={emit} me={me} priv={priv} toast={toast} copyLink={copyLink} />
      </AhLiveProvider>
      <Toast msg={toastMsg} />
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <PlayApp />
  </React.StrictMode>
);
