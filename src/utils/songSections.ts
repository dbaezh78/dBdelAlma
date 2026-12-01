export type SongSectionKind =
  | 'intro'
  | 'verso'
  | 'precoro'
  | 'coro'
  | 'puente'
  | 'instrumental'
  | 'outro'
  | 'libre';

export interface SongSection {
  index: number;
  /** Encabezado exacto para Suno, ej. "[Verse 1]" o "" si es texto sin sección */
  header: string;
  /** Nombre legible en español para la pestaña, ej. "Verso 1", "Pre-Coro", "Coro" */
  labelEs: string;
  /** Cuerpo de la sección (indicaciones vocales/instrumentos + versos) */
  body: string;
  /** Línea global (0-based) del encabezado en `lyrics` */
  startLine: number;
  /** Línea global (0-based) donde inicia el cuerpo editable de la sección */
  bodyStartLine: number;
  /** Última línea global (0-based) de esta sección */
  endLine: number;
  kind: SongSectionKind;
}

export interface SectionTemplateOption {
  labelEs: string;
  headerEn: string;
  kind: SongSectionKind;
  descriptionEs: string;
}

const SECTION_HEADER_REGEX =
  /^\[(intro|verse(?:\s*\d+)?|verso(?:\s*\d+)?|pre[- ]?chorus(?:\s*\d+)?|pre[- ]?coro(?:\s*\d+)?|chorus(?:\s*\d+)?|coro(?:\s*\d+)?|post[- ]?chorus(?:\s*\d+)?|post[- ]?coro(?:\s*\d+)?|bridge(?:\s*\d+)?|puente(?:\s*\d+)?|mambo(?:\s+section)?|instrumental\s+(?:interlude|break)|interlude|outro|hook|refrain)(?:\s*[-–:]\s*[^\[\]]+)?\]$/i;

export function isSectionHeaderLine(line: string): boolean {
  return SECTION_HEADER_REGEX.test(line.trim());
}

export function classifySectionHeader(header: string): {
  labelEs: string;
  kind: SongSectionKind;
} {
  const inner = header.replace(/^\[|\]$/g, '').trim();
  const lower = inner.toLowerCase();

  if (!inner) {
    return { labelEs: 'Inicio libre', kind: 'libre' };
  }

  if (/^intro\b/.test(lower)) {
    return { labelEs: 'Intro', kind: 'intro' };
  }

  const verseMatch = lower.match(/^(?:verse|verso)\s*(\d*)/);
  if (verseMatch) {
    const num = verseMatch[1];
    return { labelEs: num ? `Verso ${num}` : 'Verso', kind: 'verso' };
  }

  if (/^pre[- ]?(?:chorus|coro)\b/.test(lower)) {
    return { labelEs: 'Pre-Coro', kind: 'precoro' };
  }

  if (/^post[- ]?(?:chorus|coro)\b/.test(lower)) {
    return { labelEs: 'Post-Coro', kind: 'coro' };
  }

  const chorusMatch = lower.match(/^(?:chorus|coro|hook|refrain)\s*(\d*)/);
  if (chorusMatch) {
    const num = chorusMatch[1];
    return { labelEs: num ? `Coro ${num}` : 'Coro', kind: 'coro' };
  }

  if (/^(?:bridge|puente)\b/.test(lower)) {
    return { labelEs: 'Puente', kind: 'puente' };
  }

  if (/^mambo\b/.test(lower)) {
    return { labelEs: 'Mambo', kind: 'instrumental' };
  }

  if (/^(?:instrumental|interlude)\b/.test(lower)) {
    return { labelEs: 'Interludio', kind: 'instrumental' };
  }

  if (/^outro\b/.test(lower)) {
    return { labelEs: 'Outro / Cierre', kind: 'outro' };
  }

  return { labelEs: inner, kind: 'libre' };
}

export const SECTION_KIND_STYLES: Record<
  SongSectionKind,
  { active: string; inactive: string; dot: string }
> = {
  intro: {
    active: 'bg-[#0095d5] text-white border-[#007fb8] shadow-xs',
    inactive: 'bg-sky-50/80 text-[#007fb8] border-sky-200 hover:bg-sky-100',
    dot: 'bg-[#0095d5]',
  },
  verso: {
    active: 'bg-[#0095d5] text-white border-[#007fb8] shadow-xs',
    inactive: 'bg-white text-stone-800 border-stone-200 hover:border-sky-300 hover:bg-sky-50/50',
    dot: 'bg-[#0095d5]',
  },
  precoro: {
    active: 'bg-amber-600 text-white border-amber-700 shadow-xs',
    inactive: 'bg-amber-50/80 text-amber-900 border-amber-200 hover:bg-amber-100',
    dot: 'bg-amber-500',
  },
  coro: {
    active: 'bg-[#e06c28] text-white border-[#c4591b] shadow-xs',
    inactive: 'bg-orange-50/90 text-[#c4591b] border-orange-200 hover:bg-orange-100',
    dot: 'bg-[#e06c28]',
  },
  puente: {
    active: 'bg-violet-600 text-white border-violet-700 shadow-xs',
    inactive: 'bg-violet-50/80 text-violet-800 border-violet-200 hover:bg-violet-100',
    dot: 'bg-violet-600',
  },
  instrumental: {
    active: 'bg-emerald-600 text-white border-emerald-700 shadow-xs',
    inactive: 'bg-emerald-50/80 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
    dot: 'bg-emerald-600',
  },
  outro: {
    active: 'bg-stone-800 text-white border-stone-900 shadow-xs',
    inactive: 'bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200/80',
    dot: 'bg-stone-600',
  },
  libre: {
    active: 'bg-stone-800 text-white border-stone-900 shadow-xs',
    inactive: 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100',
    dot: 'bg-stone-400',
  },
};

export const BASE_SECTION_TEMPLATES: SectionTemplateOption[] = [
  { labelEs: 'Intro', headerEn: '[Intro]', kind: 'intro', descriptionEs: 'Entrada musical' },
  {
    labelEs: 'Pre-Coro',
    headerEn: '[Pre-Chorus]',
    kind: 'precoro',
    descriptionEs: 'Subida antes del coro',
  },
  { labelEs: 'Coro', headerEn: '[Chorus]', kind: 'coro', descriptionEs: 'Estribillo principal' },
  {
    labelEs: 'Post-Coro',
    headerEn: '[Post-Chorus]',
    kind: 'coro',
    descriptionEs: 'Remate tras el coro',
  },
  { labelEs: 'Puente', headerEn: '[Bridge]', kind: 'puente', descriptionEs: 'Cambio melódico' },
  {
    labelEs: 'Mambo',
    headerEn: '[Mambo Section]',
    kind: 'instrumental',
    descriptionEs: 'Interludio bailable',
  },
  {
    labelEs: 'Interludio',
    headerEn: '[Instrumental Interlude]',
    kind: 'instrumental',
    descriptionEs: 'Solo de instrumentos',
  },
  {
    labelEs: 'Outro / Cierre',
    headerEn: '[Outro]',
    kind: 'outro',
    descriptionEs: 'Final de la canción',
  },
];

/**
 * Divide la letra completa en secciones ordenadas ([Intro], [Verse 1]..[Verse 9], [Pre-Chorus], [Chorus], etc.)
 * calculando exactamente sus índices de línea globales para mantener sincronizadas las nubecitas.
 */
export function parseSongSections(lyrics: string): SongSection[] {
  if (!lyrics) return [];

  const lines = lyrics.split('\n');
  const rawBlocks: Array<{
    header: string;
    startLine: number;
    bodyStartLine: number;
    bodyLines: string[];
  }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isSectionHeaderLine(line)) {
      rawBlocks.push({
        header: line.trim(),
        startLine: i,
        bodyStartLine: i + 1,
        bodyLines: [],
      });
    } else {
      if (rawBlocks.length === 0) {
        // Ignorar líneas vacías iniciales antes del primer encabezado
        if (line.trim() === '' && lines.slice(i + 1).some((l) => isSectionHeaderLine(l))) {
          continue;
        }
        rawBlocks.push({
          header: '',
          startLine: i,
          bodyStartLine: i,
          bodyLines: [line],
        });
      } else {
        rawBlocks[rawBlocks.length - 1].bodyLines.push(line);
      }
    }
  }

  // Contar repeticiones para mostrar etiquetas claras si hay 2 Coros (ej. "Coro", "Coro (2)")
  const labelCounts = new Map<string, number>();

  return rawBlocks.map((block, idx) => {
    // Quitar líneas vacías sobrantes SOLO al final entre secciones (para no acumular saltos)
    const trimmedBodyLines = [...block.bodyLines];
    if (idx < rawBlocks.length - 1) {
      while (
        trimmedBodyLines.length > 0 &&
        trimmedBodyLines[trimmedBodyLines.length - 1].trim() === ''
      ) {
        trimmedBodyLines.pop();
      }
    }

    const { labelEs: baseLabel, kind } = classifySectionHeader(block.header);
    const seen = (labelCounts.get(baseLabel) ?? 0) + 1;
    labelCounts.set(baseLabel, seen);
    const labelEs = seen > 1 ? `${baseLabel} (${seen})` : baseLabel;

    const endLine =
      block.bodyStartLine + Math.max(0, trimmedBodyLines.length - 1);

    return {
      index: idx,
      header: block.header,
      labelEs,
      body: trimmedBodyLines.join('\n'),
      startLine: block.startLine,
      bodyStartLine: block.bodyStartLine,
      endLine: block.header ? Math.max(block.startLine, endLine) : endLine,
      kind,
    };
  });
}

/**
 * Reconstruye la letra completa a partir de las secciones editadas.
 */
export function serializeSongSections(
  sections: Array<{ header: string; body: string }>
): string {
  return sections
    .map((sec) => {
      const cleanBody = sec.body.replace(/\n+$/, '');
      if (sec.header) {
        return cleanBody.length > 0 ? `${sec.header}\n${cleanBody}` : sec.header;
      }
      return cleanBody;
    })
    .filter((chunk, idx, arr) => chunk.length > 0 || arr.length === 1 || idx === arr.length - 1)
    .join('\n\n');
}

/**
 * Calcula el siguiente número de Verso sugerido (1..9).
 */
export function getNextVerseNumber(sections: SongSection[]): number {
  const used = new Set<number>();
  for (const s of sections) {
    const match = s.header.match(/^\[(?:verse|verso)\s*(\d+)\]$/i);
    if (match) {
      used.add(Number(match[1]));
    }
  }
  for (let n = 1; n <= 9; n++) {
    if (!used.has(n)) return n;
  }
  return 9;
}
