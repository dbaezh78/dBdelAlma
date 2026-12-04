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
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  getBlob,
  deleteObject,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js';
import {
  DEFAULT_FIREBASE_CONFIG,
  ALLOWED_EMAILS,
  isAllowedEmail,
} from './firebaseConfig.js';

const COLLECTION_NAME = 'video_projects';

// Reutiliza la misma configuración de Firebase (db-mcloud) que la aplicación principal
const app = getApps().length > 0 ? getApps()[0] : initializeApp(DEFAULT_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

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

function extractSafeExtension(fileName, blobType, fallbackExt) {
  if (fileName && typeof fileName === 'string') {
    const m = fileName.trim().match(/\.([a-zA-Z0-9]{1,8})$/);
    if (m && m[1]) {
      return m[1].toLowerCase();
    }
  }
  const mime = (blobType || '').toLowerCase();
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
  if (mime.includes('wav')) return 'wav';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a';
  if (mime.includes('flac')) return 'flac';
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('gif')) return 'gif';
  return fallbackExt;
}

function resolveContentType(blob, kind, ext) {
  if (blob && blob.type && blob.type.trim()) return blob.type;
  if (kind === 'audio') {
    if (ext === 'wav') return 'audio/wav';
    if (ext === 'ogg') return 'audio/ogg';
    if (ext === 'm4a') return 'audio/mp4';
    if (ext === 'flac') return 'audio/flac';
    return 'audio/mpeg';
  }
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

function uploadSingleFile(path, blob, contentType, onBytes) {
  return new Promise((resolve, reject) => {
    const fileRef = storageRef(storage, path);
    const task = uploadBytesResumable(fileRef, blob, {
      contentType,
      cacheControl: 'public, max-age=31536000',
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (typeof onBytes === 'function') {
          onBytes(snapshot.bytesTransferred, snapshot.totalBytes || blob.size || 1);
        }
      },
      (err) => reject(err),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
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
    songTitle: cleanStr(s.songTitle, 200),
    titleFont: cleanStr(s.titleFont || 'Montserrat', 120, 'Montserrat') || 'Montserrat',
    titleSize: clampNum(s.titleSize, 40, 250, 100),
    channelName: cleanStr(s.channelName, 120),
    channelSubtitle: cleanStr(s.channelSubtitle, 120),
    channelFont: cleanStr(s.channelFont || 'Montserrat', 120, 'Montserrat') || 'Montserrat',
    channelSize: clampNum(s.channelSize, 40, 250, 100),
    introEffect: validIntro.includes(s.introEffect) ? s.introEffect : 'fade',
    introDuration: clampNum(s.introDuration, 0, 15, 2),
    outroEffect: validOutro.includes(s.outroEffect) ? s.outroEffect : 'fade',
    outroDuration: clampNum(s.outroDuration, 0, 15, 3),
    ctaEnabled: Boolean(s.ctaEnabled),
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
  const q = query(collection(db, COLLECTION_NAME), where('uid', '==', currentUser.uid));
  const snap = await getDocs(q);
  return mapSnapshotToProjects(snap);
}

/**
 * Suscripción en tiempo real (onSnapshot) a los proyectos del usuario en Firestore.
 * Cualquier cambio guardado en otro navegador o computadora se refleja al instante.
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
  onProgress,
}) {
  if (!currentUser) {
    throw new Error('Debes iniciar sesión con Google para guardar en la nube.');
  }

  const uid = currentUser.uid;
  const emitProgress = (pct, msg) => {
    if (typeof onProgress === 'function') {
      onProgress(Math.max(0, Math.min(100, Math.round(pct))), msg);
    }
  };

  let audioUrl = existingDoc?.audioUrl || '';
  let backgroundUrl = existingDoc?.backgroundUrl || '';
  let logoUrl = existingDoc?.logoUrl || '';

  const uploads = [];

  // 1) Decidir qué archivos multimedia necesitan subirse (reutiliza URLs si no cambiaron)
  if (audioBlob) {
    const needAudioUpload = !isUpdate || dirtyMedia.audio || !audioUrl;
    if (needAudioUpload) {
      const ext = extractSafeExtension(audioFileName, audioBlob.type, 'mp3');
      uploads.push({
        key: 'audio',
        label: 'audio',
        path: `video_projects/${uid}/${projectId}/audio.${ext}`,
        blob: audioBlob,
        contentType: resolveContentType(audioBlob, 'audio', ext),
      });
    }
  } else {
    audioUrl = '';
  }

  if (bgImageBlob) {
    const needBgUpload = !isUpdate || dirtyMedia.bgImage || !backgroundUrl;
    if (needBgUpload) {
      const ext = extractSafeExtension(bgImageName, bgImageBlob.type, 'jpg');
      uploads.push({
        key: 'background',
        label: 'imagen',
        path: `video_projects/${uid}/${projectId}/background.${ext}`,
        blob: bgImageBlob,
        contentType: resolveContentType(bgImageBlob, 'image', ext),
      });
    }
  } else {
    backgroundUrl = '';
  }

  if (logoImageBlob) {
    const needLogoUpload = !isUpdate || dirtyMedia.logoImage || !logoUrl;
    if (needLogoUpload) {
      const ext = extractSafeExtension(logoImageName, logoImageBlob.type, 'png');
      uploads.push({
        key: 'logo',
        label: 'logotipo',
        path: `video_projects/${uid}/${projectId}/logo.${ext}`,
        blob: logoImageBlob,
        contentType: resolveContentType(logoImageBlob, 'image', ext),
      });
    }
  } else {
    logoUrl = '';
  }

  // 2) Subir archivos modificados a Firebase Storage con progreso combinado real
  if (uploads.length > 0) {
    const totalBytes = uploads.reduce((sum, u) => sum + (u.blob.size || 1), 0);
    const transferredByKey = new Map();
    const labelList = uploads.map((u) => u.label);
    const labelText =
      labelList.length === 1
        ? labelList[0]
        : `${labelList.slice(0, -1).join(', ')} y ${labelList[labelList.length - 1]}`;

    emitProgress(4, `Subiendo ${labelText} a la nube... 4%`);

    for (const item of uploads) {
      const url = await uploadSingleFile(item.path, item.blob, item.contentType, (sent, total) => {
        transferredByKey.set(item.key, Math.min(sent, total));
        let sumSent = 0;
        transferredByKey.forEach((v) => {
          sumSent += v;
        });
        const pct = Math.min(90, Math.max(5, Math.round((sumSent / Math.max(1, totalBytes)) * 86) + 4));
        emitProgress(pct, `Subiendo ${labelText} a la nube... ${pct}%`);
      });

      if (item.key === 'audio') audioUrl = url;
      if (item.key === 'background') backgroundUrl = url;
      if (item.key === 'logo') logoUrl = url;
    }
  } else {
    emitProgress(55, 'Sin cambios en multimedia — actualizando configuración en la nube...');
  }

  // 3) Guardar documento en Firestore (`video_projects/{projectId}`)
  emitProgress(93, 'Guardando metadatos del proyecto en Firestore...');

  const safeThumb =
    typeof thumbnailBase64 === 'string' &&
    thumbnailBase64.startsWith('data:image/') &&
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

  // Limpiar logo antiguo si el usuario lo quitó en esta actualización
  if (isUpdate && existingDoc?.logoUrl && !logoUrl) {
    deleteObject(storageRef(storage, existingDoc.logoUrl)).catch(() => {});
  }

  emitProgress(100, '¡Proyecto sincronizado en la nube!');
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
    throw new Error('Debes iniciar sesión con Google para eliminar proyectos de la nube.');
  }
  const projectId = projectDoc?.projectId || projectDoc?.id;
  if (!projectId) return;

  await deleteDoc(doc(db, COLLECTION_NAME, projectId));

  // Eliminar archivos asociados en Firebase Storage (best-effort)
  const urls = [projectDoc.audioUrl, projectDoc.backgroundUrl, projectDoc.logoUrl].filter(
    (u) => typeof u === 'string' && u.startsWith('https://')
  );
  await Promise.all(
    urls.map((url) =>
      deleteObject(storageRef(storage, url)).catch(() => {
        // Ignorar si el objeto ya no existe
      })
    )
  );
}

/**
 * Descarga audio o imagen desde Firebase Storage como Blob local para que el Canvas
 * y Web Audio API trabajen sin bloqueo CORS ("Tainted canvases may not be exported").
 */
async function downloadMediaAsBlob(url) {
  if (!url || typeof url !== 'string') return null;

  // 1) Intentar vía SDK oficial de Firebase Storage (usa autenticación y CORS)
  try {
    const refObj = storageRef(storage, url);
    return await getBlob(refObj);
  } catch (sdkErr) {
    // 2) Respaldo vía fetch CORS directo sobre la URL de descarga firmada
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.blob();
    } catch (fetchErr) {
      const msg = String(fetchErr?.message || sdkErr?.message || '');
      if (msg.toLowerCase().includes('cors') || msg.toLowerCase().includes('failed to fetch')) {
        throw new Error(
          'Firebase Storage bloqueó la descarga por CORS. Aplica el archivo storage.cors.json al bucket db-mcloud.firebasestorage.app para habilitar la carga en Canvas.'
        );
      }
      throw fetchErr;
    }
  }
}

window.DBVideoCloud = {
  firebaseConfig: DEFAULT_FIREBASE_CONFIG,
  app,
  auth,
  db,
  storage,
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
};

window.dispatchEvent(new CustomEvent('db-video-cloud-ready'));
