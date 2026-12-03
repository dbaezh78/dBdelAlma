/// <reference types="vite/client" />

declare module '../modulo/firebaseConfig.js' {
  export const DEFAULT_FIREBASE_CONFIG: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId: string;
  };
  export const ALLOWED_EMAILS: string[];
  export function isAllowedEmail(email: string | null | undefined): boolean;
}
