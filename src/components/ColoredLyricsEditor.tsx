import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Cloud } from 'lucide-react';
import type { StanzaComment, SunoTag, SunoTagCategory } from '../types';
import type { SpellIssue } from '../services/spellCheckService';
import { CATEGORY_META } from '../data/sunoCatalog';
import { inferCategory } from '../utils/sunoInterpreter';

export interface ColoredLyricsEditorHandle {
  insertAtCursor: (snippet: string, options?: { inline?: boolean }) => void;
  focus: () => void;
}

interface ColoredLyricsEditorProps {
  value: string;
  onChange: (value: string) => void;
  allTags: SunoTag[];
  comments?: StanzaComment[];
  spellIssues?: SpellIssue[];
  activeCommentId?: string | null;
  onAltRightClickLine?: (info: { lineIndex: number; clientX: number; clientY: number }) => void;
  onClickCommentCloud?: (comment: StanzaComment) => void;
  placeholder?: string;
  minHeightClass?: string;
  readOnly?: boolean;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveTagCategory(rawTag: string, tagMap: Map<string, SunoTagCategory>): SunoTagCategory {
  const matched = tagMap.get(rawTag.trim().toLowerCase());
  if (matched) return matched;
  return inferCategory(rawTag.slice(1, -1).trim());
}

/**
 * Escapa texto normal y resalta con subrayado ondulado rojo únicamente los errores
 * detectados en español (nunca dentro de [...]).
 */
function renderPlainSegmentWithSpelling(
  text: string,
  segmentStart: number,
  segmentEnd: number,
  issues: SpellIssue[]
): string {
  if (issues.length === 0) {
    return escapeHtml(text.slice(segmentStart, segmentEnd));
  }

  const relevant = issues
    .filter((i) => i.offset >= segmentStart && i.offset + i.length <= segmentEnd)
    .sort((a, b) => a.offset - b.offset);

  if (relevant.length === 0) {
    return escapeHtml(text.slice(segmentStart, segmentEnd));
  }

  let html = '';
  let cursor = segmentStart;

  for (const issue of relevant) {
    if (issue.offset < cursor) continue;
    if (issue.offset > cursor) {
      html += escapeHtml(text.slice(cursor, issue.offset));
    }
    const word = text.slice(issue.offset, issue.offset + issue.length);
    const tip =
      issue.replacements.length > 0
        ? `${issue.shortLabel}: ¿${issue.replacements.slice(0, 3).join(' / ')}?`
        : issue.message;
    html += `<span class="underline decoration-wavy decoration-rose-500 decoration-2 underline-offset-4 bg-rose-50/70 rounded-xs" title="${escapeHtml(
      tip
    )}">${escapeHtml(word)}</span>`;
    cursor = issue.offset + issue.length;
  }

  if (cursor < segmentEnd) {
    html += escapeHtml(text.slice(cursor, segmentEnd));
  }

  return html;
}

/**
 * Convierte el texto plano de la letra en HTML plano (sin bloques anidados, solo <span> y texto)
 * aplicando los colores exactos por tipo de etiqueta y subrayado ortográfico solo fuera de [...].
 */
function buildHighlightedHtml(
  text: string,
  tagMap: Map<string, SunoTagCategory>,
  spellIssues: SpellIssue[] = []
): string {
  if (!text) return '';

  const tokenRegex = /(\[[^\[\]\n]+\]|\([^()\n]+\))/g;
  let result = '';
  let lastIndex = 0;

  for (const match of text.matchAll(tokenRegex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      result += renderPlainSegmentWithSpelling(text, lastIndex, idx, spellIssues);
    }

    const token = match[0];
    if (token.startsWith('[')) {
      // Todo lo que está entre [...] se colorea según su tipo, mantiene tamaño fijo (.suno-metatag-token)
      // y NUNCA se marca como error ortográfico
      const category = resolveTagCategory(token, tagMap);
      const cls = CATEGORY_META[category]?.editorTextClass ?? 'text-[#e06c28] italic';
      result += `<span class="suno-metatag-token ${cls}" spellcheck="false">${escapeHtml(token)}</span>`;
    } else {
      // En (coros / segunda voz) sí permitimos subrayar ortografía en español
      const innerHtml = renderPlainSegmentWithSpelling(
        text,
        idx,
        idx + token.length,
        spellIssues
      );
      result += `<span class="text-slate-500 italic">${innerHtml}</span>`;
    }

    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    result += renderPlainSegmentWithSpelling(text, lastIndex, text.length, spellIssues);
  }

  if (text.endsWith('\n')) {
    result += '<br data-sentinel="true" />';
  }

  return result;
}

/**
 * Extrae el texto plano exacto del contenedor contentEditable ignorando el <br> centinela.
 */
function extractPlainText(root: HTMLElement): string {
  let out = '';
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.textContent ?? '';
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.tagName === 'BR') {
        if (el.dataset.sentinel === 'true') return;
        out += '\n';
        return;
      }
      const isBlock = el.tagName === 'DIV' || el.tagName === 'P';
      if (isBlock && out.length > 0 && !out.endsWith('\n')) {
        out += '\n';
      }
      el.childNodes.forEach(walk);
    }
  };
  root.childNodes.forEach(walk);
  return out.replace(/\r\n/g, '\n');
}

function getNodeTextLength(node: Node): number {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').length;
  }
  if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as HTMLElement;
    if (el.tagName === 'BR') {
      return el.dataset.sentinel === 'true' ? 0 : 1;
    }
    let sum = 0;
    el.childNodes.forEach((c) => {
      sum += getNodeTextLength(c);
    });
    return sum;
  }
  return 0;
}

/**
 * Mide el offset en caracteres planos de una posición (targetNode, targetOffset) dentro de `root`.
 */
function measureOffsetInRoot(root: HTMLElement, targetNode: Node, targetOffset: number): number {
  let total = 0;
  let found = false;

  const walk = (node: Node) => {
    if (found) return;

    if (node === targetNode) {
      if (node.nodeType === Node.TEXT_NODE) {
        total += targetOffset;
      } else {
        const children = node.childNodes;
        for (let i = 0; i < Math.min(targetOffset, children.length); i++) {
          const child = children[i];
          if (
            child.nodeType === Node.ELEMENT_NODE &&
            (child as HTMLElement).dataset.sentinel === 'true'
          ) {
            continue;
          }
          total += getNodeTextLength(child);
        }
      }
      found = true;
      return;
    }

    if (node.nodeType === Node.TEXT_NODE) {
      total += (node.textContent ?? '').length;
      return;
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.tagName === 'BR') {
        if (el.dataset.sentinel !== 'true') {
          total += 1;
        }
        return;
      }
      for (let i = 0; i < node.childNodes.length; i++) {
        walk(node.childNodes[i]);
        if (found) return;
      }
    }
  };

  walk(root);
  return total;
}

/**
 * Calcula los offsets de selección (start, end) en caracteres del texto plano.
 */
function getSelectionOffsets(root: HTMLElement): { start: number; end: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
    return null;
  }

  const start = measureOffsetInRoot(root, range.startContainer, range.startOffset);
  const end = measureOffsetInRoot(root, range.endContainer, range.endOffset);
  return { start: Math.min(start, end), end: Math.max(start, end) };
}

/**
 * Localiza el nodo DOM y offset exacto para un índice de carácter plano.
 */
function findDomPositionForOffset(
  root: HTMLElement,
  target: number
): { node: Node; offset: number } {
  let remaining = Math.max(0, target);
  let lastValidNode: Node = root;
  let lastValidOffset = 0;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  let current = walker.nextNode();

  while (current) {
    const len = (current.textContent ?? '').length;
    if (remaining <= len) {
      return { node: current, offset: remaining };
    }
    remaining -= len;
    lastValidNode = current;
    lastValidOffset = len;
    current = walker.nextNode();
  }

  const lastChild = root.lastChild;
  if (
    lastChild &&
    lastChild.nodeType === Node.ELEMENT_NODE &&
    (lastChild as HTMLElement).dataset.sentinel === 'true'
  ) {
    return { node: root, offset: root.childNodes.length - 1 };
  }

  return { node: lastValidNode, offset: lastValidOffset };
}

function restoreSelectionOffsets(root: HTMLElement, start: number, end: number) {
  const sel = window.getSelection();
  if (!sel) return;

  const startPos = findDomPositionForOffset(root, start);
  const endPos = findDomPositionForOffset(root, end);

  try {
    const range = document.createRange();
    range.setStart(startPos.node, startPos.offset);
    range.setEnd(endPos.node, endPos.offset);
    sel.removeAllRanges();
    sel.addRange(range);
  } catch {
    // Ignorar si el rango ya no es válido
  }
}

/**
 * Calcula la posición vertical (top en px relativo a `wrapper`) para una línea específica
 * incluso si las líneas anteriores tienen saltos de palabra automáticos.
 */
function measureLineTopPx(
  root: HTMLElement,
  wrapper: HTMLElement,
  value: string,
  lineIndex: number
): number {
  const lines = value.split('\n');
  const clampedLine = Math.max(0, Math.min(lineIndex, Math.max(0, lines.length - 1)));

  let charStart = 0;
  for (let i = 0; i < clampedLine; i++) {
    charStart += lines[i].length + 1;
  }

  const wrapperRect = wrapper.getBoundingClientRect();
  const lineText = lines[clampedLine] ?? '';

  try {
    const range = document.createRange();
    const startPos = findDomPositionForOffset(root, charStart);
    if (lineText.length > 0) {
      const endPos = findDomPositionForOffset(root, charStart + 1);
      range.setStart(startPos.node, startPos.offset);
      range.setEnd(endPos.node, endPos.offset);
    } else {
      range.setStart(startPos.node, startPos.offset);
      range.collapse(true);
    }

    const rects = range.getClientRects();
    const rect = rects.length > 0 ? rects[0] : range.getBoundingClientRect();
    if (rect && (rect.height > 0 || rect.top > 0)) {
      return Math.max(0, rect.top - wrapperRect.top);
    }
  } catch {
    // Fallback abajo
  }

  return clampedLine * 28;
}

/**
 * Detecta la línea (0-based) sobre la que el usuario hizo clic con el ratón.
 */
function getLineIndexFromPoint(
  root: HTMLElement,
  value: string,
  clientX: number,
  clientY: number
): number {
  let node: Node | null = null;
  let offset = 0;

  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };

  if (typeof doc.caretPositionFromPoint === 'function') {
    const pos = doc.caretPositionFromPoint(clientX, clientY);
    if (pos) {
      node = pos.offsetNode;
      offset = pos.offset;
    }
  } else if (typeof doc.caretRangeFromPoint === 'function') {
    const range = doc.caretRangeFromPoint(clientX, clientY);
    if (range) {
      node = range.startContainer;
      offset = range.startOffset;
    }
  }

  if (node && root.contains(node)) {
    const charOffset = measureOffsetInRoot(root, node, offset);
    const before = value.slice(0, Math.min(charOffset, value.length));
    return before.split('\n').length - 1;
  }

  // Fallback por coordenada vertical
  const rect = root.getBoundingClientRect();
  const relY = Math.max(0, clientY - rect.top);
  const approxLine = Math.floor(relY / 28);
  const maxLine = Math.max(0, value.split('\n').length - 1);
  return Math.min(approxLine, maxLine);
}

interface PositionedCloud {
  comment: StanzaComment;
  top: number;
}

export const ColoredLyricsEditor = forwardRef<ColoredLyricsEditorHandle, ColoredLyricsEditorProps>(
  function ColoredLyricsEditor(
    {
      value,
      onChange,
      allTags,
      comments = [],
      spellIssues = [],
      activeCommentId,
      onAltRightClickLine,
      onClickCommentCloud,
      placeholder,
      minHeightClass = 'min-h-[380px]',
      readOnly = false,
    },
    ref
  ) {
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const editorRef = useRef<HTMLDivElement | null>(null);
    const isComposingRef = useRef(false);
    const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);
    const lastKnownSelectionRef = useRef<{ start: number; end: number }>({
      start: value.length,
      end: value.length,
    });

    const [positionedClouds, setPositionedClouds] = useState<PositionedCloud[]>([]);
    const [layoutTick, setLayoutTick] = useState(0);

    // Historial sencillo para Ctrl+Z / Ctrl+Y
    const historyRef = useRef<string[]>([value]);
    const historyIndexRef = useRef<number>(0);

    const tagMap = useMemo(() => {
      const m = new Map<string, SunoTagCategory>();
      for (const t of allTags) {
        m.set(t.tagEn.trim().toLowerCase(), t.category);
      }
      return m;
    }, [allTags]);

    const pushHistory = useCallback((nextVal: string) => {
      const stack = historyRef.current;
      const idx = historyIndexRef.current;
      if (stack[idx] === nextVal) return;
      const trimmed = stack.slice(0, idx + 1);
      trimmed.push(nextVal);
      if (trimmed.length > 60) {
        trimmed.shift();
      }
      historyRef.current = trimmed;
      historyIndexRef.current = trimmed.length - 1;
    }, []);

    // Recalcular posición de nubecitas si cambia el ancho del editor
    useEffect(() => {
      const wrapper = wrapperRef.current;
      if (!wrapper || typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(() => {
        setLayoutTick((t) => t + 1);
      });
      ro.observe(wrapper);
      return () => ro.disconnect();
    }, []);

    // Sincronizar el HTML coloreado y luego calcular posiciones exactas de las nubecitas
    useLayoutEffect(() => {
      const el = editorRef.current;
      const wrapper = wrapperRef.current;
      if (!el || isComposingRef.current) return;

      const nextHtml = buildHighlightedHtml(value, tagMap, spellIssues);
      if (el.innerHTML !== nextHtml) {
        const isFocused = document.activeElement === el;
        const selToRestore =
          pendingSelectionRef.current ?? (isFocused ? getSelectionOffsets(el) : null);

        el.innerHTML = nextHtml;

        if (isFocused && selToRestore) {
          restoreSelectionOffsets(el, selToRestore.start, selToRestore.end);
          lastKnownSelectionRef.current = selToRestore;
        }
      } else if (pendingSelectionRef.current && document.activeElement === el) {
        restoreSelectionOffsets(
          el,
          pendingSelectionRef.current.start,
          pendingSelectionRef.current.end
        );
        lastKnownSelectionRef.current = pendingSelectionRef.current;
      }

      pendingSelectionRef.current = null;

      // Posicionar cada nubecita junto a su estrofa/línea
      if (wrapper && comments.length > 0) {
        const sorted = [...comments].sort((a, b) => a.lineIndex - b.lineIndex);
        const placed: PositionedCloud[] = [];
        let lastTop = -Infinity;

        for (const comment of sorted) {
          let top = measureLineTopPx(el, wrapper, value, comment.lineIndex);
          if (top - lastTop < 32) {
            top = lastTop + 32;
          }
          lastTop = top;
          placed.push({ comment, top });
        }
        setPositionedClouds(placed);
      } else {
        setPositionedClouds([]);
      }
    }, [value, tagMap, spellIssues, comments, layoutTick]);

    const captureSelection = useCallback(() => {
      const el = editorRef.current;
      if (!el) return;
      const offsets = getSelectionOffsets(el);
      if (offsets) {
        lastKnownSelectionRef.current = offsets;
      }
    }, []);

    useEffect(() => {
      const onSelectionChange = () => {
        const el = editorRef.current;
        if (el && document.activeElement === el) {
          captureSelection();
        }
      };
      document.addEventListener('selectionchange', onSelectionChange);
      return () => document.removeEventListener('selectionchange', onSelectionChange);
    }, [captureSelection]);

    const applyTextChange = useCallback(
      (nextValue: string, nextCursorStart: number, nextCursorEnd?: number) => {
        const end = nextCursorEnd ?? nextCursorStart;
        pendingSelectionRef.current = { start: nextCursorStart, end };
        lastKnownSelectionRef.current = { start: nextCursorStart, end };
        pushHistory(nextValue);
        onChange(nextValue);
      },
      [onChange, pushHistory]
    );

    useImperativeHandle(
      ref,
      () => ({
        focus: () => {
          editorRef.current?.focus();
        },
        insertAtCursor: (snippet: string, options?: { inline?: boolean }) => {
          if (readOnly) return;
          const el = editorRef.current;
          const current = value;
          const liveOffsets = el ? getSelectionOffsets(el) : null;
          const offsets = liveOffsets ?? lastKnownSelectionRef.current;

          const start = Math.min(offsets.start, current.length);
          const end = Math.min(offsets.end, current.length);
          const before = current.slice(0, start);
          const after = current.slice(end);

          let inserted = snippet;
          const isBracket = snippet.startsWith('[') && snippet.endsWith(']');

          if (options?.inline) {
            const needsSpaceBefore = before.length > 0 && !/[\s\n]$/.test(before);
            const needsSpaceAfter = after.length > 0 && !/^[\s\n.,;!?]/.test(after);
            inserted = `${needsSpaceBefore ? ' ' : ''}${snippet}${needsSpaceAfter ? ' ' : ''}`;
          } else if (isBracket) {
            const prefix = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
            const suffix = !after.startsWith('\n') ? '\n' : '';
            inserted = `${prefix}${snippet}${suffix}`;
          }

          const nextValue = `${before}${inserted}${after}`;
          const nextCursor = start + inserted.length;

          el?.focus();
          applyTextChange(nextValue, nextCursor);
        },
      }),
      [applyTextChange, readOnly, value]
    );

    const handleInput = () => {
      if (isComposingRef.current) return;
      const el = editorRef.current;
      if (!el) return;

      const offsets = getSelectionOffsets(el);
      const nextText = extractPlainText(el);

      if (offsets) {
        pendingSelectionRef.current = offsets;
        lastKnownSelectionRef.current = offsets;
      }

      pushHistory(nextText);
      onChange(nextText);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      const el = editorRef.current;
      if (!el || isComposingRef.current) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (historyIndexRef.current > 0) {
          e.preventDefault();
          historyIndexRef.current -= 1;
          const prev = historyRef.current[historyIndexRef.current];
          pendingSelectionRef.current = { start: prev.length, end: prev.length };
          onChange(prev);
        }
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        if (historyIndexRef.current < historyRef.current.length - 1) {
          e.preventDefault();
          historyIndexRef.current += 1;
          const next = historyRef.current[historyIndexRef.current];
          pendingSelectionRef.current = { start: next.length, end: next.length };
          onChange(next);
        }
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const offsets = getSelectionOffsets(el) ?? { start: value.length, end: value.length };
        const nextText = `${value.slice(0, offsets.start)}\n${value.slice(offsets.end)}`;
        applyTextChange(nextText, offsets.start + 1);
      }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const el = editorRef.current;
      const pasted = e.clipboardData.getData('text/plain').replace(/\r\n/g, '\n');
      const offsets = (el ? getSelectionOffsets(el) : null) ?? {
        start: value.length,
        end: value.length,
      };
      const nextText = `${value.slice(0, offsets.start)}${pasted}${value.slice(offsets.end)}`;
      applyTextChange(nextText, offsets.start + pasted.length);
    };

    // Activación exclusiva de comentarios con Alt + Clic derecho
    const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!e.altKey || !onAltRightClickLine) {
        return; // Clic derecho normal sin Alt: menú normal del navegador
      }
      e.preventDefault();
      e.stopPropagation();

      const el = editorRef.current;
      const lineIndex = el ? getLineIndexFromPoint(el, value, e.clientX, e.clientY) : 0;
      onAltRightClickLine({
        lineIndex,
        clientX: e.clientX,
        clientY: e.clientY,
      });
    };

    const isEmpty = value.length === 0;

    return (
      <div
        ref={wrapperRef}
        onContextMenu={handleContextMenu}
        className={`relative ${minHeightClass} pr-12`}
      >
        {isEmpty && placeholder && (
          <div
            aria-hidden="true"
            className="font-song pointer-events-none select-none absolute inset-0 pr-12 text-[15px] leading-7 text-stone-400 whitespace-pre-wrap"
          >
            {placeholder}
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable={!readOnly}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-readonly={readOnly || undefined}
          aria-label="Editor de letra y etiquetas para Suno"
          spellCheck={false}
          onInput={readOnly ? undefined : handleInput}
          onKeyDown={readOnly ? undefined : handleKeyDown}
          onPaste={readOnly ? undefined : handlePaste}
          onBlur={captureSelection}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
            if (!readOnly) handleInput();
          }}
          className={`lyric-editor-canvas w-full ${minHeightClass} text-stone-950 whitespace-pre-wrap break-words focus:outline-none caret-stone-900 ${
            readOnly ? 'cursor-default select-text' : ''
          }`}
        />

        {/* Columna derecha de nubecitas de comentarios */}
        {positionedClouds.length > 0 && (
          <div className="pointer-events-none absolute top-0 right-0 bottom-0 w-10">
            {positionedClouds.map(({ comment, top }) => {
              const isActive = activeCommentId === comment.id;
              return (
                <button
                  key={comment.id}
                  type="button"
                  style={{ top: `${Math.max(0, top - 2)}px` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClickCommentCloud?.(comment);
                  }}
                  title={`Ver comentario (${comment.stanzaLabel}): ${comment.text.slice(0, 80)}`}
                  className={`pointer-events-auto absolute right-0 w-8 h-8 rounded-full flex items-center justify-center transition shadow-xs border cursor-pointer group ${
                    isActive
                      ? 'bg-[#0095d5] text-white border-[#007fb8] scale-110 shadow-md ring-4 ring-sky-200'
                      : 'bg-sky-50 hover:bg-sky-100 text-[#0095d5] border-sky-200 hover:border-sky-400 hover:scale-105'
                  }`}
                >
                  <Cloud
                    className={`w-4 h-4 ${
                      isActive
                        ? 'fill-white/25 text-white'
                        : 'fill-sky-200/80 text-[#0095d5] group-hover:fill-sky-300/80'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);
