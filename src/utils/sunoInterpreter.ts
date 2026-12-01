import type { SunoTag, SunoTagCategory } from '../types';

export interface ParsedBracketTag {
  raw: string; // e.g. "[Pause]"
  inner: string; // e.g. "Pause"
  lineNumber: number;
  matchedTag: SunoTag | null;
  category: SunoTagCategory;
  titleEs: string;
  explanationEs: string;
  isExactMatch: boolean;
}

/**
 * Diccionario de términos musicales en inglés -> español para interpretar automáticamente
 * etiquetas largas o personalizadas (como las que genera Gemini).
 */
const PHRASE_GLOSSARY: Array<[RegExp, string]> = [
  [/crystal[- ]clear/gi, 'voz cristalina y muy nítida'],
  [/velvety/gi, 'textura aterciopelada y suave'],
  [/dominican tenor vocal/gi, 'voz masculina de tenor dominicano'],
  [/dominican/gi, 'con sabor/acento dominicano'],
  [/cibao nasal resonance/gi, 'resonancia nasal brillante típica del Cibao'],
  [/cibao/gi, 'estilo del Cibao'],
  [/deliberate galante phrasing/gi, 'fraseo galante, pausado y elegante'],
  [/galante phrasing/gi, 'fraseo galante y caballeroso'],
  [/clean pauses at every line break/gi, 'pausas limpias al final de cada verso'],
  [/controlled vibrato/gi, 'vibrato elegante y controlado'],
  [/dramatic pause/gi, 'pausa dramática para crear tensión'],
  [/beat rest/gi, 'descanso rítmico de un tiempo (pulso musical)'],
  [/short pause/gi, 'pausa breve'],
  [/long pause/gi, 'pausa larga'],
  [/brief silence/gi, 'silencio breve'],
  [/bachata requinto/gi, 'guitarra requinto de bachata'],
  [/requinto guitar/gi, 'guitarra requinto'],
  [/acoustic guitar/gi, 'guitarra acústica'],
  [/electric guitar/gi, 'guitarra eléctrica'],
  [/spanish guitar|nylon guitar/gi, 'guitarra española de nylon'],
  [/fingerpicked/gi, 'punteada suavemente con los dedos'],
  [/bongo solo/gi, 'solo de bongó'],
  [/bongo/gi, 'bongó'],
  [/g[üu]ira/gi, 'güira dominicana'],
  [/tambora/gi, 'tambora dominicana'],
  [/congas?/gi, 'congas / tumbadoras'],
  [/piano montuno/gi, 'piano en ritmo montuno'],
  [/soft piano/gi, 'piano suave'],
  [/piano/gi, 'piano'],
  [/bass groove|deep bass/gi, 'bajo profundo con cadencia'],
  [/brass section/gi, 'sección de metales (trompetas/trombones)'],
  [/strings/gi, 'cuerdas orquestales (violines)'],
  [/accordion/gi, 'acordeón'],
  [/saxophone/gi, 'saxofón'],
  [/trumpet/gi, 'trompeta'],
  [/male vocal/gi, 'voz masculina'],
  [/female vocal/gi, 'voz femenina'],
  [/tenor vocal|tenor/gi, 'voz de tenor'],
  [/duet/gi, 'dúo vocal'],
  [/spoken word/gi, 'recitado hablado (sin cantar)'],
  [/whispered|whisper/gi, 'susurrado con suavidad'],
  [/falsetto/gi, 'falsete agudo y suave'],
  [/harmonies|backing vocals/gi, 'segundas voces / armonías'],
  [/ad[- ]?libs?/gi, 'adornos vocales improvisados'],
  [/raspy/gi, 'timbre ligeramente rasgado y emotivo'],
  [/emotional|passionate/gi, 'interpretación cargada de sentimiento'],
  [/romantic/gi, 'estilo romántico'],
  [/intimate/gi, 'ambiente íntimo y cercano'],
  [/a ?cappella/gi, 'a capela (solo voz sin instrumentos)'],
  [/build[- ]?up|crescendo/gi, 'subida progresiva de intensidad'],
  [/fade out/gi, 'desvanecer el volumen al final'],
  [/big finish/gi, 'gran cierre emotivo y potente'],
  [/instrumental interlude|instrumental break|instrumental/gi, 'sección instrumental (sin voz)'],
  [/guitar solo/gi, 'solo de guitarra'],
  [/solo/gi, 'solo instrumental'],
  [/pre[- ]?chorus/gi, 'pre-coro (preparación antes del coro)'],
  [/post[- ]?chorus/gi, 'post-coro (remate después del coro)'],
  [/chorus/gi, 'coro / estribillo principal'],
  [/verse\s*(\d*)/gi, 'estrofa / verso $1'],
  [/bridge/gi, 'puente musical (cambio de melodía)'],
  [/intro/gi, 'introducción musical'],
  [/outro/gi, 'cierre de la canción'],
  [/mambo/gi, 'sección de mambo bailable'],
  [/pause/gi, 'pausa en la música o la voz'],
  [/break/gi, 'corte rítmico breve'],
  [/silence/gi, 'silencio momentáneo'],
  [/breath/gi, 'respiro audible del cantante'],
  [/reverb|echo/gi, 'eco / reverberación suave'],
  [/slow down/gi, 'bajar la velocidad poco a poco'],
  [/soft/gi, 'volumen suave y delicado'],
];

export function inferCategory(inner: string): SunoTagCategory {
  const lower = inner.toLowerCase();
  if (
    /\b(intro|verse|pre-?chorus|post-?chorus|chorus|bridge|outro|fade|end|finish|mambo|interlude)\b/.test(
      lower
    )
  ) {
    return 'estructura';
  }
  if (
    /\b(pause|beat rest|rest|break|silence|stop|breath|build|drop|slow|tempo|soft|crescendo|cappella)\b/.test(
      lower
    )
  ) {
    return 'pausas';
  }
  if (
    /\b(guitar|requinto|bongo|guira|güira|tambora|conga|bass|piano|accordion|sax|trumpet|brass|string|violin|drum|percussion|solo|instrumental)\b/.test(
      lower
    )
  ) {
    return 'instrumentos';
  }
  if (
    /\b(vocal|tenor|voice|male|female|duet|whisper|spoken|falsetto|vibrato|phrasing|harmony|harmonies|choir|ad-?lib|raspy|velvety|singing|resonance|galante|cibao|dominican)\b/.test(
      lower
    )
  ) {
    return 'voz';
  }
  // Por defecto, las direcciones largas descriptivas entre corchetes son indicaciones de voz/estilo (naranja cursiva)
  if (inner.length > 26 || inner.includes(',')) {
    return 'voz';
  }
  return 'efectos';
}

export function interpretFreeformTag(rawTag: string): {
  titleEs: string;
  explanationEs: string;
  category: SunoTagCategory;
} {
  const inner = rawTag.replace(/^\[|\]$/g, '').trim();
  const category = inferCategory(inner);
  const foundConcepts: string[] = [];

  for (const [regex, spanishMeaning] of PHRASE_GLOSSARY) {
    const match = inner.match(regex);
    if (match) {
      let meaning = spanishMeaning;
      // Handle Verse number capture cleanly
      if (meaning.includes('$1')) {
        const numMatch = inner.match(/verse\s*(\d+)/i);
        meaning = numMatch ? `estrofa / verso ${numMatch[1]}` : 'estrofa / verso';
      }
      if (!foundConcepts.includes(meaning)) {
        foundConcepts.push(meaning);
      }
    }
  }

  if (foundConcepts.length === 0) {
    return {
      titleEs: 'Instrucción personalizada para Suno',
      explanationEs: `Le indica a Suno: "${inner}". Puedes guardarla en "Mis Etiquetas" con tu propia explicación en español.`,
      category,
    };
  }

  const capitalizedFirst =
    foundConcepts[0].charAt(0).toUpperCase() + foundConcepts[0].slice(1);

  if (foundConcepts.length === 1) {
    return {
      titleEs: capitalizedFirst,
      explanationEs: `Le indica a Suno: ${foundConcepts[0]}.`,
      category,
    };
  }

  return {
    titleEs:
      foundConcepts.length > 3
        ? `Dirección detallada (${foundConcepts.length} matices)`
        : capitalizedFirst,
    explanationEs: `Le pide a Suno combinar: ${foundConcepts.join(' • ')}.`,
    category,
  };
}

/**
 * Extrae todas las etiquetas entre corchetes [...] de la letra y las explica en español
 * usando primero el catálogo oficial + etiquetas personalizadas y luego el intérprete musical.
 */
export function parseLyricsTags(lyrics: string, allTags: SunoTag[]): ParsedBracketTag[] {
  const results: ParsedBracketTag[] = [];
  const lines = lyrics.split('\n');

  const tagMap = new Map<string, SunoTag>();
  for (const t of allTags) {
    tagMap.set(t.tagEn.trim().toLowerCase(), t);
  }

  const bracketRegex = /\[[^\[\]\n]+\]/g;

  lines.forEach((line, idx) => {
    const matches = line.match(bracketRegex);
    if (!matches) return;

    for (const raw of matches) {
      const normalized = raw.trim().toLowerCase();
      const matched = tagMap.get(normalized) ?? null;

      if (matched) {
        results.push({
          raw,
          inner: raw.slice(1, -1).trim(),
          lineNumber: idx + 1,
          matchedTag: matched,
          category: matched.category,
          titleEs: matched.labelEs,
          explanationEs: matched.descriptionEs,
          isExactMatch: true,
        });
      } else {
        const interpreted = interpretFreeformTag(raw);
        results.push({
          raw,
          inner: raw.slice(1, -1).trim(),
          lineNumber: idx + 1,
          matchedTag: null,
          category: interpreted.category,
          titleEs: interpreted.titleEs,
          explanationEs: interpreted.explanationEs,
          isExactMatch: false,
        });
      }
    }
  });

  return results;
}

/**
 * Normaliza cadenas para búsqueda insensible a acentos y mayúsculas
 * (ej. "bongo" encuentra "Bongó", "guira" encuentra "Güira", "pausa" encuentra "Pausa dramática").
 */
export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}
