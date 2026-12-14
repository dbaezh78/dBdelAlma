import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { SongIdeaItem } from '../types';

const SONG_IDEAS_DOC_ID = 'studio_ideas';
const MAX_IDEAS = 2000;
const LOCAL_STORAGE_PREFIX = 'dbdelalma_studio_song_ideas_v1_';
const IDB_NAME = 'dBdelAlmaSongIdeasDB';
const IDB_VERSION = 1;
const IDB_STORE = 'ideas';

function getLocalStorageKey(uid?: string): string {
  return `${LOCAL_STORAGE_PREFIX}${uid || 'default'}`;
}

export function normalizeIdeaKey(title: string): string {
  return (title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeSongIdeas(raw: unknown): SongIdeaItem[] {
  if (!Array.isArray(raw)) return [];
  const out: SongIdeaItem[] = [];
  for (let i = 0; i < raw.length && out.length < MAX_IDEAS; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === 'string' ? rec.title.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    if (!title) continue;
    const note = typeof rec.note === 'string' ? rec.note.replace(/\s+/g, ' ').trim().slice(0, 400) : '';
    const worked = Boolean(rec.worked ?? rec.done);
    const createdAt =
      typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt)
        ? Math.floor(rec.createdAt)
        : Date.now();
    const updatedAt =
      typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt)
        ? Math.floor(rec.updatedAt)
        : createdAt;
    const id =
      typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim().slice(0, 64)
        : `idea_${createdAt}_${i}`;

    out.push({ id, title, note, worked, createdAt, updatedAt });
  }
  return out;
}

/**
 * Lectura inteligente de texto plano (.txt UTF-8 o pegado manual):
 * - Quita BOM UTF-8, ignora líneas vacías y encabezados/separadores decorativos.
 * - Limpia numeración y viñetas iniciales (1. , 01 - , 01) , - , * , • , [ ] ).
 * - Separa opcionalmente "Título | Descripción o temática".
 */
export function parseIdeasFromText(rawText: string): Array<{ title: string; note: string }> {
  if (!rawText || typeof rawText !== 'string') return [];
  const cleanedText = rawText.replace(/^\uFEFF/, '');
  const lines = cleanedText.split(/\r?\n/);
  const parsed: Array<{ title: string; note: string }> = [];

  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i].trim();
    if (!line) continue;

    // Ignorar separadores decorativos o encabezados tipo Markdown / banners
    if (/^[-=*_~•·─═—–#+|/\\]{2,}$/.test(line)) continue;
    if (/^#{1,6}\s+/.test(line)) continue;
    if (/^(?:={2,}|-{3,}|\*{2,}).*(?:={2,}|-{3,}|\*{2,})$/.test(line)) continue;

    // Limpiar numeración y viñetas al inicio (2 pasadas por si vienen combinadas)
    for (let pass = 0; pass < 2; pass += 1) {
      line = line
        .replace(/^\s*(?:\d{1,4}\s*[.):\-–—]\s*|\[\s*[xX✓✔ ]?\s*\]\s*|[-*•·►▸▪◦]+\s+)/, '')
        .trim();
    }
    if (!line) continue;

    let title = line;
    let note = '';
    const pipeIdx = line.indexOf('|');
    if (pipeIdx !== -1) {
      title = line.slice(0, pipeIdx).trim();
      note = line.slice(pipeIdx + 1).trim();
    }

    title = title.replace(/\s+/g, ' ').slice(0, 160).trim();
    note = note.replace(/\s+/g, ' ').slice(0, 400).trim();
    if (!title) continue;

    parsed.push({ title, note });
  }

  return parsed;
}

export function mergeIdeasFromText(
  existing: SongIdeaItem[],
  rawText: string
): { nextItems: SongIdeaItem[]; added: number; skipped: number } {
  const entries = parseIdeasFromText(rawText);
  if (entries.length === 0) {
    return { nextItems: existing, added: 0, skipped: 0 };
  }

  const existingKeys = new Set(existing.map((it) => normalizeIdeaKey(it.title)));
  const now = Date.now();
  const toAdd: SongIdeaItem[] = [];
  let skipped = 0;

  entries.forEach((entry, idx) => {
    const key = normalizeIdeaKey(entry.title);
    if (!key) return;
    if (existingKeys.has(key)) {
      skipped += 1;
      return;
    }
    existingKeys.add(key);
    toAdd.push({
      id: `idea_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      title: entry.title,
      note: entry.note,
      worked: false,
      createdAt: now + idx,
      updatedAt: now + idx,
    });
  });

  const nextItems = [...toAdd, ...existing].slice(0, MAX_IDEAS);
  return { nextItems, added: toAdd.length, skipped };
}

export function formatIdeasAsTxt(items: SongIdeaItem[]): string {
  return items
    .map((item) => (item.note ? `${item.title} | ${item.note}` : item.title))
    .join('\r\n');
}

function openIdeasIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(IDB_STORE)) {
        idb.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir IndexedDB'));
  });
}

export async function saveLocalSongIdeas(uid: string | undefined, items: SongIdeaItem[]): Promise<void> {
  const clean = sanitizeSongIdeas(items);
  const key = uid || 'default';
  const payload = { id: key, items: clean, updatedAt: Date.now() };

  try {
    window.localStorage.setItem(getLocalStorageKey(uid), JSON.stringify(payload));
  } catch {
    // Ignorar límite de localStorage
  }

  try {
    const idb = await openIdeasIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(payload);
      tx.oncomplete = () => {
        idb.close();
        resolve();
      };
      tx.onerror = () => {
        idb.close();
        reject(tx.error || new Error('Error guardando ideas en IndexedDB'));
      };
    });
  } catch {
    // localStorage ya conserva la copia
  }
}

export function loadLocalSongIdeasSync(uid?: string): SongIdeaItem[] {
  try {
    const raw = window.localStorage.getItem(getLocalStorageKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items)) {
        return sanitizeSongIdeas(parsed.items);
      }
    }
  } catch {
    // Ignorar JSON corrupto
  }
  return [];
}

export async function loadLocalSongIdeasAsync(uid?: string): Promise<SongIdeaItem[]> {
  const key = uid || 'default';
  try {
    const idb = await openIdeasIDB();
    const record = await new Promise<{ items?: unknown } | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as { items?: unknown } | undefined) ?? null);
      req.onerror = () => reject(req.error || new Error('Error leyendo IndexedDB'));
      tx.oncomplete = () => idb.close();
    });
    if (record && Array.isArray(record.items)) {
      return sanitizeSongIdeas(record.items);
    }
  } catch {
    // Fallback a localStorage
  }
  return loadLocalSongIdeasSync(uid);
}

function songIdeasDocRef(uid: string) {
  return doc(db, 'users', uid, 'song_list', SONG_IDEAS_DOC_ID);
}

/**
 * Suscripción en tiempo real a `/users/{uid}/song_list/studio_ideas`.
 * Devuelve `null` si el documento aún no existe en Firebase.
 */
export function subscribeToSongIdeas(
  uid: string,
  onData: (items: SongIdeaItem[] | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    songIdeasDocRef(uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() || {};
      onData(sanitizeSongIdeas(data.items));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveSongIdeasCloud(uid: string, items: SongIdeaItem[]): Promise<void> {
  const clean = sanitizeSongIdeas(items);
  await setDoc(songIdeasDocRef(uid), {
    uid,
    items: clean,
    updatedAt: serverTimestamp(),
  });
}
