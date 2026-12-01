import type { StanzaComment } from '../types';
import { inferCategory } from './sunoInterpreter';

export interface StanzaTargetInfo {
  stanzaStartLine: number;
  stanzaLabel: string;
  stanzaAnchorText: string;
  clickedLine: number;
  clickedAnchorText: string;
}

function isStructureHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return false;
  return inferCategory(trimmed.slice(1, -1).trim()) === 'estructura';
}

/**
 * Dada una línea donde el usuario hizo Alt + Clic derecho, detecta automáticamente
 * dónde empieza la estrofa (subiendo hasta una línea en blanco o un encabezado [Verse 1], [Chorus], etc.).
 */
export function findStanzaForLine(lyrics: string, rawLineIndex: number): StanzaTargetInfo {
  const lines = lyrics.split('\n');
  const maxIdx = Math.max(0, lines.length - 1);
  let clickedLine = Math.max(0, Math.min(rawLineIndex, maxIdx));

  // Si hizo clic en una línea completamente vacía, buscar la línea no vacía más cercana hacia arriba o abajo
  if (lines[clickedLine]?.trim() === '') {
    let up = clickedLine - 1;
    let down = clickedLine + 1;
    while (up >= 0 || down <= maxIdx) {
      if (up >= 0 && lines[up].trim() !== '') {
        clickedLine = up;
        break;
      }
      if (down <= maxIdx && lines[down].trim() !== '') {
        clickedLine = down;
        break;
      }
      up -= 1;
      down += 1;
    }
  }

  let stanzaStartLine = clickedLine;
  while (stanzaStartLine > 0) {
    const currentLine = lines[stanzaStartLine] ?? '';
    if (isStructureHeaderLine(currentLine)) {
      break;
    }
    const prevLine = lines[stanzaStartLine - 1] ?? '';
    if (prevLine.trim() === '') {
      break;
    }
    stanzaStartLine -= 1;
  }

  const startText = (lines[stanzaStartLine] ?? '').trim();
  const clickedText = (lines[clickedLine] ?? '').trim();

  let stanzaLabel: string;
  if (isStructureHeaderLine(startText)) {
    stanzaLabel = startText;
  } else if (startText.length > 0) {
    stanzaLabel =
      startText.length > 36 ? `Estrofa: "${startText.slice(0, 36)}…"` : `Estrofa: "${startText}"`;
  } else {
    stanzaLabel = `Estrofa (Línea ${stanzaStartLine + 1})`;
  }

  return {
    stanzaStartLine,
    stanzaLabel: stanzaLabel.slice(0, 120),
    stanzaAnchorText: startText.slice(0, 300),
    clickedLine,
    clickedAnchorText: clickedText.slice(0, 300),
  };
}

/**
 * Mantiene las nubecitas ancladas a su estrofa/línea cuando el usuario agrega o borra líneas en la canción.
 */
export function syncCommentsOnLyricsChange(
  prevLyrics: string,
  nextLyrics: string,
  comments: StanzaComment[]
): StanzaComment[] {
  if (comments.length === 0 || prevLyrics === nextLyrics) return comments;

  const prevLines = prevLyrics.split('\n');
  const nextLines = nextLyrics.split('\n');
  const lineDelta = nextLines.length - prevLines.length;
  const maxNextIdx = Math.max(0, nextLines.length - 1);

  let changed = false;

  const updated = comments.map((comment) => {
    const anchor = comment.anchorText.trim();
    const currentAtIdx = (nextLines[comment.lineIndex] ?? '').trim();

    if (anchor && currentAtIdx === anchor) {
      return comment;
    }

    // 1. Probar si se desplazó exactamente por `lineDelta` (ej. se agregaron o quitaron líneas arriba)
    if (anchor && lineDelta !== 0) {
      const shiftedIdx = comment.lineIndex + lineDelta;
      if (shiftedIdx >= 0 && shiftedIdx <= maxNextIdx) {
        if ((nextLines[shiftedIdx] ?? '').trim() === anchor) {
          changed = true;
          return { ...comment, lineIndex: shiftedIdx };
        }
      }
    }

    // 2. Buscar la coincidencia más cercana por anchorText
    if (anchor) {
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < nextLines.length; i++) {
        if (nextLines[i].trim() === anchor) {
          const dist = Math.abs(i - comment.lineIndex);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
      }
      if (bestIdx !== -1 && bestIdx !== comment.lineIndex) {
        changed = true;
        return { ...comment, lineIndex: bestIdx };
      }
    }

    // 3. Como respaldo, mantener dentro del rango válido
    const clamped = Math.max(0, Math.min(comment.lineIndex, maxNextIdx));
    if (clamped !== comment.lineIndex) {
      changed = true;
      return { ...comment, lineIndex: clamped };
    }

    return comment;
  });

  return changed ? updated : comments;
}
