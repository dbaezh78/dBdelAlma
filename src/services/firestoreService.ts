import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  FIRESTORE_ROOT_COLLECTION,
  FIRESTORE_WORKSPACE_DOC,
} from '../firebase';
import type {
  LyricTimestampLine,
  Song,
  SongDraft,
  StanzaComment,
  SunoTag,
  SunoTagCategory,
} from '../types';

/**
 * Todas las colecciones viven estrictamente bajo:
 *   dBdelAlma / workspace / songs
 *   dBdelAlma / workspace / customTags
 * De esta manera, en Firebase (proyecto dB-Mcloud), todo lo de esta app
 * queda encapsulado dentro de "dBdelAlma".
 */
function songsCollectionRef() {
  return collection(db, FIRESTORE_ROOT_COLLECTION, FIRESTORE_WORKSPACE_DOC, 'songs');
}

function songDocRef(songId: string) {
  return doc(db, FIRESTORE_ROOT_COLLECTION, FIRESTORE_WORKSPACE_DOC, 'songs', songId);
}

function customTagsCollectionRef() {
  return collection(db, FIRESTORE_ROOT_COLLECTION, FIRESTORE_WORKSPACE_DOC, 'customTags');
}

function customTagDocRef(tagId: string) {
  return doc(db, FIRESTORE_ROOT_COLLECTION, FIRESTORE_WORKSPACE_DOC, 'customTags', tagId);
}

function sanitizeStanzaComments(raw: unknown): StanzaComment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : '',
      lineIndex:
        typeof item.lineIndex === 'number' && Number.isFinite(item.lineIndex)
          ? Math.max(0, Math.min(5000, Math.floor(item.lineIndex)))
          : 0,
      stanzaLabel: typeof item.stanzaLabel === 'string' ? item.stanzaLabel.slice(0, 120) : '',
      anchorText: typeof item.anchorText === 'string' ? item.anchorText.slice(0, 300) : '',
      text: typeof item.text === 'string' ? item.text.trim().slice(0, 2000) : '',
      authorEmail: typeof item.authorEmail === 'string' ? item.authorEmail.trim().slice(0, 254) : '',
      updatedAtMs:
        typeof item.updatedAtMs === 'number' && Number.isFinite(item.updatedAtMs)
          ? Math.max(0, Math.floor(item.updatedAtMs))
          : Date.now(),
    }))
    .filter((c) => c.id.length > 0 && c.text.length > 0 && c.authorEmail.includes('@'))
    .slice(0, 30);
}

function sanitizeLyricsTimestamps(raw: unknown): LyricTimestampLine[] {
  if (!Array.isArray(raw)) return [];
  const out: LyricTimestampLine[] = [];
  for (let i = 0; i < raw.length && out.length < 400; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const text = typeof rec.text === 'string' ? rec.text.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
    if (!text) continue;
    const timeSec =
      typeof rec.timeSec === 'number' && Number.isFinite(rec.timeSec) && rec.timeSec >= 0
        ? Math.round(rec.timeSec * 100) / 100
        : null;
    out.push({ text, timeSec });
  }
  return out;
}

export function subscribeToSongs(
  onData: (songs: Song[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(songsCollectionRef(), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Song[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: typeof data.title === 'string' ? data.title : 'Sin título',
          stylePrompt: typeof data.stylePrompt === 'string' ? data.stylePrompt : '',
          styleNotes: typeof data.styleNotes === 'string' ? data.styleNotes : '',
          lyrics: typeof data.lyrics === 'string' ? data.lyrics : '',
          excludeStyles: typeof data.excludeStyles === 'string' ? data.excludeStyles : '',
          status:
            data.status === 'en_suno' ||
            data.status === 'finalizada' ||
            data.status === 'archivada'
              ? data.status
              : 'borrador',
          sunoUrl: typeof data.sunoUrl === 'string' ? data.sunoUrl : '',
          notes: typeof data.notes === 'string' ? data.notes : '',
          stanzaComments: sanitizeStanzaComments(data.stanzaComments),
          lyricsTimestamps: sanitizeLyricsTimestamps(data.lyricsTimestamps),
          syncedLyricsLrc: typeof data.syncedLyricsLrc === 'string' ? data.syncedLyricsLrc : '',
          createdByEmail: typeof data.createdByEmail === 'string' ? data.createdByEmail : '',
          createdByName: typeof data.createdByName === 'string' ? data.createdByName : '',
          updatedByEmail: typeof data.updatedByEmail === 'string' ? data.updatedByEmail : '',
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      onData(items);
    },
    (err) => {
      onError(err);
    }
  );
}

function normalizeSunoUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed || /^https?:\/\/$/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`.slice(0, 500);
}

export async function createSong(
  draft: SongDraft,
  user: { email: string; displayName: string }
): Promise<string> {
  const cleanComments = sanitizeStanzaComments(draft.stanzaComments);
  const cleanTimestamps = sanitizeLyricsTimestamps(draft.lyricsTimestamps);
  const cleanLrc = typeof draft.syncedLyricsLrc === 'string' ? draft.syncedLyricsLrc.slice(0, 35000) : '';
  const payload: Record<string, unknown> = {
    title: draft.title.trim().slice(0, 200) || 'Nueva canción sin título',
    stylePrompt: draft.stylePrompt.slice(0, 1500),
    styleNotes: draft.styleNotes.slice(0, 1500),
    lyrics: draft.lyrics.slice(0, 15000),
    excludeStyles: draft.excludeStyles.slice(0, 500),
    status: draft.status,
    sunoUrl: normalizeSunoUrl(draft.sunoUrl),
    notes: draft.notes.slice(0, 5000),
    createdByEmail: user.email,
    createdByName: (user.displayName || user.email.split('@')[0]).slice(0, 120),
    updatedByEmail: user.email,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanComments.length > 0) {
    payload.stanzaComments = cleanComments;
  }
  if (cleanTimestamps.length > 0) {
    payload.lyricsTimestamps = cleanTimestamps;
  }
  if (cleanLrc) {
    payload.syncedLyricsLrc = cleanLrc;
  }
  const docRef = await addDoc(songsCollectionRef(), payload);
  return docRef.id;
}

export async function updateSong(
  songId: string,
  draft: SongDraft,
  userEmail: string,
  hadComments = false,
  hadSyncedLyrics = false
): Promise<void> {
  const cleanComments = sanitizeStanzaComments(draft.stanzaComments);
  const cleanTimestamps = sanitizeLyricsTimestamps(draft.lyricsTimestamps);
  const cleanLrc = typeof draft.syncedLyricsLrc === 'string' ? draft.syncedLyricsLrc.slice(0, 35000) : '';
  const payload: Record<string, unknown> = {
    title: draft.title.trim().slice(0, 200) || 'Nueva canción sin título',
    stylePrompt: draft.stylePrompt.slice(0, 1500),
    styleNotes: draft.styleNotes.slice(0, 1500),
    lyrics: draft.lyrics.slice(0, 15000),
    excludeStyles: draft.excludeStyles.slice(0, 500),
    status: draft.status,
    sunoUrl: normalizeSunoUrl(draft.sunoUrl),
    notes: draft.notes.slice(0, 5000),
    updatedByEmail: userEmail,
    updatedAt: serverTimestamp(),
  };
  // Solo enviar stanzaComments si hay comentarios o si la canción ya tenía comentarios que se borraron
  if (cleanComments.length > 0 || hadComments) {
    payload.stanzaComments = cleanComments;
  }
  if (cleanTimestamps.length > 0 || cleanLrc || hadSyncedLyrics) {
    payload.lyricsTimestamps = cleanTimestamps;
    payload.syncedLyricsLrc = cleanLrc;
  }
  await updateDoc(songDocRef(songId), payload);
}

export async function deleteSong(songId: string): Promise<void> {
  await deleteDoc(songDocRef(songId));
}

export function subscribeToCustomTags(
  onData: (tags: SunoTag[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(customTagsCollectionRef(), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SunoTag[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          labelEs: typeof data.labelEs === 'string' ? data.labelEs : 'Etiqueta',
          tagEn: typeof data.tagEn === 'string' ? data.tagEn : '[Tag]',
          descriptionEs: typeof data.descriptionEs === 'string' ? data.descriptionEs : '',
          category: (data.category as SunoTagCategory) || 'personalizada',
          keywords: Array.isArray(data.keywords) ? data.keywords : [],
          isCustom: true,
          createdByEmail: typeof data.createdByEmail === 'string' ? data.createdByEmail : '',
        };
      });
      onData(items);
    },
    (err) => {
      onError(err);
    }
  );
}

export async function createCustomTag(
  payload: {
    labelEs: string;
    tagEn: string;
    descriptionEs: string;
    category: SunoTagCategory;
    keywords: string[];
  },
  userEmail: string
): Promise<string> {
  let cleanTag = payload.tagEn.trim();
  if (!cleanTag.startsWith('[')) cleanTag = `[${cleanTag}`;
  if (!cleanTag.endsWith(']')) cleanTag = `${cleanTag}]`;

  const docRef = await addDoc(customTagsCollectionRef(), {
    labelEs: payload.labelEs.trim().slice(0, 120),
    tagEn: cleanTag.slice(0, 600),
    descriptionEs: payload.descriptionEs.trim().slice(0, 1000),
    category: payload.category,
    keywords: payload.keywords
      .map((k) => k.trim().toLowerCase().slice(0, 80))
      .filter(Boolean)
      .slice(0, 20),
    createdByEmail: userEmail,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function deleteCustomTag(tagId: string): Promise<void> {
  await deleteDoc(customTagDocRef(tagId));
}
