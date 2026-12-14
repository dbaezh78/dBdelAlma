import type { LyricTimestampLine } from '../types';

function normalizeLineKey(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extrae únicamente las líneas cantables de la letra de Suno,
 * eliminando todas las etiquetas entre [corchetes] como [Verse 1], [Chorus], [pause], [beat rest].
 */
export function extractSingableLines(rawLyrics: string): string[] {
  if (!rawLyrics || typeof rawLyrics !== 'string') return [];
  const rawLines = rawLyrics.split(/\r?\n/);
  const result: string[] = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    const withoutBrackets = rawLines[i].replace(/\[[^\]]*\]/g, ' ');
    const clean = withoutBrackets.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    result.push(clean.slice(0, 300));
  }

  return result;
}

/**
 * Sincroniza la lista de líneas cantables actuales con los timestamps ya guardados,
 * conservando tiempos de líneas coincidentes en orden.
 */
export function reconcileTimestampsWithLyrics(
  rawLyrics: string,
  existing: LyricTimestampLine[] = []
): LyricTimestampLine[] {
  const cleanLines = extractSingableLines(rawLyrics);
  if (cleanLines.length === 0) return [];

  const buckets = new Map<string, Array<number | null>>();
  for (const item of existing) {
    if (!item || typeof item.text !== 'string') continue;
    const key = normalizeLineKey(item.text);
    if (!key) continue;
    const list = buckets.get(key) || [];
    list.push(
      typeof item.timeSec === 'number' && Number.isFinite(item.timeSec) && item.timeSec >= 0
        ? Math.round(item.timeSec * 100) / 100
        : null
    );
    buckets.set(key, list);
  }

  return cleanLines.map((text) => {
    const key = normalizeLineKey(text);
    const list = buckets.get(key);
    const matchedTime = list && list.length > 0 ? list.shift() ?? null : null;
    return { text, timeSec: matchedTime };
  });
}

export function formatClockTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatLrcTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const secs = Math.floor(rem);
  const centis = Math.min(99, Math.round((rem - secs) * 100));
  return `[${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(
    centis
  ).padStart(2, '0')}]`;
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const rem = safe % 60;
  const secs = Math.floor(rem);
  const millis = Math.min(999, Math.round((rem - secs) * 1000));
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(
    secs
  ).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

export function exportToLrc(title: string, lines: LyricTimestampLine[]): string {
  const header: string[] = [];
  if (title.trim()) header.push(`[ti:${title.trim()}]`);
  header.push('[ar:dB del Alma]');
  header.push('[by:dBdelAlma Karaoke Sync]');

  const syncedLines = lines
    .filter((l) => typeof l.timeSec === 'number' && Number.isFinite(l.timeSec) && l.timeSec >= 0)
    .sort((a, b) => (a.timeSec ?? 0) - (b.timeSec ?? 0))
    .map((l) => `${formatLrcTimestamp(l.timeSec ?? 0)}${l.text}`);

  return [...header, '', ...syncedLines].join('\r\n');
}

export function exportToSrt(lines: LyricTimestampLine[], totalDurationSec = 0): string {
  const synced = lines
    .filter((l) => typeof l.timeSec === 'number' && Number.isFinite(l.timeSec) && l.timeSec >= 0)
    .sort((a, b) => (a.timeSec ?? 0) - (b.timeSec ?? 0));

  if (synced.length === 0) return '';

  return synced
    .map((line, idx) => {
      const start = line.timeSec ?? 0;
      const nextStart = synced[idx + 1]?.timeSec;
      const fallbackEnd =
        totalDurationSec > start + 0.4 ? Math.min(totalDurationSec, start + 4.5) : start + 4.0;
      const end =
        typeof nextStart === 'number' && nextStart > start + 0.15
          ? Math.max(start + 0.2, nextStart - 0.05)
          : fallbackEnd;

      return `${idx + 1}\r\n${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}\r\n${line.text}`;
    })
    .join('\r\n\r\n');
}

export function parseLrcOrSrt(rawText: string): LyricTimestampLine[] {
  if (!rawText || typeof rawText !== 'string') return [];
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  // 1) Detectar formato SRT (bloques con "hh:mm:ss,mmm --> hh:mm:ss,mmm")
  if (/-->/.test(cleaned)) {
    const blocks = cleaned.split(/\r?\n\s*\r?\n/);
    const out: LyricTimestampLine[] = [];
    for (const block of blocks) {
      const rows = block
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter(Boolean);
      const timeRowIdx = rows.findIndex((r) => r.includes('-->'));
      if (timeRowIdx === -1) continue;
      const timeMatch = rows[timeRowIdx].match(
        /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->/
      );
      if (!timeMatch) continue;
      const h = parseInt(timeMatch[1], 10);
      const m = parseInt(timeMatch[2], 10);
      const s = parseInt(timeMatch[3], 10);
      const ms = parseInt(timeMatch[4].padEnd(3, '0').slice(0, 3), 10);
      const timeSec = Math.round((h * 3600 + m * 60 + s + ms / 1000) * 100) / 100;
      const text = rows
        .slice(timeRowIdx + 1)
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!text) continue;
      out.push({ text: text.slice(0, 300), timeSec });
    }
    return out.sort((a, b) => (a.timeSec ?? 0) - (b.timeSec ?? 0));
  }

  // 2) Formato LRC ([mm:ss.xx] Texto)
  const lines = cleaned.split(/\r?\n/);
  const out: LyricTimestampLine[] = [];
  const tagRegex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const matches = Array.from(line.matchAll(tagRegex));
    if (matches.length === 0) continue;

    const text = line.replace(tagRegex, '').replace(/\s+/g, ' ').trim();
    if (!text) continue;

    for (const m of matches) {
      const mins = parseInt(m[1], 10);
      const secs = parseInt(m[2], 10);
      const fracStr = m[3] || '0';
      const frac =
        fracStr.length === 1
          ? parseInt(fracStr, 10) / 10
          : fracStr.length === 2
          ? parseInt(fracStr, 10) / 100
          : parseInt(fracStr.slice(0, 3), 10) / 1000;
      const timeSec = Math.round((mins * 60 + secs + frac) * 100) / 100;
      out.push({ text: text.slice(0, 300), timeSec });
    }
  }

  return out.sort((a, b) => (a.timeSec ?? 0) - (b.timeSec ?? 0));
}

/**
 * Aplica los tiempos de un archivo .LRC/.SRT importado a las líneas actuales de la canción
 * (empareja por texto normalizado primero y hace respaldo secuencial si corresponde).
 */
export function applyImportedTimestamps(
  currentLines: LyricTimestampLine[],
  imported: LyricTimestampLine[]
): LyricTimestampLine[] {
  if (imported.length === 0) return currentLines;
  if (currentLines.length === 0) return imported;

  const byText = new Map<string, number[]>();
  for (const item of imported) {
    if (typeof item.timeSec !== 'number') continue;
    const key = normalizeLineKey(item.text);
    if (!key) continue;
    const arr = byText.get(key) || [];
    arr.push(item.timeSec);
    byText.set(key, arr);
  }

  let matchedCount = 0;
  const textMatched = currentLines.map((line) => {
    const key = normalizeLineKey(line.text);
    const arr = byText.get(key);
    if (arr && arr.length > 0) {
      matchedCount += 1;
      return { ...line, timeSec: arr.shift() ?? line.timeSec };
    }
    return { ...line };
  });

  // Si al menos 30% coincidió por texto, usar emparejamiento exacto; si no, aplicar secuencialmente por índice
  if (matchedCount >= Math.max(1, Math.floor(currentLines.length * 0.3))) {
    return textMatched;
  }

  return currentLines.map((line, idx) => ({
    ...line,
    timeSec: imported[idx]?.timeSec ?? line.timeSec,
  }));
}

export interface ActiveKaraokeState {
  activeIndex: number;
  lineProgress: number; // 0..1 para efecto karaoke progresivo
  mode: 'synced' | 'autoscroll';
}

export function findActiveKaraokeLine(
  lines: LyricTimestampLine[],
  currentTimeSec: number,
  durationSec: number
): ActiveKaraokeState {
  if (lines.length === 0) {
    return { activeIndex: -1, lineProgress: 0, mode: 'autoscroll' };
  }

  const syncedEntries = lines
    .map((line, index) => ({ index, timeSec: line.timeSec }))
    .filter(
      (entry): entry is { index: number; timeSec: number } =>
        typeof entry.timeSec === 'number' && Number.isFinite(entry.timeSec) && entry.timeSec >= 0
    )
    .sort((a, b) => a.timeSec - b.timeSec);

  if (syncedEntries.length > 0) {
    let activeSlot = -1;
    for (let i = 0; i < syncedEntries.length; i += 1) {
      if (currentTimeSec + 0.04 >= syncedEntries[i].timeSec) {
        activeSlot = i;
      } else {
        break;
      }
    }

    if (activeSlot === -1) {
      return { activeIndex: -1, lineProgress: 0, mode: 'synced' };
    }

    const cur = syncedEntries[activeSlot];
    const next = syncedEntries[activeSlot + 1];
    const spanEnd = next
      ? Math.max(cur.timeSec + 0.4, next.timeSec)
      : durationSec > cur.timeSec + 0.5
      ? Math.min(durationSec, cur.timeSec + 5.0)
      : cur.timeSec + 4.0;
    const progress = Math.max(
      0,
      Math.min(1, (currentTimeSec - cur.timeSec) / Math.max(0.25, spanEnd - cur.timeSec))
    );

    return {
      activeIndex: cur.index,
      lineProgress: progress,
      mode: 'synced',
    };
  }

  // Modo Auto-Scroll continuo cuando aún no se han marcado timestamps manuales
  if (durationSec <= 0) {
    return { activeIndex: 0, lineProgress: 0, mode: 'autoscroll' };
  }

  const ratio = Math.max(0, Math.min(0.9999, currentTimeSec / durationSec));
  const exactPos = ratio * lines.length;
  const activeIndex = Math.min(lines.length - 1, Math.floor(exactPos));
  const lineProgress = Math.max(0, Math.min(1, exactPos - activeIndex));
  return { activeIndex, lineProgress, mode: 'autoscroll' };
}
