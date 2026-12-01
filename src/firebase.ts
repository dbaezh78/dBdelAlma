import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics, isSupported } from 'firebase/analytics';

// Configuración de Firebase para el proyecto dB-Mcloud (David Báez Manager Cloud)
// Todas las tablas/colecciones de esta app viven estrictamente bajo: dBdelAlma/workspace/*
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAIcBTvZ4v9m-R0ClreFFn5-CQi8UMVEiA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'db-mcloud.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'db-mcloud',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'db-mcloud.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '150893960453',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:150893960453:web:6b6165d07339939059ab6c',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-XXVVCW97NX',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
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
 * NOTA: Esta lista también se valida de forma estricta en firestore.rules (servidor).
 */
export const ALLOWED_EMAILS = [
  'dbaezh78@gmail.com',
  'jdbaezh@gmail.com',
  'djbaez.bd@gmail.com',
] as const;

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return (ALLOWED_EMAILS as readonly string[]).includes(email.toLowerCase().trim());
}

/**
 * Ruta raíz en Firestore dentro de dB-Mcloud para mantener todas las tablas
 * de esta aplicación agrupadas dentro de dBdelAlma.
 */
export const FIRESTORE_ROOT_COLLECTION = 'dBdelAlma';
export const FIRESTORE_WORKSPACE_DOC = 'workspace';
