import type { LyricTimestampLine } from '../types';

const KARAOKE_DB_NAME = 'dBdelAlmaKaraokeAudioDB';
const KARAOKE_DB_VERSION = 1;
const AUDIO_STORE = 'song_audio';
const HANDOFF_STORE = 'video_handoff';
const HANDOFF_RECORD_ID = 'latest';

export interface LocalKaraokeMediaRecord {
  songKey: string;
  audioBlob: Blob | null;
  audioFileName: string;
  coverBlob: Blob | null;
  coverFileName: string;
  lyricsTimestamps?: LyricTimestampLine[];
  syncedLyricsLrc?: string;
  updatedAt: number;
}

export interface VideoGeneratorKaraokeHandoff {
  id: string;
  songTitle: string;
  audioBlob: Blob | null;
  audioFileName: string;
  coverBlob: Blob | null;
  coverFileName: string;
  lyricsTimestamps: LyricTimestampLine[];
  syncedLyricsLrc: string;
  createdAt: number;
}

function openKaraokeDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB no está disponible en este navegador.'));
      return;
    }
    const req = window.indexedDB.open(KARAOKE_DB_NAME, KARAOKE_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE, { keyPath: 'songKey' });
      }
      if (!db.objectStoreNames.contains(HANDOFF_STORE)) {
        db.createObjectStore(HANDOFF_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir IndexedDB de Karaoke.'));
  });
}

export async function loadLocalKaraokeMedia(
  songKey: string
): Promise<LocalKaraokeMediaRecord | null> {
  try {
    const db = await openKaraokeDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_STORE).get(songKey);
      req.onsuccess = () =>
        resolve((req.result as LocalKaraokeMediaRecord | undefined) ?? null);
      req.onerror = () => reject(req.error || new Error('Error leyendo audio local.'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveLocalKaraokeMedia(record: LocalKaraokeMediaRecord): Promise<void> {
  const db = await openKaraokeDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Error guardando audio local en IndexedDB.'));
    };
  });
}

export async function migrateDraftKaraokeMedia(fromKey: string, toKey: string): Promise<void> {
  if (!fromKey || !toKey || fromKey === toKey) return;
  try {
    const existing = await loadLocalKaraokeMedia(fromKey);
    if (!existing) return;
    await saveLocalKaraokeMedia({ ...existing, songKey: toKey, updatedAt: Date.now() });
    const db = await openKaraokeDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).delete(fromKey);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // No bloquear guardado principal
  }
}

export async function saveKaraokeHandoffForVideoGenerator(payload: {
  songTitle: string;
  audioBlob: Blob | null;
  audioFileName: string;
  coverBlob: Blob | null;
  coverFileName: string;
  lyricsTimestamps: LyricTimestampLine[];
  syncedLyricsLrc: string;
}): Promise<void> {
  const db = await openKaraokeDB();
  const record: VideoGeneratorKaraokeHandoff = {
    id: HANDOFF_RECORD_ID,
    songTitle: payload.songTitle || 'Mi Canción del Alma',
    audioBlob: payload.audioBlob,
    audioFileName: payload.audioFileName || '',
    coverBlob: payload.coverBlob,
    coverFileName: payload.coverFileName || '',
    lyricsTimestamps: payload.lyricsTimestamps,
    syncedLyricsLrc: payload.syncedLyricsLrc,
    createdAt: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HANDOFF_STORE, 'readwrite');
    tx.objectStore(HANDOFF_STORE).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('No se pudo preparar el envío al Generador de Videos.'));
    };
  });
}
