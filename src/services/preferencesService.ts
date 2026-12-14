import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  FIRESTORE_ROOT_COLLECTION,
  FIRESTORE_WORKSPACE_DOC,
} from '../firebase';
import type { AppThemeId, LyricFontId, UserPreferences } from '../types';

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  lyricFont: 'mvboli',
  lyricFontSize: 17,
  customLyricFontFamily: '',
};

/** Fuentes populares de Windows y Web precargadas por defecto en el selector rápido */
export const BASE_EDITOR_FONTS: string[] = [
  'MV Boli',
  'Segoe UI',
  'Segoe Print',
  'Georgia',
  'Calibri',
  'Consolas',
  'Arial',
  'Verdana',
  'Courier New',
  'Inter',
  'Playfair Display',
  'JetBrains Mono',
  'Caveat',
];

const PC_FONTS_CACHE_KEY = 'dbdelalma_pc_fonts_cache_v1';

export function cleanFontFamilyName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/["'`;{}<>\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

export function buildCustomFontStack(fontName: string): string {
  const clean = cleanFontFamilyName(fontName);
  if (!clean) return getLyricFontMeta('mvboli').fontFamily;
  const lower = clean.toLowerCase();
  if (lower === 'mv boli') return getLyricFontMeta('mvboli').fontFamily;
  if (lower === 'inter') return getLyricFontMeta('inter').fontFamily;
  if (lower === 'georgia') return getLyricFontMeta('georgia').fontFamily;
  if (lower === 'playfair display') return getLyricFontMeta('playfair').fontFamily;
  if (lower === 'jetbrains mono') return getLyricFontMeta('jetbrains').fontFamily;
  if (lower === 'caveat') return getLyricFontMeta('caveat').fontFamily;
  return `"${clean}", cursive, sans-serif`;
}

export function loadCachedPcFonts(): string[] {
  try {
    const raw = window.localStorage.getItem(PC_FONTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      const name = cleanFontFamilyName(item);
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  } catch {
    return [];
  }
}

export function saveCachedPcFonts(fonts: string[]): void {
  try {
    const seen = new Set<string>();
    const clean: string[] = [];
    for (const item of fonts) {
      const name = cleanFontFamilyName(item);
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      clean.push(name);
    }
    clean.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
    window.localStorage.setItem(PC_FONTS_CACHE_KEY, JSON.stringify(clean));
  } catch {
    // Ignorar límite de almacenamiento
  }
}

export function getActiveLyricFontDisplayName(prefs: UserPreferences): string {
  const custom = cleanFontFamilyName(prefs.customLyricFontFamily);
  if (custom) return custom;
  return getLyricFontMeta(prefs.lyricFont).label.split(' (')[0];
}

export interface ThemeOption {
  id: AppThemeId;
  label: string;
  subtitle: string;
  previewBg: string;
  previewCard: string;
  previewBorder: string;
  previewText: string;
  previewAccent: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'light',
    label: 'Claro Cálido',
    subtitle: 'Por defecto — Crema luminoso con acentos dorados',
    previewBg: '#f5f5f4',
    previewCard: '#ffffff',
    previewBorder: '#e7e5e4',
    previewText: '#1c1917',
    previewAccent: '#d97706',
  },
  {
    id: 'dark',
    label: 'Modo Oscuro Estudio',
    subtitle: 'Carbón pizarra para largas sesiones nocturnas',
    previewBg: '#0f1115',
    previewCard: '#181b20',
    previewBorder: '#2a2f3a',
    previewText: '#f3f4f6',
    previewAccent: '#f59e0b',
  },
  {
    id: 'midnight',
    label: 'Medianoche / Azul Profundo',
    subtitle: 'Azul océano elegante con brillos celestes y oro',
    previewBg: '#070d19',
    previewCard: '#0f172a',
    previewBorder: '#24344d',
    previewText: '#f1f5f9',
    previewAccent: '#38bdf8',
  },
  {
    id: 'sepia',
    label: 'Sepia / Papel Acústico',
    subtitle: 'Tonos pergamino cálidos suaves para la vista',
    previewBg: '#f4ede1',
    previewCard: '#fbf7ef',
    previewBorder: '#dfd2bc',
    previewText: '#2c221a',
    previewAccent: '#b45309',
  },
];

export interface LyricFontOption {
  id: LyricFontId;
  label: string;
  description: string;
  fontFamily: string;
}

export const LYRIC_FONT_OPTIONS: LyricFontOption[] = [
  {
    id: 'mvboli',
    label: 'MV Boli (Por defecto)',
    description: 'Manuscrita cálida original de dBdelAlma',
    fontFamily: "'MV Boli', 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive",
  },
  {
    id: 'inter',
    label: 'Inter / Sans moderna',
    description: 'Limpia, nítida y ultramoderna para lectura rápida',
    fontFamily: "'Inter', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  {
    id: 'georgia',
    label: 'Georgia / Serif clásica',
    description: 'Elegancia literaria clásica tipo libro de poesía',
    fontFamily: "Georgia, 'Times New Roman', serif",
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    description: 'Editorial romántica con gran carácter artístico',
    fontFamily: "'Playfair Display', Georgia, serif",
  },
  {
    id: 'jetbrains',
    label: 'JetBrains Mono',
    description: 'Monoespaciada precisa para medir métricas y rimas',
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
  },
  {
    id: 'caveat',
    label: 'Caveat / Manuscrita',
    description: 'Trazo fluido a mano tipo libreta de compositor',
    fontFamily: "'Caveat', 'MV Boli', cursive",
  },
];

const VALID_THEMES = new Set<AppThemeId>(['light', 'dark', 'midnight', 'sepia']);
const VALID_FONTS = new Set<LyricFontId>([
  'mvboli',
  'inter',
  'georgia',
  'playfair',
  'jetbrains',
  'caveat',
]);

export function sanitizePreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFERENCES };
  const obj = raw as Record<string, unknown>;
  const theme = VALID_THEMES.has(obj.theme as AppThemeId)
    ? (obj.theme as AppThemeId)
    : DEFAULT_PREFERENCES.theme;
  const lyricFont = VALID_FONTS.has(obj.lyricFont as LyricFontId)
    ? (obj.lyricFont as LyricFontId)
    : DEFAULT_PREFERENCES.lyricFont;
  const rawSize = Number(obj.lyricFontSize);
  const lyricFontSize = Number.isFinite(rawSize)
    ? Math.max(12, Math.min(36, Math.round(rawSize)))
    : DEFAULT_PREFERENCES.lyricFontSize;
  const customLyricFontFamily = cleanFontFamilyName(obj.customLyricFontFamily);

  return { theme, lyricFont, lyricFontSize, customLyricFontFamily };
}

export function getLyricFontMeta(fontId: LyricFontId): LyricFontOption {
  return LYRIC_FONT_OPTIONS.find((f) => f.id === fontId) ?? LYRIC_FONT_OPTIONS[0];
}

function getStorageKey(email?: string | null): string {
  const clean = (email || '').trim().toLowerCase();
  return clean ? `dbdelalma_prefs_v1_${clean}` : 'dbdelalma_prefs_v1_last';
}

export function loadLocalPreferences(email?: string | null): UserPreferences {
  try {
    const specific = email ? window.localStorage.getItem(getStorageKey(email)) : null;
    const fallback = window.localStorage.getItem('dbdelalma_prefs_v1_last');
    const raw = specific || fallback;
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function saveLocalPreferences(prefs: UserPreferences, email?: string | null): void {
  const clean = sanitizePreferences(prefs);
  try {
    const serialized = JSON.stringify(clean);
    window.localStorage.setItem('dbdelalma_prefs_v1_last', serialized);
    if (email) {
      window.localStorage.setItem(getStorageKey(email), serialized);
    }
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

export function applyPreferencesToDocument(prefs: UserPreferences): void {
  const clean = sanitizePreferences(prefs);
  const root = document.documentElement;
  root.setAttribute('data-theme', clean.theme);
  const fontFamily = clean.customLyricFontFamily
    ? buildCustomFontStack(clean.customLyricFontFamily)
    : getLyricFontMeta(clean.lyricFont).fontFamily;
  root.style.setProperty('--lyric-font-family', fontFamily);
  root.style.setProperty('--lyric-font-size', `${clean.lyricFontSize}px`);
}

function userPrefDocRef(uid: string) {
  return doc(db, FIRESTORE_ROOT_COLLECTION, FIRESTORE_WORKSPACE_DOC, 'userPreferences', uid);
}

export function subscribeToUserPreferences(
  uid: string,
  onData: (prefs: UserPreferences) => void
): Unsubscribe {
  return onSnapshot(
    userPrefDocRef(uid),
    (snap) => {
      if (!snap.exists()) return;
      onData(sanitizePreferences(snap.data()));
    },
    () => {
      // Si aún no se publican las reglas o está offline, localStorage mantiene las preferencias
    }
  );
}

export async function saveUserPreferencesCloud(
  uid: string,
  email: string,
  prefs: UserPreferences
): Promise<void> {
  const clean = sanitizePreferences(prefs);
  try {
    await setDoc(
      userPrefDocRef(uid),
      {
        uid,
        email: email.toLowerCase().trim(),
        theme: clean.theme,
        lyricFont: clean.lyricFont,
        lyricFontSize: clean.lyricFontSize,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Fallback silencioso a localStorage si está offline o esperando reglas
  }
}
