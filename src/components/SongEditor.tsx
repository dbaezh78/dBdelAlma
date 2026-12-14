import React, { useEffect, useMemo, useState } from 'react';
import {
  Save,
  Copy,
  Check,
  Sparkles,
  Languages,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  BookmarkPlus,
  ExternalLink,
  Wand2,
  Eye,
  FileText,
  Layers,
  Cloud,
  Plus,
  Minus,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Trash2,
  CopyPlus,
  X,
  SpellCheck,
  Loader2,
  CheckCheck,
  Ban,
  Lock,
  Users,
  CheckCircle2,
  Archive,
  Mic2,
} from 'lucide-react';
import type { SongDraft, SongStatus, StanzaComment, SunoTag, SunoTagCategory } from '../types';
import { CATEGORY_META, STYLE_PRESETS } from '../data/sunoCatalog';
import { inferCategory, parseLyricsTags } from '../utils/sunoInterpreter';
import { findStanzaForLine, syncCommentsOnLyricsChange } from '../utils/stanzaComments';
import {
  applyAllCorrections,
  applySingleCorrection,
  checkSpanishSpelling,
  loadIgnoredWords,
  saveIgnoredWord,
  type SpellIssue,
} from '../services/spellCheckService';
import {
  BASE_SECTION_TEMPLATES,
  getNextVerseNumber,
  parseSongSections,
  SECTION_KIND_STYLES,
  serializeSongSections,
  type SongSection,
} from '../utils/songSections';
import {
  ColoredLyricsEditor,
  type ColoredLyricsEditorHandle,
} from './ColoredLyricsEditor';
import {
  AltContextMenu,
  CloudCommentModal,
  type AltContextMenuState,
  type CommentModalState,
} from './StanzaCommentOverlay';
import { LyricFontDropdown } from './LyricFontDropdown';
import { KaraokeSyncPanel } from './KaraokeSyncPanel';

interface SongEditorProps {
  songKey: string;
  draft: SongDraft;
  onChange: (updated: SongDraft) => void;
  onSave: () => Promise<void>;
  saving: boolean;
  hasUnsavedChanges: boolean;
  isNewSong: boolean;
  isReadOnlyForeignSong?: boolean;
  songAuthorName?: string;
  songAuthorEmail?: string;
  onDuplicateAsMyCopy?: () => Promise<void>;
  duplicatingCopy?: boolean;
  lyricFontLabel?: string;
  lyricFontSize?: number;
  onChangeLyricFontSize?: (size: number) => void;
  onChangeLyricFontFamily?: (fontName: string) => void;
  onResetLyricFontFamily?: () => void;
  userEmail: string;
  editorRef: React.RefObject<ColoredLyricsEditorHandle | null>;
  allTags: SunoTag[];
  onQuickInsertText: (text: string, options?: { inline?: boolean }) => void;
  onSaveDetectedTagAsCustom: (payload: {
    tagEn: string;
    labelEs: string;
    descriptionEs: string;
    category: SunoTagCategory;
  }) => void;
  leftPanelOpen?: boolean;
  rightPanelOpen?: boolean;
  onOpenIdeasModal?: () => void;
  pendingIdeasCount?: number;
  openDetailsSignal?: number;
}

const QUICK_TEMPLATE = `[Intro]
[Bachata Requinto Guitar]
[Crisp Bongo Rhythm]

[Verse 1]
[Crystal-clear, velvety Dominican tenor vocal, deliberate galante phrasing with clean pauses at every line break, bright Cibao nasal resonance and controlled vibrato]
Ya terminamos la cena. [pause]
La noche sigue serena. [beat rest]
todavía queda en tu boca el sabor,
de la bebida del vino mi amor.

[Pre-Chorus]
[Build Up]
Prepara la emoción antes del coro...

[Chorus]
[Rich Vocal Harmonies]
Aquí va el coro principal que todos recordarán (mi amor)...

[Verse 2]
[Velvety Dominican tenor vocal, soft and intimate]
Sigue contando la historia en este segundo verso...

[Instrumental Interlude]
[Melodic Bachata Requinto Guitar Solo]
[Bongo and Metallic Güira Groove]

[Outro]
[Soft and Intimate]
[Fade Out]
[End]`;

const VERSE_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const SongEditor: React.FC<SongEditorProps> = ({
  songKey,
  draft,
  onChange,
  onSave,
  saving,
  hasUnsavedChanges,
  isNewSong,
  isReadOnlyForeignSong = false,
  songAuthorName = '',
  songAuthorEmail = '',
  onDuplicateAsMyCopy,
  duplicatingCopy = false,
  lyricFontLabel = 'MV Boli',
  lyricFontSize = 17,
  onChangeLyricFontSize,
  onChangeLyricFontFamily,
  onResetLyricFontFamily,
  userEmail,
  editorRef,
  allTags,
  onQuickInsertText,
  onSaveDetectedTagAsCustom,
  leftPanelOpen = true,
  rightPanelOpen = true,
  onOpenIdeasModal,
  pendingIdeasCount = 0,
  openDetailsSignal = 0,
}) => {
  const [copiedLyrics, setCopiedLyrics] = useState(false);
  const [copiedStyle, setCopiedStyle] = useState(false);
  const [showStylePresets, setShowStylePresets] = useState(false);
  const [showExtraDetails, setShowExtraDetails] = useState(false);
  const [fontSizeInput, setFontSizeInput] = useState(String(lyricFontSize));

  useEffect(() => {
    setFontSizeInput(String(lyricFontSize));
  }, [lyricFontSize]);

  const applyLyricFontSize = (nextSize: number) => {
    const clamped = Math.max(12, Math.min(36, Math.round(nextSize)));
    setFontSizeInput(String(clamped));
    onChangeLyricFontSize?.(clamped);
  };

  const commitFontSizeInput = () => {
    const parsed = Number(fontSizeInput);
    if (Number.isFinite(parsed) && fontSizeInput.trim() !== '') {
      applyLyricFontSize(parsed);
    } else {
      setFontSizeInput(String(lyricFontSize));
    }
  };

  useEffect(() => {
    if (openDetailsSignal > 0) {
      setShowExtraDetails(true);
    }
  }, [openDetailsSignal]);
  const [viewMode, setViewMode] = useState<'sections' | 'full' | 'annotated' | 'karaoke'>(
    'sections'
  );
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [showAddSectionPicker, setShowAddSectionPicker] = useState(false);

  const [contextMenu, setContextMenu] = useState<AltContextMenuState | null>(null);
  const [commentModal, setCommentModal] = useState<CommentModalState | null>(null);

  // Estado del corrector ortográfico en español (API LanguageTool, ignora todo entre [...])
  const [spellChecking, setSpellChecking] = useState(false);
  const [spellCheckedLyrics, setSpellCheckedLyrics] = useState<string | null>(null);
  const [spellIssues, setSpellIssues] = useState<SpellIssue[]>([]);
  const [spellError, setSpellError] = useState<string | null>(null);
  const [showSpellPanel, setShowSpellPanel] = useState(false);
  const [ignoredWords, setIgnoredWords] = useState<string[]>(() => loadIgnoredWords());

  const isSpellUpToDate = spellCheckedLyrics !== null && spellCheckedLyrics === draft.lyrics;
  const visibleSpellIssues = isSpellUpToDate ? spellIssues : [];

  const handleRunSpellCheck = async () => {
    setSpellError(null);
    setSpellChecking(true);
    setShowSpellPanel(true);
    try {
      const found = await checkSpanishSpelling(draft.lyrics, ignoredWords);
      setSpellIssues(found);
      setSpellCheckedLyrics(draft.lyrics);
    } catch (err) {
      setSpellError(
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con el corrector ortográfico.'
      );
    } finally {
      setSpellChecking(false);
    }
  };

  const handleApplySpellFix = (issue: SpellIssue, replacement: string) => {
    const { nextLyrics, nextIssues } = applySingleCorrection(
      draft.lyrics,
      visibleSpellIssues,
      issue,
      replacement
    );
    handleLyricsChange(nextLyrics);
    setSpellIssues(nextIssues);
    setSpellCheckedLyrics(nextLyrics);
  };

  const handleApplyAllSpellFixes = () => {
    const { nextLyrics, remainingIssues } = applyAllCorrections(
      draft.lyrics,
      visibleSpellIssues
    );
    handleLyricsChange(nextLyrics);
    setSpellIssues(remainingIssues);
    setSpellCheckedLyrics(nextLyrics);
  };

  const handleIgnoreSpellWord = (word: string) => {
    const nextIgnored = saveIgnoredWord(word);
    setIgnoredWords(nextIgnored);
    const normalized = word.trim().toLowerCase();
    setSpellIssues((prev) =>
      prev.filter((item) => item.word.trim().toLowerCase() !== normalized)
    );
  };

  const sections = useMemo(() => parseSongSections(draft.lyrics), [draft.lyrics]);

  // Mantener activeSectionIdx dentro de rango cuando cambia de canción o se eliminan secciones
  useEffect(() => {
    if (sections.length === 0) {
      setActiveSectionIdx(0);
    } else if (activeSectionIdx >= sections.length) {
      setActiveSectionIdx(sections.length - 1);
    }
  }, [sections.length, activeSectionIdx]);

  const activeSection: SongSection | null =
    sections.length > 0 ? sections[Math.min(activeSectionIdx, sections.length - 1)] : null;

  const nextSuggestedVerse = useMemo(() => getNextVerseNumber(sections), [sections]);

  const usedVerseNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const s of sections) {
      const m = s.header.match(/^\[(?:verse|verso)\s*(\d+)\]$/i);
      if (m) set.add(Number(m[1]));
    }
    return set;
  }, [sections]);

  const detectedTags = useMemo(
    () => parseLyricsTags(draft.lyrics, allTags),
    [draft.lyrics, allTags]
  );

  const tagCategoryMap = useMemo(() => {
    const m = new Map<string, SunoTagCategory>();
    for (const t of allTags) {
      m.set(t.tagEn.trim().toLowerCase(), t.category);
    }
    return m;
  }, [allTags]);

  const lyricsCharCount = draft.lyrics.length;
  const styleCharCount = draft.stylePrompt.length;

  const handleLyricsChange = (nextLyrics: string) => {
    const syncedComments = syncCommentsOnLyricsChange(
      draft.lyrics,
      nextLyrics,
      draft.stanzaComments
    );
    onChange({
      ...draft,
      lyrics: nextLyrics,
      stanzaComments: syncedComments,
    });
  };

  // Actualizar solo el cuerpo de la sección activa manteniendo el resto de la canción intacto
  const handleActiveSectionBodyChange = (nextBody: string) => {
    if (!activeSection) {
      handleLyricsChange(nextBody);
      return;
    }
    const nextSections = sections.map((sec, idx) =>
      idx === activeSection.index
        ? { header: sec.header, body: nextBody }
        : { header: sec.header, body: sec.body }
    );
    const nextLyrics = serializeSongSections(nextSections);
    handleLyricsChange(nextLyrics);
  };

  const handleAddSection = (headerEn: string) => {
    const nextSections = [
      ...sections.map((s) => ({ header: s.header, body: s.body })),
      { header: headerEn, body: '' },
    ];
    const nextLyrics = serializeSongSections(nextSections);
    handleLyricsChange(nextLyrics);
    setActiveSectionIdx(nextSections.length - 1);
    setShowAddSectionPicker(false);
    setViewMode('sections');
    requestAnimationFrame(() => {
      editorRef.current?.focus();
    });
  };

  const handleMoveSection = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    const copy = sections.map((s) => ({ header: s.header, body: s.body }));
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    const nextLyrics = serializeSongSections(copy);
    handleLyricsChange(nextLyrics);
    setActiveSectionIdx(targetIdx);
  };

  const handleDuplicateSection = (index: number) => {
    const sec = sections[index];
    if (!sec) return;
    const copy = sections.map((s) => ({ header: s.header, body: s.body }));
    copy.splice(index + 1, 0, { header: sec.header, body: sec.body });
    const nextLyrics = serializeSongSections(copy);
    handleLyricsChange(nextLyrics);
    setActiveSectionIdx(index + 1);
  };

  const handleDeleteSection = (index: number) => {
    const sec = sections[index];
    if (!sec) return;
    if (
      sec.body.trim() &&
      !window.confirm(`¿Eliminar la sección "${sec.labelEs}" y todo su texto?`)
    ) {
      return;
    }
    const copy = sections
      .filter((_, idx) => idx !== index)
      .map((s) => ({ header: s.header, body: s.body }));
    const nextLyrics = serializeSongSections(copy);
    handleLyricsChange(nextLyrics);
    setActiveSectionIdx(Math.max(0, index - 1));
  };

  // Comentarios pertenecientes a la sección activa (mapeados a línea local para las nubecitas)
  const activeSectionHeaderComments = useMemo(() => {
    if (!activeSection || !activeSection.header) return [];
    return draft.stanzaComments.filter((c) => c.lineIndex === activeSection.startLine);
  }, [activeSection, draft.stanzaComments]);

  const activeSectionBodyComments = useMemo(() => {
    if (!activeSection) return [];
    const minLine = activeSection.bodyStartLine;
    const maxLine = activeSection.endLine;
    return draft.stanzaComments
      .filter((c) => c.lineIndex >= minLine && c.lineIndex <= maxLine)
      .map((c) => ({
        ...c,
        lineIndex: Math.max(0, c.lineIndex - minLine),
      }));
  }, [activeSection, draft.stanzaComments]);

  // Mapear errores ortográficos globales al rango de caracteres del cuerpo de la sección activa
  const activeSectionSpellIssues = useMemo(() => {
    if (!activeSection || visibleSpellIssues.length === 0) return [];
    const lines = draft.lyrics.split('\n');
    let bodyCharStart = 0;
    for (let i = 0; i < Math.min(activeSection.bodyStartLine, lines.length); i++) {
      bodyCharStart += lines[i].length + 1;
    }
    const bodyCharEnd = bodyCharStart + activeSection.body.length;

    return visibleSpellIssues
      .filter((item) => item.offset >= bodyCharStart && item.offset + item.length <= bodyCharEnd)
      .map((item) => ({
        ...item,
        offset: item.offset - bodyCharStart,
      }));
  }, [activeSection, draft.lyrics, visibleSpellIssues]);

  const sectionHasComments = (sec: SongSection) =>
    draft.stanzaComments.some(
      (c) => c.lineIndex >= sec.startLine && c.lineIndex <= sec.endLine
    );

  const handleAltRightClickLine = (info: {
    lineIndex: number;
    clientX: number;
    clientY: number;
  }) => {
    const target = findStanzaForLine(draft.lyrics, info.lineIndex);
    const existingStanzaComment =
      draft.stanzaComments.find((c) => c.lineIndex === target.stanzaStartLine) ?? null;
    const existingLineComment =
      draft.stanzaComments.find((c) => c.lineIndex === target.clickedLine) ?? null;

    setContextMenu({
      clientX: info.clientX,
      clientY: info.clientY,
      target,
      existingStanzaComment,
      existingLineComment,
    });
  };

  const openCreateComment = (lineIndex: number, stanzaLabel: string, anchorText: string) => {
    setCommentModal({
      mode: 'create',
      lineIndex,
      stanzaLabel,
      anchorText,
      text: '',
    });
  };

  const openViewComment = (comment: StanzaComment) => {
    // Asegurar que abrimos la versión con el lineIndex global original
    const original = draft.stanzaComments.find((c) => c.id === comment.id) ?? comment;
    setCommentModal({
      mode: 'view',
      commentId: original.id,
      lineIndex: original.lineIndex,
      stanzaLabel: original.stanzaLabel,
      anchorText: original.anchorText,
      text: original.text,
      authorEmail: original.authorEmail,
      updatedAtMs: original.updatedAtMs,
    });
  };

  const openEditComment = (comment: StanzaComment) => {
    const original = draft.stanzaComments.find((c) => c.id === comment.id) ?? comment;
    setCommentModal({
      mode: 'edit',
      commentId: original.id,
      lineIndex: original.lineIndex,
      stanzaLabel: original.stanzaLabel,
      anchorText: original.anchorText,
      text: original.text,
      authorEmail: original.authorEmail,
      updatedAtMs: original.updatedAtMs,
    });
  };

  const handleSubmitComment = (text: string) => {
    if (!commentModal) return;
    const now = Date.now();

    if (commentModal.mode === 'create') {
      const newComment: StanzaComment = {
        id: `c_${now}_${Math.random().toString(36).slice(2, 8)}`,
        lineIndex: commentModal.lineIndex,
        stanzaLabel: commentModal.stanzaLabel.slice(0, 120),
        anchorText: commentModal.anchorText.slice(0, 300),
        text: text.slice(0, 2000),
        authorEmail: userEmail,
        updatedAtMs: now,
      };
      onChange({
        ...draft,
        stanzaComments: [...draft.stanzaComments, newComment].slice(0, 30),
      });
    } else if (commentModal.mode === 'edit' && commentModal.commentId) {
      onChange({
        ...draft,
        stanzaComments: draft.stanzaComments.map((c) =>
          c.id === commentModal.commentId
            ? { ...c, text: text.slice(0, 2000), authorEmail: userEmail, updatedAtMs: now }
            : c
        ),
      });
    }

    setCommentModal(null);
  };

  const handleDeleteComment = (commentId: string) => {
    onChange({
      ...draft,
      stanzaComments: draft.stanzaComments.filter((c) => c.id !== commentId),
    });
    if (commentModal?.commentId === commentId) {
      setCommentModal(null);
    }
  };

  const copyToClipboard = async (text: string, type: 'lyrics' | 'style') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'lyrics') {
        setCopiedLyrics(true);
        setTimeout(() => setCopiedLyrics(false), 2000);
      } else {
        setCopiedStyle(true);
        setTimeout(() => setCopiedStyle(false), 2000);
      }
    } catch {
      // Fallback ignored silently
    }
  };

  const appendStylePreset = (styleEn: string, labelEs: string) => {
    const current = draft.stylePrompt.trim();
    const updatedPrompt = current ? `${current}, ${styleEn}` : styleEn;
    const currentNotes = draft.styleNotes.trim();
    const updatedNotes = currentNotes ? `${currentNotes} • ${labelEs}` : labelEs;
    onChange({
      ...draft,
      stylePrompt: updatedPrompt,
      styleNotes: updatedNotes,
    });
  };

  const handleLoadTemplate = () => {
    if (
      draft.lyrics.trim() &&
      !window.confirm('¿Reemplazar el borrador actual con la plantilla de ejemplo para Suno?')
    ) {
      return;
    }
    onChange({
      ...draft,
      title: draft.title || 'Mi Bachata del Alma',
      stylePrompt:
        draft.stylePrompt ||
        'Traditional Dominican Bachata, warm requinto guitar, crisp bongo, metallic güira, deep bass groove, crystal-clear velvety Dominican tenor vocal, 122 BPM',
      styleNotes:
        draft.styleNotes ||
        'Bachata Romántica Dominicana • Voz Tenor Dominicano Galante',
      lyrics: QUICK_TEMPLATE,
      stanzaComments: [],
    });
    setActiveSectionIdx(1); // Abrir directo en [Verse 1]
  };

  const renderColoredInlineLine = (line: string) => {
    const parts = line.split(/(\[[^\[\]\n]+\]|\([^()\n]+\))/g);
    return parts.map((part, idx) => {
      if (part.startsWith('[') && part.endsWith(']')) {
        const cat =
          tagCategoryMap.get(part.trim().toLowerCase()) ??
          inferCategory(part.slice(1, -1).trim());
        const cls = CATEGORY_META[cat]?.editorTextClass ?? 'text-[#e06c28] italic';
        return (
          <span key={idx} className={`suno-metatag-token ${cls}`}>
            {part}
          </span>
        );
      }
      if (part.startsWith('(') && part.endsWith(')')) {
        return (
          <span key={idx} className="text-slate-500 italic">
            {part}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <main className="flex-1 min-w-0 flex flex-col h-full overflow-hidden bg-stone-100/70">
      {/* Top Action Bar */}
      <div className="bg-white border-b border-stone-200/90 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-[220px]">
          <input
            type="text"
            value={draft.title}
            readOnly={isReadOnlyForeignSong}
            onChange={(e) => {
              if (isReadOnlyForeignSong) return;
              onChange({ ...draft, title: e.target.value });
            }}
            placeholder="Título de tu canción..."
            className="text-lg font-extrabold text-stone-900 bg-transparent border-b-2 border-transparent hover:border-stone-200 focus:border-amber-500 focus:outline-none py-0.5 flex-1 min-w-0 placeholder:text-stone-400 transition read-only:cursor-default"
          />

          <div className="relative flex items-center shrink-0">
            <span className="pointer-events-none absolute left-2.5 flex items-center">
              {draft.status === 'archivada' ? (
                <Archive className="w-3.5 h-3.5 text-slate-500" />
              ) : draft.status === 'finalizada' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              ) : draft.status === 'en_suno' ? (
                <Sparkles className="w-3.5 h-3.5 text-amber-800" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-stone-500" />
              )}
            </span>
            <select
              value={draft.status}
              disabled={isReadOnlyForeignSong}
              aria-label="Estado de la canción"
              onChange={(e) => onChange({ ...draft, status: e.target.value as SongStatus })}
              className="text-xs font-semibold pl-7 pr-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500/30 cursor-pointer disabled:opacity-70 disabled:cursor-default"
            >
              <option value="borrador">Borrador</option>
              <option value="en_suno">En Suno</option>
              <option value="finalizada">Finalizada</option>
              <option value="archivada">Archivada</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => copyToClipboard(draft.lyrics, 'lyrics')}
            disabled={!draft.lyrics.trim()}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 disabled:opacity-40 text-stone-700 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
            title="Copia tu letra completa con las etiquetas en inglés lista para pegar en Suno"
          >
            {copiedLyrics ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                ¡Letra copiada!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copiar para Suno
              </>
            )}
          </button>

          {isReadOnlyForeignSong ? (
            <button
              type="button"
              onClick={onDuplicateAsMyCopy}
              disabled={duplicatingCopy || saving}
              className="px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white"
              title="Crea tu propia copia editable sin modificar el original del autor"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              {duplicatingCopy ? 'Creando copia...' : 'Editar como mi copia'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className={`px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer ${
                hasUnsavedChanges || isNewSong
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-stone-900 hover:bg-stone-800 text-white'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              {saving
                ? 'Guardando...'
                : hasUnsavedChanges || isNewSong
                ? 'Guardar canción'
                : 'Guardado'}
            </button>
          )}
        </div>
      </div>

      {/* Banner de protección cuando se visualiza la canción de otro miembro de la familia */}
      {isReadOnlyForeignSong && (
        <div className="bg-sky-50 border-b border-sky-200 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-sky-100 border border-sky-200 text-[#007fb8] flex items-center justify-center shrink-0">
              <Lock className="w-3.5 h-3.5" />
            </span>
            <div className="text-xs leading-snug min-w-0">
              <p className="font-bold text-stone-900 flex items-center gap-1.5 flex-wrap">
                <Users className="w-3.5 h-3.5 text-[#0095d5] shrink-0" />
                <span>
                  Canción de {songAuthorName || songAuthorEmail || 'otro miembro de la familia'}
                </span>
                {songAuthorEmail && (
                  <span className="font-mono text-[10.5px] font-normal text-stone-500">
                    ({songAuthorEmail})
                  </span>
                )}
              </p>
              <p className="text-[11px] text-stone-600">
                Modo solo lectura para proteger la versión original. Haz clic en{' '}
                <strong>Editar como mi copia</strong> para crear tu propia versión editable.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDuplicateAsMyCopy}
            disabled={duplicatingCopy || saving}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <CopyPlus className="w-3.5 h-3.5" />
            {duplicatingCopy ? 'Creando copia...' : 'Editar como mi copia'}
          </button>
        </div>
      )}

      {/* Scrollable Document Area */}
      <div
        className={`flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 transition-[padding] duration-200 ${
          !leftPanelOpen ? 'lg:pl-11' : ''
        } ${!rightPanelOpen ? 'lg:pr-11' : ''}`}
      >
        <div className="w-full space-y-4">
          {/* STYLE OF MUSIC CARD */}
          <section className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-bold text-stone-900">
                    Estilo Musical para Suno{' '}
                    <span className="font-normal text-stone-500">(Campo "Style of Music")</span>
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Mejor en inglés para que Suno acierte género, instrumentos y timbre de voz.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!isReadOnlyForeignSong && (
                  <button
                    type="button"
                    onClick={() => setShowStylePresets((v) => !v)}
                    className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Elegir en español
                    {showStylePresets ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => copyToClipboard(draft.stylePrompt, 'style')}
                  disabled={!draft.stylePrompt.trim()}
                  className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 disabled:opacity-40 text-stone-700 transition flex items-center gap-1 cursor-pointer"
                >
                  {copiedStyle ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copiar estilo
                    </>
                  )}
                </button>
              </div>
            </div>

            {showStylePresets && (
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-2">
                <p className="text-[11px] font-semibold text-stone-600">
                  Haz clic en uno o varios estilos en español para agregarlos automáticamente en
                  inglés:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {STYLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => appendStylePreset(preset.styleEn, preset.labelEs)}
                      className="text-left p-2.5 rounded-xl bg-white hover:bg-amber-50 border border-stone-200 hover:border-amber-300 transition cursor-pointer"
                    >
                      <p className="text-xs font-bold text-stone-900">{preset.labelEs}</p>
                      <p className="text-[11px] text-stone-500 mt-0.5">{preset.descriptionEs}</p>
                      <p className="text-[10px] font-mono text-amber-800 mt-1 line-clamp-1">
                        + {preset.styleEn}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <textarea
                rows={2}
                value={draft.stylePrompt}
                readOnly={isReadOnlyForeignSong}
                onChange={(e) => {
                  if (isReadOnlyForeignSong) return;
                  onChange({ ...draft, stylePrompt: e.target.value });
                }}
                placeholder="Ej: Traditional Dominican Bachata, warm requinto guitar, crisp bongo, metallic güira, velvety Dominican tenor vocal, 120 BPM"
                className="w-full px-3.5 py-2.5 text-xs font-mono bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 focus:bg-white transition read-only:opacity-85 read-only:cursor-default"
              />
              <div className="flex items-center justify-between text-[11px] text-stone-400">
                <span>
                  {draft.styleNotes ? (
                    <span className="text-stone-600">
                      <strong className="text-stone-700">En español:</strong> {draft.styleNotes}
                    </span>
                  ) : (
                    'Tip: Separa género, instrumentos, voz y velocidad con comas.'
                  )}
                </span>
                <span className={styleCharCount > 1000 ? 'text-rose-600 font-semibold' : ''}>
                  {styleCharCount} / 1000 car.
                </span>
              </div>
            </div>

            {/* Extra Details Accordion */}
            <div className="pt-1 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setShowExtraDetails((v) => !v)}
                className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 flex items-center gap-1 cursor-pointer"
              >
                {showExtraDetails ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                Detalles opcionales (Qué evitar en Suno, enlace de Suno, notas personales)
              </button>

              {showExtraDetails && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Qué evitar (Exclude Styles en Suno)
                    </label>
                    <input
                      type="text"
                      value={draft.excludeStyles}
                      readOnly={isReadOnlyForeignSong}
                      onChange={(e) => {
                        if (isReadOnlyForeignSong) return;
                        onChange({ ...draft, excludeStyles: e.target.value });
                      }}
                      placeholder="Ej: autotune, fast rap, heavy metal, female vocal"
                      className="w-full px-3 py-2 text-xs font-mono bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Enlace de la canción en Suno (Opcional)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="url"
                        value={draft.sunoUrl}
                        readOnly={isReadOnlyForeignSong}
                        onChange={(e) => {
                          if (isReadOnlyForeignSong) return;
                          onChange({ ...draft, sunoUrl: e.target.value });
                        }}
                        placeholder="https://suno.com/song/..."
                        className="flex-1 px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                      />
                      {draft.sunoUrl.startsWith('http') && (
                        <a
                          href={draft.sunoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 flex items-center"
                          title="Abrir en Suno"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Notas personales o significado en español
                    </label>
                    <textarea
                      rows={2}
                      value={draft.notes}
                      readOnly={isReadOnlyForeignSong}
                      onChange={(e) => {
                        if (isReadOnlyForeignSong) return;
                        onChange({ ...draft, notes: e.target.value });
                      }}
                      placeholder="Anota aquí ideas, dedicatoria, qué versión de Suno te gustó más..."
                      className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* MAIN WORD PROCESSOR / LYRICS SHEET */}
          <section className="bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden">
            {/* Document Toolbar: 3 clear views + quick inserts */}
            <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="inline-flex rounded-xl bg-stone-200/70 p-0.5 mr-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('sections')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      viewMode === 'sections'
                        ? 'bg-white text-stone-900 shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                    title="Edita cada parte de la canción por separado (Verso 1, Coro, Pre-Coro...)"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#0095d5]" />
                    Por secciones ({sections.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('full')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      viewMode === 'full'
                        ? 'bg-white text-stone-900 shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                    title="Ver y editar toda la canción completa junta"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    Canción completa
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('annotated')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      viewMode === 'annotated'
                        ? 'bg-white text-stone-900 shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                    title="Ver toda la canción con el sentido en español de cada etiqueta"
                  >
                    <Eye className="w-3.5 h-3.5 text-violet-600" />
                    Vista con sentido ({detectedTags.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('karaoke')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      viewMode === 'karaoke'
                        ? 'bg-white text-stone-900 shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                    title="Adjuntar audio MP3/WAV, sincronizar línea por línea (.LRC/.SRT) y cantar en Modo Karaoke"
                  >
                    <Mic2 className="w-3.5 h-3.5 text-rose-600" />
                    Karaoke y Sincronizar Audio
                  </button>
                </div>

                {viewMode !== 'annotated' && viewMode !== 'karaoke' && !isReadOnlyForeignSong && (
                  <>
                    <button
                      type="button"
                      onClick={() => onQuickInsertText('[pause]', { inline: true })}
                      className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-white border border-violet-200 hover:border-violet-400 hover:bg-violet-50 text-violet-700 transition cursor-pointer"
                      title="Inserta [pause] en la misma línea"
                    >
                      + [pause]
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickInsertText('[beat rest]', { inline: true })}
                      className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-white border border-violet-200 hover:border-violet-400 hover:bg-violet-50 text-violet-700 transition cursor-pointer"
                      title="Inserta [beat rest] en la misma línea"
                    >
                      + [beat rest]
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickInsertText('(coro aquí)', { inline: true })}
                      className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-white border border-stone-200 hover:border-slate-400 hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                      title="Lo que va entre paréntesis sí se canta como segunda voz o eco"
                    >
                      + (Coro)
                    </button>
                  </>
                )}
              </div>

              {!isReadOnlyForeignSong && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={handleRunSpellCheck}
                    disabled={spellChecking || !draft.lyrics.trim()}
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border transition flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${
                      isSpellUpToDate && visibleSpellIssues.length > 0
                        ? 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
                        : isSpellUpToDate && visibleSpellIssues.length === 0
                        ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                        : 'bg-white hover:bg-rose-50/70 border-stone-200 hover:border-rose-300 text-stone-700'
                    }`}
                    title="Revisa ortografía y tildes en español ignorando todo lo que está entre [corchetes]"
                  >
                    {spellChecking ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                        Revisando ES...
                      </>
                    ) : isSpellUpToDate && visibleSpellIssues.length > 0 ? (
                      <>
                        <SpellCheck className="w-3.5 h-3.5 text-rose-600" />
                        Ortografía ES ({visibleSpellIssues.length})
                      </>
                    ) : isSpellUpToDate && visibleSpellIssues.length === 0 ? (
                      <>
                        <SpellCheck className="w-3.5 h-3.5 text-emerald-600" />
                        Ortografía OK ✓
                      </>
                    ) : (
                      <>
                        <SpellCheck className="w-3.5 h-3.5 text-rose-600" />
                        Revisar español
                      </>
                    )}
                  </button>

                  {onOpenIdeasModal && (
                    <button
                      type="button"
                      onClick={onOpenIdeasModal}
                      className="text-[11px] font-semibold text-stone-700 hover:text-amber-900 flex items-center gap-1 px-2 py-1 rounded-lg border border-stone-200 bg-white hover:bg-amber-50 hover:border-amber-300 transition cursor-pointer"
                      title="Abrir lista de ideas de canciones por trabajar (.TXT)"
                    >
                      <FileText className="w-3.5 h-3.5 text-amber-600" />
                      Lista de Ideas (.TXT)
                      {pendingIdeasCount > 0 && (
                        <span className="px-1.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-mono">
                          {pendingIdeasCount}
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLoadTemplate}
                    className="text-[11px] font-semibold text-amber-800 hover:text-amber-950 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-amber-100/70 transition cursor-pointer"
                    title="Carga una canción de ejemplo con tus colores y secciones"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Plantilla de ejemplo
                  </button>
                </div>
              )}
            </div>

            {/* Panel del Corrector Ortográfico en Español (ignora todo lo que está entre [...]) */}
            {showSpellPanel && (
              <div className="px-4 py-3 bg-rose-50/50 border-b border-rose-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <SpellCheck className="w-4 h-4 text-rose-600 shrink-0" />
                    <div>
                      <p className="text-xs font-extrabold text-stone-900">
                        Corrector en español{' '}
                        <span className="font-normal text-stone-500">
                          (ignora automáticamente todo lo que está entre <code className="font-mono">[...]</code>)
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isSpellUpToDate && !spellChecking && (
                      <button
                        type="button"
                        onClick={handleRunSpellCheck}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-white transition cursor-pointer"
                      >
                        Volver a revisar
                      </button>
                    )}
                    {isSpellUpToDate &&
                      visibleSpellIssues.some((i) => i.replacements.length > 0) && (
                        <button
                          type="button"
                          onClick={handleApplyAllSpellFixes}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1 cursor-pointer shadow-2xs"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Corregir todas
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => setShowSpellPanel(false)}
                      className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-white/80 cursor-pointer"
                      aria-label="Cerrar panel de ortografía"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {spellError && (
                  <div className="rounded-xl bg-rose-100/80 border border-rose-200 px-3 py-2 text-xs text-rose-900">
                    {spellError}
                  </div>
                )}

                {spellChecking ? (
                  <div className="flex items-center gap-2 text-xs text-stone-600 py-1">
                    <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                    Analizando tu letra en español...
                  </div>
                ) : !isSpellUpToDate ? (
                  <p className="text-xs text-stone-600">
                    Editaste la letra desde la última revisión. Haz clic en{' '}
                    <strong>Volver a revisar</strong> para comprobar el texto actualizado.
                  </p>
                ) : visibleSpellIssues.length === 0 ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 font-semibold flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    ¡Excelente! No se encontraron errores de ortografía ni tildes faltantes en tu
                    letra en español.
                  </div>
                ) : (
                  <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                    {visibleSpellIssues.map((issue) => (
                      <div
                        key={issue.id}
                        className="rounded-xl bg-white border border-rose-200/80 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-100 text-stone-600">
                              Línea {issue.lineNumber}
                            </span>
                            <span className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md line-through decoration-rose-400">
                              {issue.word}
                            </span>
                            <span className="text-[11px] text-stone-600">{issue.message}</span>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {issue.replacements.length > 0 ? (
                              <>
                                <span className="text-[10px] font-semibold text-stone-400">
                                  Cambiar a:
                                </span>
                                {issue.replacements.map((rep) => (
                                  <button
                                    key={rep}
                                    type="button"
                                    onClick={() => handleApplySpellFix(issue, rep)}
                                    className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 transition cursor-pointer"
                                  >
                                    {rep}
                                  </button>
                                ))}
                              </>
                            ) : (
                              <span className="text-[11px] text-stone-400 italic">
                                Sin sugerencia automática
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleIgnoreSpellWord(issue.word)}
                          className="shrink-0 self-start sm:self-center text-[11px] font-semibold px-2 py-1 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-100 flex items-center gap-1 cursor-pointer"
                          title={`No volver a marcar "${issue.word}" (útil para palabras dominicanas o artísticas)`}
                        >
                          <Ban className="w-3 h-3" />
                          Ignorar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Color Legend Bar + Alt+Right-Click hint */}
            <div className="px-5 py-2 bg-white border-b border-stone-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-stone-400 font-semibold">Colores:</span>
                <span className="text-[#0095d5] font-bold">[Sección]</span>
                <span className="text-[#e06c28] italic">[Voz / Dirección]</span>
                <span className="text-emerald-700 italic font-medium">[Instrumentos]</span>
                <span className="text-violet-700 font-medium">[pause / beat rest]</span>
                <span className="inline-flex items-center gap-1.5 flex-wrap">
                  <span className="text-stone-500 font-semibold text-[11px]">Letra:</span>
                  {onChangeLyricFontFamily && onResetLyricFontFamily ? (
                    <LyricFontDropdown
                      activeFontName={lyricFontLabel}
                      onSelectFont={onChangeLyricFontFamily}
                      onResetDefault={onResetLyricFontFamily}
                    />
                  ) : (
                    <span className="font-song text-stone-950 text-xs">{lyricFontLabel}</span>
                  )}
                  {onChangeLyricFontSize ? (
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-50 overflow-hidden shadow-2xs"
                        title="Tamaño de letra del editor (12px–36px). Doble clic en el número para volver a 17px."
                      >
                        <button
                          type="button"
                          onClick={() => applyLyricFontSize(lyricFontSize - 1)}
                          disabled={lyricFontSize <= 12}
                          className="px-1.5 py-0.5 text-stone-700 hover:bg-amber-100/80 hover:text-amber-950 disabled:opacity-35 transition cursor-pointer flex items-center justify-center"
                          title="Reducir tamaño de letra (-1px)"
                          aria-label="Reducir tamaño de letra"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={fontSizeInput}
                          onChange={(e) =>
                            setFontSizeInput(e.target.value.replace(/\D/g, '').slice(0, 2))
                          }
                          onBlur={commitFontSizeInput}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitFontSizeInput();
                              (e.currentTarget as HTMLInputElement).blur();
                            } else if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              applyLyricFontSize(lyricFontSize + 1);
                            } else if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              applyLyricFontSize(lyricFontSize - 1);
                            } else if (e.key === 'Escape') {
                              setFontSizeInput(String(lyricFontSize));
                              (e.currentTarget as HTMLInputElement).blur();
                            }
                          }}
                          onDoubleClick={() => applyLyricFontSize(17)}
                          aria-label="Tamaño de letra en píxeles (12 a 36)"
                          className="w-7 py-0.5 text-center font-mono text-[11px] font-bold text-stone-900 bg-white border-x border-stone-200 focus:outline-none focus:bg-amber-50"
                        />
                        <span className="px-1 text-[10px] font-mono text-stone-500 bg-white select-none">
                          px
                        </span>
                        <button
                          type="button"
                          onClick={() => applyLyricFontSize(lyricFontSize + 1)}
                          disabled={lyricFontSize >= 36}
                          className="px-1.5 py-0.5 text-stone-700 hover:bg-amber-100/80 hover:text-amber-950 disabled:opacity-35 transition cursor-pointer flex items-center justify-center border-l border-stone-200"
                          title="Aumentar tamaño de letra (+1px)"
                          aria-label="Aumentar tamaño de letra"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </span>
                      <button
                        type="button"
                        onClick={() => applyLyricFontSize(17)}
                        disabled={lyricFontSize === 17}
                        className="p-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 disabled:opacity-35 transition cursor-pointer flex items-center justify-center"
                        title="Restablecer tamaño de letra por defecto (17px)"
                        aria-label="Restablecer tamaño de letra a 17px"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-stone-600">
                      • {lyricFontSize}px
                    </span>
                  )}
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[#007fb8] font-medium">
                <Cloud className="w-3.5 h-3.5 fill-sky-200/80 text-[#0095d5]" />
                <span>
                  <strong>Alt + Clic derecho</strong> para comentar
                </span>
                {draft.stanzaComments.length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0 rounded-full bg-[#0095d5] text-white text-[10px] font-bold">
                    {draft.stanzaComments.length}
                  </span>
                )}
              </span>
            </div>

            {/* ==================== MODE 1: POR SECCIONES ==================== */}
            {viewMode === 'sections' && (
              <div className="flex flex-col">
                {/* Section Navigator Pills + Add Section Button */}
                <div className="px-4 py-3 bg-stone-50/80 border-b border-stone-200/80 space-y-2.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {sections.map((sec) => {
                      const isActive = activeSection?.index === sec.index;
                      const style = SECTION_KIND_STYLES[sec.kind];
                      const hasCloud = sectionHasComments(sec);
                      return (
                        <button
                          key={`${sec.index}-${sec.header}`}
                          type="button"
                          onClick={() => setActiveSectionIdx(sec.index)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                            isActive ? style.active : style.inactive
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isActive ? 'bg-white/90' : style.dot
                            }`}
                          />
                          <span>{sec.labelEs}</span>
                          {hasCloud && (
                            <Cloud
                              className={`w-3.5 h-3.5 ${
                                isActive
                                  ? 'text-white fill-white/30'
                                  : 'text-[#0095d5] fill-sky-200'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}

                    {!isReadOnlyForeignSong && (
                      <button
                        type="button"
                        onClick={() => setShowAddSectionPicker((v) => !v)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border border-dashed transition flex items-center gap-1 cursor-pointer ${
                          showAddSectionPicker
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-white text-stone-700 border-stone-300 hover:border-amber-500 hover:text-amber-800 hover:bg-amber-50/50'
                        }`}
                      >
                        {showAddSectionPicker ? (
                          <>
                            <X className="w-3.5 h-3.5" />
                            Cerrar
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            Agregar sección
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Picker para agregar Verso 1..9, Pre-Coro, Coro, Puente, etc. */}
                  {showAddSectionPicker && (
                    <div className="rounded-2xl bg-white border border-stone-200 p-3.5 shadow-xs space-y-3">
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-stone-600 uppercase tracking-wide">
                          Agregar Verso (1 al 9)
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {VERSE_NUMBERS.map((num) => {
                            const isUsed = usedVerseNumbers.has(num);
                            const isNext = num === nextSuggestedVerse;
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => handleAddSection(`[Verse ${num}]`)}
                                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                  isNext
                                    ? 'bg-[#0095d5] text-white border-[#007fb8] shadow-xs'
                                    : isUsed
                                    ? 'bg-sky-50/60 text-[#007fb8] border-sky-200 hover:bg-sky-100'
                                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-sky-50 hover:border-sky-300'
                                }`}
                                title={`Agrega [Verse ${num}]`}
                              >
                                + Verso {num}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-stone-600 uppercase tracking-wide">
                          Otras partes de la canción
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {BASE_SECTION_TEMPLATES.map((opt) => (
                            <button
                              key={opt.headerEn}
                              type="button"
                              onClick={() => handleAddSection(opt.headerEn)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                SECTION_KIND_STYLES[opt.kind].inactive
                              }`}
                              title={`${opt.descriptionEs} → ${opt.headerEn}`}
                            >
                              + {opt.labelEs}{' '}
                              <span className="font-mono text-[10px] opacity-75">
                                {opt.headerEn}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Focused Active Section Workspace */}
                {!activeSection ? (
                  <div className="p-8 text-center space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 text-[#0095d5] flex items-center justify-center mx-auto">
                      <Layers className="w-6 h-6" />
                    </div>
                    <div className="space-y-1 max-w-md mx-auto">
                      <h3 className="text-sm font-extrabold text-stone-900">
                        Empieza a construir tu canción por secciones
                      </h3>
                      <p className="text-xs text-stone-500 leading-relaxed">
                        Elige la primera sección para escribir enfocándote en una parte a la vez
                        (Verso 1, Pre-Coro, Coro...) o carga la plantilla de ejemplo.
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleAddSection('[Intro]')}
                        className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#007fb8] text-xs font-bold cursor-pointer"
                      >
                        + Intro
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSection('[Verse 1]')}
                        className="px-4 py-2 rounded-xl bg-[#0095d5] hover:bg-[#007fb8] text-white text-xs font-bold shadow-xs cursor-pointer"
                      >
                        + Verso 1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSection('[Pre-Chorus]')}
                        className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
                      >
                        + Pre-Coro
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSection('[Chorus]')}
                        className="px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-[#c4591b] text-xs font-bold cursor-pointer"
                      >
                        + Coro
                      </button>
                      <button
                        type="button"
                        onClick={handleLoadTemplate}
                        className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        Cargar plantilla completa
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col">
                    {/* Active Section Header Banner */}
                    <div className="px-5 py-3 bg-gradient-to-r from-sky-50/70 via-white to-stone-50/60 border-b border-stone-200/70 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-sm font-extrabold text-stone-900">
                          {activeSection.labelEs}
                        </span>
                        {activeSection.header && (
                          <span className="font-song text-sm font-bold text-[#0095d5] bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-lg">
                            {activeSection.header}
                          </span>
                        )}
                        {activeSectionHeaderComments.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => openViewComment(c)}
                            title={`Ver comentario: ${c.text}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-100 hover:bg-sky-200/80 border border-sky-300 text-[#007fb8] text-[11px] font-bold cursor-pointer"
                          >
                            <Cloud className="w-3.5 h-3.5 fill-sky-200 text-[#0095d5]" />
                            Ver comentario
                          </button>
                        ))}
                      </div>

                      {!isReadOnlyForeignSong && (
                        <div className="flex items-center gap-1">
                          {activeSectionHeaderComments.length === 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                openCreateComment(
                                  activeSection.startLine,
                                  activeSection.header || activeSection.labelEs,
                                  activeSection.header ||
                                    activeSection.body.split('\n')[0] ||
                                    activeSection.labelEs
                                )
                              }
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#007fb8] hover:bg-sky-50 border border-transparent hover:border-sky-200 transition flex items-center gap-1 cursor-pointer"
                              title="Agregar nubecita de comentario a esta sección"
                            >
                              <Cloud className="w-3.5 h-3.5" />
                              Comentar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleMoveSection(activeSection.index, -1)}
                            disabled={activeSection.index === 0}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-30 transition cursor-pointer"
                            title="Mover sección hacia arriba"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSection(activeSection.index, 1)}
                            disabled={activeSection.index === sections.length - 1}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-30 transition cursor-pointer"
                            title="Mover sección hacia abajo"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateSection(activeSection.index)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition cursor-pointer"
                            title="Duplicar esta sección (ej. repetir el Coro)"
                          >
                            <CopyPlus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(activeSection.index)}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Eliminar esta sección"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Focused Section Editor (MV Boli + live colors + nubecitas) */}
                    <div className="p-5 sm:p-7">
                      <ColoredLyricsEditor
                        key={`section-${activeSection.index}-${activeSection.header}`}
                        ref={editorRef}
                        value={activeSection.body}
                        onChange={handleActiveSectionBodyChange}
                        allTags={allTags}
                        comments={activeSectionBodyComments}
                        spellIssues={activeSectionSpellIssues}
                        activeCommentId={commentModal?.commentId ?? null}
                        minHeightClass="min-h-[260px]"
                        readOnly={isReadOnlyForeignSong}
                        onAltRightClickLine={
                          isReadOnlyForeignSong
                            ? undefined
                            : (info) =>
                                handleAltRightClickLine({
                                  ...info,
                                  lineIndex: activeSection.bodyStartLine + info.lineIndex,
                                })
                        }
                        onClickCommentCloud={openViewComment}
                        placeholder={`Escribe aquí todo lo de ${activeSection.labelEs}...\n\nPuedes hacer clic en el panel derecho para insertar etiquetas de voz, guitarra, bongó o pausas justo aquí.`}
                      />
                    </div>

                    {/* Section Prev / Next Footer Navigation */}
                    <div className="px-5 py-2.5 bg-stone-50/70 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveSectionIdx((i) => Math.max(0, i - 1))}
                        disabled={activeSection.index === 0}
                        className="px-2.5 py-1 rounded-lg font-semibold text-stone-600 hover:bg-stone-200/70 disabled:opacity-35 flex items-center gap-1 transition cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        {activeSection.index > 0
                          ? sections[activeSection.index - 1].labelEs
                          : 'Inicio'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setViewMode('full')}
                        className="text-[11px] font-bold text-[#007fb8] hover:underline cursor-pointer"
                      >
                        Ver toda la canción completa ({sections.length} partes)
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveSectionIdx((i) => Math.min(sections.length - 1, i + 1))
                        }
                        disabled={activeSection.index >= sections.length - 1}
                        className="px-2.5 py-1 rounded-lg font-semibold text-stone-600 hover:bg-stone-200/70 disabled:opacity-35 flex items-center gap-1 transition cursor-pointer"
                      >
                        {activeSection.index < sections.length - 1
                          ? sections[activeSection.index + 1].labelEs
                          : 'Final'}
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== MODE 2: CANCIÓN COMPLETA ==================== */}
            {viewMode === 'full' && (
              <div>
                {sections.length > 0 && (
                  <div className="px-5 py-2.5 bg-stone-50/70 border-b border-stone-100 flex items-center gap-1.5 flex-wrap text-[11px]">
                    <span className="text-stone-400 font-semibold mr-1">
                      Estructura ({sections.length}):
                    </span>
                    {sections.map((sec) => (
                      <button
                        key={`jump-${sec.index}-${sec.header}`}
                        type="button"
                        onClick={() => {
                          setActiveSectionIdx(sec.index);
                          setViewMode('sections');
                        }}
                        className={`px-2 py-0.5 rounded-lg font-bold border transition cursor-pointer flex items-center gap-1 ${
                          SECTION_KIND_STYLES[sec.kind].inactive
                        }`}
                        title={`Abrir y editar solo ${sec.labelEs}`}
                      >
                        {sec.labelEs}
                        {sectionHasComments(sec) && (
                          <Cloud className="w-3 h-3 text-[#0095d5] fill-sky-200" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <div className="p-5 sm:p-7">
                  <ColoredLyricsEditor
                    key="full-song-editor"
                    ref={editorRef}
                    value={draft.lyrics}
                    onChange={handleLyricsChange}
                    allTags={allTags}
                    comments={draft.stanzaComments}
                    spellIssues={visibleSpellIssues}
                    activeCommentId={commentModal?.commentId ?? null}
                    readOnly={isReadOnlyForeignSong}
                    onAltRightClickLine={isReadOnlyForeignSong ? undefined : handleAltRightClickLine}
                    onClickCommentCloud={openViewComment}
                    placeholder={`Escribe tu canción completa libremente aquí en español...\n\nLas etiquetas se colorean automáticamente mientras escribes o pegas de Gemini:\n[Verse 1] en azul negrita\n[Crystal-clear, velvety Dominican tenor vocal...] en naranja cursiva\n[pause] y [beat rest] en morado, y tu letra en negro.\n\nUsa Alt + Clic derecho sobre cualquier estrofa para agregar una nubecita de comentario.`}
                  />
                </div>
              </div>
            )}

            {/* ==================== MODE 3: VISTA CON SENTIDO ==================== */}
            {viewMode === 'annotated' && (
              <div className="p-5 sm:p-7 min-h-[380px] space-y-2">
                {!draft.lyrics.trim() ? (
                  <p className="text-sm text-stone-400 italic">
                    Aún no has escrito letra. Cambia a "Por secciones" o "Canción completa" para
                    comenzar.
                  </p>
                ) : (
                  draft.lyrics.split('\n').map((line, index) => {
                    const lineComments = draft.stanzaComments.filter(
                      (c) => c.lineIndex === index
                    );
                    const trimmed = line.trim();
                    if (!trimmed) {
                      return <div key={index} className="h-3" />;
                    }
                    const lineTags = detectedTags.filter((t) => t.lineNumber === index + 1);
                    if (lineTags.length > 0 && /^\[.*\]$/.test(trimmed)) {
                      const tagInfo = lineTags[0];
                      const meta = CATEGORY_META[tagInfo.category] ?? CATEGORY_META.personalizada;
                      return (
                        <div
                          key={index}
                          onContextMenu={(e) => {
                            if (!e.altKey) return;
                            e.preventDefault();
                            handleAltRightClickLine({
                              lineIndex: index,
                              clientX: e.clientX,
                              clientY: e.clientY,
                            });
                          }}
                          className={`rounded-xl border p-3 my-2 ${meta.badgeClass}`}
                        >
                          <div className="flex items-start justify-between gap-2 not-italic font-normal">
                            <div>
                              <p
                                className={`text-xs font-extrabold ${meta.editorTextClass} not-italic`}
                              >
                                {tagInfo.titleEs}
                              </p>
                              <p className="text-xs text-stone-700 mt-0.5 leading-relaxed">
                                {tagInfo.explanationEs}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {lineComments.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => openViewComment(c)}
                                  title={`Ver comentario: ${c.text}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-300 text-[#0088c2] text-[10px] font-bold cursor-pointer"
                                >
                                  <Cloud className="w-3.5 h-3.5 fill-sky-200/80" />
                                  Nota
                                </button>
                              ))}
                              {!tagInfo.isExactMatch && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSaveDetectedTagAsCustom({
                                      tagEn: tagInfo.raw,
                                      labelEs: tagInfo.titleEs,
                                      descriptionEs: tagInfo.explanationEs,
                                      category: tagInfo.category,
                                    })
                                  }
                                  className="shrink-0 text-[10px] font-bold px-2 py-1 rounded-lg bg-white/90 hover:bg-white text-stone-800 border border-stone-300/60 flex items-center gap-1 cursor-pointer"
                                >
                                  <BookmarkPlus className="w-3 h-3" />
                                  Guardar
                                </button>
                              )}
                            </div>
                          </div>
                          <code
                            className={`block mt-1.5 text-xs font-mono break-words ${meta.editorTextClass}`}
                          >
                            {tagInfo.raw}
                          </code>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={index}
                        onContextMenu={(e) => {
                          if (!e.altKey) return;
                          e.preventDefault();
                          handleAltRightClickLine({
                            lineIndex: index,
                            clientX: e.clientX,
                            clientY: e.clientY,
                          });
                        }}
                        className="flex items-start justify-between gap-3"
                      >
                        <p className="lyric-editor-canvas text-stone-950 whitespace-pre-wrap flex-1">
                          {renderColoredInlineLine(line)}
                        </p>
                        {lineComments.length > 0 && (
                          <div className="flex items-center gap-1 shrink-0 pt-0.5">
                            {lineComments.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => openViewComment(c)}
                                title={`Ver comentario: ${c.text}`}
                                className="w-7 h-7 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#0095d5] flex items-center justify-center cursor-pointer"
                              >
                                <Cloud className="w-3.5 h-3.5 fill-sky-200/80" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Document Footer Stats */}
            <div className="px-5 py-2.5 bg-stone-50 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
              <div className="flex items-center gap-3 flex-wrap">
                <span>
                  <strong className="text-stone-700">{sections.length}</strong> secciones
                </span>
                <span>•</span>
                <span>
                  <strong className="text-stone-700">{detectedTags.length}</strong> etiquetas{' '}
                  <code className="font-mono text-[10px]">[...]</code>
                </span>
                <span>•</span>
                <span>
                  <strong className="text-stone-700">
                    {draft.lyrics ? draft.lyrics.split('\n').length : 0}
                  </strong>{' '}
                  líneas
                </span>
              </div>
              <span
                className={
                  lyricsCharCount > 3000 ? 'text-amber-700 font-semibold' : 'text-stone-500'
                }
              >
                {lyricsCharCount} / 3000 caracteres recomendados por Suno
              </span>
            </div>
          </section>

          {/* LIVE TAG TRANSLATOR / MEANING EXPLAINER */}
          <section className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-orange-100 text-[#d9621f] flex items-center justify-center">
                  <Languages className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs font-bold text-stone-900">
                    Traductor de etiquetas en esta canción ({detectedTags.length})
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Aquí ves en español qué significa cada nota entre{' '}
                    <code className="font-mono">[corchetes]</code> que escribiste o pegaste de
                    Gemini.
                  </p>
                </div>
              </div>
            </div>

            {detectedTags.length === 0 ? (
              <div className="rounded-xl bg-stone-50 border border-dashed border-stone-200 p-4 text-center text-xs text-stone-500">
                Todavía no has agregado etiquetas entre{' '}
                <code className="font-mono text-stone-700">[corchetes]</code>. Haz clic en
                cualquier opción del panel derecho (por ejemplo <strong>Pausa</strong>,{' '}
                <strong>Guitarra Requinto</strong> o <strong>Bongó</strong>) para ver su explicación
                aquí.
              </div>
            ) : (
              <div className="space-y-2">
                {detectedTags.map((item, i) => {
                  const meta = CATEGORY_META[item.category] ?? CATEGORY_META.personalizada;
                  return (
                    <div
                      key={`${item.lineNumber}-${i}`}
                      className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-200 text-stone-700">
                            Línea {item.lineNumber}
                          </span>
                          <span className="text-xs font-bold text-stone-900">{item.titleEs}</span>
                          {!item.isExactMatch && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Interpretada automáticamente
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-600 leading-relaxed">
                          {item.explanationEs}
                        </p>
                        <code
                          className={`inline-block max-w-full break-words text-[11px] font-mono px-2 py-0.5 rounded-md border ${meta.badgeClass}`}
                        >
                          {item.raw}
                        </code>
                      </div>

                      {!item.isExactMatch && (
                        <button
                          type="button"
                          onClick={() =>
                            onSaveDetectedTagAsCustom({
                              tagEn: item.raw,
                              labelEs: item.titleEs,
                              descriptionEs: item.explanationEs,
                              category: item.category,
                            })
                          }
                          className="shrink-0 self-start text-[11px] font-semibold px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-stone-200 hover:border-amber-300 text-stone-700 hover:text-amber-900 transition flex items-center gap-1 cursor-pointer"
                          title="Guarda esta etiqueta de Gemini en tu catálogo personal"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5 text-amber-600" />
                          Guardar en Mis Etiquetas
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* ==================== MODE 4: KARAOKE Y SINCRONIZAR AUDIO ==================== */}
            {viewMode === 'karaoke' && (
              <KaraokeSyncPanel
                songKey={songKey}
                songTitle={draft.title}
                lyrics={draft.lyrics}
                lyricsTimestamps={draft.lyricsTimestamps ?? []}
                isReadOnlyForeignSong={isReadOnlyForeignSong}
                onUpdateSyncedLyrics={(nextTimestamps, nextLrc) => {
                  if (isReadOnlyForeignSong) return;
                  onChange({
                    ...draft,
                    lyricsTimestamps: nextTimestamps,
                    syncedLyricsLrc: nextLrc,
                  });
                }}
              />
            )}
          </section>
        </div>
      </div>

      {/* Menú contextual activado con Alt + Clic derecho */}
      <AltContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onAddComment={openCreateComment}
        onViewComment={openViewComment}
        onEditComment={openEditComment}
        onDeleteComment={handleDeleteComment}
      />

      {/* Nubecita abierta para ver / crear / editar el comentario */}
      <CloudCommentModal
        state={commentModal}
        onClose={() => setCommentModal(null)}
        onSwitchToEdit={() => {
          if (isReadOnlyForeignSong) return;
          setCommentModal((prev) => (prev ? { ...prev, mode: 'edit' } : null));
        }}
        onSubmit={(text) => {
          if (isReadOnlyForeignSong) return;
          handleSubmitComment(text);
        }}
        onDelete={(commentId) => {
          if (isReadOnlyForeignSong) return;
          handleDeleteComment(commentId);
        }}
      />
    </main>
  );
};
