'use strict';
import React, { createContext, useContext, useEffect, useState } from 'react';

// Airhockey schickt 50×/s einen kleinen Live-Snapshot (Puck, Schläger, Phase).
// Der Context hält den letzten Snapshot, damit nur die Airhockey-Bühne/der
// Controller neu rendert – nicht die ganze TV- oder Handy-Seite.
export const AhLiveContext = createContext(null);
export function useAhLive() { return useContext(AhLiveContext); }

// Full-State (Teams, Namen) mit Live-Snapshot mischen – nur wenn gleiche Runde.
export function mergeAh(st, live) {
  if (!st) return st;
  if (!live || live.round !== st.round) return st;
  return { ...st, ...live, teams: st.teams };
}

export function AhLiveProvider({ sock, children }) {
  const [snap, setSnap] = useState(null);
  useEffect(() => {
    if (!sock) return;
    const fn = (d) => setSnap(d);
    sock.on('ah', fn);
    return () => sock.off('ah', fn);
  }, [sock]);
  return <AhLiveContext.Provider value={snap}>{children}</AhLiveContext.Provider>;
}
