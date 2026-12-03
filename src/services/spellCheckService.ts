export interface SpellIssue {
  id: string;
  /** Offset exacto (0-based) dentro del texto original `lyrics` */
  offset: number;
  length: number;
  /** Palabra o fragmento original con error */
  word: string;
  /** Número de línea (1-based) */
  lineNumber: number;
  /** Explicación en español del error */
  message: string;
  /** Etiqueta corta en español (ej. "Ortografía", "Tilde / Acento", "Gramática") */
  shortLabel: string;
  /** Sugerencias principales en español */
  replacements: string[];
  /** Regla de LanguageTool */
  ruleId: string;
}

interface LanguageToolMatch {
  message: string;
  shortMessage?: string;
  offset: number;
  length: number;
  replacements: Array<{ value: string }>;
  rule?: {
    id?: string;
    issueType?: string;
    category?: { id?: string; name?: string };
  };
}

interface LanguageToolResponse {
  matches?: LanguageToolMatch[];
}

const IGNORED_WORDS_STORAGE_KEY = 'dbdelalma_spell_ignored_words';

/**
 * Reglas ruidosas en letras de canciones / poesía (saltos de línea en minúscula,
 * espacios múltiples por etiquetas ocultas, puntuación al final de verso).
 */
const DISABLED_RULES = [
  'WHITESPACE_RULE',
  'UPPERCASE_SENTENCE_START',
  'PUNCTUATION_PARAGRAPH_END',
  'UNPAIRED_BRACKETS',
  'ES_UNPAIRED_BRACKETS',
  'COMMA_PARENTHESIS_WHITESPACE',
  'MULTIPLICATION_SIGN',
  'ELLIPSIS',
];

const IGNORED_RULE_IDS = new Set(DISABLED_RULES);

/**
 * Encuentra todos los rangos [entre corchetes] para ignorarlos por completo.
 */
export function findBracketRanges(text: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  const regex = /\[[^\[\]]*\]/g;
  for (const match of text.matchAll(regex)) {
    const start = match.index ?? 0;
    ranges.push({ start, end: start + match[0].length });
  }
  return ranges;
}

/**
 * Reemplaza todo el contenido dentro de [...] por espacios de exactamente la misma longitud
 * (conservando saltos de línea). Así LanguageTool nunca evalúa ninguna palabra entre corchetes
 * y todos los offsets de caracteres coinciden 1-a-1 con el texto original.
 */
export function maskBracketsPreservingOffsets(text: string): string {
  return text.replace(/\[[^\[\]]*\]/g, (segment) =>
    segment.replace(/[^\n]/g, ' ')
  );
}

function overlapsAnyRange(
  offset: number,
  length: number,
  ranges: Array<{ start: number; end: number }>
): boolean {
  const end = offset + length;
  for (const r of ranges) {
    if (offset < r.end && end > r.start) {
      return true;
    }
  }
  return false;
}

function getLineNumberAtOffset(text: string, offset: number): number {
  let line = 1;
  const limit = Math.min(offset, text.length);
  for (let i = 0; i < limit; i++) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function friendlyShortLabel(match: LanguageToolMatch): string {
  if (match.shortMessage && match.shortMessage.trim()) {
    return match.shortMessage.trim();
  }
  const issueType = match.rule?.issueType?.toLowerCase() ?? '';
  if (issueType === 'misspelling' || issueType === 'typographical') {
    return 'Ortografía';
  }
  if (issueType === 'grammar') {
    return 'Gramática';
  }
  return match.rule?.category?.name || 'Sugerencia';
}

export function loadIgnoredWords(): string[] {
  try {
    const raw = window.localStorage.getItem(IGNORED_WORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((w) => typeof w === 'string') : [];
  } catch {
    return [];
  }
}

export function saveIgnoredWord(word: string): string[] {
  const normalized = word.trim().toLowerCase();
  if (!normalized) return loadIgnoredWords();
  const current = loadIgnoredWords();
  if (!current.includes(normalized)) {
    const next = [...current, normalized].slice(-200);
    try {
      window.localStorage.setItem(IGNORED_WORDS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignorar si storage no está disponible
    }
    return next;
  }
  return current;
}

/**
 * Revisa la ortografía y acentuación en español usando la API pública de LanguageTool,
 * ignorando al 100% cualquier texto dentro de [...].
 */
export async function checkSpanishSpelling(
  lyrics: string,
  ignoredWords: string[] = []
): Promise<SpellIssue[]> {
  if (!lyrics.trim()) return [];

  const bracketRanges = findBracketRanges(lyrics);
  const maskedText = maskBracketsPreservingOffsets(lyrics);

  // Si solo había etiquetas entre corchetes y nada de letra en español, no hace falta llamar a la API
  if (!maskedText.trim()) return [];

  const ignoredSet = new Set(ignoredWords.map((w) => w.trim().toLowerCase()));

  const params = new URLSearchParams();
  params.set('text', maskedText);
  params.set('language', 'es');
  params.set('disabledRules', DISABLED_RULES.join(','));

  const response = await fetch('https://api.languagetool.org/v2/check', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      Accept: 'application/json',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error(
        'Se hicieron muchas revisiones muy seguido. Espera unos segundos y vuelve a intentar.'
      );
    }
    throw new Error(`El corrector respondió con error ${response.status}.`);
  }

  const data = (await response.json()) as LanguageToolResponse;
  const matches = Array.isArray(data.matches) ? data.matches : [];

  const issues: SpellIssue[] = [];

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const ruleId = m.rule?.id ?? '';

    if (IGNORED_RULE_IDS.has(ruleId)) continue;
    if (m.length <= 0) continue;
    if (overlapsAnyRange(m.offset, m.length, bracketRanges)) continue;

    const word = lyrics.slice(m.offset, m.offset + m.length);
    if (!word.trim()) continue;
    if (ignoredSet.has(word.trim().toLowerCase())) continue;

    // Evitar sugerencias que solo tocan corchetes o espacios vacíos
    if (word.includes('[') || word.includes(']')) continue;

    const replacements = (m.replacements ?? [])
      .map((r) => r.value)
      .filter((val) => val && val !== word)
      .slice(0, 5);

    issues.push({
      id: `${m.offset}_${m.length}_${i}`,
      offset: m.offset,
      length: m.length,
      word,
      lineNumber: getLineNumberAtOffset(lyrics, m.offset),
      message: m.message || 'Posible error de ortografía en español.',
      shortLabel: friendlyShortLabel(m),
      replacements,
      ruleId,
    });
  }

  return issues;
}

/**
 * Aplica una sola corrección y recalcula los offsets de los demás errores restantes
 * para poder seguir corrigiendo al instante sin volver a llamar a la API.
 */
export function applySingleCorrection(
  lyrics: string,
  issues: SpellIssue[],
  targetIssue: SpellIssue,
  replacement: string
): { nextLyrics: string; nextIssues: SpellIssue[] } {
  const nextLyrics =
    lyrics.slice(0, targetIssue.offset) +
    replacement +
    lyrics.slice(targetIssue.offset + targetIssue.length);

  const delta = replacement.length - targetIssue.length;

  const nextIssues = issues
    .filter((item) => item.id !== targetIssue.id)
    .map((item) => {
      if (item.offset > targetIssue.offset) {
        const nextOffset = item.offset + delta;
        return {
          ...item,
          offset: nextOffset,
          lineNumber: getLineNumberAtOffset(nextLyrics, nextOffset),
        };
      }
      return item;
    });

  return { nextLyrics, nextIssues };
}

/**
 * Aplica la primera sugerencia de todos los errores que tengan reemplazo
 * (recorriendo de atrás hacia adelante para no mover offsets).
 */
export function applyAllCorrections(
  lyrics: string,
  issues: SpellIssue[]
): { nextLyrics: string; appliedCount: number; remainingIssues: SpellIssue[] } {
  const fixable = issues
    .filter((i) => i.replacements.length > 0)
    .sort((a, b) => b.offset - a.offset);

  let nextLyrics = lyrics;
  let lastAppliedStart = Infinity;
  const appliedIds = new Set<string>();

  for (const issue of fixable) {
    // Evitar solapamientos si dos reglas marcan la misma zona
    if (issue.offset + issue.length > lastAppliedStart) continue;
    const replacement = issue.replacements[0];
    nextLyrics =
      nextLyrics.slice(0, issue.offset) +
      replacement +
      nextLyrics.slice(issue.offset + issue.length);
    lastAppliedStart = issue.offset;
    appliedIds.add(issue.id);
  }

  const remainingIssues = issues.filter((i) => !appliedIds.has(i.id));
  return {
    nextLyrics,
    appliedCount: appliedIds.size,
    remainingIssues,
  };
}
