import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  DEFAULT_FIREBASE_CONFIG,
  ALLOWED_EMAILS as SHARED_ALLOWED_EMAILS,
} from '../modulo/firebaseConfig.js';

// Configuración de Firebase para el proyecto dB-Mcloud (David Báez Manager Cloud)
// Compartida con el módulo de video (modulo/firebaseConfig.js)
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || DEFAULT_FIREBASE_CONFIG.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || DEFAULT_FIREBASE_CONFIG.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_CONFIG.projectId,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || DEFAULT_FIREBASE_CONFIG.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    DEFAULT_FIREBASE_CONFIG.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || DEFAULT_FIREBASE_CONFIG.appId,
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || DEFAULT_FIREBASE_CONFIG.measurementId,
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Inicializar Analytics de forma segura solo si el navegador lo soporta
isSupported()
  .then((supported) => {
    if (supported) {
      getAnalytics(app);
    }
  })
  .catch(() => {
    // Analytics es opcional y no bloquea la aplicación
  });

/**
 * Cuentas de Gmail autorizadas para entrar a dBdelAlma.
 * NOTA: Esta lista también se valida de forma estricta en firestore.rules y storage.rules.
 */
export const ALLOWED_EMAILS = SHARED_ALLOWED_EMAILS as readonly string[];

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ALLOWED_EMAILS.includes(email.toLowerCase().trim());
}

/**
 * Ruta raíz en Firestore dentro de dB-Mcloud para mantener todas las tablas
 * de esta aplicación agrupadas dentro de dBdelAlma.
 */
export const FIRESTORE_ROOT_COLLECTION = 'dBdelAlma';
export const FIRESTORE_WORKSPACE_DOC = 'workspace';
