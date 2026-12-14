import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Disc3,
  Download,
  FileText,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SongIdeaItem } from '../types';
import {
  cleanAlbumName,
  compareAlbumNames,
  DEFAULT_ALBUM_NAME,
  formatIdeasAsTxt,
  mergeIdeasFromText,
  normalizeIdeaKey,
} from '../services/songIdeasService';

type IdeaFilterTab = 'pending' | 'worked' | 'all';

interface SongIdeasModalProps {
  isOpen: boolean;
  onClose: () => void;
  ideas: SongIdeaItem[];
  onChangeIdeas: (nextIdeas: SongIdeaItem[]) => void;
  onWorkNow: (idea: SongIdeaItem) => void;
  userEmail: string;
}

export const SongIdeasModal: React.FC<SongIdeasModalProps> = ({
  isOpen,
  onClose,
  ideas,
  onChangeIdeas,
  onWorkNow,
  userEmail,
}) => {
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<IdeaFilterTab>('pending');
  const [albumFilter, setAlbumFilter] = useState<string>('__all__');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [newAlbum, setNewAlbum] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAlbum, setEditAlbum] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'success' | 'info' | 'error';
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingId) {
          setEditingId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, editingId, onClose]);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 6500);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const albumOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of ideas) {
      const alb = cleanAlbumName(item.album);
      map.set(alb, (map.get(alb) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => compareAlbumNames(a, b))
      .map(([name, count]) => ({ name, count }));
  }, [ideas]);

  // Si el álbum filtrado ya no existe, volver a todos los álbumes
  useEffect(() => {
    if (
      albumFilter !== '__all__' &&
      !albumOptions.some((opt) => opt.name === albumFilter)
    ) {
      setAlbumFilter('__all__');
    }
  }, [albumFilter, albumOptions]);

  const albumScopedIdeas = useMemo(() => {
    if (albumFilter === '__all__') return ideas;
    return ideas.filter((item) => cleanAlbumName(item.album) === albumFilter);
  }, [ideas, albumFilter]);

  const counts = useMemo(() => {
    let pending = 0;
    let worked = 0;
    for (const item of albumScopedIdeas) {
      if (item.done) worked += 1;
      else pending += 1;
    }
    return { all: albumScopedIdeas.length, pending, worked };
  }, [albumScopedIdeas]);

  const filteredIdeas = useMemo(() => {
    const q = normalizeIdeaKey(search);
    return albumScopedIdeas
      .filter((item) => {
        if (filterTab === 'pending' && item.done) return false;
        if (filterTab === 'worked' && !item.done) return false;
        if (!q) return true;
        return (
          normalizeIdeaKey(item.title).includes(q) ||
          normalizeIdeaKey(item.description).includes(q) ||
          normalizeIdeaKey(item.album).includes(q)
        );
      })
      .sort((a, b) => {
        if (filterTab === 'all' && a.done !== b.done) {
          return a.done ? 1 : -1;
        }
        const albCmp = compareAlbumNames(cleanAlbumName(a.album), cleanAlbumName(b.album));
        if (albCmp !== 0) return albCmp;
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
  }, [albumScopedIdeas, filterTab, search]);

  if (!isOpen) return null;

  const handleImportRawText = (rawText: string) => {
    const { nextItems, added, skipped, albumsDetected } = mergeIdeasFromText(ideas, rawText);
    if (added === 0 && skipped === 0) {
      setFeedback({
        text: 'No se encontraron líneas con títulos válidos para importar.',
        tone: 'error',
      });
      return false;
    }
    if (added > 0) {
      onChangeIdeas(nextItems);
      setFilterTab('pending');
      setAlbumFilter('__all__');
    }
    const addedWord = added === 1 ? 'canción nueva' : 'canciones nuevas';
    const dupeWord = skipped === 1 ? 'duplicada omitida' : 'duplicadas omitidas';
    const albumNote =
      albumsDetected > 0
        ? ` en ${albumsDetected} ${albumsDetected === 1 ? 'álbum' : 'álbumes'}`
        : '';
    setFeedback({
      text: `Se importaron ${added} ${addedWord}${albumNote} (${skipped} ${dupeWord}).`,
      tone: added > 0 ? 'success' : 'info',
    });
    return true;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      handleImportRawText(text);
    } catch (err) {
      setFeedback({
        text: `No se pudo leer el archivo .txt: ${err instanceof Error ? err.message : String(err)}`,
        tone: 'error',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmPaste = () => {
    if (handleImportRawText(pasteText)) {
      setPasteText('');
      setShowPasteBox(false);
    }
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTitle.replace(/\s+/g, ' ').trim();
    const cleanDesc = newDescription.replace(/\s+/g, ' ').trim();
    const targetAlbum = cleanAlbumName(
      newAlbum.trim() || (albumFilter !== '__all__' ? albumFilter : DEFAULT_ALBUM_NAME)
    );
    if (!cleanTitle) {
      setFeedback({ text: 'Escribe un título para agregar la idea.', tone: 'error' });
      return;
    }
    const key = normalizeIdeaKey(cleanTitle);
    if (ideas.some((it) => normalizeIdeaKey(it.title) === key)) {
      setFeedback({ text: `"${cleanTitle}" ya existe en tu lista de ideas.`, tone: 'info' });
      return;
    }
    const now = Date.now();
    const item: SongIdeaItem = {
      id: `idea_${now}_${Math.random().toString(36).slice(2, 6)}`,
      album: targetAlbum,
      title: cleanTitle.slice(0, 160),
      description: cleanDesc.slice(0, 400),
      done: false,
      createdAt: now,
      updatedAt: now,
    };
    onChangeIdeas([item, ...ideas]);
    setNewTitle('');
    setNewDescription('');
    setFilterTab('pending');
    setFeedback({
      text: `Idea "${item.title}" agregada en "${item.album}".`,
      tone: 'success',
    });
  };

  const handleToggleDone = (id: string) => {
    const now = Date.now();
    const next = ideas.map((it) =>
      it.id === id ? { ...it, done: !it.done, updatedAt: now } : it
    );
    onChangeIdeas(next);
  };

  const handleDelete = (id: string) => {
    onChangeIdeas(ideas.filter((it) => it.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const startEditing = (item: SongIdeaItem) => {
    setEditingId(item.id);
    setEditAlbum(cleanAlbumName(item.album));
    setEditTitle(item.title);
    setEditDescription(item.description);
  };

  const commitEdit = (id: string) => {
    const cleanTitle = editTitle.replace(/\s+/g, ' ').trim();
    const cleanDesc = editDescription.replace(/\s+/g, ' ').trim();
    const cleanAlb = cleanAlbumName(editAlbum);
    if (!cleanTitle) {
      setFeedback({ text: 'El título no puede quedar vacío.', tone: 'error' });
      return;
    }
    const key = normalizeIdeaKey(cleanTitle);
    if (ideas.some((it) => it.id !== id && normalizeIdeaKey(it.title) === key)) {
      setFeedback({ text: `Ya existe otra idea llamada "${cleanTitle}".`, tone: 'error' });
      return;
    }
    const now = Date.now();
    onChangeIdeas(
      ideas.map((it) =>
        it.id === id
          ? {
              ...it,
              album: cleanAlb,
              title: cleanTitle.slice(0, 160),
              description: cleanDesc.slice(0, 400),
              updatedAt: now,
            }
          : it
      )
    );
    setEditingId(null);
  };

  const handleExportTxt = () => {
    if (ideas.length === 0) {
      setFeedback({ text: 'Tu lista de ideas está vacía.', tone: 'info' });
      return;
    }
    const content = formatIdeasAsTxt(ideas);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lista_de_ideas_dBdelAlma.txt';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      if (a.parentNode) document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
    setFeedback({
      text: `Se exportaron ${ideas.length} ideas agrupadas por álbum a "lista_de_ideas_dBdelAlma.txt".`,
      tone: 'success',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl border border-stone-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Datalist compartida con los álbumes existentes para autocompletar al agregar o editar */}
        <datalist id="song-ideas-albums-datalist">
          {albumOptions.map((opt) => (
            <option key={opt.name} value={opt.name} />
          ))}
        </datalist>

        {/* Header */}
        <div className="modal-dark-header px-5 sm:px-6 py-4 bg-stone-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shadow-xs shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold tracking-tight truncate">
                Lista de Ideas (.TXT) — Álbumes y Canciones por trabajar
              </h2>
              <p className="text-[11px] text-stone-300 truncate">
                Sincronizada en Firebase ({userEmail}) + respaldo local automático
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/10 text-stone-300 hover:text-white transition cursor-pointer shrink-0"
            aria-label="Cerrar lista de ideas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar: Import / Paste / Export + Add Single + Filters */}
        <div className="p-4 sm:px-6 border-b border-stone-200/80 bg-stone-50/70 space-y-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,text/plain"
                onChange={handleFileChange}
                className="hidden"
              />
              <Upload className="w-3.5 h-3.5" />
              Subir archivo .TXT
            </label>

            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-amber-600" />
              Pegar ideas
            </button>

            <button
              type="button"
              onClick={handleExportTxt}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ml-auto"
            >
              <Download className="w-3.5 h-3.5 text-stone-600" />
              Exportar .TXT
            </button>
          </div>

          {showPasteBox && (
            <div className="p-3 rounded-2xl border border-amber-300/70 bg-white space-y-2">
              <label className="block text-[11px] font-semibold text-stone-600 leading-relaxed">
                Soporta encabezados numerados de álbum (<code className="font-mono text-amber-700">1. Nombre del Álbum</code>)
                y canciones como <code className="font-mono text-amber-700">Título (Descripción)</code> o{' '}
                <code className="font-mono text-amber-700">Título | Descripción</code>:
              </label>
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={
                  '1. Enamoramiento, Conquista y Química (Bailable y Fresca)\nMe robaste la mirada (El instante en que se cruzan por primera vez)\nBailando cerca (La primera vez que bailan pegados)\n\n2. Desamor y Nostalgia\nAunque sea tarde (Cuando el arrepentimiento llega después)'
                }
                className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmPaste}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition cursor-pointer"
                >
                  Importar líneas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasteBox(false);
                    setPasteText('');
                  }}
                  className="px-3 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 text-xs font-semibold transition cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Alta individual rápida */}
          <form onSubmit={handleAddSingle} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              list="song-ideas-albums-datalist"
              value={newAlbum}
              onChange={(e) => setNewAlbum(e.target.value)}
              placeholder={
                albumFilter !== '__all__' ? albumFilter : 'Álbum / Categoría (opcional)...'
              }
              maxLength={160}
              className="sm:col-span-3 px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Título de la canción..."
              maxLength={160}
              className="sm:col-span-4 px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Descripción o temática opcional..."
              maxLength={400}
              className="sm:col-span-3 px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
            <button
              type="submit"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Agregar
            </button>
          </form>

          {/* Buscador + Selector de Álbum + Filtros de estado */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[170px]">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar título, descripción o álbum..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            <div className="relative min-w-[200px] max-w-xs flex-1 sm:flex-initial">
              <Disc3 className="w-3.5 h-3.5 text-amber-600 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={albumFilter}
                onChange={(e) => setAlbumFilter(e.target.value)}
                aria-label="Filtrar ideas por álbum"
                className="w-full pl-8 pr-3 py-1.5 text-xs font-semibold bg-white border border-stone-200 rounded-xl text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500/30 cursor-pointer"
              >
                <option value="__all__">Todos los álbumes ({ideas.length})</option>
                {albumOptions.map((opt) => (
                  <option key={opt.name} value={opt.name}>
                    {opt.name} ({opt.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5" role="tablist">
              {(
                [
                  { id: 'pending', label: 'Pendientes', count: counts.pending },
                  { id: 'worked', label: 'Trabajadas', count: counts.worked },
                  { id: 'all', label: 'Todas', count: counts.all },
                ] as const
              ).map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilterTab(tab.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-amber-100 border-amber-400 text-amber-900'
                        : 'bg-white border-stone-200 text-stone-600 hover:border-amber-300'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-stone-200/70 text-[10px] font-mono">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {feedback && (
            <div
              role="status"
              className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                feedback.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : feedback.tone === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        {/* Listado interactivo */}
        <div className="flex-1 overflow-y-auto p-4 sm:px-6 space-y-2">
          {ideas.length === 0 ? (
            <div className="text-center py-10 px-4 space-y-2">
              <p className="text-sm font-bold text-stone-700">
                Aún no has cargado ideas de canciones
              </p>
              <p className="text-xs text-stone-500 max-w-lg mx-auto leading-relaxed">
                Sube un archivo <strong>.TXT</strong> con encabezados numerados de álbum (
                <code>1. Enamoramiento...</code>) y canciones en formato{' '}
                <code>Título (Descripción)</code> o <code>Título | Descripción</code>, o agrega una idea
                manualmente arriba.
              </p>
            </div>
          ) : filteredIdeas.length === 0 ? (
            <div className="text-center py-10 px-4 text-xs text-stone-500">
              {search.trim()
                ? `No se encontraron ideas que coincidan con "${search}".`
                : filterTab === 'pending'
                ? '¡Todas las ideas de esta vista ya han sido trabajadas!'
                : 'Aún no hay ideas marcadas como trabajadas en esta vista.'}
            </div>
          ) : (
            filteredIdeas.map((item) => {
              const isEditing = editingId === item.id;
              const albumLabel = cleanAlbumName(item.album);
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap sm:flex-nowrap items-start sm:items-center gap-3 px-3.5 py-2.5 rounded-2xl border transition ${
                    item.done
                      ? 'bg-stone-50/70 border-stone-200/70 opacity-75'
                      : 'bg-white border-stone-200 hover:border-amber-400/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleDone(item.id)}
                    title={item.done ? 'Marcar como pendiente' : 'Marcar como trabajada'}
                    aria-label={item.done ? 'Marcar como pendiente' : 'Marcar como trabajada'}
                    className={`w-5 h-5 mt-0.5 sm:mt-0 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                      item.done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-stone-300 bg-white hover:border-amber-500'
                    }`}
                  >
                    {item.done && <Check className="w-3.5 h-3.5" />}
                  </button>

                  {isEditing ? (
                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        list="song-ideas-albums-datalist"
                        value={editAlbum}
                        onChange={(e) => setEditAlbum(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit(item.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        placeholder="Álbum / Categoría..."
                        maxLength={160}
                        className="px-2.5 py-1.5 text-xs bg-stone-50 border border-amber-400 rounded-lg focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit(item.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        placeholder="Título de la canción..."
                        maxLength={160}
                        className="px-2.5 py-1.5 text-xs bg-stone-50 border border-amber-400 rounded-lg focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit(item.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        placeholder="Descripción o temática..."
                        maxLength={400}
                        className="px-2.5 py-1.5 text-xs bg-stone-50 border border-amber-400 rounded-lg focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div
                      className="flex-1 min-w-0 cursor-pointer space-y-1"
                      onClick={() => startEditing(item)}
                      title="Haz clic para editar álbum, título o descripción"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p
                          className={`text-xs sm:text-sm font-bold leading-snug ${
                            item.done ? 'line-through text-stone-500' : 'text-stone-900'
                          }`}
                        >
                          {item.title}
                        </p>
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200/90 max-w-full truncate"
                          title={albumLabel}
                        >
                          <span aria-hidden="true">💿</span>
                          <span className="truncate">{albumLabel}</span>
                        </span>
                      </div>
                      {item.description && (
                        <p
                          className={`text-[11px] leading-snug ${
                            item.done ? 'line-through text-stone-400' : 'text-stone-500'
                          }`}
                        >
                          {item.description}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => commitEdit(item.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-600 text-[11px] font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onWorkNow(item)}
                          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shadow-xs transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Crear una canción nueva en el editor con este título, álbum y descripción, y marcarla como trabajada"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          Trabajar ahora
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(item)}
                          className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-600 transition cursor-pointer"
                          title="Editar álbum, título o descripción"
                          aria-label={`Editar ${item.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="p-1.5 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                          title="Eliminar idea"
                          aria-label={`Eliminar ${item.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
