'use strict';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { io } from 'socket.io-client';
import { TvView } from './tv/TvView.jsx';
import { Confetti, Toast } from './ui.jsx';
import { useNow, unlockAudio, fanfareTv } from './hooks.js';
import { winKeyOf } from './lib.js';
import { AhLiveProvider } from './ah.jsx';

const qs = new URLSearchParams(location.search);

// Eigene PID pro Seite: TV und Handy teilen sich sonst denselben localStorage-Key
// → wer beide Seiten in einem Browser testet, "erbt" die TV-PID und klaut beim Join den TV-Sitz.
function stableId() {
  try {
    let pid = localStorage.getItem('pp_pid_tv');
    if (!pid) { pid = 'tv-' + Math.random().toString(36).slice(2); localStorage.setItem('pp_pid_tv', pid); }
    return pid;
  } catch (e) { return 'tv-' + Math.random().toString(36).slice(2); }
}

function TvApp() {
  const sock = useRef(io());
  const [state, setState] = useState(null);
  const [code, setCode] = useState((qs.get('room') || '').toUpperCase());
  const [toastMsg, setToastMsg] = useState(null);
  const [fireKey, setFireKey] = useState(null);
  const now = useNow(500);
  const lastWin = useRef(null);
  const recreated = useRef(false);
  const joinedOk = useRef(false);

  const toast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toast._t);
    toast._t = setTimeout(() => setToastMsg(null), 2600);
  }, []);

  useEffect(() => {
    unlockAudio();
    const s = sock.current;
    const boot = () => {
      const pid = stableId();
      if (!code) {
        s.emit('create-room', { name: 'TV', game: 'quiz', pid, avatar: '📺' }, r => {
          if (!r || !r.ok) { toast('Fehler: ' + ((r && r.err) || '?')); return; }
          setCode(r.code);
          try { history.replaceState(null, '', '/tv?room=' + r.code); } catch (e) {}
        });
      } else {
        s.emit('join-room', { code, name: 'TV', pid, avatar: '📺' }, r => {
          if (r && !r.ok) {
            if (!recreated.current && /gibt es nicht|Raum/.test(r.err || '')) {
              recreated.current = true;
              setCode('');
              return;
            }
            toast('Fehler: ' + (r.err || '?'));
            return;
          }
          joinedOk.current = true;
        });
      }
    };
    s.on('connect', boot);
    s.on('state', st => setState(st));
    return () => { s.off('connect', boot); s.off('state'); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const emit = useCallback((ev, data, ack) => {
    const s = sock.current;
    if (data === undefined) s.emit(ev, ack); else s.emit(ev, data, ack);
  }, []);

  // Sieg → Konfetti + Fanfare (einmal pro Sieger-Wechsel)
  const wk = winKeyOf(state);
  useEffect(() => {
    if (wk && wk !== lastWin.current) { lastWin.current = wk; setFireKey(wk + ':' + Date.now()); fanfareTv(); }
    if (!wk) lastWin.current = null;
  }, [wk]);

  const url = location.origin + '/play?room=' + (code || '');

  return (
    <>
      <Confetti fireKey={fireKey} />
      <AhLiveProvider sock={sock.current}>
        <TvView state={state} emit={emit} code={code} url={url} now={now} toast={toast} />
      </AhLiveProvider>
      <Toast msg={toastMsg} />
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <TvApp />
  </React.StrictMode>
);
