import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Sparkles,
  Trash2,
  X,
  CornerDownLeft,
  Info,
  BookmarkPlus,
  Pin,
  PinOff,
} from 'lucide-react';
import type { SunoTag, SunoTagCategory } from '../types';
import { CATEGORY_META } from '../data/sunoCatalog';
import { normalizeForSearch } from '../utils/sunoInterpreter';

interface SunoTagPanelProps {
  allTags: SunoTag[];
  onInsertTag: (tag: SunoTag) => void;
  onCreateCustomTag: (payload: {
    labelEs: string;
    tagEn: string;
    descriptionEs: string;
    category: SunoTagCategory;
    keywords: string[];
  }) => Promise<void>;
  onDeleteCustomTag: (tagId: string) => Promise<void>;
  prefillNewTag?: { tagEn: string; labelEs: string; descriptionEs: string; category: SunoTagCategory } | null;
  onClearPrefill?: () => void;
  isPinnedOpen?: boolean;
  onTogglePin?: () => void;
}

const CATEGORIES_ORDER: Array<'todas' | SunoTagCategory> = [
  'todas',
  'estructura',
  'pausas',
  'instrumentos',
  'voz',
  'efectos',
  'personalizada',
];

const QUICK_SUGGESTIONS = ['guitarra', 'bongó', 'pausa', 'coro', 'dominicano', 'solo', 'güira'];

export const SunoTagPanel: React.FC<SunoTagPanelProps> = ({
  allTags,
  onInsertTag,
  onCreateCustomTag,
  onDeleteCustomTag,
  prefillNewTag,
  onClearPrefill,
  isPinnedOpen = true,
  onTogglePin,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'todas' | SunoTagCategory>('todas');
  const [showNewForm, setShowNewForm] = useState(false);

  // New custom tag form state
  const [newLabelEs, setNewLabelEs] = useState('');
  const [newTagEn, setNewTagEn] = useState('');
  const [newDescEs, setNewDescEs] = useState('');
  const [newCategory, setNewCategory] = useState<SunoTagCategory>('voz');
  const [newKeywords, setNewKeywords] = useState('');
  const [savingTag, setSavingTag] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Sync when parent triggers "Guardar en Mis Etiquetas" from a Gemini tag in the editor
  React.useEffect(() => {
    if (prefillNewTag) {
      setNewTagEn(prefillNewTag.tagEn);
      setNewLabelEs(prefillNewTag.labelEs);
      setNewDescEs(prefillNewTag.descriptionEs);
      setNewCategory(prefillNewTag.category);
      setNewKeywords('');
      setShowNewForm(true);
    }
  }, [prefillNewTag]);

  const filteredTags = useMemo(() => {
    const q = normalizeForSearch(searchQuery);
    return allTags.filter((tag) => {
      if (activeCategory !== 'todas') {
        if (activeCategory === 'personalizada') {
          if (!tag.isCustom) return false;
        } else if (tag.category !== activeCategory) {
          return false;
        }
      }
      if (!q) return true;
      const haystack = normalizeForSearch(
        `${tag.labelEs} ${tag.tagEn} ${tag.descriptionEs} ${tag.keywords.join(' ')}`
      );
      return haystack.includes(q);
    });
  }, [allTags, searchQuery, activeCategory]);

  const handleSaveCustomTag = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newLabelEs.trim() || !newTagEn.trim()) {
      setFormError('Escribe al menos el nombre en español y la etiqueta para Suno.');
      return;
    }

    setSavingTag(true);
    try {
      const keywordsArr = newKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      await onCreateCustomTag({
        labelEs: newLabelEs.trim(),
        tagEn: newTagEn.trim(),
        descriptionEs:
          newDescEs.trim() || `Etiqueta personalizada: ${newLabelEs.trim()}.`,
        category: newCategory,
        keywords: keywordsArr,
      });

      setNewLabelEs('');
      setNewTagEn('');
      setNewDescEs('');
      setNewKeywords('');
      setShowNewForm(false);
      onClearPrefill?.();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Error al guardar la etiqueta. Revisa tus reglas de Firestore.'
      );
    } finally {
      setSavingTag(false);
    }
  };

  return (
    <aside className="flex flex-col h-full bg-stone-50/80 border-l border-stone-200/90">
      {/* Header & Searchable Select Box */}
      <div className="p-4 bg-white border-b border-stone-200/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate">Etiquetas para Suno</span>
            </h2>
            <p className="text-[11px] text-stone-500">
              Busca en español y haz clic para insertar en tu letra
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onTogglePin && (
              <button
                type="button"
                onClick={onTogglePin}
                title={isPinnedOpen ? 'Ocultar panel' : 'Mostrar panel'}
                aria-label={isPinnedOpen ? 'Ocultar panel de etiquetas' : 'Mostrar panel de etiquetas'}
                className="panel-pin-btn hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-xl transition cursor-pointer shrink-0"
              >
                {isPinnedOpen ? (
                  <Pin className="w-3.5 h-3.5" />
                ) : (
                  <PinOff className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              onClick={() => {
                if (showNewForm) {
                  setShowNewForm(false);
                  onClearPrefill?.();
                } else {
                  setShowNewForm(true);
                }
              }}
              className="px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-semibold transition flex items-center gap-1 shrink-0 cursor-pointer"
              title="Guardar una etiqueta nueva (por ejemplo de Gemini)"
            >
              {showNewForm ? <X className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              {showNewForm ? 'Cerrar' : 'Crear'}
            </button>
          </div>
        </div>

        {/* Search input acting as searchable select */}
        <div className="relative">
          <Search className="w-4 h-4 text-amber-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Escribe: guitarra, bongó, pausa, tenor..."
            className="w-full pl-9 pr-8 py-2.5 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-600 focus:bg-white transition placeholder:text-stone-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-stone-400 hover:text-stone-700 cursor-pointer"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick search chips */}
        {!searchQuery && !showNewForm && (
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[10px] font-semibold text-stone-400 uppercase mr-0.5">
              Rápido:
            </span>
            {QUICK_SUGGESTIONS.map((word) => (
              <button
                key={word}
                onClick={() => setSearchQuery(word)}
                className="text-[11px] px-2 py-0.5 rounded-lg bg-stone-100 hover:bg-amber-100 hover:text-amber-900 text-stone-600 font-medium transition cursor-pointer"
              >
                {word}
              </button>
            ))}
          </div>
        )}

        {/* Category Filter Tabs */}
        {!showNewForm && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {CATEGORIES_ORDER.map((cat) => {
              const isActive = activeCategory === cat;
              const label =
                cat === 'todas' ? 'Todas' : CATEGORY_META[cat].shortLabel;
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer border ${
                    isActive
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-600 border-stone-200 hover:border-stone-300 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Create custom tag form */}
      {showNewForm ? (
        <form
          onSubmit={handleSaveCustomTag}
          className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-white"
        >
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex gap-2">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p>
              Guarda aquí etiquetas especiales (como las que te da Gemini) con su significado en
              español. Se guardan en <span className="font-mono font-semibold">dBdelAlma</span> para
              usarlas en cualquier canción.
            </p>
          </div>

          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-800">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Nombre en español (como tú la buscas) *
            </label>
            <input
              type="text"
              value={newLabelEs}
              onChange={(e) => setNewLabelEs(e.target.value)}
              placeholder="Ej: Voz romántica cibaeña suave"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Etiqueta para Suno (preferiblemente en inglés) *
            </label>
            <textarea
              rows={3}
              value={newTagEn}
              onChange={(e) => setNewTagEn(e.target.value)}
              placeholder="Ej: [Soft velvety Dominican tenor vocal, clean pauses]"
              className="w-full px-3 py-2 text-xs font-mono border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              ¿Qué le dice a Suno? (Explicación en español)
            </label>
            <textarea
              rows={2}
              value={newDescEs}
              onChange={(e) => setNewDescEs(e.target.value)}
              placeholder="Ej: Hace que la voz entre dulce, pausada y con sentimiento dominicano."
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Categoría</label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as SunoTagCategory)}
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-600"
            >
              <option value="voz">Voz e interpretación</option>
              <option value="instrumentos">Instrumentos y solos</option>
              <option value="pausas">Pausas y dinámica</option>
              <option value="estructura">Estructura de la canción</option>
              <option value="efectos">Ambiente y producción</option>
              <option value="personalizada">Personalizada</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Palabras clave para buscar (separadas por coma)
            </label>
            <input
              type="text"
              value={newKeywords}
              onChange={(e) => setNewKeywords(e.target.value)}
              placeholder="Ej: cibao, galante, bachata, gemini"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-600"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowNewForm(false);
                onClearPrefill?.();
              }}
              className="flex-1 py-2.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingTag}
              className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingTag ? 'Guardando...' : 'Guardar etiqueta'}
            </button>
          </div>
        </form>
      ) : (
        /* Tag results list */
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          <div className="flex items-center justify-between px-1 text-[11px] text-stone-500">
            <span>
              {filteredTags.length}{' '}
              {filteredTags.length === 1 ? 'opción encontrada' : 'opciones disponibles'}
            </span>
            <span className="text-[10px] text-stone-400">Clic = insertar en el cursor</span>
          </div>

          {filteredTags.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-6 text-center space-y-2">
              <p className="text-xs font-semibold text-stone-700">
                No encontré "{searchQuery}" en el catálogo
              </p>
              <p className="text-[11px] text-stone-500">
                ¿Quieres crearla como etiqueta personalizada?
              </p>
              <button
                onClick={() => {
                  setNewLabelEs(searchQuery);
                  setShowNewForm(true);
                }}
                className="mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Crear "{searchQuery}"
              </button>
            </div>
          ) : (
            filteredTags.map((tag) => {
              const meta = CATEGORY_META[tag.category] ?? CATEGORY_META.personalizada;
              return (
                <div
                  key={tag.id}
                  onClick={() => onInsertTag(tag)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onInsertTag(tag);
                    }
                  }}
                  className="group bg-white hover:bg-amber-50/50 rounded-2xl border border-stone-200/90 hover:border-amber-400 p-3.5 shadow-2xs hover:shadow-sm transition cursor-pointer space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-block w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`}
                        />
                        <h3 className="text-xs font-bold text-stone-900 group-hover:text-amber-950">
                          {tag.labelEs}
                        </h3>
                        {tag.isCustom && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-stone-200 text-stone-700">
                            Propia
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {tag.isCustom && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCustomTag(tag.id);
                          }}
                          className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="Eliminar etiqueta personalizada"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg bg-stone-100 group-hover:bg-amber-600 group-hover:text-white text-stone-700 transition">
                        Insertar
                        <CornerDownLeft className="w-3 h-3" />
                      </span>
                    </div>
                  </div>

                  {/* Explicación en español */}
                  <p className="text-[11px] text-stone-600 leading-relaxed">
                    {tag.descriptionEs}
                  </p>

                  {/* Lo que realmente lee Suno (inglés) */}
                  <div className="pt-0.5">
                    <code
                      className={`inline-block max-w-full break-words text-[11px] font-mono px-2 py-1 rounded-lg border ${meta.badgeClass}`}
                    >
                      {tag.tagEn}
                    </code>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
};
