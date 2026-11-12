'use strict';
import { useEffect, useRef, useState } from 'react';

// Ticking-Uhr für Countdowns (alle 500 ms neu rendern, wo ein endsAt sichtbar ist)
export function useNow(ms = 500) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

// Socket-Einzelereignisse (fr:hand, bcard, wrole, gkey, bhand, mword, vcard)
export function useSockEvent(sock, ev, handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const fn = (data) => ref.current(data);
    sock.on(ev, fn);
    return () => sock.off(ev, fn);
  }, [sock, ev]);
}

// ---------- Sound (WebAudio, offline) ----------
let audioOK = false;
export function unlockAudio() {
  document.addEventListener('pointerdown', () => { audioOK = true; }, { once: true });
}
function beep(freq, when, dur) {
  try {
    if (audioOK && (window.AudioContext || window.webkitAudioContext)) {
      const C = window.AudioContext || window.webkitAudioContext, ctx = new C();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination); o.frequency.value = freq || 880; g.gain.value = 0.12;
      const t = ctx.currentTime + (when || 0);
      o.start(t); o.stop(t + (dur || 0.18));
      setTimeout(() => ctx.close(), ((when || 0) + (dur || 0.18) + 0.2) * 1000);
    }
  } catch (e) {}
}
export function buzz() {
  try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch (e) {}
}
export function fanfarePhone() {
  [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.14, 0.22));
  try { if (navigator.vibrate) navigator.vibrate([100, 50, 100, 50, 200]); } catch (e) {}
}
export function fanfareTv() {
  if (!audioOK) return;
  [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.14, 0.22));
}
