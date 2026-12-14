import React, { useEffect } from 'react';
import { Check, Minus, Palette, Plus, RotateCcw, Settings, Type, X } from 'lucide-react';
import type { AppThemeId, LyricFontId, UserPreferences } from '../types';
import {
  DEFAULT_PREFERENCES,
  getLyricFontMeta,
  LYRIC_FONT_OPTIONS,
  THEME_OPTIONS,
} from '../services/preferencesService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  preferences: UserPreferences;
  onChangePreferences: (next: UserPreferences) => void;
  userEmail: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  preferences,
  onChangePreferences,
  userEmail,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const setTheme = (theme: AppThemeId) => {
    onChangePreferences({ ...preferences, theme });
  };

  const setLyricFont = (lyricFont: LyricFontId) => {
    onChangePreferences({ ...preferences, lyricFont, customLyricFontFamily: '' });
  };

  const setLyricFontSize = (size: number) => {
    const clamped = Math.max(12, Math.min(36, Math.round(size)));
    onChangePreferences({ ...preferences, lyricFontSize: clamped });
  };

  const activeFontMeta = getLyricFontMeta(preferences.lyricFont);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl max-h-[90vh] rounded-3xl shadow-2xl border border-stone-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="modal-dark-header px-6 py-4 bg-stone-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shadow-xs">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">Ajustes de dBdelAlma</h2>
              <p className="text-[11px] text-stone-300">
                Sincronizados con tu cuenta ({userEmail}) y guardados en este navegador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/10 text-stone-300 hover:text-white transition cursor-pointer"
            aria-label="Cerrar ajustes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto p-6 space-y-6">
          {/* 1. Tema de apariencia */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-bold text-stone-900">Tema de apariencia</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {THEME_OPTIONS.map((opt) => {
                const isSelected = preferences.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    className={`text-left p-3.5 rounded-2xl border transition cursor-pointer flex items-start gap-3 ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/25'
                        : 'border-stone-200 bg-stone-50/60 hover:border-amber-400/70'
                    }`}
                  >
                    {/* Mini visual swatch */}
                    <div
                      className="w-11 h-11 rounded-xl shrink-0 p-1.5 flex flex-col justify-between shadow-inner"
                      style={{
                        backgroundColor: opt.previewBg,
                        border: `1px solid ${opt.previewBorder}`,
                      }}
                    >
                      <div
                        className="w-full h-3.5 rounded-sm"
                        style={{
                          backgroundColor: opt.previewCard,
                          border: `1px solid ${opt.previewBorder}`,
                        }}
                      />
                      <div className="flex items-center gap-1">
                        <span
                          className="w-3.5 h-2 rounded-full"
                          style={{ backgroundColor: opt.previewAccent }}
                        />
                        <span
                          className="flex-1 h-1.5 rounded-full opacity-50"
                          style={{ backgroundColor: opt.previewText }}
                        />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-bold text-stone-900">{opt.label}</p>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                        {opt.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Tipografía exclusiva para la letra */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Type className="w-4 h-4 text-amber-600" />
              <div>
                <h3 className="text-sm font-bold text-stone-900">Tipografía de la letra</h3>
                <p className="text-[11px] text-stone-500">
                  Se aplica a los versos que escribes en Por secciones, Canción completa y Vista con sentido.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LYRIC_FONT_OPTIONS.map((font) => {
                const isSelected = preferences.lyricFont === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => setLyricFont(font.id)}
                    className={`text-left px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20'
                        : 'border-stone-200 bg-stone-50/60 hover:border-amber-400/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-sm font-semibold text-stone-900 truncate"
                        style={{ fontFamily: font.fontFamily }}
                      >
                        {font.label}
                      </span>
                      {isSelected && <Check className="w-4 h-4 text-amber-600 shrink-0" />}
                    </div>
                    <p className="text-[10.5px] text-stone-500 mt-0.5">{font.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Tamaño exclusivo de la letra (12px - 32px) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  Tamaño del texto de la letra
                </h3>
                <p className="text-[11px] text-stone-500">
                  Solo agranda o achica tus versos cantados. Las metaetiquetas{' '}
                  <code className="font-mono">[...]</code> y los botones mantienen su tamaño fijo.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-mono text-xs font-extrabold">
                {preferences.lyricFontSize}px
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLyricFontSize(preferences.lyricFontSize - 1)}
                disabled={preferences.lyricFontSize <= 12}
                className="p-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 disabled:opacity-40 text-stone-700 cursor-pointer"
                aria-label="Reducir tamaño de la letra"
              >
                <Minus className="w-4 h-4" />
              </button>

              <input
                type="range"
                min={12}
                max={36}
                step={1}
                value={preferences.lyricFontSize}
                onChange={(e) => setLyricFontSize(Number(e.target.value))}
                className="flex-1 accent-amber-600 cursor-pointer"
                aria-label="Tamaño del texto de la letra en píxeles"
              />

              <button
                type="button"
                onClick={() => setLyricFontSize(preferences.lyricFontSize + 1)}
                disabled={preferences.lyricFontSize >= 36}
                className="p-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 disabled:opacity-40 text-stone-700 cursor-pointer"
                aria-label="Aumentar tamaño de la letra"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[10.5px] text-stone-400 font-mono px-1">
              <span>12px (Compacto)</span>
              <span>17px (Original)</span>
              <span>36px (Grande)</span>
            </div>

            {/* Vista previa en vivo: [corchetes] fijos vs versos escalando */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2">
                Vista previa en vivo ({activeFontMeta.label} • {preferences.lyricFontSize}px)
              </p>
              <div className="lyric-editor-canvas text-stone-950 whitespace-pre-wrap">
                <span className="suno-metatag-token text-[#0095d5] font-bold">[Verse 1]</span>
                {'\n'}
                <span className="suno-metatag-token text-[#e06c28] italic">
                  [Velvety Dominican tenor vocal, warm bachata]
                </span>
                {'\n'}
                Ya terminamos la cena.{' '}
                <span className="suno-metatag-token text-violet-700 font-medium">[pause]</span>
                {'\n'}
                La noche sigue serena en mi corazón...
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-stone-200 bg-stone-50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onChangePreferences({ ...DEFAULT_PREFERENCES })}
            className="px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer valores
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            Listo, aplicar
          </button>
        </div>
      </div>
    </div>
  );
};
