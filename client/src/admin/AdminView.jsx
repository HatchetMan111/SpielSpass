'use strict';
import { useEffect, useState } from 'react';
import { Card, Btn, Toast } from '../ui.jsx';
import { YtPlayer } from '../yt.jsx';

// Admin-Seite für Zeitvideo: YouTube-Links + Jahr + Ankerkarten pflegen.
// Läuft im LAN ohne Login (wie der Rest von PartyPlay).

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let js = null;
  try { js = await res.json(); } catch (e) {}
  if (!res.ok || !js || !js.ok) throw new Error((js && js.err) || ('Fehler ' + res.status));
  return js;
}

const EMPTY_FORM = { url: '', title: '', year: '', start: '', end: '' };

function fmtSec(s) {
  if (!s) return '';
  const m = Math.floor(s / 60), r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}

export function AdminView() {
  const [data, setData] = useState(null);
  const [anchors, setAnchors] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [err, setErr] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null); // { id, videoId, start, end }

  const toast = (m) => {
    setToastMsg(m);
    clearTimeout(toast._t);
    toast._t = setTimeout(() => setToastMsg(''), 2600);
  };
  // keepAnchors=true: beim Ändern von Videos die evtl. ungespeicherten Anker-Änderungen behalten
  const applyData = (d, keepAnchors) => {
    if (!d) return;
    setData(prev => ({ ...d, examples: d.examples || (prev && prev.examples) || [] }));
    if (!keepAnchors) setAnchors((d.anchors || []).map(a => ({ year: a.year, title: a.title })));
  };

  const reload = async () => {
    setErr('');
    try { applyData(await api('GET', '/api/videos')); }
    catch (e) { setErr(e.message); }
  };
  useEffect(() => {
    let off = false;
    api('GET', '/api/videos')
      .then(d => { if (!off) applyData(d); })
      .catch(e => { if (!off) setErr(e.message); });
    return () => { off = true; };
  }, []);

  const resetForm = () => { setEditingId(null); setForm(EMPTY_FORM); setErr(''); };

  const edit = (v) => {
    setEditingId(v.id);
    setForm({
      url: v.videoId, title: v.title || '', year: String(v.year),
      start: fmtSec(v.start), end: fmtSec(v.end),
    });
    setErr('');
    try {
      const el = document.getElementById('video-form');
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {}
  };

  const save = async () => {
    if (busy) return;
    setErr(''); setBusy(true);
    try {
      const body = {
        url: form.url.trim(), title: form.title.trim(), year: form.year.trim(),
        start: form.start.trim(), end: form.end.trim(),
      };
      const r = editingId
        ? await api('PUT', '/api/videos/' + encodeURIComponent(editingId), body)
        : await api('POST', '/api/videos', body);
      applyData(r.data, true);
      toast(editingId ? 'Video aktualisiert ✓' : 'Video hinzugefügt ✓');
      resetForm();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const toggleActive = async (v, active) => {
    setErr('');
    try {
      const r = await api('PUT', '/api/videos/' + encodeURIComponent(v.id), { active });
      applyData(r.data, true);
    } catch (e) { setErr(e.message); }
  };

  const del = async (v) => {
    if (typeof window !== 'undefined' && !window.confirm('Video „' + (v.title || v.videoId) + '“ (' + v.year + ') wirklich löschen?')) return;
    setErr('');
    try {
      const r = await api('DELETE', '/api/videos/' + encodeURIComponent(v.id));
      applyData(r.data, true);
      if (preview && preview.id === v.id) setPreview(null);
      toast('Gelöscht');
    } catch (e) { setErr(e.message); }
  };

  const doPreview = (v) => {
    if (preview && preview.id === v.id) { setPreview(null); return; }
    setPreview({ id: v.id, videoId: v.videoId, start: v.start || 0, end: v.end || 0 });
  };

  const anchorChange = (i, k, val) => setAnchors(list => list.map((a, j) => j === i ? { ...a, [k]: String(val) } : a));
  const saveAnchors = async () => {
    setErr('');
    try {
      const r = await api('PUT', '/api/anchors', { anchors: anchors.map(a => ({ year: a.year, title: a.title })) });
      applyData(r.data, false);
      toast('Anker gespeichert ✓');
    } catch (e) { setErr(e.message); }
  };

  if (!data) {
    return (
      <div className="wrap admin">
        <h1>🎬 Zeitvideo</h1>
        {err
          ? <Card><div className="adm-err">{err}</div><Btn kind="alt" className="btn-sm" onClick={reload}>Erneut laden</Btn></Card>
          : <Card className="center muted">Lade Video-Liste…</Card>}
      </div>
    );
  }

  const videos = data.videos || [];
  const examples = data.examples || [];
  const activeCount = videos.filter(v => v.active !== false).length;
  const exampleState = (ex) => {
    if (videos.some(v => v.videoId === ex.videoId)) return 'drin';
    if (videos.some(v => v.year === ex.year)) return 'jahr';
    return 'frei';
  };
  const openExamples = examples.filter(ex => exampleState(ex) === 'frei');

  const importExamples = async (list) => {
    if (busy || !list.length) return;
    setErr(''); setBusy(true);
    let okCount = 0; const errs = []; let latest = null;
    for (const ex of list) {
      try {
        const r = await api('POST', '/api/videos', {
          url: ex.url, title: ex.title, year: ex.year, start: ex.start || 0, end: ex.end || 0,
        });
        latest = r.data; okCount++;
      } catch (e) {
        errs.push((ex.title || ex.videoId) + ': ' + e.message);
      }
    }
    if (latest) applyData(latest, true);
    setBusy(false);
    if (okCount) toast(okCount + ' Beispiel' + (okCount === 1 ? '' : 'e') + ' übernommen ✓');
    if (errs.length) setErr(errs.join(' · '));
  };

  return (
    <div className="wrap admin">
      <div className="adm-head">
        <div>
          <h1>🎬 Zeitvideo</h1>
          <p className="muted">YouTube-Videos für Zeitvideo in PartyPlay pflegen.</p>
        </div>
        <div className="adm-acts">
          <a className="btn btn-alt btn-sm" href="/tv">📺 TV</a>
          <a className="btn btn-alt btn-sm" href="/">← Start</a>
        </div>
      </div>

      <Card>
        <h2>So funktioniert's</h2>
        <div className="adm-note">
          Jede Partie nutzt <b>alle aktiven Videos</b> in zufälliger Reihenfolge. Der TV spielt das Video über den
          offiziellen YouTube-Player (kein Download), die Handys ordnen das Ereignis in eine Zeitlinie ein.
          <b> Titel und Jahr werden erst bei der Auflösung gezeigt</b> – der Videotitel wird im Player maskiert.
          Pro Jahr ist genau ein Video erlaubt (auch nicht doppelt zu einem Anker).
          <br /><b>Vorschau testen:</b> Manche YouTube-Videos erlauben kein Einbetten (Fehler 101/150) – der Player zeigt
          das im Spiel an, der Host kann die Runde überspringen. Die Vorschau zeigt vorab, ob ein Clip läuft.
          <br />Fußball-Clips sind urheberrechtlich geschützt: für private Runden per offiziellem Embed ok,
          öffentliche/gewerbliche Veranstaltungen brauchen eine Lizenz.
        </div>
        {err && <div className="adm-err">{err}</div>}
      </Card>

      {examples.length > 0 && (
        <Card>
          <h2>5 Beispiele zum Ausprobieren</h2>
          <p className="muted" style={{ fontSize: 14 }}>
            Frei nutzbare Clips (NASA, Blender Open Movies, erstes YouTube-Video) – ideal für einen ersten Test.
            Mit einem Klick landen sie in deiner Video-Liste.
          </p>
          {examples.map(ex => {
            const st = exampleState(ex);
            return (
              <div key={ex.videoId} className="adm-ex">
                <div className="adm-vmeta">
                  <div>
                    <span className="adm-badge">{ex.year}</span>
                    <b>{ex.title}</b>
                    {ex.note ? <span className="muted"> · {ex.note}</span> : null}
                  </div>
                  <div className="muted" style={{ fontSize: 13 }}>
                    <a href={ex.url} target="_blank" rel="noreferrer">{ex.url}</a>
                    {(ex.start || ex.end) ? (' · Ausschnitt ' + fmtSec(ex.start || 0) + '–' + (ex.end ? fmtSec(ex.end) : 'Ende')) : ''}
                  </div>
                </div>
                <div className="adm-acts">
                  {st === 'drin' && <span className="adm-ex-state ok">✓ in der Liste</span>}
                  {st === 'jahr' && <span className="adm-ex-state bad">Jahr {ex.year} belegt</span>}
                  {st === 'frei' && (
                    <Btn kind="alt" className="btn-sm" disabled={busy} onClick={() => importExamples([ex])}>➕ übernehmen</Btn>
                  )}
                </div>
              </div>
            );
          })}
          <div className="adm-acts" style={{ marginTop: 8 }}>
            <Btn kind="warn" className="btn-sm" disabled={busy || !openExamples.length}
              onClick={() => importExamples(openExamples)}>
              {openExamples.length === 0
                ? '✓ Alle Beispiele sind in der Liste'
                : openExamples.length === examples.length
                  ? '⬇ Alle 5 Beispiele übernehmen'
                  : '⬇ ' + openExamples.length + ' fehlende Beispiele übernehmen'}
            </Btn>
          </div>
          {err && <div className="adm-err">{err}</div>}
        </Card>
      )}

      <Card id="video-form">
        <h2>{editingId ? 'Video bearbeiten' : 'Video hinzufügen'}</h2>
        <div className="adm-grid">
          <label className="full">YouTube-Link oder Video-ID
            <input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=…" autoComplete="off" />
          </label>
          <label>Titel (erscheint erst bei der Auflösung)
            <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="z. B. Zidane: Der Volley im Finale" autoComplete="off" />
          </label>
          <label>Jahr *
            <input value={form.year} inputMode="numeric" onChange={e => setForm({ ...form, year: e.target.value })}
              placeholder="1998" autoComplete="off" />
          </label>
          <div className="two">
            <label>Start (optional, mm:ss)
              <input value={form.start} onChange={e => setForm({ ...form, start: e.target.value })}
                placeholder="00:00" autoComplete="off" />
            </label>
            <label>Ende (optional, mm:ss)
              <input value={form.end} onChange={e => setForm({ ...form, end: e.target.value })}
                placeholder="01:30" autoComplete="off" />
            </label>
          </div>
        </div>
        <p className="muted" style={{ fontSize: 13 }}>Titel leer lassen? Dann wird er beim Anlegen von YouTube geholt (falls erreichbar). Start/Ende schneiden das Video im Player zu.</p>
        {err && <div className="adm-err">{err}</div>}
        <div className="adm-acts">
          <Btn disabled={busy} onClick={save}>{editingId ? '💾 Speichern' : '➕ Hinzufügen'}</Btn>
          {editingId && <Btn kind="alt" onClick={resetForm}>Abbrechen</Btn>}
        </div>
      </Card>

      <Card>
        <h2>Videos ({activeCount} aktiv / {videos.length})</h2>
        {videos.length ? videos.map(v => (
          <div key={v.id}>
            <div className={'adm-video' + (v.active === false ? ' off' : '')}>
              <div className="adm-vmeta">
                <div><span className="adm-badge">{v.year}</span><b>{v.title || '(ohne Titel)'}</b></div>
                <div className="muted" style={{ fontSize: 13 }}>
                  {v.videoId}{v.start || v.end ? (' · Schnitt ' + (v.start || 0) + 's' + (v.end ? '–' + v.end + 's' : ' bis Ende')) : ' · ganzes Video'}
                </div>
              </div>
              <div className="adm-acts">
                <label className="adm-check">
                  <input type="checkbox" checked={v.active !== false} onChange={e => toggleActive(v, e.target.checked)} /> aktiv
                </label>
                <Btn kind="alt" className="btn-sm" onClick={() => doPreview(v)}>{preview && preview.id === v.id ? 'Vorschau aus' : '▶ Vorschau'}</Btn>
                <Btn kind="alt" className="btn-sm" onClick={() => edit(v)}>Bearbeiten</Btn>
                <Btn kind="warn" className="btn-sm" onClick={() => del(v)}>Löschen</Btn>
              </div>
            </div>
            {preview && preview.id === v.id && (
              <div className="adm-preview">
                <YtPlayer key={'pv-' + v.id} preview videoId={preview.videoId} start={preview.start} end={preview.end} />
                <div className="center muted" style={{ marginTop: 6, fontSize: 13 }}>
                  <a href={'https://www.youtube.com/watch?v=' + v.videoId} target="_blank" rel="noreferrer">Auf YouTube öffnen ↗</a>
                  {' '}· Vorschau zeigt den echten YouTube-Titel (nur hier im Admin).
                </div>
              </div>
            )}
          </div>
        )) : <p className="muted">Noch keine Videos – oben den ersten YouTube-Link eintragen.</p>}
      </Card>

      <Card>
        <h2>Ankerkarten (Start-Zeitlinie)</h2>
        <p className="muted">Mit diesen Karten startet jede Zeitlinie. Jahre dürfen nicht mit Videos kollidieren; 1–4 Karten.</p>
        {anchors.map((a, i) => (
          <div key={i} className="adm-anchor">
            <input value={String(a.year)} inputMode="numeric" placeholder="Jahr"
              onChange={e => anchorChange(i, 'year', e.target.value)} />
            <input value={a.title || ''} placeholder="Titel"
              onChange={e => anchorChange(i, 'title', e.target.value)} />
            <Btn kind="alt" className="btn-sm" disabled={anchors.length <= 1}
              onClick={() => setAnchors(list => list.filter((_, j) => j !== i))}>✕</Btn>
          </div>
        ))}
        <div className="adm-acts">
          {anchors.length < 4 && <Btn kind="alt" className="btn-sm" onClick={() => setAnchors(list => [...list, { year: '', title: '' }])}>+ Anker</Btn>}
          <Btn className="btn-sm" onClick={saveAnchors}>💾 Anker speichern</Btn>
        </div>
      </Card>

      <p className="center muted"><a href="/tv">→ Zum TV</a> · <a href="/">Startseite</a></p>
      <Toast msg={toastMsg} />
    </div>
  );
}
