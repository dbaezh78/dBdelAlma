import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, RotateCcw, Search, Type } from 'lucide-react';
import {
  BASE_EDITOR_FONTS,
  buildCustomFontStack,
  cleanFontFamilyName,
  loadCachedPcFonts,
  saveCachedPcFonts,
} from '../services/preferencesService';

interface LocalFontData {
  family?: string;
}

type WindowWithLocalFonts = Window & {
  queryLocalFonts?: () => Promise<LocalFontData[]>;
};

interface LyricFontDropdownProps {
  activeFontName: string;
  onSelectFont: (fontFamilyName: string) => void;
  onResetDefault: () => void;
}

export const LyricFontDropdown: React.FC<LyricFontDropdownProps> = ({
  activeFontName,
  onSelectFont,
  onResetDefault,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pcFonts, setPcFonts] = useState<string[]>(() => loadCachedPcFonts());
  const [loadingPcFonts, setLoadingPcFonts] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    text: string;
    tone: 'info' | 'success' | 'error';
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const baseFontsLower = useMemo(
    () => new Set(BASE_EDITOR_FONTS.map((f) => f.toLowerCase())),
    []
  );

  const filteredBase = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BASE_EDITOR_FONTS;
    return BASE_EDITOR_FONTS.filter((f) => f.toLowerCase().includes(q));
  }, [query]);

  const filteredPc = useMemo(() => {
    const q = query.trim().toLowerCase();
    const extraOnly = pcFonts.filter((f) => !baseFontsLower.has(f.toLowerCase()));
    if (!q) return extraOnly;
    return extraOnly.filter((f) => f.toLowerCase().includes(q));
  }, [pcFonts, baseFontsLower, query]);

  const handleLoadPcFonts = async () => {
    const w = window as WindowWithLocalFonts;
    if (typeof w.queryLocalFonts !== 'function') {
      setStatusMsg({
        text: 'Tu navegador no soporta lectura automática de fuentes (usa Chrome/Edge en PC) — igual puedes escribir cualquier nombre de fuente arriba y pulsar Enter.',
        tone: 'info',
      });
      return;
    }

    setLoadingPcFonts(true);
    setStatusMsg(null);
    try {
      const list = await w.queryLocalFonts();
      const seen = new Set<string>();
      const families: string[] = [];
      for (const entry of list) {
        const name = cleanFontFamilyName(entry?.family);
        if (!name) continue;
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        families.push(name);
      }
      families.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

      if (families.length === 0) {
        setStatusMsg({
          text: 'No se obtuvieron fuentes locales. Asegúrate de permitir el acceso o escribe el nombre de la fuente arriba.',
          tone: 'info',
        });
      } else {
        setPcFonts(families);
        saveCachedPcFonts(families);
        setStatusMsg({
          text: `${families.length} fuentes instaladas en tu PC cargadas y guardadas.`,
          tone: 'success',
        });
      }
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'SecurityError') {
        setStatusMsg({
          text: 'Permiso de fuentes locales denegado. Puedes escribir cualquier fuente instalada arriba y pulsar Enter.',
          tone: 'error',
        });
      } else {
        setStatusMsg({
          text: 'No se pudieron leer las fuentes locales. Escribe el nombre de tu fuente arriba y pulsa Enter.',
          tone: 'error',
        });
      }
    } finally {
      setLoadingPcFonts(false);
    }
  };

  const handlePick = (fontName: string) => {
    const clean = cleanFontFamilyName(fontName);
    if (!clean) return;
    onSelectFont(clean);
    setOpen(false);
    setQuery('');
  };

  const handleApplyTyped = () => {
    const clean = cleanFontFamilyName(query);
    if (!clean) return;
    handlePick(clean);
  };

  const isDefaultFont = activeFontName.trim().toLowerCase() === 'mv boli';

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 text-stone-900 transition cursor-pointer max-w-[165px]"
        title={`Tipografía actual: ${activeFontName}. Haz clic para cambiar o cargar fuentes de tu PC.`}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <Type className="w-3 h-3 text-amber-600 shrink-0" />
        <span
          className="text-xs font-semibold truncate"
          style={{ fontFamily: buildCustomFontStack(activeFontName) }}
        >
          {activeFontName}
        </span>
        <ChevronDown className="w-3 h-3 text-stone-400 shrink-0" />
      </button>

      {!isDefaultFont && (
        <button
          type="button"
          onClick={() => {
            onResetDefault();
            setOpen(false);
          }}
          className="p-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 transition cursor-pointer flex items-center justify-center"
          title="Restablecer tipografía a MV Boli"
          aria-label="Restablecer tipografía a MV Boli"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      )}

      {open && (
        <div
          className="absolute left-0 top-full mt-1.5 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-stone-200 z-40 overflow-hidden"
          role="dialog"
          aria-label="Selector de tipografía"
        >
          {/* Buscador + entrada directa */}
          <div className="p-2.5 border-b border-stone-200/80 bg-stone-50 space-y-2">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyTyped();
                    }
                  }}
                  placeholder="Buscar o escribir fuente (Enter)..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-stone-900"
                />
              </div>
              {query.trim() && (
                <button
                  type="button"
                  onClick={handleApplyTyped}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition cursor-pointer shrink-0"
                  title={`Aplicar "${query.trim()}" directamente`}
                >
                  Aplicar
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleLoadPcFonts}
              disabled={loadingPcFonts}
              className="w-full px-2.5 py-1.5 rounded-xl border border-amber-300/80 bg-amber-50 hover:bg-amber-100/80 text-amber-900 text-[11px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {loadingPcFonts ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Leyendo fuentes de tu PC...
                </>
              ) : (
                <>
                  <span>🔍</span>
                  <span>
                    {pcFonts.length > 0
                      ? `Actualizar fuentes de mi PC (${pcFonts.length})`
                      : 'Cargar fuentes de mi PC'}
                  </span>
                </>
              )}
            </button>

            {statusMsg && (
              <p
                className={`text-[10.5px] leading-snug px-2 py-1 rounded-lg ${
                  statusMsg.tone === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : statusMsg.tone === 'error'
                    ? 'bg-rose-50 text-rose-800 border border-rose-200'
                    : 'bg-stone-100 text-stone-600 border border-stone-200'
                }`}
              >
                {statusMsg.text}
              </p>
            )}
          </div>

          {/* Lista de fuentes */}
          <div className="max-h-64 overflow-y-auto p-1.5 space-y-2" role="listbox">
            {filteredBase.length > 0 && (
              <div>
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Recomendadas (Windows y Web)
                </p>
                <div className="space-y-0.5">
                  {filteredBase.map((fontName) => {
                    const isSelected =
                      activeFontName.trim().toLowerCase() === fontName.toLowerCase();
                    return (
                      <button
                        key={fontName}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handlePick(fontName)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          isSelected
                            ? 'bg-amber-100/90 text-amber-950 font-bold'
                            : 'hover:bg-stone-100 text-stone-800'
                        }`}
                      >
                        <span
                          className="truncate text-[13px]"
                          style={{ fontFamily: buildCustomFontStack(fontName) }}
                        >
                          {fontName}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredPc.length > 0 && (
              <div>
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Fuentes de tu PC ({filteredPc.length})
                </p>
                <div className="space-y-0.5">
                  {filteredPc.map((fontName) => {
                    const isSelected =
                      activeFontName.trim().toLowerCase() === fontName.toLowerCase();
                    return (
                      <button
                        key={fontName}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handlePick(fontName)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          isSelected
                            ? 'bg-amber-100/90 text-amber-950 font-bold'
                            : 'hover:bg-stone-100 text-stone-800'
                        }`}
                      >
                        <span
                          className="truncate text-[13px]"
                          style={{ fontFamily: buildCustomFontStack(fontName) }}
                        >
                          {fontName}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredBase.length === 0 && filteredPc.length === 0 && query.trim() && (
              <div className="p-3 text-center space-y-2">
                <p className="text-[11px] text-stone-500">
                  No aparece en la lista, pero puedes aplicarla directamente si está instalada en tu PC:
                </p>
                <button
                  type="button"
                  onClick={handleApplyTyped}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  Usar "{query.trim()}"
                </button>
              </div>
            )}
          </div>

          {/* Footer: volver a MV Boli */}
          <div className="px-2.5 py-2 border-t border-stone-200/80 bg-stone-50 flex items-center justify-between">
            <span className="text-[10px] text-stone-500">Solo cambia la letra cantada</span>
            <button
              type="button"
              onClick={() => {
                onResetDefault();
                setOpen(false);
                setQuery('');
              }}
              className="text-[11px] font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Volver a MV Boli
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
