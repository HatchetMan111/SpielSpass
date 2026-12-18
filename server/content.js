'use strict';
/* Video-Zeitleiste – Inhaltsverwaltung (YouTube-Links + Jahr + Ankerkarten).
   Daten liegen als JSON außerhalb des Repos (PARTYPLAY_DATA, Default ./data),
   beim ersten Start wird content/demo-videos.json kopiert. Kein Download,
   Videos werden nur per offiziellem YouTube-Embed abgespielt. */
const fs = require('fs');
const path = require('path');

const DEFAULT_DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_DIR = process.env.PARTYPLAY_DATA || DEFAULT_DATA_DIR;
const FILE = path.join(DATA_DIR, 'videos.json');
const LEGACY_FILE = path.join(__dirname, 'data', 'videos.json');
const DEMO_FILE = path.join(__dirname, '..', 'content', 'demo-videos.json');
const DEFAULT_ANCHORS = [
  { year: 1963, title: '1. Bundesliga gegründet' },
  { year: 1990, title: 'WM-Sieg Deutschland' },
];
const MAX_VIDEOS = 300;

function bad(msg) { const e = new Error(msg); e.userError = true; return e; }

function parseYear(value) {
  const raw = String(value === undefined || value === null ? '' : value).trim();
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  return year >= 1800 && year <= 2100 ? year : null;
}

function parseYouTubeId(input) {
  let s = String(input || '').trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\.|^music\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v') || '';
        return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
      }
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
      return m ? m[1] : null;
    }
  } catch (e) {}
  return null;
}

function parseTime(v, label) {
  if (v === undefined || v === null || v === '') return 0;
  let seconds;
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 0) throw bad(label + ' ist ungültig.');
    seconds = Math.floor(v);
  } else {
    const s = String(v).trim();
    if (/^\d+$/.test(s)) seconds = Number(s);
    else {
      const parts = s.split(':').map(x => x.trim());
      if (parts.length === 2 && parts.every(x => /^\d{1,2}$/.test(x))) {
        const minutes = Number(parts[0]), sec = Number(parts[1]);
        if (sec > 59) throw bad(label + ' bitte als mm:ss angeben (z.B. 01:30).');
        seconds = minutes * 60 + sec;
      } else if (parts.length === 3 && parts.every(x => /^\d{1,3}$/.test(x))) {
        const hours = Number(parts[0]), minutes = Number(parts[1]), sec = Number(parts[2]);
        if (minutes > 59 || sec > 59) throw bad(label + ' bitte als hh:mm:ss angeben (z.B. 01:02:03).');
        seconds = hours * 3600 + minutes * 60 + sec;
      } else throw bad(label + ' bitte als mm:ss oder Sekunden angeben (z.B. 01:30).');
    }
  }
  if (!Number.isSafeInteger(seconds) || seconds < 0) throw bad(label + ' ist ungültig.');
  return seconds;
}

function normAnchors(raw) {
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const a of raw) {
    if (!a || typeof a !== 'object') return null;
    const year = parseYear(a.year);
    const title = String(a.title || '').trim().slice(0, 80);
    if (year === null || !title) return null;
    out.push({ year, title });
  }
  if (out.length < 1 || out.length > 4) return null;
  if (new Set(out.map(a => a.year)).size !== out.length) return null;
  out.sort((a, b) => a.year - b.year);
  return out;
}

function normVideo(v) {
  if (!v || typeof v !== 'object') return null;
  const videoId = parseYouTubeId(v.url || v.videoId || v.id);
  if (!videoId) return null;
  const year = parseYear(v.year);
  if (year === null) return null;
  let start = Number.isFinite(v.start) ? Math.max(0, Math.floor(v.start)) : 0;
  let end = Number.isFinite(v.end) ? Math.max(0, Math.floor(v.end)) : 0;
  if (end && end <= start) end = 0;
  return {
    id: videoId,
    videoId,
    title: String(v.title || '').trim().slice(0, 140),
    year,
    start,
    end,
    active: v.active !== false,
  };
}

function defaultData() {
  return { version: 1, anchors: DEFAULT_ANCHORS.map(a => ({ ...a })), videos: [] };
}

function readDemo() {
  try {
    const raw = JSON.parse(fs.readFileSync(DEMO_FILE, 'utf8'));
    return normalizeData(raw);
  } catch (e) {
    return defaultData();
  }
}

function normalizeData(raw) {
  const anchors = normAnchors(raw && raw.anchors) || DEFAULT_ANCHORS.map(a => ({ ...a }));
  const videos = [];
  const seenVid = new Set(), seenYear = new Set(anchors.map(a => a.year));
  for (const rv of (raw && Array.isArray(raw.videos) ? raw.videos : [])) {
    const v = normVideo(rv);
    if (!v || seenVid.has(v.videoId) || seenYear.has(v.year)) continue;
    seenVid.add(v.videoId); seenYear.add(v.year);
    videos.push(v);
  }
  videos.sort((a, b) => a.year - b.year);
  return { version: 1, anchors, videos };
}

function ensureDir() {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) {}
}

function load() {
  try {
    ensureDir();
    if (!fs.existsSync(FILE)) {
      const seed = DATA_DIR === DEFAULT_DATA_DIR && fs.existsSync(LEGACY_FILE)
        ? JSON.parse(fs.readFileSync(LEGACY_FILE, 'utf8'))
        : readDemo();
      return save(seed);
    }
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return normalizeData(raw);
  } catch (e) {
    console.error('[partyplay] videos.json unlesbar – nutze Demo-Daten:', e.message);
    return readDemo();
  }
}

function save(data) {
  ensureDir();
  const clean = normalizeData(data);
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(clean, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, FILE);
  return clean;
}

async function fetchOEmbedTitle(videoId) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 3500);
  try {
    const url = 'https://www.youtube.com/oembed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + videoId) + '&format=json';
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const j = await res.json();
    return String((j && j.title) || '').trim().slice(0, 140) || null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function checkVideoFields(input, data, editingId) {
  const videoId = parseYouTubeId(input.url || input.videoId || '');
  if (!videoId) throw bad('Bitte einen gültigen YouTube-Link oder eine 11-stellige Video-ID angeben.');
  const yearRaw = String(input.year === undefined || input.year === null ? '' : input.year).trim().replace(',', '.');
  if (!/^\d{4}$/.test(yearRaw)) throw bad('Bitte das Jahr 4-stellig angeben (z. B. 1998).');
  const year = parseInt(yearRaw, 10);
  if (year < 1800 || year > 2100) throw bad('Das Jahr muss zwischen 1800 und 2100 liegen.');
  const start = parseTime(input.start, 'Startzeit');
  const end = parseTime(input.end, 'Endzeit');
  if (end && end <= start) throw bad('Die Endzeit muss nach der Startzeit liegen.');
  const title = String(input.title === undefined || input.title === null ? '' : input.title).trim().slice(0, 140);
  const active = input.active !== false;

  const dupVid = data.videos.find(v => v.id !== editingId && v.videoId === videoId);
  if (dupVid) throw bad('Dieses Video ist schon in der Liste: ' + (dupVid.title || dupVid.videoId));
  const dupYear = data.videos.find(v => v.id !== editingId && v.year === year);
  if (dupYear) throw bad('Jahr ' + year + ' ist schon vergeben an: ' + (dupYear.title || dupYear.videoId));
  const dupAnchor = (data.anchors || []).find(a => a.year === year);
  if (dupAnchor) throw bad('Jahr ' + year + ' ist als Ankerkarte belegt: ' + dupAnchor.title);

  return { id: editingId || videoId, videoId, title, year, start, end, active };
}

async function addVideo(input) {
  const data = load();
  if (data.videos.length >= MAX_VIDEOS) throw bad('Maximal ' + MAX_VIDEOS + ' Videos.');
  const v = checkVideoFields(input || {}, data, null);
  if (!v.title) {
    const t = await fetchOEmbedTitle(v.videoId);
    if (t) v.title = t;
  }
  data.videos.push(v);
  return { video: v, data: save(data) };
}

async function updateVideo(id, patch) {
  const data = load();
  const old = data.videos.find(v => v.id === id);
  if (!old) throw bad('Video nicht gefunden.');
  const merged = { ...old, ...patch, id: old.id };
  if (patch && patch.url) merged.videoId = patch.url;
  const v = checkVideoFields(merged, data, old.id);
  const videoChanged = v.videoId !== old.videoId;
  v.id = v.videoId; // falls die YouTube-ID geändert wurde
  if (videoChanged && patch.title === undefined) v.title = '';
  if (!v.title && (videoChanged || !old.title)) {
    const t = await fetchOEmbedTitle(v.videoId);
    if (t) v.title = t;
  }
  data.videos = data.videos.filter(x => x.id !== old.id);
  data.videos.push(v);
  data.videos.sort((a, b) => a.year - b.year);
  return { video: v, data: save(data) };
}

function deleteVideo(id) {
  const data = load();
  const before = data.videos.length;
  data.videos = data.videos.filter(v => v.id !== id);
  if (data.videos.length === before) throw bad('Video nicht gefunden.');
  return { data: save(data) };
}

function setAnchors(anchors) {
  const data = load();
  const a = normAnchors(anchors);
  if (!a) throw bad('Bitte 1–4 Ankerkarten mit gültigem Jahr und Titel angeben (Jahre eindeutig).');
  const clash = a.find(an => data.videos.some(v => v.year === an.year));
  if (clash) throw bad('Anker-Jahr ' + clash.year + ' ist schon von einem Video belegt.');
  data.anchors = a;
  return { data: save(data) };
}

module.exports = {
  DATA_DIR, FILE, parseYouTubeId, parseTime, load, save,
  addVideo, updateVideo, deleteVideo, setAnchors, fetchOEmbedTitle,
};
