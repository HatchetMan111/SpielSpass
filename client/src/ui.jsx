'use strict';
import { useEffect, useRef } from 'react';
import { fmtCd, PIECES_W, PIECES_B, SUIT } from './lib.js';

export function Card({ children, className = '', ...rest }) {
  return <div className={'card ' + className} {...rest}>{children}</div>;
}

export function Btn({ kind = 'primary', className = '', onClick, children, disabled, ...rest }) {
  return (
    <button type="button" disabled={disabled} className={`btn btn-${kind} ${className}`}
      onClick={onClick} {...rest}>{children}</button>
  );
}

export function Countdown({ endsAt, now, className = '' }) {
  if (!endsAt) return null;
  return <span className={'cd ' + className}>{fmtCd(endsAt, now)}</span>;
}

export function TurnBanner({ ti }) {
  if (!ti) return null;
  return <div className={'turnb' + (ti.mine ? ' me' : '')}>{ti.text}</div>;
}

export function Chip({ children, off, onKick }) {
  return (
    <span className={'chip' + (off ? ' off' : '')}>
      {children}
      {onKick && <button type="button" className="kick" title="Entfernen" onClick={onKick}>✕</button>}
    </span>
  );
}

export function Piece({ p }) {
  if (!p) return null;
  return <span className={p.c === 'w' ? 'piece-w' : 'piece-b'}>{(p.c === 'w' ? PIECES_W : PIECES_B)[p.t]}</span>;
}

export function PCard({ c, big }) {
  const red = c.s === 'h' || c.s === 'd';
  return <div className={'pcard' + (big ? ' big' : '') + (red ? ' red' : ' blk')}>{c.r === 'T' ? '10' : c.r}<br />{SUIT[c.s]}</div>;
}

export function UCard({ card, onPlay, selected }) {
  return (
    <div className={'ucard U' + card.color + (selected ? ' sel' : '')}
      onClick={onPlay} role="button" tabIndex={0}>
      {card.value}<br /><small>{card.color}</small>
    </div>
  );
}

export function Toast({ msg }) {
  if (!msg) return null;
  return <div className="toast">{msg}</div>;
}

// Konfetti-Regen (TV) – fireKey wechselt = neu auslösen
export function Confetti({ fireKey }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!fireKey) return;
    const cv = ref.current; if (!cv) return;
    cv.width = window.innerWidth; cv.height = window.innerHeight;
    const ctx = cv.getContext('2d');
    const cols = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc', '#f472b6'];
    const ps = Array.from({ length: 140 }, () => ({
      x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.3,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      c: cols[Math.floor(Math.random() * cols.length)],
      vy: 2 + Math.random() * 3.2, vx: -1.5 + Math.random() * 3, r: Math.random() * Math.PI, vr: -0.1 + Math.random() * 0.2,
    }));
    const t0 = Date.now();
    let raf;
    (function tick() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const p of ps) {
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (Date.now() - t0 < 3400) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, cv.width, cv.height);
    })();
    return () => cancelAnimationFrame(raf);
  }, [fireKey]);
  return <canvas ref={ref} id="confetti" />;
}

// Canvas-Bild (Malen & Raten) – SSR-trocken, zeichnet im Effect
export function PicCanvas({ strokes, onSetup, width = 500, height = 500, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, width, height);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const st of strokes || []) {
      ctx.strokeStyle = st.c || '#111'; ctx.lineWidth = (st.w || 4) * 2;
      ctx.beginPath();
      st.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    }
    if (onSetup) onSetup(cv);
  }, [strokes, onSetup, width, height]);
  return <canvas ref={ref} width={width} height={height} className={className} />;
}

// QR-Code (TV) – nutzt /vendor/qrcode.js (global qrcode)
export function QR({ text, size = 148 }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    try {
      if (!text || typeof qrcode !== 'function') { cv.style.display = 'none'; return; }
      const qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      const n = qr.getModuleCount(), scale = Math.max(2, Math.floor(size / n)), s = n * scale;
      cv.width = cv.height = s; cv.style.width = cv.style.height = size + 'px'; cv.style.display = '';
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(c * scale, r * scale, scale, scale);
    } catch (e) { cv.style.display = 'none'; }
  }, [text, size]);
  return <canvas ref={ref} width={size} height={size} />;
}
