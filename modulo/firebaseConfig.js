// Configuración compartida de Firebase para el proyecto dB-Mcloud
// Reutilizada por la aplicación principal (src/firebase.ts) y por el módulo aislado (modulo/cloud.js)
// para compartir exactamente la misma instancia, sesión de Google, Firestore y Firebase Storage.

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAIcBTvZ4v9m-R0ClreFFn5-CQi8UMVEiA',
  authDomain: 'db-mcloud.firebaseapp.com',
  projectId: 'db-mcloud',
  storageBucket: 'db-mcloud.firebasestorage.app',
  messagingSenderId: '150893960453',
  appId: '1:150893960453:web:6b6165d07339939059ab6c',
  measurementId: 'G-XXVVCW97NX',
};

export const ALLOWED_EMAILS = [
  'dbaezh78@gmail.com',
  'jdbaezh@gmail.com',
  'djbaez.bd@gmail.com',
];

export function isAllowedEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return ALLOWED_EMAILS.includes(email.toLowerCase().trim());
}
