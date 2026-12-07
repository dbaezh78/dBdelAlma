import React from 'react';
import { X, BookOpen, CheckCircle2, Sparkles } from 'lucide-react';
import { SUNO_GUIDE_SECTIONS } from '../data/sunoCatalog';

interface SunoGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SunoGuideModal: React.FC<SunoGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-3xl max-h-[88vh] rounded-3xl shadow-2xl border border-stone-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-dark-header px-6 py-5 bg-stone-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">¿Cómo funciona Suno? — Guía en Español</h2>
              <p className="text-xs text-stone-300">
                Todo lo que necesitas saber para que Suno cante exactamente como lo imaginas
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/10 text-stone-300 hover:text-white transition cursor-pointer"
            aria-label="Cerrar guía"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-6 space-y-6">
          {/* Quick TL;DR Banner */}
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex gap-3">
            <Sparkles className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-950 leading-relaxed">
              <p className="font-bold">Resumen rápido:</p>
              <p className="mt-0.5">
                Tu <strong>letra</strong> va en <strong>español</strong>. Las instrucciones entre{' '}
                <code className="bg-amber-200/70 px-1.5 py-0.5 rounded font-mono text-xs">[corchetes]</code>{' '}
                y el campo <strong>Estilo Musical</strong> van en <strong>inglés</strong> porque es
                el idioma técnico que Suno obedece con mayor precisión. Aquí en{' '}
                <strong>dBdelAlma</strong> tú buscas y eliges todo en español, ¡y la app coloca la
                etiqueta exacta en inglés por ti!
              </p>
            </div>
          </div>

          {SUNO_GUIDE_SECTIONS.map((section) => (
            <div
              key={section.id}
              className="rounded-2xl border border-stone-200 bg-stone-50/60 p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-stone-900 text-amber-300">
                  {section.badge}
                </span>
              </div>
              <h3 className="text-base font-bold text-stone-900">{section.title}</h3>
              <p className="text-sm text-stone-600">{section.summary}</p>
              <div className="space-y-2.5 pt-1">
                {section.points.map((pt, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-xl border border-stone-200/80 p-3.5 flex gap-3"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-semibold text-stone-900">{pt.label}</p>
                      <p className="text-stone-600 text-xs mt-1 leading-relaxed">{pt.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-stone-200 bg-stone-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800 transition cursor-pointer"
          >
            ¡Entendido, a componer!
          </button>
        </div>
      </div>
    </div>
  );
};
