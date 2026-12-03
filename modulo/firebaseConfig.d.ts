export declare const DEFAULT_FIREBASE_CONFIG: {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
};

export declare const ALLOWED_EMAILS: string[];
export declare function isAllowedEmail(email: string | null | undefined): boolean;
