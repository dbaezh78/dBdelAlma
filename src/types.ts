import type { Timestamp } from 'firebase/firestore';

export type SongStatus = 'borrador' | 'en_suno' | 'finalizada' | 'archivada';

export type SunoTagCategory =
  | 'estructura'
  | 'pausas'
  | 'instrumentos'
  | 'voz'
  | 'efectos'
  | 'personalizada';

export interface SunoTag {
  id: string;
  /** Nombre claro en español para entenderlo al instante */
  labelEs: string;
  /** Etiqueta exacta en inglés (con corchetes) que entiende Suno */
  tagEn: string;
  /** Explicación en español de qué le indica a Suno que haga */
  descriptionEs: string;
  /** Categoría para organizar el panel derecho */
  category: SunoTagCategory;
  /** Palabras clave en español e inglés para el buscador */
  keywords: string[];
  /** Si es una etiqueta personalizada guardada en Firestore */
  isCustom?: boolean;
  createdByEmail?: string;
}

export interface StylePreset {
  id: string;
  labelEs: string;
  styleEn: string;
  descriptionEs: string;
  category: 'genero' | 'voz' | 'ambiente' | 'ritmo';
}

export interface StanzaComment {
  id: string;
  /** Índice de línea (0-based) donde se ancla la nubecita */
  lineIndex: number;
  /** Nombre de la estrofa o etiqueta (ej. "[Verse 1]" o "Estrofa 2") */
  stanzaLabel: string;
  /** Fragmento del texto ancla para mantener la posición al editar */
  anchorText: string;
  /** Contenido del comentario */
  text: string;
  /** Correo de quien creó o editó el comentario */
  authorEmail: string;
  /** Marca de tiempo en milisegundos */
  updatedAtMs: number;
}

export interface LyricTimestampLine {
  /** Texto limpio de la línea cantada (sin etiquetas [corchetes]) */
  text: string;
  /** Timestamp en segundos (null si aún no se ha marcado) */
  timeSec: number | null;
}

export interface Song {
  id: string;
  title: string;
  stylePrompt: string;
  styleNotes: string;
  lyrics: string;
  excludeStyles: string;
  status: SongStatus;
  sunoUrl: string;
  notes: string;
  stanzaComments: StanzaComment[];
  lyricsTimestamps?: LyricTimestampLine[];
  syncedLyricsLrc?: string;
  createdByEmail: string;
  createdByName: string;
  updatedByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type SongDraft = Omit<
  Song,
  'id' | 'createdByEmail' | 'createdByName' | 'updatedByEmail' | 'createdAt' | 'updatedAt'
>;

export type AppThemeId = 'light' | 'dark' | 'midnight' | 'sepia';

export type LyricFontId =
  | 'mvboli'
  | 'inter'
  | 'georgia'
  | 'playfair'
  | 'jetbrains'
  | 'caveat';

export interface UserPreferences {
  theme: AppThemeId;
  lyricFont: LyricFontId;
  lyricFontSize: number; // 12..36 px (solo aplica a la letra cantada)
  /** Nombre exacto de una fuente local de PC o personalizada (ej. "Gabriola", "Calibri") */
  customLyricFontFamily?: string;
}

export interface SongIdeaItem {
  id: string;
  album: string;
  title: string;
  description: string;
  done: boolean;
  createdAt: number;
  updatedAt: number;
}
