'use strict';
import { useEffect, useRef, useState } from 'react';

// YouTube-Player (offizieller IFrame-Player, youtube-nocookie).
// Kein Download/Rehosting: TV und Handys spielen die Videos direkt bei YouTube ab.
// Nicht-Preview-Modus: eigener Play-Button (Autoplay-Sperre), Overlay blockiert
// Klicks auf YouTube-Links, oberer Streifen maskiert den Videotitel (Spoiler-Schutz).

let apiPromise = null;
function loadYtApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('kein Browser'));
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    let done = false;
    const finish = (ok) => {
      if (done) return; done = true;
      clearTimeout(to);
      if (ok && window.YT && window.YT.Player) resolve(window.YT);
      else { apiPromise = null; reject(new Error('YouTube-API nicht verfügbar')); }
    };
    const to = setTimeout(() => finish(false), 9000);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try { if (typeof prev === 'function') prev(); } catch (e) {}
      finish(true);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => finish(false);
    document.head.appendChild(s);
  });
  return apiPromise;
}

const ERR_TEXT = {
  2: 'Ungültige Video-ID',
  5: 'Video kann im Browser nicht abgespielt werden',
  100: 'Video nicht gefunden (privat oder gelöscht)',
  101: 'Video ist nicht zur Einbettung freigegeben',
  150: 'Video ist nicht zur Einbettung freigegeben',
};

export function YtPlayer({ videoId, start = 0, end = 0, preview = false, onEnded, onError, onPlaying, label = 'Video starten' }) {
  const holderRef = useRef(null);
  const playerRef = useRef(null);
  const endedRef = useRef(false);
  const playTimerRef = useRef(null);
  const cbRef = useRef({ onEnded, onError, onPlaying });
  cbRef.current = { onEnded, onError, onPlaying };
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState('ready');
  const [err, setErr] = useState('');

  useEffect(() => {
    let cancelled = false;
    endedRef.current = false;
    setStarted(false); setStatus('ready'); setErr('');
    if (!videoId || !holderRef.current) return;
    loadYtApi().then((YT) => {
      if (cancelled || !holderRef.current) return;
      try { if (playerRef.current && playerRef.current.destroy) playerRef.current.destroy(); } catch (e) {}
      holderRef.current.innerHTML = '';
      const mount = document.createElement('div');
      holderRef.current.appendChild(mount);
      const vars = {
        autoplay: 0,
        controls: preview ? 1 : 0,
        rel: 0,
        modestbranding: 1,
        iv_load_policy: 3,
        disablekb: preview ? 0 : 1,
        fs: preview ? 1 : 0,
        playsinline: 1,
        enablejsapi: 1,
        origin: window.location.origin,
      };
      if (start > 0) vars.start = Math.floor(start);
      if (end > 0) vars.end = Math.floor(end);
      playerRef.current = new YT.Player(mount, {
        videoId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: vars,
        events: {
          onReady: () => { if (!cancelled) setStatus('ready'); },
          onStateChange: (e) => {
            if (cancelled) return;
            const YTS = window.YT && window.YT.PlayerState;
            if (!YTS) return;
            if (e.data === YTS.PLAYING) {
              clearTimeout(playTimerRef.current);
              setStatus('playing'); setStarted(true);
              if (cbRef.current.onPlaying) cbRef.current.onPlaying();
            } else if (e.data === YTS.ENDED) {
              if (endedRef.current) return;
              endedRef.current = true;
              setStatus('ended');
              if (cbRef.current.onEnded) cbRef.current.onEnded();
            }
          },
          onError: (e) => {
            if (cancelled) return;
            clearTimeout(playTimerRef.current);
            const code = e && e.data;
            setStatus('error');
            setErr(ERR_TEXT[code] || ('YouTube-Fehler ' + (code || '?')));
            if (cbRef.current.onError) cbRef.current.onError(code);
          },
        },
      });
    }).catch(() => {
      if (cancelled) return;
      setStatus('error');
      setErr('YouTube konnte nicht geladen werden – Internet prüfen?');
      if (cbRef.current.onError) cbRef.current.onError(-1);
    });
    return () => {
      cancelled = true;
      clearTimeout(playTimerRef.current);
      try { if (playerRef.current && playerRef.current.destroy) playerRef.current.destroy(); } catch (e) {}
      playerRef.current = null;
    };
  }, [videoId, start, end, preview]);

  if (!videoId) return null;

  const play = () => {
    setStatus('loading');
    try { if (playerRef.current && playerRef.current.playVideo) playerRef.current.playVideo(); } catch (e) {}
    // Falls der Start nicht greift (Autoplay-Sperre/API noch nicht bereit), wieder den Button zeigen
    clearTimeout(playTimerRef.current);
    playTimerRef.current = setTimeout(() => setStatus(s => s === 'loading' ? 'ready' : s), 5000);
  };

  return (
    <div className={'yt-wrap' + (preview ? ' yt-preview' : '')}>
      <div className="yt-frame">
        <div ref={holderRef} className="yt-host" />
        {!preview && <div className="yt-topmask" aria-hidden="true" />}
        {!preview && started && status === 'playing' && <div className="yt-block" aria-hidden="true" />}
        {!preview && !started && status !== 'error' && (
          <div className="yt-cover">
            {status === 'loading'
              ? <div className="yt-hint">⏳ Video startet …</div>
              : (
                <>
                  <button type="button" className="btn yt-playbtn" onClick={play}>▶ {label}</button>
                  <div className="yt-hint">Wird groß auf dem TV abgespielt · Ton an</div>
                </>
              )}
          </div>
        )}
        {!preview && status === 'ended' && (
          <div className="yt-cover"><div className="yt-hint">⏹ Video vorbei</div></div>
        )}
        {status === 'error' && (
          <div className="yt-cover yt-err">
            <div>⚠️ {err || 'Video nicht abspielbar'}</div>
            {!preview && <div className="yt-hint">Der Host kann das Video überspringen („Video überspringen“).</div>}
          </div>
        )}
      </div>
    </div>
  );
}
