import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { SongIdeaItem } from '../types';

export const DEFAULT_ALBUM_NAME = 'Sin álbum';

const SONG_IDEAS_DOC_ID = 'studio_ideas';
const MAX_IDEAS = 2000;
const LOCAL_STORAGE_PREFIX = 'dbdelalma_studio_song_ideas_v1_';
const IDB_NAME = 'dBdelAlmaSongIdeasDB';
const IDB_VERSION = 1;
const IDB_STORE = 'ideas';

function getLocalStorageKey(uid?: string): string {
  return `${LOCAL_STORAGE_PREFIX}${uid || 'default'}`;
}

export function normalizeIdeaKey(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanAlbumName(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_ALBUM_NAME;
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 160);
  return cleaned || DEFAULT_ALBUM_NAME;
}

export function sanitizeSongIdeas(raw: unknown): SongIdeaItem[] {
  if (!Array.isArray(raw)) return [];
  const out: SongIdeaItem[] = [];
  for (let i = 0; i < raw.length && out.length < MAX_IDEAS; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const title =
      typeof rec.title === 'string'
        ? rec.title.replace(/\s+/g, ' ').trim().slice(0, 160)
        : '';
    if (!title) continue;

    // Compatibilidad retroactiva con `note` y `worked`
    const rawDesc =
      typeof rec.description === 'string'
        ? rec.description
        : typeof rec.note === 'string'
        ? rec.note
        : '';
    const description = rawDesc.replace(/\s+/g, ' ').trim().slice(0, 400);
    const album = cleanAlbumName(rec.album);
    const done = Boolean(rec.done ?? rec.worked);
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

    out.push({ id, album, title, description, done, createdAt, updatedAt });
  }
  return out;
}

const NUMBERED_ALBUM_REGEX = /^\d{1,3}\.\s+\S/;

function isDecorativeLine(line: string): boolean {
  if (/^[-=*_~•·─═—–#+|/\\]{2,}$/.test(line)) return true;
  if (/^#{1,6}\s+/.test(line)) return true;
  if (/^(?:={2,}|-{3,}|\*{2,}).*(?:={2,}|-{3,}|\*{2,})$/.test(line)) return true;
  return false;
}

function splitTitleAndDescription(cleanedLine: string): { title: string; description: string } {
  // 1) Soporte explícito para "Título | Descripción"
  const pipeIdx = cleanedLine.indexOf('|');
  if (pipeIdx !== -1) {
    const title = cleanedLine.slice(0, pipeIdx).replace(/\s+/g, ' ').trim().slice(0, 160);
    const description = cleanedLine
      .slice(pipeIdx + 1)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 400);
    return { title, description };
  }

  // 2) Formato "Título (Descripción al final)"
  const parenMatch = cleanedLine.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if (parenMatch) {
    const title = parenMatch[1].replace(/\s+/g, ' ').trim().slice(0, 160);
    const description = parenMatch[2].replace(/\s+/g, ' ').trim().slice(0, 400);
    if (title) {
      return { title, description };
    }
  }

  return {
    title: cleanedLine.replace(/\s+/g, ' ').trim().slice(0, 160),
    description: '',
  };
}

/**
 * Lectura inteligente de texto plano (.txt UTF-8 o pegado manual):
 * - Si detecta encabezados numerados (ej. "1. Enamoramiento, Conquista y Química (Bailable y Fresca)")
 *   con canciones debajo, agrupa cada canción bajo ese Álbum / Categoría.
 * - Extrae Título y Descripción desde "Título (Descripción)" o "Título | Descripción".
 * - Si el archivo es una lista plana sin álbumes, asigna "Sin álbum" y limpia numeraciones/viñetas.
 */
export function parseIdeasFromText(
  rawText: string
): Array<{ album: string; title: string; description: string }> {
  if (!rawText || typeof rawText !== 'string') return [];
  const cleanedText = rawText.replace(/^\uFEFF/, '');
  const rawLines = cleanedText.split(/\r?\n/);

  const meaningfulLines: string[] = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i].trim();
    if (!line || isDecorativeLine(line)) continue;
    meaningfulLines.push(line);
  }
  if (meaningfulLines.length === 0) return [];

  // Detectar si las líneas "1. ..." funcionan como encabezados de álbum (tienen líneas no numeradas debajo)
  let sawNumberedHeader = false;
  let hasSongsUnderNumberedHeader = false;
  for (let i = 0; i < meaningfulLines.length; i += 1) {
    const line = meaningfulLines[i];
    if (NUMBERED_ALBUM_REGEX.test(line)) {
      sawNumberedHeader = true;
    } else if (sawNumberedHeader) {
      hasSongsUnderNumberedHeader = true;
      break;
    }
  }

  const parsed: Array<{ album: string; title: string; description: string }> = [];
  let currentAlbum = DEFAULT_ALBUM_NAME;

  for (let i = 0; i < meaningfulLines.length; i += 1) {
    const originalLine = meaningfulLines[i];

    if (hasSongsUnderNumberedHeader && NUMBERED_ALBUM_REGEX.test(originalLine)) {
      currentAlbum = cleanAlbumName(originalLine);
      continue;
    }

    // Limpiar viñetas o numeración inicial en canciones
    let songLine = originalLine;
    for (let pass = 0; pass < 2; pass += 1) {
      songLine = hasSongsUnderNumberedHeader
        ? songLine.replace(/^\s*(?:\[\s*[xX✓✔ ]?\s*\]\s*|[-*•·►▸▪◦]+\s+)/, '').trim()
        : songLine
            .replace(/^\s*(?:\d{1,4}\s*[.):\-–—]\s*|\[\s*[xX✓✔ ]?\s*\]\s*|[-*•·►▸▪◦]+\s+)/, '')
            .trim();
    }
    if (!songLine) continue;

    const { title, description } = splitTitleAndDescription(songLine);
    if (!title) continue;

    parsed.push({
      album: hasSongsUnderNumberedHeader ? currentAlbum : DEFAULT_ALBUM_NAME,
      title,
      description,
    });
  }

  return parsed;
}

export function mergeIdeasFromText(
  existing: SongIdeaItem[],
  rawText: string
): { nextItems: SongIdeaItem[]; added: number; skipped: number; albumsDetected: number } {
  const entries = parseIdeasFromText(rawText);
  if (entries.length === 0) {
    return { nextItems: existing, added: 0, skipped: 0, albumsDetected: 0 };
  }

  const existingKeys = new Set(existing.map((it) => normalizeIdeaKey(it.title)));
  const now = Date.now();
  const toAdd: SongIdeaItem[] = [];
  const albumSet = new Set<string>();
  let skipped = 0;

  entries.forEach((entry, idx) => {
    const key = normalizeIdeaKey(entry.title);
    if (!key) return;
    if (existingKeys.has(key)) {
      skipped += 1;
      return;
    }
    existingKeys.add(key);
    const album = cleanAlbumName(entry.album);
    if (album !== DEFAULT_ALBUM_NAME) albumSet.add(album);

    toAdd.push({
      id: `idea_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      album,
      title: entry.title,
      description: entry.description,
      done: false,
      createdAt: now + idx,
      updatedAt: now + idx,
    });
  });

  const nextItems = [...toAdd, ...existing].slice(0, MAX_IDEAS);
  return {
    nextItems,
    added: toAdd.length,
    skipped,
    albumsDetected: albumSet.size,
  };
}

export function compareAlbumNames(a: string, b: string): number {
  if (a === DEFAULT_ALBUM_NAME && b !== DEFAULT_ALBUM_NAME) return 1;
  if (b === DEFAULT_ALBUM_NAME && a !== DEFAULT_ALBUM_NAME) return -1;
  const numA = a.match(/^(\d+)\./);
  const numB = b.match(/^(\d+)\./);
  if (numA && numB) {
    const diff = parseInt(numA[1], 10) - parseInt(numB[1], 10);
    if (diff !== 0) return diff;
  } else if (numA && !numB) {
    return -1;
  } else if (!numA && numB) {
    return 1;
  }
  return a.localeCompare(b, 'es', { sensitivity: 'base' });
}

/**
 * Exporta las ideas agrupadas nuevamente bajo sus encabezados de álbum (`1. ...`, `2. ...`)
 * manteniendo el formato limpio `Título (Descripción)`.
 */
export function formatIdeasAsTxt(items: SongIdeaItem[]): string {
  const groups = new Map<string, SongIdeaItem[]>();
  for (const item of items) {
    const album = cleanAlbumName(item.album);
    const bucket = groups.get(album);
    if (bucket) bucket.push(item);
    else groups.set(album, [item]);
  }

  const orderedAlbums = Array.from(groups.keys()).sort(compareAlbumNames);
  const blocks: string[] = [];

  orderedAlbums.forEach((album, idx) => {
    const songs = groups.get(album) || [];
    const lines: string[] = [];
    if (album !== DEFAULT_ALBUM_NAME) {
      const header = NUMBERED_ALBUM_REGEX.test(album) ? album : `${idx + 1}. ${album}`;
      lines.push(header);
    } else if (orderedAlbums.length > 1) {
      lines.push(`${idx + 1}. ${DEFAULT_ALBUM_NAME}`);
    }

    songs.forEach((song) => {
      lines.push(song.description ? `${song.title} (${song.description})` : song.title);
    });

    blocks.push(lines.join('\r\n'));
  });

  return blocks.join('\r\n\r\n');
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

export async function saveLocalSongIdeas(
  uid: string | undefined,
  items: SongIdeaItem[]
): Promise<void> {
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
