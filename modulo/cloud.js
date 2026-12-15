import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';
import {
  DEFAULT_FIREBASE_CONFIG,
  ALLOWED_EMAILS,
  isAllowedEmail,
} from './firebaseConfig.js';

const COLLECTION_NAME = 'video_projects';
const CHUNKS_SUBCOLLECTION = 'media_chunks';
const SONG_LIST_DOC_ID = 'default';
const MAX_SONG_LIST_ITEMS = 2000;
// 450 KB binarios ≈ 600 KB en Base64 (muy por debajo del límite de 1 MiB por documento en Firestore)
const RAW_CHUNK_BYTES = 450 * 1024;
const MAX_CHUNKS_PER_FILE = 200; // Hasta ~90 MB por archivo multimedia

// Reutiliza exactamente la misma configuración de Firebase (db-mcloud) que la aplicación principal.
// Almacena proyectos y archivos multimedia directamente en Firestore (100% compatible con el plan
// gratuito Spark sin requerir Firebase Storage, tarjeta ni configuración CORS).
const app = getApps().length > 0 ? getApps()[0] : initializeApp(DEFAULT_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let currentUser = null;
let unauthorizedEmail = null;
let authReady = false;
const authListeners = new Set();

function notifyAuthListeners() {
  const snapshot = {
    ready: authReady,
    user: currentUser,
    unauthorizedEmail,
  };
  authListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch (err) {
      console.error('Error en listener de sesión:', err);
    }
  });
}

onAuthStateChanged(auth, async (firebaseUser) => {
  if (!firebaseUser) {
    currentUser = null;
    authReady = true;
    notifyAuthListeners();
    return;
  }

  if (!isAllowedEmail(firebaseUser.email)) {
    unauthorizedEmail = firebaseUser.email || 'Cuenta no autorizada';
    currentUser = null;
    authReady = true;
    notifyAuthListeners();
    await signOut(auth).catch(() => {});
    return;
  }

  unauthorizedEmail = null;
  currentUser = firebaseUser;
  authReady = true;
  notifyAuthListeners();
});

async function signInWithGoogle() {
  unauthorizedEmail = null;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    if (result.user && !isAllowedEmail(result.user.email)) {
      unauthorizedEmail = result.user.email || 'Cuenta no autorizada';
      currentUser = null;
      await signOut(auth).catch(() => {});
      notifyAuthListeners();
      throw new Error(
        `La cuenta "${unauthorizedEmail}" no está autorizada para acceder a la nube de dB del Alma.`
      );
    }
    currentUser = result.user || null;
    notifyAuthListeners();
    return result.user;
  } catch (err) {
    const code = err && err.code ? err.code : '';
    if (code === 'auth/popup-closed-by-user') {
      return null;
    }
    if (code === 'auth/unauthorized-domain') {
      const host = window.location.hostname;
      throw new Error(
        `El dominio "${host}" no está autorizado en Firebase Auth. Agrégalo en Consola de Firebase → db-mcloud → Authentication → Settings → Dominios autorizados.`
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'El navegador bloqueó la ventana de Google. Permite ventanas emergentes para este sitio e inténtalo de nuevo.'
      );
    }
    throw err;
  }
}

async function signOutUser() {
  unauthorizedEmail = null;
  await signOut(auth);
}

function onAuthChange(cb) {
  authListeners.add(cb);
  cb({
    ready: authReady,
    user: currentUser,
    unauthorizedEmail,
  });
  return () => authListeners.delete(cb);
}

function getAuthState() {
  return {
    ready: authReady,
    user: currentUser,
    unauthorizedEmail,
  };
}

function resolveMimeType(blob, kind, fileName) {
  if (blob && blob.type && blob.type.trim()) return blob.type.trim().slice(0, 120);
  const lower = (fileName || '').toLowerCase();
  if (kind === 'audio') {
    if (lower.endsWith('.wav')) return 'audio/wav';
    if (lower.endsWith('.ogg')) return 'audio/ogg';
    if (lower.endsWith('.m4a')) return 'audio/mp4';
    if (lower.endsWith('.flac')) return 'audio/flac';
    return 'audio/mpeg';
  }
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function uint8ToBase64(bytes) {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

function base64ToUint8(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildFirestoreMediaUri(projectId, kind, totalChunks, mimeType, version) {
  const params = new URLSearchParams({
    pid: projectId,
    chunks: String(totalChunks),
    mime: mimeType,
    v: String(version),
  });
  return `firestore://${kind}?${params.toString()}`;
}

function parseFirestoreMediaUri(uri) {
  if (!uri || typeof uri !== 'string' || !uri.startsWith('firestore://')) return null;
  const rest = uri.slice('firestore://'.length);
  const qIdx = rest.indexOf('?');
  const kind = qIdx >= 0 ? rest.slice(0, qIdx) : rest;
  const params = new URLSearchParams(qIdx >= 0 ? rest.slice(qIdx + 1) : '');
  return {
    kind,
    projectId: params.get('pid') || '',
    chunks: parseInt(params.get('chunks') || '0', 10) || 0,
    mimeType: params.get('mime') || 'application/octet-stream',
    version: parseInt(params.get('v') || '0', 10) || 0,
  };
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function cleanStr(val, maxLen, fallback = '') {
  const s = typeof val === 'string' ? val : fallback;
  return s.slice(0, maxLen);
}

function sanitizeSettingsForFirestore(s) {
  const validIntro = ['none', 'fade', 'zoom', 'slide'];
  const validOutro = ['none', 'fade', 'dissolve', 'zoomOut'];

  const validTitleStyles = ['classic', 'gold3d', 'silver3d', 'custom3d'];
  const validTextEffects = ['none', 'fade', 'zoom', 'typewriter', 'magicStars'];

  return {
    format: s.format === '9:16' ? '9:16' : '16:9',
    quality: s.quality === '720' ? '720' : '1080',
    showSafeZoneGuide: Boolean(s.showSafeZoneGuide),
    trimStart: clampNum(s.trimStart, 0, 86400, 0),
    trimEnd: clampNum(s.trimEnd, 0, 86400, 0),
    bgPosX: clampNum(s.bgPosX, -100, 100, 0),
    bgPosY: clampNum(s.bgPosY, -100, 100, 0),
    bgZoom: clampNum(s.bgZoom, 50, 300, 100),
    kenBurns: Boolean(s.kenBurns),
    visualizerStyle: cleanStr(s.visualizerStyle || 'classic', 64, 'classic') || 'classic',
    waveScale: clampNum(s.waveScale, 20, 300, 100),
    wavePosY16x9: clampNum(s.wavePosY16x9, 0, 100, 10),
    wavePosY9x16: clampNum(s.wavePosY9x16, 0, 100, 30),
    accentKey: cleanStr(s.accentKey || 'gold', 32, 'gold') || 'gold',
    customAccentHex: cleanStr(s.customAccentHex || '#f43f5e', 16, '#f43f5e'),
    dualColorTop: cleanStr(s.dualColorTop || '#ff0000', 16, '#ff0000'),
    dualColorBottom: cleanStr(s.dualColorBottom || '#0066ff', 16, '#0066ff'),
    songTitle: cleanStr(s.songTitle, 200),
    titleEyebrow: typeof s.titleEyebrow === 'string' ? cleanStr(s.titleEyebrow, 80) : 'Audio Oficial',
    titleFont: cleanStr(s.titleFont || 'Montserrat', 120, 'Montserrat') || 'Montserrat',
    titleSize: clampNum(s.titleSize, 40, 400, 100),
    titlePosX: clampNum(s.titlePosX, -100, 100, 0),
    titlePosY: clampNum(s.titlePosY, -100, 100, 0),
    titleVisualStyle: validTitleStyles.includes(s.titleVisualStyle) ? s.titleVisualStyle : 'classic',
    titleFillColor: cleanStr(s.titleFillColor || '#ffffff', 16, '#ffffff'),
    titleStrokeColor: cleanStr(s.titleStrokeColor || '#000000', 16, '#000000'),
    titleStrokeWidth: clampNum(s.titleStrokeWidth, 0, 30, 4),
    titleDelaySec: clampNum(s.titleDelaySec, 0, 30, 0),
    titleExitSec: clampNum(s.titleExitSec, 0, 86400, 0),
    titleIntroEffect: validTextEffects.includes(s.titleIntroEffect) ? s.titleIntroEffect : 'none',
    titleExitEffect: validTextEffects.includes(s.titleExitEffect) ? s.titleExitEffect : 'fade',
    titleCometEnabled: Boolean(s.titleCometEnabled),
    titleGlowEnabled: Boolean(s.titleGlowEnabled),
    titleGlowIntervalSec: clampNum(s.titleGlowIntervalSec, 2, 30, 6),
    noteText: cleanStr(s.noteText, 300),
    noteFont: cleanStr(s.noteFont || 'Montserrat', 120, 'Montserrat') || 'Montserrat',
    noteSize: clampNum(s.noteSize, 30, 400, 100),
    notePosX: clampNum(s.notePosX, -100, 100, 0),
    notePosY: clampNum(s.notePosY, -100, 100, 0),
    noteVisualStyle: validTitleStyles.includes(s.noteVisualStyle) ? s.noteVisualStyle : 'classic',
    noteFillColor: cleanStr(s.noteFillColor || '#ffffff', 16, '#ffffff'),
    noteStrokeColor: cleanStr(s.noteStrokeColor || '#000000', 16, '#000000'),
    noteStrokeWidth: clampNum(s.noteStrokeWidth, 0, 24, 2),
    noteBgEnabled: Boolean(s.noteBgEnabled),
    noteBgColor: cleanStr(s.noteBgColor || '#0f172a', 16, '#0f172a'),
    noteDelaySec: clampNum(s.noteDelaySec, 0, 86400, 0),
    noteExitSec: clampNum(s.noteExitSec, 0, 86400, 0),
    noteIntroEffect: validTextEffects.includes(s.noteIntroEffect) ? s.noteIntroEffect : 'none',
    noteExitEffect: validTextEffects.includes(s.noteExitEffect) ? s.noteExitEffect : 'fade',
    noteCometEnabled: Boolean(s.noteCometEnabled),
    noteGlowEnabled: Boolean(s.noteGlowEnabled),
    noteGlowIntervalSec: clampNum(s.noteGlowIntervalSec, 2, 30, 6),
    loopPreview: Boolean(s.loopPreview),
    channelName: cleanStr(s.channelName, 120),
    channelSubtitle: cleanStr(s.channelSubtitle, 120),
    channelFont: cleanStr(s.channelFont || 'Montserrat', 120, 'Montserrat') || 'Montserrat',
    channelSize: clampNum(s.channelSize, 40, 400, 100),
    badgePosX: clampNum(s.badgePosX, -100, 100, 0),
    badgePosY: clampNum(s.badgePosY, -100, 100, 0),
    introEffect: validIntro.includes(s.introEffect) ? s.introEffect : 'fade',
    introDuration: clampNum(s.introDuration, 0, 20, 2),
    outroEffect: validOutro.includes(s.outroEffect) ? s.outroEffect : 'fade',
    outroDuration: clampNum(s.outroDuration, 0, 20, 3),
    ctaEnabled: Boolean(s.ctaEnabled),
    likeSubAboveBadge: Boolean(s.likeSubAboveBadge),
    likeSubEvery5Min: s.likeSubEvery5Min !== false,
    ctaStyle: cleanStr(s.ctaStyle || 'classicCard', 64, 'classicCard') || 'classicCard',
    ctaLang: s.ctaLang === 'en' ? 'en' : 'es',
    attrTitle: cleanStr(s.attrTitle, 200),
    attrTitleCustom: Boolean(s.attrTitleCustom),
    attrArtist: cleanStr(s.attrArtist, 200),
    attrWriters: cleanStr(s.attrWriters, 200),
    attrAlbum: cleanStr(s.attrAlbum, 200),
    attrComment: cleanStr(s.attrComment, 500),
  };
}

function timestampToMs(ts) {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

function mapSnapshotToProjects(snap) {
  const rows = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data();
    rows.push({
      id: docSnap.id,
      projectId: data.projectId || docSnap.id,
      uid: data.uid,
      name: data.songTitle || data.settings?.songTitle || 'Proyecto sin título',
      songTitle: data.songTitle || '',
      badgeTitle: data.badgeTitle || '',
      badgeSubtitle: data.badgeSubtitle || '',
      audioUrl: data.audioUrl || '',
      audioFileName: data.audioFileName || '',
      backgroundUrl: data.backgroundUrl || '',
      bgImageName: data.bgImageName || '',
      logoUrl: data.logoUrl || '',
      logoImageName: data.logoImageName || '',
      thumbnailDataUrl: data.thumbnailBase64 || '',
      thumbnailBase64: data.thumbnailBase64 || '',
      settings: data.settings || {},
      createdAtMs: timestampToMs(data.createdAt),
      updatedAt: timestampToMs(data.updatedAt) || timestampToMs(data.createdAt) || Date.now(),
      source: 'cloud',
    });
  });

  rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return rows;
}

async function listProjects() {
  if (!currentUser) return [];
  try {
    const q = query(collection(db, COLLECTION_NAME), where('uid', '==', currentUser.uid));
    const snap = await getDocs(q);
    return mapSnapshotToProjects(snap);
  } catch (err) {
    console.error('[DBVideoCloud] Error listando proyectos:', {
      path: COLLECTION_NAME,
      uid: currentUser.uid,
      email: currentUser.email,
      err,
    });
    const wrapped = new Error(
      `[Paso 1 - listar ${COLLECTION_NAME}] ${err instanceof Error ? err.message : String(err)}`
    );
    wrapped.code = err && err.code ? err.code : undefined;
    throw wrapped;
  }
}

/**
 * Suscripción en tiempo real (onSnapshot) a los proyectos del usuario en Firestore.
 * Cualquier cambio guardado desde otra PC o navegador se refleja al instante.
 */
function subscribeToProjects(onData, onError) {
  if (!currentUser) {
    if (typeof onData === 'function') onData([]);
    return () => {};
  }
  const q = query(collection(db, COLLECTION_NAME), where('uid', '==', currentUser.uid));
  return onSnapshot(
    q,
    (snap) => {
      if (typeof onData === 'function') onData(mapSnapshotToProjects(snap));
    },
    (err) => {
      if (typeof onError === 'function') onError(err);
    }
  );
}

/**
 * Sube un Blob a la subcolección `video_projects/{projectId}/media_chunks` en fragmentos Base64.
 * Funciona 100% en el plan gratuito Spark de Firestore sin necesidad de Storage ni CORS.
 */
async function uploadBlobAsFirestoreChunks({
  uid,
  projectId,
  kind,
  blob,
  fileName,
  version,
  onChunkDone,
}) {
  const arrayBuf = await blob.arrayBuffer();
  const fullBytes = new Uint8Array(arrayBuf);
  if (fullBytes.length === 0) {
    throw new Error(`El archivo "${fileName || kind}" está vacío (0 bytes).`);
  }
  const mimeType = resolveMimeType(blob, kind, fileName);
  const totalChunks = Math.max(1, Math.ceil(fullBytes.length / RAW_CHUNK_BYTES));

  if (totalChunks > MAX_CHUNKS_PER_FILE) {
    throw new Error(
      `El archivo "${fileName || kind}" supera el límite máximo soportado (~90 MB). Comprímelo (ej. MP3 192-320 kbps) e inténtalo de nuevo.`
    );
  }

  const chunksCol = collection(db, COLLECTION_NAME, projectId, CHUNKS_SUBCOLLECTION);

  // Subir en lotes de 3 fragmentos en paralelo para rapidez sin saturar
  const concurrency = 3;
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < totalChunks) {
      const idx = nextIdx++;
      const start = idx * RAW_CHUNK_BYTES;
      const end = Math.min(fullBytes.length, start + RAW_CHUNK_BYTES);
      const b64 = uint8ToBase64(fullBytes.subarray(start, end));
      const chunkId = `${kind}_${String(idx).padStart(4, '0')}`;

      try {
        await setDoc(doc(chunksCol, chunkId), {
          uid,
          kind,
          index: idx,
          total: totalChunks,
          mimeType,
          version,
          data: b64,
          updatedAt: serverTimestamp(),
        });
      } catch (chunkErr) {
        console.error('[DBVideoCloud] Error escribiendo fragmento multimedia:', {
          path: `${COLLECTION_NAME}/${projectId}/${CHUNKS_SUBCOLLECTION}/${chunkId}`,
          uid,
          kind,
          index: idx,
          total: totalChunks,
          mimeType,
          dataLen: b64.length,
          err: chunkErr,
        });
        const wrapped = new Error(
          `[Paso 2 - ${COLLECTION_NAME}/${projectId}/${CHUNKS_SUBCOLLECTION}/${chunkId}] ${
            chunkErr instanceof Error ? chunkErr.message : String(chunkErr)
          }`
        );
        wrapped.code = chunkErr && chunkErr.code ? chunkErr.code : undefined;
        throw wrapped;
      }

      if (typeof onChunkDone === 'function') {
        onChunkDone(1);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, totalChunks) }, () => worker()));

  return {
    uri: buildFirestoreMediaUri(projectId, kind, totalChunks, mimeType, version),
    totalChunks,
  };
}

/**
 * Limpia fragmentos huérfanos antiguos de un tipo de archivo (ej. si el usuario subió
 * un audio más corto o eliminó el logotipo).
 */
async function cleanupStaleChunks(uid, projectId, kind, keepVersion) {
  try {
    const chunksCol = collection(db, COLLECTION_NAME, projectId, CHUNKS_SUBCOLLECTION);
    const q = query(chunksCol, where('uid', '==', uid));
    const snap = await getDocs(q);
    const toDelete = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d.kind === kind && (keepVersion === null || d.version !== keepVersion)) {
        toDelete.push(deleteDoc(docSnap.ref));
      }
    });
    if (toDelete.length > 0) {
      await Promise.all(toDelete);
    }
  } catch {
    // Limpieza best-effort
  }
}

async function saveProject({
  projectId,
  isUpdate = false,
  existingDoc = null,
  songTitle,
  badgeTitle,
  badgeSubtitle,
  thumbnailBase64 = '',
  settings,
  audioBlob = null,
  audioFileName = '',
  bgImageBlob = null,
  bgImageName = '',
  logoImageBlob = null,
  logoImageName = '',
  dirtyMedia = { audio: true, bgImage: true, logoImage: true },
  skipMediaUploads = false,
  onProgress,
}) {
  if (!currentUser) {
    throw new Error('Debes iniciar sesión con Google para guardar en Firebase.');
  }

  const uid = currentUser.uid;
  const versionNow = Date.now();
  const emitProgress = (pct, msg) => {
    if (typeof onProgress === 'function') {
      onProgress(Math.max(0, Math.min(100, Math.round(pct))), msg);
    }
  };

  let audioUrl = existingDoc?.audioUrl || '';
  let backgroundUrl = existingDoc?.backgroundUrl || '';
  let logoUrl = existingDoc?.logoUrl || '';

  const uploads = [];
  const staleCleanups = [];

  // 1) Decidir qué archivos multimedia necesitan subirse (reutiliza existentes si no cambiaron)
  if (skipMediaUploads) {
    // Proyecto pesado (> 30 MB): guardar solo metadatos ligeros en Firestore y respaldo completo local en PC
    if (isUpdate && existingDoc?.audioUrl) staleCleanups.push({ kind: 'audio', keepVersion: null });
    if (isUpdate && existingDoc?.backgroundUrl)
      staleCleanups.push({ kind: 'background', keepVersion: null });
    if (isUpdate && existingDoc?.logoUrl) staleCleanups.push({ kind: 'logo', keepVersion: null });
    audioUrl = '';
    backgroundUrl = '';
    logoUrl = '';
  } else {
    if (audioBlob) {
      const needAudioUpload = !isUpdate || dirtyMedia.audio || !audioUrl;
      if (needAudioUpload) {
        uploads.push({
          key: 'audio',
          label: 'audio',
          blob: audioBlob,
          fileName: audioFileName,
          chunksEst: Math.max(1, Math.ceil((audioBlob.size || 1) / RAW_CHUNK_BYTES)),
        });
      }
    } else {
      if (isUpdate && existingDoc?.audioUrl) staleCleanups.push({ kind: 'audio', keepVersion: null });
      audioUrl = '';
    }

    if (bgImageBlob) {
      const needBgUpload = !isUpdate || dirtyMedia.bgImage || !backgroundUrl;
      if (needBgUpload) {
        uploads.push({
          key: 'background',
          label: 'imagen',
          blob: bgImageBlob,
          fileName: bgImageName,
          chunksEst: Math.max(1, Math.ceil((bgImageBlob.size || 1) / RAW_CHUNK_BYTES)),
        });
      }
    } else {
      if (isUpdate && existingDoc?.backgroundUrl)
        staleCleanups.push({ kind: 'background', keepVersion: null });
      backgroundUrl = '';
    }

    if (logoImageBlob) {
      const needLogoUpload = !isUpdate || dirtyMedia.logoImage || !logoUrl;
      if (needLogoUpload) {
        uploads.push({
          key: 'logo',
          label: 'logotipo',
          blob: logoImageBlob,
          fileName: logoImageName,
          chunksEst: Math.max(1, Math.ceil((logoImageBlob.size || 1) / RAW_CHUNK_BYTES)),
        });
      }
    } else {
      if (isUpdate && existingDoc?.logoUrl) staleCleanups.push({ kind: 'logo', keepVersion: null });
      logoUrl = '';
    }
  }

  // 2) Subir archivos modificados a Firestore (media_chunks) con progreso real
  if (uploads.length > 0) {
    const totalPlannedChunks = uploads.reduce((sum, u) => sum + u.chunksEst, 0);
    let doneChunks = 0;
    const labelList = uploads.map((u) => u.label);
    const labelText =
      labelList.length === 1
        ? labelList[0]
        : `${labelList.slice(0, -1).join(', ')} y ${labelList[labelList.length - 1]}`;

    emitProgress(4, `Subiendo ${labelText} a Firebase... 4%`);

    for (const item of uploads) {
      const res = await uploadBlobAsFirestoreChunks({
        uid,
        projectId,
        kind: item.key,
        blob: item.blob,
        fileName: item.fileName,
        version: versionNow,
        onChunkDone: (count) => {
          doneChunks += count;
          const pct = Math.min(
            90,
            Math.max(6, Math.round((doneChunks / Math.max(1, totalPlannedChunks)) * 84) + 5)
          );
          emitProgress(pct, `Subiendo ${labelText} a Firebase... ${pct}%`);
        },
      });

      if (item.key === 'audio') audioUrl = res.uri;
      if (item.key === 'background') backgroundUrl = res.uri;
      if (item.key === 'logo') logoUrl = res.uri;

      if (isUpdate) {
        staleCleanups.push({ kind: item.key, keepVersion: versionNow });
      }
    }
  } else if (skipMediaUploads) {
    emitProgress(55, 'Proyecto > 30 MB — guardando metadatos ligeros en Firebase...');
  } else {
    emitProgress(55, 'Sin cambios en multimedia — actualizando configuración en Firebase...');
  }

  // 3) Guardar metadatos y parámetros en Firestore (`video_projects/{projectId}`)
  emitProgress(93, 'Guardando proyecto en Firestore...');

  const safeThumb =
    typeof thumbnailBase64 === 'string' &&
    (thumbnailBase64.startsWith('data:image/jpeg;base64,') ||
      thumbnailBase64.startsWith('data:image/png;base64,') ||
      thumbnailBase64.startsWith('data:image/webp;base64,')) &&
    thumbnailBase64.length <= 118000
      ? thumbnailBase64
      : '';

  const baseFields = {
    songTitle: cleanStr((songTitle || '').trim() || 'Proyecto sin título', 200),
    badgeTitle: cleanStr(badgeTitle, 120),
    badgeSubtitle: cleanStr(badgeSubtitle, 120),
    audioUrl: cleanStr(audioUrl, 2000),
    audioFileName: cleanStr(audioFileName, 260),
    backgroundUrl: cleanStr(backgroundUrl, 2000),
    bgImageName: cleanStr(bgImageName, 260),
    logoUrl: cleanStr(logoUrl, 2000),
    logoImageName: cleanStr(logoImageName, 260),
    thumbnailBase64: safeThumb,
    settings: sanitizeSettingsForFirestore(settings || {}),
    updatedAt: serverTimestamp(),
  };

  const docRef = doc(db, COLLECTION_NAME, projectId);
  try {
    if (isUpdate) {
      await updateDoc(docRef, baseFields);
    } else {
      await setDoc(docRef, {
        projectId: cleanStr(projectId, 128),
        uid,
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (docErr) {
    console.error('[DBVideoCloud] Error escribiendo documento de proyecto:', {
      path: `${COLLECTION_NAME}/${projectId}`,
      isUpdate,
      uid,
      email: currentUser?.email,
      keys: Object.keys(baseFields),
      settingsKeys: Object.keys(baseFields.settings || {}),
      audioUrl: baseFields.audioUrl,
      backgroundUrl: baseFields.backgroundUrl,
      logoUrl: baseFields.logoUrl,
      thumbLen: baseFields.thumbnailBase64.length,
      err: docErr,
    });
    const wrapped = new Error(
      `[Paso 3 - ${COLLECTION_NAME}/${projectId} (${isUpdate ? 'update' : 'create'})] ${
        docErr instanceof Error ? docErr.message : String(docErr)
      }`
    );
    wrapped.code = docErr && docErr.code ? docErr.code : undefined;
    throw wrapped;
  }

  // Limpiar fragmentos antiguos en segundo plano
  if (staleCleanups.length > 0) {
    Promise.all(
      staleCleanups.map((c) => cleanupStaleChunks(uid, projectId, c.kind, c.keepVersion))
    ).catch(() => {});
  }

  emitProgress(100, '¡Proyecto guardado y sincronizado en Firebase!');
  return {
    projectId,
    audioUrl,
    backgroundUrl,
    logoUrl,
    uploadedCount: uploads.length,
  };
}

async function deleteProject(projectDoc) {
  if (!currentUser) {
    throw new Error('Debes iniciar sesión con Google para eliminar proyectos de Firebase.');
  }
  const projectId = projectDoc?.projectId || projectDoc?.id;
  if (!projectId) return;

  // Eliminar primero todos los fragmentos multimedia de la subcolección
  try {
    const chunksCol = collection(db, COLLECTION_NAME, projectId, CHUNKS_SUBCOLLECTION);
    const q = query(chunksCol, where('uid', '==', currentUser.uid));
    const snap = await getDocs(q);
    const deletes = [];
    snap.forEach((docSnap) => deletes.push(deleteDoc(docSnap.ref)));
    if (deletes.length > 0) {
      await Promise.all(deletes);
    }
  } catch {
    // Continuar con el borrado del documento principal
  }

  await deleteDoc(doc(db, COLLECTION_NAME, projectId));
}

/**
 * Descarga audio o imagen desde Firestore (`firestore://...`) o URL HTTPS como Blob local
 * para que el Canvas y Web Audio API trabajen siempre sin bloqueos CORS.
 */
async function downloadMediaAsBlob(url) {
  if (!url || typeof url !== 'string') return null;

  // 1) Multimedia guardada en Firestore (`firestore://audio?...`)
  const parsed = parseFirestoreMediaUri(url);
  if (parsed && parsed.projectId) {
    if (!currentUser) {
      throw new Error('Inicia sesión con Google para descargar los archivos del proyecto.');
    }
    const chunksCol = collection(db, COLLECTION_NAME, parsed.projectId, CHUNKS_SUBCOLLECTION);
    const q = query(chunksCol, where('uid', '==', currentUser.uid));
    const snap = await getDocs(q);

    const matched = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d.kind === parsed.kind && (!parsed.version || d.version === parsed.version)) {
        matched.push(d);
      }
    });

    if (matched.length === 0) {
      throw new Error(`No se encontraron los datos de "${parsed.kind}" en Firebase.`);
    }

    matched.sort((a, b) => (a.index || 0) - (b.index || 0));
    const byteParts = matched.map((c) => base64ToUint8(c.data));
    const mimeType = matched[0].mimeType || parsed.mimeType || 'application/octet-stream';
    return new Blob(byteParts, { type: mimeType });
  }

  // 2) Compatibilidad con URLs HTTPS (por si existiera algún proyecto previo en Storage)
  if (url.startsWith('https://')) {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.blob();
  }

  return null;
}

function sanitizeSongListItems(items) {
  if (!Array.isArray(items)) return [];
  const out = [];
  for (let i = 0; i < items.length && out.length < MAX_SONG_LIST_ITEMS; i += 1) {
    const raw = items[i];
    if (!raw || typeof raw !== 'object') continue;
    const title = cleanStr(raw.title, 160).trim();
    if (!title) continue;
    out.push({
      id: cleanStr(raw.id, 64) || `song_${Date.now()}_${i}`,
      title,
      note: cleanStr(raw.note, 300).trim(),
      done: Boolean(raw.done),
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now(),
    });
  }
  return out;
}

function getSongListDocRef(uid) {
  return doc(db, 'users', uid, 'song_list', SONG_LIST_DOC_ID);
}

async function loadSongList() {
  if (!currentUser) return null;
  const snap = await getDoc(getSongListDocRef(currentUser.uid));
  if (!snap.exists()) return null;
  const data = snap.data() || {};
  return sanitizeSongListItems(data.items);
}

function subscribeToSongList(onData, onError) {
  if (!currentUser) return () => {};
  return onSnapshot(
    getSongListDocRef(currentUser.uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() || {};
      onData(sanitizeSongListItems(data.items));
    },
    (err) => {
      if (typeof onError === 'function') onError(err);
    }
  );
}

async function saveSongList(items) {
  if (!currentUser) {
    throw new Error('Debes iniciar sesión con Google para sincronizar la lista de canciones.');
  }
  const uid = currentUser.uid;
  const cleanItems = sanitizeSongListItems(items);
  await setDoc(getSongListDocRef(uid), {
    uid,
    items: cleanItems,
    updatedAt: serverTimestamp(),
  });
  return cleanItems;
}

window.DBVideoCloud = {
  firebaseConfig: DEFAULT_FIREBASE_CONFIG,
  app,
  auth,
  db,
  ALLOWED_EMAILS,
  isAllowedEmail,
  onAuthChange,
  getAuthState,
  signInWithGoogle,
  signOutUser,
  listProjects,
  subscribeToProjects,
  saveProject,
  deleteProject,
  downloadMediaAsBlob,
  loadSongList,
  subscribeToSongList,
  saveSongList,
};

window.dispatchEvent(new CustomEvent('db-video-cloud-ready'));
