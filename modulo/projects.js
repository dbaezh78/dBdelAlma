(function (global) {
  'use strict';

  const DB_NAME = 'dBdelAlmaVideoStudioDB';
  const DB_VERSION = 2;
  const STORE_NAME = 'projects';
  const SONG_LIST_STORE = 'song_list';
  const SONG_LIST_RECORD_ID = 'default';

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in global)) {
        reject(new Error('IndexedDB no está disponible en este navegador.'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(SONG_LIST_STORE)) {
          db.createObjectStore(SONG_LIST_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('No se pudo abrir IndexedDB.'));
    });
  }

  async function saveProject(projectRecord) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(projectRecord);
      req.onsuccess = () => resolve(projectRecord.id);
      req.onerror = () => reject(req.error || new Error('Error guardando el proyecto.'));
      tx.oncomplete = () => db.close();
    });
  }

  async function listProjects() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error || new Error('Error leyendo proyectos guardados.'));
      tx.oncomplete = () => db.close();
    });
  }

  async function getProject(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('Error cargando el proyecto.'));
      tx.oncomplete = () => db.close();
    });
  }

  async function deleteProject(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Error eliminando el proyecto.'));
      tx.oncomplete = () => db.close();
    });
  }

  // Conversión Blob <-> DataURL para exportar/importar archivos .json portables
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      if (!blob) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('No se pudo codificar el archivo.'));
      reader.readAsDataURL(blob);
    });
  }

  async function dataUrlToBlob(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;

    const header = dataUrl.slice(0, commaIdx);
    const payload = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:([^;]+)(;base64)?/i);
    const mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const isBase64 = Boolean(mimeMatch && mimeMatch[2]);

    if (isBase64) {
      const binary = global.atob(payload);
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mimeType });
    }

    return new Blob([decodeURIComponent(payload)], { type: mimeType });
  }

  async function saveSongListCache(items) {
    const cleanItems = Array.isArray(items) ? items : [];
    const payload = { id: SONG_LIST_RECORD_ID, items: cleanItems, updatedAt: Date.now() };
    try {
      localStorage.setItem('dbdelalma_video_song_list_v1', JSON.stringify(payload));
    } catch {
      // Ignorar cuota de localStorage
    }
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(SONG_LIST_STORE, 'readwrite');
        const store = tx.objectStore(SONG_LIST_STORE);
        const req = store.put(payload);
        req.onsuccess = () => resolve(cleanItems);
        req.onerror = () => reject(req.error || new Error('Error guardando lista de canciones.'));
        tx.oncomplete = () => db.close();
      });
    } catch {
      return cleanItems;
    }
  }

  async function loadSongListCache() {
    try {
      const db = await openDB();
      const fromIdb = await new Promise((resolve, reject) => {
        const tx = db.transaction(SONG_LIST_STORE, 'readonly');
        const store = tx.objectStore(SONG_LIST_STORE);
        const req = store.get(SONG_LIST_RECORD_ID);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error || new Error('Error leyendo lista de canciones.'));
        tx.oncomplete = () => db.close();
      });
      if (fromIdb && Array.isArray(fromIdb.items)) {
        return fromIdb.items;
      }
    } catch {
      // Fallback a localStorage
    }
    try {
      const raw = localStorage.getItem('dbdelalma_video_song_list_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items)) {
          return parsed.items;
        }
      }
    } catch {
      // Ignorar JSON inválido
    }
    return [];
  }

  global.DBVideoProjects = {
    saveProject,
    listProjects,
    getProject,
    deleteProject,
    saveSongListCache,
    loadSongListCache,
    blobToDataUrl,
    dataUrlToBlob,
  };
})(window);
