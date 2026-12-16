'use strict';
import { useState } from 'react';
import { GAMES } from '../lib.js';
import { Card, Btn } from '../ui.jsx';

// Startseite: TV oder Handy, Spielübersicht, Join-Feld
export function StartView() {
  const [code, setCode] = useState('');

  const join = () => {
    const c = code.trim().toUpperCase();
    if (c.length !== 4) { window.alert('4-stelligen Code vom TV eingeben'); return; }
    location.href = '/play?room=' + c;
  };

  return (
    <div className="wrap start">
      <div className="hero">
        <div className="hero-emoji">🎮</div>
        <h1>PartyPlay <span className="muted">lokal · TV + Handy</span></h1>
        <p className="muted">{GAMES.length} Partyspiele im privaten Netzwerk – der Fernseher ist die Bühne, die Handys sind die Controller. Kein Konto, keine App; nur die Video-Zeitleiste holt ihre YouTube-Clips aus dem Netz.</p>
      </div>

      <div className="cards">
        <Card className="gcard">
          <div className="gicon">📺</div>
          <h2>Ich bin der TV</h2>
          <p className="muted">Großer Bildschirm: erstellt automatisch einen Raum mit Code + QR.</p>
          <Btn onClick={() => { location.href = '/tv'; }}>TV starten →</Btn>
        </Card>
        <Card className="gcard">
          <div className="gicon">📱</div>
          <h2>Ich spiele mit</h2>
          <p className="muted">Code vom TV eingeben:</p>
          <input className="codein" placeholder="····" maxLength={4} autoComplete="off" autoCapitalize="characters"
            value={code} onChange={e => setCode(e.target.value.toUpperCase().slice(0, 4))}
            onKeyDown={e => { if (e.key === 'Enter') join(); }} />
          <Btn onClick={join}>Beitreten →</Btn>
        </Card>
      </div>

      <Card>
        <h2>So geht's</h2>
        <div>1️⃣ Alle im <b>gleichen WLAN</b> · 2️⃣ TV zeigt <b>Code + QR</b> · 3️⃣ Handy: Code + Name + Emoji, los!</div>
        <div className="muted">Läuft komplett im privaten Netzwerk: {location.origin}</div>
        <div className="muted" style={{ marginTop: 6 }}>🎬 <a href="/admin">Video-Zeitleiste pflegen</a> (YouTube-Torvideos &amp; Ankerkarten)</div>
      </Card>

      <Card>
        <h2>{GAMES.length} Spiele</h2>
        <div className="gamegrid">
          {GAMES.map(g => (
            <div key={g.id} className="gamebadge"><span className="gicon sm">{g.icon}</span><span>{g.name}</span></div>
          ))}
        </div>
      </Card>
    </div>
  );
}
