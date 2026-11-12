'use strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TvView } from './tv/TvView.jsx';
import { PlayView } from './play/PlayView.jsx';

// Test-Renderer: TV- und Handy-Ansicht als HTML-String (kein DOM nötig).
// Wenn hier "undefined"/NaN/[object Object] auftaucht, würde ein echter Nutzer
// einen kaputten Bildschirm sehen – Tests greifen das ab.

function emitNoop(ev, data, ack) { if (typeof ack === 'function') ack({ ok: true }); }

export function renderTv(state, opts) {
  const o = opts || {};
  return renderToStaticMarkup(
    <TvView state={state} emit={emitNoop} code={(o.code || state.code || 'AB12')}
      url={'http://x/play?room=' + (o.code || state.code || 'AB12')} now={Date.now()}
      toast={function () {}} />
  );
}

export function renderPlay(state, myId, opts) {
  const o = opts || {};
  return renderToStaticMarkup(
    <PlayView state={state} myId={myId} emit={emitNoop}
      me={o.me || { name: 'Ich', avatar: '🦊' }} priv={o.priv || {}}
      toast={function () {}} copyLink={function () {}} />
  );
}

export default { renderTv, renderPlay };
